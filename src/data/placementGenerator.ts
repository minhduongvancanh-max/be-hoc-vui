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

function pickChoiceQuestion(grade: Grade, subject: SubjectId, stageNum: number, pickIdx: number): Question | null {
  const stages = journey(grade, subject, 100);
  const candidates = [stageNum, stageNum + 1, stageNum - 1, 3, 21, 31].filter((n) => n >= 1 && n <= 100);
  for (const num of candidates) {
    const st = stages.find((s) => s.number === num && s.activity === 'lesson');
    if (!st) continue;
    const lesson = st.build();
    const choices = lesson.questions.filter(
      (q) => q.type === 'choice' && Array.isArray(q.options) && q.options.length >= 2
    );
    if (choices.length > 0) {
      return choices[pickIdx % choices.length];
    }
  }
  return null;
}

/**
 * 9-question 5-minute Placement Test covering Math (3), Vietnamese (3), English (3)
 * across 3 tiers (Cơ bản / Thông hiểu / Vận dụng) for Grades 1–5.
 */
export function buildPlacementTest(grade: Grade): DiagnosticQuestion[] {
  const subjects: SubjectId[] = ['math', 'vietnamese', 'english'];
  const tierStages: { stageNum: number; label: 'Cơ bản' | 'Thông hiểu' | 'Vận dụng' }[] = [
    { stageNum: 3, label: 'Cơ bản' },
    { stageNum: 31, label: 'Thông hiểu' },
    { stageNum: 66, label: 'Vận dụng' },
  ];

  const out: DiagnosticQuestion[] = [];
  for (const subj of subjects) {
    tierStages.forEach((tier, tIdx) => {
      const q = pickChoiceQuestion(grade, subj, tier.stageNum, tIdx + grade);
      if (q) {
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
    let stageNum = Math.min(98, Math.max(1, slot.baseStage + offset));
    if (stageNum % 5 === 0) stageNum = Math.max(1, stageNum - 1); // avoid chests/bubbles

    let q = pickChoiceQuestion(grade, slot.subject, stageNum, (seed + idx) % 5);
    if (q && usedPrompts.has(q.prompt)) {
      q = pickChoiceQuestion(grade, slot.subject, Math.min(99, stageNum + 2), (seed + idx + 1) % 5);
    }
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
