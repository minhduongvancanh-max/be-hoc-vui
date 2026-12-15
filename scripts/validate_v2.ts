import { journey } from '../src/data/journey';
import { Grade, SubjectId } from '../src/types';

const grades: Grade[] = [1, 2, 3, 4, 5];
const subjects: SubjectId[] = ['math', 'vietnamese', 'english'];

let totalStages = 0;
let totalQuestions = 0;
let errors: string[] = [];

for (const g of grades) {
  for (const s of subjects) {
    const stages = journey(g, s, 100);
    if (stages.length !== 100) {
      errors.push(`Grade ${g} ${s}: expected 100 stages, got ${stages.length}`);
    }
    for (const st of stages) {
      totalStages++;
      if (st.number === 15 && st.title.includes('cuối lớp')) {
        errors.push(`Grade ${g} ${s} stage 15 still has "cuối lớp" label`);
      }
      const lesson = st.build();
      if (!lesson.questions || lesson.questions.length === 0) {
        errors.push(`Grade ${g} ${s} stage ${st.number}: 0 questions`);
        continue;
      }
      for (const q of lesson.questions) {
        totalQuestions++;
        if (!q.prompt || q.prompt.trim().length < 3) {
          errors.push(`G${g} ${s} S${st.number} ${q.id}: empty prompt`);
        }
        if (!q.correctAnswer || String(q.correctAnswer).trim() === '') {
          errors.push(`G${g} ${s} S${st.number} ${q.id}: empty correctAnswer`);
        }
        if (q.type === 'choice') {
          if (!q.options || q.options.length < 2) {
            errors.push(`G${g} ${s} S${st.number} ${q.id}: invalid options`);
          } else {
            const unique = new Set(q.options);
            if (unique.size !== q.options.length) {
              errors.push(`G${g} ${s} S${st.number} ${q.id}: duplicate options ${JSON.stringify(q.options)}`);
            }
            if (!q.options.includes(q.correctAnswer)) {
              errors.push(`G${g} ${s} S${st.number} ${q.id}: correctAnswer "${q.correctAnswer}" not in options ${JSON.stringify(q.options)}`);
            }
          }
        }
      }
    }
  }
}

console.log(`VALIDATOR SUMMARY: ${totalStages} stages, ${totalQuestions} questions checked, ${errors.length} errors.`);
if (errors.length > 0) {
  console.error(errors.slice(0, 20).join('\n'));
  throw new Error(`Validator failed with ${errors.length} errors`);
}
