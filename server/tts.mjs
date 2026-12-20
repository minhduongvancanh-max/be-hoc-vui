import { EdgeTTS } from '@andresaya/edge-tts';

// Multi-tier natural TTS server:
// 1. Primary: Microsoft Neural Voices
//    - Vietnamese: vi-VN-HoaiMyNeural (female) / vi-VN-NamMinhNeural (male)
//    - English:    en-US-JennyNeural  (clear American teacher diction) / en-US-GuyNeural (male)
//    - Supports seamless single-MP3 bilingual synthesis (?segs=JSON) by concatenating 24kHz 48kbps CBR MP3 frames.
// 2. Fallback: Google Translate TTS MP3 if Edge Neural is momentarily unreachable (never cached, served with no-store).
// Coalesces identical concurrent requests, paces WebSocket handshakes to avoid upstream 429s, and bounds memory via LRU cache.

const audio = new Map();
const pending = new Map();
const maxBytes = 28 * 1024 * 1024;
let bytes = 0;
let edgeRetryAfter = 0;
let googleRetryAfter = 0;

// Pre-sync server clock skew once & pace WebSocket handshakes so burst requests never trigger 429
let clockSynced = false;
let clockSyncPromise = null;
let handshakeChain = Promise.resolve();
let lastHandshakeAt = 0;
const MIN_HANDSHAKE_GAP_MS = 190;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureClockSync() {
  if (clockSynced) return;
  if (!clockSyncPromise) {
    clockSyncPromise = (async () => {
      try {
        const probe = new EdgeTTS();
        await probe.recoverHandshake();
        clockSynced = true;
      } catch {
        // Ignore; individual synthesis calls can still recover
      } finally {
        clockSyncPromise = null;
      }
    })();
  }
  await clockSyncPromise;
}

function acquireHandshakeSlot() {
  const slot = handshakeChain.then(async () => {
    const waitMs = Math.max(0, lastHandshakeAt + MIN_HANDSHAKE_GAP_MS - Date.now());
    if (waitMs > 0) await sleep(waitMs);
    lastHandshakeAt = Date.now();
  });
  handshakeChain = slot.catch(() => {});
  return slot;
}

function pickVoice(lang, voicePref) {
  if (lang === 'en') {
    return voicePref === 'male' ? 'en-US-GuyNeural' : 'en-US-JennyNeural';
  }
  return voicePref === 'male' ? 'vi-VN-NamMinhNeural' : 'vi-VN-HoaiMyNeural';
}

