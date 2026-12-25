import { Grade, Question, SubjectId } from '../../types';
import { explainTwoNumberArithmetic } from '../../utils/tutorHelper';
import { generateVietnameseV2Questions } from './vietnameseV2';
import { generateEnglishV2Questions } from './englishV2';

export type V2Tier = 1 | 2 | 3 | 4;

export const V2_TIER_META: Record<
  V2Tier,
  { id: V2Tier; name: string; shortName: string; rangeLabel: string; startStage: number; endStage: number; emoji: string }
> = {
  1: { id: 1, name: 'Cơ bản', shortName: 'Bậc 1', rangeLabel: '1–25', startStage: 1, endStage: 25, emoji: '🌱' },
  2: { id: 2, name: 'Nâng cao', shortName: 'Bậc 2', rangeLabel: '26–50', startStage: 26, endStage: 50, emoji: '🌲' },
  3: { id: 3, name: 'Chuyên sâu', shortName: 'Bậc 3', rangeLabel: '51–75', startStage: 51, endStage: 75, emoji: '⛏️' },
  4: { id: 4, name: 'Siêu nâng cao', shortName: 'Bậc 4', rangeLabel: '76–100', startStage: 76, endStage: 100, emoji: '💎' },
};

export function getV2TierForStage(stageNumber: number): V2Tier {
  if (stageNumber <= 25) return 1;
  if (stageNumber <= 50) return 2;
  if (stageNumber <= 75) return 3;
  return 4;
}

export const V2_BIOME_NAMES = [
  'Làng Khối Cỏ',
  'Suối Cầu Gỗ',
  'Hang Đá & Xưởng Gỗ',
  'Vườn Hoa Anh Đào',
  'Pháo Đài Rừng Xanh',
  'Sa Mạc Kim Tự Tháp',
  'Hầm Mỏ Thạch Anh',
  'Đảo Tuyết Băng Giá',
  'Rừng Nấm Khổng Lồ',
  'Thung Lũng Ngọc Lục Bảo',
  'Lò Rèn Dung Nham',
  'Thành Cổ Đá Đỏ',
  'Cảng Thuyền Voxel',
  'Tháp Đồng Hồ Cát',
  'Đỉnh Pháo Đài Kim Cương',
  'Đảo Bay Rồng Bim',
  'Cung Điện Pha Lê',
  'Hành Lang Sao Băng',
  'Đấu Trường Chiến Binh',
  'Đỉnh Trạng Nguyên Voxel',
];

