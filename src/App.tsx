import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  Calculator,
  Dices,
  FileCheck2,
  Flame,
  Gamepad2,
  Gift,
  Heart,
  LogOut,
  Map as MapIcon,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api, clearToken, getSavedToken, saveProfileId } from './api';
import { allLessons, SUBJECTS } from './data/curriculum';
import { SLICE_GRADE1_ADD10, SLICE_GRADE4_EQUIV_FRACTIONS } from './data/verticalSlices';
import { createCarryMathLesson, createDynamicMathLesson } from './data/mathGenerator';
import { flushAttemptQueue } from './utils/attemptQueue';
import { createInteractivePracticeLesson, createMathExamLesson, createMockExamLesson } from './data/examGenerator';
import {
  CarryDifficulty,
  Grade,
  Lesson,
  LessonProgress,
  ParentReward,
  Question,
  RewardRedemption,
  SubjectId,
  UserProfile,
} from './types';
import { AuthScreen } from './components/AuthScreen';
import { BimWardrobe } from './components/BimGifts';
import { LessonPlayer } from './components/LessonPlayer';
import { AchievementsView } from './components/AchievementsView';
import { ParentCorner } from './components/ParentCorner';
import { EyeCareModal } from './components/EyeCareModal';
import { SagaMap } from './components/SagaMap';
import { CarryMathModal } from './components/CarryMathModal';
import { ConfettiBurst } from './components/ConfettiBurst';
import { BubblePopGame } from './components/BubblePopGame';
import { PetRoomModal } from './components/PetRoomModal';
import { isSoundEnabled, playClickSound, playSuccessFanfare, setSoundEnabled } from './utils/sound';

