import { isTrainStage } from '../utils/stageGame';
import { Grade, Lesson, Question, SubjectId } from '../types';
import { allLessons } from './curriculum';
import { VERTICAL_SLICE_LESSONS } from './verticalSlices';
import { createCarryMathLesson, generateDynamicMathQuestions } from './mathGenerator';
import { createInteractivePracticeLesson } from './examGenerator';
import {
  generateV2StageQuestions,
  getV2RegionName,
  getV2TierForStage,
  V2_TIER_META,
} from './v2/generator';
import {
  createVariantRng,
  nextLiveAttemptSeed,
  recordSeenPrompts,
  variateLessonForAttempt,
} from '../utils/questionVariant';

export { nextLiveAttemptSeed, variateLessonForAttempt } from '../utils/questionVariant';
export const regions = ['Làng Khối Cỏ', 'Hang Đá & Xưởng Gỗ', 'Pháo Đài Kim Cương'];
export type Stage = {
  id: string;
  title: string;
  number: number;
  tier: number;
  activity: 'lesson' | 'bubble' | 'chest';
  build: (attemptSeed?: number | string) => Lesson;
};

function shuffled<T>(items: T[], seedStr?: string) {
  if (seedStr) {
    return createVariantRng(seedStr).shuffle(items);
  }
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

function isSafeInputConversion(q: Question, subject: SubjectId): boolean {
  if (subject !== 'math') return false;
  if (q.type !== 'choice' || q.skillId || q.visual || q.tenFrame || q.clockVisual || q.fractionVisual || q.rectVisual) {
    return false;
  }
  if (/dòng nào|câu nào|từ nào|ý nào|đáp án nào|chọn|hình nào|so sánh/i.test(q.prompt)) return false;
  return /^\d+(?:[.,]\d+)?$/.test(q.correctAnswer.trim());
}

function mixed(questions: Question[], grade: Grade, subject: SubjectId, stage: number) {
  const result = [...questions];
  if (result.length < 3 || new Set(result.map(q => q.type)).size >= 3) return result;
  const choice = result.findIndex((q, i) => i > 0 && isSafeInputConversion(q, subject));
  if (choice >= 0 && !result.some(q => q.type === 'input')) {
    result[choice] = {...result[choice], type: 'input', options: undefined};
  }
  if (new Set(result.map(q => q.type)).size >= 3) return result;
  const mathTokensByGrade: Record<Grade, [number, number, number]> = {
    1: [3 + stage, 5 + stage, 8 + stage],
    2: [24 + stage * 3, 31 + stage * 3, 45 + stage * 3],
    3: [120 + stage * 15, 185 + stage * 15, 240 + stage * 15],
    4: [1250 + stage * 110, 1480 + stage * 110, 2105 + stage * 110],
    5: [12400 + stage * 350, 15800 + stage * 350, 21350 + stage * 350],
  };
  const tokens = subject === 'math'
    ? mathTokensByGrade[grade].map(String)
    : sentences[subject][grade - 1].split(' ');
  const question: Question = {
    id: `order-${subject}-${grade}-${stage}`, type: 'order',
    prompt: subject === 'math' ? 'Xếp các số từ bé đến lớn.' : 'Xếp các khối từ thành câu đúng.',
    orderTokens: [...tokens.slice(1),tokens[0]], correctAnswer: tokens.join(' '),
    hint: subject === 'math' ? 'Tìm số nhỏ nhất đặt đầu tiên, rồi đến số lớn dần.' : 'Tìm từ viết hoa đầu câu và dấu chấm cuối câu.',
    explanation:
      subject === 'math'
        ? `So sánh từng số từ bé đến lớn: ${tokens.join(' < ')}. Thứ tự đúng là: ${tokens.join(' ')}.`
        : `Bắt đầu bằng từ viết hoa "${tokens[0]}", ghép tiếp thành câu có nghĩa: "${tokens.join(' ')}".`,
  };
  for (let i=result.length-1;i>0;i--) {
    if (result[i].type === 'choice' && !result[i].skillId && !result[i].visual && !result[i].tenFrame) {result[i]=question; break;}
  }
  return result;
}

export function journey(grade: Grade, subject: SubjectId, totalStages = 100): Stage[] {
  const lessons = allLessons.filter(l => l.grade === grade && l.subject === subject);
  const [first, second] = lessons.filter(l => l.level === 'standard').sort((a,b) => a.order-b.order);
  const advanced = lessons.find(l => l.level === 'advanced')!;
  const slice = VERTICAL_SLICE_LESSONS.find(l => l.grade === grade && l.subject === subject);
  const standardPool = [...first.questions, ...second.questions];
  const pool = [...standardPool, ...advanced.questions];
  const titles = [first.title, 'Bong bóng kiến thức', second.title, 'Rương làng cỏ', 'Kiểm tra Làng Khối Cỏ',
    slice?.title ?? 'Khám phá xưởng gỗ', subject === 'math' ? 'Đặt tính có nhớ' : 'Luyện từ trong câu',
    'Ghép cặp và sắp xếp', subject === 'math' ? 'Thử thách đặt tính' : 'Vận dụng từ và câu',
    'Kiểm tra Hang Đá', advanced.title, 'Thử thách suy luận', 'Vận dụng tổng hợp', 'Rương kim cương', 'Thử thách Chặng 3'];
  const interactive = createInteractivePracticeLesson(grade).questions.filter(q => subject === 'math'
    ? q.id.endsWith('math-match') : (q.prompt.includes('Tiếng Anh') || q.prompt.includes('tiếng Anh')) === (subject === 'english') && !q.id.endsWith('math-match'));
  function questions(n: number, seedStr?: string): Question[] {
    if (!seedStr && subject === 'math' && grade === 1 && (n === 7 || n === 9)) return generateDynamicMathQuestions(grade,5);
    if (!seedStr && subject === 'math' && (n === 7 || n === 9)) return createCarryMathLesson(grade, n === 7 ? 'easy' : 'hard').questions;
    if (!seedStr && subject === 'math' && [6,12,15].includes(n)) return generateDynamicMathQuestions(grade, n === 15 ? 10 : 5);
    const candidates = n <= 7 ? standardPool : n >= 11 && n < 15 ? advanced.questions : pool;
    const special = n === 8 ? interactive : [];
    return [...special, ...shuffled(candidates, seedStr)].slice(0,n === 15 ? 10 : 5);
  }
  const baseStages: Stage[] = titles.map((title,i) => {
    const number = i + 1;
    const source = number === 1 ? first : number === 3 ? second : number === 6 ? slice : number === 11 ? advanced : undefined;
    const id = source?.id ?? (number === 4 ? 'treasure-' + grade + '-' + subject : 'journey-' + grade + '-' + subject + '-' + number);
    return {
      id,
      number,
      tier: 1,
      title,
      activity: number === 2 ? 'bubble' : [4, 14].includes(number) ? 'chest' : 'lesson',
      build: (attemptSeed?: number | string) => {
        const isLivePlay = attemptSeed === undefined;
        const seed = attemptSeed ?? nextLiveAttemptSeed();
        const detSeedStr = isLivePlay ? undefined : String(seed);
        const rawLesson: Lesson = source
          ? source === slice
            ? source
            : { ...source, questions: mixed(source.questions, grade, subject, number) }
          : {
              ...first,
              id,
              title,
              subtitle: regions[Math.floor(i / 5)],
              order: number,
              level: number >= 11 ? 'advanced' : 'standard',
              isDynamic: true,
              isExam: number === 15,
              questions:
                number === 15
                  ? questions(number, detSeedStr)
                  : mixed(questions(number, detSeedStr).slice(0, 5), grade, subject, number),
              keyPoints:
                subject === 'math'
                  ? [
                      `Chủ đề Ải ${number}: ${title} (Toán Lớp ${grade}).`,
                      'Đọc kỹ phép tính hoặc dữ kiện đề bài, nhẩm từng bước rồi thử lại trước khi chọn.',
                    ]
                  : subject === 'vietnamese'
                  ? [
                      `Chủ đề Ải ${number}: ${title} (Tiếng Việt Lớp ${grade}).`,
                      'Đọc to thành tiếng để nghe rõ vần, dấu thanh và nghĩa của câu.',
                    ]
                  : [
                      `Chủ đề Ải ${number}: ${title} (Tiếng Anh Lớp ${grade}).`,
                      'Bấm loa Nghe hoặc Chậm 🐢 để nghe chuẩn phát âm trước khi chọn đáp án.',
                    ],
            };
        return variateLessonForAttempt(rawLesson, seed, true, isLivePlay);
      },
    };
  });

  const targetCount = Math.max(100, Math.ceil(totalStages / 5) * 5);
  for (let number = 16; number <= targetCount; number++) {
    const pos = (number - 1) % 5;
    const biomeIdx = Math.floor((number - 1) / 5);
    const tier = getV2TierForStage(number);
    const tierMeta = V2_TIER_META[tier];
    const isBossCastle = number % 25 === 0;
    const activity: Stage['activity'] = pos === 1 ? 'bubble' : pos === 3 ? 'chest' : 'lesson';
    const id = activity === 'chest'
      ? `treasure-${grade}-${subject}-${number}`
      : `journey-${grade}-${subject}-${number}`;
    const regionName = getV2RegionName(biomeIdx);
    const title =
      number === 100
        ? `Lâu đài Trạng Nguyên · Ải 100`
        : isBossCastle
        ? `Boss ${tierMeta.shortName}: ${tierMeta.name}`
        : pos === 0
        ? `Khám phá ${regionName}`
        : pos === 1
        ? `${isTrainStage(number) ? 'Tàu chuyển ray' : 'Bong bóng'} ${tierMeta.name}`
        : pos === 2
        ? `Luyện tập ${tierMeta.name}`
        : pos === 3
        ? `Rương kho báu Chặng ${biomeIdx + 1}`
        : `Kiểm tra Chặng ${biomeIdx + 1}`;
    const qCount = isBossCastle ? 10 : 5;
    baseStages.push({
      id,
      number,
      tier,
      title,
      activity,
      build: (attemptSeed?: number | string) => {
        const seed = attemptSeed ?? nextLiveAttemptSeed();
        const qs = generateV2StageQuestions(subject, grade, number, qCount, seed);
        if (attemptSeed === undefined) {
          recordSeenPrompts(
            grade,
            subject,
            qs.map((q) => q.prompt)
          );
        }
        return {
          ...first,
          id,
          title,
          subtitle: `${regionName} · ${tierMeta.shortName} (${tierMeta.name})`,
          order: number,
          level: tier >= 3 ? 'advanced' : 'standard',
          isDynamic: true,
          isExam: isBossCastle,
          questions: qs,
          keyPoints: [
            `${tierMeta.shortName} (${tierMeta.name}) — ${title}.`,
            subject === 'math'
              ? 'Tính cẩn thận từng hàng/từng bước; nếu có hình minh họa hãy quan sát thật kỹ trước khi chọn.'
              : subject === 'vietnamese'
              ? 'Đọc kỹ câu hỏi, chú ý chính tả và nghĩa của từng từ trong ngữ cảnh.'
              : 'Nghe kỹ phát âm bằng nút Nghe / Chậm 🐢 rồi chọn nghĩa hoặc từ đúng.',
          ],
        };
      },
    });
  }
  return baseStages;
}
