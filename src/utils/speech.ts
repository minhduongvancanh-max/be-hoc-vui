// Reliable natural TTS player (uses Microsoft Neural /api/tts MP3 with seamless bilingual Vi+En voice switching)
import { SubjectId } from '../types';

let currentAudio: HTMLAudioElement | null = null;
let currentOnEnd: (() => void) | null = null;
let speechSessionId = 0;

export interface SpeakOptions {
  onStart?: () => void;
  onEnd?: () => void;
  voice?: 'female' | 'male';
  subject?: SubjectId;
}

export interface SpeechSequenceItem {
  text: string;
  lang: 'vi-VN' | 'en-US';
  rate?: number;
  voice?: 'female' | 'male';
  subject?: SubjectId;
}

export interface BilingualSegment {
  text: string;
  lang: 'vi-VN' | 'en-US';
}

const VI_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const EXPLICIT_LISTENING_PROMPT_RE = /(^nghe\b|nghe và|listen\b)/i;

// Standalone Vietnamese names or Vietnamese no-diacritic syllables that should NOT be switched to English voice
const VI_PROPER_NAMES = new Set([
  'nam',
  'lan',
  'mai',
  'minh',
  'linh',
  'bim',
  'hoa',
  'an',
  'binh',
  'tuan',
  'huy',
  'trang',
  'vy',
  'ngoc',
  'khanh',
  'nhi',
  'bao',
  'han',
  'ha noi',
  'da nang',
  'hai phong',
  'da lat',
  'phu quoc',
  'viet nam',
]);

const VI_NON_DIACRITIC_WORDS = new Set([
  ...VI_PROPER_NAMES,
  'con',
  'ca',
  'ba',
  'ma',
  'me',
  'bo',
  'cha',
  'anh',
  'chi',
  'em',
  'ong',
  'co',
  'chu',
  'bac',
  'ban',
  'nhanh',
  'cham',
  'cao',
  'thap',
  'to',
  'nho',
  'xinh',
  'dep',
  'ngon',
  'vui',
  'buon',
  'cay',
  'la',
  'nha',
  'song',
  'nui',
  'bien',
  'troi',
  'may',
  'gio',
  'mua',
  'nang',
  'sang',
  'toi',
  'ngay',
  'dem',
  'hoc',
  'choi',
  'di',
  've',
  'an',
  'uong',
  'ngu',
  'chay',
  'bay',
  'boi',
  'oa',
  'oe',
  'ue',
  'uy',
  'ia',
  'ua',
  'ng',
  'ngh',
  'gh',
  'ch',
  'tr',
  'kh',
  'ph',
  'th',
  'nh',
  'gi',
  'qu',
  'cm',
  'dm',
  'mm',
  'km',
  'kg',
]);

/**
 * Smart language detector for quiz questions:
 * - Honors explicit speechLang when speechText is provided and contains no Vietnamese diacritics.
 * - Uses 'en-US' for pure-English prompts and 'vi-VN' when Vietnamese diacritics are present
 *   (bilingual splitting inside speakText will automatically switch voices for English spans!).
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
  subject?: SubjectId
): { text: string; lang: 'vi-VN' | 'en-US'; subject?: SubjectId } {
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
  return { text, lang, subject };
}

/**
 * Determines whether an English quiz option card should display an individual native pronunciation speaker button.
 * Excludes Vietnamese options, single-letter options, and spelling-trap questions (where 3 options are misspelled words).
 */
export function isSpeakableEnglishOption(optionText: string, promptText = ''): boolean {
  const clean = (optionText || '').trim();
  if (clean.length < 2) return false;
  if (VI_DIACRITIC_RE.test(clean)) return false;
  if (!/[a-zA-Z]{2,}/.test(clean)) return false;
  if (/chính tả|chữ cái còn thiếu|bắt đầu bằng chữ cái/i.test(promptText)) return false;
  if (VI_PROPER_NAMES.has(clean.toLowerCase())) return false;
  return true;
}

