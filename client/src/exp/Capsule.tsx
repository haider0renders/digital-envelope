import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, Download, Sparkles } from 'lucide-react';
import { LIMITS, type ThemeId } from '@shared/types';
import { useI18n } from '@/lib/i18n';
import { getEnvelope, createEnvelope } from '@/lib/api';
import { THEME_LIST } from '@/themes';
import {
  ExpShell,
  ExpCard,
  Field,
  PrimaryButton,
  ShareBox,
  ExpError,
  inputClass,
} from '@/components/ExpLayout';

function icsFor(id: string, unlockAt: number, title: string, url: string): string {
  const fmt = (ms: number) => {
    const d = new Date(ms);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
  };
  const esc = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Digital Envelope//Time Capsule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${id}@digital-envelope`,
    `DTSTAMP:${fmt(Date.now())}`,
    `DTSTART:${fmt(unlockAt)}`,
    `DTEND:${fmt(unlockAt + 30 * 60000)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(url)}`,
    `URL:${esc(url)}`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

function downloadIcs(id: string, unlockAt: number, title: string, url: string) {
  const blob = new Blob([icsFor(id, unlockAt, title, url)], { type: 'text/calendar;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = 'time-capsule.ics';
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 20000);
}

function useCountdown(target: number | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const diff = Math.max(0, (target ?? now) - now);
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
    done: target !== null && diff <= 0,
  };
}

export default function Capsule() {
  const { id } = useParams<{ id: string }>();
  return id ? <CapsuleView id={id} /> : <CapsuleCreate />;
}

function CapsuleCreate() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [to, setTo] = useState('');
  const [from, setFrom] = useState('');
  const [letter, setLetter] = useState('');
  const [theme, setTheme] = useState<ThemeId>('love');
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    id: string;
    url: string;
    senderUrl: string;
    unlockAt: number;
  } | null>(null);

  const create = async () => {
    if (!to.trim() || !letter.trim()) {
      setError(L('Add a name and a letter.', 'نام اور خط لکھیں۔'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await createEnvelope(
        {
          theme,
          to: to.trim(),
          from: from.trim(),
          openMethod: 'tap',
          taps: 3,
          letter: letter.trim(),
          letterFont: 'caveat',
          loveMeter: 100,
          music: { kind: 'none' },
          expiryHours: 24,
        },
        [],
        { capsuleDays: days },
      );
      setResult({
        id: res.id,
        url: res.url,
        senderUrl: res.senderUrl,
        unlockAt: Date.now() + days * 86400000,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <ExpShell title={L('Your capsule is sealed', 'آپ کا کیپسول بند ہو گیا')} emoji="🕰️" accent="#5b6b8c">
        <div className="space-y-3">
          <div
            className="rounded-[26px] p-5 text-center text-white shadow-lift"
            style={{ background: 'linear-gradient(150deg,#2c3550,#5b6b8c)' }}
          >
            <p className="text-[44px]">🕰️</p>
            <p className="mt-1 text-[12px] opacity-75">
              {L('It will not open before', 'اس سے پہلے نہیں کھلے گا')}
            </p>
            <p className="mt-1 text-[18px] font-semibold">
              {new Date(result.unlockAt).toLocaleString(lang === 'ur' ? 'ur-PK' : undefined, {
                dateStyle: 'long',
                timeStyle: 'short',
              })}
            </p>
            <p className="mt-2 text-[10px] opacity-55">
              {L('The server itself enforces the unlock time.', 'سرور خود کھلنے کا وقت نافذ کرتا ہے۔')}
            </p>
          </div>
          <ShareBox url={result.url} label={L('Capsule link', 'کیپسول لنک')} />
          <button
            type="button"
            onClick={() =>
              downloadIcs(
                result.id,
                result.unlockAt,
                L('A time capsule opens', 'ایک ٹائم کیپسول کھلتا ہے'),
                result.url,
              )
            }
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#5b6b8c]/35 text-[12px] font-semibold text-[#3e4a66]"
          >
            <Download className="h-4 w-4" /> {L('Add to calendar (.ics)', 'کیلنڈر میں شامل کریں (.ics)')}
          </button>
          <div className="rounded-[22px] border border-[#5b6b8c]/25 bg-[#5b6b8c]/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#3e4a66]">
              {L('Your private sender page', 'آپ کا نجی صفحہ')}
            </p>
            <a
              href={result.senderUrl}
              className="mt-1 block break-all text-[11px] font-semibold text-[#3e4a66] underline underline-offset-2"
            >
              {result.senderUrl}
            </a>
          </div>
          <PrimaryButton onClick={() => navigate('/x')} accent="#5b6b8c">
            {L('Back to experiences', 'تجربات پر واپس')}
          </PrimaryButton>
        </div>
      </ExpShell>
    );
  }

  return (
    <ExpShell
      title={L('A Time Capsule', 'ٹائم کیپسول')}
      subtitle={L(
        'Write now. It opens on a day you choose — and not a minute earlier.',
        'ابھی لکھیں۔ جس دن آپ چنیں گے اُس دن کھلے گا، ایک منٹ پہلے نہیں۔',
      )}
      emoji="🕰️"
      accent="#5b6b8c"
    >
      <ExpCard className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Field label={L('To', 'کس کے لیے')}>
            <input
              className={inputClass}
              value={to}
              onChange={(e) => setTo(e.target.value.slice(0, 40))}
              placeholder={L('Future you?', 'آپ کا مستقبل؟')}
            />
          </Field>
          <Field label={L('From', 'کس کی طرف سے')}>
            <input
              className={inputClass}
              value={from}
              onChange={(e) => setFrom(e.target.value.slice(0, 40))}
              placeholder={L('Your name', 'آپ کا نام')}
            />
          </Field>
        </div>
        <Field label={L('The letter', 'خط')} hint={`${letter.length}/4000`}>
          <textarea
            className={`${inputClass} min-h-[170px] resize-none`}
            value={letter}
            onChange={(e) => setLetter(e.target.value.slice(0, LIMITS.letterMax))}
            placeholder={L('Dear future me…', 'پیارے مستقبل کے میں…')}
          />
        </Field>
        <Field label={L('Theme', 'تھیم')}>
          <select className={inputClass} value={theme} onChange={(e) => setTheme(e.target.value as ThemeId)}>
            {THEME_LIST.map((t) => (
              <option key={t.id} value={t.id}>
                {t.emoji} {lang === 'ur' ? t.nameUr : t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={L('Lock it for', 'کتنے دن بند رکھیں')}
          hint={L(
            `${LIMITS.capsuleDaysMin}–${LIMITS.capsuleDaysMax} days`,
            `${LIMITS.capsuleDaysMin} سے ${LIMITS.capsuleDaysMax} دن`,
          )}
        >
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={LIMITS.capsuleDaysMin}
              max={LIMITS.capsuleDaysMax}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-2 flex-1 accent-[#5b6b8c]"
            />
            <span className="w-16 text-center text-[14px] font-semibold tabular-nums text-[#3e4a66]">
              {days}d
            </span>
          </div>
        </Field>
        <div className="rounded-xl bg-[#5b6b8c]/8 px-3 py-2 text-[10px] leading-snug text-[#3e4a66]">
          {L(
            'After it opens, the capsule stays readable for 7 days and then deletes itself.',
            'کھلنے کے بعد کیپسول 7 دن پڑھا جا سکتا ہے، پھر خود حذف ہو جاتا ہے۔',
          )}
        </div>
        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void create()} disabled={busy} accent="#5b6b8c">
          <Sparkles className="h-4 w-4" />
          {busy ? L('Sealing…', 'بند ہو رہا ہے…') : L('Seal the capsule', 'کیپسول بند کریں')}
        </PrimaryButton>
      </ExpCard>
    </ExpShell>
  );
}

function CapsuleView({ id }: { id: string }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [state, setState] = useState<{ status: string; unlockAt?: number | null; url?: string } | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let alive = true;
    getEnvelope(id)
      .then((r) => {
        if (!alive) return;
        setState({ status: r.status, unlockAt: r.unlockAt, url: `${window.location.origin}/e/${id}` });
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : ''));
    return () => {
      alive = false;
    };
  }, [id, retry]);

  const c = useCountdown(state?.unlockAt ?? null);

  // when the countdown ends, ask the server again
  useEffect(() => {
    if (c.done && state?.status === 'timed') {
      const t = window.setTimeout(() => setRetry((n) => n + 1), 1500);
      return () => window.clearTimeout(t);
    }
  }, [c.done, state?.status]);

  if (error)
    return (
      <ExpShell title={L('Capsule', 'کیپسول')} emoji="🕰️">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  if (!state)
    return (
      <ExpShell title={L('Opening…', 'کھل رہا ہے…')} emoji="🕰️">
        <div className="h-56 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  if (state.status === 'ok') {
    return (
      <ExpShell title={L('The capsule is open', 'کیپسول کھل گیا')} emoji="🎉" accent="#5b6b8c">
        <ExpCard className="space-y-3 text-center">
          <motion.p
            animate={{ rotate: [0, -6, 6, 0] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="text-[56px]"
          >
            🕰️
          </motion.p>
          <p className="text-[13px] leading-snug opacity-70">
            {L(
              'It waited all this time. Open it properly.',
              'اس نے اتنا عرصہ انتظار کیا۔ اب پورے دل سے کھولیں۔',
            )}
          </p>
          <PrimaryButton
            onClick={() => {
              window.location.href = state.url!;
            }}
            accent="#5b6b8c"
          >
            {L('Open the envelope', 'لفافہ کھولیں')}
          </PrimaryButton>
        </ExpCard>
      </ExpShell>
    );
  }

  return (
    <ExpShell
      title={L('Still sealed', 'ابھی بند ہے')}
      subtitle={L(
        'A capsule opens exactly when it was told to.',
        'کیپسول ٹھیک اُس وقت کھلتا ہے جب اسے کہا گیا تھا۔',
      )}
      emoji="🔒"
      accent="#5b6b8c"
    >
      <div
        className="rounded-[30px] p-6 text-center text-white shadow-lift"
        style={{ background: 'linear-gradient(160deg,#232b42,#3d4a6b 60%,#5b6b8c)' }}
      >
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] opacity-65">
          {L('Opens in', 'کھلے گا')}
        </p>
        <div className="mt-3 flex items-center justify-center gap-2">
          {[
            { v: c.days, l: L('days', 'دن') },
            { v: c.hours, l: L('hrs', 'گھنٹے') },
            { v: c.minutes, l: L('min', 'منٹ') },
            { v: c.seconds, l: L('sec', 'سیکنڈ') },
          ].map((b) => (
            <div key={b.l} className="min-w-[58px] rounded-xl bg-white/10 px-2 py-2">
              <p className="text-[24px] font-semibold tabular-nums leading-none">{b.v}</p>
              <p className="mt-1 text-[9px] uppercase tracking-[0.12em] opacity-60">{b.l}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[11px] leading-snug opacity-70">
          {state.unlockAt
            ? new Date(state.unlockAt).toLocaleString(lang === 'ur' ? 'ur-PK' : undefined, {
                dateStyle: 'long',
                timeStyle: 'short',
              })
            : ''}
        </p>
        <button
          type="button"
          onClick={() =>
            state.unlockAt &&
            downloadIcs(
              id,
              state.unlockAt,
              L('A time capsule opens', 'ایک ٹائم کیپسول کھلتا ہے'),
              state.url || window.location.href,
            )
          }
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/15 px-4 text-[11px] font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> {L('Save the date (.ics)', 'تاریخ محفوظ کریں (.ics)')}
        </button>
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[10px] opacity-45">
        <Clock className="h-3 w-3" />
        {L(
          'The server will not reveal the letter early, even if the clock is changed.',
          'اگر گھڑی بدلی جائے تب بھی سرور خط جلدی ظاہر نہیں کرے گا۔',
        )}
      </p>
    </ExpShell>
  );
}
