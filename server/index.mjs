import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db,
  hashPassword,
  verifyPassword,
  createSessionToken,
  getTodayStr,
  getYesterdayStr,
  ensureDefaultRewards,
} from './db.mjs';
import {
  recordAttemptEvent,
  getParentSkillReport,
} from './mastery.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

function sanitizeProfile(p) {
  if (!p) return null;
  return {
    id: p.id,
    childName: p.child_name,
    grade: p.grade,
    avatar: p.avatar,
    accessory: p.accessory || '',
    dailyGoal: p.daily_goal,
    totalStars: p.total_stars,
    streakDays: p.streak_days,
    lastStudyDate: p.last_study_date,
    createdAt: p.created_at,
  };
}

function sanitizeAccount(u, profiles, activeProfile) {
  const p = activeProfile || profiles[0];
  return {
    id: u.id,
    username: u.username,
    eyeBreakMinutes: u.eye_break_minutes ?? 20,
    activeProfileId: p.id,
    childName: p.child_name,
    grade: p.grade,
    avatar: p.avatar,
    accessory: p.accessory || '',
    dailyGoal: p.daily_goal,
    totalStars: p.total_stars,
    streakDays: p.streak_days,
    lastStudyDate: p.last_study_date,
    createdAt: u.created_at,
    profiles: profiles.map(sanitizeProfile),
  };
}

function getUserProfiles(userId) {
  return db
    .prepare('SELECT * FROM child_profiles WHERE user_id = ? ORDER BY id ASC')
    .all(userId);
}

function resolveActiveProfile(req) {
  const profiles = getUserProfiles(req.user.id);
  const requestedId = Number(req.headers['x-profile-id'] || req.query.profileId || 0);
  const active = profiles.find((p) => p.id === requestedId) || profiles[0];
  return { profiles, active };
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để đồng bộ tiến độ.' });
  }

  const session = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!session) {
    return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
  }

  req.user = session;
  req.token = token;
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'behocvui-api' });
});

