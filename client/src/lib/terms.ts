/**
 * Terms & Conditions — single source of truth.
 *
 * Change everything about the acceptance gate here:
 *   - `version`: bump it when the wording changes; every visitor is asked again.
 *   - `retentionDays`: the number shown as `{days}` in the copy (30, 90, …).
 *   - `storageKey`: the localStorage key holding the acceptance record.
 *   - `TERMS_COPY`: short English + Urdu copy shown inside the modal.
 */
export const TERMS_CONFIG = {
  version: 1,
  retentionDays: 30,
  storageKey: 'terms_accepted',
} as const;

export interface TermsAcceptance {
  accepted: true;
  version: number;
  acceptedAt: number;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Returns the stored acceptance only when it matches the current terms version. */
export function readTermsAcceptance(storage: StorageLike | null = defaultStorage()): TermsAcceptance | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(TERMS_CONFIG.storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TermsAcceptance> | null;
    if (!parsed || parsed.accepted !== true || parsed.version !== TERMS_CONFIG.version) return null;
    return { accepted: true, version: parsed.version, acceptedAt: Number(parsed.acceptedAt) || 0 };
  } catch {
    return null;
  }
}

export function hasAcceptedTerms(storage: StorageLike | null = defaultStorage()): boolean {
  return readTermsAcceptance(storage) !== null;
}

/** Saves `{ accepted: true, version, acceptedAt }` and returns the record. */
export function acceptTerms(
  storage: StorageLike | null = defaultStorage(),
  now: number = Date.now(),
): TermsAcceptance {
  const record: TermsAcceptance = { accepted: true, version: TERMS_CONFIG.version, acceptedAt: now };
  try {
    storage?.setItem(TERMS_CONFIG.storageKey, JSON.stringify(record));
  } catch {
    /* storage unavailable (private mode) — still unlock for this session */
  }
  return record;
}

export function clearTermsAcceptance(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.removeItem(TERMS_CONFIG.storageKey);
  } catch {
    /* ignore */
  }
}

export interface TermsSection {
  heading: string;
  body: string;
}

export interface TermsCopy {
  eyebrow: string;
  title: string;
  intro: string;
  retentionPill: string;
  sections: TermsSection[];
  accept: string;
  decline: string;
  declined: string;
}

const EN_COPY: TermsCopy = {
  eyebrow: 'Before you begin',
  title: 'Terms & Conditions',
  intro: 'A quick, plain-language summary of how Digital Envelope handles your content. Please accept to continue.',
  retentionPill: 'Media kept up to {days} days',
  sections: [
    {
      heading: 'Media & voice storage',
      body: 'Voice notes, images, custom messages and other media you attach to an envelope are stored securely on our servers and database so the recipient can open and view them.',
    },
    {
      heading: 'How long it is kept',
      body: 'Envelope data and attached media stay only while the envelope is active. Expired or inactive content is deleted automatically — nothing is kept longer than {days} days.',
    },
    {
      heading: 'Be respectful & responsible',
      body: 'Only upload content you have the right to share. Do not upload harmful, illegal, abusive, hateful or copyrighted material.',
    },
    {
      heading: 'Privacy & shared links',
      body: 'Anyone with an envelope’s unique link may be able to view its contents. Share links carefully, and only with the person you made the envelope for.',
    },
  ],
  accept: 'I Agree',
  decline: 'Decline',
  declined:
    'Accepting the Terms & Conditions is required to use Digital Envelope. When you are ready, tap “I Agree” above to continue.',
};

const UR_COPY: TermsCopy = {
  eyebrow: 'شروع کرنے سے پہلے',
  title: 'شرائط و ضوابط',
  intro: 'ڈیجیٹل لفافہ آپ کے مواد کو کیسے محفوظ رکھتا ہے، اس کا مختصر اور آسان خلاصہ۔ جاری رکھنے کے لیے براہ کرم قبول کریں۔',
  retentionPill: 'میڈیا زیادہ سے زیادہ {days} دن محفوظ',
  sections: [
    {
      heading: 'میڈیا اور وائس نوٹ کی حفاظت',
      body: 'لفافے میں شامل کیے گئے وائس نوٹ، تصاویر، حسبِ ضرورت پیغامات اور دیگر میڈیا ہمارے سرورز اور ڈیٹا بیس پر محفوظ رکھے جاتے ہیں تاکہ وصول کنندہ انہیں کھول کر دیکھ سکے۔',
    },
    {
      heading: 'کتنی دیر محفوظ رہتا ہے',
      body: 'لفافے کا ڈیٹا اور اس کا میڈیا صرف اس وقت تک محفوظ رہتا ہے جب تک لفافہ فعال ہو۔ میعاد ختم یا غیر فعال مواد خود بخود حذف ہو جاتا ہے — کچھ بھی {days} دن سے زیادہ محفوظ نہیں رہتا۔',
    },
    {
      heading: 'احترام اور ذمہ داری',
      body: 'صرف وہی مواد اپلوڈ کریں جسے شیئر کرنے کا آپ کو حق ہو۔ نقصان دہ، غیر قانونی، نازیبا، نفرت انگیز یا کاپی رائٹ والا مواد اپلوڈ نہ کریں۔',
    },
    {
      heading: 'رازداری اور شیئر کیے گئے لنکس',
      body: 'لفافے کا منفرد لنک رکھنے والا کوئی بھی شخص اس کا مواد دیکھ سکتا ہے۔ لنک احتیاط سے شیئر کریں اور صرف اسی شخص کے ساتھ جس کے لیے لفافہ بنایا گیا ہے۔',
    },
  ],
  accept: 'میں متفق ہوں',
  decline: 'انکار کریں',
  declined:
    'ڈیجیٹل لفافہ استعمال کرنے کے لیے شرائط و ضوابط قبول کرنا ضروری ہے۔ جب آپ تیار ہوں تو جاری رکھنے کے لیے اوپر "میں متفق ہوں" دبائیں۔',
};

function fill(template: string): string {
  return template.replace(/\{days\}/g, String(TERMS_CONFIG.retentionDays));
}

/** Copy for the active language with `{days}` already replaced. */
export function termsCopy(lang: 'en' | 'ur'): TermsCopy {
  const base = lang === 'ur' ? UR_COPY : EN_COPY;
  return {
    ...base,
    retentionPill: fill(base.retentionPill),
    sections: base.sections.map((section) => ({
      heading: fill(section.heading),
      body: fill(section.body),
    })),
  };
}
