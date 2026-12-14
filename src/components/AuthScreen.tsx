import React, { useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { api, saveToken } from '../api';
import { AVATAR_CHOICES, GRADE_LABELS } from '../data/curriculum';
import { Grade, UserProfile } from '../types';

interface AuthScreenProps {
  onSuccess: (user: UserProfile) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [childName, setChildName] = useState('');
  const [grade, setGrade] = useState<Grade>(1);
  const [avatar, setAvatar] = useState('🐼');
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
      } else {
        const res = await api.register({
          username,
          password,
          childName,
          grade,
          avatar,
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

  async function handleQuickPlay() {
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ username: 'behocvui', password: '123456' });
      saveToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể vào chơi nhanh.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-300 via-sky-200 to-emerald-200 flex items-center justify-center sm:p-4">
      {/* Mobile / Tablet Portrait Game Splash Frame */}
      <div className="relative w-full sm:max-w-[460px] md:max-w-[520px] min-h-screen sm:min-h-[820px] sm:rounded-[2.75rem] sm:border-[6px] sm:border-white shadow-2xl overflow-hidden flex flex-col justify-between bg-sky-300">
        {/* Scenic 3D Background */}
        <div
          className="absolute inset-0 bg-cover bg-center scale-105"
          style={{ backgroundImage: 'url(/images/map-math.jpg)' }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-sky-400/55 via-transparent to-emerald-900/30" />

        {/* Animated Clouds */}
        <div className="pointer-events-none absolute top-14 left-5 text-4xl opacity-80 animate-cloud select-none">
          ☁️
        </div>
        <div className="pointer-events-none absolute top-28 right-6 text-3xl opacity-75 animate-cloud-slow select-none">
          ☁️
        </div>

        {/* Hanging 3D Candy-style Logo */}
        <div className="relative z-10 flex flex-col items-center pt-0">
          {/* Hanging cord */}
          <div className="w-1.5 h-12 bg-white/95 shadow-xs" />

          <div className="relative animate-float flex items-center justify-center">
            <div className="relative px-7 py-4 rounded-[2rem] bg-white/95 border-4 border-amber-300 shadow-xl text-center">
              <h1 className="logo-3d text-4xl sm:text-5xl font-black tracking-tight leading-none">
                Bé Học
              </h1>
              <h1 className="logo-3d text-4xl sm:text-5xl font-black tracking-tight leading-none mt-1">
                Vui
              </h1>

              {/* Side vertical tag like Candy Crush SAGA */}
              <div className="absolute -right-6 -top-2 rotate-6 bg-white border-2 border-rose-500 rounded-xl px-2 py-2 shadow-md">
                <p className="text-[10px] font-black text-rose-600 leading-tight tracking-widest">
                  LỚP
                  <br />
                  1–5
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 px-4 py-1.5 rounded-full bg-white/85 backdrop-blur-sm border border-white shadow-sm">
            <p className="text-xs font-black text-sky-800">
              🌟 Toán · Tiếng Việt · Tiếng Anh · Chuẩn Bộ GD&ĐT
            </p>
          </div>
        </div>

        {/* Center Glossy 3D App Logo */}
        <div className="relative z-10 flex justify-center my-4">
          <div className="w-44 h-44 sm:w-48 sm:h-48 rounded-[2.5rem] overflow-hidden border-[5px] border-white shadow-2xl animate-float bg-sky-200">
            <img
              src="/images/app-logo.jpg"
              alt="Logo Bé Học Vui"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Bottom Big Glossy Candy Buttons */}
        <div className="relative z-10 px-6 pb-10 pt-4 space-y-3.5">
          {error && !showAuthModal && (
            <div className="p-3 rounded-2xl bg-rose-500 text-white text-xs font-bold text-center shadow-md">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleQuickPlay}
            className="pill-glossy btn-shine w-full py-4 rounded-full bg-gradient-to-b from-[#FF4DA6] to-[#E11D74] border-2 border-white/80 text-white font-black text-2xl tracking-wide cursor-pointer"
          >
            {loading ? 'Đang vào...' : 'Chơi'}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setError('');
              setShowAuthModal(true);
            }}
            className="pill-glossy w-full py-3.5 rounded-full bg-gradient-to-b from-[#38BDF8] to-[#0284C7] border-2 border-white/80 text-white font-black text-base tracking-wide cursor-pointer"
          >
            Đăng nhập / Tạo tài khoản bé
          </button>

          <p className="text-center text-[11px] font-extrabold text-white drop-shadow-xs">
            Tài khoản mẫu có sẵn 2 bé · PIN Phụ huynh: 1234
          </p>
        </div>

        {/* Slide-up Auth Modal */}
        {showAuthModal && (
          <div className="absolute inset-0 z-30 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-5 animate-pop">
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
                  <label className="block text-xs font-extrabold text-slate-600 mb-1">Mật khẩu</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ít nhất 4 ký tự"
                    className="w-full px-4 py-2.5 rounded-2xl border-2 border-slate-200 focus:border-sky-400 focus:outline-none text-sm font-bold"
                  />
                </div>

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
                  {loading ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập ngay' : 'Tạo & Vào chơi'}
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
