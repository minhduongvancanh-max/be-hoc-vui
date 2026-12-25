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

/** Normalize question prompt into a structural template so we avoid repetitive back-to-back templates. */
function getTemplateSignature(prompt: string): string {
  return prompt
    .toLowerCase()
    .replace(/"[^"]*"/g, '"*"')
    .replace(/'[^']*'/g, "'*'")
    .replace(/\d+(?:[.,/]\d+)?/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
}

function pickChoiceQuestion(
  grade: Grade,
  subject: SubjectId,
  stageNum: number,
  pickIdx: number,
  seedSalt: string,
  excludePrompts?: Set<string>,
  excludeTemplates?: Set<string>
): Question | null {
  const stages = journey(grade, subject, 100);
  const candidates = [
    stageNum,
    stageNum + 1,
    stageNum - 1,
    stageNum + 3,
    stageNum + 7,
    stageNum - 4,
    3,
    18,
    31,
    47,
    66,
    82,
  ].filter((n) => n >= 1 && n <= 100);

  let fallbackCandidate: Question | null = null;

  for (const num of candidates) {
    const st = stages.find((s) => s.number === num && s.activity === 'lesson');
    if (!st) continue;
    const lesson = st.build(`${seedSalt}-st${num}`);
    const standalone = lesson.questions.filter(
      (q) => isStandaloneChoiceQuestion(q) && (!excludePrompts || !excludePrompts.has(q.prompt))
    );
    if (standalone.length === 0) continue;

    // Prefer a question whose structural template hasn't appeared yet in this test
    for (let offset = 0; offset < standalone.length; offset++) {
      const picked = standalone[(pickIdx + offset) % standalone.length];
      const sig = getTemplateSignature(picked.prompt);
      if (!fallbackCandidate) fallbackCandidate = picked;
      if (!excludeTemplates || !excludeTemplates.has(sig)) {
        excludeTemplates?.add(sig);
        return {
          ...picked,
          options: picked.options ? seededShuffle(picked.options, `${seedSalt}-${picked.id}`) : picked.options,
        };
      }
    }
  }

  if (fallbackCandidate) {
    return {
      ...fallbackCandidate,
      options: fallbackCandidate.options
        ? seededShuffle(fallbackCandidate.options, `${seedSalt}-${fallbackCandidate.id}`)
        : fallbackCandidate.options,
    };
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
  const usedTemplates = new Set<string>();
  const out: DiagnosticQuestion[] = [];
  for (const subj of subjects) {
    tierStages.forEach((tier, tIdx) => {
      const q = pickChoiceQuestion(
        grade,
        subj,
        tier.stageNum,
        tIdx + grade + attemptSeed,
        `place-g${grade}-${subj}-${tIdx}-${attemptSeed}`,
        usedPrompts,
        usedTemplates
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
  const usedTemplates = new Set<string>();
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
      usedPrompts,
      usedTemplates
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

export type ExamTermId = 'mid-hk1' | 'final-hk1' | 'mid-hk2' | 'final-hk2';
export type ExamSubjectScope = SubjectId | 'all';

export interface ExamTermMeta {
  id: ExamTermId;
  label: string;
  shortLabel: string;
  semester: 1 | 2;
  stageRange: [number, number];
}

export const EXAM_TERMS: ExamTermMeta[] = [
  { id: 'mid-hk1', label: 'Đề thi Giữa Học Kỳ 1', shortLabel: 'Giữa HK1', semester: 1, stageRange: [1, 26] },
  { id: 'final-hk1', label: 'Đề thi Cuối Học Kỳ 1', shortLabel: 'Cuối HK1', semester: 1, stageRange: [6, 50] },
  { id: 'mid-hk2', label: 'Đề thi Giữa Học Kỳ 2', shortLabel: 'Giữa HK2', semester: 2, stageRange: [51, 76] },
  { id: 'final-hk2', label: 'Đề thi Cuối Học Kỳ 2', shortLabel: 'Cuối HK2', semester: 2, stageRange: [56, 99] },
];

/**
 * 15-question Semester Exam (Giữa HK1 / Cuối HK1 / Giữa HK2 / Cuối HK2)
 * covering either a single subject (15 questions) or all 3 subjects (5 Math + 5 VN + 5 EN),
 * graded on the Vietnamese 10-point scale with template deduplication.
 */
export function buildSemesterExam(
  grade: Grade,
  scope: ExamSubjectScope,
  termId: ExamTermId,
  attemptSeed = 0
): DiagnosticQuestion[] {
  const term = EXAM_TERMS.find((t) => t.id === termId) || EXAM_TERMS[0];
  const [minStage, maxStage] = term.stageRange;
  const span = Math.max(6, maxStage - minStage);
  const seed = hashSeed(`sem-${termId}-g${grade}-${scope}-${attemptSeed}`);

  const subjects: SubjectId[] =
    scope === 'all'
      ? [
          'math', 'math', 'math', 'math', 'math',
          'vietnamese', 'vietnamese', 'vietnamese', 'vietnamese', 'vietnamese',
          'english', 'english', 'english', 'english', 'english',
        ]
      : Array(15).fill(scope);

  const usedPrompts = new Set<string>();
  const usedTemplates = new Set<string>();
  const out: DiagnosticQuestion[] = [];

  subjects.forEach((subj, idx) => {
    const progressRatio = (idx % (scope === 'all' ? 5 : 15)) / (scope === 'all' ? 4 : 14);
    const tierLabel: 'Cơ bản' | 'Thông hiểu' | 'Vận dụng' =
      progressRatio < 0.4 ? 'Cơ bản' : progressRatio < 0.75 ? 'Thông hiểu' : 'Vận dụng';

    const rawStage = Math.round(minStage + progressRatio * span + ((seed + idx * 5) % 4) - 1);
    let stageNum = Math.min(99, Math.max(1, rawStage));
    if (stageNum % 5 === 0) stageNum = Math.max(1, stageNum - 1);

    const q = pickChoiceQuestion(
      grade,
      subj,
      stageNum,
      (seed + idx * 3) % 7,
      `exam-${termId}-g${grade}-${subj}-${idx}-${attemptSeed}`,
      usedPrompts,
      usedTemplates
    );
    if (q) {
      usedPrompts.add(q.prompt);
      out.push({
        ...q,
        id: `exam-${termId}-g${grade}-${subj}-${idx}`,
        subject: subj,
        tierLabel,
      });
    }
  });

  return out;
}
