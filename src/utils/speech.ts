// Reliable natural TTS player (uses Microsoft Neural /api/tts MP3 first, falls back to Vietnamese browser voice)
let currentAudio: HTMLAudioElement | null = null;
let currentOnEnd: (() => void) | null = null;
let speechSessionId = 0;

export interface SpeakOptions {
  onStart?: () => void;
  onEnd?: () => void;
  voice?: 'female' | 'male';
}

export interface SpeechSequenceItem {
  text: string;
  lang: 'vi-VN' | 'en-US';
  rate?: number;
  voice?: 'female' | 'male';
}

const VI_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const EXPLICIT_LISTENING_PROMPT_RE = /(^nghe\b|nghe và|listen\b)/i;

/**
 * Smart language detector for quiz questions:
 * - Honors explicit speechLang when speechText is provided.
 * - If the spoken text contains Vietnamese diacritics, always read with Vietnamese Neural voice.
 * - Otherwise uses 'en-US' for English subject questions and 'vi-VN' by default.
 */
export function detectQuestionSpeechLang(
  text: string,
  speechLang?: 'vi-VN' | 'en-US',
  subject?: string
): 'vi-VN' | 'en-US' {
  if (VI_DIACRITIC_RE.test(text || '')) return 'vi-VN';
  if (speechLang) return speechLang;
  if (subject === 'english') return 'en-US';
  return 'vi-VN';
}

/**
 * Selects the safe text + voice language to speak when reading a question prompt aloud ("Nghe đề" / Auto-read).
 * Prevents speaking `speechText` when `speechText` is actually the target pronunciation / secret answer
 * (e.g. prompt: "Con vật này trong Tiếng Anh gọi là gì?", speechText: "Cat", correctAnswer: "Cat").
 */
