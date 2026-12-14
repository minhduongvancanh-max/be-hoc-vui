import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDb = path.join(os.tmpdir(), `behocvui-phase0-test-${Date.now()}.db`);
process.env.BEHOCVUI_DB_PATH = tmpDb;

const { db } = await import('./db.mjs');
const { recordAttemptEvent, getParentSkillReport } = await import('./mastery.mjs');

try {
  // Create isolated test user + child profile
  const nowIso = new Date().toISOString();
  const u = db
    .prepare(
      `INSERT INTO users (username, password_hash, child_name, grade, avatar, parent_pin, daily_goal, eye_break_minutes, total_stars, streak_days, created_at)
       VALUES (?, 'salt:hash', 'Test Kid', 1, '🦊', '1234', 3, 20, 0, 0, ?)`
    )
    .run(`testuser_${Date.now()}`, nowIso);
  const userId = Number(u.lastInsertRowid);

  const p = db
    .prepare(
      `INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, created_at)
       VALUES (?, 'Bé Test', 1, '🦊', '', 3, 0, 0, ?)`
    )
    .run(userId, nowIso);
  const profileId = Number(p.lastInsertRowid);

  // 1. Idempotency: duplicate client_event_id creates only 1 event
  const ev1 = recordAttemptEvent(db, profileId, {
    clientEventId: 'evt-dup-1',
    sessionId: 's1',
    lessonId: 'slice-math-1-add10',
    questionId: 's1-q1-quantity',
    skillId: 'math.add_within_10.ten_frame_quantity',
    subject: 'math',
    grade: 1,
    questionType: 'choice',
    attemptIndex: 1,
    isFirstAttempt: true,
    selectedAnswer: '7',
    isCorrect: true,
    responseTimeMs: 4200,
    activeTimeMs: 4200,
    visualInteractionCount: 3,
    answeredAt: '2026-12-14T10:00:00.000Z',
  });
  const ev1Dup = recordAttemptEvent(db, profileId, {
    clientEventId: 'evt-dup-1',
    sessionId: 's1',
    lessonId: 'slice-math-1-add10',
    questionId: 's1-q1-quantity',
    skillId: 'math.add_within_10.ten_frame_quantity',
    subject: 'math',
    grade: 1,
    questionType: 'choice',
    attemptIndex: 1,
    isFirstAttempt: true,
    selectedAnswer: '7',
    isCorrect: true,
    responseTimeMs: 4200,
    activeTimeMs: 4200,
    answeredAt: '2026-12-14T10:00:00.000Z',
  });
  assert.equal(ev1.deduplicated, false);
  assert.equal(ev1Dup.deduplicated, true);
  assert.equal(ev1.event.id, ev1Dup.event.id);
  const countDup = db
    .prepare('SELECT COUNT(*) AS c FROM attempt_events WHERE client_event_id = ?')
    .get('evt-dup-1').c;
  assert.equal(countDup, 1, 'Duplicate client_event_id must not create 2 rows');

  // 2. Correct after hint/scaffold does NOT increment independent_correct_count & cannot reach mastered
  const evHint = recordAttemptEvent(db, profileId, {
    clientEventId: 'evt-hint-1',
    sessionId: 's1',
    lessonId: 'slice-math-1-add10',
    questionId: 's1-q2-count-all',
    skillId: 'math.add_within_10.count_all',
    subject: 'math',
    grade: 1,
    questionType: 'choice',
    attemptIndex: 2,
    isFirstAttempt: false,
    selectedAnswer: '5',
    isCorrect: true,
    hintLevelUsed: 1,
    scaffoldUsed: true,
    scaffoldResult: 'passed',
    responseTimeMs: 5000,
    activeTimeMs: 5000,
    answeredAt: '2026-12-14T10:05:00.000Z',
  });
  assert.equal(evHint.mastery.independentCorrectCount, 0);
  assert.equal(evHint.mastery.scaffoldedCorrectCount, 1);
  assert.equal(evHint.mastery.status, 'practicing');

  // 3. Repeating the exact same question in the same session does NOT reach mastered
  for (let i = 0; i < 4; i++) {
    recordAttemptEvent(db, profileId, {
      clientEventId: `evt-repeat-${i}`,
      sessionId: 's1',
      lessonId: 'slice-math-1-add10',
      questionId: 's1-q3-count-on',
      skillId: 'math.add_within_10.count_on',
      subject: 'math',
      grade: 1,
      questionType: 'choice',
      attemptIndex: 1,
      isFirstAttempt: true,
      selectedAnswer: '9',
      isCorrect: true,
      responseTimeMs: 4000,
      activeTimeMs: 4000,
      answeredAt: `2026-12-14T10:1${i}:00.000Z`,
    });
  }
  const sameDayMastery = db
    .prepare('SELECT * FROM skill_mastery WHERE profile_id = ? AND skill_id = ?')
    .get(profileId, 'math.add_within_10.count_on');
  assert.notEqual(sameDayMastery.status, 'mastered', 'Same question same day must not be mastered');

  // 4. >=3 distinct questions + cross-day independent review reaches mastered
  recordAttemptEvent(db, profileId, {
    clientEventId: 'evt-distinct-2',
    sessionId: 's1',
    lessonId: 'slice-math-1-add10',
    questionId: 's1-q4-make-10',
    skillId: 'math.add_within_10.count_on',
    subject: 'math',
    grade: 1,
    questionType: 'choice',
    attemptIndex: 1,
    isFirstAttempt: true,
    selectedAnswer: '10',
    isCorrect: true,
    responseTimeMs: 4500,
    activeTimeMs: 4500,
    answeredAt: '2026-12-14T10:20:00.000Z',
  });
  const evCrossDay = recordAttemptEvent(db, profileId, {
    clientEventId: 'evt-distinct-3-review',
    sessionId: 's2',
    lessonId: 'slice-math-1-add10',
    questionId: 's1-q6-review',
    skillId: 'math.add_within_10.count_on',
    subject: 'math',
    grade: 1,
    questionType: 'choice',
    attemptIndex: 1,
    isFirstAttempt: true,
    isReview: true,
    selectedAnswer: '8',
    isCorrect: true,
    responseTimeMs: 4100,
    activeTimeMs: 4100,
    answeredAt: '2026-12-15T10:00:00.000Z',
  });
  assert.equal(evCrossDay.mastery.status, 'mastered');
  assert.equal(evCrossDay.mastery.distinctQuestionCount, 3);

  // 5. Legacy question without skillId -> unclassified, no fake skill_mastery row
  const evLegacy = recordAttemptEvent(db, profileId, {
    clientEventId: 'evt-legacy-1',
    sessionId: 's1',
    lessonId: 'math-1-std-1',
    questionId: 'old-q-1',
    subject: 'math',
    grade: 1,
    questionType: 'choice',
    attemptIndex: 1,
    isFirstAttempt: true,
    selectedAnswer: '5',
    isCorrect: true,
    responseTimeMs: 3500,
    activeTimeMs: 3500,
    answeredAt: '2026-12-14T10:30:00.000Z',
  });
  assert.equal(evLegacy.event.skillId, 'unclassified');
  assert.equal(evLegacy.mastery, null);
  const fakeRow = db
    .prepare("SELECT * FROM skill_mastery WHERE profile_id = ? AND skill_id = 'unclassified'")
    .get(profileId);
  assert.equal(fakeRow, undefined);

  // 6. Guess detection traceable to specific reasons (3 fast wrong + ignored visual + option switching)
  for (let i = 1; i <= 3; i++) {
    const res = recordAttemptEvent(db, profileId, {
      clientEventId: `evt-guess-${i}`,
      sessionId: 's3',
      lessonId: 'slice-math-4-equiv-fractions',
      questionId: `s2-q${i}`,
      skillId: 'math.equivalent_fractions.split_parts',
      subject: 'math',
      grade: 4,
      questionType: 'choice',
      attemptIndex: 1,
      isFirstAttempt: true,
      selectedAnswer: '1/6',
      selectedOptionIndex: 0,
      isCorrect: false,
      errorTag: 'fraction.visual_area_ignored',
      answerChangeCount: 2,
      visualInteractionCount: 0,
      expectedInteraction: 'fraction_model',
      minReadingUnits: 12,
      responseTimeMs: 700,
      activeTimeMs: 700,
      answeredAt: `2026-12-15T11:0${i}:00.000Z`,
    });
    if (i === 3) {
      assert.ok(
        res.event.guessRiskLevel === 'likely_guessing' || res.event.guessRiskLevel === 'clear_guessing',
        `Expected guessing flag on 3rd fast wrong, got ${res.event.guessRiskLevel}`
      );
      assert.ok(res.event.guessReasons.length >= 3, 'Must record traceable guess reasons');
      assert.ok(res.event.guessReasons.includes('streak_fast_wrong_3'));
    }
  }

  const report = getParentSkillReport(db, profileId);
  assert.ok(report.guessSignals.length >= 1);
  assert.equal(report.guessSignals[0].note, 'Có dấu hiệu bấm thử ở một số câu');

  // 7. Deleting child profile cascades both attempt_events and skill_mastery
  db.prepare('DELETE FROM child_profiles WHERE id = ?').run(profileId);
  const remEvents = db.prepare('SELECT COUNT(*) AS c FROM attempt_events WHERE profile_id = ?').get(profileId).c;
  const remMastery = db.prepare('SELECT COUNT(*) AS c FROM skill_mastery WHERE profile_id = ?').get(profileId).c;
  assert.equal(remEvents, 0, 'attempt_events must cascade delete');
  assert.equal(remMastery, 0, 'skill_mastery must cascade delete');

  console.log('ALL 7 PHASE 0 ACCEPTANCE TESTS PASSED!');
} finally {
  try {
    db.close();
  } catch {
    // ignore
  }
  for (const suffix of ['', '-wal', '-shm']) {
    const f = `${tmpDb}${suffix}`;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
}
