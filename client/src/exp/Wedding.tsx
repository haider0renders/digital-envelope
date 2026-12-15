import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Copy, ExternalLink, MapPin, Users } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { createExperience, getExperience, weddingHost, weddingRsvp } from '@/lib/experiences';
import {
  ExpShell,
  ExpCard,
  Field,
  PrimaryButton,
  ShareBox,
  ExpError,
  inputClass,
} from '@/components/ExpLayout';
import { useCopy } from '@/lib/useCopy';
import type { Rsvp, WeddingData, WeddingEventKind } from '@shared/experiences';

const EVENT_META: Record<WeddingEventKind, { emoji: string; en: string; ur: string }> = {
  nikah: { emoji: '🤲', en: 'Nikah', ur: 'نکاح' },
  mehndi: { emoji: '🌿', en: 'Mehndi', ur: 'مہندی' },
  barat: { emoji: '🐎', en: 'Barat', ur: 'بارات' },
  walima: { emoji: '🍽️', en: 'Walima', ur: 'ولیمہ' },
};

export default function Wedding() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  if (id && params.get('token')) return <WeddingHost id={id} token={params.get('token')!} />;
  if (id) return <WeddingView id={id} />;
  return <WeddingCreate />;
}

interface DraftEvent {
  kind: WeddingEventKind;
  enabled: boolean;
  date: string;
  venue: string;
  mapsUrl: string;
  note: string;
}

