import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Clock, Heart, RotateCcw, Send, Volume2, VolumeX } from 'lucide-react';
import type { PublicEnvelope } from '@shared/types';
import { LIMITS } from '@shared/types';
import { getTheme } from '@/themes';
import { useI18n, formatDuration } from '@/lib/i18n';
import { sound, useMuted } from '@/lib/sound';
import { celebrate } from '@/lib/celebrate';
import { sendReply, sendVoiceReply } from '@/lib/api';
import { ThemeBackdrop } from './ThemeBackdrop';
import { Envelope3D } from './Envelope3D';
import { TapFeedback } from './TapFeedback';
import { ParticleSystem, type ParticleSystemHandle } from './ParticleSystem';
import { Handwriting } from './Handwriting';
import { Album } from './Album';
import { Surprise } from './surprises';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import { VoiceRecorder, type BuilderVoice } from './VoiceRecorder';
import { Button, StepDots } from './ui';

const REACTIONS = ['❤️', '😢', '😍', '🤗', '🎉', '🌙', '🙏', '💐', '😘', '😂', '🌟', '🤍'];

function useTick(ms = 15000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export function TimeLeftChip({
  expiresAt,
  accent,
  ink,
  surface,
  compact = false,
}: {
  expiresAt: number;
  accent: string;
  ink: string;
  surface: string;
  compact?: boolean;
}) {
  const { t, lang } = useI18n();
  const now = useTick(15000);
  const ms = Math.max(0, expiresAt - now);
  const label = formatDuration(ms, lang);
  const text = t('v_timeLeft', { time: label });
  return (
    <span
      className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold backdrop-blur-md"
      style={{ background: surface, borderColor: `${ink}14`, color: ink }}
      title={text}
      aria-label={text}
    >
      <Clock className="h-3 w-3" style={{ color: accent }} aria-hidden="true" />
      {compact ? label : label}
    </span>
  );
}

function MusicButton({
  track,
  accent,
  ink,
  surface,
}: {
  track: PublicEnvelope['music'];
  accent: string;
  ink: string;
  surface: string;
}) {
  const [muted, setMuted] = useMuted();
  const { t } = useI18n();
  if (track === 'none') return null;
  return (
    <button
      type="button"
      onClick={() => {
        sound.unlock();
        setMuted(!muted);
      }}
      aria-label={muted ? t('v_musicOn') : t('v_musicOff')}
      title={muted ? t('v_musicOn') : t('v_musicOff')}
      className="grid h-[30px] w-[30px] place-items-center rounded-full border backdrop-blur-md active:scale-95"
      style={{ background: surface, borderColor: `${ink}14`, color: ink }}
    >
      {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
    </button>
  );
}

export function Experience({ envelope, onReplay }: { envelope: PublicEnvelope; onReplay?: () => void }) {
  const { t, isRTL, lang } = useI18n();
  const theme = getTheme(envelope.theme);
  const p = theme.palette;
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'content'>('sealed');
  const [opening, setOpening] = useState(false);
  const [section, setSection] = useState(0);
  const [direction, setDirection] = useState(1);
  const [sunny, setSunny] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [intensity, setIntensity] = useState(1);
  const burstRef = useRef<ParticleSystemHandle>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const reduced = useReducedMotion();

  const sections = useMemo(() => {
    const list: { kind: 'letter' | 'voice' | 'photos' | 'surprise' | 'reply'; label: string }[] = [
      { kind: 'letter', label: t('v_sectionLetter') },
    ];
    if (envelope.voice) list.push({ kind: 'voice', label: t('v_sectionVoice') });
    if (envelope.photos.length > 0) list.push({ kind: 'photos', label: t('v_sectionPhotos') });
    list.push({ kind: 'surprise', label: t('v_sectionSurprise') });
    list.push({ kind: 'reply', label: t('v_sectionReply') });
    return list;
  }, [envelope.photos.length, envelope.voice, t]);

  const burst = useCallback((x: number, y: number, count = 12) => {
    burstRef.current?.burst(x, y, count);
  }, []);

  useEffect(() => {
    if (envelope.music !== 'none') sound.playMusic(envelope.music);
    return () => sound.stopMusic();
  }, [envelope.music]);

  useEffect(() => {
    if (!opening) return;
    const id = window.setTimeout(() => {
      setPhase('content');
      setOpening(false);
    }, 1750);
    return () => window.clearTimeout(id);
  }, [opening]);

  const handleOpen = () => {
    sound.unlock();
    sound.sfx('chime');
    setOpening(true);
    setPhase('opening');
    burst(window.innerWidth * 0.5, window.innerHeight * 0.44, 36);
    void celebrate(envelope.theme, true);
  };

  const animateTo = (next: number) => {
    if (next < 0 || next >= sections.length) return;
    setDirection(next > section ? 1 : -1);
    setSection(next);
  };

  const reset = () => {
    if (onReplay) {
      onReplay();
      return;
    }
    setPhase('sealed');
    setOpening(false);
    setSection(0);
    setSunny(false);
    setIntensity(1);
    setReplayKey((k) => k + 1);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const target = e.target as HTMLElement;
    if (target.closest('input,textarea,button,a,[data-no-swipe]')) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const t0 = e.changedTouches[0];
    if (!t0) return;
    const dx = t0.clientX - touchStart.current.x;
    const dy = t0.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) animateTo(section + 1);
    else animateTo(section - 1);
  };

  const sectionLabels = sections.map((s) => s.label);

  return (
    <div className="relative min-h-[100dvh] w-full" style={{ color: p.ink }}>
      <ThemeBackdrop theme={theme} intensity={intensity} sunny={sunny} />
      <TapFeedback config={theme.particles} color={p.accent} bgGlow={p.glow} />

      {/* burst layer */}
      <div className="pointer-events-none fixed inset-0 z-[60]">
        <ParticleSystem ref={burstRef} config={theme.particles} ambient={false} />
      </div>

      {/* top bar */}
      <header className="safe-top fixed inset-x-0 top-0 z-40">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 pt-2">
          <div
            className="flex min-h-[30px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold backdrop-blur-md"
            style={{ background: p.surface, borderColor: `${p.ink}14`, color: p.ink }}
          >
            <span aria-hidden="true">{theme.emoji}</span>
            <span className="max-w-[120px] truncate">{envelope.to}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <TimeLeftChip expiresAt={envelope.expiresAt} accent={p.accent} ink={p.ink} surface={p.surface} />
            <MusicButton track={envelope.music} accent={p.accent} ink={p.ink} surface={p.surface} />
          </div>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {phase !== 'content' ? (
          <motion.main
            key="sealed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.45 }}
            className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center px-5 pb-10 pt-24"
          >
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-1 text-center"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em] opacity-50">
                {theme.name} · {t('appName')}
              </p>
              <h1 className="mt-1 font-serif-display text-[26px] font-semibold leading-tight text-shadow-soft sm:text-[30px]">
                {t('v_sealedFor', { name: envelope.to })}
              </h1>
            </motion.div>

            <Envelope3D
              key={replayKey}
              theme={theme}
              to={envelope.to}
              from={envelope.from}
              method={envelope.openMethod}
              taps={envelope.taps}
              opening={opening}
              onOpen={handleOpen}
              onBurst={burst}
              onIntensityChange={(v) => setIntensity(1 - v * 0.55)}
              className="mt-6"
            />

            <div className="mt-2 flex flex-col items-center gap-1 text-center">
              <p className="text-[12px] opacity-55">
                {t('v_timeLeft', {
                  time: formatDuration(Math.max(0, envelope.expiresAt - Date.now()), lang),
                })}
              </p>
              <p className="font-hand-caveat text-lg opacity-70">— {envelope.from}</p>
            </div>
          </motion.main>
        ) : (
          <motion.main
            key="content"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 24, delay: 0.1 }}
            className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-32 pt-24"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            ref={contentRef}
          >
            <div className="mb-1 flex items-center justify-between gap-2 px-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] opacity-45">
                {sections[section]?.label}
              </p>
              <p className="text-[10px] opacity-40">
                {envelope.from ? t('v_fromName', { name: envelope.from }) : ''}
              </p>
            </div>

            <AnimatePresence mode="wait" custom={direction}>
              <motion.section
                key={sections[section]?.kind || section}
                custom={direction}
                initial={{ opacity: 0, x: reduced ? 0 : direction * 42, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: reduced ? 0 : direction * -36, scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="flex-1"
              >
                {sections[section]?.kind === 'letter' && (
                  <Handwriting
                    text={envelope.letter}
                    font={envelope.letterFont}
                    to={envelope.to}
                    from={envelope.from}
                    accent={p.accent}
                    ink={p.paperInk}
                    paperClass="paper"
                  />
                )}

                {sections[section]?.kind === 'voice' && envelope.voice && (
                  <div
                    className="rounded-[30px] border p-5 pb-6 shadow-soft backdrop-blur-md"
                    style={{ background: p.surface, borderColor: p.surfaceLine }}
                  >
                    <div className="text-center">
                      <span className="text-3xl" aria-hidden="true">
                        🎙️
                      </span>
                      <h2 className="mt-2 font-serif-display text-[23px] font-semibold leading-tight">
                        {t('v_voiceFrom', { name: envelope.from })}
                      </h2>
                      <p className="mt-1 text-[12px] leading-snug opacity-60">{t('v_voiceTapPlay')}</p>
                    </div>
                    <div className="mt-5">
                      <VoiceNotePlayer
                        src={envelope.voice.url}
                        durationMs={envelope.voice.durationMs}
                        mime={envelope.voice.mime}
                        accent={p.accent}
                        ink={p.ink}
                        dark={p.dark}
                        label={t('v_label')}
                      />
                    </div>
                  </div>
                )}

                {sections[section]?.kind === 'photos' && (
                  <Album photos={envelope.photos} accent={p.accent} ink={p.ink} dark={p.dark} />
                )}

                {sections[section]?.kind === 'surprise' && (
                  <Surprise
                    theme={theme}
                    envelope={envelope}
                    burst={burst}
                    onSunny={() => setSunny(true)}
                    onContinue={() => animateTo(section + 1)}
                  />
                )}

                {sections[section]?.kind === 'reply' && (
                  <ReplySection envelope={envelope} theme={theme} onReplay={reset} burst={burst} />
                )}
              </motion.section>
            </AnimatePresence>
          </motion.main>
        )}
      </AnimatePresence>

      {/* bottom nav */}
      {phase === 'content' && (
        <motion.nav
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 28, delay: 0.25 }}
          className="safe-bottom fixed inset-x-0 bottom-0 z-40 px-4 pb-3"
        >
          <div
            className="mx-auto flex max-w-md items-center justify-between gap-3 rounded-[26px] border border-white/40 px-3 py-2.5 shadow-lift backdrop-blur-xl"
            style={{ background: p.surface }}
          >
            <button
              type="button"
              onClick={() => animateTo(section - 1)}
              disabled={section === 0}
              aria-label={t('v_back')}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-2 text-xs font-semibold disabled:opacity-25"
              style={{ color: p.ink }}
            >
              <ArrowLeft className="h-4 w-4" style={{ transform: isRTL ? 'scaleX(-1)' : undefined }} />
              {t('v_back')}
            </button>

            <StepDots
              count={sections.length}
              index={section}
              onSelect={animateTo}
              accent={p.accent}
              labels={sectionLabels}
              light={p.dark}
            />

            {section < sections.length - 1 ? (
              <Button
                accent={p.accent}
                accentInk={p.accentInk}
                onClick={() => animateTo(section + 1)}
                className="!min-h-[44px] !px-4 !text-xs"
              >
                {t('v_next')}
                <ArrowRight className="h-4 w-4" style={{ transform: isRTL ? 'scaleX(-1)' : undefined }} />
              </Button>
            ) : (
              <span className="min-w-[70px] text-center text-[10px] font-semibold uppercase tracking-[0.14em] opacity-40">
                ♡
              </span>
            )}
          </div>
        </motion.nav>
      )}
    </div>
  );
}

