import { useState } from 'react';

export function CountingObjects({a,b,object}:{a:number;b:number;object:'bird'|'apple'}) {
  const [marked,setMarked] = useState<number[]>([]);
  const bird = object === 'bird';
  const noun = bird ? 'chim' : 'táo';
  return <div className="counting-habitat">{[a,b].map((count,group)=><fieldset key={group}>
    <legend>{bird ? ['Trên cành','Bay tới'][group] : ['Giữ lại','Tặng bạn'][group]}</legend>
    {Array.from({length:count},(_,i)=>{
      const id=group*a+i, active=marked.includes(id);
      return <button type="button" key={id} aria-label={noun+' '+(i+1)} aria-pressed={active}
        onClick={()=>setMarked(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])}>
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
          {bird ? <><path fill="#24648b" d="M2 10h5v2h3V6h3V4h6v2h2v8h-3v4H9v-2H5v-3H2z"/><path fill="#76bace" d="M8 11h8v3h-3v2H9z"/><path fill="#ffad31" d="M21 8h3v3h-3zM10 18h2v3h-3v-1h1zm5 0h2v3h-3v-1h1z"/><path fill="#132e32" d="M17 6h2v2h-2z"/></> :
          <><path fill="#a73027" d="M4 8h4V6h9v2h3v9h-2v4H7v-3H4z"/><path fill="#588340" d="M12 7V3h3v2h5V2h-5v1h-5v4z"/><path fill="#ff9a72" d="M6 10h3v5H6z"/></>}
        </svg></button>})}</fieldset>)}<output aria-live="polite">Đã chạm {marked.length} {noun}</output></div>;
}
