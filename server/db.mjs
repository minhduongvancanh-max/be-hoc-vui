import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const rawDatabaseUrl = String(process.env.DATABASE_URL || '').trim();
const requirePostgres =
  process.env.REQUIRE_POSTGRES === 'true' ||
  (process.env.RENDER === 'true' && process.env.ALLOW_SQLITE_ON_RENDER !== 'true');
if (requirePostgres && !rawDatabaseUrl) {
  throw new Error('DATABASE_URL is required in production (Render). Refusing to fall back to ephemeral SQLite.');
}

export const dbDriver = rawDatabaseUrl ? 'postgres' : 'sqlite';
let pool;
let sqlite;
if (dbDriver === 'postgres') {
  let url;
  try {
    url = new URL(rawDatabaseUrl);
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error();
  } catch {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL.');
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const renderInternal = /^dpg-[a-z0-9-]+$/i.test(url.hostname);
  const sslMode = (url.searchParams.get('sslmode') || '').toLowerCase();
  const ssl =
    local || renderInternal || sslMode === 'disable'
      ? false
      : url.hostname.endsWith('.render.com')
        ? { rejectUnauthorized: false }
        : { rejectUnauthorized: true };
  pool = new pg.Pool({
    connectionString: url.href,
    ssl,
  });
} else {
  const { DatabaseSync } = await import('node:sqlite');
  const filename = process.env.BEHOCVUI_DB_PATH ||
    fileURLToPath(new URL('./data/behocvui.db', import.meta.url));
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  sqlite = new DatabaseSync(filename);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
}

// The SQLite connection must stay exclusive across awaits inside a transaction.
let sqliteQueue = Promise.resolve();
function exclusive(work) {
  const result = sqliteQueue.then(work);
  sqliteQueue = result.catch(() => {});
  return result;
}

export function convertPlaceholders(sql) {
  let out = '';
  let index = 0;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      out += ch;
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      out += ch;
      if (ch === '*' && next === '/') {
        out += next;
        i++;
        inBlockComment = false;
      }
      continue;
    }
    if (inSingle) {
      out += ch;
      if (ch === "'" && next === "'") {
        out += next;
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === '"' && next === '"') {
        out += next;
        i++;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }

    if (ch === '-' && next === '-') {
      out += '--';
      i++;
      inLineComment = true;
      continue;
    }
    if (ch === '/' && next === '*') {
      out += '/*';
      i++;
      inBlockComment = true;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      out += ch;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      out += ch;
      continue;
    }
    if (ch === '?') {
      out += '$' + ++index;
      continue;
    }
    out += ch;
  }
  return out;
}

function methods(connection) {
  async function run(sql, params, rows) {
    if (sqlite) {
      const statement = connection.prepare(sql);
      return rows ? statement.all(...params) : statement.run(...params).changes;
    }
    const result = await connection.query(convertPlaceholders(sql), params);
    return rows ? result.rows : result.rowCount;
  }
  return {
    driver: dbDriver,
    queryAll: (sql, ...params) => run(sql, params, true),
    queryOne: async (sql, ...params) => (await run(sql, params, true))[0],
    execute: (sql, ...params) => run(sql, params, false),
  };
}

export async function transaction(work) {
  async function perform() {
    const connection = sqlite || await pool.connect();
    const command = sql => sqlite ? connection.exec(sql) : connection.query(sql);
    try {
      await command(sqlite ? 'BEGIN IMMEDIATE' : 'BEGIN');
      const result = await work(methods(connection));
      await command('COMMIT');
      return result;
    } catch (error) {
      await command('ROLLBACK');
      throw error;
    } finally {
      if (pool) connection.release();
    }
  }
  return sqlite ? exclusive(perform) : perform();
}

const direct = methods(sqlite || pool);
function dispatch(method, args) {
  return sqlite ? exclusive(() => direct[method](...args)) : direct[method](...args);
}
export const queryOne = (...args) => dispatch('queryOne', args);
export const queryAll = (...args) => dispatch('queryAll', args);
export const execute = (...args) => dispatch('execute', args);
export const db = { queryOne, queryAll, execute, transaction,
  close: () => sqlite ? exclusive(() => sqlite.close()) : pool.end(),
};

