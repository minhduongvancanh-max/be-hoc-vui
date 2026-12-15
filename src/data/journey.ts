import { Grade, Lesson, Question, SubjectId } from '../types';
import { allLessons } from './curriculum';
import { VERTICAL_SLICE_LESSONS } from './verticalSlices';
import { createCarryMathLesson, generateDynamicMathQuestions } from './mathGenerator';
import { createInteractivePracticeLesson } from './examGenerator';
import {
  generateEndlessQuestions,
  getEndlessRegionName,
  getTierForStage,
} from './endlessGenerator';

export const regions = ['Làng Khối Cỏ', 'Hang Đá & Xưởng Gỗ', 'Pháo Đài Kim Cương'];
export type Stage = {
  id: string;
  title: string;
  number: number;
  tier: number;
  activity: 'lesson' | 'bubble' | 'chest';
  build: () => Lesson;
};

function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const sentences = {
  vietnamese: ['Chim đậu trên cành.', 'Đàn cá bơi dưới suối.', 'Những bông hoa nở trong vườn.', 'Bình minh nhuộm hồng cả khu rừng.', 'Sau cơn mưa, con đường làng sáng bóng.'],
  english: ['I like apples.', 'My cat is small.', 'We play football after school.', 'She is reading a funny story.', 'They visited the museum last Sunday.'],
};

function mixed(questions: Question[], grade: Grade, subject: SubjectId, stage: number) {
  const result = [...questions];
  if (result.length < 3 || new Set(result.map(q => q.type)).size >= 3) return result;
  const choice = result.findIndex((q,i) => i > 0 && q.type === 'choice' && !q.skillId && !q.visual && !q.tenFrame);
  if (choice >= 0 && !result.some(q => q.type === 'input')) {
    result[choice] = {...result[choice], type: 'input', options: undefined};
  }
  if (new Set(result.map(q => q.type)).size >= 3) return result;
  const base = 2 * grade + stage;
  const tokens = subject === 'math' ? [base,base+grade,base+grade+2].map(String) : sentences[subject][grade-1].split(' ');
  const question: Question = {
    id: `order-${subject}-${grade}-${stage}`, type: 'order',
    prompt: subject === 'math' ? 'Xếp các số từ bé đến lớn.' : 'Xếp các khối từ thành câu đúng.',
    orderTokens: [...tokens.slice(1),tokens[0]], correctAnswer: tokens.join(' '),
    hint: subject === 'math' ? 'Tìm số nhỏ nhất trước.' : 'Tìm từ viết hoa đầu câu.',
    explanation: tokens.join(' '),
  };
  for (let i=result.length-1;i>0;i--) {
    if (result[i].type === 'choice' && !result[i].skillId && !result[i].visual && !result[i].tenFrame) {result[i]=question; break;}
  }
  return result;
}

