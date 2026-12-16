import { Grade, Question, SubjectId } from '../types';
import { journey } from './journey';

export interface DiagnosticQuestion extends Question {
  subject: SubjectId;
  tierLabel: 'Cơ bản' | 'Thông hiểu' | 'Vận dụng';
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/** Deterministic Fisher-Yates shuffle so quiz options are balanced across A/B/C/D. */
export function seededShuffle<T>(items: T[], seedKey: string): T[] {
  const arr = [...items];
  let s = hashSeed(seedKey) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Exclude questions that depend on specialized interactive/diagram widgets
 * (tenFrame, clockVisual, fractionVisual, rectVisual, balanceScale, numberLine, etc.)
 * which are only mounted inside LessonPlayer, so every Placement / Arena question is 100% self-contained & fair.
 */
function isStandaloneChoiceQuestion(q: Question): boolean {
  if (q.type !== 'choice' || !Array.isArray(q.options) || q.options.length < 2) return false;
  if (
    q.tenFrame ||
    q.clockVisual ||
    q.rectVisual ||
    q.fractionVisual ||
    q.balanceScale ||
    q.numberLine ||
    q.threeGroupVisual ||
    q.verticalMath ||
    q.interactiveTenFrame ||
    q.interactiveFraction
  ) {
    return false;
  }
  return true;
}

function pickChoiceQuestion(
  grade: Grade,
  subject: SubjectId,
  stageNum: number,
  pickIdx: number,
  seedSalt: string,
  excludePrompts?: Set<string>
): Question | null {
  const stages = journey(grade, subject, 100);
  const candidates = [
    stageNum,
    stageNum + 1,
    stageNum - 1,
    stageNum + 2,
    stageNum + 3,
    3,
    18,
    31,
    52,
    66,
  ].filter((n) => n >= 1 && n <= 100);

  for (const num of candidates) {
    const st = stages.find((s) => s.number === num && s.activity === 'lesson');
    if (!st) continue;
    const lesson = st.build();
    const standalone = lesson.questions.filter(
      (q) => isStandaloneChoiceQuestion(q) && (!excludePrompts || !excludePrompts.has(q.prompt))
    );
    if (standalone.length > 0) {
      const picked = standalone[pickIdx % standalone.length];
      return {
        ...picked,
        options: picked.options ? seededShuffle(picked.options, `${seedSalt}-${picked.id}`) : picked.options,
      };
    }
  }
  return null;
}

/**
 * 9-question 5-minute Placement Test covering Math (3), Vietnamese (3), English (3)
 * across 3 tiers (Cơ bản / Thông hiểu / Vận dụng) for Grades 1–5.
 */
export function buildPlacementTest(grade: Grade, attemptSeed = 0): DiagnosticQuestion[] {
  const subjects: SubjectId[] = ['math', 'vietnamese', 'english'];
  const tierStages: { stageNum: number; label: 'Cơ bản' | 'Thông hiểu' | 'Vận dụng' }[] = [
    { stageNum: 3 + (attemptSeed % 4), label: 'Cơ bản' },
    { stageNum: 31 + (attemptSeed % 5), label: 'Thông hiểu' },
    { stageNum: 66 + (attemptSeed % 5), label: 'Vận dụng' },
  ];

  const usedPrompts = new Set<string>();
  const out: DiagnosticQuestion[] = [];
  for (const subj of subjects) {
    tierStages.forEach((tier, tIdx) => {
      const q = pickChoiceQuestion(
        grade,
        subj,
        tier.stageNum,
        tIdx + grade + attemptSeed,
        `place-g${grade}-${subj}-${tIdx}-${attemptSeed}`,
        usedPrompts
      );
      if (q) {
        usedPrompts.add(q.prompt);
        out.push({
          ...q,
          id: `place-g${grade}-${subj}-${tIdx}-${q.id}`,
          subject: subj,
          tierLabel: tier.label,
        });
      }
    });
  }
  return out;
}

/**
 * Deterministic 10-question Weekly Arena test (4 Math, 3 Vietnamese, 3 English)
 * seeded by ISO weekKey + grade so every student in the same grade competes fairly on the same weekly set.
 */
export function buildWeeklyArenaTest(grade: Grade, weekKey: string): DiagnosticQuestion[] {
  const seed = hashSeed(`${weekKey}-g${grade}`);
  const plan: { subject: SubjectId; baseStage: number; label: 'Cơ bản' | 'Thông hiểu' | 'Vận dụng' }[] = [
    { subject: 'math', baseStage: 8, label: 'Cơ bản' },
    { subject: 'math', baseStage: 29, label: 'Thông hiểu' },
    { subject: 'math', baseStage: 54, label: 'Vận dụng' },
    { subject: 'math', baseStage: 78, label: 'Vận dụng' },
    { subject: 'vietnamese', baseStage: 11, label: 'Cơ bản' },
    { subject: 'vietnamese', baseStage: 37, label: 'Thông hiểu' },
    { subject: 'vietnamese', baseStage: 69, label: 'Vận dụng' },
    { subject: 'english', baseStage: 9, label: 'Cơ bản' },
    { subject: 'english', baseStage: 34, label: 'Thông hiểu' },
    { subject: 'english', baseStage: 67, label: 'Vận dụng' },
  ];

  const usedPrompts = new Set<string>();
  const out: DiagnosticQuestion[] = [];

  plan.forEach((slot, idx) => {
    const offset = (seed + idx * 7) % 13;
    let stageNum = Math.min(97, Math.max(1, slot.baseStage + offset));
    if (stageNum % 5 === 0) stageNum = Math.max(1, stageNum - 1);

    const q = pickChoiceQuestion(
      grade,
      slot.subject,
      stageNum,
      (seed + idx) % 5,
      `arena-${weekKey}-g${grade}-${idx}`,
      usedPrompts
    );
    if (q) {
      usedPrompts.add(q.prompt);
      out.push({
        ...q,
        id: `arena-${weekKey}-g${grade}-${idx}`,
        subject: slot.subject,
        tierLabel: slot.label,
      });
    }
  });

  return out;
}
