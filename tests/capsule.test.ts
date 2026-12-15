import { describe, expect, it } from 'vitest';
import { capsuleOpenState, computeCapsuleWindow, DAY_MS } from '../server/lib/capsule';

const LIMITS = { min: 1, max: 365, retentionDays: 7 };
const NOW = 1_800_000_000_000;

describe('computeCapsuleWindow', () => {
  it('unlocks exactly N days from now and keeps the capsule for 7 days', () => {
    const window = computeCapsuleWindow(30, NOW, LIMITS);
    expect(window).not.toBeNull();
    expect(window!.unlockAt).toBe(NOW + 30 * DAY_MS);
    expect(window!.expiresAt).toBe(window!.unlockAt + 7 * DAY_MS);
  });

  it('accepts the boundaries', () => {
    expect(computeCapsuleWindow(1, NOW, LIMITS)!.unlockAt).toBe(NOW + DAY_MS);
    expect(computeCapsuleWindow(365, NOW, LIMITS)!.unlockAt).toBe(NOW + 365 * DAY_MS);
  });

  it('rejects out-of-range and non-finite input', () => {
    expect(computeCapsuleWindow(0, NOW, LIMITS)).toBeNull();
    expect(computeCapsuleWindow(-3, NOW, LIMITS)).toBeNull();
    expect(computeCapsuleWindow(366, NOW, LIMITS)).toBeNull();
    expect(computeCapsuleWindow(9999, NOW, LIMITS)).toBeNull();
    expect(computeCapsuleWindow(Number.NaN, NOW, LIMITS)).toBeNull();
    expect(computeCapsuleWindow(Number.POSITIVE_INFINITY, NOW, LIMITS)).toBeNull();
  });

  it('rounds fractional days', () => {
    expect(computeCapsuleWindow(2.4, NOW, LIMITS)!.unlockAt).toBe(NOW + 2 * DAY_MS);
  });
});

describe('capsuleOpenState', () => {
  const unlockAt = NOW + DAY_MS;
  const expiresAt = unlockAt + 7 * DAY_MS;

  it('waits before the unlock time', () => {
    expect(capsuleOpenState(unlockAt, expiresAt, NOW)).toBe('waiting');
    expect(capsuleOpenState(unlockAt, expiresAt, unlockAt - 1)).toBe('waiting');
  });

  it('opens exactly at the unlock time', () => {
    expect(capsuleOpenState(unlockAt, expiresAt, unlockAt)).toBe('open');
    expect(capsuleOpenState(unlockAt, expiresAt, unlockAt + 1000)).toBe('open');
  });

  it('is gone at and after expiry', () => {
    expect(capsuleOpenState(unlockAt, expiresAt, expiresAt)).toBe('gone');
    expect(capsuleOpenState(unlockAt, expiresAt, expiresAt + DAY_MS)).toBe('gone');
  });

  it('treats a plain envelope (no unlock time) as open', () => {
    expect(capsuleOpenState(null, expiresAt, NOW)).toBe('open');
    expect(capsuleOpenState(null, expiresAt, expiresAt)).toBe('gone');
  });
});
