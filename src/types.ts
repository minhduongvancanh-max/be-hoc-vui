export type SubjectId = 'math' | 'vietnamese' | 'english';
export type Grade = 1 | 2 | 3 | 4 | 5;
export type LessonLevel = 'standard' | 'advanced';
export type QuestionType = 'choice' | 'input' | 'match' | 'order';
export type CarryDifficulty = 'easy' | 'hard';

export interface MatchPair {
  left: string;
  right: string;
}

export interface VerticalMathAid {
  a: number;
  b: number;
  op: '+' | '-';
}

export interface TenFrameAid {
  a: number;
  b: number;
  op: '+' | '-';
}

export interface RectVisualAid {
  length: number;
  width: number;
  mode: 'perimeter' | 'area';
  unit?: string;
}

export interface FractionItemAid {
  num: number;
  den: number;
  label?: string;
}

export interface SpellingAid {
  word: string;
  onset: string;
  rhyme: string;
  tone: string;
  speakSteps: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  visual?: string;
  verticalMath?: VerticalMathAid;
  tenFrame?: TenFrameAid;
  rectVisual?: RectVisualAid;
  fractionVisual?: FractionItemAid[];
  spelling?: SpellingAid;
  options?: string[];
  pairs?: MatchPair[];
  orderTokens?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  hint: string;
  explanation: string;
  speechText?: string;
  speechLang?: 'vi-VN' | 'en-US';
}

export interface Lesson {
  id: string;
  subject: SubjectId;
  grade: Grade;
  level: LessonLevel;
  order: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  curriculumTag: string;
  keyPoints: string[];
  questions: Question[];
  isExam?: boolean;
  timeLimitSeconds?: number;
  isDynamic?: boolean;
  isReview?: boolean;
  skipIntro?: boolean;
}

export interface ChildProfileItem {
  id: number;
  childName: string;
  grade: Grade;
  avatar: string;
  accessory: string;
  dailyGoal: number;
  totalStars: number;
  streakDays: number;
  lastStudyDate: string | null;
  createdAt: string;
}

export interface ParentReward {
  id: number;
  title: string;
  emoji: string;
  starCost: number;
}

export interface RewardRedemption {
  id: number;
  rewardTitle: string;
  rewardEmoji: string;
  starCost: number;
  redeemedAt: string;
}

export interface UserProfile {
  id: number;
  username: string;
  eyeBreakMinutes: number;
  activeProfileId: number;
  childName: string;
  grade: Grade;
  avatar: string;
  accessory: string;
  dailyGoal: number;
  totalStars: number;
  streakDays: number;
  lastStudyDate: string | null;
  createdAt: string;
  profiles: ChildProfileItem[];
}

export interface LessonProgress {
  lessonId: string;
  subject: SubjectId;
  grade: Grade;
  level: LessonLevel;
  bestScore: number;
  totalQuestions: number;
  stars: number;
  attempts: number;
  completedAt: string;
}

export interface ActivityLog {
  id: number;
  lessonId: string;
  lessonTitle: string;
  subject: SubjectId;
  grade: Grade;
  level: LessonLevel;
  score: number;
  totalQuestions: number;
  starsEarned: number;
  durationSeconds: number;
  studiedAt: string;
}

export interface SubjectStat {
  completed: number;
  totalScore: number;
  totalQuestions: number;
  stars: number;
  advancedCompleted: number;
}

export interface ParentSummary {
  user: UserProfile;
  totalLessonsCompleted: number;
  totalStudyMinutes: number;
  subjectStats: Record<SubjectId, SubjectStat>;
  recentLogs: ActivityLog[];
}
