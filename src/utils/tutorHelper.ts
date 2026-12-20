import { Grade, Lesson, Question, SubjectId } from '../types';

export interface QuickLearnExample {
  title: string;
  samplePrompt: string;
  steps: string[];
  finalAnswer: string;
}

export interface CoachingBreakdown {
  mistakeNote: string;
  steps: string[];
  correctAnswer: string;
  spokenScript: string;
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeNumericDistractors(answer: number, count = 3): string[] {
  const set = new Set<number>([answer]);
  const deltas = [-3, -2, -1, 1, 2, 3, 4, -4, 5, 10, -10];
  for (const d of shuffleArr(deltas)) {
    if (set.size >= count + 1) break;
    const cand = answer + d;
    if (cand >= 0 && cand !== answer) set.add(cand);
  }
  let fallback = answer + 1;
  while (set.size < count + 1) {
    set.add(fallback++);
  }
  return shuffleArr(Array.from(set).map(String));
}

// Compact curriculum dictionary so Bim can tell kids what their chosen wrong English option actually means!
const EN_OPTION_MEANINGS: Record<string, string> = {
  // Greetings & Basics
  'hello!': 'Xin chào!',
  hello: 'xin chào',
  'hi!': 'Chào bạn!',
  'goodbye!': 'Tạm biệt!',
  goodbye: 'tạm biệt',
  'thank you!': 'Cảm ơn bạn!',
  'thank you.': 'Cảm ơn bạn.',
  'sorry!': 'Xin lỗi!',
  // Colors
  red: 'màu đỏ',
  blue: 'màu xanh dương',
  green: 'màu xanh lá',
  yellow: 'màu vàng',
  pink: 'màu hồng',
  // Numbers
  one: 'số 1',
  two: 'số 2',
  three: 'số 3',
  four: 'số 4',
  five: 'số 5',
  six: 'số 6',
  seven: 'số 7',
  eight: 'số 8',
  nine: 'số 9',
  ten: 'số 10',
  eleven: 'số 11',
  twelve: 'số 12',
  thirteen: 'số 13',
  fifteen: 'số 15',
  eighteen: 'số 18',
  twenty: 'số 20',
  // Animals
  cat: 'con mèo',
  dog: 'con chó',
  bird: 'con chim',
  fish: 'con cá',
  duck: 'con vịt',
  pig: 'con lợn',
  cow: 'con bò',
  tiger: 'con hổ',
  monkey: 'con khỉ',
  elephant: 'con voi',
  rabbit: 'con thỏ',
  parrot: 'con vẹt',
  goldfish: 'cá vàng',
  turtle: 'con rùa',
  // Family & People
  mother: 'mẹ',
  mom: 'mẹ',
  father: 'bố',
  dad: 'bố',
  sister: 'chị / em gái',
  brother: 'anh / em trai',
  teacher: 'giáo viên',
  student: 'học sinh',
  doctor: 'bác sĩ',
  farmer: 'nông dân',
  driver: 'tài xế',
  nurse: 'y tá',
  engineer: 'kỹ sư',
  pilot: 'phi công',
  dentist: 'nha sĩ',
  astronaut: 'phi hành gia',
  architect: 'kiến trúc sư',
  scientist: 'nhà khoa học',
  cook: 'đầu bếp',
  singer: 'ca sĩ',
  // Food, Drinks & Fruit
  apple: 'quả táo',
  banana: 'quả chuối',
  orange: 'quả cam',
  mango: 'quả xoài',
  grape: 'quả nho',
  milk: 'sữa',
  water: 'nước lọc',
  cake: 'bánh ngọt',
  bread: 'bánh mì',
  noodles: 'mì / phở',
  chicken: 'thịt gà',
  lemonade: 'nước chanh',
  'orange juice': 'nước cam ép',
  breakfast: 'bữa sáng',
  lunch: 'bữa trưa',
  dinner: 'bữa tối',
  // School & Home & Toys
  book: 'quyển sách',
  pen: 'bút mực',
  pencil: 'bút chì',
  'pencil case': 'hộp bút',
  bag: 'cặp sách',
  'school bag': 'cặp sách',
  ruler: 'thước kẻ',
  notebook: 'quyển vở',
  eraser: 'cục tẩy',
  classroom: 'phòng học',
  board: 'cái bảng',
  library: 'thư viện',
  playground: 'sân chơi',
  clock: 'đồng hồ',
  window: 'cửa sổ',
  table: 'cái bàn',
  chair: 'cái ghế',
  kitchen: 'nhà bếp',
  bedroom: 'phòng ngủ',
  bathroom: 'phòng tắm',
  garden: 'khu vườn',
  'living room': 'phòng khách',
  kite: 'con diều',
  ball: 'quả bóng',
  doll: 'búp bê',
  'teddy bear': 'gấu bông',
  robot: 'người máy',
  bike: 'xe đạp',
  bus: 'xe buýt',
  car: 'xe ô tô',
  train: 'tàu hỏa',
  plane: 'máy bay',
  shirt: 'áo sơ mi',
  hat: 'cái mũ',
  shoes: 'đôi giày',
  dress: 'chiếc váy',
  // Body, Nature, Weather, Days, Subjects, Places, Health
  hand: 'bàn tay',
  eye: 'con mắt',
  ear: 'cái tai',
  nose: 'cái mũi',
  sun: 'mặt trời',
  star: 'ngôi sao',
  sunny: 'trời nắng',
  rainy: 'trời mưa',
  windy: 'trời có gió',
  cloudy: 'trời nhiều mây',
  spring: 'mùa xuân',
  summer: 'mùa hè',
  autumn: 'mùa thu',
  winter: 'mùa đông',
  monday: 'Thứ Hai',
  tuesday: 'Thứ Ba',
  wednesday: 'Thứ Tư',
  thursday: 'Thứ Năm',
  friday: 'Thứ Sáu',
  saturday: 'Thứ Bảy',
  sunday: 'Chủ Nhật',
  maths: 'môn Toán',
  english: 'môn Tiếng Anh',
  science: 'môn Khoa học',
  music: 'môn Âm nhạc',
  art: 'môn Mỹ thuật',
  swimming: 'bơi lội',
  cooking: 'nấu ăn',
  painting: 'vẽ tranh',
  running: 'chạy bộ',
  singing: 'ca hát',
  dancing: 'nhảy múa',
  hospital: 'bệnh viện',
  supermarket: 'siêu thị',
  cinema: 'rạp chiếu phim',
  bakery: 'tiệm bánh',
  zoo: 'sở thú',
  park: 'công viên',
  mountain: 'ngọn núi',
  island: 'hòn đảo',
  beach: 'bãi biển',
  museum: 'bảo tàng',
  waterfall: 'thác nước',
  pagoda: 'ngôi chùa',
  bridge: 'cây cầu',
  headache: 'đau đầu',
  toothache: 'đau răng',
  fever: 'bị sốt',
  stomachache: 'đau bụng',
  'turn left': 'rẽ trái',
  'turn right': 'rẽ phải',
  'go straight': 'đi thẳng',
  opposite: 'đối diện',
  between: 'ở giữa',
  always: 'luôn luôn',
  usually: 'thường xuyên',
  sometimes: 'thỉnh thoảng',
  never: 'không bao giờ',
  clever: 'thông minh',
  generous: 'hào phóng',
  'hard-working': 'chăm chỉ',
  kind: 'tốt bụng',
  tall: 'cao',
  short: 'thấp / ngắn',
  slim: 'mảnh khảnh',
  strong: 'khỏe mạnh',
  festival: 'lễ hội',
  present: 'món quà',
  environment: 'môi trường',
  recycle: 'tái chế',
  // Common grammar words
  am: 'đi với chủ ngữ "I" (I am)',
  is: 'đi với chủ ngữ số ít (He / She / It / This)',
  are: 'đi với chủ ngữ số nhiều hoặc "You" (You / We / They)',
  was: 'quá khứ số ít (I / He / She / It was)',
  were: 'quá khứ số nhiều hoặc "You" (You / We / They were)',
  have: 'có (đi với I / You / We / They)',
  has: 'có (đi với He / She / It)',
  a: 'một (đứng trước phụ âm: a cat, a book)',
  an: 'một (đứng trước nguyên âm u, e, o, a, i: an apple, an orange)',
  do: 'trợ động từ hiện tại cho I / You / We / They',
  does: 'trợ động từ hiện tại cho He / She / It',
  did: 'trợ động từ thì Quá khứ đơn',
  will: 'sẽ (dùng cho thì Tương lai)',
  should: 'nên làm',
  "shouldn't": 'không nên làm',
  can: 'có thể / biết làm',
  "can't": 'không thể / không biết làm',
};

const VI_TO_EN_MEANINGS: Record<string, string> = {};
for (const [en, vi] of Object.entries(EN_OPTION_MEANINGS)) {
  if (!en.includes('!') && !en.includes('.') && vi.length <= 24 && !vi.includes('(')) {
    const cleanVi = vi.toLowerCase();
    if (!VI_TO_EN_MEANINGS[cleanVi]) {
      VI_TO_EN_MEANINGS[cleanVi] = en;
    }
  }
}

/**
 * Step-by-step arithmetic explanation generator so kids NEVER see a bare "34 + 18 = 52."
 * without knowing how to calculate the units and tens digits!
 */
export function explainTwoNumberArithmetic(
  a: number,
  op: '+' | '-' | '×' | ':',
  b: number
): { hint: string; steps: string[]; fullExplanation: string } {
  if (op === '+') {
    const ans = a + b;
    if (a < 10 && b < 10) {
      if (ans > 10) {
        const need = 10 - a;
        const left = b - need;
        return {
          hint: `Tách ${b} thành ${need} và ${left} để gộp với ${a} cho tròn 10: ${a} + ${need} = 10, rồi cộng tiếp ${left} nhé!`,
          steps: [
            `Tách ${b} = ${need} + ${left} để gộp cho tròn chục.`,
            `Lấy ${a} + ${need} = 10, rồi 10 + ${left} = ${ans}.`,
          ],
          fullExplanation: `Tách ${b} = ${need} + ${left}. Ta có ${a} + ${need} = 10, sau đó 10 + ${left} = ${ans}.`,
        };
      }
      return {
        hint: `Giữ số ${Math.max(a, b)} trong đầu rồi đếm thêm ${Math.min(a, b)} bước nữa nhé!`,
        steps: [`Đếm tiếp ${Math.min(a, b)} đơn vị từ ${Math.max(a, b)} ta được ${ans}.`],
        fullExplanation: `Gộp ${a} và ${b} lại: ${a} + ${b} = ${ans}.`,
      };
    }

    if (a < 100 && b < 100) {
      const u1 = a % 10;
      const u2 = b % 10;
      const t1 = Math.floor(a / 10);
      const t2 = Math.floor(b / 10);
      const uSum = u1 + u2;
      if (uSum >= 10) {
        const uDigit = uSum % 10;
        const tSum = t1 + t2 + 1;
        return {
          hint: `Hàng đơn vị: ${u1} + ${u2} = ${uSum} (viết ${uDigit}, nhớ 1 chục). Tiếp theo cộng hàng chục ${t1} + ${t2} rồi thêm 1 vừa nhớ nhé!`,
          steps: [
            `Hàng đơn vị: ${u1} + ${u2} = ${uSum}, viết ${uDigit} nhớ 1.`,
            `Hàng chục: ${t1} + ${t2} = ${t1 + t2}, thêm 1 nhớ bằng ${tSum} → Kết quả là ${ans}.`,
          ],
          fullExplanation: `Hàng đơn vị: ${u1} + ${u2} = ${uSum} (viết ${uDigit}, nhớ 1). Hàng chục: ${t1} + ${t2} + 1 = ${tSum}. Ghép lại được ${ans}.`,
        };
      }
      return {
        hint: `Cộng hàng đơn vị trước (${u1} + ${u2} = ${uSum}), rồi cộng hàng chục (${t1} + ${t2}) nhé!`,
        steps: [
          `Hàng đơn vị: ${u1} + ${u2} = ${uSum}.`,
          `Hàng chục: ${t1} + ${t2} = ${t1 + t2} → Ghép lại được ${ans}.`,
        ],
        fullExplanation: `Cộng hàng đơn vị: ${u1} + ${u2} = ${uSum}; cộng hàng chục: ${t1} + ${t2} = ${t1 + t2}. Kết quả là ${ans}.`,
      };
    }

    // 3+ digit addition
    const u1 = a % 10;
    const u2 = b % 10;
    const uSum = u1 + u2;
    const carryNote = uSum >= 10 ? `viết ${uSum % 10}, nhớ 1 sang hàng chục` : `viết ${uSum}`;
    return {
      hint: `Đặt tính thẳng cột từ phải sang trái. Hàng đơn vị: ${u1} + ${u2} = ${uSum} (${carryNote}), rồi cộng tiếp hàng chục và hàng trăm nhé!`,
      steps: [
        `Cộng từ phải sang trái: hàng đơn vị ${u1} + ${u2} = ${uSum} (${carryNote}).`,
        `Cộng tiếp hàng chục và hàng trăm (nhớ cộng phần nhớ nếu có) → ${a} + ${b} = ${ans}.`,
      ],
      fullExplanation: `Tính từ phải sang trái (hàng đơn vị ${u1} + ${u2} = ${uSum}, ${carryNote}), cộng tiếp hàng chục và hàng trăm được ${ans}.`,
    };
  }

  if (op === '-') {
    const ans = a - b;
    if (a < 20 && b < 10 && a > 10 && a % 10 < b) {
      const u1 = a % 10;
      const rem = b - u1;
      return {
        hint: `Tách ${b} thành ${u1} và ${rem} để trừ về tròn 10 trước: ${a} - ${u1} = 10, rồi lấy 10 trừ tiếp ${rem} nhé!`,
        steps: [
          `Tách ${b} = ${u1} + ${rem}.`,
          `Lấy ${a} - ${u1} = 10, rồi 10 - ${rem} = ${ans}.`,
        ],
        fullExplanation: `Tách ${b} = ${u1} + ${rem}. Ta có ${a} - ${u1} = 10, rồi 10 - ${rem} = ${ans}.`,
      };
    }

    if (a < 100 && b < 100 && a >= 10) {
      const u1 = a % 10;
      const u2 = b % 10;
      const t1 = Math.floor(a / 10);
      const t2 = Math.floor(b / 10);
      if (u1 < u2) {
        const uDiff = u1 + 10 - u2;
        const tDiff = t1 - t2 - 1;
        return {
          hint: `Hàng đơn vị: ${u1} nhỏ hơn ${u2} nên mượn 1 chục thành ${u1 + 10} - ${u2} = ${uDiff}. Khi trừ hàng chục nhớ bớt đi 1 chục vừa mượn nhé!`,
          steps: [
            `Hàng đơn vị: ${u1} không trừ được ${u2}, mượn 1 chục lấy ${u1 + 10} - ${u2} = ${uDiff} (nhớ 1).`,
            `Hàng chục: ${t1} - ${t2} - 1 (đã mượn) = ${tDiff} → Kết quả là ${ans}.`,
          ],
          fullExplanation: `Hàng đơn vị: mượn 1 chục lấy ${u1 + 10} - ${u2} = ${uDiff}. Hàng chục: ${t1} - ${t2} - 1 = ${tDiff}. Ghép lại được ${ans}.`,
        };
      }
      return {
        hint: `Trừ hàng đơn vị trước (${u1} - ${u2} = ${u1 - u2}), rồi trừ hàng chục (${t1} - ${t2}) nhé!`,
        steps: [
          `Hàng đơn vị: ${u1} - ${u2} = ${u1 - u2}.`,
          `Hàng chục: ${t1} - ${t2} = ${t1 - t2} → Ghép lại được ${ans}.`,
        ],
        fullExplanation: `Trừ hàng đơn vị: ${u1} - ${u2} = ${u1 - u2}; trừ hàng chục: ${t1} - ${t2} = ${t1 - t2}. Kết quả là ${ans}.`,
      };
    }

    const u1 = a % 10;
    const u2 = b % 10;
    const unitStep =
      u1 < u2
        ? `${u1} không trừ được ${u2}, lấy ${u1 + 10} - ${u2} = ${u1 + 10 - u2} (nhớ trả 1 ở hàng chục)`
        : `${u1} - ${u2} = ${u1 - u2}`;
    return {
      hint: `Trừ từ phải sang trái. Hàng đơn vị: ${unitStep}, sau đó trừ tiếp hàng chục và hàng trăm nhé!`,
      steps: [
        `Hàng đơn vị: ${unitStep}.`,
        `Trừ tiếp hàng chục và hàng trăm → ${a} - ${b} = ${ans}.`,
      ],
      fullExplanation: `Đặt tính thẳng cột: hàng đơn vị (${unitStep}), trừ tiếp hàng chục và hàng trăm được ${ans}.`,
    };
  }

  if (op === '×') {
    const ans = a * b;
    if (a <= 10 && b <= 10) {
      return {
        hint: `Nhẩm bảng nhân ${a}: lấy ${a} nhân ${b} (tức là ${b} lần số ${a} cộng lại) nhé!`,
        steps: [`Theo bảng nhân ${a}: ${a} × ${b} = ${ans}.`],
        fullExplanation: `Theo bảng nhân ${a}: ${a} × ${b} = ${ans}.`,
      };
    }
    const u = a % 10;
    return {
      hint: `Nhân lần lượt từ phải sang trái: bắt đầu từ hàng đơn vị ${u} × ${b} = ${u * b}, rồi nhân tiếp hàng chục, hàng trăm nhé!`,
      steps: [
        `Nhân từ hàng đơn vị trước: ${u} × ${b} = ${u * b}.`,
        `Nhân tiếp các hàng bên trái và cộng phần nhớ → ${a} × ${b} = ${ans}.`,
      ],
      fullExplanation: `Nhân lần lượt từ hàng đơn vị sang trái của ${a} với ${b}, ta được kết quả ${ans}.`,
    };
  }

  const ans = Math.round(a / Math.max(1, b));
  return {
    hint: `Tự hỏi: ${b} nhân với mấy thì bằng ${a}?`,
    steps: [`Vì ${b} × ${ans} = ${a} nên ${a} : ${b} = ${ans}.`],
    fullExplanation: `Nhẩm bảng nhân ${b}: vì ${b} × ${ans} = ${a} nên ${a} : ${b} = ${ans}.`,
  };
}

/**
 * Generates crisp, concrete, child-friendly key points tailored to the actual questions in the stage
 * whenever a dynamic/V2 stage only had generic placeholder keyPoints.
 */
export function buildSmartKeyPoints(lesson: Lesson): string[] {
  const raw = lesson.keyPoints || [];
  const isGenericDynamic =
    lesson.isDynamic &&
    raw.some((p) => /^Chủ đề Ải \d+:|^Bậc \d+ \(/.test(p.trim()));

  if (!isGenericDynamic && raw.length > 0) {
    return raw;
  }

  const allPrompts = lesson.questions.map((q) => q.prompt).join(' · ').toLowerCase();

  if (lesson.subject === 'math') {
    const tips: string[] = [];
    if (allPrompts.includes('thập phân') || /\d,\d/.test(allPrompts)) {
      tips.push('Số thập phân: đặt các dấu phẩy thẳng cột nhau rồi cộng/trừ từ phải sang trái.');
    }
    if (allPrompts.includes('vận tốc') || allPrompts.includes('quãng đường') || allPrompts.includes('km/giờ')) {
      tips.push('Chuyển động đều: Quãng đường = Vận tốc × Thời gian · Vận tốc = Quãng đường : Thời gian.');
    }
    if (allPrompts.includes('thể tích') || allPrompts.includes('dm³') || allPrompts.includes('cm³')) {
      tips.push('Thể tích hình hộp chữ nhật = Chiều dài × Chiều rộng × Chiều cao.');
    }
    if (allPrompts.includes('%') || allPrompts.includes('phần trăm')) {
      tips.push('Tìm a% của một số: lấy số đó chia cho 100 rồi nhân với a.');
    }
    if (allPrompts.includes('tỉ số')) {
      tips.push('Toán Tổng – Tỉ: tính tổng số phần bằng nhau, lấy Tổng chia tổng số phần để tìm 1 phần.');
    }
    if (allPrompts.includes('trung bình cộng')) {
      tips.push('Trung bình cộng = (Cộng tất cả các số lại) chia cho (Số lượng các số).');
    }
    if (allPrompts.includes('tổng') && allPrompts.includes('hiệu')) {
      tips.push('Toán Tổng – Hiệu: Số lớn = (Tổng + Hiệu) : 2 · Số bé = (Tổng − Hiệu) : 2.');
    }
    if (allPrompts.includes('phân số') || /\d+\/\d+/.test(allPrompts)) {
      tips.push('Phân số cùng mẫu số: phân số nào có tử số lớn hơn thì phân số đó lớn hơn.');
    }
    if (allPrompts.includes('chu vi') || allPrompts.includes('diện tích')) {
      tips.push('Hình chữ nhật: Chu vi = (Dài + Rộng) × 2 · Diện tích = Dài × Rộng.');
    }
    if (allPrompts.includes('biểu thức')) {
      tips.push('Tính biểu thức: làm trong ngoặc (...) trước; không có ngoặc thì Nhân Chia trước, Cộng Trừ sau.');
    }
    if (allPrompts.includes('đồng hồ') || allPrompts.includes('mấy giờ')) {
      tips.push('Xem đồng hồ: kim ngắn chỉ giờ, kim dài chỉ số 12 là giờ đúng (số 3 là 15 phút, số 6 là 30 phút).');
    }
    if (allPrompts.includes('còn thiếu') || allPrompts.includes('□')) {
      tips.push('Tìm số trong ô trống □: làm phép tính ngược lại rồi thay số vào kiểm tra xem hai vế đã bằng nhau chưa.');
    }
    if (tips.length < 2) {
      tips.push(
        lesson.grade === 1
          ? 'Cộng qua 10 nhẩm nhanh: tách số thứ hai để gộp với số thứ nhất cho tròn 10 rồi cộng phần còn lại.'
          : 'Đặt tính thẳng cột từ phải sang trái (hàng đơn vị trước), chú ý cộng thêm phần nhớ hoặc trừ phần đã mượn.'
      );
    }
    if (tips.length < 2) {
      tips.push(
        lesson.grade === 1
          ? 'Khi trừ, con có thể đếm lùi từng bước hoặc quan sát hình khung 10 ô để kiểm tra lại kết quả.'
          : 'Mẹo kiểm tra nhanh sau khi tính: lấy Hiệu + Số trừ xem có bằng đúng Số bị trừ ban đầu không nhé!'
      );
    }
    return tips.slice(0, 2);
  }

  if (lesson.subject === 'vietnamese') {
    const tips: string[] = [];
    if (allPrompts.includes('chính tả')) {
      tips.push(
        lesson.grade === 1
          ? 'Mẹo chính tả: trước i, e, ê luôn viết k, gh, ngh; trước a, o, ô, ơ, u, ư viết c, g, ng.'
          : 'Mẹo chính tả: đọc to rõ ràng để phân biệt âm đầu (s/x, tr/ch, l/n, r/d/gi) và dấu hỏi (trầm) với dấu ngã (nhấn cao).'
      );
    }
    if (allPrompts.includes('trái nghĩa') || allPrompts.includes('đồng nghĩa') || allPrompts.includes('ngược lại')) {
      tips.push('Từ trái nghĩa có ý ngược nhau (như cao ↔ thấp); từ đồng nghĩa có ý giống nhau (như chăm chỉ = siêng năng).');
    }
    if (allPrompts.includes('nhóm từ') || allPrompts.includes('từ loại')) {
      tips.push(
        lesson.grade <= 3
          ? 'Từ chỉ sự vật gọi tên người/vật; từ chỉ hoạt động nói việc đang làm; từ chỉ đặc điểm tả màu sắc, tính nết.'
          : 'Danh từ gọi tên sự vật; Động từ chỉ hoạt động, trạng thái; Tính từ tả đặc điểm, tính chất.'
      );
    }
    if (allPrompts.includes('tục ngữ') || allPrompts.includes('thành ngữ')) {
      tips.push('Tục ngữ, thành ngữ thường có vần nhịp cân đối và gửi gắm lời khuyên đẹp về lòng biết ơn, kiên trì, đoàn kết.');
    }
    if (allPrompts.includes('dấu câu')) {
      tips.push('Dấu chấm (.) đặt cuối câu kể; dấu chấm hỏi (?) cuối câu hỏi; dấu chấm than (!) cuối câu bộc lộ cảm xúc.');
    }
    if (tips.length < 2) {
      tips.push('Đọc trọn cả câu văn để hiểu rõ ngữ cảnh trước khi chọn từ điền vào chỗ trống.');
    }
    if (tips.length < 2) {
      tips.push('Nếu phân vân giữa hai từ, hãy thử đặt từng từ vào câu quen thuộc rồi đọc to lên nhé!');
    }
    return tips.slice(0, 2);
  }

  // English smart tips
  const enTips: string[] = [
    'Bấm biểu tượng loa 🔊 cạnh đề bài hoặc từng đáp án Tiếng Anh để nghe giọng cô giáo bản xứ phát âm thật chuẩn!',
  ];
  if (allPrompts.includes('khác loại') || allPrompts.includes('odd one out')) {
    enTips.push('Bài tìm từ khác loại (Odd one out): dịch nhẩm 4 từ sang tiếng Việt, tìm 3 từ cùng 1 nhóm chủ đề để loại từ còn lại.');
  } else if (allPrompts.includes('khi bạn hỏi') || allPrompts.includes('trả lời')) {
    enTips.push('Giao tiếp hỏi – đáp: nghe từ để hỏi đầu câu (What = cái gì, Where = ở đâu, How old = mấy tuổi, What time = mấy giờ).');
  } else {
    const grammarByGrade: Record<Grade, string> = {
      1: 'Mẫu câu cơ bản: "I am..." (Mình là...), "This is a/an..." (Đây là một... — dùng "an" trước u, e, o, a, i).',
      2: 'Ghi nhớ: số ít dùng "There is / It is", số nhiều (từ 2 trở lên) dùng "There are" và danh từ thêm "-s".',
      3: 'Ghi nhớ: I/You/We/They đi với "have / do"; He/She/It (1 người/vật) đi với "has / does / is".',
      4: 'Dấu hiệu nhanh: có "now" dùng "am/is/are + V-ing"; trước giờ dùng "at", trước thứ dùng "on", trước tháng dùng "in".',
      5: 'Dấu hiệu thì: "yesterday / last..." dùng Quá khứ (V-ed / went / saw / was / were); "tomorrow" dùng "will + động từ nguyên mẫu".',
    };
    enTips.push(grammarByGrade[lesson.grade]);
  }
  return enTips;
}

/**
 * Generates a concise 2-step worked example MATCHING THE ACTUAL TOPIC of the stage
 * with DIFFERENT numbers/words from the quiz questions so children understand immediately!
 */
export function buildQuickLearnExample(lesson: Lesson): QuickLearnExample {
  const allText = `${lesson.title || ''} ${lesson.questions.map((q) => q.prompt).join(' ')}`.toLowerCase();
  const q0Prompt = lesson.questions[0]?.prompt || '';

  if (lesson.subject === 'math') {
    if (allText.includes('thể tích') || allText.includes('dm³') || allText.includes('cm³')) {
      return {
        title: 'Tính thể tích hình hộp',
        samplePrompt: 'Hình hộp chữ nhật dài 5 dm, rộng 3 dm, cao 2 dm. Thể tích là bao nhiêu?',
        steps: [
          'Bước 1: Lấy chiều dài nhân chiều rộng: 5 × 3 = 15.',
          'Bước 2: Nhân tiếp với chiều cao: 15 × 2 = 30 (dm³).',
        ],
        finalAnswer: '30 dm³',
      };
    }

    if (allText.includes('vận tốc') || allText.includes('quãng đường') || allText.includes('km/giờ')) {
      return {
        title: 'Toán chuyển động đều',
        samplePrompt: 'Ô tô đi vận tốc 45 km/giờ trong 2 giờ thì đi được bao nhiêu km?',
        steps: [
          'Bước 1: Nhớ công thức: Quãng đường = Vận tốc × Thời gian (còn Vận tốc = Quãng đường : Thời gian).',
          'Bước 2: Lấy 45 × 2 = 90 (km).',
        ],
        finalAnswer: '90 km',
      };
    }

    if (allText.includes('thập phân') || /\d,\d/.test(allText)) {
      return {
        title: 'Cộng trừ số thập phân',
        samplePrompt: 'Tính: 3,6 + 2,8 = ?',
        steps: [
          'Bước 1: Đặt dấu phẩy thẳng cột. Cộng phần mười trước: 6 + 8 = 14 (viết 4, nhớ 1).',
          'Bước 2: Cộng phần nguyên: 3 + 2 = 5, thêm 1 nhớ là 6, đặt dấu phẩy vào giữa → 6,4.',
        ],
        finalAnswer: '6,4',
      };
    }

    if (allText.includes('tỉ số') && allText.includes('tổng')) {
      return {
        title: 'Toán Tổng – Tỉ',
        samplePrompt: 'Tổng hai số là 25, tỉ số là 2/3. Tìm số bé:',
        steps: [
          'Bước 1: Tổng số phần bằng nhau là 2 + 3 = 5 (phần). Giá trị 1 phần: 25 : 5 = 5.',
          'Bước 2: Số bé chiếm 2 phần nên Số bé = 5 × 2 = 10.',
        ],
        finalAnswer: '10',
      };
    }

    if (allText.includes('phần trăm') || allText.includes('%')) {
      return {
        title: 'Tính phần trăm dễ hiểu',
        samplePrompt: 'Tìm 25% của 80:',
        steps: [
          'Bước 1: Tìm 1% của 80 bằng cách lấy 80 : 100 = 0,8 (hoặc lấy 80 × 25 trước).',
          'Bước 2: Nhân với 25: 80 × 25 : 100 = 2 000 : 100 = 20.',
        ],
        finalAnswer: '20',
      };
    }

    if (allText.includes('trung bình cộng')) {
      return {
        title: 'Tìm số trung bình cộng',
        samplePrompt: 'Tìm trung bình cộng của 3 số: 10, 14 và 18',
        steps: [
          'Bước 1: Cộng tất cả các số lại: 10 + 14 + 18 = 42.',
          'Bước 2: Có 3 số nên lấy tổng chia cho 3: 42 : 3 = 14.',
        ],
        finalAnswer: '14',
      };
    }

    if (allText.includes('tổng') && allText.includes('hiệu')) {
      return {
        title: 'Toán Tổng – Hiệu',
        samplePrompt: 'Tổng hai số là 30, hiệu hai số là 6. Tìm số lớn và số bé:',
        steps: [
          'Bước 1: Tìm số lớn = (Tổng + Hiệu) : 2 = (30 + 6) : 2 = 18.',
          'Bước 2: Tìm số bé = (Tổng − Hiệu) : 2 = (30 − 6) : 2 = 12.',
        ],
        finalAnswer: 'Số lớn: 18 · Số bé: 12',
      };
    }

    if (allText.includes('phân số') || /\d+\s*\/\s*\d+/.test(allText)) {
      if (allText.includes('so sánh')) {
        return {
          title: 'So sánh hai phân số',
          samplePrompt: 'So sánh hai phân số cùng mẫu: 3/5 và 4/5',
          steps: [
            'Bước 1: Hai phân số có cùng mẫu số là 5 (chia thành 5 phần bằng nhau).',
            'Bước 2: So sánh tử số: 3 phần ít hơn 4 phần (3 < 4) nên 3/5 < 4/5.',
          ],
          finalAnswer: '3/5 < 4/5',
        };
      }
      return {
        title: 'Cộng hai phân số',
        samplePrompt: 'Tính: 1/2 + 1/4 = ?',
        steps: [
          'Bước 1: Đưa về cùng mẫu số 4: 1/2 = 2/4.',
          'Bước 2: Cộng hai tử số, giữ nguyên mẫu số 4: 2/4 + 1/4 = 3/4.',
        ],
        finalAnswer: '3/4',
      };
    }

    if (allText.includes('chu vi') || allText.includes('diện tích')) {
      return {
        title: 'Phân biệt Chu vi & Diện tích',
        samplePrompt: 'Hình chữ nhật dài 6 cm, rộng 4 cm:',
        steps: [
          'Bước 1: Nếu hỏi CHU VI (viền quanh): lấy (6 + 4) × 2 = 20 (cm).',
          'Bước 2: Nếu hỏi DIỆN TÍCH (bề mặt): lấy 6 × 4 = 24 (cm²). Đọc kỹ xem đề hỏi gì nhé!',
        ],
        finalAnswer: 'Chu vi: 20 cm · Diện tích: 24 cm²',
      };
    }

    if (allText.includes('biểu thức') && (allText.includes('×') || allText.includes('ngoặc'))) {
      return {
        title: 'Thứ tự tính biểu thức',
        samplePrompt: 'Tính: 10 + 4 × 3 = ?',
        steps: [
          'Bước 1: Làm phép NHÂN trước (không cộng 10 + 4 trước!): 4 × 3 = 12.',
          'Bước 2: Lấy 10 cộng kết quả vừa nhân: 10 + 12 = 22.',
        ],
        finalAnswer: '22',
      };
    }

    if (q0Prompt.toLowerCase().includes('đồng hồ') || (lesson.grade <= 2 && allText.includes('đồng hồ'))) {
      return {
        title: 'Mẹo xem đồng hồ nhanh',
        samplePrompt: 'Kim ngắn chỉ số 4, kim dài chỉ số 12 là mấy giờ?',
        steps: [
          'Bước 1: Nhìn kim ngắn (kim giờ) trước → đang chỉ số 4.',
          'Bước 2: Kim dài chỉ số 12 là giờ đúng (chỉ số 6 là 30 phút) → 4 giờ đúng!',
        ],
        finalAnswer: '4 giờ',
      };
    }

    if (q0Prompt.includes('□') || q0Prompt.toLowerCase().includes('còn thiếu')) {
      return {
        title: 'Tìm số trong ô trống □',
        samplePrompt: 'Tìm số còn thiếu: 6 + □ = 14',
        steps: [
          'Bước 1: Muốn biết 6 thêm mấy bằng 14, ta lấy tổng trừ số đã biết: 14 − 6 = 8.',
          'Bước 2: Thay 8 vào kiểm tra lại: 6 + 8 = 14 (chuẩn rồi!).',
        ],
        finalAnswer: '□ = 8',
      };
    }

    if (q0Prompt.toLowerCase().includes('so sánh') || q0Prompt.includes('chọn dấu')) {
      return {
        title: 'Mẹo điền dấu > , < , =',
        samplePrompt: 'Chọn dấu thích hợp: 5 + 4  □  8',
        steps: [
          'Bước 1: Tính gọn từng bên trước: bên trái 5 + 4 = 9, bên phải là 8.',
          'Bước 2: Số 9 lớn hơn 8 → mở miệng dấu rộng về phía số lớn hơn: 9 > 8.',
        ],
        finalAnswer: '>',
      };
    }

    if (q0Prompt.includes('×') || allText.includes('bảng nhân')) {
      const a = lesson.grade <= 2 ? 5 : 6;
      const b = 4;
      return {
        title: 'Nhẩm phép nhân nhanh',
        samplePrompt: `Tính: ${a} × ${b} = ?`,
        steps: [
          `Bước 1: ${a} × ${b} là ${b} lần số ${a} cộng lại với nhau.`,
          `Bước 2: Nhẩm bảng nhân ${a}: ${a} × ${b} = ${a * b}.`,
        ],
        finalAnswer: `${a * b}`,
      };
    }

    if (/\d\s*[:÷]\s*\d/.test(q0Prompt) || allText.includes('phép chia')) {
      return {
        title: 'Nhẩm phép chia từ bảng nhân',
        samplePrompt: 'Tính: 18 : 3 = ?',
        steps: [
          'Bước 1: Tự hỏi: 3 nhân với mấy thì bằng 18?',
          'Bước 2: Vì 3 × 6 = 18 nên 18 : 3 = 6.',
        ],
        finalAnswer: '6',
      };
    }

    if (/\d\s*[-−]\s*\d/.test(q0Prompt)) {
      return lesson.grade === 1
        ? {
            title: 'Trừ qua 10 siêu dễ',
            samplePrompt: 'Tính: 13 − 5 = ?',
            steps: [
              'Bước 1: Tách 5 thành 3 và 2 để trừ về tròn 10 trước: 13 − 3 = 10.',
              'Bước 2: Lấy 10 trừ tiếp 2 còn lại: 10 − 2 = 8.',
            ],
            finalAnswer: '8',
          }
        : {
            title: 'Đặt tính trừ có nhớ',
            samplePrompt: 'Tính: 52 − 18 = ?',
            steps: [
              'Bước 1: Hàng đơn vị: 2 không trừ được 8, mượn 1 chục thành 12 − 8 = 4 (nhớ 1).',
              'Bước 2: Hàng chục: 5 − 1 − 1 (vừa mượn) = 3 → Ghép lại được 34.',
            ],
            finalAnswer: '34',
          };
    }

    return lesson.grade === 1
      ? {
          title: 'Gộp cho tròn 10 rồi cộng',
          samplePrompt: 'Tính: 8 + 5 = ?',
          steps: [
            'Bước 1: Số 8 cần thêm 2 nữa là tròn 10, nên tách 5 thành 2 và 3.',
            'Bước 2: Lấy 8 + 2 = 10, rồi 10 + 3 = 13.',
          ],
          finalAnswer: '13',
        }
      : {
          title: 'Đặt tính cộng có nhớ',
          samplePrompt: 'Tính: 37 + 25 = ?',
          steps: [
            'Bước 1: Hàng đơn vị: 7 + 5 = 12, viết 2 nhớ 1 chục.',
            'Bước 2: Hàng chục: 3 + 2 = 5, thêm 1 vừa nhớ bằng 6 → Kết quả 62.',
          ],
          finalAnswer: '62',
        };
  }

  if (lesson.subject === 'vietnamese') {
    if (allText.includes('c/k') || allText.includes('g/gh') || allText.includes('ng/ngh')) {
      return {
        title: 'Mẹo nhớ k, gh, ngh trong 5 giây',
        samplePrompt: 'Điền "g" hay "gh" vào chỗ trống: "...ế gỗ"?',
        steps: [
          'Bước 1: Nhìn chữ cái ngay phía sau chỗ trống → đó là chữ "ê".',
          'Bước 2: Đứng trước i, e, ê luôn dùng k, gh, ngh → Chọn "gh" (ghế gỗ)!',
        ],
        finalAnswer: 'gh (ghế gỗ)',
      };
    }

    if (
      allText.includes('sự vật') ||
      allText.includes('hoạt động') ||
      allText.includes('đặc điểm') ||
      allText.includes('danh từ') ||
      allText.includes('động từ') ||
      allText.includes('tính từ')
    ) {
      const useAdvancedTerms = lesson.grade >= 4;
      return {
        title: useAdvancedTerms
          ? 'Phân biệt Danh từ – Động từ – Tính từ'
          : 'Phân biệt Sự vật – Hoạt động – Đặc điểm',
        samplePrompt: 'Xếp 3 từ: "bút chì", "chạy nhảy", "xanh biếc" vào đúng nhóm:',
        steps: [
          useAdvancedTerms
            ? 'Bước 1: Gọi tên người/vật là Danh từ ("bút chì"); chỉ việc làm là Động từ ("chạy nhảy").'
            : 'Bước 1: Gọi tên đồ vật, con vật là Từ chỉ sự vật ("bút chì"); chỉ việc làm là Từ chỉ hoạt động ("chạy nhảy").',
          useAdvancedTerms
            ? 'Bước 2: Tả màu sắc, tính chất là Tính từ ("xanh biếc").'
            : 'Bước 2: Tả màu sắc, hình dáng, tính nết là Từ chỉ đặc điểm ("xanh biếc").',
        ],
        finalAnswer: 'bút chì · chạy nhảy · xanh biếc',
      };
    }

    if (allText.includes('so sánh') || allText.includes('nhân hóa')) {
      return {
        title: 'Phân biệt So sánh & Nhân hóa',
        samplePrompt: 'Câu "Ông mặt trời mỉm cười tỏa nắng" dùng biện pháp nào?',
        steps: [
          'Bước 1: So sánh đối chiếu 2 vật (thường có chữ "như", "tựa như").',
          'Bước 2: Nhân hóa gọi/tả vật giống con người → Mặt trời được gọi là "ông" và biết "mỉm cười" nên là Nhân hóa!',
        ],
        finalAnswer: 'Nhân hóa',
      };
    }

    if (allText.includes('tục ngữ') || allText.includes('thành ngữ')) {
      return {
        title: 'Hiểu nhanh Tục ngữ – Thành ngữ',
        samplePrompt: 'Điền từ còn thiếu: "Ăn quả nhớ kẻ trồng ___"',
        steps: [
          'Bước 1: Nghĩ về hình ảnh thật: muốn có quả ngọt ăn thì phải có người trồng cây.',
          'Bước 2: Điền chữ "cây" — câu tục ngữ nhắc ta biết ơn người đi trước!',
        ],
        finalAnswer: 'cây',
      };
    }

    if (allText.includes('trái nghĩa') || allText.includes('ngược lại')) {
      return {
        title: 'Tìm từ trái nghĩa cực dễ',
        samplePrompt: 'Từ nào TRÁI NGHĨA với từ "sáng"?',
        steps: [
          'Bước 1: Hình dung cảnh ngược lại: ban ngày bầu trời rất "sáng", còn ban đêm thì...?',
          'Bước 2: Ban đêm bầu trời "tối" → Trái nghĩa với "sáng" là "tối"!',
        ],
        finalAnswer: 'tối',
      };
    }

    if (allText.includes('đồng nghĩa') || allText.includes('cùng nghĩa')) {
      return {
        title: 'Tìm từ đồng nghĩa (cùng nghĩa)',
        samplePrompt: 'Từ nào CÙNG NGHĨA với từ "chăm chỉ"?',
        steps: [
          'Bước 1: Tìm từ có thể thay cho "chăm chỉ" trong câu "Bạn Lan rất chăm chỉ học bài".',
          'Bước 2: Thay bằng "siêng năng" câu vẫn giữ nguyên ý khen ngợi!',
        ],
        finalAnswer: 'siêng năng',
      };
    }

    if (allText.includes('dấu câu')) {
      return {
        title: 'Chọn đúng dấu cuối câu (. ? !)',
        samplePrompt: 'Cuối câu "Bạn đã ăn sáng chưa" đặt dấu nào?',
        steps: [
          'Bước 1: Xem câu dùng để kể (.), để hỏi (?), hay để khen/bộc lộ cảm xúc (!).',
          'Bước 2: Có chữ "chưa" ở cuối để hỏi bạn → đặt dấu chấm hỏi (?)!',
        ],
        finalAnswer: 'Dấu chấm hỏi (?)',
      };
    }

    return {
      title: 'Mẹo chọn từ đúng chính tả',
      samplePrompt: 'Viết "con sông" hay "con xông" mới đúng?',
      steps: [
        'Bước 1: Đọc to rõ âm đầu và nhớ nghĩa: dòng nước chảy lớn ở quê gọi là "con sông" (âm s).',
        'Bước 2: Đặt thử vào câu "Con sông quê em hiền hòa" thấy hợp nghĩa hoàn toàn!',
      ],
      finalAnswer: 'con sông',
    };
  }

  // === ENGLISH: Match actual topic & grade (never hardcode "Apple" for every stage!) ===
  if (allText.includes('last ') || allText.includes('yesterday') || allText.includes('past simple')) {
    return {
      title: 'Mẹo chia thì Quá khứ đơn',
      samplePrompt: 'Chọn từ đúng: "Yesterday, I ___ my grandma." (visit / visited)',
      steps: [
        'Bước 1: Tìm từ chỉ thời gian: "Yesterday" (hôm qua) là việc ĐÃ XẢY RA rồi.',
        'Bước 2: Chọn động từ quá khứ thêm đuôi "-ed" (hoặc cột quá khứ như go → went): "visited"!',
      ],
      finalAnswer: 'visited',
    };
  }

  if (allText.includes('should') || allText.includes('toothache') || allText.includes('matter')) {
    return {
      title: 'Lời khuyên sức khỏe (Should / Shouldn\'t)',
      samplePrompt: '"I have a fever." (Mình bị sốt) → Nên khuyên bạn thế nào?',
      steps: [
        'Bước 1: "You should..." là bạn NÊN làm; "You shouldn\'t..." là bạn KHÔNG NÊN làm.',
        'Bước 2: Khi bị sốt thì nên nghỉ ngơi: "You should take a rest."!',
      ],
      finalAnswer: 'You should take a rest.',
    };
  }

  if (allText.includes('what time') || allText.includes("o'clock") || allText.includes('thirty')) {
    return {
      title: 'Cách nói giờ trong Tiếng Anh',
      samplePrompt: 'Đồng hồ chỉ 7:30 đọc bằng Tiếng Anh thế nào?',
      steps: [
        'Bước 1: Đọc số giờ trước (7 = seven), số phút sau (30 = thirty).',
        'Bước 2: Ghép lại: "It\'s seven thirty." (Trước giờ giấc luôn dùng giới từ "at"!).',
      ],
      finalAnswer: "It's seven thirty.",
    };
  }

  if (allText.includes('than ') || allText.includes('comparative') || allText.includes('so sánh')) {
    return {
      title: 'Câu so sánh hơn (có chữ "than")',
      samplePrompt: 'Chọn từ đúng: "A giraffe is ___ than a dog." (tall / taller)',
      steps: [
        'Bước 1: Thấy chữ "than" (hơn) → dùng so sánh hơn.',
        'Bước 2: Tính từ ngắn thêm đuôi "-er" (tall → taller; tính từ dài thêm "more" đằng trước)!',
      ],
      finalAnswer: 'taller',
    };
  }

  if (allText.includes('look!') || allText.includes('doing') || allText.includes('present continuous')) {
    return {
      title: 'Việc đang diễn ra (am / is / are + V-ing)',
      samplePrompt: 'Chọn từ đúng: "Look! She ___ a book." (reads / is reading)',
      steps: [
        'Bước 1: Có "Look!" hoặc "now" (ngay bây giờ) → việc đang diễn ra trước mắt.',
        'Bước 2: Chủ ngữ "She" (1 người) đi với "is" + động từ đuôi "-ing": "is reading"!',
      ],
      finalAnswer: 'is reading',
    };
  }

  if (allText.includes('khác loại') || allText.includes('khác nhóm') || allText.includes('odd one out')) {
    return {
      title: 'Mẹo tìm từ Khác Loại (Odd one out)',
      samplePrompt: 'Chọn từ khác loại: dog, cat, bird, pencil',
      steps: [
        'Bước 1: Dịch nhanh nghĩa: "dog" (chó), "cat" (mèo), "bird" (chim) đều là con vật.',
        'Bước 2: Riêng "pencil" (bút chì) là đồ dùng học tập → Chọn "pencil"!',
      ],
      finalAnswer: 'pencil',
    };
  }

  if (allText.includes('khi bạn hỏi') || allText.includes('how old') || allText.includes('how are you')) {
    return {
      title: 'Mẹo chọn câu trả lời giao tiếp',
      samplePrompt: 'Khi bạn hỏi: "How are you?", con đáp lại thế nào?',
      steps: [
        'Bước 1: Bấm 🔊 nghe câu hỏi: "How are you?" nghĩa là "Bạn có khỏe không?".',
        'Bước 2: Đáp lại lịch sự: "I\'m fine, thank you!" (Mình khỏe, cảm ơn bạn!).',
      ],
      finalAnswer: "I'm fine, thank you!",
    };
  }

  // Grade-matched vocabulary / sentence example
  const gradeExamples: Record<Grade, QuickLearnExample> = {
    1: {
      title: 'Nghe chuẩn & nhớ từ Tiếng Anh Lớp 1',
      samplePrompt: 'Con mèo trong Tiếng Anh gọi là gì?',
      steps: [
        'Bước 1: Bấm nút 🔊 ở từng đáp án để nghe giọng cô bản xứ đọc từng từ.',
        'Bước 2: Con mèo là "Cat" (còn "Dog" là con chó, "Fish" là con cá)!',
      ],
      finalAnswer: 'Cat',
    },
    2: {
      title: 'Học từ & câu Tiếng Anh Lớp 2',
      samplePrompt: 'Điền từ đúng: "I ___ milk." (Mình thích sữa)',
      steps: [
        'Bước 1: Muốn nói "Mình thích món gì", ta dùng mẫu câu "I like...".',
        'Bước 2: Ghép lại thành "I like milk." và bấm 🔊 nghe phát âm chuẩn nhé!',
      ],
      finalAnswer: 'like',
    },
    3: {
      title: 'Từ vựng & Mẫu câu Tiếng Anh Lớp 3',
      samplePrompt: 'Điền "have" hay "has": "He ___ a cute rabbit."',
      steps: [
        'Bước 1: Nhìn chủ ngữ đầu câu: "He" (cậu ấy) chỉ 1 người ngôi thứ ba số ít.',
        'Bước 2: Với He / She / It ta dùng "has" (còn I / You / We / They dùng "have")!',
      ],
      finalAnswer: 'has',
    },
    4: {
      title: 'Từ vựng & Ngữ pháp Tiếng Anh Lớp 4',
      samplePrompt: 'Hỏi nghề nghiệp: "What does your mother do?"',
      steps: [
        'Bước 1: Mẫu "What does ... do?" hỏi người thân làm nghề gì.',
        'Bước 2: Chọn câu trả lời nêu tên nghề nghiệp, ví dụ: "She is a doctor." (Mẹ là bác sĩ).',
      ],
      finalAnswer: 'She is a doctor.',
    },
    5: {
      title: 'Từ vựng & Ngữ pháp Tiếng Anh Lớp 5',
      samplePrompt: 'Điền từ đúng: "How ___ do you play sports? — Every day."',
      steps: [
        'Bước 1: Nhìn câu trả lời "Every day" (mỗi ngày) → nói về mức độ thường xuyên.',
        'Bước 2: Hỏi mức độ thường xuyên luôn dùng "How often...?"!',
      ],
      finalAnswer: 'often',
    },
  };
  return gradeExamples[lesson.grade];
}

function diagnoseSpecificMistake(
  question: Question,
  trimmedUser: string,
  correct: string,
  subject: SubjectId
): string | null {
  const prompt = question.prompt || '';
  const lowerPrompt = prompt.toLowerCase();

  if (subject === 'math') {
    if (['>', '<', '='].includes(correct) && ['>', '<', '='].includes(trimmedUser)) {
      return `Con chọn dấu "${trimmedUser}" bị ngược chiều rồi. Mẹo dễ nhớ: miệng rộng của dấu luôn mở về phía số LỚN hơn nhé!`;
    }

    const uNum = Number(trimmedUser.replace(',', '.').replace(/[^\d.-]/g, ''));
    const cNum = Number(correct.replace(',', '.').replace(/[^\d.-]/g, ''));
    if (
      Number.isFinite(uNum) &&
      Number.isFinite(cNum) &&
      /\d/.test(trimmedUser) &&
      /\d/.test(correct) &&
      uNum !== cNum
    ) {
      // 1. Order of operations trap: c + a × b where child did (c + a) × b
      const orderMatch = prompt.match(/(\d+)\s*([+\-])\s*(\d+)\s*×\s*(\d+)/);
      if (orderMatch) {
        const n1 = Number(orderMatch[1]);
        const op1 = orderMatch[2];
        const n2 = Number(orderMatch[3]);
        const n3 = Number(orderMatch[4]);
        const wrongLeftToRight = (op1 === '+' ? n1 + n2 : n1 - n2) * n3;
        if (uNum === wrongLeftToRight) {
          return `Con tính ${n1} ${op1} ${n2} trước nên ra ${trimmedUser}. Nhớ làm phép NHÂN (${n2} × ${n3}) trước rồi mới ${op1 === '+' ? 'cộng' : 'trừ'} nhé!`;
        }
      }

      // 2. Perimeter vs Area trap on rectangle
      const rectNums = Array.from(prompt.matchAll(/(\d+)\s*(?:cm|m|dm)\b/gi)).map((m) => Number(m[1]));
      if (rectNums.length >= 2) {
        const [l, w] = rectNums;
        if (lowerPrompt.includes('chu vi')) {
          if (uNum === l + w) {
            return `Con mới cộng Dài + Rộng (${l} + ${w} = ${l + w}) mà quên NHÂN 2 để tính đủ 4 cạnh hình chữ nhật rồi!`;
          }
          if (uNum === l * w) {
            return `Con vừa lấy ${l} × ${w} = ${uNum} (đó là Diện tích), còn đề đang hỏi Chu vi là (${l} + ${w}) × 2 nhé!`;
          }
        } else if (lowerPrompt.includes('diện tích')) {
          if (uNum === (l + w) * 2) {
            return `Con vừa tính Chu vi (${l} + ${w}) × 2 = ${uNum}, còn Diện tích thì chỉ lấy Dài × Rộng (${l} × ${w}) thôi nhé!`;
          }
        }
      }

      // 3. Missing number inverse operation trap
      const addMissing = prompt.match(/(\d+)\s*\+\s*□\s*=\s*(\d+)|□\s*\+\s*(\d+)\s*=\s*(\d+)/);
      if (addMissing) {
        const known = Number(addMissing[1] ?? addMissing[3]);
        const total = Number(addMissing[2] ?? addMissing[4]);
        if (uNum === known + total) {
          return `Con vừa lấy ${known} + ${total} = ${uNum} rồi! Vì ${known} cộng ô trống bằng ${total}, con phải lấy tổng ${total} TRỪ đi ${known} nhé.`;
        }
      }
      const subMissingFirst = prompt.match(/□\s*[-−]\s*(\d+)\s*=\s*(\d+)/);
      if (subMissingFirst) {
        const sub = Number(subMissingFirst[1]);
        const rem = Number(subMissingFirst[2]);
        if (uNum === Math.abs(rem - sub)) {
          return `Số đứng trước dấu trừ là số lớn nhất ban đầu, nên con cần lấy ${rem} CỘNG ${sub} (không phải trừ) nhé!`;
        }
      }

      // 4. Carry / borrow slip (exact ±10 or ±100 difference!)
      const diff = Math.abs(uNum - cNum);
      const twoOp = prompt.match(/(\d+)\s*([+\-−])\s*(\d+)/);
      if (twoOp && !prompt.includes('□')) {
        const a = Number(twoOp[1]);
        const op = twoOp[2];
        const b = Number(twoOp[3]);
        if ((op === '-' || op === '−') && uNum === a + b) {
          return `Đề bài là phép TRỪ (${a} − ${b}), nhưng con vừa tính nhầm sang phép cộng (${a} + ${b} = ${uNum}) rồi!`;
        }
        if (op === '+' && uNum === Math.abs(a - b)) {
          return `Đề bài là phép CỘNG (${a} + ${b}), nhưng con vừa tính nhầm sang phép trừ rồi!`;
        }
        if (diff === 10 && a >= 10) {
          if (op === '+' && uNum < cNum) {
            return `Con tính đúng hàng đơn vị rồi, nhưng quên cộng thêm 1 chục CÓ NHỚ sang hàng chục nên ra ${trimmedUser} đó!`;
          }
          if ((op === '-' || op === '−') && uNum > cNum) {
            return `Con trừ đúng hàng đơn vị rồi, nhưng quên trừ đi 1 chục ĐÃ MƯỢN ở hàng chục nên ra ${trimmedUser} đó!`;
          }
        }
      }

      // 5. Off-by-1 counting slip
      if (diff === 1) {
        return `Suýt đúng rồi! Kết quả "${trimmedUser}" của con chỉ lệch đúng 1 đơn vị so với đáp án chuẩn thôi.`;
      }
      return `Kết quả "${trimmedUser}" chưa chính xác. Mình cùng nhẩm lại từng bước thật chậm bên dưới nhé!`;
    }
  }

  if (subject === 'english') {
    const lowerUser = trimmedUser.toLowerCase();
    const userViMeaning = EN_OPTION_MEANINGS[lowerUser];
    if (userViMeaning) {
      return `Con chọn "${trimmedUser}" (${userViMeaning}), chưa khớp với câu hỏi rồi!`;
    }
    const userEnWord = VI_TO_EN_MEANINGS[lowerUser];
    if (userEnWord) {
      return `"${trimmedUser}" là nghĩa của từ "${userEnWord}", chưa phải nghĩa của từ trong đề bài nhé!`;
    }
    return `Đáp án "${trimmedUser}" chưa khớp với mẫu câu này. Cùng Bim xem nghĩa rất dễ nhớ bên dưới nhé!`;
  }

  if (subject === 'vietnamese') {
    if (['.', '?', '!'].includes(correct) && ['.', '?', '!'].includes(trimmedUser)) {
      const markRole: Record<string, string> = {
        '.': 'câu kể bình thường',
        '?': 'câu dùng để hỏi',
        '!': 'câu bộc lộ cảm xúc, khen ngợi',
      };
      return `Dấu "${trimmedUser}" dùng cho ${markRole[trimmedUser]}, còn câu trong đề là ${markRole[correct]} nhé!`;
    }
    if (
      (correct === 'gh' && trimmedUser === 'g') ||
      (correct === 'ngh' && trimmedUser === 'ng') ||
      (correct === 'k' && trimmedUser === 'c')
    ) {
      return `Trước các chữ i, e, ê mình bắt buộc phải dùng k, gh, ngh (không viết "${trimmedUser}") nhé!`;
    }
    if (
      (correct === 'g' && trimmedUser === 'gh') ||
      (correct === 'ng' && trimmedUser === 'ngh') ||
      (correct === 'c' && trimmedUser === 'k')
    ) {
      return `Chỉ trước i, e, ê mới dùng k, gh, ngh; còn trước các chữ a, o, ô, ơ, u, ư mình viết "${correct}" nhé!`;
    }
    if (lowerPrompt.includes('trái nghĩa') || lowerPrompt.includes('ngược lại')) {
      return `"${trimmedUser}" chưa phải là từ mang nghĩa trái ngược trong câu này. Mình xem câu ví dụ bên dưới là nhớ ngay!`;
    }
    return `"${trimmedUser}" chưa chính xác ở câu này. Cùng Bim xem mẹo phân biệt bên dưới nhé!`;
  }

  return null;
}

function buildChildFriendlySteps(question: Question, correct: string, subject: SubjectId): string[] {
  const prompt = (question.prompt || '').trim();
  const rawExp = (question.explanation || '').trim();
  const rawHint = (question.hint || '').trim();

  // Auto-upgrade bare 2-operand math explanations like "34 + 18 = 52." into real step-by-step place-value breakdown!
  if (subject === 'math') {
    const bareArithRe = /^\d+\s*[+\-−×:]\s*\d+\s*=\s*\d+\.?$/;
    const exprMatch = prompt.match(/(\d+)\s*([+\-−×:])\s*(\d+)\s*=\s*(?:\?|\.{2,}|_{2,})/);
    if (exprMatch && (!rawExp || bareArithRe.test(rawExp))) {
      const a = Number(exprMatch[1]);
      const rawOp = exprMatch[2];
      const op: '+' | '-' | '×' | ':' = rawOp === '−' ? '-' : (rawOp as '+' | '-' | '×' | ':');
      const b = Number(exprMatch[3]);
      return explainTwoNumberArithmetic(a, op, b).steps;
    }

    // Decimal bare explanation like "4,6 + 2,8 = 7,4."
    const decMatch = prompt.match(/(\d+),(\d+)\s*([+\-−])\s*(\d+),(\d+)/);
    if (decMatch && (!rawExp || /^[\d,]+\s*[+\-−]\s*[\d,]+\s*=\s*[\d,]+\.?$/.test(rawExp))) {
      const op = decMatch[3] === '−' ? '-' : decMatch[3];
      return [
        `Đặt hai dấu phẩy thẳng cột nhau: ${decMatch[1]},${decMatch[2]} và ${decMatch[4]},${decMatch[5]}.`,
        `Tính từ phải sang trái (phần thập phân trước rồi đến phần nguyên) → ${decMatch[1]},${decMatch[2]} ${op} ${decMatch[4]},${decMatch[5]} = ${correct}.`,
      ];
    }
  }

  const steps: string[] = [];
  if (rawExp && rawExp !== correct) {
    steps.push(rawExp);
  }

  // Only include hint if explanation is empty OR hint adds genuinely different helpful context
  if (steps.length === 0 && rawHint) {
    steps.push(rawHint);
  } else if (
    rawHint &&
    rawExp &&
    rawExp.length < 36 &&
    !rawExp.toLowerCase().includes(rawHint.toLowerCase().slice(0, 14)) &&
    !rawHint.toLowerCase().includes(rawExp.toLowerCase().slice(0, 14))
  ) {
    steps.unshift(rawHint);
  }

  if (steps.length === 0) {
    if (question.type === 'order') {
      steps.push(`Ghép lần lượt từng từ/số theo đúng thứ tự: ${correct}.`);
    } else {
      steps.push(`Đáp án phù hợp với yêu cầu của câu hỏi là "${correct}".`);
    }
  }

  return steps;
}

/**
 * Breaks down feedback into clear, warm, non-repetitive primary-school language when a child answers wrongly:
 * 1) Specific, empathetic explanation of why their choice slipped
 * 2) Concrete step-by-step solution (auto-expanding bare arithmetic equations!)
 * 3) Clean spoken script (compatible with bilingual Vi+En voice switching!)
 */
export function buildStepByStepCoaching(
  question: Question,
  userAnswer: string,
  subject: SubjectId,
  selectedLeft?: string
): CoachingBreakdown {
  const trimmedUser = userAnswer.trim();
  const pairs = question.type === 'match' ? question.pairs : undefined;
  const correct =
    pairs?.map((pair) => `${pair.left} → ${pair.right}`).join(', ') || question.correctAnswer;

  let mistakeNote = '';
  if (question.type === 'match') {
    const pair = pairs?.find((item) => item.left === selectedLeft);
    mistakeNote = pair
      ? `Con ghép "${trimmedUser}" chưa khớp rồi. Thẻ "${pair.left}" đi đôi với "${pair.right}" nhé!`
      : 'Hai thẻ con vừa chạm chưa phải một cặp đúng. Mình xem các cặp đúng bên dưới nhé!';
  } else if (trimmedUser) {
    mistakeNote =
      diagnoseSpecificMistake(question, trimmedUser, correct, subject) ||
      `Con chọn "${trimmedUser}" chưa đúng rồi. Cùng Bim xem cách làm dễ hiểu nhé!`;
  } else {
    mistakeNote = 'Không sao đâu, mình cùng xem Bim hướng dẫn từng bước thật dễ hiểu nhé!';
  }

  const steps = buildChildFriendlySteps(question, correct, subject);
  const spokenAnswer =
    subject === 'english' && !/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(correct)
      ? `"${correct}"`
      : correct;
  const spokenScript = `${mistakeNote} ${steps.join(' ')} Đáp án đúng là ${spokenAnswer}.`;

  return {
    mistakeNote,
    steps,
    correctAnswer: correct,
    spokenScript,
  };
}

/**
 * Creates a same-skill variant question with fresh numbers (for pure arithmetic)
 * or shuffled options/tokens (for language/visual questions) for the mandatory
 * end-of-stage Mastery Retry Loop.
 */
export function buildMasteryVariant(question: Question, retryRound: number): Question {
  const hasVisualAid = Boolean(
    question.visual ||
      question.tenFrame ||
      question.interactiveTenFrame ||
      question.verticalMath ||
      question.fractionVisual ||
      question.balanceScale ||
      question.numberLine ||
      question.clockVisual ||
      question.threeGroupVisual
  );

  // Pattern 1: Pure 2-operand whole-number arithmetic "Tính: A + B = ?" / "A - B = ?" / "A × B = ?"
  const trimmedPrompt = question.prompt.trim();
  const arithMatch = trimmedPrompt.match(
    /^([^0-9+\-−×x÷*/().,]+:\s*|^)(\d+)\s*([+\-−×])\s*(\d+)\s*=\s*\?$/
  );
  if (arithMatch && !hasVisualAid) {
    const prefix = arithMatch[1] || '';
    const origA = Number(arithMatch[2]);
    const op = arithMatch[3];
    const origB = Number(arithMatch[4]);
    const expectedOrig =
      op === '+' ? origA + origB : op === '×' ? origA * origB : origA - origB;

    if (String(expectedOrig) === question.correctAnswer.trim()) {
      const candidateShifts = retryRound === 1 ? [1, -1, 2, -2] : [2, -2, 1, -1];
      let newA: number | null = null;
      let newB = origB;
      let ans = 0;
      let opLabel: '+' | '-' | '×' = '+';

      if (op === '+') {
        opLabel = '+';
        const origNoCarry = (origA % 10) + (origB % 10) < 10;
        const mustKeepNoCarry =
          trimmedPrompt.toLowerCase().includes('không nhớ') || origNoCarry;
        for (const s of candidateShifts) {
          const candA = origA + s;
          if (candA <= 0) continue;
          if (mustKeepNoCarry && (candA % 10) + (origB % 10) >= 10) continue;
          if (origA + origB <= 10 && candA + origB > 10) continue;
          newA = candA;
          ans = candA + origB;
          break;
        }
      } else if (op === '-' || op === '−') {
        opLabel = '-';
        const origNoBorrow = origA >= 10 && origA % 10 >= origB % 10;
        const mustKeepNoBorrow =
          trimmedPrompt.toLowerCase().includes('không nhớ') || origNoBorrow;
        for (const s of candidateShifts) {
          const candA = origA + s;
          if (candA <= origB) continue;
          if (mustKeepNoBorrow && candA % 10 < origB % 10) continue;
          if (origA < 20 && origA > 10 && origB < 10 && origA % 10 < origB) {
            if (candA >= 20 || candA % 10 >= origB) continue;
          }
          newA = candA;
          ans = candA - origB;
          break;
        }
      } else {
        opLabel = '×';
        const candB = Math.max(2, origB + (origB >= 9 ? -1 : retryRound === 1 ? 1 : -1));
        if (candB !== origB) {
          newA = origA;
          newB = candB;
          ans = newA * newB;
        }
      }

      if (newA !== null) {
        const newPrompt = `${prefix}${newA} ${opLabel} ${newB} = ?`;
        const newCorrect = String(ans);
        const newOptions = question.type === 'choice' ? makeNumericDistractors(ans, 3) : undefined;
        const { hint, fullExplanation } = explainTwoNumberArithmetic(newA, opLabel, newB);

        return {
          ...question,
          id: `${question.id}-retry-${retryRound}`,
          prompt: newPrompt,
          options: newOptions,
          correctAnswer: newCorrect,
          acceptedAnswers: [newCorrect],
          hint,
          explanation: fullExplanation,
          scaffoldQuestion: undefined,
          isReviewQuestion: true,
        };
      }
    }
  }

  // Pattern 2: Pure missing number "A + □ = C"
  const missingMatch = trimmedPrompt.match(
    /^([^0-9+\-−×x÷*/().,]+:\s*|^)(\d+)\s*\+\s*□\s*=\s*(\d+)$/
  );
  if (missingMatch && !hasVisualAid) {
    const prefix = missingMatch[1] || '';
    const origA = Number(missingMatch[2]);
    const origC = Number(missingMatch[3]);
    if (String(origC - origA) === question.correctAnswer.trim()) {
      const shift = retryRound === 1 ? 1 : 2;
      const newA = origA + shift;
      const newC = origC + shift + 1;
      const ans = newC - newA;
      if (ans > 0) {
        const newPrompt = `${prefix}${newA} + □ = ${newC}`;
        const newCorrect = String(ans);
        return {
          ...question,
          id: `${question.id}-retry-${retryRound}`,
          prompt: newPrompt,
          options: question.type === 'choice' ? makeNumericDistractors(ans, 3) : undefined,
          correctAnswer: newCorrect,
          acceptedAnswers: [newCorrect],
          hint: `Muốn biết ${newA} thêm mấy bằng ${newC}, con lấy tổng ${newC} trừ đi ${newA} nhé!`,
          explanation: `Lấy ${newC} - ${newA} = ${ans}. Thử lại: ${newA} + ${ans} = ${newC} (đúng!).`,
          scaffoldQuestion: undefined,
          isReviewQuestion: true,
        };
      }
    }
  }

  // Fallback for language / visual / special questions: shuffle options or orderTokens
  return {
    ...question,
    id: `${question.id}-retry-${retryRound}`,
    options: question.options ? shuffleArr(question.options) : undefined,
    orderTokens: question.orderTokens ? shuffleArr(question.orderTokens) : undefined,
    scaffoldQuestion: undefined,
    isReviewQuestion: true,
  };
}
