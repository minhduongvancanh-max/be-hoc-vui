import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const args = process.argv.slice(2);
const sqliteFlagIndex = args.indexOf('--sqlite');
const sqlitePath = sqliteFlagIndex >= 0 ? args[sqliteFlagIndex + 1] : process.env.BEHOCVUI_SQLITE_SOURCE;

if (!process.env.DATABASE_URL || !String(process.env.DATABASE_URL).trim()) {
  console.error('ERROR: DATABASE_URL (PostgreSQL) is required.');
  process.exit(1);
}
if (!sqlitePath || !fs.existsSync(sqlitePath)) {
  console.error('ERROR: Provide an existing SQLite file via --sqlite <path> or BEHOCVUI_SQLITE_SOURCE.');
  process.exit(1);
}

const { db, dbDriver, syncPostgresSequences } = await import('./db.mjs');
if (dbDriver !== 'postgres') {
  console.error('ERROR: Target driver must be postgres.');
  process.exit(1);
}

const TABLES_IN_FK_ORDER = [
  'users',
  'child_profiles',
  'sessions',
  'lesson_progress_v2',
  'activity_logs_v2',
  'parent_rewards',
  'reward_redemptions',
  'treasure_claims',
  'wrong_questions',
  'attempt_events',
  'skill_mastery',
];

const source = new DatabaseSync(sqlitePath, { readOnly: true });

try {
  const report = await db.transaction(async (tx) => {
    const summary = [];
    for (const table of TABLES_IN_FK_ORDER) {
      const exists = source
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
        .get(table);
      if (!exists) {
        summary.push({ table, sourceRows: 0, inserted: 0, targetRows: 0 });
        continue;
      }

      const rows = source.prepare(`SELECT * FROM ${table}`).all();
      let inserted = 0;

      if (rows.length > 0) {
        const pgCols = (
          await tx.queryAll(
            "SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ?",
            table
          )
        ).map((c) => c.column_name);
        const cols = Object.keys(rows[0]).filter((c) => pgCols.includes(c));
        const colList = cols.map((c) => `"${c}"`).join(', ');
        const placeholders = cols.map(() => '?').join(', ');
        const sql = `INSERT INTO ${table} (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;

        for (const row of rows) {
          const changed = await tx.execute(sql, ...cols.map((c) => row[c]));
          inserted += Number(changed || 0);
        }
      }

      const countRow = await tx.queryOne(`SELECT CAST(COUNT(*) AS INTEGER) AS cnt FROM ${table}`);
      summary.push({
        table,
        sourceRows: rows.length,
        inserted,
        targetRows: Number(countRow?.cnt || 0),
      });
    }

    await syncPostgresSequences(tx);
    return summary;
  });

  console.log('SQLite -> PostgreSQL migration completed:');
  for (const row of report) {
    console.log(
      `  - ${row.table}: source=${row.sourceRows}, inserted=${row.inserted}, target=${row.targetRows}`
    );
    if (row.targetRows < row.sourceRows) {
      throw new Error(`Row count mismatch on ${row.table}: target=${row.targetRows} < source=${row.sourceRows}`);
    }
  }
} finally {
  source.close();
  await db.close();
}
