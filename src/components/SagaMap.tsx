import { useEffect, useRef, useState } from 'react';
import { Grade, LessonProgress, SubjectId } from '../types';
import { SUBJECTS } from '../data/curriculum';
import { Stage } from '../data/journey';
import { getV2RegionName, getV2TierForStage, V2_TIER_META, V2Tier } from '../data/v2/generator';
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
}

const BIOME_BACKGROUNDS = [
  '/images/mc-map-grass.jpg',
  '/images/mc-map-stone.jpg',
  '/images/mc-map-diamond.jpg',
];

const BIOME_ICONS = ['🌿', '⛏️', '💎'];

// Winding S-curve coordinates (x%, y%) for 5 nodes per biome (bottom-to-top feel or top-to-bottom progression)
const NODE_POSITIONS: [number, number][] = [
  [52, 12],
  [36, 31],
  [62, 50],
  [38, 69],
  [54, 87],
];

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
}: Props) {
  const done = (s: Stage) => (s.activity === 'chest' ? claimed.includes(s.id) : Boolean(progress[s.id]));
  const current = stages.find((s) => !done(s))?.number ?? stages.length + 1;
  const focus = useRef<HTMLButtonElement>(null);
  const biomeCount = Math.ceil(stages.length / 5);
  const hasEndless = stages.length > 100;
  const [activeTier, setActiveTier] = useState<V2Tier | 'endless'>(() =>
    current > 100 ? 'endless' : getV2TierForStage(current)
  );

  useEffect(() => {
    setActiveTier(current > 100 ? 'endless' : getV2TierForStage(current));
  }, [grade, subject, current]);

  // Windowed rendering by Tier (5 biomes = 25 stages per tier) so all 100 stages are browsable smoothly
  const visibleBiomeIndices = (() => {
    if (activeTier === 'endless') {
      const start = 20;
      return Array.from({ length: Math.max(0, biomeCount - start) }, (_, i) => start + i);
    }
    const startBiome = (activeTier - 1) * 5;
    const endBiome = Math.min(biomeCount, startBiome + 5);
    return Array.from({ length: Math.max(0, endBiome - startBiome) }, (_, i) => startBiome + i);
  })();

  useEffect(() => {
    focus.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [grade, subject, current]);

  return (
    <section className="mc-saga-wrap">
      {/* Sticky Minecraft Wood Toolbar: Subject + Grade */}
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

      {/* 4-Tier Quick Selector Bar (100 stages / 20 biomes per subject = 300 stages/grade) */}
      <div className="px-2.5 pt-2 pb-1.5 bg-[#2b1706]/90 border-b-2 border-[#5c3614]">
        <div className="flex items-center justify-between text-[11px] font-black text-[#FEF08A] mb-1.5 px-1">
          <span>🗺️ Hành trình Lớp {grade}: 100 ải / môn (300 ải)</span>
          <span>Ải {Math.min(current, 100)}/100</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {([1, 2, 3, 4] as V2Tier[]).map((t) => {
            const meta = V2_TIER_META[t];
            const isSelected = activeTier === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTier(t)}
                className={`py-1.5 px-1 rounded-xl border-2 text-center transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#facc15] border-[#fef08a] text-[#3c210b] shadow-md scale-[1.02]'
                    : 'bg-[#4a2c12] border-[#6d411b] text-[#fde68a]/90 hover:bg-[#5c3614]'
                }`}
              >
                <div className="text-[11px] font-black leading-tight">
                  {meta.emoji} {meta.name}
                </div>
                <div className="text-[10px] font-extrabold opacity-85">{meta.rangeLabel}</div>
              </button>
            );
          })}
        </div>
        {hasEndless && (
          <button
            type="button"
            onClick={() => setActiveTier('endless')}
            className={`mt-1.5 w-full py-1.5 rounded-xl border-2 text-xs font-black cursor-pointer ${
              activeTier === 'endless'
                ? 'bg-sky-400 border-sky-200 text-slate-950'
                : 'bg-sky-900/80 border-sky-600 text-sky-100'
            }`}
          >
            ♾️ Chế độ Vô tận môn này (Ải 101+)
          </button>
        )}
      </div>

      {/* Full-bleed Minecraft Voxel Biomes (20 chapters = 100 stages per subject) */}
      {visibleBiomeIndices.map((biomeIdx) => {
        const biomeStages = stages.slice(biomeIdx * 5, biomeIdx * 5 + 5);
        const name = getV2RegionName(biomeIdx);
        const themeIdx = biomeIdx % 3;
        const tier = getV2TierForStage(biomeIdx * 5 + 1);
        const tierMeta = V2_TIER_META[tier];
        return (
          <section className={`mc-biome region-${themeIdx}`} key={`biome-${biomeIdx}`}>
            <img
              src={BIOME_BACKGROUNDS[themeIdx]}
              alt=""
              aria-hidden="true"
              className="mc-biome-bg"
              loading="lazy"
            />
            <div className="mc-biome-scrim" />

            <h2 className="mc-biome-sign">
              {BIOME_ICONS[themeIdx]} Chặng {biomeIdx + 1}/20: {name} · {tierMeta.name}
            </h2>

            <div className="mc-biome-stage-canvas">
              {/* Winding Voxel Cobblestone Path connecting the 5 nodes */}
              <svg
                className="mc-path-svg"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M 52 12 C 42 20, 36 24, 36 31 C 36 40, 62 42, 62 50 C 62 59, 38 61, 38 69 C 38 78, 54 81, 54 87"
                  fill="none"
                  stroke="#3c210b"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 52 12 C 42 20, 36 24, 36 31 C 36 40, 62 42, 62 50 C 62 59, 38 61, 38 69 C 38 78, 54 81, 54 87"
                  fill="none"
                  stroke="#e7d3a9"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <path
                  d="M 52 12 C 42 20, 36 24, 36 31 C 36 40, 62 42, 62 50 C 62 59, 38 61, 38 69 C 38 78, 54 81, 54 87"
                  fill="none"
                  stroke="#b69362"
                  strokeWidth="3.5"
                  strokeDasharray="3.2 2.4"
                />
              </svg>

              {biomeStages.map((s, idx) => {
                const isDone = done(s);
                const isCurrent = s.number === current;
                const isLocked = (!isDone && !isCurrent) || (isDone && s.activity === 'chest');
                const [x, y] = NODE_POSITIONS[idx];
                const isSpecial = s.activity === 'chest' || s.activity === 'bubble' || s.number % 25 === 0;
                const icon =
                  s.activity === 'chest'
                    ? '🎁'
                    : s.activity === 'bubble'
                    ? '🎈'
                    : s.number % 25 === 0
                    ? '🏰'
                    : null;

                return (
                  <div
                    key={s.id}
                    className="mc-node-anchor"
                    style={{ left: `${x}%`, top: `${y}%` }}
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
                        title={`Ải ${s.number}: ${s.title}`}
                      >
                        {isDone && (
                          <span className="mc-node-crown" aria-hidden="true">
                            👑
                          </span>
                        )}

                        {icon ? (
                          <>
                            <span className="text-2xl leading-none">{icon}</span>
                            <span
                              className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1 rounded-full bg-[#3c210b] border-2 border-[#fef08a] text-[#fef08a] text-[10px] font-black flex items-center justify-center shadow-md"
                              aria-hidden="true"
                            >
                              {s.number}
                            </span>
                          </>
                        ) : (
                          <span className="text-2xl leading-none font-black">{s.number}</span>
                        )}
                        <span className="sr-only">
                          {isDone ? '✓' : 'Ải'} {s.number} {s.title}
                        </span>

                        {isDone && (
                          <span className="mc-node-stars" aria-hidden="true">
                            ⭐⭐⭐
                          </span>
                        )}
                      </button>
                    </div>

                    {(isCurrent || s.number === current + 1 || s.number % 25 === 0) && (
                      <span className="mc-node-label">
                        Ải {s.number}: {s.title}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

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
