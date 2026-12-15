import type { LetterFont } from '@shared/types';

/**
 * Fonts are self-hosted (Fontsource) and split so the big Nastaliq face only
 * downloads when Urdu is actually used, and only the chosen handwriting face
 * is fetched for a letter.
 */

let urduPromise: Promise<unknown> | null = null;

export function ensureUrduFont(): Promise<unknown> {
  if (!urduPromise) {
    urduPromise = Promise.all([
      import('@fontsource/noto-nastaliq-urdu/400.css'),
      import('@fontsource/noto-nastaliq-urdu/700.css'),
      import('@fontsource/noto-naskh-arabic/400.css'),
    ]).catch(() => undefined);
  }
  return urduPromise;
}

const handwriting: Record<LetterFont, () => Promise<unknown>> = {
  caveat: () => Promise.all([import('@fontsource/caveat/400.css'), import('@fontsource/caveat/700.css')]),
  dancing: () =>
    Promise.all([import('@fontsource/dancing-script/400.css'), import('@fontsource/dancing-script/700.css')]),
  homemade: () => import('@fontsource/homemade-apple/400.css'),
  kalam: () => Promise.all([import('@fontsource/kalam/400.css'), import('@fontsource/kalam/700.css')]),
};

const loaded = new Set<LetterFont>();

export function ensureHandwritingFont(font: LetterFont): void {
  if (loaded.has(font)) return;
  loaded.add(font);
  void handwriting[font]?.().catch(() => loaded.delete(font));
}
