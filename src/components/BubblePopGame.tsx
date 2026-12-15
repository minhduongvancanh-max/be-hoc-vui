import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Heart, RotateCcw, Sparkles, Star, Timer } from 'lucide-react';
import { Grade, SubjectId } from '../types';
import { allLessons } from '../data/curriculum';
import { generateDynamicMathQuestions } from '../data/mathGenerator';
import { playCorrectSound, playSuccessFanfare, playWrongSound } from '../utils/sound';
import { ConfettiBurst } from './ConfettiBurst';

interface BubblePopGameProps {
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
  options: string[];
  correctAnswer: string;
  hint?: string;
  explanation?: string;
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
  onExit,
  onReviewLockChange,
  onFinish,
}) => {
  const [exitGuardOpen, setExitGuardOpen] = useState(false);
  const [phase, setPhase] = useState<'playing' | 'done'>('playing');
  const [speedMode, setSpeedMode] = useState<boolean>(false);
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [timeLeft, setTimeLeft] = useState(45);
  const [poppedText, setPoppedText] = useState<string | null>(null);
  const [wrongOpt, setWrongOpt] = useState<string | null>(null);
  const [coachTip, setCoachTip] = useState<string | null>(null);
  const [inRetryPhase, setInRetryPhase] = useState(false);
  const [retryRounds, setRetryRounds] = useState<RoundItem[]>([]);
  const [retryIdx, setRetryIdx] = useState(0);
  const [retryFixedCount, setRetryFixedCount] = useState(0);
  const [earnedStars, setEarnedStars] = useState(0);
  const [seed, setSeed] = useState(0);

  const isRelaxedMode = grade <= 2 || !speedMode;
  const startedAtRef = useRef<number>(Date.now());

  const finishedRef = useRef(false);
  const missedRound = useRef(false);
  const lockedRound = useRef(false);
  const missedItemsRef = useRef<RoundItem[]>([]);
  const advanceTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(advanceTimer.current), []);
  const scoreRef = useRef(0);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  const rounds: RoundItem[] = useMemo(() => {
    const mathQs = generateDynamicMathQuestions(grade, 8)
      .filter((q) => q.type === 'choice' && q.options && q.options.length >= 2)
      .map((q) => ({
        prompt: q.prompt,
        options: q.options!,
        correctAnswer: q.correctAnswer,
        hint: q.hint,
        explanation: q.explanation,
      }));

    const otherQs = allLessons
      .filter((l) => l.grade === grade && l.subject === subject)
      .flatMap((l) => l.questions)
      .filter((q) => q.type === 'choice' && q.options && q.options.length >= 2)
      .map((q) => ({
        prompt: q.prompt,
        options: q.options!,
        correctAnswer: q.correctAnswer,
        hint: q.hint,
        explanation: q.explanation,
      }));

    const combined = subject === 'math' ? [...mathQs, ...otherQs] : otherQs;
    return shuffle(combined).slice(0, 12);
  }, [grade, subject, seed]);

  const activeList = inRetryPhase ? retryRounds : rounds;
  const activeIdx = inRetryPhase ? retryIdx : roundIdx;
  const currentRound = activeList[activeIdx];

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
    if (phase !== 'playing' || isRelaxedMode) return;
    const t = window.setInterval(() => {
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
  }, [phase, isRelaxedMode]);

  function handleBubbleTap(opt: string) {
    if (phase !== 'playing' || !currentRound || finishedRef.current || lockedRound.current) return;

    if (opt === currentRound.correctAnswer) {
      playCorrectSound();
      lockedRound.current = true;
      setCoachTip(null);
      setWrongOpt(null);

      let nextScore = scoreRef.current;
      if (!inRetryPhase) {
        nextScore = scoreRef.current + (missedRound.current ? 0 : 1);
        scoreRef.current = nextScore;
        setScore(nextScore);
        if (!missedRound.current) setCombo((c) => c + 1);
      } else if (!missedRound.current) {
        setRetryFixedCount((c) => c + 1);
      }
      setPoppedText(opt);

      advanceTimer.current = window.setTimeout(() => {
        setPoppedText(null);
        if (!inRetryPhase) {
          if (roundIdx + 1 >= rounds.length) {
            if (missedItemsRef.current.length > 0) {
              const reviewQueue = missedItemsRef.current.map((item) => ({
                ...item,
                options: shuffle(item.options),
              }));
              setRetryRounds(reviewQueue);
              setRetryIdx(0);
              setInRetryPhase(true);
              missedRound.current = false;
              lockedRound.current = false;
            } else {
              const elapsed = isRelaxedMode
                ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
                : 45 - timeLeft;
              finishGame(nextScore, elapsed);
            }
          } else {
            missedRound.current = false;
            lockedRound.current = false;
            setRoundIdx((i) => i + 1);
          }
        } else {
          if (retryIdx + 1 >= retryRounds.length) {
            const elapsed = isRelaxedMode
              ? Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
              : 45 - timeLeft;
            finishGame(scoreRef.current, elapsed);
          } else {
            missedRound.current = false;
            lockedRound.current = false;
            setRetryIdx((i) => i + 1);
          }
        }
      }, 420);
    } else {
      if (!missedRound.current && !inRetryPhase) {
        if (!missedItemsRef.current.some((item) => item.prompt === currentRound.prompt)) {
          missedItemsRef.current = [...missedItemsRef.current, currentRound];
        }
      }
      missedRound.current = true;
      playWrongSound();
      setCombo(0);
      setWrongOpt(opt);
      const guidance =
        currentRound.hint ||
        currentRound.explanation ||
        'Đọc kỹ đề bài và tính chậm lại từng bước rồi chọn bóng đúng nhé!';
      setCoachTip(`💡 Bim gợi ý: ${guidance}`);
      if (!isRelaxedMode && !inRetryPhase) {
        const nextHearts = hearts - 1;
        setHearts(nextHearts);
        if (nextHearts <= 0) {
          finishGame(scoreRef.current, 45 - timeLeft);
        }
      }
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
    setCoachTip(null);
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
            <div className="text-4xl">🎈</div>
            <h3 className="text-lg font-black text-slate-900">Đang ôn lại câu vừa nhầm!</h3>
            <p className="text-sm font-bold text-slate-600 leading-relaxed">
              Con chỉ còn <strong className="text-amber-700">{Math.max(1, retryRounds.length - retryIdx)} câu</strong> ôn nữa là hoàn thành ván Bắn Bóng và lưu sao rồi!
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
          className="px-3.5 py-2 rounded-2xl bg-white border-2 border-slate-200 font-black text-xs text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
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
            🎈 {score} điểm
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
                  : `🎈 Bắn Bóng Kiến Thức · Câu ${roundIdx + 1}/${rounds.length}`}
              </span>
              {combo >= 2 && !inRetryPhase && (
                <span className="px-2.5 py-0.5 rounded-full bg-orange-500 text-white text-[11px] font-black animate-pop">
                  🔥 Combo x{combo}!
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-xl font-black text-slate-800 leading-snug">
              {currentRound.prompt}
            </h3>
            {coachTip && (
              <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-xs sm:text-sm font-bold text-left animate-pop">
                {coachTip}
              </div>
            )}
          </div>

          {/* Floating Candy Bubbles Grid */}
          <div className="relative z-10 grid grid-cols-2 gap-4 my-6">
            {currentRound.options.map((opt, idx) => {
              const isPopped = poppedText === opt;
              const isWrong = wrongOpt === opt;
              const delay = `${idx * 0.35}s`;
              return (
                <button
                  key={`${roundIdx}-${opt}`}
                  type="button"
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

          <p className="relative z-10 text-center text-xs font-extrabold text-sky-900/75">
            {inRetryPhase
              ? 'Bim ôn lại câu con vừa nhầm để con chắc chắn hiểu bài nhé!'
              : coachTip
              ? 'Đọc gợi ý của Bim ở trên rồi chọn lại quả bóng đúng nhé (câu này 0 điểm nhưng giúp con nhớ bài)!'
              : isRelaxedMode
              ? 'Chạm vào quả bóng mang đáp án đúng ngay lần đầu để ghi điểm!'
              : 'Chạm thật nhanh vào quả bóng mang đáp án đúng trước khi hết giờ!'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-[2.25rem] border-4 border-pink-200 shadow-xl p-7 text-center space-y-5 animate-pop">
          <div className="text-5xl animate-bounce">🎈🏆</div>
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
              {earnedStars < 0 ? 'Chưa lưu được kết quả.' : earnedStars === 0 ? 'Bé thử lại nhé! Cần đúng ngay lần đầu ít nhất 60% để qua ải.' : score >= 6 ? 'Siêu xạ thủ Kiến Thức!' : 'Chơi vui quá bé ơi!'}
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
