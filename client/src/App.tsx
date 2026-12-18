import { lazy, Suspense, useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, PenLine } from 'lucide-react';
import { LanguageToggle, useI18n } from '@/lib/i18n';
import Home from '@/pages/Home';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { TermsGate } from '@/components/TermsGate';

// Route-level code splitting: the builder and the receiver are only fetched
// when someone actually opens them.
const Builder = lazy(() => import('@/pages/Builder'));
const View = lazy(() => import('@/pages/View'));
const Sender = lazy(() => import('@/pages/Sender'));
const Experiences = lazy(() => import('@/pages/Experiences'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#f8f1ea] text-[#3c2533]">
      <motion.div
        animate={{ y: [0, -8, 0], rotate: [-2, 2, -2] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        className="grid h-14 place-items-center rounded-xl bg-[#fff1e6] text-2xl shadow-soft"
        style={{ width: 72 }}
      >
        💌
      </motion.div>
      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] opacity-45">loading…</span>
    </div>
  );
}

function NotFound() {
  const { t, lang } = useI18n();
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-[#f8f1ea] px-6 text-center text-[#3c2533]">
      <div className="pointer-events-none absolute -left-[20%] top-[-10%] h-[55vh] w-[80vw] rounded-full bg-[#ffd9e3] opacity-60 blur-3xl" />
      <div className="pointer-events-none absolute -right-[15%] bottom-0 h-[45vh] w-[65vw] rounded-full bg-[#ffe6c7] opacity-70 blur-3xl" />
      <motion.div
        initial={{ opacity: 0, y: 18, rotate: -6 }}
        animate={{ opacity: 1, y: 0, rotate: -3 }}
        transition={{ type: 'spring', stiffness: 160, damping: 16 }}
        className="relative z-10"
      >
        <span className="text-5xl">✉️</span>
      </motion.div>
      <h1 className="relative z-10 mt-5 font-serif-display text-[30px] font-semibold leading-tight">
        {lang === 'ur' ? 'یہ صفحہ نہیں ملا' : 'This page went missing'}
      </h1>
      <p className="relative z-10 mt-2 max-w-[300px] text-sm leading-relaxed text-[#7a5a68]">
        {lang === 'ur'
          ? 'لنک غلط ہو سکتا ہے، یا صفحہ کبھی موجود ہی نہیں تھا۔'
          : 'The link may be mistyped, or the page never existed.'}
      </p>
      <div className="relative z-10 mt-7 flex flex-col items-center gap-2">
        <Link
          to="/"
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#c9506f] px-6 text-sm font-semibold text-white shadow-soft active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backHome')}
        </Link>
        <Link
          to="/create"
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[#5b2c45]/15 bg-white/55 px-6 text-[13px] font-semibold backdrop-blur"
        >
          <PenLine className="h-4 w-4" />
          {t('home_create')}
        </Link>
      </div>
      <div className="relative z-10 mt-6">
        <LanguageToggle className="border-[#5b2c45]/12 bg-white/50 text-[#5b2c45]" />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <TermsGate>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/create"
            element={
              <ErrorBoundary label="builder">
                <Builder />
              </ErrorBoundary>
            }
          />
          <Route
            path="/e/:id"
            element={
              <ErrorBoundary label="envelope">
                <View />
              </ErrorBoundary>
            }
          />
          <Route
            path="/s/:token"
            element={
              <ErrorBoundary label="sender">
                <Sender />
              </ErrorBoundary>
            }
          />
          <Route
            path="/x/*"
            element={
              <ErrorBoundary label="experience">
                <Experiences />
              </ErrorBoundary>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </TermsGate>
  );
}
