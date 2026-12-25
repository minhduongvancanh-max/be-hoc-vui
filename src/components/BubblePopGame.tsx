import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Heart, RotateCcw, Sparkles, Star, Timer, Volume2 } from 'lucide-react';
import { Grade, Question, SubjectId } from '../types';
import { allLessons } from '../data/curriculum';
import { generateDynamicMathQuestions } from '../data/mathGenerator';
import { generateV2StageQuestions } from '../data/v2/generator';
import { playCorrectSound, playSuccessFanfare, playWrongSound } from '../utils/sound';
import { ConfettiBurst } from './ConfettiBurst';

import { isTrainStage } from '../utils/stageGame';
import { persistPlayDraft, readPlayDraft, useStageEvents } from '../utils/playSession';
import { createClientEventId } from '../utils/attemptQueue';
import { getEnglishPronunciationTarget, getPromptSpeechPayload, speakText, stopSpeaking } from '../utils/speech';
import { buildStepByStepCoaching } from '../utils/tutorHelper';
import { buildSameFormatVariant, nextLiveAttemptSeed } from '../utils/questionVariant';
import { TrainSwitch } from './TrainSwitch';

interface BubblePopGameProps {
  profileId?: number;
  stageId?: string;
  stageNumber?: number;
  grade: Grade;
  subject: SubjectId;
  onExit: () => void;
  onReviewLockChange?: (locked: boolean) => void;
  onFinish: (result: { score: number; totalQuestions: number; durationSeconds: number }) => Promise<{
    starsEarned: number;
    starDelta: number;
  }>;
}

interface RoundItem {
  prompt: string;
  visual?: string;
  options: string[];
  correctAnswer: string;
  hint?: string;
  explanation?: string;
  speechText?: string;
  speechLang?: 'vi-VN' | 'en-US';
}

function isBubbleCompatible(q: Question): boolean {
  if (q.type !== 'choice' || !Array.isArray(q.options) || q.options.length < 2) return false;
  if (
    q.clockVisual ||
    q.interactiveTenFrame ||
    q.interactiveFraction ||
    q.balanceScale ||
    q.numberLine ||
    q.threeGroupVisual
  ) {
    return false;
  }
  return true;
}

function toRoundItem(q: Question): RoundItem {
  return {
    prompt: q.prompt,
    visual: q.visual,
    options: q.options!,
    correctAnswer: q.correctAnswer,
    hint: q.hint,
    explanation: q.explanation,
    speechText: q.speechText,
    speechLang: q.speechLang,
  };
}

interface GameDraft {
  sessionId: string;
  rounds: RoundItem[];
  speedMode: boolean;
  roundIdx: number;
  score: number;
  combo: number;
  hearts: number;
  timeLeft: number;
  poppedText: string | null;
  wrongOpt: string | null;
  inRetryPhase: boolean;
  retryRounds: RoundItem[];
  retryIdx: number;
  retryFixedCount: number;
  startedAt: number;
  missedRound: boolean;
  missedItems: RoundItem[];
}

const BUBBLE_STYLES = [
  'from-pink-400 to-rose-500 border-pink-200',
  'from-sky-400 to-blue-500 border-sky-200',
  'from-amber-400 to-orange-500 border-amber-200',
  'from-emerald-400 to-teal-500 border-emerald-200',
];

