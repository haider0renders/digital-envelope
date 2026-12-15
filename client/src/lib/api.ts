import type { CreateResponse, EnvelopeAccess, EnvelopeInput, Photo, Reply, SenderView } from '@shared/types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function readJson(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export async function getEnvelope(id: string): Promise<EnvelopeAccess> {
  const res = await fetch(`/api/envelopes/${encodeURIComponent(id)}`, {
    headers: { Accept: 'application/json' },
  });
  const data = await readJson(res);
  if (data && typeof data.status === 'string') {
    if (data.status === 'ok' && data.envelope) return data as EnvelopeAccess;
    if (['locked', 'timed', 'expired', 'invalid'].includes(data.status)) {
      return data as EnvelopeAccess;
    }
  }
  throw new ApiError(data.error || 'Could not open this envelope.', res.status);
}

export async function unlockEnvelope(id: string, password: string): Promise<EnvelopeAccess> {
  const res = await fetch(`/api/envelopes/${encodeURIComponent(id)}/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await readJson(res);
  if (res.ok && data?.envelope) return data as EnvelopeAccess;
  if (res.status === 403 && data?.status === 'timed') {
    return data as EnvelopeAccess;
  }
  throw new ApiError(data.error || 'That password did not work.', res.status);
}

export async function sendReply(id: string, emoji: string, message: string): Promise<Reply> {
  const res = await fetch(`/api/envelopes/${encodeURIComponent(id)}/replies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ emoji, message }),
  });
  const data = await readJson(res);
  if (!res.ok) throw new ApiError(data.error || 'Could not send the reply.', res.status);
  return data.reply as Reply;
}

export async function getSenderView(token: string): Promise<SenderView> {
  const res = await fetch(`/api/sender/${encodeURIComponent(token)}`, {
    headers: { Accept: 'application/json' },
  });
  const data = await readJson(res);
  if (!res.ok) throw new ApiError(data.error || 'Sender page not found.', res.status);
  return data as SenderView;
}

export interface SampleInfo {
  theme: string;
  id: string;
  to: string;
  from: string;
  expiresAt: number;
}

export async function getSamples(): Promise<SampleInfo[]> {
  const res = await fetch('/api/samples');
  const data = await readJson(res);
  return Array.isArray(data.samples) ? (data.samples as SampleInfo[]) : [];
}

export interface OutgoingPhoto {
  blob: Blob;
  caption: string;
  filename: string;
}

export interface OutgoingVoice {
  blob: Blob;
  filename: string;
  durationMs: number;
}

export type CreatePayload = Omit<EnvelopeInput, 'photoCaptions'>;

export interface CreateOptions {
  voice?: OutgoingVoice | null;
  /** when set, the server turns this into a time capsule instead */
  capsuleDays?: number;
  onProgress?: (percent: number) => void;
}

export function createEnvelope(
  payload: CreatePayload,
  photos: OutgoingPhoto[],
  options: CreateOptions = {},
): Promise<CreateResponse> {
  const { voice, capsuleDays, onProgress } = options;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/envelopes');
    xhr.responseType = 'json';

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      const data = xhr.response || {};
      if (xhr.status >= 200 && xhr.status < 300 && data.id) {
        resolve(data as CreateResponse);
      } else {
        reject(new ApiError(data.error || 'Could not create the envelope.', xhr.status));
      }
    };
    xhr.onerror = () => reject(new ApiError('Network hiccup. Please try again.', 0));

    const form = new FormData();
    form.append(
      'payload',
      JSON.stringify({
        ...payload,
        photoCaptions: photos.map((p) => p.caption),
        ...(capsuleDays ? { capsuleDays } : {}),
        ...(voice ? { voiceDurationMs: voice.durationMs } : {}),
      }),
    );
    photos.forEach((p, i) => form.append('photos', p.blob, p.filename || `photo-${i + 1}`));
    if (voice) form.append('voice', voice.blob, voice.filename || 'voice.webm');
    xhr.send(form);
  });
}

export function sendVoiceReply(
  id: string,
  emoji: string,
  message: string,
  voice: OutgoingVoice,
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('emoji', emoji);
    form.append('message', message);
    form.append('durationMs', String(voice.durationMs));
    form.append('voice', voice.blob, voice.filename || 'reply.webm');
    fetch(`/api/envelopes/${encodeURIComponent(id)}/voice-replies`, {
      method: 'POST',
      body: form,
    })
      .then(async (res) => {
        const data = await readJson(res);
        if (!res.ok) throw new ApiError(data.error || 'Could not send the voice reply.', res.status);
        resolve(data.reply as Reply);
      })
      .catch((e) => reject(e instanceof ApiError ? e : new ApiError('Network hiccup.', 0)));
  });
}

export function photoPath(p: Photo): string {
  return p.url;
}
