import { Grade, Lesson, Question } from '../types';
import { allLessons } from './curriculum';
import { generateDynamicMathQuestions } from './mathGenerator';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const interactiveByGrade: Record<Grade, Question[]> = {
  1: [
    {
      id: 'int-1-match',
      type: 'match',
      prompt: 'Ghép từ Tiếng Anh với nghĩa Tiếng Việt đúng:',
      pairs: [
        { left: 'Red', right: 'Màu đỏ' },
        { left: 'Cat', right: 'Con mèo' },
        { left: 'Five', right: 'Số 5' },
      ],
      correctAnswer: 'matched',
      hint: 'Bấm 1 thẻ bên trái rồi bấm thẻ nghĩa tương ứng bên phải nhé!',
      explanation: 'Red = Màu đỏ, Cat = Con mèo, Five = Số 5.',
      speechLang: 'vi-VN',
    },
    {
      id: 'int-1-order',
      type: 'order',
      prompt: 'Bấm chọn các từ theo đúng thứ tự để tạo câu Tiếng Việt hoàn chỉnh:',
      orderTokens: ['chăm chỉ.', 'Em', 'rất', 'học bài'],
      correctAnswer: 'Em học bài rất chăm chỉ.',
      hint: 'Bắt đầu câu bằng từ viết hoa "Em".',
      explanation: 'Câu hoàn chỉnh: "Em học bài rất chăm chỉ."',
      speechLang: 'vi-VN',
    },
  ],
  2: [
    {
      id: 'int-2-match',
      type: 'match',
      prompt: 'Ghép cặp từ TRÁI NGHĨA trong Tiếng Việt:',
      pairs: [
        { left: 'Chăm chỉ', right: 'Lười biếng' },
        { left: 'Dũng cảm', right: 'Nhút nhát' },
        { left: 'Nhanh nhẹn', right: 'Chậm chạp' },
      ],
      correctAnswer: 'matched',
      hint: 'Tìm từ có nghĩa ngược hẳn nhau để ghép thành cặp.',
      explanation: 'Chăm chỉ ↔ Lười biếng; Dũng cảm ↔ Nhút nhát; Nhanh nhẹn ↔ Chậm chạp.',
      speechLang: 'vi-VN',
    },
    {
      id: 'int-2-order',
      type: 'order',
      prompt: 'Sắp xếp thành câu Tiếng Anh đúng:',
      orderTokens: ['is', 'my', 'This', 'pencil.'],
      correctAnswer: 'This is my pencil.',
      hint: 'Mẫu câu giới thiệu: This is my ...',
      explanation: 'Câu đúng là: "This is my pencil." (Đây là chiếc bút chì của mình).',
      speechText: 'This is my pencil.',
      speechLang: 'en-US',
    },
  ],
  3: [
    {
      id: 'int-3-match',
      type: 'match',
      prompt: 'Ghép nghề nghiệp Tiếng Anh với nghĩa Tiếng Việt:',
      pairs: [
        { left: 'Teacher', right: 'Giáo viên' },
        { left: 'Doctor', right: 'Bác sĩ' },
        { left: 'Driver', right: 'Tài xế' },
      ],
      correctAnswer: 'matched',
      hint: 'Teacher dạy học, Doctor chữa bệnh, Driver lái xe.',
      explanation: 'Teacher = Giáo viên, Doctor = Bác sĩ, Driver = Tài xế.',
      speechLang: 'vi-VN',
    },
    {
      id: 'int-3-order',
      type: 'order',
      prompt: 'Sắp xếp các từ sau thành câu Tiếng Anh đúng:',
      orderTokens: ['eight', 'old.', 'I', 'am', 'years'],
      correctAnswer: 'I am eight years old.',
      hint: 'Mẫu câu nói tuổi: I am + số tuổi + years old.',
      explanation: 'Câu đúng: "I am eight years old."',
      speechText: 'I am eight years old.',
      speechLang: 'en-US',
    },
  ],
  4: [
    {
      id: 'int-4-match',
      type: 'match',
      prompt: 'Ghép từ Tiếng Việt với đúng nhóm TỪ LOẠI:',
      pairs: [
        { left: 'Dòng sông', right: 'Danh từ' },
        { left: 'Lắng nghe', right: 'Động từ' },
        { left: 'Mềm mại', right: 'Tính từ' },
      ],
      correctAnswer: 'matched',
      hint: 'Sự vật → Danh từ; Hoạt động → Động từ; Đặc điểm → Tính từ.',
      explanation: 'Dòng sông (Danh từ), Lắng nghe (Động từ), Mềm mại (Tính từ).',
      speechLang: 'vi-VN',
    },
    {
      id: 'int-4-order',
      type: 'order',
      prompt: 'Sắp xếp thành câu Tiếng Anh đúng về khả năng:',
      orderTokens: ['swim', 'I', 'very', 'can', 'well.'],
      correctAnswer: 'I can swim very well.',
      hint: 'Cấu trúc: Chủ ngữ + can + động từ nguyên mẫu + trạng từ.',
      explanation: 'Câu đúng: "I can swim very well." (Mình có thể bơi rất giỏi).',
      speechText: 'I can swim very well.',
      speechLang: 'en-US',
    },
  ],
  5: [
    {
      id: 'int-5-match',
      type: 'match',
      prompt: 'Ghép động từ Tiếng Anh hiện tại với dạng QUÁ KHỨ ĐƠN:',
      pairs: [
        { left: 'go', right: 'went' },
        { left: 'see', right: 'saw' },
        { left: 'eat', right: 'ate' },
      ],
      correctAnswer: 'matched',
      hint: 'Cả 3 đều là động từ bất quy tắc quen thuộc lớp 5!',
      explanation: 'go → went, see → saw, eat → ate.',
      speechLang: 'vi-VN',
    },
    {
      id: 'int-5-order',
      type: 'order',
      prompt: 'Sắp xếp thành câu Tiếng Anh đúng ở thì tương lai đơn:',
      orderTokens: ['Ha Long Bay.', 'will', 'We', 'visit', 'tomorrow'],
      correctAnswer: 'We will visit Ha Long Bay. tomorrow',
      acceptedAnswers: ['We will visit Ha Long Bay. tomorrow'],
      hint: 'Chủ ngữ + will + V + địa điểm...',
      explanation: 'Câu đúng: "Tomorrow we will visit Ha Long Bay."',
      speechText: 'We will visit Ha Long Bay.',
      speechLang: 'en-US',
    },
  ],
};

