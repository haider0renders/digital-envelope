import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Heart, PenLine, Send, Sparkles } from 'lucide-react';
import { THEMES, THEME_LIST, themeBackground } from '@/themes';
import { useI18n } from '@/lib/i18n';
import { getSamples, type SampleInfo } from '@/lib/api';
import { currentSeason } from '@config/seasons';
import { HUB_TILES } from '@/lib/hubTiles';
import { ParticleSystem } from '@/components/ParticleSystem';
import { TapFeedback } from '@/components/TapFeedback';
import { LanguageToggle } from '@/lib/i18n';
import { sound } from '@/lib/sound';

function HeroEnvelope({ onOpen }: { onOpen: () => void }) {
  const p = THEMES.love.palette;
  const { t } = useI18n();
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      aria-label={t('a11y_homeSample')}
      className="group relative mx-auto block w-[min(80vw,328px)] outline-none"
      animate={{ y: [0, -10, 0], rotate: [-0.6, 0.6, -0.6] }}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      whileTap={{ scale: 0.97 }}
    >
      <span
        className="absolute -left-6 top-8 text-2xl opacity-70"
        style={{ animation: 'de-breathe 4s ease-in-out infinite' }}
      >
        ♡
      </span>
      <span
        className="absolute -right-4 top-2 text-lg opacity-60"
        style={{ animation: 'de-breathe 5s ease-in-out infinite 1s' }}
      >
        ✧
      </span>
      <span
        className="absolute -right-7 bottom-10 text-2xl opacity-70"
        style={{ animation: 'de-breathe 4.6s ease-in-out infinite 0.5s' }}
      >
        ♥
      </span>

      <div className="relative aspect-[1.52/1] w-full" style={{ perspective: 900 }}>
        <div
          className="absolute inset-x-[6%] bottom-[-9%] h-[14%] rounded-[50%] blur-lg"
          style={{ background: 'rgba(90,35,55,0.25)' }}
        />
        <div
          className="absolute inset-0 rounded-[18px]"
          style={{ background: p.envelopeFold, boxShadow: '0 22px 50px -20px rgba(90,35,55,0.55)' }}
        />
        <div
          className="absolute left-[8%] top-[10%] h-[92%] w-[84%] rounded-xl px-5 py-4"
          style={{ background: p.paper, boxShadow: '0 8px 22px -10px rgba(80,40,50,0.35)' }}
        >
          <p className="text-[9px] uppercase tracking-[0.24em] text-[#8d6b60]">{t('home_heroTo')}</p>
          <p className="font-hand-caveat text-[34px] leading-tight text-[#5a3443]">{t('home_heroLine')}</p>
          <div className="mt-3 space-y-1.5 opacity-25">
            <div className="h-1 w-[75%] rounded bg-[#5a3443]" />
            <div className="h-1 w-[58%] rounded bg-[#5a3443]" />
            <div className="h-1 w-[66%] rounded bg-[#5a3443]" />
          </div>
        </div>
        <div
          className="absolute inset-0 z-10 rounded-[18px]"
          style={{
            clipPath: 'polygon(0 12%, 50% 48%, 100% 12%, 100% 100%, 0 100%)',
            background: `linear-gradient(160deg, ${p.envelope}, ${p.envelopeFold} 115%)`,
          }}
        />
        <div className="absolute inset-x-0 bottom-[12%] z-20 text-center" style={{ color: p.ink }}>
          <p className="font-hand-caveat text-[26px] leading-none">{t('home_heroFor')}</p>
          <p className="mt-1 text-[9px] uppercase tracking-[0.18em] opacity-55">{t('home_heroTap')}</p>
        </div>
        <div
          className="absolute left-0 top-0 z-20 h-[52%] w-full origin-top"
          style={{
            clipPath: 'polygon(0 0,100% 0,50% 100%)',
            background: `linear-gradient(180deg, ${p.envelopeFlap}, ${p.envelopeFold})`,
          }}
        />
        <motion.div
          className="absolute left-1/2 top-[43%] z-30 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-2xl"
          style={{
            background: `radial-gradient(circle at 35% 30%, #ff96b0, ${p.seal})`,
            boxShadow: `0 8px 18px rgba(120,30,60,0.35), 0 0 0 6px ${p.seal}22`,
          }}
          animate={{ scale: [1, 1.08, 1, 1.1, 1] }}
          transition={{ duration: 2, repeat: Infinity, times: [0, 0.12, 0.24, 0.34, 1] }}
        >
          ❤️
        </motion.div>
      </div>
    </motion.button>
  );
}

