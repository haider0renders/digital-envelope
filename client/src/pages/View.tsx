import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Home as HomeIcon, KeyRound, Clock3, MailOpen, RefreshCw } from 'lucide-react';
import type { EnvelopeAccess, PublicEnvelope } from '@shared/types';
import { getTheme } from '@/themes';
import { getEnvelope, unlockEnvelope, ApiError } from '@/lib/api';
import { useI18n, formatDuration, LanguageToggle } from '@/lib/i18n';
import { ThemeBackdrop } from '@/components/ThemeBackdrop';
import { Envelope3D } from '@/components/Envelope3D';
import { Experience } from '@/components/Experience';
import { TapFeedback } from '@/components/TapFeedback';
import { Button } from '@/components/ui';

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="relative min-h-[100dvh] overflow-x-hidden">{children}</div>;
}

function GonePage({ expired }: { expired: boolean }) {
  const { t, lang } = useI18n();
  const theme = getTheme('love');
  const p = theme.palette;
  return (
    <Shell>
      <ThemeBackdrop theme={theme} intensity={0.8} />
      <TapFeedback config={theme.particles} color={p.accent} />
      <div className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center px-5 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20, rotate: -8 }}
          animate={{ opacity: 1, y: 0, rotate: -3 }}
          transition={{ type: 'spring', stiffness: 160, damping: 16 }}
          className="relative"
        >
          <div
            className="relative h-32 w-44 rounded-[14px]"
            style={{ background: p.envelope, boxShadow: '0 24px 40px -22px rgba(90,35,55,0.5)' }}
          >
            <div
              className="absolute inset-0 rounded-[14px]"
              style={{
                clipPath: 'polygon(0 12%, 50% 48%, 100% 12%, 100% 100%, 0 100%)',
                background: p.envelopeFold,
              }}
            />
            <div className="absolute inset-x-0 bottom-4 text-center">
              <p className="font-hand-caveat text-xl" style={{ color: p.ink }}>
                ♡
              </p>
              <p className="text-[8px] uppercase tracking-[0.18em]" style={{ color: p.inkSoft }}>
                {t('v_expiredChip')}
              </p>
            </div>
            {/* little wings */}
            <span className="absolute -left-10 top-5 text-3xl opacity-50" aria-hidden="true">
              🕊️
            </span>
            <span className="absolute -right-10 top-5 text-3xl opacity-50" aria-hidden="true">
              🕊️
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="mt-10 max-w-[340px] text-center"
        >
          <h1 className="font-serif-display text-[30px] font-semibold leading-tight">
            {expired ? t('v_expired') : t('v_invalid')}
          </h1>
          <p className="mt-2 text-sm leading-relaxed opacity-65">
            {expired ? t('v_expiredSub') : t('v_invalidSub')}
          </p>
          <div className="mt-7 flex flex-col items-center gap-2">
            <Link
              to="/create"
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#c9506f] px-6 text-sm font-semibold text-white shadow-soft active:scale-[0.98]"
            >
              {t('v_createNew')}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold opacity-60"
            >
              <HomeIcon className="h-4 w-4" />
              {t('backHome')}
            </Link>
          </div>
          <div className="mt-6 flex justify-center">
            <LanguageToggle className="border-white/40 bg-white/50 text-[#4b2337]" />
          </div>
          <p className="mt-6 text-[10px] uppercase tracking-[0.16em] opacity-35">
            {lang === 'ur' ? 'عارضی، جان بوجھ کر' : 'temporary, on purpose'}
          </p>
        </motion.div>
      </div>
    </Shell>
  );
}