// Fix grade 5 order question cleanly without misplaced period
interactiveByGrade[5][1] = {
  id: 'int-5-order',
  type: 'order',
  prompt: 'Sắp xếp thành câu Tiếng Anh đúng ở thì tương lai đơn:',
  orderTokens: ['will', 'We', 'visit', 'Ha Long', 'tomorrow.'],
  correctAnswer: 'We will visit Ha Long tomorrow.',
  hint: 'Cấu trúc: We + will + visit + địa điểm + tomorrow.',
  explanation: 'Câu đúng: "We will visit Ha Long tomorrow." (Ngày mai chúng mình sẽ thăm Hạ Long).',
  speechText: 'We will visit Ha Long tomorrow.',
  speechLang: 'en-US',
};

export function createInteractivePracticeLesson(grade: Grade): Lesson {
  const mathPairs: Record<Grade, { left: string; right: string }[]> = {
    1: [
      { left: '7 + 5', right: '12' },
      { left: '16 - 4', right: '12' },
      { left: '9 + 6', right: '15' },
    ],
    2: [
      { left: '2 × 7', right: '14' },
      { left: '5 × 6', right: '30' },
      { left: '20 : 5', right: '4' },
    ],
    3: [
      { left: '7 × 8', right: '56' },
      { left: '63 : 9', right: '7' },
      { left: '6 × 9', right: '54' },
    ],
    4: [
      { left: '1/2 + 1/2', right: '1' },
      { left: '3/4 của 20', right: '15' },
      { left: '2 tấn', right: '2000 kg' },
    ],
    5: [
      { left: '25% của 100', right: '25' },
      { left: '3,5 × 10', right: '35' },
      { left: '1 giờ 30 phút', right: '1,5 giờ' },
    ],
  };

  // Make grade 1 pairs unique right values
  if (grade === 1) {
    mathPairs[1] = [
      { left: '7 + 5', right: '12' },
      { left: '18 - 4', right: '14' },
      { left: '9 + 6', right: '15' },
    ];
  }

  const extraMathMatch: Question = {
    id: `int-${grade}-math-match`,
    type: 'match',
    prompt: `Ghép phép tính Toán Lớp ${grade} với kết quả đúng:`,
    pairs: mathPairs[grade],
    correctAnswer: 'matched',
    hint: 'Tính nhẩm từng phép tính bên trái rồi nối với kết quả bên phải.',
    explanation: mathPairs[grade].map((p) => `${p.left} = ${p.right}`).join(' · '),
    speechLang: 'vi-VN',
  };

  return {
    id: `dynamic-interactive-${grade}-${Date.now()}`,
    subject: 'vietnamese',
    grade,
    level: 'standard',
    order: 98,
    title: `Trò chơi Ghép cặp & Sắp xếp câu · Lớp ${grade}`,
    subtitle: 'Kết hợp 3 môn Toán, Tiếng Việt, Tiếng Anh qua dạng bài tương tác vui nhộn',
    durationMinutes: 5,
    curriculumTag: `Tương tác sinh động · Lớp ${grade}`,
    keyPoints: [
      'Dạng Ghép cặp: chạm 1 thẻ bên trái rồi chạm thẻ tương ứng bên phải.',
      'Dạng Sắp xếp câu: chạm lần lượt từng từ để ghép thành câu hoàn chỉnh (chạm lại để gỡ ra).',
    ],
    questions: [...interactiveByGrade[grade], extraMathMatch],
    isDynamic: true,
  };
}

