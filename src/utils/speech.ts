// Reliable natural TTS player (uses /api/tts MP3 first, falls back to Web Speech API)
let currentAudio: HTMLAudioElement | null = null;

export function stopSpeaking() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function splitChunks(text: string, maxLen = 175): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return [clean];
  const parts = clean.split(/(?<=[.?!,;:])\s+/);
  const chunks: string[] = [];
  let buf = '';
  for (const p of parts) {
    if ((buf + ' ' + p).trim().length <= maxLen) {
      buf = (buf + ' ' + p).trim();
    } else {
      if (buf) chunks.push(buf);
      buf = p.slice(0, maxLen);
    }
  }
  if (buf) chunks.push(buf);
  return chunks.length ? chunks : [clean.slice(0, maxLen)];
}

function fallbackBrowserSpeak(text: string, lang: 'vi-VN' | 'en-US', rate: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  // Delay 60ms after cancel() to avoid Chrome's well-known silent-speak bug
  window.setTimeout(() => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const prefix = lang.slice(0, 2).toLowerCase();
    const matched = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (matched) utter.voice = matched;
    window.speechSynthesis.speak(utter);
  }, 60);
}

export async function speakText(
  text: string,
  lang: 'vi-VN' | 'en-US' = 'vi-VN',
  rate = 0.96
): Promise<void> {
  const clean = String(text || '').trim();
  if (!clean) return;

  stopSpeaking();

  const shortLang = lang.startsWith('en') ? 'en' : 'vi';
  const chunks = splitChunks(clean, 175);

  const playChunk = (index: number) => {
    if (index >= chunks.length) return;
    const url = `/api/tts?lang=${shortLang}&q=${encodeURIComponent(chunks[index])}`;
    const audio = new Audio(url);
    audio.playbackRate = Math.min(1.5, Math.max(0.6, rate));
    currentAudio = audio;

    audio.onended = () => {
      if (currentAudio === audio) {
        playChunk(index + 1);
      }
    };

    audio.onerror = () => {
      if (currentAudio === audio) {
        currentAudio = null;
        fallbackBrowserSpeak(chunks.slice(index).join(' '), lang, rate);
      }
    };

    audio.play().catch(() => {
      if (currentAudio === audio) {
        currentAudio = null;
        fallbackBrowserSpeak(chunks.slice(index).join(' '), lang, rate);
      }
    });
  };

  playChunk(0);
}
