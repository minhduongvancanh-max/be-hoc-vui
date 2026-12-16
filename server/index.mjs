import express from 'express';
import cors from 'cors';
import dns from 'node:dns';
import { advanceStreak, dailyState, freezeCost } from './daily.mjs';
import { serveSpeech } from './tts.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Avoid Node happy-eyeballs IPv6 ETIMEDOUT on cloud hosts (e.g. Render -> Google TTS)
dns.setDefaultResultOrder('ipv4first');
import {
  db,
  dbDriver,
  hashPassword,
  verifyPassword,
  createSessionToken,
  getTodayStr,
  studyDayBounds,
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
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'microphone=(self)');
  next();
});
app.use(cors());
app.use(express.json({ limit: '256kb' }));

function sanitizeProfile(p) {
  if (!p) return null;
  return {
    id: Number(p.id),
    childName: p.child_name,
    grade: Number(p.grade),
    avatar: p.avatar,
    accessory: p.accessory || '',
    dailyGoal: Number(p.daily_goal),
    totalStars: Number(p.total_stars || 0),
    streakDays: Number(p.streak_days || 0),
    lastStudyDate: p.last_study_date,
    createdAt: p.created_at,
  };
}

function sanitizeAccount(u, profiles, activeProfile) {
  const p = activeProfile || profiles[0];
  return {
    id: Number(u.id),
    username: u.username,
    isDemo: u.username === 'behocvui',
    recoveryContact: u.recovery_contact || '',
    eyeBreakMinutes: Number(u.eye_break_minutes ?? 20),
    activeProfileId: Number(p.id),
    childName: p.child_name,
    grade: Number(p.grade),
    avatar: p.avatar,
    accessory: p.accessory || '',
    dailyGoal: Number(p.daily_goal),
    totalStars: Number(p.total_stars || 0),
    streakDays: Number(p.streak_days || 0),
    lastStudyDate: p.last_study_date,
    createdAt: u.created_at,
    profiles: profiles.map(sanitizeProfile),
  };
}

async function getUserProfiles(db, userId) {
  return await db.queryAll('SELECT * FROM child_profiles WHERE user_id = ? ORDER BY id ASC', userId);
}

async function resolveActiveProfile(db, req) {
  const profiles = await getUserProfiles(db, req.user.id);
  const requestedId = Number(req.headers['x-profile-id'] || req.query.profileId || 0);
  const active = profiles.find((p) => p.id === requestedId) || profiles[0];
  return { profiles, active };
}

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để đồng bộ tiến độ.' });
  }

  const session = await db.queryOne(`SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`, token);

  if (!session) {
    return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
  }

  req.user = session;
  req.token = token;
  next();
}

app.get('/api/health', async (_req, res) => {
  await db.queryOne('SELECT 1');
  res.json({ ok: true, version: '1.0.0', dbDriver, timestamp: new Date().toISOString() });
});

app.get('/api/tts', serveSpeech);

function respond(status, body) {
  return { status, body };
}

// Commit before acknowledging a write. Serialize changes for a family so
// concurrent requests cannot both spend the same stars or overwrite mastery.
function writeRoute(handler, onError) {
  return async (req, res) => {
    try {
      const response = await db.transaction(async tx => {
        if (dbDriver === 'postgres' && req.user) {
          await tx.queryOne('SELECT id FROM users WHERE id = ? FOR UPDATE', req.user.id);
        }
        return handler(tx, req);
      });
      res.status(response.status).json(response.body);
    } catch (error) {
      if (onError) return onError(error, res);
      throw error;
    }
  };
}

app.get('/api/daily-quests', authMiddleware, async (req, res) => {
  const { active } = await resolveActiveProfile(db, req);
  res.set('Cache-Control', 'no-store').json(await dailyState(db, active));
});

app.post('/api/streak-freeze', authMiddleware, writeRoute(async (db, req) => {
  const { active } = await resolveActiveProfile(db, req);
  const owned = await db.queryOne('SELECT 1 FROM streak_freezes WHERE profile_id = ?', active.id);
  if (!owned) {
    const paid = await db.execute('UPDATE child_profiles SET total_stars = total_stars - ? WHERE id = ? AND total_stars >= ?', freezeCost, active.id, freezeCost);
    if (!paid) return respond(409, { error: 'Ví chưa đủ sao để đóng băng chuỗi.' });
    await db.execute('INSERT INTO streak_freezes (profile_id, bought_on) VALUES (?, ?)', active.id, getTodayStr());
    active.total_stars -= freezeCost;
  }
  return respond(200, await dailyState(db, active));
}));

const learningEventTypes = new Set(['stage_start', 'stage_abandon', 'question_wrong', 'retry_pass']);
app.post('/api/telemetry', authMiddleware, writeRoute(async (db, req) => {
  const { eventId, type, stageId, sessionId, questionIndex = null } = req.body || {};
  const validId = value => typeof value === 'string' && value.length > 0 && value.length <= 200;
  if (!learningEventTypes.has(type) || ![eventId, stageId, sessionId].every(validId) ||
      (questionIndex !== null && (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex > 10000))) {
    return respond(400, { error: 'Sự kiện học tập không hợp lệ.' });
  }
  const { active } = await resolveActiveProfile(db, req);
  if (req.headers['x-profile-id'] && active.id !== Number(req.headers['x-profile-id'])) {
    return respond(404, { error: 'Không tìm thấy hồ sơ.' });
  }
  await db.execute(`INSERT INTO learning_events (profile_id, event_id, event_type, session_id, stage_id, question_index, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (profile_id, event_id) DO NOTHING`,
    active.id, eventId, type, sessionId, stageId, questionIndex, new Date().toISOString());
  return respond(200, { ok: true });
}));

