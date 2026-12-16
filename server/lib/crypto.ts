import crypto from 'node:crypto';
import { customAlphabet } from 'nanoid';
import { NANOID_ALPHABET } from '../../shared/types.js';

/** 7 URL-safe characters, no look-alikes (0/O, 1/l/I). ~42 bits of entropy. */
export const makeEnvelopeId = customAlphabet(NANOID_ALPHABET, 7);
/** Secret token for the private sender page. */
export const makeSenderToken = customAlphabet(NANOID_ALPHABET, 26);
export const makeReplyId = customAlphabet(NANOID_ALPHABET, 10);

const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  return `scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return true;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  try {
    const salt = Buffer.from(parts[1], 'base64url');
    const expected = Buffer.from(parts[2], 'base64url');
    const actual = crypto.scryptSync(password, salt, expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}
