import { Lesson, Question, SubjectId } from '../types';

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

/**
 * Generates a worked example with DIFFERENT numbers from the actual lesson questions
 * so the child learns the method first before solving the stage.
 */
export function buildQuickLearnExample(lesson: Lesson): QuickLearnExample {
  const q0 = lesson.questions[0];

  if (lesson.subject === 'math') {
    const promptText = q0?.prompt || '';
    const contextText = `${lesson.title || ''} ${promptText}`.toLowerCase();
    const hasPerimeter = contextText.includes('chu vi');
    const hasArea = contextText.includes('diện tích');
    const hasFraction = contextText.includes('phân số') || /\d+\s*\/\s*\d+/.test(promptText);
    const hasPercent = contextText.includes('phần trăm') || promptText.includes('%');
    const hasMultiply = promptText.includes('×') || promptText.includes('*');
    const hasDivide = /\d\s*[:÷]\s*\d/.test(promptText) || contextText.includes('phép chia') || contextText.includes('chia đều');
    const hasCompare =
      contextText.includes('so sánh') ||
      contextText.includes('lớn hơn') ||
      contextText.includes('nhỏ hơn') ||
      contextText.includes('điền dấu');
    const hasMissing = promptText.includes('□') || promptText.includes('...') || contextText.includes('tìm số');
    const hasMinus = /\d\s*[-−]\s*\d/.test(promptText);

    if (hasPerimeter && !hasArea) {
      return {
        title: 'Ví dụ mẫu: Tính chu vi hình chữ nhật',
        samplePrompt: 'Hình chữ nhật có chiều dài 6 cm, chiều rộng 4 cm. Chu vi là bao nhiêu?',
        steps: [
          'Bước 1: Nhớ công thức: Chu vi hình chữ nhật = (Chiều dài + Chiều rộng) × 2.',
          'Bước 2: Tính tổng dài và rộng trước: 6 + 4 = 10 (cm).',
          'Bước 3: Nhân đôi tổng đó: 10 × 2 = 20 (cm).',
        ],
        finalAnswer: '20 cm',
      };
    }

    if (hasArea) {
      return {
        title: 'Ví dụ mẫu: Tính chu vi & diện tích hình chữ nhật',
        samplePrompt: 'Hình chữ nhật dài 6 cm, rộng 4 cm → Chu vi và Diện tích là bao nhiêu?',
        steps: [
          'Bước 1: Chu vi là đường viền bao quanh: (6 + 4) × 2 = 20 (cm).',
          'Bước 2: Diện tích là phần bề mặt bên trong: 6 × 4 = 24 (cm²).',
          'Bước 3: Kiểm tra kỹ đề đang hỏi Chu vi (cm) hay Diện tích (cm²) trước khi chọn!',
        ],
        finalAnswer: 'Chu vi 20 cm · Diện tích 24 cm²',
      };
    }

    if (hasFraction) {
      return {
        title: 'Ví dụ mẫu: Tính với phân số',
        samplePrompt: 'Tính: 1/2 + 1/4 = ?',
        steps: [
          'Bước 1: Quy đồng mẫu số chung là 4: 1/2 = 2/4.',
          'Bước 2: Cộng tử số, giữ nguyên mẫu số: 2/4 + 1/4 = 3/4.',
          'Bước 3: Kiểm tra xem phân số đã tối giản chưa (3/4 đã tối giản!).',
        ],
        finalAnswer: '3/4',
      };
    }

    if (hasPercent) {
      return {
        title: 'Ví dụ mẫu: Tính tỉ số phần trăm',
        samplePrompt: 'Tìm 20% của 50:',
        steps: [
          'Bước 1: Muốn tìm 20% của 50, ta lấy 50 × 20 : 100.',
          'Bước 2: Tính 50 × 20 = 1 000, rồi chia 100 được 10.',
          'Bước 3: Kiểm tra nhanh: 20% là 1/5, mà 50 : 5 = 10 (chính xác!).',
        ],
        finalAnswer: '10',
      };
    }

    if (hasCompare) {
      return {
        title: 'Ví dụ mẫu: So sánh hai số / biểu thức',
        samplePrompt: 'So sánh: 6 + 4 ... 9',
        steps: [
          'Bước 1: Tính giá trị từng vế trước: 6 + 4 = 10.',
          'Bước 2: So sánh hai kết quả: 10 lớn hơn 9.',
          'Bước 3: Chọn dấu > (mở miệng về phía số lớn hơn).',
        ],
        finalAnswer: '6 + 4 > 9',
      };
    }

    if (hasMissing) {
      return {
        title: 'Ví dụ mẫu: Tìm số còn thiếu',
        samplePrompt: 'Tìm số thích hợp: 5 + □ = 12',
        steps: [
          'Bước 1: Đọc kỹ xem tổng là bao nhiêu (tổng là 12) và đã biết số nào (đã biết 5).',
          'Bước 2: Đếm thêm từ 5 đến 12 hoặc lấy 12 trừ 5: 12 - 5 = 7.',
          'Bước 3: Thử lại: 5 + 7 = 12 (đúng!).',
        ],
        finalAnswer: '□ = 7',
      };
    }

    if (hasMultiply) {
      const a = lesson.grade <= 2 ? 3 : 6;
      const b = lesson.grade <= 2 ? 4 : 7;
      return {
        title: 'Ví dụ mẫu: Phép nhân nhanh',
        samplePrompt: `Tính: ${a} × ${b} = ?`,
        steps: [
          `Bước 1: Phép nhân ${a} × ${b} nghĩa là lấy ${a} lặp lại ${b} lần.`,
          `Bước 2: Nhẩm theo bảng nhân ${a}: ${a} × ${b} = ${a * b}.`,
          'Bước 3: Kiểm tra lại hàng đơn vị trước khi chọn đáp án.',
        ],
        finalAnswer: `${a * b}`,
      };
    }

    if (hasDivide) {
      const b = lesson.grade <= 3 ? 3 : 4;
      const ans = lesson.grade <= 3 ? 5 : 7;
      const a = b * ans;
      return {
        title: 'Ví dụ mẫu: Phép chia đều',
        samplePrompt: `Tính: ${a} : ${b} = ?`,
        steps: [
          `Bước 1: Tự hỏi: ${b} nhân với mấy thì bằng ${a}?`,
          `Bước 2: Nhẩm bảng nhân ${b}: thấy ${b} × ${ans} = ${a}.`,
          `Bước 3: Vậy ${a} : ${b} = ${ans}.`,
        ],
        finalAnswer: `${ans}`,
      };
    }

    if (hasMinus) {
      const a = lesson.grade === 1 ? 13 : 32;
      const b = lesson.grade === 1 ? 5 : 14;
      return {
        title: 'Ví dụ mẫu: Phép trừ cẩn thận',
        samplePrompt: `Tính: ${a} - ${b} = ?`,
        steps:
          lesson.grade === 1
            ? [
                'Bước 1: Tách 5 thành 3 và 2 để trừ về tròn 10.',
                'Bước 2: Lấy 13 - 3 = 10, rồi lấy tiếp 10 - 2 = 8.',
                'Bước 3: Thử lại bằng phép cộng: 8 + 5 = 13 (chính xác!).',
              ]
            : [
                'Bước 1: Trừ hàng đơn vị trước: 2 không trừ được 4, mượn 1 chục thành 12 - 4 = 8 (nhớ 1).',
                'Bước 2: Trừ hàng chục: 3 - 1 - 1 (nhớ) = 1.',
                'Bước 3: Ghép lại được 18. Thử lại: 18 + 14 = 32.',
              ],
        finalAnswer: `${a - b}`,
      };
    }

    const a = lesson.grade === 1 ? 7 : 26;
    const b = lesson.grade === 1 ? 4 : 17;
    return {
      title: 'Ví dụ mẫu: Cộng nhẩm từng bước',
      samplePrompt: `Tính: ${a} + ${b} = ?`,
      steps:
        lesson.grade === 1
          ? [
              'Bước 1: Tách 4 thành 3 và 1 để ghép với 7 cho tròn 10.',
              'Bước 2: 7 + 3 = 10, sau đó cộng tiếp 1 được 11.',
              'Bước 3: Đọc lại phép tính 7 + 4 = 11 trước khi bấm chọn.',
            ]
          : [
              'Bước 1: Cộng hàng đơn vị: 6 + 7 = 13, viết 3 nhớ 1.',
              'Bước 2: Cộng hàng chục: 2 + 1 + 1 (nhớ) = 4.',
              'Bước 3: Kết quả là 43.',
            ],
      finalAnswer: `${a + b}`,
    };
  }

  if (lesson.subject === 'vietnamese') {
    const vnContext = `${lesson.title || ''} ${q0?.prompt || ''}`.toLowerCase();
    if (
      vnContext.includes('sự vật') ||
      vnContext.includes('hoạt động') ||
      vnContext.includes('đặc điểm') ||
      vnContext.includes('danh từ') ||
      vnContext.includes('động từ') ||
      vnContext.includes('tính từ')
    ) {
      return {
        title: 'Ví dụ mẫu: Phân biệt Từ chỉ sự vật, hoạt động, đặc điểm',
        samplePrompt: 'Phân loại các từ: "bút chì", "chạy nhảy", "xanh biếc"',
        steps: [
          'Bước 1: Từ chỉ sự vật (Danh từ) gọi tên người, đồ vật, con vật, cây cối → "bút chì".',
          'Bước 2: Từ chỉ hoạt động (Động từ) nói việc đang làm → "chạy nhảy".',
          'Bước 3: Từ chỉ đặc điểm (Tính từ) tả màu sắc, hình dáng, tính nết → "xanh biếc".',
        ],
        finalAnswer: 'Sự vật: bút chì · Hoạt động: chạy nhảy · Đặc điểm: xanh biếc',
      };
    }

    if (vnContext.includes('so sánh') || vnContext.includes('nhân hóa') || vnContext.includes('biện pháp')) {
      return {
        title: 'Ví dụ mẫu: Phân biệt So sánh và Nhân hóa',
        samplePrompt: 'Câu "Ông mặt trời mỉm cười tỏa nắng" dùng biện pháp nào?',
        steps: [
          'Bước 1: So sánh thường có từ nối như "như", "giống như", "tựa như" để đối chiếu 2 sự vật.',
          'Bước 2: Nhân hóa là gọi hoặc tả vật bằng từ ngữ của con người ("ông", "mỉm cười").',
          'Bước 3: Mặt trời được gọi là "ông" và biết "mỉm cười" → Nhân hóa!',
        ],
        finalAnswer: 'Nhân hóa',
      };
    }

    return {
      title: 'Ví dụ mẫu: Đọc hiểu và chính tả',
      samplePrompt: 'Tìm từ viết đúng chính tả: "con sông" hay "con xông"?',
      steps: [
        'Bước 1: Đọc to cả hai từ để phân biệt âm đầu s / x.',
        'Bước 2: Nhớ nghĩa của từ: dòng nước chảy lớn gọi là "con sông" (viết với s).',
        'Bước 3: Ghép vào câu: "Con sông quê em nước chảy êm đềm." → hợp nghĩa!',
      ],
      finalAnswer: 'con sông',
    };
  }

  return {
    title: 'Ví dụ mẫu: Học từ & câu Tiếng Anh',
    samplePrompt: 'Chọn nghĩa đúng của từ "Apple"',
    steps: [
      'Bước 1: Bấm nút Nghe (hoặc Chậm 🐢) để nghe rõ phát âm tiếng Anh.',
      'Bước 2: Liên hệ với hình ảnh hoặc câu quen thuộc: "I eat a red apple."',
      'Bước 3: "Apple" có nghĩa là Quả táo!',
    ],
    finalAnswer: 'Quả táo',
  };
}

