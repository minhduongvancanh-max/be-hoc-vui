import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Bé Học Vui UI ErrorBoundary:', error);
  }

  private handleHardReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(
          names.filter((n) => n.startsWith('behocvui-')).map((n) => caches.delete(n))
        );
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-dvh bg-[#1f2e1d] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl bg-[#fff9eb] border-4 border-[#4a2c12] shadow-2xl p-6 text-center space-y-4">
          <div className="text-5xl">🐉</div>
          <h1 className="text-xl sm:text-2xl font-black text-[#3c210b]">
            Ứng dụng vừa có bản cập nhật mới!
          </h1>
          <p className="text-sm font-bold text-slate-600 leading-relaxed">
            Bấm nút bên dưới để tải lại phiên bản mới nhất của Bé Học Vui. Toàn bộ sao và tiến độ học của bé vẫn được giữ nguyên an toàn.
          </p>
          <button
            type="button"
            onClick={() => void this.handleHardReload()}
            className="mc-btn mc-btn-emerald w-full py-3.5 px-6 text-base font-black cursor-pointer"
          >
            🔄 Tải lại ứng dụng ngay
          </button>
        </div>
      </div>
    );
  }
}
