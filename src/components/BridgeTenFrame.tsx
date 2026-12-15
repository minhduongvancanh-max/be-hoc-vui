import { useState } from 'react';
import type { Question } from '../types';

export function bridgeOperands(q: Question) {
  const match = /^(?:[^\d?:=]*:\s*)?(\d+)\s*([+−-])\s*(\d+)\s*(?:=\s*\??)?[?.!]?$/u.exec(q.prompt.trim());
  const aid = q.tenFrame ?? q.verticalMath;
  if (!aid && !match) return null;
  const a = aid?.a ?? Number(match?.[1]);
  const b = aid?.b ?? Number(match?.[3]);
  const adding = (aid?.op ?? match?.[2]) === '+';
  if (Number(q.correctAnswer) !== (adding ? a+b : a-b)) return null;
  if (b < 1 || b > 9 || a < 1 || (adding ? a > 9 || a + b <= 10 : a <= 10 || a >= 20 || a - b >= 10)) return null;
  return {a, b, adding};
}

export function BridgeTenFrame({a, b, adding, onInteract}: {a:number; b:number; adding:boolean; onInteract:()=>void}) {
  const [moves, setMoves] = useState(0);
  const target = adding ? 10 - a : b;
  const frame = adding ? a + moves : Math.min(10, a - moves);
  const outside = adding ? b - moves : Math.max(0, a - moves - 10);
  const active = moves < target;
  const tap = () => { if (active) { onInteract(); setMoves(m => Math.min(target, m + 1)); } };
  return <section className="rounded-2xl bg-teal-50 border-2 border-teal-300 p-3 space-y-2">
    <h4 className="font-black text-teal-900">Khung 10 ô</h4>
    <p className="text-sm font-bold">{adding ? 'Chạm chấm cam để lấp đầy khung.' : 'Bớt chấm cam bên ngoài trước, rồi bớt chấm trong khung.'}</p>
    <div className="grid grid-cols-5 gap-1 max-w-xs">
      {Array.from({length:10}, (_, i) => <button key={i} type="button" disabled={adding || outside > 0 || i >= frame || !active}
        aria-label={'Ô ' + (i + 1)} onClick={tap}
        className="h-11 rounded-lg bg-white border border-teal-300 text-2xl">{i < frame ? (adding && i >= a ? '🟠' : '🔵') : ''}</button>)}
    </div>
    <div className="flex flex-wrap">{Array.from({length:outside}, (_, i) => <button key={i} type="button" onClick={tap} disabled={!active}
      aria-label={'Chuyển chấm ' + (i + 1)} className="w-11 h-11 text-2xl">🟠</button>)}</div>
    <p aria-live="polite" className="text-sm font-bold text-teal-900">{adding ? 'Trong khung: ' + frame + ' · Bên ngoài: ' + outside : 'Đã bớt ' + moves + ' trong ' + b + ' chấm'}</p>
    {moves > 0 && <button type="button" onClick={() => setMoves(0)} className="underline text-sm font-bold">Làm lại với chấm</button>}
  </section>;
}
