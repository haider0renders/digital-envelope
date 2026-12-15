import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { useQuality } from '@/lib/perf';
import { subscribeRaf } from '@/lib/raf';
import { useI18n } from '@/lib/i18n';

interface Props {
  src: string;
  durationMs: number;
  mime: string;
  accent: string;
  ink: string;
  dark?: boolean;
  /** small label above the waveform, e.g. "voice note" */
  label?: string;
  compact?: boolean;
}

const BAR_COUNT = 28;

function seededBars(seed: number): number[] {
  return Array.from({ length: BAR_COUNT }, (_, i) => {
    const x = Math.sin((i + 1) * (seed + 7.13)) * 43758.5453;
    const r = x - Math.floor(x);
    return 0.22 + r * 0.78;
  });
}

/** Convert an /uploads path to an absolute URL so AudioContext is happy. */
function absolute(src: string) {
  if (/^https?:|^blob:|^data:/.test(src)) return src;
  return new URL(src, window.location.origin).toString();
}

export function VoiceNotePlayer({ src, durationMs, mime, accent, ink, dark, label, compact }: Props) {
  const { t } = useI18n();
  const { budget } = useQuality();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationMs / 1000);
  const [levels, setLevels] = useState<number[]>([]);
  const [unsupported, setUnsupported] = useState(false);
  const [failed, setFailed] = useState(false);
  const staticBars = useMemo(() => seededBars(src.length + 3), [src]);

  // canPlayType fallback: some iOS builds refuse webm, for example.
  useEffect(() => {
    const a = document.createElement('audio');
    const support = a.canPlayType(mime || 'audio/mpeg');
    if (!mime) return;
    // "maybe"/"probably" are fine; "" means the browser does not know it.
    if (support === '') setUnsupported(true);
  }, [mime]);

  const ensureGraph = useCallback(() => {
    if (budget.waveform !== 'analyser') return;
    const audio = audioRef.current;
    if (!audio || ctxRef.current) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      ctxRef.current = ctx;
      analyserRef.current = analyser;
      sourceRef.current = source;
    } catch {
      // CORS or unsupported: fall back to the CSS bars.
      ctxRef.current = null;
    }
  }, [budget.waveform]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrent(audio.currentTime);
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0.05) setDuration(audio.duration);
    };
    const onEnd = () => {
      setPlaying(false);
      setCurrent(0);
      audio.currentTime = 0;
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('ended', onEnd);
    audio.addEventListener('error', () => setFailed(true));
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('ended', onEnd);
    };
  }, []);

  // analyser sampling on the shared rAF loop, only while playing
  useEffect(() => {
    if (!playing || budget.waveform !== 'analyser') return;
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    const unsubscribe = subscribeRaf(() => {
      analyser.getByteFrequencyData(data);
      const per = Math.floor(data.length / BAR_COUNT) || 1;
      const next: number[] = [];
      for (let i = 0; i < BAR_COUNT; i++) {
        let sum = 0;
        for (let j = 0; j < per; j++) sum += data[i * per + j] ?? 0;
        next.push(Math.max(0.08, Math.min(1, sum / per / 190)));
      }
      setLevels(next);
    });
    return () => {
      unsubscribe();
      setLevels([]);
    };
  }, [playing, budget.waveform]);

  // close the audio graph on unmount
  useEffect(() => {
    return () => {
      sourceRef.current?.disconnect();
      analyserRef.current?.disconnect();
      const ctx = ctxRef.current;
      ctxRef.current = null;
      if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
    };
  }, []);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    ensureGraph();
    if (ctxRef.current?.state === 'suspended') await ctxRef.current.resume().catch(() => undefined);
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setFailed(true);
    }
  };

  const seek = (value: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const max = Number.isFinite(audio.duration) ? audio.duration : duration;
    audio.currentTime = Math.max(0, Math.min(max, value));
    setCurrent(audio.currentTime);
  };

  const ratio = duration > 0 ? Math.min(1, current / duration) : 0;
  const activeBars = levels.length === BAR_COUNT ? levels : staticBars;
  const elapsedLabel = formatClock(current * 1000);
  const totalLabel = formatClock((duration || durationMs / 1000) * 1000);
  const glow = budget.shadows;

  if (failed) {
    return (
      <div
        className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-[12px]"
        style={{ borderColor: `${ink}22`, color: ink }}
      >
        <span className="opacity-70">{t('v_voiceFailed')}</span>
        <a href={src} className="font-semibold underline underline-offset-2" download>
          {t('v_voiceDownload')}
        </a>
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center gap-3 rounded-[22px] border px-3 py-2.5 ${compact ? '' : 'pr-4'}`}
      style={{
        borderColor: `${ink}22`,
        background: dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.55)',
        color: ink,
      }}
    >
      <audio ref={audioRef} src={absolute(src)} preload="metadata" playsInline />

      <motion.button
        type="button"
        onClick={() => void toggle()}
        aria-label={playing ? t('v_pause') : t('v_play')}
        whileTap={{ scale: 0.92 }}
        className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full"
        style={{ background: accent, color: '#fff' }}
      >
        {glow && (
          <span
            aria-hidden="true"
            className={
              playing
                ? 'decor-pulse absolute inset-0 rounded-full'
                : 'absolute inset-0 rounded-full opacity-40'
            }
            style={{ boxShadow: `0 0 0 6px ${accent}22, 0 0 22px ${accent}55` }}
          />
        )}
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
      </motion.button>

      <div className="min-w-0 flex-1">
        {label && (
          <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.16em] opacity-50">{label}</p>
        )}
        <div className="relative flex h-9 items-center gap-[3px]">
          {activeBars.map((h, i) => {
            const played = i / BAR_COUNT <= ratio;
            return (
              <span
                key={i}
                className="flex-1 rounded-full transition-[height,opacity] duration-100"
                style={{
                  height: `${Math.round(6 + h * 26)}px`,
                  background: played ? accent : `${ink}33`,
                  opacity: played ? 1 : 0.7,
                  minWidth: 2,
                }}
              />
            );
          })}
          <input
            type="range"
            min={0}
            max={Math.max(0.1, duration || durationMs / 1000)}
            step={0.05}
            value={current}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label={t('v_scrub')}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
        <div className="mt-0.5 flex items-center justify-between text-[10px] font-medium tabular-nums opacity-55">
          <span>{elapsedLabel}</span>
          <span>{totalLabel}</span>
        </div>
      </div>

      {unsupported && (
        <a
          href={src}
          download
          className="shrink-0 self-start text-[10px] font-semibold underline underline-offset-2 opacity-70"
          title={t('v_voiceDownload')}
        >
          {t('v_voiceDownload')}
        </a>
      )}
    </div>
  );
}

function formatClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
