import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence, useAnimationControls, useReducedMotion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { PublicEnvelope } from '@shared/types';
import type { ThemeConfig } from '@/themes';
import { Button } from './ui';
import { HeartFill } from './HeartFill';
import { Rainbow } from './Rainbow';
import { Cake } from './Cake';
import { Candle } from './Candle';
import { useI18n } from '@/lib/i18n';
import { celebrate } from '@/lib/celebrate';

export interface SurpriseProps {
  theme: ThemeConfig;
  envelope: PublicEnvelope;
  burst: (x: number, y: number, count?: number) => void;
  onSunny?: () => void;
  onContinue: () => void;
}

const randomBetween = (a: number, b: number) => a + Math.random() * (b - a);

function useBurstAtCenter() {
  const ref = useRef<HTMLDivElement>(null);
  return {
    ref,
    fire: (burst: SurpriseProps['burst'], count = 20) => {
      const r = ref.current?.getBoundingClientRect();
      if (r) burst(r.left + r.width / 2, r.top + r.height / 2, count);
    },
  };
}

function SurpriseFooter({
  theme,
  done,
  onContinue,
  children,
  closing,
}: {
  theme: ThemeConfig;
  done: boolean;
  onContinue: () => void;
  children: ReactNode;
  closing?: string;
}) {
  const { t } = useI18n();
  return (
    <AnimatePresence>
      {done && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="mt-5"
        >
          <p
            className="text-center font-serif-display text-[22px] font-semibold leading-snug"
            style={{ color: theme.palette.ink }}
          >
            {children}
          </p>
          {closing && (
            <p className="mt-1 text-center font-hand-caveat text-xl" style={{ color: theme.palette.inkSoft }}>
              {closing}
            </p>
          )}
          <Button
            accent={theme.palette.accent}
            accentInk={theme.palette.accentInk}
            full
            className="mt-5"
            onClick={onContinue}
            icon={ArrowRight}
          >
            {t('s_continue')}
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Shell({
  theme,
  title,
  sub,
  children,
  wide,
}: {
  theme: ThemeConfig;
  title: string;
  sub?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const p = theme.palette;
  return (
    <div
      className={`mx-auto w-full ${wide ? 'max-w-[420px]' : 'max-w-[380px]'} rounded-[30px] border p-5 pb-6 shadow-soft backdrop-blur-md`}
      style={{ background: p.surface, borderColor: p.surfaceLine, color: p.ink }}
    >
      <div className="text-center">
        <h2 className="font-serif-display text-[25px] font-semibold leading-tight">{title}</h2>
        {sub && (
          <p className="mt-1.5 text-[13px] leading-snug opacity-65" style={{ color: p.inkSoft }}>
            {sub}
          </p>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

/* ───────────────────────────── LOVE ───────────────────────────── */
export function LoveSurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <Shell
      theme={theme}
      title={done ? t('s_loveDone') : t('s_holdHeart')}
      sub={done ? t('s_loveShot') : t('s_holdHeartSub')}
    >
      <div className="flex flex-col items-center">
        <HeartFill
          target={envelope.loveMeter}
          color={theme.palette.accent}
          soft={theme.palette.accentSoft}
          onBurst={burst}
          onComplete={() => {
            setDone(true);
            void celebrate('love', true);
          }}
        />
        <SurpriseFooter theme={theme} done={done} onContinue={onContinue} closing={`— ${envelope.from}`}>
          {t('s_loveDone')}
        </SurpriseFooter>
      </div>
    </Shell>
  );
}

/* ─────────────────────────── BIRTHDAY ─────────────────────────── */
export function BirthdaySurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <Shell theme={theme} title={t('s_birthdayTitle', { name: envelope.to })} sub={t('s_birthdaySub')} wide>
      <Cake name={envelope.to} burst={burst} onDone={() => setDone(true)} />
      <SurpriseFooter theme={theme} done={done} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_birthdayDone', { name: envelope.to })}
      </SurpriseFooter>
    </Shell>
  );
}

/* ───────────────────────────── EID ────────────────────────────── */
export function EidSurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [shaking, setShaking] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const p = theme.palette;

  const fire = useCallback(
    (n = 30) => {
      const r = boxRef.current?.getBoundingClientRect();
      if (r) burst(r.left + r.width / 2, r.top + r.height * 0.34, n);
    },
    [burst],
  );

  const openBox = () => {
    if (open) {
      fire(10);
      return;
    }
    if (shaking) return;
    setShaking(true);
    window.setTimeout(() => {
      setShaking(false);
      setOpen(true);
      fire(34);
      void celebrate('eid', true);
    }, 520);
  };

  const quote = envelope.letter.split('\n').filter(Boolean)[1] || envelope.letter.slice(0, 110);

  return (
    <Shell
      theme={theme}
      title={open ? t('s_eidDone') : t('s_eidTitle')}
      sub={open ? undefined : t('s_eidSub')}
    >
      <div ref={boxRef} className="relative flex h-[248px] flex-col items-center justify-end">
        <div
          className="pointer-events-none absolute top-10 h-36 w-48 rounded-full blur-3xl transition-opacity duration-700"
          style={{ background: `${p.glow}66`, opacity: open ? 1 : 0.5 }}
        />
        {/* note that rises out */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 60, scale: 0.7 }}
              animate={{ opacity: 1, y: -26, scale: 1 }}
              transition={{ type: 'spring', stiffness: 180, damping: 16, delay: 0.15 }}
              className="absolute top-8 z-10 w-[210px] rounded-xl bg-[#fffaf0] p-4 text-center shadow-lift"
              style={{ color: '#463322' }}
            >
              <Sparkles className="mx-auto mb-1 h-4 w-4 text-[#c9a44c]" />
              <p className="font-serif-display text-[19px] font-semibold leading-tight">
                {t('s_eidDone')}, {envelope.to}
              </p>
              <p className="mt-1.5 line-clamp-3 text-[11px] leading-snug opacity-70">{quote}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          onClick={openBox}
          aria-label={open ? t('s_eidDone') : t('s_eidOpen')}
          className="relative z-20 mt-auto touch-manipulation"
          animate={
            shaking ? { rotate: [0, -7, 7, -6, 6, -3, 3, 0], y: [0, -4, 0, -3, 0] } : { rotate: 0, y: 0 }
          }
          transition={{ duration: 0.55 }}
          whileTap={{ scale: 0.94 }}
        >
          <div className="relative h-[150px] w-[170px]">
            {/* glow */}
            <div
              className="absolute inset-x-4 bottom-2 h-20 rounded-[14px]"
              style={{ background: `${p.glow}44`, filter: 'blur(18px)' }}
            />
            {/* lid */}
            <motion.div
              className="absolute left-1/2 top-[16px] z-20 h-[38px] w-[164px] -translate-x-1/2 rounded-[8px]"
              style={{
                background: `linear-gradient(160deg, ${p.seal}, ${p.seal}cc)`,
                boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.45), 0 6px 12px rgba(0,0,0,0.25)',
              }}
              animate={open ? { y: -66, rotate: -20, x: 22 } : { y: 0, rotate: 0, x: 0 }}
              transition={{ type: 'spring', stiffness: 150, damping: 13 }}
            >
              <span
                className="absolute inset-x-[38%] -top-1 bottom-0"
                style={{ background: 'linear-gradient(180deg, #fff3cf, #e8c476)' }}
              />
              <div className="absolute -top-4 left-1/2 flex -translate-x-1/2 gap-1">
                <span
                  className="block h-7 w-8 rounded-full"
                  style={{ background: '#f3d290', transform: 'rotate(28deg)', border: '1px solid #b3893f' }}
                />
                <span
                  className="block h-7 w-8 rounded-full"
                  style={{ background: '#f3d290', transform: 'rotate(-28deg)', border: '1px solid #b3893f' }}
                />
              </div>
            </motion.div>
            {/* box body */}
            <div
              className="absolute bottom-0 left-1/2 h-[104px] w-[144px] -translate-x-1/2 overflow-hidden rounded-b-[12px] rounded-t-[4px]"
              style={{
                background: `linear-gradient(165deg, #2b3a6c, #1a2748)`,
                boxShadow: 'inset 0 0 0 2px rgba(232,196,118,0.55), 0 16px 24px -12px rgba(0,0,0,0.5)',
              }}
            >
              <span
                className="absolute inset-y-0 left-1/2 w-[22px] -translate-x-1/2"
                style={{ background: 'linear-gradient(90deg, #c9a44c, #f3d290, #c9a44c)' }}
              />
              <span
                className="absolute inset-x-0 top-[40%] h-[16px]"
                style={{ background: 'linear-gradient(180deg, #c9a44c, #e8c476)' }}
              />
              {['✦', '✧', '✦'].map((s, i) => (
                <span
                  key={i}
                  className="absolute text-[10px] text-[#f3d290]"
                  style={{ left: 18 + i * 38, bottom: 22, opacity: 0.8 }}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </motion.button>

        {!open && (
          <motion.p
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="relative z-20 mt-3 text-[11px] font-semibold uppercase tracking-[0.2em]"
            style={{ color: p.inkSoft }}
          >
            {t('s_tapGift')}
          </motion.p>
        )}
      </div>
      <SurpriseFooter theme={theme} done={open} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_eidDone')}, {envelope.to}
      </SurpriseFooter>
    </Shell>
  );
}

/* ───────────────────────────── SORRY ─────────────────────────── */
export function SorrySurprise({ theme, envelope, burst, onSunny, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [forgiven, setForgiven] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [noPos, setNoPos] = useState({ x: 0, y: 0 });
  const p = theme.palette;
  const sceneRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  const yes = () => {
    setForgiven(true);
    onSunny?.();
    void celebrate('sorry', true);
    const r = sceneRef.current?.getBoundingClientRect();
    if (r) burst(r.left + r.width / 2, r.top + r.height / 2, 30);
  };

  const dodge = () => {
    setAttempts((a) => a + 1);
    setNoPos({
      x: randomBetween(-90, 90),
      y: randomBetween(-46, 40),
    });
    if (sceneRef.current) {
      const r = sceneRef.current.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, 5);
    }
  };

  const noScale = Math.max(0.42, 1 - attempts * 0.13);
  const yesScale = Math.min(1.6, 1 + attempts * 0.1);

  return (
    <Shell
      theme={theme}
      title={forgiven ? t('s_sorryDone') : t('s_sorryTitle')}
      sub={forgiven ? undefined : t('s_sorrySub')}
      wide
    >
      <div
        ref={sceneRef}
        className="relative flex h-[270px] flex-col items-center justify-center overflow-hidden rounded-2xl"
      >
        <AnimatePresence mode="wait">
          {!forgiven ? (
            <motion.div
              key="sad"
              exit={{ opacity: 0, scale: 0.7, y: -20 }}
              className="flex flex-col items-center"
            >
              <motion.div
                className="relative select-none text-[74px] leading-none"
                animate={reduce ? {} : { y: [0, 6, 0] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                style={{ filter: 'drop-shadow(0 10px 18px rgba(50,70,100,0.25))' }}
              >
                🥺
                <span className="absolute left-[16%] top-[48%] h-2 w-1 rounded-full bg-[#7fa8d9]/80" />
                <span className="absolute right-[18%] top-[52%] h-2 w-1 rounded-full bg-[#7fa8d9]/70" />
              </motion.div>
              <p className="mt-2 max-w-[230px] text-center text-xs leading-snug opacity-60">
                {t('s_sorryPetal')}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="happy"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 15 }}
              className="relative z-10 flex w-full flex-col items-center"
            >
              <Rainbow active className="absolute -top-6 w-[300px] opacity-90" />
              <motion.span
                className="relative z-10 mt-16 select-none text-[64px] leading-none"
                animate={reduce ? {} : { y: [0, -8, 0], rotate: [0, 3, -3, 0] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              >
                😊
              </motion.span>
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="mt-2 max-w-[250px] text-center font-hand-kalam text-[20px] leading-snug"
                style={{ color: p.ink }}
              >
                {envelope.letter.split('\n').filter(Boolean).slice(-1)[0]?.slice(0, 110)}
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>

        {!forgiven && (
          <div className="relative mt-9 flex w-full items-center justify-center gap-5">
            <motion.div
              animate={{ scale: yesScale }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
            >
              <Button
                accent={theme.palette.accent}
                accentInk={theme.palette.accentInk}
                onClick={yes}
                className="min-w-[120px]"
              >
                {t('s_sorryYes')}
              </Button>
            </motion.div>
            <motion.button
              type="button"
              onClick={dodge}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') dodge();
              }}
              animate={{ x: noPos.x, y: noPos.y, scale: noScale, rotate: noPos.x * 0.04 }}
              transition={{ type: 'spring', stiffness: 330, damping: 15 }}
              className="min-h-[50px] min-w-[96px] rounded-full border bg-white/60 px-5 text-[15px] font-semibold"
              style={{ borderColor: p.accentSoft, color: p.inkSoft }}
            >
              {t('s_sorryNo')}
            </motion.button>
          </div>
        )}
      </div>
      <SurpriseFooter theme={theme} done={forgiven} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_sorryDone')}
      </SurpriseFooter>
    </Shell>
  );
}

/* ─────────────────────────── ANNIVERSARY ──────────────────────── */
export function AnniversarySurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [offsets, setOffsets] = useState([-84, 84]);
  const [merged, setMerged] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const p = theme.palette;

  const merge = useCallback(() => {
    setOffsets([0, 0]);
    if (merged) return;
    setMerged(true);
    const r = sceneRef.current?.getBoundingClientRect();
    if (r) burst(r.left + r.width / 2, r.top + r.height / 2, 32);
    void celebrate('anniversary', true);
  }, [merged, burst]);

  const check = (next: number[]) => {
    if (Math.abs(next[0]) < 18 && Math.abs(next[1]) < 18) merge();
  };

  return (
    <Shell
      theme={theme}
      title={merged ? t('s_anniversaryDone') : t('s_anniversaryTitle')}
      sub={merged ? undefined : t('s_anniversarySub')}
      wide
    >
      <div ref={sceneRef} className="relative flex h-[250px] flex-col items-center justify-center">
        <div
          className="pointer-events-none absolute h-44 w-64 rounded-full blur-3xl"
          style={{ background: `${p.glow}44` }}
        />
        <div className="relative flex h-[130px] w-[280px] items-center justify-center">
          {[0, 1].map((i) => (
            <motion.div
              key={i}
              drag={merged ? false : 'x'}
              dragConstraints={{ left: -96, right: 96 }}
              dragElastic={0.08}
              onDrag={(_e, info) => {
                setOffsets((prev) => {
                  const next = [...prev] as [number, number];
                  next[i] = Math.max(-96, Math.min(96, info.offset.x));
                  return next;
                });
              }}
              onDragEnd={(_e, info) => {
                const next = [...offsets] as number[];
                next[i] = Math.max(-96, Math.min(96, info.offset.x));
                setOffsets(next);
                check(next);
              }}
              animate={{ x: offsets[i] }}
              transition={{ type: 'spring', stiffness: 240, damping: 18 }}
              whileDrag={{ scale: 1.08 }}
              className="absolute cursor-grab touch-none active:cursor-grabbing"
              style={{ zIndex: 10 + i }}
            >
              <div
                className="relative h-[92px] w-[92px] rounded-full border-[5px]"
                style={{
                  borderColor: i === 0 ? '#d9a07f' : '#c98c74',
                  boxShadow: `0 6px 20px rgba(120,70,50,0.22), inset 0 0 0 2px rgba(255,250,240,0.6), 0 0 28px ${p.glow}55`,
                  background: 'radial-gradient(circle at 35% 30%, rgba(255,255,255,0.55), transparent 60%)',
                }}
              >
                <span
                  className="absolute -top-1 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px]"
                  style={{ background: '#fff1cf', boxShadow: '0 0 8px #ffe9b8' }}
                />
              </div>
            </motion.div>
          ))}
        </div>
        {!merged && (
          <button
            type="button"
            onClick={merge}
            className="mt-2 min-h-[40px] rounded-full px-4 text-xs font-semibold"
            style={{ background: `${p.accentSoft}88`, color: p.ink }}
          >
            {t('s_continue')} ✦
          </button>
        )}
        {merged && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-2 flex gap-1"
          >
            {['✦', '✧', '✦', '✧', '✦'].map((s, i) => (
              <motion.span
                key={i}
                animate={{ y: [0, -6, 0], opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 1.6 + i * 0.2, repeat: Infinity, delay: i * 0.15 }}
                className="text-sm"
                style={{ color: p.accent }}
              >
                {s}
              </motion.span>
            ))}
          </motion.div>
        )}
      </div>
      <SurpriseFooter theme={theme} done={merged} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_anniversaryDone')}
      </SurpriseFooter>
    </Shell>
  );
}

/* ─────────────────────────── THANK YOU ───────────────────────── */
const FLOWER_EMOJI = ['🌸', '🌼', '🌷', '🌻', '💐', '🌺'];

export function ThankYouSurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [flowers, setFlowers] = useState<{ id: number; x: number; y: number; emoji: string }[]>([]);
  const nextId = useRef(0);
  const done = flowers.length >= 5;
  const p = theme.palette;

  const add = (e: React.MouseEvent) => {
    if (done) return;
    const id = ++nextId.current;
    setFlowers((f) => [
      ...f,
      {
        id,
        x: randomBetween(20, 80),
        y: randomBetween(18, 62),
        emoji: FLOWER_EMOJI[id % FLOWER_EMOJI.length],
      },
    ]);
    burst(e.clientX, e.clientY, 10);
    if (flowers.length + 1 === 5) void celebrate('thankyou');
  };

  return (
    <Shell
      theme={theme}
      title={done ? t('s_thankyouDone') : t('s_thankyouTitle')}
      sub={done ? undefined : t('s_thankyouSub')}
      wide
    >
      <button
        type="button"
        onClick={add}
        aria-label={t('s_thankyouSub')}
        className="relative block h-[240px] w-full touch-manipulation overflow-hidden rounded-2xl"
        style={{ background: `radial-gradient(ellipse at 50% 100%, ${p.accentSoft}66, transparent 70%)` }}
      >
        <span className="absolute left-1/2 top-4 -translate-x-1/2 text-[11px] font-semibold uppercase tracking-[0.2em] opacity-50">
          {t('s_flowers', { n: flowers.length })}
        </span>
        {/* vase */}
        <div className="absolute bottom-5 left-1/2 h-[86px] w-[76px] -translate-x-1/2">
          <div
            className="absolute bottom-0 h-[60px] w-full rounded-b-[22px] rounded-t-[8px]"
            style={{
              background: `linear-gradient(160deg, ${p.accentSoft}, ${p.accent}aa)`,
              boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.5)',
              clipPath: 'polygon(8% 0, 92% 0, 78% 100%, 22% 100%)',
            }}
          />
          <div
            className="absolute bottom-[56px] left-1/2 h-1 w-[88px] -translate-x-1/2 rounded-full"
            style={{ background: p.accentSoft }}
          />
        </div>
        {flowers.map((f, i) => (
          <motion.span
            key={f.id}
            initial={{ opacity: 0, scale: 0.2, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 13 }}
            className="absolute text-[38px] leading-none"
            style={{
              left: `${f.x}%`,
              top: `${f.y}%`,
              rotate: `${(i % 2 ? 1 : -1) * (8 + i * 3)}deg`,
              filter: 'drop-shadow(0 4px 6px rgba(80,50,20,0.15))',
            }}
          >
            {f.emoji}
          </motion.span>
        ))}
        {flowers.length < 5 && (
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-white/70 px-3 py-1 text-[10px] font-semibold opacity-70">
            + {t('s_thankyouSub')}
          </span>
        )}
      </button>
      <SurpriseFooter theme={theme} done={done} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_thankyouDone')}
      </SurpriseFooter>
    </Shell>
  );
}

/* ─────────────────────────── MISS YOU ────────────────────────── */
export function MissYouSurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [wishes, setWishes] = useState(0);
  const [shooting, setShooting] = useState<{ id: number; top: number }[]>([]);
  const moonRef = useRef<HTMLButtonElement>(null);
  const nextId = useRef(0);
  const done = wishes >= 3;
  const p = theme.palette;

  const sendWish = () => {
    if (done) return;
    const r = moonRef.current?.getBoundingClientRect();
    if (r) burst(r.left + r.width / 2, r.top + r.height / 2, 14);
    const id = ++nextId.current;
    setShooting((s) => [...s.slice(-2), { id, top: randomBetween(12, 48) }]);
    window.setTimeout(() => setShooting((s) => s.filter((x) => x.id !== id)), 1200);
    setWishes((w) => {
      const n = w + 1;
      if (n === 3) void celebrate('missyou');
      return n;
    });
  };

  return (
    <Shell
      theme={theme}
      title={done ? t('s_missyouDone') : t('s_missyouTitle')}
      sub={done ? undefined : t('s_missyouSub')}
      wide
    >
      <div
        className="relative h-[250px] overflow-hidden rounded-2xl"
        style={{ background: 'radial-gradient(ellipse at 50% 30%, #22325f 0%, #0d1530 75%)' }}
      >
        {/* little stars */}
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className="decor-twinkle absolute rounded-full bg-white"
            style={{
              left: `${(i * 37) % 96}%`,
              top: `${(i * 23) % 88}%`,
              width: 2 + (i % 3),
              height: 2 + (i % 3),
              animationDelay: `${i * 0.31}s`,
              animationDuration: `${2.6 + (i % 4)}s`,
            }}
          />
        ))}
        {shooting.map((s) => (
          <motion.span
            key={s.id}
            initial={{ x: 190, y: 20, opacity: 1, rotate: -24 }}
            animate={{ x: -120, y: 130, opacity: 0, rotate: -24 }}
            transition={{ duration: 1.05, ease: 'easeIn' }}
            className="absolute right-0 h-[2px] w-[86px] rounded-full"
            style={{
              top: `${s.top}%`,
              background: 'linear-gradient(to left, #fff, transparent)',
              boxShadow: '0 0 8px rgba(255,255,255,0.8)',
            }}
          />
        ))}
        <button
          ref={moonRef}
          type="button"
          onClick={sendWish}
          aria-label={t('s_tapMoon')}
          className="absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full p-4 transition active:scale-95"
        >
          <motion.div
            animate={{
              y: [0, -6, 0],
              boxShadow: [
                '0 0 46px 10px rgba(255,224,150,0.2)',
                '0 0 70px 18px rgba(255,224,150,0.4)',
                '0 0 46px 10px rgba(255,224,150,0.2)',
              ],
            }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            className="relative h-24 w-24 overflow-hidden rounded-full"
            style={{
              background: 'radial-gradient(circle at 36% 32%, #fffbe8, #ffe9ae 58%, #e5bd72 100%)',
            }}
          >
            <div
              className="absolute h-24 w-24 rounded-full"
              style={{ background: '#0e1836', transform: 'translate(18px, -6px)', opacity: 0.94 }}
            />
          </motion.div>
        </button>
        <div className="absolute inset-x-0 bottom-4 flex flex-col items-center gap-1.5">
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                animate={i < wishes ? { scale: [0.4, 1.4, 1], rotate: 45 } : { scale: 0.8, rotate: 45 }}
                transition={{ type: 'spring', stiffness: 300, damping: 12 }}
                className="h-2 w-2 rounded-[1px]"
                style={{
                  background: i < wishes ? '#ffe7a8' : 'rgba(255,255,255,0.25)',
                  boxShadow: i < wishes ? '0 0 8px #ffe7a8' : undefined,
                }}
              />
            ))}
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/55">
            {done ? t('s_wishSent') : t('s_tapMoon')} · {wishes}/3
          </p>
        </div>
      </div>
      <SurpriseFooter theme={theme} done={done} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_missyouDone')}
      </SurpriseFooter>
    </Shell>
  );
}

