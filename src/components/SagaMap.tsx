import { useEffect, useRef } from 'react';
import { Grade, LessonProgress, SubjectId } from '../types';
import { SUBJECTS } from '../data/curriculum';
import { regions, Stage } from '../data/journey';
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
  const current = stages.find((s) => !done(s))?.number ?? 16;
  const focus = useRef<HTMLButtonElement>(null);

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

      {/* 3 Full-bleed Minecraft Voxel Biomes (15 Stages) */}
      {regions.map((name, biomeIdx) => {
        const biomeStages = stages.slice(biomeIdx * 5, biomeIdx * 5 + 5);
        return (
          <section className={`mc-biome region-${biomeIdx}`} key={name}>
            <img
              src={BIOME_BACKGROUNDS[biomeIdx]}
              alt=""
              aria-hidden="true"
              className="mc-biome-bg"
            />
            <div className="mc-biome-scrim" />

            <h2 className="mc-biome-sign">
              {BIOME_ICONS[biomeIdx]} Chặng {biomeIdx + 1}: {name}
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
                const isSpecial = s.activity === 'chest' || s.activity === 'bubble' || s.number === 15;
                const icon =
                  s.activity === 'chest'
                    ? '🎁'
                    : s.activity === 'bubble'
                    ? '🎈'
                    : s.number === 15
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
                          <span className="text-2xl leading-none">{icon}</span>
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

                    {(isCurrent || s.number === current + 1 || s.number === 15) && (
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

      {/* End-of-Grade Portal after Stage 15 */}
      {current === 16 && (
        <footer className="mc-portal-footer">
          {grade < 5 && (
            <button
              type="button"
              className="mc-btn mc-btn-gold px-5 py-3 text-sm cursor-pointer"
              onClick={() => selectGrade((grade + 1) as Grade)}
            >
              🚀 Sang lớp {grade + 1}
            </button>
          )}
          <button
            type="button"
            className="mc-btn mc-btn-diamond px-5 py-3 text-sm cursor-pointer"
            onClick={practice}
          >
            ♾️ Luyện tiếp lớp {grade}
          </button>
        </footer>
      )}
    </section>
  );
}
