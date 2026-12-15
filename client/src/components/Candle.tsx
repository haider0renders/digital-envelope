import { useMemo } from 'react';
import { useQuality } from '@/lib/perf';

/**
 * A small, shared, flickering candle used by Eid, Ramadan, Shab-e-Barat,
 * Christmas and Birthday. The flame is pure CSS so it costs almost nothing and
 * stops entirely on the low tier / reduced motion.
 */
export function Candle({
  height = 72,
  color = '#fff3c4',
  body = '#f3e4c0',
  className = '',
  glow = true,
}: {
  height?: number;
  color?: string;
  body?: string;
  className?: string;
  glow?: boolean;
}) {
  const { budget, tier } = useQuality();
  const still = tier === 'low';
  const width = Math.max(10, Math.round(height * 0.2));
  const flameH = Math.max(14, Math.round(height * 0.26));

  const bodyGradient = useMemo(
    () => `linear-gradient(to right, ${body}dd 0%, #fffdf6 42%, ${body} 68%, ${body}cc 100%)`,
    [body],
  );

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative flex flex-col items-center ${className}`}
      style={{ width: width + 12 }}
    >
      {glow && budget.shadows && (
        <div
          className="absolute rounded-full"
          style={{
            width: width * 4,
            height: width * 4,
            bottom: height * 0.82,
            background: `radial-gradient(circle, ${color}55 0%, ${color}22 42%, transparent 70%)`,
            filter: 'blur(4px)',
          }}
        />
      )}
      <div
        className={still ? '' : 'candle-flicker'}
        style={{
          width: flameH * 0.55,
          height: flameH,
          borderRadius: '50% 50% 50% 50% / 62% 62% 38% 38%',
          background: `radial-gradient(ellipse at 50% 78%, #fff8df 0%, ${color} 46%, #ffb448 82%, #ff8a2b 100%)`,
          boxShadow: still ? 'none' : `0 0 14px 4px ${color}88`,
          transformOrigin: 'bottom center',
          marginBottom: -2,
        }}
      />
      <div
        style={{
          width: 2,
          height: 4,
          background: '#4a3b2a',
        }}
      />
      <div
        style={{
          width,
          height,
          borderRadius: 3,
          background: bodyGradient,
          boxShadow: budget.shadows ? 'inset -2px 0 4px rgba(120,90,50,0.25)' : 'none',
        }}
      />
    </div>
  );
}
