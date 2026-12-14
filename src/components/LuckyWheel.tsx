import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { playClickSound, playSuccessFanfare } from '../utils/sound';

const PRIZES = [
  { emoji: '🍪', label: 'Bánh quy Sao cho Thú cưng!' },
  { emoji: '🎖️', label: 'Huy hiệu Siêu Tốc Độ!' },
  { emoji: '🌟', label: 'Lời khen: Thiên tài nhí!' },
  { emoji: '🎈', label: 'Vé chơi Bắn Bóng vui vẻ!' },
  { emoji: '👑', label: 'Danh hiệu Chăm Chỉ hôm nay!' },
  { emoji: '🚀', label: 'Tăng tốc năng lượng học tập!' },
];

export const LuckyWheel: React.FC = () => {
  const [spinning, setSpinning] = useState(false);
  const [spun, setSpun] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [prize, setPrize] = useState<(typeof PRIZES)[number] | null>(null);

  function spin() {
    if (spinning || spun) return;
    playClickSound();
    setSpinning(true);
    const chosenIdx = Math.floor(Math.random() * PRIZES.length);
    const extraTurns = 4 * 360;
    const sliceDeg = 360 / PRIZES.length;
    const targetDeg = extraTurns + (360 - chosenIdx * sliceDeg) + 15;
    setRotation(targetDeg);

    window.setTimeout(() => {
      setSpinning(false);
      setSpun(true);
      setPrize(PRIZES[chosenIdx]);
      playSuccessFanfare();
    }, 2100);
  }

  return (
    <div className="p-4 rounded-3xl bg-gradient-to-br from-pink-50 via-amber-50 to-sky-50 border-2 border-amber-200 space-y-3">
      <div className="flex items-center justify-center gap-1.5 text-amber-800 font-black text-sm">
        <Sparkles className="w-4 h-4 text-amber-500" />
        <span>Vòng Quay May Mắn thưởng cho bé!</span>
      </div>

      {!prize ? (
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            {/* Pointer arrow */}
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 text-rose-500 text-lg leading-none">
              ▼
            </div>
            <div
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning ? 'transform 2.1s cubic-bezier(0.17, 0.67, 0.12, 0.99)' : 'none',
              }}
              className="w-28 h-28 rounded-full border-4 border-white shadow-lg bg-[conic-gradient(#F472B6_0_60deg,#38BDF8_60deg_120deg,#FBBF24_120deg_180deg,#34D399_180deg_240deg,#A78BFA_240deg_300deg,#FB923C_300deg_360deg)] flex items-center justify-center"
            >
              <div className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-xl">
                🎡
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={spin}
            className="pill-glossy btn-shine px-6 py-2.5 rounded-full bg-gradient-to-b from-amber-400 to-orange-500 border-2 border-white text-white font-black text-sm cursor-pointer"
          >
            {spinning ? 'Đang quay...' : '🎡 Quay thưởng ngay!'}
          </button>
        </div>
      ) : (
        <div className="py-2 animate-pop space-y-1">
          <div className="text-4xl">{prize.emoji}</div>
          <p className="font-black text-base text-rose-700">{prize.label}</p>
        </div>
      )}
    </div>
  );
};
