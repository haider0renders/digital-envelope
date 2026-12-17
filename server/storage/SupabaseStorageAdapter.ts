import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { StorageAdapter } from '../../shared/storage.js';
import type { EnvelopeRecord, ExperienceRecord, Photo, Reply, VoiceNote } from '../../shared/types.js';
import { parseStoredMusic, serializeMusic } from '../../shared/music.js';
import { env } from '../config.js';
import { logger } from '../lib/logs.js';

interface EnvelopeRow {
  id: string;
  sender_token: string;
  theme: string;
  to_name: string;
  from_name: string;
  open_method: string;
  taps: number;
  letter: string;
  letter_font: string;
  love_meter: number;
  photos: unknown;
  music: string;
  password_hash: string | null;
  unlock_at: number | null;
  created_at: number;
  expires_at: number;
  voice: unknown;
  kind: string | null;
}

interface ReplyRow {
  id: string;
  envelope_id: string;
  emoji: string;
  message: string;
  voice: unknown;
  created_at: number;
}

interface ExperienceRow {
  id: string;
  kind: string;
  secret: string;
  data: unknown;
  created_at: number;
  expires_at: number;
  unlock_at: number | null;
  closed_at: number | null;
}

interface SampleRow {
  theme: string;
  envelope_id: string;
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
}

function parseVoice(raw: unknown): VoiceNote | null {
  const v = parseJson<VoiceNote | null>(raw, null);
  return v && typeof v === 'object' && typeof v.url === 'string' ? v : null;
}

function parsePhotos(raw: unknown): Photo[] {
  const v = parseJson<unknown>(raw, []);
  return Array.isArray(v) ? (v as Photo[]) : [];
}

function rowToRecord(row: EnvelopeRow): EnvelopeRecord {
  return {
    id: row.id,
    senderToken: row.sender_token,
    theme: row.theme as EnvelopeRecord['theme'],
    to: row.to_name,
    from: row.from_name,
    openMethod: row.open_method as EnvelopeRecord['openMethod'],
    taps: row.taps,
    letter: row.letter,
    letterFont: row.letter_font as EnvelopeRecord['letterFont'],
    loveMeter: row.love_meter,
    photos: parsePhotos(row.photos),
    music: parseStoredMusic(row.music),
    passwordHash: row.password_hash,
    unlockAt: row.unlock_at,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    voice: parseVoice(row.voice),
    kind: row.kind === 'capsule' ? 'capsule' : 'envelope',
  };
}

function rowToReply(row: ReplyRow): Reply {
  return {
    id: row.id,
    envelopeId: row.envelope_id,
    emoji: row.emoji,
    message: row.message,
    voice: parseVoice(row.voice),
    createdAt: row.created_at,
  };
}

function rowToExperience(row: ExperienceRow): ExperienceRecord {
  const data = typeof row.data === 'string' ? row.data : JSON.stringify(row.data ?? {});
  return {
    id: row.id,
    kind: row.kind as ExperienceRecord['kind'],
    secret: row.secret,
    data,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    unlockAt: row.unlock_at,
    closedAt: row.closed_at,
  };
}

function audioExt(mime: string): string {
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('wav')) return 'wav';
  return 'mp3';
}

function assertOk(error: { message: string } | null, what: string): void {
  if (error) throw new Error(`${what}: ${error.message}`);
}

/**
 * Supabase (Postgres + Storage) implementation of the StorageAdapter seam.
 * Uses the service-role key server-side only; tables have RLS enabled with no
 * client policies, and the public storage bucket serves uploads by URL.
 */
export class SupabaseStorageAdapter implements StorageAdapter {
  private client: SupabaseClient;
  private bucket: string;

  constructor(client: SupabaseClient, bucket = 'envelopes') {
    this.client = client;
    this.bucket = bucket;
  }

