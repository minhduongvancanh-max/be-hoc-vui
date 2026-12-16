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

type CertThemeId = 'classic' | 'diamond' | 'space';

interface CertPalette {
  id: CertThemeId;
  label: string;
  bgStops: [string, string, string];
  gridStroke: string;
  outerBorder: string;
  innerBorder: string;
  fineBorder: string;
  starColor: string;
  subStarColor: string;
  bannerBg: string;
  bannerText: string;
  headingColor: string;
  subHeadingColor: string;
  nameColor: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  boxBg: string;
  boxBorder: string;
  titleColor: string;
  subtitleColor: string;
  footerMuted: string;
  footerSig: string;
  sealBg: string;
  sealBorder: string;
  sealText: string;
}

const CERT_THEMES: CertPalette[] = [
  {
    id: 'classic',
    label: '🌿 Cổ điển',
    bgStops: ['#fffef7', '#fef7df', '#f8e6b5'],
    gridStroke: 'rgba(180, 128, 36, 0.06)',
    outerBorder: '#15803d',
    innerBorder: '#d97706',
    fineBorder: 'rgba(217, 119, 6, 0.45)',
    starColor: '#f59e0b',
    subStarColor: '#fbbf24',
    bannerBg: '#15803d',
    bannerText: '#fef9c3',
    headingColor: '#b91c1c',
    subHeadingColor: '#78350f',
    nameColor: '#0f172a',
    pillBg: '#fef3c7',
    pillBorder: '#f59e0b',
    pillText: '#92400e',
    boxBg: 'rgba(255, 255, 255, 0.82)',
    boxBorder: '#fcd34d',
    titleColor: '#047857',
    subtitleColor: '#334155',
    footerMuted: '#64748b',
    footerSig: '#0f172a',
    sealBg: '#f59e0b',
    sealBorder: '#78350f',
    sealText: '#451a03',
  },
  {
    id: 'diamond',
    label: '💎 Kim Cương',
    bgStops: ['#ffffff', '#eff6ff', '#dbeafe'],
    gridStroke: 'rgba(37, 99, 235, 0.06)',
    outerBorder: '#1d4ed8',
    innerBorder: '#0284c7',
    fineBorder: 'rgba(56, 189, 248, 0.55)',
    starColor: '#0ea5e9',
    subStarColor: '#38bdf8',
    bannerBg: '#1e3a8a',
    bannerText: '#e0f2fe',
    headingColor: '#1d4ed8',
    subHeadingColor: '#1e40af',
    nameColor: '#0f172a',
    pillBg: '#e0f2fe',
    pillBorder: '#0284c7',
    pillText: '#0c4a6e',
    boxBg: 'rgba(255, 255, 255, 0.88)',
    boxBorder: '#7dd3fc',
    titleColor: '#0369a1',
    subtitleColor: '#334155',
    footerMuted: '#475569',
    footerSig: '#0f172a',
    sealBg: '#38bdf8',
    sealBorder: '#0c4a6e',
    sealText: '#082f49',
  },
  {
    id: 'space',
    label: '🚀 Vũ Trụ',
    bgStops: ['#1e1b4b', '#172554', '#0f172a'],
    gridStroke: 'rgba(148, 163, 184, 0.08)',
    outerBorder: '#f59e0b',
    innerBorder: '#38bdf8',
    fineBorder: 'rgba(250, 204, 21, 0.45)',
    starColor: '#fde047',
    subStarColor: '#38bdf8',
    bannerBg: '#f59e0b',
    bannerText: '#451a03',
    headingColor: '#fde047',
    subHeadingColor: '#bae6fd',
    nameColor: '#ffffff',
    pillBg: 'rgba(30, 58, 138, 0.85)',
    pillBorder: '#facc15',
    pillText: '#fef08a',
    boxBg: 'rgba(15, 23, 42, 0.72)',
    boxBorder: '#38bdf8',
    titleColor: '#4ade80',
    subtitleColor: '#e2e8f0',
    footerMuted: '#94a3b8',
    footerSig: '#f8fafc',
    sealBg: '#fde047',
    sealBorder: '#b45309',
    sealText: '#451a03',
  },
];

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
  const [themeId, setThemeId] = useState<CertThemeId>('classic');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const palette = CERT_THEMES.find((t) => t.id === themeId) || CERT_THEMES[0];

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

      // 1. Background gradient
      const bgGrad = ctx.createRadialGradient(W / 2, H / 2 - 40, 80, W / 2, H / 2, 720);
      bgGrad.addColorStop(0, palette.bgStops[0]);
      bgGrad.addColorStop(0.65, palette.bgStops[1]);
      bgGrad.addColorStop(1, palette.bgStops[2]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle watermark grid or twinkling cosmos dots
      ctx.save();
      ctx.strokeStyle = palette.gridStroke;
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
      if (palette.id === 'space') {
        const starSpots = [
          [140, 150, 3], [220, 290, 2], [170, 620, 2.5], [1040, 170, 3],
          [980, 310, 2], [1060, 580, 2.5], [310, 120, 2], [890, 130, 2.5],
        ];
        ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
        starSpots.forEach(([sx, sy, sr]) => {
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      ctx.restore();

      // 2. Ornate double frame
      drawRoundedRect(ctx, 26, 26, W - 52, H - 52, 24);
      ctx.lineWidth = 12;
      ctx.strokeStyle = palette.outerBorder;
      ctx.stroke();

      drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 16);
      ctx.lineWidth = 5;
      ctx.strokeStyle = palette.innerBorder;
      ctx.stroke();

      drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 10);
      ctx.lineWidth = 2;
      ctx.strokeStyle = palette.fineBorder;
      ctx.stroke();

      // Corner stars
      const corners = [
        [72, 72],
        [W - 72, 72],
        [72, H - 72],
        [W - 72, H - 72],
      ];
      corners.forEach(([cx, cy]) => {
        ctx.fillStyle = palette.starColor;
        drawStarShape(ctx, cx, cy, 5, 16, 7);
      });

      // 3. Top Header Pill Banner
      drawRoundedRect(ctx, W / 2 - 310, 74, 620, 42, 21);
      ctx.fillStyle = palette.bannerBg;
      ctx.fill();
      ctx.fillStyle = palette.bannerText;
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
      ctx.strokeStyle = palette.starColor;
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
      ctx.fillStyle = palette.starColor;
      drawStarShape(ctx, W / 2 - 86, emblemY, 5, 15, 7);
      drawStarShape(ctx, W / 2 + 86, emblemY, 5, 15, 7);
      ctx.fillStyle = palette.subStarColor;
      drawStarShape(ctx, W / 2 - 122, emblemY + 6, 5, 10, 4.5);
      drawStarShape(ctx, W / 2 + 122, emblemY + 6, 5, 10, 4.5);

      // 5. Main GIẤY KHEN Heading
      ctx.save();
      ctx.shadowColor = palette.id === 'space' ? 'rgba(250, 204, 21, 0.35)' : 'rgba(180, 83, 9, 0.22)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = palette.headingColor;
      ctx.font = '900 66px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText('GIẤY KHEN', W / 2, 282);
      ctx.restore();

      // Sub-line
      ctx.fillStyle = palette.subHeadingColor;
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
      ctx.fillStyle = palette.nameColor;
      ctx.fillText(displayName, W / 2, 412);

      // Decorative underline under child name
      const lineW = Math.min(540, Math.max(260, ctx.measureText(displayName).width + 48));
      const gradLine = ctx.createLinearGradient(W / 2 - lineW / 2, 0, W / 2 + lineW / 2, 0);
      gradLine.addColorStop(0, 'rgba(217, 119, 6, 0.08)');
      gradLine.addColorStop(0.5, palette.starColor);
      gradLine.addColorStop(1, 'rgba(217, 119, 6, 0.08)');
      ctx.fillStyle = gradLine;
      ctx.fillRect(W / 2 - lineW / 2, 446, lineW, 4);

      // Grade & Stars Pill
      drawRoundedRect(ctx, W / 2 - 235, 466, 470, 42, 21);
      ctx.fillStyle = palette.pillBg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = palette.pillBorder;
      ctx.stroke();
      ctx.fillStyle = palette.pillText;
      ctx.font = '800 21px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText(`Học sinh Lớp ${grade}  ·  ⭐ ${totalStars} Sao tích lũy`, W / 2, 487);

      // 7. Achievement Box
      drawRoundedRect(ctx, 130, 532, W - 260, 146, 20);
      ctx.fillStyle = palette.boxBg;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = palette.boxBorder;
      ctx.stroke();

      ctx.fillStyle = palette.titleColor;
      ctx.font = '900 30px "Nunito", "Segoe UI", sans-serif';
      drawWrappedText(ctx, title, W / 2, 574, W - 320, 36, 1);

      ctx.fillStyle = palette.subtitleColor;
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
      ctx.fillStyle = palette.footerMuted;
      ctx.font = '700 18px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText(`Ngày ${dd} tháng ${mm} năm ${yyyy}`, 120, 725);
      ctx.fillStyle = palette.footerSig;
      ctx.font = '900 22px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText('🐉 Chú Rồng Bim · Bé Học Vui', 120, 758);

      // 9. Footer Right: Badge Seal + Website
      if (badgeText) {
        ctx.save();
        drawRoundedRect(ctx, W - 440, 704, 320, 44, 22);
        ctx.fillStyle = palette.sealBg;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = palette.sealBorder;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = palette.sealText;
        ctx.font = '900 19px "Nunito", "Segoe UI", sans-serif';
        ctx.fillText(badgeText, W - 280, 726);
        ctx.restore();
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = palette.footerMuted;
      ctx.font = '700 16px "Nunito", "Segoe UI", sans-serif';
      ctx.fillText('be-hoc-vui-k78g.onrender.com', W - 120, 772);

      setPreviewUrl(canvas.toDataURL('image/png'));
    };

    const loadAvatar = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = '/images/mc-bim-avatar.jpg';
    });

    const fontsReady =
      typeof document !== 'undefined' && 'fonts' in document
        ? document.fonts.ready.catch(() => {})
        : Promise.resolve();

    void Promise.all([loadAvatar, fontsReady]).then(([img]) => {
      renderCertificate(img);
    });

    return () => {
      cancelled = true;
    };
  }, [open, childName, grade, totalStars, title, subtitle, badgeText, palette]);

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
            text: `🎉 ${childName} (Lớp ${grade}) vừa đạt "${title}" trên Bé Học Vui!`,
            files: [file],
          });
          setStatusMsg('✅ Đã mở hộp thoại chia sẻ thành công!');
          return;
        }
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
    }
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
              <p className="text-xs font-bold text-slate-500">Ảnh sắc nét 1200×850px · Chọn mẫu đẹp rồi tải về khoe ngay</p>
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

        {/* 3 Theme Selector Pills */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {CERT_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setThemeId(t.id)}
              className={`py-2 px-1.5 sm:px-2.5 rounded-xl border-2 text-[11px] sm:text-xs font-black whitespace-nowrap cursor-pointer transition-all ${
                themeId === t.id
                  ? 'bg-amber-50 border-amber-500 text-amber-900 shadow-2xs'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-amber-300'
              }`}
            >
              {t.label}
            </button>
          ))}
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
