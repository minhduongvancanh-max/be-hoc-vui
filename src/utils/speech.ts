// Reliable natural TTS player (uses /api/tts MP3 first, falls back to Web Speech API)
let currentAudio: HTMLAudioElement | null = null;
let currentOnEnd: (() => void) | null = null;

export interface SpeakOptions {
  onStart?: () => void;
  onEnd?: () => void;
}

export function unlockSpeechAudio() {
  if (typeof window === 'undefined') return;
  try {
    // Prime HTML5 Audio on iOS Safari / Android Chrome inside a user gesture
    const silent = new Audio(
      'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'
    );
    silent.volume = 0.01;
    silent.play().catch(() => {});
  } catch {
    // Ignore
  }
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  } catch {
    // Ignore
  }
}

export function stopSpeaking() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (currentOnEnd) {
    const cb = currentOnEnd;
    currentOnEnd = null;
    cb();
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

function fallbackBrowserSpeak(
  text: string,
  lang: 'vi-VN' | 'en-US',
  rate: number,
  options?: SpeakOptions
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }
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
    utter.onstart = () => options?.onStart?.();
    utter.onend = () => {
      currentOnEnd = null;
      options?.onEnd?.();
    };
    utter.onerror = () => {
      currentOnEnd = null;
      options?.onEnd?.();
    };
    window.speechSynthesis.speak(utter);
  }, 60);
}

export function normalizeSpeechText(
  text: string,
  lang: 'vi-VN' | 'en-US' = 'vi-VN'
): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (lang.startsWith('en')) return clean;

  let out = clean;

  // 1. Protect range phrases like "Lớp 1–5", "Ải 1-5", "Chặng 1–3" so they are never read as subtraction
  out = out.replace(
    /(^|[^\p{L}])(Lớp|Ải|Chặng|Bài|Câu|Tầng|Mốc|Chương|Phần|Tuần|Ngày|Tháng)\s+(\d+)\s*[-–—−]\s*(\d+)\b/giu,
    '$1$2 $3 đến $4'
  );

  // 2. Unicode minus and subtraction between math operands (numbers, parentheses, ?, ..., x/y)
  out = out.replace(/−/g, ' trừ ');
  const subPattern = /(\d+|\)|\?|\.{2,}|\b[xy]\b)\s*-\s*(\d+|\(|\?|\.{2,}|\b[xy]\b)/gi;
  out = out.replace(subPattern, '$1 trừ $2');
  // Run twice to cover chained subtractions like "15 - 7 - 2"
  out = out.replace(subPattern, '$1 trừ $2');

  // 3. Other math operators
  out = out.replace(/\+/g, ' cộng ');
  out = out.replace(/×/g, ' nhân ');
  out = out.replace(/(\d+|\)|\b[xy]\b)\s*\*\s*(\d+|\(|\b[xy]\b)/gi, '$1 nhân $2');
  out = out.replace(/÷/g, ' chia ');
  out = out.replace(/(\d+|\)|\b[xy]\b)\s*:\s*(\d+|\(|\b[xy]\b)/gi, '$1 chia $2');

  // 4. Comparisons and equality
  out = out.replace(/≥|>=/g, ' lớn hơn hoặc bằng ');
  out = out.replace(/≤|<=/g, ' bé hơn hoặc bằng ');
  out = out.replace(/>/g, ' lớn hơn ');
  out = out.replace(/</g, ' bé hơn ');
  out = out.replace(/=\s*(?:\?|\.{2,})/g, ' bằng mấy');
  out = out.replace(/=/g, ' bằng ');

  // 5. Percent
  out = out.replace(/(\d+)\s*%/g, '$1 phần trăm');

  return out.replace(/\s+/g, ' ').trim();
}

export async function speakText(
  text: string,
  lang: 'vi-VN' | 'en-US' = 'vi-VN',
  rate = 0.96,
  options?: SpeakOptions
): Promise<void> {
  const normalized = normalizeSpeechText(text, lang);
  if (!normalized) return;

  stopSpeaking();

  const shortLang = lang.startsWith('en') ? 'en' : 'vi';
  const chunks = splitChunks(normalized, 175);
  currentOnEnd = options?.onEnd || null;

  const playChunk = (index: number) => {
    if (index >= chunks.length) {
      currentAudio = null;
      const cb = currentOnEnd;
      currentOnEnd = null;
      cb?.();
      return;
    }
    const url = `/api/tts?lang=${shortLang}&v=2&q=${encodeURIComponent(chunks[index])}`;
    const audio = new Audio(url);
    audio.playbackRate = Math.min(1.5, Math.max(0.6, rate));
    currentAudio = audio;

    if (index === 0) {
      audio.onplay = () => options?.onStart?.();
    }

    audio.onended = () => {
      if (currentAudio === audio) {
        playChunk(index + 1);
      }
    };

    audio.onerror = () => {
      if (currentAudio === audio) {
        currentAudio = null;
        fallbackBrowserSpeak(chunks.slice(index).join(' '), lang, rate, options);
      }
    };

    audio.play().catch(() => {
      if (currentAudio === audio) {
        currentAudio = null;
        fallbackBrowserSpeak(chunks.slice(index).join(' '), lang, rate, options);
      }
    });
  };

  playChunk(0);
}