export function journey(grade: Grade, subject: SubjectId, totalStages = 15): Stage[] {
  const lessons = allLessons.filter(l => l.grade === grade && l.subject === subject);
  const [first, second] = lessons.filter(l => l.level === 'standard').sort((a,b) => a.order-b.order);
  const advanced = lessons.find(l => l.level === 'advanced')!;
  const slice = VERTICAL_SLICE_LESSONS.find(l => l.grade === grade && l.subject === subject);
  const standardPool = [...first.questions, ...second.questions];
  const pool = [...standardPool, ...advanced.questions];
  const titles = [first.title, 'Bong bóng kiến thức', second.title, 'Rương làng cỏ', 'Kiểm tra Làng Khối Cỏ',
    slice?.title ?? 'Khám phá xưởng gỗ', subject === 'math' ? 'Đặt tính có nhớ' : 'Luyện từ trong câu',
    'Ghép cặp và sắp xếp', subject === 'math' ? 'Thử thách đặt tính' : 'Vận dụng từ và câu',
    'Kiểm tra Hang Đá', advanced.title, 'Thử thách suy luận', 'Vận dụng tổng hợp', 'Rương kim cương', 'Lâu đài cuối lớp'];
  const interactive = createInteractivePracticeLesson(grade).questions.filter(q => subject === 'math'
    ? q.id.endsWith('math-match') : (q.prompt.includes('Tiếng Anh') || q.prompt.includes('tiếng Anh')) === (subject === 'english') && !q.id.endsWith('math-match'));
  function questions(n: number): Question[] {
    if (subject === 'math' && grade === 1 && (n === 7 || n === 9)) return generateDynamicMathQuestions(grade,5);
    if (subject === 'math' && (n === 7 || n === 9)) return createCarryMathLesson(grade, n === 7 ? 'easy' : 'hard').questions;
    if (subject === 'math' && [6,12,15].includes(n)) return generateDynamicMathQuestions(grade, n === 15 ? 10 : 5);
    const candidates = n <= 7 ? standardPool : n >= 11 && n < 15 ? advanced.questions : pool;
    const special = n === 8 ? interactive : [];
    return [...special, ...shuffled(candidates)].slice(0,n === 15 ? 10 : 5);
  }
  const baseStages: Stage[] = titles.map((title,i) => {
    const number = i + 1;
    const source = number === 1 ? first : number === 3 ? second : number === 6 ? slice : number === 11 ? advanced : undefined;
    const id = source?.id ?? (number === 4 ? 'treasure-' + grade + '-' + subject : 'journey-' + grade + '-' + subject + '-' + number);
    return { id, number, tier: 1, title, activity: number === 2 ? 'bubble' : [4,14].includes(number) ? 'chest' : 'lesson',
      build: () => source ? (source === slice ? source : {...source, questions: mixed(source.questions, grade, subject, number)}) : { ...first, id, title, subtitle: regions[Math.floor(i/5)], order: number,
        level: number >= 11 ? 'advanced' : 'standard', isDynamic: true, isExam: number === 15,
        questions: number === 15 ? questions(number) : mixed(questions(number).slice(0,5),grade,subject,number), keyPoints: ['Đọc đề và thử từng bước cùng Bim.'] } };
  });

  const targetCount = Math.max(15, Math.ceil(totalStages / 5) * 5);
  for (let number = 16; number <= targetCount; number++) {
    const pos = (number - 1) % 5;
    const biomeIdx = Math.floor((number - 1) / 5);
    const tier = getTierForStage(number);
    const isMilestoneCastle = number % 15 === 0;
    const activity: Stage['activity'] = pos === 1 ? 'bubble' : pos === 3 ? 'chest' : 'lesson';
    const id = activity === 'chest'
      ? `treasure-${grade}-${subject}-${number}`
      : `journey-${grade}-${subject}-${number}`;
    const regionName = getEndlessRegionName(biomeIdx);
    const title =
      pos === 0
        ? `Chinh phục Mốc ${tier}`
        : pos === 1
        ? `Bong bóng Mốc ${tier}`
        : pos === 2
        ? `Thử thách nâng cao Mốc ${tier}`
        : pos === 3
        ? `Rương kho báu Mốc ${tier}`
        : isMilestoneCastle
        ? `Lâu đài Mốc ${tier}`
        : `Kiểm tra Chặng ${biomeIdx + 1}`;
    const qCount = isMilestoneCastle ? 10 : 5;
    baseStages.push({
      id,
      number,
      tier,
      title,
      activity,
      build: () => ({
        ...first,
        id,
        title,
        subtitle: `${regionName} · Mốc ${tier}`,
        order: number,
        level: 'advanced',
        isDynamic: true,
        isExam: isMilestoneCastle,
        questions: generateEndlessQuestions(subject, grade, number, qCount),
        keyPoints: [`Độ khó Mốc ${tier}: Đọc kỹ đề và thử từng bước cùng Bim.`],
      }),
    });
  }
  return baseStages;
}
