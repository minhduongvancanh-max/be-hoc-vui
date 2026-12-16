import {
  AttemptEventPayload,
  ChildProfileItem,
  Grade,
  GuessSignalSummary,
  LessonLevel,
  LessonProgress,
  ParentReward,
  ParentSummary,
  Question,
  RewardRedemption,
  SkillMasteryItem,
  SubjectId,
  UserProfile,
} from './types';

const TOKEN_KEY = 'behocvui_token';
const PROFILE_KEY = 'behocvui_profile_id';

export function getSavedToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(PROFILE_KEY);
}

export function getSavedProfileId(): number | null {
  const raw = localStorage.getItem(PROFILE_KEY);
  return raw ? Number(raw) : null;
}

export function saveProfileId(id: number) {
  localStorage.setItem(PROFILE_KEY, String(id));
}

export interface DailyQuestState {
  date: string;
  quests: { id: string; title: string; progress: number; target: number }[];
  freezeOwned: boolean;
  freezeCost: number;
  totalStars: number;
  streakDays: number;
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function request<T>(path: string, options: RequestInit = {}, profileId = getSavedProfileId()): Promise<T> {
  const token = getSavedToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (profileId) {
    headers['X-Profile-Id'] = String(profileId);
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.error || 'Đã có lỗi xảy ra, vui lòng thử lại.');
  }
  return data as T;
}

export const api = {
  dailyQuests(profileId: number, signal?: AbortSignal) {
    return request<DailyQuestState>('/api/daily-quests', { signal }, profileId);
  },

  buyStreakFreeze(profileId: number) {
    return request<DailyQuestState>('/api/streak-freeze', { method: 'POST', body: '{}' }, profileId);
  },

  register(payload: {
    username: string;
    password: string;
    childName: string;
    grade: Grade;
    avatar: string;
    parentPin?: string;
    recoveryContact?: string;
  }) {
    return request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { username: string; password: string }) {
    return request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  resetPassword(payload: {
    username: string;
    parentPin: string;
    recoveryContact?: string;
    newPassword: string;
  }) {
    return request<{ token: string; user: UserProfile }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  exportFamilyBackup() {
    return request<Record<string, unknown>>('/api/parent/export');
  },

  me(overrideProfileId?: number) {
    const query = overrideProfileId ? `?profileId=${overrideProfileId}` : '';
    return request<{
      user: UserProfile;
      todayLessonsCompleted: number;
      claimedTreasures: string[];
      wrongQuestions: Question[];
      rewards: ParentReward[];
      redemptions: RewardRedemption[];
      progress: LessonProgress[];
    }>(`/api/auth/me${query}`);
  },

  createChildProfile(payload: { childName: string; grade: Grade; avatar: string; dailyGoal?: number }) {
    return request<{ profile: ChildProfileItem; user: UserProfile }>('/api/profiles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteChildProfile(id: number) {
    return request<{ user: UserProfile }>(`/api/profiles/${id}`, {
      method: 'DELETE',
    });
  },

  updateProfile(payload: {
    childName?: string;
    grade?: Grade;
    avatar?: string;
    accessory?: string;
    dailyGoal?: number;
    parentPin?: string;
    eyeBreakMinutes?: number;
    recoveryContact?: string;
  }) {
    return request<{ user: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  claimTreasure(treasureKey: string) {
    return request<{
      bonusStars: number;
      claimedTreasures: string[];
      user: UserProfile;
    }>('/api/treasure/claim', {
      method: 'POST',
      body: JSON.stringify({ treasureKey }),
    });
  },

  saveWrongQuestion(payload: { question: Question; subject: SubjectId; grade: Grade }) {
    return request<{ ok: boolean }>('/api/wrong-questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  resolveWrongQuestion(questionId: string) {
    return request<{ ok: boolean }>(`/api/wrong-questions/${encodeURIComponent(questionId)}`, {
      method: 'DELETE',
    });
  },

  createReward(payload: { title: string; emoji: string; starCost: number }) {
    return request<{ rewards: ParentReward[] }>('/api/rewards', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteReward(id: number) {
    return request<{ rewards: ParentReward[] }>(`/api/rewards/${id}`, {
      method: 'DELETE',
    });
  },

  redeemReward(id: number) {
    return request<{ user: UserProfile; redemptions: RewardRedemption[] }>(`/api/rewards/${id}/redeem`, {
      method: 'POST',
    });
  },

  completeLesson(payload: {
    lessonId: string;
    lessonTitle: string;
    subject: SubjectId;
    grade: Grade;
    level: LessonLevel;
    score: number;
    totalQuestions: number;
    durationSeconds: number;
  }) {
    return request<{
      starsEarned: number;
      starDelta: number;
      user: UserProfile;
      todayLessonsCompleted: number;
      progress: LessonProgress[];
    }>('/api/progress/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  verifyParentPin(pin: string) {
    return request<{ ok: boolean }>('/api/parent/verify-pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
  },

  getParentSummary() {
    return request<ParentSummary>('/api/parent/summary');
  },

  recordAttempts(events: AttemptEventPayload[]) {
    return request<{
      ok: boolean;
      results: {
        deduplicated: boolean;
        event: {
          id: number;
          clientEventId: string;
          guessRiskScore: number;
          guessRiskLevel: 'normal' | 'watch' | 'likely_guessing' | 'clear_guessing';
          guessReasons: string[];
        };
        mastery: SkillMasteryItem | null;
      }[];
      skillMastery: SkillMasteryItem[];
    }>('/api/attempts', {
      method: 'POST',
      body: JSON.stringify({ events }),
    });
  },

  getSkillMastery() {
    return request<{
      skillMastery: SkillMasteryItem[];
      guessSignals: GuessSignalSummary[];
    }>('/api/skills/mastery');
  },

  getArenaStatus(grade: Grade) {
    return request<{
      weekKey: string;
      grade: Grade;
      myBest: {
        bestScore: number;
        totalQuestions: number;
        bestDurationSeconds: number;
        medal: 'gold' | 'silver' | 'bronze' | 'none';
        attempts: number;
      } | null;
      leaderboard: {
        rank: number;
        profileId: number;
        childName: string;
        avatar: string;
        bestScore: number;
        totalQuestions: number;
        bestDurationSeconds: number;
        medal: 'gold' | 'silver' | 'bronze' | 'none';
        isMe: boolean;
      }[];
    }>(`/api/arena/status?grade=${grade}`);
  },

  submitArenaScore(payload: {
    grade: Grade;
    score: number;
    totalQuestions: number;
    durationSeconds: number;
  }) {
    return request<{
      weekKey: string;
      medal: 'gold' | 'silver' | 'bronze' | 'none';
      starDelta: number;
      starsEarned: number;
      user: UserProfile;
      leaderboard: {
        rank: number;
        profileId: number;
        childName: string;
        avatar: string;
        bestScore: number;
        totalQuestions: number;
        bestDurationSeconds: number;
        medal: 'gold' | 'silver' | 'bronze' | 'none';
        isMe: boolean;
      }[];
    }>('/api/arena/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  saveDiagnosticReport(payload: {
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
  }) {
    return request<{ ok: boolean }>('/api/diagnostics/save', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