// Natural Text-to-Speech proxy (Vietnamese & English) so audio works reliably on every PC/Tablet/Phone
app.get('/api/tts', async (req, res) => {
  try {
    const rawText = String(req.query.q || '').trim().slice(0, 220);
    const lang = String(req.query.lang || 'vi').startsWith('en') ? 'en' : 'vi';
    if (!rawText) {
      return res.status(400).json({ error: 'Missing text' });
    }

    const ttsUrl = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(rawText)}`;
    const upstream = await fetch(ttsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36',
      },
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: 'TTS upstream unavailable' });
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  } catch (err) {
    console.error('TTS error:', err);
    res.status(502).json({ error: 'TTS failed' });
  }
});

app.post('/api/auth/register', (req, res) => {
  try {
    const { username, password, childName, grade = 1, avatar = '🐼', parentPin = '1234' } = req.body || {};

    const cleanUser = String(username || '').trim().toLowerCase();
    const cleanName = String(childName || '').trim();
    const cleanPin = String(parentPin || '1234').trim();

    if (cleanUser.length < 3) {
      return res.status(400).json({ error: 'Tên đăng nhập cần ít nhất 3 ký tự.' });
    }
    if (!password || String(password).length < 4) {
      return res.status(400).json({ error: 'Mật khẩu cần ít nhất 4 ký tự.' });
    }
    if (!cleanName) {
      return res.status(400).json({ error: 'Vui lòng nhập tên của bé.' });
    }

    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(cleanUser);
    if (exists) {
      return res.status(409).json({ error: 'Tên đăng nhập này đã có người dùng. Hãy chọn tên khác nhé!' });
    }

    const validGrade = Math.min(5, Math.max(1, Number(grade) || 1));
    const nowIso = new Date().toISOString();

    const result = db
      .prepare(
        `INSERT INTO users (username, password_hash, child_name, grade, avatar, parent_pin, daily_goal, eye_break_minutes, total_stars, streak_days, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 3, 20, 0, 0, ?)`
      )
      .run(cleanUser, hashPassword(String(password)), cleanName, validGrade, String(avatar || '🐼'), cleanPin, nowIso);

    const userId = Number(result.lastInsertRowid);
    ensureDefaultRewards(userId);
    db.prepare(
      `INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, created_at)
       VALUES (?, ?, ?, ?, '', 3, 0, 0, ?)`
    ).run(userId, cleanName, validGrade, String(avatar || '🐼'), nowIso);

    const token = createSessionToken();
    db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, userId, nowIso);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const profiles = getUserProfiles(userId);
    res.status(201).json({ token, user: sanitizeAccount(user, profiles, profiles[0]) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Không thể tạo tài khoản. Vui lòng thử lại.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(cleanUser);

    if (!user || !verifyPassword(String(password || ''), user.password_hash)) {
      return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu chưa đúng.' });
    }

    const token = createSessionToken();
    db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(
      token,
      user.id,
      new Date().toISOString()
    );

    const profiles = getUserProfiles(user.id);
    res.json({ token, user: sanitizeAccount(user, profiles, profiles[0]) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Lỗi đăng nhập. Vui lòng thử lại.' });
  }
});

app.post('/api/auth/logout', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(req.token);
  res.json({ ok: true });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const { profiles, active } = resolveActiveProfile(req);
  const progressRows = db
    .prepare('SELECT * FROM lesson_progress_v2 WHERE profile_id = ?')
    .all(active.id);

  const today = getTodayStr();
  const todayCountRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM activity_logs_v2 WHERE profile_id = ? AND substr(studied_at, 1, 10) = ?`)
    .get(active.id, today);

  const treasureRows = db
    .prepare('SELECT treasure_key FROM treasure_claims WHERE profile_id = ?')
    .all(active.id);

  const wrongRows = db
    .prepare('SELECT * FROM wrong_questions WHERE profile_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(active.id);

  const rewardRows = db
    .prepare('SELECT * FROM parent_rewards WHERE user_id = ? ORDER BY star_cost ASC')
    .all(req.user.id);

  const redemptionRows = db
    .prepare('SELECT * FROM reward_redemptions WHERE profile_id = ? ORDER BY redeemed_at DESC LIMIT 15')
    .all(active.id);

  res.json({
    user: sanitizeAccount(req.user, profiles, active),
    todayLessonsCompleted: todayCountRow?.cnt || 0,
    claimedTreasures: treasureRows.map((t) => t.treasure_key),
    wrongQuestions: wrongRows.map((w) => {
      try {
        return JSON.parse(w.question_json);
      } catch {
        return null;
      }
    }).filter(Boolean),
    rewards: rewardRows.map((r) => ({
      id: r.id,
      title: r.title,
      emoji: r.emoji,
      starCost: r.star_cost,
    })),
    redemptions: redemptionRows.map((r) => ({
      id: r.id,
      rewardTitle: r.reward_title,
      rewardEmoji: r.reward_emoji,
      starCost: r.star_cost,
      redeemedAt: r.redeemed_at,
    })),
    progress: progressRows.map((p) => ({
      lessonId: p.lesson_id,
      subject: p.subject,
      grade: p.grade,
      level: p.level,
      bestScore: p.best_score,
      totalQuestions: p.total_questions,
      stars: p.stars,
      attempts: p.attempts,
      completedAt: p.completed_at,
    })),
  });
});

