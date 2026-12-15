import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, FileText, Share2, Users } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { ExpShell, ExpCard, PrimaryButton } from '@/components/ExpLayout';
import type { ChatStats, RecapResponse } from '@/lib/chatParse';

const MAX_BYTES = 20 * 1024 * 1024;

const SAMPLE = `12/03/2024, 21:04 - Ayesha: yaar suno
12/03/2024, 21:05 - Hamza: bolo
12/03/2024, 21:05 - Ayesha: chai peene chalein? ☕
12/03/2024, 21:06 - Hamza: abhi? 😂
12/03/2024, 21:06 - Ayesha: haan abhi
12/03/2024, 21:07 - Hamza: theek hai 10 minute
12/03/2024, 22:41 - Ayesha: kahan ho
12/03/2024, 22:42 - Hamza: raste mein hoon
13/03/2024, 01:12 - Ayesha: ghar pohnch gaye?
13/03/2024, 01:14 - Hamza: pohnch gaya, shukriya ❤️
13/03/2024, 01:14 - Ayesha: good night 🌙
14/03/2024, 18:20 - Hamza: kal ka plan?
14/03/2024, 18:26 - Ayesha: tum batao
14/03/2024, 18:30 - Hamza: movie?
14/03/2024, 18:31 - Ayesha: done 🎬`;