type NavTab = 'map' | 'practice' | 'advanced' | 'rewards' | 'parent';

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [progress, setProgress] = useState<LessonProgress[]>([]);
  const [todayLessonsCompleted, setTodayLessonsCompleted] = useState(0);
  const [claimedTreasures, setClaimedTreasures] = useState<string[]>([]);
  const [wrongQuestions, setWrongQuestions] = useState<Question[]>([]);
  const [rewards, setRewards] = useState<ParentReward[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([]);
  const [booting, setBooting] = useState(true);

  const [activeTab, setActiveTab] = useState<NavTab>('map');
  const [freeMode, setFreeMode] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState<Grade>(1);
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [dynamicMode, setDynamicMode] = useState<
    'math' | 'interactive' | 'exam' | 'exam-math' | 'carry-easy' | 'carry-hard' | null
  >(null);

  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [showEyeBreak, setShowEyeBreak] = useState(false);
  const [showCarryModal, setShowCarryModal] = useState(false);
  const [showBubbleGame, setShowBubbleGame] = useState(false);
  const [showPetRoom, setShowPetRoom] = useState(false);
  const [treasureToast, setTreasureToast] = useState('');
  const [confettiActive, setConfettiActive] = useState(false);

  async function loadSession(profileId?: number) {
    const token = getSavedToken();
    if (!token) {
      setBooting(false);
      return;
    }
    try {
      const data = await api.me(profileId);
      saveProfileId(data.user.activeProfileId);
      setUser(data.user);
      setSelectedGrade(data.user.grade);
      setProgress(data.progress);
      setTodayLessonsCompleted(data.todayLessonsCompleted);
      setClaimedTreasures(data.claimedTreasures || []);
      setWrongQuestions(data.wrongQuestions || []);
      setRewards(data.rewards || []);
      setRedemptions(data.redemptions || []);
    } catch {
      clearToken();
      setUser(null);
    } finally {
      setBooting(false);
    }
  }

  useEffect(() => {
    loadSession();
  }, []);

  // Sync any offline queued attempt events when connection returns or user logs in
  useEffect(() => {
    if (!user) return;
    void flushAttemptQueue();
    const onOnline = () => {
      void flushAttemptQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [user?.activeProfileId]);

  // Play a cheerful bubbly pop sound on every button tap (respecting mute toggle)
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.disabled) return;
      playClickSound();
    };
    document.addEventListener('click', handleGlobalClick, true);
    return () => document.removeEventListener('click', handleGlobalClick, true);
  }, []);

  useEffect(() => {
    if (!user || !user.eyeBreakMinutes || user.eyeBreakMinutes <= 0) return;
    const ms = user.eyeBreakMinutes * 60 * 1000;
    const timer = window.setInterval(() => {
      setShowEyeBreak(true);
    }, ms);
    return () => window.clearInterval(timer);
  }, [user?.id, user?.eyeBreakMinutes]);

  const progressMap = useMemo(() => {
    const map: Record<string, LessonProgress> = {};
    for (const p of progress) {
      map[p.lessonId] = p;
    }
    return map;
  }, [progress]);

  async function handleAuthSuccess(loggedUser: UserProfile) {
    saveProfileId(loggedUser.activeProfileId);
    setUser(loggedUser);
    setSelectedGrade(loggedUser.grade);
    await loadSession(loggedUser.activeProfileId);
  }

  async function handleSwitchProfile(profileId: number) {
    setProfileMenuOpen(false);
    saveProfileId(profileId);
    setActiveLesson(null);
    await loadSession(profileId);
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    clearToken();
    setUser(null);
    setProgress([]);
    setActiveLesson(null);
    setActiveTab('map');
    setProfileMenuOpen(false);
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  }

  function launchDynamic(mode: 'math' | 'interactive' | 'exam' | 'exam-math' | 'carry-easy' | 'carry-hard') {
    setDynamicMode(mode);
    if (mode === 'math') {
      setActiveLesson(createDynamicMathLesson(selectedGrade));
    } else if (mode === 'interactive') {
      setActiveLesson(createInteractivePracticeLesson(selectedGrade));
    } else if (mode === 'exam-math') {
      setActiveLesson(createMathExamLesson(selectedGrade));
    } else if (mode === 'exam') {
      setActiveLesson(createMockExamLesson(selectedGrade));
    } else if (mode === 'carry-easy') {
      setActiveLesson(createCarryMathLesson(selectedGrade, 'easy'));
    } else {
      setActiveLesson(createCarryMathLesson(selectedGrade, 'hard'));
    }
  }

  function handleSelectCarryDifficulty(diff: CarryDifficulty) {
    setShowCarryModal(false);
    launchDynamic(diff === 'easy' ? 'carry-easy' : 'carry-hard');
  }

  function launchWrongReview() {
    if (wrongQuestions.length === 0) return;
    setDynamicMode(null);
    setActiveLesson({
      id: `review-${Date.now()}`,
      subject: selectedSubject,
      grade: selectedGrade,
      level: 'standard',
      order: 95,
      title: `Sổ tay ôn lại câu từng làm sai (${Math.min(6, wrongQuestions.length)} câu)`,
      subtitle: 'Làm đúng câu nào sẽ xóa lỗi sai đó khỏi sổ tay và nhận thêm sao thưởng!',
      durationMinutes: 5,
      curriculumTag: 'Ôn tập thông minh',
      keyPoints: [
        'Đây là những câu bé từng chọn nhầm trước đây.',
        'Đọc kỹ đề và gợi ý — trả lời đúng sẽ đánh dấu bé đã chinh phục hoàn toàn câu này!',
      ],
      questions: wrongQuestions.slice(0, 6),
      isReview: true,
      isDynamic: true,
    });
  }

  async function handleClaimTreasure() {
    const key = `treasure-${selectedGrade}-${selectedSubject}`;
    try {
      const res = await api.claimTreasure(key);
      setUser(res.user);
      setClaimedTreasures(res.claimedTreasures);
      setConfettiActive(true);
      playSuccessFanfare();
      setTreasureToast(`🎁 Mở Rương Kho Báu thành công! +${res.bonusStars} sao vàng!`);
      window.setTimeout(() => {
        setConfettiActive(false);
        setTreasureToast('');
      }, 3500);
    } catch {
      // already claimed
    }
  }

  async function handleWrongAnswer(q: Question) {
    if (!activeLesson) return;
    try {
      await api.saveWrongQuestion({
        question: q,
        subject: activeLesson.subject,
        grade: activeLesson.grade,
      });
      setWrongQuestions((prev) => (prev.some((item) => item.id === q.id) ? prev : [q, ...prev]));
    } catch {
      // ignore
    }
  }

  async function handleResolveWrong(questionId: string) {
    try {
      await api.resolveWrongQuestion(questionId);
      setWrongQuestions((prev) => prev.filter((item) => item.id !== questionId));
    } catch {
      // ignore
    }
  }

  async function handleEquipAccessory(accessory: string) {
    const res = await api.updateProfile({ accessory });
    setUser(res.user);
  }

  async function handleRedeemReward(rewardId: number) {
    const res = await api.redeemReward(rewardId);
    setUser(res.user);
    setRedemptions(res.redemptions);
  }

  async function handleCompleteLesson(result: {
    score: number;
    totalQuestions: number;
    durationSeconds: number;
  }) {
    if (!activeLesson) return { starsEarned: 0, starDelta: 0 };
    const res = await api.completeLesson({
      lessonId: activeLesson.id,
      lessonTitle: activeLesson.title,
      subject: activeLesson.subject,
      grade: activeLesson.grade,
      level: activeLesson.level,
      score: result.score,
      totalQuestions: result.totalQuestions,
      durationSeconds: result.durationSeconds,
    });
    setUser(res.user);
    setProgress(res.progress);
    setTodayLessonsCompleted(res.todayLessonsCompleted);
    return { starsEarned: res.starsEarned, starDelta: res.starDelta };
  }

  async function handleFinishBubbleGame(result: {
    score: number;
    totalQuestions: number;
    durationSeconds: number;
  }) {
    const res = await api.completeLesson({
      lessonId: `dynamic-bubble-${selectedGrade}-${Date.now()}`,
      lessonTitle: `Mini-Game Bắn Bong Bóng Kiến Thức · Lớp ${selectedGrade}`,
      subject: selectedSubject,
      grade: selectedGrade,
      level: 'standard',
      score: result.score,
      totalQuestions: result.totalQuestions,
      durationSeconds: result.durationSeconds,
    });
    setUser(res.user);
    setProgress(res.progress);
    setTodayLessonsCompleted(res.todayLessonsCompleted);
    return { starsEarned: res.starsEarned, starDelta: res.starDelta };
  }

  const subjectGradeLessons = useMemo(() => {
    return allLessons
      .filter((l) => l.grade === selectedGrade && l.subject === selectedSubject)
      .sort((a, b) => a.order - b.order);
  }, [selectedGrade, selectedSubject]);

  const advancedLessons = useMemo(() => {
    return allLessons
      .filter((l) => l.grade === selectedGrade && l.level === 'advanced')
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [selectedGrade]);

  if (booting) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-sky-200 to-pink-100 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="text-5xl animate-bounce">🐼</div>
          <p className="text-slate-700 font-black text-lg">Đang mở thế giới Bé Học Vui...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onSuccess={handleAuthSuccess} />;
  }

  const currentTreasureKey = `treasure-${selectedGrade}-${selectedSubject}`;
  // Wider container when in Parent / Lesson / Rewards / Bubble Game on tablet/PC, sleek portrait Saga frame on Map
  const isWideView = Boolean(activeLesson) || showBubbleGame || activeTab === 'parent' || activeTab === 'rewards';

  const bottomTabs: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'map', label: 'Bản đồ', icon: <MapIcon className="w-6 h-6" /> },
    {
      id: 'practice',
      label: 'Chơi & Học',
      icon: <Gamepad2 className="w-6 h-6" />,
      badge: wrongQuestions.length > 0 ? wrongQuestions.length : undefined,
    },
    { id: 'advanced', label: 'Nâng cao', icon: <Sparkles className="w-6 h-6" /> },
    { id: 'rewards', label: 'Đổi quà', icon: <Gift className="w-6 h-6" /> },
    { id: 'parent', label: 'Phụ huynh', icon: <ShieldCheck className="w-6 h-6" /> },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-200 via-pink-100/70 to-emerald-100 flex justify-center sm:py-3 sm:px-3">
      <ConfettiBurst active={confettiActive} />

      {/* MOBILE / TABLET GAME SHELL */}
      <div
        className={`relative w-full min-h-dvh sm:min-h-[calc(100vh-24px)] bg-[#FAF8F5] sm:rounded-[2.5rem] sm:border-[5px] sm:border-white shadow-2xl overflow-hidden flex flex-col transition-all duration-300 ${
          isWideView ? 'sm:max-w-[920px]' : 'sm:max-w-[560px] md:max-w-[700px]'
        }`}
      >
        {/* TOP CANDY CRUSH STYLE BAR (Pink Candy Stripes + Center Avatar Frame) */}
        <header className="candy-topbar sticky top-0 z-30 px-3 sm:px-5 py-2.5 rounded-b-3xl">
          <div className="flex items-center justify-between gap-2">
            {/* Left: Sound + Streak Pill */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={toggleSound}
                title={soundOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
                className="w-9 h-9 rounded-full bg-white/90 text-pink-600 shadow-sm flex items-center justify-center cursor-pointer active:scale-95"
              >
                {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              </button>

              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 border-2 border-pink-200 shadow-xs">
                <Flame className="w-4 h-4 text-rose-500 fill-rose-500" />
                <span className="font-black text-xs sm:text-sm text-rose-700">
                  {user.streakDays} <span className="hidden xs:inline">ngày</span>
                </span>
              </div>
            </div>

            {/* Center: Framed Child Avatar (Tap to switch child) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="relative w-12 h-12 rounded-2xl bg-gradient-to-b from-sky-100 to-white border-[3px] border-[#38BDF8] shadow-md flex items-center justify-center text-2xl cursor-pointer active:scale-95"
                title={`${user.childName} (Lớp ${user.grade}) - Bấm để đổi hồ sơ bé`}
              >
                <span>{user.avatar}</span>
                {user.accessory && (
                  <span className="absolute -top-2.5 -right-1.5 text-sm">{user.accessory}</span>
                )}
              </button>

              {profileMenuOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-60 bg-white rounded-3xl border-4 border-pink-200 shadow-2xl p-2.5 z-50 space-y-1.5 animate-pop">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setShowPetRoom(true);
                    }}
                    className="btn-3d w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-pink-400 to-rose-500 border-rose-700 text-white font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Heart className="w-4 h-4 fill-white" />
                    Vào Phòng Thú Cưng ({user.avatar})
                  </button>
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 text-center pt-1">
                    Hồ sơ các bé ({user.profiles.length})
                  </p>
                  {user.profiles.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSwitchProfile(p.id)}
                      className={`w-full flex items-center gap-2.5 p-2.5 rounded-2xl text-left cursor-pointer ${
                        p.id === user.activeProfileId
                          ? 'bg-pink-50 border-2 border-pink-300 text-pink-900 font-black'
                          : 'hover:bg-slate-50 text-slate-700 font-bold'
                      }`}
                    >
                      <span className="text-2xl">{p.avatar}</span>
                      <div>
                        <p className="text-sm leading-tight">{p.childName}</p>
                        <p className="text-[11px] text-slate-500">
                          Lớp {p.grade} · ⭐ {p.totalStars}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Gold Stars Pill + Logout */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 border-2 border-amber-200 shadow-xs">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span className="font-black text-xs sm:text-sm text-amber-900">{user.totalStars}</span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FF4DA6] to-[#DB2777] border-2 border-white/80 text-white shadow-sm flex items-center justify-center cursor-pointer active:scale-95"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* TREASURE TOAST */}
        {treasureToast && (
          <div className="mx-3 mt-3 p-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-white font-black text-sm text-center shadow-lg animate-pop z-20">
            {treasureToast}
          </div>
        )}

        {/* MAIN SCROLLABLE VIEWPORT */}
        <main className={`flex-1 overflow-y-auto ${activeTab === 'map' && !activeLesson && !showBubbleGame ? 'pb-16 sm:pb-0' : 'pb-24 sm:pb-6'}`}>
          {showBubbleGame ? (
            <div className="p-3 sm:p-6">
              <BubblePopGame
                grade={selectedGrade}
                subject={selectedSubject}
                onExit={() => setShowBubbleGame(false)}
                onFinish={handleFinishBubbleGame}
              />
            </div>
          ) : activeLesson ? (
            <div className="p-3 sm:p-6">
              <BimWardrobe key={user.activeProfileId} profileId={user.activeProfileId}>
                <LessonPlayer
                  lesson={activeLesson}
                  avatar={user.avatar}
                  accessory={user.accessory}
                  onExit={() => {
                    setActiveLesson(null);
                    setDynamicMode(null);
                  }}
                  onReplayDynamic={dynamicMode ? () => launchDynamic(dynamicMode) : undefined}
                  onWrongAnswer={handleWrongAnswer}
                  onResolveWrong={handleResolveWrong}
                  onFinish={handleCompleteLesson}
                />
              </BimWardrobe>
            </div>
          ) : activeTab === 'map' ? (
            <SagaMap
              grade={selectedGrade}
              subject={selectedSubject}
              onSelectSubject={setSelectedSubject}
              onSelectGrade={setSelectedGrade}
              lessons={subjectGradeLessons}
              progressMap={progressMap}
              avatar={user.avatar}
              accessory={user.accessory}
              freeMode={freeMode}
              onToggleFreeMode={() => setFreeMode((v) => !v)}
              treasureClaimed={claimedTreasures.includes(currentTreasureKey)}
              onClaimTreasure={handleClaimTreasure}
              onStartLesson={(l) => {
                setDynamicMode(null);
                setActiveLesson(l);
              }}
              onStartBonusStage={() =>
                launchDynamic(selectedSubject === 'math' ? 'math' : 'interactive')
              }
              onStartCastleExam={() => launchDynamic(selectedSubject === 'math' ? 'exam-math' : 'exam')}
            />
          ) : activeTab === 'practice' ? (
            <div className="p-4 sm:p-6 space-y-4 animate-pop">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-800">🎮 Chơi mà Học</h2>
                  <p className="text-xs font-bold text-slate-500">
                    Vừa chơi game vui vừa rèn trí nhớ cho {user.childName} · Lớp {selectedGrade}
                  </p>
                </div>
                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(Number(e.target.value) as Grade)}
                  className="px-3 py-2 rounded-2xl bg-white border-2 border-sky-200 font-black text-sm text-sky-700"
                >
                  {([1, 2, 3, 4, 5] as Grade[]).map((g) => (
                    <option key={g} value={g}>
                      Lớp {g}
                    </option>
                  ))}
                </select>
              </div>

              {/* Highlighted Fun Mini-Games Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setShowBubbleGame(true)}
                  className="btn-3d btn-shine p-4 rounded-3xl bg-gradient-to-br from-[#FF4DA6] to-[#E11D74] border-pink-900 text-white text-left flex items-center justify-between gap-3 shadow-md cursor-pointer"
                >
                  <div className="space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/25 text-[10px] font-black">
                      🔥 MINI-GAME 45 GIÂY
                    </span>
                    <h3 className="text-lg font-black leading-tight">Bắn Bong Bóng Kiến Thức</h3>
                    <p className="text-xs font-bold text-pink-100">Chạm nổ bóng đúng · Tích Combo & Sao!</p>
                  </div>
                  <span className="text-4xl animate-float shrink-0">🎈</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPetRoom(true)}
                  className="btn-3d p-4 rounded-3xl bg-gradient-to-br from-violet-400 to-purple-600 border-purple-900 text-white text-left flex items-center justify-between gap-3 shadow-md cursor-pointer"
                >
                  <div className="space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/25 text-[10px] font-black">
                      🐾 NUÔI THÚ CƯNG
                    </span>
                    <h3 className="text-lg font-black leading-tight">Phòng bạn {user.avatar}</h3>
                    <p className="text-xs font-bold text-purple-100">Cho ăn, vuốt ve & học để lên cấp!</p>
                  </div>
                  <span className="text-4xl animate-float shrink-0">{user.avatar}</span>
                </button>
              </div>

              {/* Vertical Slice Demos (Phase 1 — Interactive SVG + Skill Tracking + Scaffold) */}
              <div className="p-4 rounded-3xl bg-[#FAF8F5] border-2 border-teal-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-black uppercase">
                      🐉 Rồng Bim · Lát cắt mẫu Pha 1
                    </span>
                    <h3 className="text-base font-black text-slate-800 mt-0.5">
                      Học trực quan tương tác & Đo kỹ năng thật
                    </h3>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDynamicMode(null);
                      setActiveLesson(SLICE_GRADE1_ADD10);
                    }}
                    className="min-h-[68px] p-4 rounded-2xl bg-white hover:bg-teal-50 border-2 border-teal-300 text-left transition-all cursor-pointer"
                  >
                    <p className="text-[11px] font-black text-teal-700 uppercase">Lớp 1–2 · Khung 10 ô</p>
                    <p className="text-sm font-black text-slate-800 mt-0.5">Cộng trong phạm vi 10</p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                      Bí kíp 10s · Chạm đếm · Câu đệm khi sai
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDynamicMode(null);
                      setActiveLesson(SLICE_GRADE4_EQUIV_FRACTIONS);
                    }}
                    className="min-h-[68px] p-4 rounded-2xl bg-white hover:bg-violet-50 border-2 border-violet-300 text-left transition-all cursor-pointer"
                  >
                    <p className="text-[11px] font-black text-violet-700 uppercase">Lớp 3–5 · Thanh/Bánh SVG</p>
                    <p className="text-sm font-black text-slate-800 mt-0.5">Phân số bằng nhau</p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                      Chạm tô màu · Chia nhỏ phần · Báo cáo kỹ năng
                    </p>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setShowCarryModal(true)}
                  className="btn-3d btn-shine w-full p-5 rounded-3xl bg-gradient-to-r from-amber-400 to-orange-500 border-orange-700 text-white text-left flex items-center justify-between gap-4 shadow-md cursor-pointer"
                >
                  <div className="space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/25 text-[11px] font-black">
                      🟢 Mức Dễ & 🔥 Mức Khó
                    </span>
                    <h3 className="text-xl font-black">Cộng Trừ Có Nhớ (Nâng cao)</h3>
                    <p className="text-xs font-bold text-amber-100">
                      Luyện cộng nhớ & trừ mượn phạm vi 100 hoặc 1.000
                    </p>
                  </div>
                  <Calculator className="w-11 h-11 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => launchDynamic('math')}
                  className="btn-3d w-full p-5 rounded-3xl bg-gradient-to-r from-sky-400 to-blue-600 border-blue-800 text-white text-left flex items-center justify-between gap-4 shadow-md cursor-pointer"
                >
                  <div className="space-y-1">
                    <h3 className="text-lg font-black">Toán Ngẫu Nhiên Lớp {selectedGrade}</h3>
                    <p className="text-xs font-bold text-sky-100">Sinh 6 câu Toán mới hoàn toàn mỗi lần bấm</p>
                  </div>
                  <Dices className="w-10 h-10 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => launchDynamic('interactive')}
                  className="btn-3d w-full p-5 rounded-3xl bg-gradient-to-r from-emerald-400 to-teal-600 border-teal-800 text-white text-left flex items-center justify-between gap-4 shadow-md cursor-pointer"
                >
                  <div className="space-y-1">
                    <h3 className="text-lg font-black">Ghép cặp & Sắp xếp câu</h3>
                    <p className="text-xs font-bold text-emerald-100">Trò chơi tương tác 3 môn cực vui</p>
                  </div>
                  <Puzzle className="w-10 h-10 shrink-0" />
                </button>

                <button
                  type="button"
                  disabled={wrongQuestions.length === 0}
                  onClick={launchWrongReview}
                  className={`btn-3d w-full p-5 rounded-3xl text-left flex items-center justify-between gap-4 shadow-md ${
                    wrongQuestions.length > 0
                      ? 'bg-gradient-to-r from-rose-400 to-pink-600 border-pink-800 text-white cursor-pointer'
                      : 'bg-white border-slate-200 text-slate-400 cursor-default'
                  }`}
                >
                  <div className="space-y-1">
                    <h3 className="text-lg font-black">Sổ tay ôn câu làm sai</h3>
                    <p className="text-xs font-bold opacity-90">
                      {wrongQuestions.length > 0
                        ? `Có ${wrongQuestions.length} câu đang chờ bé chinh phục lại!`
                        : 'Tuyệt vời! Bé chưa có lỗi sai nào cần ôn.'}
                    </p>
                  </div>
                  <Brain className="w-10 h-10 shrink-0" />
                </button>
              </div>
            </div>
          ) : activeTab === 'advanced' ? (
            <div className="p-4 sm:p-6 space-y-4 animate-pop">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-800">Đấu trường Nâng cao</h2>
                  <p className="text-xs font-bold text-slate-500">Thử thách tư duy & Thi thử 10 phút</p>
                </div>
                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(Number(e.target.value) as Grade)}
                  className="px-3 py-2 rounded-2xl bg-white border-2 border-violet-200 font-black text-sm text-violet-700"
                >
                  {([1, 2, 3, 4, 5] as Grade[]).map((g) => (
                    <option key={g} value={g}>
                      Lớp {g}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => launchDynamic('exam')}
                className="btn-3d btn-shine w-full p-5 rounded-3xl bg-gradient-to-r from-indigo-500 to-purple-600 border-purple-800 text-white text-left flex items-center justify-between gap-4 shadow-md cursor-pointer"
              >
                <div className="space-y-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/25 text-[11px] font-black">
                    ⏱️ 10 phút · Chấm thang 10
                  </span>
                  <h3 className="text-xl font-black">Thi thử Tổng hợp Lớp {selectedGrade}</h3>
                  <p className="text-xs font-bold text-indigo-100">10 câu trộn 3 môn Toán, Tiếng Việt, Tiếng Anh</p>
                </div>
                <FileCheck2 className="w-11 h-11 shrink-0" />
              </button>

              {/* Vertical Slice Demos (Phase 1 — Interactive SVG + Skill Tracking + Scaffold) */}
              <div className="p-4 rounded-3xl bg-[#FAF8F5] border-2 border-teal-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-black uppercase">
                      🐉 Rồng Bim · Lát cắt mẫu Pha 1
                    </span>
                    <h3 className="text-base font-black text-slate-800 mt-0.5">
                      Học trực quan tương tác & Đo kỹ năng thật
                    </h3>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDynamicMode(null);
                      setActiveLesson(SLICE_GRADE1_ADD10);
                    }}
                    className="min-h-[68px] p-4 rounded-2xl bg-white hover:bg-teal-50 border-2 border-teal-300 text-left transition-all cursor-pointer"
                  >
                    <p className="text-[11px] font-black text-teal-700 uppercase">Lớp 1–2 · Khung 10 ô</p>
                    <p className="text-sm font-black text-slate-800 mt-0.5">Cộng trong phạm vi 10</p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                      Bí kíp 10s · Chạm đếm · Câu đệm khi sai
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDynamicMode(null);
                      setActiveLesson(SLICE_GRADE4_EQUIV_FRACTIONS);
                    }}
                    className="min-h-[68px] p-4 rounded-2xl bg-white hover:bg-violet-50 border-2 border-violet-300 text-left transition-all cursor-pointer"
                  >
                    <p className="text-[11px] font-black text-violet-700 uppercase">Lớp 3–5 · Thanh/Bánh SVG</p>
                    <p className="text-sm font-black text-slate-800 mt-0.5">Phân số bằng nhau</p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                      Chạm tô màu · Chia nhỏ phần · Báo cáo kỹ năng
                    </p>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {advancedLessons.map((lesson) => {
                  const meta = SUBJECTS[lesson.subject];
                  const prog = progressMap[lesson.id];
                  return (
                    <div
                      key={lesson.id}
                      className="card-game bg-white rounded-3xl border-2 border-slate-200/80 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={meta.image}
                          alt={meta.name}
                          className="w-14 h-14 rounded-2xl object-cover border border-slate-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${meta.badgeBg}`}>
                              {meta.shortName}
                            </span>
                            <div className="flex items-center">
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3.5 h-3.5 ${
                                    prog && s <= prog.stars
                                      ? 'text-amber-400 fill-amber-400'
                                      : 'text-slate-200 fill-slate-100'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <h4 className="font-black text-slate-800 text-sm sm:text-base leading-snug line-clamp-2 mt-0.5">
                            {lesson.title}
                          </h4>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setDynamicMode(null);
                          setActiveLesson(lesson);
                        }}
                        className="btn-3d px-4 py-2.5 rounded-2xl bg-violet-600 border-violet-800 text-white font-black text-xs shrink-0 cursor-pointer"
                      >
                        Đấu Boss
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : activeTab === 'rewards' ? (
            <div className="p-4 sm:p-6">
              <AchievementsView
                user={user}
                progress={progress}
                todayLessonsCompleted={todayLessonsCompleted}
                rewards={rewards}
                redemptions={redemptions}
                onEquipAccessory={handleEquipAccessory}
                onRedeemReward={handleRedeemReward}
              />
            </div>
          ) : (
            <div className="p-4 sm:p-6">
              <ParentCorner
                user={user}
                rewards={rewards}
                onRewardsChanged={setRewards}
                onProfileUpdated={(u) => setUser(u)}
                onSwitchProfile={handleSwitchProfile}
                onPreviewEyeBreak={() => setShowEyeBreak(true)}
              />
            </div>
          )}
        </main>

        {/* BOTTOM CANDY CRUSH STYLE 5-TAB DOCK */}
        <nav className="candy-bottombar fixed sm:sticky bottom-0 inset-x-0 z-30 px-1.5 py-1.5">
          <div className="grid grid-cols-5 gap-1">
            {bottomTabs.map((tab) => {
              const active = activeTab === tab.id && !activeLesson;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveLesson(null);
                    setShowBubbleGame(false);
                    setDynamicMode(null);
                    setActiveTab(tab.id);
                  }}
                  className={`relative flex flex-col items-center justify-center py-2 rounded-2xl transition-all cursor-pointer focus:outline-none ${
                    active
                      ? 'bg-white !text-pink-600 shadow-md -translate-y-0.5'
                      : 'bg-transparent text-white hover:bg-white/15'
                  }`}
                >
                  {tab.badge !== undefined && (
                    <span className="absolute top-1 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 border-2 border-white text-white text-[10px] font-black flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                  <span className={active ? 'text-pink-600' : 'text-white'}>{tab.icon}</span>
                  <span
                    className={`text-[10px] sm:text-xs font-black mt-0.5 leading-none ${
                      active ? 'text-pink-600' : 'text-white'
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Modals */}
      <CarryMathModal
        open={showCarryModal}
        onClose={() => setShowCarryModal(false)}
        onSelect={handleSelectCarryDifficulty}
      />

      <PetRoomModal
        open={showPetRoom}
        childName={user.childName}
        avatar={user.avatar}
        accessory={user.accessory}
        totalStars={user.totalStars}
        onClose={() => setShowPetRoom(false)}
      />

      <EyeCareModal
        open={showEyeBreak}
        childName={user.childName}
        onClose={() => setShowEyeBreak(false)}
      />
    </div>
  );
}

export default App;