async function fetchEdgeNeural(text, lang, slow, voicePref) {
  if (Date.now() < edgeRetryAfter) {
    throw new Error('Edge TTS cooling down');
  }
  await ensureClockSync();
  const voice = pickVoice(lang, voicePref);
  const rate = slow ? (lang === 'en' ? '-28%' : '-25%') : lang === 'en' ? '-10%' : '-2%';

  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) {
      await sleep(230 * attempt + Math.floor(Math.random() * 120));
    }
    await acquireHandshakeSlot();
    try {
      const tts = new EdgeTTS();
      await Promise.race([
        tts.synthesize(text, voice, { rate }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Edge TTS timeout')), 7500)
        ),
      ]);
      const buffer = tts.toBuffer();
      if (buffer && buffer.length > 384 && buffer.length < 1536 * 1024) {
        clockSynced = true;
        return buffer;
      }
      throw new Error('Empty Edge TTS audio');
    } catch (err) {
      if (attempt === 1) {
        clockSynced = false;
        await ensureClockSync();
      }
      if (attempt === 3) {
        edgeRetryAfter = Date.now() + 3_000;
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
  googleRetryAfter = Date.now() + 10_000;
  throw new Error('Google TTS unavailable');
}

function storeNeuralInCache(key, buffer) {
  while (audio.size && bytes + buffer.length > maxBytes) {
    const oldest = audio.keys().next().value;
    bytes -= audio.get(oldest).length;
    audio.delete(oldest);
  }
  audio.set(key, buffer);
  bytes += buffer.length;
}

async function synthesizeSegmentCached(rawText, rawLang, slow, voicePref) {
  const text = String(rawText || '').trim().replace(/\s+/g, ' ').slice(0, 420);
  const lang = String(rawLang || 'vi').startsWith('en') ? 'en' : 'vi';
  if (!text) return null;

  const key = `v4:${lang}:${voicePref}:${slow ? 'slow' : 'norm'}:${text}`;
  const cached = audio.get(key);
  if (cached) {
    audio.delete(key);
    audio.set(key, cached);
    return { buffer: cached, source: 'neural' };
  }

  let request = pending.get(key);
  if (!request && pending.size < 24) {
    request = (async () => {
      try {
        const buffer = await fetchEdgeNeural(text, lang, slow, voicePref);
        storeNeuralInCache(key, buffer);
        return { buffer, source: 'neural' };
      } catch {
        const buffer = await fetchGoogleFallback(text, lang);
        // Intentionally NOT stored in LRU cache so temporary network hiccups never poison neural voice quality
        return { buffer, source: 'fallback' };
      }
    })().finally(() => pending.delete(key));
    pending.set(key, request);
  }

  if (!request) {
    const buffer = await fetchEdgeNeural(text, lang, slow, voicePref);
    return { buffer, source: 'neural' };
  }
  return await request;
}

function parseBilingualSegmentsQuery(rawSegs) {
  if (!rawSegs) return null;
  try {
    const parsed = JSON.parse(String(rawSegs));
    if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 16) return null;
    const cleaned = [];
    let totalChars = 0;
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const t = String(item.t || '').trim().replace(/\s+/g, ' ');
      if (!t) continue;
      const l = String(item.l || 'vi').startsWith('en') ? 'en' : 'vi';
      const remaining = 560 - totalChars;
      if (remaining <= 0) break;
      const sliced = t.slice(0, remaining);
      totalChars += sliced.length;
      cleaned.push({ t: sliced, l });
    }
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  }
}

export async function serveSpeech(req, res) {
  const slow = String(req.query.slow || '') === '1';
  const voicePref = String(req.query.voice || '') === 'male' ? 'male' : 'female';

  const segs = parseBilingualSegmentsQuery(req.query.segs);
  if (segs) {
    try {
      const buffers = [];
      let allNeural = true;
      for (const seg of segs) {
        const part = await synthesizeSegmentCached(seg.t, seg.l, slow, voicePref);
        if (part?.buffer) {
          buffers.push(part.buffer);
          if (part.source !== 'neural') allNeural = false;
        }
      }
      if (buffers.length === 0) {
        return res.set('Cache-Control', 'no-store').status(503).json({ fallback: 'device' });
      }
      const merged = buffers.length === 1 ? buffers[0] : Buffer.concat(buffers);
      return res
        .set('Cache-Control', allNeural ? 'public, max-age=604800' : 'no-store')
        .set('X-TTS-Source', allNeural ? 'neural-bilingual' : 'fallback')
        .type('audio/mpeg')
        .send(merged);
    } catch {
      return res.set('Cache-Control', 'no-store').status(503).json({ fallback: 'device' });
    }
  }

  const text = String(req.query.q || '').trim().replace(/\s+/g, ' ').slice(0, 420);
  const lang = String(req.query.lang || 'vi').startsWith('en') ? 'en' : 'vi';
  if (!text) return res.status(400).json({ error: 'Missing text' });

  try {
    const result = await synthesizeSegmentCached(text, lang, slow, voicePref);
    if (!result?.buffer) {
      return res.set('Cache-Control', 'no-store').status(503).json({ fallback: 'device' });
    }
    return res
      .set('Cache-Control', result.source === 'neural' ? 'public, max-age=604800' : 'no-store')
      .set('X-TTS-Source', result.source)
      .type('audio/mpeg')
      .send(result.buffer);
  } catch {
    return res.set('Cache-Control', 'no-store').status(503).json({ fallback: 'device' });
  }
}
