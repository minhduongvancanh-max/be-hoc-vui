import { isTrainStage } from '../utils/stageGame';
import { useEffect, useMemo, useRef } from 'react';
import { Grade, LessonProgress, SubjectId } from '../types';
import { SUBJECTS } from '../data/curriculum';
import { Stage } from '../data/journey';
import { getV2TierForStage, V2_TIER_META } from '../data/v2/generator';
import './VoxelMap.css';

interface Props {
  grade: Grade;
  subject: SubjectId;
  stages: Stage[];
  progress: Record<string, LessonProgress>;
  claimed: string[];
  selectGrade: (g: Grade) => void;
  selectSubject: (s: SubjectId) => void;
  start: (s: Stage) => void;
  practice: () => void;
  review: () => void;
  mistakes: number;
  onOpenPlacement?: () => void;
  onOpenStudio?: (mode: 'dictation' | 'story' | 'listening') => void;
  onOpenArena?: () => void;
}

interface BiomeTheme {
  name: string;
  emoji: string;
  bg: string;
  filter: string;
  tint: string;
  bridgeLabel?: string;
}

const TEN_BIOMES: BiomeTheme[] = [
  {
    name: 'Làng Khối Cỏ',
    emoji: '🌿',
    bg: '/images/mc-map-grass.jpg',
    filter: 'saturate(1.08) brightness(1.02)',
    tint: 'linear-gradient(180deg, rgba(34,197,94,0.12) 0%, rgba(22,163,74,0.16) 100%)',
  },
  {
    name: 'Rừng Sồi & Suối Xanh',
    emoji: '🌲',
    bg: '/images/mc-map-grass.jpg',
    filter: 'hue-rotate(18deg) saturate(1.18) brightness(0.92)',
    tint: 'linear-gradient(180deg, rgba(16,185,129,0.22) 0%, rgba(6,95,70,0.28) 100%)',
    bridgeLabel: 'Cầu Gỗ Qua Suối',
  },
  {
    name: 'Sa Mạc Cát Vàng',
    emoji: '🏜️',
    bg: '/images/mc-map-stone.jpg',
    filter: 'sepia(0.68) saturate(1.45) brightness(1.06)',
    tint: 'linear-gradient(180deg, rgba(245,158,11,0.26) 0%, rgba(217,119,6,0.3) 100%)',
    bridgeLabel: 'Cổng Sa Mạc',
  },
  {
    name: 'Hang Đá Phát Sáng',
    emoji: '⛏️',
    bg: '/images/mc-map-stone.jpg',
    filter: 'hue-rotate(220deg) saturate(1.2) brightness(0.88)',
    tint: 'linear-gradient(180deg, rgba(139,92,246,0.26) 0%, rgba(76,29,149,0.34) 100%)',
    bridgeLabel: 'Cửa Hang Tinh Thể',
  },
  {
    name: 'Núi Tuyết & Xưởng Gỗ',
    emoji: '❄️',
    bg: '/images/mc-map-diamond.jpg',
    filter: 'saturate(0.75) brightness(1.14)',
    tint: 'linear-gradient(180deg, rgba(186,230,253,0.28) 0%, rgba(56,189,248,0.24) 100%)',
    bridgeLabel: 'Cầu Tuyết Trắng',
  },
  {
    name: 'Đầm Lầy Đom Đóm',
    emoji: '🍄',
    bg: '/images/mc-map-grass.jpg',
    filter: 'hue-rotate(70deg) saturate(1.25) brightness(0.82)',
    tint: 'linear-gradient(180deg, rgba(20,184,166,0.28) 0%, rgba(15,118,110,0.36) 100%)',
    bridgeLabel: 'Cầu Đom Đóm',
  },
  {
    name: 'Biển San Hô Khối',
    emoji: '🐠',
    bg: '/images/mc-map-diamond.jpg',
    filter: 'hue-rotate(-18deg) saturate(1.3) brightness(1.0)',
    tint: 'linear-gradient(180deg, rgba(6,182,212,0.24) 0%, rgba(14,116,144,0.32) 100%)',
    bridgeLabel: 'Cầu San Hô',
  },
  {
    name: 'Núi Lửa Obsidian',
    emoji: '🌋',
    bg: '/images/mc-map-stone.jpg',
    filter: 'sepia(0.55) hue-rotate(-38deg) saturate(1.8) brightness(0.78)',
    tint: 'linear-gradient(180deg, rgba(239,68,68,0.3) 0%, rgba(153,27,27,0.38) 100%)',
    bridgeLabel: 'Cầu Dung Nham',
  },
  {
    name: 'Thành Phố Redstone',
    emoji: '⚡',
    bg: '/images/mc-map-stone.jpg',
    filter: 'sepia(0.42) hue-rotate(-20deg) saturate(1.5) brightness(0.86)',
    tint: 'linear-gradient(180deg, rgba(225,29,72,0.26) 0%, rgba(127,29,29,0.32) 100%)',
    bridgeLabel: 'Cổng Ray Redstone',
  },
  {
    name: 'Pháo Đài Kim Cương',
    emoji: '💎',
    bg: '/images/mc-map-diamond.jpg',
    filter: 'saturate(1.28) brightness(1.04)',
    tint: 'linear-gradient(180deg, rgba(56,189,248,0.22) 0%, rgba(30,64,175,0.34) 100%)',
    bridgeLabel: 'Cổng Kim Cương',
  },
];

