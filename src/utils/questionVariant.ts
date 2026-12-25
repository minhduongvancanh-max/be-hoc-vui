import { Grade, Lesson, MatchPair, Question, SubjectId } from '../types';
import { getVietnameseV2Pool } from '../data/v2/vietnameseV2';
import { getEnglishV2Pool } from '../data/v2/englishV2';
import { explainTwoNumberArithmetic } from './tutorHelper';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createVariantRng(seedStr: string) {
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
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      return Math.floor(this.next() * (hi - lo + 1)) + lo;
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

type Rng = ReturnType<typeof createVariantRng>;

// ============================================================
// RECENT QUESTION HISTORY (avoids repeating recently seen prompts)
// ============================================================
const MAX_RECENT_PROMPTS = 64;
const memoryRecentPrompts = new Map<string, string[]>();

function recentStorageKey(grade: Grade, subject: SubjectId): string {
  return `bhv-recent-q-v1:${grade}:${subject}`;
}

export function getRecentPromptSet(grade: Grade, subject: SubjectId): Set<string> {
  const key = `${grade}:${subject}`;
  let list = memoryRecentPrompts.get(key);
  if (!list && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(recentStorageKey(grade, subject));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          list = parsed.filter((x): x is string => typeof x === 'string').slice(-MAX_RECENT_PROMPTS);
          memoryRecentPrompts.set(key, list);
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return new Set(list || []);
}

export function recordSeenPrompts(grade: Grade, subject: SubjectId, prompts: string[]): void {
  const key = `${grade}:${subject}`;
  const current = memoryRecentPrompts.get(key) || Array.from(getRecentPromptSet(grade, subject));
  const merged = [...current];
  for (const p of prompts) {
    const clean = (p || '').trim();
    if (!clean) continue;
    const idx = merged.indexOf(clean);
    if (idx >= 0) merged.splice(idx, 1);
    merged.push(clean);
  }
  const trimmed = merged.slice(-MAX_RECENT_PROMPTS);
  memoryRecentPrompts.set(key, trimmed);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(recentStorageKey(grade, subject), JSON.stringify(trimmed));
    } catch {
      // ignore storage errors
    }
  }
}

let liveSeedCounter = 1;
export function nextLiveAttemptSeed(): string {
  liveSeedCounter = (liveSeedCounter + 1) % 1_000_000;
  return `${Date.now()}-${liveSeedCounter}-${Math.floor(Math.random() * 100000)}`;
}

