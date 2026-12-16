import React from 'react';
import { CountingObjects } from './CountingObjects';
import { Volume2 } from 'lucide-react';
import {
  BalanceScaleAid,
  ClockVisualAid,
  FractionItemAid,
  NumberLineAid,
  RectVisualAid,
  SpellingAid,
  TenFrameAid,
  ThreeGroupAid,
  VerticalMathAid,
} from '../types';

interface MathVisualAidProps {
  verticalMath?: VerticalMathAid;
  tenFrame?: TenFrameAid;
  rectVisual?: RectVisualAid;
  fractionVisual?: FractionItemAid[];
  spelling?: SpellingAid;
  balanceScale?: BalanceScaleAid;
  numberLine?: NumberLineAid;
  clockVisual?: ClockVisualAid;
  threeGroupVisual?: ThreeGroupAid;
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
  balanceScale,
  numberLine,
  clockVisual,
  threeGroupVisual,
  showCarryHints = false,
  showAnswer = false,
  onSpeak,
}) => {
  if (
    !verticalMath &&
    !tenFrame &&
    !rectVisual &&
    !fractionVisual &&
    !spelling &&
    !balanceScale &&
    !numberLine &&
    !clockVisual &&
    !threeGroupVisual
  ) {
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
      {tenFrame?.visualObject && (
        <CountingObjects
          key={`${tenFrame.visualObject}-${tenFrame.a}-${tenFrame.b}-${tenFrame.op}`}
          object={tenFrame.visualObject}
          a={tenFrame.a}
          b={tenFrame.b}
          op={tenFrame.op}
        />
      )}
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

      {/* 6. BALANCE SCALE SVG (Cân thăng bằng so sánh) */}
      {balanceScale && (() => {
        const tilt = showAnswer
          ? balanceScale.leftVal > balanceScale.rightVal
            ? -8
            : balanceScale.leftVal < balanceScale.rightVal
            ? 8
            : 0
          : 0;
        return (
          <div className="py-3 px-4 rounded-2xl bg-[#FFFDF7] border-2 border-amber-200/80 flex flex-col items-center">
            <p className="text-[11px] font-black uppercase tracking-wider text-amber-700 mb-1">
              ⚖️ Cân thăng bằng so sánh
            </p>
            <svg viewBox="0 0 280 120" className="w-full max-w-[280px] h-auto" aria-label="Cân thăng bằng">
              {/* Base */}
              <polygon points="122,110 158,110 146,85 134,85" fill="#8c5829" stroke="#3c210b" strokeWidth="2.5" />
              <rect x="136" y="34" width="8" height="54" rx="3" fill="#b87e48" stroke="#3c210b" strokeWidth="2" />
              {/* Beam */}
              <g transform={`rotate(${tilt} 140 38)`}>
                <rect x="38" y="33" width="204" height="10" rx="5" fill="#facc15" stroke="#854d0e" strokeWidth="2.5" />
                <circle cx="140" cy="38" r="7" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
                {/* Left Pan */}
                <line x1="62" y1="43" x2="48" y2="74" stroke="#78350f" strokeWidth="2" />
                <line x1="62" y1="43" x2="76" y2="74" stroke="#78350f" strokeWidth="2" />
                <rect x="26" y="72" width="72" height="26" rx="8" fill="#dbeafe" stroke="#2563eb" strokeWidth="2.5" />
                <text x="62" y="89" textAnchor="middle" fontSize="13" fontWeight="900" fill="#1e3a8a">
                  {balanceScale.leftExpr}
                </text>
                {/* Right Pan */}
                <line x1="218" y1="43" x2="204" y2="74" stroke="#78350f" strokeWidth="2" />
                <line x1="218" y1="43" x2="232" y2="74" stroke="#78350f" strokeWidth="2" />
                <rect x="182" y="72" width="72" height="26" rx="8" fill="#dcfce7" stroke="#16a34a" strokeWidth="2.5" />
                <text x="218" y="89" textAnchor="middle" fontSize="13" fontWeight="900" fill="#14532d">
                  {balanceScale.rightExpr}
                </text>
              </g>
            </svg>
          </div>
        );
      })()}

      {/* 7. NUMBER LINE SVG (Trục số tìm số còn thiếu) */}
      {numberLine && (() => {
        const span = Math.max(1, numberLine.max - numberLine.min);
        const toX = (v: number) => 24 + ((v - numberLine.min) / span) * 232;
        const x1 = toX(numberLine.start);
        const x2 = toX(numberLine.target);
        const midX = (x1 + x2) / 2;
        return (
          <div className="py-3 px-4 rounded-2xl bg-[#F0F9FF] border-2 border-sky-200/80 flex flex-col items-center">
            <p className="text-[11px] font-black uppercase tracking-wider text-sky-700 mb-1">
              📏 Trục số trực quan
            </p>
            <svg viewBox="0 0 280 78" className="w-full max-w-[280px] h-auto" aria-label="Trục số">
              <line x1="18" y1="54" x2="262" y2="54" stroke="#0369a1" strokeWidth="3" strokeLinecap="round" />
              {/* Jump arc */}
              <path
                d={`M ${x1} 50 Q ${midX} 10 ${x2} 50`}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="3"
                strokeDasharray="5 3"
              />
              {numberLine.stepLabel && (
                <text x={midX} y="18" textAnchor="middle" fontSize="12" fontWeight="900" fill="#b45309">
                  {numberLine.stepLabel}
                </text>
              )}
              <circle cx={x1} cy="54" r="6" fill="#0ea5e9" stroke="#fff" strokeWidth="2" />
              <text x={x1} y="73" textAnchor="middle" fontSize="12" fontWeight="900" fill="#0c4a6e">
                {numberLine.hideStart && !showAnswer ? '?' : numberLine.start}
              </text>
              <circle cx={x2} cy="54" r="6" fill="#10b981" stroke="#fff" strokeWidth="2" />
              <text x={x2} y="73" textAnchor="middle" fontSize="12" fontWeight="900" fill="#065f46">
                {numberLine.hideTarget && !showAnswer ? '?' : numberLine.target}
              </text>
            </svg>
          </div>
        );
      })()}

      {/* 8. CLOCK SVG (Đồng hồ quay kim) */}
      {clockVisual && (() => {
        const hourAngle = ((clockVisual.hour % 12) + clockVisual.minute / 60) * 30 - 90;
        const minAngle = clockVisual.minute * 6 - 90;
        const hx = 60 + 24 * Math.cos((hourAngle * Math.PI) / 180);
        const hy = 60 + 24 * Math.sin((hourAngle * Math.PI) / 180);
        const mx = 60 + 36 * Math.cos((minAngle * Math.PI) / 180);
        const my = 60 + 36 * Math.sin((minAngle * Math.PI) / 180);
        return (
          <div className="py-3 px-4 rounded-2xl bg-[#FFFDF7] border-2 border-indigo-200/80 flex flex-col items-center">
            <p className="text-[11px] font-black uppercase tracking-wider text-indigo-700 mb-1">
              🕒 Xem đồng hồ
            </p>
            <svg viewBox="0 0 120 120" className="w-28 h-28" aria-label="Đồng hồ">
              <circle cx="60" cy="60" r="54" fill="#fff" stroke="#4f46e5" strokeWidth="5" />
              {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n, idx) => {
                const ang = (idx * 30 - 90) * (Math.PI / 180);
                const nx = 60 + 42 * Math.cos(ang);
                const ny = 64 + 42 * Math.sin(ang);
                return (
                  <text key={n} x={nx} y={ny} textAnchor="middle" fontSize="10" fontWeight="900" fill="#334155">
                    {n}
                  </text>
                );
              })}
              <line x1="60" y1="60" x2={hx} y2={hy} stroke="#dc2626" strokeWidth="4.5" strokeLinecap="round" />
              <line x1="60" y1="60" x2={mx} y2={my} stroke="#2563eb" strokeWidth="3" strokeLinecap="round" />
              <circle cx="60" cy="60" r="4" fill="#1e293b" />
            </svg>
          </div>
        );
      })()}

      {/* 9. THREE GROUP VISUAL (3 nhóm đồ vật cộng/trừ 3 số) */}
      {threeGroupVisual && (
        <div className="py-3 px-4 rounded-2xl bg-[#F0FDF4] border-2 border-emerald-200/80 flex flex-wrap items-center justify-center gap-2">
          {threeGroupVisual.groups.map((g, idx) => (
            <React.Fragment key={idx}>
              {g.op && (
                <span className="text-xl font-black text-emerald-700 px-1">
                  {g.op === '+' ? '+' : '−'}
                </span>
              )}
              <div className="px-2.5 py-1.5 rounded-xl bg-white border border-emerald-200 shadow-xs flex flex-wrap gap-0.5 max-w-[110px] justify-center">
                {Array.from({ length: g.count }).map((_, i) => (
                  <span key={i} className="text-base leading-none">
                    {g.emoji}
                  </span>
                ))}
              </div>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};