app.post('/api/profiles', authMiddleware, (req, res) => {
  const { childName, grade = 1, avatar = '🐼', dailyGoal = 3 } = req.body || {};
  const existing = getUserProfiles(req.user.id);
  if (existing.length >= 4) {
    return res.status(400).json({ error: 'Mỗi tài khoản gia đình hỗ trợ tối đa 4 hồ sơ bé.' });
  }
  const cleanName = String(childName || '').trim();
  if (!cleanName) {
    return res.status(400).json({ error: 'Vui lòng nhập tên của bé.' });
  }

  const validGrade = Math.min(5, Math.max(1, Number(grade) || 1));
  const validGoal = Math.min(10, Math.max(1, Number(dailyGoal) || 3));
  const nowIso = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, created_at)
       VALUES (?, ?, ?, ?, '', ?, 0, 0, ?)`
    )
    .run(req.user.id, cleanName, validGrade, String(avatar || '🐼'), validGoal, nowIso);

  const newId = Number(info.lastInsertRowid);
  const profiles = getUserProfiles(req.user.id);
  const active = profiles.find((p) => p.id === newId) || profiles[0];

  res.status(201).json({
    profile: sanitizeProfile(active),
    user: sanitizeAccount(req.user, profiles, active),
  });
});

app.delete('/api/profiles/:id', authMiddleware, (req, res) => {
  const targetId = Number(req.params.id);
  const existing = getUserProfiles(req.user.id);
  if (existing.length <= 1) {
    return res.status(400).json({ error: 'Cần giữ lại ít nhất 1 hồ sơ bé.' });
  }
  const owns = existing.some((p) => p.id === targetId);
  if (!owns) {
    return res.status(404).json({ error: 'Không tìm thấy hồ sơ bé.' });
  }

  db.prepare('DELETE FROM child_profiles WHERE id = ? AND user_id = ?').run(targetId, req.user.id);
  const profiles = getUserProfiles(req.user.id);
  res.json({ user: sanitizeAccount(req.user, profiles, profiles[0]) });
});

app.put('/api/profile', authMiddleware, (req, res) => {
  const { childName, grade, avatar, accessory, dailyGoal, parentPin, eyeBreakMinutes } = req.body || {};
  const { active } = resolveActiveProfile(req);

  const nextName = childName !== undefined ? String(childName).trim() || active.child_name : active.child_name;
  const nextGrade = grade !== undefined ? Math.min(5, Math.max(1, Number(grade) || active.grade)) : active.grade;
  const nextAvatar = avatar !== undefined ? String(avatar) || active.avatar : active.avatar;
  const nextAccessory = accessory !== undefined ? String(accessory) : active.accessory || '';
  const nextDailyGoal =
    dailyGoal !== undefined ? Math.min(10, Math.max(1, Number(dailyGoal) || active.daily_goal)) : active.daily_goal;

  db.prepare(
    `UPDATE child_profiles
     SET child_name = ?, grade = ?, avatar = ?, accessory = ?, daily_goal = ?
     WHERE id = ? AND user_id = ?`
  ).run(nextName, nextGrade, nextAvatar, nextAccessory, nextDailyGoal, active.id, req.user.id);

  const nextPin =
    parentPin !== undefined && /^\d{4}$/.test(String(parentPin).trim())
      ? String(parentPin).trim()
      : req.user.parent_pin;
  const nextEyeBreak =
    eyeBreakMinutes !== undefined
      ? Math.min(60, Math.max(0, Number(eyeBreakMinutes)))
      : req.user.eye_break_minutes ?? 20;

  db.prepare(`UPDATE users SET parent_pin = ?, eye_break_minutes = ? WHERE id = ?`).run(
    nextPin,
    nextEyeBreak,
    req.user.id
  );

  const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const profiles = getUserProfiles(req.user.id);
  const updatedActive = profiles.find((p) => p.id === active.id) || profiles[0];
  res.json({ user: sanitizeAccount(updatedUser, profiles, updatedActive) });
});

// Claim a Saga Map treasure chest (+3 bonus stars once per chapter)
app.post('/api/treasure/claim', authMiddleware, (req, res) => {
  const { treasureKey } = req.body || {};
  if (!treasureKey) return res.status(400).json({ error: 'Thiếu mã rương kho báu.' });
  const { active } = resolveActiveProfile(req);

  const already = db
    .prepare('SELECT treasure_key FROM treasure_claims WHERE profile_id = ? AND treasure_key = ?')
    .get(active.id, String(treasureKey));
  if (already) {
    return res.status(400).json({ error: 'Bé đã mở rương kho báu này rồi!' });
  }

  const bonusStars = 3;
  db.prepare('INSERT INTO treasure_claims (profile_id, treasure_key, claimed_at) VALUES (?, ?, ?)').run(
    active.id,
    String(treasureKey),
    new Date().toISOString()
  );
  db.prepare('UPDATE child_profiles SET total_stars = total_stars + ? WHERE id = ?').run(bonusStars, active.id);

  const profiles = getUserProfiles(req.user.id);
  const updatedActive = profiles.find((p) => p.id === active.id) || profiles[0];
  const treasureRows = db
    .prepare('SELECT treasure_key FROM treasure_claims WHERE profile_id = ?')
    .all(active.id);

  res.json({
    bonusStars,
    claimedTreasures: treasureRows.map((t) => t.treasure_key),
    user: sanitizeAccount(req.user, profiles, updatedActive),
  });
});

// Save a wrong question to the child's review notebook
app.post('/api/wrong-questions', authMiddleware, (req, res) => {
  const { question, subject = 'math', grade } = req.body || {};
  if (!question || !question.id) return res.status(400).json({ error: 'Thiếu dữ liệu câu hỏi.' });
  const { active } = resolveActiveProfile(req);

  db.prepare(
    `INSERT OR REPLACE INTO wrong_questions (profile_id, question_id, subject, grade, question_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(active.id, String(question.id), String(subject), Number(grade) || active.grade, JSON.stringify(question), new Date().toISOString());

  res.json({ ok: true });
});

