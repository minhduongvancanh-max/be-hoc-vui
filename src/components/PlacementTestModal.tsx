import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
  Square,
  Target,
  Volume2,
} from 'lucide-react';
import { Grade, LessonProgress, SubjectId } from '../types';
import { SUBJECTS } from '../data/subjectMeta';
import { loadGrade } from '../data/browserCurriculum';
import { buildPlacementTest, DiagnosticQuestion } from '../data/placementGenerator';
import { detectQuestionSpeechLang, speakText, stopSpeaking } from '../utils/speech';
import { playCorrectSound, playSuccessFanfare, playWrongSound } from '../utils/sound';
import { ConfettiBurst } from './ConfettiBurst';

interface PlacementTestModalProps {
  initialGrade: Grade;
  childName: string;
  progressMap?: Record<string, LessonProgress>;
  onExit: () => void;
  onJumpToSubject: (grade: Grade, subject: SubjectId) => void;
  onOpenCertificate: (title: string, subtitle: string, grade?: Grade) => void;
  onFinishSave: (payload: {
    grade: Grade;
    score: number;
    totalQuestions: number;
    durationSeconds: number;
  }) => Promise<void>;
}

export const PlacementTestModal: React.FC<PlacementTestModalProps> = ({
  initialGrade,
  childName,
  progressMap = {},
  onExit,
  onJumpToSubject,
  onOpenCertificate,
  onFinishSave,
}) => {
  const [grade, setGrade] = useState<Grade>(initialGrade);
  const [stage, setStage] = useState<'intro' | 'running' | 'result'>('intro');
  const [attemptSeed, setAttemptSeed] = useState(0);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<
    Record<string, { chosen: string; correct: boolean; subject: SubjectId }>
  >({});
  const [selected, setSelected] = useState('');
  const [saving, setSaving] = useState(false);
  const [readyGrade, setReadyGrade] = useState<Grade | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showReview, setShowReview] = useState(false);

  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    let active = true;
    void loadGrade(grade).then(() => {
      if (active) setReadyGrade(grade);
    });
    return () => {
      active = false;
    };
  }, [grade]);

  const questions: DiagnosticQuestion[] = useMemo(() => {
    if (readyGrade !== grade) return [];
    return buildPlacementTest(grade, attemptSeed);
  }, [grade, readyGrade, attemptSeed]);
  const currentQ = questions[idx];

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  function haltAudio() {
    stopSpeaking();
    setIsSpeaking(false);
  }

  function startTest(nextSeed = attemptSeed) {
    if (readyGrade !== grade) return;
    haltAudio();
    if (nextSeed !== attemptSeed) setAttemptSeed(nextSeed);
    startedAtRef.current = Date.now();
    setIdx(0);
    setAnswers({});
    setSelected('');
    setShowReview(false);
    setStage('running');
  }

  function speakCurrentQuestion(rate: number) {
    if (!currentQ) return;
    const text = currentQ.speechText || currentQ.prompt;
    const lang = detectQuestionSpeechLang(text, currentQ.speechLang, currentQ.subject);
    setIsSpeaking(true);
    void speakText(text, lang, rate, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }

  async function handleChoose(opt: string) {
    if (!currentQ || selected) return;
    setSelected(opt);
    const isRight = opt.trim() === currentQ.correctAnswer.trim();
    if (isRight) playCorrectSound();
    else playWrongSound();

    const nextAnswers = {
      ...answers,
      [currentQ.id]: { chosen: opt, correct: isRight, subject: currentQ.subject },
    };
    setAnswers(nextAnswers);

    window.setTimeout(async () => {
      haltAudio();
      if (idx + 1 < questions.length) {
        setIdx((i) => i + 1);
        setSelected('');
      } else {
        const totalCorrect = Object.values(nextAnswers).filter((a) => a.correct).length;
        const duration = Math.max(15, Math.round((Date.now() - startedAtRef.current) / 1000));
        setSaving(true);
        try {
          await onFinishSave({
            grade,
            score: totalCorrect,
            totalQuestions: questions.length,
            durationSeconds: duration,
          });
        } catch {
          // ignore save error so result still renders
        } finally {
          setSaving(false);
          playSuccessFanfare();
          setStage('result');
        }
      }
    }, 520);
  }

  const breakdown = useMemo(() => {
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

  const totalScore = Object.values(answers).filter((a) => a.correct).length;
  const weakestSubject = (['math', 'vietnamese', 'english'] as SubjectId[]).reduce((worst, sid) => {
    const curRatio = breakdown[sid].correct / Math.max(1, breakdown[sid].total);
    const worstRatio = breakdown[worst].correct / Math.max(1, breakdown[worst].total);
    return curRatio < worstRatio ? sid : worst;
  }, 'math' as SubjectId);

  const prevPlacement = progressMap[`studio-placement-g${grade}`];

  const levelSummary =
    totalScore >= 8
      ? {
          badge: '🌟 Năng lực Xuất sắc',
          advice: `${childName} nắm rất chắc chương trình Lớp ${grade}! Bé có thể tăng tốc sang các chặng Vận dụng & Đấu trường Cuối tuần.`,
          certTitle: `Xuất Sắc Kiểm Tra Đầu Vào Lớp ${grade}`,
        }
      : totalScore >= 5
      ? {
          badge: '✅ Vững nền tảng Cơ bản',
          advice: `${childName} đã vững kiến thức nền Lớp ${grade}. Nên tập trung củng cố thêm môn ${SUBJECTS[weakestSubject].name} để đạt điểm 9–10 đều 3 môn!`,
          certTitle: `Hoàn Thành Đánh Giá Năng Lực Lớp ${grade}`,
        }
      : {
          badge: '🌱 Cần củng cố từ Ải đầu',
          advice: `Nên bắt đầu chậm rãi từ Ải 1 của môn ${SUBJECTS[weakestSubject].name} (bật tự đọc & xem kỹ Ví dụ mẫu cùng Rồng Bim).`,
          certTitle: `Khởi Động Hành Trình Lớp ${grade}`,
        };

  return (
    <div className="max-w-2xl mx-auto space-y-4 animate-pop">
      <ConfettiBurst active={stage === 'result' && totalScore >= 6} />

      <div className="flex items-center justify-between gap-2">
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

        <span className="px-3 py-1.5 rounded-full bg-white/95 border-2 border-sky-200 text-sky-800 font-black text-xs">
          🎯 Kiểm tra đầu vào · Lớp {grade}
        </span>
      </div>

      {stage === 'intro' && (
        <div className="bg-white rounded-[2rem] border-4 border-sky-200 shadow-xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
              <Target className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-800">
                Kiểm tra đầu vào nhanh (5 phút)
              </h2>
              <p className="text-sm font-semibold text-slate-500">
                Đo năng lực 3 môn Toán – Tiếng Việt – Tiếng Anh để tìm đúng điểm mạnh &amp; lỗ hổng cho {childName}.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-black uppercase tracking-wider text-slate-400">
              Chọn lớp muốn đánh giá năng lực:
            </p>
            <div className="grid grid-cols-5 gap-2">
              {([1, 2, 3, 4, 5] as Grade[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g)}
                  className={`py-2.5 rounded-2xl font-black text-sm border-2 cursor-pointer transition-all ${
                    g === grade
                      ? 'bg-sky-500 border-sky-700 text-white shadow-sm'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-sky-300'
                  }`}
                >
                  Lớp {g}
                </button>
              ))}
            </div>
          </div>

          {prevPlacement && (
            <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
              ✅ Kỷ lục Lớp {grade} trước đây: {prevPlacement.bestScore}/{prevPlacement.totalQuestions} câu đúng ({'⭐'.repeat(prevPlacement.stars || 0) || 'Chưa đạt sao'}).
            </div>
          )}

          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 space-y-1.5 text-sm font-bold text-sky-950">
            <p>• Gồm <strong>9 câu chọn lọc</strong> (3 Toán · 3 Tiếng Việt · 3 Tiếng Anh) từ Cơ bản đến Vận dụng.</p>
            <p>• Không tạo áp lực thời gian — hoàn thành sẽ nhận <strong>Báo cáo năng lực 3 môn</strong>, <strong>Xem lại giải thích</strong> và <strong>Giấy khen PNG</strong>!</p>
          </div>

          <button
            type="button"
            disabled={questions.length === 0}
            onClick={() => startTest(attemptSeed)}
            className="mc-btn mc-btn-emerald w-full py-4 text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {questions.length === 0 ? 'Đang tải bộ đề…' : 'Bắt đầu kiểm tra 9 câu'}
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {stage === 'running' && currentQ && (
        <div className="bg-white rounded-[2rem] border-4 border-sky-200 shadow-xl p-5 sm:p-7 space-y-5">
          {/* Progress */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-black">
              <span className={`px-2.5 py-1 rounded-full ${SUBJECTS[currentQ.subject].badgeBg}`}>
                {SUBJECTS[currentQ.subject].emoji} {SUBJECTS[currentQ.subject].name} · {currentQ.tierLabel}
              </span>
              <span className="text-slate-500">
                Câu {idx + 1} / {questions.length}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-500 transition-all duration-300"
                style={{ width: `${((idx + 1) / questions.length) * 100}%` }}
              />
            </div>
          </div>

          {/* Prompt + Visual + Speak */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => speakCurrentQuestion(0.96)}
                className="px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Nghe đề
              </button>
              <button
                type="button"
                onClick={() => speakCurrentQuestion(0.68)}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-xs cursor-pointer"
              >
                🐢 Đọc chậm
              </button>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={haltAudio}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-rose-600" /> Dừng
                </button>
              )}
            </div>

            {currentQ.visual && (
              <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-200 text-center text-2xl sm:text-3xl font-black tracking-wide">
                {currentQ.visual}
              </div>
            )}

            <h3 className="text-lg sm:text-xl font-black text-slate-800 leading-snug">
              {currentQ.prompt}
            </h3>
          </div>

          {/* Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(currentQ.options || []).map((opt, oIdx) => {
              const letter = String.fromCharCode(65 + oIdx);
              const isPicked = selected === opt;
              const isRight = opt.trim() === currentQ.correctAnswer.trim();
              let cls =
                'bg-white border-2 border-slate-200 border-b-4 border-b-slate-300 hover:border-sky-400 text-slate-800';
              if (selected) {
                if (isRight) cls = 'bg-emerald-50 border-2 border-emerald-500 text-emerald-900';
                else if (isPicked) cls = 'bg-rose-50 border-2 border-rose-400 text-rose-900';
                else cls = 'bg-slate-50 border-2 border-slate-200 text-slate-400 opacity-70';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(selected) || saving}
                  onClick={() => handleChoose(opt)}
                  className={`p-4 rounded-2xl text-left font-extrabold text-sm sm:text-base flex items-center gap-3 cursor-pointer transition-all ${cls}`}
                >
                  <span className="w-8 h-8 rounded-xl bg-sky-100 text-sky-800 font-black text-sm flex items-center justify-center shrink-0">
                    {letter}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {stage === 'result' && (
        <div className="bg-white rounded-[2rem] border-4 border-emerald-200 shadow-xl p-6 sm:p-7 space-y-5 animate-pop">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs">
              <Sparkles className="w-3.5 h-3.5" />
              {levelSummary.badge}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
              Kết quả: {totalScore} / {questions.length} câu đúng
            </h2>
            <p className="text-sm font-bold text-slate-600 leading-relaxed max-w-lg mx-auto">
              {levelSummary.advice}
            </p>
          </div>

          {/* 3-Subject Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(['math', 'vietnamese', 'english'] as SubjectId[]).map((sid) => {
              const meta = SUBJECTS[sid];
              const st = breakdown[sid];
              const pct = Math.round((st.correct / Math.max(1, st.total)) * 100);
              const tag = pct >= 90 ? 'Rất vững' : pct >= 60 ? 'Khá tốt' : 'Nên củng cố';

              return (
                <div key={sid} className={`p-4 rounded-2xl border-2 ${meta.accentBg} ${meta.accentBorder} space-y-2`}>
                  <div className="flex items-center justify-between">
                    <span className="font-black text-slate-800 text-sm">
                      {meta.emoji} {meta.shortName}
                    </span>
                    <span className="font-black text-sm text-slate-800">
                      {st.correct}/{st.total}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.max(12, pct)}%` }}
                    />
                  </div>
                  <p className="text-xs font-extrabold text-slate-600">{tag} ({pct}%)</p>
                </div>
              );
            })}
          </div>

          {/* Collapsible Question-by-Question Review & Explanations */}
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowReview((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-black text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <span>📋 Xem lại đáp án &amp; giải thích ({questions.length} câu)</span>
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
                      </p>
                      <p className="font-bold text-slate-600">
                        Bé chọn: <strong className={isOk ? 'text-emerald-700' : 'text-rose-700'}>{ans?.chosen || '(chưa chọn)'}</strong>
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

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                onOpenCertificate(
                  levelSummary.certTitle,
                  `Đạt ${totalScore}/${questions.length} câu Kiểm tra Đầu vào 3 môn Lớp ${grade}`,
                  grade
                )
              }
              className="mc-btn mc-btn-gold flex-1 py-3.5 px-4 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Award className="w-5 h-5" />
              Nhận Giấy Khen PNG
            </button>
            <button
              type="button"
              onClick={() => onJumpToSubject(grade, weakestSubject)}
              className="mc-btn mc-btn-emerald flex-1 py-3.5 px-4 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              Luyện ngay {SUBJECTS[weakestSubject].name}
            </button>
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={() => startTest(attemptSeed + 1)}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-700 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Làm lại bộ đề mới Lớp {grade}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
