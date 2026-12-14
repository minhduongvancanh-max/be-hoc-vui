import React from 'react';
import { ArrowRight, Flame, Sparkles, X } from 'lucide-react';
import { CarryDifficulty } from '../types';

interface CarryMathModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (difficulty: CarryDifficulty) => void;
}

export const CarryMathModal: React.FC<CarryMathModalProps> = ({ open, onClose, onSelect }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-pop">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-7 space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
          aria-label="Đóng"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1.5 pr-8">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-extrabold">
            <Sparkles className="w-3.5 h-3.5" />
            Luyện Nâng cao Cộng Trừ Có Nhớ
          </span>
          <h3 className="text-2xl font-black text-slate-800">
            Bé muốn chọn mức độ nào?
          </h3>
          <p className="text-sm font-semibold text-slate-500">
            Mỗi lần bắt đầu sẽ tạo 6 bài toán cộng trừ có nhớ hoàn toàn mới kèm hướng dẫn từng bước.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* EASY */}
          <button
            type="button"
            onClick={() => onSelect('easy')}
            className="text-left p-5 rounded-3xl border-2 border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 hover:border-emerald-400 transition-all cursor-pointer flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold">
                🟢 Mức Dễ
              </div>
              <h4 className="text-lg font-black text-slate-800">Phạm vi 100</h4>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed">
                Cộng có nhớ 1 & trừ mượn 1 chục với số có 2 chữ số (VD: 47 + 38, 63 − 27).
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-emerald-700 font-extrabold text-sm">
              Bắt đầu mức Dễ
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>

          {/* HARD */}
          <button
            type="button"
            onClick={() => onSelect('hard')}
            className="text-left p-5 rounded-3xl border-2 border-orange-200 bg-orange-50/60 hover:bg-orange-50 hover:border-orange-400 transition-all cursor-pointer flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-600 text-white text-xs font-extrabold">
                <Flame className="w-3.5 h-3.5" />
                Mức Khó
              </div>
              <h4 className="text-lg font-black text-slate-800">Phạm vi 1.000 & Nâng cao</h4>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed">
                Cộng trừ 3 chữ số nhớ 2 lần, trừ có số 0 ở giữa, tìm ô trống □ và tính 2 bước.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-orange-700 font-extrabold text-sm">
              Thử thách mức Khó
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
