import { CarryDifficulty, Grade, Lesson, Question } from '../types';
import { explainTwoNumberArithmetic } from '../utils/tutorHelper';

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeNumericOptions(correct: number, spread = 8, allowNegative = false): string[] {
  const set = new Set<number>([correct]);
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard++;
    const delta = randInt(1, spread) * (Math.random() < 0.5 ? 1 : -1);
    const candidate = correct + delta;
    if (!allowNegative && candidate < 0) continue;
    set.add(candidate);
  }
  return shuffle(Array.from(set)).map(String);
}

export function generateDynamicMathQuestions(grade: Grade, count = 6): Question[] {
  const questions: Question[] = [];
  const stamp = Date.now();

  for (let i = 0; i < count; i++) {
    const qid = `dyn-m${grade}-${stamp}-${i}`;

    if (grade === 1) {
      if (i % 3 === 0) {
        const a = randInt(5, 11);
        const b = randInt(3, 9);
        const ans = a + b;
        const step = explainTwoNumberArithmetic(a, '+', b);
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Tính nhẩm: ${a} + ${b} = ?`,
          tenFrame: { a, b, op: '+' },
          options: makeNumericOptions(ans, 4),
          correctAnswer: String(ans),
          hint: step.hint,
          explanation: step.fullExplanation,
          speechLang: 'vi-VN',
        });
      } else if (i % 3 === 1) {
        const a = randInt(12, 19);
        const b = randInt(2, 9);
        const ans = a - b;
        const step = explainTwoNumberArithmetic(a, '-', b);
        questions.push({
          id: qid,
          type: 'input',
          prompt: `Điền số thích hợp: ${a} - ${b} = ...`,
          correctAnswer: String(ans),
          hint: step.hint,
          explanation: step.fullExplanation,
          speechLang: 'vi-VN',
        });
      } else {
        const a1 = randInt(1, 5);
        const a0 = randInt(1, 5);
        const b1 = randInt(1, 4);
        const b0 = randInt(1, 9 - a0);
        const a = a1 * 10 + a0;
        const b = b1 * 10 + b0;
        const ans = a + b;
        const step = explainTwoNumberArithmetic(a, '+', b);
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Tính không nhớ: ${a} + ${b} = ?`,
          options: makeNumericOptions(ans, 10),
          correctAnswer: String(ans),
          hint: step.hint,
          explanation: step.fullExplanation,
          speechLang: 'vi-VN',
        });
      }
    } else if (grade === 2) {
      if (i % 3 === 0) {
        const a = randInt(25, 68);
        const b = randInt(15, 29);
        const ans = a + b;
        const step = explainTwoNumberArithmetic(a, '+', b);
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Tính: ${a} + ${b} = ?`,
          verticalMath: { a, b, op: '+' },
          options: makeNumericOptions(ans, 9),
          correctAnswer: String(ans),
          hint: step.hint,
          explanation: step.fullExplanation,
          speechLang: 'vi-VN',
        });
      } else if (i % 3 === 1) {
        const factor = Math.random() < 0.5 ? 2 : 5;
        const n = randInt(3, 9);
        const ans = factor * n;
        const step = explainTwoNumberArithmetic(factor, '×', n);
        questions.push({
          id: qid,
          type: 'input',
          prompt: `Tính theo bảng nhân ${factor}: ${factor} × ${n} = ...`,
          correctAnswer: String(ans),
          hint: step.hint,
          explanation: step.fullExplanation,
          speechLang: 'vi-VN',
        });
      } else {
        const a = randInt(52, 95);
        const b = randInt(16, 39);
        const ans = a - b;
        const step = explainTwoNumberArithmetic(a, '-', b);
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Tính: ${a} - ${b} = ?`,
          verticalMath: { a, b, op: '-' },
          options: makeNumericOptions(ans, 8),
          correctAnswer: String(ans),
          hint: step.hint,
          explanation: step.fullExplanation,
          speechLang: 'vi-VN',
        });
      }
    } else if (grade === 3) {
      if (i % 3 === 0) {
        const a = randInt(6, 9);
        const b = randInt(4, 9);
        const c = randInt(10, 35);
        const ans = c + a * b;
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Tính giá trị biểu thức: ${c} + ${a} × ${b} = ?`,
          options: makeNumericOptions(ans, 12),
          correctAnswer: String(ans),
          hint: `Thực hiện phép nhân ${a} × ${b} trước, rồi cộng với ${c}.`,
          explanation: `${a} × ${b} = ${a * b}; sau đó ${c} + ${a * b} = ${ans}.`,
          speechLang: 'vi-VN',
        });
      } else if (i % 3 === 1) {
        const w = randInt(4, 9);
        const l = w + randInt(3, 8);
        const peri = (l + w) * 2;
        questions.push({
          id: qid,
          type: 'input',
          prompt: `Hình chữ nhật có chiều dài ${l} cm, chiều rộng ${w} cm. Chu vi là bao nhiêu cm? (Chỉ nhập số)`,
          visual: `▭ Dài ${l} cm · Rộng ${w} cm`,
          correctAnswer: String(peri),
          hint: 'Chu vi = (chiều dài + chiều rộng) × 2.',
          explanation: `Chu vi = (${l} + ${w}) × 2 = ${peri} (cm).`,
          speechLang: 'vi-VN',
        });
      } else {
        const a = randInt(112, 234);
        const b = randInt(2, 4);
        const ans = a * b;
        const step = explainTwoNumberArithmetic(a, '×', b);
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Tính: ${a} × ${b} = ?`,
          options: makeNumericOptions(ans, 25),
          correctAnswer: String(ans),
          hint: step.hint,
          explanation: step.fullExplanation,
          speechLang: 'vi-VN',
        });
      }
    } else if (grade === 4) {
      if (i % 3 === 0) {
        const avg = randInt(18, 45);
        const d1 = randInt(2, 8);
        const d2 = randInt(1, 6);
        const n1 = avg - d1;
        const n2 = avg + d2;
        const n3 = avg * 3 - n1 - n2;
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Tìm số trung bình cộng của ba số: ${n1}, ${n2} và ${n3}.`,
          options: makeNumericOptions(avg, 6),
          correctAnswer: String(avg),
          hint: 'Cộng 3 số lại rồi chia cho 3.',
          explanation: `(${n1} + ${n2} + ${n3}) : 3 = ${avg * 3} : 3 = ${avg}.`,
          speechLang: 'vi-VN',
        });
      } else if (i % 3 === 1) {
        const small = randInt(12, 35);
        const diff = randInt(6, 20) * 2;
        const big = small + diff;
        const sum = big + small;
        questions.push({
          id: qid,
          type: 'input',
          prompt: `Tổng của hai số là ${sum}, hiệu của hai số là ${diff}. Tìm số lớn:`,
          correctAnswer: String(big),
          hint: 'Số lớn = (Tổng + Hiệu) : 2.',
          explanation: `Số lớn = (${sum} + ${diff}) : 2 = ${big}.`,
          speechLang: 'vi-VN',
        });
      } else {
        const base = randInt(15, 48);
        const p1 = randInt(22, 68);
        const p2 = 100 - p1;
        const ans = base * 100;
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Tính thuận tiện nhất: ${base} × ${p1} + ${base} × ${p2} = ?`,
          options: makeNumericOptions(ans, 200),
          correctAnswer: String(ans),
          hint: `Đặt ${base} làm thừa số chung: ${base} × (${p1} + ${p2}).`,
          explanation: `${base} × (${p1} + ${p2}) = ${base} × 100 = ${ans}.`,
          speechLang: 'vi-VN',
        });
      }
    } else {
      // Grade 5
      if (i % 3 === 0) {
        const pct = [10, 20, 25, 50][randInt(0, 3)];
        const total = randInt(4, 16) * 20;
        const ans = (total * pct) / 100;
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Tìm ${pct}% của ${total}:`,
          options: makeNumericOptions(ans, 15),
          correctAnswer: String(ans),
          hint: `Lấy ${total} × ${pct} : 100.`,
          explanation: `${total} × ${pct}% = ${ans}.`,
          speechLang: 'vi-VN',
        });
      } else if (i % 3 === 1) {
        const base = randInt(6, 18) * 2;
        const height = randInt(5, 14);
        const area = (base * height) / 2;
        questions.push({
          id: qid,
          type: 'input',
          prompt: `Hình tam giác có đáy ${base} cm và chiều cao ${height} cm. Diện tích là bao nhiêu cm²? (Chỉ nhập số)`,
          correctAnswer: String(area),
          hint: 'Diện tích tam giác = (Đáy × Chiều cao) : 2.',
          explanation: `S = (${base} × ${height}) : 2 = ${area} (cm²).`,
          speechLang: 'vi-VN',
        });
      } else {
        const v = randInt(35, 65);
        const t = randInt(2, 5);
        const s = v * t;
        questions.push({
          id: qid,
          type: 'choice',
          prompt: `Một ô tô đi với vận tốc ${v} km/giờ trong ${t} giờ. Quãng đường đi được là bao nhiêu km?`,
          options: makeNumericOptions(s, 20),
          correctAnswer: String(s),
          hint: `Mỗi giờ ô tô đi được ${v} km, đi trong ${t} giờ nên lấy Vận tốc (${v}) nhân Thời gian (${t}).`,
          explanation: `Quãng đường = Vận tốc × Thời gian = ${v} × ${t} = ${s} (km).`,
          speechLang: 'vi-VN',
        });
      }
    }
  }

  return questions;
}

export function createDynamicMathLesson(grade: Grade): Lesson {
  return {
    id: `dynamic-math-${grade}-${Date.now()}`,
    subject: 'math',
    grade,
    level: 'standard',
    order: 99,
    title: `Luyện Toán Ngẫu Nhiên · Lớp ${grade}`,
    subtitle: 'Bộ đề sinh tự động hoàn toàn mới mỗi lần bấm — không bao giờ trùng lặp!',
    durationMinutes: 5,
    curriculumTag: `Sinh đề tự động · Lớp ${grade}`,
    keyPoints: [
      'Mỗi lần bấm sẽ tạo một bộ 6 câu Toán mới hoàn toàn theo chuẩn Bộ GD&ĐT.',
      'Bé có thể làm lại nhiều lần để rèn tốc độ tính nhẩm và độ chính xác.',
      'Hoàn thành bài luyện vẫn được cộng sao thưởng và chuỗi ngày học!',
    ],
    questions: generateDynamicMathQuestions(grade, 6),
    isDynamic: true,
  };
}

/**
 * Sinh bộ bài luyện Cộng / Trừ CÓ NHỚ nâng cao với 2 mức:
 * - easy: Phạm vi 100 (2 chữ số cộng/trừ có nhớ, nhớ 1 lần)
 * - hard: Phạm vi 1000 (3 chữ số cộng/trừ có nhớ nhiều lần, tìm ô trống có nhớ, biểu thức 2 bước)
 */
export function createCarryMathLesson(grade: Grade, difficulty: CarryDifficulty): Lesson {
  const stamp = Date.now();
  const questions: Question[] = [];
  const totalQ = 6;

  if (difficulty === 'easy') {
    for (let i = 0; i < totalQ; i++) {
      const qid = `carry-easy-${stamp}-${i}`;
      const isAdd = i % 2 === 0;
      if (isAdd) {
        // Ensure a0 + b0 >= 10 and a + b <= 99
        const a0 = randInt(4, 9);
        const b0 = randInt(10 - a0, 9);
        const a1 = randInt(1, 5);
        const b1 = randInt(1, Math.min(4, 8 - a1));
        const a = a1 * 10 + a0;
        const b = b1 * 10 + b0;
        const ans = a + b;
        questions.push({
          id: qid,
          type: i === 4 ? 'input' : 'choice',
          prompt: `Tính phép cộng có nhớ: ${a} + ${b} = ?`,
          verticalMath: { a, b, op: '+' },
          options: i === 4 ? undefined : makeNumericOptions(ans, 10),
          correctAnswer: String(ans),
          hint: `Cộng đơn vị trước: ${a0} + ${b0} = ${a0 + b0}, viết ${(a0 + b0) % 10} nhớ 1 sang hàng chục (${a1} + ${b1} + 1).`,
          explanation: `${a0} + ${b0} = ${a0 + b0} (viết ${(a0 + b0) % 10} nhớ 1); ${a1} + ${b1} + 1 = ${a1 + b1 + 1}. Vậy ${a} + ${b} = ${ans}.`,
          speechLang: 'vi-VN',
        });
      } else {
        // Ensure a0 < b0 and a > b (borrowing 1 ten)
        const a0 = randInt(0, 6);
        const b0 = randInt(a0 + 1, 9);
        const b1 = randInt(1, 5);
        const a1 = randInt(b1 + 2, 9);
        const a = a1 * 10 + a0;
        const b = b1 * 10 + b0;
        const ans = a - b;
        questions.push({
          id: qid,
          type: i === 5 ? 'input' : 'choice',
          prompt: `Tính phép trừ có nhớ: ${a} - ${b} = ?`,
          verticalMath: { a, b, op: '-' },
          options: i === 5 ? undefined : makeNumericOptions(ans, 10),
          correctAnswer: String(ans),
          hint: `Vì ${a0} < ${b0}, mượn 1 chục thành ${a0 + 10} - ${b0} = ${a0 + 10 - b0}. Hàng chục nhớ trả 1: ${a1} - ${b1} - 1.`,
          explanation: `${a0 + 10} - ${b0} = ${a0 + 10 - b0} (nhớ 1); ${a1} - ${b1} - 1 = ${a1 - b1 - 1}. Vậy ${a} - ${b} = ${ans}.`,
          speechLang: 'vi-VN',
        });
      }
    }

    return {
      id: `carry-easy-${grade}-${stamp}`,
      subject: 'math',
      grade,
      level: 'advanced',
      order: 96,
      title: 'Cộng Trừ Có Nhớ · Mức Dễ (Phạm vi 100)',
      subtitle: 'Rèn chắc kỹ năng cộng nhớ 1 và trừ mượn 1 chục với số có hai chữ số',
      durationMinutes: 6,
      curriculumTag: 'Nâng cao Cộng Trừ Có Nhớ · Dễ',
      keyPoints: [
        'Cộng có nhớ: cộng hàng đơn vị trước; nếu tổng từ 10 trở lên, viết chữ số đơn vị và nhớ 1 sang hàng chục.',
        'Trừ có nhớ: nếu chữ số đơn vị bị trừ nhỏ hơn, mượn 1 chục để trừ rồi nhớ trừ thêm 1 ở hàng chục.',
      ],
      questions,
      isDynamic: true,
      skipIntro: true,
    };
  }

  // HARD MODE: 3-digit carry/borrow + missing number + 2-step expression
  for (let i = 0; i < totalQ; i++) {
    const qid = `carry-hard-${stamp}-${i}`;
    if (i === 0 || i === 1) {
      // 3-digit addition with double carry
      const a0 = randInt(5, 9);
      const b0 = randInt(10 - a0, 9);
      const a1 = randInt(5, 9);
      const b1 = randInt(9 - a1, 9);
      const a2 = randInt(1, 5);
      const b2 = randInt(1, 8 - a2);
      const a = a2 * 100 + a1 * 10 + a0;
      const b = b2 * 100 + b1 * 10 + b0;
      const ans = a + b;
      questions.push({
        id: qid,
        type: i === 1 ? 'input' : 'choice',
        prompt: `Tính phép cộng có nhớ (3 chữ số): ${a} + ${b} = ?`,
        verticalMath: { a, b, op: '+' },
        options: i === 1 ? undefined : makeNumericOptions(ans, 20),
        correctAnswer: String(ans),
        hint: `Cộng từ phải sang trái: đơn vị (${a0}+${b0}) nhớ 1 → chục (${a1}+${b1}+1) nhớ 1 → trăm (${a2}+${b2}+1).`,
        explanation: `${a} + ${b} = ${ans} (nhớ 1 ở hàng đơn vị và nhớ 1 ở hàng chục).`,
        speechLang: 'vi-VN',
      });
    } else if (i === 2 || i === 3) {
      // 3-digit subtraction with borrow across tens (often with 0 in tens)
      const a0 = randInt(0, 5);
      const b0 = randInt(a0 + 2, 9);
      const a1 = i === 2 ? 0 : randInt(1, 4);
      const b1 = randInt(a1 + 2, 9);
      const b2 = randInt(1, 4);
      const a2 = randInt(b2 + 2, 9);
      const a = a2 * 100 + a1 * 10 + a0;
      const b = b2 * 100 + b1 * 10 + b0;
      const ans = a - b;
      questions.push({
        id: qid,
        type: i === 3 ? 'input' : 'choice',
        prompt: `Tính phép trừ có nhớ (3 chữ số): ${a} - ${b} = ?`,
        verticalMath: { a, b, op: '-' },
        options: i === 3 ? undefined : makeNumericOptions(ans, 20),
        correctAnswer: String(ans),
        hint: 'Đặt tính thẳng cột và nhớ trả 1 sang hàng kế bên sau mỗi lần mượn.',
        explanation: `${a} - ${b} = ${ans}. Kiểm tra ngược: ${ans} + ${b} = ${a}.`,
        speechLang: 'vi-VN',
      });
    } else if (i === 4) {
      // Missing addend with carry
      const x = randInt(36, 78);
      const b = randInt(45, 89);
      const sum = x + b;
      questions.push({
        id: qid,
        type: 'input',
        prompt: `Tìm số thích hợp điền vào ô trống: □ + ${b} = ${sum}`,
        visual: `□  +  ${b}  =  ${sum}`,
        correctAnswer: String(x),
        hint: `Muốn tìm số hạng chưa biết, lấy tổng trừ đi số hạng đã biết: ${sum} - ${b}.`,
        explanation: `□ = ${sum} - ${b} = ${x}.`,
        speechLang: 'vi-VN',
      });
    } else {
      // 2-step expression with carry & borrow
      const a = randInt(46, 79);
      const b = randInt(35, 68);
      const c = randInt(27, 59);
      const ans = a + b - c;
      questions.push({
        id: qid,
        type: 'choice',
        prompt: `Tính giá trị biểu thức 2 bước: ${a} + ${b} - ${c} = ?`,
        visual: `${a} + ${b} − ${c} = ?`,
        options: makeNumericOptions(ans, 15),
        correctAnswer: String(ans),
        hint: `Tính từ trái sang phải: ${a} + ${b} = ${a + b}, sau đó trừ đi ${c}.`,
        explanation: `${a} + ${b} = ${a + b}; tiếp theo ${a + b} - ${c} = ${ans}.`,
        speechLang: 'vi-VN',
      });
    }
  }

  return {
    id: `carry-hard-${grade}-${stamp}`,
    subject: 'math',
    grade,
    level: 'advanced',
    order: 97,
    title: 'Cộng Trừ Có Nhớ · Mức Khó (Phạm vi 1.000 & Nâng cao)',
    subtitle: 'Thử thách cộng trừ có nhớ 2 lần, trừ có số 0 ở giữa, tìm ô trống và tính 2 bước',
    durationMinutes: 8,
    curriculumTag: 'Nâng cao Cộng Trừ Có Nhớ · Khó',
    keyPoints: [
      'Cẩn thận phép trừ có số 0 ở hàng chục (ví dụ 603 - 247): nhớ trả 1 ở cả hàng chục và hàng trăm.',
      'Với bài tìm ô trống □ + b = c, ta tính ngược lại □ = c - b.',
      'Thử lại kết quả phép trừ bằng cách lấy Hiệu + Số trừ = Số bị trừ.',
    ],
    questions,
    isDynamic: true,
    skipIntro: true,
  };
}