function shuffle<T>(arr: T[]): T[] {
  const c = [...arr];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

export const BubblePopGame: React.FC<BubblePopGameProps> = ({
  grade,
  subject,
  profileId,
  stageId,
  stageNumber,
  onExit,
  onReviewLockChange,
  onFinish,
}) => {
  const id = stageId ?? 'game-' + grade + '-' + subject;
  const draftKey = 'bhv-game-v1:' + profileId + ':' + id;
  const [draft] = useState(() => readPlayDraft<GameDraft>(draftKey));
  const [sessionId, setSessionId] = useState(() => draft.sessionId ?? createClientEventId());
  const train = isTrainStage(stageNumber);
  const gameName = train ? 'Tàu chuyển ray' : 'Bắn Bóng Kiến Thức';
  const [exitGuardOpen, setExitGuardOpen] = useState(false);
  const [phase, setPhase] = useState<'playing' | 'done'>('playing');
  const [speedMode, setSpeedMode] = useState<boolean>(draft.speedMode ?? false);
  const [roundIdx, setRoundIdx] = useState(draft.roundIdx ?? 0);
  const [score, setScore] = useState(draft.score ?? 0);
  const [combo, setCombo] = useState(draft.combo ?? 0);
  const [hearts, setHearts] = useState(draft.hearts ?? 3);
  const [timeLeft, setTimeLeft] = useState(draft.timeLeft ?? 45);
  const [poppedText, setPoppedText] = useState<string | null>(draft.poppedText ?? null);
  const [wrongOpt, setWrongOpt] = useState<string | null>(draft.wrongOpt ?? null);
  const [inRetryPhase, setInRetryPhase] = useState(draft.inRetryPhase ?? false);
  const [retryRounds, setRetryRounds] = useState<RoundItem[]>(draft.retryRounds ?? []);
  const [retryIdx, setRetryIdx] = useState(draft.retryIdx ?? 0);
  const [retryFixedCount, setRetryFixedCount] = useState(draft.retryFixedCount ?? 0);
  const [earnedStars, setEarnedStars] = useState(0);
  const [seed, setSeed] = useState(0);

  const isRelaxedMode = grade <= 2 || !speedMode;
  const startedAtRef = useRef<number>(draft.startedAt ?? Date.now());

  const finishedRef = useRef(false);
  const missedRound = useRef(draft.missedRound ?? false);
  const lockedRound = useRef(draft.poppedText != null || draft.wrongOpt != null);
  const missedItemsRef = useRef<RoundItem[]>(draft.missedItems ?? []);
  const advanceTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(advanceTimer.current), []);
  const scoreRef = useRef(score);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  const rounds: RoundItem[] = useMemo(() => {
    if (seed === 0 && draft.rounds?.length) {
      // Backfill visual if a saved draft from an older session stripped q.visual
      const lookup = new Map<string, string>();
      for (const l of allLessons) {
        if (l.grade === grade && l.subject === subject) {
          for (const q of l.questions) {
            if (q.visual) lookup.set(q.prompt, q.visual);
          }
        }
      }
      return draft.rounds.map((r) => (r.visual || !lookup.has(r.prompt) ? r : { ...r, visual: lookup.get(r.prompt) }));
    }
    const runSeed = nextLiveAttemptSeed();
    const mathQs = generateDynamicMathQuestions(grade, 8)
      .filter(isBubbleCompatible)
      .map(toRoundItem);

    const usedPrompts = new Set<string>();
    const otherQs = allLessons
      .filter((l) => l.grade === grade && l.subject === subject)
      .flatMap((l) => l.questions)
      .filter(isBubbleCompatible)
      .map((q, idx) => {
        const varied = buildSameFormatVariant(q, {
          grade,
          subject,
          seed: `${runSeed}-b-${idx}`,
          round: 1,
          excludePrompts: usedPrompts,
        });
        const candidate = isBubbleCompatible(varied) ? varied : { ...q, options: q.options ? shuffle(q.options) : [] };
        usedPrompts.add(candidate.prompt.trim());
        return toRoundItem(candidate);
      });

    const v2Qs =
      (stageNumber ?? 2) >= 16
        ? generateV2StageQuestions(subject, grade, stageNumber ?? 17, 10, runSeed)
            .filter(isBubbleCompatible)
            .map(toRoundItem)
        : [];

    const basePool = subject === 'math' ? [...v2Qs, ...mathQs, ...otherQs] : [...v2Qs, ...otherQs];
    const seen = new Set<string>();
    const deduped = basePool.filter((item) => {
      if (seen.has(item.prompt)) return false;
      seen.add(item.prompt);
      return true;
    });
    return shuffle(deduped).slice(0, 12);
  }, [grade, subject, stageNumber, seed]);

  const activeList = inRetryPhase ? retryRounds : rounds;
  const activeIdx = inRetryPhase ? retryIdx : roundIdx;
  const currentRound = activeList[activeIdx];

  const coachingPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (wrongOpt !== null) coachingPanel.current?.focus();
  }, [wrongOpt]);
  const coaching = currentRound && wrongOpt !== null ? buildStepByStepCoaching({
    ...currentRound, id: id + '-' + activeIdx, type: 'choice',
    hint: currentRound.hint ?? '', explanation: currentRound.explanation ?? '',
  }, wrongOpt, subject) : null;
  useEffect(() => () => stopSpeaking(), []);

  const emitStageEvent = useStageEvents(profileId, id, sessionId, activeIdx, phase === 'done' || finishedRef.current, draftKey);
  useEffect(() => {
    persistPlayDraft(draftKey, phase === 'done' ? null : {
      sessionId, rounds,
      speedMode, roundIdx, score, combo, hearts,
      timeLeft, poppedText, wrongOpt, inRetryPhase,
      retryRounds, retryIdx, retryFixedCount,
      startedAt: startedAtRef.current, missedRound: missedRound.current, missedItems: missedItemsRef.current,
    } satisfies GameDraft);
  });

  async function finishGame(finalScore: number, elapsed: number) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    window.clearTimeout(advanceTimer.current);
    const totalTarget = rounds.length || 1;
    try {
      const res = await onFinish({
        score: Math.min(finalScore, totalTarget),
        totalQuestions: totalTarget,
        durationSeconds: Math.max(10, elapsed),
      });
      setEarnedStars(res.starsEarned);
      playSuccessFanfare();
    } catch {
      setEarnedStars(-1);
    } finally {
      setPhase('done');
    }
  }

  useEffect(() => {
    if (phase !== 'playing' || isRelaxedMode || wrongOpt !== null) return;
    const t = window.setInterval(() => {
      if (lockedRound.current) return;
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          finishGame(scoreRef.current, 45);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase, isRelaxedMode, wrongOpt]);

  function advanceRound() {
    if (finishedRef.current) return;
    setWrongOpt(null);
    setPoppedText(null);
    if (activeIdx + 1 < activeList.length) {
      missedRound.current = false;
      lockedRound.current = false;
      if (inRetryPhase) setRetryIdx(activeIdx + 1);
      else setRoundIdx(activeIdx + 1);
      return;
    }
    if (!inRetryPhase && missedItemsRef.current.length > 0) {
      const seenInGame = new Set<string>(rounds.map((r) => r.prompt.trim()));
      const retrySeed = nextLiveAttemptSeed();
      setRetryRounds(
        missedItemsRef.current.map((item, idx) => {
          const baseQ: Question = {
            id: `${id}-miss-${idx}`,
            type: 'choice',
            prompt: item.prompt,
            visual: item.visual,
            options: item.options,
            correctAnswer: item.correctAnswer,
            hint: item.hint || '',
            explanation: item.explanation || '',
            speechText: item.speechText,
            speechLang: item.speechLang,
          };
          const variant = buildSameFormatVariant(baseQ, {
            grade,
            subject,
            seed: `${retrySeed}-${idx}`,
            round: 1,
            excludePrompts: seenInGame,
          });
          if (isBubbleCompatible(variant)) {
            seenInGame.add(variant.prompt.trim());
            return toRoundItem(variant);
          }
          return { ...item, options: shuffle(item.options) };
        })
      );
      setRetryIdx(0);
      setInRetryPhase(true);
      missedRound.current = false;
      lockedRound.current = false;
      return;
    }
    const elapsed = isRelaxedMode
      ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 45 - timeLeft;
    void finishGame(scoreRef.current, elapsed);
  }

  useEffect(() => {
    if (poppedText === null || phase !== 'playing') return;
    advanceTimer.current = window.setTimeout(advanceRound, 420);
    return () => window.clearTimeout(advanceTimer.current);
  }, [poppedText, phase]);

  function handleBubbleTap(opt: string) {
    if (phase !== 'playing' || !currentRound || finishedRef.current || lockedRound.current) return;

    if (opt === currentRound.correctAnswer) {
      playCorrectSound();
      lockedRound.current = true;
      setWrongOpt(null);

      let nextScore = scoreRef.current;
      if (!inRetryPhase) {
        nextScore = scoreRef.current + (missedRound.current ? 0 : 1);
        scoreRef.current = nextScore;
        setScore(nextScore);
        if (!missedRound.current) setCombo((c) => c + 1);
      } else if (!missedRound.current) {
        emitStageEvent('retry_pass');
        setRetryFixedCount((c) => c + 1);
      }
      setPoppedText(opt);

    } else {
      lockedRound.current = true;
      if (!missedRound.current && !inRetryPhase) {
        if (!missedItemsRef.current.some((item) => item.prompt === currentRound.prompt)) {
          missedItemsRef.current = [...missedItemsRef.current, currentRound];
        }
      }
      if (!missedRound.current) emitStageEvent('question_wrong');
      missedRound.current = true;
      playWrongSound();
      setCombo(0);
      setWrongOpt(opt);
      if (!isRelaxedMode && !inRetryPhase) setHearts((remaining) => remaining - 1);
    }
  }

  function handleReplay() {
    missedRound.current = false;
    lockedRound.current = false;
    missedItemsRef.current = [];
    setInRetryPhase(false);
    setRetryRounds([]);
    setRetryIdx(0);
    setRetryFixedCount(0);
    setEarnedStars(0);
    finishedRef.current = false;
    startedAtRef.current = Date.now();
    setPhase('playing');
    setRoundIdx(0);
    setScore(0);
    setCombo(0);
    setHearts(3);
    setTimeLeft(45);
    setPoppedText(null);
    setWrongOpt(null);
    setSessionId(createClientEventId());
    setSeed((s) => s + 1);
  }

  useEffect(() => {
    const locked = phase === 'playing' && inRetryPhase;
    onReviewLockChange?.(locked);
    return () => {
      onReviewLockChange?.(false);
    };
  }, [phase, inRetryPhase, onReviewLockChange]);

  function handleExitRequest() {
    if (phase === 'playing' && inRetryPhase) {
      setExitGuardOpen(true);
      return;
    }
    onReviewLockChange?.(false);
    onExit();
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4 animate-pop">
      <ConfettiBurst active={phase === 'done' && earnedStars >= 2} />

      {exitGuardOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border-4 border-amber-400 shadow-2xl p-6 space-y-4 text-center animate-pop">
            <div className="text-4xl">{train ? '🚂' : '🎈'}</div>
            <h3 className="text-lg font-black text-slate-900">Đang ôn lại câu vừa nhầm!</h3>
            <p className="text-sm font-bold text-slate-600 leading-relaxed">
              Con chỉ còn <strong className="text-amber-700">{Math.max(1, retryRounds.length - retryIdx)} câu</strong> ôn nữa là hoàn thành ván {gameName} và lưu sao rồi!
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
                Thoát game (không lưu kết quả)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Game Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleExitRequest}
          className="px-3.5 py-2 rounded-2xl bg-white border-2 border-slate-200 font-black text-xs text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          Thoát game
        </button>

        <div className="flex items-center gap-2 flex-wrap justify-end">
          {!isRelaxedMode ? (
            <>
              <div className="flex items-center gap-0.5 px-2.5 py-1.5 rounded-full bg-white border-2 border-rose-200">
                {[1, 2, 3].map((h) => (
                  <Heart
                    key={h}
                    className={`w-4 h-4 transition-all ${
                      h <= hearts ? 'text-rose-500 fill-rose-500' : 'text-slate-200 fill-slate-200'
                    }`}
                  />
                ))}
              </div>

              <div
                className={`px-3 py-1.5 rounded-full font-black text-xs inline-flex items-center gap-1 border-2 ${
                  timeLeft <= 10
                    ? 'bg-rose-500 border-rose-600 text-white animate-pulse'
                    : 'bg-white border-sky-200 text-sky-700'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                {timeLeft}s
              </div>
            </>
          ) : (
            <span className="px-3 py-1.5 rounded-full bg-teal-50 border-2 border-teal-200 text-teal-800 font-black text-xs">
              🌿 Không đếm ngược · Không trừ tim
            </span>
          )}

          <div className="px-3 py-1.5 rounded-full bg-amber-400 text-white font-black text-xs shadow-xs">
            {train ? '🚂' : '🎈'} {score} điểm
          </div>
        </div>
      </div>

      {phase === 'playing' && currentRound ? (
        <div className="relative rounded-2xl border-4 border-[#4a2c12] shadow-[0_6px_0_#3c210b] overflow-hidden bg-gradient-to-b from-[#6fd1ff]/95 via-[#a6e3ff]/90 to-[#dff5d5]/95 p-5 sm:p-6 min-h-[490px] flex flex-col justify-between">
          {/* Decorative voxel clouds */}
          <div className="pointer-events-none absolute top-16 left-4 text-3xl opacity-50 animate-cloud">☁️</div>
          <div className="pointer-events-none absolute top-28 right-6 text-3xl opacity-50 animate-cloud-slow">☁️</div>

          {/* Question Wooden Plank Banner */}
          <div className="relative z-10 bg-[#fffaf0] rounded-xl border-[3px] border-[#6b4423] shadow-[0_4px_0_#4a2c12] p-4 text-center space-y-1.5">
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-md border-2 text-[11px] font-black ${
                inRetryPhase
                  ? 'bg-amber-200 border-amber-700 text-amber-950'
                  : 'bg-[#fde68a] border-[#78350f] text-[#451a03]'
              }`}>
                {inRetryPhase
                  ? `🧠 Ôn lại câu vừa nhầm (${retryIdx + 1}/${retryRounds.length})`
                  : `${train ? '🚂' : '🎈'} ${gameName} · Câu ${roundIdx + 1}/${rounds.length}`}
              </span>
              {combo >= 2 && !inRetryPhase && (
                <span className="px-2.5 py-0.5 rounded-full bg-orange-500 text-white text-[11px] font-black animate-pop">
                  🔥 Combo x{combo}!
                </span>
              )}
            </div>
            {currentRound.visual && (
              <div className="py-2 px-4 rounded-xl bg-white border-2 border-amber-300 shadow-2xs inline-block mx-auto text-3xl sm:text-4xl font-black tracking-wide text-slate-800">
                {currentRound.visual}
              </div>
            )}
            <h3 className="text-base sm:text-xl font-black text-slate-800 leading-snug">
              {currentRound.prompt}
            </h3>
            <div className="flex items-center justify-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  const payload = getPromptSpeechPayload(currentRound, subject);
                  void speakText(payload.text, payload.lang, 0.95, { subject });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 font-extrabold text-[11px] hover:bg-sky-100 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" /> Nghe đề
              </button>
              <button
                type="button"
                onClick={() => {
                  const payload = getPromptSpeechPayload(currentRound, subject);
                  void speakText(payload.text, payload.lang, 0.7, { subject });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-extrabold text-[11px] hover:bg-amber-100 cursor-pointer"
              >
                🐢 Đọc chậm
              </button>
            </div>
            {coaching && (() => {
              const enTarget = subject === 'english' ? getEnglishPronunciationTarget(currentRound) : null;
              return (
              <section ref={coachingPanel} tabIndex={-1} aria-label="Bim giải thích" className="mt-2 p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-sm text-left space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-black text-amber-950">🐲 Bim mách nhỏ dễ hiểu:</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {enTarget && (
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-300 text-sky-900 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
                        onClick={() => void speakText(enTarget, 'en-US', 0.9, { subject: 'english' })}
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Phát âm chuẩn
                      </button>
                    )}
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded-xl bg-white border border-amber-300 text-amber-900 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
                      onClick={() => void speakText(coaching.spokenScript, 'vi-VN', 0.96, { subject })}
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Nghe Bim giảng
                    </button>
                  </div>
                </div>
                <p className="font-bold text-rose-800 leading-relaxed">💡 {coaching.mistakeNote}</p>
                <div className="space-y-1 text-slate-800 font-semibold">
                  {coaching.steps.map((step, i) => <p key={i}>👉 {step}</p>)}
                </div>
                <div>
                  <span className="inline-block px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 font-black">
                    ✅ Đáp án đúng: {currentRound.correctAnswer}
                  </span>
                </div>
                <button type="button" className="w-full rounded-xl p-3 bg-sky-700 hover:bg-sky-800 font-black text-white cursor-pointer" onClick={() => {
                  stopSpeaking();
                  if (!isRelaxedMode && hearts <= 0) void finishGame(scoreRef.current, 45 - timeLeft);
                  else advanceRound();
                }}>Con hiểu rồi — Sang câu tiếp</button>
              </section>
              );
            })()}
          </div>

          {train ? (
            <TrainSwitch key={sessionId + ':' + inRetryPhase + ':' + activeIdx} options={currentRound.options}
              station={activeIdx+1} stations={activeList.length} locked={lockedRound.current} onDepart={handleBubbleTap} />
          ) : (
          <div className="relative z-10 grid grid-cols-2 gap-4 my-6">
            {currentRound.options.map((opt, idx) => {
              const isPopped = poppedText === opt;
              const isWrong = wrongOpt === opt;
              const delay = `${idx * 0.35}s`;
              return (
                <button
                  key={`${roundIdx}-${opt}`}
                  type="button"
                  disabled={lockedRound.current}
                  onClick={() => handleBubbleTap(opt)}
                  style={{ animationDelay: delay }}
                  className={`node-3d relative min-h-[108px] sm:min-h-[124px] p-4 rounded-[2rem] border-4 bg-gradient-to-b text-white font-black text-base sm:text-lg flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                    BUBBLE_STYLES[idx % BUBBLE_STYLES.length]
                  } ${
                    isPopped
                      ? 'scale-125 opacity-0 duration-300'
                      : isWrong
                      ? 'ring-4 ring-sky-200'
                      : 'animate-float'
                  }`}
                >
                  {/* Glossy bubble shine dot */}
                  <span className="pointer-events-none absolute top-2.5 left-4 w-5 h-2.5 rounded-full bg-white/45 -rotate-12" />
                  <span className="leading-snug drop-shadow-xs">{opt}</span>
                </button>
              );
            })}
          </div>

          )}

          <p className="relative z-10 text-center text-xs font-extrabold text-sky-900/75">
            {inRetryPhase
              ? 'Bim ôn lại câu con vừa nhầm để con chắc chắn hiểu bài nhé!'
              : coaching ? ''
              : train ? 'Đến đúng ga ngay lần đầu để ghi điểm.'
              : isRelaxedMode
              ? 'Chạm vào quả bóng mang đáp án đúng ngay lần đầu để ghi điểm!'
              : 'Chạm thật nhanh vào quả bóng mang đáp án đúng trước khi hết giờ!'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-[2.25rem] border-4 border-pink-200 shadow-xl p-7 text-center space-y-5 animate-pop">
          <div className="text-5xl animate-bounce">{train ? '🚂' : '🎈'}🏆</div>
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
              {earnedStars < 0 ? 'Chưa lưu được kết quả.' : earnedStars === 0 ? 'Bé thử lại nhé! Cần đúng ngay lần đầu ít nhất 60% để qua ải.' : train ? 'Đoàn tàu đã về ga!' : score >= 6 ? 'Siêu xạ thủ Kiến Thức!' : 'Chơi vui quá bé ơi!'}
            </h2>
            <p className="text-slate-600 font-bold text-base">
              Bé chọn đúng ngay lần đầu <span className="text-pink-600 font-black">{score}/{rounds.length} câu</span>!
            </p>
            {retryRounds.length > 0 && (
              <p className="text-emerald-700 font-extrabold text-sm">
                🧠 Vòng ôn lại: bé đã tự sửa đúng {retryFixedCount}/{retryRounds.length} câu từng nhầm!
              </p>
            )}
          </div>

          <div className="flex items-center justify-center gap-2">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                style={{ animationDelay: `${s * 140}ms` }}
                className={`w-12 h-12 ${
                  s <= earnedStars
                    ? 'text-amber-400 fill-amber-400 animate-star-pop'
                    : 'text-slate-200 fill-slate-100'
                }`}
              />
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleReplay}
              className="pill-glossy w-full sm:w-auto px-7 py-3.5 rounded-full bg-gradient-to-b from-[#FF4DA6] to-[#E11D74] border-2 border-white text-white font-black text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              Chơi ván mới
            </button>
            <button
              type="button"
              onClick={onExit}
              className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-5 h-5 text-sky-600" />
              Về góc Chơi & Học
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
