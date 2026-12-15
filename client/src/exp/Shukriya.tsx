import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Lock, Sparkles, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  createExperience,
  getExperienceMaybeLocked,
  shukriyaAdd,
  shukriyaDelete,
  shukriyaHost,
  type LockedExperience,
} from '@/lib/experiences';
import {
  ExpShell,
  ExpCard,
  Field,
  PrimaryButton,
  ShareBox,
  ExpError,
  inputClass,
} from '@/components/ExpLayout';
import type { ShukriyaData, WallMessage } from '@shared/experiences';

function toLocal(ms: number) {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function useCountdown(target: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const diff = Math.max(0, target - now);
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
    done: diff <= 0,
  };
}

export default function Shukriya() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  if (id && params.get('token')) return <ShukriyaHost id={id} token={params.get('token')!} />;
  if (id) return <ShukriyaView id={id} />;
  return <ShukriyaCreate />;
}

function ShukriyaCreate() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [recipient, setRecipient] = useState('');
  const [from, setFrom] = useState('');
  const [reveal, setReveal] = useState(toLocal(Date.now() + 7 * 86400000));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ url: string; hostUrl?: string } | null>(null);

  const create = async () => {
    if (!recipient.trim()) {
      setError(L('Add their name.', 'اُن کا نام لکھیں۔'));
      return;
    }
    const at = new Date(reveal).getTime();
    if (!Number.isFinite(at)) {
      setError(L('Pick a reveal date.', 'انکشاف کی تاریخ منتخب کریں۔'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await createExperience('shukriya', { recipient, from, revealAt: at });
      setResult({ url: res.url, hostUrl: res.hostUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <ExpShell title={L('The wall is open for messages', 'دیوار پیغامات کے لیے کھلی ہے')} emoji="💐">
        <div className="space-y-3">
          <ShareBox url={result.url} label={L('Share with everyone', 'سب کے ساتھ شیئر کریں')} />
          {result.hostUrl && (
            <div className="rounded-[22px] border border-[#c9506f]/30 bg-[#c9506f]/5 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a34566]">
                {L('Private host link', 'نجی ہوسٹ لنک')}
              </p>
              <p className="mt-1 text-[11px] leading-snug opacity-65">
                {L(
                  'You will need this to read and tidy the wall after the reveal.',
                  'انکشاف کے بعد دیوار پڑھنے اور صاف کرنے کے لیے یہ لنک درکار ہوگا۔',
                )}
              </p>
              <a
                href={result.hostUrl}
                className="mt-2 break-all text-[11px] font-semibold text-[#c9506f] underline underline-offset-2"
              >
                {result.hostUrl}
              </a>
            </div>
          )}
          <PrimaryButton onClick={() => navigate('/x')}>
            {L('Back to experiences', 'تجربات پر واپس')}
          </PrimaryButton>
        </div>
      </ExpShell>
    );
  }

  return (
    <ExpShell
      title={L('A Shukriya Wall', 'شکریہ کی دیوار')}
      subtitle={L(
        'Everyone leaves a thank-you note. It all stays sealed until one shared moment.',
        'سب ایک شکریہ لکھتے ہیں، اور سب کچھ ایک لمحے تک بند رہتا ہے۔',
      )}
      emoji="💐"
      accent="#a34566"
    >
      <ExpCard className="space-y-4">
        <Field label={L('Who is this for?', 'یہ کس کے لیے ہے؟')}>
          <input
            className={inputClass}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value.slice(0, 40))}
            placeholder={L('Ammi, Sir, the whole team…', 'امی، سر، پوری ٹیم…')}
          />
        </Field>
        <Field label={L('From', 'کس کی طرف سے')}>
          <input
            className={inputClass}
            value={from}
            onChange={(e) => setFrom(e.target.value.slice(0, 40))}
            placeholder={L('Your name (optional)', 'آپ کا نام (اختیاری)')}
          />
        </Field>
        <Field
          label={L('Reveal on', 'کب کھلے')}
          hint={L('At least 10 minutes from now.', 'کم از کم 10 منٹ بعد۔')}
        >
          <input
            type="datetime-local"
            className={inputClass}
            value={reveal}
            onChange={(e) => setReveal(e.target.value)}
          />
        </Field>
        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void create()} disabled={busy} accent="#a34566">
          <Sparkles className="h-4 w-4" />
          {busy ? L('Opening the wall…', 'دیوار کھل رہی ہے…') : L('Create the wall', 'دیوار بنائیں')}
        </PrimaryButton>
      </ExpCard>
    </ExpShell>
  );
}