/**
 * Breaks down feedback into 3 clear pedagogical parts when a child answers wrongly:
 * 1) Where they went wrong
 * 2) Step-by-step way to solve it
 * 3) The correct answer
 */
export function buildStepByStepCoaching(
  question: Question,
  userAnswer: string,
  subject: SubjectId,
  selectedLeft?: string
): CoachingBreakdown {
  const trimmedUser = userAnswer.trim();
  const pairs = question.type === 'match' ? question.pairs : undefined;
  const correct = pairs?.map(pair => pair.left + ' → ' + pair.right).join(', ') || question.correctAnswer;

  let mistakeNote = '';
  if (question.type === 'match') {
    const pair = pairs?.find(item => item.left === selectedLeft);
    mistakeNote = pair
      ? `Con ghép “${trimmedUser}”. Thẻ “${pair.left}” cần ghép với “${pair.right}”.`
      : 'Hai thẻ con ghép chưa tạo thành cặp đúng. Mình cùng xem các cặp nhé.';
  } else if (trimmedUser) {
    const uNum = Number(trimmedUser.replace(',', '.'));
    const cNum = Number(correct.replace(',', '.'));
    if (subject === 'math' && Number.isFinite(uNum) && Number.isFinite(cNum) && uNum !== cNum) {
      const diff = Math.abs(uNum - cNum);
      mistakeNote =
        uNum > cNum
          ? `Con chọn "${trimmedUser}", lớn hơn kết quả đúng ${diff} đơn vị.`
          : `Con chọn "${trimmedUser}", nhỏ hơn kết quả đúng ${diff} đơn vị.`;
    } else {
      mistakeNote = `Con vừa chọn "${trimmedUser}", chưa khớp với yêu cầu của đề bài.`;
    }
  } else {
    mistakeNote = 'Câu này con làm chưa chính xác, mình cùng xem lại cách làm nhé.';
  }

  const steps: string[] = [];
  if (question.hint && question.hint.trim()) {
    steps.push(`Gợi ý cách nghĩ: ${question.hint.trim()}`);
  }
  if (question.explanation && question.explanation.trim()) {
    const cleanExp = question.explanation.trim();
    if (cleanExp !== correct) {
      steps.push(`Giải thích chi tiết: ${cleanExp}`);
    } else if (question.type === 'order') {
      steps.push(`Thứ tự đúng khi xếp lần lượt là: ${correct}.`);
    }
  }
  if (steps.length === 0) {
    steps.push(`Đọc kỹ lại đề bài và kiểm tra từng bước để tìm ra "${correct}".`);
  }

  const spokenScript = `${mistakeNote} ${steps.join(' ')} Đáp án đúng là ${correct}.`;

  return {
    mistakeNote,
    steps,
    correctAnswer: correct,
    spokenScript,
  };
}

