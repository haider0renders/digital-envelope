import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const HEART_PATH =
  'M100 176 C 44 137, 10 101, 10 68 C 10 38, 33 17, 58 17 C 78 17, 93 29, 100 43 C 107 29, 122 17, 142 17 C 167 17, 190 38, 190 68 C 190 101, 156 137, 100 176 Z';

export function HeartFill({
  target = 100,
  color = '#e0567f',
  soft = '#ffc2d4',
  onComplete,
  onBurst,
}: {
  target?: number;
  color?: string;
  soft?: string;
  onComplete?: () => void;
  onBurst?: (x: number, y: number, count?: number) => void;
}) {
  const uid = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const [value, setValue] = useState(0);
  const [done, setDone] = useState(false);
  const holding = useRef(false);
  const valueRef = useRef(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const raf = useRef<number | null>(null);
  const fired = useRef(false);

  const clampTarget = Math.min(100, Math.max(20, target));

  const burstAtHeart = useCallback(
    (n = 10) => {
      const r = wrapRef.current?.getBoundingClientRect();
      if (r && onBurst) onBurst(r.left + r.width / 2, r.top + r.height * 0.45, n);
    },
    [onBurst],
  );

  const finish = useCallback(() => {
    if (fired.current) return;
    fired.current = true;
    setDone(true);
    burstAtHeart(26);
    onComplete?.();
  }, [burstAtHeart, onComplete]);

  useEffect(() => {
    if (done) return;
    let last = performance.now();
    let alive = true;
    const tick = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (holding.current) {
        valueRef.current = Math.min(clampTarget, valueRef.current + dt * 46);
      } else if (valueRef.current > 0) {
        valueRef.current = Math.max(0, valueRef.current - dt * 22);
      }
      setValue(valueRef.current);
      if (valueRef.current >= clampTarget) {
        finish();
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      alive = false;
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [done, clampTarget, finish]);

  // little heart showers while complete
  useEffect(() => {
    if (!done) return;
    let count = 0;
    const id = window.setInterval(() => {
      burstAtHeart(8);
      count++;
      if (count >= 3) window.clearInterval(id);
    }, 700);
    return () => window.clearInterval(id);
  }, [done, burstAtHeart]);

  const start = () => {
    if (done) return;
    if (reduced) {
      valueRef.current = clampTarget;
      setValue(clampTarget);
      finish();
      return;
    }
    holding.current = true;
    valueRef.current = Math.max(valueRef.current, 1);
  };

  const stop = () => {
    holding.current = false;
  };

  const level = 190 - (value / 100) * 168;

  return (
    <div ref={wrapRef} className="flex flex-col items-center">
      <motion.button
        type="button"
        aria-label={`Hold to fill the heart to ${clampTarget}%`}
        className="relative touch-none rounded-[40px] p-2 outline-none focus-visible:ring-4 focus-visible:ring-white/60"
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onPointerLeave={stop}
        animate={done ? { scale: [1, 1.06, 1, 1.04, 1] } : { scale: 1 }}
        transition={done ? { duration: 1.4, repeat: Infinity, repeatDelay: 0.6 } : undefined}
      >
        <svg width="224" height="206" viewBox="0 0 200 190" aria-hidden="true">
          <defs>
            <clipPath id={`heart-clip-${uid}`}>
              <path d={HEART_PATH} />
            </clipPath>
            <linearGradient id={`heart-liquid-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={soft} />
              <stop offset="55%" stopColor={color} />
              <stop offset="100%" stopColor={color} />
            </linearGradient>
            <filter id={`heart-glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <path d={HEART_PATH} fill={`${color}12`} stroke={`${color}33`} strokeWidth="2" />

          <g clipPath={`url(#heart-clip-${uid})`}>
            <g style={{ transform: `translateY(${level}px)` }}>
              <path
                d="M -120 6 Q -90 -6 -60 6 T 0 6 T 60 6 T 120 6 T 180 6 T 240 6 T 300 6 T 360 6 L 360 220 L -120 220 Z"
                fill={`url(#heart-liquid-${uid})`}
                opacity="0.95"
              >
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  from="0 0"
                  to="60 0"
                  dur="2.6s"
                  repeatCount="indefinite"
                />
              </path>
              <path
                d="M -120 8 Q -90 20 -60 8 T 0 8 T 60 8 T 120 8 T 180 8 T 240 8 T 300 8 L 300 220 L -120 220 Z"
                fill={soft}
                opacity="0.4"
              >
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  from="0 0"
                  to="-60 0"
                  dur="3.8s"
                  repeatCount="indefinite"
                />
              </path>
            </g>
          </g>

          <path
            d={HEART_PATH}
            fill="none"
            stroke={color}
            strokeWidth="2.4"
            filter={`url(#heart-glow-${uid})`}
            opacity="0.85"
          />

          <text
            x="100"
            y="103"
            textAnchor="middle"
            fontSize="30"
            fontWeight="700"
            fill={value > 58 ? '#fffaf6' : color}
            style={{ fontFamily: 'Outfit Variable, sans-serif' }}
          >
            {Math.round(value)}%
          </text>
        </svg>
      </motion.button>
      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color }}>
        {done ? '♡' : 'hold'}
      </p>
    </div>
  );
}