/**
 * Returns the best clean native English word or sentence to pronounce for an English question
 * on the post-answer feedback panel ("Nghe phát âm chuẩn").
 */
export function getEnglishPronunciationTarget(question: {
  prompt: string;
  correctAnswer: string;
  speechText?: string;
}): string | null {
  const st = (question.speechText || '').trim();
  if (st && !VI_DIACRITIC_RE.test(st) && /[a-zA-Z]{2,}/.test(st)) {
    return st;
  }
  const ca = (question.correctAnswer || '').trim();
  if (ca.length >= 2 && !VI_DIACRITIC_RE.test(ca) && /[a-zA-Z]{2,}/.test(ca) && !VI_PROPER_NAMES.has(ca.toLowerCase())) {
    // If prompt has a fill-in-the-blank English sentence in quotes, fill it so child hears the full sentence!
    const quoteMatch = (question.prompt || '').match(/"([^"]*(?:___|_)[^"]*)"/);
    if (quoteMatch && !VI_DIACRITIC_RE.test(quoteMatch[1])) {
      if (quoteMatch[1].includes('___')) {
        return quoteMatch[1].replace(/___+/g, ca);
      }
    }
    return ca.replace(/\s*→\s*/g, ' to ').replace(/\s*\/\s*/g, ', ');
  }
  // If answer is Vietnamese (e.g. Anh -> Việt: 'Từ tiếng Anh "apple" có nghĩa tiếng Việt là gì?'), extract the English quote!
  const quotes = Array.from((question.prompt || '').matchAll(/"([^"]+)"/g))
    .map((m) => m[1].trim())
    .filter((q) => !VI_DIACRITIC_RE.test(q) && /[a-zA-Z]{2,}/.test(q) && !q.includes('_'));
  if (quotes.length > 0) {
    return quotes[0];
  }
  return null;
}

export function unlockSpeechAudio() {
  if (typeof window === 'undefined') return;
  try {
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
    const preferred = ['jenny', 'aria', 'guy', 'samantha', 'google us english', 'zira', 'david'];
    for (const kw of preferred) {
      const hit = candidates.find((v) => v.name.toLowerCase().includes(kw));
      if (hit) return hit;
    }
  }
  return candidates[0];
}

function fallbackBrowserSpeakSegments(
  segments: BilingualSegment[],
  rate: number,
  options?: SpeakOptions
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || segments.length === 0) {
    options?.onEnd?.();
    return;
  }
  const session = speechSessionId;
  window.speechSynthesis.cancel();

  const playAt = (idx: number) => {
    if (session !== speechSessionId) return;
    if (idx >= segments.length) {
      currentOnEnd = null;
      options?.onEnd?.();
      return;
    }
    const seg = segments[idx];
    const matched = pickBestBrowserVoice(seg.lang);
    if (seg.lang.startsWith('vi') && !matched) {
      playAt(idx + 1);
      return;
    }
    const utter = new SpeechSynthesisUtterance(seg.text);
    utter.lang = seg.lang;
    utter.rate = seg.lang.startsWith('en') ? Math.min(rate, 0.9) : rate;
    if (matched) utter.voice = matched;
    if (idx === 0) {
      utter.onstart = () => options?.onStart?.();
    }
    utter.onend = () => {
      if (session === speechSessionId) playAt(idx + 1);
    };
    utter.onerror = () => {
      if (session === speechSessionId) playAt(idx + 1);
    };
    window.speechSynthesis.speak(utter);
  };

  window.setTimeout(() => playAt(0), 60);
}

