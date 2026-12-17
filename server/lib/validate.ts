import type { EnvelopeInput, LetterFont, OpenMethod, ThemeId } from '../../shared/types.js';
import { EXPIRY_HOURS, LETTER_FONTS, LIMITS, OPEN_METHODS, THEME_IDS } from '../../shared/types.js';
import { parseMusicSelection } from '../../shared/music.js';
import { z } from 'zod';

/** Strip control chars / bidi overrides and cap length. React escapes on render. */
export function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return (
    value
      // eslint-disable-next-line no-control-regex -- stripping control chars is the point
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      // bidi overrides can be used to spoof UI text
      .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
      .replace(/\r\n/g, '\n')
      .trim()
      .slice(0, maxLen)
  );
}

export function isValidEnvelopeId(id: string): boolean {
  return /^[23456789A-HJ-NP-Za-km-z]{7}$/.test(id);
}

export function isValidSenderToken(token: string): boolean {
  return /^[23456789A-HJ-NP-Za-km-z]{26}$/.test(token);
}

export interface ParsedCreate {
  input: EnvelopeInput;
  password: string;
}

/** Zod guards every field before the friendlier manual checks below. */
const CreateSchema = z
  .object({
    theme: z.string(),
    to: z.string(),
    from: z.string(),
    openMethod: z.string(),
    taps: z.number(),
    letter: z.string(),
    letterFont: z.string().optional(),
    loveMeter: z.number().optional(),
    music: z.unknown().optional(),
    expiryHours: z.number(),
    unlockAt: z.union([z.number(), z.null()]).optional(),
    password: z.string().optional(),
    photoCaptions: z.array(z.string()).optional(),
  })
  .passthrough();

/** Throws with a user-facing message when the payload is invalid. */
export function parseCreatePayload(raw: unknown): ParsedCreate {
  const guard = CreateSchema.safeParse(raw);
  if (!guard.success) throw new Error('Invalid envelope data.');
  if (!raw || typeof raw !== 'object') throw new Error('Invalid envelope data.');
  const r = raw as Record<string, unknown>;

  const theme = r.theme as ThemeId;
  if (!THEME_IDS.includes(theme)) throw new Error('Please choose a theme.');

  const to = cleanText(r.to, LIMITS.toMax);
  const from = cleanText(r.from, LIMITS.fromMax);
  if (!to) throw new Error('Please add who this envelope is for.');
  if (!from) throw new Error('Please add your name.');

  const openMethod = r.openMethod as OpenMethod;
  if (!OPEN_METHODS.includes(openMethod)) throw new Error('Invalid open method.');

  const taps = Math.round(Number(r.taps));
  if (!Number.isFinite(taps) || taps < LIMITS.tapsMin || taps > LIMITS.tapsMax) {
    throw new Error('Tap count must be between 1 and 5.');
  }

  const letter = cleanText(r.letter, LIMITS.letterMax);
  if (!letter) throw new Error('The letter is still empty.');

  const letterFont = (LETTER_FONTS as readonly string[]).includes(String(r.letterFont))
    ? (r.letterFont as LetterFont)
    : 'caveat';

  const musicResult = parseMusicSelection(r.music);
  if (!musicResult.ok) throw new Error(musicResult.message);
  const music = musicResult.value;

  const expiryHours = Number(r.expiryHours);
  if (!(EXPIRY_HOURS as readonly number[]).includes(expiryHours)) {
    throw new Error('Invalid expiry time.');
  }

  let loveMeter = Math.round(Number(r.loveMeter ?? 100));
  if (!Number.isFinite(loveMeter)) loveMeter = 100;
  loveMeter = Math.min(LIMITS.loveMeterMax, Math.max(LIMITS.loveMeterMin, loveMeter));

  let unlockAt: number | null = null;
  if (r.unlockAt !== null && r.unlockAt !== undefined && r.unlockAt !== '') {
    const t = Number(r.unlockAt);
    if (!Number.isFinite(t) || t < Date.now() - 60_000) {
      throw new Error('The unlock time must be in the future.');
    }
    if (t > Date.now() + 365 * 24 * 3600_000) {
      throw new Error('The unlock time is too far away.');
    }
    unlockAt = t;
  }

  let password = '';
  if (r.password !== undefined && r.password !== null && r.password !== '') {
    password = cleanText(r.password, LIMITS.passwordMax);
    if (password.length < LIMITS.passwordMin) {
      throw new Error(`Password must be at least ${LIMITS.passwordMin} characters.`);
    }
  }

  const captions = Array.isArray(r.photoCaptions) ? r.photoCaptions : [];
  const photoCaptions = captions
    .slice(0, LIMITS.maxPhotos)
    .map((c: unknown) => cleanText(c, LIMITS.captionMax));

  const input: EnvelopeInput = {
    theme,
    to,
    from,
    openMethod,
    taps,
    letter,
    letterFont,
    loveMeter,
    music,
    expiryHours: expiryHours as EnvelopeInput['expiryHours'],
    unlockAt,
    photoCaptions,
  };

  return { input, password };
}
