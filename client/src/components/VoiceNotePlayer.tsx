import { useMemo, useRef, useState, useEffect, type CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';
import { useQuality } from '@/lib/perf';
import { useI18n } from '@/lib/i18n';
import { VOICE_NOTE_VOLUME } from '@/lib/audioLevels';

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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function VoiceNotePlayer({ src, durationMs, mime, accent, ink, dark, label, compact }: Props) {
  const { t } = useI18n();
  const { budget } = useQuality();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(() => Math.max(0, durationMs / 1000));
  const [unsupported, setUnsupported] = useState(false);
  const [failed, setFailed] = useState(false);
  const bars = useMemo(() => seededBars(src.length + 3), [src]);

  // Reset local playback state if the source changes.
  const srcRef = useRef(src);
  useEffect(() => {
    if (srcRef.current === src) return;
    srcRef.current = src;
    const audio = audioRef.current;
    setPlaying(false);
    setCurrent(0);
    setDuration(Math.max(0, durationMs / 1000));
    setFailed(false);
    if (audio) {
      try {
        audio.pause();
        audio.load();
      } catch {
        /* ignore */
      }
    }
  }, [src, durationMs]);

  // Media events only — no Web Audio graph. Everything is detached and the
  // audio resource released on unmount.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    // React StrictMode re-runs effects in development: the cleanup below strips
    // `src` to release the resource, so restore it when the effect remounts.
    if (audio.getAttribute('src') !== src) audio.src = src;
    audio.volume = VOICE_NOTE_VOLUME;

    const onTime = () => {
      setCurrent(Number.isFinite(audio.currentTime) ? audio.currentTime : 0);
    };
    const onMeta = () => {
      const d = audio.duration;
      if (Number.isFinite(d) && d > 0.05 && d < 3600) setDuration(d);
    };
    const onEnded = () => {
      setPlaying(false);
      setCurrent(0);
      try {
        audio.currentTime = 0;
      } catch {
        /* ignore */
      }
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onError = () => {
      setPlaying(false);
      setFailed(true);
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      try {
        audio.pause();
      } catch {
        /* ignore */
      }
      audio.removeAttribute('src');
      try {
        audio.load();
      } catch {
        /* ignore */
      }
    };
  }, [src]);

  // canPlayType fallback: some iOS builds refuse webm, for example.
  useEffect(() => {
    if (!mime) {
      setUnsupported(false);
      return;
    }
    let support: string;
    try {
      const probe = document.createElement('audio');
      support = probe.canPlayType(mime);
    } catch {
      support = '';
    }
    setUnsupported(support === '');
  }, [mime, src]);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing || !audio.paused) {
      audio.pause();
      return;
    }
    if (failed) {
      setFailed(false);
      try {
        audio.load();
      } catch {
        /* ignore */
      }
    }
    try {
      await audio.play();
    } catch {
      setPlaying(false);
      setFailed(true);
    }
  };

  const maxDuration = Math.max(0.1, duration > 0 ? duration : durationMs / 1000);
  const seek = (value: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = clamp(value, 0, maxDuration);
    try {
      audio.currentTime = next;
    } catch {
      /* ignore */
    }
    setCurrent(next);
  };

  const ratio = maxDuration > 0 ? clamp(current / maxDuration, 0, 1) : 0;
  const elapsedLabel = formatClock(current * 1000);
  const totalLabel = formatClock(maxDuration * 1000);
  const glow = budget.shadows;
  const animateBars = playing && budget.tier !== 'low';

  if (failed) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-[12px]"
        style={{ borderColor: `${ink}22`, color: ink }}
      >
        <span className="opacity-70">{t('v_voiceFailed')}</span>
        <a href={src} className="shrink-0 font-semibold underline underline-offset-2" download>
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
      <audio ref={audioRef} src={src} preload="metadata" playsInline />

      <button
        type="button"
        onClick={() => void toggle()}
        aria-label={playing ? t('v_pause') : t('v_play')}
        aria-pressed={playing}
        className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full transition active:scale-95"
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
        {playing ? (
          <Pause className="relative h-4 w-4" aria-hidden="true" />
        ) : (
          <Play className="relative h-4 w-4 translate-x-[1px]" aria-hidden="true" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        {label && (
          <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.16em] opacity-50">
            {label}
          </p>
        )}

        {/* waveform: transform-only bars, animated only while playing */}
        <div className="flex h-8 items-center gap-[3px]" aria-hidden="true">
          {bars.map((h, i) => {
            const lo = 0.18 + h * 0.22;
            const heightPx = Math.round(12 + h * 20);
            const played = ratio > 0 && i / BAR_COUNT <= ratio;
            const style = {
              height: `${heightPx}px`,
              background: played ? accent : `${ink}33`,
              opacity: played ? 1 : 0.7,
              '--de-bar-lo': lo.toFixed(3),
              animationDelay: `${((i % 7) * 0.1).toFixed(2)}s`,
              animationDuration: `${(0.85 + (i % 5) * 0.1).toFixed(2)}s`,
              transform: animateBars ? undefined : `scaleY(${lo.toFixed(3)})`,
              transformOrigin: 'center',
            } as CSSProperties;
            return (
              <span
                key={i}
                className={`de-voice-bar min-w-[2px] flex-1 rounded-full transition-colors duration-150 ${
                  animateBars ? 'is-playing' : ''
                }`}
                style={style}
              />
            );
          })}
        </div>

        {/* visible progress bar + seek */}
        <div dir="ltr" className="mt-1.5">
          <div className="relative h-6">
            <div
              className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full"
              style={{ background: `${ink}1f` }}
            >
              <div
                className="h-full w-full origin-left rounded-full"
                style={{
                  background: accent,
                  transform: `scaleX(${ratio})`,
                  transition: playing ? 'transform 120ms linear' : 'none',
                }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={maxDuration}
              step={0.05}
              value={clamp(current, 0, maxDuration)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label={t('v_scrub')}
              aria-valuetext={`${elapsedLabel} / ${totalLabel}`}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-medium tabular-nums opacity-55">
            <span>{elapsedLabel}</span>
            <span>{totalLabel}</span>
          </div>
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
