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
import { flushAttemptQueue } from './utils/attemptQueue';
import {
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
import { journey, Stage } from './data/journey';
import { ConfettiBurst } from './components/ConfettiBurst';
import { BubblePopGame } from './components/BubblePopGame';
import { PetRoomModal } from './components/PetRoomModal';
import { isSoundEnabled, playClickSound, playSuccessFanfare, setSoundEnabled } from './utils/sound';

type NavTab = 'map' | 'rewards' | 'parent';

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
  const [selectedGrade, setSelectedGrade] = useState<Grade>(1);
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [lessonRun,setLessonRun] = useState(0);
  const [stage, setStage] = useState<Stage | null>(null);
  const stages = useMemo(() => journey(selectedGrade, selectedSubject), [selectedGrade, selectedSubject]);

  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [showEyeBreak, setShowEyeBreak] = useState(false);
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

  function startStage(next: Stage) {
    setStage(next);
    if (next.activity === 'bubble') setShowBubbleGame(true);
    else if (next.activity === 'chest') void handleClaimTreasure(next.id);
    else setActiveLesson(next.build());
  }

  function launchWrongReview() {
    if (wrongQuestions.length === 0) return;
    setStage(null);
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

  async function handleClaimTreasure(key: string) {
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
      lessonId: stage!.id,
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

  // Wider container when in Parent / Lesson / Rewards / Bubble Game on tablet/PC, sleek portrait Saga frame on Map
  const isWideView = Boolean(activeLesson) || showBubbleGame || activeTab === 'parent' || activeTab === 'rewards';

  const bottomTabs: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'map', label: 'Bản đồ', icon: <MapIcon className="w-6 h-6" /> },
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
                <LessonPlayer key={lessonRun}
                  lesson={activeLesson}
                  avatar={user.avatar}
                  accessory={user.accessory}
                  onExit={() => {
                    setActiveLesson(null);
                    setStage(null);
                  }}
                  onReplayDynamic={stage ? () => { setActiveLesson(stage.build()); setLessonRun(n=>n+1); } : undefined}
                  onWrongAnswer={handleWrongAnswer}
                  onResolveWrong={handleResolveWrong}
                  onFinish={handleCompleteLesson}
                />
              </BimWardrobe>
            </div>
          ) : activeTab === 'map' ? (
            <SagaMap grade={selectedGrade} subject={selectedSubject} stages={stages} progress={progressMap}
              claimed={claimedTreasures} selectGrade={setSelectedGrade} selectSubject={setSelectedSubject}
              start={startStage} review={launchWrongReview} mistakes={wrongQuestions.length}
              practice={() => {
                const final = stages[14];
                const build = () => ({...final.build(), id: `practice-${selectedGrade}-${selectedSubject}`, title: 'Luyện tiếp', isExam: false, questions: final.build().questions.slice(0,5).map(q=>({...q,isReviewQuestion:true}))});
                startStage({...final, build});
              }} />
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
          <div className="grid grid-cols-3 gap-1">
            {bottomTabs.map((tab) => {
              const active = activeTab === tab.id && !activeLesson;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveLesson(null);
                    setShowBubbleGame(false);
                    setStage(null);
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
