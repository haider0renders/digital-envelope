import type { ThemeId } from '@shared/types';

const PALETTES: Record<string, string[]> = {
  love: ['#ff8fae', '#ffc2d4', '#ffffff', '#ff5f8f'],
  birthday: ['#ff7a59', '#ffd166', '#ef476f', '#06d6a0', '#8ecae6', '#ffffff'],
  eid: ['#ffe6a8', '#e8c476', '#ffffff', '#c9a44c'],
  sorry: ['#b9c7db', '#dbe5f1', '#a9bdd6', '#fff7ea'],
  anniversary: ['#e8b79c', '#c98c74', '#ffe9b8', '#f6d9c2'],
  thankyou: ['#ffce7a', '#ffe6b3', '#f7a072', '#fff5d6'],
  missyou: ['#cdd9ff', '#8fa9ff', '#ffe7a8', '#ffffff'],
  congrats: ['#ffcf4d', '#ff9f1c', '#ffffff', '#ef476f', '#118ab2'],
  getwell: ['#cfe8b0', '#fff0a8', '#ffffff', '#a7d48c'],
  christmas: ['#ffd98a', '#ff9d7a', '#9fe8c0', '#ffffff', '#ffb3c1'],
  ramadan: ['#ffe6a8', '#ecc878', '#ffffff', '#cfd9ff'],
  shabebarat: ['#e3e9ff', '#cfd9ff', '#ffffff', '#ffe7a8'],
};

/**
 * Theme-tuned confetti / fireworks. canvas-confetti is lazy-loaded so it never
 * blocks the first paint of an envelope.
 */
export async function celebrate(themeId: ThemeId, big = false) {
  const reduce =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  const { default: confetti } = await import('canvas-confetti');
  const colors = PALETTES[themeId] || PALETTES.love;
  const zIndex = 80;
  const base = { colors, zIndex, disableForReducedMotion: true } as const;

  if (themeId === 'birthday' || themeId === 'congrats') {
    confetti({
      ...base,
      particleCount: big ? 150 : 80,
      spread: 90,
      startVelocity: 42,
      origin: { x: 0.5, y: 0.55 },
      scalar: big ? 1.15 : 1,
    });
    window.setTimeout(
      () =>
        confetti({
          ...base,
          particleCount: 70,
          angle: 60,
          spread: 70,
          origin: { x: 0, y: 0.75 },
        }),
      180,
    );
    window.setTimeout(
      () =>
        confetti({
          ...base,
          particleCount: 70,
          angle: 120,
          spread: 70,
          origin: { x: 1, y: 0.75 },
        }),
      320,
    );
    return;
  }

  if (themeId === 'eid' || themeId === 'missyou' || themeId === 'ramadan' || themeId === 'shabebarat') {
    confetti({
      ...base,
      particleCount: big ? 110 : 60,
      spread: 120,
      startVelocity: 24,
      gravity: 0.45,
      ticks: 240,
      scalar: 0.9,
      shapes: ['star'],
      origin: { x: 0.5, y: 0.35 },
    });
    return;
  }

  if (themeId === 'sorry') {
    confetti({
      ...base,
      particleCount: 50,
      spread: 100,
      startVelocity: 26,
      gravity: 0.5,
      scalar: 0.8,
      origin: { x: 0.5, y: 0.45 },
    });
    return;
  }

  confetti({
    ...base,
    particleCount: big ? 90 : 45,
    spread: 100,
    startVelocity: 28,
    gravity: 0.45,
    scalar: 0.9,
    origin: { x: 0.5, y: 0.4 },
  });
}

/** short golden fireworks used by birthday/congrats surprises */
export async function fireworks(colors: string[]) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  const { default: confetti } = await import('canvas-confetti');
  const zIndex = 80;
  const shots = [
    { x: 0.25, y: 0.35, angle: 60 },
    { x: 0.75, y: 0.3, angle: 120 },
    { x: 0.5, y: 0.22, angle: 90 },
  ];
  for (const s of shots) {
    confetti({
      particleCount: 45,
      spread: 360,
      startVelocity: 22,
      gravity: 0.55,
      ticks: 180,
      colors,
      origin: { x: s.x, y: s.y },
      zIndex,
      disableForReducedMotion: true,
      scalar: 0.85,
    });
  }
}