export function getV2RegionName(biomeIndex: number): string {
  if (biomeIndex < V2_BIOME_NAMES.length) return V2_BIOME_NAMES[biomeIndex];
  const cycle = ['Vùng Đất Vô Tận', 'Hầm Mỏ Huyền Thoại', 'Đỉnh Mây Trạng Nguyên'];
  const lap = Math.floor((biomeIndex - V2_BIOME_NAMES.length) / 3) + 1;
  return `${cycle[biomeIndex % 3]} · Vòng ${lap}`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createV2Rng(seedStr: string) {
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

function makeNumericOptions(
  rng: ReturnType<typeof createV2Rng>,
  correct: number,
  spread: number,
  allowNegative = false,
  decimals = 0
): string[] {
  const fmt = (n: number) => (decimals > 0 ? Number(n.toFixed(decimals)).toString() : String(Math.round(n)));
  const set = new Set<string>([fmt(correct)]);
  let guard = 0;
  const factor = Math.pow(10, decimals);
  while (set.size < 4 && guard < 100) {
    guard++;
    const rawDelta = rng.int(1, Math.max(2, spread)) * (rng.next() < 0.5 ? 1 : -1);
    const candidate = (Math.round(correct * factor) + rawDelta) / factor;
    if (!allowNegative && candidate < 0) continue;
    set.add(fmt(candidate));
  }
  let step = 1;
  while (set.size < 4) {
    const candidate = (Math.round(correct * factor) + step++) / factor;
    set.add(fmt(candidate));
  }
  return rng.shuffle(Array.from(set));
}

function buildMathV2Question(
  rng: ReturnType<typeof createV2Rng>,
  grade: Grade,
  tier: V2Tier,
  stageNumber: number,
  slot: number
): Question {
  const qid = `v2-math-g${grade}-s${stageNumber}-q${slot}`;
  // Rotate diverse templates so adjacent stages & slots never feel repetitive
  const pattern = (stageNumber * 3 + slot) % 7;

  // === GRADE 1: Tìm số thiếu đủ vị trí, so sánh số/biểu thức, cộng trừ 3 số, điền dấu, đồng hồ ===
  if (grade === 1) {
    const maxSum = tier === 1 ? 10 : tier === 2 ? 20 : tier === 3 ? 50 : 99;
    if (pattern === 0) {
      // Tìm số còn thiếu đủ 4 vị trí: a + □ = c, □ + b = c, a - □ = c, □ - b = c
      const pos = (stageNumber + slot) % 4;
      const a = rng.int(2, Math.min(9, Math.floor(maxSum / 2)));
      const b = rng.int(2, Math.min(9, maxSum - a));
      const c = a + b;
      if (pos === 0) {
        return {
          id: qid,
          type: slot % 2 === 0 ? 'choice' : 'input',
          prompt: `Tìm số còn thiếu: ${a} + □ = ${c}`,
          numberLine: { min: 0, max: Math.max(10, c + 2), start: a, target: c, stepLabel: '+ ?' },
          options: slot % 2 === 0 ? makeNumericOptions(rng, b, 4) : undefined,
          correctAnswer: String(b),
          hint: `Đếm thêm từ ${a} đến ${c} xem cần thêm mấy đơn vị.`,
          explanation: `Vì ${a} + ${b} = ${c} nên số còn thiếu là ${b}.`,
          speechLang: 'vi-VN',
        };
      }
      if (pos === 1) {
        return {
          id: qid,
          type: 'choice',
          prompt: `Tìm số còn thiếu: □ + ${b} = ${c}`,
          numberLine: { min: 0, max: Math.max(10, c + 2), start: b, target: c, hideStart: true, stepLabel: `? + ${b}` },
          options: makeNumericOptions(rng, a, 4),
          correctAnswer: String(a),
          hint: `Lấy tổng ${c} trừ đi ${b}.`,
          explanation: `Vì ${c} - ${b} = ${a} nên ${a} + ${b} = ${c}.`,
          speechLang: 'vi-VN',
        };
      }
      if (pos === 2) {
        return {
          id: qid,
          type: 'choice',
          prompt: `Tìm số còn thiếu: ${c} - □ = ${a}`,
          numberLine: { min: 0, max: Math.max(10, c + 2), start: a, target: c, stepLabel: '- ?' },
          options: makeNumericOptions(rng, b, 4),
          correctAnswer: String(b),
          hint: `Lấy ${c} trừ đi ${a} để tìm số bị bớt.`,
          explanation: `Vì ${c} - ${b} = ${a} nên số còn thiếu là ${b}.`,
          speechLang: 'vi-VN',
        };
      }
      return {
        id: qid,
        type: 'choice',
        prompt: `Tìm số còn thiếu: □ - ${b} = ${a}`,
        numberLine: { min: 0, max: Math.max(10, c + 2), start: a, target: c, hideTarget: true, stepLabel: `+ ${b}` },
        options: makeNumericOptions(rng, c, 4),
        correctAnswer: String(c),
        hint: `Muốn tìm số ban đầu, lấy ${a} cộng thêm ${b}.`,
        explanation: `Vì ${a} + ${b} = ${c} nên ${c} - ${b} = ${a}.`,
        speechLang: 'vi-VN',
      };
    }

    if (pattern === 1) {
      // So sánh số / biểu thức kèm Cân thăng bằng SVG
      const a = rng.int(2, tier === 1 ? 6 : 12);
      const b = rng.int(1, tier === 1 ? 5 : 10);
      const leftVal = a + b;
      const delta = rng.pick([-2, -1, 0, 1, 2]);
      const rightVal = Math.max(2, leftVal + delta);
      const r1 = rng.int(1, rightVal - 1);
      const r2 = rightVal - r1;
      const rightExpr = tier === 1 ? String(rightVal) : `${r1} + ${r2}`;
      const ans = leftVal > rightVal ? '>' : leftVal < rightVal ? '<' : '=';
      return {
        id: qid,
        type: 'choice',
        prompt: `Chọn dấu thích hợp: ${a} + ${b}  □  ${rightExpr}`,
        balanceScale: { leftExpr: `${a} + ${b}`, rightExpr, leftVal, rightVal },
        options: ['>', '<', '='],
        correctAnswer: ans,
        hint: `Tính vế trái ${a} + ${b} = ${leftVal}, rồi so sánh với vế phải (${rightVal}).`,
        explanation: `Vế trái = ${leftVal}, vế phải = ${rightVal} nên điền dấu "${ans}".`,
        speechLang: 'vi-VN',
      };
    }

    if (pattern === 2) {
      // Cộng trừ 3 số kèm hình 3 nhóm đồ vật SVG
      const a = rng.int(3, tier === 1 ? 6 : 10);
      const b = rng.int(2, tier === 1 ? 5 : 8);
      const c = rng.int(1, Math.min(a + b - 1, tier === 1 ? 4 : 7));
      const ans = a + b - c;
      const emoji = rng.pick(['🍎', '⭐', '🪵', '🐟']);
      return {
        id: qid,
        type: 'choice',
        prompt: `Tính giá trị biểu thức 3 số: ${a} + ${b} - ${c} = ?`,
        threeGroupVisual: {
          groups: [
            { count: Math.min(a, 10), emoji },
            { count: Math.min(b, 10), emoji, op: '+' },
            { count: Math.min(c, 10), emoji, op: '-' },
          ],
        },
        options: makeNumericOptions(rng, ans, 4),
        correctAnswer: String(ans),
        hint: `Tính từ trái sang phải: ${a} + ${b} = ${a + b}, sau đó trừ ${c}.`,
        explanation: `${a} + ${b} = ${a + b}, rồi ${a + b} - ${c} = ${ans}.`,
        speechLang: 'vi-VN',
      };
    }

    if (pattern === 3) {
      // Điền dấu phép tính (+ hoặc -)
      const isPlus = rng.next() < 0.5;
      const a = rng.int(4, tier === 1 ? 10 : 25);
      const b = rng.int(2, isPlus ? (tier === 1 ? 8 : 20) : a - 1);
      const c = isPlus ? a + b : a - b;
      const ans = isPlus ? '+' : '-';
      return {
        id: qid,
        type: 'choice',
        prompt: `Điền dấu phép tính đúng vào ô trống: ${a}  □  ${b} = ${c}`,
        options: ['+', '-'],
        correctAnswer: ans,
        hint: c > a ? `Kết quả ${c} lớn hơn ${a}, bé chọn phép cộng.` : `Kết quả ${c} nhỏ hơn ${a}, bé chọn phép trừ.`,
        explanation: `Vì ${a} ${ans} ${b} = ${c} nên dấu đúng là "${ans}".`,
        speechLang: 'vi-VN',
      };
    }

    if (pattern === 4) {
      // Xem đồng hồ giờ đúng (SVG Clock)
      const hour = rng.int(1, 12);
      const ans = `${hour} giờ`;
      const wrongHours = new Set<number>([hour]);
      while (wrongHours.size < 4) wrongHours.add(rng.int(1, 12));
      return {
        id: qid,
        type: 'choice',
        prompt: `Đồng hồ bên dưới chỉ mấy giờ đúng?`,
        clockVisual: { hour, minute: 0 },
        options: rng.shuffle(Array.from(wrongHours).map((h) => `${h} giờ`)),
        correctAnswer: ans,
        hint: `Kim dài chỉ số 12 là giờ đúng, nhìn xem kim ngắn đang chỉ số mấy.`,
        explanation: `Kim ngắn chỉ số ${hour}, kim dài chỉ số 12 nên đồng hồ chỉ ${hour} giờ đúng.`,
        speechLang: 'vi-VN',
      };
    }

    // Pattern 5 & 6: Đặt tính cộng/trừ theo bậc
    const isAdd = pattern === 5;
    if (isAdd) {
      const a = rng.int(tier === 1 ? 3 : 12, tier === 1 ? 9 : Math.min(55, maxSum - 10));
      const b = rng.int(tier === 1 ? 2 : 11, Math.min(35, maxSum - a));
      const ans = a + b;
      const stepInfo = explainTwoNumberArithmetic(a, '+', b);
      return {
        id: qid,
        type: 'choice',
        prompt: `Tính kết quả: ${a} + ${b} = ?`,
        verticalMath: a >= 10 ? { a, b, op: '+' } : undefined,
        options: makeNumericOptions(rng, ans, 6),
        correctAnswer: String(ans),
        hint: stepInfo.hint,
        explanation: stepInfo.fullExplanation,
        speechLang: 'vi-VN',
      };
    }
    const a = rng.int(tier === 1 ? 8 : 25, maxSum);
    const b = rng.int(tier === 1 ? 2 : 11, a - 2);
    const ans = a - b;
    const subInfo = explainTwoNumberArithmetic(a, '-', b);
    return {
      id: qid,
      type: 'choice',
      prompt: `Tính kết quả: ${a} - ${b} = ?`,
      verticalMath: a >= 10 ? { a, b, op: '-' } : undefined,
      options: makeNumericOptions(rng, ans, 6),
      correctAnswer: String(ans),
      hint: subInfo.hint,
      explanation: subInfo.fullExplanation,
      speechLang: 'vi-VN',
    };
  }

  // === GRADE 2: Cộng trừ có nhớ 1000, tìm số thiếu, so sánh biểu thức, cộng trừ 3 số, điền dấu, đồng hồ 15/30p ===
  if (grade === 2) {
    if (pattern === 0) {
      const a = rng.int(15, tier >= 3 ? 180 : 60);
      const b = rng.int(12, tier >= 3 ? 150 : 39);
      const c = a + b;
      const askFirst = slot % 2 === 0;
      return {
        id: qid,
        type: 'choice',
        prompt: askFirst ? `Tìm số còn thiếu: □ + ${b} = ${c}` : `Tìm số còn thiếu: ${c} - □ = ${a}`,
        options: makeNumericOptions(rng, askFirst ? a : b, 10),
        correctAnswer: String(askFirst ? a : b),
        hint: askFirst ? `Lấy ${c} trừ ${b}.` : `Lấy ${c} trừ ${a}.`,
        explanation: askFirst ? `${c} - ${b} = ${a}.` : `${c} - ${a} = ${b}.`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 1) {
      const f = rng.pick([2, 5]);
      const n = rng.int(3, 9);
      const leftVal = f * n;
      const delta = rng.pick([-5, 0, 5]);
      const rightVal = Math.max(4, leftVal + delta);
      const ans = leftVal > rightVal ? '>' : leftVal < rightVal ? '<' : '=';
      return {
        id: qid,
        type: 'choice',
        prompt: `So sánh hai vế: ${f} × ${n}  □  ${rightVal}`,
        balanceScale: { leftExpr: `${f} × ${n}`, rightExpr: String(rightVal), leftVal, rightVal },
        options: ['>', '<', '='],
        correctAnswer: ans,
        hint: `Tính ${f} × ${n} = ${leftVal}, rồi so sánh với ${rightVal}.`,
        explanation: `${f} × ${n} = ${leftVal}, so sánh với ${rightVal} ta được dấu "${ans}".`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 2) {
      const a = rng.int(20, 65);
      const b = rng.int(15, 45);
      const c = rng.int(10, 30);
      const ans = a + b - c;
      return {
        id: qid,
        type: 'choice',
        prompt: `Tính giá trị biểu thức: ${a} + ${b} - ${c} = ?`,
        options: makeNumericOptions(rng, ans, 8),
        correctAnswer: String(ans),
        hint: `Tính ${a} + ${b} = ${a + b}, sau đó trừ ${c}.`,
        explanation: `${a} + ${b} - ${c} = ${a + b} - ${c} = ${ans}.`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 3) {
      const hour = rng.int(1, 11);
      const minute = rng.pick([0, 15, 30]);
      const ans = minute === 0 ? `${hour} giờ` : `${hour} giờ ${minute} phút`;
      const opts = new Set<string>([ans]);
      while (opts.size < 4) {
        const h2 = rng.int(1, 12);
        const m2 = rng.pick([0, 15, 30]);
        opts.add(m2 === 0 ? `${h2} giờ` : `${h2} giờ ${m2} phút`);
      }
      return {
        id: qid,
        type: 'choice',
        prompt: `Đồng hồ bên dưới đang chỉ mấy giờ?`,
        clockVisual: { hour, minute },
        options: rng.shuffle(Array.from(opts)),
        correctAnswer: ans,
        hint: `Kim ngắn qua số ${hour}, kim dài chỉ ${minute === 0 ? 'số 12' : minute === 15 ? 'số 3 (15 phút)' : 'số 6 (30 phút)'}.`,
        explanation: `Đồng hồ chỉ ${ans}.`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 4) {
      const f = rng.pick([2, 5]);
      const n = rng.int(2, 9);
      const prod = f * n;
      return {
        id: qid,
        type: 'choice',
        prompt: `Điền dấu phép tính đúng: ${prod}  □  ${f} = ${n}`,
        options: ['+', '-', '×', ':'],
        correctAnswer: ':',
        hint: `Vì ${n} × ${f} = ${prod} nên phép tính đúng là phép chia.`,
        explanation: `${prod} : ${f} = ${n}.`,
        speechLang: 'vi-VN',
      };
    }
    const a = rng.int(120, 480);
    const b = rng.int(45, 290);
    const isAdd = pattern === 5;
    const ans = isAdd ? a + b : a - b;
    const colInfo = explainTwoNumberArithmetic(a, isAdd ? '+' : '-', b);
    return {
      id: qid,
      type: 'choice',
      prompt: `Đặt tính rồi tính: ${a} ${isAdd ? '+' : '-'} ${b} = ?`,
      verticalMath: { a, b, op: isAdd ? '+' : '-' },
      options: makeNumericOptions(rng, ans, 12),
      correctAnswer: String(ans),
      hint: colInfo.hint,
      explanation: colInfo.fullExplanation,
      speechLang: 'vi-VN',
    };
  }

  // === GRADE 3: Tìm số thiếu nhân/chia, biểu thức có ngoặc, chu vi/diện tích, so sánh, đồng hồ ===
  if (grade === 3) {
    if (pattern === 0) {
      const a = rng.int(4, 9);
      const b = rng.int(4, 9);
      const prod = a * b;
      return {
        id: qid,
        type: 'choice',
        prompt: `Tìm số còn thiếu: □ × ${a} = ${prod}`,
        options: makeNumericOptions(rng, b, 4),
        correctAnswer: String(b),
        hint: `Muốn tìm thừa số chưa biết, lấy tích ${prod} chia cho ${a}.`,
        explanation: `${prod} : ${a} = ${b}, nên ${b} × ${a} = ${prod}.`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 1) {
      const a = rng.int(5, 14);
      const b = rng.int(3, 12);
      const c = rng.int(2, 6);
      const ans = (a + b) * c;
      return {
        id: qid,
        type: 'choice',
        prompt: `Tính giá trị biểu thức có ngoặc: (${a} + ${b}) × ${c} = ?`,
        options: makeNumericOptions(rng, ans, 12),
        correctAnswer: String(ans),
        hint: `Tính trong ngoặc trước: ${a} + ${b} = ${a + b}, sau đó nhân với ${c}.`,
        explanation: `(${a} + ${b}) × ${c} = ${a + b} × ${c} = ${ans}.`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 2) {
      const length = rng.int(6, 15);
      const width = rng.int(3, length - 1);
      const isArea = tier >= 3;
      const ans = isArea ? length * width : (length + width) * 2;
      return {
        id: qid,
        type: 'choice',
        prompt: isArea
          ? `Tính diện tích hình chữ nhật dài ${length} cm, rộng ${width} cm (đơn vị cm²):`
          : `Tính chu vi hình chữ nhật dài ${length} cm, rộng ${width} cm (đơn vị cm):`,
        rectVisual: { length, width, mode: isArea ? 'area' : 'perimeter', unit: 'cm' },
        options: makeNumericOptions(rng, ans, 8),
        correctAnswer: String(ans),
        hint: isArea ? `Diện tích = dài × rộng.` : `Chu vi = (dài + rộng) × 2.`,
        explanation: isArea
          ? `Diện tích = ${length} × ${width} = ${ans} (cm²).`
          : `Chu vi = (${length} + ${width}) × 2 = ${ans} (cm).`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 3) {
      const a = rng.int(4, 9);
      const b = rng.int(5, 9);
      const leftVal = a * b;
      const delta = rng.pick([-4, 0, 4]);
      const rightVal = leftVal + delta;
      const ans = leftVal > rightVal ? '>' : leftVal < rightVal ? '<' : '=';
      return {
        id: qid,
        type: 'choice',
        prompt: `So sánh: ${a} × ${b}  □  ${rightVal}`,
        balanceScale: { leftExpr: `${a} × ${b}`, rightExpr: String(rightVal), leftVal, rightVal },
        options: ['>', '<', '='],
        correctAnswer: ans,
        hint: `Tính ${a} × ${b} = ${leftVal} rồi so sánh với ${rightVal}.`,
        explanation: `${a} × ${b} = ${leftVal}, nên điền dấu "${ans}".`,
        speechLang: 'vi-VN',
      };
    }
    const a = rng.int(6, 9);
    const b = rng.int(4, 9);
    const c = rng.int(12, 45);
    const ans = a * b + c;
    return {
      id: qid,
      type: 'choice',
      prompt: `Tính giá trị biểu thức: ${a} × ${b} + ${c} = ?`,
      options: makeNumericOptions(rng, ans, 10),
      correctAnswer: String(ans),
      hint: `Nhân chia trước, cộng trừ sau: ${a} × ${b} = ${a * b}.`,
      explanation: `${a} × ${b} + ${c} = ${a * b} + ${c} = ${ans}.`,
      speechLang: 'vi-VN',
    };
  }

  // === GRADE 4: Phân số, Trung bình cộng, Tổng-Hiệu, Biểu thức có ngoặc, Chu vi/Diện tích ===
  if (grade === 4) {
    if (pattern === 0 || pattern === 1) {
      // So sánh phân số kèm hình SVG fractionVisual
      const den = rng.pick([4, 5, 6, 8]);
      const n1 = rng.int(1, den - 1);
      const n2 = rng.int(1, den - 1);
      const ans = n1 > n2 ? '>' : n1 < n2 ? '<' : '=';
      return {
        id: qid,
        type: 'choice',
        prompt: `So sánh hai phân số: ${n1}/${den}  □  ${n2}/${den}`,
        fractionVisual: [
          { num: n1, den, label: `${n1}/${den}` },
          { num: n2, den, label: `${n2}/${den}` },
        ],
        options: ['>', '<', '='],
        correctAnswer: ans,
        hint: `Hai phân số cùng mẫu số ${den}, so sánh tử số ${n1} và ${n2}.`,
        explanation: `Vì ${n1} ${ans} ${n2} nên ${n1}/${den} ${ans} ${n2}/${den}.`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 2) {
      // Trung bình cộng
      const avg = rng.int(12, tier >= 3 ? 65 : 30);
      const d = rng.int(2, 10);
      const x1 = avg - d;
      const x2 = avg;
      const x3 = avg + d;
      return {
        id: qid,
        type: 'choice',
        prompt: `Tìm trung bình cộng của ba số: ${x1}, ${x2} và ${x3}`,
        options: makeNumericOptions(rng, avg, 6),
        correctAnswer: String(avg),
        hint: `Cộng cả 3 số lại rồi chia cho 3.`,
        explanation: `(${x1} + ${x2} + ${x3}) : 3 = ${x1 + x2 + x3} : 3 = ${avg}.`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 3) {
      // Toán Tổng - Hiệu
      const big = rng.int(24, tier >= 3 ? 85 : 48);
      const small = rng.int(10, big - 6);
      const sum = big + small;
      const diff = big - small;
      const askBig = slot % 2 === 0;
      const ans = askBig ? big : small;
      return {
        id: qid,
        type: 'choice',
        prompt: `Tổng hai số là ${sum}, hiệu hai số là ${diff}. Tìm ${askBig ? 'số lớn' : 'số bé'}:`,
        options: makeNumericOptions(rng, ans, 8),
        correctAnswer: String(ans),
        hint: askBig ? `Số lớn = (Tổng + Hiệu) : 2.` : `Số bé = (Tổng - Hiệu) : 2.`,
        explanation: askBig
          ? `Số lớn = (${sum} + ${diff}) : 2 = ${big}.`
          : `Số bé = (${sum} - ${diff}) : 2 = ${small}.`,
        speechLang: 'vi-VN',
      };
    }
    if (pattern === 4) {
      // Hình chữ nhật diện tích / chu vi
      const length = rng.int(12, 28);
      const width = rng.int(5, length - 3);
      const ans = length * width;
      return {
        id: qid,
        type: 'choice',
        prompt: `Một mảnh vườn hình chữ nhật dài ${length} m, rộng ${width} m. Diện tích mảnh vườn là bao nhiêu m²?`,
        rectVisual: { length, width, mode: 'area', unit: 'm' },
        options: makeNumericOptions(rng, ans, 20),
        correctAnswer: String(ans),
        hint: `Diện tích hình chữ nhật = chiều dài × chiều rộng.`,
        explanation: `Diện tích = ${length} × ${width} = ${ans} (m²).`,
        speechLang: 'vi-VN',
      };
    }
    // Biểu thức có ngoặc Lớp 4
    const a = rng.int(15, 45);
    const b = rng.int(12, 35);
    const c = rng.int(3, 9);
    const ans = (a + b) * c;
    return {
      id: qid,
      type: 'choice',
      prompt: `Tính giá trị biểu thức: (${a} + ${b}) × ${c} = ?`,
      options: makeNumericOptions(rng, ans, 25),
      correctAnswer: String(ans),
      hint: `Tính trong ngoặc trước rồi nhân với ${c}.`,
      explanation: `(${a} + ${b}) × ${c} = ${a + b} × ${c} = ${ans}.`,
      speechLang: 'vi-VN',
    };
  }

  // === GRADE 5: Số thập phân, Phần trăm, Tổng-Tỉ / Hiệu-Tỉ, Thể tích hình hộp, Toán chuyển động ===
  if (pattern === 0) {
    // Số thập phân (dùng dấu phẩy thập phân chuẩn SGK Toán Lớp 5 Việt Nam)
    const fmtViDec = (n: number | string) => String(n).replace('.', ',');
    const aTenths = rng.int(12, 85);
    const bTenths = rng.int(11, 65);
    const isAdd = slot % 2 === 0;
    const bigT = Math.max(aTenths, bTenths);
    const smallT = Math.min(aTenths, bTenths);
    const big = bigT / 10;
    const small = smallT / 10;
    const ans = Number((isAdd ? big + small : big - small).toFixed(1));
    const bigVi = fmtViDec(big);
    const smallVi = fmtViDec(small);
    const ansVi = fmtViDec(ans);
    const t1 = bigT % 10;
    const t2 = smallT % 10;
    const decHint = isAdd
      ? `Đặt dấu phẩy thẳng cột. Cộng phần mười trước: ${t1} + ${t2} = ${t1 + t2}${t1 + t2 >= 10 ? ` (viết ${(t1 + t2) % 10}, nhớ 1 sang phần nguyên)` : ''}, rồi cộng phần nguyên nhé!`
      : `Đặt dấu phẩy thẳng cột. Trừ phần mười trước: ${t1 < t2 ? `${t1} mượn 10 là ${t1 + 10} - ${t2} = ${t1 + 10 - t2} (nhớ bớt 1 ở phần nguyên)` : `${t1} - ${t2} = ${t1 - t2}`}, rồi trừ phần nguyên nhé!`;
    return {
      id: qid,
      type: 'choice',
      prompt: `Tính số thập phân: ${bigVi} ${isAdd ? '+' : '-'} ${smallVi} = ?`,
      options: makeNumericOptions(rng, ans, 8, false, 1).map(fmtViDec),
      correctAnswer: ansVi,
      hint: decHint,
      explanation: `Đặt dấu phẩy thẳng cột và tính từ phần mười sang phần nguyên: ${bigVi} ${isAdd ? '+' : '-'} ${smallVi} = ${ansVi}.`,
      speechLang: 'vi-VN',
    };
  }
  if (pattern === 1) {
    // Toán chuyển động (Quãng đường = Vận tốc × Thời gian)
    const v = rng.pick([30, 36, 40, 45, 50, 60]);
    const t = rng.int(2, 5);
    const s = v * t;
    const askSpeed = slot % 2 === 0;
    return {
      id: qid,
      type: 'choice',
      prompt: askSpeed
        ? `Một đoàn tàu đi quãng đường ${s} km trong ${t} giờ. Vận tốc của tàu là bao nhiêu km/giờ?`
        : `Một xe đi với vận tốc ${v} km/giờ trong ${t} giờ. Quãng đường xe đi được là bao nhiêu km?`,
      options: makeNumericOptions(rng, askSpeed ? v : s, 10),
      correctAnswer: String(askSpeed ? v : s),
      hint: askSpeed
        ? `Muốn tìm vận tốc (mỗi giờ đi bao nhiêu km), con lấy Quãng đường (${s}) chia cho Thời gian (${t}).`
        : `Mỗi giờ xe đi được ${v} km, đi trong ${t} giờ nên con lấy Vận tốc (${v}) nhân với Thời gian (${t}).`,
      explanation: askSpeed
        ? `Vận tốc = Quãng đường : Thời gian = ${s} : ${t} = ${v} (km/giờ).`
        : `Quãng đường = Vận tốc × Thời gian = ${v} × ${t} = ${s} (km).`,
      speechLang: 'vi-VN',
    };
  }
  if (pattern === 2) {
    // Tổng - Tỉ
    const unit = rng.int(6, 20);
    const p1 = rng.int(2, 4);
    const p2 = p1 + 1;
    const sum = unit * (p1 + p2);
    const small = unit * p1;
    return {
      id: qid,
      type: 'choice',
      prompt: `Tổng hai số là ${sum}, tỉ số của hai số là ${p1}/${p2}. Tìm số bé:`,
      options: makeNumericOptions(rng, small, 8),
      correctAnswer: String(small),
      hint: `Bước 1: Tổng số phần bằng nhau là ${p1} + ${p2} = ${p1 + p2} phần. Bước 2: Lấy ${sum} chia ${p1 + p2} để tìm 1 phần, rồi nhân ${p1} nhé!`,
      explanation: `Tổng số phần = ${p1} + ${p2} = ${p1 + p2}. Giá trị 1 phần = ${sum} : ${p1 + p2} = ${unit}. Số bé = ${unit} × ${p1} = ${small}.`,
      speechLang: 'vi-VN',
    };
  }
  if (pattern === 3) {
    // Thể tích hình hộp chữ nhật
    const l = rng.int(4, 10);
    const w = rng.int(3, 6);
    const h = rng.int(2, 5);
    const vol = l * w * h;
    return {
      id: qid,
      type: 'choice',
      prompt: `Tính thể tích khối hộp chữ nhật có dài ${l} dm, rộng ${w} dm, cao ${h} dm (đơn vị dm³):`,
      options: makeNumericOptions(rng, vol, 15),
      correctAnswer: String(vol),
      hint: `Thể tích hình hộp chữ nhật = Chiều dài × Chiều rộng × Chiều cao: lấy ${l} × ${w} = ${l * w}, rồi nhân tiếp với ${h}!`,
      explanation: `Thể tích = ${l} × ${w} × ${h} = ${l * w} × ${h} = ${vol} (dm³).`,
      speechLang: 'vi-VN',
    };
  }
  // Phần trăm
  const pct = rng.pick([10, 20, 25, 40, 50]);
  const base = rng.pick([80, 120, 160, 200, 240, 320, 400]);
  const ans = (base * pct) / 100;
  return {
    id: qid,
    type: 'choice',
    prompt: `Tìm ${pct}% của ${base}:`,
    options: makeNumericOptions(rng, ans, 12),
    correctAnswer: String(ans),
    hint: `Lấy ${base} chia 100 rồi nhân với ${pct}.`,
    explanation: `${pct}% của ${base} = ${base} × ${pct} : 100 = ${ans}.`,
    speechLang: 'vi-VN',
  };
}

export function generateV2StageQuestions(
  subject: SubjectId,
  grade: Grade,
  stageNumber: number,
  count: number,
  attemptSeed?: number | string
): Question[] {
  const tier = getV2TierForStage(stageNumber);
  if (subject === 'math') {
    const seedKey =
      attemptSeed !== undefined
        ? `v2-math-g${grade}-s${stageNumber}-t${tier}-run-${attemptSeed}`
        : `v2-math-g${grade}-s${stageNumber}-t${tier}`;
    const rng = createV2Rng(seedKey);
    const slotOffset = attemptSeed !== undefined ? rng.int(0, 6) : 0;
    const results: Question[] = [];
    for (let i = 0; i < count; i++) {
      const q = buildMathV2Question(rng, grade, tier, stageNumber + slotOffset, i + 1);
      results.push(
        attemptSeed !== undefined
          ? { ...q, id: `v2-math-g${grade}-s${stageNumber}-q${i + 1}-${String(attemptSeed).slice(-5)}` }
          : q
      );
    }
    return results;
  }

  if (subject === 'vietnamese') {
    return generateVietnameseV2Questions(grade, stageNumber, count, attemptSeed);
  }
  return generateEnglishV2Questions(grade, stageNumber, count, attemptSeed);
}
