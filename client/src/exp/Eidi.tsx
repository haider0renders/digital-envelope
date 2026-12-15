import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Gift, Sparkles } from 'lucide-react';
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
import type { EidiData } from '@shared/experiences';

export default function Eidi() {
  const { id } = useParams<{ id: string }>();
  return id ? <EidiView id={id} /> : <EidiCreate />;
}

function EidiCreate() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const [to, setTo] = useState('');
  const [from, setFrom] = useState('');
  const [message, setMessage] = useState('');
  const [mode, setMode] = useState<'box' | 'scratch'>('box');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);

  const create = async () => {
    if (!message.trim()) {
      setError(L('Write the Eidi message first.', 'پہلے عیدی کا پیغام لکھیں۔'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await createExperience('eidi', { to, from, message, mode });
      navigate(`/x/eidi/${res.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ExpShell
      title={L('An Eidi Box', 'عیدی کا ڈبہ')}
      subtitle={L(
        'Wrap a little Eidi in a box they have to open.',
        'ایک چھوٹی عیدی ایک ایسے ڈبے میں جو انہیں کھولنا پڑے۔',
      )}
      emoji="🎁"
    >
      <ExpCard className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(['box', 'scratch'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className="rounded-2xl border px-3 py-3 text-[12px] font-semibold transition"
              style={{
                borderColor: mode === m ? '#c9506f' : 'rgba(91,44,69,0.14)',
                background: mode === m ? '#c9506f14' : 'rgba(255,255,255,0.6)',
              }}
            >
              {m === 'box' ? L('🎁 Gift box', '🎁 تحفہ ڈبہ') : L('🪙 Scratch card', '🪙 اسکریچ کارڈ')}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label={L('To', 'کس کے لیے')}>
            <input className={inputClass} value={to} onChange={(e) => setTo(e.target.value.slice(0, 40))} />
          </Field>
          <Field label={L('From', 'کس کی طرف سے')}>
            <input
              className={inputClass}
              value={from}
              onChange={(e) => setFrom(e.target.value.slice(0, 40))}
            />
          </Field>
        </div>
        <Field label={L('Eidi message', 'عیدی کا پیغام')} hint={`${message.length}/1000`}>
          <textarea
            className={`${inputClass} min-h-[120px] resize-none`}
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, 1000))}
            placeholder={L('Eidi Mubarak! Here is a little something…', 'عیدی مبارک! یہ تھوڑا سا تحفہ…')}
          />
        </Field>
        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void create()} disabled={busy}>
          <Sparkles className="h-4 w-4" />
          {busy ? L('Wrapping…', 'لپیٹ رہے ہیں…') : L('Wrap the Eidi', 'عیدی لپیٹیں')}
        </PrimaryButton>
      </ExpCard>
    </ExpShell>
  );
}

function EidiView({ id }: { id: string }) {
  const { lang } = useI18n();
  const [data, setData] = useState<EidiData | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [scratching, setScratching] = useState(false);
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);

  useEffect(() => {
    getExperience<EidiData>('eidi', id)
      .then((r) => setData(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id]);

  if (error)
    return (
      <ExpShell title={L('Not here', 'یہاں نہیں')} emoji="🎁">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  if (!data)
    return (
      <ExpShell title={L('Opening…', 'کھل رہا ہے…')} emoji="🎁">
        <div className="h-56 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  const scratch = data.mode === 'scratch';

  return (
    <ExpShell
      title={data.to ? L(`For ${data.to}`, `${data.to} کے لیے`) : L('Your Eidi', 'آپ کی عیدی')}
      subtitle={data.from ? L(`from ${data.from}`, `${data.from} کی طرف سے`) : undefined}
      emoji="🎁"
      tone="dark"
    >
      <div
        className="relative overflow-hidden rounded-[30px] border border-white/15 shadow-lift"
        style={{ background: 'linear-gradient(160deg, #2a1f10, #513417 55%, #1b140a)', minHeight: 320 }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{ background: 'radial-gradient(circle at 30% 20%, #ffd98a55, transparent 55%)' }}
        />
        <AnimatePresence mode="wait">
          {!open ? (
            <motion.div
              key="sealed"
              className="relative flex min-h-[320px] flex-col items-center justify-center px-6 text-center"
              exit={{ opacity: 0, scale: 0.95 }}
            >
              <motion.div
                animate={{ rotate: [0, -4, 4, 0], y: [0, -6, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="text-[72px] leading-none"
              >
                {scratch ? '🪙' : '🎁'}
              </motion.div>
              <p className="mt-3 font-serif-display text-[22px] font-semibold text-[#ffe9b8]">
                {scratch
                  ? L('Scratch to reveal', 'ظاہر کرنے کے لیے رگڑیں')
                  : L('Tap the box to open', 'کھولنے کے لیے ڈبے کو چھوئیں')}
              </p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  if (scratch) {
                    setScratching(true);
                    window.setTimeout(() => setOpen(true), 900);
                  } else setOpen(true);
                }}
                className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-full px-6 text-[13px] font-semibold text-[#2a1f10]"
                style={{ background: 'linear-gradient(140deg,#ffe9b8,#d9ad57)' }}
              >
                <Gift className="h-4 w-4" />
                {scratch ? L('Scratch here', 'یہاں رگڑیں') : L('Open it', 'کھولیں')}
              </motion.button>
              {scratching && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-3 text-[11px] text-[#ffe9b8]/80"
                >
                  ✨
                </motion.div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="open"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative flex min-h-[320px] flex-col items-center justify-center px-6 text-center"
            >
              <motion.div
                animate={{ rotate: [0, 8, -8, 0] }}
                transition={{ duration: 3, repeat: Infinity }}
                className="text-6xl"
              >
                🪙
              </motion.div>
              <p
                className="mt-4 whitespace-pre-wrap font-hand-kalam text-[23px] leading-relaxed text-[#fff3d1]"
                style={{ direction: /[\u0600-\u06FF]/.test(data.message) ? 'rtl' : 'ltr' }}
              >
                {data.message}
              </p>
              {data.from && <p className="mt-4 text-[12px] text-[#ffe9b8]/70">— {data.from}</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {open && (
        <div className="mt-4">
          <ShareBox url={window.location.href} label={L('Share this Eidi', 'یہ عیدی شیئر کریں')} />
        </div>
      )}
    </ExpShell>
  );
}
