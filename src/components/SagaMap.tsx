import { useEffect, useRef } from 'react';
import { Grade, LessonProgress, SubjectId } from '../types';
import { SUBJECTS } from '../data/curriculum';
import { regions, Stage } from '../data/journey';
import './VoxelMap.css';

interface Props {
  grade: Grade; subject: SubjectId; stages: Stage[];
  progress: Record<string,LessonProgress>; claimed: string[];
  selectGrade: (g: Grade) => void; selectSubject: (s: SubjectId) => void;
  start: (s: Stage) => void; practice: () => void; review: () => void; mistakes: number;
}
export function SagaMap({grade, subject, stages, progress, claimed, selectGrade, selectSubject, start, practice, review, mistakes}:Props) {
  const done = (s: Stage) => s.activity === 'chest' ? claimed.includes(s.id) : Boolean(progress[s.id]);
  const current = stages.find(s => !done(s))?.number ?? 16;
  const focus = useRef<HTMLButtonElement>(null);
  useEffect(() => {focus.current?.scrollIntoView({block:'nearest'});}, [grade,subject,current]);
  return <section className="voxel-map">
    <header><nav aria-label="Môn học">{Object.values(SUBJECTS).map(s => <button key={s.id} aria-pressed={subject===s.id} onClick={() => selectSubject(s.id)}>{s.shortName}</button>)}</nav>
    <label>Lớp <select value={grade} onChange={e=>selectGrade(Number(e.target.value) as Grade)}>{[1,2,3,4,5].map(g=><option key={g}>{g}</option>)}</select></label></header>
    {mistakes>0 && <button onClick={review}>Ôn {mistakes} câu từng làm sai</button>}
    {regions.map((name,i)=><section className={'voxel-region region-'+i} key={name}><h2>{name}</h2>
      {stages.slice(i*5,i*5+5).map(s=><button key={s.id} ref={s.number===current?focus:undefined} aria-current={s.number===current?'step':undefined}
        disabled={!done(s) && s.number!==current || done(s) && s.activity==='chest'} onClick={()=>start(s)}>
        <b>{done(s)?'✓':'Ải'} {s.number}</b> {s.title}</button>)}</section>)}
    {current===16 && <footer>{grade<5 && <button onClick={()=>selectGrade((grade+1) as Grade)}>Sang lớp {grade+1}</button>}<button onClick={practice}>Luyện tiếp lớp {grade}</button></footer>}
  </section>;
}