const identity = sqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY';
const schema = `
  CREATE TABLE IF NOT EXISTS users (
    id ${identity},
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    child_name TEXT NOT NULL,
    grade INTEGER NOT NULL DEFAULT 1,
    avatar TEXT NOT NULL DEFAULT '🐼',
    parent_pin TEXT NOT NULL DEFAULT '1234',
    recovery_contact TEXT NOT NULL DEFAULT '',
    daily_goal INTEGER NOT NULL DEFAULT 3,
    eye_break_minutes INTEGER NOT NULL DEFAULT 20,
    total_stars INTEGER NOT NULL DEFAULT 0,
    streak_days INTEGER NOT NULL DEFAULT 0,
    last_study_date TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS child_profiles (
    id ${identity},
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

  CREATE TABLE IF NOT EXISTS streak_freezes (
    profile_id INTEGER PRIMARY KEY REFERENCES child_profiles(id) ON DELETE CASCADE,
    bought_on TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS learning_events (
    profile_id INTEGER NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    session_id TEXT NOT NULL,
    stage_id TEXT NOT NULL,
    question_index INTEGER,
    created_at TEXT NOT NULL,
    PRIMARY KEY (profile_id, event_id)
  );
  CREATE INDEX IF NOT EXISTS idx_learning_events_profile_date
    ON learning_events (profile_id, created_at);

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
    id ${identity},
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

  CREATE INDEX IF NOT EXISTS idx_activity_logs_profile_date
    ON activity_logs_v2 (profile_id, studied_at);

  CREATE TABLE IF NOT EXISTS parent_rewards (
    id ${identity},
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    emoji TEXT NOT NULL DEFAULT '🎁',
    star_cost INTEGER NOT NULL DEFAULT 10,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reward_redemptions (
    id ${identity},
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

  CREATE TABLE IF NOT EXISTS attempt_events (
    id ${identity},
    client_event_id TEXT NOT NULL UNIQUE,
    profile_id INTEGER NOT NULL,
    session_id TEXT NOT NULL,
    lesson_id TEXT NOT NULL,
    question_id TEXT NOT NULL,
    question_version TEXT NOT NULL DEFAULT 'v1',
    skill_id TEXT NOT NULL DEFAULT 'unclassified',
    subject TEXT NOT NULL,
    grade INTEGER NOT NULL,
    difficulty INTEGER NOT NULL DEFAULT 1,
    question_type TEXT NOT NULL,
    attempt_index INTEGER NOT NULL DEFAULT 1,
    is_first_attempt INTEGER NOT NULL DEFAULT 1,
    is_review INTEGER NOT NULL DEFAULT 0,
    review_stage INTEGER NOT NULL DEFAULT 0,
    is_scaffold INTEGER NOT NULL DEFAULT 0,
    parent_attempt_id INTEGER,
    selected_answer TEXT NOT NULL,
    selected_option_index INTEGER,
    is_correct INTEGER NOT NULL,
    error_tag TEXT,
    answer_change_count INTEGER NOT NULL DEFAULT 0,
    visual_interaction_count INTEGER NOT NULL DEFAULT 0,
    hint_level_used INTEGER NOT NULL DEFAULT 0,
    scaffold_used INTEGER NOT NULL DEFAULT 0,
    scaffold_result TEXT,
    audio_played INTEGER NOT NULL DEFAULT 0,
    audio_duration_ms INTEGER NOT NULL DEFAULT 0,
    question_shown_at TEXT NOT NULL,
    first_interaction_at TEXT,
    answered_at TEXT NOT NULL,
    response_time_ms INTEGER NOT NULL DEFAULT 0,
    active_time_ms INTEGER NOT NULL DEFAULT 0,
    guess_risk_score INTEGER NOT NULL DEFAULT 0,
    guess_risk_level TEXT NOT NULL DEFAULT 'normal',
    guess_reasons_json TEXT NOT NULL DEFAULT '[]',
    guess_algorithm_version TEXT NOT NULL DEFAULT 'v1.0',
    input_method TEXT NOT NULL DEFAULT 'tap',
    schema_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES child_profiles(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_attempt_events_profile_skill_time
    ON attempt_events (profile_id, skill_id, answered_at);

  CREATE INDEX IF NOT EXISTS idx_attempt_events_profile_session
    ON attempt_events (profile_id, session_id);

  CREATE INDEX IF NOT EXISTS idx_attempt_events_profile_question_time
    ON attempt_events (profile_id, question_id, answered_at);

  CREATE TABLE IF NOT EXISTS skill_mastery (
    profile_id INTEGER NOT NULL,
    skill_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'not_started',
    evidence_count INTEGER NOT NULL DEFAULT 0,
    distinct_question_count INTEGER NOT NULL DEFAULT 0,
    first_attempt_count INTEGER NOT NULL DEFAULT 0,
    first_attempt_correct_count INTEGER NOT NULL DEFAULT 0,
    independent_correct_count INTEGER NOT NULL DEFAULT 0,
    scaffolded_correct_count INTEGER NOT NULL DEFAULT 0,
    last_error_tag TEXT,
    error_counts_json TEXT NOT NULL DEFAULT '{}',
    consecutive_independent_correct INTEGER NOT NULL DEFAULT 0,
    consecutive_wrong INTEGER NOT NULL DEFAULT 0,
    mastery_score REAL NOT NULL DEFAULT 0,
    confidence TEXT NOT NULL DEFAULT 'low',
    algorithm_version TEXT NOT NULL DEFAULT 'v1.0',
    review_stage INTEGER NOT NULL DEFAULT 0,
    last_practiced_at TEXT,
    last_reviewed_at TEXT,
    next_review_at TEXT,
    interval_days INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL,
    last_event_id INTEGER,
    PRIMARY KEY (profile_id, skill_id),
    FOREIGN KEY (profile_id) REFERENCES child_profiles(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS weekly_arena_scores (
    week_key TEXT NOT NULL,
    profile_id INTEGER NOT NULL,
    grade INTEGER NOT NULL,
    child_name TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT '🐼',
    best_score INTEGER NOT NULL DEFAULT 0,
    total_questions INTEGER NOT NULL DEFAULT 10,
    best_duration_seconds INTEGER NOT NULL DEFAULT 600,
    medal TEXT NOT NULL DEFAULT 'none',
    attempts INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (week_key, profile_id, grade),
    FOREIGN KEY (profile_id) REFERENCES child_profiles(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_weekly_arena_board
    ON weekly_arena_scores (week_key, grade, best_score DESC, best_duration_seconds ASC);

  CREATE TABLE IF NOT EXISTS diagnostic_reports (
    id ${identity},
    profile_id INTEGER NOT NULL,
    kind TEXT NOT NULL DEFAULT 'placement',
    term_id TEXT NOT NULL DEFAULT 'placement',
    subject_scope TEXT NOT NULL DEFAULT 'all',
    grade INTEGER NOT NULL,
    score INTEGER NOT NULL DEFAULT 0,
    total_questions INTEGER NOT NULL DEFAULT 9,
    math_score INTEGER NOT NULL DEFAULT 0,
    math_total INTEGER NOT NULL DEFAULT 0,
    vn_score INTEGER NOT NULL DEFAULT 0,
    vn_total INTEGER NOT NULL DEFAULT 0,
    en_score INTEGER NOT NULL DEFAULT 0,
    en_total INTEGER NOT NULL DEFAULT 0,
    duration_seconds INTEGER NOT NULL DEFAULT 60,
    created_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES child_profiles(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_diagnostic_reports_profile_time
    ON diagnostic_reports (profile_id, kind, created_at DESC);
`;

