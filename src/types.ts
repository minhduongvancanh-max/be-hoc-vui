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
  visualObject?: 'bird' | 'apple';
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

export interface BalanceScaleAid {
  leftExpr: string;
  rightExpr: string;
  leftVal: number;
  rightVal: number;
}

export interface NumberLineAid {
  min: number;
  max: number;
  start: number;
  target: number;
  hideTarget?: boolean;
  hideStart?: boolean;
  stepLabel?: string;
}

export interface ClockVisualAid {
  hour: number;
  minute: number;
}

export interface ThreeGroupAid {
  groups: {
    count: number;
    emoji: string;
    op?: '+' | '-';
  }[];
}

export interface InteractiveTenFrameConfig {
  mode: 'count_existing' | 'tap_to_add' | 'count_on' | 'missing_addend';
  initialCount: number;
  initialItem: 'apple_red' | 'star' | 'fish' | 'dot_yellow' | 'cookie' | 'dot_red';
  addItem?: 'apple_green' | 'star' | 'fish' | 'dot_blue' | 'cookie';
  targetTotal: number;
  maxInteractiveAdd?: number;
  highlightDashedSlots?: number;
}

export interface InteractiveFractionConfig {
  mode: 'compare_shapes' | 'shade_bar' | 'shade_pizza' | 'split_parts' | 'scaffold_unequal_compare';
  shape: 'bar' | 'circle';
  referenceNum: number;
  referenceDen: number;
  targetDen: number;
  expectedShaded?: number;
  showGuideLine?: boolean;
  allowSplitButton?: boolean;
  compareChoices?: {
    id: string;
    label: string;
    num: number;
    den: number;
    unequal?: boolean;
  }[];
  compareSecondNum?: number;
  compareSecondDen?: number;
}

export interface ScaffoldQuestion {
  prompt: string;
  options: string[];
  correctAnswer: string;
  hint: string;
  explanation?: string;
  tenFrame?: TenFrameAid;
  fractionVisual?: FractionItemAid[];
  interactiveTenFrame?: InteractiveTenFrameConfig;
  interactiveFraction?: InteractiveFractionConfig;
}

export interface MicroLessonStep {
  caption: string;
  bimMood: 'hello' | 'clap' | 'think' | 'encourage';
  visualState: 'step1' | 'step2' | 'step3';
}

export interface MicroLessonConfig {
  id: string;
  title: string;
  durationLabel: string;
  kind: 'ten_frame_add' | 'equivalent_fraction_bar';
  ctaLabel: string;
  steps: MicroLessonStep[];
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
  balanceScale?: BalanceScaleAid;
  numberLine?: NumberLineAid;
  clockVisual?: ClockVisualAid;
  threeGroupVisual?: ThreeGroupAid;
  options?: string[];
  pairs?: MatchPair[];
  orderTokens?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  hint: string;
  explanation: string;
  speechText?: string;
  speechLang?: 'vi-VN' | 'en-US';
  // Phase 0 skill & telemetry extensions (all optional for 100% backward compatibility)
  skillId?: string;
  difficulty?: 1 | 2 | 3;
  commonErrorTags?: string[];
  distractorErrorTags?: Record<string, string>;
  microLessonId?: string;
  scaffoldQuestion?: ScaffoldQuestion;
  expectedInteraction?: 'none' | 'ten_frame' | 'fraction_model';
  minReadingUnits?: number;
  isReviewQuestion?: boolean;
  sourceQuestionId?: string;
  interactiveTenFrame?: InteractiveTenFrameConfig;
  interactiveFraction?: InteractiveFractionConfig;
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
  microLesson?: MicroLessonConfig;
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
  isDemo?: boolean;
  recoveryContact?: string;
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

export interface AttemptEventPayload {
  clientEventId: string;
  sessionId: string;
  lessonId: string;
  questionId: string;
  questionVersion?: string;
  skillId?: string;
  subject: SubjectId;
  grade: Grade;
  difficulty?: 1 | 2 | 3;
  questionType: QuestionType;
  attemptIndex: number;
  isFirstAttempt: boolean;
  isReview?: boolean;
  reviewStage?: number;
  isScaffold?: boolean;
  parentAttemptId?: number | null;
  selectedAnswer: string;
  selectedOptionIndex?: number | null;
  isCorrect: boolean;
  errorTag?: string | null;
  answerChangeCount: number;
  visualInteractionCount: number;
  hintLevelUsed: number;
  scaffoldUsed: boolean;
  scaffoldResult?: 'passed' | 'failed' | null;
  audioPlayed: boolean;
  audioDurationMs: number;
  questionShownAt: string;
  firstInteractionAt?: string | null;
  answeredAt: string;
  responseTimeMs: number;
  activeTimeMs: number;
  expectedInteraction?: 'none' | 'ten_frame' | 'fraction_model';
  minReadingUnits?: number;
  inputMethod?: 'tap' | 'keyboard' | 'voice';
}

export type SkillStatus = 'not_started' | 'learning' | 'practicing' | 'mastered' | 'needs_support';

export interface SkillMasteryItem {
  profileId: number;
  skillId: string;
  status: SkillStatus;
  evidenceCount: number;
  distinctQuestionCount: number;
  firstAttemptCount: number;
  firstAttemptCorrectCount: number;
  independentCorrectCount: number;
  scaffoldedCorrectCount: number;
  lastErrorTag: string | null;
  errorCounts: Record<string, number>;
  consecutiveIndependentCorrect: number;
  consecutiveWrong: number;
  masteryScore: number;
  confidence: 'low' | 'medium' | 'high';
  algorithmVersion: string;
  reviewStage: number;
  lastPracticedAt: string | null;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  intervalDays: number;
  updatedAt: string;
}

export interface GuessSignalSummary {
  skillId: string;
  flaggedAttempts: number;
  lastAt: string;
  note: string;
}

export interface DiagnosticReportItem {
  id: number;
  kind: 'placement' | 'semester_exam';
  termId: string;
  subjectScope: SubjectId | 'all';
  grade: Grade;
  score: number;
  totalQuestions: number;
  mathScore: number;
  mathTotal: number;
  vnScore: number;
  vnTotal: number;
  enScore: number;
  enTotal: number;
  durationSeconds: number;
  createdAt: string;
}

export interface ParentSummary {
  user: UserProfile;
  totalLessonsCompleted: number;
  totalStudyMinutes: number;
  subjectStats: Record<SubjectId, SubjectStat>;
  skillMastery?: SkillMasteryItem[];
  guessSignals?: GuessSignalSummary[];
  latestPlacement?: DiagnosticReportItem | null;
  semesterExams?: DiagnosticReportItem[];
  recentLogs: ActivityLog[];
}
