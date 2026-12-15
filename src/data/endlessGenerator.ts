import { Grade, MatchPair, Question, SubjectId } from '../types';

export function getTierForStage(stageNumber: number): number {
  return Math.max(1, Math.floor((stageNumber - 1) / 15) + 1);
}

export function getEndlessRegionName(biomeIndex: number): string {
  const baseNames = [
    'Làng Khối Cỏ',
    'Hang Đá & Xưởng Gỗ',
    'Pháo Đài Kim Cương',
    'Rừng Rậm Khối Cỏ',
    'Hầm Mỏ Thạch Anh',
    'Đỉnh Pháo Đài Kim Cương',
    'Thung Lũng Ngọc Lục Bảo',
    'Lò Rèn Hắc Diện Thạch',
    'Thành Cổ Rồng Bim',
  ];
  if (biomeIndex < baseNames.length) return baseNames[biomeIndex];
  const cycle = ['Vùng Đất Khối Cỏ', 'Hầm Mỏ Sâu', 'Pháo Đài Bầu Trời'];
  const tier = Math.floor(biomeIndex / 3) + 1;
  return `${cycle[biomeIndex % 3]} · Mốc ${tier}`;
}

// Deterministic seeded PRNG (FNV-1a hash + Mulberry32)
function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string) {
  let a = hashSeed(seedStr) || 1;
  return {
    next(): number {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min: number, max: number): number {
      return Math.floor(this.next() * (max - min + 1)) + min;
    },
    pick<T>(items: readonly T[]): T {
      return items[Math.floor(this.next() * items.length)];
    },
    shuffle<T>(items: readonly T[]): T[] {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

function makeUniqueNumericOptions(
  rng: ReturnType<typeof createRng>,
  correct: number,
  spread: number,
  allowNegative = false
): string[] {
  const set = new Set<number>([correct]);
  let guard = 0;
  while (set.size < 4 && guard < 80) {
    guard++;
    const delta = rng.int(1, Math.max(2, spread)) * (rng.next() < 0.5 ? 1 : -1);
    const candidate = correct + delta;
    if (!allowNegative && candidate < 0) continue;
    set.add(candidate);
  }
  let step = 1;
  while (set.size < 4) {
    set.add(correct + step++);
  }
  return rng.shuffle(Array.from(set)).map(String);
}

// ============================================================
// 1. ENDLESS MATH GENERATOR (Grade 1-5 capped, Tier 2 -> 4+)
// ============================================================

function buildMathChoiceQuestion(
  rng: ReturnType<typeof createRng>,
  grade: Grade,
  tier: number,
  qid: string
): { question: Question; signature: string } {
  if (grade === 1) {
    // Grade 1 cap: addition/subtraction within 100 (no multiplication/division)
    if (tier === 2) {
      const isAdd = rng.next() < 0.55;
      if (isAdd) {
        const a = rng.int(6, 9);
        const b = rng.int(11 - a, 9);
        const ans = a + b;
        return {
          signature: `m1-add-${a}-${b}`,
          question: {
            id: qid,
            type: 'choice',
            prompt: `Tính cộng có nhớ: ${a} + ${b} = ?`,
            options: makeUniqueNumericOptions(rng, ans, 4),
            correctAnswer: String(ans),
            hint: `Tách ${b} để gộp với ${a} cho tròn 10 rồi cộng phần còn lại.`,
            explanation: `${a} + ${b} = ${ans}.`,
            speechLang: 'vi-VN',
          },
        };
      }
      const a = rng.int(11, 18);
      const b = rng.int(a - 9, 9);
      const ans = a - b;
      return {
        signature: `m1-sub-${a}-${b}`,
        question: {
          id: qid,
          type: 'choice',
          prompt: `Tính trừ có nhớ: ${a} - ${b} = ?`,
          options: makeUniqueNumericOptions(rng, ans, 4),
          correctAnswer: String(ans),
          hint: `Trừ để về 10 trước rồi trừ tiếp phần còn lại.`,
          explanation: `${a} - ${b} = ${ans}.`,
          speechLang: 'vi-VN',
        },
      };
    }
    // Tier 3+: Grade 1 within 100
    const isAdd = rng.next() < 0.5;
    if (isAdd) {
      const a = rng.int(22, 58);
      const b = rng.int(12, 99 - a);
      const ans = a + b;
      return {
        signature: `m1-t3-add-${a}-${b}`,
        question: {
          id: qid,
          type: 'choice',
          prompt: `Tính nhanh: ${a} + ${b} = ?`,
          verticalMath: { a, b, op: '+' },
          options: makeUniqueNumericOptions(rng, ans, 9),
          correctAnswer: String(ans),
          hint: 'Cộng hàng đơn vị trước rồi cộng hàng chục.',
          explanation: `${a} + ${b} = ${ans}.`,
          speechLang: 'vi-VN',
        },
      };
    }
    const a = rng.int(45, 98);
    const b = rng.int(12, a - 10);
    const ans = a - b;
    return {
      signature: `m1-t3-sub-${a}-${b}`,
      question: {
        id: qid,
        type: 'choice',
        prompt: `Tính nhanh: ${a} - ${b} = ?`,
        verticalMath: { a, b, op: '-' },
        options: makeUniqueNumericOptions(rng, ans, 9),
        correctAnswer: String(ans),
        hint: 'Trừ hàng đơn vị trước rồi trừ hàng chục.',
        explanation: `${a} - ${b} = ${ans}.`,
        speechLang: 'vi-VN',
      },
    };
  }

  if (grade === 2) {
    // Grade 2 cap: add/sub with carry up to 1000, mul/div tables 2 & 5
    const mode = rng.int(0, 2);
    if (mode === 0) {
      const factor = rng.next() < 0.5 ? 2 : 5;
      const n = rng.int(3, 9);
      const ans = factor * n;
      return {
        signature: `m2-mul-${factor}-${n}`,
        question: {
          id: qid,
          type: 'choice',
          prompt: `Tính theo bảng nhân ${factor}: ${factor} × ${n} = ?`,
          options: makeUniqueNumericOptions(rng, ans, 6),
          correctAnswer: String(ans),
          hint: `Nhẩm bảng nhân ${factor}: ${factor} nhân ${n}.`,
          explanation: `${factor} × ${n} = ${ans}.`,
          speechLang: 'vi-VN',
        },
      };
    }
    const maxVal = tier >= 3 ? 450 : 85;
    const a = rng.int(tier >= 3 ? 125 : 28, maxVal);
    const b = rng.int(tier >= 3 ? 58 : 16, tier >= 3 ? 290 : 49);
    if (mode === 1) {
      const ans = a + b;
      return {
        signature: `m2-add-${a}-${b}`,
        question: {
          id: qid,
          type: 'choice',
          prompt: `Đặt tính rồi tính: ${a} + ${b} = ?`,
          verticalMath: a < 100 && b < 100 ? { a, b, op: '+' } : undefined,
          options: makeUniqueNumericOptions(rng, ans, 12),
          correctAnswer: String(ans),
          hint: 'Cộng từ phải sang trái, nhớ 1 sang hàng kế tiếp nếu tổng từ 10 trở lên.',
          explanation: `${a} + ${b} = ${ans}.`,
          speechLang: 'vi-VN',
        },
      };
    }
    const big = Math.max(a, b) + 15;
    const small = Math.min(a, b);
    const ans = big - small;
    return {
      signature: `m2-sub-${big}-${small}`,
      question: {
        id: qid,
        type: 'choice',
        prompt: `Đặt tính rồi tính: ${big} - ${small} = ?`,
        verticalMath: big < 100 && small < 100 ? { a: big, b: small, op: '-' } : undefined,
        options: makeUniqueNumericOptions(rng, ans, 12),
        correctAnswer: String(ans),
        hint: 'Trừ từ phải sang trái, nhớ mượn 1 chục khi hàng đơn vị không đủ trừ.',
        explanation: `${big} - ${small} = ${ans}.`,
        speechLang: 'vi-VN',
      },
    };
  }

  if (grade === 3) {
    // Grade 3 cap: tables 2-9, 2-step expressions, add/sub up to 10000
    if (tier >= 3) {
      const a = rng.int(3, 9);
      const b = rng.int(4, 9);
      const c = rng.int(12, 35);
      const ans = a * b + c;
      return {
        signature: `m3-expr-${a}-${b}-${c}`,
        question: {
          id: qid,
          type: 'choice',
          prompt: `Tính giá trị biểu thức: ${a} × ${b} + ${c} = ?`,
          options: makeUniqueNumericOptions(rng, ans, 12),
          correctAnswer: String(ans),
          hint: 'Thực hiện phép nhân trước, phép cộng sau.',
          explanation: `${a} × ${b} + ${c} = ${a * b} + ${c} = ${ans}.`,
          speechLang: 'vi-VN',
        },
      };
    }
    const a = rng.int(3, 9);
    const b = rng.int(4, 9);
    const ans = a * b;
    return {
      signature: `m3-mul-${a}-${b}`,
      question: {
        id: qid,
        type: 'choice',
        prompt: `Tính nhẩm: ${a} × ${b} = ?`,
        options: makeUniqueNumericOptions(rng, ans, 9),
        correctAnswer: String(ans),
        hint: `Nhẩm bảng nhân ${a}.`,
        explanation: `${a} × ${b} = ${ans}.`,
        speechLang: 'vi-VN',
      },
    };
  }

  if (grade === 4) {
    // Grade 4: larger multiplication/division, expressions, averages
    const a = rng.int(12, 28 + Math.min(tier * 4, 20));
    const b = rng.int(4, 9);
    const c = rng.int(15, 60);
    const ans = a * b - c;
    return {
      signature: `m4-expr-${a}-${b}-${c}`,
      question: {
        id: qid,
        type: 'choice',
        prompt: `Tính giá trị biểu thức: ${a} × ${b} - ${c} = ?`,
        options: makeUniqueNumericOptions(rng, ans, 16),
        correctAnswer: String(ans),
        hint: 'Tính phép nhân trước rồi lấy tích trừ đi số còn lại.',
        explanation: `${a} × ${b} - ${c} = ${a * b} - ${c} = ${ans}.`,
        speechLang: 'vi-VN',
      },
    };
  }

  // Grade 5: percentage / speed-distance / mixed expressions
  const pct = rng.pick([10, 20, 25, 50]);
  const base = rng.int(4, 18 + Math.min(tier * 2, 12)) * 20;
  const ans = (base * pct) / 100;
  return {
    signature: `m5-pct-${pct}-${base}`,
    question: {
      id: qid,
      type: 'choice',
      prompt: `Tìm ${pct}% của ${base}:`,
      options: makeUniqueNumericOptions(rng, ans, 20),
      correctAnswer: String(ans),
      hint: `Lấy ${base} × ${pct} rồi chia cho 100.`,
      explanation: `${pct}% của ${base} là ${base} × ${pct} ÷ 100 = ${ans}.`,
      speechLang: 'vi-VN',
    },
  };
}

function buildMathInputQuestion(
  rng: ReturnType<typeof createRng>,
  grade: Grade,
  tier: number,
  qid: string
): { question: Question; signature: string } {
  if (grade === 1) {
    const ans = rng.int(4, tier >= 3 ? 19 : 9);
    const b = rng.int(3, 9);
    const sum = ans + b;
    return {
      signature: `m1-in-${ans}-${b}`,
      question: {
        id: qid,
        type: 'input',
        prompt: `Điền số còn thiếu: ... + ${b} = ${sum}`,
        correctAnswer: String(ans),
        hint: `Lấy ${sum} - ${b} để tìm số còn thiếu.`,
        explanation: `${ans} + ${b} = ${sum}.`,
        speechLang: 'vi-VN',
      },
    };
  }
  if (grade === 2) {
    const x = rng.int(18, 55 + Math.min(tier * 5, 25));
    const b = rng.int(14, 38);
    const sum = x + b;
    return {
      signature: `m2-in-${x}-${b}`,
      question: {
        id: qid,
        type: 'input',
        prompt: `Tìm số còn thiếu: ... + ${b} = ${sum}`,
        correctAnswer: String(x),
        hint: `Muốn tìm số hạng chưa biết, ta lấy tổng trừ đi số hạng đã biết: ${sum} - ${b}.`,
        explanation: `${sum} - ${b} = ${x}.`,
        speechLang: 'vi-VN',
      },
    };
  }
  if (grade === 3) {
    const x = rng.int(15, 65 + Math.min(tier * 8, 30));
    const b = rng.int(12, 39);
    const diff = x - b;
    return {
      signature: `m3-in-x-${x}-${b}`,
      question: {
        id: qid,
        type: 'input',
        prompt: `Tìm x biết: x - ${b} = ${diff}`,
        correctAnswer: String(x),
        hint: `Muốn tìm số bị trừ x, ta lấy hiệu cộng với số trừ: ${diff} + ${b}.`,
        explanation: `x = ${diff} + ${b} = ${x}.`,
        speechLang: 'vi-VN',
      },
    };
  }
  if (grade === 4) {
    const k = rng.int(4, 9);
    const x = rng.int(12, 36 + Math.min(tier * 4, 20));
    const prod = k * x;
    return {
      signature: `m4-in-x-${k}-${x}`,
      question: {
        id: qid,
        type: 'input',
        prompt: `Tìm x biết: x × ${k} = ${prod}`,
        correctAnswer: String(x),
        hint: `Muốn tìm thừa số chưa biết, ta lấy tích chia cho thừa số đã biết: ${prod} ÷ ${k}.`,
        explanation: `x = ${prod} ÷ ${k} = ${x}.`,
        speechLang: 'vi-VN',
      },
    };
  }
  // Grade 5: speed * time = distance
  const v = rng.int(30, 65);
  const t = rng.int(2, 5);
  const s = v * t;
  return {
    signature: `m5-in-s-${v}-${t}`,
    question: {
      id: qid,
      type: 'input',
      prompt: `Một ô tô đi với vận tốc ${v} km/giờ trong ${t} giờ. Quãng đường đi được là ... km.`,
      correctAnswer: String(s),
      hint: `Quãng đường = Vận tốc × Thời gian (${v} × ${t}).`,
      explanation: `${v} × ${t} = ${s} km.`,
      speechLang: 'vi-VN',
    },
  };
}

function buildMathMatchQuestion(
  rng: ReturnType<typeof createRng>,
  grade: Grade,
  tier: number,
  qid: string
): { question: Question; signature: string } {
  const pairs: MatchPair[] = [];
  const usedAns = new Set<number>();
  let guard = 0;
  while (pairs.length < 3 && guard < 60) {
    guard++;
    let expr = '';
    let ans = 0;
    if (grade === 1) {
      const a = rng.int(5, tier >= 3 ? 25 : 12);
      const b = rng.int(3, 9);
      if (pairs.length % 2 === 0) {
        expr = `${a} + ${b}`;
        ans = a + b;
      } else {
        const big = a + b;
        expr = `${big} - ${b}`;
        ans = a;
      }
    } else if (grade === 2) {
      const a = rng.int(18, 60);
      const b = rng.int(11, 29);
      expr = pairs.length % 2 === 0 ? `${a} + ${b}` : `${a + 20} - ${b}`;
      ans = pairs.length % 2 === 0 ? a + b : a + 20 - b;
    } else {
      const a = rng.int(3, 9);
      const b = rng.int(4, 9 + grade);
      expr = `${a} × ${b}`;
      ans = a * b;
    }
    if (usedAns.has(ans)) continue;
    usedAns.add(ans);
    pairs.push({ left: expr, right: String(ans) });
  }
  return {
    signature: `m-match-${pairs.map((p) => p.left).join('|')}`,
    question: {
      id: qid,
      type: 'match',
      prompt: 'Ghép mỗi phép tính với kết quả đúng:',
      pairs,
      correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(';'),
      hint: 'Tính từng phép tính một rồi nối với kết quả tương ứng.',
      explanation: pairs.map((p) => `${p.left} = ${p.right}`).join(', '),
      speechLang: 'vi-VN',
    },
  };
}

function buildMathOrderQuestion(
  rng: ReturnType<typeof createRng>,
  grade: Grade,
  tier: number,
  qid: string
): { question: Question; signature: string } {
  const maxNum = grade === 1 ? (tier >= 3 ? 95 : 40) : grade === 2 ? 250 : 900;
  const nums = new Set<number>();
  while (nums.size < 4) {
    nums.add(rng.int(5, maxNum));
  }
  const sorted = Array.from(nums).sort((a, b) => a - b).map(String);
  let shuffled = rng.shuffle(sorted);
  if (shuffled.join(' ') === sorted.join(' ')) {
    shuffled = [...sorted.slice(1), sorted[0]];
  }
  return {
    signature: `m-order-${sorted.join('-')}`,
    question: {
      id: qid,
      type: 'order',
      prompt: 'Xếp các số sau theo thứ tự từ bé đến lớn:',
      orderTokens: shuffled,
      correctAnswer: sorted.join(' '),
      hint: 'Tìm số nhỏ nhất đặt đầu tiên, rồi tăng dần.',
      explanation: `Thứ tự đúng: ${sorted.join(' < ')}.`,
      speechLang: 'vi-VN',
    },
  };
}

function buildMathWordQuestion(
  rng: ReturnType<typeof createRng>,
  grade: Grade,
  tier: number,
  qid: string
): { question: Question; signature: string } {
  if (grade === 1) {
    const a = rng.int(7, 14);
    const b = rng.int(4, 9);
    const ans = a + b;
    return {
      signature: `m1-word-${a}-${b}`,
      question: {
        id: qid,
        type: 'choice',
        prompt: `Bim có ${a} khối cỏ, Bim đào thêm ${b} khối cỏ nữa. Hỏi Bim có tất cả bao nhiêu khối cỏ?`,
        options: makeUniqueNumericOptions(rng, ans, 4),
        correctAnswer: String(ans),
        hint: `Có thêm thì làm phép cộng: ${a} + ${b}.`,
        explanation: `${a} + ${b} = ${ans} khối cỏ.`,
        speechLang: 'vi-VN',
      },
    };
  }
  if (grade === 2) {
    const a = rng.int(24, 52);
    const b = rng.int(12, 23);
    const ans = a - b;
    return {
      signature: `m2-word-${a}-${b}`,
      question: {
        id: qid,
        type: 'choice',
        prompt: `Rương kho báu có ${a} viên ngọc, Bim dùng ${b} viên để xây cầu. Hỏi trong rương còn lại bao nhiêu viên ngọc?`,
        options: makeUniqueNumericOptions(rng, ans, 8),
        correctAnswer: String(ans),
        hint: `Dùng đi thì làm phép trừ: ${a} - ${b}.`,
        explanation: `${a} - ${b} = ${ans} viên ngọc.`,
        speechLang: 'vi-VN',
      },
    };
  }
  // Grade 3-5: 2-step word problem
  const boxes = rng.int(3, 6 + Math.min(tier, 3));
  const perBox = rng.int(4, 8 + grade);
  const extra = rng.int(5, 18);
  const ans = boxes * perBox + extra;
  return {
    signature: `m${grade}-word2-${boxes}-${perBox}-${extra}`,
    question: {
      id: qid,
      type: 'choice',
      prompt: `Mỗi rương có ${perBox} khối gỗ. Bim mở ${boxes} rương và nhặt thêm ${extra} khối gỗ ngoài đường. Hỏi Bim có tất cả bao nhiêu khối gỗ?`,
      options: makeUniqueNumericOptions(rng, ans, 12),
      correctAnswer: String(ans),
      hint: `Bước 1 tính ${boxes} × ${perBox}, bước 2 cộng thêm ${extra}.`,
      explanation: `${boxes} × ${perBox} + ${extra} = ${boxes * perBox} + ${extra} = ${ans} khối gỗ.`,
      speechLang: 'vi-VN',
    },
  };
}

export function generateEndlessMathQuestions(
  grade: Grade,
  stageNumber: number,
  count = 5
): Question[] {
  const tier = getTierForStage(stageNumber);
  const rng = createRng(`math-g${grade}-s${stageNumber}`);
  const used = new Set<string>();
  const builders = [
    buildMathChoiceQuestion,
    buildMathInputQuestion,
    buildMathMatchQuestion,
    buildMathOrderQuestion,
    buildMathWordQuestion,
  ];
  const out: Question[] = [];
  for (let i = 0; i < count; i++) {
    const builder = builders[i % builders.length];
    let picked = builder(rng, grade, tier, `endless-m-g${grade}-s${stageNumber}-q${i + 1}`);
    let guard = 0;
    while (used.has(picked.signature) && guard < 15) {
      guard++;
      picked = builder(rng, grade, tier, `endless-m-g${grade}-s${stageNumber}-q${i + 1}`);
    }
    used.add(picked.signature);
    out.push(picked.question);
  }
  return out;
}

// ============================================================
// 2. ENDLESS VIETNAMESE GENERATOR (Grade 1-5, Tier 2 -> 4+)
// ============================================================

interface VnChoiceItem {
  minGrade: Grade;
  minTier: number;
  prompt: string;
  options: [string, string, string, string];
  answer: string;
  hint: string;
  explanation: string;
}

const VN_CHOICE_BANK: VnChoiceItem[] = [
  { minGrade: 1, minTier: 1, prompt: 'Chọn từ viết đúng chính tả:', options: ['con cá', 'kon cá', 'con ká', 'kon ká'], answer: 'con cá', hint: 'Âm /k/ đi với a viết là c.', explanation: 'Trước a, o, ô, ơ, u, ư ta viết chữ c: con cá.' },
  { minGrade: 1, minTier: 1, prompt: 'Chọn từ viết đúng chính tả:', options: ['cái ghế', 'cái gế', 'kái ghế', 'kái gế'], answer: 'cái ghế', hint: 'Trước e, ê, i ta viết gh.', explanation: 'Chữ gh luôn đứng trước e, ê, i: cái ghế.' },
  { minGrade: 1, minTier: 1, prompt: 'Từ nào trái nghĩa với "cao"?', options: ['thấp', 'dài', 'lớn', 'nhanh'], answer: 'thấp', hint: 'Ngược lại với cao là gì?', explanation: 'Cao trái nghĩa với thấp.' },
  { minGrade: 1, minTier: 2, prompt: 'Chọn từ viết đúng chính tả:', options: ['nghiêng ngả', 'ngiêng ngả', 'nghiêng nghả', 'ngiêng nghả'], answer: 'nghiêng ngả', hint: 'Trước i viết ngh, trước a viết ng.', explanation: 'Đúng chính tả là nghiêng ngả.' },
  { minGrade: 1, minTier: 2, prompt: 'Từ nào trái nghĩa với "sạch sẽ"?', options: ['bẩn thỉu', 'gọn gàng', 'thơm tho', 'sáng sủa'], answer: 'bẩn thỉu', hint: 'Tìm từ có nghĩa ngược lại với sạch sẽ.', explanation: 'Sạch sẽ trái nghĩa với bẩn thỉu.' },
  { minGrade: 2, minTier: 2, prompt: 'Chọn từ viết đúng chính tả:', options: ['xinh xắn', 'sinh xắn', 'xinh sắn', 'sinh sắn'], answer: 'xinh xắn', hint: 'Cả hai tiếng đều bắt đầu bằng âm x.', explanation: 'Từ láy đúng chính tả là xinh xắn.' },
  { minGrade: 2, minTier: 2, prompt: 'Từ nào chỉ hoạt động?', options: ['chạy nhảy', 'bông hoa', 'xanh biếc', 'cái bàn'], answer: 'chạy nhảy', hint: 'Tìm từ chỉ việc con người hoặc con vật làm.', explanation: 'Chạy nhảy là từ chỉ hoạt động.' },
  { minGrade: 2, minTier: 3, prompt: 'Trong câu "Chú mèo đang ngủ", từ nào chỉ trạng thái?', options: ['ngủ', 'chú', 'mèo', 'đang'], answer: 'ngủ', hint: 'Chú mèo đang làm gì?', explanation: 'Ngủ là từ chỉ trạng thái của chú mèo.' },
  { minGrade: 3, minTier: 2, prompt: 'Từ nào đồng nghĩa với "chăm chỉ"?', options: ['siêng năng', 'lười biếng', 'vội vàng', 'ồn ào'], answer: 'siêng năng', hint: 'Tìm từ có nghĩa giống chăm chỉ.', explanation: 'Chăm chỉ đồng nghĩa với siêng năng.' },
  { minGrade: 3, minTier: 3, prompt: 'Câu "Mặt trời như hòn lửa đỏ rực" dùng biện pháp nghệ thuật gì?', options: ['So sánh', 'Đặt câu hỏi', 'Liệt kê', 'Cảm thán'], answer: 'So sánh', hint: 'Chú ý từ "như" nối hai sự vật.', explanation: 'Từ "như" dùng để so sánh mặt trời với hòn lửa.' },
  { minGrade: 4, minTier: 2, prompt: 'Từ nào sau đây là tính từ?', options: ['dũng cảm', 'ngôi trường', 'bơi lội', 'quyển vở'], answer: 'dũng cảm', hint: 'Tính từ chỉ đặc điểm, tính chất.', explanation: 'Dũng cảm là tính từ chỉ phẩm chất.' },
  { minGrade: 4, minTier: 3, prompt: 'Chủ ngữ trong câu "Đàn chim én bay rợp bầu trời" là:', options: ['Đàn chim én', 'bay rợp', 'bầu trời', 'bay rợp bầu trời'], answer: 'Đàn chim én', hint: 'Đặt câu hỏi: Con gì bay rợp bầu trời?', explanation: 'Chủ ngữ là Đàn chim én.' },
  { minGrade: 5, minTier: 2, prompt: 'Cặp quan hệ từ "Vì ... nên ..." biểu thị quan hệ gì?', options: ['Nguyên nhân – Kết quả', 'Tương phản', 'Giả thiết – Kết quả', 'Tăng tiến'], answer: 'Nguyên nhân – Kết quả', hint: '"Vì" nêu lý do, "nên" nêu kết quả.', explanation: 'Vì ... nên ... biểu thị quan hệ nguyên nhân – kết quả.' },
  { minGrade: 5, minTier: 3, prompt: 'Thành ngữ nào khuyên chúng ta phải biết ơn người giúp đỡ mình?', options: ['Uống nước nhớ nguồn', 'Đi một ngày đàng', 'Nước đến chân mới nhảy', 'Đứng núi này trông núi nọ'], answer: 'Uống nước nhớ nguồn', hint: 'Nhớ tới cội nguồn của dòng nước.', explanation: 'Uống nước nhớ nguồn nhắc ta luôn biết ơn.' },
];

const VN_INPUT_BANK: { minGrade: Grade; prompt: string; answer: string; hint: string; explanation: string }[] = [
  { minGrade: 1, prompt: 'Điền c hoặc k vào chỗ trống: ...on kiến chăm chỉ.', answer: 'c', hint: 'Đứng trước o viết chữ c.', explanation: 'Viết đúng là con kiến.' },
  { minGrade: 1, prompt: 'Điền g hoặc gh vào chỗ trống: ...i nhớ bài học.', answer: 'gh', hint: 'Đứng trước i viết gh.', explanation: 'Viết đúng là ghi nhớ.' },
  { minGrade: 1, prompt: 'Điền từ trái nghĩa với "nóng": Nước đá rất ...', answer: 'lạnh', hint: 'Ngược với nóng là gì?', explanation: 'Nóng trái nghĩa với lạnh.' },
  { minGrade: 2, prompt: 'Điền từ trái nghĩa với "sáng": Ban đêm trời rất ...', answer: 'tối', hint: 'Ngược với sáng là gì?', explanation: 'Sáng trái nghĩa với tối.' },
  { minGrade: 2, prompt: 'Điền s hoặc x vào chỗ trống: Dòng ...ông xanh biếc.', answer: 's', hint: 'Dòng sông viết bằng chữ s.', explanation: 'Viết đúng là dòng sông.' },
  { minGrade: 3, prompt: 'Điền từ còn thiếu vào thành ngữ: Học một biết ...', answer: 'mười', hint: 'Số đứng sau số 9.', explanation: 'Thành ngữ: Học một biết mười.' },
  { minGrade: 4, prompt: 'Điền từ còn thiếu vào tục ngữ: Có công mài sắt, có ngày nên ...', answer: 'kim', hint: 'Vật nhỏ dùng để khâu áo.', explanation: 'Có công mài sắt, có ngày nên kim.' },
  { minGrade: 5, prompt: 'Điền từ còn thiếu vào thành ngữ: Ăn quả nhớ kẻ trồng ...', answer: 'cây', hint: 'Quả mọc trên cái gì?', explanation: 'Ăn quả nhớ kẻ trồng cây.' },
];

const VN_ANTONYM_PAIRS: MatchPair[] = [
  { left: 'cao', right: 'thấp' },
  { left: 'nhanh', right: 'chậm' },
  { left: 'sáng', right: 'tối' },
  { left: 'nóng', right: 'lạnh' },
  { left: 'vui', right: 'buồn' },
  { left: 'dài', right: 'ngắn' },
  { left: 'chăm chỉ', right: 'lười biếng' },
  { left: 'dũng cảm', right: 'nhút nhát' },
  { left: 'đoàn kết', right: 'chia rẽ' },
  { left: 'khiêm tốn', right: 'kiêu căng' },
];

const VN_SENTENCES_BY_GRADE: Record<Grade, string[]> = {
  1: ['Chim hót trên cành.', 'Bé đi học sớm.', 'Mèo con rất ngoan.', 'Hoa nở trong vườn.'],
  2: ['Đàn cá bơi dưới suối.', 'Bạn nhỏ chăm chỉ đọc sách.', 'Mặt trời tỏa nắng ấm áp.', 'Gió thổi mát rượi sân trường.'],
  3: ['Bình minh nhuộm hồng cả khu rừng.', 'Các bạn học sinh hào hứng trồng cây.', 'Dòng sông quê em uốn lượn hiền hòa.', 'Tiếng trống trường vang lên rộn rã.'],
  4: ['Sau cơn mưa, con đường làng sáng bóng.', 'Những cánh diều chao liệng trên bầu trời.', 'Mùa thu mang theo hương cốm thơm ngát.', 'Bác nông dân cần mẫn làm việc ngoài đồng.'],
  5: ['Vì chăm chỉ ôn bài nên Lan đạt điểm cao.', 'Dù trời mưa to, các bạn vẫn đến lớp đúng giờ.', 'Tiếng chim hót líu lo đánh thức cả khu vườn.', 'Quê hương em đẹp như một bức tranh thủy mặc.'],
};

export function generateEndlessVietnameseQuestions(
  grade: Grade,
  stageNumber: number,
  count = 5
): Question[] {
  const tier = getTierForStage(stageNumber);
  const rng = createRng(`vn-g${grade}-s${stageNumber}`);
  const eligibleChoices = VN_CHOICE_BANK.filter((item) => item.minGrade <= grade);
  const eligibleInputs = VN_INPUT_BANK.filter((item) => item.minGrade <= grade);
  const sentencePool = VN_SENTENCES_BY_GRADE[grade];

  const out: Question[] = [];
  const usedPrompts = new Set<string>();

  for (let i = 0; i < count; i++) {
    const qid = `endless-vn-g${grade}-s${stageNumber}-q${i + 1}`;
    const slot = i % 5;
    if (slot === 0 || slot === 4) {
      const pool = eligibleChoices.filter((c) => !usedPrompts.has(c.prompt));
      const picked = rng.pick(pool.length ? pool : eligibleChoices);
      usedPrompts.add(picked.prompt);
      out.push({
        id: qid,
        type: 'choice',
        prompt: `${picked.prompt}${tier >= 3 ? '' : ''}`,
        options: rng.shuffle(picked.options),
        correctAnswer: picked.answer,
        hint: picked.hint,
        explanation: picked.explanation,
        speechLang: 'vi-VN',
      });
    } else if (slot === 1) {
      const pool = eligibleInputs.filter((c) => !usedPrompts.has(c.prompt));
      const picked = rng.pick(pool.length ? pool : eligibleInputs);
      usedPrompts.add(picked.prompt);
      out.push({
        id: qid,
        type: 'input',
        prompt: picked.prompt,
        correctAnswer: picked.answer,
        hint: picked.hint,
        explanation: picked.explanation,
        speechLang: 'vi-VN',
      });
    } else if (slot === 2) {
      const pairs = rng.shuffle(VN_ANTONYM_PAIRS).slice(0, 3);
      out.push({
        id: qid,
        type: 'match',
        prompt: 'Ghép mỗi từ với từ trái nghĩa tương ứng:',
        pairs,
        correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(';'),
        hint: 'Tìm cặp từ có nghĩa ngược nhau.',
        explanation: pairs.map((p) => `${p.left} ↔ ${p.right}`).join(', '),
        speechLang: 'vi-VN',
      });
    } else {
      const sentence = rng.pick(sentencePool);
      const tokens = sentence.split(' ');
      let shuffled = rng.shuffle(tokens);
      if (shuffled.join(' ') === sentence) {
        shuffled = [...tokens.slice(1), tokens[0]];
      }
      out.push({
        id: qid,
        type: 'order',
        prompt: 'Xếp các từ sau thành câu Tiếng Việt đúng:',
        orderTokens: shuffled,
        correctAnswer: sentence,
        hint: 'Tìm từ viết hoa đầu câu và từ có dấu chấm ở cuối câu.',
        explanation: sentence,
        speechLang: 'vi-VN',
      });
    }
  }
  return out;
}

// ============================================================
// 3. ENDLESS ENGLISH GENERATOR (Grade 1-5, Tier 2 -> 4+)
// ============================================================

interface EnChoiceItem {
  minGrade: Grade;
  minTier: number;
  prompt: string;
  options: [string, string, string, string];
  answer: string;
  hint: string;
  explanation: string;
}

const EN_CHOICE_BANK: EnChoiceItem[] = [
  // Tier 1-2 (Foundational)
  { minGrade: 1, minTier: 1, prompt: 'What color is the sky on a sunny day?', options: ['blue', 'red', 'black', 'brown'], answer: 'blue', hint: 'Bầu trời có màu xanh da trời.', explanation: 'Blue means xanh da trời.' },
  { minGrade: 1, minTier: 1, prompt: 'Choose the right word: This is ___ apple.', options: ['an', 'a', 'are', 'is'], answer: 'an', hint: 'Dùng "an" trước từ bắt đầu bằng nguyên âm a, e, i, o, u.', explanation: 'An apple.' },
  { minGrade: 1, minTier: 1, prompt: 'Which animal says "meow"?', options: ['cat', 'dog', 'bird', 'fish'], answer: 'cat', hint: 'Con mèo trong tiếng Anh là gì?', explanation: 'Cat = con mèo.' },
  { minGrade: 1, minTier: 2, prompt: 'What number comes after six?', options: ['seven', 'five', 'eight', 'four'], answer: 'seven', hint: 'Đếm: five, six, ...', explanation: 'Seven comes after six.' },
  { minGrade: 1, minTier: 2, prompt: 'Which fruit is yellow?', options: ['banana', 'grape', 'cherry', 'plum'], answer: 'banana', hint: 'Quả chuối có màu vàng.', explanation: 'Banana = quả chuối.' },
  { minGrade: 1, minTier: 2, prompt: 'Which animal can fly in the sky?', options: ['bird', 'fish', 'pig', 'cow'], answer: 'bird', hint: 'Con chim biết bay.', explanation: 'Bird = con chim.' },
  { minGrade: 2, minTier: 2, prompt: 'Complete the sentence: I ___ a student.', options: ['am', 'is', 'are', 'be'], answer: 'am', hint: 'Chủ ngữ "I" luôn đi với "am".', explanation: 'I am a student.' },
  { minGrade: 2, minTier: 2, prompt: 'Complete the sentence: She ___ my friend.', options: ['is', 'am', 'are', 'have'], answer: 'is', hint: 'Chủ ngữ "She" đi với "is".', explanation: 'She is my friend.' },
  { minGrade: 2, minTier: 2, prompt: 'Plural form of "book" is:', options: ['books', 'bookes', 'book', 'booking'], answer: 'books', hint: 'Thêm s vào sau danh từ số nhiều thông thường.', explanation: 'One book -> two books.' },

  // Tier 3 (Grammar & Prepositions)
  { minGrade: 3, minTier: 3, prompt: 'Choose the correct verb: They ___ football after school.', options: ['play', 'plays', 'playing', 'is play'], answer: 'play', hint: 'Chủ ngữ "They" dùng động từ nguyên mẫu ở hiện tại đơn.', explanation: 'They play football after school.' },
  { minGrade: 3, minTier: 3, prompt: 'What is the opposite of "big"?', options: ['small', 'tall', 'fast', 'new'], answer: 'small', hint: 'Trái nghĩa với to lớn (big) là nhỏ bé.', explanation: 'Big ↔ small.' },
  { minGrade: 3, minTier: 3, prompt: 'Choose the right preposition: My birthday is ___ May.', options: ['in', 'on', 'at', 'under'], answer: 'in', hint: 'Trước tháng (May) dùng giới từ "in".', explanation: 'In May (trong tháng 5).' },
  { minGrade: 3, minTier: 3, prompt: 'Choose the right preposition: We go to school ___ Monday.', options: ['on', 'in', 'at', 'by'], answer: 'on', hint: 'Trước thứ trong tuần dùng giới từ "on".', explanation: 'On Monday (vào thứ Hai).' },
  { minGrade: 4, minTier: 3, prompt: 'Complete (Present Continuous): She is ___ a book right now.', options: ['reading', 'read', 'reads', 'red'], answer: 'reading', hint: 'Thì hiện tại tiếp diễn dùng is + V-ing.', explanation: 'She is reading a book right now.' },
  { minGrade: 4, minTier: 3, prompt: 'Choose the right question word: ___ do you live?', options: ['Where', 'What', 'Who', 'When'], answer: 'Where', hint: 'Hỏi về nơi chốn dùng Where.', explanation: 'Where do you live?' },

  // Tier 4+ (Advanced Grammar, Comparatives/Superlatives, Prepositions, Short Reading)
  { minGrade: 4, minTier: 4, prompt: 'Choose the right preposition: Our class starts ___ 7:30 a.m.', options: ['at', 'in', 'on', 'to'], answer: 'at', hint: 'Trước giờ cụ thể (7:30) dùng giới từ "at".', explanation: 'At 7:30 a.m.' },
  { minGrade: 4, minTier: 4, prompt: 'Complete (Present Continuous): Look! The boys ___ in the river.', options: ['are swimming', 'is swimming', 'swim', 'swims'], answer: 'are swimming', hint: 'Chủ ngữ số nhiều "The boys" + "Look!" dùng are + V-ing.', explanation: 'The boys are swimming in the river.' },
  { minGrade: 4, minTier: 4, prompt: 'Choose the comparative: A cheetah is ___ than a horse.', options: ['faster', 'fast', 'fastest', 'more fast'], answer: 'faster', hint: 'So sánh hơn của tính từ ngắn "fast" thêm -er.', explanation: 'Faster than = nhanh hơn.' },
  { minGrade: 4, minTier: 4, prompt: 'Read: "Nam wakes up at 6 a.m. and rides his bike to school." How does Nam go to school?', options: ['By bike', 'By bus', 'On foot', 'By car'], answer: 'By bike', hint: 'Chú ý cụm "rides his bike to school".', explanation: 'Nam goes to school by bike.' },
  { minGrade: 4, minTier: 4, prompt: 'Read: "Lan loves painting pictures, but her brother prefers playing chess." What does Lan love?', options: ['Painting pictures', 'Playing chess', 'Cooking dinner', 'Swimming'], answer: 'Painting pictures', hint: 'Đọc vế đầu về Lan: "Lan loves painting pictures".', explanation: 'Lan loves painting pictures.' },
  { minGrade: 5, minTier: 4, prompt: 'Complete (Past Simple): We ___ the science museum yesterday.', options: ['visited', 'visit', 'visiting', 'visits'], answer: 'visited', hint: '"Yesterday" là dấu hiệu thì quá khứ đơn.', explanation: 'We visited the science museum yesterday.' },
  { minGrade: 5, minTier: 4, prompt: 'Choose the superlative: Mount Everest is the ___ mountain in the world.', options: ['highest', 'high', 'higher', 'most high'], answer: 'highest', hint: 'So sánh nhất của tính từ ngắn "high" là "the highest".', explanation: 'The highest mountain = ngọn núi cao nhất.' },
  { minGrade: 5, minTier: 4, prompt: 'Choose the comparative: This adventure story is ___ than that comic book.', options: ['more interesting', 'interestinger', 'most interesting', 'interesting'], answer: 'more interesting', hint: 'Tính từ dài "interesting" dùng "more + adj + than".', explanation: 'More interesting than = thú vị hơn.' },
  { minGrade: 5, minTier: 4, prompt: 'Read: "Yesterday it rained heavily, so Minh stayed at home and built a model castle." Why did Minh stay at home?', options: ['Because it rained heavily', 'Because he was sick', 'Because it was Sunday', 'Because he went to the zoo'], answer: 'Because it rained heavily', hint: 'Tìm nguyên nhân ở đầu câu: "it rained heavily, so...".', explanation: 'Minh stayed at home because it rained heavily.' },
  { minGrade: 5, minTier: 4, prompt: 'Complete (Past Simple): Last night, Mai ___ a delicious cake with her mom.', options: ['made', 'make', 'makes', 'making'], answer: 'made', hint: '"Last night" dùng quá khứ đơn; quá khứ của "make" là "made".', explanation: 'Mai made a delicious cake last night.' },
];

const EN_INPUT_BANK: { minGrade: Grade; minTier: number; prompt: string; answer: string; hint: string; explanation: string }[] = [
  { minGrade: 1, minTier: 1, prompt: 'Type the English word for "quả táo":', answer: 'apple', hint: 'Bắt đầu bằng chữ a (5 chữ cái).', explanation: 'apple = quả táo.' },
  { minGrade: 1, minTier: 1, prompt: 'Type the English word for "con chó":', answer: 'dog', hint: '3 chữ cái, bắt đầu bằng d.', explanation: 'dog = con chó.' },
  { minGrade: 1, minTier: 2, prompt: 'Type the English word for "mặt trời":', answer: 'sun', hint: '3 chữ cái, bắt đầu bằng s.', explanation: 'sun = mặt trời.' },
  { minGrade: 1, minTier: 2, prompt: 'Type the English word for "con mèo":', answer: 'cat', hint: '3 chữ cái, bắt đầu bằng c.', explanation: 'cat = con mèo.' },
  { minGrade: 2, minTier: 2, prompt: 'Fill in the blank (am/is/are): They ___ happy.', answer: 'are', hint: 'Chủ ngữ số nhiều "They" đi với are.', explanation: 'They are happy.' },
  { minGrade: 2, minTier: 2, prompt: 'Type the English word for "quyển sách":', answer: 'book', hint: '4 chữ cái, bắt đầu bằng b.', explanation: 'book = quyển sách.' },
  { minGrade: 3, minTier: 3, prompt: 'Fill in the blank: He ___ to school every day. (go/goes)', answer: 'goes', hint: 'Chủ ngữ "He" thêm es vào động từ go.', explanation: 'He goes to school every day.' },
  { minGrade: 3, minTier: 3, prompt: 'Fill in the preposition (in/on/at): We have English ___ Friday.', answer: 'on', hint: 'Trước thứ trong tuần dùng "on".', explanation: 'On Friday.' },
  { minGrade: 4, minTier: 3, prompt: 'Fill in the blank: My sister is ___ English now. (study -> V-ing)', answer: 'studying', hint: 'Thêm ing vào sau study.', explanation: 'is studying.' },
  { minGrade: 4, minTier: 4, prompt: 'Fill in the comparative of "tall": Nam is ___ than Minh.', answer: 'taller', hint: 'Thêm -er vào sau tính từ ngắn "tall".', explanation: 'taller than = cao hơn.' },
  { minGrade: 4, minTier: 4, prompt: 'Fill in the preposition (in/on/at): The train arrives ___ 8 o\'clock.', answer: 'at', hint: 'Trước giờ cụ thể dùng "at".', explanation: 'at 8 o\'clock.' },
  { minGrade: 4, minTier: 4, prompt: 'Type the English word for "thư viện":', answer: 'library', hint: 'Bắt đầu bằng chữ l (7 chữ cái).', explanation: 'library = thư viện.' },
  { minGrade: 5, minTier: 4, prompt: 'Fill in the blank (past tense of "go"): Yesterday I ___ to the park.', answer: 'went', hint: 'Quá khứ bất quy tắc của go là went.', explanation: 'Yesterday I went to the park.' },
  { minGrade: 5, minTier: 4, prompt: 'Fill in the blank (past tense of "eat"): Last night we ___ noodles.', answer: 'ate', hint: 'Quá khứ bất quy tắc của eat là ate (3 chữ cái).', explanation: 'Last night we ate noodles.' },
  { minGrade: 5, minTier: 4, prompt: 'Fill in the superlative of "big": The blue whale is the ___ animal.', answer: 'biggest', hint: 'Gấp đôi chữ g rồi thêm -est.', explanation: 'the biggest = lớn nhất.' },
];

const EN_VOCAB_PAIRS_BASIC: MatchPair[] = [
  { left: 'apple', right: 'quả táo' },
  { left: 'bird', right: 'con chim' },
  { left: 'school', right: 'trường học' },
  { left: 'water', right: 'nước' },
  { left: 'friend', right: 'người bạn' },
  { left: 'happy', right: 'vui vẻ' },
  { left: 'sun', right: 'mặt trời' },
  { left: 'tree', right: 'cái cây' },
  { left: 'book', right: 'quyển sách' },
  { left: 'family', right: 'gia đình' },
];

const EN_VOCAB_PAIRS_ADVANCED: MatchPair[] = [
  { left: 'adventure', right: 'cuộc phiêu lưu' },
  { left: 'library', right: 'thư viện' },
  { left: 'scientist', right: 'nhà khoa học' },
  { left: 'mountain', right: 'ngọn núi' },
  { left: 'weather', right: 'thời tiết' },
  { left: 'celebrate', right: 'ăn mừng / kỷ niệm' },
  { left: 'delicious', right: 'ngon miệng' },
  { left: 'environment', right: 'môi trường' },
  { left: 'dictionary', right: 'từ điển' },
  { left: 'museum', right: 'viện bảo tàng' },
  { left: 'journey', right: 'hành trình' },
  { left: 'dangerous', right: 'nguy hiểm' },
];

const EN_SENTENCES_BY_GRADE: Record<Grade, string[]> = {
  1: ['I like apples.', 'It is a cat.', 'The sun is yellow.', 'I have two books.'],
  2: ['My cat is small.', 'We are good friends.', 'She has a red bag.', 'He can swim fast.'],
  3: ['We play football after school.', 'My brother likes reading comic books.', 'There are five birds on the tree.', 'She goes to school by bike.'],
  4: ['She is reading a funny story.', 'They are playing in the garden.', 'What time do you get up?', 'My mother cooks dinner every evening.'],
  5: ['They visited the museum last Sunday.', 'We will travel to Da Nang next summer.', 'An elephant is bigger than a rabbit.', 'She studied hard for the English test.'],
};

export function generateEndlessEnglishQuestions(
  grade: Grade,
  stageNumber: number,
  count = 5
): Question[] {
  const tier = getTierForStage(stageNumber);
  const rng = createRng(`en-g${grade}-s${stageNumber}`);

  const baseChoices = EN_CHOICE_BANK.filter((item) => item.minGrade <= grade);
  const tierChoices =
    tier >= 4 && grade >= 4
      ? baseChoices.filter((item) => item.minTier >= 4)
      : tier >= 3 && grade >= 3
      ? baseChoices.filter((item) => item.minTier >= 3)
      : baseChoices;
  const eligibleChoices = tierChoices.length >= 2 ? tierChoices : baseChoices;

  const baseInputs = EN_INPUT_BANK.filter((item) => item.minGrade <= grade);
  const tierInputs =
    tier >= 4 && grade >= 4
      ? baseInputs.filter((item) => item.minTier >= 4)
      : tier >= 3 && grade >= 3
      ? baseInputs.filter((item) => item.minTier >= 3)
      : baseInputs;
  const eligibleInputs = tierInputs.length >= 1 ? tierInputs : baseInputs;

  const vocabPool = tier >= 4 && grade >= 4 ? EN_VOCAB_PAIRS_ADVANCED : EN_VOCAB_PAIRS_BASIC;
  const sentencePool = EN_SENTENCES_BY_GRADE[grade];

  const out: Question[] = [];
  const usedPrompts = new Set<string>();

  for (let i = 0; i < count; i++) {
    const qid = `endless-en-g${grade}-s${stageNumber}-q${i + 1}`;
    const slot = i % 5;
    if (slot === 0 || slot === 4) {
      const pool = eligibleChoices.filter((c) => !usedPrompts.has(c.prompt));
      const picked = rng.pick(pool.length ? pool : eligibleChoices);
      usedPrompts.add(picked.prompt);
      out.push({
        id: qid,
        type: 'choice',
        prompt: picked.prompt,
        options: rng.shuffle(picked.options),
        correctAnswer: picked.answer,
        hint: picked.hint,
        explanation: picked.explanation,
        speechLang: 'en-US',
      });
    } else if (slot === 1) {
      const pool = eligibleInputs.filter((c) => !usedPrompts.has(c.prompt));
      const picked = rng.pick(pool.length ? pool : eligibleInputs);
      usedPrompts.add(picked.prompt);
      out.push({
        id: qid,
        type: 'input',
        prompt: picked.prompt,
        correctAnswer: picked.answer,
        hint: picked.hint,
        explanation: picked.explanation,
        speechLang: 'en-US',
      });
    } else if (slot === 2) {
      const pairs = rng.shuffle(vocabPool).slice(0, 3);
      out.push({
        id: qid,
        type: 'match',
        prompt: 'Match each English word with its Vietnamese meaning:',
        pairs,
        correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(';'),
        hint: 'Nối từ tiếng Anh bên trái với nghĩa tiếng Việt đúng ở bên phải.',
        explanation: pairs.map((p) => `${p.left} = ${p.right}`).join(', '),
        speechLang: 'en-US',
      });
    } else {
      const sentence = rng.pick(sentencePool);
      const tokens = sentence.split(' ');
      let shuffled = rng.shuffle(tokens);
      if (shuffled.join(' ') === sentence) {
        shuffled = [...tokens.slice(1), tokens[0]];
      }
      out.push({
        id: qid,
        type: 'order',
        prompt: 'Put the words in the correct order:',
        orderTokens: shuffled,
        correctAnswer: sentence,
        hint: 'Tìm từ viết hoa đầu câu và từ có dấu chấm/chấm hỏi ở cuối câu.',
        explanation: sentence,
        speechLang: 'en-US',
      });
    }
  }
  return out;
}

export function generateEndlessQuestions(
  subject: SubjectId,
  grade: Grade,
  stageNumber: number,
  count = 5
): Question[] {
  if (subject === 'math') return generateEndlessMathQuestions(grade, stageNumber, count);
  if (subject === 'vietnamese') return generateEndlessVietnameseQuestions(grade, stageNumber, count);
  return generateEndlessEnglishQuestions(grade, stageNumber, count);
}
