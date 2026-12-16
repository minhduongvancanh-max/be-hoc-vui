import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import {
  canTriggerNativeInstall,
  isIosDevice,
  isRunningStandalone,
  subscribePwaState,
  triggerNativeInstall,
} from '../utils/pwa';

interface PwaInstallModalProps {
  open: boolean;
  onClose: () => void;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({ open, onClose }) => {
  const [, setTick] = useState(0);
  const [installMsg, setInstallMsg] = useState('');

  useEffect(() => {
    return subscribePwaState(() => setTick((t) => t + 1));
  }, []);

  if (!open) return null;

  const standalone = isRunningStandalone();
  const ios = isIosDevice();
  const hasNative = canTriggerNativeInstall();

  async function handleOneTapInstall() {
    const res = await triggerNativeInstall();
    if (res === 'accepted') {
      setInstallMsg('🎉 Đã cài đặt Bé Học Vui ra màn hình chính thành công!');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border-4 border-amber-400 shadow-2xl p-5 sm:p-6 space-y-4 animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/images/pwa-icon-192.png"
              alt="Bé Học Vui"
              className="w-12 h-12 rounded-2xl border-2 border-amber-400 shadow-xs shrink-0"
            />
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-800">
                Cài App Bé Học Vui
              </h3>
              <p className="text-xs font-bold text-slate-500">
                Chạy tràn viền full màn hình trên iPad, Điện thoại &amp; PC
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {standalone ? (
          <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-900 flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-sm font-bold">
              Tuyệt vời! Bé Học Vui đã được cài đặt và đang chạy ở chế độ App toàn màn hình.
            </p>
          </div>
        ) : hasNative ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs sm:text-sm font-bold text-sky-950">
              ✨ Thiết bị của bạn hỗ trợ <strong>Cài đặt 1 chạm</strong>! Sau khi cài, icon Rồng Bim sẽ hiện ngay ngoài màn hình chính như app tải từ cửa hàng.
            </div>
            <button
              type="button"
              onClick={handleOneTapInstall}
              className="mc-btn mc-btn-emerald w-full py-3.5 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Cài đặt ngay ra màn hình chính
            </button>
          </div>
        ) : ios ? (
          <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 space-y-2.5 text-xs sm:text-sm font-bold text-slate-800">
            <p className="font-black text-amber-900 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4" /> Cách cài lên iPad / iPhone (Safari):
            </p>
            <p>
              <strong>Bước 1:</strong> Bấm nút <strong>Chia sẻ</strong>{' '}
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-slate-200">
                <Share className="w-3.5 h-3.5 text-sky-600" />
              </span>{' '}
              ở thanh trình duyệt Safari.
            </p>
            <p>
              <strong>Bước 2:</strong> Chọn <strong>“Thêm vào MH chính” (Add to Home Screen ➕)</strong> rồi bấm <strong>Thêm</strong>.
            </p>
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2">
              💡 Mở từ icon ngoài màn hình chính sẽ ẩn toàn bộ thanh địa chỉ, giúp bé tập trung học tràn viền cực đẹp!
            </p>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-sky-50 border-2 border-sky-200 space-y-2 text-xs sm:text-sm font-bold text-slate-800">
            <p className="font-black text-sky-900">📲 Cách cài ra màn hình chính (Android / Máy tính):</p>
            <p>
              • <strong>Trên điện thoại Android (Chrome):</strong> Bấm biểu tượng menu <strong>⋮</strong> ở góc phải trên → chọn <strong>“Cài đặt ứng dụng”</strong> hoặc <strong>“Thêm vào màn hình chính”</strong>.
            </p>
            <p>
              • <strong>Trên Máy tính (Chrome / Edge):</strong> Bấm biểu tượng <strong>⊕ Cài đặt</strong> nằm ở cuối thanh địa chỉ web phía trên.
            </p>
          </div>
        )}

        {installMsg && (
          <p className="text-xs sm:text-sm font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            {installMsg}
          </p>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs sm:text-sm cursor-pointer"
        >
          Đã hiểu · Đóng
        </button>
      </div>
    </div>
  );
};