function SampleCard({ sample, index }: { sample?: SampleInfo; index: number }) {
  const theme = THEME_LIST[index];
  const p = theme.palette;
  const { t, lang } = useI18n();
  const name = lang === 'ur' ? theme.nameUr : theme.name;

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ delay: (index % 3) * 0.06, type: 'spring', stiffness: 240, damping: 22 }}
    >
      <Link
        to={sample ? `/e/${sample.id}` : '#'}
        aria-disabled={!sample}
        onClick={(e) => {
          if (!sample) e.preventDefault();
        }}
        className="group relative flex h-full min-h-[142px] flex-col justify-between overflow-hidden rounded-[26px] border border-white/40 p-4 shadow-soft transition-transform duration-300 hover:-translate-y-1 active:scale-[0.98]"
        style={{ background: themeBackground(theme), color: p.ink }}
      >
        <div
          className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full blur-2xl"
          style={{ background: p.glow, opacity: 0.35 }}
        />
        <div className="flex items-start justify-between">
          <span className="text-[30px] leading-none drop-shadow-sm">{theme.emoji}</span>
          {sample && (
            <ArrowRight className="h-4 w-4 opacity-40 transition-transform group-hover:translate-x-0.5" />
          )}
        </div>
        <div>
          <p className="font-serif-display text-[19px] font-semibold leading-tight">{name}</p>
          <p className="mt-1 line-clamp-1 text-[11px] opacity-60">
            {sample ? `${sample.to} · ${sample.from}` : lang === 'ur' ? theme.taglineUr : theme.tagline}
          </p>
        </div>
        <span
          className="pointer-events-none absolute bottom-3 right-3 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em]"
          style={{ background: `${p.ink}0f`, color: `${p.ink}99` }}
        >
          {t('sample_label')}
        </span>
      </Link>
    </motion.div>
  );
}

