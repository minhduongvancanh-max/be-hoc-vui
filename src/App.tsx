import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  Calculator,
  Dices,
  Download,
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
import { ApiError, api, clearToken, getSavedToken, saveProfileId } from './api';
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
const LessonPlayer = lazy(() => import('./components/LessonPlayer').then(m => ({default: m.LessonPlayer})));
const AchievementsView = lazy(() => import('./components/AchievementsView').then(m => ({default: m.AchievementsView})));
const ParentCorner = lazy(() => import('./components/ParentCorner').then(m => ({default: m.ParentCorner})));
import { EyeCareModal } from './components/EyeCareModal';
const SagaMap = lazy(() => import('./components/SagaMap').then(m => ({default: m.SagaMap})));
import type { Stage } from './data/journey';
import { ConfettiBurst } from './components/ConfettiBurst';
const BubblePopGame = lazy(() => import('./components/BubblePopGame').then(m => ({default: m.BubblePopGame})));
const PetRoomModal = lazy(() => import('./components/PetRoomModal').then(m => ({default: m.PetRoomModal})));
const PlacementTestModal = lazy(() => import('./components/PlacementTestModal').then(m => ({default: m.PlacementTestModal})));
const DictationStoryStudio = lazy(() => import('./components/DictationStoryStudio').then(m => ({default: m.DictationStoryStudio})));
const WeeklyArena = lazy(() => import('./components/WeeklyArena').then(m => ({default: m.WeeklyArena})));
const CertificateModal = lazy(() => import('./components/CertificateModal').then(m => ({default: m.CertificateModal})));
const PwaInstallModal = lazy(() => import('./components/PwaInstallModal').then(m => ({default: m.PwaInstallModal})));
import type { StudioMode } from './components/DictationStoryStudio';
import { isSoundEnabled, playClickSound, playSuccessFanfare, setSoundEnabled } from './utils/sound';

const DailyQuests = lazy(() => import('./components/DailyQuests').then(m => ({default: m.DailyQuests})));
import './components/VoxelMap.css';
import { isTrainStage } from './utils/stageGame';
import { readActiveStage, rememberActiveStage, forgetActiveStage } from './utils/activeStage';

