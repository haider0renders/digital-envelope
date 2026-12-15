import type { LetterFont } from '@shared/types';

/** Arabic / Urdu script detection for per-line RTL handling. */
export function isRTLText(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

export const HAND_FONT_CLASS: Record<string, string> = {
  caveat: 'font-hand-caveat',
  dancing: 'font-hand-dancing',
  homemade: 'font-hand-homemade',
  kalam: 'font-hand-kalam',
  nastaliq: 'font-hand-nastaliq',
  naskh: 'font-hand-naskh',
};

/** Pick a font class for a chunk of text; Urdu always gets Nastaliq. */
export function handwritingClass(font: LetterFont, text: string): string {
  if (isRTLText(text)) return HAND_FONT_CLASS.nastaliq;
  return HAND_FONT_CLASS[font] || HAND_FONT_CLASS.caveat;
}

export function nameClass(text: string, fallback = 'font-hand-caveat'): string {
  return isRTLText(text) ? 'font-hand-nastaliq' : fallback;
}
