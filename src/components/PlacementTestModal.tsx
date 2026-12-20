import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileCheck2,
  PenTool,
  RotateCcw,
  Sparkles,
  Square,
  Target,
  Volume2,
} from 'lucide-react';
import { api } from '../api';
import { Grade, LessonProgress, SubjectId } from '../types';
import { SUBJECTS } from '../data/subjectMeta';
import { loadGrade } from '../data/browserCurriculum';
import {
  buildPlacementTest,
  buildSemesterExam,
  DiagnosticQuestion,
  EXAM_TERMS,
  ExamSubjectScope,
  ExamTermId,
} from '../data/placementGenerator';
import { getPromptSpeechPayload, speakText, stopSpeaking } from '../utils/speech';
import { playCorrectSound, playSuccessFanfare, playWrongSound } from '../utils/sound';
import { ConfettiBurst } from './ConfettiBurst';
import { ScratchpadModal } from './ScratchpadModal';

interface PlacementTestModalProps {
  initialGrade: Grade;
  childName: string;
  progressMap?: Record<string, LessonProgress>;
  onExit: () => void;
  onJumpToSubject: (grade: Grade, subject: SubjectId) => void;
  onOpenCertificate: (title: string, subtitle: string, badgeText?: string, grade?: Grade) => void;
  onFinishSave: (payload: {
    lessonId: string;
    lessonTitle: string;
    subject: SubjectId;
    grade: Grade;
    score: number;
    totalQuestions: number;
    durationSeconds: number;
  }) => Promise<void>;
}

const SEMESTER_EXAM_LIMIT_SECONDS = 15 * 60; // 15 minutes

