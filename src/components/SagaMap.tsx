import React, { useState } from 'react';
import { Crown, Gift, Lock, Play, Sparkles, Star, Trophy, Unlock, X } from 'lucide-react';
import { Grade, Lesson, LessonProgress, SubjectId } from '../types';
import { SUBJECTS } from '../data/curriculum';

interface SagaMapProps {
  grade: Grade;
  subject: SubjectId;
  onSelectSubject: (s: SubjectId) => void;
  onSelectGrade: (g: Grade) => void;
  lessons: Lesson[];
  progressMap: Record<string, LessonProgress>;
  avatar: string;
  accessory: string;
  freeMode: boolean;
  onToggleFreeMode: () => void;
  treasureClaimed: boolean;
  onClaimTreasure: () => void;
  onStartLesson: (lesson: Lesson) => void;
  onStartBonusStage: () => void;
  onStartCastleExam: () => void;
}

interface MapNode {
  key: string;
  stepNum: number;
  title: string;
  subtitle: string;
  kind: 'standard' | 'bonus' | 'boss' | 'treasure' | 'castle';
  stars: number;
  completed: boolean;
  unlocked: boolean;
  isCurrent: boolean;
  action: () => void;
}

const WORLD_THEMES: Record<
  SubjectId,
  { bgImage: string; stripeColor: string; label: string }
> = {
  math: {
    bgImage: '/images/map-math.jpg',
    stripeColor: '#FF6BB5',
    label: 'Toán',
  },
  vietnamese: {
    bgImage: '/images/map-vietnamese.jpg',
    stripeColor: '#FB923C',
    label: 'Tiếng Việt',
  },
  english: {
    bgImage: '/images/map-english.jpg',
    stripeColor: '#34D399',
    label: 'Tiếng Anh',
  },
};

