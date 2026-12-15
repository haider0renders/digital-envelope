import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import type { OpenMethod } from '@shared/types';
import type { ThemeConfig } from '@/themes';
import { GlowSeal } from './GlowSeal';
import { PercentRing } from './PercentRing';
import { useI18n } from '@/lib/i18n';
import { isRTLText } from '@/lib/text';

const HOLD_SECONDS = 1.9;

interface Props {
  theme: ThemeConfig;
  to: string;
  from: string;
  method: OpenMethod;
  taps: number;
  opening: boolean;
  onOpen: () => void;
  onBurst?: (x: number, y: number, count?: number) => void;
  onIntensityChange?: (v: number) => void;
  className?: string;
  /** when set, the envelope is display-only (password / unlock countdown) */
  lockedLabel?: string;
}

export function Envelope3D({
  theme,
  to,
  from,
  method,
  taps,
  opening,
  onOpen,
  onBurst,
  onIntensityChange,
  className = '',
  lockedLabel,
}: Props) {
  const { t } = useI18n();
  const reduced = useReducedMotion();
  const p = theme.palette;
  const [tapsDone, setTapsDone] = useState(0);
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [slide, setSlide] = useState(0);
  const [cracked, setCracked] = useState(false);

  const holdingRef = useRef(false);
  const progressRef = useRef(0);
  const finishedRef = useRef(false);
  const tapsDoneRef = useRef(0);
  const milestone = useRef(0);
  const sealRef = useRef<HTMLDivElement | null>(null);
  const controls = useAnimationControls();

  useEffect(() => {
    if (opening) {
      setCracked(true);
      onIntensityChange?.(0);
    } else {
      // fresh envelope (mount or replay)
      setCracked(false);
      setTapsDone(0);
      tapsDoneRef.current = 0;
      progressRef.current = 0;
      setProgress(0);
      setSlide(0);
      finishedRef.current = false;
    }
  }, [opening]);

  const burstFromSeal = useCallback(
    (count = 8) => {
      const r = sealRef.current?.getBoundingClientRect();
      if (r && onBurst) onBurst(r.left + r.width / 2, r.top + r.height / 2, count);
    },
    [onBurst],
  );

  const openNow = useCallback(() => {
    if (finishedRef.current || opening) return;
    finishedRef.current = true;
    holdingRef.current = false;
    setHolding(false);
    setCracked(true);
    onIntensityChange?.(0);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([26, 30, 60]);
      } catch {
        /* ignore */
      }
    }
    burstFromSeal(theme.particles.burst.count + 6);
    onOpen();
  }, [opening, onOpen, burstFromSeal, theme, onIntensityChange]);

  // hold progress loop -------------------------------------------------------
  useEffect(() => {
    if (method !== 'hold' || opening) return;
    if (!holding && progressRef.current <= 0) return;
    let raf = 0;
    let last = performance.now();
    let alive = true;
    const tick = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (holdingRef.current) {
        progressRef.current = Math.min(1, progressRef.current + dt / HOLD_SECONDS);
      } else {
        progressRef.current = Math.max(0, progressRef.current - dt * 1.6);
      }
      const v = progressRef.current;
      setProgress(v);
      onIntensityChange?.(holdingRef.current ? v : 0);

      const step = Math.floor(v * 10);
      if (step > milestone.current) {
        milestone.current = step;
        if (holdingRef.current) {
          burstFromSeal(Math.round(2 + v * 7));
          if ('vibrate' in navigator) {
            try {
              navigator.vibrate(6);
            } catch {
              /* ignore */
            }
          }
        }
      }
      if (v >= 1) {
        openNow();
        return;
      }
      if (!holdingRef.current && progressRef.current <= 0) {
        setProgress(0);
        onIntensityChange?.(0);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [method, holding, opening, burstFromSeal, openNow, onIntensityChange]);

  const startHold = (e: React.PointerEvent) => {
    if (opening) return;
    e.stopPropagation();
    try {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      /* pointer may already be released (or synthetic) */
    }
    holdingRef.current = true;
    setHolding(true);
    burstFromSeal(4);
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
        /* ignore */
      }
    }
  };
  const endHold = () => {
    holdingRef.current = false;
    setHolding(false);
  };

  const handleTap = () => {
    if (opening || finishedRef.current) return;
    if (method !== 'tap') return;
    tapsDoneRef.current += 1;
    setTapsDone(tapsDoneRef.current);
    burstFromSeal(theme.particles.burst.count);
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(12);
      } catch {
        /* ignore */
      }
    }
    if (!reduced) {
      void controls
        .start({ scale: [1, 0.86, 1.08, 1], rotate: [0, -5, 5, 0] }, { duration: 0.5, ease: 'easeOut' })
        .then(() => controls.start({ scale: 1, rotate: 0 }, { type: 'spring', stiffness: 300, damping: 14 }));
    }
    if (tapsDoneRef.current >= taps) openNow();
  };

  const vm = method === 'hold';
  const sm = method === 'slide';

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div
        className="relative"
        style={{ width: 'min(84vw, 348px)', perspective: 1200 }}
        data-no-ripple={opening ? 'true' : undefined}
      >
        <motion.div
          className="relative"
          style={{ width: '100%', aspectRatio: '1.52 / 1', transformStyle: 'preserve-3d' }}
          animate={
            opening
              ? { scale: [1, 1.025, 0.985], opacity: [1, 1, 0.98] }
              : reduced
                ? {}
                : theme.id === 'sorry'
                  ? { rotate: [-2.4, 2.4, -2.4], y: [0, 3, 0] }
                  : theme.id === 'birthday'
                    ? { y: [0, -12, 0], rotate: [0, -1.2, 1.2, 0] }
                    : { y: [0, -8, 0], rotate: [0, -0.7, 0.7, 0] }
          }
          transition={{
            duration: theme.id === 'birthday' ? 2.4 : 4.6,
            repeat: opening ? 0 : Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* drop shadow under the envelope */}
          <div
            className="absolute inset-x-[8%] bottom-[-10%] h-[16%] rounded-[50%] blur-md"
            style={{ background: 'rgba(50,20,35,0.24)' }}
          />

          {/* envelope back */}
          <div
            className="absolute inset-0 rounded-[16px]"
            style={{
              background: `linear-gradient(155deg, ${p.envelopeFold}, ${p.envelope})`,
              boxShadow: `0 18px 40px -18px rgba(40,15,30,0.55), inset 0 0 0 1px ${p.envelopeFold}`,
            }}
          />

          {/* letter */}
          <motion.div
            className="absolute left-[7%] top-[16%] z-[5] w-[86%] rounded-[10px] px-5 py-4"
            style={{
              height: '86%',
              background: `linear-gradient(180deg, ${p.paper}, ${p.paper}f2)`,
              boxShadow: '0 10px 24px -12px rgba(40,20,30,0.45)',
              border: `1px solid ${p.paperInk}14`,
            }}
            animate={opening ? { y: '-62%', scale: 1.04, rotate: -1 } : { y: 0, scale: 1, rotate: 0 }}
            transition={
              opening ? { type: 'spring', stiffness: 110, damping: 14, delay: 0.5 } : { duration: 0.4 }
            }
          >
            <div className="flex h-full flex-col justify-between" style={{ color: p.paperInk }}>
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] opacity-50">{t('b_to')}</p>
                <p
                  className={`truncate text-2xl leading-tight ${isRTLText(to) ? 'font-hand-nastaliq' : 'font-hand-caveat'}`}
                >
                  {to || '—'}
                </p>
              </div>
              <div className="my-2 h-px w-full" style={{ background: `${p.paperInk}22` }} />
              <div className="space-y-1.5 opacity-40">
                <div className="h-1 w-[82%] rounded-full" style={{ background: p.paperInk }} />
                <div className="h-1 w-[64%] rounded-full" style={{ background: p.paperInk }} />
                <div className="h-1 w-[73%] rounded-full" style={{ background: p.paperInk }} />
              </div>
              <div className="flex items-end justify-between">
                <p className="text-[10px] uppercase tracking-[0.18em] opacity-45">{t('b_from')}</p>
                <p
                  className={`truncate text-lg ${isRTLText(from) ? 'font-hand-nastaliq' : 'font-hand-caveat'}`}
                >
                  {from || '—'}
                </p>
              </div>
            </div>
          </motion.div>

          {/* front pocket */}
          <div
            className="absolute inset-0 z-[10] rounded-[16px]"
            style={{
              clipPath: 'polygon(0 14%, 50% 48%, 100% 14%, 100% 100%, 0 100%)',
              background: `linear-gradient(160deg, ${p.envelope} 0%, ${p.envelopeFold} 115%)`,
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5)',
            }}
          >
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(120% 70% at 50% 105%, ${p.accentSoft}44, transparent 60%)`,
              }}
            />
            {/* name plate on the face */}
            <div className="absolute inset-x-0 bottom-[16%] flex flex-col items-center text-center">
              <p
                className={`max-w-[82%] truncate text-[27px] leading-tight ${isRTLText(to) ? 'font-hand-nastaliq' : 'font-hand-caveat'}`}
                style={{ color: p.ink }}
              >
                {to || '…'}
              </p>
              <p className="mt-0.5 text-[11px] uppercase tracking-[0.16em]" style={{ color: p.inkSoft }}>
                {from ? t('v_fromName', { name: from }) : ''}
              </p>
            </div>
          </div>

          {/* seams + fold shading */}
          <svg
            className="pointer-events-none absolute inset-0 z-[11] h-full w-full"
            viewBox="0 0 348 229"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 32 L174 110 L348 32"
              fill="none"
              stroke={p.ink}
              strokeOpacity="0.09"
              strokeWidth="1.2"
            />
            <path d="M0 229 L174 110" fill="none" stroke={p.ink} strokeOpacity="0.07" strokeWidth="1.2" />
            <path d="M348 229 L174 110" fill="none" stroke={p.ink} strokeOpacity="0.07" strokeWidth="1.2" />
            <path d="M174 110 L174 229" fill="none" stroke={p.ink} strokeOpacity="0.035" strokeWidth="24" />
          </svg>

          {/* theme flourishes */}
          {theme.id === 'birthday' && (
            <>
              <div
                className="pointer-events-none absolute inset-x-0 top-[52%] z-[12] h-[3px] opacity-90"
                style={{ background: `linear-gradient(90deg, transparent, ${p.seal}, transparent)` }}
              />
              <div
                className="pointer-events-none absolute bottom-0 left-1/2 top-[52%] z-[12] w-[3px] -translate-x-1/2"
                style={{ background: `linear-gradient(180deg, ${p.seal}, transparent)` }}
              />
            </>
          )}
          {theme.id === 'eid' && (
            <>
              <div
                className="pointer-events-none absolute inset-[10px] z-[12] rounded-[12px] border opacity-40"
                style={{ borderColor: p.accent }}
              />
              <span className="pointer-events-none absolute left-4 top-[52%] z-[12] text-sm opacity-70">
                ✦
              </span>
              <span className="pointer-events-none absolute right-4 top-[52%] z-[12] text-sm opacity-70">
                ✦
              </span>
            </>
          )}
          {theme.id === 'missyou' && (
            <>
              {[
                [16, 62],
                [26, 74],
                [82, 66],
                [72, 80],
              ].map(([x, y], i) => (
                <span
                  key={i}
                  className="pointer-events-none absolute z-[12] h-[2px] w-[2px] rounded-full bg-white/80"
                  style={{ left: `${x}%`, top: `${y}%` }}
                />
              ))}
            </>
          )}
          {(theme.id === 'getwell' || theme.id === 'thankyou' || theme.id === 'anniversary') && (
            <span className="pointer-events-none absolute bottom-[36%] right-[10%] z-[12] text-xl opacity-70">
              {theme.id === 'getwell' ? '🌼' : theme.id === 'thankyou' ? '💛' : '✨'}
            </span>
          )}

          {/* flap */}
          <motion.div
            className="absolute left-0 top-0 z-[20] h-[50%] w-full"
            style={{ transformOrigin: 'top center', transformStyle: 'preserve-3d' }}
            animate={{ rotateX: opening ? -168 : slide * -20 }}
            transition={
              opening
                ? { type: 'spring', stiffness: 85, damping: 15, delay: 0.1 }
                : { type: 'spring', stiffness: 220, damping: 22 }
            }
          >
            <div
              className="absolute inset-0"
              style={{
                clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
                background: `linear-gradient(180deg, ${p.envelopeFlap} 0%, ${p.envelopeFold} 100%)`,
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55)',
              }}
            >
              <div
                className="absolute inset-x-0 top-0 h-full"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.25), transparent 40%, rgba(0,0,0,0.06))',
                }}
              />
            </div>
          </motion.div>

          {/* slide track */}
          {sm && !opening && !lockedLabel && (
            <div
              className="pointer-events-none absolute z-[22] flex items-center"
              style={{ left: '50%', top: '44%', width: '36%' }}
            >
              <div className="h-px w-full border-t border-dashed" style={{ borderColor: `${p.ink}44` }} />
              <span className="text-xs" style={{ color: `${p.ink}88` }}>
                →
              </span>
            </div>
          )}

          {/* seal / interactions */}
          <div
            className="absolute z-[30]"
            style={{ left: '50%', top: '44%', transform: 'translate(-50%, -50%)' }}
          >
            {vm && (holding || progress > 0.01) && !opening && (
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                <PercentRing
                  progress={progress}
                  size={108}
                  stroke={4}
                  color={p.accent}
                  track={`${p.ink}22`}
                />
              </div>
            )}

            <motion.div
              ref={sealRef}
              drag={sm && !opening && !lockedLabel ? 'x' : false}
              dragConstraints={{ left: 0, right: 122 }}
              dragElastic={0.12}
              dragSnapToOrigin
              whileDrag={{ scale: 1.08 }}
              onDrag={(_e, info) => {
                if (!sm) return;
                const pr = Math.max(0, Math.min(1, info.offset.x / 120));
                setSlide(pr);
                onIntensityChange?.(pr);
              }}
              onDragEnd={(_e, info) => {
                if (!sm) return;
                if (info.offset.x > 92) {
                  openNow();
                } else {
                  setSlide(0);
                  onIntensityChange?.(0);
                }
              }}
              animate={opening ? { scale: 1.45, opacity: 0, rotate: 22, y: -12 } : { scale: 1, opacity: 1 }}
              transition={{ duration: 0.38, ease: 'easeOut' }}
            >
              <motion.div animate={controls}>
                <GlowSeal theme={theme} size={58} still={opening} />
              </motion.div>
            </motion.div>

            {/* cracked seal lines */}
            {cracked && (
              <motion.div
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: [0, 0.9, 0], scale: [0.8, 1.5, 1.9] }}
                transition={{ duration: 0.9 }}
              >
                <svg width="80" height="80" viewBox="0 0 80 80" aria-hidden="true">
                  <path
                    d="M40 8 L36 28 L44 36 L34 44 L40 70"
                    stroke={p.sealInk}
                    strokeWidth="1.6"
                    fill="none"
                    opacity="0.65"
                  />
                  <path
                    d="M18 34 L32 38 L28 50"
                    stroke={p.sealInk}
                    strokeWidth="1.2"
                    fill="none"
                    opacity="0.5"
                  />
                  <path
                    d="M62 30 L50 36 L56 46"
                    stroke={p.sealInk}
                    strokeWidth="1.2"
                    fill="none"
                    opacity="0.5"
                  />
                </svg>
              </motion.div>
            )}
          </div>

          {/* interaction surface */}
          {(method === 'tap' || method === 'hold') && !opening && !lockedLabel && (
            <button
              type="button"
              aria-label={t('a11y_openEnvelope')}
              className="absolute inset-0 z-[40] cursor-pointer rounded-[16px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
              style={{ outlineColor: p.accent }}
              onClick={method === 'tap' ? handleTap : undefined}
              onPointerDown={method === 'hold' ? startHold : undefined}
              onPointerUp={method === 'hold' ? endHold : undefined}
              onPointerCancel={method === 'hold' ? endHold : undefined}
              onPointerLeave={method === 'hold' ? endHold : undefined}
              onContextMenu={(e) => e.preventDefault()}
            />
          )}

          {/* accessible slide fallback */}
          {sm && !opening && !lockedLabel && (
            <button
              type="button"
              aria-label={t('a11y_openEnvelope')}
              onClick={openNow}
              className="absolute bottom-[-2.6rem] left-1/2 z-[40] h-8 -translate-x-1/2 rounded-full px-4 text-[11px] font-semibold"
              style={{ background: `${p.surface}`, color: p.ink, border: `1px solid ${p.ink}22` }}
            >
              {t('v_slidePrompt')}
            </button>
          )}
        </motion.div>
      </div>

      {/* hint */}
      <div className="mt-10 flex min-h-[64px] flex-col items-center gap-2 text-center">
        {!opening && (
          <>
            {lockedLabel ? (
              <p
                className="max-w-[260px] text-center text-[13px] font-semibold uppercase tracking-[0.14em]"
                style={{ color: p.inkSoft }}
              >
                {lockedLabel}
              </p>
            ) : (
              <>
                <motion.p
                  key={method + tapsDone + (vm ? Math.floor(progress * 10) : '')}
                  initial={{ opacity: 0.5, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-[13px] font-semibold uppercase tracking-[0.16em]"
                  style={{ color: p.inkSoft }}
                >
                  {method === 'tap' &&
                    (tapsDone === 0 ? t('v_sealedHintTap') : t('v_tapsLeft', { n: taps - tapsDone }))}
                  {method === 'hold' &&
                    (holding ? (progress > 0.75 ? t('v_almost') : t('v_hold')) : t('v_sealedHintHold'))}
                  {method === 'slide' && t('v_slidePrompt')}
                </motion.p>
                {method === 'tap' && (
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    {Array.from({ length: taps }).map((_, i) => (
                      <motion.span
                        key={i}
                        animate={{ scale: i < tapsDone ? 1.25 : 1 }}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: i < tapsDone ? p.accent : `${p.ink}33` }}
                      />
                    ))}
                  </div>
                )}
                {method === 'hold' && progress > 0.02 && (
                  <span className="text-sm font-bold tabular-nums" style={{ color: p.accent }}>
                    {Math.round(progress * 100)}%
                  </span>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
