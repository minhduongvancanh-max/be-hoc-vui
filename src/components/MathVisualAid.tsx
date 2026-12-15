import React from 'react';
import { CountingObjects } from './CountingObjects';
import { Volume2 } from 'lucide-react';
import {
  FractionItemAid,
  RectVisualAid,
  SpellingAid,
  TenFrameAid,
  VerticalMathAid,
} from '../types';

interface MathVisualAidProps {
  verticalMath?: VerticalMathAid;
  tenFrame?: TenFrameAid;
  rectVisual?: RectVisualAid;
  fractionVisual?: FractionItemAid[];
  spelling?: SpellingAid;
  showCarryHints?: boolean;
  showAnswer?: boolean;
  onSpeak?: (text: string, lang: 'vi-VN' | 'en-US', rate?: number) => void;
}

function getDigits(n: number, len: number): string[] {
  return String(n).padStart(len, ' ').split('');
}

export const MathVisualAid: React.FC<MathVisualAidProps> = ({
  verticalMath,
  tenFrame,
  rectVisual,
  fractionVisual,
  spelling,
  showCarryHints = false,
  showAnswer = false,
  onSpeak,
}) => {
  if (!verticalMath && !tenFrame && !rectVisual && !fractionVisual && !spelling) {
    return null;
  }

  return (
    <div className="space-y-3">
      {/* 1. VERTICAL COLUMN MATH (Đặt tính dọc có nhớ) */}
      {verticalMath && (() => {
        const { a, b, op } = verticalMath;
        const ans = op === '+' ? a + b : a - b;
        const maxLen = Math.max(String(a).length, String(b).length, String(ans).length);
        const da = getDigits(a, maxLen);
        const db = getDigits(b, maxLen);
        const dans = getDigits(ans, maxLen);

        // Compute carries/borrows for each column from right to left
        const carries: string[] = Array(maxLen).fill('');
        if (op === '+') {
          let carry = 0;
          for (let i = maxLen - 1; i >= 0; i--) {
            const x = Number(da[i].trim() || '0');
            const y = Number(db[i].trim() || '0');
            if (x + y + carry >= 10) {
              carry = 1;
              if (i - 1 >= 0) carries[i - 1] = '+1';
            } else {
              carry = 0;
            }
          }
        } else {
          let borrow = 0;
          for (let i = maxLen - 1; i >= 0; i--) {
            const x = Number(da[i].trim() || '0');
            const y = Number(db[i].trim() || '0') + borrow;
            if (x < y) {
              borrow = 1;
              if (i - 1 >= 0) carries[i - 1] = 'nhớ 1';
            } else {
              borrow = 0;
            }
          }
        }

        const colHeaders = maxLen === 3 ? ['Trăm', 'Chục', 'Đ.vị'] : ['Chục', 'Đ.vị'];

        return (
          <div className="py-4 px-5 rounded-2xl bg-[#FFFDF7] border-2 border-amber-200/80 flex flex-col items-center">
            <p className="text-[11px] font-black uppercase tracking-wider text-amber-700 mb-2">
              📐 Đặt tính thẳng cột {showCarryHints ? '· Có đánh dấu nhớ' : ''}
            </p>
            <div className="inline-block font-mono">
              {/* Column names */}
              <div className="flex items-center justify-end gap-3 mb-1 pl-8">
                {colHeaders.slice(colHeaders.length - maxLen).map((h) => (
                  <span key={h} className="w-10 text-center text-[10px] font-sans font-extrabold text-slate-400">
                    {h}
                  </span>
                ))}
              </div>

              {/* Carry / Borrow markers when hint or answer shown */}
              {showCarryHints && (
                <div className="flex items-center justify-end gap-3 mb-0.5 pl-8">
                  {carries.map((c, idx) => (
                    <span
                      key={idx}
                      className="w-10 text-center text-[11px] font-sans font-black text-rose-500 h-4"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}

              {/* Row A */}
              <div className="flex items-center justify-end gap-3 pl-8">
                {da.map((ch, idx) => (
                  <span key={idx} className="w-10 text-center text-3xl font-black text-slate-800">
                    {ch}
                  </span>
                ))}
              </div>

              {/* Row B with operator */}
              <div className="flex items-center justify-end gap-3">
                <span className="w-5 text-center text-3xl font-black text-sky-600">
                  {op === '+' ? '+' : '−'}
                </span>
                {db.map((ch, idx) => (
                  <span key={idx} className="w-10 text-center text-3xl font-black text-slate-800">
                    {ch}
                  </span>
                ))}
              </div>

              {/* Divider bar */}
              <div className="h-1 bg-slate-800 rounded-full my-1.5 ml-6" />

              {/* Answer row */}
              <div className="flex items-center justify-end gap-3 pl-8">
                {dans.map((ch, idx) => (
                  <span
                    key={idx}
                    className={`w-10 text-center text-3xl font-black ${
                      showAnswer ? 'text-emerald-600' : 'text-slate-300'
                    }`}
                  >
                    {showAnswer ? ch : '?'}
                  </span>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2. TEN-FRAME VISUAL COUNTERS (Lớp 1 gộp tròn 10) */}
      {tenFrame?.visualObject && <CountingObjects key={tenFrame.visualObject} object={tenFrame.visualObject} a={tenFrame.op==='+' ? tenFrame.a : tenFrame.a-tenFrame.b} b={tenFrame.b}/>}
      {tenFrame && !tenFrame.visualObject && tenFrame.op === '+' && tenFrame.a + tenFrame.b <= 20 && (() => {
        const totalSlots = 20;
        const cells = Array.from({ length: totalSlots }, (_, idx) => {
          if (idx < tenFrame.a) return 'a';
          if (idx < tenFrame.a + tenFrame.b) return 'b';
          return 'empty';
        });

        return (
          <div className="py-4 px-4 rounded-2xl bg-sky-50/70 border-2 border-sky-200/80 space-y-2.5">
            <p className="text-xs font-black text-sky-800 text-center">
              🔵 {tenFrame.a} chấm xanh  +  🟠 {tenFrame.b} chấm cam (mỗi khung đủ 10 ô)
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {[0, 10].map((offset) => (
                <div
                  key={offset}
                  className="grid grid-cols-5 gap-1.5 p-2 rounded-xl bg-white border-2 border-sky-200 shadow-2xs"
                >
                  {cells.slice(offset, offset + 10).map((kind, i) => (
                    <div
                      key={i}
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center"
                    >
                      {kind === 'a' && <span className="w-5 h-5 rounded-full bg-sky-500 shadow-xs" />}
                      {kind === 'b' && <span className="w-5 h-5 rounded-full bg-amber-400 shadow-xs" />}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* 3. RECTANGLE PERIMETER / AREA SVG (Lớp 3) */}
      {rectVisual && (
        <div className="py-4 px-4 rounded-2xl bg-indigo-50/60 border-2 border-indigo-200/80 flex flex-col items-center gap-2">
          <span className="text-xs font-black text-indigo-800">
            {rectVisual.mode === 'perimeter'
              ? '📏 Chu vi = Độ dài đường viền cam đi vòng quanh hình'
              : '🟩 Diện tích = Phần bề mặt lưới ô vuông bên trong hình'}
          </span>
          <svg viewBox="0 0 270 124" className="w-64 h-28">
            <rect
              x="40"
              y="22"
              width="148"
              height="74"
              rx="6"
              fill={rectVisual.mode === 'area' ? '#A7F3D0' : '#FFFFFF'}
              stroke={rectVisual.mode === 'perimeter' ? '#F97316' : '#059669'}
              strokeWidth={rectVisual.mode === 'perimeter' ? '5' : '3'}
            />
            {rectVisual.mode === 'area' && (
              <g stroke="#34D399" strokeWidth="1" opacity="0.75">
                {[65, 90, 114, 139, 164].map((x) => (
                  <line key={x} x1={x} y1="22" x2={x} y2="96" />
                ))}
                {[47, 72].map((y) => (
                  <line key={y} x1="40" y1={y} x2="188" y2={y} />
                ))}
              </g>
            )}
            <text x="114" y="15" textAnchor="middle" className="fill-slate-800 text-[12px] font-black">
              Dài {rectVisual.length} {rectVisual.unit || 'cm'}
            </text>
            <text x="195" y="63" textAnchor="start" className="fill-slate-800 text-[12px] font-black">
              Rộng {rectVisual.width} {rectVisual.unit || 'cm'}
            </text>
          </svg>
        </div>
      )}

      {/* 4. FRACTION PIE SVG (Lớp 4) */}
      {fractionVisual && fractionVisual.length > 0 && (
        <div className="py-4 px-4 rounded-2xl bg-violet-50/60 border-2 border-violet-200/80 flex items-center justify-center gap-6 flex-wrap">
          {fractionVisual.map((f, idx) => {
            const slices = Array.from({ length: f.den }, (_, s) => {
              const startAngle = (s / f.den) * 2 * Math.PI - Math.PI / 2;
              const endAngle = ((s + 1) / f.den) * 2 * Math.PI - Math.PI / 2;
              const x1 = 40 + 34 * Math.cos(startAngle);
              const y1 = 40 + 34 * Math.sin(startAngle);
              const x2 = 40 + 34 * Math.cos(endAngle);
              const y2 = 40 + 34 * Math.sin(endAngle);
              const largeArc = 1 / f.den > 0.5 ? 1 : 0;
              const d = `M 40 40 L ${x1} ${y1} A 34 34 0 ${largeArc} 1 ${x2} ${y2} Z`;
              return { d, filled: s < f.num };
            });

            return (
              <div key={idx} className="flex flex-col items-center gap-1">
                <svg viewBox="0 0 80 80" className="w-20 h-20">
                  {slices.map((sl, si) => (
                    <path
                      key={si}
                      d={sl.d}
                      fill={sl.filled ? '#8B5CF6' : '#FFFFFF'}
                      stroke="#6D28D9"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>
                <span className="text-sm font-black text-violet-900">
                  {f.label || `${f.num}/${f.den}`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. VIETNAMESE SPELLING ASSISTANT (Trợ lý Đánh Vần Lớp 1–2) */}
      {spelling && (showCarryHints || showAnswer) && (
        <div className="p-4 rounded-2xl bg-amber-50/90 border-2 border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-black text-amber-800 uppercase tracking-wider">
              🗣️ Trợ lý Đánh vần Tiếng Việt
            </p>
            <div className="flex items-center gap-1.5 flex-wrap text-sm sm:text-base font-black">
              <span className="px-2.5 py-1 rounded-xl bg-sky-100 text-sky-800 whitespace-nowrap">
                Âm đầu: {showAnswer ? spelling.onset : '?'}
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-slate-400">+</span>
                <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800">
                  Vần: {spelling.rhyme}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-slate-400">+</span>
                <span className="px-2.5 py-1 rounded-xl bg-rose-100 text-rose-800">
                  Thanh: {spelling.tone}
                </span>
              </span>
              {showAnswer && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="text-slate-400">=</span>
                  <span className="px-3 py-1 rounded-xl bg-amber-400 text-white">
                    {spelling.word}
                  </span>
                </span>
              )}
            </div>
          </div>

          {onSpeak && (
            <button
              type="button"
              onClick={() => onSpeak(spelling.speakSteps, 'vi-VN', 0.72)}
              className="btn-3d px-4 py-2 rounded-2xl bg-amber-500 border-amber-700 text-white font-black text-xs inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Nghe đánh vần
            </button>
          )}
        </div>
      )}
    </div>
  );
};