function stripDecorations(text: string): string {
  return String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, ' ')
    .replace(/[•·★☆✓✗✕]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeEnglishSegment(text: string): string {
  let out = stripDecorations(text);
  if (!out) return '';

  // Masked spelling words like "c_t" or "a_ple" -> spell letters clearly with "blank"
  if (/^[a-zA-Z]+_[a-zA-Z]+$/.test(out)) {
    const [left, right] = out.split('_');
    const spell = (s: string) => s.toUpperCase().split('').join(', ');
    return `${spell(left)}, blank, ${spell(right)}`;
  }

  out = out
    .replace(/\b([a-zA-Z]+)_([a-zA-Z]+)\b/g, (_m, l, r) => {
      const spell = (s: string) => s.toUpperCase().split('').join(', ');
      return `${spell(String(l))}, blank, ${spell(String(r))}`;
    })
    .replace(/_{2,}|\.{3,}/g, ' blank ')
    .replace(/\s*→\s*/g, ', ')
    .replace(/([a-zA-Z])\s*\/\s*([a-zA-Z])/g, '$1, or $2')
    .replace(/[←↔]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  // Single English letter like "B" or "a" -> uppercase with period so TTS pronounces the alphabet letter name
  if (/^[a-zA-Z]$/.test(out)) {
    return `${out.toUpperCase()}.`;
  }
  return out;
}

export function normalizeSpeechText(
  text: string,
  lang: 'vi-VN' | 'en-US' = 'vi-VN'
): string {
  if (lang.startsWith('en')) {
    return normalizeEnglishSegment(text);
  }

  let out = stripDecorations(text).replace(/[→←↔]/g, ' ');
  if (!out) return '';

  // Masked single missing letter in English spelling words like "c_t" -> "c, ô trống, t"
  out = out.replace(/\b([a-zA-Z]+)_([a-zA-Z]+)\b/g, '$1, ô trống, $2');

  // 1. Join space-separated thousands so "32 000" is read as "ba mươi hai nghìn"
  out = out.replace(/\b(\d{1,3})\s+(\d{3})(?:\s+(\d{3}))?\b/g, (_m, a, b, c) =>
    c ? `${a}${b}${c}` : `${a}${b}`
  );

  // 2. Roman numerals for centuries (e.g. "thế kỷ XXI")
  out = out
    .replace(/thế kỷ\s+XXII\b/gi, 'thế kỷ 22')
    .replace(/thế kỷ\s+XXI\b/gi, 'thế kỷ 21')
    .replace(/thế kỷ\s+XX\b/gi, 'thế kỷ 20')
    .replace(/thế kỷ\s+XIX\b/gi, 'thế kỷ 19');

  // 3. Vietnamese spelling letter pairs so letters are pronounced in proper Vietnamese phonics
  out = out
    .replace(/\bc\s*\/\s*k\b/gi, 'cờ hay ca')
    .replace(/\bg\s*\/\s*gh\b/gi, 'gờ đơn hay gờ ghép')
    .replace(/\bng\s*\/\s*ngh\b/gi, 'ngờ đơn hay ngờ ghép')
    .replace(/\bs\s*\/\s*x\b/gi, 'sờ nặng hay xờ nhẹ')
    .replace(/\bl\s*\/\s*n\b/gi, 'lờ hay nờ')
    .replace(/\bch\s*\/\s*tr\b/gi, 'chờ nhẹ hay trờ nặng')
    .replace(/Điền\s+"g"\s+hay\s+"gh"/gi, 'Điền gờ đơn hay gờ ghép')
    .replace(/Điền\s+"ng"\s+hay\s+"ngh"/gi, 'Điền ngờ đơn hay ngờ ghép')
    .replace(/Điền\s+"c"\s+hay\s+"k"/gi, 'Điền cờ hay ca')
    .replace(/Điền\s+"l"\s+hay\s+"n"/gi, 'Điền lờ hay nờ')
    .replace(/Điền\s+"s"\s+hay\s+"x"/gi, 'Điền sờ nặng hay xờ nhẹ')
    .replace(/Điền\s+"ch"\s+hay\s+"tr"/gi, 'Điền chờ nhẹ hay trờ nặng');

  // Remove tone symbol hints in parentheses like (´), (ˀ), (?), (!)
  out = out.replace(/\([´`ˀ˜.?!"\s]{1,4}\)/g, '');

  // 4. Protect range phrases like "Lớp 1–5", "Ải 1-5", "2-3 chữ số"
  out = out.replace(
    /(^|[^\p{L}])(Lớp|Ải|Chặng|Bài|Câu|Tầng|Mốc|Chương|Phần|Tuần|Ngày|Tháng)\s+(\d+)\s*[-–—−]\s*(\d+)\b/giu,
    '$1$2 $3 đến $4'
  );
  out = out.replace(
    /\b(\d+)\s*[-–—−]\s*(\d+)\s+(chữ số|lần|phút|giây|giờ|ngày|tuần|tháng|năm|câu|bài|bạn|cái|con|quả|quyển|viên|tiếng|từ|đoạn|môn)\b/giu,
    '$1 đến $2 $3'
  );

  // 5. Measurement units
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

  // 6. Fractions like "1/3" -> "1 phần 3"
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

  // 11. Comparisons and equality (use "nghĩa là" when "=" sits between words rather than numbers)
  out = out.replace(/≥|>=/g, ' lớn hơn hoặc bằng ');
  out = out.replace(/≤|<=/g, ' bé hơn hoặc bằng ');
  out = out.replace(/>/g, ' lớn hơn ');
  out = out.replace(/</g, ' bé hơn ');
  out = out.replace(/([^\d\s?□])\s*=\s*([^\d\s?□])/g, '$1 nghĩa là $2');
  out = out.replace(/=/g, ' bằng ');

  // 12. Percent
  out = out.replace(/(\d+)\s*%/g, '$1 phần trăm');

  return out.replace(/\s+/g, ' ').trim();
}

function isEnglishSpanCandidate(rawSpan: string, isEnglishContext: boolean): boolean {
  const trimmed = rawSpan.trim().replace(/^[.,!?;:]+|[.,!?;:]+$/g, '').trim();
  if (!trimmed) return false;
  if (VI_DIACRITIC_RE.test(trimmed)) return false;
  if (!/[a-zA-Z]/.test(trimmed)) return false;
  // Exclude pure math expressions like "x + 5"
  if (/^[\d\s+\-*/=<>().:?_]+$/.test(trimmed)) return false;

  const lower = trimmed.toLowerCase();
  if (VI_PROPER_NAMES.has(lower)) return false;

  if (isEnglishContext) {
    return true;
  }

  // Outside explicit English subject, only switch to English for clear multi-word English sentences
  // or words not in our Vietnamese non-diacritic stoplist when English markers appear nearby.
  const words = lower.split(/[^a-z']+/).filter(Boolean);
  if (words.length === 0) return false;
  if (words.every((w) => VI_NON_DIACRITIC_WORDS.has(w))) return false;
  return words.length >= 2 || /^[a-z]+'[a-z]+$/i.test(trimmed);
}

/**
 * Splits mixed Vietnamese + English educational text into clean alternating voice segments
 * so Vietnamese instructions are read by `vi-VN-HoaiMyNeural` and English words/sentences
 * are read by native American teacher voice `en-US-JennyNeural`.
 */
export function splitBilingualSegments(
  rawText: string,
  baseLang: 'vi-VN' | 'en-US' = 'vi-VN',
  subject?: SubjectId
): BilingualSegment[] {
  const clean = stripDecorations(rawText);
  if (!clean) return [];

  // Math and Vietnamese subjects are strictly monolingual Vietnamese
  if (subject === 'math' || subject === 'vietnamese') {
    const vi = normalizeSpeechText(clean, 'vi-VN');
    return vi ? [{ text: vi, lang: 'vi-VN' }] : [];
  }

  // Pure English string (no Vietnamese diacritics)
  if (!VI_DIACRITIC_RE.test(clean) && (baseLang.startsWith('en') || subject === 'english')) {
    const en = normalizeEnglishSegment(clean);
    return en ? [{ text: en, lang: 'en-US' }] : [];
  }

  const isEnglishContext =
    subject === 'english' ||
    baseLang.startsWith('en') ||
    /tiếng anh|english|phonics|odd one out/i.test(clean);

  if (!isEnglishContext && !/"[^"]*[a-zA-Z]{2,}[^"]*"/.test(clean)) {
    const vi = normalizeSpeechText(clean, 'vi-VN');
    return vi ? [{ text: vi, lang: 'vi-VN' }] : [];
  }

  // Replace " = " between quoted translations with " nghĩa là " before tokenizing
  const prepared = clean.replace(/"\s*=\s*"/g, '" nghĩa là "');

  // Match English spans inside Vietnamese text:
  // 1) Double-quoted ASCII spans: "What color is the sky?", "Red", "This is my ___.", "c_t"
  // 2) Parenthesized ASCII spans: (Odd one out), (visited, played), (go → went, see → saw)
  // 3) Trailing ASCII word list after colon in English context: ": apple, banana, orange, cat"
  // 4) Unquoted ASCII English phrase right before a Vietnamese parenthesized gloss: "Hello / Hi (Xin chào)"
  const spanRegex =
    /"([^"\n]*[A-Za-z][^"\n]*)"|“([^”\n]*[A-Za-z][^”\n]*)”|\(([A-Za-z][A-Za-z0-9\s'/,→._-]{1,80})\)|(?<=:\s*)([A-Za-z][A-Za-z0-9\s,'/_-]{2,120})(?=$|[.?!])|([A-Za-z][A-Za-z0-9'/-]*(?:\s*(?:\/|→|,|\s)\s*[A-Za-z][A-Za-z0-9'/-]*)*)(?=\s*\([^)]*[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])/g;

  const rawParts: Array<{ text: string; lang: 'vi-VN' | 'en-US' }> = [];
  let cursor = 0;

  for (const match of prepared.matchAll(spanRegex)) {
    const fullMatch = match[0];
    const matchIndex = match.index ?? 0;
    const inner = (match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5] ?? '').trim();

    if (!isEnglishSpanCandidate(inner, isEnglishContext)) {
      continue;
    }

    if (matchIndex > cursor) {
      rawParts.push({ text: prepared.slice(cursor, matchIndex), lang: 'vi-VN' });
    }
    rawParts.push({ text: inner, lang: 'en-US' });
    cursor = matchIndex + fullMatch.length;
  }

  if (cursor < prepared.length) {
    rawParts.push({ text: prepared.slice(cursor), lang: 'vi-VN' });
  }

  const normalizedSegments: BilingualSegment[] = [];
  for (const part of rawParts) {
    // Skip punctuation-only Vietnamese connectors like ":" or "." or "," between segments
    const stripped = part.text.replace(/^[\s.,;:!?()[\]"“”'-]+|[\s.,;:!?()[\]"“”'-]+$/g, '');
    if (!stripped && !/\d/.test(part.text)) continue;

    const norm =
      part.lang === 'en-US'
        ? normalizeEnglishSegment(part.text)
        : normalizeSpeechText(part.text, 'vi-VN');
    if (!norm) continue;

    const prev = normalizedSegments[normalizedSegments.length - 1];
    if (prev && prev.lang === part.lang) {
      prev.text = `${prev.text}, ${norm}`.replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
    } else {
      normalizedSegments.push({ text: norm, lang: part.lang });
    }
  }

  if (normalizedSegments.length === 0) {
    const fallback = normalizeSpeechText(clean, baseLang);
    return fallback ? [{ text: fallback, lang: baseLang }] : [];
  }
  return normalizedSegments;
}

function buildTtsUrl(
  segments: BilingualSegment[],
  isSlow: boolean,
  voice?: 'female' | 'male'
): string {
  const voiceParam = voice === 'male' ? '&voice=male' : '';
  const slowParam = isSlow ? '1' : '0';
  if (segments.length === 1) {
    const shortLang = segments[0].lang.startsWith('en') ? 'en' : 'vi';
    return `/api/tts?lang=${shortLang}&slow=${slowParam}${voiceParam}&v=4&q=${encodeURIComponent(
      segments[0].text
    )}`;
  }
  const payload = segments.map((s) => ({
    t: s.text,
    l: s.lang.startsWith('en') ? 'en' : 'vi',
  }));
  return `/api/tts?slow=${slowParam}${voiceParam}&v=4&segs=${encodeURIComponent(
    JSON.stringify(payload)
  )}`;
}

function groupSegmentsIntoBatches(segments: BilingualSegment[], maxChars = 380): BilingualSegment[][] {
  const batches: BilingualSegment[][] = [];
  let current: BilingualSegment[] = [];
  let currentLen = 0;

  for (const seg of segments) {
    if (seg.text.length > maxChars) {
      if (current.length > 0) {
        batches.push(current);
        current = [];
        currentLen = 0;
      }
      for (const sub of splitChunks(seg.text, maxChars)) {
        batches.push([{ text: sub, lang: seg.lang }]);
      }
      continue;
    }
    if (current.length > 0 && (currentLen + seg.text.length > maxChars || current.length >= 12)) {
      batches.push(current);
      current = [];
      currentLen = 0;
    }
    current.push(seg);
    currentLen += seg.text.length;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

export async function speakText(
  text: string,
  lang: 'vi-VN' | 'en-US' = 'vi-VN',
  rate = 0.96,
  options?: SpeakOptions
): Promise<void> {
  const segments = splitBilingualSegments(text, lang, options?.subject);
  if (segments.length === 0) return;

  stopSpeaking();
  const session = speechSessionId;
  const isSlow = rate < 0.8;
  const batches = groupSegmentsIntoBatches(segments, 380);
  currentOnEnd = options?.onEnd || null;

  const playBatch = (index: number) => {
    if (session !== speechSessionId) return;
    if (index >= batches.length) {
      currentAudio = null;
      const cb = currentOnEnd;
      currentOnEnd = null;
      cb?.();
      return;
    }

    const url = buildTtsUrl(batches[index], isSlow, options?.voice);
    const audio = new Audio(url);
    audio.playbackRate = 1.0;
    currentAudio = audio;

    if (index === 0) {
      audio.onplay = () => {
        if (session === speechSessionId) options?.onStart?.();
      };
    }

    audio.onended = () => {
      if (session === speechSessionId && currentAudio === audio) {
        playBatch(index + 1);
      }
    };

    const handleError = () => {
      if (session === speechSessionId && currentAudio === audio) {
        currentAudio = null;
        const remaining = batches.slice(index).flat();
        fallbackBrowserSpeakSegments(remaining, rate, options);
      }
    };

    audio.onerror = handleError;
    audio.play().catch(handleError);
  };

  playBatch(0);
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
    const segments = splitBilingualSegments(item.text, item.lang, item.subject);
    if (segments.length === 0) {
      playItem(idx + 1);
      return;
    }

    callbacks?.onItemStart?.(idx);
    const rate = item.rate ?? 0.94;
    const isSlow = rate < 0.8;
    const batches = groupSegmentsIntoBatches(segments, 380);

    const playSubBatch = (bIdx: number) => {
      if (session !== speechSessionId) return;
      if (bIdx >= batches.length) {
        window.setTimeout(() => {
          if (session === speechSessionId) playItem(idx + 1);
        }, 220);
        return;
      }

      const url = buildTtsUrl(batches[bIdx], isSlow, item.voice);
      const audio = new Audio(url);
      audio.playbackRate = 1.0;
      currentAudio = audio;

      audio.onended = () => {
        if (session === speechSessionId && currentAudio === audio) {
          playSubBatch(bIdx + 1);
        }
      };

      const handleFallback = () => {
        if (session !== speechSessionId || currentAudio !== audio) return;
        currentAudio = null;
        const remaining = batches.slice(bIdx).flat();
        fallbackBrowserSpeakSegments(remaining, rate, {
          onEnd: () => {
            if (session === speechSessionId) playItem(idx + 1);
          },
        });
      };

      audio.onerror = handleFallback;
      audio.play().catch(handleFallback);
    };

    playSubBatch(0);
  };

  playItem(0);
}
