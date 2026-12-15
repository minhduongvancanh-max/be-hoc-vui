import { Lesson, SubjectId } from '../types';
import { mathLessons } from './mathLessons';
import { vietnameseLessons } from './vietnameseLessons';
import { englishLessons } from './englishLessons';

export const allLessons: Lesson[] = [
  ...mathLessons,
  ...vietnameseLessons,
  ...englishLessons,
];

export * from './subjectMeta';
