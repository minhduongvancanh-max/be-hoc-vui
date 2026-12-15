import { useState } from 'react';

interface TrainSwitchProps {
  options: string[];
  station: number;
  stations: number;
  locked: boolean;
  onDepart: (answer: string) => void;
}

export function TrainSwitch({options, station, stations, locked, onDepart}: TrainSwitchProps) {
  const [track, setTrack] = useState<string | null>(null);
  return <div className="relative z-10 my-4 rounded-2xl bg-sky-50 p-4 space-y-3 border-2 border-sky-300">
    <div className="flex items-center justify-between font-black text-sky-900">
      <span>🚂 Ga {station} / {stations}</span><span aria-hidden="true">🚉</span>
    </div>
    <progress aria-label="Hành trình tàu" value={station-1} max={stations} className="w-full accent-teal-600" />
    <p className="font-bold text-sm">Gạt ghi sang đường ray có đáp án đúng, rồi cho tàu chạy.</p>
    <div className="grid gap-2">
      {options.map((opt,i) => <button key={opt} type="button" aria-pressed={track === opt}
        disabled={locked} onClick={() => setTrack(opt)}
        className={'min-h-11 rounded-xl border-2 px-3 py-2 text-left font-bold ' + (track === opt ? 'bg-teal-100 border-teal-700' : 'bg-white border-slate-300')}>
        {track === opt ? '↪' : '─'} Ray {i+1} · {opt}
      </button>)}
    </div>
    <button type="button" disabled={locked || track === null} onClick={() => {if (track !== null) { onDepart(track); setTrack(null); }}}
      className="w-full rounded-xl p-3 bg-sky-700 disabled:opacity-50 font-black text-white">Cho tàu chạy</button>
  </div>;
}
