export const GUESS_ALGORITHM_VERSION = 'v1.0';
export const MASTERY_ALGORITHM_VERSION = 'v1.0';

function median(values) {
  if (!values || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Evaluate guess risk based on Ziggy's Phase 0 pedagogy specification.
 * Never uses a fixed 2-3s threshold alone; compares against reading units, personal pace, and pattern.
 */
export function evaluateGuessRisk(event, recentEvents = []) {
  const reasons = [];

  // Exemptions: do not flag guessing on first ever exposure to a skill/type,
  // or when the child self-corrected using hints/visual aids, or answered accurately consistently.
  const isFirstOfSkillType =
    recentEvents.filter(
      (e) => e.skill_id === event.skillId && e.question_type === event.questionType
    ).length === 0;

  if (isFirstOfSkillType && event.attemptIndex <= 1) {
    return {
      score: 0,
      level: 'normal',
      reasons: [],
      version: GUESS_ALGORITHM_VERSION,
    };
  }

  // Used hint / scaffold or interacted with visual model and then got it right -> reset to 0
  if (
    event.isCorrect &&
    (event.hintLevelUsed > 0 || event.scaffoldUsed || event.visualInteractionCount > 0)
  ) {
    return {
      score: 0,
      level: 'normal',
      reasons: [],
      version: GUESS_ALGORITHM_VERSION,
    };
  }

  // Fast but consistently accurate across distinct questions -> mastery, not guessing
  if (event.isCorrect) {
    const recentCorrectDistinct = new Set(
      recentEvents.filter((e) => e.is_correct === 1).map((e) => e.question_id)
    );
    if (recentCorrectDistinct.size >= 2) {
      return {
        score: 0,
        level: 'normal',
        reasons: [],
        version: GUESS_ALGORITHM_VERSION,
      };
    }
  }

  // Estimate minimum reading/processing time from minReadingUnits & personal median pace
  const minReadingUnits = Math.max(1, Number(event.minReadingUnits || 4));
  const readingFloorMs = Math.max(1200, minReadingUnits * 260);
  const personalTimes = recentEvents
    .map((e) => Number(e.active_time_ms || e.response_time_ms || 0))
    .filter((t) => t > 500 && t < 120000);
  const personalMedianMs = median(personalTimes);
  const effectiveFastThresholdMs = personalMedianMs
    ? Math.min(readingFloorMs, Math.max(1000, personalMedianMs * 0.45))
    : readingFloorMs;

  const activeMs = Math.max(0, Number(event.activeTimeMs || event.responseTimeMs || 0));
  const isAbnormallyFast = activeMs > 0 && activeMs < effectiveFastThresholdMs && !event.audioPlayed;

  let score = 0;

  // Signal 1: abnormally fast relative to reading units & personal pace (+2)
  if (isAbnormallyFast) {
    score += 2;
    reasons.push('fast_relative_to_reading');
  }

  // Signal 2: wrong answer (+1)
  if (!event.isCorrect) {
    score += 1;
    reasons.push('wrong_answer');
  }

  // Signal 3: 3 consecutive fast + wrong attempts (+3)
  if (isAbnormallyFast && !event.isCorrect) {
    const prev2 = recentEvents.slice(-2);
    const prev2FastWrong =
      prev2.length === 2 &&
      prev2.every(
        (e) =>
          e.is_correct === 0 &&
          Number(e.active_time_ms || e.response_time_ms || 0) < effectiveFastThresholdMs
      );
    if (prev2FastWrong) {
      score += 3;
      reasons.push('streak_fast_wrong_3');
    }
  }

  // Signal 4: switched answer >= 2 times without interacting with visual aid (+2)
  if (Number(event.answerChangeCount || 0) >= 2 && Number(event.visualInteractionCount || 0) === 0) {
    score += 2;
    reasons.push('rapid_option_switching_no_visual');
  }

  // Signal 5: ignored required visual aid on a wrong attempt (+1)
  if (
    !event.isCorrect &&
    event.expectedInteraction &&
    event.expectedInteraction !== 'none' &&
    Number(event.visualInteractionCount || 0) === 0
  ) {
    score += 1;
    reasons.push('ignored_visual_aid');
  }

  // Signal 6: repeated same option position across >= 3 different questions (+1)
  if (
    event.selectedOptionIndex !== null &&
    event.selectedOptionIndex !== undefined &&
    !event.isCorrect
  ) {
    const prevSamePos = recentEvents
      .slice(-2)
      .filter(
        (e) =>
          e.question_id !== event.questionId &&
          e.selected_option_index !== null &&
          e.selected_option_index === event.selectedOptionIndex
      );
    if (prevSamePos.length >= 2) {
      score += 1;
      reasons.push('repeated_position_pattern');
    }
  }

  // Signal 7: scaffold question also answered fast and wrong (+2)
  if (event.isScaffold && isAbnormallyFast && !event.isCorrect) {
    score += 2;
    reasons.push('scaffold_fast_wrong');
  }

  // Single accidental tap on grade 1-2 without pattern -> keep normal
  if (
    Number(event.grade || 1) <= 2 &&
    score <= 3 &&
    !reasons.includes('streak_fast_wrong_3') &&
    !reasons.includes('rapid_option_switching_no_visual') &&
    !reasons.includes('scaffold_fast_wrong')
  ) {
    score = Math.min(score, 2);
  }

  let level = 'normal';
  if (score >= 7) level = 'clear_guessing';
  else if (score >= 5) level = 'likely_guessing';
  else if (score >= 3) level = 'watch';

  return {
    score,
    level,
    reasons,
    version: GUESS_ALGORITHM_VERSION,
  };
}

function addDaysIso(isoStr, days) {
  const d = new Date(isoStr);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export async function recomputeSkillMastery(db, profileId, skillId) {
  if (!skillId || skillId === 'unclassified') {
    return null;
  }

  const events = await db.queryAll(`SELECT * FROM attempt_events
       WHERE profile_id = ? AND skill_id = ?
       ORDER BY answered_at ASC, id ASC`, profileId, skillId);

  if (events.length === 0) return null;

  const nonScaffoldEvents = events.filter((e) => e.is_scaffold === 0);
  const evidenceCount = nonScaffoldEvents.length;
  const distinctQuestions = new Set(nonScaffoldEvents.map((e) => e.question_id));
  const distinctIndependentCorrectQuestions = new Set();

  let firstAttemptCount = 0;
  let firstAttemptCorrectCount = 0;
  let independentCorrectCount = 0;
  let scaffoldedCorrectCount = 0;
  let consecutiveIndependentCorrect = 0;
  let consecutiveWrong = 0;
  let lastErrorTag = null;
  const errorCounts = {};

  const independentCorrectDays = new Set();
  let lastPracticedAt = null;
  let lastReviewedAt = null;

  for (const ev of events) {
    const day = String(ev.answered_at || ev.created_at).slice(0, 10);

    if (ev.is_scaffold === 0) {
      lastPracticedAt = ev.answered_at;
      if (ev.is_review === 1) {
        lastReviewedAt = ev.answered_at;
      }
      if (ev.is_first_attempt === 1) {
        firstAttemptCount += 1;
        if (ev.is_correct === 1) firstAttemptCorrectCount += 1;
      }
    }

    const isIndependent =
      ev.is_correct === 1 &&
      ev.is_scaffold === 0 &&
      ev.hint_level_used === 0 &&
      ev.scaffold_used === 0 &&
      ev.guess_risk_level !== 'clear_guessing';

    if (isIndependent) {
      independentCorrectCount += 1;
      distinctIndependentCorrectQuestions.add(ev.question_id);
      independentCorrectDays.add(day);
      consecutiveIndependentCorrect += 1;
      consecutiveWrong = 0;
    } else if (ev.is_correct === 1 && ev.guess_risk_level !== 'clear_guessing') {
      scaffoldedCorrectCount += 1;
      consecutiveIndependentCorrect = 0;
      consecutiveWrong = 0;
    } else if (ev.is_correct === 1) {
      consecutiveIndependentCorrect = 0;
      consecutiveWrong = 0;
    } else {
      consecutiveIndependentCorrect = 0;
      if (ev.is_scaffold === 0) {
        consecutiveWrong += 1;
      }
      if (ev.error_tag) {
        lastErrorTag = ev.error_tag;
        errorCounts[ev.error_tag] = (errorCounts[ev.error_tag] || 0) + 1;
      }
    }
  }

  const hasCrossDayIndependentCorrect = independentCorrectDays.size >= 2;

  // Check repeated error pattern in the last 3 non-scaffold attempts
  const last3 = nonScaffoldEvents.slice(-3);
  const last3Errors = last3.filter((e) => e.is_correct === 0 && e.error_tag).map((e) => e.error_tag);
  const hasRepeatedErrorInLast3 =
    last3Errors.length >= 2 && new Set(last3Errors).size < last3Errors.length;

  // Determine status strictly following Ziggy's criteria
  let status = 'learning';
  if (evidenceCount === 0) {
    status = 'not_started';
  } else if (consecutiveWrong >= 2 || hasRepeatedErrorInLast3) {
    status = 'needs_support';
  } else if (
    distinctIndependentCorrectQuestions.size >= 3 &&
    hasCrossDayIndependentCorrect &&
    !hasRepeatedErrorInLast3 &&
    consecutiveWrong === 0
  ) {
    status = 'mastered';
  } else if (independentCorrectCount >= 1 || scaffoldedCorrectCount >= 1) {
    // If only correct via hints/scaffolds, cap at 'practicing'
    status = 'practicing';
  }

  // Compute mastery_score (0..1) for content ordering only
  const accuracyPart = evidenceCount > 0 ? independentCorrectCount / Math.max(evidenceCount, 3) : 0;
  const varietyPart = Math.min(1, distinctIndependentCorrectQuestions.size / 3);
  const reviewBonus = hasCrossDayIndependentCorrect ? 0.15 : 0;
  const rawScore = Math.min(1, Number((accuracyPart * 0.55 + varietyPart * 0.3 + reviewBonus).toFixed(3)));
  const masteryScore = status === 'mastered' ? Math.max(0.85, rawScore) : Math.min(0.79, rawScore);

  let confidence = 'low';
  if (evidenceCount >= 5 && distinctQuestions.size >= 3) confidence = 'high';
  else if (evidenceCount >= 3 && distinctQuestions.size >= 2) confidence = 'medium';

  // Spaced repetition schedule: 1 -> 3 -> 7 days
  let reviewStage = 0;
  let intervalDays = 1;
  if (status === 'mastered') {
    reviewStage = 2;
    intervalDays = 7;
  } else if (distinctIndependentCorrectQuestions.size >= 2) {
    reviewStage = 1;
    intervalDays = 3;
  }

  const lastEvent = events[events.length - 1];
  const nowIso = new Date().toISOString();
  const baseTime = lastPracticedAt || nowIso;
  const nextReviewAt = addDaysIso(baseTime, intervalDays);

  await db.execute(`INSERT INTO skill_mastery (
       profile_id, skill_id, status, evidence_count, distinct_question_count,
       first_attempt_count, first_attempt_correct_count, independent_correct_count,
       scaffolded_correct_count, last_error_tag, error_counts_json,
       consecutive_independent_correct, consecutive_wrong, mastery_score,
       confidence, algorithm_version, review_stage, last_practiced_at,
       last_reviewed_at, next_review_at, interval_days, updated_at, last_event_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(profile_id, skill_id) DO UPDATE SET
       status = excluded.status,
       evidence_count = excluded.evidence_count,
       distinct_question_count = excluded.distinct_question_count,
       first_attempt_count = excluded.first_attempt_count,
       first_attempt_correct_count = excluded.first_attempt_correct_count,
       independent_correct_count = excluded.independent_correct_count,
       scaffolded_correct_count = excluded.scaffolded_correct_count,
       last_error_tag = excluded.last_error_tag,
       error_counts_json = excluded.error_counts_json,
       consecutive_independent_correct = excluded.consecutive_independent_correct,
       consecutive_wrong = excluded.consecutive_wrong,
       mastery_score = excluded.mastery_score,
       confidence = excluded.confidence,
       algorithm_version = excluded.algorithm_version,
       review_stage = excluded.review_stage,
       last_practiced_at = excluded.last_practiced_at,
       last_reviewed_at = excluded.last_reviewed_at,
       next_review_at = excluded.next_review_at,
       interval_days = excluded.interval_days,
       updated_at = excluded.updated_at,
       last_event_id = excluded.last_event_id`,
    profileId,
    skillId,
    status,
    evidenceCount,
    distinctQuestions.size,
    firstAttemptCount,
    firstAttemptCorrectCount,
    independentCorrectCount,
    scaffoldedCorrectCount,
    lastErrorTag,
    JSON.stringify(errorCounts),
    consecutiveIndependentCorrect,
    consecutiveWrong,
    masteryScore,
    confidence,
    MASTERY_ALGORITHM_VERSION,
    reviewStage,
    lastPracticedAt,
    lastReviewedAt,
    nextReviewAt,
    intervalDays,
    nowIso,
    lastEvent.id
  );

  return await db.queryOne('SELECT * FROM skill_mastery WHERE profile_id = ? AND skill_id = ?', profileId, skillId);
}

export async function recordAttemptEvent(db, profileId, payload) {
  const clientEventId = String(payload.clientEventId || '').trim();
  if (!clientEventId) {
    throw new Error('Thiếu clientEventId.');
  }

  // Defense-in-depth: serialize concurrent attempt writes & mastery recomputation
  // for the same child profile under PostgreSQL READ COMMITTED.
  if (db.driver === 'postgres') {
    await db.queryOne('SELECT id FROM child_profiles WHERE id = ? FOR UPDATE', profileId);
  }

  // Idempotency check: same client_event_id never creates a duplicate row
  const existing = await db.queryOne('SELECT * FROM attempt_events WHERE client_event_id = ?', clientEventId);

  if (existing) {
    if (Number(existing.profile_id) !== Number(profileId)) throw new Error('Mã lượt trả lời đã được sử dụng.');
    const mastery =
      existing.skill_id && existing.skill_id !== 'unclassified'
        ? await db.queryOne('SELECT * FROM skill_mastery WHERE profile_id = ? AND skill_id = ?', profileId, existing.skill_id)
        : null;
    return {
      deduplicated: true,
      event: sanitizeAttemptRow(existing),
      mastery: mastery ? sanitizeMasteryRow(mastery) : null,
    };
  }

  const skillId = String(payload.skillId || 'unclassified').trim() || 'unclassified';
  const nowIso = new Date().toISOString();
  const answeredAt = String(payload.answeredAt || nowIso);
  const shownAt = String(payload.questionShownAt || answeredAt);

  const recentEvents = (await db.queryAll(`SELECT * FROM attempt_events
       WHERE profile_id = ?
       ORDER BY answered_at DESC, id DESC
       LIMIT 15`, profileId)).reverse();

  const guess = evaluateGuessRisk(
    {
      skillId,
      questionId: String(payload.questionId || ''),
      questionType: String(payload.questionType || 'choice'),
      grade: Number(payload.grade || 1),
      attemptIndex: Number(payload.attemptIndex || 1),
      isCorrect: Boolean(payload.isCorrect),
      isScaffold: Boolean(payload.isScaffold),
      hintLevelUsed: Number(payload.hintLevelUsed || 0),
      scaffoldUsed: Boolean(payload.scaffoldUsed),
      answerChangeCount: Number(payload.answerChangeCount || 0),
      visualInteractionCount: Number(payload.visualInteractionCount || 0),
      expectedInteraction: payload.expectedInteraction || 'none',
      selectedOptionIndex:
        payload.selectedOptionIndex !== undefined && payload.selectedOptionIndex !== null
          ? Number(payload.selectedOptionIndex)
          : null,
      audioPlayed: Boolean(payload.audioPlayed),
      responseTimeMs: Number(payload.responseTimeMs || 0),
      activeTimeMs: Number(payload.activeTimeMs ?? payload.responseTimeMs ?? 0),
      minReadingUnits: Number(payload.minReadingUnits || 4),
    },
    recentEvents
  );

  const info = await db.queryOne(`INSERT INTO attempt_events (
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
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (client_event_id) DO NOTHING RETURNING id`,
      clientEventId,
      profileId,
      String(payload.sessionId || `sess-${profileId}`),
      String(payload.lessonId || 'unknown'),
      String(payload.questionId || 'unknown'),
      String(payload.questionVersion || 'v1'),
      skillId,
      String(payload.subject || 'math'),
      Number(payload.grade || 1),
      Math.min(3, Math.max(1, Number(payload.difficulty || 1))),
      String(payload.questionType || 'choice'),
      Math.max(1, Number(payload.attemptIndex || 1)),
      payload.isFirstAttempt === false ? 0 : 1,
      payload.isReview ? 1 : 0,
      Number(payload.reviewStage || 0),
      payload.isScaffold ? 1 : 0,
      payload.parentAttemptId ? Number(payload.parentAttemptId) : null,
      String(payload.selectedAnswer ?? ''),
      payload.selectedOptionIndex !== undefined && payload.selectedOptionIndex !== null
        ? Number(payload.selectedOptionIndex)
        : null,
      payload.isCorrect ? 1 : 0,
      payload.errorTag ? String(payload.errorTag) : null,
      Math.max(0, Number(payload.answerChangeCount || 0)),
      Math.max(0, Number(payload.visualInteractionCount || 0)),
      Math.max(0, Number(payload.hintLevelUsed || 0)),
      payload.scaffoldUsed ? 1 : 0,
      payload.scaffoldResult ? String(payload.scaffoldResult) : null,
      payload.audioPlayed ? 1 : 0,
      Math.max(0, Number(payload.audioDurationMs || 0)),
      shownAt,
      payload.firstInteractionAt ? String(payload.firstInteractionAt) : null,
      answeredAt,
      Math.max(0, Number(payload.responseTimeMs || 0)),
      Math.max(0, Number(payload.activeTimeMs ?? payload.responseTimeMs ?? 0)),
      guess.score,
      guess.level,
      JSON.stringify(guess.reasons),
      guess.version,
      String(payload.inputMethod || 'tap'),
      1,
      nowIso
    );

  if (!info) {
    const raced = await db.queryOne('SELECT * FROM attempt_events WHERE client_event_id = ?', clientEventId);
    if (!raced || Number(raced.profile_id) !== Number(profileId)) {
      throw new Error('Mã lượt trả lời đã được sử dụng.');
    }
    const mastery =
      raced.skill_id && raced.skill_id !== 'unclassified'
        ? await db.queryOne('SELECT * FROM skill_mastery WHERE profile_id = ? AND skill_id = ?', profileId, raced.skill_id)
        : null;
    return {
      deduplicated: true,
      event: sanitizeAttemptRow(raced),
      mastery: mastery ? sanitizeMasteryRow(mastery) : null,
    };
  }

  const inserted = await db.queryOne('SELECT * FROM attempt_events WHERE id = ?', Number(info.id));

  const mastery = await recomputeSkillMastery(db, profileId, skillId);

  return {
    deduplicated: false,
    event: sanitizeAttemptRow(inserted),
    mastery: mastery ? sanitizeMasteryRow(mastery) : null,
  };
}

export function sanitizeAttemptRow(row) {
  return {
    id: Number(row.id),
    clientEventId: row.client_event_id,
    profileId: Number(row.profile_id),
    sessionId: row.session_id,
    lessonId: row.lesson_id,
    questionId: row.question_id,
    skillId: row.skill_id,
    isCorrect: Boolean(row.is_correct),
    errorTag: row.error_tag,
    guessRiskScore: Number(row.guess_risk_score || 0),
    guessRiskLevel: row.guess_risk_level,
    guessReasons: JSON.parse(row.guess_reasons_json || '[]'),
    answeredAt: row.answered_at,
  };
}

export function sanitizeMasteryRow(row) {
  return {
    profileId: Number(row.profile_id),
    skillId: row.skill_id,
    status: row.status,
    evidenceCount: Number(row.evidence_count || 0),
    distinctQuestionCount: Number(row.distinct_question_count || 0),
    firstAttemptCount: Number(row.first_attempt_count || 0),
    firstAttemptCorrectCount: Number(row.first_attempt_correct_count || 0),
    independentCorrectCount: Number(row.independent_correct_count || 0),
    scaffoldedCorrectCount: Number(row.scaffolded_correct_count || 0),
    lastErrorTag: row.last_error_tag,
    errorCounts: JSON.parse(row.error_counts_json || '{}'),
    consecutiveIndependentCorrect: Number(row.consecutive_independent_correct || 0),
    consecutiveWrong: Number(row.consecutive_wrong || 0),
    masteryScore: Number(row.mastery_score || 0),
    confidence: row.confidence,
    algorithmVersion: row.algorithm_version,
    reviewStage: Number(row.review_stage || 0),
    lastPracticedAt: row.last_practiced_at,
    lastReviewedAt: row.last_reviewed_at,
    nextReviewAt: row.next_review_at,
    intervalDays: Number(row.interval_days || 1),
    updatedAt: row.updated_at,
  };
}

export async function getParentSkillReport(db, profileId) {
  const masteryRows = await db.queryAll('SELECT * FROM skill_mastery WHERE profile_id = ? ORDER BY updated_at DESC', profileId);

  const guessRows = await db.queryAll(`SELECT skill_id, CAST(COUNT(*) AS INTEGER) AS flagged_count, MAX(answered_at) AS last_at
       FROM attempt_events
       WHERE profile_id = ? AND guess_risk_level IN ('likely_guessing', 'clear_guessing')
       GROUP BY skill_id`, profileId);

  return {
    skillMastery: masteryRows.map(sanitizeMasteryRow),
    guessSignals: guessRows.map((g) => ({
      skillId: g.skill_id,
      flaggedAttempts: Number(g.flagged_count || 0),
      lastAt: g.last_at,
      note: 'Có dấu hiệu bấm thử ở một số câu',
    })),
  };
}
