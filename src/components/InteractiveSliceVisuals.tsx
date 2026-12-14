import React, { useEffect, useState } from 'react';
import { Play, RotateCcw, Scissors, Sparkles, Volume2 } from 'lucide-react';
import {
  InteractiveFractionConfig,
  InteractiveTenFrameConfig,
  MicroLessonConfig,
} from '../types';

/**
 * Basic Dragon Mascot "Bim" SVG (4 core moods: hello, clap, think, encourage)
 * Clean soft flat-vector style on warm cream palette.
 */
export const BimMascot: React.FC<{
  mood?: 'hello' | 'clap' | 'think' | 'encourage';
  line?: string;
  size?: 'sm' | 'md';
}> = ({ mood = 'hello', line, size = 'md' }) => {
  const dim = size === 'sm' ? 'w-12 h-12' : 'w-16 h-16';
  const mouthPath =
    mood === 'clap'
      ? 'M 24 38 Q 32 46 40 38'
      : mood === 'think'
      ? 'M 27 40 Q 32 38 37 40'
      : mood === 'encourage'
      ? 'M 25 39 Q 32 44 39 39'
      : 'M 25 38 Q 32 44 39 38';

  return (
    <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF8F5] border-2 border-teal-200/80 shadow-2xs">
      <svg viewBox="0 0 64 64" className={`${dim} shrink-0`} aria-label="Rồng Bim">
        {/* Soft wings */}
        <ellipse cx="13" cy="36" rx="7" ry="10" fill="#FBBF24" stroke="#0F766E" strokeWidth="2" transform="rotate(-18 13 36)" />
        <ellipse cx="51" cy="36" rx="7" ry="10" fill="#FBBF24" stroke="#0F766E" strokeWidth="2" transform="rotate(18 51 36)" />
        {/* Head & body */}
        <circle cx="32" cy="34" r="20" fill="#2DD4BF" stroke="#0F766E" strokeWidth="2.5" />
        {/* Cute little star crest */}
        <polygon points="32,7 35,14 42,14 36,18 38,24 32,20 26,24 28,18 22,14 29,14" fill="#FBBF24" stroke="#B45309" strokeWidth="1.5" />
        {/* Belly highlight */}
        <ellipse cx="32" cy="46" rx="11" ry="6" fill="#FEF3C7" />
        {/* Eyes */}
        {mood === 'clap' ? (
          <>
            <path d="M 21 31 Q 24 27 27 31" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 37 31 Q 40 27 43 31" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="24" cy="31" r="3.2" fill="#0F172A" />
            <circle cx="25" cy="30" r="1" fill="#FFFFFF" />
            <circle cx="40" cy="31" r="3.2" fill="#0F172A" />
            <circle cx="41" cy="30" r="1" fill="#FFFFFF" />
          </>
        )}
        {/* Rosy cheeks */}
        <circle cx="19" cy="36" r="2.8" fill="#FB7185" opacity="0.55" />
        <circle cx="45" cy="36" r="2.8" fill="#FB7185" opacity="0.55" />
        {/* Mouth */}
        <path d={mouthPath} fill="none" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
      </svg>

      {line && (
        <div className="min-w-0 flex-1">
          <span className="inline-block text-[10px] font-black uppercase tracking-wider text-teal-700 mb-0.5">
            Rồng Bim
          </span>
          <p className="text-sm sm:text-base font-extrabold text-slate-800 leading-snug">
            {line}
          </p>
        </div>
      )}
    </div>
  );
};

/**
 * 8–15s Interactive Micro-Lesson Card before starting the slice activities
 */
