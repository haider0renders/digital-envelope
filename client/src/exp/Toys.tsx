import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Sparkles } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { ExpShell, ExpCard, Field, inputClass } from '@/components/ExpLayout';

const TOYS_KEY = 'de-toys-v1';

interface ToyState {
  chai: number;
  chaiDay: string;
  occasion: string;
  occasionDate: string;
  wheel: string[];
  wheelResult: string;
}

const today = () => new Date().toISOString().slice(0, 10);

const DEFAULT_TOYS: ToyState = {
  chai: 0,
  chaiDay: today(),
  occasion: '',
  occasionDate: '',
  wheel: ['Rs 500', 'Rs 1,000', 'A hug', 'Chai on me', 'Rs 2,000', 'Better luck next time'],
  wheelResult: '',
};

function loadToys(): ToyState {
  try {
    const raw = localStorage.getItem(TOYS_KEY);
    if (!raw) return DEFAULT_TOYS;
    const parsed = { ...DEFAULT_TOYS, ...(JSON.parse(raw) as Partial<ToyState>) };
    if (parsed.chaiDay !== today()) return { ...parsed, chai: 0, chaiDay: today() };
    return parsed;
  } catch {
    return DEFAULT_TOYS;
  }
}

function saveToys(state: ToyState) {
  try {
    localStorage.setItem(TOYS_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked */
  }
}

export default function Toys() {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [toys, setToys] = useState<ToyState>(loadToys);

  useEffect(() => saveToys(toys), [toys]);

  return (
    <ExpShell
      title={L('Mini Toys', 'چھوٹے کھلونے')}
      subtitle={L(
        'Four tiny things with no purpose except making a day lighter.',
        'چار چھوٹی چیزیں، بغیر کسی مقصد کے سوائے دن ہلکا کرنے کے۔',
      )}
      emoji="🧸"
      accent="#7b5cd6"
    >
      <div className="space-y-3">
        <ChaiCard toys={toys} setToys={setToys} L={L} />
        <OccasionCard toys={toys} setToys={setToys} L={L} />
        <WheelCard toys={toys} setToys={setToys} L={L} />
        <DilMeter L={L} />
      </div>
    </ExpShell>
  );
}

function ChaiCard({
  toys,
  setToys,
  L,
}: {
  toys: ToyState;
  setToys: (fn: (t: ToyState) => ToyState) => void;
  L: (en: string, ur: string) => string;
}) {
  const cups = Math.min(toys.chai, 8);
  return (
    <ExpCard>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-serif-display text-[18px] font-semibold text-[#3f2d5c]">
            ☕ {L('Chai counter', 'چائے کا کاؤنٹر')}
          </p>
          <p className="mt-0.5 text-[11px] opacity-60">
            {L('Today’s cups. Resets at midnight.', 'آج کے کپ۔ آدھی رات کو صفر ہو جائے گا۔')}
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => setToys((t) => ({ ...t, chai: t.chai + 1, chaiDay: today() }))}
          aria-label={L('Add a cup', 'ایک کپ شامل کریں')}
          className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#7b5cd6]/12 text-[30px]"
        >
          ☕
        </motion.button>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <p className="text-[30px] font-semibold tabular-nums text-[#3f2d5c]">
          {toys.chai}
          <span className="ml-1 text-[11px] font-medium opacity-50">{L('cups', 'کپ')}</span>
        </p>
        <button
          type="button"
          onClick={() => setToys((t) => ({ ...t, chai: 0 }))}
          className="inline-flex items-center gap-1 rounded-full border border-[#7b5cd6]/25 px-3 py-1.5 text-[10px] font-semibold text-[#5a44a8]"
        >
          <RotateCcw className="h-3 w-3" /> {L('Reset', 'صفر کریں')}
        </button>
      </div>
      <div className="mt-2 flex gap-1">
        {Array.from({ length: 8 }).map((_, i) => (
          <span
            key={i}
            className={`h-2 flex-1 rounded-full ${i < cups ? 'bg-[#7b5cd6]' : 'bg-[#7b5cd6]/15'}`}
          />
        ))}
      </div>
      <p className="mt-2 text-[10px] opacity-50">
        {toys.chai >= 6
          ? L('That is a lot of chai. Respect.', 'یہ بہت زیادہ چائے ہے۔ واہ۔')
          : toys.chai >= 3
            ? L('A respectable, moderate day.', 'معقول اور متوازن دن۔')
            : L('Pace yourself — the kettle is patient.', 'آرام سے — کیتلی جلدی میں نہیں۔')}
      </p>
    </ExpCard>
  );
}

function OccasionCard({
  toys,
  setToys,
  L,
}: {
  toys: ToyState;
  setToys: (fn: (t: ToyState) => ToyState) => void;
  L: (en: string, ur: string) => string;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);
  const target = toys.occasionDate ? new Date(toys.occasionDate).getTime() : 0;
  const diff = target - now;
  const days = Math.max(0, Math.floor(diff / 86400000));
  const hours = Math.max(0, Math.floor((diff % 86400000) / 3600000));

  return (
    <ExpCard>
      <p className="font-serif-display text-[18px] font-semibold text-[#3f2d5c]">
        📅 {L('Occasion countdown', 'مناسب موقع کی گنتی')}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Field label={L('Occasion', 'موقع')}>
          <input
            className={inputClass}
            value={toys.occasion}
            onChange={(e) => setToys((t) => ({ ...t, occasion: e.target.value.slice(0, 40) }))}
            placeholder={L('Ammi’s birthday', 'امی کی سالگرہ')}
          />
        </Field>
        <Field label={L('Date', 'تاریخ')}>
          <input
            type="date"
            className={inputClass}
            value={toys.occasionDate}
            onChange={(e) => setToys((t) => ({ ...t, occasionDate: e.target.value }))}
          />
        </Field>
      </div>
      {target > 0 ? (
        <div className="mt-3 rounded-2xl bg-[#7b5cd6]/10 px-4 py-3 text-center text-[#3f2d5c]">
          {diff <= 0 ? (
            <p className="text-[14px] font-semibold">{L('Today is the day!', 'آج ہی دن ہے!')}</p>
          ) : (
            <>
              <p className="text-[11px] opacity-60">{toys.occasion || L('Counting down', 'گنتی جاری ہے')}</p>
              <p className="mt-1 text-[26px] font-semibold tabular-nums leading-none">
                {days}
                <span className="ml-1 text-[11px] font-medium opacity-55">{L('days', 'دن')}</span>
                <span className="mx-1 opacity-30">·</span>
                {hours}
                <span className="ml-1 text-[11px] font-medium opacity-55">{L('hrs', 'گھنٹے')}</span>
              </p>
            </>
          )}
        </div>
      ) : (
        <p className="mt-2 text-[10px] opacity-50">
          {L('Pick a date and it starts counting.', 'تاریخ منتخب کریں اور گنتی شروع۔')}
        </p>
      )}
    </ExpCard>
  );
}

function WheelCard({
  toys,
  setToys,
  L,
}: {
  toys: ToyState;
  setToys: (fn: (t: ToyState) => ToyState) => void;
  L: (en: string, ur: string) => string;
}) {
  const [spinning, setSpinning] = useState(false);
  const [angle, setAngle] = useState(0);
  const labels = useMemo(() => toys.wheel.filter((w) => w.trim().length > 0), [toys.wheel]);
  const [editing, setEditing] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const spin = () => {
    if (spinning || labels.length < 2) return;
    setSpinning(true);
    const index = Math.floor(Math.random() * labels.length);
    const segment = 360 / labels.length;
    const target = 360 * 5 + (360 - (index * segment + segment / 2));
    setAngle((a) => a + target);
    timer.current = window.setTimeout(() => {
      setToys((t) => ({ ...t, wheelResult: labels[index] ?? '' }));
      setSpinning(false);
    }, 3600);
  };

  return (
    <ExpCard>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-serif-display text-[18px] font-semibold text-[#3f2d5c]">
            🪙 {L('Eidi wheel', 'عیدی چکر')}
          </p>
          <p className="mt-0.5 text-[11px] opacity-60">
            {L('Spin to settle the argument.', 'جھگڑا ختم کرنے کے لیے گھمائیں۔')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="rounded-full border border-[#7b5cd6]/25 px-3 py-1.5 text-[10px] font-semibold text-[#5a44a8]"
        >
          {editing ? L('Done', 'ہو گیا') : L('Edit', 'ترمیم')}
        </button>
      </div>

      {editing ? (
        <div className="mt-3 space-y-2">
          {toys.wheel.map((w, i) => (
            <div key={i} className="flex gap-2">
              <input
                className={`${inputClass} !py-2`}
                value={w}
                onChange={(e) =>
                  setToys((t) => ({
                    ...t,
                    wheel: t.wheel.map((x, idx) => (idx === i ? e.target.value.slice(0, 40) : x)),
                  }))
                }
                placeholder={L('Option', 'آپشن')}
              />
              <button
                type="button"
                onClick={() => setToys((t) => ({ ...t, wheel: t.wheel.filter((_, idx) => idx !== i) }))}
                aria-label={L('Remove', 'ہٹائیں')}
                className="shrink-0 rounded-xl border border-[#7b5cd6]/25 px-3 text-[#5a44a8]"
              >
                ✕
              </button>
            </div>
          ))}
          {toys.wheel.length < 8 && (
            <button
              type="button"
              onClick={() => setToys((t) => ({ ...t, wheel: [...t.wheel, ''] }))}
              className="w-full rounded-xl border border-dashed border-[#7b5cd6]/35 py-2 text-[11px] font-semibold text-[#5a44a8]"
            >
              + {L('Add option', 'آپشن شامل کریں')}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="relative mx-auto mt-4 h-52 w-52">
            <motion.div
              animate={{ rotate: angle }}
              transition={{ duration: 3.4, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-full rounded-full border-4 border-white shadow-soft"
              style={{
                background: `conic-gradient(${labels
                  .map((_, i) => {
                    const seg = 360 / Math.max(1, labels.length);
                    const colors = ['#7b5cd6', '#c9506f', '#e0a83c', '#3f9c8f', '#6d8cd6'];
                    return `${colors[i % colors.length]} ${i * seg}deg ${(i + 1) * seg}deg`;
                  })
                  .join(', ')})`,
              }}
            >
              {labels.map((label, i) => {
                const seg = 360 / labels.length;
                return (
                  <span
                    key={i}
                    className="absolute left-1/2 top-1/2 origin-top-left text-[9px] font-bold text-white"
                    style={{ transform: `rotate(${i * seg + seg / 2}deg) translate(6px, -14px)` }}
                  >
                    {label.length > 12 ? `${label.slice(0, 11)}…` : label}
                  </span>
                );
              })}
            </motion.div>
            <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1 text-[18px]">▼</div>
            <button
              type="button"
              onClick={spin}
              disabled={spinning}
              className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[10px] font-bold text-[#5a44a8] shadow-soft disabled:opacity-70"
            >
              {spinning ? '…' : L('SPIN', 'گھمائیں')}
            </button>
          </div>
          <AnimatePresence>
            {toys.wheelResult && !spinning && (
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 text-center text-[13px] font-semibold text-[#5a44a8]"
              >
                <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                {toys.wheelResult}
              </motion.p>
            )}
          </AnimatePresence>
        </>
      )}
    </ExpCard>
  );
}

function DilMeter({ L }: { L: (en: string, ur: string) => string }) {
  const [value, setValue] = useState(0);
  const [holding, setHolding] = useState(false);
  const [scored, setScored] = useState(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!holding) return;
    const step = () => {
      setValue((v) => {
        if (v >= 100) return 100;
        return Math.min(100, v + 1.1);
      });
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [holding]);

  const release = () => {
    setHolding(false);
    setScored(true);
  };

  const label =
    value >= 95
      ? L('Dil ka meter: absolute 100%. It is mutual.', 'دل کا میٹر: مکمل 100%۔ بات بنتی ہے۔')
      : value >= 70
        ? L('Very promising. Somebody is blushing.', 'بہت امید افزا۔ کوئی شرما رہا ہے۔')
        : value >= 40
          ? L('Warm, but taking it slow.', 'گرم، مگر آہستہ آہستہ۔')
          : value >= 12
            ? L('Friend zone with potential.', 'دوستی زون، مگر امکانات موجود۔')
            : L('Hold it and try again. Softer this time.', 'دبائے رکھیں اور دوبارہ کوشش کریں۔');

  return (
    <ExpCard>
      <p className="font-serif-display text-[18px] font-semibold text-[#3f2d5c]">
        💗 {L('Dil ka meter', 'دل کا میٹر')}
      </p>
      <p className="mt-0.5 text-[11px] opacity-60">
        {L('Press and hold. Let go for the verdict.', 'دبائے رکھیں۔ چھوڑیں اور فیصلہ دیکھیں۔')}
      </p>

      <div className="mt-4 flex items-center justify-center">
        <div className="relative grid h-28 w-28 place-items-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="44" fill="none" stroke="#7b5cd620" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="#c9506f"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 44}`}
              strokeDashoffset={`${2 * Math.PI * 44 * (1 - value / 100)}`}
              style={{ transition: 'stroke-dashoffset 0.1s linear' }}
            />
          </svg>
          <span className="text-[24px] font-semibold tabular-nums text-[#6d2f47]">{Math.round(value)}%</span>
        </div>
      </div>

      <button
        type="button"
        onPointerDown={() => {
          setValue(0);
          setScored(false);
          setHolding(true);
        }}
        onPointerUp={release}
        onPointerLeave={() => holding && release()}
        onPointerCancel={() => holding && release()}
        className="mt-3 w-full touch-none select-none rounded-full py-3 text-center text-[13px] font-semibold text-white active:scale-[0.99]"
        style={{ background: 'linear-gradient(135deg,#c9506f,#7b5cd6)' }}
      >
        {holding ? L('Hold on…', 'دبائے رکھیں…') : L('Press and hold', 'دبائے رکھیں')}
      </button>

      <AnimatePresence>
        {scored && !holding && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 text-center text-[12px] font-semibold text-[#6d2f47]"
          >
            {label}
          </motion.p>
        )}
      </AnimatePresence>
      <p className="mt-3 text-center text-[10px] opacity-40">
        {L('For entertainment only. Obviously.', 'صرف تفریح کے لیے۔ ظاہر ہے۔')}
      </p>
    </ExpCard>
  );
}
