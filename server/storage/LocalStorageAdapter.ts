import type { StorageAdapter } from '../../shared/storage.js';
import type { EnvelopeRecord, ExperienceRecord, Photo, Reply, VoiceNote } from '../../shared/types.js';
import { parseStoredMusic, serializeMusic } from '../../shared/music.js';
import type { DB } from '../db.js';
import fs from 'node:fs';
import path from 'node:path';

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
  photos: string;
  music: string;
  password_hash: string | null;
  unlock_at: number | null;
  created_at: number;
  expires_at: number;
  voice: string | null;
  kind: string | null;
}

function parseVoice(raw: string | null): VoiceNote | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as VoiceNote;
    return v && typeof v.url === 'string' ? v : null;
  } catch {
    return null;
  }
}

function rowToRecord(row: EnvelopeRow): EnvelopeRecord {
  const photos: Photo[] = (() => {
    try {
      return JSON.parse(row.photos) as Photo[];
    } catch {
      return [];
    }
  })();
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
    photos,
    music: parseStoredMusic(row.music),
    passwordHash: row.password_hash,
    unlockAt: row.unlock_at,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    voice: parseVoice(row.voice),
    kind: row.kind === 'capsule' ? 'capsule' : 'envelope',
  };
}

interface ExperienceRow {
  id: string;
  kind: string;
  secret: string;
  data: string;
  created_at: number;
  expires_at: number;
  unlock_at: number | null;
  closed_at: number | null;
}

