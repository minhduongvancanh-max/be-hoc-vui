import { getTodayStr, studyDayBounds } from './db.mjs';

export const freezeCost = 5;

export async function dailyState(db, profile) {
  const date = getTodayStr();
  const [start, end] = studyDayBounds(date);
  const counts = await db.queryOne(
    `SELECT COUNT(CASE WHEN stars_earned >= 1 THEN 1 END) AS passed,
      SUM(score) AS correct,
      COUNT(DISTINCT CASE WHEN stars_earned >= 1 THEN subject END) AS subjects
     FROM activity_logs_v2 WHERE profile_id = ? AND studied_at >= ? AND studied_at < ?`,
    profile.id, start, end
  );
  const freeze = await db.queryOne('SELECT bought_on FROM streak_freezes WHERE profile_id = ?', profile.id);
  const goal = (id, title, value, target) => ({ id, title, progress: Math.min(Number(value || 0), target), target });
  return {
    date,
    quests: [
      goal('pass', 'Vượt qua một ải', counts.passed, 1),
      goal('correct', 'Trả lời đúng 5 câu', counts.correct, 5),
      goal('subjects', 'Qua ải ở hai môn khác nhau', counts.subjects, 2),
    ],
    freezeOwned: Boolean(freeze), freezeCost,
    totalStars: Number(profile.total_stars), streakDays: Number(profile.streak_days),
  };
}

export async function advanceStreak(db, profile, now) {
  const today = getTodayStr(now);
  const days = (Date.parse(today) - Date.parse(profile.last_study_date)) / 86400_000;
  if (days === 0) return Math.max(1, profile.streak_days);
  if (days === 1) return profile.streak_days + 1;
  if (days === 2 && profile.streak_days > 0) {
    const yesterday = getTodayStr(now - 86400_000);
    const used = await db.execute('DELETE FROM streak_freezes WHERE profile_id = ? AND bought_on <= ?', profile.id, yesterday);
    if (used) return profile.streak_days + 1;
  }
  return 1;
}