function WallCard({ msg, index = 0 }: { msg: WallMessage; index?: number }) {
  const palettes = ['#fff5dd', '#ffe9ef', '#eef6ff', '#f1ffe9', '#fdf0ff'];
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, rotate: index % 2 ? 1.4 : -1.2 }}
      animate={{ opacity: 1, y: 0, rotate: index % 2 ? 0.7 : -0.6 }}
      transition={{ delay: Math.min(index * 0.03, 0.5) }}
      className="rounded-2xl p-3.5 shadow-soft"
      style={{ background: palettes[index % palettes.length] }}
    >
      <p
        className="text-[13px] leading-snug text-[#4a3428]"
        style={{ direction: /[\u0600-\u06FF]/.test(msg.message) ? 'rtl' : 'ltr' }}
      >
        {msg.message}
      </p>
      <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a6a72]">
        {msg.anonymous || !msg.name ? '—' : msg.name}
      </p>
    </motion.div>
  );
}

function ShukriyaView({ id }: { id: string }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [data, setData] = useState<ShukriyaData | null>(null);
  const [locked, setLocked] = useState<LockedExperience | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    getExperienceMaybeLocked<ShukriyaData>('shukriya', id)
      .then((r) => {
        if ('status' in r && r.status === 'locked') setLocked(r as LockedExperience);
        else setData((r as { data: ShukriyaData }).data);
      })
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id]);

  const send = async () => {
    if (!message.trim()) return;
    setSending(true);
    setError('');
    try {
      await shukriyaAdd(id, { name: name.trim(), anonymous, message: message.trim() });
      setSent(true);
      setMessage('');
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setSending(false);
    }
  };

  if (error && !data && !locked) {
    return (
      <ExpShell title={L('Not here', 'یہاں نہیں')} emoji="💐">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  }
  if (!data && !locked) {
    return (
      <ExpShell title={L('Opening…', 'کھل رہا ہے…')} emoji="💐">
        <div className="h-56 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );
  }

  if (locked) return <SealedWall id={id} info={locked} />;

  return (
    <ExpShell
      title={
        data!.recipient
          ? L(`Shukriya, ${data!.recipient}`, `شکریہ، ${data!.recipient}`)
          : L('Shukriya', 'شکریہ')
      }
      subtitle={data!.from ? L(`from all of us, with love`, `ہم سب کی طرف سے، محبت کے ساتھ`) : undefined}
      emoji="💐"
      accent="#a34566"
    >
      <div className="columns-2 gap-2.5 [column-fill:_balance]">
        {(data!.messages ?? []).map((m, i) => (
          <div key={m.id} className="mb-2.5 break-inside-avoid">
            <WallCard msg={m} index={i} />
          </div>
        ))}
      </div>
      {(data!.messages ?? []).length === 0 && (
        <ExpCard>
          <p className="py-6 text-center text-[12px] opacity-55">
            {L('The wall is waiting for its first note.', 'دیوار پہلے پیغام کا انتظار کر رہی ہے۔')}
          </p>
        </ExpCard>
      )}
      <p className="mt-4 text-center text-[10px] opacity-45">
        <Lock className="mr-1 inline h-3 w-3" />
        {L(
          'Everyone can add a note while the wall is open.',
          'دیوار کھلی ہو تو ہر کوئی پیغام شامل کر سکتا ہے۔',
        )}
      </p>
      {sent && (
        <p className="mt-2 text-center text-[11px] font-semibold text-[#a34566]">
          {L('Added. Thank you!', 'شامل ہو گیا۔ شکریہ!')}
        </p>
      )}
      <ExpCard className="mt-4 space-y-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-45">
          {L('Leave a thank-you', 'شکریہ لکھیں')}
        </p>
        <Field label={L('Your name', 'آپ کا نام')}>
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 40))}
            disabled={anonymous}
            placeholder={anonymous ? L('Anonymous', 'گمنام') : L('Optional', 'اختیاری')}
          />
        </Field>
        <label className="flex items-center gap-2 text-[11px] font-medium opacity-70">
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
            className="h-4 w-4 accent-[#a34566]"
          />
          {L('Keep me anonymous', 'مجھے گمنام رکھیں')}
        </label>
        <Field label={L('Your thank-you', 'آپ کا شکریہ')} hint={`${message.length}/500`}>
          <textarea
            className={`${inputClass} min-h-[96px] resize-none`}
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, 500))}
            placeholder={L('Thank you for…', 'شکریہ کہ…')}
          />
        </Field>
        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void send()} disabled={sending || !message.trim()} accent="#a34566">
          <Heart className="h-4 w-4" />
          {sending ? L('Adding…', 'شامل ہو رہا ہے…') : L('Add to the wall', 'دیوار میں شامل کریں')}
        </PrimaryButton>
      </ExpCard>
    </ExpShell>
  );
}