  async saveEnvelope(e: EnvelopeRecord): Promise<void> {
    const { error } = await this.client.from('envelopes').upsert(
      {
        id: e.id,
        sender_token: e.senderToken,
        theme: e.theme,
        to_name: e.to,
        from_name: e.from,
        open_method: e.openMethod,
        taps: e.taps,
        letter: e.letter,
        letter_font: e.letterFont,
        love_meter: e.loveMeter,
        photos: e.photos,
        music: serializeMusic(e.music),
        password_hash: e.passwordHash,
        unlock_at: e.unlockAt,
        created_at: e.createdAt,
        expires_at: e.expiresAt,
        voice: e.voice,
        kind: e.kind,
      },
      { onConflict: 'id' },
    );
    assertOk(error, 'saveEnvelope');
  }

  async getEnvelope(id: string): Promise<EnvelopeRecord | null> {
    const { data, error } = await this.client
      .from('envelopes')
      .select('*')
      .eq('id', id)
      .maybeSingle<EnvelopeRow>();
    assertOk(error, 'getEnvelope');
    return data ? rowToRecord(data) : null;
  }

  async getEnvelopeBySenderToken(token: string): Promise<EnvelopeRecord | null> {
    const { data, error } = await this.client
      .from('envelopes')
      .select('*')
      .eq('sender_token', token)
      .maybeSingle<EnvelopeRow>();
    assertOk(error, 'getEnvelopeBySenderToken');
    return data ? rowToRecord(data) : null;
  }

  async deleteEnvelope(id: string): Promise<void> {
    const record = await this.getEnvelope(id);
    const replies = await this.getReplies(id);
    for (const [table, column] of [
      ['replies', 'envelope_id'],
      ['samples', 'envelope_id'],
    ] as const) {
      const { error } = await this.client.from(table).delete().eq(column, id);
      assertOk(error, `deleteEnvelope(${table})`);
    }
    const { error } = await this.client.from('envelopes').delete().eq('id', id);
    assertOk(error, 'deleteEnvelope');
    if (record) {
      for (const photo of record.photos) await this.deletePhoto(photo.url);
      if (record.voice) await this.deleteVoice(record.voice.url);
    }
    for (const reply of replies) {
      if (reply.voice) await this.deleteVoice(reply.voice.url);
    }
  }

  private async uploadObject(objectPath: string, data: Buffer, mime: string): Promise<string> {
    const { error } = await this.client.storage.from(this.bucket).upload(objectPath, data, {
      contentType: mime,
      upsert: true,
      cacheControl: '31536000',
    });
    assertOk(error, `upload(${objectPath})`);
    const { data: pub } = this.client.storage.from(this.bucket).getPublicUrl(objectPath);
    return pub.publicUrl;
  }

  private objectPathFromUrl(url: string, folder: 'photos' | 'voice'): string | null {
    const marker = `/storage/v1/object/public/${this.bucket}/`;
    const idx = url.indexOf(marker);
    if (idx === -1) return null;
    let objectPath = url.slice(idx + marker.length).split('?')[0] ?? '';
    try {
      objectPath = decodeURIComponent(objectPath);
    } catch {
      /* keep raw path */
    }
    return objectPath.startsWith(`${folder}/`) ? objectPath : null;
  }

  private async removeObject(url: string, folder: 'photos' | 'voice'): Promise<void> {
    const objectPath = this.objectPathFromUrl(url, folder);
    if (!objectPath) return;
    try {
      const { error } = await this.client.storage.from(this.bucket).remove([objectPath]);
      if (error && !/not found/i.test(error.message)) {
        logger.warn('storage remove failed', { path: objectPath, error: error.message });
      }
    } catch (err) {
      logger.warn('storage remove threw', { path: objectPath, error: String(err) });
    }
  }

  async savePhoto(envelopeId: string, photoId: string, data: Buffer, mime: string): Promise<string> {
    const ext =
      mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : mime === 'image/gif' ? 'gif' : 'jpg';
    const safeId = `${envelopeId}-${photoId}`.replace(/[^A-Za-z0-9_-]/g, '');
    return this.uploadObject(`photos/${safeId}.${ext}`, data, mime);
  }

  async deletePhoto(url: string): Promise<void> {
    await this.removeObject(url, 'photos');
  }

  async saveVoice(envelopeId: string, data: Buffer, mime: string): Promise<string> {
    const ext = audioExt(mime);
    const safeId = `${envelopeId}-voice-${Date.now().toString(36)}`.replace(/[^A-Za-z0-9_-]/g, '');
    return this.uploadObject(`voice/${safeId}.${ext}`, data, mime);
  }

