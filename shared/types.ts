// ---------------------------------------------------------------------------
// Shared types used by both the Express server and the React client.
// ---------------------------------------------------------------------------

export const THEME_IDS = [
  'love',
  'birthday',
  'eid',
  'sorry',
  'anniversary',
  'thankyou',
  'missyou',
  'congrats',
  'getwell',
  'christmas',
  'ramadan',
  'shabebarat',
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const OPEN_METHODS = ['tap', 'hold', 'slide'] as const;
export type OpenMethod = (typeof OPEN_METHODS)[number];

export const EXPIRY_HOURS = [1, 5, 10, 24] as const;
export type ExpiryHours = (typeof EXPIRY_HOURS)[number];

export const LETTER_FONTS = ['caveat', 'dancing', 'homemade', 'kalam'] as const;
export type LetterFont = (typeof LETTER_FONTS)[number];

export const MUSIC_TRACKS = ['none', 'tender', 'playful', 'night', 'musicbox'] as const;
export type MusicTrack = (typeof MUSIC_TRACKS)[number];

/** A single reply left by the receiver on the private sender page. */
export interface Reply {
  id: string;
  envelopeId: string;
  emoji: string;
  message: string;
  voice: VoiceNote | null;
  createdAt: number;
}

/** A recorded or uploaded voice note. `url` is an app-relative /uploads path. */
export interface VoiceNote {
  url: string;
  mime: string;
  durationMs: number;
  size: number;
}

/** A photo stored for an envelope. `url` is an app-relative /uploads path. */
export interface Photo {
  id: string;
  url: string;
  caption: string;
}

export interface EnvelopeInput {
  theme: ThemeId;
  to: string;
  from: string;
  openMethod: OpenMethod;
  taps: number;
  letter: string;
  letterFont: LetterFont;
  loveMeter: number;
  music: MusicTrack;
  expiryHours: ExpiryHours;
  password?: string;
  unlockAt?: number | null;
  photoCaptions: string[];
}

/** Stored record (never shipped to clients as-is). */
export interface EnvelopeRecord {
  id: string;
  senderToken: string;
  theme: ThemeId;
  to: string;
  from: string;
  openMethod: OpenMethod;
  taps: number;
  letter: string;
  letterFont: LetterFont;
  loveMeter: number;
  photos: Photo[];
  music: MusicTrack;
  passwordHash: string | null;
  unlockAt: number | null;
  createdAt: number;
  expiresAt: number;
  /** optional voice note, deleted with the envelope */
  voice: VoiceNote | null;
  /** 'capsule' reuses the envelope pipeline but unlocks days later */
  kind: 'envelope' | 'capsule';
}

/** Safe subset sent to a receiver once the envelope is available. */
export interface PublicEnvelope {
  id: string;
  theme: ThemeId;
  to: string;
  from: string;
  openMethod: OpenMethod;
  taps: number;
  letter: string;
  letterFont: LetterFont;
  loveMeter: number;
  photos: Photo[];
  music: MusicTrack;
  expiresAt: number;
  unlockAt: number | null;
  hasPassword: boolean;
  createdAt: number;
  /** true only while rendering the sender's own live preview */
  preview?: boolean;
  voice: VoiceNote | null;
  kind: 'envelope' | 'capsule';
}

/** Metadata that is safe to show before a password / unlock time is satisfied. */
export interface EnvelopeTeaser {
  id: string;
  theme: ThemeId;
  to: string;
  from: string;
  openMethod: OpenMethod;
  expiresAt: number;
  unlockAt: number | null;
  hasPassword: boolean;
  createdAt: number;
}

export type AccessState = 'ok' | 'locked' | 'timed' | 'expired' | 'invalid';

export interface EnvelopeAccess {
  status: AccessState;
  envelope?: PublicEnvelope;
  teaser?: EnvelopeTeaser;
  /** milliseconds epoch; set for timed + ok */
  unlockAt?: number | null;
}

export interface CreateResponse {
  id: string;
  url: string;
  senderUrl: string;
  expiresAt: number;
}

export interface SenderView {
  envelope: PublicEnvelope;
  replies: Reply[];
}

export const NANOID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export const LIMITS = {
  toMax: 40,
  fromMax: 40,
  letterMax: 4000,
  captionMax: 120,
  replyMax: 400,
  passwordMin: 4,
  passwordMax: 72,
  maxPhotos: 8,
  maxPhotoBytes: 4 * 1024 * 1024,
  maxTotalPhotoBytes: 24 * 1024 * 1024,
  tapsMin: 1,
  tapsMax: 5,
  loveMeterMin: 50,
  loveMeterMax: 100,
  maxVoiceBytes: 2 * 1024 * 1024,
  voiceMaxSeconds: 60,
  replyVoiceMaxSeconds: 30,
  capsuleDaysMin: 1,
  capsuleDaysMax: 365,
  capsuleRetentionDays: 7,
} as const;

/** Every standalone shareable experience kind. */
export const EXPERIENCE_KINDS = [
  'shayari',
  'eidi',
  'wedding',
  'shukriya',
  'santa',
  'toys',
  'chat',
  'capsule',
  'quiz',
  'decision',
] as const;
export type ExperienceKind = (typeof EXPERIENCE_KINDS)[number];

/** Generic stored experience record. `data` is kind-specific JSON. */
export interface ExperienceRecord {
  id: string;
  kind: ExperienceKind;
  secret: string;
  data: string;
  createdAt: number;
  expiresAt: number;
  unlockAt: number | null;
  closedAt: number | null;
}

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && (THEME_IDS as readonly string[]).includes(v);
}
export function isOpenMethod(v: unknown): v is OpenMethod {
  return typeof v === 'string' && (OPEN_METHODS as readonly string[]).includes(v);
}
export function isLetterFont(v: unknown): v is LetterFont {
  return typeof v === 'string' && (LETTER_FONTS as readonly string[]).includes(v);
}
export function isMusicTrack(v: unknown): v is MusicTrack {
  return typeof v === 'string' && (MUSIC_TRACKS as readonly string[]).includes(v);
}
export function isExpiryHours(v: unknown): v is ExpiryHours {
  return typeof v === 'number' && (EXPIRY_HOURS as readonly number[]).includes(v);
}