export const MicroLessonCard: React.FC<{
  config: MicroLessonConfig;
  onStart: () => void;
  onSpeak?: (text: string, lang: 'vi-VN' | 'en-US') => void;
}> = ({ config, onStart, onSpeak }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const current = config.steps[stepIdx] || config.steps[0];

  useEffect(() => {
    if (onSpeak && current?.caption) {
      onSpeak(current.caption, 'vi-VN');
    }
  }, [stepIdx]);

  return (
    <div className="bg-[#FAF8F5] rounded-[2rem] border-2 border-teal-200 shadow-sm p-5 sm:p-6 space-y-5 animate-pop">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-black">
          <Sparkles className="w-3.5 h-3.5" />
          {config.title} · {config.durationLabel}
        </span>
        <div className="flex items-center gap-1.5">
          {config.steps.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setStepIdx(i)}
              className={`h-2.5 rounded-full transition-all cursor-pointer ${
                i === stepIdx ? 'w-7 bg-teal-500' : 'w-2.5 bg-teal-200'
              }`}
              aria-label={`Bước ${i + 1}`}
            />
          ))}
        </div>
      </div>

      {/* Visual demonstration area */}
      {config.kind === 'ten_frame_add' ? (
        <div className="p-4 rounded-2xl bg-white border-2 border-amber-200/80 flex flex-col items-center gap-3">
          <div className="grid grid-cols-5 gap-2 p-2.5 rounded-2xl bg-[#FAF8F5] border-2 border-teal-200">
            {Array.from({ length: 10 }, (_, idx) => {
              const showRed = idx < 4;
              const showGreen = current.visualState !== 'step1' && idx >= 4 && idx < 7;
              return (
                <div
                  key={idx}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white border-2 border-slate-200 flex items-center justify-center relative"
                >
                  {showRed && <ItemSvg kind="apple_red" />}
                  {showGreen && <ItemSvg kind="apple_green" />}
                  {(showRed || showGreen) && (
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-800 text-white text-[10px] font-black flex items-center justify-center">
                      {idx + 1}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {current.visualState === 'step3' && (
            <div className="px-5 py-2 rounded-2xl bg-amber-100 border-2 border-amber-300 text-2xl font-black text-amber-900">
              4 + 3 = 7
            </div>
          )}
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-white border-2 border-violet-200/80 flex flex-col items-center gap-3">
          <svg viewBox="0 0 320 130" className="w-full max-w-sm h-auto">
            {/* Bar 1: 1/2 */}
            <text x="10" y="22" className="fill-slate-700 text-[13px] font-black">1/2</text>
            {[0, 1].map((i) => (
              <rect
                key={i}
                x={48 + i * 124}
                y={8}
                width={124}
                height={36}
                rx={4}
                fill={i === 0 ? '#14B8A6' : '#FFFFFF'}
                stroke="#0F766E"
                strokeWidth="2.5"
              />
            ))}

            {/* Bar 2: 2/4 */}
            {current.visualState !== 'step1' && (
              <>
                <text x="10" y="88" className="fill-slate-700 text-[13px] font-black">2/4</text>
                {[0, 1, 2, 3].map((i) => (
                  <rect
                    key={i}
                    x={48 + i * 62}
                    y={70}
                    width={62}
                    height={36}
                    rx={4}
                    fill={i < 2 ? '#F59E0B' : '#FFFFFF'}
                    stroke="#B45309"
                    strokeWidth="2.5"
                  />
                ))}
              </>
            )}

            {/* Dashed alignment guide */}
            {current.visualState === 'step3' && (
              <>
                <line x1="172" y1="4" x2="172" y2="112" stroke="#E11D48" strokeWidth="2.5" strokeDasharray="6 4" />
                <text x="172" y="126" textAnchor="middle" className="fill-rose-600 text-[13px] font-black">
                  1/2 = 2/4 (bằng hệt nhau!)
                </text>
              </>
            )}
          </svg>
        </div>
      )}

      <BimMascot mood={current.bimMood} line={current.caption} />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        {onSpeak && (
          <button
            type="button"
            onClick={() => onSpeak(current.caption, 'vi-VN')}
            className="min-h-[52px] px-4 py-2.5 rounded-2xl bg-white border-2 border-teal-300 text-teal-800 font-black text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
            Nghe lại
          </button>
        )}

        <div className="flex items-center gap-2 ml-auto">
          {stepIdx < config.steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIdx((s) => s + 1)}
              className="min-h-[56px] px-6 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-black text-base inline-flex items-center gap-2 cursor-pointer"
            >
              Xem tiếp ({stepIdx + 1}/{config.steps.length})
            </button>
          ) : (
            <button
              type="button"
              onClick={onStart}
              className="min-h-[56px] px-7 py-3 rounded-2xl bg-[#F97316] hover:bg-[#EA580C] text-white font-black text-base inline-flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Play className="w-5 h-5 fill-current" />
              {config.ctaLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

function ItemSvg({ kind }: { kind: string }) {
  if (kind === 'apple_red') {
    return (
      <svg viewBox="0 0 36 36" className="w-9 h-9">
        <path d="M18 9 C18 6 22 4 24 6" stroke="#15803D" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <circle cx="18" cy="20" r="11" fill="#EF4444" stroke="#B91C1C" strokeWidth="2" />
        <circle cx="14" cy="16" r="2.2" fill="#FCA5A5" />
      </svg>
    );
  }
  if (kind === 'apple_green') {
    return (
      <svg viewBox="0 0 36 36" className="w-9 h-9">
        <path d="M18 9 C18 6 22 4 24 6" stroke="#15803D" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <circle cx="18" cy="20" r="11" fill="#22C55E" stroke="#15803D" strokeWidth="2" />
        <circle cx="14" cy="16" r="2.2" fill="#BBF7D0" />
      </svg>
    );
  }
  if (kind === 'star') {
    return (
      <svg viewBox="0 0 36 36" className="w-9 h-9">
        <polygon
          points="18,4 22,13 32,14 24,21 26,31 18,26 10,31 12,21 4,14 14,13"
          fill="#FBBF24"
          stroke="#B45309"
          strokeWidth="2"
        />
      </svg>
    );
  }
  if (kind === 'fish') {
    return (
      <svg viewBox="0 0 36 36" className="w-9 h-9">
        <polygon points="5,18 12,11 12,25" fill="#0EA5E9" stroke="#0369A1" strokeWidth="1.8" />
        <ellipse cx="21" cy="18" rx="10" ry="7" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" />
        <circle cx="25" cy="16" r="1.8" fill="#0F172A" />
      </svg>
    );
  }
  if (kind === 'cookie') {
    return (
      <svg viewBox="0 0 36 36" className="w-9 h-9">
        <circle cx="18" cy="18" r="11" fill="#D97706" stroke="#92400E" strokeWidth="2" />
        <circle cx="14" cy="14" r="1.8" fill="#451A03" />
        <circle cx="22" cy="15" r="1.8" fill="#451A03" />
        <circle cx="17" cy="22" r="1.8" fill="#451A03" />
      </svg>
    );
  }
  if (kind === 'dot_red') {
    return <span className="w-8 h-8 rounded-full bg-rose-500 border-2 border-rose-700 inline-block" />;
  }
  if (kind === 'dot_blue') {
    return <span className="w-8 h-8 rounded-full bg-sky-500 border-2 border-sky-700 inline-block" />;
  }
  return <span className="w-8 h-8 rounded-full bg-amber-400 border-2 border-amber-600 inline-block" />;
}

/**
 * Interactive Ten-Frame (Grades 1–2): Tap-to-count and Tap-to-place (no hard drag-and-drop).
 * Minimum touch target >= 56px.
 */
export const InteractiveTenFrame: React.FC<{
  config: InteractiveTenFrameConfig;
  questionKey: string;
  onInteract: () => void;
  onSpeak?: (text: string, lang: 'vi-VN' | 'en-US') => void;
}> = ({ config, questionKey, onInteract, onSpeak }) => {
  const [addedCount, setAddedCount] = useState(0);
  const [tappedExisting, setTappedExisting] = useState<number[]>([]);

  useEffect(() => {
    setAddedCount(0);
    setTappedExisting([]);
  }, [questionKey]);

  const totalFilled = config.initialCount + addedCount;
  const maxAdd = config.maxInteractiveAdd ?? Math.max(0, 10 - config.initialCount);

  function handleSlotTap(idx: number) {
    onInteract();
    if (config.mode === 'count_existing') {
      if (idx < config.initialCount) {
        if (!tappedExisting.includes(idx)) {
          const next = [...tappedExisting, idx];
          setTappedExisting(next);
          if (onSpeak) onSpeak(String(next.length), 'vi-VN');
        } else if (onSpeak) {
          onSpeak(String(idx + 1), 'vi-VN');
        }
      }
      return;
    }

    // Tap empty slot to add, or tap last added slot to remove
    if (idx >= config.initialCount && idx < config.initialCount + maxAdd) {
      if (idx === totalFilled && addedCount < maxAdd) {
        const nextTotal = totalFilled + 1;
        setAddedCount((c) => c + 1);
        if (onSpeak) onSpeak(String(nextTotal), 'vi-VN');
      } else if (idx > totalFilled && addedCount < maxAdd) {
        const nextTotal = totalFilled + 1;
        setAddedCount((c) => c + 1);
        if (onSpeak) onSpeak(String(nextTotal), 'vi-VN');
      } else if (idx === totalFilled - 1 && addedCount > 0) {
        setAddedCount((c) => c - 1);
      }
    }
  }

  return (
    <div className="p-4 rounded-2xl bg-[#FAF8F5] border-2 border-teal-200 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs sm:text-sm font-black text-teal-800">
          {config.mode === 'count_existing'
            ? `👆 Chạm từng ô để đếm (đã đếm: ${tappedExisting.length})`
            : config.mode === 'missing_addend'
            ? `👆 Chạm vào ô trống để thêm (đã thêm: ${addedCount} · tổng hiện tại: ${totalFilled})`
            : `👆 Chạm vào ô trống để thêm (hiện có: ${totalFilled} ô)`}
        </span>

        {addedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setAddedCount(0);
              onInteract();
            }}
            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-600 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đặt lại
          </button>
        )}
      </div>

      <div className="grid grid-cols-5 gap-2 p-2.5 rounded-2xl bg-white border-2 border-teal-200 max-w-md mx-auto">
        {Array.from({ length: 10 }, (_, idx) => {
          const isInitial = idx < config.initialCount;
          const isAdded = idx >= config.initialCount && idx < totalFilled;
          const isDashedHint =
            !isInitial &&
            !isAdded &&
            config.highlightDashedSlots !== undefined &&
            idx < config.initialCount + config.highlightDashedSlots;
          const isCounted = tappedExisting.includes(idx);

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleSlotTap(idx)}
              className={`min-h-[56px] sm:min-h-[64px] rounded-xl border-2 flex items-center justify-center relative transition-all cursor-pointer active:scale-95 ${
                isInitial
                  ? isCounted
                    ? 'bg-amber-50 border-amber-400'
                    : 'bg-teal-50/50 border-teal-200'
                  : isAdded
                  ? 'bg-sky-50 border-sky-400 animate-pop'
                  : isDashedHint
                  ? 'bg-amber-50/40 border-dashed border-amber-400 hover:bg-amber-50'
                  : 'bg-slate-50 border-slate-200 hover:border-teal-300'
              }`}
              aria-label={`Ô số ${idx + 1}`}
            >
              {isInitial && <ItemSvg kind={config.initialItem} />}
              {isAdded && <ItemSvg kind={config.addItem || config.initialItem} />}
              {(isCounted || isAdded) && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-teal-700 text-white text-[10px] font-black flex items-center justify-center">
                  {isCounted ? tappedExisting.indexOf(idx) + 1 : idx + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Interactive Fraction Bars & Circles (Grades 3–5): Pure SVG, exact geometry.
 */
export const InteractiveFractionModel: React.FC<{
  config: InteractiveFractionConfig;
  questionKey: string;
  onInteract: () => void;
}> = ({ config, questionKey, onInteract }) => {
  const [shadedIndices, setShadedIndices] = useState<number[]>([]);
  const [isSplit, setIsSplit] = useState(false);

  useEffect(() => {
    setShadedIndices([]);
    setIsSplit(false);
  }, [questionKey]);

  function togglePart(idx: number) {
    onInteract();
    setShadedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  }

  if (config.mode === 'compare_shapes' && config.compareChoices) {
    return (
      <div className="p-4 rounded-2xl bg-[#FAF8F5] border-2 border-violet-200 space-y-4">
        <div className="flex flex-col items-center gap-1">
          <span className="text-xs font-black text-violet-800 uppercase">Hình mẫu: 1/2</span>
          <FractionCircleSvg num={config.referenceNum} den={config.referenceDen} size={92} fill="#14B8A6" stroke="#0F766E" />
        </div>

        <div className="grid grid-cols-3 gap-3">
          {config.compareChoices.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={onInteract}
              className="p-3 rounded-2xl bg-white border-2 border-slate-200 hover:border-violet-400 flex flex-col items-center gap-1.5 cursor-pointer"
            >
              <FractionCircleSvg
                num={ch.num}
                den={ch.den}
                unequal={ch.unequal}
                size={76}
                fill="#8B5CF6"
                stroke="#5B21B6"
              />
              <span className="text-xs font-black text-slate-700">{ch.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (config.mode === 'scaffold_unequal_compare') {
    const secondNum = config.compareSecondNum || 2;
    const secondDen = config.compareSecondDen || 3;
    return (
      <div className="p-4 rounded-2xl bg-[#FAF8F5] border-2 border-rose-200 space-y-3">
        <p className="text-xs font-black text-rose-700 text-center">
          So sánh độ dài phần tô màu của {config.referenceNum}/{config.referenceDen} và {secondNum}/{secondDen}
        </p>
        <svg viewBox="0 0 320 110" className="w-full max-w-sm mx-auto h-auto">
          <text x="6" y="28" className="fill-slate-800 text-[13px] font-black">
            {config.referenceNum}/{config.referenceDen}
          </text>
          {Array.from({ length: config.referenceDen }, (_, i) => (
            <rect
              key={`r-${i}`}
              x={44 + i * (260 / config.referenceDen)}
              y={8}
              width={260 / config.referenceDen}
              height={34}
              fill={i < config.referenceNum ? '#14B8A6' : '#FFFFFF'}
              stroke="#0F766E"
              strokeWidth="2"
            />
          ))}
          <text x="6" y="84" className="fill-slate-800 text-[13px] font-black">
            {secondNum}/{secondDen}
          </text>
          {Array.from({ length: secondDen }, (_, i) => (
            <rect
              key={`s-${i}`}
              x={44 + i * (260 / secondDen)}
              y={64}
              width={260 / secondDen}
              height={34}
              fill={i < secondNum ? '#F43F5E' : '#FFFFFF'}
              stroke="#9F1239"
              strokeWidth="2"
            />
          ))}
          <line x1={44 + (260 * config.referenceNum) / config.referenceDen} y1="4" x2={44 + (260 * config.referenceNum) / config.referenceDen} y2="104" stroke="#0F172A" strokeWidth="2" strokeDasharray="5 4" />
        </svg>
      </div>
    );
  }

  if (config.mode === 'split_parts') {
    const den = isSplit ? config.targetDen : config.referenceDen;
    const num = isSplit ? config.referenceNum * (config.targetDen / config.referenceDen) : config.referenceNum;
    return (
      <div className="p-4 rounded-2xl bg-[#FAF8F5] border-2 border-violet-200 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-sm font-black text-violet-900">
            Thanh hiện tại: {num}/{den}
          </span>
          <button
            type="button"
            onClick={() => {
              onInteract();
              setIsSplit((s) => !s);
            }}
            className="min-h-[48px] px-4 py-2 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Scissors className="w-4 h-4" />
            {isSplit ? 'Gộp lại như cũ' : 'Chia mỗi phần làm 2'}
          </button>
        </div>

        <svg viewBox="0 0 320 56" className="w-full max-w-md mx-auto h-auto">
          {Array.from({ length: den }, (_, i) => (
            <rect
              key={i}
              x={8 + i * (304 / den)}
              y={8}
              width={304 / den}
              height={40}
              rx={3}
              fill={i < num ? '#8B5CF6' : '#FFFFFF'}
              stroke="#5B21B6"
              strokeWidth="2"
            />
          ))}
        </svg>
      </div>
    );
  }

  if (config.mode === 'shade_pizza') {
    return (
      <div className="p-4 rounded-2xl bg-[#FAF8F5] border-2 border-violet-200 space-y-3">
        <p className="text-xs sm:text-sm font-black text-violet-800 text-center">
          👆 Chạm vào từng miếng bánh bên phải để tô màu (đã tô: {shadedIndices.length}/{config.targetDen})
        </p>
        <div className="flex items-center justify-center gap-6 flex-wrap">
          <div className="flex flex-col items-center gap-1">
            <FractionCircleSvg
              num={config.referenceNum}
              den={config.referenceDen}
              size={112}
              fill="#14B8A6"
              stroke="#0F766E"
            />
            <span className="text-sm font-black text-teal-800">
              Mẫu: {config.referenceNum}/{config.referenceDen}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <InteractivePizzaSvg
              den={config.targetDen}
              shadedIndices={shadedIndices}
              onToggle={togglePart}
              size={120}
            />
            <span className="text-sm font-black text-violet-900">
              Bé tô: {shadedIndices.length}/{config.targetDen}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Default: shade_bar
  const guideX = 48 + (260 * config.referenceNum) / config.referenceDen;
  return (
    <div className="p-4 rounded-2xl bg-[#FAF8F5] border-2 border-violet-200 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs sm:text-sm font-black text-violet-800">
          👆 Chạm vào từng ô thanh dưới để tô màu (đã tô: {shadedIndices.length}/{config.targetDen})
        </span>
        {shadedIndices.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShadedIndices([]);
              onInteract();
            }}
            className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-600 cursor-pointer"
          >
            Xóa tô
          </button>
        )}
      </div>

      <svg viewBox="0 0 320 116" className="w-full max-w-md mx-auto h-auto select-none">
        {/* Reference bar */}
        <text x="6" y="30" className="fill-teal-800 text-[13px] font-black">
          {config.referenceNum}/{config.referenceDen}
        </text>
        {Array.from({ length: config.referenceDen }, (_, i) => (
          <rect
            key={`ref-${i}`}
            x={48 + i * (260 / config.referenceDen)}
            y={10}
            width={260 / config.referenceDen}
            height={36}
            fill={i < config.referenceNum ? '#14B8A6' : '#FFFFFF'}
            stroke="#0F766E"
            strokeWidth="2"
          />
        ))}

        {/* Interactive target bar */}
        <text x="6" y="88" className="fill-violet-800 text-[13px] font-black">
          {shadedIndices.length}/{config.targetDen}
        </text>
        {Array.from({ length: config.targetDen }, (_, i) => {
          const filled = shadedIndices.includes(i);
          return (
            <rect
              key={`tgt-${i}`}
              x={48 + i * (260 / config.targetDen)}
              y={66}
              width={260 / config.targetDen}
              height={42}
              fill={filled ? '#8B5CF6' : '#FFFFFF'}
              stroke="#5B21B6"
              strokeWidth="2"
              className="cursor-pointer transition-colors"
              onClick={() => togglePart(i)}
            />
          );
        })}

        {config.showGuideLine && (
          <line
            x1={guideX}
            y1="4"
            x2={guideX}
            y2="112"
            stroke="#E11D48"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        )}
      </svg>
    </div>
  );
};

function FractionCircleSvg({
  num,
  den,
  unequal = false,
  size = 88,
  fill = '#8B5CF6',
  stroke = '#5B21B6',
}: {
  num: number;
  den: number;
  unequal?: boolean;
  size?: number;
  fill?: string;
  stroke?: string;
}) {
  if (unequal) {
    // Deliberately unequal chord cut (smaller than half) to test fraction.unequal_parts_accepted
    return (
      <svg viewBox="0 0 80 80" style={{ width: size, height: size }}>
        <circle cx="40" cy="40" r="34" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
        <path d="M 18 14 A 34 34 0 0 0 18 66 Z" fill={fill} stroke={stroke} strokeWidth="2" />
      </svg>
    );
  }

  const slices = Array.from({ length: den }, (_, s) => {
    const startAngle = (s / den) * 2 * Math.PI - Math.PI / 2;
    const endAngle = ((s + 1) / den) * 2 * Math.PI - Math.PI / 2;
    const x1 = 40 + 34 * Math.cos(startAngle);
    const y1 = 40 + 34 * Math.sin(startAngle);
    const x2 = 40 + 34 * Math.cos(endAngle);
    const y2 = 40 + 34 * Math.sin(endAngle);
    const largeArc = 1 / den > 0.5 ? 1 : 0;
    const d = `M 40 40 L ${x1} ${y1} A 34 34 0 ${largeArc} 1 ${x2} ${y2} Z`;
    return { d, filled: s < num };
  });

  return (
    <svg viewBox="0 0 80 80" style={{ width: size, height: size }}>
      {slices.map((sl, si) => (
        <path
          key={si}
          d={sl.d}
          fill={sl.filled ? fill : '#FFFFFF'}
          stroke={stroke}
          strokeWidth="1.8"
        />
      ))}
    </svg>
  );
}

function InteractivePizzaSvg({
  den,
  shadedIndices,
  onToggle,
  size = 120,
}: {
  den: number;
  shadedIndices: number[];
  onToggle: (idx: number) => void;
  size?: number;
}) {
  const slices = Array.from({ length: den }, (_, s) => {
    const startAngle = (s / den) * 2 * Math.PI - Math.PI / 2;
    const endAngle = ((s + 1) / den) * 2 * Math.PI - Math.PI / 2;
    const x1 = 40 + 34 * Math.cos(startAngle);
    const y1 = 40 + 34 * Math.sin(startAngle);
    const x2 = 40 + 34 * Math.cos(endAngle);
    const y2 = 40 + 34 * Math.sin(endAngle);
    const largeArc = 1 / den > 0.5 ? 1 : 0;
    const d = `M 40 40 L ${x1} ${y1} A 34 34 0 ${largeArc} 1 ${x2} ${y2} Z`;
    return { d, filled: shadedIndices.includes(s) };
  });

  return (
    <svg viewBox="0 0 80 80" style={{ width: size, height: size }} className="select-none">
      {slices.map((sl, si) => (
        <path
          key={si}
          d={sl.d}
          fill={sl.filled ? '#8B5CF6' : '#FFFFFF'}
          stroke="#5B21B6"
          strokeWidth="1.8"
          className="cursor-pointer transition-colors hover:opacity-85"
          onClick={() => onToggle(si)}
        />
      ))}
    </svg>
  );
}