// Resolve (delete) a mastered question from the review notebook
app.delete('/api/wrong-questions/:questionId', authMiddleware, (req, res) => {
  const { active } = resolveActiveProfile(req);
  db.prepare('DELETE FROM wrong_questions WHERE profile_id = ? AND question_id = ?').run(
    active.id,
    String(req.params.questionId)
  );
  res.json({ ok: true });
});

// Parent Rewards CRUD + Child Redeem
app.post('/api/rewards', authMiddleware, (req, res) => {
  const { title, emoji = '🎁', starCost = 10 } = req.body || {};
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) return res.status(400).json({ error: 'Vui lòng nhập tên phần thưởng.' });
  const cost = Math.min(200, Math.max(1, Number(starCost) || 10));

  db.prepare('INSERT INTO parent_rewards (user_id, title, emoji, star_cost, created_at) VALUES (?, ?, ?, ?, ?)').run(
    req.user.id,
    cleanTitle,
    String(emoji || '🎁'),
    cost,
    new Date().toISOString()
  );

  const rewardRows = db.prepare('SELECT * FROM parent_rewards WHERE user_id = ? ORDER BY star_cost ASC').all(req.user.id);
  res.status(201).json({
    rewards: rewardRows.map((r) => ({ id: r.id, title: r.title, emoji: r.emoji, starCost: r.star_cost })),
  });
});

app.delete('/api/rewards/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM parent_rewards WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  const rewardRows = db.prepare('SELECT * FROM parent_rewards WHERE user_id = ? ORDER BY star_cost ASC').all(req.user.id);
  res.json({
    rewards: rewardRows.map((r) => ({ id: r.id, title: r.title, emoji: r.emoji, starCost: r.star_cost })),
  });
});

app.post('/api/rewards/:id/redeem', authMiddleware, (req, res) => {
  const { active } = resolveActiveProfile(req);
  const reward = db
    .prepare('SELECT * FROM parent_rewards WHERE id = ? AND user_id = ?')
    .get(Number(req.params.id), req.user.id);
  if (!reward) return res.status(404).json({ error: 'Không tìm thấy phiếu quà.' });

  if ((active.total_stars || 0) < reward.star_cost) {
    return res.status(400).json({ error: `Bé cần thêm ${reward.star_cost - active.total_stars} sao nữa để đổi quà này nhé!` });
  }

  db.prepare('UPDATE child_profiles SET total_stars = total_stars - ? WHERE id = ?').run(reward.star_cost, active.id);
  db.prepare(
    'INSERT INTO reward_redemptions (profile_id, reward_title, reward_emoji, star_cost, redeemed_at) VALUES (?, ?, ?, ?, ?)'
  ).run(active.id, reward.title, reward.emoji, reward.star_cost, new Date().toISOString());

  const profiles = getUserProfiles(req.user.id);
  const updatedActive = profiles.find((p) => p.id === active.id) || profiles[0];
  const redemptionRows = db
    .prepare('SELECT * FROM reward_redemptions WHERE profile_id = ? ORDER BY redeemed_at DESC LIMIT 15')
    .all(active.id);

  res.json({
    user: sanitizeAccount(req.user, profiles, updatedActive),
    redemptions: redemptionRows.map((r) => ({
      id: r.id,
      rewardTitle: r.reward_title,
      rewardEmoji: r.reward_emoji,
      starCost: r.star_cost,
      redeemedAt: r.redeemed_at,
    })),
  });
});