function formatDate(ts: number, lang: string) {
  return new Date(ts).toLocaleDateString(lang === 'ur' ? 'ur-PK' : undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function hours(ms: number) {
  const h = ms / 3600000;
  if (h < 1) return `${Math.max(1, Math.round(ms / 60000))}m`;
  if (h < 48) return `${Math.round(h * 10) / 10}h`;
  return `${Math.round(h / 24)}d`;
}

export default function ChatRecap() {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [stats, setStats] = useState<ChatStats | null>(null);
  const [status, setStatus] = useState<'idle' | 'working' | 'ready' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [anonymize, setAnonymize] = useState(false);
  const [fileName, setFileName] = useState('');
  const [cardUrl, setCardUrl] = useState('');
  const [sharing, setSharing] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    [],
  );

  const ensureWorker = () => {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(new URL('../workers/chatRecap.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    return worker;
  };

  const run = (text: string, name: string) => {
    setStatus('working');
    setMessage('');
    setStats(null);
    setFileName(name);
    if (cardUrl) URL.revokeObjectURL(cardUrl);
    setCardUrl('');
    const worker = ensureWorker();
    worker.onmessage = (event: MessageEvent<RecapResponse>) => {
      const data = event.data;
      if (data.ok && data.stats) {
        setStats(data.stats);
        setStatus('ready');
      } else {
        setStatus('error');
        setMessage(
          data.error === 'empty'
            ? L('That file looks empty.', 'یہ فائل خالی لگتی ہے۔')
            : L(
                'We could not read this export. Make sure it is the .txt file WhatsApp gives you.',
                'یہ ایکسپورٹ پڑھی نہیں جا سکی۔ یقینی بنائیں کہ یہ وہی .txt فائل ہے جو واٹس ایپ دیتا ہے۔',
              ),
        );
      }
    };
    worker.postMessage({ text, anonymize });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setStatus('error');
      setMessage(
        L(
          'That file is bigger than 20 MB. Use a shorter export.',
          'یہ فائل 20 MB سے بڑی ہے۔ چھوٹی ایکسپورٹ استعمال کریں۔',
        ),
      );
      return;
    }
    try {
      const text = await file.text();
      run(text, file.name);
    } catch {
      setStatus('error');
      setMessage(L('We could not read that file.', 'یہ فائل پڑھی نہیں جا سکی۔'));
    }
  };

  // display names, optionally replaced for privacy
  const nameMap = useMemo(() => {
    const map = new Map<string, string>();
    stats?.participants.forEach((p, i) =>
      map.set(p.name, anonymize ? (lang === 'ur' ? `شخص ${i + 1}` : `Person ${i + 1}`) : p.name),
    );
    return map;
  }, [stats, anonymize, lang]);

  const makeCard = async (): Promise<Blob | null> => {
    if (!stats) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
    bg.addColorStop(0, '#241b3f');
    bg.addColorStop(0.55, '#3b2140');
    bg.addColorStop(1, '#7a2d3c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.globalAlpha = 0.16;
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.arc((i * 137) % 1080, (i * 311) % 1920, 2 + (i % 4), 0, Math.PI * 2);
      ctx.fillStyle = '#ffd9a0';
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const serif = 'Georgia, "Times New Roman", serif';
    const sans = 'system-ui, -apple-system, "Segoe UI", sans-serif';

    ctx.fillStyle = '#ffd9a0';
    ctx.font = `600 34px ${sans}`;
    ctx.fillText(L('OUR CHAT, IN NUMBERS', 'ہماری چیٹ، اعداد میں'), 90, 170);

    ctx.fillStyle = '#fff6ea';
    ctx.font = `700 200px ${serif}`;
    ctx.fillText(String(stats.totalMessages), 84, 380);

    ctx.fillStyle = 'rgba(255,246,234,0.72)';
    ctx.font = `400 38px ${sans}`;
    ctx.fillText(L('messages exchanged', 'پیغامات کا تبادلہ'), 92, 440);

    let y = 580;
    const max = stats.participants[0]?.messages || 1;
    stats.participants.slice(0, 4).forEach((p, i) => {
      const label = nameMap.get(p.name) ?? p.name;
      ctx.fillStyle = 'rgba(255,246,234,0.92)';
      ctx.font = `600 36px ${sans}`;
      ctx.fillText(label.slice(0, 22), 92, y);
      ctx.fillStyle = 'rgba(255,246,234,0.55)';
      ctx.font = `400 30px ${sans}`;
      ctx.fillText(String(p.messages), 900, y);
      ctx.fillStyle = i === 0 ? '#ffb56b' : 'rgba(255,246,234,0.32)';
      const w = Math.round((p.messages / max) * 760);
      ctx.beginPath();
      ctx.roundRect(92, y + 18, w, 12, 6);
      ctx.fill();
      y += 118;
    });

    // highlight panel
    y += 40;
    ctx.fillStyle = 'rgba(255,246,234,0.07)';
    ctx.beginPath();
    ctx.roundRect(76, y, 928, 430, 42);
    ctx.fill();

    const facts: [string, string][] = [
      [L('Days talking', 'گفتگو کے دن'), String(stats.activeDays)],
      [L('Longest streak', 'لمبا سلسلہ'), `${stats.longestStreak} ${L('days', 'دن')}`],
      [
        L('Busiest hour', 'مصروف ترین گھنٹہ'),
        stats.busiestHour ? `${String(stats.busiestHour.hour).padStart(2, '0')}:00` : '—',
      ],
      [L('Average per day', 'روزانہ اوسط'), String(stats.avgPerDay)],
    ];
    facts.forEach(([label, value], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 130 + col * 440;
      const fy = y + 100 + row * 170;
      ctx.fillStyle = 'rgba(255,246,234,0.55)';
      ctx.font = `500 28px ${sans}`;
      ctx.fillText(label, x, fy);
      ctx.fillStyle = '#fff6ea';
      ctx.font = `700 62px ${serif}`;
      ctx.fillText(value, x, fy + 74);
    });

    // top emojis
    if (stats.topEmojis.length) {
      ctx.fillStyle = '#ffd9a0';
      ctx.font = `500 30px ${sans}`;
      ctx.fillText(L('MOST USED', 'سب سے زیادہ'), 92, 1470);
      ctx.font = `64px ${sans}`;
      ctx.fillText(stats.topEmojis.map((e) => e.emoji).join(' '), 92, 1550);
    }

    // top words line
    if (stats.topWords.length) {
      ctx.fillStyle = 'rgba(255,246,234,0.7)';
      ctx.font = `400 32px ${sans}`;
      const words = stats.topWords
        .slice(0, 5)
        .map((w) => `“${w.word}”`)
        .join('  ');
      ctx.fillText(words.slice(0, 60), 92, 1640);
    }

    ctx.fillStyle = 'rgba(255,246,234,0.45)';
    ctx.font = `400 26px ${sans}`;
    ctx.fillText(L('made on digital envelope', 'ڈیجیٹل لفافہ پر بنا'), 92, 1810);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = `600 26px ${sans}`;
    ctx.fillText(
      '/x',
      92 + ctx.measureText(L('made on digital envelope', 'ڈیجیٹل لفافہ پر بنا')).width + 18,
      1810,
    );

    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png', 0.95));
  };

  const download = async () => {
    const blob = await makeCard();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chat-recap.png';
    a.click();
    setCardUrl(url);
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const share = async () => {
    setSharing(true);
    try {
      const blob = await makeCard();
      if (!blob) return;
      const file = new File([blob], 'chat-recap.png', { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] }) && nav.share) {
        await nav.share({ files: [file], title: L('Our chat, in numbers', 'ہماری چیٹ، اعداد میں') });
      } else {
        await download();
      }
    } catch {
      /* user cancelled */
    } finally {
      setSharing(false);
    }
  };

  return (
    <ExpShell
      title={L('WhatsApp Chat Recap', 'واٹس ایپ چیٹ ریکاپ')}
      subtitle={L(
        'Your export stays on this device. Nothing is uploaded, ever.',
        'آپ کی ایکسپورٹ اسی ڈیوائس پر رہتی ہے۔ کچھ بھی اپلوڈ نہیں ہوتا۔',
      )}
      emoji="💬"
      accent="#2f8f6b"
    >
      {!stats && (
        <ExpCard className="space-y-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-[#2f8f6b]/35 px-4 py-8 text-center"
          >
            <FileText className="h-8 w-8 text-[#2f8f6b]" />
            <span className="text-[14px] font-semibold">
              {L('Choose your chat export', 'اپنی چیٹ ایکسپورٹ منتخب کریں')}
            </span>
            <span className="text-[11px] leading-snug opacity-55">
              {L(
                'WhatsApp → chat → More → Export chat → Without media. The .txt file only.',
                'واٹس ایپ → چیٹ → مزید → چیٹ ایکسپورٹ → بغیر میڈیا۔ صرف .txt فائل۔',
              )}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-40">
              {L('up to 20 MB', '20 MB تک')}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,text/plain"
            className="hidden"
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => run(SAMPLE, 'sample.txt')}
            className="w-full rounded-full border border-[#2f8f6b]/30 py-2.5 text-[11px] font-semibold text-[#237253]"
          >
            {L('Try it with a sample chat', 'نمونہ چیٹ کے ساتھ آزمائیں')}
          </button>
          {status === 'working' && (
            <p className="text-center text-[11px] opacity-55">
              {L('Reading on this device…', 'اسی ڈیوائس پر پڑھ رہے ہیں…')}
            </p>
          )}
          {message && (
            <p
              role="alert"
              className="rounded-xl bg-[#c0392b]/10 px-3 py-2 text-center text-[11px] font-medium text-[#a33224]"
            >
              {message}
            </p>
          )}
        </ExpCard>
      )}

      {stats && (
        <div className="space-y-3">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[28px] p-5 text-[#fff6ea] shadow-lift"
            style={{ background: 'linear-gradient(150deg,#241b3f,#3b2140 55%,#7a2d3c)' }}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#ffd9a0]">
              {L('Our chat, in numbers', 'ہماری چیٹ، اعداد میں')}
            </p>
            <p className="mt-1 font-serif-display text-[52px] font-semibold leading-none">
              {stats.totalMessages}
            </p>
            <p className="text-[12px] opacity-70">
              {L('messages between', 'پیغامات، درمیان')} {formatDate(stats.start, lang)} –{' '}
              {formatDate(stats.end, lang)}
            </p>
            <div className="mt-4 space-y-2">
              {stats.participants.slice(0, 4).map((p, i) => {
                const max = stats.participants[0]?.messages || 1;
                return (
                  <div key={p.name}>
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="truncate">{nameMap.get(p.name) ?? p.name}</span>
                      <span className="opacity-65">{p.messages}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, (p.messages / max) * 100)}%`,
                          background: i === 0 ? '#ffb56b' : 'rgba(255,255,255,0.45)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          <div className="grid grid-cols-2 gap-2">
            <StatCard label={L('Days talking', 'گفتگو کے دن')} value={String(stats.activeDays)} />
            <StatCard
              label={L('Longest streak', 'لمبا سلسلہ')}
              value={`${stats.longestStreak} ${L('days', 'دن')}`}
            />
            <StatCard label={L('Average per day', 'روزانہ اوسط')} value={String(stats.avgPerDay)} />
            <StatCard label={L('Words sent', 'الفاظ')} value={String(stats.totalWords)} />
            <StatCard
              label={L('Busiest hour', 'مصروف ترین گھنٹہ')}
              value={stats.busiestHour ? `${String(stats.busiestHour.hour).padStart(2, '0')}:00` : '—'}
            />
            <StatCard
              label={L('Longest silence', 'لمبی خاموشی')}
              value={stats.longestGap ? hours(stats.longestGap.ms) : '—'}
            />
          </div>

          {stats.topEmojis.length > 0 && (
            <ExpCard>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-45">
                {L('Most used emojis', 'سب سے زیادہ ایموجی')}
              </p>
              <div className="mt-2 flex items-end gap-3">
                {stats.topEmojis.map((e) => (
                  <div key={e.emoji} className="text-center">
                    <p className="text-[26px] leading-none">{e.emoji}</p>
                    <p className="mt-0.5 text-[10px] font-semibold opacity-55">{e.count}</p>
                  </div>
                ))}
              </div>
            </ExpCard>
          )}

          {stats.topWords.length > 0 && (
            <ExpCard>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-45">
                {L('Words you both use', 'آپ دونوں کے الفاظ')}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {stats.topWords.map((w) => (
                  <span
                    key={w.word}
                    className="rounded-full bg-[#2f8f6b]/12 px-2.5 py-1 text-[11px] font-semibold text-[#237253]"
                  >
                    {w.word} · {w.count}
                  </span>
                ))}
              </div>
            </ExpCard>
          )}

          <ExpCard className="space-y-3">
            <label className="flex items-center gap-2 text-[11px] font-semibold opacity-75">
              <input
                type="checkbox"
                checked={anonymize}
                onChange={(e) => setAnonymize(e.target.checked)}
                className="h-4 w-4 accent-[#2f8f6b]"
              />
              <Users className="h-3.5 w-3.5" />
              {L('Hide names in the card', 'کارڈ میں نام چھپائیں')}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <PrimaryButton onClick={() => void share()} disabled={sharing} accent="#2f8f6b">
                <Share2 className="h-4 w-4" />
                {sharing ? L('Preparing…', 'تیار ہو رہا ہے…') : L('Share card', 'کارڈ شیئر کریں')}
              </PrimaryButton>
              <button
                type="button"
                onClick={() => void download()}
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-[#2f8f6b]/35 text-[13px] font-semibold text-[#237253]"
              >
                <Download className="h-4 w-4" /> {L('Save PNG', 'PNG محفوظ کریں')}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setStats(null);
                setStatus('idle');
                setMessage('');
                setFileName('');
              }}
              className="w-full text-center text-[11px] font-semibold text-[#237253] underline underline-offset-2"
            >
              {L('Use a different export', 'دوسری ایکسپورٹ استعمال کریں')}
            </button>
            <p className="text-center text-[10px] leading-snug opacity-45">
              {L(
                'Parsed locally in a worker thread. The file is never sent to the server.',
                'مقامی ورکر تھریڈ میں پارس ہوتا ہے۔ فائل سرور کو کبھی نہیں بھیجی جاتی۔',
              )}
              {fileName ? ` · ${fileName}` : ''}
            </p>
          </ExpCard>
        </div>
      )}
    </ExpShell>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#2f8f6b]/15 bg-white/55 px-3 py-3 text-center">
      <p className="text-[20px] font-semibold leading-none text-[#1e5a43]">{value}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.12em] opacity-45">{label}</p>
    </div>
  );
}
