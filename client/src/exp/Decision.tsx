import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, RotateCcw, Sparkles, Timer, Trophy } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { createExperience, decisionClose, decisionVote, deviceId } from '@/lib/experiences';
import {
  ExpShell,
  ExpCard,
  Field,
  PrimaryButton,
  ShareBox,
  ExpError,
  inputClass,
} from '@/components/ExpLayout';
import type { DecisionOption } from '@shared/experiences';
interface PublicDecision {
  question: string;
  options: DecisionOption[];
  counts: Record<string, number>;
  totalVotes: number;
}

const EMOJIS = ['🍕', '🍔', '🌮', '🍣', '☕', '🎬', '🏖️', '🎮', '📚', '🛍️', '🌸', '✨'];

export default function Decision() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  if (id) return <DecisionView id={id} hostToken={params.get('token') ?? undefined} />;
  return <DecisionCreate />;
}

function DecisionCreate() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<{ label: string; emoji: string }[]>([
    { label: '', emoji: '🍕' },
    { label: '', emoji: '🍔' },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ url: string; hostUrl?: string } | null>(null);
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);

  const create = async () => {
    const cleaned = options
      .map((o) => ({ label: o.label.trim(), emoji: o.emoji }))
      .filter((o) => o.label.length > 0);
    if (question.trim().length < 2 || cleaned.length < 2) {
      setError(L('Add a question and at least 2 options.', 'سوال اور کم از کم 2 آپشن شامل کریں۔'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await createExperience('decision', { question, options: cleaned });
      setResult({ url: res.url, hostUrl: res.hostUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <ExpShell title={L('The poll is open', 'پول کھل گیا')} emoji="🎯">
        <div className="space-y-3">
          <ShareBox url={result.url} label={L('Send it to the group', 'گروپ میں بھیجیں')} />
          {result.hostUrl && (
            <div className="rounded-[22px] border border-[#2f6fb0]/30 bg-[#2f6fb0]/5 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#22548a]">
                {L('Host link', 'ہوسٹ لنک')}
              </p>
              <p className="mt-1 text-[11px] opacity-65">
                {L('Close the poll and see the spindle tiebreak.', 'پول بند کریں اور ٹائی بریک دیکھیں۔')}
              </p>
              <a
                href={result.hostUrl}
                className="mt-2 block break-all text-[11px] font-semibold text-[#22548a] underline underline-offset-2"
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
      title={L('Decision Maker', 'فیصلہ ساز')}
      subtitle={L(
        'A 6-hour poll with swipe voting. Ties get a spindle.',
        '6 گھنٹے کا پول، سوائپ ووٹنگ۔ ٹائی پر پہیہ۔',
      )}
      emoji="🎯"
      accent="#2f6fb0"
    >
      <ExpCard className="space-y-3">
        <Field label={L('The question', 'سوال')}>
          <input
            className={inputClass}
            value={question}
            onChange={(e) => setQuestion(e.target.value.slice(0, 160))}
            placeholder={L('Where do we eat tonight?', 'آج رات کہاں کھائیں؟')}
          />
        </Field>
        <div className="space-y-2">
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <select
                aria-label={L('Emoji', 'ایموجی')}
                className={`${inputClass} !w-16 !px-1 text-center`}
                value={o.emoji}
                onChange={(e) =>
                  setOptions((list) =>
                    list.map((x, idx) => (idx === i ? { ...x, emoji: e.target.value } : x)),
                  )
                }
              >
                {EMOJIS.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
              <input
                className={`${inputClass} !py-2`}
                value={o.label}
                onChange={(e) =>
                  setOptions((list) =>
                    list.map((x, idx) => (idx === i ? { ...x, label: e.target.value.slice(0, 60) } : x)),
                  )
                }
                placeholder={`${L('Option', 'آپشن')} ${i + 1}`}
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => setOptions((list) => list.filter((_, idx) => idx !== i))}
                  aria-label={L('Remove', 'ہٹائیں')}
                  className="shrink-0 text-[#a33224]"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          {options.length < 12 && (
            <button
              type="button"
              onClick={() => setOptions((list) => [...list, { label: '', emoji: '✨' }])}
              className="w-full rounded-xl border border-dashed border-[#2f6fb0]/35 py-2 text-[11px] font-semibold text-[#22548a]"
            >
              + {L('Add option', 'آپشن شامل کریں')}
            </button>
          )}
        </div>
        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void create()} disabled={busy} accent="#2f6fb0">
          <Sparkles className="h-4 w-4" />
          {busy ? L('Opening…', 'کھل رہا ہے…') : L('Open the poll', 'پول کھولیں')}
        </PrimaryButton>
      </ExpCard>
    </ExpShell>
  );
}

function usePoll(id: string, active: boolean) {
  const [data, setData] = useState<PublicDecision | null>(null);
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    fetch(`/api/x/decision/${encodeURIComponent(id)}`, { headers: { Accept: 'application/json' } })
      .then(async (res) => {
        const body = (await res.json()) as {
          data?: PublicDecision;
          closedAt?: number | null;
          error?: string;
        };
        if (!res.ok) throw new Error(body.error || 'This poll has expired.');
        if (body.data) setData(body.data);
        setClosedAt(body.closedAt ?? null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id]);

  useEffect(load, [load]);

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(load, 5000);
    return () => window.clearInterval(timer);
  }, [active, load]);

  return { data, closedAt, error, load };
}

function DecisionView({ id, hostToken }: { id: string; hostToken?: string }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [voted, setVoted] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [closing, setClosing] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [spindle, setSpindle] = useState<string | null>(null);
  const device = useMemo(() => deviceId(), []);
  const { data, closedAt, error: loadError, load } = usePoll(id, Boolean(voted) || Boolean(hostToken));

  const options = data?.options ?? [];
  const total = data?.totalVotes ?? 0;
  const closed = Boolean(closedAt);

  const vote = async (optionId: string) => {
    setBusy(true);
    setError('');
    try {
      await decisionVote(id, device, optionId);
      setVoted(optionId);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    if (!hostToken) return;
    setClosing(true);
    try {
      await decisionClose(id, hostToken);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setClosing(false);
    }
  };

  const tied = useMemo(() => {
    if (!data) return [] as DecisionOption[];
    const max = Math.max(0, ...data.options.map((o) => data.counts[o.id] ?? 0));
    if (max === 0) return [];
    return data.options.filter((o) => (data.counts[o.id] ?? 0) === max);
  }, [data]);

  const winner = tied.length === 1 ? tied[0] : null;

  const runSpindle = () => {
    if (!tied.length || spinning) return;
    setSpinning(true);
    setSpindle(null);
    const tick = window.setInterval(() => {
      setSpindle(tied[Math.floor(Math.random() * tied.length)]!.label);
    }, 110);
    window.setTimeout(() => {
      window.clearInterval(tick);
      const pick = tied[Math.floor(Math.random() * tied.length)]!;
      setSpindle(pick.label);
      setSpinning(false);
    }, 2000);
  };

  if (loadError && !data) {
    return (
      <ExpShell title={L('Not here', 'یہاں نہیں')} emoji="🎯">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{loadError}</p>
        </ExpCard>
      </ExpShell>
    );
  }
  if (!data)
    return (
      <ExpShell title={L('Opening…', 'کھل رہا ہے…')} emoji="🎯">
        <div className="h-56 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  if (!voted && !closed && !hostToken) {
    const current = options[index % options.length];
    return (
      <ExpShell
        title={data.question}
        subtitle={L(
          'Swipe right to vote, left to skip.',
          'ووٹ کے لیے دائیں سوائپ کریں، چھوڑنے کے لیے بائیں۔',
        )}
        emoji="🎯"
        accent="#2f6fb0"
      >
        <div className="relative h-[300px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={current?.id ?? index}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.6}
              onDragEnd={(_, info) => {
                if (info.offset.x > 90 && current) void vote(current.id);
                else if (info.offset.x < -90) setIndex((i) => (i + 1) % options.length);
                else if (Math.abs(info.offset.x) < 6) void vote(current!.id);
              }}
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              whileDrag={{ scale: 1.02, rotate: 1.5 }}
              className="absolute inset-0 grid cursor-grab touch-none place-items-center rounded-[30px] border border-white/70 bg-white/70 text-center shadow-lift backdrop-blur active:cursor-grabbing"
            >
              <div>
                <p className="text-[64px] leading-none">{current?.emoji || '✨'}</p>
                <p className="mt-3 px-6 font-serif-display text-[26px] font-semibold leading-tight text-[#2a3f5c]">
                  {current?.label}
                </p>
                <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-40">
                  {index + 1} / {options.length}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % options.length)}
            className="rounded-full border border-[#2f6fb0]/30 px-5 py-2.5 text-[12px] font-semibold text-[#22548a]"
          >
            {L('Skip', 'چھوڑیں')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => current && void vote(current.id)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#2f6fb0] px-6 py-2.5 text-[12px] font-semibold text-white disabled:opacity-60"
          >
            <Check className="h-4 w-4" /> {L('Vote', 'ووٹ')}
          </button>
        </div>
        {error && (
          <div className="mt-3">
            <ExpError message={error} />
          </div>
        )}
        <p className="mt-4 text-center text-[10px] opacity-45">
          <Timer className="mr-1 inline h-3 w-3" />
          {L(
            'One vote per device. You can change it until the host closes the poll.',
            'فی ڈیوائس ایک ووٹ۔ پول بند ہونے تک بدل سکتے ہیں۔',
          )}
        </p>
      </ExpShell>
    );
  }

  return (
    <ExpShell
      title={data.question}
      subtitle={closed ? L('Final result', 'حتمی نتیجہ') : L(`${total} votes so far`, `اب تک ${total} ووٹ`)}
      emoji={closed ? '🏁' : '📊'}
      accent="#2f6fb0"
    >
      <div className="space-y-2">
        {options.map((o) => {
          const count = data.counts[o.id] ?? 0;
          const percent = total > 0 ? Math.round((count / total) * 100) : 0;
          const isVote = voted === o.id;
          const isWinner = closed && tied.length === 1 && winner?.id === o.id;
          return (
            <div
              key={o.id}
              className="relative overflow-hidden rounded-2xl border border-[#2f6fb0]/15 bg-white/55 px-4 py-3"
            >
              <div
                className="absolute inset-y-0 left-0 -z-0"
                style={{
                  width: `${percent}%`,
                  background: isWinner ? '#2f6fb022' : '#2f6fb010',
                  transition: 'width 0.6s ease',
                }}
              />
              <div className="relative flex items-center gap-2">
                <span className="text-[18px]">{o.emoji || '✨'}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[#2a3f5c]">
                  {o.label}
                </span>
                {isVote && (
                  <span className="rounded-full bg-[#2f6fb0] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                    {L('your vote', 'آپ کا ووٹ')}
                  </span>
                )}
                {isWinner && <Trophy className="h-4 w-4 text-[#c9962b]" />}
                <span className="text-[12px] font-semibold tabular-nums text-[#22548a]">{percent}%</span>
              </div>
              <p className="relative mt-0.5 text-[10px] opacity-45">
                {count} {L('votes', 'ووٹ')}
              </p>
            </div>
          );
        })}
      </div>

      {closed && tied.length > 1 && (
        <ExpCard className="mt-3 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] opacity-50">
            {L('A perfect tie', 'مکمل برابر')}
          </p>
          <p className="mt-1 font-serif-display text-[24px] font-semibold text-[#2a3f5c]">
            {spindle ?? tied.map((t) => t.label).join(' · ')}
          </p>
          <PrimaryButton onClick={runSpindle} disabled={spinning} accent="#2f6fb0" className="mt-3">
            {spinning
              ? L('Spinning…', 'گھوم رہا ہے…')
              : spindle
                ? L('Spin again', 'دوبارہ گھمائیں')
                : L('Spin the spindle', 'پہیہ گھمائیں')}
          </PrimaryButton>
        </ExpCard>
      )}

      {closed && tied.length === 1 && (
        <div
          className="mt-3 rounded-[24px] p-5 text-center text-white shadow-lift"
          style={{ background: 'linear-gradient(140deg,#1d3c60,#2f6fb0)' }}
        >
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] opacity-70">
            {L('Winner', 'فاتح')}
          </p>
          <p className="mt-1 text-[30px] leading-none">{tied[0]!.emoji || '✨'}</p>
          <p className="mt-1 font-serif-display text-[24px] font-semibold">{tied[0]!.label}</p>
        </div>
      )}

      {hostToken ? (
        <div className="mt-3 space-y-2">
          {!closed ? (
            <PrimaryButton onClick={() => void close()} disabled={closing} accent="#2f6fb0">
              <Timer className="h-4 w-4" />
              {closing ? L('Closing…', 'بند ہو رہا ہے…') : L('Close the poll', 'پول بند کریں')}
            </PrimaryButton>
          ) : (
            <ExpCard>
              <p className="text-center text-[12px] font-semibold text-[#22548a]">
                {L('This poll is closed.', 'یہ پول بند ہے۔')}
              </p>
            </ExpCard>
          )}
          <p className="text-center text-[10px] opacity-45">
            {L('Host controls. Keep this link private.', 'ہوسٹ کنٹرولز۔ یہ لنک خفیہ رکھیں۔')}
          </p>
        </div>
      ) : (
        voted &&
        !closed && (
          <button
            type="button"
            onClick={() => {
              setVoted(null);
              setIndex(0);
            }}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#2f6fb0]/30 py-2.5 text-[11px] font-semibold text-[#22548a]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {L('Change my vote', 'اپنا ووٹ بدلیں')}
          </button>
        )
      )}

      {!closed && (
        <p className="mt-3 text-center text-[10px] opacity-40">
          {L('Results refresh every 5 seconds.', 'نتائج ہر 5 سیکنڈ بعد تازہ ہوتے ہیں۔')}
        </p>
      )}
      {error && (
        <div className="mt-3">
          <ExpError message={error} />
        </div>
      )}
    </ExpShell>
  );
}