/* ─────────────────────────── CONGRATS ────────────────────────── */
export function CongratsSurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [taps, setTaps] = useState(0);
  const done = taps >= 2;
  const p = theme.palette;
  const controls = useAnimationControls();
  const trophyRef = useRef<HTMLButtonElement>(null);

  const tap = async () => {
    const r = trophyRef.current?.getBoundingClientRect();
    if (r) burst(r.left + r.width / 2, r.top + r.height * 0.4, 26);
    const { fireworks } = await import('@/lib/celebrate');
    void fireworks(['#ffcf4d', '#ff9f1c', '#ffffff', '#ef476f']);
    setTaps((n) => Math.min(3, n + 1));
    void controls.start({ rotate: [0, -4, 4, 0], scale: [1, 1.05, 1] }, { duration: 0.5, ease: 'easeOut' });
  };

  return (
    <Shell
      theme={theme}
      title={done ? t('s_congratsTitle') : t('s_congratsTitle')}
      sub={done ? t('s_congratsDone') : t('s_congratsSub')}
      wide
    >
      <div className="relative flex h-[240px] flex-col items-center justify-center">
        <div
          className="pointer-events-none absolute h-40 w-52 rounded-full blur-3xl"
          style={{ background: `${p.glow}55` }}
        />
        <motion.button
          ref={trophyRef}
          type="button"
          onClick={tap}
          aria-label={t('s_tapTrophy')}
          animate={controls}
          whileTap={{ scale: 0.94 }}
          className="relative z-10 touch-manipulation"
        >
          <motion.div
            initial={{ scale: 0.3, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.1 }}
          >
            <svg width="156" height="176" viewBox="0 0 160 180" aria-hidden="true">
              <defs>
                <linearGradient id="trophy-gold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fff0b8" />
                  <stop offset="35%" stopColor="#ffd35c" />
                  <stop offset="70%" stopColor="#e09a22" />
                  <stop offset="100%" stopColor="#b9741a" />
                </linearGradient>
              </defs>
              <path
                d="M46 24 H114 V58 C114 84 96 100 80 100 C64 100 46 84 46 58 Z"
                fill="url(#trophy-gold)"
                stroke="#a86a12"
                strokeWidth="2"
              />
              <path
                d="M46 30 H28 C22 30 20 36 20 44 C20 62 32 74 50 76"
                fill="none"
                stroke="url(#trophy-gold)"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M114 30 H132 C138 30 140 36 140 44 C140 62 128 74 110 76"
                fill="none"
                stroke="url(#trophy-gold)"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <rect x="72" y="98" width="16" height="26" rx="4" fill="#e8b23f" />
              <path
                d="M52 142 H108 L100 124 H60 Z"
                fill="url(#trophy-gold)"
                stroke="#a86a12"
                strokeWidth="2"
              />
              <rect
                x="44"
                y="142"
                width="72"
                height="16"
                rx="5"
                fill="#d99a24"
                stroke="#a86a12"
                strokeWidth="2"
              />
              <path
                d="M80 42 l5.5 11.5 12.5 1.8 -9 8.9 2.1 12.5 -11.1 -5.9 -11.1 5.9 2.1 -12.5 -9 -8.9 12.5 -1.8z"
                fill="#fff8dc"
                opacity="0.9"
              />
              <path d="M54 30 Q80 48 106 30" fill="none" stroke="#fff3c4" strokeWidth="3" opacity="0.6" />
            </svg>
            <span
              className="pointer-events-none absolute inset-0 rounded-[40%]"
              style={{
                background:
                  'linear-gradient(115deg, transparent 40%, rgba(255,255,255,0.85) 50%, transparent 60%)',
                backgroundSize: '240% 100%',
                animation: 'de-sheen 3.6s ease-in-out infinite',
                mixBlendMode: 'screen',
              }}
            />
          </motion.div>
        </motion.button>
        <div className="mt-2 flex gap-2">
          {['⭐', '🏅', '✨'].map((s, i) => (
            <motion.span
              key={i}
              animate={{ y: [0, -5, 0], rotate: [-6, 6, -6] }}
              transition={{ duration: 2 + i * 0.4, repeat: Infinity, delay: i * 0.2 }}
              className="text-lg"
            >
              {s}
            </motion.span>
          ))}
        </div>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] opacity-55">
          {done ? t('s_congratsDone') : t('s_tapTrophy')}
        </p>
      </div>
      <SurpriseFooter theme={theme} done={done} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_congratsTitle')}, {envelope.to}!
      </SurpriseFooter>
    </Shell>
  );
}