export const SagaMap: React.FC<SagaMapProps> = ({
  grade,
  subject,
  onSelectSubject,
  onSelectGrade,
  lessons,
  progressMap,
  avatar,
  accessory,
  freeMode,
  onToggleFreeMode,
  treasureClaimed,
  onClaimTreasure,
  onStartLesson,
  onStartBonusStage,
  onStartCastleExam,
}) => {
  const [selectedNode, setSelectedNode] = useState<MapNode | null>(null);

  const meta = SUBJECTS[subject];
  const world = WORLD_THEMES[subject];
  const stdLessons = lessons.filter((l) => l.level === 'standard').sort((a, b) => a.order - b.order);
  const advLesson = lessons.find((l) => l.level === 'advanced');

  const std1 = stdLessons[0];
  const std2 = stdLessons[1];

  const p1 = std1 ? progressMap[std1.id] : undefined;
  const p2 = std2 ? progressMap[std2.id] : undefined;
  const pAdv = advLesson ? progressMap[advLesson.id] : undefined;

  const done1 = Boolean(p1);
  const done2 = Boolean(p2);
  const doneAdv = Boolean(pAdv);
  const completedStdCount = (done1 ? 1 : 0) + (done2 ? 1 : 0);

  // Order from Level 1 (bottom) -> Level 6 Castle (top), just like Candy Crush Saga
  const nodes: MapNode[] = [];

  if (std1) {
    nodes.push({
      key: std1.id,
      stepNum: 1,
      title: std1.title,
      subtitle: `Ải 1 · ${meta.name} Lớp ${grade} (Chuẩn Bộ GD)`,
      kind: 'standard',
      stars: p1?.stars || 0,
      completed: done1,
      unlocked: true,
      isCurrent: false,
      action: () => onStartLesson(std1),
    });
  }

  if (std2) {
    nodes.push({
      key: std2.id,
      stepNum: 2,
      title: std2.title,
      subtitle: `Ải 2 · ${meta.name} Lớp ${grade} (Chuẩn Bộ GD)`,
      kind: 'standard',
      stars: p2?.stars || 0,
      completed: done2,
      unlocked: freeMode || done1,
      isCurrent: false,
      action: () => onStartLesson(std2),
    });
  }

  nodes.push({
    key: `bonus-${grade}-${subject}`,
    stepNum: 3,
    title: subject === 'math' ? 'Luyện Toán Ngẫu Nhiên' : 'Trò chơi Ghép cặp & Sắp xếp câu',
    subtitle: `Ải 3 · Luyện phản xạ nhanh · Lớp ${grade}`,
    kind: 'bonus',
    stars: completedStdCount >= 2 ? 3 : 0,
    completed: completedStdCount >= 2 && doneAdv,
    unlocked: freeMode || done2,
    isCurrent: false,
    action: onStartBonusStage,
  });

  if (advLesson) {
    nodes.push({
      key: advLesson.id,
      stepNum: 4,
      title: advLesson.title,
      subtitle: `Ải Boss ✨ · Nâng cao & Tư duy Lớp ${grade}`,
      kind: 'boss',
      stars: pAdv?.stars || 0,
      completed: doneAdv,
      unlocked: freeMode || done2,
      isCurrent: false,
      action: () => onStartLesson(advLesson),
    });
  }

  const canOpenTreasure = !treasureClaimed && (freeMode || completedStdCount >= 2 || doneAdv);
  nodes.push({
    key: `treasure-${grade}-${subject}`,
    stepNum: 5,
    title: treasureClaimed ? 'Rương Kho Báu (Đã mở)' : 'Rương Kho Báu (+3 Sao ⭐)',
    subtitle: treasureClaimed
      ? 'Bé đã nhận phần thưởng chặng này!'
      : 'Mở rương nhận ngay +3 sao vàng!',
    kind: 'treasure',
    stars: treasureClaimed ? 3 : 0,
    completed: treasureClaimed,
    unlocked: canOpenTreasure || treasureClaimed,
    isCurrent: false,
    action: () => {
      if (canOpenTreasure) onClaimTreasure();
    },
  });

  nodes.push({
    key: `castle-${grade}-${subject}`,
    stepNum: 6,
    title: subject === 'math' ? `Kiểm tra cuối phần Toán · Lớp ${grade}` : `Lâu đài Thi thử · Lớp ${grade}`,
    subtitle: subject === 'math' ? '10 câu Toán · 10 phút' : '10 câu tổng hợp 3 môn · Thời gian 10 phút',
    kind: 'castle',
    stars: 0,
    completed: false,
    unlocked: freeMode || doneAdv || completedStdCount >= 2,
    isCurrent: false,
    action: onStartCastleExam,
  });

  const firstCurrent = nodes.find(n => (n.kind === 'standard' || n.kind === 'boss') && n.unlocked && !n.completed)
    ?? nodes.find(n => n.unlocked && !n.completed);
  if (firstCurrent) {
    firstCurrent.isCurrent = true;
  }

  // Gentle Candy-Crush center-winding S-curve going BOTTOM -> TOP
  const xCoords = [54, 46, 56, 44, 54, 48];
  const stepGap = 112;
  const topPad = 105;
  const bottomPad = 95;
  const mapHeight = topPad + bottomPad + (nodes.length - 1) * stepGap;

  function getY(idx: number) {
    // idx 0 is at bottom, last idx is at top
    return mapHeight - bottomPad - idx * stepGap;
  }

  return (
    <div className="relative w-full min-h-[calc(100vh-140px)] flex flex-col">
      {/* Compact Floating Subject & Grade Pills over Top of Map */}
      <div className="relative z-20 px-3 pt-3 pb-2 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          {/* 3 Subject Mini-World Chips */}
          <div className="flex items-center gap-1.5 bg-white/85 backdrop-blur-md p-1 rounded-full border-2 border-white shadow-md">
            {(['math', 'vietnamese', 'english'] as SubjectId[]).map((sid) => {
              const sm = SUBJECTS[sid];
              const active = sid === subject;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => onSelectSubject(sid)}
                  className={`px-2.5 py-1 rounded-full text-xs font-black inline-flex items-center gap-1 transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-[#FF4DA6] to-[#E11D74] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <span>{sm.emoji}</span>
                  <span>{sm.shortName}</span>
                </button>
              );
            })}
          </div>

          {/* Free Mode Lock Toggle */}
          <button
            type="button"
            onClick={onToggleFreeMode}
            title={freeMode ? 'Đang mở tự do tất cả ải' : 'Chế độ mở dần theo hành trình'}
            className={`px-2.5 py-1.5 rounded-full text-[11px] font-black border-2 border-white shadow-md inline-flex items-center gap-1 cursor-pointer ${
              freeMode ? 'bg-emerald-500 text-white' : 'bg-white/90 text-slate-700'
            }`}
          >
            {freeMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span className="hidden xs:inline">{freeMode ? 'Tự do' : 'Hành trình'}</span>
          </button>
        </div>

        {/* Compact Grade 1-5 Selector Strip */}
        <div className="flex items-center justify-center gap-1 bg-white/80 backdrop-blur-md p-1 rounded-full border-2 border-white shadow-sm self-center">
          {([1, 2, 3, 4, 5] as Grade[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => onSelectGrade(g)}
              className={`px-3 py-1 rounded-full text-xs font-black transition-all cursor-pointer ${
                g === grade
                  ? 'bg-sky-500 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              Lớp {g}
            </button>
          ))}
        </div>
      </div>

      {/* FULL SCENIC CANDY SAGA MAP CANVAS */}
      <div className="relative flex-1 overflow-hidden" style={{ minHeight: `${mapHeight}px` }}>
        {/* Full-bleed 3D Game World Illustration */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${world.bgImage})` }}
        />

        {/* Animated Clouds & Sparkles */}
        <div className="pointer-events-none absolute top-12 left-4 text-3xl opacity-75 animate-cloud select-none">
          ☁️
        </div>
        <div className="pointer-events-none absolute top-32 right-5 text-2xl opacity-70 animate-cloud-slow select-none">
          ☁️
        </div>
        <div className="pointer-events-none absolute top-1/3 left-8 text-lg animate-twinkle select-none">
          ✨
        </div>
        <div
          style={{ animationDelay: '1.2s' }}
          className="pointer-events-none absolute bottom-1/3 right-8 text-lg animate-twinkle select-none"
        >
          ✨
        </div>

        {/* Candy-striped Winding Road SVG (Bottom -> Top) */}
        <svg
          viewBox={`0 0 100 ${mapHeight}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
        >
          {nodes.slice(0, -1).map((node, idx) => {
            const x1 = xCoords[idx % xCoords.length];
            const y1 = getY(idx);
            const x2 = xCoords[(idx + 1) % xCoords.length];
            const y2 = getY(idx + 1);
            const midY = (y1 + y2) / 2;
            const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

            return (
              <g key={node.key}>
                {/* Base white candy track */}
                <path
                  d={d}
                  fill="none"
                  stroke="rgba(255,255,255,0.94)"
                  strokeWidth="3.4"
                  strokeLinecap="round"
                />
                {/* Pink / Theme candy stripes */}
                <path
                  d={d}
                  fill="none"
                  stroke={world.stripeColor}
                  strokeWidth="2.4"
                  strokeDasharray="3.2 3.2"
                  strokeLinecap="round"
                  opacity={node.completed || node.isCurrent || freeMode ? 0.95 : 0.6}
                />
              </g>
            );
          })}
        </svg>

        {/* Clean Candy Crush Style Level Nodes */}
        <div className="relative z-20 w-full" style={{ height: `${mapHeight}px` }}>
          {nodes.map((node, idx) => {
            const xPct = xCoords[idx % xCoords.length];
            const yPx = getY(idx);

            // Size & appearance matching Candy Crush screenshot 3:
            // - Completed: Gold/Orange 3D circle with crown on top + 3 tiny stars below
            // - Current: Large bright pink/magenta 3D circle with white glow + Avatar square with red "!" beside it
            // - Locked/Upcoming: Clean smaller pastel pink disc on the road
            const isGoldCompleted = node.completed && (node.kind === 'standard' || node.kind === 'boss');
            const isPinkCurrent = node.isCurrent;

            let btnSize = 'w-13 h-13';
            let btnLook =
              'bg-gradient-to-b from-[#FFB6DC] to-[#F48CC2] border-[3px] border-[#FFF3D6] text-white/90';

            if (isPinkCurrent) {
              btnSize = 'w-[70px] h-[70px]';
              btnLook =
                'bg-gradient-to-b from-[#FF3D9A] to-[#D90B6F] border-[4px] border-white text-white';
            } else if (isGoldCompleted) {
              btnSize = 'w-14 h-14';
              btnLook =
                'bg-gradient-to-b from-[#FFBD2E] to-[#F97316] border-[3px] border-white text-white';
            } else if (node.kind === 'treasure') {
              btnSize = 'w-15 h-15';
              btnLook = node.completed
                ? 'bg-gradient-to-b from-amber-100 to-amber-200 border-[3px] border-white text-amber-600'
                : 'bg-gradient-to-b from-yellow-300 to-orange-500 border-[3px] border-white text-white animate-wiggle';
            } else if (node.kind === 'castle') {
              btnSize = 'w-16 h-16';
              btnLook = node.unlocked
                ? 'bg-gradient-to-b from-indigo-400 to-purple-700 border-[3px] border-white text-white'
                : 'bg-gradient-to-b from-indigo-200 to-indigo-300 border-[3px] border-white/90 text-white/90';
            } else if (node.unlocked && node.kind === 'boss') {
              btnSize = 'w-14 h-14';
              btnLook = 'bg-gradient-to-b from-fuchsia-400 to-violet-600 border-[3px] border-white text-white';
            } else if (node.unlocked) {
              btnSize = 'w-13 h-13';
              btnLook = 'bg-gradient-to-b from-sky-400 to-blue-500 border-[3px] border-white text-white';
            }

            return (
              <div
                key={node.key}
                style={{
                  left: `${xPct}%`,
                  top: `${yPx}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute flex items-center justify-center"
              >
                {/* Avatar Square with Red "!" Badge beside the Current Level (Exact Candy Crush vibe) */}
                {isPinkCurrent && (
                  <div className="absolute right-[calc(100%+12px)] animate-float">
                    <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-b from-sky-100 to-white border-[3px] border-[#38BDF8] shadow-lg flex items-center justify-center text-3xl">
                      <span>{avatar}</span>
                      {accessory && (
                        <span className="absolute -top-2.5 -left-1.5 text-sm">{accessory}</span>
                      )}
                      <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-rose-500 border-2 border-white text-white font-black text-xs flex items-center justify-center shadow-sm">
                        !
                      </span>
                    </div>
                  </div>
                )}

                {/* Crown on top of completed Gold level */}
                {isGoldCompleted && (
                  <span className="pointer-events-none absolute -top-5 text-xl drop-shadow-xs">
                    👑
                  </span>
                )}

                {/* Pulsing white/pink glow ring on current level */}
                {isPinkCurrent && (
                  <span className="pointer-events-none absolute w-22 h-22 rounded-full border-2 border-amber-100 bg-white/60 shadow-[0_0_18px_5px_#ffe18b] motion-safe:animate-pulse" />
                )}

                {/* The 3D Candy Pin Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (node.kind === 'treasure' && !node.completed && node.unlocked) {
                      node.action();
                    } else if (node.unlocked) {
                      setSelectedNode(node);
                    }
                  }}
                  aria-label={node.title}
                  aria-current={isPinkCurrent ? 'step' : undefined}
                  disabled={!node.unlocked}
                  className={`node-3d rounded-full flex items-center justify-center font-black ${btnSize} ${btnLook} ${
                    node.unlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                  }`}
                >
                  {node.kind === 'treasure' ? (
                    <Gift className="w-7 h-7 drop-shadow-xs" />
                  ) : node.kind === 'castle' ? (
                    <Trophy className="w-7 h-7 drop-shadow-xs" />
                  ) : node.kind === 'boss' && node.unlocked ? (
                    <Sparkles className="w-6 h-6 drop-shadow-xs" />
                  ) : node.unlocked ? (
                    <span className={isPinkCurrent ? 'text-3xl drop-shadow-xs' : 'text-xl drop-shadow-xs'}>
                      {node.stepNum}
                    </span>
                  ) : (
                    <Lock className="w-4 h-4 opacity-70" />
                  )}
                </button>

                {isPinkCurrent && node.kind !== 'treasure' && (
                  <button type="button" onClick={() => setSelectedNode(node)}
                    className="absolute top-full mt-1 whitespace-nowrap rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-950 shadow-md border border-amber-300">
                    <Crown aria-hidden="true" size={16} className="inline-block align-text-bottom fill-amber-800/40 text-amber-800/60" /> Học xong, chọn quà cho Bim
                  </button>
                )}

                {/* 3 Tiny Golden Stars tucked right underneath Completed Level */}
                {isGoldCompleted && (
                  <div className="pointer-events-none absolute -bottom-4 flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-4 h-4 ${
                          s <= node.stars
                            ? 'text-amber-400 fill-amber-300 drop-shadow-xs'
                            : 'text-slate-300 fill-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* CANDY CRUSH STYLE STAGE LAUNCH POPUP */}
      {selectedNode && (
        <div
          onClick={() => setSelectedNode(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-pop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-[2.25rem] border-4 border-pink-200 shadow-2xl p-6 text-center space-y-5 relative"
          >
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-500 flex items-center justify-center cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="inline-block px-4 py-1 rounded-full bg-pink-100 text-pink-700 font-black text-xs">
              {selectedNode.subtitle}
            </div>

            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-10 h-10 ${
                    s <= selectedNode.stars
                      ? 'text-amber-400 fill-amber-400 drop-shadow-xs'
                      : 'text-slate-200 fill-slate-100'
                  }`}
                />
              ))}
            </div>

            <h3 className="text-xl font-black text-slate-800 leading-snug px-2">
              {selectedNode.title}
            </h3>

            <button
              type="button"
              onClick={() => {
                const act = selectedNode.action;
                setSelectedNode(null);
                act();
              }}
              className="pill-glossy btn-shine w-full py-4 rounded-full bg-gradient-to-b from-[#FF4DA6] to-[#E11D74] border-2 border-white text-white font-black text-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-6 h-6 fill-current" />
              Chơi ngay!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
