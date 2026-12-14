import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDb = path.join(os.tmpdir(), `behocvui-phase0-test-${Date.now()}.db`);
if (process.env.BEHOCVUI_TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.BEHOCVUI_TEST_DATABASE_URL;
} else {
  delete process.env.DATABASE_URL;
}
process.env.BEHOCVUI_DB_PATH = tmpDb;

const { db } = await import('./db.mjs');
const { recordAttemptEvent, recomputeSkillMastery, getParentSkillReport } = await import('./mastery.mjs');

try {
  // Create isolated test user + child profile
  const nowIso = new Date().toISOString();
  const u = await db.queryOne(`INSERT INTO users (username, password_hash, child_name, grade, avatar, parent_pin, daily_goal, eye_break_minutes, total_stars, streak_days, created_at)
       VALUES (?, 'salt:hash', 'Test Kid', 1, '🦊', '1234', 3, 20, 0, 0, ?) RETURNING id`, `testuser_${Date.now()}`, nowIso);
  const userId = Number(u.id);

  const p = await db.queryOne(`INSERT INTO child_profiles (user_id, child_name, grade, avatar, accessory, daily_goal, total_stars, streak_days, created_at)
       VALUES (?, 'Bé Test', 1, '🦊', '', 3, 0, 0, ?) RETURNING id`, userId, nowIso);
  const profileId = Number(p.id);

  // 1. Idempotency: duplicate client_event_id creates only 1 event
  const ev1 = await recordAttemptEvent(db, profileId, {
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
  const ev1Dup = await recordAttemptEvent(db, profileId, {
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
  const countDup = (await db.queryOne('SELECT CAST(COUNT(*) AS INTEGER) AS c FROM attempt_events WHERE client_event_id = ?', 'evt-dup-1')).c;
  assert.equal(countDup, 1, 'Duplicate client_event_id must not create 2 rows');

  // 2. Correct after hint/scaffold does NOT increment independent_correct_count & cannot reach mastered
  const evHint = await recordAttemptEvent(db, profileId, {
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
    await recordAttemptEvent(db, profileId, {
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
  const sameDayMastery = await db.queryOne('SELECT * FROM skill_mastery WHERE profile_id = ? AND skill_id = ?', profileId, 'math.add_within_10.count_on');
  assert.notEqual(sameDayMastery.status, 'mastered', 'Same question same day must not be mastered');

  // 4. >=3 distinct questions + cross-day independent review reaches mastered
  await recordAttemptEvent(db, profileId, {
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
  const evCrossDay = await recordAttemptEvent(db, profileId, {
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
  const evLegacy = await recordAttemptEvent(db, profileId, {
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
  const fakeRow = await db.queryOne("SELECT * FROM skill_mastery WHERE profile_id = ? AND skill_id = 'unclassified'", profileId);
  assert.equal(fakeRow, undefined);

  // 6. Guess detection traceable to specific reasons (3 fast wrong + ignored visual + option switching)
  for (let i = 1; i <= 3; i++) {
    const res = await recordAttemptEvent(db, profileId, {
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

  const report = await getParentSkillReport(db, profileId);
  assert.ok(report.guessSignals.length >= 1);
  assert.equal(report.guessSignals[0].note, 'Có dấu hiệu bấm thử ở một số câu');

  // 7. Day 1 wrong + Day 2 three distinct independent correct (same day) must NOT reach mastered;
  //    requires independent correct across >= 2 distinct calendar days.
  const skillCrossDay = 'math.add_within_10.missing_addend';
  await recordAttemptEvent(db, profileId, {
    clientEventId: 'evt-day1-wrong',
    sessionId: 's4',
    lessonId: 'slice-math-1-add10',
    questionId: 's1-q5-a',
    skillId: skillCrossDay,
    subject: 'math',
    grade: 1,
    questionType: 'choice',
    attemptIndex: 1,
    isFirstAttempt: true,
    selectedAnswer: '8',
    isCorrect: false,
    errorTag: 'add.missing_addend_as_sum',
    responseTimeMs: 4000,
    activeTimeMs: 4000,
    answeredAt: '2026-12-10T09:00:00.000Z',
  });
  let day2Res;
  for (let i = 1; i <= 3; i++) {
    day2Res = await recordAttemptEvent(db, profileId, {
      clientEventId: `evt-day2-ok-${i}`,
      sessionId: 's5',
      lessonId: 'slice-math-1-add10',
      questionId: `s1-q5-v${i}`,
      skillId: skillCrossDay,
      subject: 'math',
      grade: 1,
      questionType: 'choice',
      attemptIndex: 1,
      isFirstAttempt: true,
      selectedAnswer: '2',
      isCorrect: true,
      responseTimeMs: 4200,
      activeTimeMs: 4200,
      answeredAt: `2026-12-11T09:0${i}:00.000Z`,
    });
  }
  assert.notEqual(
    day2Res.mastery.status,
    'mastered',
    'Wrong on day 1 + 3 correct on day 2 only must NOT be mastered'
  );
  const day3Res = await recordAttemptEvent(db, profileId, {
    clientEventId: 'evt-day3-review-ok',
    sessionId: 's6',
    lessonId: 'slice-math-1-add10',
    questionId: 's1-q5-v4',
    skillId: skillCrossDay,
    subject: 'math',
    grade: 1,
    questionType: 'choice',
    attemptIndex: 1,
    isFirstAttempt: true,
    isReview: true,
    selectedAnswer: '2',
    isCorrect: true,
    responseTimeMs: 4100,
    activeTimeMs: 4100,
    answeredAt: '2026-12-12T09:00:00.000Z',
  });
  assert.equal(day3Res.mastery.status, 'mastered', 'Independent correct across 2 distinct days reaches mastered');

  // 8. Correct attempt flagged as clear_guessing must NOT count as independent or reach mastered
  const skillGuessGuard = 'math.equivalent_fractions.missing_value';
  for (let i = 1; i <= 2; i++) {
    await recordAttemptEvent(db, profileId, {
      clientEventId: `evt-gg-ok-${i}`,
      sessionId: 's7',
      lessonId: 'slice-math-4-equiv-fractions',
      questionId: `s2-q5-v${i}`,
      skillId: skillGuessGuard,
      subject: 'math',
      grade: 4,
      questionType: 'choice',
      attemptIndex: 1,
      isFirstAttempt: true,
      selectedAnswer: '6',
      isCorrect: true,
      responseTimeMs: 4500,
      activeTimeMs: 4500,
      answeredAt: `2026-12-13T10:0${i}:00.000Z`,
    });
  }
  // Insert a 3rd distinct question on a new day that is correct but marked clear_guessing
  await db.execute(`INSERT INTO attempt_events (
       client_event_id, profile_id, session_id, lesson_id, question_id,
       question_version, skill_id, subject, grade, difficulty, question_type,
       attempt_index, is_first_attempt, is_review, review_stage, is_scaffold,
       parent_attempt_id, selected_answer, selected_option_index, is_correct,
       error_tag, answer_change_count, visual_interaction_count,
       hint_level_used, scaffold_used, scaffold_result, audio_played,
       audio_duration_ms, question_shown_at, first_interaction_at, answered_at,
       response_time_ms, active_time_ms, guess_risk_score, guess_risk_level,
       guess_reasons_json, guess_algorithm_version, input_method,
       schema_version, created_at
     ) VALUES (?, ?, 's8', 'slice-math-4-equiv-fractions', 's2-q5-v3', 'v1', ?, 'math', 4, 3, 'choice',
       1, 1, 1, 1, 0, NULL, '6', 0, 1, NULL, 3, 0, 0, 0, NULL, 0, 0,
       '2026-12-14T10:00:00.000Z', '2026-12-14T10:00:00.500Z', '2026-12-14T10:00:00.600Z',
       600, 600, 8, 'clear_guessing', '["fast_relative_to_reading","rapid_option_switching_no_visual"]',
       'v1.0', 'tap', 1, '2026-12-14T10:00:00.600Z')`, 'evt-gg-clear-3', profileId, skillGuessGuard);

  const ggMastery = await recomputeSkillMastery(db, profileId, skillGuessGuard);
  assert.equal(ggMastery.independent_correct_count, 2, 'clear_guessing correct event must NOT increment independent_correct_count');
  assert.equal(ggMastery.scaffolded_correct_count, 0, 'clear_guessing correct event must NOT increment scaffolded_correct_count');
  assert.notEqual(ggMastery.status, 'mastered', 'clear_guessing event must NOT push skill to mastered');

  // 9. Deleting child profile cascades both attempt_events and skill_mastery
  await db.execute('DELETE FROM child_profiles WHERE id = ?', profileId);
  const remEvents = (await db.queryOne('SELECT CAST(COUNT(*) AS INTEGER) AS c FROM attempt_events WHERE profile_id = ?', profileId)).c;
  const remMastery = (await db.queryOne('SELECT CAST(COUNT(*) AS INTEGER) AS c FROM skill_mastery WHERE profile_id = ?', profileId)).c;
  assert.equal(remEvents, 0, 'attempt_events must cascade delete');
  assert.equal(remMastery, 0, 'skill_mastery must cascade delete');

  console.log('ALL 9 PHASE 0 ACCEPTANCE TESTS PASSED!');
} finally {
  try {
    await db.close();
  } catch {
    // ignore
  }
  for (const suffix of ['', '-wal', '-shm']) {
    const f = `${tmpDb}${suffix}`;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
}