/* ─────────────────────────── GET WELL ────────────────────────── */
export function GetWellSurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [popped, setPopped] = useState<number[]>([]);
  const [flowers, setFlowers] = useState<{ id: number; x: number }[]>([]);
  const bubbles = [
    { x: 14, y: 18, size: 42 },
    { x: 72, y: 12, size: 34 },
    { x: 40, y: 44, size: 48 },
    { x: 82, y: 52, size: 30 },
    { x: 16, y: 58, size: 36 },
  ];
  const done = popped.length >= bubbles.length;
  const p = theme.palette;

  const pop = (i: number, e: React.MouseEvent) => {
    if (popped.includes(i)) return;
    setPopped((arr) => [...arr, i]);
    setFlowers((f) => [...f, { id: i, x: bubbles[i].x }]);
    burst(e.clientX, e.clientY, 12);
    if (popped.length + 1 === bubbles.length) void celebrate('getwell');
  };

  return (
    <Shell
      theme={theme}
      title={done ? t('s_getwellDone') : t('s_getwellTitle')}
      sub={done ? undefined : t('s_getwellSub')}
      wide
    >
      <div
        className="relative h-[270px] overflow-hidden rounded-2xl"
        style={{ background: `linear-gradient(180deg, ${p.accentSoft}55, #fffbe6)` }}
      >
        {/* sun */}
        <div
          className="absolute -right-6 -top-6 h-24 w-24 rounded-full"
          style={{
            background: 'radial-gradient(circle, #fff4bc, #ffd76e)',
            boxShadow: '0 0 50px 20px rgba(255,214,110,0.4)',
          }}
        />
        <motion.div
          className="absolute left-1/2 top-4 -translate-x-1/2 text-[64px] leading-none"
          animate={{ y: [0, -7, 0], rotate: [-3, 3, -3] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ filter: 'drop-shadow(0 8px 14px rgba(60,90,40,0.18))' }}
        >
          ❤️‍🩹
        </motion.div>
        {bubbles.map((b, i) =>
          popped.includes(i) ? null : (
            <motion.button
              key={i}
              type="button"
              onClick={(e) => pop(i, e)}
              aria-label={t('s_popBubble')}
              animate={{ y: [0, -8, 0], x: [0, 4, 0] }}
              transition={{ duration: 3 + i * 0.4, repeat: Infinity, ease: 'easeInOut' }}
              whileTap={{ scale: 0.6, opacity: 0 }}
              className="absolute grid place-items-center rounded-full"
              style={{
                left: `${b.x}%`,
                top: `${b.y}%`,
                width: b.size,
                height: b.size,
                background:
                  'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.95), rgba(190,225,170,0.35) 45%, rgba(140,200,150,0.18) 70%, transparent 72%)',
                border: '1px solid rgba(140,190,140,0.45)',
                boxShadow: 'inset 0 0 12px rgba(255,255,255,0.6)',
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full bg-white/80"
                style={{ transform: 'translate(-6px,-6px)' }}
              />
            </motion.button>
          ),
        )}
        {/* garden */}
        <div className="absolute inset-x-0 bottom-0 h-16">
          <div
            className="absolute inset-x-0 bottom-0 h-8 rounded-t-[40%]"
            style={{ background: 'linear-gradient(180deg, #a7d48c, #7ba85f)' }}
          />
          {flowers.map((f, i) => (
            <motion.div
              key={f.id}
              initial={{ scale: 0, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 12 }}
              className="absolute bottom-4 flex flex-col items-center text-lg"
              style={{ left: `${Math.max(4, Math.min(88, f.x - 4))}%` }}
            >
              <span>{i % 2 ? '🌷' : '🌼'}</span>
              <span className="h-3 w-[1.5px] bg-[#5d8a48]" />
            </motion.div>
          ))}
        </div>
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-white/60 px-3 py-0.5 text-[10px] font-semibold opacity-70">
          {popped.length}/{bubbles.length} · {t('s_popBubble')}
        </div>
      </div>
      <SurpriseFooter theme={theme} done={done} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_getwellDone')}
      </SurpriseFooter>
    </Shell>
  );
}

/* ───────────────────────────── CHRISTMAS ───────────────────────────── */
export function ChristmasSurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [lit, setLit] = useState<number[]>([]);
  const baubles = [
    { x: 50, y: 20, color: '#ffd98a' },
    { x: 36, y: 34, color: '#ff9d7a' },
    { x: 64, y: 34, color: '#9fe8c0' },
    { x: 44, y: 50, color: '#ffe9b8' },
    { x: 60, y: 58, color: '#ffb3c1' },
    { x: 50, y: 44, color: '#cfd8ff' },
  ];
  const done = lit.length >= baubles.length;
  const p = theme.palette;

  const light = (i: number, e: React.MouseEvent) => {
    if (lit.includes(i)) return;
    const next = [...lit, i];
    setLit(next);
    burst(e.clientX, e.clientY, 10);
    if (next.length === baubles.length) void celebrate('christmas');
  };

  return (
    <Shell
      theme={theme}
      title={done ? t('s_xmasDone') : t('s_xmasTitle')}
      sub={done ? undefined : t('s_xmasSub')}
      wide
    >
      <div
        className="relative mx-auto h-[300px] w-full max-w-[300px] overflow-hidden rounded-2xl"
        style={{ background: `linear-gradient(180deg, ${p.accentSoft}, #0a241c)` }}
      >
        <div className="absolute left-1/2 top-3 -translate-x-1/2 text-[30px] opacity-90">⭐</div>
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="absolute left-1/2 -translate-x-1/2"
            style={{
              top: 34 + row * 58,
              width: 0,
              height: 0,
              borderLeft: `${96 - row * 22}px solid transparent`,
              borderRight: `${96 - row * 22}px solid transparent`,
              borderTop: `${98 - row * 18}px solid ${['#1f6a4f', '#1a5a43', '#154a37'][row]}`,
              filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.3))',
            }}
          />
        ))}
        <div className="absolute bottom-0 left-1/2 h-10 w-6 -translate-x-1/2 rounded-sm bg-[#4a3320]" />
        {baubles.map((b, i) => {
          const isLit = lit.includes(i);
          return (
            <motion.button
              key={i}
              type="button"
              onClick={(e) => light(i, e)}
              aria-label={t('s_lightBauble')}
              whileTap={{ scale: 0.85 }}
              className="absolute grid place-items-center rounded-full"
              style={{
                left: `${b.x}%`,
                top: `${b.y}%`,
                width: 22,
                height: 22,
                transform: 'translate(-50%, -50%)',
                background: isLit
                  ? `radial-gradient(circle at 34% 30%, #fffdf4, ${b.color} 60%)`
                  : 'rgba(255,255,255,0.12)',
                border: `1.5px solid ${isLit ? b.color : 'rgba(255,255,255,0.35)'}`,
                boxShadow: isLit ? `0 0 16px 4px ${b.color}99` : 'none',
              }}
            >
              {isLit && <span className="h-1.5 w-1.5 rounded-full bg-white/90" />}
            </motion.button>
          );
        })}
        <div className="absolute inset-x-0 bottom-2 text-center text-[11px] font-semibold text-white/70">
          {lit.length}/{baubles.length}
        </div>
      </div>
      <SurpriseFooter theme={theme} done={done} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_xmasDone')}
      </SurpriseFooter>
    </Shell>
  );
}

