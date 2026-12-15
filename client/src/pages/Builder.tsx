import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  Heart,
  ImagePlus,
  Lock,
  MessageCircle,
  Music as MusicIcon,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type {
  CreateResponse,
  ExpiryHours,
  LetterFont,
  MusicTrack,
  OpenMethod,
  PublicEnvelope,
  ThemeId,
} from '@shared/types';
import { EXPIRY_HOURS, LETTER_FONTS, LIMITS, MUSIC_TRACKS } from '@shared/types';
import { THEME_LIST, getTheme, themeBackground } from '@/themes';
import { useI18n, LanguageToggle, formatDuration } from '@/lib/i18n';
import { createEnvelope, ApiError, type OutgoingPhoto } from '@/lib/api';
import { dataUrlToBlob, preparePhoto, type PreparedPhoto } from '@/lib/image';
import { sound } from '@/lib/sound';
import { useCopy } from '@/lib/useCopy';
import { isRTLText } from '@/lib/text';
import { Button, Chip, StepDots, TextArea, TextInput, Toggle } from '@/components/ui';
import { ThemeBackdrop } from '@/components/ThemeBackdrop';
import { Experience } from '@/components/Experience';
import { VoiceRecorder, type BuilderVoice } from '@/components/VoiceRecorder';

const STEP_COUNT = 8;
const LAST_STEP = STEP_COUNT - 1;
const DRAFT_KEY = 'de-draft-v1';

interface BuilderPhoto extends PreparedPhoto {
  id: string;
  caption: string;
}

interface Draft {
  theme: ThemeId;
  to: string;
  from: string;
  openMethod: OpenMethod;
  taps: number;
  letter: string;
  letterFont: LetterFont;
  music: MusicTrack;
  expiryHours: ExpiryHours;
  passwordEnabled: boolean;
  password: string;
  unlockEnabled: boolean;
  unlockLocal: string;
  loveMeter: number;
}

const DEFAULT_DRAFT: Draft = {
  theme: 'love',
  to: '',
  from: '',
  openMethod: 'tap',
  taps: 3,
  letter: '',
  letterFont: 'caveat',
  music: 'none',
  expiryHours: 10,
  passwordEnabled: false,
  password: '',
  unlockEnabled: false,
  unlockLocal: '',
  loveMeter: 100,
};

const FONT_LABEL = {
  caveat: 'Caveat',
  dancing: 'Dancing',
  homemade: 'Homemade',
  kalam: 'Kalam',
} as const;

const MUSIC_LABEL = {
  tender: 'b_musicTender',
  playful: 'b_musicPlayful',
  night: 'b_musicNight',
  musicbox: 'b_musicMusicbox',
} as const;

const EXPIRY_LABEL = {
  1: 'b_expiry1',
  5: 'b_expiry5',
  10: 'b_expiry10',
  24: 'b_expiry24',
} as const;

function uid() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID().slice(0, 8);
  return Math.random().toString(36).slice(2, 10);
}

function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return DEFAULT_DRAFT;
    const parsed = JSON.parse(raw) as Partial<Draft>;
    return {
      ...DEFAULT_DRAFT,
      ...parsed,
      password: '',
      theme: THEME_LIST.some((t) => t.id === parsed.theme) ? (parsed.theme as ThemeId) : DEFAULT_DRAFT.theme,
      letterFont: (LETTER_FONTS as readonly string[]).includes(String(parsed.letterFont))
        ? (parsed.letterFont as LetterFont)
        : DEFAULT_DRAFT.letterFont,
      music: (MUSIC_TRACKS as readonly string[]).includes(String(parsed.music))
        ? (parsed.music as MusicTrack)
        : DEFAULT_DRAFT.music,
      expiryHours: (EXPIRY_HOURS as readonly number[]).includes(Number(parsed.expiryHours))
        ? (parsed.expiryHours as ExpiryHours)
        : DEFAULT_DRAFT.expiryHours,
    };
  } catch {
    return DEFAULT_DRAFT;
  }
}

function localInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function Builder() {
  const { t, lang, isRTL } = useI18n();
  const navigate = useNavigate();
  const { copied, copy } = useCopy();

  const [draft, setDraft] = useState<Draft>(() => loadDraft());
  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<BuilderPhoto[]>([]);
  const [voice, setVoice] = useState<BuilderVoice | null>(null);
  const [busyPhotos, setBusyPhotos] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [creating, setCreating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<CreateResponse | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const theme = getTheme(draft.theme);
  const p = theme.palette;

  const update = useCallback(<K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setError('');
  }, []);

  // Draft persistence (no photo bytes, no password value)
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, password: '' }));
      } catch {
        /* storage full or blocked */
      }
    }, 350);
    return () => window.clearTimeout(id);
  }, [draft]);

  const expiresAt = useMemo(() => Date.now() + draft.expiryHours * 3600_000, [draft.expiryHours]);

  const unlockAt = useMemo(() => {
    if (!draft.unlockEnabled || !draft.unlockLocal) return null;
    const ms = new Date(draft.unlockLocal).getTime();
    return Number.isFinite(ms) ? ms : null;
  }, [draft.unlockEnabled, draft.unlockLocal]);

  const unlockInvalid =
    draft.unlockEnabled && (!unlockAt || unlockAt <= Date.now() + 30_000 || unlockAt >= expiresAt);

  const letterDefault = theme.defaultLetter;

  const validate = (target: number): string => {
    if (target > 1 && !draft.to.trim()) return t('b_required');
    if (target > 1 && !draft.from.trim()) return t('b_required');
    if (target > 5 && draft.passwordEnabled && draft.password.trim().length < LIMITS.passwordMin) {
      return t('b_required');
    }
    if (target > 5 && draft.unlockEnabled && unlockInvalid) {
      return unlockAt && unlockAt >= expiresAt ? t('b_expiryWarning') : t('b_required');
    }
    return '';
  };

  const go = (next: number) => {
    const target = Math.max(0, Math.min(LAST_STEP, next));
    if (target > step) {
      const problem = validate(target);
      if (problem) {
        setError(problem);
        return;
      }
    }
    setError('');
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addFiles = async (list: FileList | null) => {
    if (!list || !list.length) return;
    const room = LIMITS.maxPhotos - photos.length;
    if (room <= 0) {
      setError(t('b_photoLimit'));
      return;
    }
    const files = Array.from(list).slice(0, room);
    setBusyPhotos(true);
    setError('');
    for (const file of files) {
      try {
        const prepared = await preparePhoto(file);
        setPhotos((prev) =>
          prev.length >= LIMITS.maxPhotos ? prev : [...prev, { ...prepared, id: uid(), caption: '' }],
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : t('b_error'));
      }
    }
    setBusyPhotos(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const movePhoto = (index: number, dir: -1 | 1) => {
    setPhotos((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const previewEnvelope: PublicEnvelope = useMemo(
    () => ({
      id: 'PREVIEW',
      theme: draft.theme,
      to: draft.to.trim() || (lang === 'ur' ? 'آپ' : 'You'),
      from: draft.from.trim() || (lang === 'ur' ? 'میں' : 'Me'),
      openMethod: draft.openMethod,
      taps: draft.taps,
      letter: draft.letter.trim() || letterDefault,
      letterFont: draft.letterFont,
      loveMeter: draft.loveMeter,
      photos: photos.map((ph, i) => ({
        id: ph.id || `p${i}`,
        url: ph.dataUrl,
        caption: ph.caption,
      })),
      music: draft.music,
      expiresAt,
      unlockAt: null,
      hasPassword: false,
      createdAt: Date.now(),
      preview: true,
      voice: voice
        ? { url: voice.url, mime: voice.mime, durationMs: voice.durationMs, size: voice.blob.size }
        : null,
      kind: 'envelope',
    }),
    [draft, photos, expiresAt, lang, letterDefault, voice],
  );

  const submit = async () => {
    const problem = validate(LAST_STEP + 1);
    if (problem) {
      setError(problem);
      return;
    }
    setCreating(true);
    setProgress(0);
    setError('');
    try {
      const outgoing: OutgoingPhoto[] = photos.map((ph, i) => {
        const ext = ph.mime.includes('png') ? 'png' : ph.mime.includes('webp') ? 'webp' : 'jpg';
        return {
          blob: dataUrlToBlob(ph.dataUrl),
          caption: ph.caption.trim(),
          filename: `memory-${i + 1}.${ext}`,
        };
      });
      const created = await createEnvelope(
        {
          theme: draft.theme,
          to: draft.to.trim(),
          from: draft.from.trim(),
          openMethod: draft.openMethod,
          taps: draft.taps,
          letter: draft.letter.trim() || letterDefault,
          letterFont: draft.letterFont,
          loveMeter: draft.loveMeter,
          music: draft.music,
          expiryHours: draft.expiryHours,
          password: draft.passwordEnabled ? draft.password.trim() : undefined,
          unlockAt: draft.unlockEnabled ? unlockAt : null,
        },
        outgoing,
        {
          onProgress: setProgress,
          voice: voice ? { blob: voice.blob, filename: voice.filename, durationMs: voice.durationMs } : null,
        },
      );
      setResult(created);
      sound.sfx('chime');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('b_error'));
    } finally {
      setCreating(false);
    }
  };

  const startOver = () => {
    localStorage.removeItem(DRAFT_KEY);
    setDraft(DEFAULT_DRAFT);
    setPhotos([]);
    setResult(null);
    setStep(0);
    setError('');
    setPreview(false);
  };

  const whatsappHref = result
    ? `https://wa.me/?text=${encodeURIComponent(
        lang === 'ur'
          ? `آپ کے لیے ایک ننھا سا لفافہ 💌\n${result.url}`
          : `A little envelope, just for you 💌\n${result.url}`,
      )}`
    : '';

  /* ────────────────────────── RESULT ────────────────────────── */
  if (result) {
    return (
      <div className="relative min-h-[100dvh] overflow-hidden" style={{ color: p.ink }}>
        <ThemeBackdrop theme={theme} intensity={0.9} />
        <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-lg flex-col px-5 pb-12 pt-6">
          <header className="safe-top flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2" aria-label={t('appName')}>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-base shadow-soft">
                💌
              </span>
              <span className="font-serif-display text-[15px] font-semibold">{t('appName')}</span>
            </Link>
            <LanguageToggle className="border-current/15 bg-white/40 px-2.5 text-[11px]" />
          </header>

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
            className="mt-8 text-center"
          >
            <motion.div
              animate={{ y: [0, -7, 0], rotate: [-2, 2, -2] }}
              transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
              className="mx-auto grid h-20 w-20 place-items-center rounded-full text-4xl"
              style={{ background: p.surface, boxShadow: `0 0 50px ${p.glow}66` }}
            >
              {theme.emoji}
            </motion.div>
            <h1 className="mt-4 font-serif-display text-[30px] font-semibold leading-tight">
              {t('b_resultTitle')}
            </h1>
            <p className="mx-auto mt-2 max-w-[320px] text-sm leading-snug opacity-65">{t('b_resultSub')}</p>
          </motion.div>

          <div
            className="mt-6 rounded-[26px] border p-4 shadow-soft backdrop-blur-md"
            style={{ background: p.surface, borderColor: p.surfaceLine }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-50">
              {lang === 'ur' ? 'لفافے کا لنک' : 'envelope link'}
            </p>
            <p className="mt-1 break-all font-mono text-[13px] leading-snug">{result.url}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button
                accent={p.accent}
                accentInk={p.accentInk}
                onClick={() => void copy(result.url)}
                icon={Copy}
              >
                {copied ? t('b_copied') : t('b_copy')}
              </Button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-[14px] font-semibold text-white shadow-soft active:scale-[0.97]"
              >
                <MessageCircle className="h-[18px] w-[18px]" />
                {t('b_whatsapp')}
              </a>
            </div>
            <Link
              to={`/e/${result.id}`}
              target="_blank"
              className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-current/15 bg-white/40 px-4 text-[13px] font-semibold"
            >
              <Eye className="h-4 w-4" />
              {t('b_openPreview')}
            </Link>
          </div>

          <div
            className="mt-3 flex flex-col items-center gap-2 rounded-[26px] border p-4 text-center shadow-soft backdrop-blur-md"
            style={{ background: p.surface, borderColor: p.surfaceLine }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-50">{t('b_qr')}</p>
            <div className="rounded-2xl bg-white p-3 shadow-sm">
              <QRCodeSVG value={result.url} size={148} level="M" bgColor="#ffffff" fgColor="#3c2533" />
            </div>
            <p className="text-[10px] opacity-45">
              <Clock className="mr-1 inline h-3 w-3" />
              {t('b_expiryNote')}
            </p>
          </div>

          <div
            className="mt-3 rounded-[26px] border p-4 shadow-soft backdrop-blur-md"
            style={{ background: p.surface, borderColor: p.surfaceLine }}
          >
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4" style={{ color: p.accent }} />
              <p className="font-serif-display text-[17px] font-semibold">{t('b_sender')}</p>
            </div>
            <p className="mt-1 text-[12px] leading-snug opacity-60">{t('b_senderSub')}</p>
            <p className="mt-2 break-all font-mono text-[11px] leading-snug opacity-70">{result.senderUrl}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void copy(result.senderUrl)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-current/15 bg-white/50 px-3 text-[12px] font-semibold"
              >
                <Copy className="h-3.5 w-3.5" />
                {t('b_copySender')}
              </button>
              <Link
                to={`/s/${result.senderUrl.split('/s/')[1] || ''}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-current/15 bg-white/50 px-3 text-[12px] font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {lang === 'ur' ? 'کھولیں' : 'Open page'}
              </Link>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <Button variant="soft" full onClick={startOver} icon={Plus}>
              {t('b_new')}
            </Button>
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 text-[12px] font-semibold opacity-55"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t('backHome')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ────────────────────────── BUILDER ────────────────────────── */
  const stepTitles = [
    t('b_themeTitle'),
    t('b_namesTitle'),
    t('b_openTitle'),
    t('b_letterTitle'),
    t('b_photosTitle'),
    t('b_extrasTitle'),
    t('b_voiceTitle'),
    t('b_reviewTitle'),
  ];

  return (
    <div className="relative min-h-[100dvh] overflow-hidden" style={{ color: p.ink }}>
      <ThemeBackdrop theme={theme} intensity={0.55} />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-lg flex-col px-4 pb-40 pt-3 sm:px-5">
        {/* header */}
        <header className="safe-top">
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/"
              aria-label={t('backHome')}
              className="grid h-10 w-10 place-items-center rounded-full border border-current/15 bg-white/40 backdrop-blur active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" style={{ transform: isRTL ? 'scaleX(-1)' : undefined }} />
            </Link>
            <div className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden="true">{theme.emoji}</span>
              <span className="truncate font-serif-display text-[15px] font-semibold">{t('appName')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <LanguageToggle className="h-10 min-h-10 border-current/15 bg-white/40 px-2.5 text-[11px]" />
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-50">
              {t('b_step', { n: step + 1, total: STEP_COUNT })}
            </p>
            <StepDots
              count={STEP_COUNT}
              index={step}
              onSelect={(i) => go(i)}
              accent={p.accent}
              labels={stepTitles}
              light={p.dark}
            />
          </div>
        </header>

        {/* animated step body */}
        <div className="mt-3 flex-1">
          <AnimatePresence mode="wait" custom={step}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 26 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            >
              <div className="mb-4">
                <h1 className="font-serif-display text-[27px] font-semibold leading-tight">
                  {stepTitles[step]}
                </h1>
                <p className="mt-1 text-[13px] leading-snug opacity-60">
                  {
                    [
                      t('b_themeSub'),
                      t('b_namesSub'),
                      t('b_openSub'),
                      t('b_letterSub'),
                      t('b_photosSub'),
                      t('b_extrasSub'),
                      t('b_voiceSub'),
                      t('b_reviewSub'),
                    ][step]
                  }
                </p>
              </div>

              {/* STEP 0 · THEME */}
              {step === 0 && (
                <div className="grid grid-cols-2 gap-2.5">
                  {THEME_LIST.map((item, i) => {
                    const active = item.id === draft.theme;
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03 }}
                        onClick={() => {
                          update('theme', item.id);
                          update('letterFont', item.letterFont);
                          update('music', item.music);
                          update('loveMeter', item.hasLoveMeter ? 100 : 100);
                          sound.sfx('pop');
                        }}
                        aria-pressed={active}
                        aria-label={t('a11y_themeCard', { theme: lang === 'ur' ? item.nameUr : item.name })}
                        className="relative overflow-hidden rounded-[22px] border-2 p-3 text-left shadow-soft transition active:scale-[0.97]"
                        style={{
                          background: themeBackground(item),
                          borderColor: active ? item.palette.accent : 'rgba(255,255,255,0.35)',
                          color: item.palette.ink,
                        }}
                      >
                        {active && (
                          <span
                            className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full"
                            style={{ background: item.palette.accent, color: item.palette.accentInk }}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                        <span className="block text-[26px] leading-none">{item.emoji}</span>
                        <p className="mt-2 font-serif-display text-[16px] font-semibold leading-tight">
                          {lang === 'ur' ? item.nameUr : item.name}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug opacity-65">
                          {lang === 'ur' ? item.taglineUr : item.tagline}
                        </p>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {/* STEP 1 · NAMES */}
              {step === 1 && (
                <div className="space-y-4">
                  <div
                    className="rounded-[26px] border p-4 shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <TextInput
                      label={t('b_to')}
                      placeholder={t('b_toPlaceholder')}
                      maxLength={LIMITS.toMax}
                      value={draft.to}
                      onChange={(e) => update('to', e.target.value)}
                      autoFocus
                      style={
                        isRTLText(draft.to)
                          ? { fontFamily: "'Noto Nastaliq Urdu', serif", lineHeight: 2 }
                          : undefined
                      }
                    />
                    <div className="mt-3">
                      <TextInput
                        label={t('b_from')}
                        placeholder={t('b_fromPlaceholder')}
                        maxLength={LIMITS.fromMax}
                        value={draft.from}
                        onChange={(e) => update('from', e.target.value)}
                        style={
                          isRTLText(draft.from)
                            ? { fontFamily: "'Noto Nastaliq Urdu', serif", lineHeight: 2 }
                            : undefined
                        }
                      />
                    </div>
                  </div>

                  <div
                    className="rounded-[22px] border p-4 text-center shadow-soft"
                    style={{ background: p.envelope, borderColor: `${p.ink}12`, color: p.ink }}
                  >
                    <p className="text-[9px] uppercase tracking-[0.2em] opacity-45">{t('b_front')}</p>
                    <p
                      className={`mt-1 truncate text-[32px] leading-tight ${isRTLText(draft.to) ? 'font-hand-nastaliq' : 'font-hand-caveat'}`}
                    >
                      {draft.to || '—'}
                    </p>
                    <p
                      className={`text-[13px] opacity-65 ${isRTLText(draft.from) ? 'font-hand-nastaliq' : 'font-hand-caveat'}`}
                    >
                      {draft.from ? t('b_fromValue', { name: draft.from }) : ''}
                    </p>
                  </div>
                </div>
              )}

              {/* STEP 2 · OPEN METHOD */}
              {step === 2 && (
                <div className="space-y-2.5">
                  {(
                    [
                      { id: 'tap', label: t('b_tap'), desc: t('b_tapDesc', { n: draft.taps }) },
                      { id: 'hold', label: t('b_hold'), desc: t('b_holdDesc') },
                      { id: 'slide', label: t('b_slide'), desc: t('b_slideDesc') },
                    ] as { id: OpenMethod; label: string; desc: string }[]
                  ).map((m) => {
                    const active = draft.openMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => update('openMethod', m.id)}
                        aria-pressed={active}
                        className="flex w-full items-center gap-3 rounded-[22px] border-2 p-3.5 text-left shadow-soft transition active:scale-[0.98]"
                        style={{
                          background: active ? `${p.accent}18` : p.surface,
                          borderColor: active ? p.accent : p.surfaceLine,
                          color: p.ink,
                        }}
                      >
                        <span
                          className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl"
                          style={{
                            background: active ? p.accent : `${p.ink}0d`,
                            color: active ? p.accentInk : p.ink,
                          }}
                        >
                          {m.id === 'tap' ? (
                            <span className="text-xl">👆</span>
                          ) : m.id === 'hold' ? (
                            <span className="text-xl">✊</span>
                          ) : (
                            <span className="text-xl">👉</span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-serif-display text-[17px] font-semibold leading-tight">
                            {m.label}
                          </span>
                          <span className="mt-0.5 block text-[12px] leading-snug opacity-60">{m.desc}</span>
                        </span>
                        {active && (
                          <span
                            className="grid h-6 w-6 place-items-center rounded-full"
                            style={{ background: p.accent, color: p.accentInk }}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {draft.openMethod === 'tap' && (
                    <div
                      className="rounded-[22px] border p-4 shadow-soft backdrop-blur-md"
                      style={{ background: p.surface, borderColor: p.surfaceLine }}
                    >
                      <p className="text-sm font-semibold">{t('b_taps')}</p>
                      <div className="mt-2 flex gap-2">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Chip
                            key={n}
                            active={draft.taps === n}
                            accent={p.accent}
                            onClick={() => update('taps', n)}
                            className="flex-1"
                          >
                            {n}
                          </Chip>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3 · LETTER */}
              {step === 3 && (
                <div className="space-y-3">
                  <div
                    className="rounded-[26px] border p-4 shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <TextArea
                      label={t('b_letterTitle')}
                      placeholder={t('b_letterPlaceholder')}
                      rows={9}
                      maxLength={LIMITS.letterMax}
                      value={draft.letter}
                      onChange={(e) => update('letter', e.target.value)}
                      className={
                        isRTLText(draft.letter)
                          ? 'font-hand-nastaliq'
                          : 'font-hand-caveat text-[21px] leading-relaxed'
                      }
                      style={{
                        fontFamily: isRTLText(draft.letter) ? "'Noto Nastaliq Urdu', serif" : undefined,
                        lineHeight: isRTLText(draft.letter) ? 2.3 : undefined,
                      }}
                    />
                    <div className="mt-1 flex items-center justify-between px-1 text-[10px] opacity-45">
                      <span>
                        {draft.letter.length
                          ? ''
                          : lang === 'ur'
                            ? 'خالی چھوڑ دیں تو ایک نمونہ خط استعمال ہوگا'
                            : 'Leave it empty to use a sample letter'}
                      </span>
                      <span>{t('b_chars', { n: draft.letter.length })}</span>
                    </div>
                  </div>

                  <div
                    className="rounded-[22px] border p-3.5 shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-50">
                      {t('b_font')}
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {LETTER_FONTS.map((font) => (
                        <button
                          key={font}
                          type="button"
                          onClick={() => update('letterFont', font)}
                          aria-pressed={draft.letterFont === font}
                          className={`rounded-xl border-2 px-1 py-2 text-center transition ${
                            draft.letterFont === font ? 'shadow-soft' : 'border-transparent opacity-60'
                          }`}
                          style={{
                            borderColor: draft.letterFont === font ? p.accent : 'transparent',
                            background: draft.letterFont === font ? `${p.accent}14` : `${p.ink}07`,
                          }}
                        >
                          <span
                            className={`block text-[22px] leading-none ${
                              font === 'caveat'
                                ? 'font-hand-caveat'
                                : font === 'dancing'
                                  ? 'font-hand-dancing'
                                  : font === 'homemade'
                                    ? 'font-hand-homemade'
                                    : 'font-hand-kalam'
                            }`}
                          >
                            Aa
                          </span>
                          <span className="mt-1 block text-[8.5px] font-semibold uppercase tracking-wide opacity-60">
                            {FONT_LABEL[font]}
                          </span>
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-[10px] leading-snug opacity-45">
                      {lang === 'ur'
                        ? 'اردو یا عربی میں لکھیں تو خود بخود نستعلیق ہو جائے گا۔'
                        : 'Write in Urdu or Arabic and it switches to Nastaliq automatically.'}
                    </p>
                  </div>
                </div>
              )}

              {/* STEP 4 · PHOTOS */}
              {step === 4 && (
                <div className="space-y-3">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => void addFiles(e.target.files)}
                  />

                  <div className="grid grid-cols-2 gap-2.5">
                    {photos.map((photo, i) => (
                      <motion.div
                        key={photo.id}
                        layout
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="relative overflow-hidden rounded-[20px] border border-white/60 bg-[#fffdf7] p-2 shadow-soft"
                      >
                        <div className="relative aspect-[4/5] overflow-hidden rounded-[12px] bg-neutral-200">
                          <img
                            src={photo.dataUrl}
                            alt={t('b_photo', { n: i + 1 })}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== photo.id))}
                            aria-label={t('a11y_removePhoto', { n: i + 1 })}
                            className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white backdrop-blur active:scale-95"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <span className="absolute left-1.5 top-1.5 rounded-full bg-black/40 px-2 py-0.5 text-[9px] font-semibold text-white backdrop-blur">
                            {i + 1}
                          </span>
                        </div>
                        <input
                          value={photo.caption}
                          onChange={(e) =>
                            setPhotos((prev) =>
                              prev.map((x) =>
                                x.id === photo.id
                                  ? { ...x, caption: e.target.value.slice(0, LIMITS.captionMax) }
                                  : x,
                              ),
                            )
                          }
                          placeholder={t('b_caption')}
                          maxLength={LIMITS.captionMax}
                          className="mt-2 w-full rounded-lg border border-[#5b2c45]/12 bg-white/80 px-2 py-1.5 text-[12px] text-[#4a2c38] outline-none placeholder:text-[#9a7a86]/70"
                        />
                        <div className="mt-1.5 flex items-center justify-between">
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => movePhoto(i, -1)}
                              disabled={i === 0}
                              aria-label={t('b_moveLeft')}
                              className="grid h-7 w-7 place-items-center rounded-full bg-[#5b2c45]/08 text-[#5b2c45] disabled:opacity-25"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => movePhoto(i, 1)}
                              disabled={i === photos.length - 1}
                              aria-label={t('b_moveRight')}
                              className="grid h-7 w-7 place-items-center rounded-full bg-[#5b2c45]/08 text-[#5b2c45] disabled:opacity-25"
                            >
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="text-[9px] uppercase tracking-[0.12em] text-[#9a7a86]/70">
                            {(photo.bytes / 1024).toFixed(0)} KB
                          </span>
                        </div>
                      </motion.div>
                    ))}

                    {photos.length < LIMITS.maxPhotos && (
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        disabled={busyPhotos}
                        className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-dashed p-4 text-center transition active:scale-[0.98] disabled:opacity-50"
                        style={{ borderColor: `${p.ink}26`, background: `${p.surface}`, color: p.ink }}
                      >
                        {busyPhotos ? (
                          <>
                            <span className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            <span className="text-[11px] font-semibold opacity-70">{t('b_compressing')}</span>
                          </>
                        ) : (
                          <>
                            <span
                              className="grid h-11 w-11 place-items-center rounded-full"
                              style={{ background: `${p.accent}1c`, color: p.accent }}
                            >
                              <ImagePlus className="h-5 w-5" />
                            </span>
                            <span className="text-[11px] font-semibold">
                              {photos.length ? t('b_addMore') : t('b_addPhotos')}
                            </span>
                            <span className="text-[9px] opacity-45">
                              {photos.length}/{LIMITS.maxPhotos}
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <p className="px-1 text-[10px] leading-snug opacity-45">{t('b_photoNote')}</p>
                </div>
              )}

              {/* STEP 5 · EXTRAS */}
              {step === 5 && (
                <div className="space-y-3">
                  <div
                    className="rounded-[24px] border p-4 shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <p className="flex items-center gap-2 font-serif-display text-[16px] font-semibold">
                      <MusicIcon className="h-4 w-4" style={{ color: p.accent }} />
                      {t('b_music')}
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      <Chip
                        active={draft.music === 'none'}
                        accent={p.accent}
                        onClick={() => update('music', 'none')}
                      >
                        {t('b_musicNone')}
                      </Chip>
                      {(Object.keys(MUSIC_LABEL) as Exclude<MusicTrack, 'none'>[]).map((track) => (
                        <Chip
                          key={track}
                          active={draft.music === track}
                          accent={p.accent}
                          onClick={() => {
                            update('music', track);
                            sound.unlock();
                            sound.playMusic(track);
                          }}
                        >
                          {t(MUSIC_LABEL[track])}
                        </Chip>
                      ))}
                    </div>
                    <p className="mt-2 text-[10px] leading-snug opacity-45">{t('b_musicNote')}</p>
                  </div>

                  <div
                    className="rounded-[24px] border p-4 shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <p className="flex items-center gap-2 font-serif-display text-[16px] font-semibold">
                      <Clock className="h-4 w-4" style={{ color: p.accent }} />
                      {t('b_expiry')}
                    </p>
                    <div className="mt-2 grid grid-cols-4 gap-1.5">
                      {EXPIRY_HOURS.map((hours) => (
                        <Chip
                          key={hours}
                          active={draft.expiryHours === hours}
                          accent={p.accent}
                          onClick={() => update('expiryHours', hours)}
                        >
                          {t(EXPIRY_LABEL[hours])}
                        </Chip>
                      ))}
                    </div>
                    <p className="mt-2 text-[10px] leading-snug opacity-45">{t('b_expiryNote')}</p>
                  </div>

                  {theme.hasLoveMeter && (
                    <div
                      className="rounded-[24px] border p-4 shadow-soft backdrop-blur-md"
                      style={{ background: p.surface, borderColor: p.surfaceLine }}
                    >
                      <div className="flex items-center justify-between">
                        <p className="flex items-center gap-2 font-serif-display text-[16px] font-semibold">
                          <Heart className="h-4 w-4" style={{ color: p.accent }} />
                          {t('b_loveMeter')}
                        </p>
                        <span
                          className="font-serif-display text-[20px] font-bold"
                          style={{ color: p.accent }}
                        >
                          {draft.loveMeter}%
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] leading-snug opacity-45">{t('b_loveMeterSub')}</p>
                      <input
                        type="range"
                        min={LIMITS.loveMeterMin}
                        max={LIMITS.loveMeterMax}
                        step={1}
                        value={draft.loveMeter}
                        onChange={(e) => update('loveMeter', Number(e.target.value))}
                        className="de-range mt-2 w-full"
                        aria-label={t('b_loveMeter')}
                      />
                    </div>
                  )}

                  <div
                    className="rounded-[24px] border p-4 shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <Toggle
                      checked={draft.passwordEnabled}
                      onChange={(v) => {
                        update('passwordEnabled', v);
                        if (!v) update('password', '');
                      }}
                      label={t('b_password')}
                      description={t('b_passwordSub')}
                      accent={p.accent}
                    />
                    <AnimatePresence>
                      {draft.passwordEnabled && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="pt-3">
                            <TextInput
                              type="password"
                              placeholder={t('b_passwordPlaceholder')}
                              value={draft.password}
                              maxLength={LIMITS.passwordMax}
                              onChange={(e) => update('password', e.target.value)}
                              autoComplete="new-password"
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div
                    className="rounded-[24px] border p-4 shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <Toggle
                      checked={draft.unlockEnabled}
                      onChange={(v) => {
                        update('unlockEnabled', v);
                        if (v && !draft.unlockLocal) {
                          const base = new Date(Date.now() + 3600_000);
                          base.setMinutes(0, 0, 0);
                          update('unlockLocal', localInputValue(base));
                        }
                      }}
                      label={t('b_unlock')}
                      description={t('b_unlockSub')}
                      accent={p.accent}
                    />
                    <AnimatePresence>
                      {draft.unlockEnabled && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="pt-3">
                            <input
                              type="datetime-local"
                              value={draft.unlockLocal}
                              onChange={(e) => update('unlockLocal', e.target.value)}
                              className="w-full rounded-2xl border border-[#5b2c45]/15 bg-white/80 px-4 py-3.5 text-[16px] text-[#3c2533] outline-none focus:border-[#a34566]/50 focus:ring-4 focus:ring-[#e7b3c4]/40"
                            />
                            {unlockAt && unlockAt >= expiresAt && (
                              <p className="mt-2 text-xs font-semibold" style={{ color: '#c0392b' }}>
                                {t('b_expiryWarning')}
                              </p>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {/* STEP 6 · VOICE */}
              {step === 6 && (
                <div className="space-y-3">
                  <div
                    className="flex items-start gap-3 rounded-[22px] border p-4"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg"
                      style={{ background: `${p.accent}1f`, color: p.accent }}
                    >
                      🎙️
                    </span>
                    <div className="min-w-0">
                      <p className="font-serif-display text-[16px] font-semibold leading-snug">
                        {t('b_voiceTitle')}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug opacity-60">{t('b_voiceSub')}</p>
                      <span
                        className="mt-1.5 inline-block rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em]"
                        style={{ background: `${p.accent}18`, color: p.inkSoft }}
                      >
                        {t('b_voiceOptional')}
                      </span>
                    </div>
                  </div>
                  <VoiceRecorder
                    theme={theme}
                    maxSeconds={LIMITS.voiceMaxSeconds}
                    value={voice}
                    onChange={setVoice}
                  />
                </div>
              )}

              {/* STEP 7 · REVIEW */}
              {step === 7 && (
                <div className="space-y-3">
                  <div
                    className="overflow-hidden rounded-[26px] border shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <div
                      className="flex items-center gap-3 px-4 py-4"
                      style={{ background: `linear-gradient(140deg, ${p.bg[0]}, ${p.bg[1]})` }}
                    >
                      <span className="text-[34px] leading-none">{theme.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif-display text-[20px] font-semibold leading-tight">
                          {draft.to}
                        </p>
                        <p className="truncate text-[11px] opacity-65">
                          {t('b_fromValue', { name: draft.from })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => go(0)}
                        className="rounded-full border border-current/20 px-3 py-1 text-[10px] font-semibold"
                      >
                        {t('b_edit')}
                      </button>
                    </div>
                    <dl className="divide-y" style={{ borderColor: `${p.ink}12` }}>
                      {[
                        {
                          label: lang === 'ur' ? 'کھلنے کا طریقہ' : 'opens with',
                          value:
                            draft.openMethod === 'tap'
                              ? `${t('b_tap')} × ${draft.taps}`
                              : draft.openMethod === 'hold'
                                ? t('b_hold')
                                : t('b_slide'),
                          onEdit: () => go(2),
                        },
                        {
                          label: t('b_photosTitle'),
                          value: `${photos.length} / ${LIMITS.maxPhotos}`,
                          onEdit: () => go(4),
                        },
                        {
                          label: t('b_voiceValue'),
                          value: voice ? formatDuration(voice.durationMs, lang) : t('b_voiceNone'),
                          onEdit: () => go(6),
                        },
                        {
                          label: t('b_music'),
                          value: draft.music === 'none' ? t('b_musicNone') : t(MUSIC_LABEL[draft.music]),
                          onEdit: () => go(5),
                        },
                        {
                          label: t('b_expiry'),
                          value: t(EXPIRY_LABEL[draft.expiryHours]),
                          onEdit: () => go(5),
                        },
                        {
                          label: t('b_password'),
                          value: draft.passwordEnabled ? t('v_lockedTitle') : '—',
                          onEdit: () => go(5),
                        },
                        {
                          label: t('b_unlock'),
                          value: draft.unlockEnabled && unlockAt ? new Date(unlockAt).toLocaleString() : '—',
                          onEdit: () => go(5),
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="flex items-center justify-between gap-3 px-4 py-2.5"
                          style={{ borderColor: `${p.ink}10` }}
                        >
                          <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] opacity-45">
                            {row.label}
                          </dt>
                          <dd className="flex min-w-0 items-center gap-2 text-right text-[12px] font-semibold">
                            <span className="truncate">{row.value}</span>
                            <button
                              type="button"
                              onClick={row.onEdit}
                              aria-label={t('b_edit')}
                              className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current/15"
                            >
                              <ChevronRight
                                className="h-3 w-3"
                                style={{ transform: isRTL ? 'scaleX(-1)' : undefined }}
                              />
                            </button>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreview(true)}
                    className="flex w-full items-center justify-between gap-3 rounded-[22px] border-2 border-dashed p-4 text-left transition active:scale-[0.98]"
                    style={{ borderColor: `${p.accent}88`, background: `${p.accent}0f`, color: p.ink }}
                  >
                    <span>
                      <span className="block font-serif-display text-[16px] font-semibold">
                        {t('b_previewLabel')}
                      </span>
                      <span className="mt-0.5 block text-[11px] opacity-60">{t('b_reviewSub')}</span>
                    </span>
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full"
                      style={{ background: p.accent, color: p.accentInk }}
                    >
                      <Eye className="h-4 w-4" />
                    </span>
                  </button>

                  <div
                    className="rounded-[22px] border p-4 shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <p className="text-center font-serif-display text-[17px] font-semibold">
                      {t('b_readyTitle')}
                    </p>
                    <p className="mt-1 text-center text-[11px] leading-snug opacity-55">{t('b_readySub')}</p>
                    <Button
                      accent={p.accent}
                      accentInk={p.accentInk}
                      full
                      className="mt-3"
                      onClick={() => void submit()}
                      disabled={creating}
                      icon={Send}
                    >
                      {creating ? t('b_creatingLink') : t('b_createLink')}
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {error && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              className="mt-3 rounded-xl bg-[#c0392b]/10 px-3 py-2 text-center text-[12px] font-semibold text-[#a33224]"
            >
              {error}
            </motion.p>
          )}
        </div>
      </div>

      {/* bottom action bar */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 px-4 pb-3">
        <div
          className="mx-auto flex max-w-lg items-center justify-between gap-3 rounded-[26px] border border-white/40 px-3 py-2.5 shadow-lift backdrop-blur-xl"
          style={{ background: p.surface, color: p.ink }}
        >
          <button
            type="button"
            onClick={() => (step === 0 ? navigate('/') : go(step - 1))}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-xs font-semibold opacity-70 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" style={{ transform: isRTL ? 'scaleX(-1)' : undefined }} />
            {t('b_back')}
          </button>
          <span className="hidden items-center gap-1 text-[10px] opacity-40 sm:flex">
            <Sparkles className="h-3 w-3" />
            {t('b_draftSaved')}
          </span>
          {step < LAST_STEP ? (
            <Button
              accent={p.accent}
              accentInk={p.accentInk}
              onClick={() => go(step + 1)}
              className="!min-h-[46px] !px-5 !text-[13px]"
            >
              {t('b_next')}
              <ArrowRight className="h-4 w-4" style={{ transform: isRTL ? 'scaleX(-1)' : undefined }} />
            </Button>
          ) : (
            <Button
              accent={p.accent}
              accentInk={p.accentInk}
              onClick={() => void submit()}
              disabled={creating}
              className="!min-h-[46px] !px-5 !text-[13px]"
            >
              {creating ? t('b_creating') : t('b_create')}
            </Button>
          )}
        </div>
      </div>

      {/* live preview overlay */}
      <AnimatePresence>
        {preview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] overflow-y-auto bg-black/40"
          >
            <div className="relative min-h-full">
              <Experience envelope={previewEnvelope} />
              <button
                type="button"
                onClick={() => setPreview(false)}
                aria-label={t('b_closePreview')}
                className="fixed right-3 top-3 z-[130] inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-black/60 px-4 text-[11px] font-semibold text-white backdrop-blur"
              >
                <X className="h-3.5 w-3.5" />
                {t('b_closePreview')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* creating overlay */}
      <AnimatePresence>
        {creating && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[140] grid place-items-center bg-[#2a1822]/55 px-6 backdrop-blur-sm"
          >
            <div className="w-full max-w-[300px] rounded-[26px] bg-[#fffaf4] p-6 text-center shadow-lift">
              <motion.div
                animate={{ y: [0, -8, 0], rotate: [-3, 3, -3] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                className="mx-auto grid h-16 w-20 place-items-center rounded-xl text-3xl"
                style={{ background: p.envelope, boxShadow: `0 16px 28px -16px ${p.ink}66` }}
              >
                💌
              </motion.div>
              <p className="mt-4 font-serif-display text-[18px] font-semibold text-[#3c2533]">
                {t('b_creating')}
              </p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#5b2c45]/12">
                <motion.div
                  className="h-full rounded-full"
                  animate={{ width: `${Math.max(6, progress)}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                  style={{ background: p.accent }}
                />
              </div>
              <p className="mt-2 text-[11px] font-semibold text-[#8d6b7a]">{progress}%</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
