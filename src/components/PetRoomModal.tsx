import React, { useState } from 'react';
import { Heart, Sparkles, Star, X } from 'lucide-react';
import { playCorrectSound, playSuccessFanfare } from '../utils/sound';
import { ConfettiBurst } from './ConfettiBurst';

interface PetRoomModalProps {
  open: boolean;
  childName: string;
  avatar: string;
  accessory: string;
  totalStars: number;
  onClose: () => void;
}

const PET_LINES = {
  feed: [
    'Măm măm ngon quá! Cảm ơn bạn nhỏ nhé! 🍎',
    'No căng bụng rồi! Tớ có thêm sức mạnh để học cùng cậu! 💪',
    'Bánh quy sao giòn rụm! Học thêm bài để kiếm thêm bánh nhé! 🍪',
  ],
  pet: [
    'Hi hi thích quá đi! Tớ quý cậu nhất luôn! 💕',
    'Cậu vừa thông minh vừa chăm chỉ! ✨',
    'Cùng nhau chinh phục thêm nhiều ngôi sao vàng nhé! 🌟',
  ],
  play: [
    'Sút vào gôn rồi! Hoan hô! ⚽🎉',
    'Chơi vui quá! Nghỉ một xíu rồi mình vào bắn bóng kiến thức nha! 🎈',
    'Cậu nhanh nhẹn thật đấy! 10 điểm luôn! 🏆',
  ],
};

export const PetRoomModal: React.FC<PetRoomModalProps> = ({
  open,
  childName,
  avatar,
  accessory,
  totalStars,
  onClose,
}) => {
  const [mood, setMood] = useState<'idle' | 'happy' | 'jump'>('idle');
  const [happiness, setHappiness] = useState(75);
  const [speech, setSpeech] = useState(`Chào ${childName}! Tớ rất vui được học cùng cậu hôm nay!`);
  const [floatingIcon, setFloatingIcon] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  if (!open) return null;

  const petLevel = Math.floor(totalStars / 5) + 1;
  const starsIntoLevel = totalStars % 5;
  const levelPct = Math.round((starsIntoLevel / 5) * 100);

  function triggerAction(type: 'feed' | 'pet' | 'play') {
    const pool = PET_LINES[type];
    const line = pool[Math.floor(Math.random() * pool.length)];
    setSpeech(line);
    setMood(type === 'play' ? 'jump' : 'happy');
    setFloatingIcon(type === 'feed' ? '🍎' : type === 'pet' ? '💕' : '⚽');

    const nextHappy = Math.min(100, happiness + 10);
    setHappiness(nextHappy);

    if (nextHappy === 100) {
      playSuccessFanfare();
      setCelebrate(true);
      window.setTimeout(() => setCelebrate(false), 2000);
    } else {
      playCorrectSound();
    }

    window.setTimeout(() => {
      setMood('idle');
      setFloatingIcon(null);
    }, 1000);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-pop">
      <ConfettiBurst active={celebrate} />

      <div className="w-full max-w-md bg-white rounded-[2.25rem] border-4 border-pink-200 shadow-2xl overflow-hidden relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-600 shadow-sm flex items-center justify-center cursor-pointer"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Cozy Pet Room Stage */}
        <div className="relative bg-gradient-to-b from-sky-200 via-pink-100 to-amber-100 px-6 pt-6 pb-8 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-white text-emerald-800 font-black text-xs shadow-xs mb-3">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Rồng Bim · Cấp {petLevel}
          </div>

          {/* Speech Bubble */}
          <div className="mx-auto max-w-xs bg-white/95 rounded-2xl px-4 py-2.5 shadow-sm border border-pink-100 text-xs sm:text-sm font-extrabold text-slate-700 mb-5">
            {speech}
          </div>

          {/* Animated Pet Character */}
          <div className="relative inline-flex items-center justify-center">
            {floatingIcon && (
              <span className="pointer-events-none absolute -top-8 text-3xl animate-score-fly">
                {floatingIcon}
              </span>
            )}
            <div
              className={`relative w-32 h-32 rounded-3xl bg-[#38BDF8] border-4 border-[#facc15] shadow-xl flex items-center justify-center transition-transform ${
                mood === 'jump'
                  ? '-translate-y-4 scale-110 duration-200'
                  : mood === 'happy'
                  ? 'scale-110 rotate-6 duration-200'
                  : 'animate-float'
              }`}
              style={{ boxShadow: '0 0 0 3px #3c210b, 0 12px 20px rgba(0,0,0,0.28)' }}
            >
              <img
                src="/images/mc-bim-avatar.jpg"
                alt="Rồng Bim"
                className="w-full h-full object-cover rounded-[1.2rem]"
              />
              {accessory && (
                <span className="absolute -top-3.5 -right-2 text-3xl drop-shadow-sm">{accessory}</span>
              )}
            </div>
          </div>

          {/* Pet Stats Bars */}
          <div className="mt-5 grid grid-cols-2 gap-3 text-left">
            <div className="bg-white/90 rounded-2xl p-2.5 border border-white">
              <div className="flex items-center justify-between text-[11px] font-black text-rose-600 mb-1">
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 fill-rose-500" />
                  Vui vẻ
                </span>
                <span>{happiness}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-rose-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${happiness}%` }}
                />
              </div>
            </div>

            <div className="bg-white/90 rounded-2xl p-2.5 border border-white">
              <div className="flex items-center justify-between text-[11px] font-black text-amber-700 mb-1">
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  Lên cấp {petLevel + 1}
                </span>
                <span>{starsIntoLevel}/5⭐</span>
              </div>
              <div className="w-full h-2 rounded-full bg-amber-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${Math.max(10, levelPct)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 3 Playful Care Buttons */}
        <div className="p-5 bg-white space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => triggerAction('feed')}
              className="btn-3d py-3 px-2 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 border-orange-700 text-white font-black text-xs flex flex-col items-center gap-1 cursor-pointer"
            >
              <span className="text-2xl">🍎</span>
              <span>Cho ăn</span>
            </button>

            <button
              type="button"
              onClick={() => triggerAction('pet')}
              className="btn-3d py-3 px-2 rounded-2xl bg-gradient-to-b from-pink-400 to-rose-500 border-rose-700 text-white font-black text-xs flex flex-col items-center gap-1 cursor-pointer"
            >
              <span className="text-2xl">💕</span>
              <span>Vuốt ve</span>
            </button>

            <button
              type="button"
              onClick={() => triggerAction('play')}
              className="btn-3d py-3 px-2 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-500 border-blue-700 text-white font-black text-xs flex flex-col items-center gap-1 cursor-pointer"
            >
              <span className="text-2xl">⚽</span>
              <span>Chơi bóng</span>
            </button>
          </div>

          <p className="text-center text-[11px] font-bold text-slate-400">
            Mỗi 5 sao vàng bé học được sẽ giúp Rồng Bim lên thêm 1 cấp!
          </p>
        </div>
      </div>
    </div>
  );
};
