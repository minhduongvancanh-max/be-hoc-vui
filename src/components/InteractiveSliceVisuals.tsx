import React, { useEffect, useState } from 'react';
import { Play, RotateCcw, Scissors, Sparkles, Volume2 } from 'lucide-react';
import {
  InteractiveFractionConfig,
  InteractiveTenFrameConfig,
  MicroLessonConfig,
} from '../types';
import {
  playBalanceChime,
  playBasketDropSound,
  playPopSound,
  playSliceSound,
  unlockAudio,
} from '../utils/sound';
import './BimMascot.css';
import { BimAccessoryContext } from './BimAccessoryContext';
import { unlockSpeechAudio } from '../utils/speech';

const COUNT_WORDS = ['Một!', 'Hai!', 'Ba!', 'Bốn!', 'Năm!', 'Sáu!', 'Bảy!', 'Tám!', 'Chín!', 'Mười!'];

export const BimMascot: React.FC<{
  mood?: 'hello' | 'clap' | 'think' | 'encourage' | 'wave' | 'talk';
  line?: string;
  size?: 'sm' | 'md' | 'lg';
  isSpeaking?: boolean;
  onReplay?: () => void;
}> = ({ mood = 'hello', line, size = 'md', isSpeaking = false, onReplay }) => {
  const accessory = React.useContext(BimAccessoryContext);
  const dim = size === 'sm' ? 'w-14 h-14' : size === 'lg' ? 'w-28 h-28' : 'w-20 h-20';
  const talking = isSpeaking || mood === 'talk';
  const happy = mood === 'clap';

  return (
    <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#fff9e9] border-2 border-teal-200/90 shadow-2xs">
      <svg viewBox="0 0 128 128" className={`${dim} shrink-0 bim-dragon`} data-mood={mood}
        data-speaking={talking} data-accessory={accessory || undefined} role="img" aria-label="Rồng Bim">
        <ellipse cx="64" cy="118" rx="38" ry="4" fill="#42756a" opacity=".16" />
        <g className="dragon-body" stroke="#155954" strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round">
          <g className="dragon-tail">
            <path fill="#29baa3" d="M79 96Q100 111 111 91Q117 84 114 76C127 81 121 104 108 111Q93 120 76 108Z" />
            <path fill="#ffbd4d" d="m110 84 2-15 8 10-2 8Z" />
          </g>
          <g className="dragon-wing">
            <path fill="#52ceb3" d="M82 77Q92 55 108 56Q104 67 107 73Q98 70 96 83Q88 78 82 88Z" />
            <path fill="#ffd78a" d="M86 80Q94 66 102 62L96 76Q91 72 86 80Z" stroke="none" />
          </g>
          <path fill="#32c8ac" d="M47 69Q34 80 37 100Q32 108 33 115Q38 121 52 115Q66 120 78 113Q88 119 93 113Q92 108 86 104Q93 84 76 69Z" />
          <path fill="#fff0bf" stroke="none" d="M53 79Q64 73 74 84Q85 108 66 111Q44 110 48 92Z" />
          <path d="M54 96Q61 99 70 96M54 103Q62 106 71 102" fill="none" stroke="#edc886" strokeWidth="2" />
          <g className="dragon-head">
            <path fill="#28baa2" d="M42 42Q32 42 24 33Q23 47 31 54L23 55Q26 65 35 66M81 42Q94 41 99 32Q103 45 94 54L101 52Q101 63 92 66" />
            <path fill="#ffca63" d="m41 38-7-17 8 4 4-12 4 12 8-3-9 17Zm28-2 7-12-3-9 8 4 6-8 1 12 7 3-16 13Z" />
            <path fill="#49d4b5" d="M32 52Q34 33 55 32Q84 25 93 49Q97 58 92 69Q86 82 66 83Q48 85 36 76Q25 68 32 52Z" />
            <path fill="#a7edd1" stroke="none" d="M38 48Q44 35 58 36Q61 38 56 40Q46 40 41 49Z" />
            <ellipse cx="41" cy="66" rx="6" ry="3" fill="#f99e95" stroke="none" />
            <ellipse cx="83" cy="65" rx="6" ry="3" fill="#f99e95" stroke="none" />
            <g className="dragon-eyes">
              {happy ? <path d="M43 57q5-8 10 0m16-1q5-8 10 0" fill="none" /> :
                [48, 74].map(x => <g key={x}>
                  <ellipse cx={x} cy="55" rx="5.2" ry="7.3" fill="#173e40" stroke="none" />
                  <circle cx={x + 1.7} cy="52.5" r="2" fill="#fff" stroke="none" />
                </g>)}
            </g>
            <path d="m46 44 5-1m19 0 6 1" fill="none" />
            {talking || happy
              ? <g className="dragon-mouth">
                  <path d="M53 67q9 4 18-1-3 16-13 9Z" fill="#713e42" />
                  <path d="M58 73q6-3 10-1-5 8-10 1" fill="#fa9293" stroke="none" />
                </g>
              : <path fill="none" d={mood === 'think' ? 'M58 70q4-2 9-1' : 'M53 66q8 9 18-1'} />}
            {accessory === 'crown' && <g>
              <path d="m48 31-4-14 10 6 6-14 7 13 11-8-2 17q-13-3-28 0Z" fill="#ffc346" stroke="#92551c" />
              <path d="m57 23 3-4 4 4-3 4Z" fill="#ff7772" stroke="none" />
            </g>}
            {accessory === 'glasses' && <g stroke="#294b63" fill="#405c82">
              <path d="m35 51 5 1q8-4 17 0l-1 8q-9 8-15 0l-1-6m17 0q4-4 10 0l1-3q9-3 17 0l-2 9q-7 6-14 0l-2-6 0-2m18 0 6-3" />
              <path d="m43 55 5-2m22 1 5-2" stroke="#9ae2ea" strokeWidth="2" />
            </g>}
          </g>
          <path className="dragon-paw" fill="#49d4b5" d={mood === 'encourage'
            ? 'M76 83q6-8 16-3l10-1q7 2 0 5l-6 1q2 6-7 6l-12-1Z'
            : 'M77 83q8 0 11-9 1-5 4-3l1 4q4-4 5 0 2 9-9 16-8 5-12-1Z'} />
          {accessory === 'bow' && <g fill="#fb7674" stroke="#99474e">
            <path d="m60 83-12-5q-5 6-1 13l13-5 12 6q4-9 0-14Z" />
            <circle cx="60" cy="85" r="3.5" fill="#ffc486" />
          </g>}
        </g>
      </svg>

      {line && (
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-teal-700">
              Rồng Bim {talking ? '· đang nói...' : ''}
            </span>
            {onReplay && (
              <button
                type="button"
                onClick={onReplay}
                className="w-8 h-8 rounded-full bg-teal-100 hover:bg-teal-200 text-teal-800 flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-90"
                aria-label="Nghe lại lời Rồng Bim"
                title="Nghe lại"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-sm sm:text-base font-extrabold text-slate-800 leading-snug">
            {line}
          </p>
        </div>
      )}
    </div>
  );
};

/**
 * Interactive "Nghe – Nhìn – Chạm" Micro-Lesson Stage
 * - 1-tap Audio Unlock Gate ("Bắt đầu cùng Bim") for iOS Safari / Android Chrome
 * - Hands-on tap-to-count apples & swipe/tap-to-cut pizza with live balance scale
 */
export const MicroLessonCard: React.FC<{
  config: MicroLessonConfig;
  onStart: () => void;
  onSpeak?: (text: string, lang: 'vi-VN' | 'en-US') => void;
  isSpeaking?: boolean;
}> = ({ config, onStart, onSpeak, isSpeaking = false }) => {
  const [unlocked, setUnlocked] = useState(false);

  // Beat state for Lesson 1: Apple Basket (4 red + 3 green = 7)
  const [redCounted, setRedCounted] = useState(0);
  const [greenAdded, setGreenAdded] = useState(0);
  const [basketAnimKey, setBasketAnimKey] = useState(0);
  const [lastPopIdx, setLastPopIdx] = useState<number | null>(null);

  // Beat state for Lesson 2: Pizza Balance (1/2 = 2/4)
  const [pizzaCut, setPizzaCut] = useState(false);
  const [bimHasHalf, setBimHasHalf] = useState(false);
  const [quarterPicked, setQuarterPicked] = useState<number[]>([]);
  const [swipeStartX, setSwipeStartX] = useState<number | null>(null);

  const isAppleLesson = config.kind === 'ten_frame_add';

  const appleDone = redCounted >= 4 && greenAdded >= 3;
  const pizzaBalanced = bimHasHalf && quarterPicked.length === 2;

  const activeBimLine = (() => {
    if (isAppleLesson) {
      if (redCounted < 4) {
        return 'Chạm từng quả táo đỏ để đếm cùng Bim nào!';
      }
      if (greenAdded < 3) {
        return 'Giỏi quá! Giờ chạm táo xanh bỏ thêm vào giỏ nha!';
      }
      return 'Chuẩn luôn! 4 thêm 3 bằng 7 quả táo. Vào chơi thôi!';
    }
    if (!pizzaCut) {
      return 'Bim đói quá! Chạm hoặc vuốt đường nét đứt cắt đôi bánh nhé!';
    }
    if (!bimHasHalf) {
      return 'Tuyệt! Chạm 1 nửa bánh đặt sang đĩa của Bim nào!';
    }
    if (quarterPicked.length < 2) {
      return 'Bánh này có 4 miếng. Chạm chọn sao cho cân bằng với đĩa của Bim nha!';
    }
    if (quarterPicked.length > 2) {
      return 'Ồ hơi nhiều hơn rồi! Chạm bớt 1 miếng cho hai đĩa ngang bằng nhé!';
    }
    return 'Hai đĩa cân bằng rồi! 1/2 bằng hệt 2/4 luôn. Vào chơi thôi!';
  })();

  const activeBimMood: 'hello' | 'wave' | 'clap' | 'encourage' | 'think' = (() => {
    if ((isAppleLesson && appleDone) || (!isAppleLesson && pizzaBalanced)) return 'clap';
    if (!isAppleLesson && quarterPicked.length > 2) return 'encourage';
    return 'wave';
  })();

  function handleUnlockAndStart() {
    unlockAudio();
    unlockSpeechAudio();
    playPopSound(2);
    setUnlocked(true);
    const introPrompt = isAppleLesson
      ? 'Chạm từng quả táo đỏ để đếm cùng Bim nào!'
      : 'Bim đói quá! Chạm hoặc vuốt đường nét đứt cắt đôi bánh nhé!';
    onSpeak?.(introPrompt, 'vi-VN');
  }

  // Trigger voice guidance when moving to next beat inside the interactive stage
  useEffect(() => {
    if (!unlocked || !isAppleLesson) return;
    if (redCounted === 4 && greenAdded === 0) {
      const t = window.setTimeout(() => {
        onSpeak?.('Giỏi quá! Có 4 quả táo đỏ. Giờ chạm táo xanh bỏ thêm vào giỏ nha!', 'vi-VN');
      }, 450);
      return () => window.clearTimeout(t);
    }
    if (redCounted === 4 && greenAdded === 3) {
      playBalanceChime();
      const t = window.setTimeout(() => {
        onSpeak?.('Chuẩn luôn! 4 thêm 3 bằng 7 quả táo. Vào chơi cùng Bim nào!', 'vi-VN');
      }, 380);
      return () => window.clearTimeout(t);
    }
  }, [unlocked, isAppleLesson, redCounted, greenAdded]);

  useEffect(() => {
    if (!unlocked || isAppleLesson) return;
    if (pizzaCut && !bimHasHalf) {
      onSpeak?.('Xoẹt! Bánh tách đôi rồi. Chạm một nửa đặt lên đĩa của Bim nào!', 'vi-VN');
    } else if (bimHasHalf && quarterPicked.length === 0) {
      onSpeak?.('Bánh này có 4 miếng. Chạm chọn sao cho cân bằng với đĩa của Bim nha!', 'vi-VN');
    } else if (bimHasHalf && quarterPicked.length === 2) {
      playBalanceChime();
      onSpeak?.('Keng! Hai đĩa cân bằng rồi! Một phần hai bằng hệt hai phần tư!', 'vi-VN');
    } else if (bimHasHalf && quarterPicked.length > 2) {
      onSpeak?.('Hơi nhiều hơn rồi! Chạm bớt một miếng cho cân bằng nhé!', 'vi-VN');
    }
  }, [unlocked, isAppleLesson, pizzaCut, bimHasHalf, quarterPicked.length]);

  function handleTapRedApple(idx: number) {
    if (idx !== redCounted) return;
    const next = redCounted + 1;
    setRedCounted(next);
    setLastPopIdx(idx);
    playPopSound(next);
    onSpeak?.(COUNT_WORDS[next - 1] || String(next), 'vi-VN');
  }

  function handleTapGreenApple(idx: number) {
    if (redCounted < 4 || idx !== greenAdded) return;
    const next = greenAdded + 1;
    const total = 4 + next;
    setGreenAdded(next);
    setBasketAnimKey((k) => k + 1);
    setLastPopIdx(4 + idx);
    playBasketDropSound();
    onSpeak?.(COUNT_WORDS[total - 1] || String(total), 'vi-VN');
  }

  function handleCutPizza() {
    if (pizzaCut) return;
    playSliceSound();
    setPizzaCut(true);
  }

  function handlePickBimHalf() {
    if (!pizzaCut || bimHasHalf) return;
    playBasketDropSound();
    setBimHasHalf(true);
  }

  function handleToggleQuarter(qIdx: number) {
    if (!bimHasHalf) return;
    setQuarterPicked((prev) => {
      const exists = prev.includes(qIdx);
      const next = exists ? prev.filter((x) => x !== qIdx) : [...prev, qIdx];
      playPopSound(next.length + 1);
      return next;
    });
  }

  // Gate 0: 1-tap Audio Unlock screen so mobile Safari/Chrome ALWAYS plays Bim's voice
  if (!unlocked) {
    return (
      <div className="lesson-surface bg-[#FAF8F5] rounded-[2rem] border-2 border-teal-200 shadow-sm p-6 sm:p-8 flex flex-col items-center text-center space-y-5 animate-pop">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-black">
          <Sparkles className="w-3.5 h-3.5" />
          {config.title} · {config.durationLabel}
        </span>

        <BimMascot
          mood="wave"
          size="lg"
          line={
            isAppleLesson
              ? 'Chào bạn! Cùng Bim đếm táo bỏ giỏ nhé!'
              : 'Chào bạn! Cùng Bim cắt bánh pizza công bằng nhé!'
          }
        />

        <button
          type="button"
          onClick={handleUnlockAndStart}
          className="invite-glow btn-3d btn-shine min-h-[64px] px-8 py-4 rounded-3xl bg-gradient-to-b from-teal-400 to-teal-600 border-teal-700 text-white font-black text-lg sm:text-xl inline-flex items-center gap-3 cursor-pointer shadow-lg"
        >
          <Volume2 className="w-7 h-7" />
          Bắt đầu cùng Bim
        </button>

        <button
          type="button"
          onClick={() => {
            unlockAudio();
            unlockSpeechAudio();
            onStart();
          }}
          className="text-xs font-bold text-slate-400 hover:text-slate-600 underline cursor-pointer"
        >
          Vào thẳng bài tập
        </button>
      </div>
    );
  }

  const scaleTiltDeg = !bimHasHalf
    ? 0
    : quarterPicked.length < 2
    ? -10 + quarterPicked.length * 4
    : quarterPicked.length === 2
    ? 0
    : 8;

  return (
    <div className="lesson-surface bg-[#FAF8F5] rounded-[2rem] border-2 border-teal-200 shadow-sm p-4 sm:p-6 space-y-4 animate-pop">
      {/* Top minimal bar: title + big speaker replay */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-black">
          <Sparkles className="w-3.5 h-3.5" />
          {isAppleLesson ? 'Nhiệm vụ: Giỏ táo của Bim' : 'Nhiệm vụ: Chia pizza công bằng'}
        </span>
        {onSpeak && (
          <button
            type="button"
            onClick={() => onSpeak(activeBimLine, 'vi-VN')}
            className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white border-2 border-teal-300 text-teal-800 font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer shadow-2xs active:scale-95"
          >
            <Volume2 className="w-5 h-5" />
            Nghe lại
          </button>
        )}
      </div>

      {/* Main interactive stage */}
      {isAppleLesson ? (
        <div className="p-4 rounded-2xl bg-white border-2 border-amber-200/90 flex flex-col items-center gap-4">
          {/* 10-frame Apple Basket */}
          <div
            key={`basket-${basketAnimKey}`}
            className={`grid grid-cols-5 gap-2 p-3 rounded-2xl bg-amber-50/70 border-2 border-amber-300 ${
              basketAnimKey > 0 ? 'basket-jiggle' : ''
            }`}
          >
            {Array.from({ length: 10 }, (_, idx) => {
              const isRedSlot = idx < 4;
              const isRedTapped = isRedSlot && idx < redCounted;
              const isNextRed = isRedSlot && idx === redCounted;
              const isGreenInBasket = idx >= 4 && idx < 4 + greenAdded;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!isNextRed}
                  onClick={() => handleTapRedApple(idx)}
                  aria-label={isNextRed ? `Chạm quả táo số ${idx + 1}` : `Ô ${idx + 1}`}
                  className={`w-13 h-13 sm:w-15 sm:h-15 rounded-xl border-2 flex items-center justify-center relative transition-all ${
                    isNextRed
                      ? 'bg-rose-50 border-teal-500 invite-glow cursor-pointer'
                      : isRedTapped || isGreenInBasket
                      ? 'bg-white border-amber-300'
                      : 'bg-white/70 border-slate-200'
                  } ${lastPopIdx === idx ? 'apple-bounce' : ''}`}
                >
                  {isRedSlot && (
                    <div className={isRedTapped ? 'opacity-100 scale-105' : 'opacity-65'}>
                      <ItemSvg kind="apple_red" />
                    </div>
                  )}
                  {isGreenInBasket && <ItemSvg kind="apple_green" />}
                  {(isRedTapped || isGreenInBasket) && (
                    <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-black flex items-center justify-center shadow-xs">
                      {idx + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Green apples tray waiting to be tapped into the basket */}
          {redCounted >= 4 && !appleDone && (
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-50 border-2 border-dashed border-emerald-300">
              <span className="text-xs font-black text-emerald-800">Chạm bỏ vào giỏ:</span>
              {[0, 1, 2].map((gIdx) => {
                const used = gIdx < greenAdded;
                const isNextGreen = gIdx === greenAdded;
                return (
                  <button
                    key={gIdx}
                    type="button"
                    disabled={!isNextGreen}
                    onClick={() => handleTapGreenApple(gIdx)}
                    aria-label={`Thêm táo xanh ${gIdx + 1}`}
                    className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center transition-all ${
                      used
                        ? 'opacity-20 scale-75 bg-white border-slate-200'
                        : isNextGreen
                        ? 'bg-white border-emerald-500 invite-glow cursor-pointer'
                        : 'bg-white border-emerald-200 opacity-80'
                    }`}
                  >
                    <ItemSvg kind="apple_green" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Live equation badge */}
          <div className="flex items-center gap-2 text-xl sm:text-2xl font-black">
            <span className="px-3.5 py-1.5 rounded-xl bg-rose-100 text-rose-700 border border-rose-200">
              {redCounted}
            </span>
            <span className="text-slate-500">+</span>
            <span className="px-3.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200">
              {greenAdded}
            </span>
            <span className="text-slate-500">=</span>
            <span
              className={`px-4 py-1.5 rounded-xl border-2 transition-all ${
                appleDone
                  ? 'bg-amber-100 text-amber-900 border-amber-400 scale-110'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {appleDone ? '7' : redCounted + greenAdded}
            </span>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-white border-2 border-violet-200/90 flex flex-col items-center gap-4">
          {!bimHasHalf ? (
            <div className="flex flex-col items-center gap-3 w-full">
              {/* Interactive whole/halved pizza */}
              <div
                onPointerDown={(e) => setSwipeStartX(e.clientX)}
                onPointerUp={(e) => {
                  if (swipeStartX !== null && Math.abs(e.clientX - swipeStartX) > 20) {
                    handleCutPizza();
                  }
                  setSwipeStartX(null);
                }}
                className="relative flex items-center justify-center gap-3 py-2 select-none"
              >
                <button
                  type="button"
                  onClick={pizzaCut ? handlePickBimHalf : handleCutPizza}
                  className={`relative cursor-pointer transition-transform active:scale-95 ${
                    pizzaCut ? 'invite-glow rounded-full p-1' : ''
                  }`}
                  aria-label={pizzaCut ? 'Chọn nửa bánh cho Bim' : 'Cắt đôi bánh pizza'}
                >
                  <svg viewBox="0 0 180 140" className="w-56 sm:w-64 h-auto">
                    {/* Left half */}
                    <g transform={pizzaCut ? 'translate(-8, 0)' : 'translate(0, 0)'} className="transition-all duration-300">
                      <path d="M 90 15 A 55 55 0 0 0 90 125 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="5" />
                      <circle cx="65" cy="52" r="7" fill="#EF4444" />
                      <circle cx="56" cy="82" r="6" fill="#EF4444" />
                      <circle cx="76" cy="98" r="5.5" fill="#16A34A" />
                    </g>
                    {/* Right half */}
                    <g transform={pizzaCut ? 'translate(8, 0)' : 'translate(0, 0)'} className="transition-all duration-300">
                      <path d="M 90 15 A 55 55 0 0 1 90 125 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="5" />
                      <circle cx="114" cy="52" r="7" fill="#EF4444" />
                      <circle cx="122" cy="82" r="6" fill="#EF4444" />
                      <circle cx="105" cy="96" r="5.5" fill="#16A34A" />
                    </g>
                    {/* Glowing dashed cut line */}
                    {!pizzaCut && (
                      <line
                        x1="90"
                        y1="6"
                        x2="90"
                        y2="134"
                        stroke="#0D9488"
                        strokeWidth="4"
                        strokeDasharray="7 5"
                      />
                    )}
                  </svg>
                </button>
              </div>

              {!pizzaCut ? (
                <button
                  type="button"
                  onClick={handleCutPizza}
                  className="invite-glow min-h-[52px] px-6 py-2.5 rounded-2xl bg-teal-600 text-white font-black text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  <Scissors className="w-5 h-5" />
                  Cắt đôi bánh!
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePickBimHalf}
                  className="invite-glow min-h-[52px] px-6 py-2.5 rounded-2xl bg-amber-500 text-white font-black text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  Đặt 1/2 lên đĩa của Bim
                </button>
              )}
            </div>
          ) : (
            <div className="w-full flex flex-col items-center gap-4">
              {/* Interactive Balance Scale */}
              <div className="w-full max-w-sm flex flex-col items-center">
                <div
                  className="w-full flex items-end justify-between px-4 transition-transform duration-300"
                  style={{ transform: `rotate(${scaleTiltDeg}deg)` }}
                >
                  {/* Left Plate: Bim's 1/2 */}
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-24 h-16 rounded-2xl bg-teal-50 border-2 border-teal-400 flex items-center justify-center">
                      <svg viewBox="0 0 80 80" className="w-14 h-14">
                        <path d="M 40 10 A 30 30 0 0 0 40 70 Z" fill="#14B8A6" stroke="#0F766E" strokeWidth="3" />
                        <path d="M 40 10 A 30 30 0 0 1 40 70 Z" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" />
                      </svg>
                    </div>
                    <span className="text-xs font-black text-teal-800 bg-teal-100 px-2.5 py-0.5 rounded-full">
                      Đĩa Bim: 1/2
                    </span>
                  </div>

                  {/* Right Plate: Kid's quarters */}
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={`w-24 h-16 rounded-2xl border-2 flex items-center justify-center transition-colors ${
                        pizzaBalanced
                          ? 'bg-amber-100 border-amber-500 shadow-md'
                          : 'bg-amber-50 border-amber-300'
                      }`}
                    >
                      <svg viewBox="0 0 80 80" className="w-14 h-14">
                        {[
                          'M 40 40 L 40 10 A 30 30 0 0 0 10 40 Z',
                          'M 40 40 L 10 40 A 30 30 0 0 0 40 70 Z',
                          'M 40 40 L 40 70 A 30 30 0 0 0 70 40 Z',
                          'M 40 40 L 70 40 A 30 30 0 0 0 40 10 Z',
                        ].map((d, i) => (
                          <path
                            key={i}
                            d={d}
                            fill={quarterPicked.includes(i) ? '#F59E0B' : '#FFFFFF'}
                            stroke="#B45309"
                            strokeWidth="2.2"
                          />
                        ))}
                      </svg>
                    </div>
                    <span className="text-xs font-black text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                      Đĩa bạn: {quarterPicked.length}/4
                    </span>
                  </div>
                </div>
                {/* Balance beam */}
                <div className="w-56 h-2 rounded-full bg-slate-400 mt-1" />
                <div className="w-0 h-0 border-l-[14px] border-r-[14px] border-b-[18px] border-l-transparent border-r-transparent border-b-slate-500" />
              </div>

              {/* 4 clickable pizza slices */}
              <div className="flex items-center gap-2.5 flex-wrap justify-center">
                {[0, 1, 2, 3].map((qIdx) => {
                  const picked = quarterPicked.includes(qIdx);
                  const invite = !pizzaBalanced && !picked && quarterPicked.length < 2 && qIdx === quarterPicked.length;
                  return (
                    <button
                      key={qIdx}
                      type="button"
                      onClick={() => handleToggleQuarter(qIdx)}
                      className={`min-w-[64px] min-h-[56px] px-3 py-2 rounded-2xl border-2 font-black text-sm cursor-pointer transition-all active:scale-95 ${
                        picked
                          ? 'bg-amber-400 border-amber-600 text-white shadow-sm'
                          : invite
                          ? 'bg-amber-50 border-teal-500 text-amber-900 invite-glow'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      🍕 Miếng {qIdx + 1}
                    </button>
                  );
                })}
              </div>

              {pizzaBalanced && (
                <div className="px-5 py-2 rounded-2xl bg-amber-100 border-2 border-amber-400 text-xl font-black text-amber-900 animate-pop">
                  ✨ 1/2 = 2/4 (Cân bằng hệt nhau!)
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <BimMascot
        mood={activeBimMood}
        line={activeBimLine}
        isSpeaking={isSpeaking}
        onReplay={onSpeak ? () => onSpeak(activeBimLine, 'vi-VN') : undefined}
      />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => {
            setRedCounted(0);
            setGreenAdded(0);
            setPizzaCut(false);
            setBimHasHalf(false);
            setQuarterPicked([]);
            playPopSound(1);
          }}
          className="min-h-[48px] px-4 py-2 rounded-2xl bg-white border border-slate-200 text-slate-600 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Chơi lại màn giảng
        </button>

        <button
          type="button"
          onClick={onStart}
          className={`min-h-[56px] px-7 py-3 rounded-2xl font-black text-base inline-flex items-center gap-2 cursor-pointer shadow-sm ml-auto transition-all ${
            (isAppleLesson && appleDone) || (!isAppleLesson && pizzaBalanced)
              ? 'invite-glow bg-[#F97316] hover:bg-[#EA580C] text-white'
              : 'bg-teal-600 hover:bg-teal-700 text-white'
          }`}
        >
          <Play className="w-5 h-5 fill-current" />
          {config.ctaLabel}
        </button>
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