function formatMmSs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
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
  const [hubTab, setHubTab] = useState<'placement' | 'semester_exam'>('placement');
  const [grade, setGrade] = useState<Grade>(initialGrade);
  const [examTerm, setExamTerm] = useState<ExamTermId>('mid-hk1');
  const [examScope, setExamScope] = useState<ExamSubjectScope>('all');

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
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [scratchpadSummary, setScratchpadSummary] = useState('');
  const [showReview, setShowReview] = useState(false);
  const [remainingSec, setRemainingSec] = useState(SEMESTER_EXAM_LIMIT_SECONDS);
  const [confirmExit, setConfirmExit] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const finishedRef = useRef<boolean>(false);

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
    if (hubTab === 'semester_exam') {
      return buildSemesterExam(grade, examScope, examTerm, attemptSeed);
    }
    return buildPlacementTest(grade, attemptSeed);
  }, [grade, readyGrade, hubTab, examScope, examTerm, attemptSeed]);
  const currentQ = questions[idx];

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  // 15-minute countdown timer for Semester Exam
  useEffect(() => {
    if (stage !== 'running' || hubTab !== 'semester_exam') return;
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
  }, [stage, hubTab]);

  useEffect(() => {
    if (stage === 'running' && hubTab === 'semester_exam' && remainingSec === 0 && !finishedRef.current) {
      void finalizeSession(answers);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, hubTab, remainingSec]);

  function haltAudio() {
    stopSpeaking();
    setIsSpeaking(false);
  }

  function startTest(nextSeed = attemptSeed) {
    if (readyGrade !== grade || questions.length === 0) return;
    haltAudio();
    finishedRef.current = false;
    if (nextSeed !== attemptSeed) setAttemptSeed(nextSeed);
    startedAtRef.current = Date.now();
    setIdx(0);
    setAnswers({});
    setSelected('');
    setShowReview(false);
    setConfirmExit(false);
    setRemainingSec(SEMESTER_EXAM_LIMIT_SECONDS);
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

  async function finalizeSession(
    finalAnswers: Record<string, { chosen: string; correct: boolean; subject: SubjectId }>
  ) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    haltAudio();

    const totalCorrect = Object.values(finalAnswers).filter((a) => a.correct).length;
    const duration = Math.max(15, Math.round((Date.now() - startedAtRef.current) / 1000));

    const perSubj: Record<SubjectId, { correct: number; total: number }> = {
      math: { correct: 0, total: 0 },
      vietnamese: { correct: 0, total: 0 },
      english: { correct: 0, total: 0 },
    };
    for (const q of questions) {
      perSubj[q.subject].total += 1;
      if (finalAnswers[q.id]?.correct) perSubj[q.subject].correct += 1;
    }

    const termMeta = EXAM_TERMS.find((t) => t.id === examTerm) || EXAM_TERMS[0];
    const scopeLabel = examScope === 'all' ? 'Tổng hợp 3 môn' : SUBJECTS[examScope].name;
    const lessonId =
      hubTab === 'placement'
        ? `studio-placement-g${grade}`
        : `studio-exam-g${grade}-${examScope}-${examTerm}`;
    const lessonTitle =
      hubTab === 'placement'
        ? `Kiểm tra đầu vào 3 môn · Lớp ${grade}`
        : `${termMeta.label} (${scopeLabel}) · Lớp ${grade}`;
    const primarySubj: SubjectId = hubTab === 'semester_exam' && examScope !== 'all' ? examScope : 'math';

    setSaving(true);
    try {
      await Promise.all([
        onFinishSave({
          lessonId,
          lessonTitle,
          subject: primarySubj,
          grade,
          score: totalCorrect,
          totalQuestions: questions.length,
          durationSeconds: duration,
        }),
        api.saveDiagnosticReport({
          kind: hubTab,
          termId: hubTab === 'placement' ? 'placement' : examTerm,
          subjectScope: hubTab === 'placement' ? 'all' : examScope,
          grade,
          score: totalCorrect,
          totalQuestions: questions.length,
          mathScore: perSubj.math.correct,
          mathTotal: perSubj.math.total,
          vnScore: perSubj.vietnamese.correct,
          vnTotal: perSubj.vietnamese.total,
          enScore: perSubj.english.correct,
          enTotal: perSubj.english.total,
          durationSeconds: duration,
        }),
      ]);
    } catch {
      // ignore save error so result still renders cleanly
    } finally {
      setSaving(false);
      playSuccessFanfare();
      setStage('result');
    }
  }

  function handleChoose(opt: string) {
    if (!currentQ || selected) return;
    setSelected(opt);
    setConfirmExit(false);
    const isRight = opt.trim() === currentQ.correctAnswer.trim();
    if (isRight) playCorrectSound();
    else playWrongSound();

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
        void finalizeSession(nextAnswers);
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
  const tenPointScore = Math.round((totalScore / Math.max(1, questions.length)) * 100) / 10;

  const weakestSubject = (['math', 'vietnamese', 'english'] as SubjectId[]).reduce((worst, sid) => {
    if (breakdown[sid].total === 0) return worst;
    if (breakdown[worst].total === 0) return sid;
    const curRatio = breakdown[sid].correct / breakdown[sid].total;
    const worstRatio = breakdown[worst].correct / breakdown[worst].total;
    return curRatio < worstRatio ? sid : worst;
  }, 'math' as SubjectId);

  const termMeta = EXAM_TERMS.find((t) => t.id === examTerm) || EXAM_TERMS[0];
  const scopeLabel = examScope === 'all' ? 'Tổng hợp 3 môn' : SUBJECTS[examScope].name;
  const prevRecord =
    hubTab === 'placement'
      ? progressMap[`studio-placement-g${grade}`]
      : progressMap[`studio-exam-g${grade}-${examScope}-${examTerm}`];

  const levelSummary =
    hubTab === 'semester_exam'
      ? tenPointScore >= 9
        ? {
            badge: '🏆 Học lực Xuất Sắc (Điểm 9–10)',
            advice: `${childName} làm bài ${termMeta.shortLabel} (${scopeLabel}) cực kỳ xuất sắc! Đã lưu kết quả vào Góc Phụ Huynh.`,
            certTitle: `Điểm ${tenPointScore}/10 · ${termMeta.label} Lớp ${grade}`,
            certBadge: `🏆 ${termMeta.shortLabel.toUpperCase()} · ${tenPointScore}/10`,
          }
        : tenPointScore >= 7
        ? {
            badge: '🌟 Học lực Khá – Giỏi',
            advice: `${childName} nắm khá vững kiến thức ${termMeta.shortLabel}! Xem lại các câu sai bên dưới để bứt phá điểm 10 nhé.`,
            certTitle: `Hoàn Thành ${termMeta.label} (${scopeLabel}) Lớp ${grade}`,
            certBadge: `🌟 ${termMeta.shortLabel.toUpperCase()} · ${tenPointScore}/10`,
          }
        : {
            badge: '🌱 Cần ôn tập thêm trước kỳ thi',
            advice: `Hãy mở bảng "Xem lại giải thích" bên dưới để ôn kỹ những mảng kiến thức ${termMeta.shortLabel} còn nhầm nhé!`,
            certTitle: `Nỗ Lực Ôn Thi ${termMeta.shortLabel} Lớp ${grade}`,
            certBadge: `📝 ÔN THI ${termMeta.shortLabel.toUpperCase()}`,
          }
      : totalScore >= 8
      ? {
          badge: '🌟 Năng lực Xuất sắc',
          advice: `${childName} nắm rất chắc chương trình Lớp ${grade}! Kết quả 3 môn đã được lưu lên Góc Phụ Huynh.`,
          certTitle: `Xuất Sắc Kiểm Tra Đầu Vào Lớp ${grade}`,
          certBadge: '🎯 KIỂM TRA ĐẦU VÀO',
        }
      : totalScore >= 5
      ? {
          badge: '✅ Vững nền tảng Cơ bản',
          advice: `${childName} đã vững kiến thức nền Lớp ${grade}. Nên củng cố thêm môn ${SUBJECTS[weakestSubject].name} (đã đồng bộ lên Góc Phụ Huynh)!`,
          certTitle: `Hoàn Thành Đánh Giá Năng Lực Lớp ${grade}`,
          certBadge: '🎯 KIỂM TRA ĐẦU VÀO',
        }
      : {
          badge: '🌱 Cần củng cố từ Ải đầu',
          advice: `Nên bắt đầu chậm rãi từ Ải 1 của môn ${SUBJECTS[weakestSubject].name} cùng Rồng Bim nhé.`,
          certTitle: `Khởi Động Hành Trình Lớp ${grade}`,
          certBadge: '🎯 KIỂM TRA ĐẦU VÀO',
        };

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-6 animate-pop">
      <ConfettiBurst
        active={
          stage === 'result' &&
          (hubTab === 'semester_exam' ? tenPointScore >= 7 : totalScore >= 6)
        }
      />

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
              setStage('intro');
              return;
            }
            haltAudio();
            onExit();
          }}
          className="px-3.5 py-2 rounded-2xl bg-white border-2 border-slate-200 font-black text-xs text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {stage === 'running' ? 'Dừng bài thi' : 'Quay lại Bản đồ'}
        </button>

        {stage === 'running' && hubTab === 'semester_exam' ? (
          <span
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-2 font-black text-xs ${
              remainingSec <= 60
                ? 'bg-rose-100 border-rose-400 text-rose-800 animate-pulse'
                : 'bg-white/95 border-amber-300 text-amber-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> Còn {formatMmSs(remainingSec)}
          </span>
        ) : (
          <span className="px-3 py-1.5 rounded-full bg-white/95 border-2 border-sky-200 text-sky-800 font-black text-xs">
            {hubTab === 'placement' ? `🎯 Test đầu vào · Lớp ${grade}` : `📝 ${termMeta.shortLabel} · Lớp ${grade}`}
          </span>
        )}
      </div>

      {/* Mid-exam exit guard */}
      {stage === 'running' && confirmExit && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-pop">
          <p className="text-xs sm:text-sm font-black text-amber-950">
            ⚠️ Đang làm tới câu {idx + 1}/{questions.length} — thoát bây giờ sẽ hủy kết quả bài thi này!
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmExit(false)}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-white font-black text-xs cursor-pointer"
            >
              Làm tiếp
            </button>
            <button
              type="button"
              onClick={() => {
                haltAudio();
                setConfirmExit(false);
                setStage('intro');
              }}
              className="px-3 py-1.5 rounded-xl bg-white border border-rose-300 text-rose-700 font-black text-xs cursor-pointer"
            >
              Thoát bài
            </button>
          </div>
        </div>
      )}

      {/* 2-Tab Mode Switcher on Intro */}
      {stage === 'intro' && (
        <div className="grid grid-cols-2 gap-2 bg-white/95 p-1.5 rounded-2xl border-2 border-slate-200 shadow-xs">
          <button
            type="button"
            onClick={() => setHubTab('placement')}
            className={`py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 border-2 cursor-pointer transition-all ${
              hubTab === 'placement'
                ? 'bg-sky-500 border-sky-700 text-white shadow-2xs'
                : 'bg-transparent border-transparent text-slate-600 hover:bg-sky-50/70'
            }`}
          >
            <Target className="w-4 h-4 shrink-0" />
            <span>Test Đầu Vào (5p)</span>
          </button>
          <button
            type="button"
            onClick={() => setHubTab('semester_exam')}
            className={`py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 border-2 cursor-pointer transition-all ${
              hubTab === 'semester_exam'
                ? 'bg-amber-500 border-amber-700 text-white shadow-2xs'
                : 'bg-transparent border-transparent text-slate-600 hover:bg-amber-50/70'
            }`}
          >
            <FileCheck2 className="w-4 h-4 shrink-0" />
            <span>Đề Thi Học Kỳ (15p)</span>
          </button>
        </div>
      )}

      {stage === 'intro' && (
        <div className="bg-white rounded-[2rem] border-4 border-sky-200 shadow-xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                hubTab === 'placement' ? 'bg-sky-100 text-sky-600' : 'bg-amber-100 text-amber-600'
              }`}
            >
              {hubTab === 'placement' ? <Target className="w-8 h-8" /> : <FileCheck2 className="w-8 h-8" />}
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-800">
                {hubTab === 'placement'
                  ? 'Kiểm tra đầu vào nhanh (5 phút)'
                  : 'Đề thi Giữa kỳ & Cuối kỳ chuẩn Bộ GD&ĐT'}
              </h2>
              <p className="text-sm font-semibold text-slate-500">
                {hubTab === 'placement'
                  ? `Đo năng lực 3 môn Toán – Tiếng Việt – Tiếng Anh và đồng bộ biểu đồ lên Góc Phụ Huynh cho ${childName}.`
                  : 'Bộ đề 15 câu (15 phút) chấm thang điểm 10 chính thức cho Học kỳ 1 & Học kỳ 2, kèm Giấy Khen Học Kỳ.'}
              </p>
            </div>
          </div>

          {/* Grade Picker */}
          <div className="space-y-2">
            <p className="text-xs font-black uppercase tracking-wider text-slate-400">
              Chọn khối lớp:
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

          {/* Extra Semester Exam Pickers */}
          {hubTab === 'semester_exam' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                  Chọn kỳ kiểm tra định kỳ:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {EXAM_TERMS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setExamTerm(t.id)}
                      className={`py-2.5 px-2 rounded-2xl font-black text-xs sm:text-sm border-2 cursor-pointer transition-all ${
                        examTerm === t.id
                          ? 'bg-amber-500 border-amber-700 text-white shadow-2xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-amber-300'
                      }`}
                    >
                      {t.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                  Chọn môn thi:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'all', label: '🎯 Cả 3 môn' },
                      { id: 'math', label: '🧮 Toán' },
                      { id: 'vietnamese', label: '📖 Tiếng Việt' },
                      { id: 'english', label: '🌍 Tiếng Anh' },
                    ] as { id: ExamSubjectScope; label: string }[]
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setExamScope(sc.id)}
                      className={`py-2.5 px-2 rounded-2xl font-black text-xs sm:text-sm border-2 cursor-pointer transition-all ${
                        examScope === sc.id
                          ? 'bg-emerald-500 border-emerald-700 text-white shadow-2xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-300'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {prevRecord && (
            <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
              ✅ Kỷ lục trước đây:{' '}
              {hubTab === 'semester_exam'
                ? `${Math.round((prevRecord.bestScore / Math.max(1, prevRecord.totalQuestions)) * 100) / 10}/10 điểm (${prevRecord.bestScore}/${prevRecord.totalQuestions} câu)`
                : `${prevRecord.bestScore}/${prevRecord.totalQuestions} câu đúng`}{' '}
              ({'⭐'.repeat(prevRecord.stars || 0) || 'Chưa đạt sao'}).
            </div>
          )}

          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 space-y-1.5 text-sm font-bold text-sky-950">
            {hubTab === 'placement' ? (
              <>
                <p>• Gồm <strong>9 câu chọn lọc</strong> (3 Toán · 3 Tiếng Việt · 3 Tiếng Anh) từ Cơ bản đến Vận dụng.</p>
                <p>• Không áp lực đồng hồ — kết quả lưu trực tiếp thành <strong>Biểu đồ 3 môn ở Góc Phụ Huynh</strong> + <strong>Giấy khen PNG</strong>!</p>
              </>
            ) : (
              <>
                <p>• Đề thi chính thức gồm <strong>15 câu</strong> ({scopeLabel} · {termMeta.shortLabel} Lớp {grade}), thời gian làm bài <strong>15 phút</strong>.</p>
                <p>• Chấm theo <strong>thang điểm 10 chuẩn tiểu học</strong>, lưu bảng điểm Học kỳ cho bố mẹ và cấp <strong>Giấy Khen Học Kỳ PNG</strong>!</p>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={questions.length === 0}
            onClick={() => startTest(attemptSeed)}
            className="mc-btn mc-btn-emerald w-full py-4 text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {questions.length === 0
              ? 'Đang tải bộ đề…'
              : hubTab === 'placement'
              ? 'Bắt đầu kiểm tra 9 câu'
              : `Bắt đầu ${termMeta.shortLabel} (15 câu · 15 phút)`}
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
              {currentQ.subject === 'math' && (
                <button
                  type="button"
                  onClick={() => setShowScratchpad(true)}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  {scratchpadSummary ? `Nháp: ${scratchpadSummary}` : 'Nháp'}
                </button>
              )}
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
            {hubTab === 'semester_exam' ? (
              <>
                <h2 className="text-3xl sm:text-4xl font-black text-rose-600">
                  Điểm số: {tenPointScore} / 10
                </h2>
                <p className="text-xs sm:text-sm font-extrabold text-slate-500">
                  Đúng {totalScore} / {questions.length} câu · {termMeta.label} ({scopeLabel}) · Lớp {grade}
                </p>
              </>
            ) : (
              <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
                Kết quả: {totalScore} / {questions.length} câu đúng
              </h2>
            )}
            <p className="text-sm font-bold text-slate-600 leading-relaxed max-w-lg mx-auto">
              {levelSummary.advice}
            </p>
          </div>

          {/* 3-Subject Breakdown (when multi-subject) */}
          {(hubTab === 'placement' || examScope === 'all') && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['math', 'vietnamese', 'english'] as SubjectId[]).map((sid) => {
                const meta = SUBJECTS[sid];
                const st = breakdown[sid];
                const pct = Math.round((st.correct / Math.max(1, st.total)) * 100);
                const tag = pct >= 90 ? 'Rất vững' : pct >= 60 ? 'Khá tốt' : 'Nên củng cố';

                return (
                  <div key={sid} className={`p-4 rounded-2xl border-2 ${meta.accentBg} ${meta.accentBorder} space-y-2`}>
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-800 text-sm whitespace-nowrap">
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
          )}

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

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                onOpenCertificate(
                  levelSummary.certTitle,
                  hubTab === 'semester_exam'
                    ? `Đạt ${tenPointScore}/10 điểm (${totalScore}/${questions.length} câu đúng) tại ${termMeta.label} (${scopeLabel}) Lớp ${grade}.`
                    : `Đạt ${totalScore}/${questions.length} câu Kiểm tra Đầu vào 3 môn Lớp ${grade}.`,
                  levelSummary.certBadge,
                  grade
                )
              }
              className="mc-btn mc-btn-gold flex-1 py-3.5 px-4 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Award className="w-5 h-5" />
              {hubTab === 'semester_exam' ? 'Nhận Giấy Khen Học Kỳ' : 'Nhận Giấy Khen PNG'}
            </button>
            <button
              type="button"
              onClick={() =>
                onJumpToSubject(
                  grade,
                  hubTab === 'semester_exam' && examScope !== 'all' ? examScope : weakestSubject
                )
              }
              className="mc-btn mc-btn-emerald flex-1 py-3.5 px-4 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              Luyện ngay{' '}
              {
                SUBJECTS[
                  hubTab === 'semester_exam' && examScope !== 'all' ? examScope : weakestSubject
                ].name
              }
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
      <ScratchpadModal
        open={showScratchpad}
        promptText={currentQ?.prompt || ''}
        grade={grade}
        questionKey={currentQ?.id || `exam-${idx}`}
        onDraftChange={setScratchpadSummary}
        onClose={() => setShowScratchpad(false)}
      />
    </div>
  );
};
