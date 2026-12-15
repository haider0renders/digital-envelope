/**
 * Secret Santa draw.
 *
 * Returns a permutation where nobody draws themselves and no excluded pair is
 * matched. Backtracking with most-constrained-first ordering guarantees we find
 * an assignment whenever one exists (n is capped at 30).
 */
export function drawDerangement(
  n: number,
  excluded: Set<string> = new Set(),
  rng: () => number = Math.random,
): number[] | null {
  if (n < 2) return null;

  const allowed: number[][] = Array.from({ length: n }, (_, giver) =>
    Array.from({ length: n }, (_, receiver) => receiver).filter(
      (receiver) => receiver !== giver && !excluded.has(`${giver}-${receiver}`),
    ),
  );

  if (allowed.some((list) => list.length === 0)) return null;

  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => allowed[a].length - allowed[b].length);

  const used = new Set<number>();
  const result = new Array<number>(n).fill(-1);

  const shuffle = (arr: number[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const backtrack = (k: number): boolean => {
    if (k === order.length) return true;
    const giver = order[k];
    const options = shuffle(allowed[giver].filter((v) => !used.has(v)));
    for (const receiver of options) {
      used.add(receiver);
      result[giver] = receiver;
      if (backtrack(k + 1)) return true;
      used.delete(receiver);
      result[giver] = -1;
    }
    return false;
  };

  return backtrack(0) ? result : null;
}

/** Pair key used for exclusions, e.g. 0-2 (0 cannot gift 2). */
export function pairKey(a: number, b: number): string {
  return `${a}-${b}`;
}
