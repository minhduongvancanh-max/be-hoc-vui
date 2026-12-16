import React, { useEffect, useRef, useState } from 'react';
import { Award, Check, Download, Share2, X } from 'lucide-react';
import { Grade } from '../types';

export interface CertificateModalProps {
  open: boolean;
  childName: string;
  grade: Grade;
  totalStars: number;
  title: string;
  subtitle: string;
  badgeText?: string;
  onClose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const visible = lines.slice(0, maxLines);
  visible.forEach((ln, i) => {
    ctx.fillText(ln, cx, startY + i * lineHeight);
  });
}

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  open,
  childName,
  grade,
  totalStars,
  title,
  subtitle,
  badgeText,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    setStatusMsg('');
    let cancelled = false;

    const renderCertificate = (avatarImg: HTMLImageElement | null) => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const W = 1200;
      const H = 850;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Warm ivory parchment gradient background
      const bgGrad = ctx.createRadialGradient(W / 2, H / 2 - 40, 80, W / 2, H / 2, 720);
      bgGrad.addColorStop(0, '#fffef7');
      bgGrad.addColorStop(0.65, '#fef7df');
      bgGrad.addColorStop(1, '#f8e6b5');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle watermark grid pattern
      ctx.save();
      ctx.strokeStyle = 'rgba(180, 128, 36, 0.06)';
      ctx.lineWidth = 1;
      for (let x = 40; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 40; y < H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Outer emerald border + inner gold decorative double frame
      drawRoundedRect(ctx, 26, 26, W - 52, H - 52, 24);
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#15803d';
      ctx.stroke();

      drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 16);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#d97706';
      ctx.stroke();

      drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 10);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
      ctx.stroke();

      // Corner gold voxel medallions
      const corners = [
        [72, 72],
        [W - 72, 72],
        [72, H - 72],
        [W - 72, H - 72],
      ];
      corners.forEach(([cx, cy]) => {
        ctx.fillStyle = '#f59e0b';
        drawStarShape(ctx, cx, cy, 5, 16, 7);
      });

      // 3. Top Header Pill Banner
      drawRoundedRect(ctx, W / 2 - 310, 74, 620, 42, 21);
      ctx.fillStyle = '#15803d';
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.font = '800 18px "Nunito", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BÉ HỌC VUI · TIỂU HỌC CHUẨN BỘ GD&ĐT', W / 2, 95);

      // 4. Bim Voxel Emblem Circle
      const emblemY = 178;
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, emblemY, 48, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#f59e0b';
      ctx.stroke();
      ctx.clip();
      if (avatarImg) {
        ctx.drawImage(avatarImg, W / 2 - 48, emblemY - 48, 96, 96);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 44px "Segoe UI Emoji", sans-serif';
        ctx.fillText('🐉', W / 2, emblemY + 4);
      }
      ctx.restore();

      // Flanking stars around emblem
      ctx.fillStyle = '#f59e0b';
      drawStarShape(ctx, W / 2 - 86, emblemY, 5, 15, 7);
      drawStarShape(ctx, W / 2 + 86, emblemY, 5, 15, 7);
      ctx.fillStyle = '#fbbf24';
      drawStarShape(ctx, W / 2 - 122, emblemY + 6, 5, 10, 4.5);
      drawStarShape(ctx, W / 2 + 122, emblemY + 6, 5, 10, 4.5);

      // 5. Main GIẤY KHEN Heading
      ctx.save();
      ctx.shadowColor = 'rgba(180, 83, 9, 0.22)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#b91c1c';
      ctx.font = '900 66px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText('GIẤY KHEN', W / 2, 282);
      ctx.restore();

      // Sub-line
      ctx.fillStyle = '#78350f';
      ctx.font = '800 22px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText('TRÂN TRỌNG KHEN TẶNG EM', W / 2, 342);

      // 6. Child Name (auto-fit font size)
      const displayName = (childName || 'Học Sinh Chăm Ngoan').trim().toUpperCase();
      let nameSize = 56;
      ctx.font = `900 ${nameSize}px "Nunito", "Segoe UI", sans-serif`;
      while (ctx.measureText(displayName).width > 880 && nameSize > 32) {
        nameSize -= 2;
        ctx.font = `900 ${nameSize}px "Nunito", "Segoe UI", sans-serif`;
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillText(displayName, W / 2, 412);

      // Decorative underline under child name
      const lineW = Math.min(540, Math.max(260, ctx.measureText(displayName).width + 48));
      const gradLine = ctx.createLinearGradient(W / 2 - lineW / 2, 0, W / 2 + lineW / 2, 0);
      gradLine.addColorStop(0, 'rgba(217, 119, 6, 0.1)');
      gradLine.addColorStop(0.5, '#d97706');
      gradLine.addColorStop(1, 'rgba(217, 119, 6, 0.1)');
      ctx.fillStyle = gradLine;
      ctx.fillRect(W / 2 - lineW / 2, 446, lineW, 4);

      // Grade & Stars Pill
      drawRoundedRect(ctx, W / 2 - 235, 466, 470, 42, 21);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#f59e0b';
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.font = '800 21px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText(`Học sinh Lớp ${grade}  ·  ⭐ ${totalStars} Sao tích lũy`, W / 2, 487);

      // 7. Achievement Box
      drawRoundedRect(ctx, 130, 532, W - 260, 146, 20);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#fcd34d';
      ctx.stroke();

      ctx.fillStyle = '#047857';
      ctx.font = '900 30px "Nunito", "Segoe UI", sans-serif';
      drawWrappedText(ctx, title, W / 2, 574, W - 320, 36, 1);

      ctx.fillStyle = '#334155';
      ctx.font = '700 22px "Nunito", "Segoe UI", sans-serif';
      drawWrappedText(ctx, subtitle, W / 2, 622, W - 340, 32, 2);

      // 8. Footer Left: Date & Signature
      const now = new Date();
      const vnDate = new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(now);
      const [dd, mm, yyyy] = vnDate.split('/');

      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748b';
      ctx.font = '700 18px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText(`Ngày ${dd} tháng ${mm} năm ${yyyy}`, 120, 725);
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 22px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText('🐉 Chú Rồng Bim · Bé Học Vui', 120, 758);

      // 9. Footer Right: Badge Seal + Website
      if (badgeText) {
        ctx.save();
        drawRoundedRect(ctx, W - 440, 704, 320, 44, 22);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#78350f';
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#451a03';
        ctx.font = '900 19px "Nunito", "Segoe UI", sans-serif';
        ctx.fillText(badgeText, W - 280, 726);
        ctx.restore();
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = '#78716c';
      ctx.font = '700 16px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText('be-hoc-vui-k78g.onrender.com', W - 120, 772);

      setPreviewUrl(canvas.toDataURL('image/png'));
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => renderCertificate(img);
    img.onerror = () => renderCertificate(null);
    img.src = '/images/mc-bim-avatar.jpg';

    return () => {
      cancelled = true;
    };
  }, [open, childName, grade, totalStars, title, subtitle, badgeText]);

  if (!open) return null;

  const safeSlug = (childName || 'be')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  const fileName = `giay-khen-be-hoc-vui-${safeSlug || 'hoc-sinh'}.png`;

  function handleDownload() {
    if (!previewUrl) return;
    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setStatusMsg('🎉 Đã tải ảnh Giấy Khen về máy! Bố mẹ có thể gửi lên Zalo / Facebook ngay nhé.');
  }

  async function handleShare() {
    if (!canvasRef.current) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current?.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && typeof navigator.share === 'function') {
        const file = new File([blob], fileName, { type: 'image/png' });
        const canShareFile =
          typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
        if (canShareFile) {
          await navigator.share({
            title: `Giấy Khen Bé Học Vui — ${childName}`,
            text: `🎉 Bé ${childName} (Lớp ${grade}) vừa đạt "${title}" trên Bé Học Vui!`,
            files: [file],
          });
          setStatusMsg('✅ Đã mở hộp thoại chia sẻ thành công!');
          return;
        }
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
    }
    // Fallback: download PNG directly
    handleDownload();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl bg-white border-4 border-amber-400 shadow-2xl p-4 sm:p-6 space-y-4 animate-pop my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-800">Giấy Khen Điện Tử của Bé</h3>
              <p className="text-xs font-bold text-slate-500">Ảnh sắc nét 1200×850px · Tải về in hoặc khoe Zalo/Facebook</p>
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

        {/* Hidden Hi-Res Canvas */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Preview Image */}
        <div className="rounded-2xl overflow-hidden border-2 border-amber-200 bg-amber-50/50 shadow-inner">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={`Giấy khen ${childName}`}
              className="w-full h-auto block"
            />
          ) : (
            <div className="aspect-[1200/850] flex items-center justify-center text-slate-500 font-bold text-sm">
              Đang vẽ Giấy Khen…
            </div>
          )}
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold">
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!previewUrl}
            className="mc-btn mc-btn-emerald py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" /> Tải ảnh Giấy Khen (PNG)
          </button>
          <button
            type="button"
            onClick={handleShare}
            disabled={!previewUrl}
            className="mc-btn mc-btn-gold py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Share2 className="w-4 h-4" /> Chia sẻ Zalo / Facebook
          </button>
        </div>
      </div>
    </div>
  );
};
