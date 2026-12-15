import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lightbulb,
  Mic,
  MicOff,
  PenTool,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import { Lesson, Question } from '../types';
import './LessonWorld.css';
import { SUBJECTS } from '../data/curriculum';
import { playCorrectSound, playGentleBoong, playSuccessFanfare, unlockAudio } from '../utils/sound';
import { speakText, stopSpeaking, unlockSpeechAudio } from '../utils/speech';
import { ConfettiBurst } from './ConfettiBurst';
import { MathVisualAid } from './MathVisualAid';
import { ScratchpadModal } from './ScratchpadModal';
import { BimGiftChest } from './BimGifts';
import { LuckyWheel } from './LuckyWheel';
import {
  BimMascot,
  InteractiveFractionModel,
  InteractiveTenFrame,
  MicroLessonCard,
} from './InteractiveSliceVisuals';
import { BIM_LINES } from '../data/verticalSlices';
import { createClientEventId, enqueueAndSyncAttempt } from '../utils/attemptQueue';
import {
  buildMasteryVariant,
  buildQuickLearnExample,
  buildStepByStepCoaching,
  CoachingBreakdown,
} from '../utils/tutorHelper';

import { BridgeTenFrame, bridgeOperands } from './BridgeTenFrame';
import { persistPlayDraft, readPlayDraft, useStageEvents } from '../utils/playSession';

interface LessonPlayerProps {
  profileId?: number;
  lesson: Lesson;
  avatar?: string;
  accessory?: string;
  onExit: () => void;
  onReviewLockChange?: (locked: boolean) => void;
  onReplayDynamic?: () => void;
  onWrongAnswer?: (question: Question) => void;
  onResolveWrong?: (questionId: string) => void;
  onFinish: (result: { score: number; totalQuestions: number; durationSeconds: number }) => Promise<{
    starsEarned: number;
    starDelta: number;
  }>;
}

interface LessonDraft {
  stage: 'intro' | 'quiz' | 'summary';
  currentIdx: number;
  selectedAnswer: string;
  inputValue: string;
  isChecked: boolean;
  isCorrect: boolean;
  showHint: boolean;
  score: number;
  combo: number;
  selectedLeft: string | null;
  matchedLefts: string[];
  matchMistakes: number;
  pickedIndices: number[];
  remainingSeconds: number;
  scaffoldMode: boolean;
  scaffoldSelected: string;
  scaffoldChecked: boolean;
  scaffoldCorrect: boolean;
  selfCorrectedBadge: boolean;
  introStepIdx: number;
  coachingBreakdown: CoachingBreakdown | null;
  inMasteryRetry: boolean;
  masteryQueue: { question: Question; retryCount: number }[];
  masteryIdx: number;
  masteryFixedCount: number;
  startedAt: number;
  sessionId: string;
  wrongInSession: Question[];
  masteryTotal: number;
  attemptIndex: number;
  scaffoldUsed: boolean;
  scaffoldPassed: boolean;
  questionShownAt: number;
}

