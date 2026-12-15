/**
 * Time Capsule window maths.
 *
 * The unlock time is computed on the server from the requested number of days,
 * and expiry is derived from the unlock time so a capsule can never be read
 * early by editing a client clock or payload.
 */
export const DAY_MS = 86_400_000;

export interface CapsuleLimits {
  min: number;
  max: number;
  retentionDays: number;
}

export interface CapsuleWindow {
  unlockAt: number;
  expiresAt: number;
}

export function computeCapsuleWindow(days: number, now: number, limits: CapsuleLimits): CapsuleWindow | null {
  if (!Number.isFinite(days)) return null;
  const rounded = Math.round(days);
  if (rounded < limits.min || rounded > limits.max) return null;
  const unlockAt = now + rounded * DAY_MS;
  return { unlockAt, expiresAt: unlockAt + limits.retentionDays * DAY_MS };
}

/** A capsule is readable only inside [unlockAt, expiresAt). */
export function capsuleOpenState(
  unlockAt: number | null,
  expiresAt: number,
  now: number,
): 'waiting' | 'open' | 'gone' {
  if (now >= expiresAt) return 'gone';
  if (unlockAt !== null && now < unlockAt) return 'waiting';
  return 'open';
}