  async deleteVoice(url: string): Promise<void> {
    await this.removeObject(url, 'voice');
  }

  async deleteExpired(now = Date.now()): Promise<number> {
    const { data, error } = await this.client.from('envelopes').select('id').lte('expires_at', now);
    assertOk(error, 'deleteExpired');
    const rows = (data ?? []) as { id: string }[];
    for (const row of rows) await this.deleteEnvelope(row.id);
    return rows.length;
  }

  async saveReply(reply: Reply): Promise<void> {
    const { error } = await this.client.from('replies').insert({
      id: reply.id,
      envelope_id: reply.envelopeId,
      emoji: reply.emoji,
      message: reply.message,
      voice: reply.voice,
      created_at: reply.createdAt,
    });
    assertOk(error, 'saveReply');
  }

  async getReplies(envelopeId: string): Promise<Reply[]> {
    const { data, error } = await this.client
      .from('replies')
      .select('*')
      .eq('envelope_id', envelopeId)
      .order('created_at', { ascending: false });
    assertOk(error, 'getReplies');
    return ((data ?? []) as ReplyRow[]).map(rowToReply);
  }

  async saveExperience(experience: ExperienceRecord): Promise<void> {
    let dataObj: unknown;
    try {
      dataObj = JSON.parse(experience.data);
    } catch {
      dataObj = {};
    }
    const { error } = await this.client.from('experiences').upsert(
      {
        id: experience.id,
        kind: experience.kind,
        secret: experience.secret,
        data: dataObj,
        created_at: experience.createdAt,
        expires_at: experience.expiresAt,
        unlock_at: experience.unlockAt,
        closed_at: experience.closedAt,
      },
      { onConflict: 'id' },
    );
    assertOk(error, 'saveExperience');
  }

  async getExperience(id: string): Promise<ExperienceRecord | null> {
    const { data, error } = await this.client
      .from('experiences')
      .select('*')
      .eq('id', id)
      .maybeSingle<ExperienceRow>();
    assertOk(error, 'getExperience');
    return data ? rowToExperience(data) : null;
  }

  async updateExperience(experience: ExperienceRecord): Promise<void> {
    await this.saveExperience(experience);
  }

  async deleteExperience(id: string): Promise<void> {
    const { error } = await this.client.from('experiences').delete().eq('id', id);
    assertOk(error, 'deleteExperience');
  }

  async deleteExpiredExperiences(now = Date.now()): Promise<number> {
    const { data, error } = await this.client
      .from('experiences')
      .delete()
      .lte('expires_at', now)
      .select('id');
    assertOk(error, 'deleteExpiredExperiences');
    return ((data ?? []) as { id: string }[]).length;
  }

  async countExperiences(): Promise<number> {
    const { count, error } = await this.client
      .from('experiences')
      .select('id', { count: 'exact', head: true });
    assertOk(error, 'countExperiences');
    return count ?? 0;
  }

  async setSample(theme: string, id: string): Promise<void> {
    const { error } = await this.client
      .from('samples')
      .upsert({ theme, envelope_id: id }, { onConflict: 'theme' });
    assertOk(error, 'setSample');
  }

  async getSamples(): Promise<{ theme: string; id: string }[]> {
    const { data, error } = await this.client.from('samples').select('theme, envelope_id');
    assertOk(error, 'getSamples');
    return ((data ?? []) as SampleRow[]).map((r) => ({ theme: r.theme, id: r.envelope_id }));
  }

  async deleteSample(theme: string): Promise<void> {
    const { error } = await this.client.from('samples').delete().eq('theme', theme);
    assertOk(error, 'deleteSample');
  }

  close(): void {
    /* HTTP client, nothing to close */
  }
}

/** Build the Supabase-backed adapter from environment variables. */
export function createSupabaseStorageFromEnv(): SupabaseStorageAdapter {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for hosted storage.');
  }
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return new SupabaseStorageAdapter(client, env.SUPABASE_STORAGE_BUCKET);
}
