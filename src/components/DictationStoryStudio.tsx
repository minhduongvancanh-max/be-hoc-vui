import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Delete,
  Eye,
  EyeOff,
  Headphones,
  Keyboard,
  PenLine,
  Puzzle,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { Grade, LessonProgress } from '../types';
import { DICTATION_BY_GRADE, DIALOGUES_BY_GRADE, STORIES_BY_GRADE } from '../data/literacyContent';
import { seededShuffle } from '../data/placementGenerator';
import { speakSequence, speakText, stopSpeaking } from '../utils/speech';
import { playCorrectSound, playSuccessFanfare, playWrongSound } from '../utils/sound';
import { ConfettiBurst } from './ConfettiBurst';

export type StudioMode = 'dictation' | 'story' | 'listening';

interface DictationStoryStudioProps {
  initialGrade: Grade;
  initialMode: StudioMode;
  progressMap?: Record<string, LessonProgress>;
  onExit: () => void;
  onOpenCertificate?: (title: string, subtitle: string, badgeText?: string, grade?: Grade) => void;
  onRewardStars: (payload: {
    lessonId: string;
    lessonTitle: string;
    subject: 'vietnamese' | 'english';
    grade: Grade;
    score: number;
    totalQuestions: number;
  }) => Promise<void>;
}

interface DictDiffWord {
  expected: string;
  got: string;
  ok: boolean;
}

