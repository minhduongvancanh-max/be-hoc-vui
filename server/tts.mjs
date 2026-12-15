// Coalesce identical requests and bound both retained audio and simultaneous misses.
const audio = new Map();
const pending = new Map();
const maxBytes = 12 * 1024 * 1024;
let bytes = 0;
let retryAfter = 0;

async function fetchAudio(text, lang) {
  const url = new URL('https://translate.googleapis.com/translate_tts');
  url.search = new URLSearchParams({ ie: 'UTF-8', client: 'tw-ob', tl: lang, q: text }).toString();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2200) });
      if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) {
        await response.body?.cancel();
        if (response.status === 429 || response.status === 403) break;
        throw new Error('Speech provider unavailable');
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > 0 && buffer.length < 1024 * 1024) return buffer;
    } catch {
      // Retry once, then let the client use on-device speech.
    }
  }
  retryAfter = Date.now() + 15_000;
  throw new Error('Speech provider unavailable');
}

export async function serveSpeech(req, res) {
  const text = String(req.query.q || '').trim().replace(/\s+/g, ' ').slice(0, 220);
  const lang = String(req.query.lang || 'vi').startsWith('en') ? 'en' : 'vi';
  if (!text) return res.status(400).json({ error: 'Missing text' });
  const key = lang + ':' + text;
  let buffer = audio.get(key);
  if (buffer) {
    audio.delete(key);
    audio.set(key, buffer);
  } else {
    let request = pending.get(key);
    if (!request && Date.now() >= retryAfter && pending.size < 12) {
      request = fetchAudio(text, lang).then(result => {
        while (audio.size && bytes + result.length > maxBytes) {
          const oldest = audio.keys().next().value;
          bytes -= audio.get(oldest).length;
          audio.delete(oldest);
        }
        audio.set(key, result);
        bytes += result.length;
        return result;
      }).finally(() => pending.delete(key));
      pending.set(key, request);
    }
    try {
      buffer = request && await request;
    } catch {
      // A short-lived upstream failure must not become a cached audio response.
    }
    if (!buffer) return res.set('Cache-Control', 'no-store').status(503).json({ fallback: 'device' });
  }
  return res.set('Cache-Control', 'private, max-age=604800').type('audio/mpeg').send(buffer);
}