export default function Home() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [samples, setSamples] = useState<SampleInfo[] | null>(null);

  useEffect(() => {
    let alive = true;
    getSamples()
      .then((s) => alive && setSamples(s))
      .catch(() => alive && setSamples([]));
    return () => {
      alive = false;
    };
  }, []);

  const byTheme = useMemo(() => {
    const map = new Map<string, SampleInfo>();
    (samples || []).forEach((s) => map.set(s.theme, s));
    return map;
  }, [samples]);

  const loveSample = byTheme.get('love');
  const season = useMemo(() => currentSeason(), []);
  const seasonSample = byTheme.get(season.theme);
  const seasonHref = season.href === '/create' && seasonSample ? `/e/${seasonSample.id}` : season.href;

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[#f8f1ea] text-[#3c2533]">
      {/* ambient */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute -left-[20%] top-[-10%] h-[55vh] w-[80vw] rounded-full bg-[#ffd9e3] blur-3xl opacity-60" />
        <div className="absolute -right-[15%] top-[18%] h-[45vh] w-[65vw] rounded-full bg-[#ffe6c7] blur-3xl opacity-70" />
        <div className="absolute bottom-0 left-[20%] h-[35vh] w-[60vw] rounded-full bg-[#f6d7c8] blur-3xl opacity-50" />
        <ParticleSystem config={THEMES.love.particles} intensity={0.55} />
      </div>
      <TapFeedback config={THEMES.love.particles} color={THEMES.love.palette.accent} />

      <div className="relative z-10">
        {/* nav */}
        <header className="safe-top mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2" aria-label={t('appName')}>
            <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-white/70 text-lg shadow-soft">
              💌
            </span>
            <span className="font-serif-display text-[17px] font-semibold tracking-tight">
              {t('appName')}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle className="border-[#5b2c45]/12 bg-white/50 text-[#5b2c45] backdrop-blur" />
            <Link
              to="/create"
              className="hidden min-h-[42px] items-center rounded-full bg-[#3c2533] px-5 text-sm font-semibold text-[#fff7ee] sm:inline-flex"
              onClick={() => sound.unlock()}
            >
              {t('home_create')}
            </Link>
          </div>
        </header>

        {/* hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-5 pb-10 pt-4 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:pb-20 lg:pt-10">
          <div className="text-center lg:text-left">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 rounded-full border border-[#5b2c45]/10 bg-white/60 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] backdrop-blur"
            >
              <Sparkles className="h-3 w-3 text-[#d4567b]" />
              {t('home_timeNote')}
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05, type: 'spring', stiffness: 200, damping: 20 }}
              className="mt-4 font-serif-display text-[44px] font-semibold leading-[1.02] tracking-[-0.02em] sm:text-[58px] lg:text-[64px]"
            >
              {t('home_heroTitle')}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="mx-auto mt-4 max-w-[440px] text-[15px] leading-relaxed text-[#6b4a5a] lg:mx-0 lg:text-base"
            >
              {t('home_heroSub')}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mt-7 flex flex-col items-center gap-2.5 sm:flex-row sm:justify-center lg:justify-start"
            >
              <Link
                to="/create"
                className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full bg-[#c9506f] px-7 text-[15px] font-semibold text-white shadow-soft transition active:scale-[0.97] sm:w-auto"
              >
                <PenLine className="h-[18px] w-[18px]" />
                {t('home_create')}
              </Link>
              <a
                href="#samples"
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-[#5b2c45]/15 bg-white/55 px-6 text-[14px] font-semibold backdrop-blur transition active:scale-[0.97] sm:w-auto"
              >
                {t('home_seeSample')}
                <ArrowRight className="h-4 w-4" />
              </a>
            </motion.div>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.35 }}
              className="mt-4 text-[11px] text-[#8d6b7a]"
            >
              {lang === 'ur'
                ? 'کوئی اکاؤنٹ نہیں۔ کوئی ایپ نہیں۔ صرف ایک لنک۔'
                : 'No account. No app. Just a link that disappears.'}
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1, type: 'spring', stiffness: 160, damping: 18 }}
            className="relative pb-10 pt-2"
          >
            <HeroEnvelope onOpen={() => navigate(loveSample ? `/e/${loveSample.id}` : '/create')} />
            <div className="mt-9 flex items-center justify-center gap-2 text-[11px] text-[#8d6b7a]">
              <span className="flex -space-x-1.5" aria-hidden="true">
                {['❤️', '🎂', '🌙', '🥺', '💍'].map((e) => (
                  <span
                    key={e}
                    className="grid h-7 w-7 place-items-center rounded-full border border-white/70 bg-white/80 text-[13px] shadow-sm"
                  >
                    {e}
                  </span>
                ))}
              </span>
              <span>{lang === 'ur' ? '12 تھیمز، لامتناہی موڈ' : '12 themes, endless moods'}</span>
            </div>
          </motion.div>
        </section>

        {/* seasonal feature */}
        {(() => {
          const sp = THEMES[season.theme].palette;
          return (
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mx-auto max-w-6xl px-5 pb-2 sm:px-8"
            >
              <Link
                to={seasonHref}
                className="group relative flex items-center gap-4 overflow-hidden rounded-[28px] border p-4 shadow-soft transition active:scale-[0.99] sm:p-5"
                style={{
                  background: `linear-gradient(130deg, ${sp.bg[0]}, ${sp.bg[1]})`,
                  borderColor: 'rgba(255,255,255,0.28)',
                  color: sp.ink,
                }}
              >
                <span
                  className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-[28px]"
                  style={{ background: 'rgba(255,255,255,0.14)' }}
                  aria-hidden="true"
                >
                  {season.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] opacity-60">
                    {lang === 'ur' ? 'اس موسم' : 'this season'}
                  </p>
                  <p className="font-serif-display text-[19px] font-semibold leading-tight">
                    {lang === 'ur' ? season.titleUr : season.titleEn}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-snug opacity-70">
                    {lang === 'ur' ? season.subUr : season.subEn}
                  </p>
                </div>
                <span
                  className="hidden shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-[11px] font-semibold sm:inline-flex"
                  style={{ background: 'rgba(255,255,255,0.16)' }}
                >
                  {lang === 'ur' ? season.ctaUr : season.ctaEn}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </motion.section>
          );
        })()}

        {/* experiences */}
        <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-serif-display text-[26px] font-semibold leading-tight sm:text-[30px]">
                {t('x_hubTitle')}
              </h2>
              <p className="mt-1 max-w-[440px] text-[12.5px] leading-snug text-[#7a5a68]">{t('x_hubSub')}</p>
            </div>
            <Link
              to="/x"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/60 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8d6b7a]"
            >
              {lang === 'ur' ? 'سب دیکھیں' : 'See all'}
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
            {HUB_TILES.map((tile, i) => (
              <motion.div
                key={tile.to}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: Math.min(i * 0.03, 0.2) }}
                className="w-[150px] shrink-0 snap-start sm:w-auto"
              >
                <Link
                  to={tile.to}
                  className="flex h-full min-h-[128px] flex-col justify-between rounded-[22px] border border-white/60 p-3.5 shadow-soft transition active:scale-[0.98]"
                  style={{ background: tile.bg, color: tile.ink }}
                >
                  <span className="text-[24px] leading-none">{tile.emoji}</span>
                  <div>
                    <p className="mt-2 font-serif-display text-[13.5px] font-semibold leading-tight">
                      {lang === 'ur' ? tile.ur : tile.en}
                    </p>
                    <p className="mt-1 hidden text-[10px] leading-snug opacity-65 sm:block">
                      {lang === 'ur' ? tile.subUr : tile.subEn}
                    </p>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </section>

        {/* samples */}
        <section id="samples" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-12 sm:px-8">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-serif-display text-[28px] font-semibold leading-tight sm:text-[34px]">
                {t('home_samples')}
              </h2>
              <p className="mt-1 max-w-[460px] text-[13px] leading-snug text-[#7a5a68]">
                {t('home_samplesSub')}
              </p>
            </div>
            <span className="hidden shrink-0 rounded-full bg-white/60 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8d6b7a] sm:inline">
              {lang === 'ur' ? 'براہِ راست تجربہ' : 'live demos'}
            </span>
          </div>

          {samples === null ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-[142px] animate-pulse rounded-[26px] bg-white/50" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {THEME_LIST.map((theme, i) => (
                <SampleCard key={theme.id} sample={byTheme.get(theme.id)} index={i} />
              ))}
              <motion.div
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                className="flex min-h-[142px] flex-col items-center justify-center gap-2 rounded-[26px] border border-dashed border-[#5b2c45]/20 bg-white/35 p-4 text-center"
              >
                <span className="text-2xl">✉️</span>
                <p className="font-serif-display text-[17px] font-semibold leading-tight">
                  {lang === 'ur' ? 'اپنا بنائیں' : 'Make your own'}
                </p>
                <Link
                  to="/create"
                  className="text-[11px] font-semibold text-[#c9506f] underline underline-offset-2"
                >
                  {t('home_create')}
                </Link>
              </motion.div>
            </div>
          )}
        </section>

        {/* how it works */}
        <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <div className="rounded-[32px] border border-white/60 bg-white/45 p-5 shadow-soft backdrop-blur-md sm:p-8">
            <h2 className="text-center font-serif-display text-[26px] font-semibold sm:text-[30px]">
              {t('home_how')}
            </h2>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                { icon: Heart, n: '01', t: t('home_how1'), d: t('home_how1d'), e: '❤️' },
                { icon: PenLine, n: '02', t: t('home_how2'), d: t('home_how2d'), e: '✍️' },
                { icon: Send, n: '03', t: t('home_how3'), d: t('home_how3d'), e: '🌙' },
              ].map((step, i) => (
                <motion.div
                  key={step.n}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                  className="relative rounded-[22px] bg-[#fffaf5]/80 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-[#f7dfe5] text-[#b84467]">
                      <step.icon className="h-4 w-4" />
                    </span>
                    <span className="text-lg opacity-60" aria-hidden="true">
                      {step.e}
                    </span>
                  </div>
                  <p className="mt-3 text-[10px] font-bold tracking-[0.18em] text-[#b58a98]">{step.n}</p>
                  <p className="mt-1 font-serif-display text-[19px] font-semibold leading-tight">{step.t}</p>
                  <p className="mt-1.5 text-[12.5px] leading-snug text-[#7a5a68]">{step.d}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <footer className="mx-auto max-w-6xl px-5 pb-12 pt-4 text-center sm:px-8">
          <p className="mx-auto max-w-[420px] font-hand-caveat text-[22px] leading-snug text-[#7a5263]">
            {t('home_footer')}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3 text-[10px] uppercase tracking-[0.16em] text-[#a88d99]">
            <span>{t('appName')}</span>
            <span aria-hidden="true">·</span>
            <a href="/CREDITS.md" className="underline underline-offset-2" target="_blank" rel="noreferrer">
              credits
            </a>
            <span aria-hidden="true">·</span>
            <LanguageToggle className="border-[#5b2c45]/10 text-[#5b2c45]" />
          </div>
        </footer>
      </div>
    </div>
  );
}
