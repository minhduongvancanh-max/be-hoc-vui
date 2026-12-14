import { Lesson, SubjectId } from '../types';
import { mathLessons } from './mathLessons';
import { vietnameseLessons } from './vietnameseLessons';
import { englishLessons } from './englishLessons';

export const allLessons: Lesson[] = [
  ...mathLessons,
  ...vietnameseLessons,
  ...englishLessons,
];

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  shortName: string;
  emoji: string;
  image: string;
  tagline: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  badgeBg: string;
  buttonBg: string;
}

export const SUBJECTS: Record<SubjectId, SubjectMeta> = {
  math: {
    id: 'math',
    name: 'Toán học',
    shortName: 'Toán',
    emoji: '🧮',
    image: '/images/subject-math.jpg',
    tagline: 'Số học, Hình học & Tư duy logic',
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-700',
    accentBorder: 'border-sky-200',
    badgeBg: 'bg-sky-100 text-sky-800',
    buttonBg: 'bg-sky-600 hover:bg-sky-700',
  },
  vietnamese: {
    id: 'vietnamese',
    name: 'Tiếng Việt',
    shortName: 'Tiếng Việt',
    emoji: '📖',
    image: '/images/subject-vietnamese.jpg',
    tagline: 'Chính tả, Luyện từ & Câu, Đọc hiểu',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-700',
    accentBorder: 'border-amber-200',
    badgeBg: 'bg-amber-100 text-amber-800',
    buttonBg: 'bg-amber-600 hover:bg-amber-700',
  },
  english: {
    id: 'english',
    name: 'Tiếng Anh',
    shortName: 'Tiếng Anh',
    emoji: '🌍',
    image: '/images/subject-english.jpg',
    tagline: 'Từ vựng, Phát âm & Ngữ pháp',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    badgeBg: 'bg-emerald-100 text-emerald-800',
    buttonBg: 'bg-emerald-600 hover:bg-emerald-700',
  },
};

export const AVATAR_CHOICES = ['🐼', '🦊', '🐰', '🦁', '🐨', '🐯', '🦄', '🐸'];

export const GRADE_LABELS: Record<number, { label: string; note: string }> = {
  1: { label: 'Lớp 1', note: 'Khởi đầu vững vàng' },
  2: { label: 'Lớp 2', note: 'Tự tin khám phá' },
  3: { label: 'Lớp 3', note: 'Tăng tốc tư duy' },
  4: { label: 'Lớp 4', note: 'Chinh phục kiến thức' },
  5: { label: 'Lớp 5', note: 'Sẵn sàng vào lớp 6' },
};