// Complete a lesson / dynamic math / carry math / exam / review
app.post('/api/progress/complete', authMiddleware, (req, res) => {
  const {
    lessonId,
    lessonTitle,
    subject,
    grade,
    level,
    score,
    totalQuestions,
    durationSeconds = 60,
  } = req.body || {};

  if (!lessonId || !subject || !totalQuestions) {
    return res.status(400).json({ error: 'Thiếu dữ liệu bài học.' });
  }

  const { active } = resolveActiveProfile(req);
  const ratio = Number(score) / Number(totalQuestions);
  let starsEarned = 0;
  if (ratio >= 0.9) starsEarned = 3;
  else if (ratio >= 0.7) starsEarned = 2;
  else if (ratio >= 0.4) starsEarned = 1;

  const nowIso = new Date().toISOString();
  const isDynamic =
    String(lessonId).startsWith('dynamic-') ||
    String(lessonId).startsWith('exam-') ||
    String(lessonId).startsWith('carry-') ||
    String(lessonId).startsWith('review-');

  let starDelta = starsEarned;
  if (!isDynamic) {
    const existing = db
      .prepare('SELECT * FROM lesson_progress_v2 WHERE profile_id = ? AND lesson_id = ?')
      .get(active.id, lessonId);

    if (existing) {
      const newBestScore = Math.max(existing.best_score, Number(score));
      const newStars = Math.max(existing.stars, starsEarned);
      starDelta = Math.max(0, newStars - existing.stars);
      db.prepare(
        `UPDATE lesson_progress_v2
         SET best_score = ?, total_questions = ?, stars = ?, attempts = attempts + 1, completed_at = ?
         WHERE profile_id = ? AND lesson_id = ?`
      ).run(newBestScore, Number(totalQuestions), newStars, nowIso, active.id, lessonId);
    } else {
      db.prepare(
        `INSERT INTO lesson_progress_v2 (profile_id, lesson_id, subject, grade, level, best_score, total_questions, stars, attempts, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      ).run(
        active.id,
        lessonId,
        subject,
        Number(grade) || active.grade,
        level || 'standard',
        Number(score),
        Number(totalQuestions),
        starsEarned,
        nowIso
      );
    }
  }

  db.prepare(
    `INSERT INTO activity_logs_v2 (profile_id, lesson_id, lesson_title, subject, grade, level, score, total_questions, stars_earned, duration_seconds, studied_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    active.id,
    lessonId,
    String(lessonTitle || lessonId),
    subject,
    Number(grade) || active.grade,
    level || 'standard',
    Number(score),
    Number(totalQuestions),
    starsEarned,
    Math.max(1, Number(durationSeconds) || 60),
    nowIso
  );

  const today = getTodayStr();
  const yesterday = getYesterdayStr();
  let nextStreak = active.streak_days || 0;
  if (active.last_study_date === today) {
    nextStreak = Math.max(1, nextStreak);
  } else if (active.last_study_date === yesterday) {
    nextStreak = nextStreak + 1;
  } else {
    nextStreak = 1;
  }

  const nextTotalStars = (active.total_stars || 0) + starDelta;
  db.prepare(
    `UPDATE child_profiles SET total_stars = ?, streak_days = ?, last_study_date = ? WHERE id = ?`
  ).run(nextTotalStars, nextStreak, today, active.id);

  const profiles = getUserProfiles(req.user.id);
  const updatedActive = profiles.find((p) => p.id === active.id) || profiles[0];
  const progressRows = db.prepare('SELECT * FROM lesson_progress_v2 WHERE profile_id = ?').all(active.id);
  const todayCountRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM activity_logs_v2 WHERE profile_id = ? AND substr(studied_at, 1, 10) = ?`)
    .get(active.id, today);

  res.json({
    starsEarned,
    starDelta,
    user: sanitizeAccount(req.user, profiles, updatedActive),
    todayLessonsCompleted: todayCountRow?.cnt || 0,
    progress: progressRows.map((p) => ({
      lessonId: p.lesson_id,
      subject: p.subject,
      grade: p.grade,
      level: p.level,
      bestScore: p.best_score,
      totalQuestions: p.total_questions,
      stars: p.stars,
      attempts: p.attempts,
      completedAt: p.completed_at,
    })),
  });
});

// Record immutable attempt event(s) & recompute skill_mastery (supports offline batch sync)
app.post('/api/attempts', authMiddleware, (req, res) => {
  try {
    const { active } = resolveActiveProfile(req);
    const body = req.body || {};
    const events = Array.isArray(body.events) ? body.events : [body];
    if (events.length === 0) {
      return res.status(400).json({ error: 'Thiếu dữ liệu lượt trả lời.' });
    }

    const results = [];
    for (const ev of events.slice(0, 50)) {
      if (!ev || !ev.clientEventId) continue;
      results.push(recordAttemptEvent(db, active.id, ev));
    }

    const report = getParentSkillReport(db, active.id);
    res.json({
      ok: true,
      results,
      skillMastery: report.skillMastery,
    });
  } catch (err) {
    console.error('Record attempt error:', err);
    res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể ghi nhận lượt học.' });
  }
});

app.get('/api/skills/mastery', authMiddleware, (req, res) => {
  const { active } = resolveActiveProfile(req);
  const report = getParentSkillReport(db, active.id);
  res.json(report);
});

app.post('/api/parent/verify-pin', authMiddleware, (req, res) => {
  const { pin } = req.body || {};
  const ok = String(pin || '').trim() === String(req.user.parent_pin);
  if (!ok) {
    return res.status(403).json({ ok: false, error: 'Mã PIN phụ huynh chưa chính xác (mặc định là 1234).' });
  }
  res.json({ ok: true });
});

app.get('/api/parent/summary', authMiddleware, (req, res) => {
  const { profiles, active } = resolveActiveProfile(req);
  const progressRows = db.prepare('SELECT * FROM lesson_progress_v2 WHERE profile_id = ?').all(active.id);
  const recentLogs = db
    .prepare('SELECT * FROM activity_logs_v2 WHERE profile_id = ? ORDER BY studied_at DESC LIMIT 20')
    .all(active.id);

  const subjectStats = {
    math: { completed: 0, totalScore: 0, totalQuestions: 0, stars: 0, advancedCompleted: 0 },
    vietnamese: { completed: 0, totalScore: 0, totalQuestions: 0, stars: 0, advancedCompleted: 0 },
    english: { completed: 0, totalScore: 0, totalQuestions: 0, stars: 0, advancedCompleted: 0 },
  };

  for (const p of progressRows) {
    const stat = subjectStats[p.subject];
    if (!stat) continue;
    stat.completed += 1;
    stat.totalScore += p.best_score;
    stat.totalQuestions += p.total_questions;
    stat.stars += p.stars;
    if (p.level === 'advanced') stat.advancedCompleted += 1;
  }

  const totalTimeRow = db
    .prepare('SELECT COALESCE(SUM(duration_seconds), 0) AS totalSec FROM activity_logs_v2 WHERE profile_id = ?')
    .get(active.id);

  const skillReport = getParentSkillReport(db, active.id);

  res.json({
    user: sanitizeAccount(req.user, profiles, active),
    totalLessonsCompleted: progressRows.length,
    totalStudyMinutes: Math.round((totalTimeRow?.totalSec || 0) / 60),
    subjectStats,
    skillMastery: skillReport.skillMastery,
    guessSignals: skillReport.guessSignals,
    recentLogs: recentLogs.map((l) => ({
      id: l.id,
      lessonId: l.lesson_id,
      lessonTitle: l.lesson_title,
      subject: l.subject,
      grade: l.grade,
      level: l.level,
      score: l.score,
      totalQuestions: l.total_questions,
      starsEarned: l.stars_earned,
      durationSeconds: l.duration_seconds,
      studiedAt: l.studied_at,
    })),
  });
});

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Bé Học Vui API đang chạy tại http://localhost:${PORT}`);
});