function SealedWall({ id, info }: { id: string; info: LockedExperience }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const c = useCountdown(info.unlockAt);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [count, setCount] = useState(info.count ?? 0);
  const [error, setError] = useState('');

  const send = async () => {
    if (!message.trim()) return;
    setBusy(true);
    setError('');
    try {
      const r = await shukriyaAdd(id, { name: name.trim(), anonymous, message: message.trim() });
      setSent(true);
      setCount(r.count);
      setMessage('');
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ExpShell
      title={
        info.recipient
          ? L(`A wall for ${info.recipient}`, `${info.recipient} کے لیے دیوار`)
          : L('A sealed wall', 'ایک بند دیوار')
      }
      subtitle={L(
        'Leave a thank-you note. Nobody sees it — not even you — until it opens.',
        'شکریہ کا پیغام چھوڑیں۔ کھلنے تک کوئی نہیں دیکھے گا، آپ بھی نہیں۔',
      )}
      emoji="🔒"
      accent="#a34566"
    >
      <div className="rounded-[26px] border border-[#a34566]/25 bg-[#a34566]/5 p-5 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] opacity-55">
          {L('Opens in', 'کھلے گا')}
        </p>
        <div className="mt-2 flex items-center justify-center gap-2 text-[#6d2f47]">
          {[
            { v: c.days, l: L('days', 'دن') },
            { v: c.hours, l: L('hrs', 'گھنٹے') },
            { v: c.minutes, l: L('min', 'منٹ') },
            { v: c.seconds, l: L('sec', 'سیکنڈ') },
          ].map((b) => (
            <div key={b.l} className="min-w-[52px] rounded-xl bg-white/70 px-2 py-1.5">
              <p className="text-[20px] font-semibold tabular-nums leading-none">{b.v}</p>
              <p className="mt-1 text-[9px] uppercase tracking-[0.1em] opacity-55">{b.l}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] opacity-55">
          {count} {L('notes already inside', 'پیغام پہلے ہی اندر ہیں')}
        </p>
      </div>

      <ExpCard className="mt-3 space-y-3">
        {sent ? (
          <div className="py-4 text-center">
            <Heart className="mx-auto h-7 w-7 text-[#a34566]" />
            <p className="mt-2 text-[13px] font-semibold text-[#6d2f47]">
              {L('Your note is in the wall.', 'آپ کا پیغام دیوار میں شامل ہو گیا۔')}
            </p>
            <p className="mt-1 text-[11px] opacity-55">
              {L('You can add another one if you like.', 'چاہیں تو ایک اور بھی لکھیں۔')}
            </p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="mt-3 min-h-[40px] rounded-full border border-[#a34566]/30 px-4 text-[11px] font-semibold text-[#a34566]"
            >
              {L('Write another', 'ایک اور لکھیں')}
            </button>
          </div>
        ) : (
          <>
            <Field label={L('Your name', 'آپ کا نام')}>
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 40))}
                disabled={anonymous}
                placeholder={anonymous ? L('Anonymous', 'گمنام') : L('Optional', 'اختیاری')}
              />
            </Field>
            <label className="flex items-center gap-2 text-[11px] font-medium opacity-70">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                className="h-4 w-4 accent-[#a34566]"
              />
              {L('Keep me anonymous', 'مجھے گمنام رکھیں')}
            </label>
            <Field label={L('Your thank-you', 'آپ کا شکریہ')} hint={`${message.length}/500`}>
              <textarea
                className={`${inputClass} min-h-[110px] resize-none`}
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, 500))}
                placeholder={L('Thank you for…', 'شکریہ کہ…')}
              />
            </Field>
            {error && <ExpError message={error} />}
            <PrimaryButton onClick={() => void send()} disabled={busy || !message.trim()} accent="#a34566">
              <Heart className="h-4 w-4" />
              {busy ? L('Adding…', 'شامل ہو رہا ہے…') : L('Add to the wall', 'دیوار میں شامل کریں')}
            </PrimaryButton>
          </>
        )}
      </ExpCard>
    </ExpShell>
  );
}

