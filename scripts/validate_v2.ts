import { journey } from '../src/data/journey';
import { Grade, SubjectId } from '../src/types';
import { buildMasteryVariant } from '../src/utils/tutorHelper';

const grades: Grade[] = [1, 2, 3, 4, 5];
const subjects: SubjectId[] = ['math', 'vietnamese', 'english'];

let totalStages = 0;
let totalQuestions = 0;
let arithmeticVerified = 0;
let retryVariantsVerified = 0;
const errors: string[] = [];

function evalSimpleExpr(raw: string): number | null {
  const expr = raw.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.').trim();
  if (!/^[\d.\s+\-*/()]+$/.test(expr)) return null;
  try {
    const val = Function(`"use strict"; return (${expr});`)();
    return typeof val === 'number' && Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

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

        // Grade ceiling checks for Math
        if (s === 'math') {
          const promptLower = q.prompt.toLowerCase();
          if (g <= 2 && (promptLower.includes('phân số') || promptLower.includes('thập phân') || promptLower.includes('thể tích') || promptLower.includes('vận tốc'))) {
            errors.push(`G${g} math S${st.number} ${q.id}: exceeds grade ceiling (${q.prompt})`);
          }
          if (g <= 3 && (promptLower.includes('thập phân') || promptLower.includes('thể tích') || promptLower.includes('vận tốc'))) {
            errors.push(`G${g} math S${st.number} ${q.id}: exceeds grade ceiling (${q.prompt})`);
          }

          // Arithmetic verification for direct equation prompts: "A op B = ?"
          const eqMatch = q.prompt.match(/(\(?[\d.,]+(?:\s*[+\-×÷−:]\s*\(?[\d.,]+\)?)+\)?)\s*=\s*\?/);
          if (eqMatch && !q.prompt.includes('□') && !q.prompt.includes('___') && !q.prompt.includes('x')) {
            const expected = evalSimpleExpr(eqMatch[1].replace(/:/g, '/'));
            const actual = Number(String(q.correctAnswer).replace(',', '.'));
            if (expected !== null && Number.isFinite(actual)) {
              arithmeticVerified++;
              if (Math.abs(expected - actual) > 0.01) {
                errors.push(`G${g} math S${st.number} ${q.id}: arithmetic mismatch "${eqMatch[1]}" expected=${expected} actual=${actual}`);
              }
            }
          }

          // Arithmetic verification for missing-number equations: "a + □ = c" or "□ − b = c"
          const boxMatch = q.prompt.match(/([\d.,]+|□)\s*([+\-×÷−:])\s*([\d.,]+|□)\s*=\s*([\d.,]+)/);
          if (boxMatch && (boxMatch[1] === '□' || boxMatch[3] === '□')) {
            const ans = Number(String(q.correctAnswer).replace(',', '.'));
            if (Number.isFinite(ans)) {
              const lhsExpr = `${boxMatch[1] === '□' ? ans : boxMatch[1]} ${boxMatch[2].replace(':', '/')} ${boxMatch[3] === '□' ? ans : boxMatch[3]}`;
              const lhsVal = evalSimpleExpr(lhsExpr);
              const rhsVal = Number(boxMatch[4].replace(',', '.'));
              if (lhsVal !== null && Number.isFinite(rhsVal)) {
                arithmeticVerified++;
                if (Math.abs(lhsVal - rhsVal) > 0.01) {
                  errors.push(`G${g} math S${st.number} ${q.id}: missing-number mismatch "${q.prompt}" with ans=${ans} -> lhs=${lhsVal} rhs=${rhsVal}`);
                }
              }
            }
          }

          // Arithmetic verification for comparison prompts: "So sánh: A ___ B"
          const cmpMatch = q.prompt.match(/So sánh:\s*([\d.,+\-×÷−()\s]+)\s+___\s+([\d.,+\-×÷−()\s]+)/);
          if (cmpMatch) {
            const left = evalSimpleExpr(cmpMatch[1]);
            const right = evalSimpleExpr(cmpMatch[2]);
            if (left !== null && right !== null) {
              arithmeticVerified++;
              const expectedSign = left > right ? '>' : left < right ? '<' : '=';
              if (q.correctAnswer.trim() !== expectedSign) {
                errors.push(`G${g} math S${st.number} ${q.id}: comparison mismatch "${cmpMatch[1]}" vs "${cmpMatch[2]}" expected=${expectedSign} actual=${q.correctAnswer}`);
              }
            }
          }
        }

        // Verify Mastery Retry Loop variants (rounds 1 & 2) never corrupt math answers or options
        for (const retryRound of [1, 2]) {
          const v = buildMasteryVariant(q, retryRound);
          retryVariantsVerified++;
          if (v.type === 'choice') {
            if (!v.options || !v.options.includes(v.correctAnswer) || new Set(v.options).size !== v.options.length) {
              errors.push(`G${g} ${s} S${st.number} ${v.id}: invalid retry options ${JSON.stringify(v.options)} for ans=${v.correctAnswer}`);
            }
          }
          if (s === 'math' && v.prompt !== q.prompt) {
            const vEqMatch = v.prompt.match(/(\(?[\d.,]+(?:\s*[+\-×÷−:]\s*\(?[\d.,]+\)?)+\)?)\s*=\s*\?/);
            if (vEqMatch && !v.prompt.includes('□') && !v.prompt.includes('___') && !v.prompt.includes('x')) {
              const expected = evalSimpleExpr(vEqMatch[1].replace(/:/g, '/'));
              const actual = Number(String(v.correctAnswer).replace(',', '.'));
              if (expected !== null && Number.isFinite(actual) && Math.abs(expected - actual) > 0.01) {
                errors.push(`G${g} math S${st.number} ${v.id}: retry arithmetic mismatch "${v.prompt}" expected=${expected} actual=${actual}`);
              }
            }
            if (v.prompt.toLowerCase().includes('không nhớ')) {
              const ncMatch = v.prompt.match(/(\d+)\s*([+\-−])\s*(\d+)\s*=\s*\?/);
              if (ncMatch) {
                const na = Number(ncMatch[1]);
                const nb = Number(ncMatch[3]);
                if (ncMatch[2] === '+' && (na % 10) + (nb % 10) >= 10) {
                  errors.push(`G${g} math S${st.number} ${v.id}: retry broke no-carry "${v.prompt}"`);
                }
                if (ncMatch[2] !== '+' && na % 10 < nb % 10) {
                  errors.push(`G${g} math S${st.number} ${v.id}: retry broke no-borrow "${v.prompt}"`);
                }
              }
            }
          }
        }
      }
    }
  }
}

console.log(
  `VALIDATOR SUMMARY: ${totalStages} stages, ${totalQuestions} questions checked, ${arithmeticVerified} arithmetic/comparison equations verified, ${retryVariantsVerified} mastery retry variants verified, ${errors.length} errors.`
);
if (errors.length > 0) {
  console.error(errors.slice(0, 20).join('\n'));
  throw new Error(`Validator failed with ${errors.length} errors`);
}
