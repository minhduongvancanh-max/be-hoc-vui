import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Flame,
  Medal,
  RotateCcw,
  Sparkles,
  Square,
  Swords,
  Trophy,
  Volume2,
} from 'lucide-react';
import { api } from '../api';
import { Grade, SubjectId, UserProfile } from '../types';
import { SUBJECTS } from '../data/subjectMeta';
import { loadGrade } from '../data/browserCurriculum';
import { buildWeeklyArenaTest, DiagnosticQuestion } from '../data/placementGenerator';
import { getPromptSpeechPayload, speakText, stopSpeaking } from '../utils/speech';
import { playCorrectSound, playSuccessFanfare, playWrongSound } from '../utils/sound';
import { ConfettiBurst } from './ConfettiBurst';

interface LeaderboardRow {
  rank: number;
  profileId: number;
  childName: string;
  avatar: string;
  bestScore: number;
  totalQuestions: number;
  bestDurationSeconds: number;
  medal: 'gold' | 'silver' | 'bronze' | 'none';
  isMe: boolean;
}

interface WeeklyArenaProps {
  initialGrade: Grade;
  childName: string;
  onExit: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onOpenCertificate: (title: string, subtitle: string, badgeText?: string, grade?: Grade) => void;
}

const ARENA_TIME_LIMIT_SECONDS = 8 * 60; // 8 minutes

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function medalMeta(medal: 'gold' | 'silver' | 'bronze' | 'none') {
  if (medal === 'gold') {
    return {
      emoji: '🥇',
      label: 'Huy Chương Vàng',
      badge: '🥇 HUY CHƯƠNG VÀNG',
      pillClass: 'bg-amber-100 text-amber-800 border-amber-300',
    };
  }
  if (medal === 'silver') {
    return {
      emoji: '🥈',
      label: 'Huy Chương Bạc',
      badge: '🥈 HUY CHƯƠNG BẠC',
      pillClass: 'bg-slate-100 text-slate-700 border-slate-300',
    };
  }
  if (medal === 'bronze') {
    return {
      emoji: '🥉',
      label: 'Huy Chương Đồng',
      badge: '🥉 HUY CHƯƠNG ĐỒNG',
      pillClass: 'bg-orange-100 text-orange-800 border-orange-300',
    };
  }
  return {
    emoji: '⚔️',
    label: 'Chiến Binh Chăm Chỉ',
    badge: '⭐ CHIẾN BINH ĐẤU TRƯỜNG',
    pillClass: 'bg-sky-50 text-sky-700 border-sky-200',
  };
}