function normalizeDictWord(w: string): string {
  return w
    .replace(/^[.,!?;:"'“”‘’()…\-–—]+|[.,!?;:"'“”‘’()…\-–—]+$/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Punctuation-tolerant LCS alignment for Vietnamese dictation:
 * - Ignoring trailing punctuation (e.g. "." or ",") avoids unfair false negatives.
 * - LCS alignment ensures skipping 1 word in the middle only highlights that 1 missing word
 *   instead of shifting and turning the entire rest of the sentence red.
 */
function alignDictationWords(expectedSentence: string, typedSentence: string): {
  words: DictDiffWord[];
  extraWords: string[];
  allCorrect: boolean;
} {
  const expectedRaw = expectedSentence.trim().split(/\s+/).filter(Boolean);
  const actualRaw = typedSentence
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[.,!?;:"'“”‘’()…\-–—]+|[.,!?;:"'“”‘’()…\-–—]+$/g, ''))
    .filter(Boolean);

  const m = expectedRaw.length;
  const n = actualRaw.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    const expNorm = normalizeDictWord(expectedRaw[i]);
    for (let j = n - 1; j >= 0; j--) {
      if (expNorm === normalizeDictWord(actualRaw[j])) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  // Backtrack LCS to collect matched pairs (expIdx -> actIdx)
  const matchedExpToAct = new Map<number, number>();
  const usedAct = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (normalizeDictWord(expectedRaw[i]) === normalizeDictWord(actualRaw[j])) {
      matchedExpToAct.set(i, j);
      usedAct.add(j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  // Assign unmatched actual words between matched anchors to unmatched expected slots
  const words: DictDiffWord[] = expectedRaw.map((exp, idx) => {
    const actIdx = matchedExpToAct.get(idx);
    if (actIdx !== undefined) {
      return { expected: exp, got: actualRaw[actIdx], ok: true };
    }
    return { expected: exp, got: '', ok: false };
  });

  const extraWords: string[] = [];
  // Pair leftover actual words into nearby unmatched expected slots so typos show "ciến → kiến"
  for (let actIdx = 0; actIdx < n; actIdx++) {
    if (usedAct.has(actIdx)) continue;
    // Find nearest unmatched expected slot around proportional position
    let bestSlot = -1;
    let bestDist = Infinity;
    for (let expIdx = 0; expIdx < m; expIdx++) {
      if (!words[expIdx].ok && !words[expIdx].got) {
        const dist = Math.abs(expIdx - actIdx);
        if (dist < bestDist) {
          bestDist = dist;
          bestSlot = expIdx;
        }
      }
    }
    if (bestSlot >= 0) {
      words[bestSlot].got = actualRaw[actIdx];
    } else {
      extraWords.push(actualRaw[actIdx]);
    }
  }

  const allCorrect = words.every((w) => w.ok) && extraWords.length === 0;
  return { words, extraWords, allCorrect };
}

export const DictationStoryStudio: React.FC<DictationStoryStudioProps> = ({
  initialGrade,
  initialMode,
  progressMap = {},
  onExit,
  onOpenCertificate,
  onRewardStars,
}) => {
  const [grade, setGrade] = useState<Grade>(initialGrade);
  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [celebrate, setCelebrate] = useState(false);
  const topRef = useRef<HTMLDivElement | null>(null);

  function scrollToStudioTop() {
    window.requestAnimationFrame(() => {
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  // Audio playback state (enables live highlight + Stop button)
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeStoryPara, setActiveStoryPara] = useState<number | null>(null);
  const [activeDialogueLine, setActiveDialogueLine] = useState<number | null>(null);

  // Dictation states
  const [dictIdx, setDictIdx] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [usedChipIds, setUsedChipIds] = useState<number[]>([]);
  const [dictInputMode, setDictInputMode] = useState<'chips' | 'keyboard'>(initialGrade <= 2 ? 'chips' : 'keyboard');
  const [dictChecked, setDictChecked] = useState(false);
  const [dictPassedIds, setDictPassedIds] = useState<Record<string, boolean>>({});
  const [dictSaved, setDictSaved] = useState(false);

  // Story states (2 stories per grade!)
  const [storyIdx, setStoryIdx] = useState(0);
  const [storyAnswers, setStoryAnswers] = useState<Record<number, string>>({});
  const [storySaved, setStorySaved] = useState(false);

  // English Listening states (2 dialogues per grade!)
  const [dialogueIdx, setDialogueIdx] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);
  const [listenAnswers, setListenAnswers] = useState<Record<number, string>>({});
  const [listenSaved, setListenSaved] = useState(false);

  function haltAudio() {
    stopSpeaking();
    setIsSpeaking(false);
    setActiveStoryPara(null);
    setActiveDialogueLine(null);
  }

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  // Reset states when grade or mode changes
  useEffect(() => {
    haltAudio();
    setDictIdx(0);
    setTypedText('');
    setUsedChipIds([]);
    setDictInputMode(grade <= 2 ? 'chips' : 'keyboard');
    setDictChecked(false);
    setDictPassedIds({});
    setDictSaved(false);
    setStoryIdx(0);
    setStoryAnswers({});
    setStorySaved(false);
    setDialogueIdx(0);
    setShowTranscript(false);
    setListenAnswers({});
    setListenSaved(false);
  }, [grade, mode]);

  const dictList = DICTATION_BY_GRADE[grade];
  const currentDict = dictList[dictIdx];
  const allChips = useMemo(() => {
    if (!currentDict) return [];
    const combined = [...currentDict.wordChips, ...currentDict.distractorChips];
    return seededShuffle(combined, `chips-${currentDict.id}`);
  }, [currentDict]);

  const stories = STORIES_BY_GRADE[grade];
  const story = stories[storyIdx] || stories[0];
  const dialogues = DIALOGUES_BY_GRADE[grade];
  const dialogue = dialogues[dialogueIdx] || dialogues[0];

  // Deterministically shuffled options for every story & dialogue question (fixes all-answer-at-A bug!)
  const storyOptionSets = useMemo(
    () =>
      story.questions.map((q, qIdx) =>
        seededShuffle(q.options, `story-opt-${story.id}-${qIdx}`)
      ),
    [story]
  );

  const dialogueOptionSets = useMemo(
    () =>
      dialogue.questions.map((q, qIdx) =>
        seededShuffle(q.options, `dial-opt-${dialogue.id}-${qIdx}`)
      ),
    [dialogue]
  );

  function triggerCelebrate() {
    playSuccessFanfare();
    setCelebrate(true);
    window.setTimeout(() => setCelebrate(false), 2400);
  }

  const dictDiff = useMemo(() => {
    if (!currentDict) return { words: [], extraWords: [], allCorrect: false };
    return alignDictationWords(currentDict.sentence, typedText);
  }, [currentDict, typedText]);

  const dictScore = Object.values(dictPassedIds).filter(Boolean).length;

  function speakDictation(rate: number) {
    if (!currentDict) return;
    setIsSpeaking(true);
    void speakText(currentDict.sentence, 'vi-VN', rate, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }

  function handleChipTap(chip: string, chipIndex: number) {
    if (dictChecked || usedChipIds.includes(chipIndex)) return;
    setUsedChipIds((prev) => [...prev, chipIndex]);
    setTypedText((prev) => (prev.trim() ? `${prev.trim()} ${chip}` : chip));
  }

  function handleBackspaceWord() {
    if (dictChecked) return;
    const parts = typedText.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return;
    parts.pop();
    setTypedText(parts.join(' '));
    setUsedChipIds((prev) => prev.slice(0, -1));
  }

  function handleClearDictation() {
    setTypedText('');
    setUsedChipIds([]);
  }

  function handleCheckDictation() {
    if (!typedText.trim() || dictChecked || !currentDict) return;
    haltAudio();
    setDictChecked(true);
    if (dictDiff.allCorrect) {
      playCorrectSound();
      setDictPassedIds((prev) => ({ ...prev, [currentDict.id]: true }));
    } else {
      playWrongSound();
    }
  }

  function handleRetryCurrentDictation() {
    setTypedText('');
    setUsedChipIds([]);
    setDictChecked(false);
  }

  async function handleNextDictation() {
    haltAudio();
    if (dictIdx + 1 < dictList.length) {
      setDictIdx((i) => i + 1);
      setTypedText('');
      setUsedChipIds([]);
      setDictChecked(false);
      return;
    }
    if (!dictSaved) {
      setDictSaved(true);
      const finalScore = Object.values(dictPassedIds).filter(Boolean).length;
      if (finalScore >= 2) triggerCelebrate();
      await onRewardStars({
        lessonId: `studio-dictation-g${grade}`,
        lessonTitle: `Nghe – Viết Chính Tả · Lớp ${grade}`,
        subject: 'vietnamese',
        grade,
        score: finalScore,
        totalQuestions: dictList.length,
      }).catch(() => {});
    }
  }

  function speakStoryParagraphs(rate: number) {
    setIsSpeaking(true);
    setActiveStoryPara(0);
    const items = story.paragraphs.map((p, idx) => ({
      text: idx === 0 ? `${story.title}. ${p}` : p,
      lang: 'vi-VN' as const,
      rate,
      voice: 'female' as const,
    }));
    speakSequence(items, {
      onItemStart: (pIdx) => {
        setIsSpeaking(true);
        setActiveStoryPara(pIdx);
      },
      onEnd: () => {
        setIsSpeaking(false);
        setActiveStoryPara(null);
      },
    });
  }

  async function handleStoryChoice(qIdx: number, opt: string) {
    if (storyAnswers[qIdx]) return;
    const isRight = opt === story.questions[qIdx].correctAnswer;
    if (isRight) playCorrectSound();
    else playWrongSound();

    const next = { ...storyAnswers, [qIdx]: opt };
    setStoryAnswers(next);

    if (Object.keys(next).length === story.questions.length && !storySaved) {
      setStorySaved(true);
      const sc = story.questions.filter((q, i) => next[i] === q.correctAnswer).length;
      if (sc >= 2) triggerCelebrate();
      await onRewardStars({
        lessonId: `studio-${story.id}`,
        lessonTitle: `Đọc hiểu: ${story.title} · Lớp ${grade}`,
        subject: 'vietnamese',
        grade,
        score: sc,
        totalQuestions: story.questions.length,
      }).catch(() => {});
    }
  }

  function speakDialogueConversation(rate: number) {
    setIsSpeaking(true);
    setActiveDialogueLine(0);
    const items = dialogue.lines.map((line) => ({
      text: line.text,
      lang: 'en-US' as const,
      rate,
      voice: line.voice,
    }));
    speakSequence(items, {
      onItemStart: (lIdx) => {
        setIsSpeaking(true);
        setActiveDialogueLine(lIdx);
      },
      onEnd: () => {
        setIsSpeaking(false);
        setActiveDialogueLine(null);
      },
    });
  }

  async function handleListenChoice(qIdx: number, opt: string) {
    if (listenAnswers[qIdx]) return;
    const isRight = opt === dialogue.questions[qIdx].correctAnswer;
    if (isRight) playCorrectSound();
    else playWrongSound();

    const next = { ...listenAnswers, [qIdx]: opt };
    setListenAnswers(next);

    if (Object.keys(next).length === dialogue.questions.length && !listenSaved) {
      setListenSaved(true);
      const sc = dialogue.questions.filter((q, i) => next[i] === q.correctAnswer).length;
      if (sc >= 2) triggerCelebrate();
      await onRewardStars({
        lessonId: `studio-${dialogue.id}`,
        lessonTitle: `Nghe Tiếng Anh: ${dialogue.title} · Lớp ${grade}`,
        subject: 'english',
        grade,
        score: sc,
        totalQuestions: dialogue.questions.length,
      }).catch(() => {});
    }
  }

  const storyScore = story.questions.filter((q, i) => storyAnswers[i] === q.correctAnswer).length;
  const listenScore = dialogue.questions.filter((q, i) => listenAnswers[i] === q.correctAnswer).length;
  const dictDoneStars = progressMap[`studio-dictation-g${grade}`]?.stars ?? 0;

  return (
    <div ref={topRef} className="max-w-3xl mx-auto space-y-4 pb-6 animate-pop">
      <ConfettiBurst active={celebrate} />

      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => {
            haltAudio();
            onExit();
          }}
          className="px-3.5 py-2 rounded-2xl bg-white border-2 border-slate-200 font-black text-xs text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại Bản đồ
        </button>

        <div className="flex items-center gap-1 bg-white/95 p-1 rounded-2xl border-2 border-amber-200">
          {([1, 2, 3, 4, 5] as Grade[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGrade(g)}
              className={`px-2.5 py-1 rounded-xl text-xs font-black cursor-pointer ${
                g === grade ? 'bg-amber-500 text-white' : 'text-slate-600 hover:bg-amber-50'
              }`}
            >
              L{g}
            </button>
          ))}
        </div>
      </div>

      {/* 3 Studio Tabs */}
      <div className="grid grid-cols-3 gap-2 bg-white/95 p-1.5 rounded-2xl border-2 border-slate-200 shadow-xs">
        <button
          type="button"
          onClick={() => setMode('dictation')}
          className={`py-2.5 px-2 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all border-2 ${
            mode === 'dictation'
              ? 'bg-amber-500 border-amber-700 text-white shadow-sm'
              : 'bg-transparent border-transparent text-slate-600 hover:bg-amber-50/70'
          }`}
        >
          <PenLine className="w-4 h-4 shrink-0" />
          <span>Chính tả</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('story')}
          className={`py-2.5 px-2 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all border-2 ${
            mode === 'story'
              ? 'bg-sky-500 border-sky-700 text-white shadow-sm'
              : 'bg-transparent border-transparent text-slate-600 hover:bg-sky-50/70'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>Đọc truyện</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('listening')}
          className={`py-2.5 px-2 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all border-2 ${
            mode === 'listening'
              ? 'bg-emerald-500 border-emerald-700 text-white shadow-sm'
              : 'bg-transparent border-transparent text-slate-600 hover:bg-emerald-50/70'
          }`}
        >
          <Headphones className="w-4 h-4 shrink-0" />
          <span>Nghe Anh</span>
        </button>
      </div>

      {/* ================= MODE 1: VIETNAMESE DICTATION ================= */}
      {mode === 'dictation' && currentDict && (
        <div className="bg-white rounded-[2rem] border-4 border-amber-200 shadow-xl p-5 sm:p-7 space-y-5">
          {dictSaved ? (
            <div className="text-center py-5 space-y-4">
              <div className="text-5xl">✍️🏆</div>
              <h3 className="text-2xl font-black text-slate-800">
                Hoàn thành bài Chính Tả Lớp {grade}!
              </h3>
              <p className="text-slate-600 font-bold text-sm sm:text-base">
                Bé viết đúng hoàn toàn{' '}
                <span className="text-emerald-600 font-black">
                  {dictScore}/{dictList.length}
                </span>{' '}
                câu chính tả!
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-1">
                {onOpenCertificate && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCertificate(
                        `Bậc Thầy Chính Tả Lớp ${grade}`,
                        `Hoàn thành xuất sắc bài Nghe – Viết Chính Tả Tiếng Việt Lớp ${grade} (${dictScore}/${dictList.length} câu chuẩn 100%).`,
                        '✍️ CHÍNH TẢ XUẤT SẮC',
                        grade
                      )
                    }
                    className="mc-btn mc-btn-gold px-5 py-3 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    Nhận Giấy Khen PNG
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDictIdx(0);
                    setTypedText('');
                    setUsedChipIds([]);
                    setDictChecked(false);
                    setDictPassedIds({});
                    setDictSaved(false);
                  }}
                  className="mc-btn mc-btn-emerald px-5 py-3 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Luyện viết lại
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-black text-xs">
                    ✍️ Chính Tả · Câu {dictIdx + 1}/{dictList.length}
                  </span>
                  {dictDoneStars > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-black text-[11px]">
                      ✅ Kỷ lục: {'⭐'.repeat(dictDoneStars)}
                    </span>
                  )}
                </div>
                <span className="text-xs font-extrabold text-slate-500">{currentDict.focusRule}</span>
              </div>

              {/* Audio dictation buttons */}
              <div className="p-4 rounded-2xl bg-amber-50/80 border-2 border-amber-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-sm font-extrabold text-amber-950">
                  🔊 Bấm nghe cô Hoài My đọc, rồi gõ hoặc chọn thẻ tiếng đúng chính tả:
                </p>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => speakDictation(0.94)}
                    className="mc-btn mc-btn-diamond px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    Nghe đọc
                  </button>
                  <button
                    type="button"
                    onClick={() => speakDictation(0.68)}
                    className="mc-btn mc-btn-emerald px-3.5 py-2 text-xs cursor-pointer"
                  >
                    🐢 Chậm
                  </button>
                  {isSpeaking && (
                    <button
                      type="button"
                      onClick={haltAudio}
                      className="px-3 py-2 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-rose-600" /> Dừng
                    </button>
                  )}
                </div>
              </div>

              {/* Input Mode Switcher: Tap Chips (with spelling traps) vs Pure Keyboard */}
              {!dictChecked && (
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
                    <button
                      type="button"
                      onClick={() => setDictInputMode('chips')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                        dictInputMode === 'chips'
                          ? 'bg-white text-amber-800 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      <Puzzle className="w-3.5 h-3.5" /> Ghép thẻ (có bẫy)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDictInputMode('keyboard')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                        dictInputMode === 'keyboard'
                          ? 'bg-white text-amber-800 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      <Keyboard className="w-3.5 h-3.5" /> Tự gõ phím
                    </button>
                  </div>
                  <span className="text-[11px] font-bold text-slate-500">
                    Câu có <strong>{currentDict.wordChips.length}</strong> tiếng
                  </span>
                </div>
              )}

              {/* Typing input */}
              <div className="space-y-2.5">
                <textarea
                  rows={3}
                  disabled={dictChecked}
                  value={typedText}
                  onChange={(e) => {
                    setTypedText(e.target.value);
                    if (!e.target.value.trim()) setUsedChipIds([]);
                  }}
                  placeholder={
                    dictInputMode === 'chips'
                      ? 'Chạm thẻ từ đúng chính tả bên dưới hoặc gõ phím...'
                      : 'Nghe kỹ và tự gõ câu chính tả vào đây (không cần lo dấu chấm cuối câu)...'
                  }
                  className="w-full p-3.5 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-base sm:text-lg font-extrabold text-slate-800 bg-slate-50 focus:bg-white resize-none"
                />

                {/* Tap-to-build word chips with spelling traps */}
                {!dictChecked && dictInputMode === 'chips' && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-black text-amber-700">
                      ⚠️ Có 2 thẻ từ viết SAI chính tả trộn lẫn — bé chọn thật tinh mắt nhé!
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {allChips.map((chip, cIdx) => {
                        const used = usedChipIds.includes(cIdx);
                        return (
                          <button
                            key={`${chip}-${cIdx}`}
                            type="button"
                            disabled={used}
                            onClick={() => handleChipTap(chip, cIdx)}
                            className={`px-3 py-1.5 rounded-xl border-2 font-extrabold text-sm transition-all ${
                              used
                                ? 'bg-slate-100 border-slate-200 text-slate-400 line-through opacity-55 cursor-not-allowed'
                                : 'bg-white border-slate-200 hover:border-amber-400 text-slate-800 cursor-pointer active:scale-95'
                            }`}
                          >
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quick Backspace / Clear row */}
                {!dictChecked && typedText.trim() && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleBackspaceWord}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Delete className="w-3.5 h-3.5" /> Lùi 1 tiếng
                    </button>
                    <button
                      type="button"
                      onClick={handleClearDictation}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-extrabold text-xs cursor-pointer"
                    >
                      Xóa hết
                    </button>
                  </div>
                )}
              </div>

              {/* Word-by-word LCS grading */}
              {dictChecked ? (
                <div
                  className={`p-4 rounded-2xl border-2 space-y-3 animate-pop ${
                    dictDiff.allCorrect
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-rose-50 border-rose-300 text-rose-950'
                  }`}
                >
                  <p className="font-black text-base">
                    {dictDiff.allCorrect
                      ? '🎉 Xuất sắc! Bé viết đúng chính tả 100% từng tiếng một!'
                      : '📝 Soi từng tiếng màu đỏ để sửa lỗi chính tả nhé:'}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {dictDiff.words.map((w, wi) => (
                      <span
                        key={wi}
                        className={`px-2.5 py-1 rounded-xl font-black text-sm border ${
                          w.ok
                            ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                            : 'bg-rose-100 border-rose-400 text-rose-800'
                        }`}
                      >
                        {w.ok ? `✓ ${w.expected}` : `${w.got || '(thiếu)'} → ${w.expected}`}
                      </span>
                    ))}
                    {dictDiff.extraWords.map((ex, ei) => (
                      <span
                        key={`ex-${ei}`}
                        className="px-2.5 py-1 rounded-xl font-black text-sm border bg-amber-100 border-amber-400 text-amber-900"
                      >
                        Dư: {ex}
                      </span>
                    ))}
                  </div>

                  <p className="text-xs sm:text-sm font-bold opacity-90">💡 Mẹo nhớ: {currentDict.hint}</p>

                  <div className="flex items-center justify-end gap-2 flex-wrap">
                    {!dictDiff.allCorrect && (
                      <button
                        type="button"
                        onClick={handleRetryCurrentDictation}
                        className="px-4 py-2.5 rounded-xl bg-white border-2 border-amber-400 text-amber-800 font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer hover:bg-amber-50"
                      >
                        <RotateCcw className="w-4 h-4" /> Viết lại câu này
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleNextDictation}
                      className="mc-btn mc-btn-emerald px-5 py-2.5 text-sm cursor-pointer"
                    >
                      {dictIdx + 1 < dictList.length ? 'Câu tiếp theo →' : 'Hoàn thành & Nhận sao ⭐'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!typedText.trim()}
                    onClick={handleCheckDictation}
                    className="mc-btn mc-btn-gold px-7 py-3 text-sm disabled:opacity-50 cursor-pointer"
                  >
                    Chấm chính tả
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ================= MODE 2: ILLUSTRATED READING STORY ================= */}
      {mode === 'story' && (
        <div className="bg-white rounded-[2rem] border-4 border-sky-200 shadow-xl p-5 sm:p-7 space-y-5">
          {/* Story Selector Pills (2 stories per grade) */}
          <div className="flex items-center gap-2 flex-wrap">
            {stories.map((st, sIdx) => {
              const doneStars = progressMap[`studio-${st.id}`]?.stars ?? 0;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    haltAudio();
                    setStoryIdx(sIdx);
                    setStoryAnswers({});
                    setStorySaved(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    sIdx === storyIdx
                      ? 'bg-sky-500 border-sky-700 text-white shadow-2xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-sky-300'
                  }`}
                >
                  <span>Truyện {sIdx + 1}</span>
                  {doneStars > 0 && <span>✅</span>}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <img
              src={story.image}
              alt={story.title}
              className="w-full sm:w-44 h-36 rounded-2xl object-cover border-2 border-sky-100 shadow-xs shrink-0"
            />
            <div className="space-y-2 flex-1">
              <span className="inline-block px-3 py-1 rounded-full bg-sky-100 text-sky-800 font-black text-xs">
                📖 Truyện Đọc Hiểu · Lớp {grade}
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-800">{story.title}</h2>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => speakStoryParagraphs(0.94)}
                  className="mc-btn mc-btn-diamond px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Nghe cô đọc truyện
                </button>
                <button
                  type="button"
                  onClick={() => speakStoryParagraphs(0.7)}
                  className="mc-btn mc-btn-emerald px-3 py-2 text-xs cursor-pointer"
                >
                  🐢 Đọc chậm
                </button>
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={haltAudio}
                    className="px-3 py-2 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-rose-600" /> Dừng đọc
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Story paragraphs with live read-along highlighting */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF7] border-2 border-amber-100 space-y-2.5 text-base sm:text-lg font-semibold text-slate-800 leading-relaxed">
            {story.paragraphs.map((p, pIdx) => (
              <p
                key={pIdx}
                className={`p-2 rounded-xl transition-colors ${
                  activeStoryPara === pIdx
                    ? 'bg-amber-100/90 ring-2 ring-amber-300 text-slate-900'
                    : ''
                }`}
              >
                {p}
              </p>
            ))}
          </div>

          {/* Comprehension Questions (options shuffled across A/B/C/D!) */}
          <div className="space-y-4">
            <h3 className="font-black text-slate-800 text-base flex items-center gap-1.5">
              <Sparkles className="w-5 h-5 text-amber-500" />
              Câu hỏi đọc hiểu ({story.questions.length} câu):
            </h3>
            {story.questions.map((q, qIdx) => {
              const picked = storyAnswers[qIdx];
              const opts = storyOptionSets[qIdx] || q.options;
              return (
                <div key={qIdx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="font-black text-slate-800 text-sm sm:text-base">
                    Câu {qIdx + 1}: {q.prompt}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {opts.map((opt, oIdx) => {
                      const letter = String.fromCharCode(65 + oIdx);
                      const isPicked = picked === opt;
                      const isRight = opt === q.correctAnswer;
                      let cls = 'bg-white border-slate-200 hover:border-sky-400 text-slate-800';
                      if (picked) {
                        if (isRight) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                        else if (isPicked) cls = 'bg-rose-50 border-rose-400 text-rose-900';
                        else cls = 'bg-white border-slate-200 text-slate-400 opacity-70';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(picked)}
                          onClick={() => handleStoryChoice(qIdx, opt)}
                          className={`p-3 rounded-xl border-2 text-left font-bold text-xs sm:text-sm flex items-start gap-2 cursor-pointer transition-all ${cls}`}
                        >
                          <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-800 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                            {letter}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                  {picked && (
                    <p className="text-xs font-bold text-sky-900 bg-sky-50 p-2.5 rounded-xl border border-sky-100">
                      💡 {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {storySaved && (
            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 space-y-3 animate-pop">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <p className="font-black text-base">
                    🎉 Bé trả lời đúng {storyScore}/{story.questions.length} câu đọc hiểu!
                  </p>
                  <p className="font-bold">
                    <span className="font-black">Bài học ý nghĩa:</span> {story.moral}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap pt-1">
                {onOpenCertificate && storyScore >= 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCertificate(
                        `Đọc Hiểu Xuất Sắc Lớp ${grade}`,
                        `Hoàn thành truyện "${story.title}" với ${storyScore}/${story.questions.length} câu đọc hiểu đúng.`,
                        '📖 YÊU ĐỌC SÁCH',
                        grade
                      )
                    }
                    className="mc-btn mc-btn-gold px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Award className="w-4 h-4" /> Nhận Giấy Khen
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setStoryAnswers({});
                    setStorySaved(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white border-2 border-emerald-300 text-emerald-800 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Làm lại
                </button>
                {stories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      haltAudio();
                      setStoryIdx((i) => (i + 1) % stories.length);
                      setStoryAnswers({});
                      setStorySaved(false);
                      scrollToStudioTop();
                    }}
                    className="mc-btn mc-btn-diamond px-4 py-2 text-xs cursor-pointer"
                  >
                    {storyIdx + 1 < stories.length ? 'Đọc truyện tiếp theo →' : '← Đọc lại Truyện 1'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= MODE 3: ENGLISH DIALOGUE LISTENING ================= */}
      {mode === 'listening' && (
        <div className="bg-white rounded-[2rem] border-4 border-emerald-200 shadow-xl p-5 sm:p-7 space-y-5">
          {/* Dialogue Selector Pills (2 dialogues per grade) */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              {dialogues.map((d, dIdx) => {
                const doneStars = progressMap[`studio-${d.id}`]?.stars ?? 0;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      haltAudio();
                      setDialogueIdx(dIdx);
                      setShowTranscript(false);
                      setListenAnswers({});
                      setListenSaved(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      dIdx === dialogueIdx
                        ? 'bg-emerald-500 border-emerald-700 text-white shadow-2xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-300'
                    }`}
                  >
                    <span>Hội thoại {dIdx + 1}</span>
                    {doneStars > 0 && <span>✅</span>}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showTranscript ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {showTranscript ? 'Ẩn lời thoại' : 'Xem lời thoại & dịch'}
            </button>
          </div>

          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs">
              🎧 Luyện Nghe 2 Giọng Bản Ngữ · {dialogue.levelTag}
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-800 mt-1">{dialogue.title}</h2>
          </div>

          {/* 2-Voice Audio Player Panel */}
          <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 space-y-2.5">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-sm font-extrabold text-emerald-950">
                🎧 Nghe hội thoại 2 nhân vật (giọng nam &amp; nữ chuẩn Mỹ) rồi trả lời 3 câu hỏi bên dưới nhé!
              </p>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => speakDialogueConversation(0.94)}
                  className="mc-btn mc-btn-emerald px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Nghe cả đoạn
                </button>
                <button
                  type="button"
                  onClick={() => speakDialogueConversation(0.68)}
                  className="mc-btn mc-btn-diamond px-3.5 py-2 text-xs cursor-pointer"
                >
                  🐢 Nghe chậm
                </button>
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={haltAudio}
                    className="px-3 py-2 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-rose-600" /> Dừng
                  </button>
                )}
              </div>
            </div>
            {activeDialogueLine !== null && dialogue.lines[activeDialogueLine] && (
              <div className="px-3 py-1.5 rounded-xl bg-white/90 border border-emerald-300 text-xs font-black text-emerald-800 inline-flex items-center gap-2">
                <span>{dialogue.lines[activeDialogueLine].voice === 'male' ? '👦' : '👧'}</span>
                <span>
                  Đang nói: {dialogue.lines[activeDialogueLine].speaker} (Câu {activeDialogueLine + 1}/
                  {dialogue.lines.length})…
                </span>
              </div>
            )}
          </div>

          {/* Optional Transcript with per-line gender voice + active highlight */}
          {showTranscript && (
            <div className="p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 space-y-2.5 animate-pop">
              {dialogue.lines.map((line, lIdx) => (
                <div
                  key={lIdx}
                  className={`p-3 rounded-xl border flex items-start justify-between gap-3 transition-colors ${
                    activeDialogueLine === lIdx
                      ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-200'
                      : 'bg-white border-slate-100'
                  }`}
                >
                  <div>
                    <p className="text-sm font-black text-slate-800">
                      <span className="text-emerald-700">
                        {line.voice === 'male' ? '👦 ' : '👧 '}
                        {line.speaker}:
                      </span>{' '}
                      {line.text}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">→ {line.vi}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSpeaking(true);
                      setActiveDialogueLine(lIdx);
                      void speakText(line.text, 'en-US', 0.88, {
                        voice: line.voice,
                        onEnd: () => {
                          setIsSpeaking(false);
                          setActiveDialogueLine(null);
                        },
                      });
                    }}
                    className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 cursor-pointer hover:bg-emerald-100"
                    title="Nghe câu này"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Listening Questions (options shuffled across A/B/C/D!) */}
          <div className="space-y-4">
            {dialogue.questions.map((q, qIdx) => {
              const picked = listenAnswers[qIdx];
              const opts = dialogueOptionSets[qIdx] || q.options;
              return (
                <div key={qIdx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="font-black text-slate-800 text-sm sm:text-base">
                    Câu {qIdx + 1}: {q.prompt}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {opts.map((opt, oIdx) => {
                      const letter = String.fromCharCode(65 + oIdx);
                      const isPicked = picked === opt;
                      const isRight = opt === q.correctAnswer;
                      let cls = 'bg-white border-slate-200 hover:border-emerald-400 text-slate-800';
                      if (picked) {
                        if (isRight) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                        else if (isPicked) cls = 'bg-rose-50 border-rose-400 text-rose-900';
                        else cls = 'bg-white border-slate-200 text-slate-400 opacity-70';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(picked)}
                          onClick={() => handleListenChoice(qIdx, opt)}
                          className={`p-3 rounded-xl border-2 text-left font-bold text-xs sm:text-sm flex items-start gap-2 cursor-pointer transition-all ${cls}`}
                        >
                          <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                            {letter}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                  {picked && (
                    <p className="text-xs font-bold text-emerald-900 bg-emerald-50 p-2.5 rounded-xl border border-emerald-100">
                      💡 {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Listening Completion Summary Card */}
          {listenSaved && (
            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 space-y-3 animate-pop">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-black text-base">
                    🎧 Tuyệt vời! Bé nghe hiểu đúng {listenScore}/{dialogue.questions.length} câu ({dialogue.levelTag})!
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-emerald-800 mt-0.5">
                    Mẹo: Hãy bật "Xem lời thoại &amp; dịch" và đọc nhại theo từng nhân vật để luyện phát âm chuẩn Mỹ nhé!
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap pt-1">
                {onOpenCertificate && listenScore >= 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCertificate(
                        `Nghe Tiếng Anh Xuất Sắc Lớp ${grade}`,
                        `Hoàn thành bài nghe "${dialogue.title}" (${dialogue.levelTag}) đạt ${listenScore}/${dialogue.questions.length} câu đúng.`,
                        '🎧 ENGLISH LISTENING',
                        grade
                      )
                    }
                    className="mc-btn mc-btn-gold px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Award className="w-4 h-4" /> Nhận Giấy Khen
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setListenAnswers({});
                    setListenSaved(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white border-2 border-emerald-300 text-emerald-800 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Làm lại
                </button>
                {dialogues.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      haltAudio();
                      setDialogueIdx((i) => (i + 1) % dialogues.length);
                      setShowTranscript(false);
                      setListenAnswers({});
                      setListenSaved(false);
                      scrollToStudioTop();
                    }}
                    className="mc-btn mc-btn-emerald px-4 py-2 text-xs cursor-pointer"
                  >
                    {dialogueIdx + 1 < dialogues.length ? 'Nghe hội thoại tiếp theo →' : '← Nghe lại Hội thoại 1'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
