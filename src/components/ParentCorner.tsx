import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Clock,
  Lock,
  Save,
  ShieldCheck,
  Star,
  CheckCircle2,
  BookOpen,
  UserPlus,
  Trash2,
  Eye,
  Users,
  Gift,
  Plus,
  Target,
  FileCheck2,
  Download,
} from 'lucide-react';
import { api } from '../api';
import { AVATAR_CHOICES, GRADE_LABELS, SUBJECTS } from '../data/curriculum';
import { ERROR_TAG_LABELS, SKILL_LABELS } from '../data/verticalSlices';
import { Grade, ParentReward, ParentSummary, SkillStatus, SubjectId, UserProfile } from '../types';

const STATUS_BADGE: Record<SkillStatus, { label: string; cls: string }> = {
  not_started: { label: 'Chưa học', cls: 'bg-slate-100 text-slate-600' },
  learning: { label: 'Đang làm quen', cls: 'bg-sky-100 text-sky-800' },
  practicing: { label: 'Đang luyện tập', cls: 'bg-amber-100 text-amber-800' },
  mastered: { label: 'Đã thành thạo', cls: 'bg-emerald-100 text-emerald-800' },
  needs_support: { label: 'Cần hỗ trợ thêm', cls: 'bg-rose-100 text-rose-800' },
};

interface ParentCornerProps {
  user: UserProfile;
  rewards: ParentReward[];
  onRewardsChanged: (rewards: ParentReward[]) => void;
  onProfileUpdated: (user: UserProfile) => void;
  onSwitchProfile: (profileId: number) => Promise<void>;
  onPreviewEyeBreak: () => void;
  onOpenInstall?: () => void;
}

const EXAM_TERM_NAMES: Record<string, string> = {
  'mid-hk1': 'Giữa Học Kỳ 1',
  'final-hk1': 'Cuối Học Kỳ 1',
  'mid-hk2': 'Giữa Học Kỳ 2',
  'final-hk2': 'Cuối Học Kỳ 2',
};

