import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Mic, Wind } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { celebrate } from '@/lib/celebrate';

const CANDLE_COLORS = ['#ef476f', '#ffd166', '#06d6a0', '#8ecae6', '#c77dff'];

export function Cake({
  name,
  burst,
  onDone,
}: {
  name: string;
  burst: (x: number, y: number, count?: number) => void;
  onDone?: () => void;
}) {
  const { t } = useI18n();
  const reduced = useReducedMotion();
  const [lit, setLit] = useState<boolean[]>(Array(5).fill(true));
  const [smoke, setSmoke] = useState<{ id: number; x: number }[]>([]);
  const [micState, setMicState] = useState<'idle' | 'asking' | 'on' | 'denied'>('idle');
  const [popped, setPopped] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const smokeId = useRef(0);
  const candlesRef = useRef<HTMLDivElement | null>(null);
  const doneRef = useRef(false);

  const remaining = lit.filter(Boolean).length;

  const extinguish = useCallback(
    (index?: number) => {
      setLit((prev) => {
        const target = index !== undefined && prev[index] ? index : prev.findIndex(Boolean);
        if (target < 0) return prev;
        const next = [...prev];
        next[target] = false;
        setSmoke((s) => [...s, { id: ++smokeId.current, x: 8 + target * 20 }]);
        const el = candlesRef.current?.getBoundingClientRect();
        if (el) burst(el.left + el.width * (0.1 + target * 0.2), el.top + 10, 5);
        window.setTimeout(() => setSmoke((s) => s.filter((p) => p.id !== smokeId.current)), 2200);
        return next;
      });
    },
    [burst],
  );

  useEffect(() => {
    if (remaining !== 0 || doneRef.current) return;
    doneRef.current = true;
    const fire = () => {
      celebrate('birthday', true);
      burst(window.innerWidth * 0.2, window.innerHeight * 0.3, 34);
      burst(window.innerWidth * 0.8, window.innerHeight * 0.3, 34);
      burst(window.innerWidth * 0.5, window.innerHeight * 0.22, 40);
    };
    fire();
    const t1 = window.setTimeout(fire, 700);
    onDone?.();
    return () => window.clearTimeout(t1);
  }, [remaining, burst]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      void ctxRef.current?.close().catch(() => {});
    };
  }, []);

  const startMic = async () => {
    if (micState === 'asking' || micState === 'on') return;
    setMicState('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // The surprise may have closed while the permission prompt was open.
      if (!mountedRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;
      const AC: typeof AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AC();
      ctxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      setMicState('on');
      const data = new Uint8Array(analyser.fftSize);
      let lastBlow = 0;
      const loop = () => {
        if (!mountedRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const now = performance.now();
        if (rms > 0.055 && now - lastBlow > 420) {
          lastBlow = now;
          extinguish();
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setMicState('denied');
    }
  };

  const done = remaining === 0;
  const title = t('s_birthdayDone', { name: name || t('b_to') });

  return (
    <div className="flex w-full flex-col items-center">
      <div className="relative flex w-full max-w-[340px] flex-col items-center">
        {/* glow behind cake */}
        <div
          className="pointer-events-none absolute top-10 h-40 w-56 rounded-full blur-2xl"
          style={{ background: 'radial-gradient(circle, #ffd16655, transparent 70%)' }}
        />

        <div className="relative mt-2 h-[236px] w-full" ref={candlesRef}>
          {/* candles */}
          <div className="absolute left-1/2 top-0 z-20 flex -translate-x-1/2 items-end gap-3">
            {lit.map((isLit, i) => (
              <button
                key={i}
                type="button"
                onClick={() => !done && extinguish(i)}
                aria-label={`Candle ${i + 1}${isLit ? '' : ' out'}`}
                className="relative flex h-[58px] w-[26px] flex-col items-center justify-end"
              >
                <AnimatePresence>
                  {isLit && (
                    <motion.span
                      key="flame"
                      initial={{ opacity: 0, scale: 0.3 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.2, y: -6 }}
                      className="absolute bottom-[38px] h-[18px] w-[11px] rounded-full"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 70%, #fffbe0 0%, #ffd166 42%, #ff7b3d 78%, transparent 100%)',
                        boxShadow: '0 0 14px 4px rgba(255, 183, 77, 0.55)',
                        animation: reduced ? undefined : 'de-flame 1.6s ease-in-out infinite',
                        animationDelay: `${i * 0.13}s`,
                      }}
                    />
                  )}
                </AnimatePresence>
                {!isLit && (
                  <span className="absolute bottom-[40px] h-[2px] w-[4px] rounded bg-neutral-500 opacity-60" />
                )}
                <span
                  className="h-[34px] w-[8px] rounded-[3px]"
                  style={{
                    background: `repeating-linear-gradient(45deg, ${CANDLE_COLORS[i]}, ${CANDLE_COLORS[i]} 4px, #fff8ec 4px, #fff8ec 8px)`,
                    boxShadow: 'inset -1px 0 0 rgba(0,0,0,0.12)',
                  }}
                />
              </button>
            ))}
          </div>

          {/* smoke wisps */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-30">
            <AnimatePresence>
              {smoke.map((s) => (
                <motion.span
                  key={s.id}
                  className="absolute h-6 w-4 rounded-full bg-neutral-400/60 blur-[3px]"
                  style={{ left: `${s.x + 4}%`, top: 4 }}
                  initial={{ opacity: 0.7, y: 8, scale: 0.7 }}
                  animate={{ opacity: 0, y: -50, scale: 1.6, x: 8 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 2.1, ease: 'easeOut' }}
                />
              ))}
            </AnimatePresence>
          </div>

          {/* top tier */}
          <div className="absolute left-1/2 top-[52px] h-[74px] w-[196px] -translate-x-1/2">
            <div
              className="absolute inset-x-0 bottom-0 h-[54px] rounded-[10px]"
              style={{ background: 'linear-gradient(180deg, #f7b7c8, #e98aa6)' }}
            />
            <div
              className="absolute inset-x-0 top-0 h-[24px] rounded-t-[12px] rounded-b-[6px]"
              style={{ background: 'linear-gradient(180deg, #fff8ec, #ffe9d2)' }}
            >
              <div className="absolute -bottom-2 left-0 flex w-full justify-around">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className="h-4 w-4 rounded-full bg-[#fff8ec]" />
                ))}
              </div>
            </div>
            {['#ef476f', '#ffd166', '#06d6a0', '#8ecae6'].map((c, i) => (
              <span
                key={i}
                className="absolute h-2 w-2 rounded-full"
                style={{ background: c, left: 20 + i * 42, bottom: 14 }}
              />
            ))}
          </div>

          {/* bottom tier */}
          <div className="absolute left-1/2 top-[126px] h-[92px] w-[264px] -translate-x-1/2">
            <div
              className="absolute inset-x-0 bottom-0 h-[70px] rounded-[12px]"
              style={{ background: 'linear-gradient(180deg, #ffd9a0, #f0b972)' }}
            />
            <div
              className="absolute inset-x-0 top-0 h-[28px] rounded-t-[14px] rounded-b-[8px]"
              style={{ background: 'linear-gradient(180deg, #fffaf2, #ffe3cf)' }}
            >
              <div className="absolute -bottom-2 left-0 flex w-full justify-around">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <span key={i} className="h-4 w-4 rounded-full bg-[#fffaf2]" />
                ))}
              </div>
            </div>
            <div
              className="absolute inset-x-0 bottom-[18px] h-1 opacity-30"
              style={{ background: 'repeating-linear-gradient(90deg,#b07a3c 0 6px,transparent 6px 12px)' }}
            />
          </div>

          {/* plate */}
          <div
            className="absolute bottom-[2px] left-1/2 h-[18px] w-[300px] -translate-x-1/2 rounded-[50%]"
            style={{
              background: 'linear-gradient(180deg, #ffffffcc, #e9d9c7aa)',
              boxShadow: '0 8px 18px rgba(90,50,20,0.18)',
            }}
          />
        </div>

        {/* title after candles */}
        {done ? (
          <div className="mt-3 text-center">
            <div className="flex flex-wrap justify-center font-serif-display text-[26px] font-bold leading-tight text-[#4a2530]">
              {title.split('').map((ch, i) => (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, y: 18, scale: 0.5, rotate: -8 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                  transition={{ delay: i * 0.035, type: 'spring', stiffness: 300, damping: 13 }}
                >
                  {ch === ' ' ? '\u00A0' : ch}
                </motion.span>
              ))}
            </div>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9 }}
              className="mt-2 text-sm text-[#8a5b60]"
            >
              {t('s_birthdayDone', { name: '' }).replace(', !', '!')}
            </motion.p>
          </div>
        ) : (
          <p className="mt-3 text-sm font-semibold text-[#8a5b60]">
            {remaining > 0 ? t('s_birthdayHint') : ''}
          </p>
        )}

        {/* mic */}
        {!done && (
          <div className="mt-3 flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={startMic}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#4a2530]/15 bg-white/70 px-4 text-sm font-semibold text-[#4a2530] transition active:scale-95"
            >
              {micState === 'on' ? <Wind className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {micState === 'asking' ? '…' : micState === 'on' ? t('s_birthdayBlowing') : t('s_birthdayBlow')}
            </button>
            {micState === 'denied' && <p className="text-xs text-[#8a5b60]">{t('s_birthdayMicDenied')}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