function ShukriyaHost({ id, token }: { id: string; token: string }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [data, setData] = useState<ShukriyaData | null>(null);
  const [error, setError] = useState('');
  const c = useCountdown(data?.revealAt ?? Date.now());

  const load = useCallback(() => {
    shukriyaHost(id, token)
      .then((r) => setData(r.data as unknown as ShukriyaData))
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id, token]);

  useEffect(load, [load]);

  const remove = async (messageId: string) => {
    try {
      await shukriyaDelete(id, messageId, token);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    }
  };

  const sealed = data ? data.revealAt > Date.now() : false;

  if (error && !data)
    return (
      <ExpShell title={L('Host link', 'ہوسٹ لنک')} emoji="🔐">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  if (!data)
    return (
      <ExpShell title={L('Loading the wall…', 'دیوار لوڈ ہو رہی ہے…')} emoji="🔐">
        <div className="h-48 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  return (
    <ExpShell
      title={L('The wall, as host', 'دیوار، بطور ہوسٹ')}
      subtitle={data.recipient}
      emoji="🔐"
      accent="#a34566"
    >
      <div className="mb-3 flex items-center justify-between rounded-2xl bg-white/60 px-4 py-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-55">
          {L('Messages', 'پیغامات')}
        </span>
        <span className="text-[20px] font-semibold text-[#6d2f47]">{data.messages.length}</span>
      </div>
      {sealed && !c.done && (
        <div className="mb-3 rounded-2xl border border-[#a34566]/25 bg-[#a34566]/5 px-4 py-3 text-[11px] font-medium text-[#6d2f47]">
          {L('Sealed for everyone else. It opens in', 'باقی سب کے لیے بند ہے۔ کھلے گا')} {c.days}d {c.hours}h{' '}
          {c.minutes}m
        </div>
      )}
      <div className="columns-2 gap-2.5">
        <AnimatePresence>
          {data.messages.map((m, i) => (
            <div key={m.id} className="mb-2.5 break-inside-avoid">
              <div className="relative">
                <WallCard msg={m} index={i} />
                <button
                  type="button"
                  onClick={() => void remove(m.id)}
                  aria-label={L('Remove message', 'پیغام ہٹائیں')}
                  className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white/70 text-[#a34566]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </AnimatePresence>
      </div>
      {data.messages.length === 0 && (
        <ExpCard>
          <p className="py-6 text-center text-[12px] opacity-55">
            {L('No notes yet.', 'ابھی کوئی پیغام نہیں۔')}
          </p>
        </ExpCard>
      )}
    </ExpShell>
  );
}