function toLocal(ms: number) {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function WeddingCreate() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [couple, setCouple] = useState('');
  const [message, setMessage] = useState('');
  const [dressCode, setDressCode] = useState('');
  const [events, setEvents] = useState<DraftEvent[]>([
    {
      kind: 'nikah',
      enabled: true,
      date: toLocal(Date.now() + 7 * 86400000),
      venue: '',
      mapsUrl: '',
      note: '',
    },
    {
      kind: 'mehndi',
      enabled: false,
      date: toLocal(Date.now() + 6 * 86400000),
      venue: '',
      mapsUrl: '',
      note: '',
    },
    {
      kind: 'barat',
      enabled: true,
      date: toLocal(Date.now() + 8 * 86400000),
      venue: '',
      mapsUrl: '',
      note: '',
    },
    {
      kind: 'walima',
      enabled: false,
      date: toLocal(Date.now() + 9 * 86400000),
      venue: '',
      mapsUrl: '',
      note: '',
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ url: string; hostUrl?: string } | null>(null);

  const update = (i: number, patch: Partial<DraftEvent>) =>
    setEvents((list) => list.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));

  const create = async () => {
    if (!couple.trim()) {
      setError(L('Add the couple’s names.', 'دلہا دلہن کے نام لکھیں۔'));
      return;
    }
    const chosen = events.filter((e) => e.enabled);
    if (!chosen.length) {
      setError(L('Pick at least one event.', 'کم از کم ایک تقریب منتخب کریں۔'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await createExperience('wedding', {
        couple,
        message,
        dressCode,
        events: chosen.map((e) => ({
          kind: e.kind,
          enabled: true,
          date: new Date(e.date).getTime(),
          venue: e.venue,
          mapsUrl: /^https?:\/\//.test(e.mapsUrl) ? e.mapsUrl : '',
          note: e.note,
        })),
      });
      setResult({ url: res.url, hostUrl: res.hostUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <ExpShell title={L('Your invitation is ready', 'آپ کا دعوت نامہ تیار ہے')} emoji="💍">
        <div className="space-y-3">
          <ShareBox url={result.url} label={L('Invitation link', 'دعوت نامے کا لنک')} />
          {result.hostUrl && (
            <div className="rounded-[22px] border border-[#c9506f]/30 bg-[#c9506f]/5 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a34566]">
                {L('Private host link', 'نجی ہوسٹ لنک')}
              </p>
              <p className="mt-1 text-[11px] leading-snug opacity-65">
                {L(
                  'Only you can see the RSVP list. Keep this link private.',
                  'آر ایس وی پی فہرست صرف آپ دیکھ سکتے ہیں۔ یہ لنک خفیہ رکھیں۔',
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
      title={L('A Wedding Invitation', 'شادی کا دعوت نامہ')}
      subtitle={L(
        'A soft, shareable card with events and an RSVP list only you can see.',
        'ایک نرم، شیئر ہونے والا کارڈ، تقریبات اور ایک نجی آر ایس وی پی فہرست۔',
      )}
      emoji="💍"
    >
      <ExpCard className="space-y-4">
        <Field label={L('Couple', 'دلہا دلہن')}>
          <input
            className={inputClass}
            value={couple}
            onChange={(e) => setCouple(e.target.value.slice(0, 80))}
            placeholder={L('Ayesha & Hamza', 'عائشہ اور حمزہ')}
          />
        </Field>
        <Field label={L('Message', 'پیغام')}>
          <textarea
            className={`${inputClass} min-h-[90px] resize-none`}
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, 1200))}
            placeholder={L('With the blessings of our families…', 'اپنے خاندانوں کی دعاؤں کے ساتھ…')}
          />
        </Field>
        <Field label={L('Dress code', 'ڈریس کوڈ')}>
          <input
            className={inputClass}
            value={dressCode}
            onChange={(e) => setDressCode(e.target.value.slice(0, 160))}
            placeholder={L('Traditional, in shades of gold', 'روایتی، سنہری رنگوں میں')}
          />
        </Field>

        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-50">
            {L('Events', 'تقریبات')}
          </p>
          {events.map((ev, i) => {
            const meta = EVENT_META[ev.kind];
            return (
              <div key={ev.kind} className="rounded-2xl border border-[#5b2c45]/12 bg-white/50 p-3">
                <button
                  type="button"
                  onClick={() => update(i, { enabled: !ev.enabled })}
                  className="flex w-full items-center justify-between gap-2"
                >
                  <span className="text-[13px] font-semibold">
                    {meta.emoji} {lang === 'ur' ? meta.ur : meta.en}
                  </span>
                  <span
                    className={`grid h-6 w-6 place-items-center rounded-full border ${ev.enabled ? 'border-[#c9506f] bg-[#c9506f] text-white' : 'border-[#5b2c45]/25'}`}
                  >
                    {ev.enabled && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
                {ev.enabled && (
                  <div className="mt-2 space-y-2">
                    <input
                      type="datetime-local"
                      className={inputClass}
                      value={ev.date}
                      onChange={(e) => update(i, { date: e.target.value })}
                    />
                    <input
                      className={inputClass}
                      value={ev.venue}
                      onChange={(e) => update(i, { venue: e.target.value.slice(0, 160) })}
                      placeholder={L('Venue', 'مقام')}
                    />
                    <input
                      className={inputClass}
                      value={ev.mapsUrl}
                      onChange={(e) => update(i, { mapsUrl: e.target.value })}
                      placeholder={L('Google Maps link (optional)', 'گوگل میپس لنک (اختیاری)')}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void create()} disabled={busy}>
          {busy ? L('Preparing…', 'تیار ہو رہا ہے…') : L('Create the invitation', 'دعوت نامہ بنائیں')}
        </PrimaryButton>
      </ExpCard>
    </ExpShell>
  );
}

function useCountdown(target: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);
  const diff = target - now;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  return { days, hours, past: diff <= 0 };
}

function EventCard({ ev, lang }: { ev: WeddingData['events'][number]; lang: string }) {
  const meta = EVENT_META[ev.kind];
  const { days, hours, past } = useCountdown(ev.date);
  const dateText = new Date(ev.date).toLocaleString(lang === 'ur' ? 'ur-PK' : undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  return (
    <div className="rounded-2xl border border-[#b97254]/25 bg-white/55 p-4">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-[#6d3f31]">
          {meta.emoji} {lang === 'ur' ? meta.ur : meta.en}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a3685a]">
          {past ? (lang === 'ur' ? 'ہو گیا' : 'done') : days > 0 ? `${days}d ${hours}h` : `${hours}h`}
        </span>
      </div>
      <p className="mt-1 text-[12px] font-medium text-[#5a4038]">{dateText}</p>
      {ev.venue && (
        <p className="mt-1 flex items-start gap-1 text-[11px] leading-snug text-[#8a6254]">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0" /> {ev.venue}
        </p>
      )}
      {ev.note && <p className="mt-1 text-[11px] italic text-[#8a6254]">{ev.note}</p>}
      {ev.mapsUrl && (
        <a
          href={ev.mapsUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#b97254] underline underline-offset-2"
        >
          <ExternalLink className="h-3 w-3" /> {lang === 'ur' ? 'نقشہ' : 'Map'}
        </a>
      )}
    </div>
  );
}

function WeddingView({ id }: { id: string }) {
  const { lang } = useI18n();
  const [data, setData] = useState<(WeddingData & { rsvpCount: number }) | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [guests, setGuests] = useState(1);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);

  useEffect(() => {
    getExperience<WeddingData & { rsvpCount: number }>('wedding', id)
      .then((r) => setData(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id]);

  const send = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await weddingRsvp(id, { name: name.trim(), guests, message: note.trim() });
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  if (error)
    return (
      <ExpShell title={L('Not here', 'یہاں نہیں')} emoji="💍">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  if (!data)
    return (
      <ExpShell title={L('Opening…', 'کھل رہا ہے…')} emoji="💍">
        <div className="h-64 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  return (
    <ExpShell title={data.couple} subtitle={data.dressCode} emoji="💍" accent="#b97254">
      <div className="space-y-3">
        <div
          className="relative overflow-hidden rounded-[30px] border border-white/60 p-6 text-center shadow-soft"
          style={{ background: 'linear-gradient(160deg,#fbeadf,#f4d3c0 60%,#e9b79e)', color: '#4a2c26' }}
        >
          <div className="pointer-events-none absolute inset-3 rounded-[22px] border border-[#b97254]/30" />
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#8f6254]">
            {L('Together with their families', 'اپنے خاندانوں کے ساتھ')}
          </p>
          <p className="mt-3 font-serif-display text-[30px] font-semibold leading-tight">{data.couple}</p>
          {data.message && (
            <p className="mx-auto mt-3 max-w-[300px] text-[12.5px] leading-relaxed text-[#6d4a3d]">
              {data.message}
            </p>
          )}
          <p className="mt-4 text-[10px] uppercase tracking-[0.2em] text-[#8f6254]">
            {L('invite you to celebrate', 'آپ کو تقریب میں مدعو کرتے ہیں')}
          </p>
        </div>

        {data.events.map((ev) => (
          <EventCard key={ev.id} ev={ev} lang={lang} />
        ))}

        {sent ? (
          <ExpCard>
            <p className="text-center font-serif-display text-[20px] font-semibold text-[#6d3f31]">
              {L('Thank you!', 'شکریہ!')}
            </p>
            <p className="mt-1 text-center text-[12px] text-[#8a6254]">
              {L('Your RSVP is with the host.', 'آپ کی حاضری ہوسٹ کو مل گئی ہے۔')}
            </p>
          </ExpCard>
        ) : (
          <ExpCard>
            <p className="font-serif-display text-[18px] font-semibold text-[#6d3f31]">
              {L('Will you join us?', 'کیا آپ تشریف لائیں گے؟')}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#a3685a]">
              <Users className="h-3 w-3" /> {data.rsvpCount} {L('already RSVP’d', 'پہلے ہی جواب دے چکے')}
            </p>
            <div className="mt-3 space-y-2">
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 40))}
                placeholder={L('Your name', 'آپ کا نام')}
              />
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-[#6d4a3d]">{L('Guests', 'مہمان')}</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  className={`${inputClass} w-20`}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                />
              </div>
              <input
                className={inputClass}
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 300))}
                placeholder={L('A little note (optional)', 'ایک چھوٹا پیغام (اختیاری)')}
              />
              <PrimaryButton onClick={() => void send()} disabled={busy || !name.trim()} accent="#b97254">
                {busy ? L('Sending…', 'بھیج رہے ہیں…') : L('Send RSVP', 'حاضری بھیجیں')}
              </PrimaryButton>
            </div>
          </ExpCard>
        )}
      </div>
    </ExpShell>
  );
}

function WeddingHost({ id, token }: { id: string; token: string }) {
  const { lang } = useI18n();
  const { copied, copy } = useCopy();
  const [data, setData] = useState<WeddingData | null>(null);
  const [error, setError] = useState('');
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);

  useEffect(() => {
    weddingHost(id, token)
      .then((r) => setData(r.data as unknown as WeddingData))
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id, token]);

  const totals = useMemo(() => {
    const list = data?.rsvps ?? [];
    return { people: list.length, guests: list.reduce((n, r) => n + r.guests, 0) };
  }, [data]);

  if (error)
    return (
      <ExpShell title={L('Host link', 'ہوسٹ لنک')} emoji="🔐">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  if (!data)
    return (
      <ExpShell title={L('Loading RSVPs…', 'حاضری لوڈ ہو رہی ہے…')} emoji="🔐">
        <div className="h-48 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  return (
    <ExpShell title={L('RSVP list', 'حاضری کی فہرست')} subtitle={data.couple} emoji="🔐" accent="#b97254">
      <div className="mb-3 grid grid-cols-2 gap-2">
        <ExpCard className="!p-4 text-center">
          <p className="text-[26px] font-semibold">{totals.people}</p>
          <p className="text-[10px] uppercase tracking-[0.14em] opacity-50">{L('Replies', 'جوابات')}</p>
        </ExpCard>
        <ExpCard className="!p-4 text-center">
          <p className="text-[26px] font-semibold">{totals.guests}</p>
          <p className="text-[10px] uppercase tracking-[0.14em] opacity-50">{L('Guests', 'مہمان')}</p>
        </ExpCard>
      </div>
      <ExpCard className="space-y-2">
        {(data.rsvps ?? []).length === 0 && (
          <p className="py-6 text-center text-[12px] opacity-55">
            {L('No replies yet.', 'ابھی کوئی جواب نہیں۔')}
          </p>
        )}
        {(data.rsvps ?? []).map((r: Rsvp) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start justify-between gap-3 rounded-xl bg-white/60 px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold">{r.name}</p>
              {r.message && <p className="mt-0.5 text-[11px] leading-snug opacity-65">{r.message}</p>}
            </div>
            <span className="shrink-0 rounded-full bg-[#b97254]/15 px-2 py-0.5 text-[10px] font-semibold">
              {r.guests}
            </span>
          </motion.div>
        ))}
      </ExpCard>
      <button
        type="button"
        onClick={() => void copy(window.location.href)}
        className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-[#b97254]/30 text-[12px] font-semibold text-[#6d3f31]"
      >
        <Copy className="h-3.5 w-3.5" />{' '}
        {copied ? L('Copied', 'کاپی ہو گیا') : L('Copy host link', 'ہوسٹ لنک کاپی کریں')}
      </button>
    </ExpShell>
  );
}
