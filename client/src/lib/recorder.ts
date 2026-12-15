import { useCallback, useEffect, useRef, useState } from 'react';

export type RecorderState = 'idle' | 'starting' | 'recording' | 'ready' | 'denied' | 'unsupported' | 'error';

export interface RecordedVoice {
  blob: Blob;
  /** object URL for immediate playback; revoke on reset */
  url: string;
  mime: string;
  durationMs: number;
  filename: string;
}

const CANDIDATE_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/ogg;codecs=opus',
];

export function pickAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
  for (const type of CANDIDATE_TYPES) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function extFor(mime: string): string {
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('mp4') || mime.includes('m4a')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('wav')) return 'wav';
  return 'mp3';
}

/** Read duration from a local audio file (mp3/m4a/webm/ogg/wav). */
export function readFileDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    let settled = false;
    const done = (ms: number) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      audio.removeAttribute('src');
      resolve(ms);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) done(Math.round(audio.duration * 1000));
    };
    audio.onerror = () => done(0);
    // Some containers never fire loadedmetadata; don't hang the UI.
    window.setTimeout(
      () =>
        done(Number.isFinite(audio.duration) && audio.duration > 0 ? Math.round(audio.duration * 1000) : 0),
      4000,
    );
    audio.src = url;
  });
}

/**
 * Microphone recorder with a hard cap. Cleans up every media track and timer on
 * unmount so no microphone stays hot after leaving the builder.
 */
export function useRecorder(maxSeconds: number) {
  const [state, setState] = useState<RecorderState>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [result, setResult] = useState<RecordedVoice | null>(null);
  const [error, setError] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const elapsedRef = useRef(0);
  const tickRef = useRef<number | null>(null);
  const autoStopRef = useRef<number | null>(null);
  const mimeRef = useRef('');
  const cancelledRef = useRef(false);

  const cleanupMedia = useCallback(() => {
    if (tickRef.current !== null) window.clearInterval(tickRef.current);
    if (autoStopRef.current !== null) window.clearTimeout(autoStopRef.current);
    tickRef.current = null;
    autoStopRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    }
    recorderRef.current = null;
  }, []);

  useEffect(() => cleanupMedia, [cleanupMedia]);

  const stop = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec) return;
    elapsedRef.current = Date.now() - startedAtRef.current;
    if (tickRef.current !== null) window.clearInterval(tickRef.current);
    if (autoStopRef.current !== null) window.clearTimeout(autoStopRef.current);
    tickRef.current = null;
    autoStopRef.current = null;
    try {
      rec.stop();
    } catch {
      /* ignore */
    }
  }, []);

  const start = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setState('unsupported');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setState('unsupported');
      setError('Your browser cannot record audio. You can upload a file instead.');
      return;
    }
    setError('');
    setState('starting');
    cancelledRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (cancelledRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        setState('idle');
        return;
      }
      streamRef.current = stream;
      const mime = pickAudioMime();
      mimeRef.current = mime || 'audio/webm';
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || mimeRef.current || 'audio/webm' });
        const mimeOut = blob.type || mimeRef.current || 'audio/webm';
        const durationMs = Math.max(300, elapsedRef.current);
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        if (canceledOrEmpty(blob)) {
          setState('idle');
          setElapsedMs(0);
          return;
        }
        const url = URL.createObjectURL(blob);
        setResult({ blob, url, mime: mimeOut, durationMs, filename: `voice.${extFor(mimeOut)}` });
        setElapsedMs(durationMs);
        setState('ready');
      };
      recorderRef.current = rec;
      startedAtRef.current = Date.now();
      elapsedRef.current = 0;
      setElapsedMs(0);
      rec.start(250);
      setState('recording');
      tickRef.current = window.setInterval(() => {
        const ms = Date.now() - startedAtRef.current;
        elapsedRef.current = ms;
        setElapsedMs(ms);
        if (ms >= maxSeconds * 1000) stop();
      }, 200);
      autoStopRef.current = window.setTimeout(() => stop(), maxSeconds * 1000 + 60);
    } catch (e) {
      const err = e as { name?: string };
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
        setState('denied');
        setError('Microphone access is off. Allow it in your browser, or upload an audio file instead.');
      } else if (err?.name === 'NotFoundError') {
        setState('error');
        setError('No microphone was found. You can upload an audio file instead.');
      } else {
        setState('error');
        setError('We could not start the microphone. You can upload an audio file instead.');
      }
    }
  }, [maxSeconds, stop]);

  const reset = useCallback(() => {
    cancelledRef.current = true;
    cleanupMedia();
    setResult((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    setElapsedMs(0);
    setError('');
    setState('idle');
  }, [cleanupMedia]);

  const setFromFile = useCallback((file: Blob, durationMs: number, mime: string) => {
    setResult((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      const url = URL.createObjectURL(file);
      return {
        blob: file,
        url,
        mime: mime || file.type || 'audio/mpeg',
        durationMs,
        filename: `voice.${extFor(mime || file.type)}`,
      };
    });
    setElapsedMs(durationMs);
    setError('');
    setState('ready');
  }, []);

  return { state, elapsedMs, result, error, start, stop, reset, setFromFile, setError };
}

function canceledOrEmpty(blob: Blob): boolean {
  return blob.size < 800;
}
