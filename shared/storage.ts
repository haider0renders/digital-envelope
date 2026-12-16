import type { EnvelopeRecord, ExperienceRecord, Photo, Reply, VoiceNote } from './types.js';

/**
 * StorageAdapter is the only seam between the app and persistence.
 *
 * A hosted implementation (Supabase, R2, S3, Google Drive…) only has to
 * implement this interface; envelope metadata and photo bytes never touch
 * route handlers directly.
 */
export interface StorageAdapter {
  /** Create or replace the metadata row for an envelope. */
  saveEnvelope(envelope: EnvelopeRecord): Promise<void>;

  /** Read metadata. Returns null when absent. Expiry is handled by callers. */
  getEnvelope(id: string): Promise<EnvelopeRecord | null>;

  /** Look up by the secret token embedded in the sender page URL. */
  getEnvelopeBySenderToken(token: string): Promise<EnvelopeRecord | null>;

  /** Delete metadata and every photo owned by the envelope. */
  deleteEnvelope(id: string): Promise<void>;

  /**
   * Persist a single photo and return its public URL/path.
   * `data` is already validated & MIME-sniffed by the server.
   */
  savePhoto(envelopeId: string, photoId: string, data: Buffer, mime: string): Promise<Photo['url']>;

  /** Remove photos that are no longer referenced by an envelope. */
  deletePhoto(url: string): Promise<void>;

  /** Persist a voice note and return its public URL/path. */
  saveVoice(envelopeId: string, data: Buffer, mime: string): Promise<VoiceNote['url']>;

  /** Remove a voice note file. */
  deleteVoice(url: string): Promise<void>;

  /** Remove every envelope whose expiresAt <= now. Returns how many. */
  deleteExpired(now?: number): Promise<number>;

  saveReply(reply: Reply): Promise<void>;
  getReplies(envelopeId: string): Promise<Reply[]>;

  /** Standalone experiences (shayari, wedding, quiz, ...). */
  saveExperience(experience: ExperienceRecord): Promise<void>;
  getExperience(id: string): Promise<ExperienceRecord | null>;
  updateExperience(experience: ExperienceRecord): Promise<void>;
  deleteExperience(id: string): Promise<void>;
  deleteExpiredExperiences(now?: number): Promise<number>;
  countExperiences(): Promise<number>;

  /** Sample envelopes shown on the home screen (local demo convenience). */
  setSample(theme: string, id: string): Promise<void>;
  getSamples(): Promise<{ theme: string; id: string }[]>;
  deleteSample(theme: string): Promise<void>;

  close(): void;
}
