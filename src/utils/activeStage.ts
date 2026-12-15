import type { Grade, Lesson, SubjectId } from '../types';

interface ActiveStage {
  grade: Grade;
  subject: SubjectId;
  number: number | null;
  lesson: Lesson | null;
}

const key = (profileId: number) => 'bhv.active.v1.' + profileId;

export function readActiveStage(profileId: number): ActiveStage | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(key(profileId)) || 'null');
    if (!data || ![1,2,3,4,5].includes(data.grade) ||
      !['math','english','vietnamese'].includes(data.subject) ||
      (data.number !== null && (!Number.isSafeInteger(data.number) || data.number < 1 || data.number > 10000)) ||
      (data.lesson !== null && !data.lesson?.questions?.length)) return null;
    return data;
  } catch { return null; }
}

export function rememberActiveStage(profile: number, grade: Grade, subject: SubjectId, number: number | null, lesson: Lesson | null) {
  try { sessionStorage.setItem(key(profile), JSON.stringify({grade, subject, number, lesson})); } catch { /* Storage may be disabled. */ }
}

export function forgetActiveStage(profile: number) {
  try { sessionStorage.removeItem(key(profile)); } catch { /* Storage may be disabled. */ }
}
