import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  PenLine,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { Grade } from '../types';
import { DICTATION_BY_GRADE, DIALOGUES_BY_GRADE, STORIES_BY_GRADE } from '../data/literacyContent';
import { speakText, stopSpeaking } from '../utils/speech';
import { playCorrectSound, playSuccessFanfare, playWrongSound } from '../utils/sound';
import { ConfettiBurst } from './ConfettiBurst';

export type StudioMode = 'dictation' | 'story' | 'listening';

interface DictationStoryStudioProps {
  initialGrade: Grade;
  initialMode: StudioMode;
  onExit: () => void;
  onRewardStars: (payload: {
    lessonId: string;
    lessonTitle: string;
    subject: 'vietnamese' | 'english';
    grade: Grade;
    score: number;
    totalQuestions: number;
  }) => Promise<void>;
}

function shuffleWords(arr: string[]): string[] {
  const c = [...arr];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

export const DictationStoryStudio: React.FC<DictationStoryStudioProps> = ({
  initialGrade,
  initialMode,
  onExit,
  onRewardStars,
}) => {
  const [grade, setGrade] = useState<Grade>(initialGrade);
  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [celebrate, setCelebrate] = useState(false);

  // Dictation states
  const [dictIdx, setDictIdx] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [dictChecked, setDictChecked] = useState(false);
  const [dictScore, setDictScore] = useState(0);
  const [dictSaved, setDictSaved] = useState(false);

  // Story states
  const [storyAnswers, setStoryAnswers] = useState<Record<number, string>>({});
  const [storySaved, setStorySaved] = useState(false);

  // English Listening states
  const [showTranscript, setShowTranscript] = useState(false);
  const [listenAnswers, setListenAnswers] = useState<Record<number, string>>({});
  const [listenSaved, setListenSaved] = useState(false);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    stopSpeaking();
    setDictIdx(0);
    setTypedText('');
    setDictChecked(false);
    setDictScore(0);
    setDictSaved(false);
    setStoryAnswers({});
    setStorySaved(false);
    setShowTranscript(false);
    setListenAnswers({});
    setListenSaved(false);
  }, [grade, mode]);

  const dictList = DICTATION_BY_GRADE[grade];
  const currentDict = dictList[dictIdx];
  const shuffledChips = useMemo(
    () => (currentDict ? shuffleWords(currentDict.wordChips) : []),
    [currentDict?.id]
  );

  const story = STORIES_BY_GRADE[grade];
  const dialogue = DIALOGUES_BY_GRADE[grade];

  function triggerCelebrate() {
    playSuccessFanfare();
    setCelebrate(true);
    window.setTimeout(() => setCelebrate(false), 2400);
  }

  // Word-by-word comparison for Vietnamese Dictation
  const dictDiff = useMemo(() => {
    if (!currentDict) return { words: [], allCorrect: false };
    const expected = currentDict.sentence.trim().split(/\s+/);
    const actual = typedText.trim().split(/\s+/).filter(Boolean);
    const words = expected.map((exp, idx) => {
      const got = actual[idx] || '';
      const ok = got.toLowerCase() === exp.toLowerCase();
      return { expected: exp, got, ok };
    });
    const allCorrect =
      words.every((w) => w.ok) && actual.length === expected.length;
    return { words, allCorrect };
  }, [currentDict, typedText]);

  function handleCheckDictation() {
    if (!typedText.trim() || dictChecked) return;
    setDictChecked(true);
    if (dictDiff.allCorrect) {
      playCorrectSound();
      setDictScore((s) => s + 1);
    } else {
      playWrongSound();
    }
  }

  async function handleNextDictation() {
    stopSpeaking();
    if (dictIdx + 1 < dictList.length) {
      setDictIdx((i) => i + 1);
      setTypedText('');
      setDictChecked(false);
      return;
    }
    if (!dictSaved) {
      setDictSaved(true);
      triggerCelebrate();
      await onRewardStars({
        lessonId: `dynamic-dictation-g${grade}-${Date.now()}`,
        lessonTitle: `Nghe – Viết Chính Tả · Lớp ${grade}`,
        subject: 'vietnamese',
        grade,
        score: dictScore,
        totalQuestions: dictList.length,
      }).catch(() => {});
    }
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
        lessonId: `dynamic-story-g${grade}-${Date.now()}`,
        lessonTitle: `Đọc hiểu: ${story.title} · Lớp ${grade}`,
        subject: 'vietnamese',
        grade,
        score: sc,
        totalQuestions: story.questions.length,
      }).catch(() => {});
    }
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
        lessonId: `dynamic-listening-g${grade}-${Date.now()}`,
        lessonTitle: `Nghe Tiếng Anh: ${dialogue.title} · Lớp ${grade}`,
        subject: 'english',
        grade,
        score: sc,
        totalQuestions: dialogue.questions.length,
      }).catch(() => {});
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-pop">
      <ConfettiBurst active={celebrate} />

      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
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
          className={`py-2.5 px-2 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            mode === 'dictation' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <PenLine className="w-4 h-4 shrink-0" />
          <span>Chính tả</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('story')}
          className={`py-2.5 px-2 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            mode === 'story' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>Đọc truyện</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('listening')}
          className={`py-2.5 px-2 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
            mode === 'listening' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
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
            <div className="text-center py-6 space-y-4">
              <div className="text-5xl">✍️🏆</div>
              <h3 className="text-2xl font-black text-slate-800">
                Hoàn thành bài Chính Tả Lớp {grade}!
              </h3>
              <p className="text-slate-600 font-bold">
                Bé viết đúng hoàn toàn <span className="text-emerald-600 font-black">{dictScore}/{dictList.length}</span> câu và đã nhận sao thưởng!
              </p>
              <button
                type="button"
                onClick={() => {
                  setDictIdx(0);
                  setTypedText('');
                  setDictChecked(false);
                  setDictScore(0);
                  setDictSaved(false);
                }}
                className="mc-btn mc-btn-gold px-6 py-3 text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Luyện viết lại
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-black text-xs">
                  ✍️ Nghe – Viết Chính Tả · Câu {dictIdx + 1}/{dictList.length}
                </span>
                <span className="text-xs font-extrabold text-slate-500">{currentDict.focusRule}</span>
              </div>

              {/* Audio dictation buttons */}
              <div className="p-4 rounded-2xl bg-amber-50/80 border-2 border-amber-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-sm font-extrabold text-amber-950">
                  🔊 Bấm nghe cô Hoài My đọc, rồi gõ (hoặc chạm ghép từ) câu bé nghe được:
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => speakText(currentDict.sentence, 'vi-VN', 0.94)}
                    className="mc-btn mc-btn-diamond px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    Nghe đọc
                  </button>
                  <button
                    type="button"
                    onClick={() => speakText(currentDict.sentence, 'vi-VN', 0.68)}
                    className="mc-btn mc-btn-emerald px-3.5 py-2 text-xs cursor-pointer"
                  >
                    🐢 Chậm
                  </button>
                </div>
              </div>

              {/* Typing input */}
              <div className="space-y-2.5">
                <textarea
                  rows={2}
                  disabled={dictChecked}
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Gõ câu chính tả bé vừa nghe vào đây (hoặc bấm các thẻ từ bên dưới)..."
                  className="w-full p-4 rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none text-lg font-extrabold text-slate-800 bg-slate-50 focus:bg-white resize-none"
                />

                {/* Tap-to-build word helper (super friendly for Grades 1-2 on mobile/iPad) */}
                {!dictChecked && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-black text-slate-400 uppercase">
                      Hoặc chạm từng tiếng để ghép câu (tiện trên điện thoại/iPad):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {shuffledChips.map((chip, cIdx) => (
                        <button
                          key={`${chip}-${cIdx}`}
                          type="button"
                          onClick={() =>
                            setTypedText((prev) => (prev.trim() ? `${prev.trim()} ${chip}` : chip))
                          }
                          className="px-3 py-1.5 rounded-xl bg-white border-2 border-slate-200 hover:border-amber-400 font-extrabold text-sm text-slate-800 cursor-pointer active:scale-95"
                        >
                          {chip}
                        </button>
                      ))}
                      {typedText && (
                        <button
                          type="button"
                          onClick={() => setTypedText('')}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-extrabold text-xs cursor-pointer"
                        >
                          Xóa viết lại
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Word-by-word grading */}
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
                      : '📝 Soi từng tiếng để sửa lỗi chính tả nhé:'}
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
                  </div>

                  <p className="text-xs sm:text-sm font-bold opacity-90">💡 Mẹo nhớ: {currentDict.hint}</p>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleNextDictation}
                      className="mc-btn mc-btn-emerald px-6 py-2.5 text-sm cursor-pointer"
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
                  onClick={() => speakText(`${story.title}. ${story.paragraphs.join(' ')}`, 'vi-VN', 0.94)}
                  className="mc-btn mc-btn-diamond px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Nghe cô đọc truyện
                </button>
                <button
                  type="button"
                  onClick={() => speakText(`${story.title}. ${story.paragraphs.join(' ')}`, 'vi-VN', 0.7)}
                  className="mc-btn mc-btn-emerald px-3 py-2 text-xs cursor-pointer"
                >
                  🐢 Đọc chậm
                </button>
              </div>
            </div>
          </div>

          {/* Story paragraphs */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF7] border-2 border-amber-100 space-y-3 text-base sm:text-lg font-semibold text-slate-800 leading-relaxed">
            {story.paragraphs.map((p, pIdx) => (
              <p key={pIdx}>{p}</p>
            ))}
          </div>

          {/* Comprehension Questions */}
          <div className="space-y-4">
            <h3 className="font-black text-slate-800 text-base flex items-center gap-1.5">
              <Sparkles className="w-5 h-5 text-amber-500" />
              Câu hỏi đọc hiểu (3 câu):
            </h3>
            {story.questions.map((q, qIdx) => {
              const picked = storyAnswers[qIdx];
              return (
                <div key={qIdx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="font-black text-slate-800 text-sm sm:text-base">
                    Câu {qIdx + 1}: {q.prompt}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => {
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
                          className={`p-3 rounded-xl border-2 text-left font-bold text-xs sm:text-sm cursor-pointer transition-all ${cls}`}
                        >
                          {opt}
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
            <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 font-bold text-sm flex items-start gap-2.5 animate-pop">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-black">Bài học ý nghĩa từ câu chuyện:</p>
                <p>{story.moral}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= MODE 3: ENGLISH DIALOGUE LISTENING ================= */}
      {mode === 'listening' && (
        <div className="bg-white rounded-[2rem] border-4 border-emerald-200 shadow-xl p-5 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs">
                🎧 Luyện Nghe Hội Thoại · {dialogue.levelTag}
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-800 mt-1">{dialogue.title}</h2>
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

          {/* Audio Player Panel */}
          <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-sm font-extrabold text-emerald-950">
              🎧 Nghe đoạn hội thoại bằng giọng chuẩn Mỹ trước, sau đó trả lời 3 câu hỏi bên dưới nhé!
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  speakText(
                    dialogue.lines.map((l) => l.text).join(' '),
                    'en-US',
                    0.94
                  )
                }
                className="mc-btn mc-btn-emerald px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Nghe cả đoạn
              </button>
              <button
                type="button"
                onClick={() =>
                  speakText(
                    dialogue.lines.map((l) => l.text).join(' '),
                    'en-US',
                    0.68
                  )
                }
                className="mc-btn mc-btn-diamond px-3.5 py-2 text-xs cursor-pointer"
              >
                🐢 Nghe chậm
              </button>
            </div>
          </div>

          {/* Optional Transcript with per-line speaker */}
          {showTranscript && (
            <div className="p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 space-y-2.5 animate-pop">
              {dialogue.lines.map((line, lIdx) => (
                <div
                  key={lIdx}
                  className="p-3 rounded-xl bg-white border border-slate-100 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-black text-slate-800">
                      <span className="text-emerald-700">{line.speaker}:</span> {line.text}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">→ {line.vi}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(line.text, 'en-US', 0.88)}
                    className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 cursor-pointer"
                    title="Nghe câu này"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Listening Questions */}
          <div className="space-y-4">
            {dialogue.questions.map((q, qIdx) => {
              const picked = listenAnswers[qIdx];
              return (
                <div key={qIdx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="font-black text-slate-800 text-sm sm:text-base">
                    Câu {qIdx + 1}: {q.prompt}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => {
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
                          className={`p-3 rounded-xl border-2 text-left font-bold text-xs sm:text-sm cursor-pointer transition-all ${cls}`}
                        >
                          {opt}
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
        </div>
      )}
    </div>
  );
};