function shuffleStrings(arr: string[]): string[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lesson,
  profileId,
  avatar = '🦊',
  accessory = '',
  onExit,
  onReviewLockChange,
  onReplayDynamic,
  onWrongAnswer,
  onResolveWrong,
  onFinish,
}) => {
  const draftKey = 'bhv-lesson-v1:' + profileId + ':' + lesson.id;
  const [draft] = useState(() => readPlayDraft<LessonDraft>(draftKey));
  const [exitGuardOpen, setExitGuardOpen] = useState(false);
  const [stage, setStage] = useState<'intro' | 'quiz' | 'summary'>(draft.stage ?? (lesson.skipIntro ? 'quiz' : 'intro'));
  const [currentIdx, setCurrentIdx] = useState(draft.currentIdx ?? 0);
  const [selectedAnswer, setSelectedAnswer] = useState(draft.selectedAnswer ?? '');
  const [inputValue, setInputValue] = useState(draft.inputValue ?? '');
  const [isChecked, setIsChecked] = useState(draft.isChecked ?? false);
  const [isCorrect, setIsCorrect] = useState(draft.isCorrect ?? false);
  const [showHint, setShowHint] = useState(draft.showHint ?? false);
  const [score, setScore] = useState(draft.score ?? 0);
  const [combo, setCombo] = useState(draft.combo ?? 0);
  const scoreHud = useRef<HTMLSpanElement>(null);
  const flyingStar = useRef<HTMLSpanElement>(null);
  const [starOrigin, setStarOrigin] = useState<{ x: number; y: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [earnedStars, setEarnedStars] = useState(0);
  const [starDelta, setStarDelta] = useState(0);

  // Match question state
  const [selectedLeft, setSelectedLeft] = useState<string | null>(draft.selectedLeft ?? null);
  const [matchedLefts, setMatchedLefts] = useState<string[]>(draft.matchedLefts ?? []);
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);
  const [matchMistakes, setMatchMistakes] = useState(draft.matchMistakes ?? 0);

  // Order question state
  const [pickedIndices, setPickedIndices] = useState<number[]>(draft.pickedIndices ?? []);

  // Exam timer state
  const [remainingSeconds, setRemainingSeconds] = useState<number>(draft.remainingSeconds ?? (lesson.timeLimitSeconds || 0));

  // Audio, Mic Speaking & Scratchpad states
  const [autoRead, setAutoRead] = useState<boolean>(lesson.grade <= 2);
  const [speakingMode, setSpeakingMode] = useState<'normal' | 'slow' | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [listening, setListening] = useState(false);
  const [spokenResult, setSpokenResult] = useState<{ text: string; matched: boolean } | null>(null);
  const [micError, setMicError] = useState('');

  const startedAtRef = useRef<number>(draft.startedAt ?? (Date.now()));
  const finishedRef = useRef<boolean>(false);
  const scoreRef = useRef<number>(0);
  const checkedAtRef = useRef<number>(0);

  // Phase 0 telemetry & scaffold states
  const sessionIdRef = useRef<string>(draft.sessionId ?? (`sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`));
  const questionShownAtRef = useRef<number>(draft.questionShownAt ?? (Date.now()));
  const firstInteractionAtRef = useRef<number | null>(null);
  const audioPlayedRef = useRef<boolean>(false);
  const audioDurationMsRef = useRef<number>(0);
  const visualInteractionCountRef = useRef<number>(0);
  const answerChangeCountRef = useRef<number>(0);
  const attemptIndexRef = useRef<number>(draft.attemptIndex ?? 0);
  const scaffoldUsedRef = useRef<boolean>(draft.scaffoldUsed ?? false);
  const scaffoldPassedRef = useRef<boolean>(draft.scaffoldPassed ?? false);

  const [scaffoldMode, setScaffoldMode] = useState(draft.scaffoldMode ?? false);
  const [scaffoldSelected, setScaffoldSelected] = useState(draft.scaffoldSelected ?? '');
  const [scaffoldChecked, setScaffoldChecked] = useState(draft.scaffoldChecked ?? false);
  const [scaffoldCorrect, setScaffoldCorrect] = useState(draft.scaffoldCorrect ?? false);
  const [selfCorrectedBadge, setSelfCorrectedBadge] = useState(draft.selfCorrectedBadge ?? false);
  const [bimFeedback, setBimFeedback] = useState<{
    mood: 'hello' | 'clap' | 'think' | 'encourage';
    line: string;
  } | null>(null);

  // Pedagogical Mastery Loop & Worked Example states
  const quickExample = useMemo(() => buildQuickLearnExample(lesson), [lesson]);
  const [introStepIdx, setIntroStepIdx] = useState<number>(draft.introStepIdx ?? 1);
  const [coachingBreakdown, setCoachingBreakdown] = useState<CoachingBreakdown | null>(draft.coachingBreakdown ?? null);
  const [inMasteryRetry, setInMasteryRetry] = useState<boolean>(draft.inMasteryRetry ?? false);
  const [masteryQueue, setMasteryQueue] = useState<{ question: Question; retryCount: number }[]>(draft.masteryQueue ?? []);
  const [masteryIdx, setMasteryIdx] = useState<number>(draft.masteryIdx ?? 0);
  const [masteryFixedCount, setMasteryFixedCount] = useState<number>(draft.masteryFixedCount ?? 0);
  const wrongInSessionRef = useRef<Question[]>(draft.wrongInSession ?? []);
  const masteryTotalRef = useRef<number>(draft.masteryTotal ?? 0);
  const coachingPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stage === 'quiz' && isChecked && !isCorrect && !scaffoldMode) {
      const t = window.setTimeout(() => {
        coachingPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 120);
      return () => window.clearTimeout(t);
    }
  }, [stage, isChecked, isCorrect, scaffoldMode]);

  const subjectMeta = SUBJECTS[lesson.subject];
  const currentQ = inMasteryRetry ? masteryQueue[masteryIdx]?.question : lesson.questions[currentIdx];
  const activeTotalCount = inMasteryRetry ? masteryQueue.length : lesson.questions.length;
  const activeDisplayIdx = inMasteryRetry ? masteryIdx : currentIdx;

  const emitStageEvent = useStageEvents(profileId, lesson.id, sessionIdRef.current, activeDisplayIdx, stage === 'summary' || saving, draftKey);
  const bridge = currentQ && lesson.subject === 'math' && !currentQ.interactiveTenFrame ? bridgeOperands(currentQ) : null;
  useEffect(() => {
    persistPlayDraft(draftKey, stage === 'summary' ? null : {
      stage, currentIdx, selectedAnswer, inputValue, isChecked,
      isCorrect, showHint, score, combo, selectedLeft,
      matchedLefts, matchMistakes, pickedIndices, remainingSeconds, scaffoldMode,
      scaffoldSelected, scaffoldChecked, scaffoldCorrect, selfCorrectedBadge, introStepIdx,
      coachingBreakdown, inMasteryRetry, masteryQueue, masteryIdx, masteryFixedCount,
      startedAt: startedAtRef.current,
      sessionId: sessionIdRef.current,
      wrongInSession: wrongInSessionRef.current,
      masteryTotal: masteryTotalRef.current,
      attemptIndex: attemptIndexRef.current,
      scaffoldUsed: scaffoldUsedRef.current,
      scaffoldPassed: scaffoldPassedRef.current,
      questionShownAt: questionShownAtRef.current,
    } satisfies LessonDraft);
  });

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useLayoutEffect(() => {
    const star = flyingStar.current;
    const hud = scoreHud.current;
    if (!starOrigin || !star || !hud || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = star.getBoundingClientRect();
    const dx = starOrigin.x - target.left - target.width / 2;
    const dy = starOrigin.y - target.top - target.height / 2;
    const flight = star.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(.75)`, opacity: 1 },
      { transform: `translate(${dx * .45}px, ${dy * .4 - 24}px) scale(1.15)`, opacity: 1, offset: .5 },
      { transform: 'translate(0, 0) scale(.65)', opacity: .1 },
    ], { duration: 520, easing: 'ease-in-out' });
    const bounce = hud.animate([
      { transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' },
    ], { duration: 250, delay: 480 });
    return () => { flight.cancel(); bounce.cancel(); };
  }, [starOrigin]);

  function celebrateAnswer(source: HTMLElement) {
    const rect = source.getBoundingClientRect();
    setStarOrigin({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    setCombo((count) => count + 1);
  }

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  // Exam countdown timer
  useEffect(() => {
    if (stage !== 'quiz' || !lesson.isExam || !lesson.timeLimitSeconds) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          if (!finishedRef.current) {
            finalizeLesson(scoreRef.current);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, lesson.isExam, lesson.timeLimitSeconds]);

  const shuffledRightOptions = useMemo(() => {
    if (!currentQ || currentQ.type !== 'match' || !currentQ.pairs) return [];
    return shuffleStrings(currentQ.pairs.map((p) => p.right));
  }, [currentQ]);

  function speak(text: string, lang: 'vi-VN' | 'en-US' = 'vi-VN', customRate?: number) {
    const mode = customRate && customRate < 0.8 ? 'slow' : 'normal';
    setSpeakingMode(mode);
    setIsSpeaking(true);
    audioPlayedRef.current = true;
    const estMs = Math.min(8000, Math.max(1200, text.length * 45));
    audioDurationMsRef.current += estMs;
    speakText(text, lang, customRate ?? (lang === 'en-US' ? 0.92 : 0.98), {
      onStart: () => setIsSpeaking(true),
      onEnd: () => {
        setIsSpeaking(false);
        setSpeakingMode((prev) => (prev === mode ? null : prev));
      },
    });
  }

  function markInteraction(isVisual = false) {
    if (!firstInteractionAtRef.current) {
      firstInteractionAtRef.current = Date.now();
    }
    if (isVisual) {
      visualInteractionCountRef.current += 1;
    }
  }

  // Auto-read question aloud for Grades 1-2 (or whenever toggled on)
  useEffect(() => {
    if (stage !== 'quiz' || !currentQ || !autoRead) return;
    const text = currentQ.speechText || currentQ.prompt;
    const lang = currentQ.speechText ? currentQ.speechLang || 'en-US' : 'vi-VN';
    const t = window.setTimeout(() => speak(text, lang), 250);
    return () => window.clearTimeout(t);
  }, [stage, currentIdx, masteryIdx, inMasteryRetry, autoRead]);

  function startSpeakingPractice() {
    if (!currentQ) return;
    setMicError('');
    setSpokenResult(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicError('Trình duyệt này chưa hỗ trợ Mic nhận diện giọng nói (hãy dùng Chrome hoặc Edge).');
      return;
    }

    const recognition = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onstart: () => void;
      onend: () => void;
      onerror: () => void;
      onresult: (ev: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
      start: () => void;
    };

    const targetLang = currentQ.speechText ? currentQ.speechLang || 'en-US' : 'vi-VN';
    const targetPhrase = (currentQ.speechText || currentQ.spelling?.word || currentQ.correctAnswer)
      .toLowerCase()
      .replace(/[.,!?'"()]/g, '')
      .trim();

    recognition.lang = targetLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => {
      setListening(false);
      setMicError('Chưa nghe rõ giọng bé, hãy bấm Mic và nói to hơn chút nhé!');
    };
    recognition.onresult = (event) => {
      const said = String(event.results?.[0]?.[0]?.transcript || '').trim();
      const cleanSaid = said.toLowerCase().replace(/[.,!?'"()]/g, '').trim();
      const targetWords = targetPhrase.split(/\s+/).filter(Boolean);
      const hitCount = targetWords.filter((w) => cleanSaid.includes(w)).length;
      const matched =
        cleanSaid === targetPhrase ||
        cleanSaid.includes(targetPhrase) ||
        (targetWords.length > 0 && hitCount / targetWords.length >= 0.6);

      setSpokenResult({ text: said, matched });
      if (matched) playCorrectSound();
    };

    try {
      recognition.start();
    } catch {
      setListening(false);
    }
  }

  function resetQuestionState() {
    setStarOrigin(null);
    setSelectedAnswer('');
    setInputValue('');
    setIsChecked(false);
    setShowHint(false);
    setSelectedLeft(null);
    setMatchedLefts([]);
    setWrongFlash(null);
    setMatchMistakes(0);
    setPickedIndices([]);
    setSpokenResult(null);
    setMicError('');
    // Reset Phase 0 telemetry & scaffold states for the next question
    questionShownAtRef.current = Date.now();
    firstInteractionAtRef.current = null;
    audioPlayedRef.current = false;
    audioDurationMsRef.current = 0;
    visualInteractionCountRef.current = 0;
    answerChangeCountRef.current = 0;
    attemptIndexRef.current = 0;
    scaffoldUsedRef.current = false;
    scaffoldPassedRef.current = false;
    setScaffoldMode(false);
    setScaffoldSelected('');
    setScaffoldChecked(false);
    setScaffoldCorrect(false);
    setSelfCorrectedBadge(false);
    setBimFeedback(null);
    setCoachingBreakdown(null);
  }

  function startQuiz() {
    startedAtRef.current = Date.now();
    finishedRef.current = false;
    setCurrentIdx(0);
    setScore(0);
    scoreRef.current = 0;
    setCombo(0);
    setInMasteryRetry(false);
    setMasteryQueue([]);
    setMasteryIdx(0);
    setMasteryFixedCount(0);
    wrongInSessionRef.current = [];
    masteryTotalRef.current = 0;
    setRemainingSeconds(lesson.timeLimitSeconds || 0);
    resetQuestionState();
    setStage('quiz');
  }

  function normalize(val: string) {
    return val.trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function checkScaffoldAnswer(opt: string) {
    if (!currentQ?.scaffoldQuestion || scaffoldChecked) return;
    markInteraction(false);
    setScaffoldSelected(opt);
    const ok = normalize(opt) === normalize(currentQ.scaffoldQuestion.correctAnswer);
    setScaffoldCorrect(ok);
    checkedAtRef.current = Date.now();
    setScaffoldChecked(true);
    const nowMs = Date.now();
    const responseTimeMs = Math.max(100, nowMs - questionShownAtRef.current);

    void enqueueAndSyncAttempt({
      clientEventId: createClientEventId(),
      sessionId: sessionIdRef.current,
      lessonId: lesson.id,
      questionId: `${currentQ.id}::scaffold`,
      skillId: currentQ.skillId || 'unclassified',
      subject: lesson.subject,
      grade: lesson.grade,
      difficulty: 1,
      questionType: 'choice',
      attemptIndex: 1,
      isFirstAttempt: false,
      isReview: Boolean(lesson.isReview || currentQ.isReviewQuestion),
      isScaffold: true,
      selectedAnswer: opt,
      selectedOptionIndex: currentQ.scaffoldQuestion.options.indexOf(opt),
      isCorrect: ok,
      answerChangeCount: 0,
      visualInteractionCount: visualInteractionCountRef.current,
      hintLevelUsed: 1,
      scaffoldUsed: true,
      scaffoldResult: ok ? 'passed' : 'failed',
      audioPlayed: audioPlayedRef.current,
      audioDurationMs: audioDurationMsRef.current,
      questionShownAt: new Date(questionShownAtRef.current).toISOString(),
      firstInteractionAt: firstInteractionAtRef.current
        ? new Date(firstInteractionAtRef.current).toISOString()
        : null,
      answeredAt: new Date(nowMs).toISOString(),
      responseTimeMs,
      activeTimeMs: Math.max(100, responseTimeMs - audioDurationMsRef.current),
      expectedInteraction: currentQ.expectedInteraction || 'none',
      minReadingUnits: 6,
      inputMethod: 'tap',
    });

    if (ok) {
      playCorrectSound();
      scaffoldPassedRef.current = true;
      setBimFeedback({
        mood: 'clap',
        line: 'Đúng rồi! Giờ quay lại chinh phục câu chính nào!',
      });
    } else {
      playGentleBoong();
      setBimFeedback({
        mood: 'encourage',
        line: currentQ.scaffoldQuestion.hint,
      });
    }
  }

  function returnFromScaffoldToMain() {
    setScaffoldMode(false);
    setScaffoldSelected('');
    setScaffoldChecked(false);
    setScaffoldCorrect(false);
    setSelectedAnswer('');
    setIsChecked(false);
    questionShownAtRef.current = Date.now();
    setBimFeedback({
      mood: 'think',
      line: 'Giờ thử lại câu chính nhé, con làm được mà!',
    });
  }

  function checkAnswer(source: HTMLElement, chosen?: string) {
    if (isChecked) return;
    markInteraction(false);
    let answerToCheck = '';
    if (currentQ.type === 'choice') {
      answerToCheck = chosen ?? selectedAnswer;
      if (!answerToCheck.trim()) return;
      if (selectedAnswer && selectedAnswer !== answerToCheck) {
        answerChangeCountRef.current += 1;
      }
      setSelectedAnswer(answerToCheck);
    } else if (currentQ.type === 'input') {
      answerToCheck = inputValue;
      if (!answerToCheck.trim()) return;
    } else if (currentQ.type === 'order' && currentQ.orderTokens) {
      answerToCheck = pickedIndices.map((i) => currentQ.orderTokens![i]).join(' ');
      if (!answerToCheck.trim()) return;
    } else {
      return;
    }

    attemptIndexRef.current += 1;
    const nowMs = Date.now();
    const responseTimeMs = Math.max(100, nowMs - questionShownAtRef.current);
    const activeTimeMs = Math.max(100, responseTimeMs - audioDurationMsRef.current);

    const accepted = [currentQ.correctAnswer, ...(currentQ.acceptedAnswers || [])].map(normalize);
    const ok = accepted.includes(normalize(answerToCheck));
    const errorTag = !ok ? currentQ.distractorErrorTags?.[answerToCheck] || null : null;
    const optionIdx =
      currentQ.type === 'choice' && currentQ.options ? currentQ.options.indexOf(answerToCheck) : null;

    // Emit immutable Phase 0 attempt event (queued in localStorage & synced to /api/attempts)
    void enqueueAndSyncAttempt({
      clientEventId: createClientEventId(),
      sessionId: sessionIdRef.current,
      lessonId: lesson.id,
      questionId: currentQ.id,
      skillId: currentQ.skillId || 'unclassified',
      subject: lesson.subject,
      grade: lesson.grade,
      difficulty: currentQ.difficulty || 1,
      questionType: currentQ.type,
      attemptIndex: attemptIndexRef.current,
      isFirstAttempt: attemptIndexRef.current === 1,
      isReview: Boolean(lesson.isReview || currentQ.isReviewQuestion),
      isScaffold: false,
      selectedAnswer: answerToCheck,
      selectedOptionIndex: optionIdx !== null && optionIdx >= 0 ? optionIdx : null,
      isCorrect: ok,
      errorTag,
      answerChangeCount: answerChangeCountRef.current,
      visualInteractionCount: visualInteractionCountRef.current,
      hintLevelUsed: showHint ? 1 : 0,
      scaffoldUsed: scaffoldUsedRef.current,
      scaffoldResult: scaffoldUsedRef.current
        ? scaffoldPassedRef.current
          ? 'passed'
          : 'failed'
        : null,
      audioPlayed: audioPlayedRef.current,
      audioDurationMs: audioDurationMsRef.current,
      questionShownAt: new Date(questionShownAtRef.current).toISOString(),
      firstInteractionAt: firstInteractionAtRef.current
        ? new Date(firstInteractionAtRef.current).toISOString()
        : null,
      answeredAt: new Date(nowMs).toISOString(),
      responseTimeMs,
      activeTimeMs,
      expectedInteraction: currentQ.expectedInteraction || 'none',
      minReadingUnits: currentQ.minReadingUnits || Math.max(4, Math.round(currentQ.prompt.length / 8)),
      inputMethod: currentQ.type === 'input' ? 'keyboard' : 'tap',
    });

    if (!ok) emitStageEvent('question_wrong');
    else if (inMasteryRetry || scaffoldUsedRef.current) emitStageEvent('retry_pass');
    setIsCorrect(ok);
    checkedAtRef.current = Date.now();
    setIsChecked(true);
    if (ok) {
      setCoachingBreakdown(null);
      if (!inMasteryRetry) {
        setScore((s) => s + 1);
      } else {
        setMasteryFixedCount((c) => c + 1);
      }
      celebrateAnswer(source);
      playCorrectSound();
      if (inMasteryRetry) {
        const line = 'Tuyệt vời! Con đã hiểu cách làm và tự sửa đúng câu này rồi!';
        setSelfCorrectedBadge(true);
        setBimFeedback({ mood: 'clap', line });
        if (autoRead) speak(line, 'vi-VN');
      } else if (scaffoldUsedRef.current) {
        setSelfCorrectedBadge(true);
        setBimFeedback({ mood: 'clap', line: BIM_LINES.selfCorrected });
        if (autoRead) speak(BIM_LINES.selfCorrected, 'vi-VN');
      } else if (currentQ.isReviewQuestion) {
        setBimFeedback({ mood: 'clap', line: BIM_LINES.reviewDone });
        if (autoRead) speak(BIM_LINES.reviewDone, 'vi-VN');
      } else if (currentQ.skillId) {
        const line = BIM_LINES.correct[currentIdx % BIM_LINES.correct.length];
        setBimFeedback({
          mood: 'clap',
          line,
        });
        if (autoRead) speak(line, 'vi-VN');
      } else {
        setBimFeedback({ mood: 'clap', line: 'Đúng rồi! Bim vỗ tay cho bạn!' });
      }
      if (lesson.isReview && onResolveWrong) {
        onResolveWrong(currentQ.id);
      }
    } else {
      setCombo(0);
      if (!inMasteryRetry && currentQ.scaffoldQuestion && !scaffoldUsedRef.current) {
        playGentleBoong();
        scaffoldUsedRef.current = true;
        setScaffoldMode(true);
        setScaffoldSelected('');
        setScaffoldChecked(false);
        setScaffoldCorrect(false);
        setBimFeedback({ mood: 'encourage', line: BIM_LINES.scaffoldStart });
        if (autoRead) speak(BIM_LINES.scaffoldStart, 'vi-VN');
      } else {
        playGentleBoong();
        const coach = buildStepByStepCoaching(currentQ, answerToCheck, lesson.subject);
        setCoachingBreakdown(coach);
        setBimFeedback({ mood: 'encourage', line: BIM_LINES.wrongGentle });
        if (autoRead) speak(coach.spokenScript, 'vi-VN');
        if (!inMasteryRetry) {
          if (!wrongInSessionRef.current.some((q) => q.id === currentQ.id)) {
            wrongInSessionRef.current = [...wrongInSessionRef.current, currentQ];
          }
        } else {
          const item = masteryQueue[masteryIdx];
          if (item && item.retryCount < 2) {
            const extraVariant = buildMasteryVariant(item.question, item.retryCount + 1);
            setMasteryQueue((prev) => [...prev, { question: extraVariant, retryCount: item.retryCount + 1 }]);
          }
        }
      }
      if (!lesson.isReview && !inMasteryRetry && onWrongAnswer) {
        onWrongAnswer(currentQ);
      }
    }
  }

  function handleMatchRightClick(rightVal: string, source: HTMLElement) {
    if (isChecked || !selectedLeft || !currentQ.pairs) return;
    const pair = currentQ.pairs.find((p) => p.left === selectedLeft);
    if (!pair) return;

    if (pair.right === rightVal) {
      playCorrectSound();
      const nextMatched = [...matchedLefts, selectedLeft];
      setMatchedLefts(nextMatched);
      setSelectedLeft(null);

      if (nextMatched.length === currentQ.pairs.length) {
        const cleanPass = matchMistakes <= 2;
        if (inMasteryRetry && cleanPass) emitStageEvent('retry_pass');
        setIsCorrect(cleanPass);
        checkedAtRef.current = Date.now();
        setIsChecked(true);
        if (cleanPass) {
          setCoachingBreakdown(null);
          if (!inMasteryRetry) {
            setScore((s) => s + 1);
          } else {
            setMasteryFixedCount((c) => c + 1);
          }
          celebrateAnswer(source);
          setBimFeedback({ mood: 'clap', line: 'Bạn đã ghép đủ các cặp rồi!' });
        } else {
          setCombo(0);
          const coach = buildStepByStepCoaching(currentQ, '', lesson.subject);
          setCoachingBreakdown(coach);
          setBimFeedback({
            mood: 'encourage',
            line: 'Bé ghép xong rồi nhưng nhầm quá 2 lần nên chưa được tính điểm. Mình xem lại cách ghép đúng nhé!',
          });
          if (!inMasteryRetry) {
            if (!wrongInSessionRef.current.some((q) => q.id === currentQ.id)) {
              wrongInSessionRef.current = [...wrongInSessionRef.current, currentQ];
            }
          }
        }
      }
    } else {
      playGentleBoong();
      emitStageEvent('question_wrong');
      setMatchMistakes((m) => m + 1);
      setWrongFlash(rightVal);
      window.setTimeout(() => setWrongFlash(null), 500);
    }
  }

  async function finalizeLesson(finalScore: number) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setSaving(true);
    const durationSeconds = Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000));
    try {
      const res = await onFinish({
        score: finalScore,
        totalQuestions: lesson.questions.length,
        durationSeconds,
      });
      setEarnedStars(res.starsEarned);
      setStarDelta(res.starDelta);
      playSuccessFanfare();
    } finally {
      setSaving(false);
      setStage('summary');
    }
  }

  async function nextStep() {
    stopSpeaking();

    if (!inMasteryRetry) {
      if (currentIdx + 1 < lesson.questions.length) {
        setCurrentIdx((i) => i + 1);
        resetQuestionState();
        return;
      }

      if (!lesson.isExam && wrongInSessionRef.current.length > 0) {
        const queue = wrongInSessionRef.current.map((q) => ({
          question: buildMasteryVariant(q, 1),
          retryCount: 1,
        }));
        masteryTotalRef.current = wrongInSessionRef.current.length;
        setMasteryQueue(queue);
        setMasteryIdx(0);
        setInMasteryRetry(true);
        resetQuestionState();
        return;
      }

      await finalizeLesson(scoreRef.current);
      return;
    }

    if (masteryIdx + 1 < masteryQueue.length) {
      setMasteryIdx((i) => i + 1);
      resetQuestionState();
      return;
    }

    await finalizeLesson(scoreRef.current);
  }

  // Tap anywhere on screen to advance ONLY when answered correctly (when wrong, child must read coaching and tap "Con hiểu rồi")
  useEffect(() => {
    const canAdvanceMain = stage === 'quiz' && isChecked && isCorrect && !scaffoldMode && !saving;
    const canAdvanceScaffold = stage === 'quiz' && scaffoldMode && scaffoldChecked && !saving;
    if ((!canAdvanceMain && !canAdvanceScaffold) || showScratchpad) return;

    const handleTapAnywhere = (event: MouseEvent) => {
      if (Date.now() - checkedAtRef.current < 260) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'button:not(:disabled), a, input, textarea, select, [data-no-tap-next="true"]'
        )
      ) {
        return;
      }
      if (canAdvanceScaffold) {
        returnFromScaffoldToMain();
      } else {
        void nextStep();
      }
    };

    window.addEventListener('click', handleTapAnywhere);
    return () => window.removeEventListener('click', handleTapAnywhere);
  }, [stage, isChecked, isCorrect, scaffoldMode, scaffoldChecked, saving, showScratchpad, currentIdx, masteryIdx, inMasteryRetry, masteryQueue.length, score]);

  function formatTimer(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  const scoreOutOf10 = Math.round((score / Math.max(1, lesson.questions.length)) * 100) / 10;

  useEffect(() => {
    const locked = stage === 'quiz' && inMasteryRetry;
    onReviewLockChange?.(locked);
    return () => {
      onReviewLockChange?.(false);
    };
  }, [stage, inMasteryRetry, onReviewLockChange]);

  function handleExitRequest() {
    if (stage === 'quiz' && inMasteryRetry) {
      setExitGuardOpen(true);
      return;
    }
    onReviewLockChange?.(false);
    onExit();
  }

  return (
    <div className="lesson-world max-w-3xl mx-auto animate-pop" data-subject={lesson.subject}>
      {exitGuardOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          data-no-tap-next="true"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border-4 border-amber-400 shadow-2xl p-6 space-y-4 text-center animate-pop">
            <div className="text-4xl">🐼</div>
            <h3 className="text-lg font-black text-slate-900">Đang ở Vòng Thử Lại!</h3>
            <p className="text-sm font-bold text-slate-600 leading-relaxed">
              Con chỉ còn <strong className="text-amber-700">{Math.max(1, masteryQueue.length - masteryIdx)} câu</strong> nữa là hoàn thành vòng ôn để hiểu chắc bài và lưu kết quả ải này đó!
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setExitGuardOpen(false)}
                className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm shadow-sm cursor-pointer"
              >
                Tiếp tục ôn cùng Bim
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitGuardOpen(false);
                  onReviewLockChange?.(false);
                  onExit();
                }}
                className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs cursor-pointer"
              >
                Rời bài (không lưu kết quả ải này)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top minimal bar */}
      <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
        <button
          type="button"
          onClick={handleExitRequest}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-50 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          {stage === 'quiz' && lesson.isExam && !!lesson.timeLimitSeconds && (
            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-black border ${
                remainingSeconds <= 60
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-white text-slate-800 border-slate-200'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatTimer(remainingSeconds)}
            </span>
          )}

          <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${subjectMeta.badgeBg}`}>
            {lesson.isExam ? '📝 Thi thử' : `${subjectMeta.emoji} ${subjectMeta.name}`} · Lớp {lesson.grade}
          </span>
          {lesson.level === 'advanced' && !lesson.isExam && (
            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-violet-100 text-violet-700">
              ✨ Nâng cao
            </span>
          )}
        </div>
      </div>

      {/* STAGE 1: INTRO / MICRO-LESSON OR KEY POINTS */}
      {stage === 'intro' && lesson.microLesson ? (
        <MicroLessonCard
          config={lesson.microLesson}
          onStart={startQuiz}
          onSpeak={(text, lang) => speak(text, lang)}
          isSpeaking={isSpeaking}
        />
      ) : stage === 'intro' && (
        <div className="lesson-surface rounded-3xl border shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4">
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 ${subjectMeta.accentBg} ${subjectMeta.accentBorder} shadow-xs shrink-0 flex items-center justify-center text-4xl`}
              aria-hidden="true"
            >
              {subjectMeta.emoji}
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                {lesson.curriculumTag}
              </p>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-800 leading-snug">
                {lesson.title}
              </h2>
              <p className="text-slate-600 text-base">{lesson.subtitle}</p>
            </div>
          </div>

          <div className={`rounded-2xl p-5 border ${subjectMeta.accentBg} ${subjectMeta.accentBorder} space-y-3`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-extrabold text-slate-800">
                <Sparkles className={`w-5 h-5 ${subjectMeta.accentText}`} />
                <span>{lesson.isExam ? 'Lưu ý trước khi làm bài thi' : 'Ghi nhớ nhanh trước khi làm bài'}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  unlockSpeechAudio();
                  const script = `${lesson.title}. ${lesson.keyPoints.join('. ')}`;
                  speak(script, 'vi-VN');
                }}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-white border-2 border-teal-300 text-teal-800 font-black text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shadow-2xs active:scale-95"
              >
                <Volume2 className="w-4 h-4" />
                {isSpeaking ? 'Đang giảng...' : 'Nghe giảng bài'}
              </button>
            </div>
            <ul className="space-y-2.5">
              {lesson.keyPoints.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-slate-700 text-base leading-relaxed">
                  <span className="w-6 h-6 rounded-full bg-white text-slate-700 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                    {idx + 1}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Worked Example Card: Học nhanh cùng Bim */}
          {!lesson.isExam && (
            <div className="rounded-2xl p-5 border-2 border-amber-200 bg-amber-50/70 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="font-black text-amber-950 text-base flex items-center gap-2">
                  <span>🐲</span>
                  <span>Học nhanh cùng Bim · {quickExample.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    unlockSpeechAudio();
                    speak(
                      `${quickExample.samplePrompt}. ${quickExample.steps.join(' ')}. Kết quả là ${quickExample.finalAnswer}.`,
                      'vi-VN'
                    );
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Nghe ví dụ mẫu
                </button>
              </div>
              <p className="text-base sm:text-lg font-black text-slate-800 bg-white px-4 py-2.5 rounded-xl border border-amber-200">
                {quickExample.samplePrompt}
              </p>
              <ol className="space-y-2">
                {quickExample.steps.slice(0, introStepIdx).map((st, idx) => (
                  <li
                    key={idx}
                    className="p-2.5 rounded-xl bg-white/90 border border-amber-100 text-sm sm:text-base font-bold text-slate-700 animate-pop"
                  >
                    {st}
                  </li>
                ))}
              </ol>
              {introStepIdx < quickExample.steps.length ? (
                <button
                  type="button"
                  onClick={() => setIntroStepIdx((v) => Math.min(quickExample.steps.length, v + 1))}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-sm cursor-pointer transition-colors"
                >
                  Xem bước tiếp theo ({introStepIdx}/{quickExample.steps.length}) →
                </button>
              ) : (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-black text-sm">
                  ✅ Kết quả mẫu: {quickExample.finalAnswer} — Con sẵn sàng tự làm bài rồi!
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="text-sm text-slate-500 font-semibold">
              Gồm <span className="text-slate-800 font-extrabold">{lesson.questions.length} câu hỏi</span> · Khoảng {lesson.durationMinutes} phút
            </div>
            <button
              type="button"
              disabled={!lesson.isExam && !lesson.isReview && introStepIdx < quickExample.steps.length}
              onClick={startQuiz}
              className={`btn-3d btn-shine px-8 py-4 rounded-2xl text-white font-black text-base flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                lesson.isExam
                  ? 'bg-violet-600 border-violet-800'
                  : 'bg-sky-500 border-sky-700'
              }`}
            >
              {lesson.timeLimitSeconds
                ? 'Bắt đầu tính giờ'
                : !lesson.isExam && !lesson.isReview && introStepIdx < quickExample.steps.length
                ? 'Xem hết ví dụ mẫu để bắt đầu'
                : 'Con hiểu cách làm rồi — Bắt đầu!'}
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 2: QUIZ */}
      {stage === 'quiz' && currentQ && (
        <div
          className={`lesson-surface relative rounded-[2rem] border-2 shadow-md p-4 sm:p-7 space-y-4 sm:space-y-5 ${isChecked && !isCorrect ? 'lesson-guidance' : ''}`}
        >
          {/* Progress header */}
          <div className="space-y-2">
            {inMasteryRetry && (
              <div className="p-3 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-xs sm:text-sm font-black flex items-center gap-2 animate-pop">
                <span>🧠</span>
                <span>
                  Vòng Thử Lại Để Hiểu Thật: tự làm lại các câu cùng dạng vừa nhầm trước khi chốt ải!
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm font-bold text-slate-500">
              <span>
                {inMasteryRetry
                  ? `Thử lại ${activeDisplayIdx + 1} / ${activeTotalCount}`
                  : `Câu ${currentIdx + 1} / ${lesson.questions.length}`}
              </span>
              <div className="flex items-center gap-2.5">
                {combo >= 2 && !inMasteryRetry && (
                  <span className="lesson-combo" data-milestone={combo === 3 || combo === 5}>
                    {combo === 5 ? '🌟' : '🔥'} Combo ×{combo}
                  </span>
                )}
                <span ref={scoreHud} className="lesson-score" aria-label={`${score} câu đúng`}>
                  <span aria-hidden="true">★</span> {score} câu đúng
                  <span ref={flyingStar} className="lesson-flying-star" aria-hidden="true">★</span>
                </span>
              </div>
            </div>
            {/* Animated Character Progress Track running to Trophy */}
            <div className="relative pt-7 pb-1">
              <div className="w-full h-4 rounded-full bg-slate-100 overflow-hidden p-0.5 border border-slate-200/80">
                <div
                  className={`relative h-full rounded-full transition-all duration-500 overflow-hidden ${
                    inMasteryRetry
                      ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500'
                      : 'bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500'
                  }`}
                  style={{
                    width: `${Math.max(8, ((activeDisplayIdx + (isChecked ? 1 : 0)) / Math.max(1, activeTotalCount)) * 100)}%`,
                  }}
                >
                  <div className="absolute inset-0 btn-shine" />
                </div>
              </div>
              <div
                className="absolute top-0 transition-all duration-500 -translate-x-1/2"
                style={{
                  left: `${Math.min(
                    95,
                    Math.max(6, ((activeDisplayIdx + (isChecked ? 1 : 0)) / Math.max(1, activeTotalCount)) * 100)
                  )}%`,
                }}
              >
                <span className="relative inline-block text-2xl leading-none drop-shadow-xs">
                  {avatar}
                  {accessory && <span className="absolute -top-2 -right-1.5 text-xs">{accessory}</span>}
                </span>
              </div>
              <span className="absolute top-0.5 right-0 text-xl leading-none" title="Đích đến">
                🏆
              </span>
            </div>
          </div>

          {/* Prompt + Audio / Mic / Scratchpad Helper Bar */}
          <div className="space-y-3">
            <h3 className="text-lg sm:text-2xl font-extrabold text-slate-800 leading-snug">
              {currentQ.prompt}
            </h3>

            {/* Interactive Tutor Toolbar (evenly spaced) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-nowrap">
              <button
                type="button"
                onClick={() =>
                  speak(
                    currentQ.speechText || currentQ.prompt,
                    currentQ.speechText ? currentQ.speechLang || 'en-US' : 'vi-VN'
                  )
                }
                className={`px-2.5 py-1 rounded-xl border font-extrabold text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                  speakingMode === 'normal'
                    ? 'bg-sky-500 border-sky-600 text-white'
                    : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                {speakingMode === 'normal' ? 'Đọc...' : 'Nghe'}
              </button>

              <button
                type="button"
                onClick={() =>
                  speak(
                    currentQ.speechText || currentQ.prompt,
                    currentQ.speechText ? currentQ.speechLang || 'en-US' : 'vi-VN',
                    0.66
                  )
                }
                className={`px-2.5 py-1 rounded-xl border font-extrabold text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                  speakingMode === 'slow'
                    ? 'bg-emerald-500 border-emerald-600 text-white'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                }`}
              >
                🐢 {speakingMode === 'slow' ? 'Chậm...' : 'Chậm'}
              </button>

              {(lesson.subject === 'english' || currentQ.spelling || lesson.grade <= 2) && (
                <button
                  type="button"
                  onClick={startSpeakingPractice}
                  className={`px-2.5 py-1 rounded-xl border font-extrabold text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all ${
                    listening
                      ? 'bg-rose-500 border-rose-600 text-white animate-pulse'
                      : 'bg-pink-50 hover:bg-pink-100 text-pink-700 border-pink-200'
                  }`}
                >
                  {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {listening ? 'Nghe...' : 'Nói'}
                </button>
              )}

              {lesson.subject === 'math' && (
                <button
                  type="button"
                  onClick={() => setShowScratchpad(true)}
                  className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  Nháp
                </button>
              )}

              <button
                type="button"
                onClick={() => setAutoRead((v) => !v)}
                className={`px-2.5 py-1 rounded-xl border font-extrabold text-[11px] shrink-0 cursor-pointer ${
                  autoRead
                    ? 'bg-sky-600 border-sky-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
                title="Tự động đọc câu hỏi khi chuyển câu mới"
              >
                {autoRead ? '🔊 Tự đọc' : '🔇 Tắt đọc'}
              </button>
            </div>

            {/* Speaking Practice Feedback */}
            {spokenResult && (
              <div
                className={`p-3 rounded-2xl border text-xs sm:text-sm font-bold animate-pop ${
                  spokenResult.matched
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {spokenResult.matched
                  ? `🎤 Tuyệt vời! Bé vừa đọc "${spokenResult.text}" — phát âm rất rõ!`
                  : `🎤 Bé vừa đọc "${spokenResult.text}". Hãy bấm 🐢 Nghe chậm rồi thử nói lại nhé!`}
              </div>
            )}
            {micError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {micError}
              </div>
            )}

            {/* Visual Math & Spelling Aids (Vertical Math, Ten-Frame, Geometry, Fractions, Spelling) */}
            {bridge && !scaffoldMode && !isChecked && (
              <BridgeTenFrame key={currentQ.id} {...bridge} onInteract={() => markInteraction(true)} />
            )}
            {currentQ.interactiveTenFrame && !scaffoldMode && (
              <InteractiveTenFrame
                config={currentQ.interactiveTenFrame}
                questionKey={currentQ.id}
                onInteract={() => markInteraction(true)}
                onSpeak={(text, lang) => speak(text, lang)}
              />
            )}

            {currentQ.interactiveFraction && !scaffoldMode && (
              <InteractiveFractionModel
                config={currentQ.interactiveFraction}
                questionKey={currentQ.id}
                onInteract={() => markInteraction(true)}
              />
            )}

            <MathVisualAid
              verticalMath={currentQ.verticalMath}
              tenFrame={bridge ? undefined : currentQ.tenFrame}
              rectVisual={currentQ.rectVisual}
              fractionVisual={currentQ.fractionVisual}
              spelling={currentQ.spelling}
              balanceScale={currentQ.balanceScale}
              numberLine={currentQ.numberLine}
              clockVisual={currentQ.clockVisual}
              threeGroupVisual={currentQ.threeGroupVisual}
              showCarryHints={showHint || isChecked}
              showAnswer={isChecked}
              onSpeak={speak}
            />

            {bimFeedback && (
              <BimMascot
                mood={bimFeedback.mood}
                line={bimFeedback.line}
                size="sm"
                isSpeaking={isSpeaking}
                onReplay={() => speak(bimFeedback.line, 'vi-VN')}
              />
            )}

            {selfCorrectedBadge && isChecked && isCorrect && (
              <div className="p-3 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 font-black text-sm flex items-center gap-2 animate-pop">
                <span>🏅</span>
                <span>Thưởng Sao Dũng Cảm: Con đã tự sửa sai thành công!</span>
              </div>
            )}

            {/* SCAFFOLD QUESTION PANEL (Câu đệm khi sai) */}
            {scaffoldMode && currentQ.scaffoldQuestion && (
              <div className="p-4 sm:p-5 rounded-3xl bg-amber-50/90 border-2 border-amber-300 space-y-4 animate-pop">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-amber-400 text-white text-xs font-black">
                    💡 Câu đệm cùng Rồng Bim
                  </span>
                </div>

                <p className="text-base sm:text-lg font-black text-slate-800">
                  {currentQ.scaffoldQuestion.prompt}
                </p>

                {currentQ.scaffoldQuestion.interactiveTenFrame && (
                  <InteractiveTenFrame
                    config={currentQ.scaffoldQuestion.interactiveTenFrame}
                    questionKey={`${currentQ.id}-scaffold`}
                    onInteract={() => markInteraction(true)}
                    onSpeak={(text, lang) => speak(text, lang)}
                  />
                )}

                {currentQ.scaffoldQuestion.interactiveFraction && (
                  <InteractiveFractionModel
                    config={currentQ.scaffoldQuestion.interactiveFraction}
                    questionKey={`${currentQ.id}-scaffold`}
                    onInteract={() => markInteraction(true)}
                  />
                )}

                <div className={`grid grid-cols-1 sm:grid-cols-3 gap-3 ${scaffoldChecked ? 'pointer-events-none' : ''}`}>
                  {currentQ.scaffoldQuestion.options.map((opt) => {
                    const isRight = opt === currentQ.scaffoldQuestion!.correctAnswer;
                    const isPicked = scaffoldSelected === opt;
                    let st = 'bg-white border-2 border-amber-200 hover:border-teal-400 text-slate-800';
                    if (scaffoldChecked) {
                      if (isRight) st = 'bg-emerald-50 border-2 border-emerald-500 text-emerald-900';
                      else if (isPicked) st = 'bg-amber-50 border-2 border-amber-400 text-amber-950';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={scaffoldChecked}
                        onClick={() => checkScaffoldAnswer(opt)}
                        className={`min-h-[60px] px-4 py-3 rounded-2xl font-black text-base cursor-pointer transition-all ${st}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {scaffoldChecked && (
                  <div className="space-y-2 pt-1">
                    <p className="text-sm font-bold text-slate-700">
                      {scaffoldCorrect
                        ? currentQ.scaffoldQuestion.explanation || 'Giỏi lắm! Con đã hiểu cách làm rồi đó!'
                        : `Gợi ý: ${currentQ.scaffoldQuestion.hint}`}
                    </p>
                    <p className="text-xs sm:text-sm font-black text-teal-700 animate-pulse flex items-center gap-1.5">
                      <span>👆 Chạm bất kỳ đâu trên màn hình để quay lại sửa câu chính</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </p>
                  </div>
                )}
              </div>
            )}

            {currentQ.visual && (
              <div className="py-4 px-5 rounded-2xl bg-[#FAF8F5] border border-slate-200/70 text-center text-2xl sm:text-3xl font-bold tracking-wide text-slate-800">
                {currentQ.visual}
              </div>
            )}
          </div>

          {/* TYPE 1: CHOICE (3D Tactile Game Buttons) */}
          {!scaffoldMode && currentQ.type === 'choice' && currentQ.options && (
            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${isChecked ? 'pointer-events-none' : ''}`}>
              {currentQ.options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isSelected = selectedAnswer === opt;
                const isRightOption = opt === currentQ.correctAnswer;
                const badgeColors = [
                  'bg-sky-500 text-white',
                  'bg-amber-500 text-white',
                  'bg-emerald-500 text-white',
                  'bg-violet-500 text-white',
                ];

                let cardStyle =
                  'bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 hover:border-sky-400 hover:border-b-sky-500 hover:bg-sky-50/40 text-slate-800 active:translate-y-[3px] active:border-b-[2px]';
                if (isChecked) {
                  if (isRightOption) {
                    cardStyle =
                      'bg-emerald-50 border-2 border-emerald-500 border-b-[5px] border-b-emerald-600 text-emerald-900 ring-2 ring-emerald-200 scale-[1.01]';
                  } else if (isSelected && !isRightOption) {
                    cardStyle = 'bg-amber-50 border-2 border-amber-400 border-b-[4px] border-b-amber-500 text-amber-950';
                  } else {
                    cardStyle = 'bg-slate-50 border-2 border-slate-200 text-slate-400 opacity-75';
                  }
                } else if (isSelected) {
                  cardStyle = 'bg-sky-50 border-2 border-sky-500 border-b-[5px] border-b-sky-600 text-sky-900';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={isChecked}
                    onClick={(event) => checkAnswer(event.currentTarget, opt)}
                    className={`min-h-[60px] p-4 sm:p-5 rounded-2xl text-left font-extrabold text-base sm:text-lg flex items-center gap-3.5 transition-all cursor-pointer disabled:cursor-default ${cardStyle}`}
                  >
                    <span
                      className={`w-10 h-10 rounded-xl font-black text-base flex items-center justify-center shrink-0 shadow-2xs ${
                        badgeColors[idx % badgeColors.length]
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="leading-snug">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* TYPE 2: INPUT */}
          {!scaffoldMode && currentQ.type === 'input' && (
            <div className={`flex flex-col sm:flex-row gap-3 ${isChecked ? 'pointer-events-none' : ''}`}>
              <input
                type="text"
                disabled={isChecked}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isChecked) checkAnswer(e.currentTarget);
                }}
                placeholder="Nhập đáp án của bé vào đây..."
                className="flex-1 px-5 py-4 rounded-2xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none text-xl font-extrabold text-slate-800 bg-slate-50/50 focus:bg-white"
              />
              {!isChecked && (
                <button
                  type="button"
                  disabled={!inputValue.trim()}
                  onClick={(event) => checkAnswer(event.currentTarget)}
                  className="px-7 py-4 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-extrabold text-base cursor-pointer transition-colors"
                >
                  Kiểm tra
                </button>
              )}
            </div>
          )}

          {/* TYPE 3: MATCH PAIRS */}
          {!scaffoldMode && currentQ.type === 'match' && currentQ.pairs && (
            <div className={`space-y-3 ${isChecked ? 'pointer-events-none' : ''}`}>
              <p className="text-sm font-bold text-slate-500">
                Chạm 1 thẻ ở cột trái, sau đó chạm thẻ tương ứng ở cột phải ({matchedLefts.length}/{currentQ.pairs.length} cặp):
              </p>
              <div className="grid grid-cols-2 gap-3 sm:gap-5">
                <div className="space-y-3">
                  {currentQ.pairs.map((p) => {
                    const done = matchedLefts.includes(p.left);
                    const active = selectedLeft === p.left;
                    return (
                      <button
                        key={p.left}
                        type="button"
                        disabled={done || isChecked}
                        onClick={() => setSelectedLeft(p.left)}
                        className={`w-full p-4 rounded-2xl border-2 font-extrabold text-base sm:text-lg text-center transition-all cursor-pointer disabled:cursor-default ${
                          done
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                            : active
                            ? 'bg-sky-50 border-sky-500 text-sky-900 ring-2 ring-sky-200 scale-[1.02]'
                            : 'bg-white border-slate-200 hover:border-sky-300 text-slate-800'
                        }`}
                      >
                        {done ? `✓ ${p.left}` : p.left}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3">
                  {shuffledRightOptions.map((rightVal) => {
                    const matchedPair = currentQ.pairs!.find(
                      (p) => p.right === rightVal && matchedLefts.includes(p.left)
                    );
                    const isWrong = wrongFlash === rightVal;
                    return (
                      <button
                        key={rightVal}
                        type="button"
                        disabled={Boolean(matchedPair) || isChecked || !selectedLeft}
                        onClick={(event) => handleMatchRightClick(rightVal, event.currentTarget)}
                        className={`w-full p-4 rounded-2xl border-2 font-extrabold text-base sm:text-lg text-center transition-all cursor-pointer disabled:cursor-default ${
                          matchedPair
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                            : isWrong
                            ? 'bg-amber-50 border-amber-400 text-amber-950'
                            : selectedLeft
                            ? 'bg-white border-sky-200 hover:border-sky-500 hover:bg-sky-50/40 text-slate-800'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        {matchedPair ? `✓ ${rightVal}` : rightVal}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TYPE 4: ORDER WORDS OR NUMBERS */}
          {!scaffoldMode && currentQ.type === 'order' && currentQ.orderTokens && (() => {
            const isNumericOrder =
              lesson.subject === 'math' ||
              currentQ.orderTokens.every((t) => /^-?\d+([.,]\d+)?$/.test(t.trim()));
            return (
            <div className={`space-y-4 ${isChecked ? 'pointer-events-none' : ''}`}>
              {/* Drop zone */}
              <div className="min-h-[76px] p-4 rounded-2xl bg-[#FAF8F5] border-2 border-dashed border-slate-300 flex flex-wrap items-center gap-2">
                {pickedIndices.length === 0 ? (
                  <span className="text-slate-400 font-bold text-sm">
                    {isNumericOrder
                      ? 'Chạm lần lượt các số bên dưới theo đúng thứ tự yêu cầu...'
                      : 'Chạm lần lượt các từ bên dưới để xếp thành câu hoàn chỉnh...'}
                  </span>
                ) : (
                  pickedIndices.map((tokenIdx, pos) => (
                    <button
                      key={`${tokenIdx}-${pos}`}
                      type="button"
                      disabled={isChecked}
                      onClick={() =>
                        setPickedIndices((prev) => prev.filter((_, idx) => idx !== pos))
                      }
                      className="px-4 py-2 rounded-xl bg-sky-600 text-white font-extrabold text-base shadow-2xs cursor-pointer disabled:cursor-default"
                    >
                      {currentQ.orderTokens![tokenIdx]}
                    </button>
                  ))
                )}
              </div>

              {/* Token bank */}
              <div className="flex flex-wrap gap-2.5">
                {currentQ.orderTokens.map((tok, idx) => {
                  const used = pickedIndices.includes(idx);
                  return (
                    <button
                      key={`${tok}-${idx}`}
                      type="button"
                      disabled={used || isChecked}
                      onClick={() => setPickedIndices((prev) => [...prev, idx])}
                      className={`px-4 py-2.5 rounded-xl border-2 font-extrabold text-base transition-all cursor-pointer disabled:cursor-default ${
                        used
                          ? 'bg-slate-100 border-slate-200 text-slate-300'
                          : 'bg-white border-slate-200 hover:border-sky-400 text-slate-800 shadow-2xs'
                      }`}
                    >
                      {tok}
                    </button>
                  );
                })}
              </div>

              {!isChecked && (
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={pickedIndices.length !== currentQ.orderTokens.length}
                    onClick={(event) => checkAnswer(event.currentTarget)}
                    className="px-6 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-extrabold text-base cursor-pointer transition-colors"
                  >
                    {isNumericOrder ? 'Kiểm tra thứ tự' : 'Kiểm tra câu'}
                  </button>
                  {pickedIndices.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPickedIndices([])}
                      className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
                    >
                      Xếp lại
                    </button>
                  )}
                </div>
              )}
            </div>
            );
          })()}

          {/* Hint toggle before checking (disabled in exam mode or during scaffold) */}
          {!isChecked && !scaffoldMode && !lesson.isExam && (
            <div>
              {!showHint ? (
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="inline-flex items-center gap-2 text-sm font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-4 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  <Lightbulb className="w-4 h-4" />
                  Xem gợi ý nhẹ
                </button>
              ) : (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm sm:text-base font-semibold flex items-start gap-2.5">
                  <Lightbulb className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{currentQ.hint}</span>
                </div>
              )}
            </div>
          )}

          {/* Feedback & Step-by-step Coaching Panel */}
          {isChecked && !scaffoldMode && (
            <div
              ref={coachingPanelRef}
              className={`p-5 rounded-3xl border-2 space-y-3 animate-slide-up shadow-md ${
                isCorrect
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              {isCorrect ? (
                <>
                  <div className="flex items-center gap-2 font-black text-lg">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                    <span>
                      {inMasteryRetry
                        ? 'Chuẩn rồi! Con đã hiểu và tự làm đúng!'
                        : 'Chính xác! Bé làm giỏi lắm!'}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-semibold opacity-90 leading-relaxed">
                    💡 Giải thích: {currentQ.explanation}
                  </p>
                  <div className="pt-1 flex items-center justify-center">
                    <p
                      className={`text-xs sm:text-sm font-black inline-flex items-center gap-1.5 px-4 py-2 rounded-full ${
                        saving
                          ? 'bg-slate-200/80 text-slate-700'
                          : 'bg-emerald-100/90 text-emerald-800 animate-pulse'
                      }`}
                    >
                      {saving ? (
                        'Đang lưu kết quả...'
                      ) : (
                        <>
                          <span>
                            {!inMasteryRetry && currentIdx + 1 < lesson.questions.length
                              ? '👆 Chạm bất kỳ đâu trên màn hình để qua câu tiếp'
                              : !inMasteryRetry && !lesson.isExam && wrongInSessionRef.current.length > 0
                              ? '👆 Chạm bất kỳ đâu để vào vòng Thử lại câu vừa nhầm'
                              : inMasteryRetry && masteryIdx + 1 < masteryQueue.length
                              ? '👆 Chạm bất kỳ đâu để sang câu thử lại tiếp theo'
                              : '👆 Chạm bất kỳ đâu trên màn hình để xem kết quả'}
                          </span>
                          <ArrowRight className="w-4 h-4 shrink-0" />
                        </>
                      )}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 font-black text-lg text-amber-950">
                      <Lightbulb className="w-6 h-6 text-amber-700 shrink-0" />
                      <span>Cùng Bim xem kỹ để hiểu bài nhé!</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        speak(
                          coachingBreakdown?.spokenScript ||
                            `Đáp án đúng là ${currentQ.correctAnswer}. ${currentQ.explanation}`,
                          'vi-VN'
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Nghe Bim giảng lại
                    </button>
                  </div>

                  {/* 3-Part Pedagogical Breakdown */}
                  <div className="space-y-2 text-sm sm:text-base">
                    <div className="p-3 rounded-2xl bg-white/90 border border-amber-200">
                      <p className="text-xs font-black uppercase tracking-wide text-rose-700 mb-0.5">
                        1. Con đang nhầm ở đâu
                      </p>
                      <p className="font-bold text-slate-800">
                        {coachingBreakdown?.mistakeNote || 'Con chọn chưa khớp đáp án đúng.'}
                      </p>
                    </div>

                    <div className="p-3 rounded-2xl bg-white/90 border border-amber-200">
                      <p className="text-xs font-black uppercase tracking-wide text-sky-700 mb-1">
                        2. Cách làm đúng từng bước
                      </p>
                      <ul className="space-y-1 font-semibold text-slate-800 list-disc pl-5">
                        {(coachingBreakdown?.steps || [currentQ.explanation]).map((st, i) => (
                          <li key={i}>{st}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-300">
                      <p className="text-xs font-black uppercase tracking-wide text-emerald-700 mb-0.5">
                        3. Đáp án đúng
                      </p>
                      <p className="font-black text-emerald-900 text-base sm:text-lg">
                        {currentQ.correctAnswer}
                      </p>
                    </div>
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void nextStep()}
                      className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      <span>
                        {saving
                          ? 'Đang lưu kết quả...'
                          : !inMasteryRetry && currentIdx + 1 === lesson.questions.length && !lesson.isExam
                          ? 'Con hiểu rồi — Vào vòng thử lại!'
                          : 'Con hiểu rồi — Tiếp tục'}
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* STAGE 3: SUMMARY */}
      {stage === 'summary' && (
        <div className="lesson-surface rounded-3xl border shadow-xs p-8 text-center space-y-6 animate-pop">
          <ConfettiBurst active={earnedStars === 3} />
          <div className="flex flex-col items-center gap-3">
            <img
              src="/images/celebration-trophy.jpg"
              alt="Chúc mừng bé hoàn thành bài học"
              className="w-32 h-32 sm:w-36 sm:h-36 rounded-3xl object-cover shadow-xs border border-amber-100"
            />
            <div className="flex items-center justify-center gap-2.5">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  style={{ animationDelay: `${s * 140}ms` }}
                  className={`w-14 h-14 ${
                    s <= earnedStars
                      ? 'text-amber-400 fill-amber-400 drop-shadow-sm animate-star-pop'
                      : 'text-slate-200 fill-slate-100'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            {lesson.isExam && (
              <div className="inline-block px-4 py-1.5 rounded-full bg-violet-100 text-violet-800 font-black text-base mb-1">
                Điểm thi thử: {scoreOutOf10} / 10 điểm
              </div>
            )}
            <h2 className="text-3xl font-black text-slate-800">
              {earnedStars === 3
                ? 'Xuất sắc tuyệt vời!'
                : earnedStars === 2
                ? 'Rất tốt! Cố thêm chút nữa nhé!'
                : earnedStars === 1 ? 'Hoàn thành bài học rồi!' : 'Bé thử lại nhé! Cần đúng ít nhất 60% để qua ải.'}
            </h2>
            <p className="text-slate-600 text-lg font-semibold">
              Bé trả lời đúng lần đầu{' '}
              <span className="text-sky-700 font-black">
                {score} / {lesson.questions.length}
              </span>{' '}
              câu hỏi
              {starDelta > 0 && (
                <span className="text-amber-600 font-black"> · +{starDelta} sao mới!</span>
              )}
            </p>
            {masteryTotalRef.current > 0 && (
              <p className="text-emerald-700 text-sm sm:text-base font-extrabold">
                🧠 Vòng Thử Lại Để Hiểu Thật: con đã tự sửa đúng{' '}
                {Math.min(masteryFixedCount, masteryTotalRef.current)}/{masteryTotalRef.current} câu từng nhầm!
              </p>
            )}
          </div>

          <BimGiftChest />
          {earnedStars >= 2 && (
            <details className="text-sm text-amber-800 font-bold">
              <summary className="cursor-pointer py-2">Vòng quay may mắn</summary>
              <LuckyWheel />
            </details>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={lesson.isDynamic && onReplayDynamic ? onReplayDynamic : startQuiz}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-5 h-5" />
              {lesson.isDynamic ? 'Tạo bộ đề mới' : 'Làm lại bài này'}
            </button>
            <button
              type="button"
              onClick={onExit}
              className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              Chọn bài học tiếp theo
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
      {/* Scratchpad Modal for Touch/Mouse Rough Work */}
      <ScratchpadModal
        open={showScratchpad}
        promptText={currentQ?.prompt || lesson.title}
        onClose={() => setShowScratchpad(false)}
      />
    </div>
  );
};
