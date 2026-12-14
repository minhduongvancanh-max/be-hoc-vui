import React, { useEffect, useState } from 'react';

interface ConfettiBurstProps {
  active: boolean;
}

const COLORS = ['#38BDF8', '#FBBF24', '#34D399', '#F472B6', '#A78BFA', '#FB923C'];

export const ConfettiBurst: React.FC<ConfettiBurstProps> = ({ active }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) return;
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), 2400);
    return () => window.clearTimeout(t);
  }, [active]);

  if (!visible) return null;

  const pieces = Array.from({ length: 28 }, (_, i) => ({
    id: i,
    left: `${(i * 3.6 + (i % 3) * 2) % 98}%`,
    delay: `${(i % 7) * 0.08}s`,
    duration: `${1.5 + (i % 4) * 0.25}s`,
    color: COLORS[i % COLORS.length],
    size: 8 + (i % 3) * 4,
    rotate: (i * 47) % 360,
  }));

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          style={{
            left: p.left,
            top: '-16px',
            width: `${p.size}px`,
            height: `${p.size * 0.6}px`,
            backgroundColor: p.color,
            animationDelay: p.delay,
            animationDuration: p.duration,
            transform: `rotate(${p.rotate}deg)`,
          }}
          className="absolute rounded-xs confetti-fall"
        />
      ))}
    </div>
  );
};