export const ParentCorner: React.FC<ParentCornerProps> = ({
  user,
  rewards,
  onRewardsChanged,
  onProfileUpdated,
  onSwitchProfile,
  onPreviewEyeBreak,
  onOpenInstall,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [summary, setSummary] = useState<ParentSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  // Settings form for active child & parent
  const [childName, setChildName] = useState(user.childName);
  const [grade, setGrade] = useState<Grade>(user.grade);
  const [avatar, setAvatar] = useState(user.avatar);
  const [dailyGoal, setDailyGoal] = useState(user.dailyGoal);
  const [eyeBreakMinutes, setEyeBreakMinutes] = useState(user.eyeBreakMinutes ?? 20);
  const [recoveryContact, setRecoveryContact] = useState(user.recoveryContact ?? '');
  const [newPin, setNewPin] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Change password form (for private family accounts)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  // Add new child form
  const [addingChild, setAddingChild] = useState(false);
  const [newChildName, setNewChildName] = useState('');
  const [newChildGrade, setNewChildGrade] = useState<Grade>(1);
  const [newChildAvatar, setNewChildAvatar] = useState('🐨');
  const [childMsg, setChildMsg] = useState('');

  // Add parent reward form
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardEmoji, setRewardEmoji] = useState('🎁');
  const [rewardCost, setRewardCost] = useState(15);

  useEffect(() => {
    setChildName(user.childName);
    setGrade(user.grade);
    setAvatar(user.avatar);
    setDailyGoal(user.dailyGoal);
    setEyeBreakMinutes(user.eyeBreakMinutes ?? 20);
    setRecoveryContact(user.recoveryContact ?? '');
  }, [user]);

  async function refreshSummary() {
    setLoadingSummary(true);
    try {
      const data = await api.getParentSummary();
      setSummary(data);
    } finally {
      setLoadingSummary(false);
    }
  }

  useEffect(() => {
    if (unlocked) {
      refreshSummary();
    }
  }, [unlocked, user.activeProfileId]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setPinError('');
    setVerifying(true);
    try {
      await api.verifyParentPin(pinInput);
      setUnlocked(true);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Mã PIN không đúng.');
    } finally {
      setVerifying(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaveMsg('');
    setSavingProfile(true);
    try {
      const payload: {
        childName: string;
        grade: Grade;
        avatar: string;
        dailyGoal: number;
        eyeBreakMinutes: number;
        recoveryContact?: string;
        parentPin?: string;
      } = {
        childName,
        grade,
        avatar,
        dailyGoal,
        eyeBreakMinutes,
      };
      if (!user.isDemo) {
        payload.recoveryContact = recoveryContact.trim();
        if (newPin.trim().length === 4 && /^\d{4}$/.test(newPin.trim())) {
          payload.parentPin = newPin.trim();
        }
      }
      const res = await api.updateProfile(payload);
      onProfileUpdated(res.user);
      setNewPin('');
      setSaveMsg('Đã lưu cài đặt thành công!');
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Lỗi khi lưu cài đặt.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddChild(e: React.FormEvent) {
    e.preventDefault();
    setChildMsg('');
    if (!newChildName.trim()) return;
    try {
      const res = await api.createChildProfile({
        childName: newChildName.trim(),
        grade: newChildGrade,
        avatar: newChildAvatar,
      });
      setNewChildName('');
      setAddingChild(false);
      await onSwitchProfile(res.profile.id);
      setChildMsg(`Đã thêm hồ sơ ${res.profile.childName}!`);
    } catch (err) {
      setChildMsg(err instanceof Error ? err.message : 'Không thể thêm hồ sơ bé.');
    }
  }

  async function handleDeleteChild(profileId: number) {
    setChildMsg('');
    try {
      const res = await api.deleteChildProfile(profileId);
      await onSwitchProfile(res.user.activeProfileId);
    } catch (err) {
      setChildMsg(err instanceof Error ? err.message : 'Không thể xóa hồ sơ.');
    }
  }

  async function handleAddReward(e: React.FormEvent) {
    e.preventDefault();
    if (!rewardTitle.trim()) return;
    const res = await api.createReward({
      title: rewardTitle.trim(),
      emoji: rewardEmoji,
      starCost: rewardCost,
    });
    onRewardsChanged(res.rewards);
    setRewardTitle('');
  }

  async function handleDeleteReward(id: number) {
    const res = await api.deleteReward(id);
    onRewardsChanged(res.rewards);
  }

  async function handleExportBackup() {
    setExporting(true);
    try {
      const backup = await api.exportFamilyBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `be-hoc-vui-sao-luu-${user.username}-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg('');
    setPwdError('');
    setChangingPwd(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPwdMsg('Đã đổi mật khẩu đăng nhập thành công!');
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'Không thể đổi mật khẩu.');
    } finally {
      setChangingPwd(false);
    }
  }

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto py-8 animate-pop">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-7 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-800">Góc Phụ huynh</h2>
            <p className="text-sm text-slate-500 font-semibold">
              Nhập mã PIN 4 số để xem báo cáo học tập, quản lý hồ sơ các bé và cài đặt nghỉ mắt.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full text-center tracking-[0.6em] text-2xl font-black px-4 py-3.5 rounded-2xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none bg-slate-50 focus:bg-white"
            />
            {pinError && <p className="text-sm font-bold text-rose-600">{pinError}</p>}
            <button
              type="submit"
              disabled={verifying || pinInput.length < 4}
              className="w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-extrabold text-base cursor-pointer transition-colors"
            >
              {verifying ? 'Đang kiểm tra...' : 'Mở Góc Phụ huynh'}
            </button>
          </form>

          <p className="text-xs text-slate-400 font-semibold">
            Gợi ý: Mã PIN mặc định ban đầu là <span className="text-slate-600 font-bold">1234</span>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-pop">
      <div className="bg-white/95 rounded-3xl border border-slate-200/80 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-emerald-700 font-extrabold text-xs uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            Khu vực dành cho Bố Mẹ
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
            Báo cáo tiến độ của {user.childName}
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportBackup()}
            className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold text-xs sm:text-sm hover:bg-emerald-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            title="Tải tệp sao lưu toàn bộ tiến độ học tập & bảng điểm của các bé"
          >
            <FileCheck2 className="w-4 h-4" /> {exporting ? 'Đang xuất...' : 'Sao lưu dữ liệu'}
          </button>
          {onOpenInstall && (
            <button
              type="button"
              onClick={onOpenInstall}
              className="px-3.5 py-2.5 rounded-2xl bg-sky-50 border border-sky-200 text-sky-800 font-extrabold text-xs sm:text-sm hover:bg-sky-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Cài App Fullscreen
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setUnlocked(false);
              setPinInput('');
            }}
            className="px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            🔒 Khóa lại
          </button>
        </div>
      </div>

      {/* Family Multi-Child Manager */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-sky-600" />
            <h3 className="text-lg font-black text-slate-800">
              Hồ sơ các bé trong gia đình ({user.profiles.length}/4)
            </h3>
          </div>
          {user.profiles.length < 4 && (
            <button
              type="button"
              onClick={() => setAddingChild((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-extrabold text-sm cursor-pointer transition-colors self-start sm:self-auto"
            >
              <UserPlus className="w-4 h-4" />
              {addingChild ? 'Đóng' : 'Thêm hồ sơ bé'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {user.profiles.map((p) => {
            const isActive = p.id === user.activeProfileId;
            return (
              <div
                key={p.id}
                className={`p-4 rounded-2xl border-2 flex items-center justify-between gap-2 transition-all ${
                  isActive
                    ? 'bg-sky-50/70 border-sky-400 shadow-2xs'
                    : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSwitchProfile(p.id)}
                  className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-xl bg-white text-2xl flex items-center justify-center shadow-2xs shrink-0">
                    {p.avatar}
                  </span>
                  <div className="min-w-0">
                    <p className="font-black text-slate-800 text-sm truncate">{p.childName}</p>
                    <p className="text-xs font-bold text-slate-500">
                      Lớp {p.grade} · ⭐ {p.totalStars}
                    </p>
                  </div>
                </button>
                {user.profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteChild(p.id)}
                    title="Xóa hồ sơ bé"
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {addingChild && (
          <form
            onSubmit={handleAddChild}
            className="p-4 rounded-2xl bg-[#FAF8F5] border border-slate-200 space-y-3 animate-pop"
          >
            <p className="text-sm font-black text-slate-800">Tạo hồ sơ mới cho bé</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={newChildName}
                onChange={(e) => setNewChildName(e.target.value)}
                placeholder="Tên của bé (VD: Bé Gia Huy)"
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <select
                value={newChildGrade}
                onChange={(e) => setNewChildGrade(Number(e.target.value) as Grade)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                {([1, 2, 3, 4, 5] as Grade[]).map((g) => (
                  <option key={g} value={g}>
                    Lớp {g}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {AVATAR_CHOICES.slice(0, 6).map((emo) => (
                  <button
                    key={emo}
                    type="button"
                    onClick={() => setNewChildAvatar(emo)}
                    className={`w-9 h-9 rounded-xl text-lg flex items-center justify-center border shrink-0 cursor-pointer ${
                      newChildAvatar === emo ? 'bg-sky-100 border-sky-500' : 'bg-white border-slate-200'
                    }`}
                  >
                    {emo}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-sm cursor-pointer"
            >
              Lưu hồ sơ bé mới
            </button>
          </form>
        )}

        {childMsg && <p className="text-sm font-bold text-emerald-700">{childMsg}</p>}
      </div>

      {loadingSummary || !summary ? (
        <div className="bg-white rounded-3xl p-8 text-center text-slate-500 font-bold">
          Đang tải báo cáo học tập...
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 text-slate-500 text-sm font-bold">
                <BookOpen className="w-4 h-4 text-sky-600" />
                Bài đã học
              </div>
              <p className="text-3xl font-black text-slate-800 mt-2">{summary.totalLessonsCompleted}</p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 text-slate-500 text-sm font-bold">
                <Star className="w-4 h-4 text-amber-500" />
                Số dư sao trong ví
              </div>
              <p className="text-3xl font-black text-slate-800 mt-2">{summary.user.totalStars}</p>
              <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
                Gồm sao học + sao thưởng rương (đã trừ quà đã đổi)
              </p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 text-slate-500 text-sm font-bold">
                <Clock className="w-4 h-4 text-emerald-600" />
                Tổng thời gian học
              </div>
              <p className="text-3xl font-black text-slate-800 mt-2">{summary.totalStudyMinutes} phút</p>
            </div>
            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 text-slate-500 text-sm font-bold">
                <BarChart3 className="w-4 h-4 text-violet-600" />
                Chuỗi ngày học
              </div>
              <p className="text-3xl font-black text-slate-800 mt-2">{summary.user.streakDays} ngày</p>
            </div>
          </div>

          {/* Placement Test 3-Subject Chart & Semester Exam Scorecard */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Target className="w-6 h-6 text-sky-600" />
                <div>
                  <h3 className="text-xl font-black text-slate-800">
                    Đánh giá Năng lực Đầu vào &amp; Điểm Thi Học Kỳ
                  </h3>
                  <p className="text-xs font-semibold text-slate-500">
                    Tự động đồng bộ từ mục “Test &amp; Thi HK” ngoài bản đồ để bố mẹ nắm rõ điểm mạnh &amp; lỗ hổng của con.
                  </p>
                </div>
              </div>
              {summary.latestPlacement && (
                <span className="px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-xs font-extrabold self-start">
                  Test Lớp {summary.latestPlacement.grade} · {summary.latestPlacement.score}/
                  {summary.latestPlacement.totalQuestions} câu đúng
                </span>
              )}
            </div>

            {summary.latestPlacement ? (
              (() => {
                const pl = summary.latestPlacement;
                const rows: { sid: SubjectId; score: number; total: number }[] = [
                  { sid: 'math', score: pl.mathScore, total: Math.max(1, pl.mathTotal) },
                  { sid: 'vietnamese', score: pl.vnScore, total: Math.max(1, pl.vnTotal) },
                  { sid: 'english', score: pl.enScore, total: Math.max(1, pl.enTotal) },
                ];
                const weakest = rows.reduce((w, cur) =>
                  cur.score / cur.total < w.score / w.total ? cur : w
                );
                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      {rows.map((r) => {
                        const meta = SUBJECTS[r.sid];
                        const pct = Math.round((r.score / r.total) * 100);
                        const levelTag =
                          pct >= 85 ? 'Rất vững' : pct >= 60 ? 'Đạt chuẩn' : 'Cần củng cố thêm';
                        return (
                          <div
                            key={r.sid}
                            className={`p-4 rounded-2xl border ${meta.accentBg} ${meta.accentBorder} space-y-2`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-black text-slate-800 text-sm">
                                {meta.emoji} {meta.name}
                              </span>
                              <span className="font-black text-sm text-slate-800">
                                {r.score}/{r.total} ({pct}%)
                              </span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-white/90 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  pct >= 85
                                    ? 'bg-emerald-500'
                                    : pct >= 60
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                                }`}
                                style={{ width: `${Math.max(12, pct)}%` }}
                              />
                            </div>
                            <p className="text-xs font-extrabold text-slate-600">{levelTag}</p>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-sky-900 bg-sky-50 border border-sky-100 rounded-2xl px-4 py-2.5">
                      💡 Gợi ý lộ trình: Nên ưu tiên cho bé luyện thêm môn{' '}
                      <strong>{SUBJECTS[weakest.sid].name}</strong> (Lớp {pl.grade}) mỗi ngày 10–15 phút.
                    </p>
                  </div>
                );
              })()
            ) : (
              <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs sm:text-sm font-bold text-slate-600">
                🎯 Bé chưa làm bài <strong>Test đầu vào 5 phút</strong>. Bố mẹ có thể mở tab <strong>Bản đồ → Test &amp; Thi HK</strong> để đo nhanh năng lực 3 môn cho con nhé!
              </div>
            )}

            {summary.semesterExams && summary.semesterExams.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <h4 className="text-sm font-black text-slate-700 flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-amber-600" />
                  Bảng điểm Đề thi Học kỳ gần đây:
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {summary.semesterExams.map((ex) => {
                    const tenPt =
                      Math.round((ex.score / Math.max(1, ex.totalQuestions)) * 100) / 10;
                    const scopeName =
                      ex.subjectScope === 'all'
                        ? 'Tổng hợp 3 môn'
                        : SUBJECTS[ex.subjectScope]?.shortName || 'Tổng hợp';
                    const termLabel = EXAM_TERM_NAMES[ex.termId] || ex.termId;
                    const dt = new Date(ex.createdAt).toLocaleDateString('vi-VN', {
                      day: '2-digit',
                      month: '2-digit',
                    });
                    return (
                      <div
                        key={ex.id}
                        className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-black text-slate-800 text-xs sm:text-sm truncate">
                            {termLabel} · Lớp {ex.grade}
                          </p>
                          <p className="text-[11px] font-bold text-slate-500">
                            {scopeName} · {ex.score}/{ex.totalQuestions} câu · {dt}
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-xl bg-white border-2 border-amber-400 text-rose-600 font-black text-sm shrink-0">
                          {tenPt}/10
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Subject breakdown */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-4">
            <h3 className="text-xl font-black text-slate-800">Phân tích theo từng môn học</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['math', 'vietnamese', 'english'] as SubjectId[]).map((sid) => {
                const meta = SUBJECTS[sid];
                const st = summary.subjectStats[sid];
                const accuracy =
                  st.totalQuestions > 0 ? Math.round((st.totalScore / st.totalQuestions) * 100) : 0;

                return (
                  <div key={sid} className={`p-5 rounded-2xl border ${meta.accentBg} ${meta.accentBorder} space-y-3`}>
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-800 text-lg">
                        {meta.emoji} {meta.name}
                      </span>
                      <span className="text-sm font-extrabold text-amber-600">⭐ {st.stars}</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-bold text-slate-600">
                        <span>Độ chính xác trung bình</span>
                        <span>{st.totalQuestions > 0 ? `${accuracy}%` : 'Chưa có dữ liệu'}</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-white/80 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-800 transition-all"
                          style={{ width: `${accuracy}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-bold text-slate-600 pt-1">
                      <span>Đã hoàn thành: {st.completed} bài</span>
                      <span>Nâng cao: {st.advancedCompleted} bài</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Phase 0: Skill Mastery Map & Gentle Learning Signals */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xl font-black text-slate-800">Bản đồ kỹ năng (Pha 0)</h3>
                <p className="text-xs font-semibold text-slate-500">
                  Chỉ ghi nhận “Đã thành thạo” khi bé làm đúng độc lập ở nhiều biến thể và giữ vững qua lượt ôn ngày khác.
                </p>
              </div>
              {summary.guessSignals && summary.guessSignals.length > 0 && (
                <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold self-start">
                  💡 Có dấu hiệu bấm thử ở {summary.guessSignals.reduce((s, g) => s + g.flaggedAttempts, 0)} lượt
                </span>
              )}
            </div>

            {!summary.skillMastery || summary.skillMastery.length === 0 ? (
              <p className="text-sm text-slate-500 font-semibold py-4 text-center bg-slate-50 rounded-2xl">
                Chưa có dữ liệu kỹ năng chi tiết. Hãy cho bé thử 1 trong 2 Lát cắt mẫu ở mục “Chơi & Học” nhé!
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {summary.skillMastery.map((item) => {
                  const meta = SKILL_LABELS[item.skillId];
                  const badge = STATUS_BADGE[item.status] || STATUS_BADGE.learning;
                  const topError = Object.entries(item.errorCounts || {}).sort((a, b) => b[1] - a[1])[0];
                  const signal = summary.guessSignals?.find((g) => g.skillId === item.skillId);

                  return (
                    <div
                      key={item.skillId}
                      className="p-4 rounded-2xl bg-[#FAF8F5] border border-slate-200 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-slate-400">
                            {meta?.group || item.skillId}
                          </p>
                          <p className="font-black text-slate-800 text-sm">
                            {meta?.title || item.skillId}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-600">
                        <span>Đúng độc lập: {item.independentCorrectCount}</span>
                        <span>·</span>
                        <span>Có gợi ý/câu đệm: {item.scaffoldedCorrectCount}</span>
                        <span>·</span>
                        <span>Biến thể: {item.distinctQuestionCount}</span>
                      </div>

                      {topError && (
                        <p className="text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-xl">
                          Lỗi hay gặp: {ERROR_TAG_LABELS[topError[0]] || topError[0]} ({topError[1]} lần)
                        </p>
                      )}

                      {signal && (
                        <p className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-xl">
                          {signal.note} ({signal.flaggedAttempts} lượt) — nên cùng con chạm mô hình trực quan trước khi chọn.
                        </p>
                      )}

                      {meta?.parentTip && (
                        <p className="text-xs font-semibold text-teal-800">
                          🏡 Gợi ý 3 phút cùng con: {meta.parentTip}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent history + Settings in 2 columns */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Recent activity */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-4">
              <h3 className="text-xl font-black text-slate-800">Lịch sử học gần đây</h3>
              {summary.recentLogs.length === 0 ? (
                <p className="text-sm text-slate-500 font-semibold py-6 text-center">
                  Bé chưa hoàn thành bài học nào. Hãy chọn một bài để bắt đầu nhé!
                </p>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {summary.recentLogs.map((log) => {
                    const meta = SUBJECTS[log.subject];
                    const isMultiSubject =
                      log.lessonTitle.includes('Kiểm tra đầu vào') || log.lessonTitle.includes('Đấu trường Tuần');
                    const dateStr = new Date(log.studiedAt).toLocaleString('vi-VN', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    return (
                      <div
                        key={log.id}
                        className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-xs font-extrabold ${
                                isMultiSubject ? 'bg-indigo-100 text-indigo-800' : meta.badgeBg
                              }`}
                            >
                              {isMultiSubject ? 'Tổng hợp 3 môn' : meta.shortName} · Lớp {log.grade}
                            </span>
                            {log.level === 'advanced' && (
                              <span className="px-2 py-0.5 rounded-md text-xs font-extrabold bg-violet-100 text-violet-700">
                                Nâng cao
                              </span>
                            )}
                            <span className="text-xs font-semibold text-slate-400">{dateStr}</span>
                          </div>
                          <p className="font-bold text-slate-800 text-sm mt-1 truncate">{log.lessonTitle}</p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-black text-slate-800 text-sm">
                            {log.score}/{log.totalQuestions} câu
                          </p>
                          {log.starsEarned > 0 ? (
                            <p className="text-xs font-bold text-amber-600">
                              {'⭐'.repeat(Math.min(3, log.starsEarned))}
                              <span className="text-slate-300">
                                {'☆'.repeat(Math.max(0, 3 - log.starsEarned))}
                              </span>
                            </p>
                          ) : (
                            <p className="text-[11px] font-extrabold text-slate-400">
                              0 sao · Chưa qua ải
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Settings */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6">
              <h3 className="text-xl font-black text-slate-800 mb-4">Cài đặt & Bảo vệ mắt</h3>
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Tên hiển thị của bé</label>
                  <input
                    type="text"
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Lớp mặc định</label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {([1, 2, 3, 4, 5] as Grade[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGrade(g)}
                        className={`py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                          grade === g
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {GRADE_LABELS[g].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Nhân vật đồng hành</label>
                  <div className="flex flex-wrap gap-1.5">
                    {AVATAR_CHOICES.map((emo) => (
                      <button
                        key={emo}
                        type="button"
                        onClick={() => setAvatar(emo)}
                        className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center border cursor-pointer ${
                          avatar === emo ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        {emo}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    Mục tiêu mỗi ngày: <span className="text-sky-700">{dailyGoal} bài học</span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    value={dailyGoal}
                    onChange={(e) => setDailyGoal(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                </div>

                {/* Eye care setting */}
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-sm font-extrabold text-emerald-900 flex items-center gap-1.5">
                      <Eye className="w-4 h-4 text-emerald-600" />
                      Nhắc nghỉ mắt (20-20-20)
                    </label>
                    <button
                      type="button"
                      onClick={onPreviewEyeBreak}
                      className="text-xs font-extrabold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Xem thử
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { val: 0, label: 'Tắt' },
                      { val: 15, label: '15 phút' },
                      { val: 20, label: '20 phút' },
                      { val: 30, label: '30 phút' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setEyeBreakMinutes(opt.val)}
                        className={`py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                          eyeBreakMinutes === opt.val
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-emerald-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {user.isDemo ? (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 space-y-1">
                    <p>🌟 Đang dùng tài khoản trải nghiệm chung (<strong>behocvui</strong> · PIN cố định: <strong>1234</strong>).</p>
                    <p className="font-semibold text-amber-800">
                      Để lưu sao riêng lâu dài, đặt mã PIN và mật khẩu riêng cho gia đình, bố mẹ chỉ cần bấm Đăng xuất ở góc trên rồi tạo tài khoản gia đình miễn phí nhé!
                    </p>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">
                        Email / SĐT khôi phục khi quên mật khẩu
                      </label>
                      <input
                        type="text"
                        value={recoveryContact}
                        onChange={(e) => setRecoveryContact(e.target.value)}
                        placeholder="Ví dụ: phuhuynh@gmail.com hoặc 0912345678"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">
                        Đổi mã PIN phụ huynh (4 chữ số, bỏ trống nếu giữ nguyên)
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                        placeholder="Ví dụ: 5678"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400"
                      />
                    </div>
                  </>
                )}

                {saveMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    {saveMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Save className="w-4 h-4" />
                  {savingProfile ? 'Đang lưu...' : 'Lưu cài đặt'}
                </button>
              </form>

              {!user.isDemo && (
                <form
                  onSubmit={handleChangePassword}
                  className="mt-5 pt-5 border-t border-slate-200/80 space-y-3"
                >
                  <p className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                    <Lock className="w-4 h-4 text-sky-600" />
                    Đổi mật khẩu tài khoản ({user.username})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Mật khẩu hiện tại"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mật khẩu mới (>= 4 ký tự)"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>
                  {pwdError && <p className="text-xs font-bold text-rose-600">{pwdError}</p>}
                  {pwdMsg && <p className="text-xs font-bold text-emerald-700">{pwdMsg}</p>}
                  <button
                    type="submit"
                    disabled={changingPwd}
                    className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs cursor-pointer disabled:opacity-50"
                  >
                    {changingPwd ? 'Đang cập nhật...' : 'Cập nhật mật khẩu mới'}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Parent Rewards Management */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Gift className="w-5 h-5 text-rose-500" />
              <div>
                <h3 className="text-lg font-black text-slate-800">Phiếu Quà đổi sao của Bố Mẹ</h3>
                <p className="text-xs font-semibold text-slate-500">
                  Bé tích sao từ bản đồ hành trình để đổi những phần thưởng thực tế bố mẹ đặt ở đây.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {rewards.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-2xl">{r.emoji}</span>
                    <div className="min-w-0">
                      <p className="font-extrabold text-slate-800 text-sm truncate">{r.title}</p>
                      <p className="text-xs font-bold text-amber-600">⭐ {r.starCost} sao</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteReward(r.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Xóa phiếu quà"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddReward} className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <select
                value={rewardEmoji}
                onChange={(e) => setRewardEmoji(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-lg"
              >
                {['🎁', '🍦', '🍽️', '📚', '🎡', '🎬', '🧸', '🚲'].map((em) => (
                  <option key={em} value={em}>
                    {em}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={rewardTitle}
                onChange={(e) => setRewardTitle(e.target.value)}
                placeholder="Thêm phần thưởng mới (VD: Đi công viên cuối tuần)"
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
              <input
                type="number"
                min={1}
                max={200}
                value={rewardCost}
                onChange={(e) => setRewardCost(Number(e.target.value))}
                className="w-24 px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-extrabold text-center"
                title="Số sao cần đổi"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Thêm quà
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
};
