import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Pause, Play, RotateCcw, Square, Trash2, Upload } from 'lucide-react';
import { LIMITS } from '@shared/types';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import {
  mimeFromFileName,
  readFileDuration,
  useRecorder,
  type RecordedVoice,
  type RecorderError,
} from '@/lib/recorder';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import type { ThemeConfig } from '@/themes';

const ACCEPT = '.mp3,.m4a,.webm,.ogg,.wav,audio/mpeg,audio/mp4,audio/webm,audio/ogg,audio/wav';

export type BuilderVoice = RecordedVoice;

const RECORDER_ERROR_KEYS: Record<Exclude<RecorderError, ''>, TranslationKey> = {
  denied: 'v_micDenied',
  'not-found': 'v_micNotFound',
  unsupported: 'v_micUnsupported',
  failed: 'v_micError',
  empty: 'v_recordFailed',
};

const TICK_LABELS = ['0', '1', '2'];

export function VoiceRecorder({
  theme,
  maxSeconds,
  value,
  onChange,
}: {
  theme: ThemeConfig;
  maxSeconds: number;
  value: BuilderVoice | null;
  onChange: (voice: BuilderVoice | null) => void;
}) {
  const { t } = useI18n();
  const p = theme.palette;
  const recorder = useRecorder(maxSeconds);
  const fileRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState('');

  // Keep the latest onChange without retriggering the lift effect.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  // Lift a finished recording/uploaded file upward. The parent owns the blob
  // URL from here on, so it also survives step changes that unmount us.
  const live = recorder.result;
  useEffect(() => {
    if (live && live.url !== value?.url) onChangeRef.current(live);
  }, [live, value?.url]);

  const handleStart = () => {
    setLocalError('');
    void recorder.start();
  };

  const handleStop = () => recorder.stop();

  const clearVoice = () => {
    setLocalError('');
    recorder.reset();
    onChange(null);
  };

  const handleRerecord = () => {
    setLocalError('');
    recorder.reset();
    onChange(null);
    void recorder.start();
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setLocalError('');
    const allowed = /^audio\/(mpeg|mp3|mp4|m4a|x-m4a|webm|ogg|wav|x-wav|aac)$/i;
    const okExt = /\.(mp3|m4a|webm|ogg|wav)$/i.test(file.name);
    if ((!allowed.test(file.type) && !okExt) || file.size === 0) {
      setLocalError(t('v_badFormat'));
      return;
    }
    if (file.size > LIMITS.maxVoiceBytes) {
      setLocalError(t('v_tooBig'));
      return;
    }
    const durationMs = await readFileDuration(file);
    if (!aliveRef.current) return;
    if (durationMs > (maxSeconds + 1.5) * 1000) {
      setLocalError(t('v_tooLong', { s: maxSeconds }));
      return;
    }
    const mime = file.type || mimeFromFileName(file.name);
    const filename = `voice.${(file.name.split('.').pop() || 'mp3').toLowerCase()}`;
    recorder.setFromFile(file, durationMs, mime, filename);
  };

  const starting = recorder.state === 'starting';
  const recording = recorder.state === 'recording';
  const paused = recorder.state === 'paused';
  const inProgress = recording || paused;

  const progress = Math.min(1, maxSeconds > 0 ? recorder.elapsedMs / (maxSeconds * 1000) : 0);
  const errorText =
    localError || (recorder.error ? t(RECORDER_ERROR_KEYS[recorder.error]) : '');

  return (
    <div className="space-y-4">
      <div
        className="relative overflow-hidden rounded-[26px] border p-5 text-center shadow-soft"
        style={{ background: p.surface, borderColor: p.surfaceLine, color: p.ink }}
      >
        {value ? (
          <div className="space-y-3">
            <VoiceNotePlayer
              src={value.url}
              durationMs={value.durationMs}
              mime={value.mime}
              accent={p.accent}
              ink={p.ink}
              dark={p.dark}
            />
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleRerecord}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-[12px] font-semibold transition active:scale-[0.97]"
                style={{ borderColor: `${p.ink}22`, color: p.ink }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {t('v_rerecord')}
              </button>
              <button
                type="button"
                onClick={clearVoice}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-[12px] font-semibold transition active:scale-[0.97]"
                style={{ borderColor: `${p.ink}22`, color: '#b3341f' }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t('v_delete')}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="relative grid h-24 w-24 place-items-center">
              {recording && (
                <>
                  <span
                    aria-hidden="true"
                    className="de-rec-ring"
                    style={{ color: p.accent, borderColor: 'currentColor' }}
                  />
                  <span
                    aria-hidden="true"
                    className="de-rec-ring"
                    style={{
                      color: p.accent,
                      borderColor: 'currentColor',
                      animationDelay: '0.55s',
                    }}
                  />
                </>
              )}

              {starting ? (
                <button
                  type="button"
                  disabled
                  aria-label={t('v_recordStarting')}
                  className="grid h-16 w-16 place-items-center rounded-full opacity-80"
                  style={{ background: p.accent, color: p.accentInk }}
                >
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                </button>
              ) : inProgress ? (
                <span
                  className="relative grid h-16 w-16 place-items-center rounded-full"
                  style={{
                    background: paused ? `${p.accent}22` : p.accent,
                    color: paused ? p.accent : p.accentInk,
                  }}
                  aria-hidden="true"
                >
                  {recording ? (
                    <span className="flex h-6 items-center gap-[3px]">
                      {TICK_LABELS.map((key, i) => (
                        <span
                          key={key}
                          className="de-rec-bar h-5"
                          style={{ animationDelay: `${i * 0.16}s` }}
                        />
                      ))}
                    </span>
                  ) : (
                    <Pause className="h-6 w-6" />
                  )}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleStart}
                  aria-label={t('v_record')}
                  className="grid h-16 w-16 place-items-center rounded-full shadow-soft transition active:scale-95"
                  style={{ background: p.accent, color: p.accentInk }}
                >
                  <Mic className="h-6 w-6" aria-hidden="true" />
                </button>
              )}
            </div>

            {inProgress ? (
              <>
                <div className="text-[20px] font-semibold leading-none tabular-nums">
                  {formatClock(recorder.elapsedMs)}
                  <span className="ml-1.5 text-[12px] font-medium opacity-50">
                    / {formatClock(maxSeconds * 1000)}
                  </span>
                </div>
                <p
                  className="text-[11px] font-semibold uppercase tracking-[0.12em]"
                  style={{ color: recording ? p.accent : p.inkSoft }}
                  aria-live="polite"
                >
                  {recording ? t('v_recording') : t('v_recordingPaused')}
                </p>
                <div
                  className="h-1.5 w-full max-w-[220px] overflow-hidden rounded-full"
                  style={{ background: `${p.ink}14` }}
                  aria-hidden="true"
                >
                  <div
                    className="h-full origin-left rounded-full transition-transform duration-150 ease-linear"
                    style={{
                      background: p.accent,
                      transform: `scaleX(${progress})`,
                    }}
                  />
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={paused ? recorder.resume : recorder.pause}
                    aria-label={paused ? t('v_resumeRecording') : t('v_pauseRecording')}
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full border px-4 text-[12px] font-semibold transition active:scale-[0.97]"
                    style={{ borderColor: `${p.ink}24`, color: p.ink }}
                  >
                    {paused ? (
                      <Play className="h-3.5 w-3.5 translate-x-[1px]" aria-hidden="true" />
                    ) : (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {paused ? t('v_resumeRecording') : t('v_pauseRecording')}
                  </button>
                  <button
                    type="button"
                    onClick={handleStop}
                    aria-label={t('v_stop')}
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold text-white transition active:scale-[0.97]"
                    style={{ background: '#c0392b' }}
                  >
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    {t('v_stop')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-[12px] font-semibold tabular-nums" style={{ color: p.inkSoft }}>
                  {starting
                    ? t('v_recordStarting')
                    : `${formatClock(0)} / ${formatClock(maxSeconds * 1000)}`}
                </div>
                <p className="text-[12px] font-semibold" style={{ color: p.inkSoft }}>
                  {starting ? '' : t('v_tapToRecord')}
                </p>
                <p className="max-w-[260px] text-[11px] leading-snug opacity-55">
                  {t('v_recordHint', { s: maxSeconds })}
                </p>
              </>
            )}

            {errorText && (
              <p
                role="alert"
                className="w-full rounded-xl px-3 py-2 text-left text-[11px] font-medium"
                style={{ background: '#c0392b14', color: '#9e2f24' }}
              >
                {errorText}
              </p>
            )}
          </div>
        )}
      </div>

      {!value && (
        <>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={inProgress || starting}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-3 text-[12px] font-semibold transition active:scale-[0.99] disabled:opacity-45"
            style={{ borderColor: `${p.accent}66`, color: p.ink }}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {t('v_upload')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => {
              void onUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <p className="text-center text-[10px] leading-snug opacity-45" style={{ color: p.inkSoft }}>
            {t('v_formats')}
          </p>
        </>
      )}
    </div>
  );
}

function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
