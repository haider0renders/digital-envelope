import { useCallback, useEffect, useRef, useState } from 'react';
import { releaseObjectUrl } from './objectUrl';

export type RecorderState =
  | 'idle'
  | 'starting'
  | 'recording'
  | 'paused'
  | 'ready'
  | 'denied'
  | 'unsupported'
  | 'error';

/** Stable error codes so the UI can localise them. */
export type RecorderError = '' | 'denied' | 'not-found' | 'unsupported' | 'failed' | 'empty';

export interface RecordedVoice {
  blob: Blob;
  /** object URL for local preview; released when replaced or removed */
  url: string;
  mime: string;
  durationMs: number;
  filename: string;
}

const CANDIDATE_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
];

export function pickAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
  for (const type of CANDIDATE_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      /* keep trying */
    }
  }
  return '';
}

function extFor(mime: string): string {
  const m = (mime || '').toLowerCase();
  if (m.includes('webm')) return 'webm';
  if (m.includes('mp4') || m.includes('m4a')) return 'm4a';
  if (m.includes('ogg') || m.includes('opus')) return 'ogg';
  if (m.includes('wav')) return 'wav';
  if (m.includes('mpeg') || m.includes('mp3')) return 'mp3';
  return 'webm';
}

export function mimeFromFileName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'm4a' || ext === 'mp4') return 'audio/mp4';
  if (ext === 'webm') return 'audio/webm';
  if (ext === 'ogg' || ext === 'oga' || ext === 'opus') return 'audio/ogg';
  if (ext === 'wav') return 'audio/wav';
  return 'audio/mpeg';
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/** Read duration from a local audio file (mp3/m4a/webm/ogg/wav) and clean up after itself. */
export function readFileDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    let settled = false;
    let timer: number | null = null;

    const done = (ms: number) => {
      if (settled) return;
      settled = true;
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      try {
        audio.load();
      } catch {
        /* ignore */
      }
      releaseObjectUrl(url);
      resolve(ms > 0 && Number.isFinite(ms) ? Math.round(ms) : 0);
    };

    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const d = audio.duration;
      if (Number.isFinite(d) && d > 0) done(d * 1000);
    };
    audio.onerror = () => done(0);
    // Some containers (notably MediaRecorder WebM) never report duration.
    timer = window.setTimeout(() => {
      const d = audio.duration;
      done(Number.isFinite(d) && d > 0 ? d * 1000 : 0);
    }, 4000);
    audio.src = url;
  });
}

function detachRecorder(rec: MediaRecorder) {
  rec.ondataavailable = null;
  rec.onstop = null;
  rec.onerror = null;
}

function stopStreamTracks(stream: MediaStream | null) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      /* already stopped */
    }
  }
}

/**
 * Microphone recorder with pause/resume (segments are concatenated into one
 * recording). Every MediaStream track is stopped the instant recording ends,
 * is reset, or the component unmounts, so the browser's mic indicator clears.
 * The hook owns blob URLs it creates and revokes them when replaced or reset;
 * once a result is lifted to a parent, the parent is responsible for its URL
 * so it survives the recorder panel unmounting between builder steps.
 */