const authFailures = new Map(); // key -> { count, resetAt }
function checkRateBucket(key, maxAttempts, windowMs) {
  const now = Date.now();
  const rec = authFailures.get(key);
  if (rec && rec.resetAt > now && rec.count >= maxAttempts) {
    return Math.max(1, Math.ceil((rec.resetAt - now) / 1000));
  }
  return 0;
}
function recordRateFailure(key, windowMs) {
  const now = Date.now();
  const rec = authFailures.get(key);
  const nextCount = rec && rec.resetAt > now ? rec.count + 1 : 1;
  authFailures.set(key, { count: nextCount, resetAt: now + windowMs });
  if (authFailures.size > 4000) {
    for (const [k, v] of authFailures) {
      if (v.resetAt <= now) authFailures.delete(k);
    }
  }
}

app.post('/api/auth/register', writeRoute(async (db, req) => {
  const { username, password, childName, grade = 1, avatar = '🐼', parentPin = '1234', recoveryContact = '' } = req.body || {};

  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanName = String(childName || '').trim();
  const cleanPin = /^\d{4}$/.test(String(parentPin || '').trim()) ? String(parentPin).trim() : '1234';
  const cleanRecovery = String(recoveryContact || '').trim().slice(0, 120);

  if (cleanUser.length < 3) {
    return respond(400, { error: 'Tên đăng nhập cần ít nhất 3 ký tự.' });
  }
  if (!password || String(password).length < 4) {
    return respond(400, { error: 'Mật khẩu cần ít nhất 4 ký tự.' });
  }
  if (!cleanName) {
    return respond(400, { error: 'Vui lòng nhập tên của bé.' });
  }

  const validGrade = Math.min(5, Math.max(1, Number(grade) || 1));
  const nowIso = new Date().toISOString();

  const result = await db.queryOne(`INSERT INTO users (username, password_hash, child_name, grade, avatar, parent_pin, recovery_contact, daily_goal, eye_break_minutes, total_stars, streak_days, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 3, 20, 0, 0, ?) ON CONFLICT(username) DO NOTHING RETURNING id`, cleanUser, hashPassword(String(password)), cleanName, validGrade, String(avatar || '🐼'), cleanPin, cleanRecovery, nowIso);

  if (!result) {
    return respond(409, { error: 'Tên đăng nhập này đã có người dùng. Hãy chọn tên khác nhé!' });
  }
  const userId = result.id;
  await ensureDefaultRewards(db, userId);
  await db.execute(`INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, created_at)
     VALUES (?, ?, ?, ?, '', 3, 0, 0, ?)`, userId, cleanName, validGrade, String(avatar || '🐼'), nowIso);

  const token = createSessionToken();
  await db.execute('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)', token, userId, nowIso);

  const user = await db.queryOne('SELECT * FROM users WHERE id = ?', userId);
  const profiles = await getUserProfiles(db, userId);
  return respond(201, { token, user: sanitizeAccount(user, profiles, profiles[0]) });
}, (err, res) => {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Không thể tạo tài khoản. Vui lòng thử lại.' });
}));

app.post('/api/auth/login', writeRoute(async (db, req) => {
  const { username, password } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  const rateKey = `login:${req.ip || 'local'}:${cleanUser}`;
  const waitSec = checkRateBucket(rateKey, 8, 3 * 60_000);
  if (waitSec > 0) {
    return respond(429, { error: `Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${waitSec} giây.` });
  }

  const user = await db.queryOne('SELECT * FROM users WHERE username = ?', cleanUser);

  if (!user || !verifyPassword(String(password || ''), user.password_hash)) {
    recordRateFailure(rateKey, 3 * 60_000);
    return respond(401, { error: 'Tên đăng nhập hoặc mật khẩu chưa đúng.' });
  }
  authFailures.delete(rateKey);

  const token = createSessionToken();
  await db.execute('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)',
    token,
    user.id,
    new Date().toISOString()
  );

  const profiles = await getUserProfiles(db, user.id);
  return respond(200, { token, user: sanitizeAccount(user, profiles, profiles[0]) });
}, (err, res) => {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Lỗi đăng nhập. Vui lòng thử lại.' });
}));

