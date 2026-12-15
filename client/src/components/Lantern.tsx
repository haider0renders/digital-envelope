import { motion } from 'framer-motion';

export function Lantern({
  color,
  delay = 0,
  height = 120,
  className = '',
  glow = true,
}: {
  color: string;
  delay?: number;
  height?: number;
  className?: string;
  glow?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`decor-sway pointer-events-none absolute top-0 ${className}`}
      style={{ animationDelay: `${delay}s`, animationDuration: `${7 + delay}s` }}
    >
      <div
        className="mx-auto w-px"
        style={{
          height: Math.max(18, height * 0.26),
          background: 'linear-gradient(to bottom, rgba(255,255,255,0.05), rgba(232,196,118,0.55))',
        }}
      />
      <div className="relative mx-auto" style={{ width: height * 0.34, height: height * 0.62 }}>
        {glow && (
          <div
            className="absolute left-1/2 top-1/2 -z-10 -translate-x-1/2 -translate-y-1/2 rounded-full blur-xl"
            style={{
              width: height * 0.9,
              height: height * 0.9,
              background: `radial-gradient(circle, ${color}66 0%, transparent 70%)`,
            }}
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            borderRadius: '45% 45% 38% 38% / 30% 30% 60% 60%',
            background: `linear-gradient(160deg, ${color}ee, ${color}88 60%, ${color}dd)`,
            boxShadow: `inset 0 0 10px rgba(255,240,200,0.6), 0 0 26px ${color}66`,
            border: '1px solid rgba(255, 240, 200, 0.45)',
          }}
        >
          <div
            className="absolute inset-[18%] rounded-[40%] opacity-70"
            style={{
              background: 'radial-gradient(circle at 50% 45%, #fff6d8, transparent 70%)',
            }}
          />
          <div className="absolute inset-x-[12%] top-[6%] h-px bg-yellow-100/60" />
          <div className="absolute inset-x-[12%] bottom-[6%] h-px bg-yellow-100/60" />
        </div>
        <div
          className="absolute -bottom-1 left-1/2 h-2 w-4 -translate-x-1/2 rounded-sm"
          style={{ background: color }}
        />
        <motion.div
          className="absolute -bottom-3 left-1/2 h-2 w-[2px] -translate-x-1/2 rounded-full"
          style={{ background: 'rgba(232,196,118,0.7)' }}
          animate={{ scaleY: [0.7, 1.2, 0.7] }}
          transition={{ duration: 2.4, repeat: Infinity, delay }}
        />
      </div>
    </div>
  );
}
