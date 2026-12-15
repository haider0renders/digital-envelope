import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Mic, RotateCcw, Square, Trash2, Upload } from 'lucide-react';
import { LIMITS } from '@shared/types';
import { useI18n } from '@/lib/i18n';
import { readFileDuration, useRecorder } from '@/lib/recorder';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import type { ThemeConfig } from '@/themes';

const ACCEPT = '.mp3,.m4a,.webm,.ogg,.wav,audio/mpeg,audio/mp4,audio/webm,audio/ogg,audio/wav';

export interface BuilderVoice {
  blob: Blob;
  url: string;
  mime: string;
  durationMs: number;
  filename: string;
}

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

  const setResult = (v: BuilderVoice | null) => {
    onChange(v);
    setLocalError('');
  };

  // Keep the hook's own result in sync with the lifted value.
  const handleStart = () => {
    setLocalError('');
    void recorder.start();
  };

  const handleStop = () => recorder.stop();

  const handleReset = () => {
    recorder.reset();
    setResult(null);
  };

  // Mirror a finished recording upward to the builder draft.
  const live = recorder.result;
  useEffect(() => {
    if (live && live.url !== value?.url) onChange(live);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live?.url]);

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setLocalError('');
    const allowed = /^audio\/(mpeg|mp3|mp4|m4a|x-m4a|webm|ogg|wav|x-wav)$/i;
    const okExt = /\.(mp3|m4a|webm|ogg|wav)$/i.test(file.name);
    if (!allowed.test(file.type) && !okExt) {
      setLocalError(t('v_badFormat'));
      return;
    }
    if (file.size > LIMITS.maxVoiceBytes) {
      setLocalError(t('v_tooBig'));
      return;
    }
    const durationMs = await readFileDuration(file);
    if (durationMs > (maxSeconds + 1.5) * 1000) {
      setLocalError(t('v_tooLong', { s: maxSeconds }));
      return;
    }
    const voice: BuilderVoice = {
      blob: file,
      url: URL.createObjectURL(file),
      mime: file.type || mimeFromName(file.name),
      durationMs: durationMs || 0,
      filename: `voice.${(file.name.split('.').pop() || 'mp3').toLowerCase()}`,
    };
    recorder.setFromFile(voice.blob, voice.durationMs, voice.mime);
    setResult(voice);
  };

  const seconds = Math.min(maxSeconds, Math.floor(recorder.elapsedMs / 1000));
  const progress = Math.min(1, recorder.elapsedMs / (maxSeconds * 1000));
  const denied = recorder.state === 'denied';
  const unsupported = recorder.state === 'unsupported';
  const recording = recorder.state === 'recording' || recorder.state === 'starting';
  const error = localError || recorder.error;

  return (
    <div className="space-y-4">
      <div
        className="relative overflow-hidden rounded-[26px] border p-5 text-center shadow-soft"
        style={{ background: p.surface, borderColor: p.surfaceLine, color: p.ink }}
      >
        {!value && (
          <div className="flex flex-col items-center gap-3">
            <div className="relative grid h-24 w-24 place-items-center">
              {/* animated mic ring */}
              {recording && (
                <>
                  <motion.span
                    className="absolute inset-0 rounded-full"
                    style={{ border: `2px solid ${p.accent}`, opacity: 0.5 }}
                    animate={{ scale: [1, 1.35, 1], opacity: [0.5, 0, 0.5] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                  />
                  <motion.span
                    className="absolute inset-0 rounded-full"
                    style={{ border: `2px solid ${p.accent}`, opacity: 0.35 }}
                    animate={{ scale: [1, 1.6, 1], opacity: [0.35, 0, 0.35] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut', delay: 0.4 }}
                  />
                </>
              )}
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46" fill="none" stroke={`${p.ink}18`} strokeWidth="4" />
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke={p.accent}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 46}`}
                  strokeDashoffset={`${2 * Math.PI * 46 * (1 - progress)}`}
                  style={{ transition: 'stroke-dashoffset 0.2s linear' }}
                />
              </svg>
              <motion.button
                type="button"
                onClick={recording ? handleStop : handleStart}
                aria-label={recording ? t('v_stop') : t('v_record')}
                whileTap={{ scale: 0.92 }}
                className="grid h-16 w-16 place-items-center rounded-full text-white shadow-soft"
                style={{ background: recording ? '#c0392b' : p.accent, color: p.accentInk }}
              >
                {recording ? <Square className="h-5 w-5" /> : <Mic className="h-6 w-6" />}
              </motion.button>
            </div>
            <div className="text-[12px] font-semibold tabular-nums" style={{ color: p.inkSoft }}>
              {recording
                ? `${formatClock(recorder.elapsedMs)} / ${formatClock(maxSeconds * 1000)}`
                : t('v_tapToRecord')}
            </div>
            <p className="max-w-[260px] text-[11px] leading-snug opacity-55">
              {t('v_recordHint', { s: maxSeconds })}
            </p>
          </div>
        )}

        {value && (
          <div className="space-y-3">
            <VoiceNotePlayer
              src={value.url}
              durationMs={value.durationMs}
              mime={value.mime}
              accent={p.accent}
              ink={p.ink}
              dark={p.dark}
            />
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold"
                style={{ borderColor: `${p.ink}22`, color: p.ink }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('v_rerecord')}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleReset();
                  onChange(null);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold"
                style={{ borderColor: `${p.ink}22`, color: '#b3341f' }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('v_delete')}
              </button>
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl px-3 py-2 text-left text-[11px] font-medium"
            style={{ background: '#c0392b14', color: '#9e2f24' }}
          >
            {error}
          </p>
        )}
      </div>

      {!value && (
        <>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-3 text-[12px] font-semibold transition active:scale-[0.99]"
            style={{ borderColor: `${p.accent}66`, color: p.ink }}
          >
            <Upload className="h-4 w-4" />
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
          {(denied || unsupported) && (
            <p className="text-center text-[11px] leading-snug opacity-60" style={{ color: p.inkSoft }}>
              {t('v_micDenied')}
            </p>
          )}
          <p className="text-center text-[10px] leading-snug opacity-45" style={{ color: p.inkSoft }}>
            {t('v_formats')}
          </p>
        </>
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

function mimeFromName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'm4a') return 'audio/mp4';
  if (ext === 'webm') return 'audio/webm';
  if (ext === 'ogg') return 'audio/ogg';
  if (ext === 'wav') return 'audio/wav';
  return 'audio/mpeg';
}
