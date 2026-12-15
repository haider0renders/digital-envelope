import { lazy, useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { HUB_TILES } from '@/lib/hubTiles';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const Shayari = lazy(() => import('@/exp/Shayari'));
const Eidi = lazy(() => import('@/exp/Eidi'));
const Wedding = lazy(() => import('@/exp/Wedding'));
const Shukriya = lazy(() => import('@/exp/Shukriya'));
const Santa = lazy(() => import('@/exp/Santa'));
const Toys = lazy(() => import('@/exp/Toys'));
const ChatRecap = lazy(() => import('@/exp/ChatRecap'));
const Capsule = lazy(() => import('@/exp/Capsule'));
const Quiz = lazy(() => import('@/exp/Quiz'));
const Decision = lazy(() => import('@/exp/Decision'));

interface SampleLink {
  key: string;
  kind: string;
  url: string;
  hostUrl: string | null;
}

const SAMPLE_LABELS: Record<string, { en: string; ur: string }> = {
  shayari: { en: 'Shayari reveal', ur: 'شاعری کا انکشاف' },
  eidi: { en: 'Eidi box', ur: 'عیدی کا ڈبہ' },
  'eidi-scratch': { en: 'Eidi scratch card', ur: 'عیدی اسکریچ کارڈ' },
  wedding: { en: 'Wedding invitation', ur: 'شادی کا دعوت نامہ' },
  shukriya: { en: 'Sealed Shukriya wall', ur: 'بند شکریہ دیوار' },
  'shukriya-open': { en: 'Open Shukriya wall', ur: 'کھلی شکریہ دیوار' },
  santa: { en: 'Secret Santa draw', ur: 'خفیہ سانتا قرعہ' },
  quiz: { en: 'Friendship quiz', ur: 'دوستی کوئز' },
  decision: { en: 'Open poll', ur: 'کھلا پول' },
  capsule: { en: 'Sealed Time Capsule', ur: 'بند ٹائم کیپسول' },
};

function Hub() {
  const { t, lang } = useI18n();
  const [samples, setSamples] = useState<SampleLink[]>([]);

  useEffect(() => {
    let alive = true;
    fetch('/api/x/samples', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : { samples: [] }))
      .then((body: { samples?: SampleLink[] }) => {
        if (alive) setSamples(Array.isArray(body.samples) ? body.samples : []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[#faf6f0] text-[#3c2533]">
      <div className="pointer-events-none absolute -left-[20%] top-[-8%] h-[42vh] w-[72vw] rounded-full bg-[#ffd9e3] opacity-60 blur-3xl" />
      <div className="pointer-events-none absolute -right-[14%] top-[38%] h-[38vh] w-[60vw] rounded-full bg-[#d9e8ff] opacity-60 blur-3xl" />

      <div className="relative z-10 mx-auto w-full max-w-lg px-4 pb-16 pt-4 sm:px-5">
        <header className="flex items-center justify-between gap-2">
          <Link
            to="/"
            aria-label={t('backHome')}
            className="grid h-10 w-10 place-items-center rounded-full border border-[#5b2c45]/12 bg-white/55 backdrop-blur active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] opacity-45">
            {t('appName')} · /x
          </span>
          <Link
            to="/create"
            className="rounded-full border border-[#5b2c45]/12 bg-white/55 px-3 py-1.5 text-[10px] font-semibold backdrop-blur"
          >
            ✉️ {lang === 'ur' ? 'لفافہ' : 'Envelope'}
          </Link>
        </header>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-7 text-center"
        >
          <h1 className="font-serif-display text-[32px] font-semibold leading-tight">
            {lang === 'ur' ? 'دس چھوٹی چیزیں' : 'Ten little things'}
          </h1>
          <p className="mx-auto mt-2 max-w-[330px] text-[13px] leading-snug opacity-60">
            {lang === 'ur'
              ? 'ہر تجربہ الگ ہے، ایک ہی ٹیپ میں شیئر ہوتا ہے، اور اپنے آپ ختم ہو جاتا ہے۔'
              : 'Each one stands alone, shares in a single tap, and quietly expires on its own.'}
          </p>
        </motion.div>

        <div className="mt-6 grid grid-cols-2 gap-2.5">
          {HUB_TILES.map((tile, i) => (
            <motion.div
              key={tile.to}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.03 * i, type: 'spring', stiffness: 220, damping: 24 }}
            >
              <Link
                to={tile.to}
                className="group relative flex h-full min-h-[142px] flex-col justify-between overflow-hidden rounded-[24px] border border-white/60 p-4 shadow-soft transition active:scale-[0.98]"
                style={{ background: tile.bg, color: tile.ink }}
              >
                <span className="text-[30px] leading-none">{tile.emoji}</span>
                <div>
                  <p className="mt-3 font-serif-display text-[15px] font-semibold leading-tight">
                    {lang === 'ur' ? tile.ur : tile.en}
                  </p>
                  <p className="mt-1 text-[10.5px] leading-snug opacity-65">
                    {lang === 'ur' ? tile.subUr : tile.subEn}
                  </p>
                </div>
                <span className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-white/25 blur-xl" />
              </Link>
            </motion.div>
          ))}
        </div>

        {samples.length > 0 && (
          <div className="mt-6 rounded-[24px] border border-white/70 bg-white/55 p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-45">
              {lang === 'ur' ? 'تیار نمونے' : 'Ready-made samples'}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {samples.map((s) => {
                const label = SAMPLE_LABELS[s.key] ?? SAMPLE_LABELS[s.kind];
                return (
                  <Link
                    key={s.key}
                    to={s.url}
                    className="rounded-full border border-[#5b2c45]/10 bg-white/85 px-3 py-1.5 text-[10.5px] font-semibold text-[#4b2337] active:scale-95"
                  >
                    {label ? (lang === 'ur' ? label.ur : label.en) : s.key}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[10px] opacity-40">
          <Sparkles className="h-3 w-3" />
          {t('x_tempNote')}
        </p>
      </div>
    </div>
  );
}

function ExpWrap({ label, children }: { label: string; children: React.ReactNode }) {
  return <ErrorBoundary label={label}>{children}</ErrorBoundary>;
}

export default function Experiences() {
  return (
    <Routes>
      <Route index element={<Hub />} />
      <Route
        path="shayari"
        element={
          <ExpWrap label="shayari">
            <Shayari />
          </ExpWrap>
        }
      />
      <Route
        path="shayari/:id"
        element={
          <ExpWrap label="shayari">
            <Shayari />
          </ExpWrap>
        }
      />
      <Route
        path="eidi"
        element={
          <ExpWrap label="eidi">
            <Eidi />
          </ExpWrap>
        }
      />
      <Route
        path="eidi/:id"
        element={
          <ExpWrap label="eidi">
            <Eidi />
          </ExpWrap>
        }
      />
      <Route
        path="wedding"
        element={
          <ExpWrap label="wedding">
            <Wedding />
          </ExpWrap>
        }
      />
      <Route
        path="wedding/:id"
        element={
          <ExpWrap label="wedding">
            <Wedding />
          </ExpWrap>
        }
      />
      <Route
        path="wedding/:id/host"
        element={
          <ExpWrap label="wedding">
            <Wedding />
          </ExpWrap>
        }
      />
      <Route
        path="shukriya"
        element={
          <ExpWrap label="shukriya">
            <Shukriya />
          </ExpWrap>
        }
      />
      <Route
        path="shukriya/:id"
        element={
          <ExpWrap label="shukriya">
            <Shukriya />
          </ExpWrap>
        }
      />
      <Route
        path="shukriya/:id/host"
        element={
          <ExpWrap label="shukriya">
            <Shukriya />
          </ExpWrap>
        }
      />
      <Route
        path="santa"
        element={
          <ExpWrap label="santa">
            <Santa />
          </ExpWrap>
        }
      />
      <Route
        path="santa/:id"
        element={
          <ExpWrap label="santa">
            <Santa />
          </ExpWrap>
        }
      />
      <Route
        path="santa/:id/host"
        element={
          <ExpWrap label="santa">
            <Santa />
          </ExpWrap>
        }
      />
      <Route
        path="santa/:id/p/:token"
        element={
          <ExpWrap label="santa">
            <Santa />
          </ExpWrap>
        }
      />
      <Route
        path="toys"
        element={
          <ExpWrap label="toys">
            <Toys />
          </ExpWrap>
        }
      />
      <Route
        path="chat"
        element={
          <ExpWrap label="chat">
            <ChatRecap />
          </ExpWrap>
        }
      />
      <Route
        path="capsule"
        element={
          <ExpWrap label="capsule">
            <Capsule />
          </ExpWrap>
        }
      />
      <Route
        path="capsule/:id"
        element={
          <ExpWrap label="capsule">
            <Capsule />
          </ExpWrap>
        }
      />
      <Route
        path="quiz"
        element={
          <ExpWrap label="quiz">
            <Quiz />
          </ExpWrap>
        }
      />
      <Route
        path="quiz/:id"
        element={
          <ExpWrap label="quiz">
            <Quiz />
          </ExpWrap>
        }
      />
      <Route
        path="quiz/:id/host"
        element={
          <ExpWrap label="quiz">
            <Quiz />
          </ExpWrap>
        }
      />
      <Route
        path="decision"
        element={
          <ExpWrap label="decision">
            <Decision />
          </ExpWrap>
        }
      />
      <Route
        path="decision/:id"
        element={
          <ExpWrap label="decision">
            <Decision />
          </ExpWrap>
        }
      />
      <Route
        path="decision/:id/host"
        element={
          <ExpWrap label="decision">
            <Decision />
          </ExpWrap>
        }
      />
      <Route path="*" element={<Hub />} />
    </Routes>
  );
}
