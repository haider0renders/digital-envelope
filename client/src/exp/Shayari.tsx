import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { createExperience, getExperience } from '@/lib/experiences';
import {
  ExpShell,
  ExpCard,
  Field,
  PrimaryButton,
  ShareBox,
  ExpError,
  inputClass,
} from '@/components/ExpLayout';
import type { ShayariData } from '@shared/experiences';

const MOODS = [
  { id: 'love', en: 'Love', ur: 'محبت', emoji: '❤️', bg: ['#ffe7ee', '#ffd6e6'], ink: '#4b2337' },
  { id: 'sad', en: 'Longing', ur: 'فراق', emoji: '🥺', bg: ['#e6e9f5', '#d3d9ee'], ink: '#2f3c55' },
  { id: 'eid', en: 'Eid', ur: 'عید', emoji: '🌙', bg: ['#141d3d', '#2a3560'], ink: '#fff6e4' },
  { id: 'dosti', en: 'Friendship', ur: 'دوستی', emoji: '🤝', bg: ['#fff4d6', '#ffe6b0'], ink: '#4a3620' },
] as const;

export default function Shayari() {
  const { id } = useParams<{ id: string }>();
  return id ? <ShayariView id={id} /> : <ShayariCreate />;
}

function ShayariCreate() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [mood, setMood] = useState<(typeof MOODS)[number]['id']>('love');
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);

  const create = async () => {
    if (text.trim().length < 3) {
      setError(L('Write at least a line or two.', 'کم از کم دو ایک سطر لکھیں۔'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await createExperience('shayari', { text, mood, author, to });
      navigate(`/x/shayari/${res.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('x_notFound'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ExpShell
      title={L('A Shayari Reveal', 'شاعری کا انکشاف')}
      subtitle={L(
        'Send a few lines that unfold themselves, one at a time.',
        'کچھ سطریں بھیجیں جو ایک ایک کر کے کھلیں۔',
      )}
      emoji="📜"
    >
      <ExpCard className="space-y-4">
        <div>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] opacity-50">
            {L('Mood', 'مزاج')}
          </p>
          <div className="grid grid-cols-4 gap-2">
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMood(m.id)}
                className="flex flex-col items-center gap-1 rounded-2xl border px-1 py-2.5 text-[10px] font-semibold transition"
                style={{
                  borderColor: mood === m.id ? '#c9506f' : 'rgba(91,44,69,0.14)',
                  background: mood === m.id ? '#c9506f14' : 'rgba(255,255,255,0.6)',
                }}
              >
                <span className="text-lg">{m.emoji}</span>
                {lang === 'ur' ? m.ur : m.en}
              </button>
            ))}
          </div>
        </div>
        <Field label={L('To', 'کس کے لیے')}>
          <input
            className={inputClass}
            value={to}
            onChange={(e) => setTo(e.target.value.slice(0, 40))}
            placeholder={L('Their name (optional)', 'اُن کا نام (اختیاری)')}
          />
        </Field>
        <Field label={L('Your lines', 'آپ کی سطریں')} hint={`${text.length}/1200`}>
          <textarea
            className={`${inputClass} min-h-[140px] resize-none`}
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 1200))}
            placeholder={L('Write the shayari here…', 'یہاں شاعری لکھیں…')}
          />
        </Field>
        <Field label={L('Signed by', 'کس کی طرف سے')}>
          <input
            className={inputClass}
            value={author}
            onChange={(e) => setAuthor(e.target.value.slice(0, 80))}
            placeholder={L('Your name (optional)', 'آپ کا نام (اختیاری)')}
          />
        </Field>
        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void create()} disabled={busy}>
          <Sparkles className="h-4 w-4" />
          {busy ? L('Folding…', 'لپیٹ رہے ہیں…') : L('Create the reveal', 'انکشاف بنائیں')}
        </PrimaryButton>
      </ExpCard>
    </ExpShell>
  );
}

function ShayariView({ id }: { id: string }) {
  const { lang } = useI18n();
  const [data, setData] = useState<ShayariData | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [line, setLine] = useState(0);
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);

  useEffect(() => {
    getExperience<ShayariData>('shayari', id)
      .then((r) => setData(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id]);

  const mood = MOODS.find((m) => m.id === data?.mood) ?? MOODS[0];
  const lines = (data?.text ?? '').split('\n').filter((l) => l.trim().length > 0);

  if (error) {
    return (
      <ExpShell title={L('Not here', 'یہاں نہیں')} emoji="🥀">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  }

  if (!data) {
    return (
      <ExpShell title={L('Opening…', 'کھل رہا ہے…')} emoji="📜">
        <div className="h-52 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );
  }

  return (
    <ExpShell
      title={L('A Shayari for you', 'آپ کے لیے ایک شاعری')}
      subtitle={data.to ? L(`For ${data.to}`, `${data.to} کے لیے`) : undefined}
      emoji={mood.emoji}
    >
      <div
        className="relative overflow-hidden rounded-[30px] border p-6 shadow-soft"
        style={{
          background: `linear-gradient(160deg, ${mood.bg[0]}, ${mood.bg[1]})`,
          color: mood.ink,
          borderColor: 'rgba(255,255,255,0.35)',
          direction: 'rtl',
        }}
      >
        <AnimatePresence mode="wait">
          {!open ? (
            <motion.div key="sealed" exit={{ opacity: 0, scale: 0.96 }} className="py-8 text-center">
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 3, repeat: Infinity }}
                className="text-5xl"
              >
                ✉️
              </motion.div>
              <p className="mt-4 font-serif-display text-[22px] font-semibold">
                {L('A sealed shayari', 'ایک بند شاعری')}
              </p>
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-full px-5 text-[13px] font-semibold text-white"
                style={{ background: '#c9506f' }}
              >
                {L('Unfold it', 'کھولیں')} <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="open"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-3 py-4"
            >
              {lines.map((l, i) => (
                <motion.p
                  key={i}
                  initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ delay: 0.25 + i * 0.55, duration: 0.7 }}
                  onAnimationComplete={() => setLine((n) => Math.max(n, i + 1))}
                  className="font-hand-kalam text-[25px] leading-[1.9]"
                >
                  {l}
                </motion.p>
              ))}
              {line >= lines.length && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="pt-3 text-center text-[12px] opacity-60"
                >
                  — {data.author || L('someone who thinks of you', 'کوئی جو آپ کو یاد کرتا ہے')}
                </motion.p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {open && (
        <div className="mt-4">
          <ShareBox url={window.location.href} label={L('Share this shayari', 'یہ شاعری شیئر کریں')} />
        </div>
      )}
    </ExpShell>
  );
}