export function createMathExamLesson(grade: Grade): Lesson {
  return {
    id: `exam-math-${grade}-${Date.now()}`,
    subject: 'math',
    grade,
    level: 'advanced',
    order: 100,
    title: `Kiểm tra cuối phần Toán · Lớp ${grade}`,
    subtitle: '10 câu Toán · 10 phút',
    durationMinutes: 10,
    curriculumTag: `Toán · Lớp ${grade}`,
    keyPoints: ['Bé có 10 phút để làm 10 câu Toán.'],
    questions: generateDynamicMathQuestions(grade, 10),
    isExam: true,
    timeLimitSeconds: 600,
    isDynamic: true,
  };
}

export function createMockExamLesson(grade: Grade): Lesson {
  const gradePool = allLessons.filter((l) => l.grade === grade);
  const vnQuestions = shuffle(
    gradePool.filter((l) => l.subject === 'vietnamese').flatMap((l) => l.questions)
  ).slice(0, 3);
  const enQuestions = shuffle(
    gradePool.filter((l) => l.subject === 'english').flatMap((l) => l.questions)
  ).slice(0, 3);
  const mathQuestions = generateDynamicMathQuestions(grade, 3);
  const interactiveOne = interactiveByGrade[grade][0];

  const questions = shuffle([...mathQuestions, ...vnQuestions, ...enQuestions, interactiveOne]);

  return {
    id: `exam-grade-${grade}-${Date.now()}`,
    subject: 'math',
    grade,
    level: 'advanced',
    order: 100,
    title: `Đề Thi Thử Tổng Hợp · Lớp ${grade}`,
    subtitle: '10 câu hỏi tổng hợp 3 môn (Toán – Tiếng Việt – Tiếng Anh) · Thời gian 10 phút',
    durationMinutes: 10,
    curriculumTag: `Thi thử Giữa kỳ / Cuối kỳ · Lớp ${grade}`,
    keyPoints: [
      'Đề gồm 10 câu hỏi chọn lọc từ 3 môn Toán, Tiếng Việt, Tiếng Anh (kèm 1 câu ghép cặp).',
      'Đồng hồ đếm ngược 10 phút giúp bé làm quen áp lực phòng thi một cách nhẹ nhàng.',
      'Hoàn thành bài thi sẽ chấm điểm thang 10 và lưu vào lịch sử Góc Phụ huynh.',
    ],
    questions,
    isExam: true,
    timeLimitSeconds: 600,
    isDynamic: true,
  };
}