export const WeeklyArena: React.FC<WeeklyArenaProps> = ({
  initialGrade,
  childName,
  onExit,
  onUserUpdated,
  onOpenCertificate,
}) => {
  const [grade, setGrade] = useState<Grade>(initialGrade);
  const [stage, setStage] = useState<'lobby' | 'running' | 'result'>('lobby');
  const [loading, setLoading] = useState(true);
  const [readyGrade, setReadyGrade] = useState<Grade | null>(null);
  const [loadError, setLoadError] = useState('');

  const [weekKey, setWeekKey] = useState('');
  const [myBest, setMyBest] = useState<{
    bestScore: number;
    totalQuestions: number;
    bestDurationSeconds: number;
    medal: 'gold' | 'silver' | 'bronze' | 'none';
    attempts: number;
  } | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);

  // Running quiz state
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState('');
  const [answers, setAnswers] = useState<
    Record<string, { chosen: string; correct: boolean; subject: SubjectId }>
  >({});
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [remainingSec, setRemainingSec] = useState(ARENA_TIME_LIMIT_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [showReview, setShowReview] = useState(false);

  // Result state
  const [lastResult, setLastResult] = useState<{
    score: number;
    totalQuestions: number;
    durationSeconds: number;
    medal: 'gold' | 'silver' | 'bronze' | 'none';
    starDelta: number;
  } | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const submittedRef = useRef<boolean>(false);

  function haltAudio() {
    stopSpeaking();
    setIsSpeaking(false);
  }

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  // Load grade bank + weekly arena status whenever grade changes
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    void Promise.all([loadGrade(grade), api.getArenaStatus(grade)])
      .then(([, status]) => {
        if (!active) return;
        setReadyGrade(grade);
        setWeekKey(status.weekKey);
        setMyBest(status.myBest);
        setLeaderboard(status.leaderboard);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu Đấu Trường.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [grade]);

  const questions: DiagnosticQuestion[] = useMemo(() => {
    if (!weekKey || readyGrade !== grade) return [];
    return buildWeeklyArenaTest(grade, weekKey);
  }, [grade, weekKey, readyGrade]);

  const currentQ = questions[idx];

  // Countdown timer while running
  useEffect(() => {
    if (stage !== 'running') return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  // Auto-submit if countdown reaches 0
  useEffect(() => {
    if (stage === 'running' && remainingSec === 0 && !submittedRef.current) {
      void finishArena(answers);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, remainingSec]);

  function startArena() {
    if (questions.length === 0) return;
    haltAudio();
    submittedRef.current = false;
    startedAtRef.current = Date.now();
    setIdx(0);
    setSelected('');
    setAnswers({});
    setCombo(0);
    setMaxCombo(0);
    setConfirmExit(false);
    setShowReview(false);
    setRemainingSec(ARENA_TIME_LIMIT_SECONDS);
    setLastResult(null);
    setStage('running');
  }

  function speakCurrentQuestion(rate: number) {
    if (!currentQ) return;
    const payload = getPromptSpeechPayload(currentQ, currentQ.subject);
    setIsSpeaking(true);
    void speakText(payload.text, payload.lang, rate, {
      subject: currentQ.subject,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }

  async function finishArena(
    finalAnswers: Record<string, { chosen: string; correct: boolean; subject: SubjectId }>
  ) {
    if (submittedRef.current) return;
    submittedRef.current = true;
    haltAudio();

    const totalQuestions = Math.max(1, questions.length);
    const score = Object.values(finalAnswers).filter((a) => a.correct).length;
    const durationSeconds = Math.min(
      ARENA_TIME_LIMIT_SECONDS,
      Math.max(5, Math.round((Date.now() - startedAtRef.current) / 1000))
    );

    setSubmitting(true);
    try {
      const res = await api.submitArenaScore({
        grade,
        score,
        totalQuestions,
        durationSeconds,
      });
      setWeekKey(res.weekKey);
      setLeaderboard(res.leaderboard);
      onUserUpdated(res.user);
      setLastResult({
        score,
        totalQuestions,
        durationSeconds,
        medal: res.medal,
        starDelta: res.starDelta,
      });
      setMyBest((prev) => {
        if (
          !prev ||
          score > prev.bestScore ||
          (score === prev.bestScore && durationSeconds < prev.bestDurationSeconds)
        ) {
          return {
            bestScore: score,
            totalQuestions,
            bestDurationSeconds: durationSeconds,
            medal: res.medal,
            attempts: (prev?.attempts ?? 0) + 1,
          };
        }
        return { ...prev, attempts: prev.attempts + 1 };
      });
      if (res.medal !== 'none') playSuccessFanfare();
    } catch {
      const pct = score / totalQuestions;
      const fallbackMedal = pct >= 0.9 ? 'gold' : pct >= 0.7 ? 'silver' : pct >= 0.5 ? 'bronze' : 'none';
      setLastResult({
        score,
        totalQuestions,
        durationSeconds,
        medal: fallbackMedal,
        starDelta: 0,
      });
    } finally {
      setSubmitting(false);
      setStage('result');
    }
  }

  function handleChoose(opt: string) {
    if (!currentQ || selected || submitting) return;
    setSelected(opt);
    setConfirmExit(false);
    const isRight = opt.trim() === currentQ.correctAnswer.trim();
    if (isRight) {
      playCorrectSound();
      setCombo((c) => {
        const next = c + 1;
        setMaxCombo((m) => Math.max(m, next));
        return next;
      });
    } else {
      playWrongSound();
      setCombo(0);
    }

    const nextAnswers = {
      ...answers,
      [currentQ.id]: { chosen: opt, correct: isRight, subject: currentQ.subject },
    };
    setAnswers(nextAnswers);

    window.setTimeout(() => {
      haltAudio();
      if (idx + 1 < questions.length) {
        setIdx((i) => i + 1);
        setSelected('');
      } else {
        void finishArena(nextAnswers);
      }
    }, 520);
  }

  const subjectBreakdown = useMemo(() => {
    const map: Record<SubjectId, { correct: number; total: number }> = {
      math: { correct: 0, total: 0 },
      vietnamese: { correct: 0, total: 0 },
      english: { correct: 0, total: 0 },
    };
    for (const q of questions) {
      map[q.subject].total += 1;
      if (answers[q.id]?.correct) map[q.subject].correct += 1;
    }
    return map;
  }, [questions, answers]);

  const correctSoFar = Object.values(answers).filter((a) => a.correct).length;
  const friendlyChildName = /^bé(\s|$)/i.test(childName.trim()) ? childName.trim() : `Bé ${childName.trim()}`;

  function renderLeaderboardCard() {
    return (
      <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-black text-slate-800 flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-500" />
            Bảng Vinh Danh Lớp {grade}
          </h3>
          {weekKey && (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-extrabold">
              Tuần {weekKey}
            </span>
          )}
        </div>

        {leaderboard.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-300 p-5 text-center space-y-1">
            <p className="text-2xl">🏆</p>
            <p className="text-sm font-black text-slate-700">Chưa có chiến binh nào ghi danh tuần này!</p>
            <p className="text-xs font-bold text-slate-500">
              {friendlyChildName} hãy là người đầu tiên giữ vị trí Hạng 1 Lớp {grade} nhé!
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {leaderboard.map((row) => {
              const rankBadge =
                row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : `#${row.rank}`;
              const m = medalMeta(row.medal);
              return (
                <div
                  key={row.profileId}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl border-2 ${
                    row.isMe
                      ? 'bg-emerald-50 border-emerald-400 shadow-2xs'
                      : 'bg-slate-50/70 border-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 text-center font-black text-sm text-slate-700 shrink-0">
                      {rankBadge}
                    </span>
                    <span className="text-xl shrink-0">{row.avatar || '🐉'}</span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-slate-800 truncate flex items-center gap-1.5">
                        <span>{row.childName}</span>
                        {row.isMe && (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black">
                            BÉ
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] font-bold text-slate-500">
                        ⏱️ {formatTime(row.bestDurationSeconds)} · {m.emoji} {m.label}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 font-black text-xs sm:text-sm text-slate-800">
                      {row.bestScore}/{row.totalQuestions}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-pop">
      <ConfettiBurst active={stage === 'result' && Boolean(lastResult && lastResult.medal !== 'none')} />

      {/* Top Navigation */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => {
            if (stage === 'running') {
              if (Object.keys(answers).length > 0 && !confirmExit) {
                setConfirmExit(true);
                return;
              }
              haltAudio();
              setConfirmExit(false);
              setStage('lobby');
            } else {
              haltAudio();
              onExit();
            }
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border-2 border-slate-200 text-slate-700 font-extrabold text-sm hover:bg-slate-50 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {stage === 'running' ? 'Về sảnh Đấu Trường' : 'Về bản đồ'}
        </button>

        {stage === 'running' ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orange-100 border border-orange-300 text-orange-800 text-xs font-black animate-pop">
                <Flame className="w-3.5 h-3.5 fill-orange-500 text-orange-600" /> Combo ×{combo}
              </span>
            )}
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black">
              ✅ {correctSoFar}/{questions.length}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-black ${
                remainingSec <= 30
                  ? 'bg-rose-100 border-rose-400 text-rose-700 animate-pulse'
                  : remainingSec <= 90
                  ? 'bg-amber-100 border-amber-300 text-amber-800'
                  : 'bg-sky-50 border-sky-200 text-sky-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5" /> {formatTime(remainingSec)}
            </span>
          </div>
        ) : (
          <span className="px-3 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-xs font-black">
            🏟️ Đấu Trường Tuần {weekKey || '…'}
          </span>
        )}
      </div>

      {/* Inline Exit Guard mid-quiz */}
      {stage === 'running' && confirmExit && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-pop">
          <p className="text-xs sm:text-sm font-black text-amber-950">
            ⚠️ Đang thi dở (câu {idx + 1}/{questions.length}) — nếu thoát bây giờ lượt thi này sẽ không được lưu!
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmExit(false)}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-white font-black text-xs cursor-pointer"
            >
              Thi tiếp
            </button>
            <button
              type="button"
              onClick={() => {
                haltAudio();
                setConfirmExit(false);
                setStage('lobby');
              }}
              className="px-3 py-1.5 rounded-xl bg-white border border-rose-300 text-rose-700 font-black text-xs cursor-pointer"
            >
              Thoát về sảnh
            </button>
          </div>
        </div>
      )}

      {/* LOBBY SCREEN */}
      {stage === 'lobby' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border-2 border-amber-300 shadow-md p-5 sm:p-6 space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-md border-2 border-amber-700">
                <Swords className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-black text-slate-800">
                  Đấu Trường Cuối Tuần · Lớp {grade}
                </h2>
                <p className="text-xs sm:text-sm font-bold text-slate-600 leading-relaxed">
                  Thử thách 10 câu tổng hợp <strong>Toán (4) · Tiếng Việt (3) · Tiếng Anh (3)</strong> trong 8 phút! Đề thi tuần cố định công bằng cho mọi bạn cùng lớp.
                </p>
              </div>
            </div>

            {/* Grade Picker */}
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-slate-500 uppercase">Chọn bảng thi theo lớp</p>
              <div className="flex flex-wrap gap-1.5">
                {([1, 2, 3, 4, 5] as Grade[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGrade(g)}
                    className={`px-3.5 py-2 rounded-xl border-2 font-black text-xs sm:text-sm cursor-pointer transition-all ${
                      grade === g
                        ? 'bg-amber-500 border-amber-700 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-amber-300'
                    }`}
                  >
                    Lớp {g}
                  </button>
                ))}
              </div>
            </div>

            {/* Medal Tiers */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-2.5 text-center">
                <p className="text-xl">🥇</p>
                <p className="text-xs font-black text-amber-900">Vàng · ≥9/10</p>
                <p className="text-[11px] font-extrabold text-amber-700">+5 ⭐ thưởng</p>
              </div>
              <div className="rounded-2xl bg-sky-50 border border-sky-200 p-2.5 text-center">
                <p className="text-xl">🥈</p>
                <p className="text-xs font-black text-sky-900">Bạc · ≥7/10</p>
                <p className="text-[11px] font-extrabold text-sky-700">+3 ⭐ thưởng</p>
              </div>
              <div className="rounded-2xl bg-orange-50 border border-orange-200 p-2.5 text-center">
                <p className="text-xl">🥉</p>
                <p className="text-xs font-black text-orange-900">Đồng · ≥5/10</p>
                <p className="text-[11px] font-extrabold text-orange-700">+2 ⭐ thưởng</p>
              </div>
            </div>

            {/* My Weekly Best Banner */}
            {myBest && (
              <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold text-emerald-700 uppercase">
                    Kỷ lục tuần này của {childName} ({myBest.attempts} lần thi)
                  </p>
                  <p className="text-sm sm:text-base font-black text-slate-800">
                    {medalMeta(myBest.medal).emoji} {myBest.bestScore}/{myBest.totalQuestions} câu đúng · ⏱️{' '}
                    {formatTime(myBest.bestDurationSeconds)}
                  </p>
                </div>
                {myBest.medal !== 'none' && (
                  <button
                    type="button"
                    onClick={() => {
                      const meta = medalMeta(myBest.medal);
                      onOpenCertificate(
                        `${meta.label} Đấu Trường Lớp ${grade}`,
                        `Đạt ${myBest.bestScore}/${myBest.totalQuestions} điểm trong ${formatTime(
                          myBest.bestDurationSeconds
                        )} tại Đấu Trường Tuần ${weekKey}.`,
                        meta.badge,
                        grade
                      );
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border-2 border-emerald-400 text-emerald-800 font-black text-xs hover:bg-emerald-100 cursor-pointer shrink-0"
                  >
                    <Award className="w-4 h-4" /> Tải Giấy Khen
                  </button>
                )}
              </div>
            )}

            {loadError && (
              <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {loadError}
              </p>
            )}

            <button
              type="button"
              disabled={loading || questions.length === 0}
              onClick={startArena}
              className="w-full mc-btn mc-btn-emerald py-3.5 px-6 text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Swords className="w-5 h-5" />
              {loading
                ? 'Đang mở đề tuần…'
                : myBest
                ? 'Thi lại để phá kỷ lục (10 câu · 8 phút)'
                : 'Vào Đấu Trường Ngay (10 câu · 8 phút)'}
            </button>
          </div>

          {renderLeaderboardCard()}
        </div>
      )}

      {/* RUNNING SCREEN */}
      {stage === 'running' && currentQ && (
        <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-md p-5 sm:p-6 space-y-5">
          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-slate-600">
              <span>
                Câu {idx + 1} / {questions.length}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                {SUBJECTS[currentQ.subject].shortName} · {currentQ.tierLabel}
              </span>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-300"
                style={{ width: `${((idx + 1) / Math.max(1, questions.length)) * 100}%` }}
              />
            </div>
          </div>

          {/* Audio + Prompt */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => speakCurrentQuestion(0.96)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 font-extrabold text-xs hover:bg-sky-100 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" /> Nghe đề
              </button>
              <button
                type="button"
                onClick={() => speakCurrentQuestion(0.72)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-extrabold text-xs hover:bg-amber-100 cursor-pointer"
              >
                🐢 Đọc chậm
              </button>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={haltAudio}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 font-black text-xs cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-rose-600" /> Dừng
                </button>
              )}
            </div>

            {currentQ.visual && (
              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-center text-2xl sm:text-3xl font-black tracking-wide">
                {currentQ.visual}
              </div>
            )}

            <h3 className="text-lg sm:text-xl font-black text-slate-800 leading-snug">
              {currentQ.prompt}
            </h3>
          </div>

          {/* Options with A/B/C/D badges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(currentQ.options || []).map((opt, oIdx) => {
              const letter = String.fromCharCode(65 + oIdx);
              const isPicked = selected === opt;
              const isCorrect = opt.trim() === currentQ.correctAnswer.trim();
              let cls = 'bg-slate-50 border-slate-200 text-slate-800 hover:border-amber-400 hover:bg-amber-50/40';
              if (selected) {
                if (isCorrect) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-200';
                else if (isPicked) cls = 'bg-rose-50 border-rose-500 text-rose-900';
                else cls = 'bg-slate-50 border-slate-200 text-slate-400 opacity-60';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(selected) || submitting}
                  onClick={() => handleChoose(opt)}
                  className={`p-4 rounded-2xl border-2 text-left font-extrabold text-sm sm:text-base flex items-center gap-3 transition-all cursor-pointer ${cls}`}
                >
                  <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-900 font-black text-sm flex items-center justify-center shrink-0">
                    {letter}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* RESULT SCREEN */}
      {stage === 'result' && lastResult && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border-2 border-amber-300 shadow-md p-5 sm:p-6 space-y-5 text-center">
            <div className="text-5xl sm:text-6xl">{medalMeta(lastResult.medal).emoji}</div>
            <div className="space-y-1">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black ${
                  medalMeta(lastResult.medal).pillClass
                }`}
              >
                <Medal className="w-3.5 h-3.5" /> {medalMeta(lastResult.medal).label}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
                {lastResult.score} / {lastResult.totalQuestions} câu đúng!
              </h2>
              <p className="text-xs sm:text-sm font-bold text-slate-500 flex items-center justify-center gap-2 flex-wrap">
                <span>⏱️ {formatTime(lastResult.durationSeconds)}</span>
                {maxCombo >= 2 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 font-black">
                    🔥 Chuỗi đúng: {maxCombo} câu
                  </span>
                )}
                {lastResult.starDelta > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-black">
                    <Sparkles className="w-3 h-3" /> +{lastResult.starDelta} ⭐ vào ví!
                  </span>
                )}
              </p>
            </div>

            {/* 3-Subject Breakdown */}
            <div className="grid grid-cols-3 gap-2 text-left">
              {(['math', 'vietnamese', 'english'] as SubjectId[]).map((s) => {
                const stat = subjectBreakdown[s];
                return (
                  <div key={s} className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-center">
                    <p className="text-xs font-extrabold text-slate-500">{SUBJECTS[s].shortName}</p>
                    <p className="text-lg font-black text-slate-800 mt-0.5">
                      {stat.correct}/{stat.total}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Collapsible 10-Question Review & Explanations */}
            <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 overflow-hidden text-left">
              <button
                type="button"
                onClick={() => setShowReview((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-black text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <span>📋 Xem lại {questions.length} câu thi &amp; giải thích</span>
                {showReview ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showReview && (
                <div className="p-3 sm:p-4 pt-0 space-y-2.5 max-h-96 overflow-y-auto">
                  {questions.map((q, qIdx) => {
                    const ans = answers[q.id];
                    const isOk = Boolean(ans?.correct);
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded-xl border text-xs sm:text-sm space-y-1 ${
                          isOk ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50/80 border-rose-200'
                        }`}
                      >
                        <p className="font-black text-slate-800">
                          {isOk ? '✅' : '❌'} Câu {qIdx + 1} ({SUBJECTS[q.subject].shortName}): {q.prompt}
                          {q.visual && (
                            <span className="inline-block ml-1.5 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-base align-middle">
                              {q.visual}
                            </span>
                          )}
                        </p>
                        <p className="font-bold text-slate-600">
                          Bé chọn:{' '}
                          <strong className={isOk ? 'text-emerald-700' : 'text-rose-700'}>
                            {ans?.chosen || '(hết giờ)'}
                          </strong>
                          {!isOk && (
                            <>
                              {' · '}Đáp án đúng: <strong className="text-emerald-700">{q.correctAnswer}</strong>
                            </>
                          )}
                        </p>
                        {q.explanation && (
                          <p className="text-xs font-semibold text-slate-600">💡 {q.explanation}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const meta = medalMeta(lastResult.medal);
                  onOpenCertificate(
                    `${meta.label} Đấu Trường Lớp ${grade}`,
                    `Hoàn thành Đấu Trường Tuần ${weekKey} với ${lastResult.score}/${lastResult.totalQuestions} câu đúng trong ${formatTime(
                      lastResult.durationSeconds
                    )}.`,
                    meta.badge,
                    grade
                  );
                }}
                className="mc-btn mc-btn-gold py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trophy className="w-4 h-4" /> Tải Giấy Khen Đấu Trường
              </button>
              <button
                type="button"
                onClick={startArena}
                className="mc-btn mc-btn-emerald py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Thi lại để phá kỷ lục
              </button>
            </div>
          </div>

          {renderLeaderboardCard()}
        </div>
      )}
    </div>
  );
};