// ============================================================
// NUMERIC & UNIT DISTRACTOR HELPERS
// ============================================================
function fmtSpaceThousands(n: number): string {
  const s = String(Math.round(n));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function fmtViDec(n: number, decimals?: number): string {
  const str = decimals !== undefined ? Number(n.toFixed(decimals)).toString() : String(n);
  return str.replace('.', ',');
}

function makeIntChoices(
  rng: Rng,
  correct: number,
  suffix = '',
  extraTraps: number[] = [],
  useSpaceThousands = false,
  minVal = 0
): string[] {
  const format = (v: number) => `${useSpaceThousands ? fmtSpaceThousands(v) : String(v)}${suffix}`;
  const set = new Set<string>([format(correct)]);

  for (const t of extraTraps) {
    if (Number.isFinite(t) && t >= minVal && Math.round(t) !== correct && set.size < 4) {
      set.add(format(Math.round(t)));
    }
  }

  const spread = Math.max(3, Math.min(25, Math.round(Math.abs(correct) * 0.22) || 4));
  const stepUnit = useSpaceThousands && correct >= 1000 && correct % 1000 === 0 ? 1000 : 1;
  const deltas = [-1, 1, -2, 2, -3, 3, -10, 10, -4, 4, -5, 5, -spread, spread];
  for (const d of rng.shuffle(deltas)) {
    if (set.size >= 4) break;
    const cand = correct + d * stepUnit;
    if (cand >= minVal && cand !== correct) {
      set.add(format(cand));
    }
  }

  let step = 1;
  while (set.size < 4) {
    set.add(format(correct + step++ * stepUnit));
  }
  return rng.shuffle(Array.from(set));
}

function makeDecChoices(rng: Rng, correct: number, decimals: number, suffix = ''): string[] {
  const factor = Math.pow(10, decimals);
  const baseInt = Math.round(correct * factor);
  const fmt = (intVal: number) => `${fmtViDec(intVal / factor, decimals)}${suffix}`;
  const set = new Set<string>([fmt(baseInt)]);
  const deltas = [-10, 10, -1, 1, -2, 2, -5, 5, -12, 12, 15, -15];
  for (const d of rng.shuffle(deltas)) {
    if (set.size >= 4) break;
    const cand = baseInt + d;
    if (cand > 0 && cand !== baseInt) set.add(fmt(cand));
  }
  let s = 1;
  while (set.size < 4) set.add(fmt(baseInt + s++));
  return rng.shuffle(Array.from(set));
}

function gcd(x: number, y: number): number {
  let a = Math.abs(x);
  let b = Math.abs(y);
  while (b > 0) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}

// ============================================================
// 1. MATH SAME-FORMAT PARAMETRIC VARIANT GENERATOR
// ============================================================
function buildMathSameFormatVariant(
  q: Question,
  grade: Grade,
  rng: Rng,
  variantId: string
): Question | null {
  const prompt = q.prompt.trim();
  const lower = prompt.toLowerCase();
  const isChoice = q.type === 'choice';

  // 1A. Interactive Ten-Frame (Stage 6 Grade 1 vertical slice)
  if (q.interactiveTenFrame) {
    const cfg = q.interactiveTenFrame;
    if (cfg.mode === 'count_existing') {
      const candidates = [5, 6, 7, 8, 9].filter((n) => n !== cfg.targetTotal);
      const nextCount = rng.pick(candidates);
      const opts = rng.shuffle([String(nextCount - 1), String(nextCount), String(nextCount + 1)]);
      return {
        ...q,
        id: variantId,
        prompt: 'Chạm từng chấm trên khung để đếm: Trên khung có tất cả bao nhiêu chấm?',
        options: opts,
        correctAnswer: String(nextCount),
        hint:
          nextCount > 5
            ? `Hàng trên đã kín 5 chấm, đếm tiếp hàng dưới thêm ${nextCount - 5} chấm nữa nhé!`
            : 'Chạm lần lượt từng chấm từ trái sang phải để đếm thật chính xác nhé!',
        explanation:
          nextCount > 5
            ? `Hàng trên có 5 chấm, hàng dưới thêm ${nextCount - 5} chấm nữa là ${nextCount} chấm.`
            : `Trên khung có đúng ${nextCount} chấm.`,
        speechText: 'Chạm từng chấm để đếm. Trên khung có tất cả bao nhiêu chấm?',
        distractorErrorTags: {
          [String(nextCount - 1)]: 'add.counting_skip_one',
          [String(nextCount + 1)]: 'add.counting_double_count',
        },
        interactiveTenFrame: {
          ...cfg,
          initialCount: nextCount,
          targetTotal: nextCount,
        },
        scaffoldQuestion: undefined,
      };
    }

    if (cfg.mode === 'tap_to_add' || cfg.mode === 'count_on') {
      const init = cfg.mode === 'count_on' ? 5 : rng.int(2, 5);
      const maxAdd = Math.min(5, 10 - init);
      const oldAdd = cfg.targetTotal - cfg.initialCount;
      const addChoices = [1, 2, 3, 4, 5].filter((x) => x <= maxAdd && init + x !== cfg.targetTotal && x !== oldAdd);
      const add = addChoices.length > 0 ? rng.pick(addChoices) : Math.max(1, maxAdd - 1);
      const total = init + add;
      const itemLabel =
        cfg.initialItem === 'star'
          ? 'ngôi sao'
          : cfg.initialItem === 'fish'
          ? 'con cá'
          : cfg.initialItem === 'cookie'
          ? 'chiếc bánh quy'
          : 'quả táo';
      const lowOpt = Math.max(1, total - 1);
      const highOpt = total < 10 ? total + 1 : total - 2;
      return {
        ...q,
        id: variantId,
        prompt: `Khung đang có ${init} ${itemLabel}. Chạm thả thêm ${add} ${itemLabel} nữa: ${init} + ${add} bằng mấy?`,
        options: rng.shuffle([String(lowOpt), String(total), String(highOpt)]),
        correctAnswer: String(total),
        hint: `Giữ số ${init} rồi chạm thả thêm ${add} ô và đếm tiếp từ ${init + 1} đến ${total} nhé!`,
        explanation: `${init} ${itemLabel} thêm ${add} ${itemLabel} nữa bằng ${total} (${init} + ${add} = ${total}).`,
        speechText: `Khung đang có ${init} ${itemLabel}. Thêm ${add} ${itemLabel} nữa bằng mấy?`,
        distractorErrorTags: {
          [String(lowOpt)]: 'add.off_by_one',
          [String(highOpt)]: 'add.off_by_one',
        },
        interactiveTenFrame: {
          ...cfg,
          initialCount: init,
          targetTotal: total,
          maxInteractiveAdd: add,
        },
        scaffoldQuestion: undefined,
      };
    }

    if (cfg.mode === 'missing_addend') {
      const target = rng.pick([8, 9, 10]);
      const initCandidates = [4, 5, 6, 7].filter(
        (n) => n < target && target - n !== cfg.targetTotal - cfg.initialCount
      );
      const init = rng.pick(initCandidates);
      const diff = target - init;
      const offOpt = diff + 1 !== target ? diff + 1 : Math.max(1, diff - 1);
      return {
        ...q,
        id: variantId,
        prompt: `Khung đang có ${init} chấm đỏ. Cần chạm thêm mấy chấm xanh nữa để đủ ${target} chấm? (${init} + ? = ${target})`,
        options: rng.shuffle([String(diff), String(offOpt), String(target)]),
        correctAnswer: String(diff),
        hint: `Chạm thả chấm xanh cho tới khi đủ ${target} chấm trên khung, rồi đếm số chấm xanh vừa thêm nhé!`,
        explanation: `${init} chấm đỏ thêm ${diff} chấm xanh nữa sẽ đủ ${target} chấm (${init} + ${diff} = ${target}).`,
        speechText: `Khung đang có ${init} chấm đỏ. ${init} cộng mấy bằng ${target}?`,
        distractorErrorTags: {
          [String(target)]: 'add.missing_addend_as_sum',
          [String(offOpt)]: 'add.off_by_one',
        },
        interactiveTenFrame: {
          ...cfg,
          initialCount: init,
          targetTotal: target,
          maxInteractiveAdd: Math.min(5, 10 - init),
          highlightDashedSlots: diff,
        },
        scaffoldQuestion: undefined,
      };
    }
  }

  // 1B. Interactive Equivalent Fraction (Stage 6 Grade 4 vertical slice)
  if (q.interactiveFraction) {
    const fc = q.interactiveFraction;
    if ((fc.mode === 'shade_bar' || fc.mode === 'shade_pizza') && q.skillId?.includes('missing_value')) {
      const candidates = [
        { rNum: 1, rDen: 2, tDen: 6, ans: 3 },
        { rNum: 1, rDen: 2, tDen: 8, ans: 4 },
        { rNum: 1, rDen: 3, tDen: 6, ans: 2 },
        { rNum: 2, rDen: 3, tDen: 6, ans: 4 },
        { rNum: 1, rDen: 4, tDen: 8, ans: 2 },
        { rNum: 3, rDen: 4, tDen: 8, ans: 6 },
      ].filter((c) => !(c.rNum === fc.referenceNum && c.rDen === fc.referenceDen && c.tDen === fc.targetDen));
      const pick = rng.pick(candidates);
      const mult = pick.tDen / pick.rDen;
      const shapeNoun = fc.shape === 'circle' ? 'bánh' : 'thanh';
      return {
        ...q,
        id: variantId,
        prompt: `Chạm tô màu ${shapeNoun} ${pick.tDen} phần bên dưới sao cho bằng ${pick.rNum}/${pick.rDen}, rồi tìm số đúng: ${pick.rNum}/${pick.rDen} = ?/${pick.tDen}`,
        options: rng.shuffle([String(pick.ans), String(Math.max(1, pick.ans - 1)), String(pick.ans + 1)]),
        correctAnswer: String(pick.ans),
        hint: `Mẫu số nhân ${mult} (${pick.rDen} × ${mult} = ${pick.tDen}) thì tử số cũng nhân ${mult} (${pick.rNum} × ${mult} = ${pick.ans})!`,
        explanation: `${pick.rNum}/${pick.rDen} = (${pick.rNum} × ${mult})/(${pick.rDen} × ${mult}) = ${pick.ans}/${pick.tDen}. Số cần điền là ${pick.ans}.`,
        interactiveFraction: {
          ...fc,
          referenceNum: pick.rNum,
          referenceDen: pick.rDen,
          targetDen: pick.tDen,
          expectedShaded: pick.ans,
        },
        scaffoldQuestion: undefined,
      };
    }

    if (fc.mode === 'shade_bar' || fc.mode === 'shade_pizza') {
      const candidates = [
        { rNum: 1, rDen: 2, tDen: 4, ans: 2 },
        { rNum: 1, rDen: 3, tDen: 6, ans: 2 },
        { rNum: 2, rDen: 3, tDen: 6, ans: 4 },
        { rNum: 1, rDen: 4, tDen: 8, ans: 2 },
        { rNum: 3, rDen: 4, tDen: 8, ans: 6 },
      ].filter((c) => `${c.ans}/${c.tDen}` !== q.correctAnswer);
      const pick = rng.pick(candidates);
      const shapeLabel = fc.shape === 'circle' ? 'Bánh pizza' : 'Thanh';
      const w1 = `${Math.max(1, pick.ans - 1)}/${pick.tDen}`;
      const w2 = `${Math.min(pick.tDen - 1, pick.ans + 1)}/${pick.tDen}`;
      return {
        ...q,
        id: variantId,
        prompt: `${shapeLabel} trên tô ${pick.rNum}/${pick.rDen}. Chạm tô hình dưới (${pick.tDen} phần) cho bằng đúng ${pick.rNum}/${pick.rDen}, rồi chọn phân số tương ứng:`,
        options: rng.shuffle([`${pick.ans}/${pick.tDen}`, w1, w2]),
        correctAnswer: `${pick.ans}/${pick.tDen}`,
        hint: `Tô các phần bên dưới sao cho diện tích bằng hệt ${pick.rNum}/${pick.rDen} ở hình trên nhé!`,
        explanation: `Tô ${pick.ans} phần trong ${pick.tDen} phần có diện tích bằng đúng ${pick.rNum}/${pick.rDen}. Vậy ${pick.rNum}/${pick.rDen} = ${pick.ans}/${pick.tDen}.`,
        interactiveFraction: {
          ...fc,
          referenceNum: pick.rNum,
          referenceDen: pick.rDen,
          targetDen: pick.tDen,
          expectedShaded: pick.ans,
        },
        scaffoldQuestion: undefined,
      };
    }
  }

  // 1C. Order numbers (type === 'order')
  if (q.type === 'order' && q.orderTokens) {
    const desc = lower.includes('lớn đến bé') || lower.includes('giảm dần');
    const count = Math.max(3, q.orderTokens.length);
    const ranges: Record<Grade, [number, number]> = {
      1: [2, 20],
      2: [15, 99],
      3: [110, 890],
      4: [1100, 8900],
      5: [11000, 89000],
    };
    const [lo, hi] = ranges[grade];
    const nums = new Set<number>();
    while (nums.size < count) nums.add(rng.int(lo, hi));
    const sorted = Array.from(nums).sort((x, y) => (desc ? y - x : x - y));
    const tokens = sorted.map(String);
    let scrambled = rng.shuffle(tokens);
    if (scrambled.join(' ') === tokens.join(' ')) {
      scrambled = [...tokens.slice(1), tokens[0]];
    }
    const cmpSign = desc ? ' > ' : ' < ';
    return {
      ...q,
      id: variantId,
      orderTokens: scrambled,
      correctAnswer: tokens.join(' '),
      hint: desc
        ? 'Tìm số lớn nhất đặt ở đầu tiên, rồi xếp giảm dần đến số nhỏ nhất nhé!'
        : 'Tìm số nhỏ nhất đặt ở đầu tiên, rồi xếp tăng dần đến số lớn nhất nhé!',
      explanation: `So sánh lần lượt: ${tokens.join(cmpSign)}. Thứ tự đúng là: ${tokens.join(' ')}.`,
    };
  }

  // 1D. Match pairs (type === 'match')
  if (q.type === 'match' && q.pairs && q.pairs.length >= 2) {
    const pairCount = q.pairs.length;
    const usedAnswers = new Set<number>();
    const newPairs: MatchPair[] = [];
    let guard = 0;
    while (newPairs.length < pairCount && guard < 50) {
      guard++;
      if (grade === 1) {
        const a = rng.int(3, 9);
        const b = rng.int(2, 9);
        const isAdd = newPairs.length % 2 === 0;
        const left = isAdd ? `${a} + ${b}` : `${a + b} - ${a}`;
        const ans = isAdd ? a + b : b;
        if (usedAnswers.has(ans)) continue;
        usedAnswers.add(ans);
        newPairs.push({ left, right: String(ans) });
      } else if (grade <= 3) {
        const f = grade === 2 ? rng.pick([2, 5]) : rng.int(3, 9);
        const n = rng.int(3, 9);
        const ans = f * n;
        if (usedAnswers.has(ans)) continue;
        usedAnswers.add(ans);
        newPairs.push({ left: `${f} × ${n}`, right: String(ans) });
      } else {
        const a = rng.int(15, 65);
        const b = rng.int(12, 45);
        const ans = a + b;
        if (usedAnswers.has(ans)) continue;
        usedAnswers.add(ans);
        newPairs.push({ left: `${a} + ${b}`, right: String(ans) });
      }
    }
    if (newPairs.length === pairCount) {
      return {
        ...q,
        id: variantId,
        pairs: newPairs,
        correctAnswer: newPairs.map((p) => `${p.left} = ${p.right}`).join(', '),
        explanation: `Các cặp phép tính đúng là: ${newPairs.map((p) => `${p.left} = ${p.right}`).join('; ')}.`,
      };
    }
  }

  // 1E. Clock Reading (`clockVisual` or text clock visual)
  if (q.clockVisual || (lower.includes('đồng hồ') && lower.includes('mấy giờ'))) {
    const allowMinutes = grade >= 2 && (q.clockVisual ? q.clockVisual.minute > 0 || rng.next() < 0.6 : false);
    const oldHour = q.clockVisual?.hour ?? Number(prompt.match(/số\s+(\d+)/)?.[1] || 8);
    const hourChoices = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((h) => h !== oldHour);
    const hour = rng.pick(hourChoices);
    const minute = allowMinutes ? rng.pick([0, 15, 30]) : 0;
    const ans = minute === 0 ? `${hour} giờ` : `${hour} giờ ${minute} phút`;
    const opts = new Set<string>([ans]);
    while (opts.size < 4) {
      const h2 = rng.int(1, 12);
      const m2 = allowMinutes ? rng.pick([0, 15, 30]) : 0;
      opts.add(m2 === 0 ? `${h2} giờ` : `${h2} giờ ${m2} phút`);
    }
    if (q.clockVisual) {
      return {
        ...q,
        id: variantId,
        prompt: minute === 0 && grade === 1 ? 'Đồng hồ bên dưới chỉ mấy giờ đúng?' : 'Đồng hồ bên dưới đang chỉ mấy giờ?',
        clockVisual: { hour, minute },
        options: rng.shuffle(Array.from(opts)),
        correctAnswer: ans,
        hint: `Kim ngắn chỉ số ${hour}, kim dài chỉ ${minute === 0 ? 'số 12 (giờ đúng)' : minute === 15 ? 'số 3 (15 phút)' : 'số 6 (30 phút)'}.`,
        explanation: `Kim ngắn chỉ giờ (${hour}), kim dài chỉ ${minute === 0 ? 'số 12' : `${minute} phút`} nên đồng hồ chỉ ${ans}.`,
      };
    }
    return {
      ...q,
      id: variantId,
      prompt: `Đồng hồ có kim ngắn chỉ số ${hour}, kim dài chỉ số 12. Lúc đó là mấy giờ?`,
      visual: `🕗 Kim ngắn: ${hour} · Kim dài: 12`,
      options: rng.shuffle(Array.from(opts)),
      correctAnswer: `${hour} giờ`,
      hint: 'Kim dài chỉ số 12 là giờ đúng, con nhìn xem kim ngắn đang chỉ số mấy nhé!',
      explanation: `Kim ngắn chỉ số ${hour}, kim dài chỉ số 12 nên đồng hồ chỉ đúng ${hour} giờ.`,
    };
  }

  // 1F. Fraction Comparison (`So sánh hai phân số: a/d □ b/d`)
  if (q.fractionVisual && lower.includes('so sánh')) {
    const den = rng.pick([4, 5, 6, 8, 9]);
    const otherSigns = (['>', '<', '='] as const).filter((s) => s !== q.correctAnswer);
    const targetSign = rng.pick(otherSigns);
    let n1 = rng.int(1, den - 1);
    let n2 = n1;
    if (targetSign === '>') {
      n1 = rng.int(2, den - 1);
      n2 = rng.int(1, n1 - 1);
    } else if (targetSign === '<') {
      n2 = rng.int(2, den - 1);
      n1 = rng.int(1, n2 - 1);
    }
    return {
      ...q,
      id: variantId,
      prompt: `So sánh hai phân số: ${n1}/${den}  □  ${n2}/${den}`,
      fractionVisual: [
        { num: n1, den, label: `${n1}/${den}` },
        { num: n2, den, label: `${n2}/${den}` },
      ],
      options: ['>', '<', '='],
      correctAnswer: targetSign,
      hint: `Hai phân số có cùng mẫu số ${den}, con chỉ cần so sánh hai tử số ${n1} và ${n2} nhé!`,
      explanation: `Vì ${n1} ${targetSign} ${n2} nên ${n1}/${den} ${targetSign} ${n2}/${den}.`,
    };
  }

  // 1G. Balance Scale Comparison (`Chọn dấu thích hợp` / `So sánh hai vế`)
  if (q.balanceScale || (q.options && q.options.includes('>') && q.options.includes('<') && !lower.includes('phân số'))) {
    const otherSigns = (['>', '<', '='] as const).filter((s) => s !== q.correctAnswer);
    const targetSign = rng.pick(otherSigns);
    const useMult = grade >= 2 && (prompt.includes('×') || grade >= 3);
    let leftExpr = '';
    let leftVal = 0;
    if (useMult) {
      const f = grade === 2 ? rng.pick([2, 5]) : rng.int(3, 9);
      const n = rng.int(3, 9);
      leftExpr = `${f} × ${n}`;
      leftVal = f * n;
    } else {
      const a = rng.int(3, grade === 1 ? 9 : 25);
      const b = rng.int(2, grade === 1 ? 8 : 19);
      leftExpr = `${a} + ${b}`;
      leftVal = a + b;
    }
    const delta = targetSign === '>' ? -rng.int(1, 4) : targetSign === '<' ? rng.int(1, 4) : 0;
    const rightVal = Math.max(2, leftVal + delta);
    const actualSign = leftVal > rightVal ? '>' : leftVal < rightVal ? '<' : '=';
    const rightExpr = String(rightVal);
    return {
      ...q,
      id: variantId,
      prompt: `Chọn dấu thích hợp: ${leftExpr}  □  ${rightExpr}`,
      balanceScale: q.balanceScale ? { leftExpr, rightExpr, leftVal, rightVal } : undefined,
      options: ['>', '<', '='],
      correctAnswer: actualSign,
      hint: `Tính vế trái ${leftExpr} = ${leftVal}, rồi so sánh ${leftVal} với ${rightVal} (mở miệng rộng về phía số lớn hơn) nhé!`,
      explanation: `Vế trái ${leftExpr} = ${leftVal}; so sánh với ${rightVal} ta điền dấu "${actualSign}".`,
    };
  }

  // 1H. Choose Operator Sign (`Điền dấu phép tính đúng...: A □ B = C`)
  if (lower.includes('điền dấu phép tính')) {
    if (grade === 1 || (q.options && q.options.length === 2)) {
      const nextOp: '+' | '-' = q.correctAnswer === '+' ? '-' : '+';
      const a = rng.int(6, 18);
      const b = rng.int(2, nextOp === '+' ? 12 : a - 2);
      const c = nextOp === '+' ? a + b : a - b;
      return {
        ...q,
        id: variantId,
        prompt: `Điền dấu phép tính đúng vào ô trống: ${a}  □  ${b} = ${c}`,
        options: ['+', '-'],
        correctAnswer: nextOp,
        hint:
          c > a
            ? `Kết quả ${c} lớn hơn số ban đầu ${a}, vậy mình dùng phép cộng hay trừ nhỉ?`
            : `Kết quả ${c} nhỏ hơn số ban đầu ${a}, vậy mình dùng phép cộng hay trừ nhỉ?`,
        explanation: `Vì ${a} ${nextOp} ${b} = ${c} nên dấu đúng là "${nextOp}".`,
      };
    }
    const nextOp = rng.pick((['+', '-', '×', ':'] as const).filter((op) => op !== q.correctAnswer));
    const f = grade === 2 ? rng.pick([2, 5]) : rng.int(3, 8);
    const n = rng.int(3, 9);
    const a = nextOp === ':' ? f * n : nextOp === '-' ? f + n + 4 : f;
    const b = nextOp === ':' ? f : n;
    const c = nextOp === '+' ? a + b : nextOp === '-' ? a - b : nextOp === '×' ? a * b : a / b;
    return {
      ...q,
      id: variantId,
      prompt: `Điền dấu phép tính đúng: ${a}  □  ${b} = ${c}`,
      options: ['+', '-', '×', ':'],
      correctAnswer: nextOp,
      hint: `Thử lần lượt từng dấu với hai số ${a} và ${b} để xem phép tính nào ra đúng kết quả ${c} nhé!`,
      explanation: `Vì ${a} ${nextOp} ${b} = ${c} nên dấu phép tính đúng là "${nextOp}".`,
    };
  }

  // 1I. Missing Number (`A + □ = C`, `□ + B = C`, `A - □ = C`, `□ - B = C`, `□ × A = P`)
  if (prompt.includes('□')) {
    const mulMiss = prompt.match(/□\s*×\s*(\d+)\s*=\s*(\d+)|(\d+)\s*×\s*□\s*=\s*(\d+)/);
    if (mulMiss) {
      const a = grade === 2 ? rng.pick([2, 5]) : rng.int(3, 9);
      const oldAns = Number(q.correctAnswer);
      const bChoices = [3, 4, 5, 6, 7, 8, 9].filter((x) => x !== oldAns);
      const b = rng.pick(bChoices);
      const prod = a * b;
      return {
        ...q,
        id: variantId,
        prompt: `Tìm số còn thiếu: □ × ${a} = ${prod}`,
        options: isChoice ? makeIntChoices(rng, b, '', [prod - a]) : undefined,
        correctAnswer: String(b),
        hint: `Muốn tìm thừa số chưa biết, con lấy tích ${prod} chia cho ${a} nhé!`,
        explanation: `Lấy ${prod} : ${a} = ${b} (vì ${b} × ${a} = ${prod}).`,
      };
    }

    const oldAns = Number(q.correctAnswer);
    const maxTerm = grade === 1 ? 9 : grade === 2 ? 45 : 120;
    const minTerm = grade === 1 ? 2 : 12;
    let a = rng.int(minTerm, maxTerm);
    let b = rng.int(minTerm, maxTerm);
    let guard = 0;
    while ((a === oldAns || b === oldAns || a + b === oldAns) && guard < 15) {
      guard++;
      a = rng.int(minTerm, maxTerm);
      b = rng.int(minTerm, maxTerm);
    }
    const c = a + b;

    if (/^\D*\d+\s*\+\s*□\s*=\s*\d+/.test(prompt)) {
      return {
        ...q,
        id: variantId,
        prompt: `Tìm số còn thiếu: ${a} + □ = ${c}`,
        visual: q.visual ? `${a}  +  □  =  ${c}` : undefined,
        numberLine: q.numberLine
          ? { min: 0, max: Math.max(10, c + 2), start: a, target: c, stepLabel: '+ ?' }
          : undefined,
        options: isChoice ? makeIntChoices(rng, b, '', [a + c]) : undefined,
        correctAnswer: String(b),
        hint: `Muốn biết ${a} cộng mấy bằng ${c}, con lấy tổng ${c} trừ đi ${a} nhé!`,
        explanation: `Lấy ${c} - ${a} = ${b}. Thử lại: ${a} + ${b} = ${c}.`,
      };
    }
    if (/□\s*\+\s*\d+\s*=\s*\d+/.test(prompt)) {
      return {
        ...q,
        id: variantId,
        prompt: `Tìm số còn thiếu: □ + ${b} = ${c}`,
        visual: q.visual ? `□  +  ${b}  =  ${c}` : undefined,
        numberLine: q.numberLine
          ? { min: 0, max: Math.max(10, c + 2), start: b, target: c, hideStart: true, stepLabel: `? + ${b}` }
          : undefined,
        options: isChoice ? makeIntChoices(rng, a, '', [b + c]) : undefined,
        correctAnswer: String(a),
        hint: `Muốn tìm số hạng chưa biết, con lấy tổng ${c} trừ đi ${b} nhé!`,
        explanation: `Lấy ${c} - ${b} = ${a}. Thử lại: ${a} + ${b} = ${c}.`,
      };
    }
    if (/\d+\s*[-−]\s*□\s*=\s*\d+/.test(prompt)) {
      return {
        ...q,
        id: variantId,
        prompt: `Tìm số còn thiếu: ${c} - □ = ${a}`,
        visual: q.visual ? `${c}  −  □  =  ${a}` : undefined,
        numberLine: q.numberLine
          ? { min: 0, max: Math.max(10, c + 2), start: a, target: c, stepLabel: '- ?' }
          : undefined,
        options: isChoice ? makeIntChoices(rng, b, '', [c + a]) : undefined,
        correctAnswer: String(b),
        hint: `Muốn tìm số trừ, con lấy số bị trừ ${c} trừ đi hiệu ${a} nhé!`,
        explanation: `Lấy ${c} - ${a} = ${b}. Thử lại: ${c} - ${b} = ${a}.`,
      };
    }
    if (/□\s*[-−]\s*\d+\s*=\s*\d+/.test(prompt)) {
      return {
        ...q,
        id: variantId,
        prompt: `Tìm số còn thiếu: □ - ${b} = ${a}`,
        visual: q.visual ? `□  −  ${b}  =  ${a}` : undefined,
        numberLine: q.numberLine
          ? { min: 0, max: Math.max(10, c + 2), start: a, target: c, hideTarget: true, stepLabel: `+ ${b}` }
          : undefined,
        options: isChoice ? makeIntChoices(rng, c, '', [Math.abs(a - b)]) : undefined,
        correctAnswer: String(c),
        hint: `Số đứng trước dấu trừ là số lớn nhất ban đầu, nên con lấy ${a} cộng thêm ${b} nhé!`,
        explanation: `Lấy ${a} + ${b} = ${c}. Thử lại: ${c} - ${b} = ${a}.`,
      };
    }
  }

  // 1J. Grade 1 Bird / Apple Ten-Frame Word Problems
  if (q.tenFrame && (lower.includes('chú chim') || lower.includes('quả táo'))) {
    if (q.tenFrame.op === '+') {
      const oldAns = parseInt(q.correctAnswer, 10);
      let a = rng.int(6, 9);
      let b = rng.int(11 - a, 8);
      if (a + b === oldAns) b = b < 8 ? b + 1 : b - 1;
      const ans = a + b;
      const step = explainTwoNumberArithmetic(a, '+', b);
      const hasSuffix = q.correctAnswer.includes('chú');
      return {
        ...q,
        id: variantId,
        prompt: `Trên cành cây có ${a} chú chim đang đậu, lát sau có thêm ${b} chú chim nữa bay tới đậu cùng. Hỏi trên cành cây có tất cả bao nhiêu chú chim?`,
        tenFrame: { ...q.tenFrame, a, b, op: '+' },
        options: isChoice ? makeIntChoices(rng, ans, hasSuffix ? ' chú' : '') : undefined,
        correctAnswer: hasSuffix ? `${ans} chú` : String(ans),
        hint: step.hint,
        explanation: `${a} + ${b} = ${ans} (chú chim). ${step.fullExplanation}`,
      };
    }
    const oldAns = parseInt(q.correctAnswer, 10);
    let a = rng.int(13, 19);
    let b = rng.int(3, a - 10);
    if (a - b === oldAns) a = a < 19 ? a + 1 : a - 1;
    const ans = a - b;
    const hasQua = q.correctAnswer.includes('quả');
    const who = rng.pick(['Lan', 'Mai', 'Minh', 'An']);
    return {
      ...q,
      id: variantId,
      prompt: `${who} có ${a} quả táo, ${who} tặng bạn ${b} quả táo. Hỏi ${who} còn lại mấy quả táo?`,
      tenFrame: { ...q.tenFrame, a, b, op: '-' },
      options: isChoice ? makeIntChoices(rng, ans, hasQua ? ' quả' : '') : undefined,
      correctAnswer: hasQua ? `${ans} quả` : String(ans),
      hint: `Thực hiện phép trừ ${a} - ${b}: lấy hàng đơn vị ${a % 10} - ${b} = ${(a % 10) - b}, giữ nguyên 1 chục nhé!`,
      explanation: `${who} còn lại: ${a} - ${b} = ${ans} (quả táo).`,
    };
  }

  // 1K. Multi-step & Order-of-Operations Expressions
  // Pattern: (a + b) * c or (a - b) : c
  const parenMul = prompt.match(/\((\d+)\s*\+\s*(\d+)\)\s*×\s*(\d+)/);
  if (parenMul) {
    const a = rng.int(grade >= 4 ? 14 : 5, grade >= 4 ? 38 : 14);
    const b = rng.int(grade >= 4 ? 11 : 4, grade >= 4 ? 29 : 12);
    const c = rng.int(2, grade >= 4 ? 8 : 6);
    const ans = (a + b) * c;
    return {
      ...q,
      id: variantId,
      prompt: `Tính giá trị biểu thức có ngoặc: (${a} + ${b}) × ${c} = ?`,
      options: isChoice ? makeIntChoices(rng, ans, '', [a + b * c]) : undefined,
      correctAnswer: String(ans),
      hint: `Tính trong ngoặc trước: ${a} + ${b} = ${a + b}, sau đó mới nhân với ${c} nhé!`,
      explanation: `(${a} + ${b}) × ${c} = ${a + b} × ${c} = ${ans}.`,
    };
  }

  const parenDiv = prompt.match(/\((\d+)\s*[-−]\s*(\d+)\)\s*[:÷]\s*(\d+)/);
  if (parenDiv) {
    const c = rng.int(4, 9);
    const quot = rng.int(3, 8);
    const b = rng.int(11, 29);
    const a = b + c * quot;
    return {
      ...q,
      id: variantId,
      prompt: `Tính: (${a} - ${b}) : ${c} = ?`,
      options: isChoice ? makeIntChoices(rng, quot) : undefined,
      correctAnswer: String(quot),
      hint: `Tính trong ngoặc trước: ${a} - ${b} = ${a - b}, rồi chia cho ${c} nhé!`,
      explanation: `(${a} - ${b}) : ${c} = ${a - b} : ${c} = ${quot}.`,
    };
  }

  // Pattern: c + a * b or a * b + c
  const addMulRight = prompt.match(/(\d+)\s*\+\s*(\d+)\s*×\s*(\d+)/);
  if (addMulRight && !prompt.slice(prompt.indexOf('×') + 1).includes('+')) {
    const c = rng.int(10, 35);
    const a = rng.int(4, 9);
    const b = rng.int(4, 9);
    const ans = c + a * b;
    return {
      ...q,
      id: variantId,
      prompt: `Tính giá trị biểu thức: ${c} + ${a} × ${b} = ?`,
      options: isChoice ? makeIntChoices(rng, ans, '', [(c + a) * b]) : undefined,
      correctAnswer: String(ans),
      hint: `Nhân chia trước, cộng trừ sau: tính ${a} × ${b} = ${a * b} trước, rồi lấy ${c} + ${a * b} nhé!`,
      explanation: `${a} × ${b} = ${a * b}, sau đó ${c} + ${a * b} = ${ans}.`,
    };
  }

  const mulAddLeft = prompt.match(/(\d+)\s*×\s*(\d+)\s*\+\s*(\d+)\s*=/);
  if (mulAddLeft && !prompt.includes('×', prompt.indexOf('+'))) {
    const a = rng.int(4, 9);
    const b = rng.int(4, 9);
    const c = rng.int(12, 42);
    const ans = a * b + c;
    return {
      ...q,
      id: variantId,
      prompt: `Tính giá trị biểu thức: ${a} × ${b} + ${c} = ?`,
      options: isChoice ? makeIntChoices(rng, ans, '', [a * (b + c)]) : undefined,
      correctAnswer: String(ans),
      hint: `Làm phép nhân trước: ${a} × ${b} = ${a * b}, sau đó cộng thêm ${c} nhé!`,
      explanation: `${a} × ${b} + ${c} = ${a * b} + ${c} = ${ans}.`,
    };
  }

  // Distributive smart multiplication: base * p1 + base * p2
  const distMatch = prompt.match(/(\d+)\s*×\s*(\d+)\s*\+\s*\1\s*×\s*(\d+)/);
  if (distMatch) {
    const sumTarget = Number(distMatch[2]) + Number(distMatch[3]) >= 50 ? 100 : 10;
    const base = rng.int(14, 56);
    const p1 = sumTarget === 100 ? rng.int(22, 78) : rng.int(2, 8);
    const p2 = sumTarget - p1;
    const ans = base * sumTarget;
    const spaceFmt = q.correctAnswer.includes(' ');
    return {
      ...q,
      id: variantId,
      prompt: `Tính bằng cách thuận tiện nhất: ${base} × ${p1} + ${base} × ${p2} = ?`,
      options: isChoice ? makeIntChoices(rng, ans, '', [base * 10, ans + 200], spaceFmt) : undefined,
      correctAnswer: spaceFmt ? fmtSpaceThousands(ans) : String(ans),
      hint: `Đặt ${base} làm thừa số chung: ${base} × (${p1} + ${p2}).`,
      explanation: `${base} × (${p1} + ${p2}) = ${base} × ${sumTarget} = ${spaceFmt ? fmtSpaceThousands(ans) : ans}.`,
    };
  }

  // 4-number smart pairing: x1 + y1 + x2 + y2
  const fourAdd = prompt.match(/(\d+)\s*\+\s*(\d+)\s*\+\s*(\d+)\s*\+\s*(\d+)\s*=/);
  if (fourAdd) {
    const u1 = rng.int(1, 9);
    const x1 = 10 + u1;
    const x2 = 20 - u1; // x1 + x2 = 30
    const u2 = rng.int(1, 9);
    const y1 = 20 + u2;
    const y2 = 30 - u2; // y1 + y2 = 50
    const sum1 = x1 + x2;
    const sum2 = y1 + y2;
    const ans = sum1 + sum2;
    return {
      ...q,
      id: variantId,
      prompt: `Tính nhanh: ${x1} + ${y1} + ${x2} + ${y2} = ?`,
      options: isChoice ? makeIntChoices(rng, ans, '', [ans - 10, ans + 10, ans - 5]) : undefined,
      correctAnswer: String(ans),
      hint: `Ghép cặp cho tròn chục: (${x1} + ${x2}) và (${y1} + ${y2}) nhé!`,
      explanation: `(${x1} + ${x2}) + (${y1} + ${y2}) = ${sum1} + ${sum2} = ${ans}.`,
    };
  }

  // 3-number add-subtract: a + b - c = ?
  const threeAddSub = prompt.match(/(\d+)\s*\+\s*(\d+)\s*[-−]\s*(\d+)\s*=/);
  if (threeAddSub) {
    const a = grade === 1 ? rng.int(3, 8) : rng.int(24, 68);
    const b = grade === 1 ? rng.int(2, 7) : rng.int(15, 48);
    const c = grade === 1 ? rng.int(1, Math.min(6, a + b - 2)) : rng.int(11, Math.min(39, a + b - 5));
    const ans = a + b - c;
    const emoji = q.threeGroupVisual?.groups[0]?.emoji || '🍎';
    return {
      ...q,
      id: variantId,
      prompt: `Tính giá trị biểu thức: ${a} + ${b} - ${c} = ?`,
      visual: q.visual ? `${a} + ${b} − ${c} = ?` : undefined,
      threeGroupVisual: q.threeGroupVisual
        ? {
            groups: [
              { count: Math.min(a, 10), emoji },
              { count: Math.min(b, 10), emoji, op: '+' },
              { count: Math.min(c, 10), emoji, op: '-' },
            ],
          }
        : undefined,
      options: isChoice ? makeIntChoices(rng, ans) : undefined,
      correctAnswer: String(ans),
      hint: `Tính từ trái sang phải: lấy ${a} + ${b} = ${a + b} trước, sau đó trừ đi ${c} nhé!`,
      explanation: `${a} + ${b} = ${a + b}; tiếp theo ${a + b} - ${c} = ${ans}.`,
    };
  }

  // 1L. Decimal Arithmetic (Grade 5 — strict Vietnamese comma decimals!)
  const decAddSub = prompt.match(/(\d+,\d+)\s*([+\-−])\s*(\d+,\d+)\s*=/);
  if (decAddSub) {
    const isAdd = decAddSub[2] === '+';
    const hasHundredths = decAddSub[1].split(',')[1].length === 2 || decAddSub[3].split(',')[1].length === 2;
    if (hasHundredths) {
      const aInt = rng.int(1025, 2875);
      const bTenths = rng.int(32, 96);
      const aVal = aInt / 100;
      const bVal = bTenths / 10;
      const big = Math.max(aVal, bVal);
      const small = Math.min(aVal, bVal);
      const ans = Number((isAdd ? big + small : big - small).toFixed(2));
      const bigVi = fmtViDec(big);
      const smallVi = fmtViDec(small);
      const ansVi = fmtViDec(ans, 2);
      return {
        ...q,
        id: variantId,
        prompt: `Tính: ${bigVi} ${isAdd ? '+' : '-'} ${smallVi} = ?`,
        options: isChoice ? makeDecChoices(rng, ans, 2) : undefined,
        correctAnswer: ansVi,
        hint: `Đặt hai dấu phẩy thẳng cột nhau (${bigVi} và ${fmtViDec(small, 2)}) rồi ${isAdd ? 'cộng' : 'trừ'} từ phải sang trái nhé!`,
        explanation: `Đặt dấu phẩy thẳng cột: ${bigVi} ${isAdd ? '+' : '-'} ${fmtViDec(small, 2)} = ${ansVi}.`,
      };
    }
    const aT = rng.int(14, 86);
    const bT = rng.int(12, 64);
    const big = Math.max(aT, bT) / 10;
    const small = Math.min(aT, bT) / 10;
    const ans = Number((isAdd ? big + small : big - small).toFixed(1));
    const bigVi = fmtViDec(big, 1);
    const smallVi = fmtViDec(small, 1);
    const ansVi = fmtViDec(ans, 1);
    return {
      ...q,
      id: variantId,
      prompt: `Tính số thập phân: ${bigVi} ${isAdd ? '+' : '-'} ${smallVi} = ?`,
      options: isChoice ? makeDecChoices(rng, ans, 1) : undefined,
      correctAnswer: ansVi,
      hint: `Đặt dấu phẩy thẳng cột rồi ${isAdd ? 'cộng' : 'trừ'} phần mười trước, phần nguyên sau nhé!`,
      explanation: `${bigVi} ${isAdd ? '+' : '-'} ${smallVi} = ${ansVi}.`,
    };
  }

  const decMulPow = prompt.match(/(\d+,\d+)\s*×\s*(10|100|1000)\b/);
  if (decMulPow) {
    const pow = rng.pick([10, 100]);
    const valInt = pow === 100 ? rng.int(125, 875) : rng.int(14, 96);
    const dec = pow === 100 ? valInt / 100 : valInt / 10;
    const decVi = fmtViDec(dec, pow === 100 ? 2 : 1);
    const shifts = pow === 100 ? 2 : 1;
    return {
      ...q,
      id: variantId,
      prompt: `Tính: ${decVi} × ${pow} = ...`,
      options: isChoice ? makeIntChoices(rng, valInt) : undefined,
      correctAnswer: String(valInt),
      hint: `Nhân số thập phân với ${pow} thì chỉ cần dịch dấu phẩy sang phải ${shifts} chữ số!`,
      explanation: `${decVi} × ${pow} = ${valInt}.`,
    };
  }

  if (/(\d+,\d+)\s*:\s*0,5\b/.test(prompt)) {
    const halfSteps = rng.int(5, 19); // e.g. 6.5 : 0.5 = 13
    const dividend = halfSteps * 0.5;
    const divVi = fmtViDec(dividend);
    return {
      ...q,
      id: variantId,
      prompt: `Tính: ${divVi} : 0,5 = ?`,
      options: isChoice ? makeIntChoices(rng, halfSteps) : undefined,
      correctAnswer: String(halfSteps),
      hint: `Mẹo siêu nhanh: Chia một số cho 0,5 chính là lấy số đó NHÂN với 2!`,
      explanation: `${divVi} : 0,5 = ${divVi} × 2 = ${halfSteps}.`,
    };
  }

  // 1M. Pure 2-Operand Whole-Number Arithmetic (`Tính: A + B = ?`, `A - B = ...`, `A × B = ?`, `A : B = ?`)
  const twoIntArith = prompt.match(/^([^0-9()□/]+:\s*|^)(\d+)\s*([+\-−×:])\s*(\d+)\s*=\s*(?:\?|\.{2,}|_{2,})$/);
  if (twoIntArith) {
    const prefix = twoIntArith[1] || 'Tính: ';
    const origA = Number(twoIntArith[2]);
    const rawOp = twoIntArith[3];
    const op: '+' | '-' | '×' | ':' = rawOp === '−' ? '-' : (rawOp as '+' | '-' | '×' | ':');
    const origB = Number(twoIntArith[4]);
    const oldAns = Number(q.correctAnswer);

    let newA = origA;
    let newB = origB;

    if (op === '+') {
      const noCarry = lower.includes('không nhớ') || ((origA % 10) + (origB % 10) < 10 && origA >= 10);
      if (origA < 10 && origB < 10) {
        const bridge = origA + origB > 10;
        let guard = 0;
        do {
          guard++;
          newA = bridge ? rng.int(5, 9) : rng.int(2, 6);
          newB = bridge ? rng.int(11 - newA, 9) : rng.int(2, 10 - newA);
        } while ((newA === origA || newA + newB === oldAns) && guard < 20);
      } else if (origA < 100 && origB < 100) {
        let guard = 0;
        do {
          guard++;
          const a1 = rng.int(1, 6);
          const a0 = noCarry ? rng.int(1, 6) : rng.int(4, 9);
          const b1 = rng.int(1, Math.min(4, 8 - a1));
          const b0 = noCarry ? rng.int(1, 9 - a0) : rng.int(10 - a0, 9);
          newA = a1 * 10 + a0;
          newB = b1 * 10 + b0;
        } while ((newA === origA || newA + newB === oldAns) && guard < 20);
      } else {
        let guard = 0;
        do {
          guard++;
          newA = rng.int(125, 580);
          newB = rng.int(112, 360);
        } while (newA + newB === oldAns && guard < 15);
      }
      const ans = newA + newB;
      const info = explainTwoNumberArithmetic(newA, '+', newB);
      const endSym = q.type === 'input' ? '...' : '?';
      return {
        ...q,
        id: variantId,
        prompt: `${prefix}${newA} + ${newB} = ${endSym}`,
        tenFrame: q.tenFrame ? { ...q.tenFrame, a: newA, b: newB, op: '+' } : undefined,
        verticalMath: q.verticalMath ? { a: newA, b: newB, op: '+' } : undefined,
        options: isChoice ? makeIntChoices(rng, ans, '', [ans - 10, ans + 10]) : undefined,
        correctAnswer: String(ans),
        acceptedAnswers: [String(ans)],
        hint: info.hint,
        explanation: info.fullExplanation,
      };
    }

    if (op === '-') {
      const noBorrow = lower.includes('không nhớ') || (origA >= 10 && origA % 10 >= origB % 10);
      if (origA < 20 && origB < 10) {
        let guard = 0;
        do {
          guard++;
          newA = rng.int(12, 19);
          newB = noBorrow ? rng.int(2, Math.max(2, newA % 10)) : rng.int(Math.min(9, (newA % 10) + 1), 9);
        } while ((newA <= newB || newA - newB === oldAns) && guard < 20);
      } else if (origA < 100) {
        let guard = 0;
        do {
          guard++;
          const b1 = rng.int(1, 4);
          const a1 = rng.int(b1 + 2, 9);
          const a0 = noBorrow ? rng.int(4, 9) : rng.int(1, 6);
          const b0 = noBorrow ? rng.int(1, a0) : rng.int(a0 + 1, 9);
          newA = a1 * 10 + a0;
          newB = b1 * 10 + b0;
        } while (newA - newB === oldAns && guard < 20);
      } else {
        let guard = 0;
        do {
          guard++;
          newA = rng.int(320, 860);
          newB = rng.int(115, newA - 80);
        } while (newA - newB === oldAns && guard < 15);
      }
      const ans = newA - newB;
      const info = explainTwoNumberArithmetic(newA, '-', newB);
      const endSym = q.type === 'input' ? '...' : '?';
      return {
        ...q,
        id: variantId,
        prompt: `${prefix}${newA} - ${newB} = ${endSym}`,
        tenFrame: q.tenFrame ? { ...q.tenFrame, a: newA, b: newB, op: '-' } : undefined,
        verticalMath: q.verticalMath ? { a: newA, b: newB, op: '-' } : undefined,
        options: isChoice ? makeIntChoices(rng, ans, '', [ans + 10, Math.max(1, ans - 10)]) : undefined,
        correctAnswer: String(ans),
        acceptedAnswers: [String(ans)],
        hint: info.hint,
        explanation: info.fullExplanation,
      };
    }

    if (op === '×') {
      if (origA >= 100) {
        newA = rng.int(112, 243);
        newB = rng.int(2, 4);
        if (newA * newB === oldAns) newA += 11;
      } else if (grade === 2) {
        newA = origA === 2 || origA === 5 ? origA : rng.pick([2, 5]);
        const choices = [3, 4, 5, 6, 7, 8, 9].filter((x) => x !== origB);
        newB = rng.pick(choices);
      } else {
        newA = rng.int(3, 9);
        newB = rng.int(3, 9);
        if (newA * newB === oldAns) newB = newB < 9 ? newB + 1 : newB - 1;
      }
      const ans = newA * newB;
      const info = explainTwoNumberArithmetic(newA, '×', newB);
      const endSym = q.type === 'input' ? '...' : '?';
      const cleanPrefix = prefix.includes('bảng nhân') ? `Tính theo bảng nhân ${newA}: ` : prefix;
      return {
        ...q,
        id: variantId,
        prompt: `${cleanPrefix}${newA} × ${newB} = ${endSym}`,
        options: isChoice ? makeIntChoices(rng, ans, '', [ans - newA, ans + newA]) : undefined,
        correctAnswer: String(ans),
        acceptedAnswers: [String(ans)],
        hint: info.hint,
        explanation: info.fullExplanation,
      };
    }

    if (op === ':') {
      newB = grade === 2 ? rng.pick([2, 5]) : rng.int(3, 9);
      const ans = rng.pick([3, 4, 5, 6, 7, 8, 9].filter((x) => x !== oldAns));
      newA = newB * ans;
      const info = explainTwoNumberArithmetic(newA, ':', newB);
      const endSym = q.type === 'input' ? '...' : '?';
      return {
        ...q,
        id: variantId,
        prompt: `${prefix}${newA} : ${newB} = ${endSym}`,
        options: isChoice ? makeIntChoices(rng, ans) : undefined,
        correctAnswer: String(ans),
        acceptedAnswers: [String(ans)],
        hint: info.hint,
        explanation: info.fullExplanation,
      };
    }
  }

  // 1N. Rectangle / Square / Triangle / Circle / Box Geometry
  if (q.rectVisual || (lower.includes('hình chữ nhật') && (lower.includes('chu vi') || lower.includes('diện tích')) && !lower.includes('nửa chu vi') && !lower.includes('một nửa') && !lower.includes('hơn chiều rộng'))) {
    const isArea = q.rectVisual ? q.rectVisual.mode === 'area' : lower.includes('diện tích');
    const unit = q.rectVisual?.unit || (prompt.includes(' m') ? 'm' : 'cm');
    const oldAns = parseInt(q.correctAnswer, 10);
    let length = rng.int(grade >= 4 ? 12 : 7, grade >= 4 ? 25 : 15);
    let width = rng.int(3, length - 2);
    if ((isArea ? length * width : (length + width) * 2) === oldAns) length += 1;
    const ans = isArea ? length * width : (length + width) * 2;
    const hasUnitInAns = /[a-z]/i.test(q.correctAnswer);
    const suffix = hasUnitInAns ? (isArea ? ` ${unit}²` : ` ${unit}`) : '';
    return {
      ...q,
      id: variantId,
      prompt: isArea
        ? `Tính diện tích hình chữ nhật có chiều dài ${length} ${unit}, chiều rộng ${width} ${unit}${q.type === 'input' ? ` (đơn vị ${unit}², chỉ nhập số)` : ''}:`
        : `Tính chu vi hình chữ nhật có chiều dài ${length} ${unit}, chiều rộng ${width} ${unit}${q.type === 'input' ? ` (đơn vị ${unit}, chỉ nhập số)` : ''}:`,
      visual: q.visual ? `▭ Dài ${length} ${unit} · Rộng ${width} ${unit}` : undefined,
      rectVisual: q.rectVisual ? { length, width, mode: isArea ? 'area' : 'perimeter', unit } : undefined,
      options: isChoice
        ? makeIntChoices(rng, ans, suffix, isArea ? [(length + width) * 2, length + width] : [length + width, length * width])
        : undefined,
      correctAnswer: `${ans}${suffix}`,
      hint: isArea
        ? `Diện tích hình chữ nhật = Chiều dài × Chiều rộng (${length} × ${width}).`
        : `Chu vi hình chữ nhật = (Chiều dài + Chiều rộng) × 2: lấy (${length} + ${width}) rồi nhân 2 nhé!`,
      explanation: isArea
        ? `Diện tích = ${length} × ${width} = ${ans} (${unit}²).`
        : `Chu vi = (${length} + ${width}) × 2 = ${length + width} × 2 = ${ans} (${unit}).`,
    };
  }

  if (lower.includes('hình chữ nhật') && lower.includes('một nửa chiều dài')) {
    const width = rng.pick([4, 5, 6, 8, 9].filter((w) => w * 6 !== parseInt(q.correctAnswer, 10)));
    const length = width * 2;
    const ans = (length + width) * 2;
    return {
      ...q,
      id: variantId,
      prompt: `Một hình chữ nhật có chiều dài ${length} cm, chiều rộng bằng một nửa chiều dài. Chu vi hình chữ nhật là:`,
      options: makeIntChoices(rng, ans, ' cm', [length + width, length * width]),
      correctAnswer: `${ans} cm`,
      hint: `Bước 1: Tìm chiều rộng = ${length} : 2 = ${width} cm. Bước 2: Tính chu vi = (${length} + ${width}) × 2.`,
      explanation: `Chiều rộng là ${length} : 2 = ${width} cm. Chu vi = (${length} + ${width}) × 2 = ${ans} cm.`,
    };
  }

  if (lower.includes('nửa chu vi hình chữ nhật')) {
    const width = rng.int(4, 9);
    const length = width + rng.int(2, 6);
    const halfP = length + width;
    return {
      ...q,
      id: variantId,
      prompt: `Nửa chu vi hình chữ nhật là ${halfP} cm, chiều dài là ${length} cm. Chiều rộng là:`,
      options: makeIntChoices(rng, width, ' cm', [halfP + length]),
      correctAnswer: `${width} cm`,
      hint: `Nửa chu vi chính là Tổng của chiều dài và chiều rộng, nên con lấy ${halfP} trừ đi ${length} nhé!`,
      explanation: `Chiều rộng = ${halfP} - ${length} = ${width} (cm).`,
    };
  }

  if (lower.includes('hình vuông') && lower.includes('diện tích') && !lower.includes('tăng cạnh')) {
    const side = rng.pick([5, 6, 8, 9, 11].filter((s) => s * s !== parseInt(q.correctAnswer, 10)));
    const ans = side * side;
    return {
      ...q,
      id: variantId,
      prompt: `Một hình vuông có cạnh dài ${side} cm. Diện tích hình vuông đó là bao nhiêu cm²? (Chỉ nhập số)`,
      options: isChoice ? makeIntChoices(rng, ans, ' cm²', [side * 4]) : undefined,
      correctAnswer: isChoice ? `${ans} cm²` : String(ans),
      hint: `Diện tích hình vuông = Cạnh × Cạnh (${side} × ${side}).`,
      explanation: `Diện tích hình vuông = ${side} × ${side} = ${ans} (cm²).`,
    };
  }

  if (lower.includes('chu vi một hình vuông') && lower.includes('cạnh')) {
    const side = rng.pick([5, 6, 7, 8, 10, 11].filter((s) => s !== parseInt(q.correctAnswer, 10)));
    const peri = side * 4;
    return {
      ...q,
      id: variantId,
      prompt: `Chu vi một hình vuông là ${peri} cm. Cạnh của hình vuông đó dài mấy cm?`,
      options: makeIntChoices(rng, side, ' cm', [peri - 4]),
      correctAnswer: `${side} cm`,
      hint: `Hình vuông có 4 cạnh bằng nhau nên Cạnh = Chu vi : 4 (${peri} : 4).`,
      explanation: `Độ dài cạnh hình vuông là: ${peri} : 4 = ${side} (cm).`,
    };
  }

  if (lower.includes('tăng cạnh') && lower.includes('hình vuông')) {
    const k = rng.pick([2, 4, 5].filter((x) => x * x !== parseInt(q.correctAnswer, 10)));
    const ans = k * k;
    return {
      ...q,
      id: variantId,
      prompt: `Nếu tăng cạnh của một hình vuông lên gấp ${k} lần thì diện tích hình vuông đó tăng lên gấp mấy lần?`,
      options: isChoice ? makeIntChoices(rng, ans, ' lần', [k * 2, k * 4]) : undefined,
      correctAnswer: isChoice ? `${ans} lần` : String(ans),
      hint: `Diện tích = cạnh × cạnh. Khi mỗi cạnh nhân ${k} thì diện tích nhân (${k} × ${k})!`,
      explanation: `Diện tích tăng lên gấp ${k} × ${k} = ${ans} lần.`,
    };
  }

  if (lower.includes('hình tam giác') && lower.includes('diện tích')) {
    const base = rng.int(4, 9) * 2;
    const height = rng.int(5, 13);
    const ans = (base * height) / 2;
    return {
      ...q,
      id: variantId,
      prompt: `Một hình tam giác có độ dài đáy ${base} cm và chiều cao ${height} cm. Diện tích hình tam giác là bao nhiêu cm²? (Chỉ nhập số)`,
      options: isChoice ? makeIntChoices(rng, ans, '', [base * height]) : undefined,
      correctAnswer: String(ans),
      hint: `Diện tích hình tam giác = (Đáy × Chiều cao) : 2 = (${base} × ${height}) : 2.`,
      explanation: `Diện tích = (${base} × ${height}) : 2 = ${ans} (cm²).`,
    };
  }

  if (lower.includes('chu vi hình tròn')) {
    const r = rng.pick([3, 4, 6, 8, 10].filter((x) => x !== 5));
    const circ = Number((r * 2 * 3.14).toFixed(2));
    const ansVi = `${fmtViDec(circ)} cm`;
    return {
      ...q,
      id: variantId,
      prompt: `Chu vi hình tròn có bán kính r = ${r} cm là:`,
      options: makeDecChoices(rng, circ, circ % 1 === 0 ? 0 : String(circ).split('.')[1]?.length || 1, ' cm'),
      correctAnswer: ansVi,
      hint: `Chu vi hình tròn = Bán kính × 2 × 3,14 = ${r} × 2 × 3,14.`,
      explanation: `Chu vi = ${r} × 2 × 3,14 = ${fmtViDec(circ)} (cm).`,
    };
  }

  if (lower.includes('thể tích hình lập phương')) {
    const side = rng.pick([2, 3, 5, 6].filter((s) => s * s * s !== parseInt(q.correctAnswer, 10)));
    const vol = side * side * side;
    return {
      ...q,
      id: variantId,
      prompt: `Thể tích hình lập phương có cạnh ${side} cm là:`,
      options: makeIntChoices(rng, vol, ' cm³', [side * side, side * 6]),
      correctAnswer: `${vol} cm³`,
      hint: `Thể tích hình lập phương = Cạnh × Cạnh × Cạnh (${side} × ${side} × ${side}).`,
      explanation: `Thể tích = ${side} × ${side} × ${side} = ${vol} (cm³).`,
    };
  }

  if (lower.includes('thể tích') && lower.includes('hộp chữ nhật')) {
    const l = rng.int(4, 9);
    const w = rng.int(3, 6);
    const h = rng.int(2, 5);
    const vol = l * w * h;
    return {
      ...q,
      id: variantId,
      prompt: `Tính thể tích khối hộp chữ nhật có dài ${l} dm, rộng ${w} dm, cao ${h} dm (đơn vị dm³):`,
      options: makeIntChoices(rng, vol),
      correctAnswer: String(vol),
      hint: `Thể tích = Dài × Rộng × Cao: lấy ${l} × ${w} = ${l * w}, rồi nhân tiếp với ${h}!`,
      explanation: `Thể tích = ${l} × ${w} × ${h} = ${vol} (dm³).`,
    };
  }

  // 1O. Grade 3–5 Classics: Remainder, Average, Sum-Diff, Sum-Ratio, Fractions, Percent, Motion
  if (lower.includes('thương và số dư')) {
    const div = rng.int(5, 9);
    const quot = rng.int(5, 9);
    const rem = rng.int(1, div - 1);
    const a = div * quot + rem;
    const ans = `${quot} dư ${rem}`;
    const opts = Array.from(
      new Set([
        ans,
        `${quot} dư ${rem === 1 ? 2 : rem - 1}`,
        `${quot - 1} dư ${div + rem}`,
        `${quot + 1} dư ${rem}`,
      ])
    );
    return {
      ...q,
      id: variantId,
      prompt: `Phép chia ${a} : ${div} có thương và số dư là bao nhiêu?`,
      options: rng.shuffle(opts),
      correctAnswer: ans,
      hint: `Nhẩm bảng nhân ${div}: ${div} × ${quot} = ${div * quot}. Lấy ${a} - ${div * quot} để tìm số dư (số dư phải nhỏ hơn ${div})!`,
      explanation: `${a} : ${div} = ${quot} (dư ${rem}), vì ${div} × ${quot} + ${rem} = ${a} và ${rem} < ${div}.`,
    };
  }

  if (lower.includes('số dư lớn nhất')) {
    const div = rng.int(5, 9);
    const quot = rng.int(11, 18);
    const maxRem = div - 1;
    const ans = quot * div + maxRem;
    return {
      ...q,
      id: variantId,
      prompt: `Trong một phép chia cho ${div}, thương là ${quot} và số dư là số dư lớn nhất có thể. Tìm số bị chia:`,
      options: isChoice ? makeIntChoices(rng, ans, '', [quot * div + 1]) : undefined,
      correctAnswer: String(ans),
      hint: `Chia cho ${div} thì số dư lớn nhất là ${maxRem}. Số bị chia = Thương × Số chia + Số dư (${quot} × ${div} + ${maxRem}).`,
      explanation: `Số dư lớn nhất là ${div} - 1 = ${maxRem}. Số bị chia = ${quot} × ${div} + ${maxRem} = ${ans}.`,
    };
  }

  if (lower.includes('trung bình cộng của ba số')) {
    const avg = rng.int(15, 48);
    const d1 = rng.int(2, 9);
    const d2 = rng.int(1, 7);
    const x1 = avg - d1;
    const x2 = avg + d2;
    const x3 = avg * 3 - x1 - x2;
    return {
      ...q,
      id: variantId,
      prompt: `Tìm số trung bình cộng của ba số: ${x1}, ${x2} và ${x3}.`,
      options: makeIntChoices(rng, avg),
      correctAnswer: String(avg),
      hint: `Cộng cả 3 số lại (${x1} + ${x2} + ${x3} = ${avg * 3}) rồi chia cho 3 nhé!`,
      explanation: `(${x1} + ${x2} + ${x3}) : 3 = ${avg * 3} : 3 = ${avg}.`,
    };
  }

  if (lower.includes('trung bình cộng của hai số')) {
    const small = rng.int(14, 34);
    const diff = rng.int(2, 7) * 2;
    const big = small + diff;
    const avg = (small + big) / 2;
    return {
      ...q,
      id: variantId,
      prompt: `Trung bình cộng của hai số là ${avg}. Biết số lớn hơn số bé ${diff} đơn vị. Tìm số bé:`,
      options: makeIntChoices(rng, small, '', [big, avg - diff]),
      correctAnswer: String(small),
      hint: `Bước 1: Tổng hai số = ${avg} × 2 = ${avg * 2}. Bước 2: Số bé = (Tổng − Hiệu) : 2.`,
      explanation: `Tổng hai số = ${avg} × 2 = ${avg * 2}. Số bé = (${avg * 2} - ${diff}) : 2 = ${small}.`,
    };
  }

  if (lower.includes('tổng') && lower.includes('hiệu') && (lower.includes('số lớn') || lower.includes('số bé'))) {
    const askBig = lower.includes('số lớn');
    const small = rng.int(14, 42);
    const diff = rng.int(4, 16) * 2;
    const big = small + diff;
    const sum = big + small;
    const ans = askBig ? big : small;
    return {
      ...q,
      id: variantId,
      prompt: `Tổng của hai số là ${sum}, hiệu của hai số là ${diff}. Tìm ${askBig ? 'số lớn' : 'số bé'}:`,
      options: isChoice ? makeIntChoices(rng, ans, '', [askBig ? small : big]) : undefined,
      correctAnswer: String(ans),
      hint: askBig
        ? `Số lớn = (Tổng + Hiệu) : 2 = (${sum} + ${diff}) : 2.`
        : `Số bé = (Tổng − Hiệu) : 2 = (${sum} - ${diff}) : 2.`,
      explanation: askBig
        ? `Số lớn = (${sum} + ${diff}) : 2 = ${big}.`
        : `Số bé = (${sum} - ${diff}) : 2 = ${small}.`,
    };
  }

  if (lower.includes('chu vi') && lower.includes('chiều dài hơn chiều rộng')) {
    const w = rng.int(8, 18);
    const diff = rng.int(3, 8) * 2;
    const l = w + diff;
    const peri = (l + w) * 2;
    return {
      ...q,
      id: variantId,
      prompt: `Một mảnh vườn hình chữ nhật có chu vi ${peri} m, chiều dài hơn chiều rộng ${diff} m. Tính chiều dài mảnh vườn (m):`,
      options: isChoice ? makeIntChoices(rng, l) : undefined,
      correctAnswer: String(l),
      hint: `Nửa chu vi (Tổng dài + rộng) = ${peri} : 2 = ${l + w} m. Sau đó tính Chiều dài = (${l + w} + ${diff}) : 2.`,
      explanation: `Tổng dài và rộng = ${peri} : 2 = ${l + w} m. Chiều dài = (${l + w} + ${diff}) : 2 = ${l} (m).`,
    };
  }

  if (lower.includes('hai số chẵn liên tiếp')) {
    const small = rng.int(8, 28) * 2;
    const big = small + 2;
    const sum = small + big;
    const ans = `${small} và ${big}`;
    return {
      ...q,
      id: variantId,
      prompt: `Tổng hai số chẵn liên tiếp là ${sum}. Hai số đó là:`,
      options: rng.shuffle([ans, `${small - 2} và ${big + 2}`, `${small - 1} và ${big + 1}`, `${big} và ${big + 2}`]),
      correctAnswer: ans,
      hint: `Hai số chẵn liên tiếp hơn kém nhau 2 đơn vị (Hiệu = 2). Số bé = (${sum} - 2) : 2.`,
      explanation: `Số bé = (${sum} - 2) : 2 = ${small}; số lớn = ${small} + 2 = ${big}.`,
    };
  }

  if (lower.includes('viên bi') && lower.includes('cho')) {
    const give = rng.int(2, 6);
    const diff = give * 2 + rng.int(2, 6) * 2;
    const remainDiff = diff - give * 2;
    return {
      ...q,
      id: variantId,
      prompt: `An có nhiều hơn Bình ${diff} viên bi. Nếu An cho Bình ${give} viên bi thì lúc đó An còn nhiều hơn Bình mấy viên bi?`,
      options: makeIntChoices(rng, remainDiff, ' viên', [diff - give, diff + give]),
      correctAnswer: `${remainDiff} viên`,
      hint: `An bớt đi ${give} viên và Bình lại được thêm ${give} viên, nên khoảng cách giảm đi ${give} × 2 = ${give * 2} viên!`,
      explanation: `Hiệu số bi mới = ${diff} - ${give} - ${give} = ${remainDiff} (viên bi).`,
    };
  }

  if (lower.includes('tỉ số của hai số là')) {
    const unit = rng.int(5, 18);
    const p1 = rng.int(2, 4);
    const p2 = p1 + rng.int(1, 2);
    const sum = unit * (p1 + p2);
    const small = unit * p1;
    return {
      ...q,
      id: variantId,
      prompt: `Tổng hai số là ${sum}, tỉ số của hai số là ${p1}/${p2}. Tìm số bé:`,
      options: makeIntChoices(rng, small, '', [unit * p2]),
      correctAnswer: String(small),
      hint: `Tổng số phần = ${p1} + ${p2} = ${p1 + p2} phần. Giá trị 1 phần = ${sum} : ${p1 + p2}, rồi nhân ${p1} nhé!`,
      explanation: `Tổng số phần = ${p1 + p2}. Giá trị 1 phần = ${sum} : ${p1 + p2} = ${unit}. Số bé = ${unit} × ${p1} = ${small}.`,
    };
  }

  // Fractions Grade 4
  if (lower.includes('rút gọn phân số')) {
    const pairs = [
      [2, 3],
      [3, 4],
      [3, 5],
      [4, 5],
      [2, 5],
    ].filter(([n, d]) => `${n}/${d}` !== q.correctAnswer);
    const [sn, sd] = rng.pick(pairs);
    const k = rng.int(3, 7);
    const num = sn * k;
    const den = sd * k;
    const ans = `${sn}/${sd}`;
    const opts = Array.from(new Set([ans, `${sn * 2}/${sd * 2}`, `${sn}/${sd + 1}`, `${Math.max(1, sn - 1)}/${sd}`]));
    return {
      ...q,
      id: variantId,
      prompt: `Rút gọn phân số ${num}/${den} thành phân số tối giản:`,
      options: rng.shuffle(opts),
      correctAnswer: ans,
      hint: `Chia cả tử số và mẫu số của ${num}/${den} cho ${k} nhé!`,
      explanation: `${num} : ${k} = ${sn} và ${den} : ${k} = ${sd}, nên ${num}/${den} = ${ans}.`,
    };
  }

  if (/tính:\s*\d+\/\d+\s*([+×:])\s*\d+\/\d+/.test(lower)) {
    const opMatch = prompt.match(/(\d+)\/(\d+)\s*([+×:])\s*(\d+)\/(\d+)/)!;
    const fOp = opMatch[3];
    if (fOp === '+') {
      const cases = [
        { a: '1/2', b: '1/4', n1: 1, d1: 2, n2: 1, d2: 4, ans: '3/4', w: ['2/6', '1/6', '2/4'] },
        { a: '1/4', b: '1/2', n1: 1, d1: 4, n2: 1, d2: 2, ans: '3/4', w: ['2/6', '1/3', '1/2'] },
        { a: '1/2', b: '1/6', n1: 1, d1: 2, n2: 1, d2: 6, ans: '2/3', w: ['2/8', '1/3', '3/6'] },
        { a: '2/3', b: '1/6', n1: 2, d1: 3, n2: 1, d2: 6, ans: '5/6', w: ['3/9', '1/2', '4/6'] },
      ].filter((c) => c.ans !== q.correctAnswer);
      const pick = rng.pick(cases);
      const mult = pick.d2 / pick.d1;
      return {
        ...q,
        id: variantId,
        prompt: `Tính: ${pick.a} + ${pick.b} = ?`,
        fractionVisual: q.fractionVisual
          ? [
              { num: pick.n1, den: pick.d1, label: pick.a },
              { num: pick.n2, den: pick.d2, label: pick.b },
            ]
          : undefined,
        options: rng.shuffle([pick.ans, ...pick.w]),
        correctAnswer: pick.ans,
        hint: `Quy đồng mẫu số chung là ${pick.d2} (${pick.a} = ${pick.n1 * mult}/${pick.d2}), cộng tử số rồi rút gọn nhé!`,
        explanation: `${pick.a} + ${pick.b} = ${pick.n1 * mult}/${pick.d2} + ${pick.b} = ${pick.n1 * mult + pick.n2}/${pick.d2} = ${pick.ans}.`,
      };
    }
    if (fOp === '×') {
      const n1 = rng.int(1, 3);
      const d1 = rng.pick([4, 5]);
      const n2 = rng.int(2, 3);
      const d2 = rng.pick([3, 5, 7].filter((d) => d !== d1));
      const rawN = n1 * n2;
      const rawD = d1 * d2;
      const g = gcd(rawN, rawD);
      const ans = `${rawN / g}/${rawD / g}`;
      const opts = Array.from(new Set([ans, `${n1 + n2}/${d1 + d2}`, `${rawN}/${rawD + 2}`, `${Math.max(1, rawN / g - 1)}/${rawD / g + 1}`]));
      return {
        ...q,
        id: variantId,
        prompt: `Tính: ${n1}/${d1} × ${n2}/${d2} = ?`,
        options: rng.shuffle(opts),
        correctAnswer: ans,
        hint: `Nhân hai phân số: lấy tử số nhân tử số (${n1} × ${n2}), mẫu số nhân mẫu số (${d1} × ${d2}) rồi rút gọn nhé!`,
        explanation: `${n1}/${d1} × ${n2}/${d2} = ${rawN}/${rawD} = ${ans}.`,
      };
    }
    // Fraction division
    const cases = [
      { a: '2/3', b: '1/2', ans: '4/3', w: ['2/6', '3/4', '1/3'], step: '2/3 × 2/1 = 4/3' },
      { a: '3/5', b: '1/2', ans: '6/5', w: ['3/10', '5/6', '2/5'], step: '3/5 × 2/1 = 6/5' },
      { a: '3/4', b: '1/2', ans: '3/2', w: ['3/8', '2/3', '1/2'], step: '3/4 × 2/1 = 6/4 = 3/2' },
    ];
    const pick = rng.pick(cases);
    return {
      ...q,
      id: variantId,
      prompt: `Tính: ${pick.a} : ${pick.b} = ?`,
      options: rng.shuffle([pick.ans, ...pick.w]),
      correctAnswer: pick.ans,
      hint: `Chia hai phân số: lấy phân số thứ nhất nhân với phân số thứ hai ĐẢO NGƯỢC nhé!`,
      explanation: `${pick.a} : ${pick.b} = ${pick.step}.`,
    };
  }

  const fracOfQty = prompt.match(/tìm\s+(\d+)\/(\d+)\s+của\s+(\d+)\s*([a-zA-Z]*)/i);
  if (fracOfQty) {
    const den = rng.pick([3, 4, 5, 6]);
    const num = rng.int(2, den - 1);
    const unitPart = rng.int(6, 15);
    const total = den * unitPart;
    const ans = num * unitPart;
    const u = fracOfQty[4] ? ` ${fracOfQty[4]}` : '';
    return {
      ...q,
      id: variantId,
      prompt: `Tìm ${num}/${den} của ${total}${u}:`,
      options: makeIntChoices(rng, ans, u, [unitPart]),
      correctAnswer: `${ans}${u}`,
      hint: `Lấy ${total} chia cho ${den} để tìm 1 phần, rồi nhân với ${num} nhé!`,
      explanation: `${total} : ${den} × ${num} = ${unitPart} × ${num} = ${ans}${u}.`,
    };
  }

  // Percentages Grade 5
  if (/tìm\s+\d+%\s+của\s+\d+/i.test(prompt)) {
    const pct = rng.pick([10, 20, 25, 40, 50]);
    const base = rng.pick([80, 120, 160, 200, 240, 300, 400]);
    const ans = (base * pct) / 100;
    return {
      ...q,
      id: variantId,
      prompt: `Tìm ${pct}% của ${base}:`,
      options: makeIntChoices(rng, ans),
      correctAnswer: String(ans),
      hint: `Lấy ${base} chia 100 rồi nhân với ${pct} (hoặc ${base} × ${pct} : 100) nhé!`,
      explanation: `${pct}% của ${base} = ${base} × ${pct} : 100 = ${ans}.`,
    };
  }

  if (lower.includes('tỉ số phần trăm của số bạn nữ')) {
    const total = rng.pick([20, 25, 40, 50]);
    const pct = rng.pick([40, 44, 48, 52, 55, 60].filter((p) => (total * p) % 100 === 0 && `${p}%` !== q.correctAnswer));
    const girls = (total * pct) / 100;
    return {
      ...q,
      id: variantId,
      prompt: `Lớp 5A có ${total} học sinh, trong đó có ${girls} bạn nữ. Tỉ số phần trăm của số bạn nữ so với cả lớp là:`,
      options: makeIntChoices(rng, pct, '%'),
      correctAnswer: `${pct}%`,
      hint: `Lấy số bạn nữ chia tổng số học sinh (${girls} : ${total}), rồi nhân 100 và thêm ký hiệu % nhé!`,
      explanation: `${girls} : ${total} = ${fmtViDec(pct / 100)} = ${pct}%.`,
    };
  }

  if (lower.includes('giảm giá')) {
    const pct = rng.pick([10, 20, 25]);
    const price = rng.pick([120000, 160000, 200000, 300000]);
    const finalPrice = (price * (100 - pct)) / 100;
    return {
      ...q,
      id: variantId,
      prompt: `Một chiếc cặp sách giá ${fmtSpaceThousands(price)} đồng được giảm giá ${pct}%. Giá bán sau khi giảm là:`,
      options: makeIntChoices(rng, finalPrice, ' đồng', [(price * pct) / 100, price - pct * 1000], true),
      correctAnswer: `${fmtSpaceThousands(finalPrice)} đồng`,
      hint: `Số tiền được giảm = ${pct}% của ${fmtSpaceThousands(price)} = ${fmtSpaceThousands((price * pct) / 100)} đồng. Lấy giá gốc trừ số tiền giảm nhé!`,
      explanation: `Giá bán sau khi giảm = ${fmtSpaceThousands(price)} × ${100 - pct}% = ${fmtSpaceThousands(finalPrice)} (đồng).`,
    };
  }

  if (lower.includes('lãi') && lower.includes('giá vốn')) {
    const pct = rng.pick([10, 20, 25]);
    const cost = rng.pick([200000, 250000, 400000]);
    const sell = (cost * (100 + pct)) / 100;
    return {
      ...q,
      id: variantId,
      prompt: `Một cửa hàng bán một món đồ được ${fmtSpaceThousands(sell)} đồng, lãi ${pct}% so với giá vốn. Giá vốn món đồ đó là:`,
      options: makeIntChoices(rng, cost, ' đồng', [sell - (sell * pct) / 100], true),
      correctAnswer: `${fmtSpaceThousands(cost)} đồng`,
      hint: `Giá bán ứng với 100% + ${pct}% = ${100 + pct}% giá vốn. Lấy ${fmtSpaceThousands(sell)} chia ${100 + pct} rồi nhân 100 nhé!`,
      explanation: `${fmtSpaceThousands(sell)} đồng ứng với ${100 + pct}% giá vốn. Giá vốn = ${fmtSpaceThousands(sell)} : ${100 + pct} × 100 = ${fmtSpaceThousands(cost)} (đồng).`,
    };
  }

  // Motion Grade 5
  if (lower.includes('ngược chiều') && lower.includes('gặp nhau')) {
    const v1 = rng.pick([40, 45, 50, 55]);
    const v2 = rng.pick([30, 35, 40]);
    const hrs = rng.pick([2, 3]);
    const dist = (v1 + v2) * hrs;
    const startH = rng.pick([6, 7, 8]);
    const meetH = startH + hrs;
    return {
      ...q,
      id: variantId,
      prompt: `Hai thành phố A và B cách nhau ${dist} km. Lúc ${startH} giờ, ô tô đi từ A với vận tốc ${v1} km/giờ và xe máy đi từ B ngược chiều với vận tốc ${v2} km/giờ. Hai xe gặp nhau lúc mấy giờ?`,
      options: rng.shuffle([`${meetH} giờ`, `${meetH - 1} giờ`, `${meetH} giờ 30 phút`, `${meetH + 1} giờ`]),
      correctAnswer: `${meetH} giờ`,
      hint: `Tổng vận tốc hai xe = ${v1} + ${v2} = ${v1 + v2} km/giờ. Thời gian đi đến lúc gặp = ${dist} : ${v1 + v2}.`,
      explanation: `Thời gian gặp nhau = ${dist} : (${v1} + ${v2}) = ${hrs} giờ. Hai xe gặp nhau lúc ${startH} + ${hrs} = ${meetH} giờ.`,
    };
  }

  if (lower.includes('km/giờ') || (lower.includes('quãng đường') && lower.includes('vận tốc'))) {
    const askSpeed = lower.includes('vận tốc của');
    const v = rng.pick([35, 40, 45, 50, 60]);
    const t = rng.int(2, 5);
    const s = v * t;
    const hasUnit = /[a-z]/i.test(q.correctAnswer);
    if (askSpeed) {
      const suf = hasUnit ? ' km/giờ' : '';
      return {
        ...q,
        id: variantId,
        prompt: `Một đoàn tàu đi quãng đường ${s} km hết ${t} giờ. Vận tốc của đoàn tàu là:`,
        options: makeIntChoices(rng, v, suf),
        correctAnswer: `${v}${suf}`,
        hint: `Vận tốc = Quãng đường : Thời gian (${s} : ${t}).`,
        explanation: `Vận tốc = ${s} : ${t} = ${v} (km/giờ).`,
      };
    }
    const suf = hasUnit ? ' km' : '';
    return {
      ...q,
      id: variantId,
      prompt: `Một ô tô đi với vận tốc ${v} km/giờ trong ${t} giờ. Quãng đường ô tô đi được là:`,
      options: makeIntChoices(rng, s, suf),
      correctAnswer: `${s}${suf}`,
      hint: `Quãng đường = Vận tốc × Thời gian (${v} × ${t}).`,
      explanation: `Quãng đường = ${v} × ${t} = ${s} (km).`,
    };
  }

  // Remaining Grade 1–4 Word Problems
  if (lower.includes('số lớn nhất trong các số')) {
    const nums = new Set<number>();
    while (nums.size < 4) nums.add(rng.int(11, 89));
    const arr = Array.from(nums);
    const maxN = Math.max(...arr);
    return {
      ...q,
      id: variantId,
      prompt: `Số lớn nhất trong các số: ${arr.join(', ')} là số nào?`,
      options: rng.shuffle(arr.map(String)),
      correctAnswer: String(maxN),
      hint: 'So sánh chữ số hàng chục trước; nếu hàng chục bằng nhau thì so sánh chữ số hàng đơn vị nhé!',
      explanation: `Trong 4 số trên, ${maxN} là số lớn nhất.`,
    };
  }

  if (lower.includes('số liền sau')) {
    const n = rng.pick([19, 29, 39, 49, 59, 79, 89]);
    return {
      ...q,
      id: variantId,
      prompt: `Số liền sau của số ${n} là số nào?`,
      options: rng.shuffle([String(n - 1), String(n + 1), String(n + 2), String(n - 9)]),
      correctAnswer: String(n + 1),
      hint: `Muốn tìm số liền sau của ${n}, con lấy ${n} cộng thêm 1 nhé!`,
      explanation: `${n} + 1 = ${n + 1}. Vậy số liền sau của ${n} là ${n + 1}.`,
    };
  }

  if (lower.includes('dãy số:')) {
    const start = rng.int(1, 6);
    const step = rng.pick([2, 3, 4, 5]);
    const seq = [start, start + step, start + step * 2, start + step * 3];
    const ans = start + step * 4;
    return {
      ...q,
      id: variantId,
      prompt: `Tìm số tiếp theo trong dãy số: ${seq.join(', ')}, ...`,
      options: makeIntChoices(rng, ans),
      correctAnswer: String(ans),
      hint: `Mỗi số đứng sau lớn hơn số đứng liền trước ${step} đơn vị. Con lấy ${seq[3]} + ${step} nhé!`,
      explanation: `Quy luật cộng thêm ${step}: ${seq[3]} + ${step} = ${ans}.`,
    };
  }

  if (lower.includes('xếp hàng') && lower.includes('đứng trước')) {
    const front = rng.int(2, 5);
    const back = rng.int(2, 6);
    const ans = front + 1 + back;
    return {
      ...q,
      id: variantId,
      prompt: `Khi xếp hàng vào lớp, đứng trước Minh có ${front} bạn và đứng sau Minh có ${back} bạn. Hỏi hàng đó có tất cả bao nhiêu bạn?`,
      visual: `${'👦'.repeat(front)}  [Minh]  ${'👧'.repeat(back)}`,
      options: makeIntChoices(rng, ans, ' bạn', [front + back]),
      correctAnswer: `${ans} bạn`,
      hint: `Đừng quên cộng thêm cả chính bạn Minh (1 bạn) ở giữa hàng nhé!`,
      explanation: `Tổng số bạn = ${front} (trước) + 1 (Minh) + ${back} (sau) = ${ans} bạn.`,
    };
  }

  if (prompt.includes('🍎') && prompt.includes('🍌')) {
    const apple = rng.int(3, 8);
    const banana = rng.pick([4, 6, 8, 9].filter((b) => b !== apple && b !== Number(q.correctAnswer)));
    return {
      ...q,
      id: variantId,
      prompt: `Biết: 🍎 + 🍎 = ${apple * 2} và 🍎 + 🍌 = ${apple + banana}. Hỏi 🍌 bằng mấy?`,
      correctAnswer: String(banana),
      options: isChoice ? makeIntChoices(rng, banana) : undefined,
      hint: `Hai quả táo bằng ${apple * 2} nên 1 quả táo bằng ${apple}. Vậy ${apple} + 🍌 = ${apple + banana}!`,
      explanation: `🍎 = ${apple} (vì ${apple} + ${apple} = ${apple * 2}). Suy ra 🍌 = ${apple + banana} - ${apple} = ${banana}.`,
    };
  }

  if (lower.includes('hôm nay là thứ')) {
    const days = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
    const startIdx = rng.int(0, 3);
    const add = rng.int(2, 3);
    const ans = days[(startIdx + add) % 7];
    const opts = Array.from(new Set([ans, days[(startIdx + add - 1) % 7], days[(startIdx + add + 1) % 7], days[(startIdx + 1) % 7]]));
    return {
      ...q,
      id: variantId,
      prompt: `Hôm nay là ${days[startIdx]}. Hỏi ${add} ngày nữa là thứ mấy?`,
      options: rng.shuffle(opts),
      correctAnswer: ans,
      hint: `Đếm tiếp ${add} ngày kể từ ${days[startIdx]} nhé!`,
      explanation: `Từ ${days[startIdx]} đếm thêm ${add} ngày là ${ans}.`,
    };
  }

  if (lower.includes('nhiều hơn lớp')) {
    const a = rng.int(26, 36);
    const d = rng.int(4, 9);
    const ans = a + d;
    return {
      ...q,
      id: variantId,
      prompt: `Lớp 2A có ${a} học sinh, lớp 2B có nhiều hơn lớp 2A là ${d} học sinh. Lớp 2B có bao nhiêu học sinh?`,
      options: makeIntChoices(rng, ans, ' học sinh', [a - d]),
      correctAnswer: `${ans} học sinh`,
      hint: `Bài toán "nhiều hơn" ta thực hiện phép cộng: ${a} + ${d}.`,
      explanation: `Số học sinh lớp 2B là: ${a} + ${d} = ${ans} (học sinh).`,
    };
  }

  if (lower.includes('đổi đơn vị') && lower.includes('dm')) {
    const dm = rng.pick([3, 5, 6, 7, 8, 9]);
    const cm = dm * 10;
    return {
      ...q,
      id: variantId,
      prompt: `Đổi đơn vị: ${dm} dm = ... cm?`,
      options: rng.shuffle([`${dm} cm`, `${cm} cm`, `${dm * 100} cm`, `${10 + dm} cm`]),
      correctAnswer: `${cm} cm`,
      hint: '1 dm = 10 cm.',
      explanation: `Vì 1 dm = 10 cm nên ${dm} dm = ${cm} cm.`,
    };
  }

  if (lower.includes('đổi đơn vị') && lower.includes('tấn')) {
    const tons = rng.int(2, 7);
    const kg = rng.int(15, 85);
    const ans = tons * 1000 + kg;
    return {
      ...q,
      id: variantId,
      prompt: `Đổi đơn vị: ${tons} tấn ${kg} kg = ... kg (Chỉ nhập số)`,
      correctAnswer: String(ans),
      options: isChoice ? makeIntChoices(rng, ans) : undefined,
      hint: `1 tấn = 1 000 kg nên ${tons} tấn = ${tons * 1000} kg, rồi cộng thêm ${kg} kg nhé!`,
      explanation: `${tons} tấn ${kg} kg = ${tons * 1000} + ${kg} = ${ans} kg.`,
    };
  }

  if (lower.includes('chuyển tổng')) {
    const val = rng.pick([2, 5]);
    const times = rng.pick([3, 4, 5, 6].filter((t) => `${val} × ${t}` !== q.correctAnswer));
    const sumStr = Array(times).fill(val).join(' + ');
    const ans = `${val} × ${times}`;
    return {
      ...q,
      id: variantId,
      prompt: `Chuyển tổng ${sumStr} thành phép nhân đúng:`,
      options: rng.shuffle([ans, `${val} × ${times - 1}`, `${val} × ${times + 1}`, `${val} + ${times}`]),
      correctAnswer: ans,
      hint: `Đếm xem số ${val} được cộng lặp lại mấy lần nhé!`,
      explanation: `Số ${val} được lấy ${times} lần, viết thành phép nhân là ${ans} = ${val * times}.`,
    };
  }

  if (lower.includes('chia đều cho')) {
    const kids = rng.pick([2, 5]);
    const each = rng.pick([4, 6, 8, 9]);
    const total = kids * each;
    return {
      ...q,
      id: variantId,
      prompt: `Có ${total} chiếc kẹo chia đều cho ${kids} bạn. Mỗi bạn được mấy chiếc kẹo?`,
      visual: `🍬 ${total} chiếc  ÷  ${kids} bạn`,
      options: makeIntChoices(rng, each, ' chiếc'),
      correctAnswer: `${each} chiếc`,
      hint: `Chia đều thì làm phép chia: ${total} : ${kids}.`,
      explanation: `Mỗi bạn nhận được: ${total} : ${kids} = ${each} (chiếc kẹo).`,
    };
  }

  if (lower.includes('mỗi hộp có')) {
    const perBox = grade === 2 ? 5 : rng.int(6, 12);
    const boxes = rng.int(4, 9);
    const ans = perBox * boxes;
    const item = lower.includes('bánh') ? 'chiếc' : 'bút chì';
    return {
      ...q,
      id: variantId,
      prompt: `Mỗi hộp có ${perBox} ${item === 'chiếc' ? 'chiếc bánh' : 'bút chì'}. Hỏi ${boxes} hộp như thế có tất cả bao nhiêu ${item === 'chiếc' ? 'chiếc bánh' : 'bút chì'}?`,
      options: makeIntChoices(rng, ans, ` ${item}`),
      correctAnswer: `${ans} ${item}`,
      hint: `Lấy số lượng trong 1 hộp (${perBox}) nhân với ${boxes} hộp nhé!`,
      explanation: `${boxes} hộp có tất cả: ${perBox} × ${boxes} = ${ans} (${item}).`,
    };
  }

  if (lower.includes('hơn em bao nhiêu tuổi')) {
    const older = rng.int(10, 15);
    const younger = rng.int(4, older - 3);
    const yrs = rng.int(3, 8);
    const diff = older - younger;
    return {
      ...q,
      id: variantId,
      prompt: `Năm nay chị ${older} tuổi, em ${younger} tuổi. Hỏi ${yrs} năm nữa chị hơn em bao nhiêu tuổi?`,
      options: makeIntChoices(rng, diff, ' tuổi', [diff + yrs, older + younger], false, 1),
      correctAnswer: `${diff} tuổi`,
      hint: `Mỗi năm cả hai chị em đều tăng thêm 1 tuổi nên hiệu số tuổi không bao giờ đổi!`,
      explanation: `Hiệu số tuổi luôn không đổi: ${older} - ${younger} = ${diff} (tuổi).`,
    };
  }

  if (lower.includes('cưa một khúc gỗ')) {
    const pieces = rng.pick([5, 6, 7]);
    const cuts = pieces - 1;
    return {
      ...q,
      id: variantId,
      prompt: `Bác thợ mộc cưa một khúc gỗ dài thành ${pieces} đoạn bằng nhau. Hỏi bác cần phải cưa mấy nhát?`,
      visual: `🪵 ${' | '.repeat(cuts)} → ${pieces} đoạn`,
      options: rng.shuffle([`${cuts} nhát`, `${pieces} nhát`, `${pieces + 1} nhát`, `${cuts - 1} nhát`]),
      correctAnswer: `${cuts} nhát`,
      hint: 'Cưa 1 nhát được 2 đoạn, cưa 2 nhát được 3 đoạn... Số nhát cưa luôn ít hơn số đoạn là 1!',
      explanation: `Số nhát cưa = ${pieces} - 1 = ${cuts} nhát.`,
    };
  }

  if (lower.includes('quyển vở hết')) {
    const n1 = rng.pick([3, 4, 5]);
    const unitPrice = rng.pick([6000, 7000, 8000, 9000]);
    const cost1 = n1 * unitPrice;
    const n2 = rng.pick([6, 7, 8, 9]);
    const cost2 = n2 * unitPrice;
    return {
      ...q,
      id: variantId,
      prompt: `Mua ${n1} quyển vở hết ${fmtSpaceThousands(cost1)} đồng. Hỏi mua ${n2} quyển vở như thế hết bao nhiêu tiền?`,
      options: makeIntChoices(rng, cost2, ' đồng', [(n2 - 1) * unitPrice, (n2 + 1) * unitPrice], true),
      correctAnswer: `${fmtSpaceThousands(cost2)} đồng`,
      hint: `Bước 1 (Rút về đơn vị): Giá 1 quyển vở = ${fmtSpaceThousands(cost1)} : ${n1} = ${fmtSpaceThousands(unitPrice)} đồng. Bước 2: Nhân với ${n2}!`,
      explanation: `Giá 1 quyển vở: ${fmtSpaceThousands(cost1)} : ${n1} = ${fmtSpaceThousands(unitPrice)} đồng. Mua ${n2} quyển hết: ${fmtSpaceThousands(unitPrice)} × ${n2} = ${fmtSpaceThousands(cost2)} đồng.`,
    };
  }

  if (lower.includes('bao gạo thứ nhất')) {
    const first = rng.int(12, 24);
    const k = rng.pick([2, 3, 4]);
    const total = first + first * k;
    return {
      ...q,
      id: variantId,
      prompt: `Bao gạo thứ nhất nặng ${first} kg. Bao thứ hai nặng gấp ${k} lần bao thứ nhất. Cả hai bao nặng bao nhiêu kg?`,
      options: makeIntChoices(rng, total, ' kg', [first * k]),
      correctAnswer: `${total} kg`,
      hint: `Tính cân nặng bao thứ hai trước (${first} × ${k} = ${first * k} kg), rồi cộng thêm bao thứ nhất (${first} kg) nhé!`,
      explanation: `Bao thứ hai nặng ${first} × ${k} = ${first * k} kg. Cả hai bao nặng ${first} + ${first * k} = ${total} kg.`,
    };
  }

  return null;
}

// ============================================================
// 2. VIETNAMESE SAME-SKILL SIBLING & POOL CLASSIFIER
// ============================================================
type VnBucket =
  | 'vn_spell_ck'
  | 'vn_spell_gen'
  | 'vn_antonym'
  | 'vn_synonym'
  | 'vn_word_class'
  | 'vn_idiom'
  | 'vn_punct_sent'
  | 'vn_rhetoric_grammar'
  | 'vn_general';

const EXTRA_VN_SIBLINGS: Record<Grade, Array<Omit<Question, 'id'> & { bucket: VnBucket }>> = {
  1: [
    {
      bucket: 'vn_spell_ck',
      type: 'choice',
      prompt: 'Điền "c" hay "k" vào chỗ chấm: "...ái kéo"',
      spelling: { word: 'cái', onset: 'c', rhyme: 'ai', tone: 'sắc (´)', speakSteps: 'cờ, ai, cai, sắc, cái' },
      options: ['c', 'k'],
      correctAnswer: 'c',
      hint: 'Chữ đứng sau là nguyên âm "a" (cái)! Chỉ trước i, e, ê mới viết chữ k nhé.',
      explanation: 'Trước "a" phải viết chữ "c" → "cái kéo".',
      speechLang: 'vi-VN',
    },
    {
      bucket: 'vn_spell_ck',
      type: 'choice',
      prompt: 'Điền "c" hay "k" vào chỗ chấm: "...ể chuyện"',
      spelling: { word: 'kể', onset: 'k', rhyme: 'ê', tone: 'hỏi (ˀ)', speakSteps: 'ca, ê, kê, hỏi, kể' },
      options: ['c', 'k'],
      correctAnswer: 'k',
      hint: 'Chữ đứng ngay phía sau là chữ "ê"!',
      explanation: 'Trước i, e, ê luôn viết chữ "k" → "kể chuyện".',
      speechLang: 'vi-VN',
    },
    {
      bucket: 'vn_spell_ck',
      type: 'choice',
      prompt: 'Điền "ng" hay "ngh" vào chỗ chấm: "củ ...ệ vàng"',
      spelling: { word: 'nghệ', onset: 'ngh', rhyme: 'ê', tone: 'nặng (.)', speakSteps: 'ngờ ghép, ê, nghê, nặng, nghệ' },
      options: ['ng', 'ngh'],
      correctAnswer: 'ngh',
      hint: 'Chữ đứng ngay sau chỗ chấm là nguyên âm "ê"!',
      explanation: 'Trước i, e, ê bắt buộc viết "ngh" → "củ nghệ vàng".',
      speechLang: 'vi-VN',
    },
    {
      bucket: 'vn_spell_ck',
      type: 'choice',
      prompt: 'Điền "g" hay "gh" vào chỗ chấm: "con ...à trống"',
      spelling: { word: 'gà', onset: 'g', rhyme: 'a', tone: 'huyền (`)', speakSteps: 'gờ đơn, a, ga, huyền, gà' },
      options: ['g', 'gh'],
      correctAnswer: 'g',
      hint: 'Chữ đứng sau là chữ "a" (chỉ trước i, e, ê mới dùng gh)!',
      explanation: 'Trước "a" dùng "g" → "con gà trống".',
      speechLang: 'vi-VN',
    },
  ],
  2: [
    {
      bucket: 'vn_punct_sent',
      type: 'choice',
      prompt: 'Chọn câu đặt dấu phẩy ĐÚNG:',
      options: [
        'Trong cặp sách của em có sách, vở, bút chì và thước kẻ.',
        'Trong cặp, sách của em có sách vở bút chì và thước kẻ.',
        'Trong cặp sách của em, có sách vở, bút chì và thước kẻ.',
        'Trong, cặp sách của em có sách vở bút chì và thước kẻ.',
      ],
      correctAnswer: 'Trong cặp sách của em có sách, vở, bút chì và thước kẻ.',
      hint: 'Dấu phẩy dùng để ngăn cách tên các đồ dùng học tập được liệt kê cạnh nhau.',
      explanation: 'Dấu phẩy ngăn cách các từ cùng loại: sách, vở, bút chì.',
      speechLang: 'vi-VN',
    },
  ],
  3: [
    {
      bucket: 'vn_rhetoric_grammar',
      type: 'choice',
      prompt: 'Câu nào dưới đây có sử dụng biện pháp SO SÁNH?',
      options: [
        'Vầng trăng rằm tròn vành vạnh như chiếc đĩa bạc.',
        'Đêm rằm trăng sáng tỏ khắp sân nhà.',
        'Các bạn nhỏ rước đèn dưới ánh trăng.',
        'Ánh trăng chiếu qua vòm lá bưởi.',
      ],
      correctAnswer: 'Vầng trăng rằm tròn vành vạnh như chiếc đĩa bạc.',
      hint: 'Tìm câu có từ "như" đối chiếu hai sự vật có nét giống nhau.',
      explanation: 'Vầng trăng tròn được so sánh với chiếc đĩa bạc qua từ "như".',
      speechLang: 'vi-VN',
    },
    {
      bucket: 'vn_rhetoric_grammar',
      type: 'choice',
      prompt: 'Câu nào dưới đây sử dụng biện pháp NHÂN HÓA?',
      options: [
        'Chị gió mùa xuân thì thầm trò chuyện cùng vòm lá non.',
        'Gió mùa xuân thổi nhẹ qua vườn cây.',
        'Buổi sáng mùa xuân thời tiết rất ấm áp.',
        'Lá non mọc xanh trên các cành cây.',
      ],
      correctAnswer: 'Chị gió mùa xuân thì thầm trò chuyện cùng vòm lá non.',
      hint: 'Tìm câu gọi sự vật bằng từ chỉ người ("Chị") và tả hoạt động giống người ("thì thầm trò chuyện").',
      explanation: 'Gió được gọi là "Chị" và biết "thì thầm trò chuyện" như con người → Nhân hóa.',
      speechLang: 'vi-VN',
    },
    {
      bucket: 'vn_punct_sent',
      type: 'choice',
      prompt: 'Câu nào dưới đây là CÂU KHIẾN (nêu lời đề nghị, yêu cầu)?',
      options: [
        'Chúng mình cùng nhặt rác giữ sạch sân trường nhé!',
        'Sân trường mình hôm nay sạch đẹp quá!',
        'Lớp nào trực nhật sân trường hôm nay?',
        'Các bạn học sinh đang quét dọn sân trường.',
      ],
      correctAnswer: 'Chúng mình cùng nhặt rác giữ sạch sân trường nhé!',
      hint: 'Câu khiến thường có từ "hãy, đừng, chớ, nhé, đi" để rủ bạn hoặc nêu đề nghị.',
      explanation: 'Câu có từ "nhé!" ở cuối dùng để rủ và đề nghị bạn cùng làm việc tốt → Câu khiến.',
      speechLang: 'vi-VN',
    },
  ],
  4: [
    {
      bucket: 'vn_word_class',
      type: 'choice',
      prompt: 'Từ nào dưới đây là TỪ LÁY?',
      options: ['lấp lánh', 'học hành', 'nhà cửa', 'cây cối'],
      correctAnswer: 'lấp lánh',
      hint: 'Từ láy lặp âm đầu "l" để gợi tả ánh sáng; còn 3 từ kia có cả hai tiếng đều mang nghĩa riêng (từ ghép).',
      explanation: '"lấp lánh" là từ láy âm đầu "l"; học hành, nhà cửa, cây cối là từ ghép tổng hợp.',
      speechLang: 'vi-VN',
    },
    {
      bucket: 'vn_rhetoric_grammar',
      type: 'choice',
      prompt: 'Xác định CHỦ NGỮ trong câu: "Dưới ánh nắng mai, những bông hoa cúc nở vàng rực."',
      options: ['Dưới ánh nắng mai', 'những bông hoa cúc', 'nở vàng rực', 'ánh nắng mai'],
      correctAnswer: 'những bông hoa cúc',
      hint: 'Đặt câu hỏi: "Cái gì nở vàng rực?" (Phần "Dưới ánh nắng mai" đứng trước dấu phẩy là trạng ngữ).',
      explanation: '"những bông hoa cúc" là chủ ngữ; "nở vàng rực" là vị ngữ.',
      speechLang: 'vi-VN',
    },
    {
      bucket: 'vn_rhetoric_grammar',
      type: 'choice',
      prompt: 'Trạng ngữ trong câu "Nhờ chăm chỉ luyện chữ, Lan viết bài ngày càng sạch đẹp." chỉ điều gì?',
      options: ['Nguyên nhân', 'Thời gian', 'Nơi chốn', 'Phương tiện'],
      correctAnswer: 'Nguyên nhân',
      hint: 'Chú ý từ "Nhờ..." giải thích lý do vì sao Lan viết ngày càng đẹp.',
      explanation: '"Nhờ chăm chỉ luyện chữ" là trạng ngữ chỉ nguyên nhân.',
      speechLang: 'vi-VN',
    },
  ],
  5: [
    {
      bucket: 'vn_rhetoric_grammar',
      type: 'choice',
      prompt: 'Từ "đá" trong "hòn đá cuội" và "đá quả bóng" là hiện tượng gì?',
      options: ['Từ đồng âm', 'Từ đa nghĩa', 'Từ đồng nghĩa', 'Từ trái nghĩa'],
      correctAnswer: 'Từ đồng âm',
      hint: 'Một từ là danh từ chỉ viên đá, một từ là động từ dùng chân sút bóng — nghĩa không hề liên quan nhau!',
      explanation: 'Hai từ phát âm giống nhau nhưng nghĩa hoàn toàn khác nhau → Từ đồng âm.',
      speechLang: 'vi-VN',
    },
    {
      bucket: 'vn_rhetoric_grammar',
      type: 'choice',
      prompt: 'Từ "chân" trong "đôi chân bé", "chân bàn", "chân núi" là hiện tượng gì?',
      options: ['Từ đa nghĩa', 'Từ đồng âm', 'Từ láy', 'Từ trái nghĩa'],
      correctAnswer: 'Từ đa nghĩa',
      hint: 'Cả 3 từ đều chỉ bộ phận ở dưới cùng dùng để nâng đỡ.',
      explanation: 'Có chung nét nghĩa bộ phận dưới cùng nâng đỡ vật → Từ đa nghĩa.',
      speechLang: 'vi-VN',
    },
    {
      bucket: 'vn_rhetoric_grammar',
      type: 'choice',
      prompt: 'Câu nào dưới đây là CÂU GHÉP?',
      options: [
        'Mặt trời vừa nhô lên, sương mù đã tan dần trên đỉnh núi.',
        'Buổi sáng sớm, sương mù giăng kín trên đỉnh núi.',
        'Mặt trời nhô lên và chiếu những tia nắng ấm áp.',
        'Trên sườn đồi, đàn bò đang thong thả gặm cỏ.',
      ],
      correctAnswer: 'Mặt trời vừa nhô lên, sương mù đã tan dần trên đỉnh núi.',
      hint: 'Tìm câu có đủ 2 cụm Chủ ngữ – Vị ngữ riêng biệt!',
      explanation: 'Vế 1: Mặt trời (CN) / vừa nhô lên (VN); Vế 2: sương mù (CN) / đã tan dần... (VN) → Câu ghép.',
      speechLang: 'vi-VN',
    },
  ],
};

const VN_ORDER_SENTENCES: Record<Grade, string[][]> = {
  1: [
    ['Chim', 'đậu', 'trên', 'cành.'],
    ['Em', 'rất', 'yêu', 'mẹ.'],
    ['Bé', 'chăm', 'học', 'bài.'],
    ['Hoa', 'nở', 'rực', 'rỡ.'],
  ],
  2: [
    ['Đàn cá', 'bơi lội', 'dưới', 'ao.'],
    ['Bạn Lan', 'quét lớp', 'sạch', 'sẽ.'],
    ['Mặt trời', 'tỏa nắng', 'ấm', 'áp.'],
    ['Chúng em', 'xếp hàng', 'ngay', 'ngắn.'],
  ],
  3: [
    ['Những bông hoa', 'khoe sắc', 'trong', 'vườn.'],
    ['Đàn chim én', 'chao liệng', 'giữa', 'trời xuân.'],
    ['Tiếng suối', 'chảy', 'róc rách', 'qua khe đá.'],
    ['Các bạn nhỏ', 'hào hứng', 'đọc sách', 'ở thư viện.'],
  ],
  4: [
    ['Bình minh', 'nhuộm hồng', 'cả', 'khu rừng.'],
    ['Cánh đồng lúa', 'trải dài', 'bát ngát', 'tận chân trời.'],
    ['Nhờ kiên trì,', 'Minh', 'đã giải được', 'bài toán khó.'],
    ['Mùa thu đến,', 'bầu trời', 'xanh trong', 'và cao vời vợi.'],
  ],
  5: [
    ['Sau cơn mưa,', 'con đường làng', 'sáng bóng', 'dưới nắng.'],
    ['Tuy trời mưa to', 'nhưng các bạn', 'vẫn đến lớp', 'đúng giờ.'],
    ['Gió vừa thổi nhẹ,', 'những cánh hoa', 'đã khẽ', 'rung rinh.'],
    ['Chúng em', 'chung tay', 'trồng cây xanh', 'bảo vệ môi trường.'],
  ],
};

function classifyVnQuestion(q: Question): VnBucket {
  const p = `${q.prompt} ${q.hint || ''}`.toLowerCase();
  if (/điền\s+"(?:c|k|g|gh|ng|ngh)"|luật\s+c\/k|trước i, e, ê/.test(p)) return 'vn_spell_ck';
  if (p.includes('chính tả') || /điền\s+"(?:s|x|l|n|ch|tr)"|thanh hỏi|vần\s+"/.test(p)) return 'vn_spell_gen';
  if (p.includes('trái nghĩa') || p.includes('ngược lại') || p.includes('trái ngược')) return 'vn_antonym';
  if (p.includes('đồng nghĩa') || p.includes('cùng nghĩa') || p.includes('gần nghĩa') || p.includes('tránh lặp từ')) {
    return 'vn_synonym';
  }
  if (
    p.includes('sự vật') ||
    p.includes('hoạt động') ||
    p.includes('đặc điểm') ||
    p.includes('danh từ') ||
    p.includes('động từ') ||
    p.includes('tính từ') ||
    p.includes('từ loại') ||
    p.includes('nhóm từ') ||
    p.includes('từ láy') ||
    p.includes('từ ghép')
  ) {
    return 'vn_word_class';
  }
  if (p.includes('tục ngữ') || p.includes('thành ngữ') || p.includes('khuyên')) return 'vn_idiom';
  if (
    p.includes('dấu câu') ||
    p.includes('dấu phẩy') ||
    p.includes('dấu chấm') ||
    p.includes('ngoặc kép') ||
    p.includes('hai chấm') ||
    p.includes('câu khiến') ||
    p.includes('câu cảm') ||
    p.includes('câu giới thiệu')
  ) {
    return 'vn_punct_sent';
  }
  if (
    p.includes('so sánh') ||
    p.includes('nhân hóa') ||
    p.includes('điệp') ||
    p.includes('chủ ngữ') ||
    p.includes('vị ngữ') ||
    p.includes('trạng ngữ') ||
    p.includes('đồng âm') ||
    p.includes('đa nghĩa') ||
    p.includes('nghĩa chuyển') ||
    p.includes('câu ghép') ||
    p.includes('liên kết') ||
    p.includes('kết từ') ||
    p.includes('tuy ... nhưng')
  ) {
    return 'vn_rhetoric_grammar';
  }
  return 'vn_general';
}

function buildVietnameseSameFormatVariant(
  q: Question,
  grade: Grade,
  rng: Rng,
  variantId: string,
  excludePrompts: Set<string>
): Question | null {
  if (q.type === 'order') {
    const candidates = VN_ORDER_SENTENCES[grade].filter((toks) => toks.join(' ') !== q.correctAnswer);
    const chosen = rng.pick(candidates.length > 0 ? candidates : VN_ORDER_SENTENCES[grade]);
    let scrambled = rng.shuffle(chosen);
    if (scrambled.join(' ') === chosen.join(' ')) scrambled = [...chosen.slice(1), chosen[0]];
    return {
      id: variantId,
      type: 'order',
      prompt: 'Xếp các khối từ thành câu Tiếng Việt đúng:',
      orderTokens: scrambled,
      correctAnswer: chosen.join(' '),
      hint: `Tìm từ viết hoa "${chosen[0]}" đặt ở đầu câu và từ có dấu chấm "${chosen[chosen.length - 1]}" đặt ở cuối câu nhé!`,
      explanation: `Câu hoàn chỉnh đúng là: "${chosen.join(' ')}".`,
      speechLang: 'vi-VN',
    };
  }

  if (q.type !== 'choice') return null;

  const targetBucket = classifyVnQuestion(q);
  const pool = [
    ...EXTRA_VN_SIBLINGS[grade].map((item, idx) => ({ ...item, id: `vnsib-${grade}-${idx}` })),
    ...getVietnameseV2Pool(grade).map((item) => ({ ...item, bucket: classifyVnQuestion(item) })),
  ];

  const exactMatches = pool.filter(
    (cand) =>
      cand.bucket === targetBucket &&
      cand.prompt.trim() !== q.prompt.trim() &&
      !excludePrompts.has(cand.prompt.trim())
  );
  const relaxedMatches =
    exactMatches.length > 0
      ? exactMatches
      : pool.filter(
          (cand) =>
            (cand.bucket === targetBucket || (targetBucket === 'vn_spell_ck' && cand.bucket === 'vn_spell_gen')) &&
            cand.prompt.trim() !== q.prompt.trim()
        );
  const fallbackPool =
    relaxedMatches.length > 0
      ? relaxedMatches
      : pool.filter((cand) => cand.prompt.trim() !== q.prompt.trim() && !excludePrompts.has(cand.prompt.trim()));

  if (fallbackPool.length === 0) return null;
  const picked = rng.pick(fallbackPool);
  return {
    ...picked,
    id: variantId,
    options: picked.options ? rng.shuffle(picked.options) : undefined,
    skillId: q.skillId,
  };
}

// ============================================================
// 3. ENGLISH SAME-SKILL SIBLING, VISUAL & POOL CLASSIFIER
// ============================================================
type EnBucket =
  | 'en_visual_vocab'
  | 'en_counting_visual'
  | 'en_time_visual'
  | 'en_vi_to_en'
  | 'en_en_to_vi'
  | 'en_grammar_cloze'
  | 'en_dialogue'
  | 'en_odd_topic'
  | 'en_spelling'
  | 'en_reading';

const EN_VISUAL_ITEMS: Array<{
  minGrade: Grade;
  maxGrade: Grade;
  emoji: string;
  en: string;
  vi: string;
  prompt: string;
  distractors: [string, string, string];
}> = [
  { minGrade: 1, maxGrade: 2, emoji: '🐱', en: 'Cat', vi: 'con mèo', prompt: 'Quan sát hình bên dưới: Con vật này trong Tiếng Anh gọi là gì?', distractors: ['Dog', 'Duck', 'Fish'] },
  { minGrade: 1, maxGrade: 2, emoji: '🐶', en: 'Dog', vi: 'con chó', prompt: 'Quan sát hình bên dưới: Con vật này trong Tiếng Anh là từ nào?', distractors: ['Cat', 'Bird', 'Duck'] },
  { minGrade: 1, maxGrade: 2, emoji: '🦆', en: 'Duck', vi: 'con vịt', prompt: 'Quan sát hình bên dưới: Con vật này trong Tiếng Anh gọi là gì?', distractors: ['Bird', 'Fish', 'Cat'] },
  { minGrade: 1, maxGrade: 2, emoji: '🐟', en: 'Fish', vi: 'con cá', prompt: 'Quan sát hình bên dưới: Con vật sống dưới nước này trong Tiếng Anh là gì?', distractors: ['Duck', 'Dog', 'Bird'] },
  { minGrade: 1, maxGrade: 2, emoji: '🐦', en: 'Bird', vi: 'con chim', prompt: 'Quan sát hình bên dưới: Con vật biết bay này trong Tiếng Anh là gì?', distractors: ['Fish', 'Cat', 'Dog'] },
  { minGrade: 1, maxGrade: 2, emoji: '🍎', en: 'Red', vi: 'màu đỏ', prompt: 'Quả táo chín có màu đỏ. "Màu đỏ" trong Tiếng Anh là gì?', distractors: ['Blue', 'Green', 'Yellow'] },
  { minGrade: 1, maxGrade: 2, emoji: '🍌', en: 'Yellow', vi: 'màu vàng', prompt: 'Quả chuối chín có màu vàng. "Màu vàng" trong Tiếng Anh là gì?', distractors: ['Red', 'Blue', 'Green'] },
  { minGrade: 1, maxGrade: 3, emoji: '🥛', en: 'Milk', vi: 'sữa', prompt: 'Quan sát hình bên dưới: Thức uống này trong Tiếng Anh là gì?', distractors: ['Cake', 'Apple', 'Bread'] },
  { minGrade: 1, maxGrade: 3, emoji: '🎂', en: 'Cake', vi: 'bánh ngọt', prompt: 'Quan sát hình bên dưới: Chiếc bánh sinh nhật trong Tiếng Anh gọi là gì?', distractors: ['Milk', 'Water', 'Fish'] },
  { minGrade: 2, maxGrade: 4, emoji: '🚲', en: 'Bike', vi: 'xe đạp', prompt: 'Quan sát hình bên dưới: Phương tiện 2 bánh này trong Tiếng Anh là gì?', distractors: ['Bus', 'Car', 'Train'] },
  { minGrade: 2, maxGrade: 4, emoji: '🚌', en: 'Bus', vi: 'xe buýt', prompt: 'Quan sát hình bên dưới: Phương tiện này trong Tiếng Anh gọi là gì?', distractors: ['Bike', 'Plane', 'Kite'] },
  { minGrade: 2, maxGrade: 4, emoji: '🐰', en: 'Rabbit', vi: 'con thỏ', prompt: 'Quan sát hình bên dưới: Thú cưng tai dài này trong Tiếng Anh là gì?', distractors: ['Turtle', 'Monkey', 'Tiger'] },
  { minGrade: 2, maxGrade: 5, emoji: '🐘', en: 'Elephant', vi: 'con voi', prompt: 'Quan sát hình bên dưới: Loài vật to lớn này trong Tiếng Anh gọi là gì?', distractors: ['Monkey', 'Rabbit', 'Duck'] },
];

const EN_READING_PASSAGES: Record<Grade, Array<Omit<Question, 'id'>>> = {
  1: [],
  2: [
    {
      type: 'choice',
      prompt: 'Đọc đoạn ngắn: "Hello! I am Tom. I have a yellow kite and a red ball." Con diều của Tom màu gì?',
      options: ['Yellow', 'Red', 'Blue', 'Pink'],
      correctAnswer: 'Yellow',
      hint: 'Tìm cụm từ đứng ngay trước chữ "kite" (con diều) nhé!',
      explanation: 'Đoạn văn viết "a yellow kite" → màu vàng (Yellow).',
      speechText: 'Hello! I am Tom. I have a yellow kite and a red ball.',
      speechLang: 'en-US',
    },
    {
      type: 'choice',
      prompt: 'Đọc đoạn ngắn: "This is Anna. She likes milk and apples." Anna thích uống gì?',
      options: ['Milk', 'Water', 'Cake', 'Bread'],
      correctAnswer: 'Milk',
      hint: 'Tìm thức uống xuất hiện sau "She likes...".',
      explanation: 'Câu "She likes milk and apples." cho biết Anna thích sữa (Milk).',
      speechText: 'This is Anna. She likes milk and apples.',
      speechLang: 'en-US',
    },
  ],
  3: [
    {
      type: 'choice',
      prompt: 'Đọc đoạn văn: "Ben is in the library now. He is reading a funny book, and his sister is drawing a cat." Ben đang làm gì?',
      options: ['He is reading a book.', 'He is drawing a cat.', 'He is playing football.', 'He is swimming.'],
      correctAnswer: 'He is reading a book.',
      hint: 'Chú ý đại từ "He" thay cho bạn trai Ben nhé!',
      explanation: 'Đoạn văn nêu rõ "He is reading a funny book" (Cậu ấy đang đọc sách).',
      speechText: 'Ben is in the library now. He is reading a funny book.',
      speechLang: 'en-US',
    },
    {
      type: 'choice',
      prompt: 'Đọc đoạn văn: "Today is Friday. Lan has Music and Art at school. She loves singing." Hôm nay Lan có môn gì?',
      options: ['Music and Art', 'Maths and Science', 'Only English', 'Swimming'],
      correctAnswer: 'Music and Art',
      hint: 'Tìm câu có chữ "Lan has..." trong đoạn văn.',
      explanation: 'Câu "Lan has Music and Art at school" cho biết Lan có môn Âm nhạc và Mỹ thuật.',
      speechText: 'Today is Friday. Lan has Music and Art at school.',
      speechLang: 'en-US',
    },
  ],
  4: [
    {
      type: 'choice',
      prompt: 'Đọc đoạn văn: "Hoa\'s mother is a doctor. She works in a big hospital and goes to work by car at 7:00." Mẹ của Hoa đi làm bằng phương tiện gì?',
      options: ['She goes by car.', 'She walks to work.', 'She rides a bike.', 'She goes by train.'],
      correctAnswer: 'She goes by car.',
      hint: 'Tìm cụm từ "goes to work by..." ở cuối câu nhé!',
      explanation: 'Đoạn văn viết "goes to work by car" (đi làm bằng ô tô).',
      speechText: 'She works in a big hospital and goes to work by car.',
      speechLang: 'en-US',
    },
    {
      type: 'choice',
      prompt: 'Đọc đoạn văn: "Last Saturday, Nam was at the zoo with his dad. They saw elephants and monkeys." Thứ Bảy tuần trước Nam đã ở đâu?',
      options: ['He was at the zoo.', 'He was at the cinema.', 'He was at the bakery.', 'He was at school.'],
      correctAnswer: 'He was at the zoo.',
      hint: 'Tìm địa điểm đứng sau "Nam was at...".',
      explanation: 'Đoạn văn nêu rõ "Nam was at the zoo" (ở sở thú).',
      speechText: 'Last Saturday, Nam was at the zoo with his dad.',
      speechLang: 'en-US',
    },
  ],
  5: [
    {
      type: 'choice',
      prompt: 'Đọc đoạn văn: "Peter wants to be an astronaut in the future because he would like to explore space and visit the Moon." Tại sao Peter muốn trở thành phi hành gia?',
      options: [
        'Because he wants to explore space and visit the Moon.',
        'Because he likes cooking delicious food.',
        'Because he wants to work on a farm.',
        'Because he likes teaching Maths.',
      ],
      correctAnswer: 'Because he wants to explore space and visit the Moon.',
      hint: 'Tìm lý do nằm ngay sau từ "because" trong đoạn văn nhé!',
      explanation: 'Đoạn văn viết "because he would like to explore space and visit the Moon".',
      speechText: 'Peter wants to be an astronaut because he would like to explore space.',
      speechLang: 'en-US',
    },
    {
      type: 'choice',
      prompt: 'Đọc đoạn văn: "Last summer, Mai\'s family went to Phu Quoc Island by plane. They swam in the sea and ate seafood." Gia đình Mai đã đi Phú Quốc bằng gì?',
      options: ['By plane.', 'By train.', 'By bike.', 'On foot.'],
      correctAnswer: 'By plane.',
      hint: 'Tìm cụm từ chỉ phương tiện đứng sau "Phu Quoc Island...".',
      explanation: 'Đoạn văn viết "went to Phu Quoc Island by plane" (đi bằng máy bay).',
      speechText: 'Last summer, Mai family went to Phu Quoc Island by plane.',
      speechLang: 'en-US',
    },
  ],
};

const EN_ORDER_SENTENCES: Record<Grade, string[][]> = {
  1: [
    ['I', 'like', 'apples.'],
    ['This', 'is', 'my', 'cat.'],
    ['My', 'bag', 'is', 'red.'],
    ['Open', 'your', 'book.'],
  ],
  2: [
    ['My', 'cat', 'is', 'small.'],
    ['I', 'ride', 'my', 'bike.'],
    ['It', 'is', 'sunny', 'today.'],
    ['She', 'has', 'a', 'doll.'],
  ],
  3: [
    ['We', 'play', 'football', 'after', 'school.'],
    ['My', 'favorite', 'subject', 'is', 'English.'],
    ['The', 'book', 'is', 'on', 'the table.'],
    ['He', 'has', 'a', 'cute', 'rabbit.'],
  ],
  4: [
    ['She', 'is', 'reading', 'a', 'funny story.'],
    ['My', 'father', 'works', 'in', 'a hospital.'],
    ['I', 'have', 'breakfast', 'at', 'six thirty.'],
    ['We', 'go', 'to school', 'on', 'Monday.'],
  ],
  5: [
    ['They', 'visited', 'the', 'museum', 'last Sunday.'],
    ['You', 'should', 'go', 'to', 'the dentist.'],
    ['Tomorrow,', 'we', 'will', 'go', 'to the beach.'],
    ['I', 'always', 'brush', 'my teeth', 'before bed.'],
  ],
};

function classifyEnQuestion(q: Question): EnBucket {
  const p = q.prompt.toLowerCase();
  if (q.visual) {
    if (p.includes('có mấy') || p.includes('how many')) return 'en_counting_visual';
    if (p.includes('đồng hồ') || /\d+:\d+/.test(q.visual)) return 'en_time_visual';
    return 'en_visual_vocab';
  }
  if (p.includes('đọc đoạn')) return 'en_reading';
  if (p.includes('chữ cái còn thiếu') || p.includes('bắt đầu bằng chữ') || p.includes('đúng chính tả')) {
    return 'en_spelling';
  }
  if (p.includes('khác loại') || p.includes('khác nhóm') || p.includes('odd one out') || p.includes('phát âm khác') || p.includes('nhóm chủ đề nào')) {
    return 'en_odd_topic';
  }
  if (p.includes('khi bạn hỏi') || p.includes('trả lời câu hỏi') || p.includes('trả lời:') || p.includes('hỏi bạn') || p.includes('hỏi thời tiết')) {
    return 'en_dialogue';
  }
  if (p.includes('___') || p.includes('hoàn thành câu') || p.includes('chia động từ') || p.includes('chọn thì đúng') || p.includes('điền từ') || p.includes('điền giới từ') || p.includes('điền mạo từ') || p.includes('lỗi sai')) {
    return 'en_grammar_cloze';
  }
  if (p.includes('nghĩa tiếng việt') || p.includes('nghĩa của từ') || p.includes('nghĩa là gì') || p.includes('chỉ ai') || p.includes('là con vật nào') || p.includes('là đồ chơi nào') || p.includes('chọn nghĩa đúng')) {
    return 'en_en_to_vi';
  }
  return 'en_vi_to_en';
}

function buildEnglishSameFormatVariant(
  q: Question,
  grade: Grade,
  rng: Rng,
  variantId: string,
  excludePrompts: Set<string>
): Question | null {
  if (q.type === 'order') {
    const candidates = EN_ORDER_SENTENCES[grade].filter((toks) => toks.join(' ') !== q.correctAnswer);
    const chosen = rng.pick(candidates.length > 0 ? candidates : EN_ORDER_SENTENCES[grade]);
    let scrambled = rng.shuffle(chosen);
    if (scrambled.join(' ') === chosen.join(' ')) scrambled = [...chosen.slice(1), chosen[0]];
    return {
      id: variantId,
      type: 'order',
      prompt: 'Xếp các khối từ thành câu Tiếng Anh đúng:',
      orderTokens: scrambled,
      correctAnswer: chosen.join(' '),
      hint: `Bắt đầu câu bằng từ viết hoa "${chosen[0]}" và kết thúc bằng "${chosen[chosen.length - 1]}" nhé!`,
      explanation: `Câu Tiếng Anh đúng là: "${chosen.join(' ')}".`,
      speechText: chosen.join(' '),
      speechLang: 'en-US',
    };
  }

  if (q.type !== 'choice') return null;

  const bucket = classifyEnQuestion(q);

  if (bucket === 'en_counting_visual') {
    const words: Record<number, string> = {
      3: 'Three',
      4: 'Four',
      5: 'Five',
      6: 'Six',
      7: 'Seven',
      8: 'Eight',
      9: 'Nine',
    };
    const oldAns = q.correctAnswer.trim();
    const nums = [3, 4, 5, 6, 7, 8].filter((n) => words[n] !== oldAns);
    const count = rng.pick(nums);
    const icon = rng.pick([
      { emoji: '⭐', vi: 'ngôi sao', enNoun: 'stars' },
      { emoji: '🍎', vi: 'quả táo', enNoun: 'apples' },
      { emoji: '🐟', vi: 'chú cá', enNoun: 'fish' },
    ]);
    const ans = words[count];
    const dSet = new Set<string>([ans]);
    for (const d of [count - 1, count + 1, count + 2, count - 2]) {
      if (words[d] && dSet.size < 4) dSet.add(words[d]);
    }
    return {
      id: variantId,
      type: 'choice',
      prompt: `Có mấy ${icon.vi} dưới đây? Chọn số Tiếng Anh đúng:`,
      visual: icon.emoji.repeat(count),
      options: rng.shuffle(Array.from(dSet)),
      correctAnswer: ans,
      hint: `Đếm từng ${icon.vi} trên hình rồi nhẩm: One (1), Two (2), Three (3), Four (4), Five (5), Six (6), Seven (7), Eight (8)!`,
      explanation: `Có ${count} ${icon.vi} → Trong Tiếng Anh là "${ans}".`,
      speechText: `${ans} ${icon.enNoun}`,
      speechLang: 'en-US',
    };
  }

  if (bucket === 'en_time_visual') {
    const times = [
      { vis: '🕔 5:00', ans: "It's five o'clock.", w: ["It's five thirty.", "It's fifteen o'clock.", "It's six o'clock."], h: 'Đúng 5 giờ tròn dùng "five o\'clock".', sp: 'It is five o clock.' },
      { vis: '🕢 7:30', ans: "It's seven thirty.", w: ["It's seven thirteen.", "It's thirty seven.", "It's seven o'clock."], h: '7 là seven, 30 là thirty (cẩn thận nhầm với 13 là thirteen).', sp: 'It is seven thirty.' },
      { vis: '🕣 8:15', ans: "It's eight fifteen.", w: ["It's eight fifty.", "It's fifteen eight.", "It's eight thirty."], h: '8 là eight, 15 là fifteen (50 mới là fifty).', sp: 'It is eight fifteen.' },
      { vis: '🕤 9:30', ans: "It's nine thirty.", w: ["It's nine thirteen.", "It's nine o'clock.", "It's thirty nine."], h: '9 là nine, 30 là thirty.', sp: 'It is nine thirty.' },
    ].filter((t) => t.ans !== q.correctAnswer);
    const pick = rng.pick(times);
    return {
      id: variantId,
      type: 'choice',
      prompt: `Đồng hồ chỉ ${pick.vis.split(' ')[1]}. Nói giờ bằng Tiếng Anh như thế nào?`,
      visual: pick.vis,
      options: rng.shuffle([pick.ans, ...pick.w]),
      correctAnswer: pick.ans,
      hint: pick.h,
      explanation: `Giờ trên đồng hồ đọc bằng Tiếng Anh là "${pick.ans}".`,
      speechText: pick.sp,
      speechLang: 'en-US',
    };
  }

  if (bucket === 'en_visual_vocab') {
    const eligible = EN_VISUAL_ITEMS.filter(
      (it) => grade >= it.minGrade && grade <= it.maxGrade && it.en.toLowerCase() !== q.correctAnswer.toLowerCase()
    );
    const list = eligible.length > 0 ? eligible : EN_VISUAL_ITEMS.filter((it) => it.en.toLowerCase() !== q.correctAnswer.toLowerCase());
    const pick = rng.pick(list);
    return {
      id: variantId,
      type: 'choice',
      prompt: pick.prompt,
      visual: pick.emoji,
      options: rng.shuffle([pick.en, ...pick.distractors]),
      correctAnswer: pick.en,
      hint: `Từ chỉ "${pick.vi}" bắt đầu bằng chữ "${pick.en[0]}". Con bấm loa 🔊 ở từng đáp án để nghe thử nhé!`,
      explanation: `"${pick.en}" nghĩa là ${pick.vi} (${pick.emoji}).`,
      speechText: pick.en,
      speechLang: 'en-US',
    };
  }

  if (bucket === 'en_reading' && EN_READING_PASSAGES[grade].length > 0) {
    const cands = EN_READING_PASSAGES[grade].filter((r) => r.prompt !== q.prompt);
    if (cands.length > 0) {
      const pick = rng.pick(cands);
      return {
        ...pick,
        id: variantId,
        options: pick.options ? rng.shuffle(pick.options) : undefined,
      };
    }
  }

  const pool = getEnglishV2Pool(grade).map((item) => ({ ...item, bucket: classifyEnQuestion(item) }));
  const exact = pool.filter(
    (cand) =>
      cand.bucket === bucket &&
      cand.prompt.trim() !== q.prompt.trim() &&
      !excludePrompts.has(cand.prompt.trim())
  );
  const relaxed =
    exact.length > 0
      ? exact
      : pool.filter((cand) => cand.bucket === bucket && cand.prompt.trim() !== q.prompt.trim());
  const fallback =
    relaxed.length > 0
      ? relaxed
      : pool.filter((cand) => cand.prompt.trim() !== q.prompt.trim() && !excludePrompts.has(cand.prompt.trim()));

  if (fallback.length === 0) return null;
  const picked = rng.pick(fallback);
  return {
    ...picked,
    id: variantId,
    options: picked.options ? rng.shuffle(picked.options) : undefined,
    skillId: q.skillId,
  };
}

// ============================================================
// PUBLIC API: buildSameFormatVariant & variateLessonForAttempt
// ============================================================
export interface VariantContext {
  grade?: Grade;
  subject?: SubjectId;
  seed?: number | string;
  round?: number;
  excludePrompts?: Set<string>;
  preserveSourceId?: boolean;
}

function inferSubject(q: Question, explicit?: SubjectId): SubjectId {
  if (explicit) return explicit;
  if (
    q.speechLang === 'en-US' ||
    /tiếng anh|english|odd one out/i.test(q.prompt) ||
    /^e[1-5]|v2-en-|env2-/i.test(q.id)
  ) {
    return 'english';
  }
  if (q.spelling || /^v[1-5]|v2-vn-|vnv2-/i.test(q.id)) {
    return 'vietnamese';
  }
  if (
    q.verticalMath ||
    q.tenFrame ||
    q.rectVisual ||
    q.fractionVisual ||
    q.balanceScale ||
    q.numberLine ||
    q.clockVisual ||
    q.threeGroupVisual ||
    q.interactiveTenFrame ||
    q.interactiveFraction ||
    /^m[1-5]|v2-math-|dyn-m|carry-/i.test(q.id) ||
    /\d+\s*[+\-−×:]\s*\d+/.test(q.prompt)
  ) {
    return 'math';
  }
  return 'vietnamese';
}

function inferGrade(q: Question, explicit?: Grade): Grade {
  if (explicit) return explicit;
  const m = q.id.match(/(?:^[mve]|g|dyn-m)([1-5])/i);
  if (m) return Number(m[1]) as Grade;
  return 2;
}

export function buildSameFormatVariant(question: Question, ctx: VariantContext = {}): Question {
  const subject = inferSubject(question, ctx.subject);
  const grade = inferGrade(question, ctx.grade);
  const round = ctx.round ?? 1;
  const seedBase = `${question.id}::r${round}::${ctx.seed ?? 'det'}`;
  const exclude = new Set<string>(ctx.excludePrompts || []);
  exclude.add(question.prompt.trim());

  const baseId = question.id.replace(/-retry-\d+.*$|-var-.*$/, '');
  const variantId = `${baseId}-var-r${round}-${hashSeed(seedBase).toString(36).slice(0, 5)}`;
  const sourceId = ctx.preserveSourceId ? question.sourceQuestionId || question.id : question.sourceQuestionId;

  // Try up to 6 sub-seeds for Math so the generated prompt & answer differ from the original and excluded prompts
  for (let attempt = 0; attempt < 6; attempt++) {
    const rng = createVariantRng(`${seedBase}::a${attempt}`);
    let candidate: Question | null = null;
    if (subject === 'math') {
      candidate = buildMathSameFormatVariant(question, grade, rng, variantId);
    } else if (subject === 'vietnamese') {
      candidate = buildVietnameseSameFormatVariant(question, grade, rng, variantId, exclude);
    } else {
      candidate = buildEnglishSameFormatVariant(question, grade, rng, variantId, exclude);
    }

    if (candidate && candidate.prompt.trim() !== question.prompt.trim()) {
      const validChoice =
        candidate.type !== 'choice' ||
        (Array.isArray(candidate.options) &&
          candidate.options.length >= 2 &&
          new Set(candidate.options.map((o) => o.trim())).size === candidate.options.length &&
          candidate.options.map((o) => o.trim()).includes(candidate.correctAnswer.trim()));
      if (validChoice && (!exclude.has(candidate.prompt.trim()) || attempt === 5)) {
        return {
          ...candidate,
          sourceQuestionId: sourceId,
          isReviewQuestion: true,
        };
      }
    }
  }

  // Fallback for rare conceptual definition questions (e.g. "Góc tù là góc có số đo như thế nào?"):
  // always reshuffle options / orderTokens with the attempt seed so button position can never be memorized
  const rng = createVariantRng(`${seedBase}::fallback`);
  return {
    ...question,
    id: variantId,
    sourceQuestionId: sourceId,
    options: question.options ? rng.shuffle(question.options) : undefined,
    orderTokens: question.orderTokens ? rng.shuffle(question.orderTokens) : undefined,
    scaffoldQuestion: undefined,
    isReviewQuestion: true,
  };
}

/**
 * Dynamically refreshes an entire Lesson's questions on every stage entry or replay:
 * - Mutates static/template questions into fresh same-format variants (different numbers, visuals, or words/sentences)
 * - Avoids recently seen prompts for this grade + subject
 * - Shuffles question order and option positions [A, B, C, D]
 */
export function variateLessonForAttempt(
  lesson: Lesson,
  attemptSeed?: number | string,
  mutateTemplates = true,
  useRecentHistory = true
): Lesson {
  const seedStr = String(attemptSeed ?? nextLiveAttemptSeed());
  const rng = createVariantRng(`lesson-attempt::${lesson.id}::${seedStr}`);
  const recent = useRecentHistory ? getRecentPromptSet(lesson.grade, lesson.subject) : new Set<string>();
  const usedInLesson = new Set<string>(recent);

  const transformed = lesson.questions.map((q, idx) => {
    // Keep interactive fraction comparison shape Q1 intact if it has fixed unequal SVG slices, just shuffle options
    const hasFixedInteractiveShape = q.interactiveFraction?.mode === 'compare_shapes' || q.interactiveFraction?.mode === 'split_parts';
    if (!mutateTemplates || hasFixedInteractiveShape) {
      usedInLesson.add(q.prompt.trim());
      return {
        ...q,
        options: q.options ? rng.shuffle(q.options) : undefined,
      };
    }

    const v = buildSameFormatVariant(q, {
      grade: lesson.grade,
      subject: lesson.subject,
      seed: `${seedStr}-q${idx}`,
      round: 1,
      excludePrompts: usedInLesson,
      preserveSourceId: Boolean(lesson.isReview),
    });
    // Preserve non-review status during initial quiz pass so normal first-attempt telemetry & scoring apply
    const cleaned: Question = {
      ...v,
      isReviewQuestion: lesson.isReview ? true : q.isReviewQuestion,
    };
    usedInLesson.add(cleaned.prompt.trim());
    return cleaned;
  });

  // Shuffle question order (for vertical slices with a dedicated final review question, keep final review last)
  let orderedQuestions: Question[];
  if (lesson.microLesson && transformed.length > 2 && transformed[transformed.length - 1].isReviewQuestion) {
    orderedQuestions = [
      ...rng.shuffle(transformed.slice(0, -1)),
      transformed[transformed.length - 1],
    ];
  } else {
    orderedQuestions = rng.shuffle(transformed);
  }

  if (useRecentHistory) {
    recordSeenPrompts(
      lesson.grade,
      lesson.subject,
      orderedQuestions.map((q) => q.prompt)
    );
  }

  return {
    ...lesson,
    questions: orderedQuestions,
    isDynamic: true,
  };
}