/* ───────────────────────────── RAMADAN ───────────────────────────── */
export function RamadanSurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [lit, setLit] = useState<number[]>([]);
  const lamps = [
    { x: 22, y: 26, size: 74 },
    { x: 50, y: 16, size: 90 },
    { x: 78, y: 28, size: 70 },
  ];
  const done = lit.length >= lamps.length;
  const p = theme.palette;

  const light = (i: number, e: React.MouseEvent) => {
    if (lit.includes(i)) return;
    const next = [...lit, i];
    setLit(next);
    burst(e.clientX, e.clientY, 12);
    if (next.length === lamps.length) void celebrate('ramadan');
  };

  return (
    <Shell
      theme={theme}
      title={done ? t('s_ramadanDone') : t('s_ramadanTitle')}
      sub={done ? undefined : t('s_ramadanSub')}
      wide
    >
      <div
        className="relative h-[280px] overflow-hidden rounded-2xl"
        style={{ background: `linear-gradient(180deg, #0a1230, ${p.accentSoft})` }}
      >
        <div className="absolute right-6 top-5 text-[46px] leading-none opacity-95">🌙</div>
        {lamps.map((l, i) => {
          const isLit = lit.includes(i);
          return (
            <motion.button
              key={i}
              type="button"
              onClick={(e) => light(i, e)}
              aria-label={t('s_lightLantern')}
              whileTap={{ scale: 0.9 }}
              animate={isLit ? { y: [0, -5, 0] } : { y: [0, 2, 0] }}
              transition={{ duration: isLit ? 3 : 5, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute"
              style={{ left: `${l.x}%`, top: `${l.y}%`, transform: 'translateX(-50%)' }}
            >
              <div
                style={{
                  width: l.size,
                  height: l.size * 1.35,
                  borderRadius: '42% 42% 46% 46% / 30% 30% 60% 60%',
                  background: isLit
                    ? 'radial-gradient(circle at 50% 44%, #fff6d5, #f0cf80 58%, #c9a44c 100%)'
                    : 'rgba(255,255,255,0.1)',
                  border: `1.5px solid ${isLit ? '#f3d590' : 'rgba(255,255,255,0.3)'}`,
                  boxShadow: isLit ? '0 0 26px 8px rgba(255,222,150,0.5)' : 'none',
                  transition: 'background 0.5s ease, box-shadow 0.5s ease',
                }}
              />
              <div
                className="mx-auto w-px"
                style={{ height: 22, background: isLit ? '#f3d590' : 'rgba(255,255,255,0.25)' }}
              />
            </motion.button>
          );
        })}
        <div className="absolute inset-x-0 bottom-2 text-center text-[11px] font-semibold text-white/70">
          {lit.length}/{lamps.length} · {t('s_lightLantern')}
        </div>
      </div>
      <SurpriseFooter theme={theme} done={done} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_ramadanDone')}
      </SurpriseFooter>
    </Shell>
  );
}

/* ───────────────────────────── SHAB-E-BARAT ───────────────────────────── */
export function ShabebaratSurprise({ theme, envelope, burst, onContinue }: SurpriseProps) {
  const { t } = useI18n();
  const [lit, setLit] = useState<number[]>([]);
  const candleCount = 5;
  const done = lit.length >= candleCount;
  const p = theme.palette;

  const light = (i: number, e: React.MouseEvent) => {
    if (lit.includes(i)) return;
    const next = [...lit, i];
    setLit(next);
    burst(e.clientX, e.clientY, 10);
    if (next.length === candleCount) void celebrate('shabebarat');
  };

  return (
    <Shell
      theme={theme}
      title={done ? t('s_baratDone') : t('s_baratTitle')}
      sub={done ? undefined : t('s_baratSub')}
      wide
    >
      <div
        className="relative flex h-[250px] items-end justify-center gap-5 overflow-hidden rounded-2xl px-3 pb-6"
        style={{ background: `linear-gradient(180deg, #0a0f22, ${p.accentSoft})` }}
      >
        <div className="absolute left-1/2 top-3 -translate-x-1/2 text-[34px] opacity-80">🌙</div>
        {Array.from({ length: candleCount }).map((_, i) => {
          const isLit = lit.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={(e) => light(i, e)}
              aria-label={t('s_lightCandle')}
              className="relative flex flex-col items-center transition active:scale-95"
            >
              <div style={{ opacity: isLit ? 1 : 0.28, filter: isLit ? 'none' : 'grayscale(1)' }}>
                <Candle height={70 + ((i * 11) % 30)} color={p.glow} body={i % 2 ? '#efe2c4' : '#e7d7b6'} />
              </div>
              {!isLit && (
                <span className="absolute inset-0 grid place-items-center text-lg opacity-70">＋</span>
              )}
            </button>
          );
        })}
        <div className="absolute inset-x-0 bottom-1.5 text-center text-[11px] font-semibold text-white/65">
          {lit.length}/{candleCount} · {t('s_lightCandle')}
        </div>
      </div>
      <SurpriseFooter theme={theme} done={done} onContinue={onContinue} closing={`— ${envelope.from}`}>
        {t('s_baratDone')}
      </SurpriseFooter>
    </Shell>
  );
}

export function Surprise(props: SurpriseProps) {
  switch (props.theme.surprise) {
    case 'love':
      return <LoveSurprise {...props} />;
    case 'birthday':
      return <BirthdaySurprise {...props} />;
    case 'eid':
      return <EidSurprise {...props} />;
    case 'sorry':
      return <SorrySurprise {...props} />;
    case 'anniversary':
      return <AnniversarySurprise {...props} />;
    case 'thankyou':
      return <ThankYouSurprise {...props} />;
    case 'missyou':
      return <MissYouSurprise {...props} />;
    case 'congrats':
      return <CongratsSurprise {...props} />;
    case 'getwell':
      return <GetWellSurprise {...props} />;
    case 'christmas':
      return <ChristmasSurprise {...props} />;
    case 'ramadan':
      return <RamadanSurprise {...props} />;
    case 'shabebarat':
      return <ShabebaratSurprise {...props} />;
    default:
      return <LoveSurprise {...props} />;
  }
}
