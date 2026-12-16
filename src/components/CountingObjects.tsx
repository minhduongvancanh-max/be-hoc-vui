import { useState } from 'react';

export function CountingObjects({
  a,
  b,
  op = '+',
  object,
}: {
  a: number;
  b: number;
  op?: '+' | '-';
  object: 'bird' | 'apple';
}) {
  const [marked, setMarked] = useState<number[]>([]);
  const bird = object === 'bird';
  const noun = bird ? 'chim' : 'táo';
  const renderIcon = () => (
    <svg viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
      {bird ? (
        <>
          <path fill="#24648b" d="M2 10h5v2h3V6h3V4h6v2h2v8h-3v4H9v-2H5v-3H2z" />
          <path fill="#76bace" d="M8 11h8v3h-3v2H9z" />
          <path fill="#ffad31" d="M21 8h3v3h-3zM10 18h2v3h-3v-1h1zm5 0h2v3h-3v-1h1z" />
          <path fill="#132e32" d="M17 6h2v2h-2z" />
        </>
      ) : (
        <>
          <path fill="#a73027" d="M4 8h4V6h9v2h3v9h-2v4H7v-3H4z" />
          <path fill="#588340" d="M12 7V3h3v2h5V2h-5v1h-5v4z" />
          <path fill="#ff9a72" d="M6 10h3v5H6z" />
        </>
      )}
    </svg>
  );

  // For subtraction, show all `a` items in one unified group so the child taps `b` items to give away without pre-separating the secret answer!
  if (op === '-') {
    return (
      <div className="counting-habitat">
        <fieldset>
          <legend>Có {a} quả {noun} (chạm đánh dấu {b} quả tặng bạn)</legend>
          {Array.from({ length: a }, (_, i) => {
            const active = marked.includes(i);
            return (
              <button
                type="button"
                key={i}
                aria-label={`${noun} ${i + 1}`}
                aria-pressed={active}
                onClick={() => setMarked((old) => (old.includes(i) ? old.filter((x) => x !== i) : [...old, i]))}
              >
                {renderIcon()}
              </button>
            );
          })}
        </fieldset>
        <output aria-live="polite">Đã đánh dấu {marked.length} {noun}</output>
      </div>
    );
  }

  return (
    <div className="counting-habitat">
      {[a, b].map((count, group) => (
        <fieldset key={group}>
          <legend>{bird ? ['Trên cành', 'Bay tới'][group] : ['Nhóm 1', 'Nhóm 2'][group]}</legend>
          {Array.from({ length: count }, (_, i) => {
            const id = group * 100 + i;
            const active = marked.includes(id);
            return (
              <button
                type="button"
                key={id}
                aria-label={`${noun} ${i + 1}`}
                aria-pressed={active}
                onClick={() => setMarked((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]))}
              >
                {renderIcon()}
              </button>
            );
          })}
        </fieldset>
      ))}
      <output aria-live="polite">Đã chạm {marked.length} {noun}</output>
    </div>
  );
}
