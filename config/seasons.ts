// ---------------------------------------------------------------------------
// Seasonal banners shown on the home hub. Pure data, easy to extend: add an
// entry with a date window and the home page will feature it automatically.
// ---------------------------------------------------------------------------
import type { ThemeId } from '../shared/types';

export interface SeasonBanner {
  id: string;
  theme: ThemeId;
  emoji: string;
  /** month/day window, inclusive, in local time */
  from: { month: number; day: number };
  to: { month: number; day: number };
  titleEn: string;
  titleUr: string;
  subEn: string;
  subUr: string;
  ctaEn: string;
  ctaUr: string;
  href: string;
}

export const SEASONS: SeasonBanner[] = [
  {
    id: 'christmas',
    theme: 'christmas',
    emoji: '🎄',
    from: { month: 11, day: 1 },
    to: { month: 12, day: 31 },
    titleEn: 'A Christmas envelope',
    titleUr: 'کرسمس کا لفافہ',
    subEn: 'Pine, snow and a little candlelight — now with a new theme.',
    subUr: 'دیودار، برف اور تھوڑی سی موم بتی — اب ایک نئے تھیم کے ساتھ۔',
    ctaEn: 'Open a Christmas sample',
    ctaUr: 'کرسمس کا نمونہ کھولیں',
    href: '/create',
  },
  {
    id: 'ramadan',
    theme: 'ramadan',
    emoji: '🌙',
    from: { month: 2, day: 1 },
    to: { month: 4, day: 20 },
    titleEn: 'Ramadan lanterns',
    titleUr: 'رمضان کی قندیلیں',
    subEn: 'Lanterns, prayers and a quiet, generous month.',
    subUr: 'قندیلیں، دعائیں اور ایک خاموش، سخی مہینہ۔',
    ctaEn: 'Make a Ramadan envelope',
    ctaUr: 'رمضان کا لفافہ بنائیں',
    href: '/create',
  },
  {
    id: 'shabebarat',
    theme: 'shabebarat',
    emoji: '🕯️',
    from: { month: 1, day: 1 },
    to: { month: 3, day: 15 },
    titleEn: 'A night of light',
    titleUr: 'روشنی کی رات',
    subEn: 'Candles, mercy and whispered prayers for Shab-e-Barat.',
    subUr: 'شبِ برات کے لیے موم بتیاں، رحمت اور دبی ہوئی دعائیں۔',
    ctaEn: 'Light a candle',
    ctaUr: 'موم بتی روشن کریں',
    href: '/create',
  },
  {
    id: 'eid',
    theme: 'eid',
    emoji: '🌙',
    from: { month: 4, day: 1 },
    to: { month: 5, day: 15 },
    titleEn: 'Eid is coming',
    titleUr: 'عید آ رہی ہے',
    subEn: 'A little Eidi, wrapped in gold.',
    subUr: 'سونے میں لپٹی تھوڑی سی عیدی۔',
    ctaEn: 'Make an Eid envelope',
    ctaUr: 'عید کا لفافہ بنائیں',
    href: '/create',
  },
];

function inWindow(now: Date, from: { month: number; day: number }, to: { month: number; day: number }) {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const value = m * 100 + d;
  const start = from.month * 100 + from.day;
  const end = to.month * 100 + to.day;
  if (start <= end) return value >= start && value <= end;
  // wraps over new year
  return value >= start || value <= end;
}

/** The banner to feature right now, or the first one as a safe default. */
export function currentSeason(now: Date = new Date()): SeasonBanner {
  return SEASONS.find((s) => inWindow(now, s.from, s.to)) ?? SEASONS[0]!;
}