app.post('/api/auth/change-password', authMiddleware, writeRoute(async (db, req) => {
  if (req.user.username === 'behocvui') {
    return respond(403, { error: 'Đây là tài khoản dùng thử chung. Hãy tạo tài khoản gia đình riêng để đặt mật khẩu riêng nhé!' });
  }
  const { currentPassword, newPassword } = req.body || {};
  if (!verifyPassword(String(currentPassword || ''), req.user.password_hash)) {
    return respond(403, { error: 'Mật khẩu hiện tại chưa chính xác.' });
  }
  if (!newPassword || String(newPassword).length < 4) {
    return respond(400, { error: 'Mật khẩu mới cần ít nhất 4 ký tự.' });
  }
  await db.execute('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(String(newPassword)), req.user.id);
  await db.execute('DELETE FROM sessions WHERE user_id = ? AND token <> ?', req.user.id, req.token);
  return respond(200, { ok: true });
}));

app.post('/api/auth/reset-password', writeRoute(async (db, req) => {
  const { username, parentPin, recoveryContact = '', newPassword } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanUser) {
    return respond(400, { error: 'Vui lòng nhập tên đăng nhập cần khôi phục.' });
  }
  if (cleanUser === 'behocvui') {
    return respond(403, { error: 'Tài khoản dùng thử chung luôn có mật khẩu mặc định là 123456.' });
  }
  if (!newPassword || String(newPassword).length < 4) {
    return respond(400, { error: 'Mật khẩu mới cần ít nhất 4 ký tự.' });
  }

  const rateKey = `reset:${req.ip || 'local'}:${cleanUser}`;
  const waitSec = checkRateBucket(rateKey, 5, 5 * 60_000);
  if (waitSec > 0) {
    return respond(429, { error: `Thử khôi phục quá nhiều lần. Vui lòng chờ ${waitSec} giây rồi thử lại.` });
  }

  const user = await db.queryOne('SELECT * FROM users WHERE username = ?', cleanUser);
  const pinMatch = Boolean(user) && String(parentPin || '').trim() === String(user.parent_pin);
  const savedRecovery = String(user?.recovery_contact || '').trim().toLowerCase();
  const recoveryMatch =
    !savedRecovery || String(recoveryContact || '').trim().toLowerCase() === savedRecovery;

  if (!user || !pinMatch || !recoveryMatch) {
    recordRateFailure(rateKey, 5 * 60_000);
    return respond(403, {
      error: savedRecovery
        ? 'Tên đăng nhập, mã PIN phụ huynh hoặc Email/SĐT khôi phục chưa khớp.'
        : 'Tên đăng nhập hoặc mã PIN phụ huynh 4 số chưa khớp.',
    });
  }
  authFailures.delete(rateKey);

  await db.execute('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(String(newPassword)), user.id);
  await db.execute('DELETE FROM sessions WHERE user_id = ?', user.id);
  const token = createSessionToken();
  await db.execute('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)', token, user.id, new Date().toISOString());
  const profiles = await getUserProfiles(db, user.id);
  return respond(200, { token, user: sanitizeAccount(user, profiles, profiles[0]) });
}));

app.post('/api/auth/logout', authMiddleware, writeRoute(async (db, req) => {
  await db.execute('DELETE FROM sessions WHERE token = ?', req.token);
  return respond(200, { ok: true });
}));

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  const { profiles, active } = await resolveActiveProfile(db, req);
  const progressRows = await db.queryAll('SELECT * FROM lesson_progress_v2 WHERE profile_id = ?', active.id);

  const today = getTodayStr();
  const todayCountRow = await db.queryOne(`SELECT CAST(COUNT(*) AS INTEGER) AS cnt FROM activity_logs_v2 WHERE profile_id = ? AND stars_earned >= 1 AND studied_at >= ? AND studied_at < ?`, active.id, ...studyDayBounds(today));

  const treasureRows = await db.queryAll('SELECT treasure_key FROM treasure_claims WHERE profile_id = ?', active.id);

  const wrongRows = await db.queryAll('SELECT * FROM wrong_questions WHERE profile_id = ? ORDER BY created_at DESC LIMIT 30', active.id);

  const rewardRows = await db.queryAll('SELECT * FROM parent_rewards WHERE user_id = ? ORDER BY star_cost ASC', req.user.id);

  const redemptionRows = await db.queryAll('SELECT * FROM reward_redemptions WHERE profile_id = ? ORDER BY redeemed_at DESC LIMIT 15', active.id);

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

app.post('/api/profiles', authMiddleware, writeRoute(async (db, req) => {
  const { childName, grade = 1, avatar = '🐼', dailyGoal = 3 } = req.body || {};
  const existing = await getUserProfiles(db, req.user.id);
  if (existing.length >= 4) {
    return respond(400, { error: 'Mỗi tài khoản gia đình hỗ trợ tối đa 4 hồ sơ bé.' });
  }
  const cleanName = String(childName || '').trim();
  if (!cleanName) {
    return respond(400, { error: 'Vui lòng nhập tên của bé.' });
  }

  const validGrade = Math.min(5, Math.max(1, Number(grade) || 1));
  const validGoal = Math.min(10, Math.max(1, Number(dailyGoal) || 3));
  const nowIso = new Date().toISOString();

  const info = await db.queryOne(`INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, created_at)
       VALUES (?, ?, ?, ?, '', ?, 0, 0, ?) RETURNING id`, req.user.id, cleanName, validGrade, String(avatar || '🐼'), validGoal, nowIso);

  const newId = Number(info.id);
  const profiles = await getUserProfiles(db, req.user.id);
  const active = profiles.find((p) => p.id === newId) || profiles[0];

  return respond(201, {
    profile: sanitizeProfile(active),
    user: sanitizeAccount(req.user, profiles, active),
  });
}));

app.delete('/api/profiles/:id', authMiddleware, writeRoute(async (db, req) => {
  const targetId = Number(req.params.id);
  const existing = await getUserProfiles(db, req.user.id);
  if (req.user.username === 'behocvui' && existing.length <= 2) {
    return respond(403, { error: 'Tài khoản dùng thử chung luôn giữ sẵn 2 hồ sơ mẫu.' });
  }
  if (existing.length <= 1) {
    return respond(400, { error: 'Cần giữ lại ít nhất 1 hồ sơ bé.' });
  }
  const owns = existing.some((p) => p.id === targetId);
  if (!owns) {
    return respond(404, { error: 'Không tìm thấy hồ sơ bé.' });
  }

  await db.execute('DELETE FROM child_profiles WHERE id = ? AND user_id = ?', targetId, req.user.id);
  const profiles = await getUserProfiles(db, req.user.id);
  return respond(200, { user: sanitizeAccount(req.user, profiles, profiles[0]) });
}));

app.put('/api/profile', authMiddleware, writeRoute(async (db, req) => {
  const { childName, grade, avatar, accessory, dailyGoal, parentPin, eyeBreakMinutes, recoveryContact } = req.body || {};
  const { active } = await resolveActiveProfile(db, req);

  if (req.user.username === 'behocvui' && parentPin !== undefined && String(parentPin).trim() !== '1234') {
    return respond(403, {
      error: 'Tài khoản dùng thử chung luôn giữ mã PIN 1234. Hãy tạo tài khoản gia đình riêng để đặt PIN riêng nhé!',
    });
  }

  const nextName = childName !== undefined ? String(childName).trim() || active.child_name : active.child_name;
  const nextGrade = grade !== undefined ? Math.min(5, Math.max(1, Number(grade) || active.grade)) : active.grade;
  const nextAvatar = avatar !== undefined ? String(avatar) || active.avatar : active.avatar;
  const nextAccessory = accessory !== undefined ? String(accessory) : active.accessory || '';
  const nextDailyGoal =
    dailyGoal !== undefined ? Math.min(10, Math.max(1, Number(dailyGoal) || active.daily_goal)) : active.daily_goal;

  await db.execute(`UPDATE child_profiles
     SET child_name = ?, grade = ?, avatar = ?, accessory = ?, daily_goal = ?
     WHERE id = ? AND user_id = ?`, nextName, nextGrade, nextAvatar, nextAccessory, nextDailyGoal, active.id, req.user.id);

  const nextPin =
    req.user.username === 'behocvui'
      ? '1234'
      : parentPin !== undefined && /^\d{4}$/.test(String(parentPin).trim())
      ? String(parentPin).trim()
      : req.user.parent_pin;
  const nextEyeBreak =
    eyeBreakMinutes !== undefined
      ? Math.min(60, Math.max(0, Number(eyeBreakMinutes)))
      : req.user.eye_break_minutes ?? 20;
  const nextRecovery =
    req.user.username === 'behocvui'
      ? ''
      : recoveryContact !== undefined
      ? String(recoveryContact).trim().slice(0, 120)
      : req.user.recovery_contact || '';

  await db.execute(`UPDATE users SET parent_pin = ?, eye_break_minutes = ?, recovery_contact = ? WHERE id = ?`,
    nextPin,
    nextEyeBreak,
    nextRecovery,
    req.user.id
  );

  const updatedUser = await db.queryOne('SELECT * FROM users WHERE id = ?', req.user.id);
  const profiles = await getUserProfiles(db, req.user.id);
  const updatedActive = profiles.find((p) => p.id === active.id) || profiles[0];
  return respond(200, { user: sanitizeAccount(updatedUser, profiles, updatedActive) });
}));

// Claim a Saga Map treasure chest (+3 bonus stars once per chapter)
app.post('/api/treasure/claim', authMiddleware, writeRoute(async (db, req) => {
  const { treasureKey } = req.body || {};
  if (!treasureKey) return respond(400, { error: 'Thiếu mã rương kho báu.' });
  const { active } = await resolveActiveProfile(db, req);

  const bonusStars = 3;
  const claimed = await db.queryOne(
    'INSERT INTO treasure_claims (profile_id, treasure_key, claimed_at) VALUES (?, ?, ?) ON CONFLICT (profile_id, treasure_key) DO NOTHING RETURNING treasure_key',
    active.id,
    String(treasureKey),
    new Date().toISOString()
  );
  if (!claimed) {
    return respond(400, { error: 'Bé đã mở rương kho báu này rồi!' });
  }
  await db.execute('UPDATE child_profiles SET total_stars = total_stars + ? WHERE id = ?', bonusStars, active.id);

  const profiles = await getUserProfiles(db, req.user.id);
  const updatedActive = profiles.find((p) => p.id === active.id) || profiles[0];
  const treasureRows = await db.queryAll('SELECT treasure_key FROM treasure_claims WHERE profile_id = ?', active.id);

  return respond(200, {
    bonusStars,
    claimedTreasures: treasureRows.map((t) => t.treasure_key),
    user: sanitizeAccount(req.user, profiles, updatedActive),
  });
}));

// Save a wrong question to the child's review notebook
app.post('/api/wrong-questions', authMiddleware, writeRoute(async (db, req) => {
  const { question, subject = 'math', grade } = req.body || {};
  if (!question || !question.id) return respond(400, { error: 'Thiếu dữ liệu câu hỏi.' });
  const { active } = await resolveActiveProfile(db, req);

  await db.execute(`INSERT INTO wrong_questions (profile_id, question_id, subject, grade, question_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(profile_id, question_id) DO UPDATE SET
     subject = excluded.subject, grade = excluded.grade, question_json = excluded.question_json, created_at = excluded.created_at`, active.id, String(question.id), String(subject), Number(grade) || active.grade, JSON.stringify(question), new Date().toISOString());

  return respond(200, { ok: true });
}));

// Resolve (delete) a mastered question from the review notebook
app.delete('/api/wrong-questions/:questionId', authMiddleware, writeRoute(async (db, req) => {
  const { active } = await resolveActiveProfile(db, req);
  await db.execute('DELETE FROM wrong_questions WHERE profile_id = ? AND question_id = ?',
    active.id,
    String(req.params.questionId)
  );
  return respond(200, { ok: true });
}));

// Parent Rewards CRUD + Child Redeem
app.post('/api/rewards', authMiddleware, writeRoute(async (db, req) => {
  const { title, emoji = '🎁', starCost = 10 } = req.body || {};
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) return respond(400, { error: 'Vui lòng nhập tên phần thưởng.' });
  const cost = Math.min(200, Math.max(1, Number(starCost) || 10));

  await db.execute('INSERT INTO parent_rewards (user_id, title, emoji, star_cost, created_at) VALUES (?, ?, ?, ?, ?)',
    req.user.id,
    cleanTitle,
    String(emoji || '🎁'),
    cost,
    new Date().toISOString()
  );

  const rewardRows = await db.queryAll('SELECT * FROM parent_rewards WHERE user_id = ? ORDER BY star_cost ASC', req.user.id);
  return respond(201, {
    rewards: rewardRows.map((r) => ({ id: r.id, title: r.title, emoji: r.emoji, starCost: r.star_cost })),
  });
}));

