import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Copy, Gift, Link2, Plus, Shuffle, Sparkles, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  createExperience,
  getExperience,
  santaDraw,
  santaHost,
  santaParticipant,
  type SantaLink,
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
import { useCopy } from '@/lib/useCopy';

export default function Santa() {
  const { id, token } = useParams<{ id: string; token: string }>();
  const [params] = useSearchParams();
  if (id && token) return <SantaParticipant id={id} token={token} />;
  if (id && params.get('token')) return <SantaHost id={id} token={params.get('token')!} />;
  if (id) return <SantaWaiting id={id} />;
  return <SantaCreate />;
}

interface Exclusion {
  a: string;
  b: string;
}

function SantaCreate() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [raw, setRaw] = useState('');
  const [label, setLabel] = useState<'santa' | 'qurrah'>('santa');
  const [budget, setBudget] = useState('');
  const [deadline, setDeadline] = useState('');
  const [exclusions, setExclusions] = useState<Exclusion[]>([]);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ url: string; hostUrl?: string } | null>(null);

  const names = useMemo(
    () =>
      raw
        .split('\n')
        .map((n) => n.trim())
        .filter(Boolean)
        .slice(0, 30),
    [raw],
  );

  const addPair = () => {
    if (!a || !b || a === b) return;
    if (exclusions.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return;
    setExclusions((list) => [...list, { a, b }]);
    setA('');
    setB('');
  };

  const create = async () => {
    if (names.length < 3) {
      setError(L('Add at least 3 people, one per line.', 'کم از کم 3 نام لکھیں، ہر لائن میں ایک۔'));
      return;
    }
    const exclusionsIdx: [number, number][] = [];
    for (const pair of exclusions) {
      const ia = names.indexOf(pair.a);
      const ib = names.indexOf(pair.b);
      if (ia >= 0 && ib >= 0 && ia !== ib) exclusionsIdx.push([ia, ib]);
    }
    setBusy(true);
    setError('');
    try {
      const res = await createExperience('santa', {
        label,
        budget,
        deadline,
        participants: names,
        exclusions: exclusionsIdx,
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
      <ExpShell title={L('Your draw is ready', 'قرعہ اندازی تیار ہے')} emoji="🎅">
        <div className="space-y-3">
          <ExpCard>
            <p className="text-[12px] leading-snug opacity-70">
              {L(
                'Open your private host link, press draw, then send each person their own link. Nobody sees anyone else’s match — not even you.',
                'اپنا نجی ہوسٹ لنک کھولیں، ڈرا دبائیں، پھر ہر شخص کو اُس کا اپنا لنک بھیجیں۔ کوئی کسی کا جفت نہیں دیکھ سکے گا، آپ بھی نہیں۔',
              )}
            </p>
          </ExpCard>
          <ShareBox url={result.url} label={L('Group link', 'گروپ لنک')} />
          {result.hostUrl && (
            <div className="rounded-[22px] border border-[#c9506f]/30 bg-[#c9506f]/5 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a34566]">
                {L('Private host link', 'نجی ہوسٹ لنک')}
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
      title={L('Secret Santa', 'خفیہ سانتا')}
      subtitle={L(
        'A fair draw where nobody can be matched with themselves or their partner.',
        'ایک منصفانہ قرعہ اندازی — کوئی اپنے آپ یا اپنے ساتھی کے ساتھ نہیں جڑے گا۔',
      )}
      emoji="🎅"
      accent="#c0392b"
    >
      <ExpCard className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(['santa', 'qurrah'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setLabel(k)}
              className="rounded-2xl border px-3 py-2.5 text-[12px] font-semibold transition"
              style={{
                borderColor: label === k ? '#c0392b' : 'rgba(91,44,69,0.14)',
                background: label === k ? '#c0392b14' : 'rgba(255,255,255,0.6)',
              }}
            >
              {k === 'santa' ? L('🎅 Secret Santa', '🎅 سیکرٹ سانتا') : L('🕌 Qurrah', '🕌 قرعہ')}
            </button>
          ))}
        </div>

        <Field
          label={L('People', 'افراد')}
          hint={L('One name per line, 3–30 people.', 'ہر لائن میں ایک نام، 3 سے 30 افراد۔')}
        >
          <textarea
            className={`${inputClass} min-h-[130px] resize-none`}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={L('Ayesha\nHamza\nZara\nBilal', 'عائشہ\nحمزہ\nزارا\nبلال')}
          />
        </Field>
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-45">
          {names.length} {L('people', 'افراد')}
        </p>

        <div className="grid grid-cols-2 gap-2">
          <Field label={L('Budget', 'بجٹ')}>
            <input
              className={inputClass}
              value={budget}
              onChange={(e) => setBudget(e.target.value.slice(0, 80))}
              placeholder={L('Rs 1,500', 'روپے 1,500')}
            />
          </Field>
          <Field label={L('Deadline', 'آخری تاریخ')}>
            <input
              className={inputClass}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value.slice(0, 80))}
              placeholder={L('24 Dec', '24 دسمبر')}
            />
          </Field>
        </div>

        {names.length >= 3 && (
          <div className="rounded-2xl border border-[#5b2c45]/12 bg-white/45 p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-50">
              {L('Keep apart (optional)', 'الگ رکھیں (اختیاری)')}
            </p>
            <div className="mt-2 flex items-center gap-1.5">
              <select
                className={`${inputClass} !px-2 !py-2 text-[12px]`}
                value={a}
                onChange={(e) => setA(e.target.value)}
              >
                <option value="">{L('person', 'شخص')}</option>
                {names.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <span className="text-[11px] opacity-50">≠</span>
              <select
                className={`${inputClass} !px-2 !py-2 text-[12px]`}
                value={b}
                onChange={(e) => setB(e.target.value)}
              >
                <option value="">{L('person', 'شخص')}</option>
                {names.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addPair}
                aria-label={L('Add pair', 'جوڑ شامل کریں')}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#c0392b] text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {exclusions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {exclusions.map((p) => (
                  <span
                    key={`${p.a}-${p.b}`}
                    className="inline-flex items-center gap-1 rounded-full bg-[#c0392b]/10 px-2 py-1 text-[10px] font-semibold text-[#a33224]"
                  >
                    {p.a} ≠ {p.b}
                    <button
                      type="button"
                      onClick={() => setExclusions((list) => list.filter((x) => x !== p))}
                      aria-label={L('Remove', 'ہٹائیں')}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void create()} disabled={busy} accent="#c0392b">
          <Gift className="h-4 w-4" />
          {busy ? L('Preparing…', 'تیار ہو رہا ہے…') : L('Create the draw', 'قرعہ اندازی بنائیں')}
        </PrimaryButton>
      </ExpCard>
    </ExpShell>
  );
}

function SantaWaiting({ id }: { id: string }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [info, setInfo] = useState<{
    label: string;
    budget: string;
    deadline: string;
    participantCount: number;
    drawn: boolean;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getExperience<{
      label: string;
      budget: string;
      deadline: string;
      participantCount: number;
      drawn: boolean;
    }>('santa', id)
      .then((r) => setInfo(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id]);

  if (error)
    return (
      <ExpShell title={L('Not here', 'یہاں نہیں')} emoji="🎅">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  if (!info)
    return (
      <ExpShell title={L('Opening…', 'کھل رہا ہے…')} emoji="🎅">
        <div className="h-52 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  return (
    <ExpShell
      title={info.label === 'qurrah' ? L('A Qurrah draw', 'قرعہ اندازی') : L('Secret Santa', 'خفیہ سانتا')}
      subtitle={L(
        'The host will send you a private link with your match.',
        'ہوسٹ آپ کو آپ کے جفت کا نجی لنک بھیجے گا۔',
      )}
      emoji={info.label === 'qurrah' ? '🕌' : '🎅'}
      accent="#c0392b"
    >
      <ExpCard className="text-center">
        <motion.div
          animate={{ rotate: [0, -6, 6, 0] }}
          transition={{ duration: 4, repeat: Infinity }}
          className="text-[56px]"
        >
          {info.drawn ? '🎁' : '🎅'}
        </motion.div>
        <p className="mt-2 font-serif-display text-[20px] font-semibold text-[#6d3f31]">
          {info.drawn
            ? L('The draw has happened!', 'قرعہ اندازی ہو چکی ہے!')
            : L('Waiting for the draw', 'قرعہ اندازی کا انتظار')}
        </p>
        <p className="mt-1 text-[12px] leading-snug opacity-65">
          {info.drawn
            ? L(
                'Ask the host for your private link — it is the only way to see your match.',
                'اپنے نجی لنک کے لیے ہوسٹ سے پوچھیں — صرف اسی سے آپ اپنا جفت دیکھ سکتے ہیں۔',
              )
            : L(
                'Everyone’s names are in. The host presses draw when the group is ready.',
                'سب کے نام شامل ہیں۔ گروپ تیار ہونے پر ہوسٹ ڈرا دبائے گا۔',
              )}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-left">
          {info.budget && <MiniStat label={L('Budget', 'بجٹ')} value={info.budget} />}
          {info.deadline && <MiniStat label={L('Deadline', 'آخری تاریخ')} value={info.deadline} />}
          <MiniStat label={L('People', 'افراد')} value={String(info.participantCount)} />
        </div>
      </ExpCard>
    </ExpShell>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/60 px-3 py-2">
      <p className="text-[9px] font-bold uppercase tracking-[0.14em] opacity-45">{label}</p>
      <p className="mt-0.5 truncate text-[12px] font-semibold">{value}</p>
    </div>
  );
}

function SantaHost({ id, token }: { id: string; token: string }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const { copied, copy } = useCopy();
  const [data, setData] = useState<{
    label: string;
    budget: string;
    deadline: string;
    drawn: boolean;
    participants: SantaLink[];
  } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    santaHost(id, token)
      .then((r) => setData(r.data as unknown as typeof data))
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id, token]);

  const draw = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await santaDraw(id, token);
      setData((d) => (d ? { ...d, drawn: true, participants: res.participants } : d));
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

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
      <ExpShell title={L('Loading…', 'لوڈ ہو رہا ہے…')} emoji="🔐">
        <div className="h-48 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  return (
    <ExpShell
      title={L('Host panel', 'ہوسٹ پینل')}
      subtitle={data.label === 'qurrah' ? L('Qurrah draw', 'قرعہ اندازی') : L('Secret Santa', 'خفیہ سانتا')}
      emoji="🔐"
      accent="#c0392b"
    >
      <div className="mb-3 grid grid-cols-2 gap-2">
        <ExpCard className="!p-4 text-center">
          <p className="text-[24px] font-semibold">{data.participants.length}</p>
          <p className="text-[9px] uppercase tracking-[0.14em] opacity-50">{L('people', 'افراد')}</p>
        </ExpCard>
        <ExpCard className="!p-4 text-center">
          <p className="text-[24px] font-semibold">{data.drawn ? L('done', 'ہو گیا') : '—'}</p>
          <p className="text-[9px] uppercase tracking-[0.14em] opacity-50">{L('draw', 'ڈرا')}</p>
        </ExpCard>
      </div>

      {!data.drawn ? (
        <PrimaryButton onClick={() => void draw()} disabled={busy} accent="#c0392b">
          <Shuffle className="h-4 w-4" />
          {busy ? L('Shuffling…', 'مکس کر رہے ہیں…') : L('Draw the names', 'نام نکالیں')}
        </PrimaryButton>
      ) : (
        <ExpCard className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-50">
            {L('Send each person their private link', 'ہر شخص کو اُس کا نجی لنک بھیجیں')}
          </p>
          {data.participants.map((p) => (
            <div key={p.id} className="flex items-center gap-2 rounded-xl bg-white/60 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{p.name}</span>
              <button
                type="button"
                onClick={() => void copy(p.url)}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-[#c0392b]/30 px-3 text-[10px] font-semibold text-[#a33224]"
              >
                <Copy className="h-3 w-3" /> {L('Copy', 'کاپی')}
              </button>
            </div>
          ))}
          <p className="pt-1 text-[10px] leading-snug opacity-50">
            <Link2 className="mr-1 inline h-3 w-3" />
            {copied
              ? L('Copied to clipboard.', 'کلپ بورڈ میں کاپی ہو گیا۔')
              : L(
                  'Each link only reveals that one person’s match.',
                  'ہر لنک صرف اُس ایک شخص کا جفت دکھاتا ہے۔',
                )}
          </p>
        </ExpCard>
      )}
      {error && (
        <div className="mt-3">
          <ExpError message={error} />
        </div>
      )}
    </ExpShell>
  );
}

function SantaParticipant({ id, token }: { id: string; token: string }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [data, setData] = useState<Awaited<ReturnType<typeof santaParticipant>> | null>(null);
  const [error, setError] = useState('');
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    santaParticipant(id, token)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id, token]);

  if (error)
    return (
      <ExpShell title={L('Private link', 'نجی لنک')} emoji="🎁">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  if (!data)
    return (
      <ExpShell title={L('Opening…', 'کھل رہا ہے…')} emoji="🎁">
        <div className="h-52 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  if (data.status === 'waiting') {
    return (
      <ExpShell title={L(`Hello, ${data.name}`, `خوش آمدید، ${data.name}`)} emoji="⏳" accent="#c0392b">
        <ExpCard className="text-center">
          <span className="text-[52px]">⏳</span>
          <p className="mt-2 font-serif-display text-[20px] font-semibold text-[#6d3f31]">
            {L('Not drawn yet', 'ابھی قرعہ نہیں ہوا')}
          </p>
          <p className="mt-1 text-[12px] opacity-65">
            {L(
              'Keep this link. It will show your match the moment the host draws.',
              'یہ لنک سنبھال کر رکھیں۔ ہوسٹ کے ڈرا کرتے ہی آپ کا جفت یہاں نظر آئے گا۔',
            )}
          </p>
        </ExpCard>
      </ExpShell>
    );
  }

  return (
    <ExpShell
      title={
        data.label === 'qurrah' ? L('Your Qurrah', 'آپ کا قرعہ') : L('Your Secret Santa', 'آپ کا خفیہ سانتا')
      }
      subtitle={L(`A private reveal for ${data.name}`, `${data.name} کے لیے نجی انکشاف`)}
      emoji="🎁"
      accent="#c0392b"
    >
      <div
        className="relative overflow-hidden rounded-[30px] border border-white/60 p-6 text-center shadow-soft"
        style={{ background: 'linear-gradient(160deg,#fff7e8,#ffe3d3 60%,#ffcfc0)', color: '#5a2a24' }}
      >
        {!revealed ? (
          <>
            <motion.div
              animate={{ rotate: [0, -5, 5, 0] }}
              transition={{ duration: 4, repeat: Infinity }}
              className="text-[64px]"
            >
              🎁
            </motion.div>
            <p className="mt-3 text-[12px] opacity-70">
              {L('Tap when you are ready. It is a surprise.', 'تیار ہوں تو دبائیں۔ یہ ایک سرپرائز ہے۔')}
            </p>
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-full px-6 text-[13px] font-semibold text-white"
              style={{ background: '#c0392b' }}
            >
              <Sparkles className="h-4 w-4" /> {L('Reveal my match', 'میرا جفت دکھائیں')}
            </button>
          </>
        ) : (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] opacity-55">
              {L('You are gifting', 'آپ تحفہ دیں گے')}
            </p>
            <p className="mt-2 font-serif-display text-[32px] font-semibold leading-tight">{data.match}</p>
            <div className="mx-auto mt-4 flex max-w-[280px] flex-col gap-2 text-left">
              {data.budget && <MiniStat label={L('Budget', 'بجٹ')} value={data.budget} />}
              {data.deadline && <MiniStat label={L('Deadline', 'آخری تاریخ')} value={data.deadline} />}
            </div>
            <p className="mt-4 text-[11px] leading-snug opacity-60">
              {L(
                'Screenshot it, then close the tab. Nobody else should see this.',
                'اسکرین شاٹ لیں، پھر ٹیب بند کر دیں۔ کوئی اور یہ نہ دیکھے۔',
              )}
            </p>
            <p className="mt-3 text-[10px] opacity-45">
              {L('Giver:', 'دینے والا:')} {data.name}
            </p>
          </motion.div>
        )}
      </div>
    </ExpShell>
  );
}
