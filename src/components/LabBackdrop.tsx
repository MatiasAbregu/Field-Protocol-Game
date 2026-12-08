import type { CSSProperties } from 'react';

interface BubbleSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  driftX: string;
  tone: string;
}

const LAB_BUBBLES: BubbleSpec[] = [
  { left: '7%', size: 6, duration: '15s', delay: '-2s', driftX: '18px', tone: 'border-teal-400/35 bg-teal-400/10' },
  { left: '14%', size: 4, duration: '21s', delay: '-9s', driftX: '-14px', tone: 'border-emerald-400/35 bg-emerald-400/10' },
  { left: '22%', size: 8, duration: '18s', delay: '-5s', driftX: '22px', tone: 'border-teal-300/30 bg-teal-400/5' },
  { left: '31%', size: 5, duration: '23s', delay: '-14s', driftX: '-18px', tone: 'border-sky-400/30 bg-sky-400/10' },
  { left: '41%', size: 7, duration: '16s', delay: '-3s', driftX: '14px', tone: 'border-teal-400/35 bg-teal-400/10' },
  { left: '49%', size: 4, duration: '24s', delay: '-11s', driftX: '-12px', tone: 'border-emerald-300/35 bg-emerald-400/10' },
  { left: '58%', size: 9, duration: '19s', delay: '-7s', driftX: '24px', tone: 'border-teal-400/25 bg-teal-500/5' },
  { left: '66%', size: 5, duration: '17s', delay: '-15s', driftX: '-20px', tone: 'border-sky-300/30 bg-sky-400/10' },
  { left: '74%', size: 6, duration: '22s', delay: '-4s', driftX: '16px', tone: 'border-emerald-400/35 bg-emerald-400/10' },
  { left: '83%', size: 8, duration: '20s', delay: '-12s', driftX: '-15px', tone: 'border-teal-400/30 bg-teal-400/10' },
  { left: '91%', size: 5, duration: '16s', delay: '-8s', driftX: '12px', tone: 'border-teal-300/35 bg-teal-400/10' },
  { left: '95%', size: 4, duration: '25s', delay: '-18s', driftX: '-10px', tone: 'border-emerald-400/30 bg-emerald-400/10' },
];

export function LabBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-0"
    >
      <div className="lab-lattice-layer absolute -inset-24 opacity-90" />

      <div
        className="lab-aura-one absolute -top-28 right-[8%] w-[520px] h-[520px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(20, 184, 166, 0.13) 0%, rgba(20, 184, 166, 0.03) 48%, transparent 72%)',
        }}
      />

      <div
        className="lab-aura-two absolute -bottom-32 left-[6%] w-[480px] h-[480px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.10) 0%, rgba(14, 165, 233, 0.03) 50%, transparent 74%)',
        }}
      />

      <svg
        className="lab-orbit absolute -top-24 -right-24 w-[420px] h-[420px] text-teal-500/10"
        viewBox="0 0 200 200"
        fill="none"
      >
        <ellipse
          cx="100"
          cy="100"
          rx="86"
          ry="34"
          stroke="currentColor"
          strokeWidth="0.9"
          transform="rotate(24 100 100)"
        />
        <ellipse
          cx="100"
          cy="100"
          rx="86"
          ry="34"
          stroke="currentColor"
          strokeWidth="0.9"
          transform="rotate(-36 100 100)"
        />
        <circle cx="100" cy="100" r="5" fill="currentColor" />
      </svg>

      <div className="absolute inset-x-0 bottom-0 h-full">
        {LAB_BUBBLES.map((bubble, idx) => (
          <span
            key={idx}
            className={`lab-bubble absolute -bottom-6 rounded-full border ${bubble.tone}`}
            style={
              {
                left: bubble.left,
                width: `${bubble.size}px`,
                height: `${bubble.size}px`,
                '--dur': bubble.duration,
                '--delay': bubble.delay,
                '--drift-x': bubble.driftX,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