app.delete('/api/rewards/:id', authMiddleware, writeRoute(async (db, req) => {
  await db.execute('DELETE FROM parent_rewards WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
  const rewardRows = await db.queryAll('SELECT * FROM parent_rewards WHERE user_id = ? ORDER BY star_cost ASC', req.user.id);
  return respond(200, {
    rewards: rewardRows.map((r) => ({ id: r.id, title: r.title, emoji: r.emoji, starCost: r.star_cost })),
  });
}));

app.post('/api/rewards/:id/redeem', authMiddleware, writeRoute(async (db, req) => {
  const { active } = await resolveActiveProfile(db, req);
  const reward = await db.queryOne('SELECT * FROM parent_rewards WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
  if (!reward) return respond(404, { error: 'Không tìm thấy phiếu quà.' });

  const deducted = await db.queryOne(
    'UPDATE child_profiles SET total_stars = total_stars - ? WHERE id = ? AND total_stars >= ? RETURNING id',
    reward.star_cost,
    active.id,
    reward.star_cost
  );
  if (!deducted) {
    return respond(400, { error: `Bé cần thêm ${reward.star_cost - (active.total_stars || 0)} sao nữa để đổi quà này nhé!` });
  }
  await db.execute('INSERT INTO reward_redemptions (profile_id, reward_title, reward_emoji, star_cost, redeemed_at) VALUES (?, ?, ?, ?, ?)', active.id, reward.title, reward.emoji, reward.star_cost, new Date().toISOString());

  const profiles = await getUserProfiles(db, req.user.id);
  const updatedActive = profiles.find((p) => p.id === active.id) || profiles[0];
  const redemptionRows = await db.queryAll('SELECT * FROM reward_redemptions WHERE profile_id = ? ORDER BY redeemed_at DESC LIMIT 15', active.id);

  return respond(200, {
    user: sanitizeAccount(req.user, profiles, updatedActive),
    redemptions: redemptionRows.map((r) => ({
      id: r.id,
      rewardTitle: r.reward_title,
      rewardEmoji: r.reward_emoji,
      starCost: r.star_cost,
      redeemedAt: r.redeemed_at,
    })),
  });
}));

// Complete a lesson / dynamic math / carry math / exam / review
app.post('/api/progress/complete', authMiddleware, writeRoute(async (db, req) => {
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
    return respond(400, { error: 'Thiếu dữ liệu bài học.' });
  }

  const { active } = await resolveActiveProfile(db, req);
  const ratio = Number(score) / Number(totalQuestions);
  let starsEarned = 0;
  if (ratio >= 0.9) starsEarned = 3;
  else if (ratio >= 0.7) starsEarned = 2;
  else if (ratio >= 0.6) starsEarned = 1;

  const nowIso = new Date().toISOString();
  const isDynamic =
    String(lessonId).startsWith('dynamic-') ||
    String(lessonId).startsWith('exam-') ||
    String(lessonId).startsWith('carry-') ||
    String(lessonId).startsWith('review-');

  let starDelta = starsEarned;
  if (!isDynamic) {
    const existing = await db.queryOne('SELECT * FROM lesson_progress_v2 WHERE profile_id = ? AND lesson_id = ?', active.id, lessonId);

    if (existing) {
      const newBestScore = Math.max(existing.best_score, Number(score));
      const newStars = Math.max(existing.stars, starsEarned);
      starDelta = Math.max(0, newStars - existing.stars);
      await db.execute(`UPDATE lesson_progress_v2
         SET best_score = ?, total_questions = ?, stars = ?, attempts = attempts + 1, completed_at = ?
         WHERE profile_id = ? AND lesson_id = ?`, newBestScore, Number(totalQuestions), newStars, nowIso, active.id, lessonId);
    } else {
      await db.execute(`INSERT INTO lesson_progress_v2 (profile_id, lesson_id, subject, grade, level, best_score, total_questions, stars, attempts, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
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

  await db.execute(`INSERT INTO activity_logs_v2 (profile_id, lesson_id, lesson_title, subject, grade, level, score, total_questions, stars_earned, duration_seconds, studied_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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

  const now = Date.parse(nowIso);
  const today = getTodayStr(now);
  const nextStreak = await advanceStreak(db, active, now);

  const nextTotalStars = (active.total_stars || 0) + starDelta;
  await db.execute(`UPDATE child_profiles SET total_stars = ?, streak_days = ?, last_study_date = ? WHERE id = ?`, nextTotalStars, nextStreak, today, active.id);

  const profiles = await getUserProfiles(db, req.user.id);
  const updatedActive = profiles.find((p) => p.id === active.id) || profiles[0];
  const progressRows = await db.queryAll('SELECT * FROM lesson_progress_v2 WHERE profile_id = ?', active.id);
  const todayCountRow = await db.queryOne(`SELECT CAST(COUNT(*) AS INTEGER) AS cnt FROM activity_logs_v2 WHERE profile_id = ? AND stars_earned >= 1 AND studied_at >= ? AND studied_at < ?`, active.id, ...studyDayBounds(today));

  return respond(200, {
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
}));

// Record immutable attempt event(s) & recompute skill_mastery (supports offline batch sync)
app.post('/api/attempts', authMiddleware, writeRoute(async (db, req) => {
  const { active } = await resolveActiveProfile(db, req);
  const body = req.body || {};
  const events = Array.isArray(body.events) ? body.events : [body];
  if (events.length === 0) {
    return respond(400, { error: 'Thiếu dữ liệu lượt trả lời.' });
  }

  const results = [];
  for (const ev of events.slice(0, 50)) {
    if (!ev || !ev.clientEventId) continue;
    results.push(await recordAttemptEvent(db, active.id, ev));
  }

  const report = await getParentSkillReport(db, active.id);
  return respond(200, {
    ok: true,
    results,
    skillMastery: report.skillMastery,
  });
}, (err, res) => {
    console.error('Record attempt error:', err);
    res.status(400).json({ error: err instanceof Error ? err.message : 'Không thể ghi nhận lượt học.' });
}));

function getCurrentWeekKey(nowMs = Date.now()) {
  const vnDateStr = getTodayStr(nowMs); // YYYY-MM-DD in VN timezone
  const [y, m, d] = vnDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function arenaMedalStars(medal) {
  if (medal === 'gold') return 5;
  if (medal === 'silver') return 3;
  if (medal === 'bronze') return 2;
  return 0;
}

app.get('/api/arena/status', authMiddleware, async (req, res) => {
  const { active } = await resolveActiveProfile(db, req);
  const grade = Math.min(5, Math.max(1, Number(req.query.grade) || active.grade));
  const weekKey = getCurrentWeekKey();

  const myRow = await db.queryOne(
    'SELECT * FROM weekly_arena_scores WHERE week_key = ? AND profile_id = ? AND grade = ?',
    weekKey,
    active.id,
    grade
  );

  const boardRows = await db.queryAll(
    `SELECT profile_id, child_name, avatar, best_score, total_questions, best_duration_seconds, medal, updated_at
     FROM weekly_arena_scores
     WHERE week_key = ? AND grade = ?
     ORDER BY best_score DESC, best_duration_seconds ASC, updated_at ASC
     LIMIT 10`,
    weekKey,
    grade
  );

  res.set('Cache-Control', 'no-store').json({
    weekKey,
    grade,
    myBest: myRow
      ? {
          bestScore: Number(myRow.best_score),
          totalQuestions: Number(myRow.total_questions),
          bestDurationSeconds: Number(myRow.best_duration_seconds),
          medal: myRow.medal,
          attempts: Number(myRow.attempts),
        }
      : null,
    leaderboard: boardRows.map((r, idx) => ({
      rank: idx + 1,
      profileId: Number(r.profile_id),
      childName: r.child_name,
      avatar: r.avatar,
      bestScore: Number(r.best_score),
      totalQuestions: Number(r.total_questions),
      bestDurationSeconds: Number(r.best_duration_seconds),
      medal: r.medal,
      isMe: Number(r.profile_id) === Number(active.id),
    })),
  });
});

app.post('/api/arena/submit', authMiddleware, writeRoute(async (db, req) => {
  const { active } = await resolveActiveProfile(db, req);
  const { grade: rawGrade, score: rawScore, totalQuestions: rawTotal = 10, durationSeconds = 120 } = req.body || {};
  const grade = Math.min(5, Math.max(1, Number(rawGrade) || active.grade));
  const totalQuestions = Math.max(1, Math.min(20, Number(rawTotal) || 10));
  const score = Math.max(0, Math.min(totalQuestions, Number(rawScore) || 0));
  const duration = Math.max(5, Math.min(1800, Math.round(Number(durationSeconds) || 120)));

  const ratio = score / totalQuestions;
  const medal = ratio >= 0.9 ? 'gold' : ratio >= 0.7 ? 'silver' : ratio >= 0.5 ? 'bronze' : 'none';
  const weekKey = getCurrentWeekKey();
  const nowIso = new Date().toISOString();

  const existing = await db.queryOne(
    'SELECT * FROM weekly_arena_scores WHERE week_key = ? AND profile_id = ? AND grade = ?',
    weekKey,
    active.id,
    grade
  );

  const newStarsLevel = arenaMedalStars(medal);
  let starDelta = newStarsLevel;

  if (existing) {
    const prevStarsLevel = arenaMedalStars(existing.medal);
    starDelta = Math.max(0, newStarsLevel - prevStarsLevel);
    const isBetter =
      score > Number(existing.best_score) ||
      (score === Number(existing.best_score) && duration < Number(existing.best_duration_seconds));
    const bestScore = isBetter ? score : Number(existing.best_score);
    const bestDur = isBetter ? duration : Number(existing.best_duration_seconds);
    const bestMedal = newStarsLevel > prevStarsLevel ? medal : existing.medal;

    await db.execute(
      `UPDATE weekly_arena_scores
       SET child_name = ?, avatar = ?, best_score = ?, total_questions = ?, best_duration_seconds = ?, medal = ?, attempts = attempts + 1, updated_at = ?
       WHERE week_key = ? AND profile_id = ? AND grade = ?`,
      active.child_name,
      active.avatar,
      bestScore,
      totalQuestions,
      bestDur,
      bestMedal,
      nowIso,
      weekKey,
      active.id,
      grade
    );
  } else {
    await db.execute(
      `INSERT INTO weekly_arena_scores (week_key, profile_id, grade, child_name, avatar, best_score, total_questions, best_duration_seconds, medal, attempts, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      weekKey,
      active.id,
      grade,
      active.child_name,
      active.avatar,
      score,
      totalQuestions,
      duration,
      medal,
      nowIso
    );
  }

  const starsEarned = ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.5 ? 1 : 0;
  await db.execute(
    `INSERT INTO activity_logs_v2 (profile_id, lesson_id, lesson_title, subject, grade, level, score, total_questions, stars_earned, duration_seconds, studied_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    active.id,
    `arena-${weekKey}-g${grade}`,
    `Đấu trường Tuần ${weekKey} · Lớp ${grade}`,
    'math',
    grade,
    'advanced',
    score,
    totalQuestions,
    starsEarned,
    duration,
    nowIso
  );

  const now = Date.parse(nowIso);
  const today = getTodayStr(now);
  const nextStreak = await advanceStreak(db, active, now);
  const nextTotalStars = Number(active.total_stars || 0) + starDelta;
  await db.execute(
    'UPDATE child_profiles SET total_stars = ?, streak_days = ?, last_study_date = ? WHERE id = ?',
    nextTotalStars,
    nextStreak,
    today,
    active.id
  );

  const profiles = await getUserProfiles(db, req.user.id);
  const updatedActive = profiles.find((p) => p.id === active.id) || profiles[0];
  const boardRows = await db.queryAll(
    `SELECT profile_id, child_name, avatar, best_score, total_questions, best_duration_seconds, medal, updated_at
     FROM weekly_arena_scores
     WHERE week_key = ? AND grade = ?
     ORDER BY best_score DESC, best_duration_seconds ASC, updated_at ASC
     LIMIT 10`,
    weekKey,
    grade
  );

  return respond(200, {
    weekKey,
    medal,
    starDelta,
    starsEarned,
    user: sanitizeAccount(req.user, profiles, updatedActive),
    leaderboard: boardRows.map((r, idx) => ({
      rank: idx + 1,
      profileId: Number(r.profile_id),
      childName: r.child_name,
      avatar: r.avatar,
      bestScore: Number(r.best_score),
      totalQuestions: Number(r.total_questions),
      bestDurationSeconds: Number(r.best_duration_seconds),
      medal: r.medal,
      isMe: Number(r.profile_id) === Number(active.id),
    })),
  });
}));

app.get('/api/skills/mastery', authMiddleware, async (req, res) => {
  const { active } = await resolveActiveProfile(db, req);
  const report = await getParentSkillReport(db, active.id);
  res.json(report);
});

app.post('/api/diagnostics/save', authMiddleware, writeRoute(async (db, req) => {
  const { active } = await resolveActiveProfile(db, req);
  const b = req.body || {};
  const kind = b.kind === 'semester_exam' ? 'semester_exam' : 'placement';
  const termId = String(b.termId || (kind === 'placement' ? 'placement' : 'mid-hk1')).slice(0, 32);
  const subjectScope = ['math', 'vietnamese', 'english', 'all'].includes(b.subjectScope)
    ? b.subjectScope
    : 'all';
  const grade = Math.min(5, Math.max(1, Number(b.grade) || active.grade));
  const totalQuestions = Math.max(1, Math.min(40, Number(b.totalQuestions) || 9));
  const score = Math.max(0, Math.min(totalQuestions, Number(b.score) || 0));
  const mathScore = Math.max(0, Number(b.mathScore) || 0);
  const mathTotal = Math.max(0, Number(b.mathTotal) || 0);
  const vnScore = Math.max(0, Number(b.vnScore) || 0);
  const vnTotal = Math.max(0, Number(b.vnTotal) || 0);
  const enScore = Math.max(0, Number(b.enScore) || 0);
  const enTotal = Math.max(0, Number(b.enTotal) || 0);
  const durationSeconds = Math.max(5, Math.min(3600, Math.round(Number(b.durationSeconds) || 60)));
  const nowIso = new Date().toISOString();

  await db.execute(
    `INSERT INTO diagnostic_reports (
       profile_id, kind, term_id, subject_scope, grade, score, total_questions,
       math_score, math_total, vn_score, vn_total, en_score, en_total, duration_seconds, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    active.id,
    kind,
    termId,
    subjectScope,
    grade,
    score,
    totalQuestions,
    mathScore,
    mathTotal,
    vnScore,
    vnTotal,
    enScore,
    enTotal,
    durationSeconds,
    nowIso
  );

  return respond(201, { ok: true });
}));

const pinFailures = new Map(); // userId -> { count, resetAt }

app.post('/api/parent/verify-pin', authMiddleware, async (req, res) => {
  const now = Date.now();
  const key = String(req.user.id);
  const rec = pinFailures.get(key);
  if (rec && rec.resetAt > now && rec.count >= 6) {
    const waitSec = Math.max(1, Math.ceil((rec.resetAt - now) / 1000));
    return res.status(429).json({
      ok: false,
      error: `Nhập sai mã PIN quá nhiều lần. Vui lòng chờ ${waitSec} giây rồi thử lại.`,
    });
  }
  const { pin } = req.body || {};
  const ok = String(pin || '').trim() === String(req.user.parent_pin);
  if (!ok) {
    const nextCount = rec && rec.resetAt > now ? rec.count + 1 : 1;
    pinFailures.set(key, { count: nextCount, resetAt: now + 3 * 60_000 });
    if (pinFailures.size > 2000) {
      for (const [k, v] of pinFailures) {
        if (v.resetAt <= now) pinFailures.delete(k);
      }
    }
    return res.status(403).json({ ok: false, error: 'Mã PIN phụ huynh chưa chính xác (mặc định là 1234).' });
  }
  pinFailures.delete(key);
  res.json({ ok: true });
});

app.get('/api/parent/summary', authMiddleware, async (req, res) => {
  const { profiles, active } = await resolveActiveProfile(db, req);
  const progressRows = await db.queryAll('SELECT * FROM lesson_progress_v2 WHERE profile_id = ?', active.id);
  const recentLogs = await db.queryAll('SELECT * FROM activity_logs_v2 WHERE profile_id = ? ORDER BY studied_at DESC LIMIT 20', active.id);

  const subjectStats = {
    math: { completed: 0, totalScore: 0, totalQuestions: 0, stars: 0, advancedCompleted: 0 },
    vietnamese: { completed: 0, totalScore: 0, totalQuestions: 0, stars: 0, advancedCompleted: 0 },
    english: { completed: 0, totalScore: 0, totalQuestions: 0, stars: 0, advancedCompleted: 0 },
  };

  for (const p of progressRows) {
    const stat = subjectStats[p.subject];
    if (!stat) continue;
    if (p.stars >= 1) stat.completed += 1;
    stat.totalScore += p.best_score;
    stat.totalQuestions += p.total_questions;
    stat.stars += p.stars;
    if (p.stars >= 1 && p.level === 'advanced') stat.advancedCompleted += 1;
  }

  const totalTimeRow = await db.queryOne('SELECT CAST(COALESCE(SUM(duration_seconds), 0) AS INTEGER) AS "totalSec" FROM activity_logs_v2 WHERE profile_id = ?', active.id);

  const skillReport = await getParentSkillReport(db, active.id);
  const latestPlacementRow = await db.queryOne(
    `SELECT * FROM diagnostic_reports
     WHERE profile_id = ? AND kind = 'placement'
     ORDER BY created_at DESC LIMIT 1`,
    active.id
  );
  const semesterExamRows = await db.queryAll(
    `SELECT * FROM diagnostic_reports
     WHERE profile_id = ? AND kind = 'semester_exam'
     ORDER BY created_at DESC LIMIT 8`,
    active.id
  );

  const mapDiag = (r) => ({
    id: Number(r.id),
    kind: r.kind,
    termId: r.term_id,
    subjectScope: r.subject_scope,
    grade: Number(r.grade),
    score: Number(r.score),
    totalQuestions: Number(r.total_questions),
    mathScore: Number(r.math_score),
    mathTotal: Number(r.math_total),
    vnScore: Number(r.vn_score),
    vnTotal: Number(r.vn_total),
    enScore: Number(r.en_score),
    enTotal: Number(r.en_total),
    durationSeconds: Number(r.duration_seconds),
    createdAt: r.created_at,
  });

  res.json({
    user: sanitizeAccount(req.user, profiles, active),
    totalLessonsCompleted: progressRows.filter((row) => row.stars >= 1).length,
    totalStudyMinutes: Math.round(Number(totalTimeRow?.totalSec || 0) / 60),
    subjectStats,
    skillMastery: skillReport.skillMastery,
    guessSignals: skillReport.guessSignals,
    latestPlacement: latestPlacementRow ? mapDiag(latestPlacementRow) : null,
    semesterExams: semesterExamRows.map(mapDiag),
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

app.get('/api/parent/export', authMiddleware, async (req, res) => {
  const profiles = await getUserProfiles(db, req.user.id);
  const childrenData = [];
  for (const p of profiles) {
    const prog = await db.queryAll('SELECT * FROM lesson_progress_v2 WHERE profile_id = ? ORDER BY completed_at DESC', p.id);
    const diags = await db.queryAll('SELECT * FROM diagnostic_reports WHERE profile_id = ? ORDER BY created_at DESC', p.id);
    const logs = await db.queryAll('SELECT * FROM activity_logs_v2 WHERE profile_id = ? ORDER BY studied_at DESC LIMIT 50', p.id);
    childrenData.push({
      profile: sanitizeProfile(p),
      completedStagesCount: prog.filter((r) => r.stars >= 1).length,
      progress: prog,
      diagnosticReports: diags,
      recentActivities: logs,
    });
  }
  const rewards = await db.queryAll('SELECT title, emoji, star_cost, created_at FROM parent_rewards WHERE user_id = ? ORDER BY star_cost ASC', req.user.id);
  res.set('Cache-Control', 'no-store').json({
    appName: 'Bé Học Vui',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    account: {
      username: req.user.username,
      recoveryContact: req.user.recovery_contact || '',
      eyeBreakMinutes: Number(req.user.eye_break_minutes ?? 20),
      createdAt: req.user.created_at,
    },
    rewards,
    children: childrenData,
  });
});

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      setHeaders(res, filePath) {
        const rel = path.relative(distDir, filePath).replace(/\\/g, '/');
        if (rel.startsWith('assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (rel === 'index.html' || rel === 'sw.js' || rel === 'manifest.json') {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );
  app.use((req, res) => {
    if (
      req.path.startsWith('/api/') ||
      req.path.startsWith('/assets/') ||
      /\.(?:js|mjs|css|map|json|png|jpe?g|webp|svg|gif|ico|woff2?|mp3|wav)$/i.test(req.path)
    ) {
      return res.status(404).set('Cache-Control', 'no-store').end();
    }
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global error handler so uncaught errors never leak stack traces
app.use((err, _req, res, _next) => {
  console.error('Unhandled API error:', err);
  if (res.headersSent) return;
  res.status(500).json({ error: 'Máy chủ đang bận xử lý, vui lòng thử lại sau giây lát.' });
});

const server = app.listen(PORT, () => {
  console.log(`Bé Học Vui API đang chạy tại http://localhost:${PORT}`);
});

function gracefulShutdown(signal) {
  console.log(`Nhận tín hiệu ${signal}, đang đóng máy chủ Bé Học Vui an toàn...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
