import type { Grade, Lesson } from '../types';
export * from './subjectMeta';

export const allLessons: Lesson[] = [];
const loaders = {
  1: () => import('virtual:grade-1'),
  2: () => import('virtual:grade-2'),
  3: () => import('virtual:grade-3'),
  4: () => import('virtual:grade-4'),
  5: () => import('virtual:grade-5'),
};

export async function loadGrade(grade: Grade) {
  const { default: lessons } = await loaders[grade]();
  if (!allLessons.some(lesson => lesson.grade === grade)) allLessons.push(...lessons);
}