async function ensureDefaultRewards(db, userId) {
  const existing = await db.queryAll('SELECT id FROM parent_rewards WHERE user_id = ?', userId);
  if (existing.length > 0) return;
  const nowIso = new Date().toISOString();
  const defaults = [
    ['Chọn món ăn tối yêu thích', '🍽️', 10],
    ['Đi ăn kem cùng bố mẹ', '🍦', 15],
    ['Chọn 1 quyển truyện tranh mới', '📚', 25],
  ];
  const ins = 'INSERT INTO parent_rewards (user_id, title, emoji, star_cost, created_at) VALUES (?, ?, ?, ?, ?)';
  for (const [title, emoji, cost] of defaults) {
    await db.execute(ins, userId, title, emoji, cost, nowIso);
  }
}

async function runMigrations(db) {
  const userCols = sqlite
    ? await db.queryAll('PRAGMA table_info(users)')
    : await db.queryAll("SELECT column_name AS name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'users'");
  if (!userCols.some((c) => c.name === 'eye_break_minutes')) {
    await db.execute('ALTER TABLE users ADD COLUMN eye_break_minutes INTEGER NOT NULL DEFAULT 20;');
  }
  if (!userCols.some((c) => c.name === 'recovery_contact')) {
    await db.execute("ALTER TABLE users ADD COLUMN recovery_contact TEXT NOT NULL DEFAULT '';");
  }

  const profileCols = sqlite
    ? await db.queryAll('PRAGMA table_info(child_profiles)')
    : await db.queryAll("SELECT column_name AS name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'child_profiles'");
  if (!profileCols.some((c) => c.name === 'accessory')) {
    await db.execute("ALTER TABLE child_profiles ADD COLUMN accessory TEXT NOT NULL DEFAULT '';");
  }

  const users = await db.queryAll('SELECT * FROM users');
  for (const u of users) {
    await ensureDefaultRewards(db, u.id);
    const existingProfiles = await db.queryAll('SELECT id FROM child_profiles WHERE user_id = ?', u.id);
    if (existingProfiles.length === 0) {
      await db.execute(`INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, last_study_date, created_at)
         VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?)`,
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

// Vietnam has one UTC+7 offset throughout the year, including on UTC hosts.
export function getTodayStr(epoch = Date.now()) {
  return new Date(epoch + 7 * 3600_000).toISOString().slice(0, 10);
}

export function studyDayBounds(date) {
  const start = Date.parse(date + 'T00:00:00+07:00');
  return [new Date(start).toISOString(), new Date(start + 86400_000).toISOString()];
}

export const IDENTITY_TABLES = [
  'users',
  'child_profiles',
  'activity_logs_v2',
  'parent_rewards',
  'reward_redemptions',
  'attempt_events',
];

export async function syncPostgresSequences(conn = db) {
  if (dbDriver !== 'postgres') return;
  for (const table of IDENTITY_TABLES) {
    await conn.queryOne(
      `SELECT setval(
         pg_get_serial_sequence('${table}', 'id'),
         COALESCE((SELECT MAX(id) FROM ${table}), 1),
         (SELECT COUNT(*) > 0 FROM ${table})
       )`
    );
  }
}

export { ensureDefaultRewards };



async function seedDemoUser(db) {
  const demoUser = await db.queryOne('SELECT * FROM users WHERE username = ?', 'behocvui');
  const today = getTodayStr();
  const nowIso = new Date().toISOString();

  if (!demoUser) {
    const info = await db.queryOne(`INSERT INTO users (username, password_hash, child_name, grade, avatar, parent_pin, daily_goal, eye_break_minutes, total_stars, streak_days, last_study_date, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (username) DO NOTHING RETURNING id`, 'behocvui', hashPassword('123456'), 'Bé Minh Khôi', 3, '🦊', '1234', 3, 20, 12, 4, today, nowIso);

    if (info) {
      const userId = Number(info.id);
      await ensureDefaultRewards(db, userId);

      const p1 = await db.queryOne(`INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, last_study_date, created_at)
           VALUES (?, ?, ?, ?, '👑', ?, ?, ?, ?, ?) RETURNING id`, userId, 'Bé Minh Khôi', 3, '🦊', 3, 12, 4, today, nowIso);

      const p1Id = Number(p1.id);

      const sampleProgress = [
        ['math-3-std-1', 'math', 3, 'standard', 5, 5, 3, 1, nowIso],
        ['vietnamese-3-std-1', 'vietnamese', 3, 'standard', 4, 5, 2, 1, nowIso],
        ['english-3-std-1', 'english', 3, 'standard', 5, 5, 3, 1, nowIso],
      ];
      const insertProg = `INSERT INTO lesson_progress_v2 (profile_id, lesson_id, subject, grade, level, best_score, total_questions, stars, attempts, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (profile_id, lesson_id) DO NOTHING`;
      for (const row of sampleProgress) {
        await db.execute(insertProg, p1Id, ...row);
      }

      const sampleLogs = [
        ['math-3-std-1', 'Bảng nhân, chia 6, 7, 8, 9 & Nhân số có 2-3 chữ số', 'math', 3, 'standard', 5, 5, 3, 135, nowIso],
        ['vietnamese-3-std-1', 'Biện pháp So sánh, Câu khiến & Câu cảm', 'vietnamese', 3, 'standard', 4, 5, 2, 118, nowIso],
        ['english-3-std-1', 'Hello, Ages & School Things', 'english', 3, 'standard', 5, 5, 3, 102, nowIso],
      ];
      const insertLog = `INSERT INTO activity_logs_v2 (profile_id, lesson_id, lesson_title, subject, grade, level, score, total_questions, stars_earned, duration_seconds, studied_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      for (const row of sampleLogs) {
        await db.execute(insertLog, p1Id, ...row);
      }

      const p2 = await db.queryOne(`INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, last_study_date, created_at)
           VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?) RETURNING id`, userId, 'Bé Bảo An', 1, '🐰', 2, 3, 2, today, nowIso);
      const p2Id = Number(p2.id);
      await db.execute(`INSERT INTO lesson_progress_v2 (profile_id, lesson_id, subject, grade, level, best_score, total_questions, stars, attempts, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (profile_id, lesson_id) DO NOTHING`, p2Id, 'math-1-std-1', 'math', 1, 'standard', 5, 5, 3, 1, nowIso);
    }
  } else {
    if (demoUser.parent_pin !== '1234') {
      await db.execute("UPDATE users SET parent_pin = '1234' WHERE id = ?", demoUser.id);
    }
    await ensureDefaultRewards(db, demoUser.id);
  }
}

await transaction(async db => {
  if (pool) await db.execute('SELECT pg_advisory_xact_lock(19465001)');
  for (const statement of schema.split(';').filter(sql => sql.trim())) {
    await db.execute(statement);
  }
  await runMigrations(db);
  if (process.env.BEHOCVUI_SKIP_SEED !== '1') await seedDemoUser(db);
});
