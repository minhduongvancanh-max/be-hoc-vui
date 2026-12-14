import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, X } from 'lucide-react';

interface ScratchpadModalProps {
  open: boolean;
  promptText: string;
  onClose: () => void;
}

const PEN_COLORS = [
  { color: '#1E293B', label: 'Mực đen' },
  { color: '#E11D48', label: 'Mực đỏ (nhớ 1)' },
  { color: '#0284C7', label: 'Mực xanh' },
];

export const ScratchpadModal: React.FC<ScratchpadModalProps> = ({ open, promptText, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const [penColor, setPenColor] = useState('#1E293B');

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(240, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, [open]);

  if (!open) return null;

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPosRef.current = getPoint(e);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !canvasRef.current || !lastPosRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPosRef.current = pt;
  }

  function handlePointerUp() {
    drawingRef.current = false;
    lastPosRef.current = null;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-pop">
      <div className="w-full max-w-xl bg-white rounded-[2rem] border-4 border-sky-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 bg-sky-50 border-b border-sky-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PenTool className="w-5 h-5 text-sky-600" />
            <span className="font-black text-slate-800 text-sm sm:text-base">
              Bảng Nháp của Bé (viết bằng tay / chuột)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
            aria-label="Đóng bảng nháp"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Prompt reminder */}
        <div className="px-4 py-2 bg-amber-50/70 border-b border-amber-100 text-xs sm:text-sm font-bold text-slate-700 line-clamp-2">
          📌 Đề: {promptText}
        </div>

        {/* Drawing Grid Paper */}
        <div
          className="relative w-full h-[300px] sm:h-[340px] bg-[#FFFDF7]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.18) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-full touch-none cursor-crosshair block"
          />
        </div>

        {/* Bottom Pen Toolbar */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {PEN_COLORS.map((p) => (
              <button
                key={p.color}
                type="button"
                onClick={() => setPenColor(p.color)}
                title={p.label}
                className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                  penColor === p.color ? 'scale-115 border-sky-400 ring-2 ring-sky-200' : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: p.color }}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearCanvas}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-slate-700 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eraser className="w-4 h-4" />
              Xóa sạch
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-3d px-4 py-2 rounded-xl bg-sky-500 border-sky-700 text-white font-black text-xs cursor-pointer"
            >
              Xong
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
