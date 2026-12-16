export interface WordPronunciationMatch {
  word: string;
  matched: boolean;
}

export interface PronunciationResult {
  transcript: string;
  accuracyPct: number;
  words: WordPronunciationMatch[];
  passed: boolean;
}

const NUMBER_WORD_MAP: Record<string, string> = {
  '0': 'zero',
  '1': 'one',
  '2': 'two',
  '3': 'three',
  '4': 'four',
  '5': 'five',
  '6': 'six',
  '7': 'seven',
  '8': 'eight',
  '9': 'nine',
  '10': 'ten',
  '11': 'eleven',
  '12': 'twelve',
  '15': 'fifteen',
  '20': 'twenty',
  '30': 'thirty',
  '80000': 'eighty thousand',
};

function normalizeEnglishTokens(raw: string): string[] {
  const expanded = raw
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/\bi'm\b/g, 'i am')
    .replace(/\blet's\b/g, 'let us')
    .replace(/\bdon't\b/g, 'do not')
    .replace(/\bcan't\b/g, 'cannot')
    .replace(/\bwhat's\b/g, 'what is')
    .replace(/\bit's\b/g, 'it is')
    .replace(/\bthere's\b/g, 'there is')
    .replace(/\bthat's\b/g, 'that is')
    .replace(/,/g, '')
    .replace(/[^a-z0-9'\s-]/g, ' ');

  return expanded
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((tok) => (NUMBER_WORD_MAP[tok] ? NUMBER_WORD_MAP[tok].split(' ') : [tok]));
}

export function gradeEnglishPronunciation(targetText: string, spokenTranscript: string): PronunciationResult {
  const rawDisplayWords = targetText.trim().split(/\s+/).filter(Boolean);
  const spokenTokens = normalizeEnglishTokens(spokenTranscript);
  const spokenSet = new Set(spokenTokens);

  let matchedCount = 0;
  const words: WordPronunciationMatch[] = rawDisplayWords.map((displayWord) => {
    const subTokens = normalizeEnglishTokens(displayWord);
    if (subTokens.length === 0) {
      return { word: displayWord, matched: true };
    }
    const hit = subTokens.every((t) => spokenSet.has(t));
    if (hit) matchedCount += 1;
    return { word: displayWord, matched: hit };
  });

  const denom = Math.max(1, rawDisplayWords.length);
  const accuracyPct = Math.round((matchedCount / denom) * 100);
  return {
    transcript: spokenTranscript,
    accuracyPct,
    words,
    passed: accuracyPct >= 65,
  };
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function listenAndGradeEnglish(
  targetSentence: string,
  callbacks: {
    onStart?: () => void;
    onResult: (res: PronunciationResult) => void;
    onError: (msg: string) => void;
    onEnd?: () => void;
  }
): () => void {
  const w = window as unknown as {
    SpeechRecognition?: new () => unknown;
    webkitSpeechRecognition?: new () => unknown;
  };
  const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!SpeechRec) {
    callbacks.onError(
      'Trình duyệt này chưa hỗ trợ chấm phát âm qua Micro (hãy mở bằng Chrome, Edge hoặc Safari mới nhất).'
    );
    callbacks.onEnd?.();
    return () => {};
  }

  const recognition = new SpeechRec() as {
    lang: string;
    interimResults: boolean;
    maxAlternatives: number;
    onstart: (() => void) | null;
    onend: (() => void) | null;
    onerror: ((e: { error?: string }) => void) | null;
    onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    start: () => void;
    stop: () => void;
  };

  let settled = false;
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 3;

  const safetyTimer = window.setTimeout(() => {
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  }, 8500);

  recognition.onstart = () => {
    callbacks.onStart?.();
  };

  recognition.onresult = (event) => {
    settled = true;
    window.clearTimeout(safetyTimer);
    const alts = event.results?.[0];
    let best: PronunciationResult | null = null;
    if (alts) {
      for (let i = 0; i < alts.length; i++) {
        const text = String(alts[i]?.transcript || '').trim();
        if (!text) continue;
        const graded = gradeEnglishPronunciation(targetSentence, text);
        if (!best || graded.accuracyPct > best.accuracyPct) {
          best = graded;
        }
      }
    }
    if (best) {
      callbacks.onResult(best);
    } else {
      callbacks.onError('Chưa nghe rõ câu tiếng Anh của bé, hãy bấm 🎙️ Nói thử và đọc to rõ hơn nhé!');
    }
  };

  recognition.onerror = (ev) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(safetyTimer);
    if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
      callbacks.onError('Hãy cho phép quyền Micro trên trình duyệt để Rồng Bim chấm phát âm cho bé nhé!');
    } else {
      callbacks.onError('Chưa nghe rõ giọng bé, hãy bấm 🎙️ và đọc sát micro hơn một chút nhé!');
    }
  };

  recognition.onend = () => {
    window.clearTimeout(safetyTimer);
    callbacks.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    window.clearTimeout(safetyTimer);
    callbacks.onError('Không thể bật Micro lúc này, vui lòng thử lại.');
    callbacks.onEnd?.();
  }

  return () => {
    window.clearTimeout(safetyTimer);
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}
