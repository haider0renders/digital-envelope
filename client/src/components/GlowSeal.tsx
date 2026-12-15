import { motion, useReducedMotion } from 'framer-motion';
import type { ThemeConfig } from '@/themes';

export function GlowSeal({
  theme,
  size = 66,
  className = '',
  still = false,
}: {
  theme: ThemeConfig;
  size?: number;
  className?: string;
  still?: boolean;
}) {
  const reduced = useReducedMotion();
  const p = theme.palette;
  const calm = reduced || still;

  const anim: Record<string, any> = {
    beat: { scale: [1, 1.07, 1, 1.1, 1] },
    wiggle: { rotate: [-4, 4, -4], scale: [1, 1.03, 1] },
    glow: { scale: [1, 1.035, 1], filter: ['brightness(1)', 'brightness(1.12)', 'brightness(1)'] },
    blink: { y: [0, 1, 0], rotate: [-2, 2, -2] },
    shimmer: { rotate: [-2, 2, -2] },
    sway: { rotate: [-4, 4, -4] },
    shine: { scale: [1, 1.04, 1], rotate: [0, 3, 0] },
  };

  return (
    <div className={`relative ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      {/* soft expanding halo */}
      {!calm && (theme.sealAnim === 'beat' || theme.sealAnim === 'glow' || theme.sealAnim === 'shimmer') && (
        <>
          <motion.span
            className="absolute inset-0 rounded-full border"
            style={{ borderColor: `${p.glow}99` }}
            animate={{ scale: [1, 1.85], opacity: [0.55, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeOut' }}
          />
          <motion.span
            className="absolute inset-0 rounded-full border"
            style={{ borderColor: `${p.glow}66` }}
            animate={{ scale: [1, 1.55], opacity: [0.4, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeOut', delay: 0.35 }}
          />
        </>
      )}

      <motion.div
        className="absolute inset-0 flex items-center justify-center"
        animate={calm ? undefined : anim[theme.sealAnim] || anim.sway}
        transition={
          theme.sealAnim === 'beat'
            ? { duration: 2, repeat: Infinity, repeatDelay: 0.1, times: [0, 0.12, 0.24, 0.34, 1] }
            : {
                duration: theme.sealAnim === 'wiggle' ? 2.4 : 3.6,
                repeat: Infinity,
                ease: 'easeInOut',
                repeatDelay: theme.sealAnim === 'wiggle' ? 0.8 : 0.4,
              }
        }
      >
        <div
          className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full"
          style={{
            background: `radial-gradient(circle at 34% 28%, ${p.sealInk}55, ${p.seal} 42%, ${p.seal}dd 78%, ${p.seal} 100%)`,
            boxShadow: `0 ${size * 0.06}px ${size * 0.16}px rgba(40,10,25,0.35), inset 0 2px 6px rgba(255,255,255,0.5), inset 0 -3px 8px rgba(0,0,0,0.22), 0 0 ${size * 0.4}px ${p.glow}44`,
            border: `1px solid ${p.sealInk}33`,
          }}
        >
          {/* wax uneven texture */}
          <span
            className="absolute inset-[7%] rounded-full opacity-40"
            style={{ border: `1px dashed ${p.sealInk}55` }}
          />
          <motion.span
            className="relative select-none"
            style={{
              fontSize: size * 0.44,
              lineHeight: 1,
              filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.25))',
            }}
            animate={calm ? undefined : theme.sealAnim === 'blink' ? { scaleY: [1, 1, 0.08, 1] } : {}}
            transition={
              theme.sealAnim === 'blink'
                ? { duration: 4.2, repeat: Infinity, times: [0, 0.84, 0.88, 0.94], repeatDelay: 0.3 }
                : undefined
            }
          >
            {theme.emoji}
          </motion.span>
          {theme.sealAnim === 'shimmer' && (
            <span
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background:
                  'linear-gradient(115deg, transparent 38%, rgba(255,255,255,0.55) 48%, transparent 58%)',
                backgroundSize: '220% 100%',
                animation: calm ? undefined : 'de-sheen 4.6s ease-in-out infinite',
              }}
            />
          )}
          {theme.sealAnim === 'shine' && (
            <span
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background:
                  'linear-gradient(120deg, transparent 40%, rgba(255,255,255,0.7) 50%, transparent 60%)',
                backgroundSize: '250% 100%',
                animation: calm ? undefined : 'de-sheen 3.8s ease-in-out infinite',
              }}
            />
          )}
        </div>
      </motion.div>
    </div>
  );
}
