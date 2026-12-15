import { motion } from 'framer-motion';

const BANDS = ['#f28d9b', '#f6b26b', '#ffe08a', '#9ed3a4', '#8fb8e8', '#b79ce0'];

/** Draws itself left-to-right with springy light. */
export function Rainbow({ active = true, className = '' }: { active?: boolean; className?: string }) {
  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <svg viewBox="0 0 320 180" className="h-auto w-full overflow-visible">
        <defs>
          <filter id="rainbow-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {BANDS.map((color, i) => {
          const r = 132 - i * 12;
          return (
            <motion.path
              key={color}
              d={`M ${160 - r} 150 A ${r} ${r} 0 0 1 ${160 + r} 150`}
              fill="none"
              stroke={color}
              strokeWidth="11"
              strokeLinecap="round"
              filter="url(#rainbow-glow)"
              initial={{ pathLength: 0, opacity: 0 } as any}
              animate={
                active ? ({ pathLength: 1, opacity: 0.92 } as any) : ({ pathLength: 0, opacity: 0 } as any)
              }
              transition={{
                duration: 1.15,
                delay: 0.15 + i * 0.14,
                ease: [0.2, 0.7, 0.25, 1],
              }}
            />
          );
        })}
        {/* little sparkles at the arc ends */}
        {[0, 1].map((side) => (
          <motion.g
            key={side}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={active ? { opacity: 1, scale: 1 } : {}}
            transition={{ delay: 1.2, type: 'spring', stiffness: 260, damping: 12 }}
            transform={`translate(${side === 0 ? 20 : 300}, 150)`}
          >
            <path d="M0 -9 Q1 -1 9 0 Q1 1 0 9 Q-1 1 -9 0 Q-1 -1 0 -9Z" fill="#fff6c9" />
          </motion.g>
        ))}
      </svg>
    </div>
  );
}
