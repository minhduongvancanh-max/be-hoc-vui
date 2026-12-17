import React, { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { api, saveToken } from '../api';
import { AVATAR_CHOICES, GRADE_LABELS } from '../data/subjectMeta';
import { Grade, UserProfile } from '../types';

interface AuthScreenProps {
  onSuccess: (user: UserProfile, pickedGrade?: Grade) => void;
}

const GRADE_PORTALS: {
  grade: Grade;
  emoji: string;
  tagline: string;
  colorClass: string;
}[] = [
  { grade: 1, emoji: '🌱', tagline: '300 ải · Khởi đầu', colorClass: 'mc-btn-emerald' },
  { grade: 2, emoji: '🌲', tagline: '300 ải · Khám phá', colorClass: 'mc-btn-diamond' },
  { grade: 3, emoji: '⛏️', tagline: '300 ải · Chinh phục', colorClass: 'mc-btn-gold' },
  { grade: 4, emoji: '💎', tagline: '300 ải · Bứt phá', colorClass: 'mc-btn-diamond' },
  { grade: 5, emoji: '🐉', tagline: '300 ải · Trạng Nguyên', colorClass: 'mc-btn-gold' },
];

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [childName, setChildName] = useState('');
  const [grade, setGrade] = useState<Grade>(1);
  const [avatar, setAvatar] = useState('🐼');
  const [parentPin, setParentPin] = useState('1234');
  const [recoveryContact, setRecoveryContact] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ username, password });
        saveToken(res.token);
        onSuccess(res.user);
      } else if (mode === 'register') {
        const res = await api.register({
          username,
          password,
          childName,
          grade,
          avatar,
          parentPin: /^\d{4}$/.test(parentPin.trim()) ? parentPin.trim() : '1234',
          recoveryContact: recoveryContact.trim(),
        });
        saveToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await api.resetPassword({
          username,
          parentPin: parentPin.trim(),
          recoveryContact: recoveryContact.trim(),
          newPassword: password,
        });
        saveToken(res.token);
        onSuccess(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickPlay(pickedGrade: Grade) {
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ username: 'behocvui', password: '123456' });
      saveToken(res.token);
      onSuccess(res.user, pickedGrade);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể vào chơi nhanh.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mc-shell h-dvh max-h-dvh w-full overflow-hidden flex items-center justify-center sm:p-4">
      {/* Mobile / Tablet Portrait Minecraft Voxel Splash Frame (Candy Crush Saga layout × Minecraft 3D) */}
      <div className="mc-frame relative w-full h-full sm:h-full sm:max-w-[460px] md:max-w-[520px] sm:max-h-[860px] sm:rounded-[2rem] sm:border-[6px] overflow-hidden flex flex-col justify-between bg-[#38BDF8]">
        {/* Full-bleed 3D Minecraft Voxel World Background */}
        <img
          src="/images/mc-map-grass.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(56,189,248,0.62) 0%, rgba(56,189,248,0.18) 38%, rgba(20,38,14,0.15) 75%, rgba(20,38,14,0.48) 100%)',
          }}
        />

        {/* Hanging Wooden/Stone 3D Game Sign (like Reference #1) */}
        <div className="relative z-10 flex flex-col items-center pt-0">
          {/* Hanging wooden chains */}
          <div className="flex gap-28">
            <div className="w-2 h-8 bg-[#5c3614] border-x border-[#2b1706]" />
            <div className="w-2 h-8 bg-[#5c3614] border-x border-[#2b1706]" />
          </div>

          <div className="relative animate-float flex items-center justify-center">
            <div
              className="relative px-7 py-3.5 rounded-xl border-4 border-[#3c210b] shadow-2xl text-center"
              style={{
                background: 'linear-gradient(180deg, #b87e48 0%, #8c5829 60%, #6d411b 100%)',
                boxShadow: 'inset 0 3px 0 rgba(255,232,189,0.5), 0 6px 0 #3c210b, 0 14px 24px rgba(0,0,0,0.4)',
              }}
            >
              <h1
                className="text-4xl sm:text-5xl font-black tracking-tight leading-none text-[#FEF08A]"
                style={{ textShadow: '0 4px 0 #3c210b, 2px 2px 0 #3c210b' }}
              >
                Bé Học Vui
              </h1>

              {/* Side vertical tag like Candy Crush SAGA */}
              <div className="absolute -right-6 -top-3 rotate-6 bg-[#fff9eb] border-[3px] border-[#3c210b] rounded-lg px-2 py-1.5 shadow-md">
                <p className="text-[10px] font-black text-[#b91c1c] leading-tight tracking-widest">
                  LỚP
                  <br />
                  1–5
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 px-4 py-1.5 rounded-lg bg-[#fff9eb]/95 border-[3px] border-[#4a2c12] shadow-md">
            <p className="text-xs font-black text-[#3c210b]">
              ⛏️ Toán · Tiếng Việt · Tiếng Anh · Thế Giới Khối Voxel
            </p>
          </div>
        </div>

        {/* Center Voxel Bim Dragon Emblem */}
        <div className="relative z-10 flex justify-center my-1">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-[4px] border-[#4a2c12] shadow-2xl animate-float bg-[#38BDF8]"
               style={{ boxShadow: '0 0 0 3px #facc15, 0 10px 20px rgba(0,0,0,0.4)' }}>
            <img
              src="/images/mc-bim-avatar.jpg"
              alt="Rồng Bim Voxel"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Bottom 5 Grade Portals (Chọn Lớp 1-5 ngay đầu trang) */}
        <div className="relative z-10 px-4 pb-5 pt-1 space-y-2.5">
          {error && !showAuthModal && (
            <div className="p-2.5 rounded-xl bg-rose-600 border-2 border-rose-900 text-white text-xs font-bold text-center shadow-md">
              {error}
            </div>
          )}

          <div className="rounded-2xl bg-[#3c210b]/85 border-[3px] border-[#8c5829] p-3 shadow-xl backdrop-blur-xs">
            <p className="text-center text-xs font-black uppercase tracking-wider text-[#FEF08A] mb-2">
              🚪 Chọn cổng lớp của bé (300 ải / lớp)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {GRADE_PORTALS.map((portal, idx) => (
                <button
                  key={portal.grade}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickPlay(portal.grade)}
                  className={`mc-btn ${portal.colorClass} ${
                    idx === 4 ? 'col-span-2' : ''
                  } py-2.5 px-3 text-left flex items-center justify-between gap-2 cursor-pointer`}
                >
                  <span className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xl leading-none">{portal.emoji}</span>
                    <span className="text-sm sm:text-base font-black leading-tight whitespace-nowrap">Lớp {portal.grade}</span>
                  </span>
                  <span className="text-[10px] font-extrabold opacity-90">{portal.tagline}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setError('');
              setShowAuthModal(true);
            }}
            className="mc-btn mc-btn-wood w-full py-2.5 text-sm tracking-wide cursor-pointer"
          >
            🔑 Lấy lại tiến trình / Đăng nhập tài khoản riêng
          </button>

          <p className="text-center text-[11px] font-extrabold text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.75)]">
            100 ải Toán · 100 ải Tiếng Việt · 100 ải Tiếng Anh · PIN Phụ huynh: 1234
          </p>
        </div>

        {/* Slide-up Auth Modal */}
        {showAuthModal && (
          <div className="absolute inset-0 z-30 bg-slate-900/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-5 animate-pop">
            <div className="w-full bg-white rounded-[2rem] border-4 border-pink-200 shadow-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto relative">
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex bg-slate-100 p-1 rounded-2xl mb-4 mr-10">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-black cursor-pointer ${
                    mode === 'login' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-black cursor-pointer ${
                    mode === 'register' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Tạo tài khoản
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setParentPin('');
                    setPassword('');
                    setError('');
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-black cursor-pointer ${
                    mode === 'reset' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Quên MK
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-600 mb-1">Tên của bé</label>
                      <input
                        type="text"
                        required
                        value={childName}
                        onChange={(e) => setChildName(e.target.value)}
                        placeholder="Ví dụ: Bé Minh Anh"
                        className="w-full px-4 py-2.5 rounded-2xl border-2 border-slate-200 focus:border-sky-400 focus:outline-none text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-600 mb-1">Chọn lớp</label>
                      <div className="grid grid-cols-5 gap-1.5">
                        {([1, 2, 3, 4, 5] as Grade[]).map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setGrade(g)}
                            className={`py-2 rounded-xl font-black text-xs border-2 cursor-pointer ${
                              grade === g
                                ? 'bg-sky-500 text-white border-sky-600'
                                : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            {GRADE_LABELS[g].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold text-slate-600 mb-1">Bạn đồng hành</label>
                      <div className="flex flex-wrap gap-1.5">
                        {AVATAR_CHOICES.map((emo) => (
                          <button
                            key={emo}
                            type="button"
                            onClick={() => setAvatar(emo)}
                            className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center border-2 cursor-pointer ${
                              avatar === emo ? 'bg-pink-50 border-pink-400 scale-105' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            {emo}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-extrabold text-slate-600 mb-1">Tên đăng nhập</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Ví dụ: minhanh2026"
                    className="w-full px-4 py-2.5 rounded-2xl border-2 border-slate-200 focus:border-sky-400 focus:outline-none text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-600 mb-1">
                    {mode === 'reset' ? 'Mật khẩu mới muốn đặt' : 'Mật khẩu'}
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ít nhất 4 ký tự"
                    className="w-full px-4 py-2.5 rounded-2xl border-2 border-slate-200 focus:border-sky-400 focus:outline-none text-sm font-bold"
                  />
                </div>

                {mode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-600 mb-1">
                        PIN Phụ huynh (4 số)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={parentPin}
                        onChange={(e) => setParentPin(e.target.value.replace(/\D/g, ''))}
                        placeholder="1234"
                        className="w-full px-3.5 py-2 rounded-2xl border-2 border-slate-200 focus:border-sky-400 focus:outline-none text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-600 mb-1">
                        Email / SĐT khôi phục (tùy chọn)
                      </label>
                      <input
                        type="text"
                        value={recoveryContact}
                        onChange={(e) => setRecoveryContact(e.target.value)}
                        placeholder="VD: 0912345678"
                        className="w-full px-3.5 py-2 rounded-2xl border-2 border-slate-200 focus:border-sky-400 focus:outline-none text-sm font-bold"
                      />
                    </div>
                  </div>
                )}

                {mode === 'reset' && (
                  <div className="space-y-2.5 rounded-2xl bg-amber-50/70 border border-amber-200 p-3">
                    <p className="text-[11px] font-bold text-amber-900">
                      Nhập mã PIN Phụ huynh 4 số (và Email/SĐT khôi phục nếu đã đăng ký) để đặt lại mật khẩu mới.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-extrabold text-slate-600 mb-1">
                          Mã PIN Phụ huynh (4 số)
                        </label>
                        <input
                          type="password"
                          required
                          inputMode="numeric"
                          maxLength={4}
                          value={parentPin}
                          onChange={(e) => setParentPin(e.target.value.replace(/\D/g, ''))}
                          placeholder="••••"
                          className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-200 bg-white focus:border-sky-400 focus:outline-none text-sm font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-extrabold text-slate-600 mb-1">
                          Email / SĐT (nếu có đặt)
                        </label>
                        <input
                          type="text"
                          value={recoveryContact}
                          onChange={(e) => setRecoveryContact(e.target.value)}
                          placeholder="Bỏ trống nếu chưa đặt"
                          className="w-full px-3.5 py-2 rounded-xl border-2 border-slate-200 bg-white focus:border-sky-400 focus:outline-none text-sm font-bold"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="pill-glossy w-full py-3.5 rounded-full bg-gradient-to-b from-[#FF4DA6] to-[#E11D74] text-white font-black text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading
                    ? 'Đang xử lý...'
                    : mode === 'login'
                    ? 'Đăng nhập ngay'
                    : mode === 'register'
                    ? 'Tạo & Vào chơi'
                    : 'Đặt lại mật khẩu & Vào học'}
                  <ArrowRight className="w-5 h-5" />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