export function useRecorder(maxSeconds: number) {
  const maxMs = Math.max(1, maxSeconds * 1000);
  const maxMsRef = useRef(maxMs);
  maxMsRef.current = maxMs;

  const [state, setState] = useState<RecorderState>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [result, setResultState] = useState<RecordedVoice | null>(null);
  const [error, setError] = useState<RecorderError>('');

  const mountedRef = useRef(true);
  const startSeqRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const elapsedBaseRef = useRef(0);
  const segmentStartRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const tickRef = useRef<number | null>(null);
  const autoStopRef = useRef<number | null>(null);
  const mimeRef = useRef('');
  const resultRef = useRef<RecordedVoice | null>(null);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    stopStreamTracks(stream);
  }, []);

  const clearTimers = useCallback(() => {
    if (tickRef.current !== null) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (autoStopRef.current !== null) {
      window.clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
  }, []);

  const liveElapsed = useCallback(() => {
    const running = segmentStartRef.current !== null ? nowMs() - segmentStartRef.current : 0;
    return Math.min(maxMsRef.current, elapsedBaseRef.current + running);
  }, []);

  const abortActiveRecorder = useCallback(() => {
    clearTimers();
    segmentStartRef.current = null;
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec) {
      detachRecorder(rec);
      if (rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          /* already stopped */
        }
      }
    }
    stopStream();
    chunksRef.current = [];
  }, [clearTimers, stopStream]);

  const stop = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec || rec.state === 'inactive') {
      clearTimers();
      return;
    }
    if (segmentStartRef.current !== null) {
      elapsedBaseRef.current += nowMs() - segmentStartRef.current;
      segmentStartRef.current = null;
    }
    elapsedRef.current = Math.min(maxMsRef.current, elapsedBaseRef.current);
    clearTimers();
    setElapsedMs(elapsedRef.current);
    let stopped: boolean;
    try {
      rec.stop();
      stopped = true;
    } catch {
      stopped = false;
    }
    // Stop the hardware tracks right away — the mic indicator must clear
    // immediately, not after the async `stop` event.
    stopStream();
    if (!stopped) {
      recorderRef.current = null;
      detachRecorder(rec);
      chunksRef.current = [];
      if (mountedRef.current) {
        setState('error');
        setError('failed');
      }
    }
  }, [clearTimers, stopStream]);

  const armTimers = useCallback(() => {
    clearTimers();
    tickRef.current = window.setInterval(() => {
      if (!mountedRef.current) return;
      if (segmentStartRef.current === null) return;
      const ms = liveElapsed();
      elapsedRef.current = ms;
      setElapsedMs(ms);
      if (ms >= maxMsRef.current) stop();
    }, 100);
    const remaining = Math.max(0, maxMsRef.current - elapsedBaseRef.current);
    autoStopRef.current = window.setTimeout(() => stop(), remaining + 15);
  }, [clearTimers, liveElapsed, stop]);

  const pause = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec || rec.state !== 'recording') return;
    try {
      rec.pause();
    } catch {
      return;
    }
    if (segmentStartRef.current !== null) {
      elapsedBaseRef.current += nowMs() - segmentStartRef.current;
      segmentStartRef.current = null;
    }
    elapsedRef.current = Math.min(maxMsRef.current, elapsedBaseRef.current);
    clearTimers();
    setElapsedMs(elapsedRef.current);
    setState('paused');
  }, [clearTimers]);

  const resume = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec || rec.state !== 'paused') return;
    try {
      rec.resume();
    } catch {
      return;
    }
    segmentStartRef.current = nowMs();
    setState('recording');
    armTimers();
  }, [armTimers]);

  const start = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('unsupported');
      setState('unsupported');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setError('unsupported');
      setState('unsupported');
      return;
    }

    const token = ++startSeqRef.current;
    abortActiveRecorder();
    setError('');
    setElapsedMs(0);
    setState('starting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (token !== startSeqRef.current || !mountedRef.current) {
        stopStreamTracks(stream);
        return;
      }
      streamRef.current = stream;

      const mime = pickAudioMime();
      mimeRef.current = mime || 'audio/webm';
      let rec: MediaRecorder;
      try {
        rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      } catch {
        // Some browsers reject a MIME type they claim to support; let the
        // browser choose its own default container instead.
        rec = new MediaRecorder(stream);
      }

      chunksRef.current = [];
      elapsedBaseRef.current = 0;
      elapsedRef.current = 0;
      segmentStartRef.current = nowMs();

      rec.ondataavailable = (e: BlobEvent) => {
        if (recorderRef.current !== rec) return;
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onerror = () => {
        if (recorderRef.current !== rec) return;
        recorderRef.current = null;
        clearTimers();
        segmentStartRef.current = null;
        detachRecorder(rec);
        stopStream();
        if (!mountedRef.current) return;
        setState('error');
        setError('failed');
      };
      rec.onstop = () => {
        if (recorderRef.current !== rec) return;
        recorderRef.current = null;
        detachRecorder(rec);
        clearTimers();
        segmentStartRef.current = null;
        stopStream();
        const chunks = chunksRef.current;
        chunksRef.current = [];
        const outMime = rec.mimeType || mimeRef.current || 'audio/webm';
        const blob = new Blob(chunks, { type: outMime });
        const durationMs = Math.min(maxMsRef.current, Math.max(0, Math.round(elapsedRef.current)));
        if (!mountedRef.current) return;
        if (blob.size < 600 || durationMs < 250) {
          setElapsedMs(0);
          setState('error');
          setError('empty');
          return;
        }
        const prev = resultRef.current;
        if (prev) releaseObjectUrl(prev.url);
        const next: RecordedVoice = {
          blob,
          url: URL.createObjectURL(blob),
          mime: outMime,
          durationMs,
          filename: `voice.${extFor(outMime)}`,
        };
        resultRef.current = next;
        setResultState(next);
        setElapsedMs(durationMs);
        setError('');
        setState('ready');
      };

      recorderRef.current = rec;
      rec.start(200);
      setState('recording');
      armTimers();
    } catch (e) {
      if (token !== startSeqRef.current) return;
      clearTimers();
      abortActiveRecorder();
      if (!mountedRef.current) return;
      const name = (e as { name?: string } | null)?.name ?? '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        setState('denied');
        setError('denied');
      } else if (
        name === 'NotFoundError' ||
        name === 'DevicesNotFoundError' ||
        name === 'OverconstrainedError'
      ) {
        setState('error');
        setError('not-found');
      } else if (name === 'TypeError' && typeof MediaRecorder === 'undefined') {
        setState('unsupported');
        setError('unsupported');
      } else {
        setState('error');
        setError('failed');
      }
    }
  }, [abortActiveRecorder, armTimers, clearTimers, stopStream]);

  const reset = useCallback(() => {
    startSeqRef.current++;
    abortActiveRecorder();
    elapsedBaseRef.current = 0;
    elapsedRef.current = 0;
    const prev = resultRef.current;
    resultRef.current = null;
    if (prev) releaseObjectUrl(prev.url);
    setResultState(null);
    setElapsedMs(0);
    setError('');
    setState('idle');
  }, [abortActiveRecorder]);

  const setFromFile = useCallback(
    (file: Blob, durationMs: number, mime: string, filename?: string): RecordedVoice => {
      startSeqRef.current++;
      abortActiveRecorder();
      elapsedBaseRef.current = 0;
      elapsedRef.current = 0;
      const prev = resultRef.current;
      if (prev) releaseObjectUrl(prev.url);
      const outMime = mime || file.type || 'audio/mpeg';
      const next: RecordedVoice = {
        blob: file,
        url: URL.createObjectURL(file),
        mime: outMime,
        durationMs: Math.max(0, Math.round(durationMs)),
        filename: filename ?? `voice.${extFor(outMime)}`,
      };
      resultRef.current = next;
      setResultState(next);
      setElapsedMs(next.durationMs);
      setError('');
      setState('ready');
      return next;
    },
    [abortActiveRecorder],
  );

  // Unmount: stop recording, release the microphone and timers. The current
  // result URL is intentionally left alone — a parent may be holding it.
  useEffect(() => {
    mountedRef.current = true;
    const seqRef = startSeqRef;
    return () => {
      mountedRef.current = false;
      seqRef.current++;
      abortActiveRecorder();
      elapsedBaseRef.current = 0;
      elapsedRef.current = 0;
    };
  }, [abortActiveRecorder]);

  return {
    state,
    elapsedMs,
    result,
    error,
    start,
    pause,
    resume,
    stop,
    reset,
    setFromFile,
  };
}