/* ───────────────────────────── REPLY ───────────────────────────── */
function ReplySection({
  envelope,
  theme,
  onReplay,
  burst,
}: {
  envelope: PublicEnvelope;
  theme: ReturnType<typeof getTheme>;
  onReplay: () => void;
  burst: (x: number, y: number, count?: number) => void;
}) {
  const { t } = useI18n();
  const p = theme.palette;
  const [emoji, setEmoji] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [showVoice, setShowVoice] = useState(false);
  const [replyVoice, setReplyVoice] = useState<BuilderVoice | null>(null);

  const submit = async () => {
    if (envelope.preview) return;
    if (!emoji) {
      setError(t('v_react'));
      return;
    }
    setSending(true);
    setError('');
    try {
      if (replyVoice) {
        await sendVoiceReply(envelope.id, emoji, message.trim(), {
          blob: replyVoice.blob,
          filename: replyVoice.filename,
          durationMs: replyVoice.durationMs,
        });
      } else {
        await sendReply(envelope.id, emoji, message.trim());
      }
      setSent(true);
      void celebrate(envelope.theme, true);
      burst(window.innerWidth / 2, window.innerHeight * 0.4, 26);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('v_replyError'));
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div className="flex flex-col items-center pt-6 text-center">
        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 12 }}
          className="grid h-28 w-28 place-items-center rounded-full text-6xl"
          style={{ background: p.surface, boxShadow: `0 0 60px ${p.glow}55` }}
        >
          {emoji}
        </motion.div>
        <h2 className="mt-5 font-serif-display text-[26px] font-semibold">{t('v_replySent')}</h2>
        <p className="mt-2 max-w-[280px] text-sm opacity-60">{t('v_replySentSub')}</p>
        {sent && message && (
          <div
            className="paper-plain mt-6 w-full max-w-[320px] rounded-xl p-4 text-left font-hand-kalam text-xl"
            style={{ color: '#4a3428' }}
          >
            “{message}”
          </div>
        )}
        {sent && replyVoice && (
          <div className="mt-3 w-full max-w-[320px]">
            <VoiceNotePlayer
              src={replyVoice.url}
              durationMs={replyVoice.durationMs}
              mime={replyVoice.mime}
              accent={p.accent}
              ink={p.ink}
              dark={p.dark}
              label={t('v_replyYourVoice')}
            />
          </div>
        )}
        <div className="mt-8 flex flex-col items-center gap-2">
          <Button
            accent={p.accent}
            accentInk={p.accentInk}
            onClick={onReplay}
            icon={RotateCcw}
            variant="soft"
          >
            {t('v_replay')}
          </Button>
          <p className="text-[11px] opacity-40">♡</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div
        className="rounded-[30px] border p-5 pb-6 shadow-soft backdrop-blur-md"
        style={{ background: p.surface, borderColor: p.surfaceLine }}
      >
        <div className="text-center">
          <Heart className="mx-auto h-5 w-5" style={{ color: p.accent }} />
          <h2 className="mt-2 font-serif-display text-[24px] font-semibold">{t('v_replyPrompt')}</h2>
          <p className="mt-1 text-[12px] leading-snug opacity-60">{t('v_replySub')}</p>
        </div>

        <p className="mt-5 text-center text-[10px] font-semibold uppercase tracking-[0.18em] opacity-45">
          {t('v_react')}
        </p>
        <div className="mt-2 grid grid-cols-6 gap-1.5">
          {REACTIONS.map((e) => (
            <motion.button
              key={e}
              type="button"
              aria-pressed={emoji === e}
              aria-label={e}
              whileTap={{ scale: 0.75 }}
              onClick={(ev) => {
                setEmoji(e);
                setError('');
                burst(ev.clientX, ev.clientY, 9);
              }}
              animate={emoji === e ? { scale: 1.16, y: -3 } : { scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 14 }}
              className="grid aspect-square place-items-center rounded-2xl text-[22px] transition-colors"
              style={{
                background: emoji === e ? `${p.accent}22` : `${p.ink}08`,
                boxShadow: emoji === e ? `inset 0 0 0 1.5px ${p.accent}77` : undefined,
              }}
            >
              {e}
            </motion.button>
          ))}
        </div>

        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, 400))}
          placeholder={t('v_replyPlaceholder')}
          rows={3}
          className="mt-4 w-full resize-none rounded-2xl border p-3.5 text-[15px] leading-relaxed outline-none"
          style={{ background: `${p.paper}cc`, borderColor: `${p.ink}18`, color: p.paperInk }}
        />
        <div className="mt-1 flex items-center justify-between px-1">
          <span className="text-[10px] opacity-40">
            {error || (envelope.preview ? t('v_senderNote') : '')}
          </span>
          <span className="text-[10px] opacity-35">{message.length}/400</span>
        </div>

        <div className="mt-3">
          {!showVoice ? (
            <button
              type="button"
              onClick={() => setShowVoice(true)}
              disabled={envelope.preview}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-semibold disabled:opacity-40"
              style={{ borderColor: `${p.ink}22`, color: p.ink }}
            >
              🎙️ {t('v_replyTitle')}
            </button>
          ) : (
            <div data-no-swipe>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[11px] font-semibold opacity-70">{t('v_replySub')}</p>
                <button
                  type="button"
                  onClick={() => {
                    setReplyVoice(null);
                    setShowVoice(false);
                  }}
                  className="text-[10px] font-semibold uppercase tracking-[0.12em] opacity-45"
                >
                  {t('close')}
                </button>
              </div>
              <VoiceRecorder
                theme={theme}
                maxSeconds={LIMITS.replyVoiceMaxSeconds}
                value={replyVoice}
                onChange={setReplyVoice}
              />
            </div>
          )}
        </div>

        <Button
          accent={p.accent}
          accentInk={p.accentInk}
          full
          className="mt-3"
          onClick={submit}
          disabled={sending || envelope.preview}
          icon={Send}
        >
          {sending ? t('v_sending') : replyVoice ? t('v_replySend') : t('v_send')}
        </Button>

        {envelope.preview && <p className="mt-2 text-center text-[10px] opacity-45">{t('v_senderNote')}</p>}
      </div>

      <div className="mt-6 text-center">
        <button
          type="button"
          onClick={onReplay}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold opacity-60"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('v_replay')}
        </button>
      </div>
    </div>
  );
}