function rowToExperience(row: ExperienceRow): ExperienceRecord {
  return {
    id: row.id,
    kind: row.kind as ExperienceRecord['kind'],
    secret: row.secret,
    data: row.data,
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

/** Local disk + SQLite implementation of the storage seam. */
export class LocalStorageAdapter implements StorageAdapter {
  private db: DB;
  private uploadDir: string;

  constructor(db: DB, uploadDir: string) {
    this.db = db;
    this.uploadDir = uploadDir;
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  async saveEnvelope(e: EnvelopeRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO envelopes
          (id, sender_token, theme, to_name, from_name, open_method, taps, letter,
           letter_font, love_meter, photos, music, password_hash, unlock_at,
           created_at, expires_at, voice, kind)
         VALUES (@id, @senderToken, @theme, @to, @from, @openMethod, @taps, @letter,
           @letterFont, @loveMeter, @photos, @music, @passwordHash, @unlockAt,
           @createdAt, @expiresAt, @voice, @kind)
         ON CONFLICT(id) DO UPDATE SET
           sender_token=excluded.sender_token, theme=excluded.theme,
           to_name=excluded.to_name, from_name=excluded.from_name,
           open_method=excluded.open_method, taps=excluded.taps,
           letter=excluded.letter, letter_font=excluded.letter_font,
           love_meter=excluded.love_meter, photos=excluded.photos,
           music=excluded.music, password_hash=excluded.password_hash,
           unlock_at=excluded.unlock_at, created_at=excluded.created_at,
           expires_at=excluded.expires_at, voice=excluded.voice, kind=excluded.kind`,
      )
      .run({
        ...e,
        music: serializeMusic(e.music),
        photos: JSON.stringify(e.photos),
        voice: e.voice ? JSON.stringify(e.voice) : null,
      });
  }

  async getEnvelope(id: string): Promise<EnvelopeRecord | null> {
    const row = this.db.prepare('SELECT * FROM envelopes WHERE id = ?').get(id) as EnvelopeRow | undefined;
    return row ? rowToRecord(row) : null;
  }

  async getEnvelopeBySenderToken(token: string): Promise<EnvelopeRecord | null> {
    const row = this.db.prepare('SELECT * FROM envelopes WHERE sender_token = ?').get(token) as
      EnvelopeRow | undefined;
    return row ? rowToRecord(row) : null;
  }

  async deleteEnvelope(id: string): Promise<void> {
    const record = await this.getEnvelope(id);
    const replies = await this.getReplies(id);
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM replies WHERE envelope_id = ?').run(id);
      this.db.prepare('DELETE FROM samples WHERE envelope_id = ?').run(id);
      this.db.prepare('DELETE FROM envelopes WHERE id = ?').run(id);
    })();
    if (record) {
      for (const photo of record.photos) await this.deletePhoto(photo.url);
      if (record.voice) await this.deleteVoice(record.voice.url);
    }
    for (const reply of replies) {
      if (reply.voice) await this.deleteVoice(reply.voice.url);
    }
  }

  async savePhoto(envelopeId: string, photoId: string, data: Buffer, mime: string): Promise<string> {
    const ext =
      mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : mime === 'image/gif' ? 'gif' : 'jpg';
    const safeId = `${envelopeId}-${photoId}`.replace(/[^A-Za-z0-9_-]/g, '');
    const filename = `${safeId}.${ext}`;
    await fs.promises.writeFile(path.join(this.uploadDir, filename), data);
    return `/uploads/${filename}`;
  }

  async deletePhoto(url: string): Promise<void> {
    if (!url.startsWith('/uploads/')) return;
    const file = path.basename(url);
    if (!/^[A-Za-z0-9_-]+\.(jpg|png|webp|gif)$/.test(file)) return;
    try {
      await fs.promises.unlink(path.join(this.uploadDir, file));
    } catch {
      /* already gone */
    }
  }

  async saveVoice(envelopeId: string, data: Buffer, mime: string): Promise<string> {
    const ext = audioExt(mime);
    const safeId = `${envelopeId}-voice-${Date.now().toString(36)}`.replace(/[^A-Za-z0-9_-]/g, '');
    const filename = `${safeId}.${ext}`;
    await fs.promises.writeFile(path.join(this.uploadDir, filename), data);
    return `/uploads/${filename}`;
  }

  async deleteVoice(url: string): Promise<void> {
    if (!url.startsWith('/uploads/')) return;
    const file = path.basename(url);
    if (!/^[A-Za-z0-9_-]+\.(webm|m4a|mp3|ogg|wav)$/.test(file)) return;
    try {
      await fs.promises.unlink(path.join(this.uploadDir, file));
    } catch {
      /* already gone */
    }
  }

  async deleteExpired(now = Date.now()): Promise<number> {
    const rows = this.db.prepare('SELECT id FROM envelopes WHERE expires_at <= ?').all(now) as {
      id: string;
    }[];
    for (const row of rows) await this.deleteEnvelope(row.id);
    return rows.length;
  }

  async saveReply(reply: Reply): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO replies (id, envelope_id, emoji, message, voice, created_at)
         VALUES (@id, @envelopeId, @emoji, @message, @voice, @createdAt)`,
      )
      .run({
        ...reply,
        voice: reply.voice ? JSON.stringify(reply.voice) : null,
      });
  }

  async getReplies(envelopeId: string): Promise<Reply[]> {
    const rows = this.db
      .prepare('SELECT * FROM replies WHERE envelope_id = ? ORDER BY created_at DESC')
      .all(envelopeId) as {
      id: string;
      envelope_id: string;
      emoji: string;
      message: string;
      voice: string | null;
      created_at: number;
    }[];
    return rows.map((r) => ({
      id: r.id,
      envelopeId: r.envelope_id,
      emoji: r.emoji,
      message: r.message,
      voice: parseVoice(r.voice),
      createdAt: r.created_at,
    }));
  }

  async saveExperience(experience: ExperienceRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO experiences (id, kind, secret, data, created_at, expires_at, unlock_at, closed_at)
         VALUES (@id, @kind, @secret, @data, @createdAt, @expiresAt, @unlockAt, @closedAt)
         ON CONFLICT(id) DO UPDATE SET
           kind=excluded.kind, secret=excluded.secret, data=excluded.data,
           created_at=excluded.created_at, expires_at=excluded.expires_at,
           unlock_at=excluded.unlock_at, closed_at=excluded.closed_at`,
      )
      .run(experience);
  }

  async getExperience(id: string): Promise<ExperienceRecord | null> {
    const row = this.db.prepare('SELECT * FROM experiences WHERE id = ?').get(id) as
      ExperienceRow | undefined;
    return row ? rowToExperience(row) : null;
  }

  async updateExperience(experience: ExperienceRecord): Promise<void> {
    await this.saveExperience(experience);
  }

  async deleteExperience(id: string): Promise<void> {
    this.db.prepare('DELETE FROM experiences WHERE id = ?').run(id);
  }

  async deleteExpiredExperiences(now = Date.now()): Promise<number> {
    const result = this.db.prepare('DELETE FROM experiences WHERE expires_at <= ?').run(now);
    return result.changes;
  }

  async countExperiences(): Promise<number> {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM experiences').get() as { n: number };
    return row.n;
  }

  async setSample(theme: string, id: string): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO samples (theme, envelope_id) VALUES (?, ?)
         ON CONFLICT(theme) DO UPDATE SET envelope_id = excluded.envelope_id`,
      )
      .run(theme, id);
  }

  async getSamples(): Promise<{ theme: string; id: string }[]> {
    const rows = this.db.prepare('SELECT theme, envelope_id FROM samples').all() as {
      theme: string;
      envelope_id: string;
    }[];
    return rows.map((r) => ({ theme: r.theme, id: r.envelope_id }));
  }

  async deleteSample(theme: string): Promise<void> {
    this.db.prepare('DELETE FROM samples WHERE theme = ?').run(theme);
  }

  close(): void {
    this.db.close();
  }
}
