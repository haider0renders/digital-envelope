import { describe, expect, it } from 'vitest';
import {
  TERMS_CONFIG,
  acceptTerms,
  clearTermsAcceptance,
  hasAcceptedTerms,
  readTermsAcceptance,
  termsCopy,
} from '../client/src/lib/terms';

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

describe('terms config', () => {
  it('exposes an editable version, retention period and storage key', () => {
    expect(Number.isInteger(TERMS_CONFIG.version)).toBe(true);
    expect(TERMS_CONFIG.version).toBeGreaterThan(0);
    expect(Number.isInteger(TERMS_CONFIG.retentionDays)).toBe(true);
    expect(TERMS_CONFIG.retentionDays).toBeGreaterThan(0);
    expect(TERMS_CONFIG.storageKey).toBe('terms_accepted');
  });
});

describe('terms acceptance', () => {
  it('starts unaccepted', () => {
    const storage = fakeStorage();
    expect(hasAcceptedTerms(storage)).toBe(false);
    expect(readTermsAcceptance(storage)).toBeNull();
  });

  it('saves accepted:true with version and timestamp', () => {
    const storage = fakeStorage();
    const record = acceptTerms(storage, 1700000000000);
    expect(record).toEqual({ accepted: true, version: TERMS_CONFIG.version, acceptedAt: 1700000000000 });
    const raw = JSON.parse(storage.map.get(TERMS_CONFIG.storageKey) ?? '{}') as Record<string, unknown>;
    expect(raw.accepted).toBe(true);
    expect(raw.version).toBe(TERMS_CONFIG.version);
    expect(typeof raw.acceptedAt).toBe('number');
    expect(hasAcceptedTerms(storage)).toBe(true);
  });

  it('re-prompts when the stored version is not the current version', () => {
    const storage = fakeStorage();
    storage.setItem(
      TERMS_CONFIG.storageKey,
      JSON.stringify({ accepted: true, version: TERMS_CONFIG.version - 1, acceptedAt: 1 }),
    );
    expect(hasAcceptedTerms(storage)).toBe(false);
    storage.setItem(
      TERMS_CONFIG.storageKey,
      JSON.stringify({ accepted: true, version: TERMS_CONFIG.version + 1, acceptedAt: 1 }),
    );
    expect(hasAcceptedTerms(storage)).toBe(false);
  });

  it('rejects malformed or non-accepted records', () => {
    const storage = fakeStorage();
    storage.setItem(TERMS_CONFIG.storageKey, 'not-json');
    expect(hasAcceptedTerms(storage)).toBe(false);
    storage.setItem(
      TERMS_CONFIG.storageKey,
      JSON.stringify({ accepted: false, version: TERMS_CONFIG.version, acceptedAt: 1 }),
    );
    expect(hasAcceptedTerms(storage)).toBe(false);
  });

  it('clearTermsAcceptance brings the gate back', () => {
    const storage = fakeStorage();
    acceptTerms(storage, 5);
    expect(hasAcceptedTerms(storage)).toBe(true);
    clearTermsAcceptance(storage);
    expect(hasAcceptedTerms(storage)).toBe(false);
  });
});

describe('terms copy', () => {
  it('renders four concise sections in English and Urdu with the retention days filled in', () => {
    for (const lang of ['en', 'ur'] as const) {
      const copy = termsCopy(lang);
      expect(copy.sections).toHaveLength(4);
      const joined = [copy.retentionPill, ...copy.sections.flatMap((s) => [s.heading, s.body])].join(' ');
      expect(joined).not.toContain('{days}');
      expect(joined).toContain(String(TERMS_CONFIG.retentionDays));
      for (const section of copy.sections) {
        expect(section.heading.length).toBeGreaterThan(0);
        expect(section.body.length).toBeGreaterThan(20);
      }
      expect(copy.accept.length).toBeGreaterThan(0);
      expect(copy.decline.length).toBeGreaterThan(0);
      expect(copy.declined.length).toBeGreaterThan(20);
    }
  });
});
