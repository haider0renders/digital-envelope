import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Copy, MessageCircle, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { useI18n } from '@/lib/i18n';
import { useCopy } from '@/lib/useCopy';

/** Shared frame for every standalone experience page. */
export function ExpShell({
  children,
  title,
  subtitle,
  emoji,
  accent = '#c9506f',
  tone = 'light',
}: {
  children: ReactNode;
  title: string;
  subtitle?: string;
  emoji?: string;
  accent?: string;
  tone?: 'light' | 'dark';
}) {
  const { t } = useI18n();
  const dark = tone === 'dark';
  return (
    <div
      className="relative min-h-[100dvh] overflow-hidden"
      style={{
        background: dark
          ? 'radial-gradient(120% 90% at 20% 0%, #1a2340 0%, #0b1020 100%)'
          : 'radial-gradient(120% 90% at 20% 0%, #fff0ea 0%, #ffe4ec 45%, #f3e6ff 100%)',
        color: dark ? '#f6f2ea' : '#3c2533',
      }}
    >
      <div
        className="pointer-events-none absolute -right-[20%] -top-[10%] h-[46vh] w-[70vw] rounded-full blur-3xl"
        style={{ background: `${accent}33` }}
      />
      <div className="relative z-10 mx-auto w-full max-w-lg px-4 pb-16 pt-4 sm:px-5">
        <header className="flex items-center justify-between gap-2">
          <Link
            to="/"
            aria-label={t('backHome')}
            className="grid h-10 w-10 place-items-center rounded-full border border-current/15 bg-white/40 backdrop-blur active:scale-95"
            style={{ color: dark ? '#fff' : undefined }}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] opacity-50">
            {t('appName')} · /x
          </span>
          <Link
            to="/x"
            className="rounded-full border border-current/15 bg-white/40 px-3 py-1.5 text-[10px] font-semibold backdrop-blur"
            style={{ color: dark ? '#fff' : undefined }}
          >
            {emoji ?? '✨'}
          </Link>
        </header>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 24 }}
          className="mt-5 text-center"
        >
          {emoji && <span className="text-[40px] leading-none">{emoji}</span>}
          <h1 className="mt-2 font-serif-display text-[30px] font-semibold leading-tight">{title}</h1>
          {subtitle && (
            <p className="mx-auto mt-1.5 max-w-[330px] text-[13px] leading-snug opacity-60">{subtitle}</p>
          )}
        </motion.div>

        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function ExpCard({
  children,
  className = '',
  tone = 'light',
}: {
  children: ReactNode;
  className?: string;
  tone?: 'light' | 'dark';
}) {
  return (
    <div
      className={`rounded-[26px] border p-5 shadow-soft backdrop-blur-md ${className}`}
      style={
        tone === 'dark'
          ? { background: 'rgba(20,28,52,0.62)', borderColor: 'rgba(255,255,255,0.14)' }
          : { background: 'rgba(255,255,255,0.62)', borderColor: 'rgba(91,44,69,0.12)' }
      }
    >
      {children}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.16em] opacity-50">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[10px] opacity-45">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-2xl border border-[#5b2c45]/15 bg-white/70 px-3.5 py-3 text-[15px] leading-snug outline-none focus:border-[#c9506f]';

export function PrimaryButton({
  children,
  onClick,
  disabled,
  type = 'button',
  accent = '#c9506f',
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  accent?: string;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white shadow-soft transition active:scale-[0.98] disabled:opacity-50 ${className}`}
      style={{ background: accent }}
    >
      {children}
    </button>
  );
}

export function ShareBox({ url, label }: { url: string; label?: string }) {
  const { t, lang } = useI18n();
  const { copied, copy } = useCopy();
  const wa = `https://wa.me/?text=${encodeURIComponent(
    `${lang === 'ur' ? 'آپ کے لیے' : 'For you'} 💌\n${url}`,
  )}`;
  return (
    <div className="rounded-[22px] border border-dashed border-[#5b2c45]/25 bg-white/50 p-4">
      {label && (
        <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-[0.16em] opacity-50">
          {label}
        </p>
      )}
      <p className="break-all rounded-xl bg-[#3c2533]/5 px-3 py-2 text-center text-[11px] font-medium opacity-80">
        {url}
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => void copy(url)}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#3c2533] px-3 text-[12px] font-semibold text-white"
        >
          <Copy className="h-3.5 w-3.5" />
          {copied ? t('copied') : t('copy')}
        </button>
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[#5b2c45]/20 bg-white/70 px-3 text-[12px] font-semibold"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          WhatsApp
        </a>
      </div>
      <p className="mt-2 flex items-center justify-center gap-1 text-[10px] opacity-40">
        <Sparkles className="h-3 w-3" />
        {t('x_tempNote')}
      </p>
    </div>
  );
}

export function ExpError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-2xl bg-[#c0392b]/10 px-4 py-3 text-center text-[12px] font-semibold text-[#a33224]"
    >
      {message}
    </div>
  );
}