export function getPromptSpeechPayload(
  question: {
    prompt: string;
    speechText?: string;
    speechLang?: 'vi-VN' | 'en-US';
    correctAnswer?: string;
  },
  subject?: string
): { text: string; lang: 'vi-VN' | 'en-US' } {
  const prompt = (question.prompt || '').trim();
  const st = (question.speechText || '').trim();
  const ans = (question.correctAnswer || '').trim().toLowerCase();

  let useSpeechText = false;
  if (st) {
    if (VI_DIACRITIC_RE.test(st) && VI_DIACRITIC_RE.test(prompt)) {
      useSpeechText = true;
    } else if (EXPLICIT_LISTENING_PROMPT_RE.test(prompt)) {
      useSpeechText = true;
    } else {
      const cleanSt = st.toLowerCase().replace(/[.,!?'"()]/g, '').trim();
      const cleanAns = ans.replace(/[.,!?'"()]/g, '').trim();
      const fillsBlank =
        (prompt.includes('___') || prompt.includes('...')) &&
        !st.includes('___') &&
        !st.includes('...');
      const escapedAns = cleanAns.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const leaksAnswer =
        fillsBlank ||
        (cleanAns.length > 0 &&
          (cleanSt === cleanAns ||
            (cleanAns.length >= 2 && new RegExp(`\\b${escapedAns}\\b`, 'i').test(cleanSt))) &&
          !prompt.toLowerCase().includes(cleanAns));
      useSpeechText = !leaksAnswer && !VI_DIACRITIC_RE.test(prompt);
    }
  }

  const text = useSpeechText ? st : prompt;
  const lang = detectQuestionSpeechLang(text, useSpeechText ? question.speechLang : undefined, subject);
  return { text, lang };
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
  speechSessionId += 1;
  if (currentAudio) {
    currentAudio.onended = null;
    currentAudio.onerror = null;
    currentAudio.onplay = null;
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

function splitChunks(text: string, maxLen = 360): string[] {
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

function pickBestBrowserVoice(lang: 'vi-VN' | 'en-US'): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const prefix = lang.slice(0, 2).toLowerCase();
  const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (candidates.length === 0) return null;

  if (prefix === 'vi') {
    const preferred = ['hoaimy', 'namminh', 'google tiếng việt', 'linh', 'an'];
    for (const kw of preferred) {
      const hit = candidates.find((v) => v.name.toLowerCase().includes(kw));
      if (hit) return hit;
    }
  } else {
    const preferred = ['ana', 'jenny', 'aria', 'samantha', 'google us english'];
    for (const kw of preferred) {
      const hit = candidates.find((v) => v.name.toLowerCase().includes(kw));
      if (hit) return hit;
    }
  }
  return candidates[0];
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
  // Delay 60ms after cancel() to avoid Chrome's silent-speak bug
  window.setTimeout(() => {
    const matched = pickBestBrowserVoice(lang);
    // Avoid reading Vietnamese with an English system voice (sounds badly mispronounced)
    if (lang.startsWith('vi') && !matched) {
      currentOnEnd = null;
      options?.onEnd?.();
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = rate;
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
  // Strip emoji, decorative symbols, and markdown asterisks
  let clean = String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, ' ')
    .replace(/[•·→←↔★☆✓✗✕]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return '';
  if (lang.startsWith('en')) {
    return clean
      .replace(/_{2,}/g, ' blank ')
      .replace(/\b([a-zA-Z]+)_([a-zA-Z]+)\b/g, '$1 blank $2')
      .replace(/\s+/g, ' ')
      .trim();
  }

  let out = clean;
  // Masked single missing letter in English spelling words like "c_t" -> "c ô trống t"
  out = out.replace(/\b([a-zA-Z]+)_([a-zA-Z]+)\b/g, '$1, ô trống, $2');

  // 1. Join space-separated thousands so "32 000" is read as "ba mươi hai nghìn" instead of "ba mươi hai, không không không"
  out = out.replace(/\b(\d{1,3})\s+(\d{3})(?:\s+(\d{3}))?\b/g, (_m, a, b, c) =>
    c ? `${a}${b}${c}` : `${a}${b}`
  );

  // 2. Roman numerals for centuries (e.g. "thế kỷ XXI")
  out = out
    .replace(/thế kỷ\s+XXII\b/gi, 'thế kỷ 22')
    .replace(/thế kỷ\s+XXI\b/gi, 'thế kỷ 21')
    .replace(/thế kỷ\s+XX\b/gi, 'thế kỷ 20')
    .replace(/thế kỷ\s+XIX\b/gi, 'thế kỷ 19');

  // 3. Vietnamese spelling letter pairs so letters are pronounced in proper Vietnamese phonics (not English alphabet)
  out = out
    .replace(/c\s*\/\s*k/gi, 'cờ hay ca')
    .replace(/g\s*\/\s*gh/gi, 'gờ đơn hay gờ ghép')
    .replace(/ng\s*\/\s*ngh/gi, 'ngờ đơn hay ngờ ghép')
    .replace(/s\s*\/\s*x/gi, 'sờ nặng hay xờ nhẹ')
    .replace(/l\s*\/\s*n/gi, 'lờ hay nờ')
    .replace(/ch\s*\/\s*tr/gi, 'chờ nhẹ hay trờ nặng')
    .replace(/Điền\s+"g"\s+hay\s+"gh"/gi, 'Điền gờ đơn hay gờ ghép')
    .replace(/Điền\s+"ng"\s+hay\s+"ngh"/gi, 'Điền ngờ đơn hay ngờ ghép')
    .replace(/Điền\s+"c"\s+hay\s+"k"/gi, 'Điền cờ hay ca')
    .replace(/Điền\s+"l"\s+hay\s+"n"/gi, 'Điền lờ hay nờ')
    .replace(/Điền\s+"s"\s+hay\s+"x"/gi, 'Điền sờ nặng hay xờ nhẹ')
    .replace(/Điền\s+"ch"\s+hay\s+"tr"/gi, 'Điền chờ nhẹ hay trờ nặng');

  // Remove tone symbol hints in parentheses like (´), (ˀ), (?), (!)
  out = out.replace(/\([´`ˀ˜.?!"\s]{1,4}\)/g, '');

  // 4. Protect range phrases like "Lớp 1–5", "Ải 1-5", "2-3 chữ số", "5-10 phút"
  out = out.replace(
    /(^|[^\p{L}])(Lớp|Ải|Chặng|Bài|Câu|Tầng|Mốc|Chương|Phần|Tuần|Ngày|Tháng)\s+(\d+)\s*[-–—−]\s*(\d+)\b/giu,
    '$1$2 $3 đến $4'
  );
  out = out.replace(
    /\b(\d+)\s*[-–—−]\s*(\d+)\s+(chữ số|lần|phút|giây|giờ|ngày|tuần|tháng|năm|câu|bài|bạn|cái|con|quả|quyển|viên|tiếng|từ|đoạn|môn)\b/giu,
    '$1 đến $2 $3'
  );

  // 5. Measurement units (before fractions & operators so km/giờ is handled cleanly)
  out = out
    .replace(/km\s*\/\s*(?:giờ|h)\b/gi, 'ki-lô-mét trên giờ')
    .replace(/m\s*\/\s*(?:giây|phút)\b/gi, (m) =>
      m.toLowerCase().includes('giây') ? 'mét trên giây' : 'mét trên phút'
    )
    .replace(/cm²|cm2\b/gi, 'xăng-ti-mét vuông')
    .replace(/dm²|dm2\b/gi, 'đề-xi-mét vuông')
    .replace(/mm²|mm2\b/gi, 'mi-li-mét vuông')
    .replace(/km²|km2\b/gi, 'ki-lô-mét vuông')
    .replace(/\bm²\b|\bm2\b/gi, 'mét vuông')
    .replace(/cm³|cm3\b/gi, 'xăng-ti-mét khối')
    .replace(/dm³|dm3\b/gi, 'đề-xi-mét khối')
    .replace(/\bm³\b|\bm3\b/gi, 'mét khối')
    .replace(/(\d)\s*cm\b/gi, '$1 xăng-ti-mét')
    .replace(/(\d)\s*dm\b/gi, '$1 đề-xi-mét')
    .replace(/(\d)\s*mm\b/gi, '$1 mi-li-mét')
    .replace(/(\d)\s*km\b/gi, '$1 ki-lô-mét')
    .replace(/(\d)\s*kg\b/gi, '$1 ki-lô-gam')
    .replace(/(\d)\s*m\b(?![a-zà-ỹ])/gi, '$1 mét')
    .replace(/(\d)\s*g\b(?![a-zà-ỹ])/gi, '$1 gam');

  // 6. Fractions like "1/3", "15/16" -> "1 phần 3", "15 phần 16"
  out = out.replace(/\b(\d+)\s*\/\s*(\d+)\b/g, '$1 phần $2');

  // 7. Vietnamese decimals like "12,45" -> "12 phẩy 45"
  out = out.replace(/(\d),(\d)/g, '$1 phẩy $2');

  // 8. Blanks and boxes
  out = out.replace(/□/g, ' ô trống ');
  out = out.replace(/=\s*(?:\?|\.{2,}|_{2,})/g, ' bằng mấy');
  out = out.replace(/_{2,}/g, ' chỗ chấm ');
  out = out.replace(/\.{3,}/g, ' chỗ chấm ');

  // 9. Unicode minus and subtraction between math operands
  out = out.replace(/−/g, ' trừ ');
  const subPattern = /(\d+|\)|ô trống|chỗ chấm|\?|\b[xy]\b)\s*-\s*(\d+|\(|ô trống|chỗ chấm|\?|\b[xy]\b)/gi;
  out = out.replace(subPattern, '$1 trừ $2');
  out = out.replace(subPattern, '$1 trừ $2');

  // 10. Other math operators
  out = out.replace(/\+/g, ' cộng ');
  out = out.replace(/×/g, ' nhân ');
  out = out.replace(/(\d+|\)|\b[xy]\b)\s*\*\s*(\d+|\(|\b[xy]\b)/gi, '$1 nhân $2');
  out = out.replace(/÷/g, ' chia ');
  out = out.replace(/(\d+|\)|\b[xy]\b)\s*:\s*(\d+|\(|\b[xy]\b)/gi, '$1 chia $2');

  // 11. Comparisons and equality
  out = out.replace(/≥|>=/g, ' lớn hơn hoặc bằng ');
  out = out.replace(/≤|<=/g, ' bé hơn hoặc bằng ');
  out = out.replace(/>/g, ' lớn hơn ');
  out = out.replace(/</g, ' bé hơn ');
  out = out.replace(/=/g, ' bằng ');

  // 12. Percent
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
  const session = speechSessionId;

  const shortLang = lang.startsWith('en') ? 'en' : 'vi';
  const isSlow = rate < 0.8;
  const voiceParam = options?.voice === 'male' ? '&voice=male' : '';
  const chunks = splitChunks(normalized, 360);
  currentOnEnd = options?.onEnd || null;

  const playChunk = (index: number) => {
    if (session !== speechSessionId) return;
    if (index >= chunks.length) {
      currentAudio = null;
      const cb = currentOnEnd;
      currentOnEnd = null;
      cb?.();
      return;
    }
    const url = `/api/tts?lang=${shortLang}&slow=${isSlow ? '1' : '0'}${voiceParam}&v=3&q=${encodeURIComponent(
      chunks[index]
    )}`;
    const audio = new Audio(url);
    // Keep playbackRate at 1.0 because Neural TTS already synthesizes natural slow speech without pitch distortion
    audio.playbackRate = 1.0;
    currentAudio = audio;

    if (index === 0) {
      audio.onplay = () => {
        if (session === speechSessionId) options?.onStart?.();
      };
    }

    audio.onended = () => {
      if (session === speechSessionId && currentAudio === audio) {
        playChunk(index + 1);
      }
    };

    audio.onerror = () => {
      if (session === speechSessionId && currentAudio === audio) {
        currentAudio = null;
        fallbackBrowserSpeak(chunks.slice(index).join(' '), lang, rate, options);
      }
    };

    audio.play().catch(() => {
      if (session === speechSessionId && currentAudio === audio) {
        currentAudio = null;
        fallbackBrowserSpeak(chunks.slice(index).join(' '), lang, rate, options);
      }
    });
  };

  playChunk(0);
}

/**
 * Play a sequence of spoken lines (e.g. 2-speaker English dialogue or paragraph-by-paragraph story)
 * with per-line voice switching and active-index callbacks. Cancelled cleanly by stopSpeaking().
 */
export function speakSequence(
  items: SpeechSequenceItem[],
  callbacks?: {
    onItemStart?: (index: number) => void;
    onEnd?: () => void;
  }
): void {
  stopSpeaking();
  if (!items.length) {
    callbacks?.onEnd?.();
    return;
  }

  const session = speechSessionId;
  currentOnEnd = callbacks?.onEnd || null;

  const playItem = (idx: number) => {
    if (session !== speechSessionId) return;
    if (idx >= items.length) {
      currentAudio = null;
      const cb = currentOnEnd;
      currentOnEnd = null;
      cb?.();
      return;
    }

    const item = items[idx];
    const normalized = normalizeSpeechText(item.text, item.lang);
    if (!normalized) {
      playItem(idx + 1);
      return;
    }

    callbacks?.onItemStart?.(idx);
    const shortLang = item.lang.startsWith('en') ? 'en' : 'vi';
    const rate = item.rate ?? 0.94;
    const isSlow = rate < 0.8;
    const voiceParam = item.voice === 'male' ? '&voice=male' : '';
    const chunks = splitChunks(normalized, 360);

    const playSubChunk = (cIdx: number) => {
      if (session !== speechSessionId) return;
      if (cIdx >= chunks.length) {
        // Gentle 220ms pause between dialogue speakers / story paragraphs
        window.setTimeout(() => {
          if (session === speechSessionId) playItem(idx + 1);
        }, 220);
        return;
      }

      const url = `/api/tts?lang=${shortLang}&slow=${isSlow ? '1' : '0'}${voiceParam}&v=3&q=${encodeURIComponent(
        chunks[cIdx]
      )}`;
      const audio = new Audio(url);
      audio.playbackRate = 1.0;
      currentAudio = audio;

      audio.onended = () => {
        if (session === speechSessionId && currentAudio === audio) {
          playSubChunk(cIdx + 1);
        }
      };

      const handleFallback = () => {
        if (session !== speechSessionId || currentAudio !== audio) return;
        currentAudio = null;
        fallbackBrowserSpeak(chunks.slice(cIdx).join(' '), item.lang, rate, {
          onEnd: () => {
            if (session === speechSessionId) playItem(idx + 1);
          },
        });
      };

      audio.onerror = handleFallback;
      audio.play().catch(handleFallback);
    };

    playSubChunk(0);
  };

  playItem(0);
}
