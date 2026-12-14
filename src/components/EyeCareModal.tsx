import React, { useEffect, useState } from 'react';
import { Eye, Sparkles } from 'lucide-react';

interface EyeCareModalProps {
  open: boolean;
  childName: string;
  onClose: () => void;
}

export const EyeCareModal: React.FC<EyeCareModalProps> = ({ open, childName, onClose }) => {
  const [secondsLeft, setSecondsLeft] = useState(20);

  useEffect(() => {
    if (!open) return;
    setSecondsLeft(20);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-pop">
      <div className="w-full max-w-md bg-white rounded-3xl border border-emerald-200 shadow-xl p-6 text-center space-y-4">
        <div className="rounded-2xl overflow-hidden border border-emerald-100 shadow-2xs">
          <img
            src="/images/eye-care.jpg"
            alt="Cửa sổ nhìn ra đồi xanh thư giãn mắt"
            className="w-full aspect-[16/9] object-cover"
          />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
            <Sparkles className="w-3.5 h-3.5" />
            Quy tắc bảo vệ mắt 20–20–20
          </span>
          <h3 className="text-2xl font-black text-slate-800">
            {childName} ơi, nghỉ mắt 20 giây nhé!
          </h3>
          <p className="text-sm sm:text-base font-semibold text-slate-600 leading-relaxed">
            Bé hãy nhìn ra cửa sổ hoặc một vật ở xa khoảng 6 mét, chớp mắt nhẹ vài lần và vươn vai thật thoải mái nhé!
          </p>
        </div>

        <div className="py-4 rounded-2xl bg-emerald-50/70 border border-emerald-100">
          {secondsLeft > 0 ? (
            <>
              <p className="text-4xl font-black text-emerald-700">{secondsLeft}s</p>
              <p className="text-xs font-bold text-emerald-600 mt-1">Đang thư giãn đôi mắt sáng khỏe...</p>
            </>
          ) : (
            <p className="text-lg font-black text-emerald-700">✨ Đôi mắt đã khỏe rồi! Học tiếp nào!</p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className={`w-full py-3.5 rounded-2xl font-extrabold text-base transition-colors cursor-pointer ${
            secondsLeft === 0
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
          }`}
        >
          {secondsLeft === 0 ? 'Tiếp tục học bài' : 'Bỏ qua & Học tiếp ngay'}
        </button>
      </div>
    </div>
  );
};
