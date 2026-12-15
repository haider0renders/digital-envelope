import { describe, expect, it } from 'vitest';
import { drawDerangement, pairKey } from '../server/lib/derange';

/** Deterministic PRNG so a failing draw is reproducible. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('drawDerangement', () => {
  it('returns a permutation with no self-matches', () => {
    for (let n = 2; n <= 30; n++) {
      const result = drawDerangement(n, new Set(), mulberry32(n));
      expect(result).not.toBeNull();
      expect(result!.length).toBe(n);
      expect(new Set(result!).size).toBe(n);
      result!.forEach((receiver, giver) => expect(receiver).not.toBe(giver));
    }
  });

  it('refuses a group that cannot be drawn', () => {
    expect(drawDerangement(0)).toBeNull();
    expect(drawDerangement(1)).toBeNull();
    // Two people who cannot be matched to each other have no valid drawing.
    expect(drawDerangement(2, new Set([pairKey(0, 1), pairKey(1, 0)]))).toBeNull();
  });

  it('honours every excluded pair', () => {
    const n = 8;
    const excluded = new Set([pairKey(0, 1), pairKey(1, 0), pairKey(2, 3), pairKey(3, 2)]);
    for (let seed = 1; seed <= 40; seed++) {
      const result = drawDerangement(n, excluded, mulberry32(seed));
      expect(result).not.toBeNull();
      result!.forEach((receiver, giver) => {
        expect(excluded.has(pairKey(giver, receiver))).toBe(false);
      });
    }
  });

  it('is a different fair draw across seeds', () => {
    const draws = new Set<string>();
    for (let seed = 1; seed <= 25; seed++) {
      draws.add(drawDerangement(6, new Set(), mulberry32(seed))!.join(','));
    }
    expect(draws.size).toBeGreaterThan(3);
  });

  it('still finds a draw when one person is heavily restricted', () => {
    // Person 0 may only give to person 3; everyone else allows the rest.
    const n = 6;
    const excluded = new Set<string>();
    for (let receiver = 0; receiver < n; receiver++) {
      if (receiver !== 3 && receiver !== 0) excluded.add(pairKey(0, receiver));
    }
    const result = drawDerangement(n, excluded, mulberry32(7));
    expect(result).not.toBeNull();
    expect(result![0]).toBe(3);
  });
});