type NavTab = 'map' | 'rewards' | 'parent';

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [progress, setProgress] = useState<LessonProgress[]>([]);
  const [todayLessonsCompleted, setTodayLessonsCompleted] = useState(0);
  const [claimedTreasures, setClaimedTreasures] = useState<string[]>([]);
  const [wrongQuestions, setWrongQuestions] = useState<Question[]>([]);
  const [rewards, setRewards] = useState<ParentReward[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([]);
  const [sessionError, setSessionError] = useState(false);
  const [booting, setBooting] = useState(true);

  const [activeTab, setActiveTab] = useState<NavTab>('map');
  const [selectedGrade, setSelectedGrade] = useState<Grade>(1);
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [lessonRun,setLessonRun] = useState(0);
  const [stage, setStage] = useState<Stage | null>(null);

  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [showEyeBreak, setShowEyeBreak] = useState(false);
  const [showBubbleGame, setShowBubbleGame] = useState(false);
  const [showPetRoom, setShowPetRoom] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [activeFeature, setActiveFeature] = useState<null | 'placement' | StudioMode | 'arena'>(null);
  const [certificateData, setCertificateData] = useState<null | {
    title: string;
    subtitle: string;
    badgeText?: string;
    grade?: Grade;
  }>(null);
  const [treasureToast, setTreasureToast] = useState('');
  const [confettiActive, setConfettiActive] = useState(false);
  const [reviewLocked, setReviewLocked] = useState(false);
  const [pendingLeaveAction, setPendingLeaveAction] = useState<null | { label: string; run: () => void }>(null);
  const mainViewportRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    mainViewportRef.current?.scrollTo({ top: 0 });
  }, [activeTab, activeFeature, Boolean(activeLesson), showBubbleGame, user?.activeProfileId]);

  function guardedLeave(label: string, action: () => void) {
    const leave = () => { if (user) forgetActiveStage(user.activeProfileId); action(); };
    if (reviewLocked) {
      setPendingLeaveAction({ label, run: leave });
      return;
    }
    leave();
  }

  async function loadSession(profileId?: number, overrideGrade?: Grade) {
    setSessionError(false);
    const token = getSavedToken();
    if (!token) {
      setBooting(false);
      return;
    }
    try {
      const data = await api.me(profileId);
      saveProfileId(data.user.activeProfileId);
      setUser(data.user);
      setSelectedGrade(overrideGrade ?? readActiveStage(data.user.activeProfileId)?.grade ?? data.user.grade);
      setProgress(data.progress);
      setTodayLessonsCompleted(data.todayLessonsCompleted);
      setClaimedTreasures(data.claimedTreasures || []);
      setWrongQuestions(data.wrongQuestions || []);
      setRewards(data.rewards || []);
      setRedemptions(data.redemptions || []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken();
        clearTransientSessionDrafts();
        restoredProfile.current = null;
        setUser(null);
      } else {
        setSessionError(true);
      }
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

  const [loaded, setLoaded] = useState<{
    grade: Grade;
    journey: typeof import('./data/journey').journey;
    variateLessonForAttempt: typeof import('./data/journey').variateLessonForAttempt;
    nextLiveAttemptSeed: typeof import('./data/journey').nextLiveAttemptSeed;
  }>();
  const [contentError, setContentError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const journey = loaded?.grade === selectedGrade ? loaded.journey : undefined;
  useEffect(() => {
    if (!user) return;
    let active = true;
    setContentError(false);
    void Promise.all([import('./data/journey'), import('./data/browserCurriculum')])
      .then(async ([module, bank]) => {
        await bank.loadGrade(selectedGrade);
        if (active) {
          setLoaded({
            grade: selectedGrade,
            journey: module.journey,
            variateLessonForAttempt: module.variateLessonForAttempt,
            nextLiveAttemptSeed: module.nextLiveAttemptSeed,
          });
        }
      }).catch(() => { if (active) setContentError(true); });
    return () => { active = false; };
  }, [Boolean(user), selectedGrade, loadAttempt]);

  const stages = useMemo(() => {
    if (!journey) return [];
    const base = journey(selectedGrade, selectedSubject, 100);
    let highestDone = 0;
    for (const s of base) {
      const isDone = s.activity === 'chest' ? claimedTreasures.includes(s.id) : (progressMap[s.id]?.stars ?? 0) >= 1;
      if (isDone) highestDone = Math.max(highestDone, s.number);
    }
    const prefixLesson = `journey-${selectedGrade}-${selectedSubject}-`;
    const prefixTreasure = `treasure-${selectedGrade}-${selectedSubject}-`;
    for (const key of Object.keys(progressMap)) {
      if (progressMap[key].stars >= 1 && key.startsWith(prefixLesson)) {
        const n = Number(key.slice(prefixLesson.length));
        if (Number.isFinite(n)) highestDone = Math.max(highestDone, n);
      }
    }
    for (const key of claimedTreasures) {
      if (key.startsWith(prefixTreasure)) {
        const n = Number(key.slice(prefixTreasure.length));
        if (Number.isFinite(n)) highestDone = Math.max(highestDone, n);
      }
    }
    const totalStages = highestDone >= 100 ? Math.ceil((highestDone + 5) / 5) * 5 : 100;
    return totalStages > 100 ? journey(selectedGrade, selectedSubject, totalStages) : base;
  }, [journey, selectedGrade, selectedSubject, progressMap, claimedTreasures]);

  const restoredProfile = useRef<number | null>(null);
  useEffect(() => {
    const profile = user?.activeProfileId;
    if (!profile) { restoredProfile.current = null; return; }
    if (!journey || booting || restoredProfile.current === profile) return;
    const draft = readActiveStage(profile);
    if (draft && selectedGrade !== draft.grade) { setSelectedGrade(draft.grade); return; }
    restoredProfile.current = profile;
    if (!draft) return;
    const found = draft.number ? journey(draft.grade, draft.subject, Math.max(100, draft.number))[draft.number - 1] : null;
    if (!draft.lesson && found?.activity !== 'bubble') return;
    setSelectedGrade(draft.grade);
    setSelectedSubject(draft.subject);
    setActiveTab('map');
    setStage(found ?? null);
    setActiveLesson(draft.lesson);
    setShowBubbleGame(!draft.lesson);
  }, [user?.activeProfileId, journey, booting]);

  function clearTransientSessionDrafts() {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && (k.startsWith('bhv.') || k.startsWith('bhv-'))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => sessionStorage.removeItem(k));
    } catch {
      // ignore storage errors
    }
  }

  async function handleAuthSuccess(loggedUser: UserProfile, pickedGrade?: Grade) {
    clearTransientSessionDrafts();
    restoredProfile.current = loggedUser.activeProfileId;
    saveProfileId(loggedUser.activeProfileId);
    setActiveLesson(null);
    setShowBubbleGame(false);
    setActiveFeature(null);
    setUser(loggedUser);
    setSelectedGrade(pickedGrade ?? loggedUser.grade);
    await loadSession(loggedUser.activeProfileId, pickedGrade);
  }

  async function handleSwitchProfile(profileId: number) {
    setProfileMenuOpen(false);
    guardedLeave('đổi hồ sơ', () => {
      setReviewLocked(false);
      saveProfileId(profileId);
      setActiveLesson(null);
      setShowBubbleGame(false);
      setActiveFeature(null);
      void loadSession(profileId);
    });
  }

  async function handleLogout() {
    guardedLeave('đăng xuất', () => {
      setReviewLocked(false);
      void (async () => {
        try {
          await api.logout();
        } catch {
          // ignore
        }
        clearToken();
        clearTransientSessionDrafts();
        restoredProfile.current = null;
        setUser(null);
        setProgress([]);
        setActiveLesson(null);
        setShowBubbleGame(false);
        setActiveFeature(null);
        setActiveTab('map');
        setProfileMenuOpen(false);
      })();
    });
  }

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  }

  function startStage(next: Stage) {
    setStage(next);
    if (next.activity === 'bubble') {
      rememberActiveStage(user!.activeProfileId, selectedGrade, selectedSubject, next.number, null);
      setShowBubbleGame(true);
    }
    else if (next.activity === 'chest') void handleClaimTreasure(next.id);
    else {
      const lesson = next.build();
      rememberActiveStage(user!.activeProfileId, selectedGrade, selectedSubject, next.number, lesson);
      setActiveLesson(lesson);
    }
  }

  function launchWrongReview() {
    if (wrongQuestions.length === 0) return;
    setStage(null);
    const rawReview: Lesson = {
      id: `review-${Date.now()}`,
      subject: selectedSubject,
      grade: selectedGrade,
      level: 'standard',
      order: 95,
      title: `Sổ tay ôn lại kỹ năng từng nhầm (${Math.min(6, wrongQuestions.length)} câu)`,
      subtitle: 'Bim đã đổi đề mới cùng dạng để bé tự tư duy, làm đúng sẽ xóa lỗi khỏi sổ tay và nhận sao thưởng!',
      durationMinutes: 5,
      curriculumTag: 'Ôn tập thông minh · Không học vẹt',
      keyPoints: [
        'Các câu dưới đây giữ đúng dạng bài bé từng nhầm nhưng đã được đổi số hoặc đổi từ mới.',
        'Đọc kỹ đề và vận dụng cách làm Bim đã chỉ — làm đúng sẽ chứng minh bé hiểu bài thật sự!',
      ],
      questions: wrongQuestions.slice(0, 6),
      isReview: true,
      isDynamic: true,
    };
    const lesson = loaded
      ? loaded.variateLessonForAttempt(rawReview, loaded.nextLiveAttemptSeed(), true)
      : rawReview;
    rememberActiveStage(user!.activeProfileId, selectedGrade, selectedSubject, null, lesson);
    setActiveLesson(lesson);
    setLessonRun((n) => n + 1);
  }

  async function handleClaimTreasure(key: string) {
    try {
      const res = await api.claimTreasure(key);
      setUser(res.user);
      setClaimedTreasures(res.claimedTreasures);
      setConfettiActive(true);
      playSuccessFanfare();
      setTreasureToast(`🎁 Mở Rương Kho Báu thành công! +${res.bonusStars} sao thưởng (vào ví)!`);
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

  function openCertificate(title: string, subtitle: string, badgeText?: string, grade?: Grade) {
    setCertificateData({ title, subtitle, badgeText, grade });
  }

  async function handleFeatureReward(payload: {
    lessonId: string;
    lessonTitle: string;
    subject: SubjectId;
    grade: Grade;
    score: number;
    totalQuestions: number;
    durationSeconds?: number;
  }) {
    const res = await api.completeLesson({
      lessonId: payload.lessonId,
      lessonTitle: payload.lessonTitle,
      subject: payload.subject,
      grade: payload.grade,
      level: 'standard',
      score: payload.score,
      totalQuestions: payload.totalQuestions,
      durationSeconds: payload.durationSeconds ?? 120,
    });
    setUser(res.user);
    setProgress(res.progress);
    setTodayLessonsCompleted(res.todayLessonsCompleted);
    if (res.starDelta > 0) {
      setTreasureToast(`⭐ Tuyệt vời! Bé nhận thêm +${res.starDelta} sao thưởng vào ví!`);
      window.setTimeout(() => setTreasureToast(''), 3200);
    }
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
    forgetActiveStage(res.user.activeProfileId);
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
      lessonTitle: `${isTrainStage(stage?.number) ? "Tàu chuyển ray" : "Bắn Bong Bóng Kiến Thức"} · Lớp ${selectedGrade}`,
      subject: selectedSubject,
      grade: selectedGrade,
      level: 'standard',
      score: result.score,
      totalQuestions: result.totalQuestions,
      durationSeconds: result.durationSeconds,
    });
    forgetActiveStage(res.user.activeProfileId);
    setUser(res.user);
    setProgress(res.progress);
    setTodayLessonsCompleted(res.todayLessonsCompleted);
    return { starsEarned: res.starsEarned, starDelta: res.starDelta };
  }

  if (booting) {
    return (
      <div className="h-dvh max-h-dvh w-full overflow-hidden bg-gradient-to-b from-sky-200 to-pink-100 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="text-5xl animate-bounce">🐼</div>
          <p className="text-slate-700 font-black text-lg">Đang mở thế giới Bé Học Vui...</p>
        </div>
      </div>
    );
  }

  if (sessionError) {
    return <div className="p-6 text-center">
      <p>Chưa kết nối được với máy chủ.</p>
      <button className="mc-btn mc-btn-emerald mt-3 p-3" onClick={() => void loadSession()}>Thử kết nối lại</button>
    </div>;
  }

  if (!user) {
    return <AuthScreen onSuccess={handleAuthSuccess} />;
  }

  // Wider container when in Parent / Lesson / Rewards / Bubble Game / Studio / Arena on tablet/PC, sleek portrait Saga frame on Map
  const isWideView =
    Boolean(activeLesson) ||
    Boolean(activeFeature) ||
    showBubbleGame ||
    activeTab === 'parent' ||
    activeTab === 'rewards';

  const bottomTabs: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'map', label: 'Bản đồ', icon: <MapIcon className="w-6 h-6" /> },
    { id: 'rewards', label: 'Đổi quà', icon: <Gift className="w-6 h-6" /> },
    { id: 'parent', label: 'Phụ huynh', icon: <ShieldCheck className="w-6 h-6" /> },
  ];

  const activeBiome = stage ? Math.min(2, Math.floor((stage.number - 1) / 5)) : 0;

  return (
    <div className="mc-shell h-dvh max-h-dvh w-full overflow-hidden flex justify-center sm:py-3 sm:px-3">
      <ConfettiBurst active={confettiActive} />

      {/* MOBILE / TABLET MINECRAFT VOXEL GAME SHELL (Rigid locked frame, only <main> scrolls internally) */}
      <div
        className={`mc-frame relative w-full h-full max-h-full sm:rounded-[2rem] sm:border-[5px] overflow-hidden flex flex-col transition-all duration-300 ${
          isWideView ? 'sm:max-w-[920px]' : 'sm:max-w-[560px] md:max-w-[700px]'
        }`}
      >
        {/* TOP MINECRAFT WOOD/STONE HUD BAR (Candy Crush layout × Voxel 3D) */}
        <header className="mc-topbar shrink-0 z-30 px-3 sm:px-5 py-2">
          <div className="flex items-center justify-between gap-2">
            {/* Left: Sound + Streak Heart Pill */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={toggleSound}
                title={soundOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
                className="mc-icon-btn w-9 h-9 bg-[#fff8e7] text-[#5c3614] flex items-center justify-center cursor-pointer"
              >
                {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              </button>

              <div className="mc-hud-pill flex items-center gap-1 px-2.5 py-1">
                <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                <span className="font-black text-xs sm:text-sm text-[#4a2c12]">
                  {user.streakDays} <span className="hidden xs:inline">ngày</span>
                </span>
              </div>
            </div>

            {/* Center: Active Child's Own Avatar + Name Pill (Tap to switch child / Pet Room / Install App) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="relative h-10 sm:h-11 px-2.5 sm:px-3 rounded-xl bg-gradient-to-b from-[#fff8e7] to-[#fde68a] border-[3px] border-[#4a2c12] shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95 overflow-visible"
                style={{ boxShadow: 'inset 0 2px 0 #ffffff, 0 3px 0 #2a1606' }}
                title={`${user.childName} (Lớp ${user.grade}) - Bấm để đổi hồ sơ bé`}
              >
                <span className="relative w-7 h-7 rounded-lg bg-[#38BDF8] border-2 border-[#3c210b] flex items-center justify-center text-base leading-none shrink-0">
                  <span>{user.avatar || '🐼'}</span>
                  {user.accessory && (
                    <span className="absolute -top-2.5 -right-2 text-xs drop-shadow">{user.accessory}</span>
                  )}
                </span>
                <span className="font-black text-xs sm:text-sm text-[#4a2c12] max-w-[82px] sm:max-w-[140px] truncate">
                  {user.childName}
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-64 bg-[#fff9eb] rounded-xl border-4 border-[#4a2c12] shadow-2xl p-2.5 z-50 space-y-1.5 animate-pop">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setShowPetRoom(true);
                    }}
                    className="mc-btn mc-btn-emerald w-full py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Heart className="w-4 h-4 fill-white" />
                    Vào Phòng Rồng Bim
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setShowInstallModal(true);
                    }}
                    className="mc-btn mc-btn-diamond w-full py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Cài App ra màn hình chính
                  </button>
                  <p className="text-[11px] font-black uppercase tracking-wider text-[#7c4d25] text-center pt-1">
                    Hồ sơ các bé ({user.profiles.length})
                  </p>
                  {user.profiles.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSwitchProfile(p.id)}
                      className={`w-full flex items-center gap-2.5 p-2 rounded-lg text-left cursor-pointer border-2 ${
                        p.id === user.activeProfileId
                          ? 'bg-[#dcfce7] border-[#16a34a] text-[#14532d] font-black'
                          : 'border-transparent hover:bg-[#fef3c7] text-[#4a2c12] font-bold'
                      }`}
                    >
                      <span className="text-2xl">{p.avatar}</span>
                      <div>
                        <p className="text-sm leading-tight">{p.childName}</p>
                        <p className="text-[11px] text-[#7c4d25]">
                          Lớp {p.grade} · ⭐ {p.totalStars}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Gold Ingot / Stars Pill + Logout */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="mc-hud-pill flex items-center gap-1 px-2.5 py-1">
                <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                <span className="font-black text-xs sm:text-sm text-[#4a2c12]">{user.totalStars}</span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="mc-icon-btn w-9 h-9 bg-gradient-to-b from-[#ef4444] to-[#b91c1c] text-white flex items-center justify-center cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* TREASURE TOAST */}
        {treasureToast && (
          <div className="mx-3 mt-3 p-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 border-[3px] border-[#4a2c12] text-white font-black text-sm text-center shadow-lg animate-pop z-20">
            {treasureToast}
          </div>
        )}

        {/* MAIN SCROLLABLE VIEWPORT */}
        <main
          ref={mainViewportRef}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain pb-6"
        >
          <Suspense
            fallback={
              <div className="min-h-[260px] flex items-center justify-center p-6">
                <p
                  role="status"
                  className="px-5 py-3 rounded-2xl bg-[#3c210b]/90 border-2 border-[#8c5829] text-[#FEF08A] font-black text-sm shadow-lg"
                >
                  ⛏️ Đang tải…
                </p>
              </div>
            }
          >
          {activeFeature === 'placement' ? (
            <div className="mc-stage-viewport mc-voxel-scope p-3 sm:p-6" data-biome="1">
              <PlacementTestModal
                initialGrade={selectedGrade}
                childName={user.childName}
                progressMap={progressMap}
                onExit={() => setActiveFeature(null)}
                onJumpToSubject={(g, subj) => {
                  setSelectedGrade(g);
                  setSelectedSubject(subj);
                  setActiveFeature(null);
                  setActiveTab('map');
                }}
                onOpenCertificate={(title, subtitle, badgeText, g) =>
                  openCertificate(title, subtitle, badgeText || '🎯 KIỂM TRA ĐẦU VÀO', g)
                }
                onFinishSave={async (payload) => {
                  await handleFeatureReward(payload);
                }}
              />
            </div>
          ) : activeFeature === 'dictation' || activeFeature === 'story' || activeFeature === 'listening' ? (
            <div className="mc-stage-viewport mc-voxel-scope p-3 sm:p-6" data-biome="1">
              <DictationStoryStudio
                initialGrade={selectedGrade}
                initialMode={activeFeature}
                progressMap={progressMap}
                onExit={() => setActiveFeature(null)}
                onOpenCertificate={openCertificate}
                onRewardStars={async (payload) => {
                  await handleFeatureReward({
                    lessonId: payload.lessonId,
                    lessonTitle: payload.lessonTitle,
                    subject: payload.subject,
                    grade: payload.grade,
                    score: payload.score,
                    totalQuestions: payload.totalQuestions,
                    durationSeconds: 120,
                  });
                }}
              />
            </div>
          ) : activeFeature === 'arena' ? (
            <div className="mc-stage-viewport mc-voxel-scope p-3 sm:p-6" data-biome="3">
              <WeeklyArena
                initialGrade={selectedGrade}
                childName={user.childName}
                onExit={() => setActiveFeature(null)}
                onUserUpdated={(updatedUser) => setUser(updatedUser)}
                onOpenCertificate={openCertificate}
              />
            </div>
          ) : showBubbleGame ? (
            <div className="mc-stage-viewport mc-voxel-scope p-3 sm:p-6" data-biome={activeBiome}>
              <BubblePopGame
                stageId={stage?.id} stageNumber={stage?.number} profileId={user.activeProfileId}
                grade={selectedGrade}
                subject={selectedSubject}
                onReviewLockChange={setReviewLocked}
                onExit={() => {
                  forgetActiveStage(user.activeProfileId);
                  setReviewLocked(false);
                  setShowBubbleGame(false);
                }}
                onFinish={handleFinishBubbleGame}
              />
            </div>
          ) : activeLesson ? (
            <div className="mc-stage-viewport mc-voxel-scope p-3 sm:p-6" data-biome={activeBiome}>
              <BimWardrobe key={user.activeProfileId} profileId={user.activeProfileId}>
                <LessonPlayer key={lessonRun}
                  profileId={user.activeProfileId}
                  lesson={activeLesson}
                  avatar={user.avatar}
                  accessory={user.accessory}
                  onReviewLockChange={setReviewLocked}
                  onExit={() => {
                  forgetActiveStage(user.activeProfileId);
                    setReviewLocked(false);
                    setActiveLesson(null);
                    setStage(null);
                  }}
                  onReplayDynamic={
                    stage
                      ? () => {
                          const lesson = stage.build();
                          rememberActiveStage(
                            user.activeProfileId,
                            selectedGrade,
                            selectedSubject,
                            stage.number,
                            lesson
                          );
                          setActiveLesson(lesson);
                          setLessonRun((n) => n + 1);
                        }
                      : activeLesson.isReview && wrongQuestions.length > 0
                      ? launchWrongReview
                      : undefined
                  }
                  onWrongAnswer={handleWrongAnswer}
                  onResolveWrong={handleResolveWrong}
                  onFinish={handleCompleteLesson}
                />
              </BimWardrobe>
            </div>
          ) : activeTab === 'map' ? (
            !journey ? (
              <div className="min-h-[280px] flex items-center justify-center p-6">
                {contentError ? (
                  <button
                    type="button"
                    className="mc-btn mc-btn-gold px-5 py-3 text-sm cursor-pointer"
                    onClick={() => setLoadAttempt(a => a + 1)}
                  >
                    Tải lại bài học
                  </button>
                ) : (
                  <p
                    role="status"
                    className="px-5 py-3 rounded-2xl bg-[#3c210b]/90 border-2 border-[#8c5829] text-[#FEF08A] font-black text-sm shadow-lg"
                  >
                    🗺️ Đang mở bản đồ…
                  </p>
                )}
              </div>
            ) : <SagaMap grade={selectedGrade} subject={selectedSubject} stages={stages} progress={progressMap}
              claimed={claimedTreasures} selectGrade={setSelectedGrade} selectSubject={setSelectedSubject}
              start={startStage} review={launchWrongReview} mistakes={wrongQuestions.length}
              onOpenPlacement={() => setActiveFeature('placement')}
              onOpenStudio={(mode) => setActiveFeature(mode)}
              onOpenArena={() => setActiveFeature('arena')}
              practice={() => {
                const final = stages[14];
                const build = () => ({...final.build(), id: `practice-${selectedGrade}-${selectedSubject}`, title: 'Luyện tiếp', isExam: false, questions: final.build().questions.slice(0,5).map(q=>({...q,isReviewQuestion:true}))});
                startStage({...final, build});
              }} />
          ) : activeTab === 'rewards' ? (
            <div className="mc-stage-viewport mc-voxel-scope p-4 sm:p-6" data-biome="1">
              <DailyQuests totalStars={user.totalStars} key={user.activeProfileId} profileId={user.activeProfileId} onWalletChange={(id, totalStars) => setUser(current => current?.activeProfileId === id ? {...current, totalStars} : current)} />
              <AchievementsView
                user={user}
                progress={progress}
                todayLessonsCompleted={todayLessonsCompleted}
                rewards={rewards}
                redemptions={redemptions}
                onEquipAccessory={handleEquipAccessory}
                onRedeemReward={handleRedeemReward}
                onOpenCertificate={openCertificate}
              />
            </div>
          ) : (
            <div className="mc-stage-viewport mc-voxel-scope p-4 sm:p-6" data-biome="2">
              <ParentCorner
                user={user}
                rewards={rewards}
                onRewardsChanged={setRewards}
                onProfileUpdated={(u) => setUser(u)}
                onSwitchProfile={handleSwitchProfile}
                onPreviewEyeBreak={() => setShowEyeBreak(true)}
                onOpenInstall={() => setShowInstallModal(true)}
              />
            </div>
          )}
          </Suspense>
        </main>

        {/* BOTTOM MINECRAFT 3-TAB DOCK (hidden on mobile during active lesson/minigame for full vertical room & zero accidental tab taps) */}
        <nav
          className={`mc-bottombar shrink-0 z-30 px-2 py-1.5 ${
            activeLesson || showBubbleGame || activeFeature ? 'hidden sm:block' : ''
          }`}
        >
          <div className="grid grid-cols-3 gap-1.5">
            {bottomTabs.map((tab) => {
              const active = activeTab === tab.id && !activeLesson && !showBubbleGame && !activeFeature;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    guardedLeave(`chuyển sang ${tab.label}`, () => {
                      setReviewLocked(false);
                      setActiveLesson(null);
                      setShowBubbleGame(false);
                      setActiveFeature(null);
                      setStage(null);
                      setActiveTab(tab.id);
                    });
                  }}
                  className={`mc-tab-btn relative flex flex-col items-center justify-center py-2 cursor-pointer focus:outline-none ${
                    active
                      ? 'mc-tab-btn-active text-white'
                      : 'bg-black/15 text-[#fef3c7] hover:bg-black/25'
                  } ${reviewLocked ? 'opacity-75' : ''}`}
                >
                  {tab.badge !== undefined && (
                    <span className="absolute top-1 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 border-2 border-white text-white text-[10px] font-black flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                  <span className="text-white">{tab.icon}</span>
                  <span className="text-[11px] sm:text-xs font-black mt-0.5 leading-none text-white drop-shadow-[0_1px_0_rgba(0,0,0,0.6)]">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Modals */}
      {pendingLeaveAction && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white border-4 border-amber-400 shadow-2xl p-6 space-y-4 text-center animate-pop">
            <div className="text-4xl">🐼</div>
            <h3 className="text-lg font-black text-slate-900">Đang ở Vòng Thử Lại!</h3>
            <p className="text-sm font-bold text-slate-600 leading-relaxed">
              Con chưa hoàn thành xong vòng ôn câu sai. Nếu {pendingLeaveAction.label} ngay lúc này, kết quả ải sẽ chưa được lưu nhé!
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingLeaveAction(null)}
                className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm shadow-sm cursor-pointer"
              >
                Ở lại ôn tiếp cùng Bim
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingLeaveAction;
                  setPendingLeaveAction(null);
                  setReviewLocked(false);
                  action.run();
                }}
                className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs cursor-pointer"
              >
                Thoát & hủy kết quả ải này
              </button>
            </div>
          </div>
        </div>
      )}

      {showPetRoom && <Suspense fallback={null}><PetRoomModal
        open={showPetRoom}
        childName={user.childName}
        avatar={user.avatar}
        accessory={user.accessory}
        totalStars={user.totalStars}
        onClose={() => setShowPetRoom(false)}
      /></Suspense>}

      {certificateData && <Suspense fallback={null}><CertificateModal
        open={Boolean(certificateData)}
        childName={user.childName}
        grade={certificateData.grade ?? selectedGrade}
        totalStars={user.totalStars}
        title={certificateData.title}
        subtitle={certificateData.subtitle}
        badgeText={certificateData.badgeText}
        onClose={() => setCertificateData(null)}
      /></Suspense>}

      {showInstallModal && <Suspense fallback={null}><PwaInstallModal
        open={showInstallModal}
        onClose={() => setShowInstallModal(false)}
      /></Suspense>}

      <EyeCareModal
        open={showEyeBreak}
        childName={user.childName}
        onClose={() => setShowEyeBreak(false)}
      />
    </div>
  );
}

export default App;
