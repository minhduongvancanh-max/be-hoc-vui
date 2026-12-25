import assert from 'node:assert/strict';
import { spawn, execSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

console.log('=== [1/4] Kiểm tra kiểu dữ liệu TypeScript (tsc --noEmit) ===');
execSync('npx tsc --noEmit', { cwd: ROOT, stdio: 'inherit' });
console.log('✓ TypeScript hợp lệ 100%.\n');

console.log('=== [2/4] Kiểm tra động cơ Mastery & Telemetry (server/test_phase0.mjs) ===');
execFileSync(process.execPath, ['server/test_phase0.mjs'], { cwd: ROOT, stdio: 'inherit' });
console.log('✓ Phase 0 Mastery Engine vượt qua toàn bộ bài kiểm thử.\n');

console.log('=== [3/4] Quét tự động toàn bộ 12.700+ câu hỏi 5 khối lớp ===');
const vite = await createServer({
  root: ROOT,
  configFile: false,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

let auditedCount = 0;
try {
  const { allLessons } = await vite.ssrLoadModule('/src/data/curriculum.ts');
  const { journey } = await vite.ssrLoadModule('/src/data/journey.ts');
  const { generateDynamicMathQuestions, createCarryMathLesson } = await vite.ssrLoadModule('/src/data/mathGenerator.ts');
  const { createInteractivePracticeLesson } = await vite.ssrLoadModule('/src/data/examGenerator.ts');
  const { VERTICAL_SLICE_LESSONS } = await vite.ssrLoadModule('/src/data/verticalSlices.ts');
  const {
    buildMasteryVariant,
    buildQuickLearnExample,
    buildSmartKeyPoints,
    buildStepByStepCoaching,
  } = await vite.ssrLoadModule('/src/utils/tutorHelper.ts');
  const {
    getPromptSpeechPayload,
    splitBilingualSegments,
    isSpeakableEnglishOption,
    getEnglishPronunciationTarget,
  } = await vite.ssrLoadModule('/src/utils/speech.ts');
  const { installViewportZoomLock } = await vite.ssrLoadModule('/src/utils/viewportLock.ts');
  const {
    parsePromptForScratchpad,
    numberToGridCells,
    assembleGridNumber,
    extractResultFromLine,
  } = await vite.ssrLoadModule('/src/utils/scratchpadHelper.ts');

  // Verify smart touch-friendly Math Scratchpad helper (Beads, Column Math, Decimals, Multi-line)
  {
    const g1 = parsePromptForScratchpad('Trên cành có 7 chú chim, bay tới thêm 5 chú chim. Hỏi có mấy chú chim?', 1);
    assert.equal(g1.defaultTab, 'beads');
    assert.deepEqual(g1.promptNumbers, ['7', '5']);

    const g2Col = parsePromptForScratchpad('Đặt tính rồi tính: 325 + 148 = ?', 2);
    assert.equal(g2Col.defaultTab, 'column');
    assert.deepEqual(g2Col.directColumn, { a: '325', b: '148', op: '+', hasDecimal: false });
    assert.deepEqual(numberToGridCells('325', false), ['', '', '3', '2', '5']);
    assert.equal(assembleGridNumber(['', '', '4', '7', '3'], false), '473');

    const g5Dec = parsePromptForScratchpad('Tính số thập phân: 12,6 + 3,8 = ?', 5);
    assert.equal(g5Dec.defaultTab, 'column');
    assert.deepEqual(g5Dec.directColumn, { a: '12,6', b: '3,8', op: '+', hasDecimal: true });
    assert.deepEqual(numberToGridCells('12,6', true), ['', '1', '2', '6', '']);
    assert.equal(assembleGridNumber(['', '1', '6', '4', ''], true), '16,4');

    const g4Multi = parsePromptForScratchpad('Tính giá trị biểu thức: (15 + 12) × 4 = ?', 4);
    assert.equal(g4Multi.defaultTab, 'lines');
    assert.equal(extractResultFromLine('27 × 4 = 108'), '108');
  }

  // Verify Anti-Rote-Memorization Same-Format Variant Engine across all 3 subjects & dynamic stages
  {
    const birdQ = allLessons.find((l) => l.id === 'math-1-std-1').questions[0];
    const birdVar = buildMasteryVariant(birdQ, 1, 1, 'math', new Set([birdQ.prompt]), 'test-bird-1');
    assert.notEqual(birdVar.prompt, birdQ.prompt, 'Math word problem with tenFrame must generate a fresh prompt');
    assert.ok(birdVar.tenFrame && (birdVar.tenFrame.a !== birdQ.tenFrame.a || birdVar.tenFrame.b !== birdQ.tenFrame.b));

    const rectQ = allLessons.find((l) => l.id === 'math-3-std-2').questions[0];
    const rectVar = buildMasteryVariant(rectQ, 1, 3, 'math', new Set([rectQ.prompt]), 'test-rect-1');
    assert.notEqual(rectVar.prompt, rectQ.prompt, 'Rectangle perimeter question must generate fresh dimensions');
    assert.ok(rectVar.rectVisual && (rectVar.rectVisual.length !== rectQ.rectVisual.length || rectVar.rectVisual.width !== rectQ.rectVisual.width));

    const catQ = allLessons.find((l) => l.id === 'english-1-std-2').questions[0];
    const catVar = buildMasteryVariant(catQ, 1, 1, 'english', new Set([catQ.prompt]), 'test-cat-1');
    assert.notEqual(catVar.correctAnswer, catQ.correctAnswer, 'English visual animal question must switch to a different animal');
    assert.ok(catVar.visual && catVar.visual !== catQ.visual);

    const vnSpellQ = allLessons.find((l) => l.id === 'vietnamese-1-std-1').questions[1];
    const vnSpellVar = buildMasteryVariant(vnSpellQ, 1, 1, 'vietnamese', new Set([vnSpellQ.prompt]), 'test-vn-1');
    assert.notEqual(vnSpellVar.prompt, vnSpellQ.prompt, 'Vietnamese c/k/g/gh/ng/ngh question must switch to a fresh word');

    for (const subj of ['math', 'vietnamese', 'english']) {
      const stagesG2 = journey(2, subj, 100);
      for (const stageNum of [1, 16]) {
        const st = stagesG2.find((x) => x.number === stageNum);
        const run1 = st.build().questions.map((q) => q.prompt).join(' || ');
        const run2 = st.build().questions.map((q) => q.prompt).join(' || ');
        assert.notEqual(run1, run2, `Consecutive stage.build() runs must NOT be static on ${subj} stage ${stageNum}`);
      }
    }
  }

  // Verify bilingual speech segmentation & tutor coaching quality
  {
    const seg1 = splitBilingualSegments('Nghĩa của từ "Red" là gì?', 'vi-VN', 'english');
    assert.equal(seg1.length, 3);
    assert.deepEqual(seg1.map((s) => s.lang), ['vi-VN', 'en-US', 'vi-VN']);
    assert.equal(seg1[1].text, 'Red');

    const seg2 = splitBilingualSegments(
      'Hoàn thành câu: "This is my ___." (Đây là bố của mình)',
      'vi-VN',
      'english'
    );
    assert.equal(seg2[1].lang, 'en-US');
    assert.ok(seg2[1].text.includes('blank') && !seg2[1].text.includes('chỗ chấm'));

    const seg3 = splitBilingualSegments(
      'Chọn từ KHÁC LOẠI (Odd one out) trong nhóm: apple, banana, orange, cat',
      'vi-VN',
      'english'
    );
    assert.ok(seg3.some((s) => s.lang === 'en-US' && s.text.includes('apple')));

    const vnSeg = splitBilingualSegments('Tìm từ trái nghĩa với từ "nhanh":', 'vi-VN', 'vietnamese');
    assert.equal(vnSeg.length, 1);
    assert.equal(vnSeg[0].lang, 'vi-VN');

    assert.equal(isSpeakableEnglishOption('Hello!', 'Khi gặp bạn mới...'), true);
    assert.equal(isSpeakableEnglishOption('Màu đỏ', 'Nghĩa của từ "Red" là gì?'), false);
    assert.equal(isSpeakableEnglishOption('aple', 'Cách viết tiếng Anh nào ĐÚNG chính tả cho nghĩa "quả táo"?'), false);

    assert.equal(
      getEnglishPronunciationTarget({
        prompt: 'Hoàn thành câu: "This is my ___."',
        correctAnswer: 'dad',
      }),
      'This is my dad.'
    );

    // Verify specific mistake diagnosis (English option meaning + Math carry/order-of-ops)
    const enCoach = buildStepByStepCoaching(
      {
        id: 't1',
        type: 'choice',
        prompt: 'Con vật này trong Tiếng Anh gọi là gì?',
        options: ['Dog', 'Cat', 'Duck', 'Fish'],
        correctAnswer: 'Cat',
        hint: 'Chú mèo kêu meo meo',
        explanation: '"Cat" là con mèo.',
      },
      'Dog',
      'english'
    );
    assert.ok(enCoach.mistakeNote.includes('con chó'), 'English coaching must explain what chosen wrong word means');

    const mathCarryCoach = buildStepByStepCoaching(
      {
        id: 't2',
        type: 'choice',
        prompt: 'Tính: 37 + 25 = ?',
        options: ['52', '62', '63', '72'],
        correctAnswer: '62',
        hint: '',
        explanation: '37 + 25 = 62.',
      },
      '52',
      'math'
    );
    assert.ok(mathCarryCoach.mistakeNote.includes('CÓ NHỚ'), 'Math coaching must detect forgotten carry');
    assert.ok(mathCarryCoach.steps.length >= 2, 'Bare arithmetic explanation must auto-expand into steps');
  }

  // Verify viewport zoom lock event handlers (pinch, 2-finger touch, Ctrl+wheel, Ctrl+/-, double-tap background vs button)
  {
    const docListeners = new Map();
    const winListeners = new Map();
    globalThis.document = {
      addEventListener: (type, fn) => docListeners.set(type, fn),
    };
    globalThis.window = {
      addEventListener: (type, fn) => winListeners.set(type, fn),
    };
    installViewportZoomLock();

    let prevented = false;
    docListeners.get('gesturestart')({ preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true, 'gesturestart must be prevented');

    prevented = false;
    docListeners.get('touchmove')({ touches: [{}, {}], preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true, '2-finger touchmove pinch must be prevented');

    prevented = false;
    docListeners.get('touchmove')({ touches: [{}], preventDefault: () => { prevented = true; } });
    assert.equal(prevented, false, '1-finger touchmove scroll/draw must NOT be prevented');

    prevented = false;
    winListeners.get('wheel')({ ctrlKey: true, preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true, 'Ctrl+wheel / trackpad pinch must be prevented');

    prevented = false;
    winListeners.get('keydown')({ ctrlKey: true, metaKey: false, key: '+', preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true, 'Ctrl++ zoom must be prevented');

    delete globalThis.document;
    delete globalThis.window;
  }
  const {
    buildPlacementTest,
    buildWeeklyArenaTest,
    buildSemesterExam,
    EXAM_TERMS,
  } = await vite.ssrLoadModule('/src/data/placementGenerator.ts');
  const {
    DICTATION_BY_GRADE,
    STORIES_BY_GRADE,
    DIALOGUES_BY_GRADE,
  } = await vite.ssrLoadModule('/src/data/literacyContent.ts');

  // Case-sensitive for NaN/undefined/null so Vietnamese words like "gian nan" don't false-positive on NaN!
  const BAD_TEXT_RE = /\b(NaN|undefined|null)\b|\[object Object\]|\(bộ số\s*\d+\)/;

  function assertValidQuestion(q, where, subject, grade) {
    auditedCount++;
    assert.ok(q && String(q.prompt || '').trim().length > 0, `Đề rỗng tại ${where}`);
    for (const field of [q.prompt, q.correctAnswer, q.hint || '', q.explanation || '', q.visual || '']) {
      assert.ok(!BAD_TEXT_RE.test(String(field)), `Chuỗi lỗi "${field}" tại ${where}`);
    }
    if (subject === 'math' && grade === 5) {
      assert.ok(!/\b\d+\.\d+\b/.test(q.prompt), `Số thập phân dùng dấu chấm thay vì dấu phẩy tại ${where}: ${q.prompt}`);
    }
    if (q.type === 'choice') {
      assert.ok(Array.isArray(q.options) && q.options.length >= 2, `Thiếu đáp án lựa chọn tại ${where}`);
      const trimmed = q.options.map((o) => String(o).trim());
      assert.equal(new Set(trimmed).size, trimmed.length, `Trùng đáp án tại ${where}: ${JSON.stringify(q.options)}`);
      assert.ok(trimmed.includes(String(q.correctAnswer).trim()), `Đáp án đúng không nằm trong lựa chọn tại ${where}`);
    }
    // Check prompt audio never leaks secret answer on non-listening questions
    const payload = getPromptSpeechPayload(q, subject);
    const sp = String(payload.text).trim().toLowerCase().replace(/[.!?]+$/g, '');
    const ca = String(q.correctAnswer || '').trim().toLowerCase().replace(/[.!?]+$/g, '');
    const isListeningPrompt = /(^nghe\b|nghe và|listen\b)/i.test(q.prompt);
    if (!isListeningPrompt && !q.prompt.toLowerCase().includes(ca) && ca.length >= 2) {
      const escapedCa = ca.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      assert.ok(
        sp !== ca && !new RegExp(`\\b${escapedCa}\\b`, 'i').test(sp),
        `Giọng đọc đề làm lộ đáp án "${q.correctAnswer}" tại ${where}: "${payload.text}"`
      );
    }
  }

  for (const lesson of [...allLessons, ...VERTICAL_SLICE_LESSONS]) {
    lesson.questions.forEach((q, i) => assertValidQuestion(q, `${lesson.id}#Q${i + 1}`, lesson.subject, lesson.grade));
  }
  for (const g of [1, 2, 3, 4, 5]) {
    for (const s of ['math', 'vietnamese', 'english']) {
      for (const st of journey(g, s, 100)) {
        if (st.activity !== 'lesson') continue;
        const lesson = st.build();
        const ex = buildQuickLearnExample(lesson);
        assert.ok(ex.steps.length >= 2 && ex.finalAnswer.length > 0, `Thiếu ví dụ mẫu tại g${g}-${s}-st${st.number}`);
        const kp = buildSmartKeyPoints(lesson);
        assert.ok(kp.length >= 2 && !kp[0].startsWith('Chủ đề Ải '), `Lời giảng đầu bài còn chung chung tại g${g}-${s}-st${st.number}`);
        lesson.questions.forEach((q, qi) => {
          assertValidQuestion(q, `g${g}-${s}-st${st.number}#Q${qi + 1}`, s, g);
          assertValidQuestion(
            buildMasteryVariant(q, 1, g, s, new Set([q.prompt]), `audit-r1-${g}-${s}-${st.number}-${qi}`),
            `retry-g${g}-${s}-st${st.number}#Q${qi + 1}`,
            s,
            g
          );
        });
      }
    }
    generateDynamicMathQuestions(g, 20).forEach((q, i) => assertValidQuestion(q, `dynMath-g${g}#${i}`, 'math', g));
    if (g >= 2) {
      createCarryMathLesson(g, 'easy').questions.forEach((q, i) => assertValidQuestion(q, `carryE-g${g}#${i}`, 'math', g));
      createCarryMathLesson(g, 'hard').questions.forEach((q, i) => assertValidQuestion(q, `carryH-g${g}#${i}`, 'math', g));
    }
    createInteractivePracticeLesson(g).questions.forEach((q, i) => assertValidQuestion(q, `int-g${g}#${i}`, 'math', g));
    const pt = buildPlacementTest(g, 0);
    assert.equal(pt.length, 9);
    pt.forEach((q, i) => assertValidQuestion(q, `place-g${g}#${i}`, q.subject, g));
    const ar = buildWeeklyArenaTest(g, '2026-W51');
    const arRepeat = buildWeeklyArenaTest(g, '2026-W51');
    assert.equal(ar.length, 10);
    assert.deepEqual(
      ar.map((q) => q.prompt),
      arRepeat.map((q) => q.prompt),
      `Weekly Arena must remain fair & deterministic for the same week in grade ${g}`
    );
    ar.forEach((q, i) => assertValidQuestion(q, `arena-g${g}#${i}`, q.subject, g));
    for (const term of EXAM_TERMS) {
      for (const scope of ['all', 'math', 'vietnamese', 'english']) {
        const ex = buildSemesterExam(g, scope, term.id, 0);
        assert.equal(ex.length, 15);
        ex.forEach((q, i) => assertValidQuestion(q, `exam-${term.id}-g${g}-${scope}#${i}`, q.subject, g));
      }
    }
    assert.equal(DICTATION_BY_GRADE[g].length, 10);
    assert.equal(STORIES_BY_GRADE[g].length, 6);
    assert.equal(DIALOGUES_BY_GRADE[g].length, 6);
  }
} finally {
  await vite.close();
}
console.log(`✓ Đã kiểm định tự động ${auditedCount} câu hỏi & đề thi: 0 lỗi.\n`);

console.log('=== [4/4] Kiểm thử API Bảo mật, Khôi phục mật khẩu, Sao lưu & PWA ===');
const tmpDb = path.join(os.tmpdir(), `behocvui-release-test-${Date.now()}.db`);
const testPort = 3945;
const srv = spawn(process.execPath, ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(testPort), BEHOCVUI_DB_PATH: tmpDb },
  stdio: ['ignore', 'pipe', 'pipe'],
});

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Server startup timeout')), 8000);
  srv.stdout.on('data', (chunk) => {
    if (String(chunk).includes('Bé Học Vui API đang chạy')) {
      clearTimeout(timer);
      resolve();
    }
  });
  srv.on('exit', (code) => reject(new Error(`Server exited early with code ${code}`)));
});

try {
  const base = `http://127.0.0.1:${testPort}`;
  const healthRes = await fetch(`${base}/api/health`);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.version, '1.0.0');
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');

  // 1. Demo account protection check (cannot change demo PIN or demo password)
  const demoLogin = await (
    await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'behocvui', password: '123456' }),
    })
  ).json();
  assert.equal(demoLogin.user.isDemo, true);

  const demoPinAttempt = await fetch(`${base}/api/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${demoLogin.token}` },
    body: JSON.stringify({ parentPin: '9999' }),
  });
  assert.equal(demoPinAttempt.status, 403);

  const demoPwdAttempt = await fetch(`${base}/api/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${demoLogin.token}` },
    body: JSON.stringify({ currentPassword: '123456', newPassword: '654321' }),
  });
  assert.equal(demoPwdAttempt.status, 403);

  // 2. Private family registration -> password change -> password reset -> JSON backup export
  const regRes = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'giadinh_v1',
      password: '111111',
      childName: 'Bé Minh Anh',
      grade: 2,
      avatar: '🐰',
      parentPin: '2468',
      recoveryContact: 'me@giadinh.vn',
    }),
  });
  assert.equal(regRes.status, 201);
  const reg = await regRes.json();
  assert.equal(reg.user.isDemo, false);
  assert.equal(reg.user.recoveryContact, 'me@giadinh.vn');

  const chgRes = await fetch(`${base}/api/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${reg.token}` },
    body: JSON.stringify({ currentPassword: '111111', newPassword: '222222' }),
  });
  assert.equal(chgRes.status, 200);

  // Wrong recovery contact rejected
  const badReset = await fetch(`${base}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'giadinh_v1',
      parentPin: '2468',
      recoveryContact: 'wrong@giadinh.vn',
      newPassword: '333333',
    }),
  });
  assert.equal(badReset.status, 403);

  // Valid recovery succeeds
  const okReset = await fetch(`${base}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'giadinh_v1',
      parentPin: '2468',
      recoveryContact: 'me@giadinh.vn',
      newPassword: '333333',
    }),
  });
  assert.equal(okReset.status, 200);
  const resetBody = await okReset.json();
  assert.ok(resetBody.token);

  // Export family backup JSON
  const expRes = await fetch(`${base}/api/parent/export`, {
    headers: { Authorization: `Bearer ${resetBody.token}` },
  });
  assert.equal(expRes.status, 200);
  const expJson = await expRes.json();
  assert.equal(expJson.appName, 'Bé Học Vui');
  assert.equal(expJson.account.username, 'giadinh_v1');
  assert.equal(expJson.children.length, 1);

  // Verify PWA icons exist
  assert.ok(fs.existsSync(path.join(ROOT, 'public', 'images', 'pwa-icon-192.png')));
  assert.ok(fs.existsSync(path.join(ROOT, 'public', 'images', 'pwa-icon-512.png')));

  // Verify live English & Bilingual Neural TTS endpoints return valid MP3 audio
  const enTtsRes = await fetch(`${base}/api/tts?lang=en&slow=0&v=4&q=${encodeURIComponent('What color is the sky?')}`);
  assert.equal(enTtsRes.status, 200);
  assert.ok((enTtsRes.headers.get('content-type') || '').startsWith('audio/mpeg'));
  const enBuf = Buffer.from(await enTtsRes.arrayBuffer());
  assert.ok(enBuf.length > 2000, 'English TTS MP3 buffer too small');

  const biSegs = JSON.stringify([
    { t: 'Nghĩa của từ', l: 'vi' },
    { t: 'Red', l: 'en' },
    { t: 'là gì?', l: 'vi' },
  ]);
  const biTtsRes = await fetch(`${base}/api/tts?slow=0&v=4&segs=${encodeURIComponent(biSegs)}`);
  assert.equal(biTtsRes.status, 200);
  assert.ok((biTtsRes.headers.get('content-type') || '').startsWith('audio/mpeg'));
  const biBuf = Buffer.from(await biTtsRes.arrayBuffer());
  assert.ok(biBuf.length > 4000, 'Bilingual merged TTS MP3 buffer too small');
} finally {
  srv.kill();
  for (const ext of ['', '-wal', '-shm']) {
    try {
      if (fs.existsSync(tmpDb + ext)) fs.unlinkSync(tmpDb + ext);
    } catch {
      // ignore
    }
  }
}

console.log('✓ Toàn bộ kiểm thử API bảo mật, khôi phục mật khẩu, xuất sao lưu & PWA ĐẠT 100%!');
console.log('\n🎉 BÉ HỌC VUI v1.0 ĐÃ SẴN SÀNG PHÁT HÀNH & BÀN GIAO!');