const ROW_H = 108;
const TOP_PAD = 72;
const BOTTOM_PAD = 110;
const SVG_W = 100;

function getNodeCoords(index: number): { x: number; y: number } {
  // Smooth organic S-curve winding down the continuous world canvas
  const x = 50 + Math.sin(index * 0.88 + 0.35) * 23;
  const y = TOP_PAD + index * ROW_H + ROW_H / 2;
  return { x, y };
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midY = (p0.y + p1.y) / 2;
    d += ` C ${p0.x.toFixed(2)} ${midY.toFixed(2)}, ${p1.x.toFixed(2)} ${midY.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

export function SagaMap({
  grade,
  subject,
  stages,
  progress,
  claimed,
  selectGrade,
  selectSubject,
  start,
  practice,
  review,
  mistakes,
  onOpenPlacement,
  onOpenStudio,
  onOpenArena,
}: Props) {
  const done = (s: Stage) => (s.activity === 'chest' ? claimed.includes(s.id) : (progress[s.id]?.stars ?? 0) >= 1);
  const current = stages.find((s) => !done(s))?.number ?? stages.length + 1;
  const focus = useRef<HTMLButtonElement>(null);
  const biomeAnchorRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const totalHeight = TOP_PAD + stages.length * ROW_H + BOTTOM_PAD;
  const zoneCount = Math.ceil(stages.length / 10);

  const { allPoints, fullPathD, completedPathD } = useMemo(() => {
    const pts = stages.map((_, i) => getNodeCoords(i));
    const currentIdx = Math.min(pts.length - 1, Math.max(0, current - 1));
    return {
      allPoints: pts,
      fullPathD: buildSmoothPath(pts),
      completedPathD: currentIdx > 0 ? buildSmoothPath(pts.slice(0, currentIdx + 1)) : '',
    };
  }, [stages, current]);

  useEffect(() => {
    focus.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [grade, subject, current]);

  const scrollToZone = (zoneIdx: number) => {
    const el = biomeAnchorRefs.current[zoneIdx];
    el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  const activeZoneIdx = Math.min(zoneCount - 1, Math.floor((Math.min(current, stages.length) - 1) / 10));
  const currentTierMeta = V2_TIER_META[getV2TierForStage(Math.min(current, 100))];

  return (
    <section className="mc-saga-wrap">
      {/* Sticky Minecraft Wood Toolbar: Subject + Grade + Journey Status */}
      <header className="mc-map-toolbar">
        <nav aria-label="Môn học" className="mc-subject-pills">
          {Object.values(SUBJECTS).map((s) => (
            <button
              key={s.id}
              type="button"
              className="mc-subject-btn"
              aria-pressed={subject === s.id}
              onClick={() => selectSubject(s.id)}
            >
              {s.shortName}
            </button>
          ))}
        </nav>

        <label className="mc-grade-select">
          <span>Lớp</span>
          <select
            value={grade}
            onChange={(e) => selectGrade(Number(e.target.value) as Grade)}
          >
            {[1, 2, 3, 4, 5].map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
      </header>

      {/* Compact Journey Ribbon (info only — does NOT split the map into tabs) */}
      <div className="mc-journey-ribbon">
        <span>
          🗺️ Lớp {grade} · Ải {Math.min(current, stages.length)}/{stages.length}
        </span>
        <span className="mc-journey-tier-pill">
          {currentTierMeta.emoji} {currentTierMeta.name}
        </span>
      </div>

      {/* Compact 4-Button Voxel Activity Strip: Placement / Dictation+Story / English Listening / Weekly Arena */}
      {(onOpenPlacement || onOpenStudio || onOpenArena) && (
        <div className="mc-quick-strip" role="navigation" aria-label="Hoạt động nâng cao">
          {onOpenPlacement && (
            <button
              type="button"
              onClick={onOpenPlacement}
              className="mc-quick-chip mc-quick-sky"
            >
              <span>🎯</span>
              <span>Test &amp; Thi HK</span>
            </button>
          )}
          {onOpenStudio && (
            <button
              type="button"
              onClick={() => onOpenStudio('dictation')}
              className="mc-quick-chip mc-quick-emerald"
            >
              <span>✍️</span>
              <span>Chính tả &amp; Đọc</span>
            </button>
          )}
          {onOpenStudio && (
            <button
              type="button"
              onClick={() => onOpenStudio('listening')}
              className="mc-quick-chip mc-quick-violet"
            >
              <span>🎧</span>
              <span>Nghe &amp; Nói Anh</span>
            </button>
          )}
          {onOpenArena && (
            <button
              type="button"
              onClick={onOpenArena}
              className="mc-quick-chip mc-quick-gold"
            >
              <span>🏟️</span>
              <span>Đấu trường</span>
            </button>
          )}
        </div>
      )}

      {/* Slim Right-Edge Biome Scrubber: smooth-scrolls within the SAME continuous canvas */}
      <aside className="mc-biome-rail" aria-label="Chuyển nhanh vùng đất">
        {Array.from({ length: Math.min(zoneCount, 10) }, (_, zIdx) => {
          const theme = TEN_BIOMES[zIdx % TEN_BIOMES.length];
          const isActive = zIdx === activeZoneIdx;
          return (
            <button
              key={`rail-${zIdx}`}
              type="button"
              onClick={() => scrollToZone(zIdx)}
              title={`${theme.name} (Ải ${zIdx * 10 + 1}–${(zIdx + 1) * 10})`}
              className={`mc-rail-dot ${isActive ? 'mc-rail-dot-active' : ''}`}
            >
              <span>{theme.emoji}</span>
            </button>
          );
        })}
      </aside>

      {/* ONE CONTINUOUS FULL-BLEED WORLD CANVAS (Ải 1 → 100+ seamless scroll) */}
      <div className="mc-world-canvas" style={{ height: `${totalHeight}px` }}>
        {/* Layer 1: Seamlessly cross-faded biome terrain bands (no hard borders!) */}
        {Array.from({ length: zoneCount }, (_, zIdx) => {
          const theme = TEN_BIOMES[zIdx % TEN_BIOMES.length];
          const bandTop = zIdx === 0 ? 0 : TOP_PAD + zIdx * 10 * ROW_H - 96;
          const isLast = zIdx === zoneCount - 1;
          const bandHeight = isLast
            ? totalHeight - bandTop
            : 10 * ROW_H + (zIdx === 0 ? TOP_PAD + 96 : 192);

          return (
            <div
              key={`terrain-${zIdx}`}
              ref={(el) => {
                biomeAnchorRefs.current[zIdx] = el;
              }}
              className={`mc-terrain-band ${zIdx > 0 ? 'mc-terrain-blend-top' : ''} ${
                !isLast ? 'mc-terrain-blend-bottom' : ''
              }`}
              style={{
                top: `${bandTop}px`,
                height: `${bandHeight}px`,
                zIndex: 1,
              }}
            >
              <img
                src={theme.bg}
                alt=""
                aria-hidden="true"
                className="mc-terrain-img"
                style={{ filter: theme.filter }}
                loading={zIdx <= 1 ? 'eager' : 'lazy'}
              />
              <div className="mc-terrain-tint" style={{ background: theme.tint }} />
            </div>
          );
        })}

        {/* Layer 2: Soft ambient center glow along the path */}
        <div className="mc-world-scrim" aria-hidden="true" />

        {/* Layer 3: ONE CONTINUOUS WINDING COBBLESTONE SVG PATH from Stage 1 to Stage N */}
        <svg
          className="mc-continuous-path"
          viewBox={`0 0 ${SVG_W} ${totalHeight}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Outer wooden/stone curb shadow */}
          <path
            d={fullPathD}
            fill="none"
            stroke="rgba(42, 22, 8, 0.72)"
            strokeWidth="8.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: '28px' }}
          />
          {/* Base upcoming cobblestone road */}
          <path
            d={fullPathD}
            fill="none"
            stroke="#d6c5a3"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: '18px' }}
          />
          {/* Cobblestone dashed paving */}
          <path
            d={fullPathD}
            fill="none"
            stroke="#a88b5e"
            strokeDasharray="10 10"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: '12px' }}
          />
          {/* Completed glowing golden trail (1 → current) */}
          {completedPathD && (
            <>
              <path
                d={completedPathD}
                fill="none"
                stroke="#facc15"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                style={{ strokeWidth: '18px' }}
              />
              <path
                d={completedPathD}
                fill="none"
                stroke="#fef08a"
                strokeDasharray="12 10"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                style={{ strokeWidth: '10px' }}
              />
            </>
          )}
        </svg>

        {/* Layer 4: Floating wooden signposts & seamless bridge/gate transitions ON the road */}
        {Array.from({ length: zoneCount }, (_, zIdx) => {
          const theme = TEN_BIOMES[zIdx % TEN_BIOMES.length];
          const firstStageNum = zIdx * 10 + 1;
          const lastStageNum = Math.min(stages.length, (zIdx + 1) * 10);
          const signTop = zIdx === 0 ? 14 : TOP_PAD + zIdx * 10 * ROW_H - 18;
          const bridgeTop = TOP_PAD + zIdx * 10 * ROW_H - 6;

          return (
            <div key={`marker-${zIdx}`}>
              {/* Wooden Bridge / Gate crossing directly over the continuous path */}
              {zIdx > 0 && theme.bridgeLabel && (
                <div
                  className="mc-road-bridge"
                  style={{ top: `${bridgeTop}px` }}
                  aria-hidden="true"
                >
                  <span className="mc-bridge-plank" />
                  <span className="mc-bridge-plank" />
                  <span className="mc-bridge-plank" />
                </div>
              )}

              {/* Compact floating wooden signpost beside the road (NO box framing) */}
              <div
                className="mc-zone-signpost"
                style={{ top: `${signTop}px` }}
              >
                <span>
                  {theme.emoji} {theme.name} · Ải {firstStageNum}–{lastStageNum}
                </span>
              </div>
            </div>
          );
        })}

        {/* Layer 5: All Stage Nodes placed continuously along the winding road */}
        {stages.map((s, idx) => {
          const isDone = done(s);
          const bestStars = s.activity === 'chest' ? 0 : Math.min(3, Math.max(0, progress[s.id]?.stars ?? 0));
          const isCurrent = s.number === current;
          const isLocked = (!isDone && !isCurrent && !(idx > 0 && done(stages[idx - 1]))) || (isDone && s.activity === 'chest');
          const { x, y } = allPoints[idx];
          const isBoss = s.number % 25 === 0;
          const isSpecial = s.activity === 'chest' || s.activity === 'bubble' || isBoss;
          const icon =
            s.activity === 'chest'
              ? '🎁'
              : s.activity === 'bubble'
              ? (isTrainStage(s.number) ? '🚂' : '🎈')
              : isBoss
              ? '🏰'
              : null;

          return (
            <div
              key={s.id}
              className="mc-node-anchor"
              style={{ left: `${x}%`, top: `${y}px` }}
            >
              <div className="relative flex items-center justify-center">
                {/* Bim Voxel Avatar + Red '!' right beside the active node */}
                {isCurrent && (
                  <div className="mc-bim-companion" aria-hidden="true">
                    <img src="/images/mc-bim-avatar.jpg" alt="" />
                    <span className="mc-bim-alert">!</span>
                  </div>
                )}

                <button
                  type="button"
                  ref={isCurrent ? focus : undefined}
                  aria-current={isCurrent ? 'step' : undefined}
                  disabled={isLocked}
                  onClick={() => start(s)}
                  className={`mc-node-btn ${
                    isCurrent
                      ? 'mc-node-current'
                      : isDone
                      ? 'mc-node-done'
                      : 'mc-node-locked'
                  } ${isSpecial ? 'mc-node-special' : ''}`}
                  title={
                    isDone && s.activity === 'chest'
                      ? `Ải ${s.number}: ${s.title} (+3 sao thưởng)`
                      : isDone
                      ? `Ải ${s.number}: ${s.title} (${bestStars}/3 sao)`
                      : `Ải ${s.number}: ${s.title}`
                  }
                >
                  {isDone && s.activity !== 'chest' && bestStars === 3 && (
                    <span className="mc-node-crown" aria-hidden="true">
                      👑
                    </span>
                  )}

                  {icon ? (
                    <>
                      <span className="text-2xl leading-none">{icon}</span>
                      <span className="mc-node-corner-num" aria-hidden="true">
                        {s.number}
                      </span>
                    </>
                  ) : (
                    <span className="text-2xl leading-none font-black">{s.number}</span>
                  )}
                  <span className="sr-only">
                    {isDone
                      ? s.activity === 'chest'
                        ? `✓ Đã mở rương (+3 sao thưởng)`
                        : `✓ ${bestStars}/3 sao`
                      : 'Ải'}{' '}
                    {s.number} {s.title}
                  </span>

                  {isDone && s.activity !== 'chest' && (
                    <span
                      className="mc-node-stars"
                      data-stars={bestStars}
                      aria-hidden="true"
                    >
                      {[1, 2, 3].map((starIdx) => (
                        <span
                          key={starIdx}
                          className={starIdx <= bestStars ? 'mc-star-filled' : 'mc-star-empty'}
                        >
                          {starIdx <= bestStars ? '⭐' : '☆'}
                        </span>
                      ))}
                    </span>
                  )}

                  {isDone && s.activity === 'chest' && (
                    <span className="mc-node-chest-badge" aria-hidden="true">
                      +3⭐
                    </span>
                  )}
                </button>
              </div>

              {(isCurrent || isBoss) && (
                <span className="mc-node-label">
                  {isBoss ? `🏰 Boss Ải ${s.number}` : `Ải ${s.number}: ${s.title}`}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Floating Review Mistakes Button (only visible when mistakes > 0) */}
      {mistakes > 0 && (
        <button type="button" className="mc-review-fab" onClick={review}>
          🛡️ Ôn {mistakes} câu từng làm sai
        </button>
      )}

      {/* Endless Mode Portal only after completing all 100 stages of this subject */}
      {current > 100 && (
        <footer className="mc-portal-footer">
          <button
            type="button"
            className="mc-btn mc-btn-diamond px-5 py-3 text-sm cursor-pointer"
            onClick={practice}
          >
            ♾️ Luyện Vô tận môn này · Lớp {grade}
          </button>
        </footer>
      )}
    </section>
  );
}