function buildArithmeticHintAndExplanation(
  a: number,
  op: '+' | '-' | '×',
  b: number,
  ans: number
): { hint: string; explanation: string } {
  if (op === '+') {
    if (a < 10 && b < 10 && ans > 10) {
      const toTen = 10 - a;
      const rem = b - toTen;
      return {
        hint: `Tách ${b} thành ${toTen} và ${rem} để cộng với ${a} cho tròn 10 nhé!`,
        explanation: `Tách ${b} = ${toTen} + ${rem}. Ta có ${a} + ${toTen} = 10, rồi 10 + ${rem} = ${ans}.`,
      };
    }
    if (a >= 10 && b < 10 && (a % 10) + b < 10) {
      const units = a % 10;
      const tens = Math.floor(a / 10);
      return {
        hint: `Lấy hàng đơn vị ${units} cộng ${b} bằng ${units + b}, giữ nguyên ${tens} chục nhé!`,
        explanation: `Cộng hàng đơn vị: ${units} + ${b} = ${units + b}, giữ nguyên ${tens} chục được ${ans}.`,
      };
    }
    return {
      hint: `Cộng lần lượt hàng đơn vị trước rồi cộng hàng chục: ${a} + ${b}.`,
      explanation: `Tính từng bước: ${a} + ${b} = ${ans}.`,
    };
  }

  if (op === '-') {
    if (a >= 10 && b < 10 && a % 10 >= b) {
      const units = a % 10;
      const tens = Math.floor(a / 10);
      return {
        hint: `Lấy ${units} trừ ${b} bằng ${units - b}, giữ nguyên ${tens} chục nhé!`,
        explanation: `Trừ hàng đơn vị: ${units} - ${b} = ${units - b}, giữ nguyên ${tens} chục được ${ans}.`,
      };
    }
    if (a > 10 && a < 20 && b < 10 && a % 10 < b) {
      const units = a % 10;
      const rem = b - units;
      return {
        hint: `Tách ${b} thành ${units} và ${rem} để trừ về 10 trước: ${a} - ${units} = 10, rồi trừ tiếp ${rem}!`,
        explanation: `Tách ${b} = ${units} + ${rem}. Ta có ${a} - ${units} = 10, rồi 10 - ${rem} = ${ans}.`,
      };
    }
    return {
      hint: `Trừ lần lượt hàng đơn vị trước rồi trừ hàng chục: ${a} - ${b}.`,
      explanation: `Tính từng bước: ${a} - ${b} = ${ans}.`,
    };
  }

  return {
    hint: `Nhẩm bảng nhân ${a}: lấy ${a} lặp lại ${b} lần nhé!`,
    explanation: `Theo bảng nhân ${a}: ${a} × ${b} = ${ans}.`,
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

    // Only mutate when the original question's answer matches the 2-operand expression itself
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
        const { hint, explanation } = buildArithmeticHintAndExplanation(newA, opLabel, newB, ans);

        return {
          ...question,
          id: `${question.id}-retry-${retryRound}`,
          prompt: newPrompt,
          options: newOptions,
          correctAnswer: newCorrect,
          acceptedAnswers: [newCorrect],
          hint,
          explanation,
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
          hint: `Lấy tổng ${newC} trừ đi ${newA} nhé!`,
          explanation: `Vì ${newA} + ${ans} = ${newC} nên số cần tìm là ${ans}.`,
          scaffoldQuestion: undefined,
          isReviewQuestion: true,
        };
      }
    }
  }

  // Fallback for language / visual / special questions: shuffle options or orderTokens so child cannot memorize button position
  return {
    ...question,
    id: `${question.id}-retry-${retryRound}`,
    options: question.options ? shuffleArr(question.options) : undefined,
    orderTokens: question.orderTokens ? shuffleArr(question.orderTokens) : undefined,
    scaffoldQuestion: undefined,
    isReviewQuestion: true,
  };
}
