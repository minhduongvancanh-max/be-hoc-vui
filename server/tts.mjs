import { EdgeTTS } from '@andresaya/edge-tts';

// Multi-tier natural TTS server:
// 1. Primary: Microsoft Neural Voices (vi-VN-HoaiMyNeural / vi-VN-NamMinhNeural / en-US-AnaNeural)
//    - Authentic, crystal-clear Vietnamese pronunciation & native slow speed without audio distortion.
// 2. Fallback: Google Translate TTS MP3 if Edge Neural is momentarily unreachable.
// Coalesces identical concurrent requests and bounds retained memory via LRU cache.

const audio = new Map();
const pending = new Map();
const maxBytes = 24 * 1024 * 1024;
let bytes = 0;
let edgeRetryAfter = 0;
let googleRetryAfter = 0;

function pickVoice(lang, voicePref) {
  if (lang === 'en') {
    return voicePref === 'male' ? 'en-US-GuyNeural' : 'en-US-AnaNeural';
  }
  return voicePref === 'male' ? 'vi-VN-NamMinhNeural' : 'vi-VN-HoaiMyNeural';
}

async function fetchEdgeNeural(text, lang, slow, voicePref) {
  if (Date.now() < edgeRetryAfter) {
    throw new Error('Edge TTS cooling down');
  }
  const voice = pickVoice(lang, voicePref);
  const rate = slow ? '-26%' : lang === 'en' ? '-6%' : '-2%';

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const tts = new EdgeTTS();
      await Promise.race([
        tts.synthesize(text, voice, { rate }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Edge TTS timeout')), 6500)
        ),
      ]);
      const buffer = tts.toBuffer();
      if (buffer && buffer.length > 512 && buffer.length < 1536 * 1024) {
        return buffer;
      }
      throw new Error('Empty Edge TTS audio');
    } catch (err) {
      if (attempt === 1) {
        edgeRetryAfter = Date.now() + 12_000;
        throw err;
      }
    }
  }
  throw new Error('Edge TTS failed');
}

async function fetchGoogleFallback(text, lang) {
  if (Date.now() < googleRetryAfter) {
    throw new Error('Google TTS cooling down');
  }
  const trimmed = text.slice(0, 200);
  const url = new URL('https://translate.googleapis.com/translate_tts');
  url.search = new URLSearchParams({
    ie: 'UTF-8',
    client: 'tw-ob',
    tl: lang,
    q: trimmed,
  }).toString();

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(4500),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
        },
      });
      if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) {
        await response.body?.cancel();
        if (response.status === 429 || response.status === 403) break;
        throw new Error('Google TTS unavailable');
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > 0 && buffer.length < 1024 * 1024) return buffer;
    } catch {
      // retry once
    }
  }
  googleRetryAfter = Date.now() + 15_000;
  throw new Error('Google TTS unavailable');
}

async function synthesizeAudio(text, lang, slow, voicePref) {
  try {
    return await fetchEdgeNeural(text, lang, slow, voicePref);
  } catch {
    return await fetchGoogleFallback(text, lang);
  }
}

export async function serveSpeech(req, res) {
  const text = String(req.query.q || '').trim().replace(/\s+/g, ' ').slice(0, 420);
  const lang = String(req.query.lang || 'vi').startsWith('en') ? 'en' : 'vi';
  const slow = String(req.query.slow || '') === '1';
  const voicePref = String(req.query.voice || '') === 'male' ? 'male' : 'female';
  if (!text) return res.status(400).json({ error: 'Missing text' });

  const key = `${lang}:${voicePref}:${slow ? 'slow' : 'norm'}:${text}`;
  let buffer = audio.get(key);
  if (buffer) {
    audio.delete(key);
    audio.set(key, buffer);
  } else {
    let request = pending.get(key);
    if (!request && pending.size < 16) {
      request = synthesizeAudio(text, lang, slow, voicePref)
        .then((result) => {
          while (audio.size && bytes + result.length > maxBytes) {
            const oldest = audio.keys().next().value;
            bytes -= audio.get(oldest).length;
            audio.delete(oldest);
          }
          audio.set(key, result);
          bytes += result.length;
          return result;
        })
        .finally(() => pending.delete(key));
      pending.set(key, request);
    }
    try {
      buffer = request && (await request);
    } catch {
      // Do not cache transient upstream failures.
    }
    if (!buffer) {
      return res.set('Cache-Control', 'no-store').status(503).json({ fallback: 'device' });
    }
  }
  return res.set('Cache-Control', 'public, max-age=604800').type('audio/mpeg').send(buffer);
}
