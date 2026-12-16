import React, { useState } from 'react';
import { Award, Flame, Gift, Sparkles, Star, Target, Ticket, Trophy } from 'lucide-react';
import { LessonProgress, ParentReward, RewardRedemption, UserProfile } from '../types';
import { ConfettiBurst } from './ConfettiBurst';
import { playSuccessFanfare } from '../utils/sound';

interface AchievementsViewProps {
  user: UserProfile;
  progress: LessonProgress[];
  todayLessonsCompleted: number;
  rewards: ParentReward[];
  redemptions: RewardRedemption[];
  onEquipAccessory: (accessory: string) => Promise<void>;
  onRedeemReward: (rewardId: number) => Promise<void>;
  onOpenCertificate?: (title: string, subtitle: string, badgeText?: string) => void;
}

const ACCESSORIES = [
  { id: '', label: 'Mặc định', minStars: 0 },
  { id: '🎀', label: 'Nơ xinh', minStars: 3 },
  { id: '🕶️', label: 'Kính siêu ngầu', minStars: 6 },
  { id: '🎓', label: 'Mũ cử nhân', minStars: 10 },
  { id: '👑', label: 'Vương miện', minStars: 15 },
  { id: '✨', label: 'Hào quang sao', minStars: 20 },
];

function getRank(stars: number) {
  if (stars >= 40) return { title: 'Trạng Nguyên Nhí', emoji: '👑', next: null };
  if (stars >= 25) return { title: 'Ngôi Sao Sáng', emoji: '🌟', next: 40 };
  if (stars >= 15) return { title: 'Học Giả Nhí', emoji: '🎓', next: 25 };
  if (stars >= 5) return { title: 'Ong Chăm Chỉ', emoji: '🐝', next: 15 };
  return { title: 'Mầm Non Khám Phá', emoji: '🌱', next: 5 };
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  user,
  progress,
  todayLessonsCompleted,
  rewards,
  redemptions,
  onEquipAccessory,
  onRedeemReward,
  onOpenCertificate,
}) => {
  const [redeemMsg, setRedeemMsg] = useState('');
  const [burst, setBurst] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const passed = progress.filter((p) => p.stars >= 1);
  const mathDone = passed.filter((p) => p.subject === 'math').length;
  const vnDone = passed.filter((p) => p.subject === 'vietnamese').length;
  const enDone = passed.filter((p) => p.subject === 'english').length;
  const advDone = passed.filter((p) => p.level === 'advanced').length;
  const perfectDone = progress.filter((p) => p.stars === 3).length;

  const rank = getRank(user.totalStars);

  const badges = [
    { id: 'first', emoji: '🌱', title: 'Khởi đầu rực rỡ', desc: 'Hoàn thành bài học đầu tiên', unlocked: passed.length >= 1 },
    { id: 'streak3', emoji: '🔥', title: 'Chăm chỉ mỗi ngày', desc: 'Đạt chuỗi 3 ngày học liên tiếp', unlocked: user.streakDays >= 3 },
    { id: 'math', emoji: '🧮', title: 'Ngôi sao Toán học', desc: 'Hoàn thành ít nhất 2 bài Toán', unlocked: mathDone >= 2 },
    { id: 'vn', emoji: '📖', title: 'Cây bút Tiếng Việt', desc: 'Hoàn thành ít nhất 2 bài Tiếng Việt', unlocked: vnDone >= 2 },
    { id: 'en', emoji: '🌍', title: 'Nhà thám hiểm Tiếng Anh', desc: 'Hoàn thành ít nhất 2 bài Tiếng Anh', unlocked: enDone >= 2 },
    { id: 'adv', emoji: '🚀', title: 'Chinh phục Nâng cao', desc: 'Hoàn thành 1 bài Nâng cao & Tư duy', unlocked: advDone >= 1 },
    { id: 'perfect', emoji: '🏆', title: 'Điểm 10 hoàn hảo', desc: 'Đạt 3 sao ở ít nhất 3 bài học', unlocked: perfectDone >= 3 },
    { id: 'stars20', emoji: '⭐', title: 'Thợ săn Sao vàng', desc: 'Tích lũy từ 20 ngôi sao trở lên', unlocked: user.totalStars >= 20 },
  ];

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const goalPct = Math.min(100, Math.round((todayLessonsCompleted / Math.max(1, user.dailyGoal)) * 100));

  async function handleRedeem(r: ParentReward) {
    setRedeemMsg('');
    setBusyId(r.id);
    try {
      await onRedeemReward(r.id);
      setBurst(true);
      playSuccessFanfare();
      setRedeemMsg(`🎉 Đổi thành công phiếu "${r.emoji} ${r.title}"! Khoe ngay với bố mẹ nhé!`);
      window.setTimeout(() => setBurst(false), 2600);
    } catch (err) {
      setRedeemMsg(err instanceof Error ? err.message : 'Chưa đủ sao để đổi quà này.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6 animate-pop">
      <ConfettiBurst active={burst} />

      {/* Rank Banner */}
      <div className="bg-white rounded-3xl border border-amber-200/80 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
            {rank.emoji} Danh hiệu: {rank.title}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800">Thành tích của {user.childName}</h2>
          <p className="text-slate-500 font-semibold text-sm sm:text-base">
            {rank.next
              ? `Còn ${Math.max(0, rank.next - user.totalStars)} sao nữa là lên hạng tiếp theo!`
              : 'Bé đã đạt danh hiệu cao nhất — Trạng Nguyên Nhí!'}
          </p>
          {onOpenCertificate && (
            <div className="pt-1.5">
              <button
                type="button"
                onClick={() =>
                  onOpenCertificate(
                    `Danh Hiệu: ${rank.title}`,
                    `Hoàn thành xuất sắc ${passed.length} bài học, đạt chuỗi ${user.streakDays} ngày chăm chỉ và tích lũy ${user.totalStars} ngôi sao!`,
                    `${rank.emoji} ${rank.title.toUpperCase()}`
                  )
                }
                className="mc-btn mc-btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm cursor-pointer"
              >
                <Award className="w-4 h-4" /> Tải Giấy Khen của Bé
              </button>
            </div>
          )}
        </div>
        <img
          src="/images/celebration-trophy.jpg"
          alt="Cúp thành tích"
          className="w-20 h-20 rounded-2xl object-cover border border-amber-100 shadow-2xs shrink-0 self-start sm:self-center"
        />
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mb-3">
            <Star className="w-6 h-6 fill-amber-400" />
          </div>
          <p className="text-3xl font-black text-slate-800">{user.totalStars}</p>
          <p className="text-sm font-bold text-slate-500 mt-0.5">Sao hiện có</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
          <div className="w-11 h-11 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center mb-3">
            <Flame className="w-6 h-6 fill-orange-400" />
          </div>
          <p className="text-3xl font-black text-slate-800">{user.streakDays} ngày</p>
          <p className="text-sm font-bold text-slate-500 mt-0.5">Chuỗi ngày học</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
          <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3">
            <Trophy className="w-6 h-6" />
          </div>
          <p className="text-3xl font-black text-slate-800">{passed.length}</p>
          <p className="text-sm font-bold text-slate-500 mt-0.5">Bài đã hoàn thành</p>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <Target className="w-6 h-6" />
          </div>
          <p className="text-3xl font-black text-slate-800">
            {todayLessonsCompleted}/{user.dailyGoal}
          </p>
          <p className="text-sm font-bold text-slate-500 mt-0.5">Mục tiêu hôm nay ({goalPct}%)</p>
        </div>
      </div>

      {/* Parent Rewards Store (Phiếu quà của Bố Mẹ) */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Gift className="w-6 h-6 text-rose-500" />
            <div>
              <h3 className="text-xl font-black text-slate-800">Đổi Sao lấy Phiếu Quà của Bố Mẹ</h3>
              <p className="text-xs font-semibold text-slate-500">
                Bố mẹ có thể tự thêm hoặc sửa phần thưởng trong Góc Phụ huynh.
              </p>
            </div>
          </div>
          <span className="self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-black text-sm whitespace-nowrap shrink-0">
            ⭐ Đang có: {user.totalStars} sao
          </span>
        </div>

        {redeemMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold">
            {redeemMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {rewards.map((r) => {
            const canAfford = user.totalStars >= r.starCost;
            return (
              <div
                key={r.id}
                className="p-4 rounded-2xl border border-slate-200 bg-[#FAF8F5] flex flex-col justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="w-12 h-12 rounded-2xl bg-white border border-slate-200/80 text-2xl flex items-center justify-center shrink-0">
                    {r.emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="font-black text-slate-800 text-sm sm:text-base leading-snug">{r.title}</p>
                    <p className="text-xs font-extrabold text-amber-600 mt-0.5 whitespace-nowrap">
                      ⭐ Cần {r.starCost} sao
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canAfford || busyId === r.id}
                  onClick={() => handleRedeem(r)}
                  className={`w-full py-2.5 rounded-xl font-extrabold text-sm transition-colors cursor-pointer ${
                    canAfford
                      ? 'bg-rose-500 hover:bg-rose-600 text-white'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {busyId === r.id
                    ? 'Đang đổi...'
                    : canAfford
                    ? '🎟️ Đổi quà ngay'
                    : `Cần thêm ${r.starCost - user.totalStars} sao`}
                </button>
              </div>
            );
          })}
        </div>

        {redemptions.length > 0 && (
          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5" />
              Phiếu quà bé đã đổi gần đây
            </p>
            <div className="flex flex-wrap gap-2">
              {redemptions.slice(0, 5).map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold"
                >
                  {item.rewardEmoji} {item.rewardTitle}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Companion Accessory Closet */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-6 h-6 text-violet-500" />
          <div>
            <h3 className="text-xl font-black text-slate-800">Tủ phụ kiện cho Rồng Bim</h3>
            <p className="text-xs font-semibold text-slate-500">
              Đeo phụ kiện để Rồng Bim thật nổi bật trên Bản đồ Hành trình!
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {ACCESSORIES.map((acc) => {
            const unlocked = user.totalStars >= acc.minStars || acc.id === user.accessory;
            const equipped = user.accessory === acc.id;
            return (
              <button
                key={acc.label}
                type="button"
                disabled={!unlocked}
                onClick={() => onEquipAccessory(acc.id)}
                className={`p-3.5 rounded-2xl border-2 text-center transition-all ${
                  equipped
                    ? 'bg-violet-50 border-violet-500 ring-2 ring-violet-100 cursor-pointer'
                    : unlocked
                    ? 'bg-white border-slate-200 hover:border-violet-300 cursor-pointer'
                    : 'bg-slate-50 border-slate-200/70 opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="relative inline-flex w-11 h-11 rounded-xl border-2 border-[#facc15] bg-[#38BDF8] items-center justify-center mb-1.5 shadow-xs">
                  <img
                    src="/images/mc-bim-avatar.jpg"
                    alt="Rồng Bim"
                    className="w-full h-full object-cover rounded-lg"
                  />
                  {acc.id && <span className="absolute -top-2.5 -right-2 text-base drop-shadow-xs">{acc.id}</span>}
                </div>
                <p className="font-extrabold text-slate-800 text-xs">{acc.label}</p>
                <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                  {equipped ? '✓ Đang đeo' : unlocked ? 'Chạm để đeo' : `Mở ở ${acc.minStars}⭐`}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Badges */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <Award className="w-6 h-6 text-amber-500" />
            <h3 className="text-xl font-black text-slate-800">Bộ sưu tập Huy hiệu</h3>
          </div>
          <span className="px-3.5 py-1 rounded-full bg-amber-50 text-amber-800 font-extrabold text-sm">
            Đã mở {unlockedCount} / {badges.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`p-4 rounded-2xl border transition-all ${
                b.unlocked
                  ? 'bg-amber-50/40 border-amber-200'
                  : 'bg-slate-50 border-slate-200/70 opacity-60 grayscale'
              }`}
            >
              <div className="text-3xl mb-2">{b.emoji}</div>
              <p className="font-extrabold text-slate-800 text-base">{b.title}</p>
              <p className="text-xs font-semibold text-slate-500 mt-1">{b.desc}</p>
              <div className="mt-3">
                <span
                  className={`inline-block text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                    b.unlocked ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {b.unlocked ? '✓ Đã đạt được' : 'Chưa mở khóa'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