function Gate({ access, onUnlocked }: { access: EnvelopeAccess; onUnlocked: (env: PublicEnvelope) => void }) {
  const { t, lang } = useI18n();
  const teaser = access.teaser!;
  const theme = getTheme(teaser.theme);
  const p = theme.palette;
  const now = useNow(1000);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const remaining = Math.max(0, (teaser.unlockAt || 0) - now);
  const isTimed = access.status === 'timed';

  const refresh = useCallback(async () => {
    setChecking(true);
    try {
      const next = await getEnvelope(teaser.id);
      if (next.status === 'ok' && next.envelope) onUnlocked(next.envelope);
      else if (next.status === 'locked' && next.teaser) {
        // timed has passed, password remains
      }
    } catch {
      /* keep the gate */
    } finally {
      setChecking(false);
    }
  }, [teaser.id, onUnlocked]);

  useEffect(() => {
    if (!isTimed) return;
    if (remaining > 0) return;
    const id = window.setTimeout(refresh, 900);
    return () => window.clearTimeout(id);
  }, [isTimed, remaining, refresh]);

  const unlock = async () => {
    if (!password.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const next = await unlockEnvelope(teaser.id, password);
      if (next.status === 'ok' && next.envelope) onUnlocked(next.envelope);
      else if (next.status === 'timed') setError(t('v_unlockAtTitle'));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? t('v_wrongPassword') : t('v_wrongPassword'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      <ThemeBackdrop theme={theme} intensity={0.9} />
      <TapFeedback config={theme.particles} color={p.accent} />
      <div className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center px-5 py-20">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-1 text-center"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.26em] opacity-45">
            {theme.emoji} {lang === 'ur' ? theme.nameUr : theme.name}
          </p>
          <h1 className="mt-1 font-serif-display text-[24px] font-semibold leading-tight">
            {t('v_sealedFor', { name: teaser.to })}
          </h1>
        </motion.div>

        <Envelope3D
          theme={theme}
          to={teaser.to}
          from={teaser.from}
          method={teaser.openMethod}
          taps={3}
          opening={false}
          onOpen={() => {}}
          lockedLabel={
            isTimed ? t('v_opensIn', { time: formatDuration(remaining, lang) }) : t('v_lockedTitle')
          }
          className="mt-6"
        />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-8 w-full max-w-[340px] rounded-[26px] border border-white/50 p-5 shadow-soft backdrop-blur-xl"
          style={{ background: p.surface, color: p.ink }}
        >
          {isTimed ? (
            <div className="text-center">
              <Clock3 className="mx-auto h-6 w-6" style={{ color: p.accent }} />
              <p className="mt-3 font-serif-display text-[21px] font-semibold">{t('v_unlockAtTitle')}</p>
              <p className="mt-1 text-sm opacity-65">
                {remaining > 0
                  ? t('v_unlocksIn', { time: formatDuration(remaining, lang) })
                  : t('v_unlocksNow')}
              </p>
              <div
                className="mx-auto mt-4 h-1.5 w-full overflow-hidden rounded-full"
                style={{ background: `${p.ink}14` }}
              >
                <motion.div
                  className="h-full rounded-full"
                  animate={{ width: remaining > 0 ? '90%' : '100%' }}
                  transition={{ duration: 3, repeat: remaining > 0 ? Infinity : 0, repeatType: 'reverse' }}
                  style={{ background: p.accent }}
                />
              </div>
              <button
                type="button"
                onClick={refresh}
                disabled={checking}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold opacity-70 disabled:opacity-40"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                {t('retry')}
              </button>
            </div>
          ) : (
            <div>
              <div className="text-center">
                <span
                  className="mx-auto grid h-12 w-12 place-items-center rounded-full"
                  style={{ background: `${p.accent}1c` }}
                >
                  <KeyRound className="h-5 w-5" style={{ color: p.accent }} />
                </span>
                <p className="mt-3 font-serif-display text-[22px] font-semibold leading-tight">
                  {t('v_lockedTitle')}
                </p>
                <p className="mt-1 text-[13px] leading-snug opacity-65">{t('v_lockedSub')}</p>
              </div>
              <form
                className="mt-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  void unlock();
                }}
              >
                <label className="sr-only" htmlFor="envelope-password">
                  {t('v_password')}
                </label>
                <input
                  id="envelope-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder={t('v_password')}
                  className="w-full rounded-2xl border px-4 py-3.5 text-center text-[16px] outline-none"
                  style={{ background: `${p.paper}dd`, borderColor: `${p.ink}1f`, color: p.ink }}
                />
                {error && <p className="mt-2 text-center text-xs text-[#c0392b]">{error}</p>}
                <Button
                  accent={p.accent}
                  accentInk={p.accentInk}
                  full
                  className="mt-3"
                  disabled={busy || !password.trim()}
                  onClick={() => void unlock()}
                  icon={MailOpen}
                >
                  {busy ? t('v_unlocking') : t('v_unlock')}
                </Button>
              </form>
            </div>
          )}
          <div className="mt-4 flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex min-h-[36px] items-center gap-1 text-[11px] font-semibold opacity-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t('backHome')}
            </Link>
            <LanguageToggle className="h-8 min-h-8 border-current/10 px-2 text-[11px]" />
          </div>
        </motion.div>
      </div>
    </Shell>
  );
}

function Loading() {
  const { t } = useI18n();
  const theme = getTheme('love');
  const p = theme.palette;
  return (
    <Shell>
      <ThemeBackdrop theme={theme} intensity={0.7} />
      <div className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-5">
        <motion.div
          animate={{ y: [0, -10, 0], rotate: [-2, 2, -2] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          className="grid h-16 w-20 place-items-center rounded-xl text-2xl"
          style={{ background: p.envelope, boxShadow: `0 18px 30px -18px ${p.ink}66` }}
        >
          💌
        </motion.div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] opacity-50">{t('v_loading')}</p>
      </div>
    </Shell>
  );
}

export default function View() {
  const { id } = useParams<{ id: string }>();
  const [access, setAccess] = useState<EnvelopeAccess | null>(null);
  const [env, setEnv] = useState<PublicEnvelope | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setAccess(null);
    setEnv(null);
    setError(false);
    if (!id) {
      setAccess({ status: 'invalid' });
      return;
    }
    getEnvelope(id)
      .then((a) => {
        if (!alive) return;
        setAccess(a);
        if (a.status === 'ok' && a.envelope) setEnv(a.envelope);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [id]);

  if (error) return <GonePage expired={false} />;
  if (!access) return <Loading />;
  if (access.status === 'expired') return <GonePage expired />;
  if (access.status === 'invalid') return <GonePage expired={false} />;
  if (env) return <Experience envelope={env} />;
  if (access.status === 'locked' || access.status === 'timed') {
    return <Gate access={access} onUnlocked={setEnv} />;
  }
  return <GonePage expired={false} />;
}
