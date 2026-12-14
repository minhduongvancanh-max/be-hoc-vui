import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'behocvui.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    child_name TEXT NOT NULL,
    grade INTEGER NOT NULL DEFAULT 1,
    avatar TEXT NOT NULL DEFAULT '🐼',
    parent_pin TEXT NOT NULL DEFAULT '1234',
    daily_goal INTEGER NOT NULL DEFAULT 3,
    eye_break_minutes INTEGER NOT NULL DEFAULT 20,
    total_stars INTEGER NOT NULL DEFAULT 0,
    streak_days INTEGER NOT NULL DEFAULT 0,
    last_study_date TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS child_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    child_name TEXT NOT NULL,
    grade INTEGER NOT NULL DEFAULT 1,
    avatar TEXT NOT NULL DEFAULT '🐼',
    accessory TEXT NOT NULL DEFAULT '',
    daily_goal INTEGER NOT NULL DEFAULT 3,
    total_stars INTEGER NOT NULL DEFAULT 0,
    streak_days INTEGER NOT NULL DEFAULT 0,
    last_study_date TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS lesson_progress_v2 (
    profile_id INTEGER NOT NULL,
    lesson_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    grade INTEGER NOT NULL,
    level TEXT NOT NULL,
    best_score INTEGER NOT NULL DEFAULT 0,
    total_questions INTEGER NOT NULL DEFAULT 0,
    stars INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT NOT NULL,
    PRIMARY KEY (profile_id, lesson_id),
    FOREIGN KEY (profile_id) REFERENCES child_profiles(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS activity_logs_v2 (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL,
    lesson_id TEXT NOT NULL,
    lesson_title TEXT NOT NULL,
    subject TEXT NOT NULL,
    grade INTEGER NOT NULL,
    level TEXT NOT NULL,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    stars_earned INTEGER NOT NULL,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    studied_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES child_profiles(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS parent_rewards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    emoji TEXT NOT NULL DEFAULT '🎁',
    star_cost INTEGER NOT NULL DEFAULT 10,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reward_redemptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL,
    reward_title TEXT NOT NULL,
    reward_emoji TEXT NOT NULL DEFAULT '🎁',
    star_cost INTEGER NOT NULL,
    redeemed_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES child_profiles(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS treasure_claims (
    profile_id INTEGER NOT NULL,
    treasure_key TEXT NOT NULL,
    claimed_at TEXT NOT NULL,
    PRIMARY KEY (profile_id, treasure_key),
    FOREIGN KEY (profile_id) REFERENCES child_profiles(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS wrong_questions (
    profile_id INTEGER NOT NULL,
    question_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    grade INTEGER NOT NULL,
    question_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (profile_id, question_id),
    FOREIGN KEY (profile_id) REFERENCES child_profiles(id) ON DELETE CASCADE
  );
`);

function ensureDefaultRewards(userId) {
  const existing = db.prepare('SELECT id FROM parent_rewards WHERE user_id = ?').all(userId);
  if (existing.length > 0) return;
  const nowIso = new Date().toISOString();
  const defaults = [
    ['Chọn món ăn tối yêu thích', '🍽️', 10],
    ['Đi ăn kem cùng bố mẹ', '🍦', 15],
    ['Chọn 1 quyển truyện tranh mới', '📚', 25],
  ];
  const ins = db.prepare(
    'INSERT INTO parent_rewards (user_id, title, emoji, star_cost, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  for (const [title, emoji, cost] of defaults) {
    ins.run(userId, title, emoji, cost, nowIso);
  }
}

function runMigrations() {
  const userCols = db.prepare('PRAGMA table_info(users)').all();
  if (!userCols.some((c) => c.name === 'eye_break_minutes')) {
    db.exec('ALTER TABLE users ADD COLUMN eye_break_minutes INTEGER NOT NULL DEFAULT 20;');
  }

  const profileCols = db.prepare('PRAGMA table_info(child_profiles)').all();
  if (!profileCols.some((c) => c.name === 'accessory')) {
    db.exec("ALTER TABLE child_profiles ADD COLUMN accessory TEXT NOT NULL DEFAULT '';");
  }

  const users = db.prepare('SELECT * FROM users').all();
  for (const u of users) {
    ensureDefaultRewards(u.id);
    const existingProfiles = db
      .prepare('SELECT id FROM child_profiles WHERE user_id = ?')
      .all(u.id);
    if (existingProfiles.length === 0) {
      db.prepare(
        `INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, last_study_date, created_at)
         VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?)`
      ).run(
        u.id,
        u.child_name,
        u.grade,
        u.avatar,
        u.daily_goal,
        u.total_stars,
        u.streak_days,
        u.last_study_date,
        u.created_at
      );
    }
  }
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

export function createSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayStr() {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export { ensureDefaultRewards };

runMigrations();

function seedDemoUser() {
  let demoUser = db.prepare('SELECT * FROM users WHERE username = ?').get('behocvui');
  const today = getTodayStr();
  const nowIso = new Date().toISOString();

  if (!demoUser) {
    const info = db
      .prepare(
        `INSERT INTO users (username, password_hash, child_name, grade, avatar, parent_pin, daily_goal, eye_break_minutes, total_stars, streak_days, last_study_date, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('behocvui', hashPassword('123456'), 'Bé Minh Khôi', 3, '🦊', '1234', 3, 20, 12, 4, today, nowIso);

    const userId = Number(info.lastInsertRowid);
    ensureDefaultRewards(userId);

    const p1 = db
      .prepare(
        `INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, last_study_date, created_at)
         VALUES (?, ?, ?, ?, '👑', ?, ?, ?, ?, ?)`
      )
      .run(userId, 'Bé Minh Khôi', 3, '🦊', 3, 12, 4, today, nowIso);

    const p1Id = Number(p1.lastInsertRowid);

    const sampleProgress = [
      ['math-3-std-1', 'math', 3, 'standard', 5, 5, 3, 1, nowIso],
      ['vietnamese-3-std-1', 'vietnamese', 3, 'standard', 4, 5, 2, 1, nowIso],
      ['english-3-std-1', 'english', 3, 'standard', 5, 5, 3, 1, nowIso],
    ];
    const insertProg = db.prepare(
      `INSERT INTO lesson_progress_v2 (profile_id, lesson_id, subject, grade, level, best_score, total_questions, stars, attempts, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const row of sampleProgress) {
      insertProg.run(p1Id, ...row);
    }

    const sampleLogs = [
      ['math-3-std-1', 'Bảng nhân, chia 6, 7, 8, 9 & Nhân số có 2-3 chữ số', 'math', 3, 'standard', 5, 5, 3, 135, nowIso],
      ['vietnamese-3-std-1', 'Biện pháp So sánh, Câu khiến & Câu cảm', 'vietnamese', 3, 'standard', 4, 5, 2, 118, nowIso],
      ['english-3-std-1', 'Hello, Ages & School Things', 'english', 3, 'standard', 5, 5, 3, 102, nowIso],
    ];
    const insertLog = db.prepare(
      `INSERT INTO activity_logs_v2 (profile_id, lesson_id, lesson_title, subject, grade, level, score, total_questions, stars_earned, duration_seconds, studied_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const row of sampleLogs) {
      insertLog.run(p1Id, ...row);
    }

    demoUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  } else {
    ensureDefaultRewards(demoUser.id);
  }

  const demoProfiles = db.prepare('SELECT * FROM child_profiles WHERE user_id = ?').all(demoUser.id);
  if (demoProfiles.length === 1) {
    const p2 = db
      .prepare(
        `INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, last_study_date, created_at)
         VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?)`
      )
      .run(demoUser.id, 'Bé Bảo An', 1, '🐰', 2, 3, 2, today, nowIso);
    const p2Id = Number(p2.lastInsertRowid);
    db.prepare(
      `INSERT INTO lesson_progress_v2 (profile_id, lesson_id, subject, grade, level, best_score, total_questions, stars, attempts, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(p2Id, 'math-1-std-1', 'math', 1, 'standard', 5, 5, 3, 1, nowIso);
  }
}

seedDemoUser();
