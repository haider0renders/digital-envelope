import type { StorageAdapter } from '../shared/storage.js';
import type {
  EnvelopeRecord,
  ExperienceKind,
  ExperienceRecord,
  LetterFont,
  MusicTrack,
  OpenMethod,
  Photo,
  ThemeId,
} from '../shared/types.js';
import { EXPERIENCE_KINDS } from '../shared/types.js';
import type {
  DecisionData,
  EidiData,
  QuizData,
  QuizParticipant,
  QuizQuestion,
  SantaData,
  ShayariData,
  ShukriyaData,
  WallMessage,
  WeddingData,
  WeddingEvent,
} from '../shared/experiences.js';
import { makeEnvelopeId, makeReplyId, makeSenderToken } from './lib/crypto.js';

const DAY = 24 * 3600_000;
const SAMPLE_TTL = 30 * DAY; // demo copies, refreshed on boot like envelope samples

/** Public description of a seeded preview record (safe to return from /api/x/samples). */
export interface ExperienceSampleLink {
  /** short sample key, e.g. "shayari", "eidi-scratch", "shukriya-open" */
  key: string;
  kind: ExperienceKind;
  url: string;
  /** host / participant management link, when the experience has one */
  hostUrl: string | null;
  expiresAt: number;
  unlockAt: number | null;
}

interface SampleSpec {
  key: string;
  kind: ExperienceKind;
  /** reseed whenever the existing record is missing, wrong, or closer than this to expiry */
  build: (now: number) => {
    data: unknown;
    unlockAt?: number | null;
    expiresAt: number;
  };
}

function atLocal(now: number, daysFromNow: number, hour: number, minute = 0): number {
  const d = new Date(now + daysFromNow * DAY);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

function keyKind(key: string): ExperienceKind | null {
  const short = key.replace(/^x:/, '').replace(/-(open|scratch)$/, '');
  return (EXPERIENCE_KINDS as readonly string[]).includes(short) ? (short as ExperienceKind) : null;
}

function urlFor(kind: ExperienceKind, id: string): string {
  if (kind === 'capsule') return `/x/capsule/${id}`;
  return `/x/${kind}/${id}`;
}

function hostUrlFor(kind: ExperienceKind, id: string, secret: string): string | null {
  switch (kind) {
    case 'wedding':
      return `/x/wedding/${id}/host?token=${secret}`;
    case 'shukriya':
      return `/x/shukriya/${id}/host?token=${secret}`;
    case 'santa':
      return `/x/santa/${id}/host?token=${secret}`;
    case 'quiz':
      return `/x/quiz/${id}/host?token=${secret}`;
    case 'decision':
      return `/x/decision/${id}/host?token=${secret}`;
    default:
      return null;
  }
}

// ------------------------------------------------------------------ content

function shayariData(): ShayariData {
  return {
    text: 'Tumhari muskurahat pe wo pehli subah ka noor,\nhar ek din thoda aur roshan ho jata hai.\n\nChand bhi kehta hai — tum jaisi roshni kahaan?\nMain khamosh rehta hoon, yeh dil hi bayaan karta hai.',
    author: 'Hamza',
    mood: 'love',
    to: 'Ayesha',
  };
}

function weddingData(now: number): WeddingData {
  const events: WeddingEvent[] = [
    {
      id: 'e1',
      kind: 'mehndi',
      enabled: true,
      date: atLocal(now, 13, 19, 0),
      venue: 'Family Lawn, Gulberg',
      mapsUrl: '',
      note: 'Come early — the dhol starts at 7.',
    },
    {
      id: 'e2',
      kind: 'nikah',
      enabled: true,
      date: atLocal(now, 14, 17, 30),
      venue: 'Jamia Masjid, Model Town',
      mapsUrl: '',
      note: 'Please arrive by 5 for Asr.',
    },
    {
      id: 'e3',
      kind: 'barat',
      enabled: true,
      date: atLocal(now, 15, 20, 0),
      venue: 'Royal Palm Marquee',
      mapsUrl: '',
      note: 'Dinner is served at 9.',
    },
    {
      id: 'e4',
      kind: 'walima',
      enabled: true,
      date: atLocal(now, 16, 19, 30),
      venue: 'Royal Palm Marquee',
      mapsUrl: '',
      note: 'Dua and dessert.',
    },
  ];
  return {
    couple: 'Ayesha & Hamza',
    message:
      'With the blessings of our families, we invite you to celebrate the beginning of our forever. Your presence would mean the world to us.',
    dressCode: 'Traditional festive — warm colours welcome.',
    events,
    rsvps: [
      {
        id: makeReplyId(),
        name: 'Sana & Bilal',
        guests: 2,
        message: 'So happy for you both! Wouldn’t miss it.',
        createdAt: now - 2 * DAY,
      },
      {
        id: makeReplyId(),
        name: 'Usman',
        guests: 1,
        message: 'Mubarak ho! Count me in.',
        createdAt: now - DAY,
      },
    ],
  };
}

function wallMessages(now: number): WallMessage[] {
  return [
    {
      id: makeReplyId(),
      name: 'Sana',
      anonymous: false,
      message: 'Thank you for every late-night cup of chai and every dua you never told us about.',
      createdAt: now - 20 * 3600_000,
    },
    {
      id: makeReplyId(),
      name: 'Bilal',
      anonymous: false,
      message:
        'For the school runs, the scoldings that kept us honest, and the hugs that fixed everything anyway.',
      createdAt: now - 14 * 3600_000,
    },
    {
      id: makeReplyId(),
      name: '',
      anonymous: true,
      message: 'You make the whole house feel like home. We love you.',
      createdAt: now - 5 * 3600_000,
    },
  ];
}

function santaData(): SantaData {
  const person = (id: string, name: string, exclude: string[]) => ({
    id,
    name,
    token: makeSenderToken(),
    exclude,
  });
  return {
    label: 'santa',
    budget: 'Rs 1,500 – 2,000',
    deadline: '20 December',
    participants: [
      person('p1', 'Ayesha', ['p2']),
      person('p2', 'Hamza', ['p1']),
      person('p3', 'Bilal', []),
      person('p4', 'Zara', []),
    ],
    assignments: {},
    drawn: false,
  };
}

function quizQuestions(): QuizQuestion[] {
  const q = (id: string, prompt: string, options: string[], answer: number): QuizQuestion => ({
    id,
    prompt,
    options,
    answer,
  });
  return [
    q('q1', 'What is my go-to comfort food?', ['Daal chawal', 'Pizza', 'Sushi', 'Biryani'], 0),
    q('q2', 'Which city would I pick for a spontaneous trip?', ['Hunza', 'Karachi', 'Lahore', 'Dubai'], 0),
    q('q3', 'What is my favourite season?', ['Winter', 'Summer', 'Monsoon', 'Spring'], 2),
    q(
      'q4',
      'What am I most likely to do on a free Sunday?',
      ['Go for a hike', 'Sleep in and rewatch a show', 'Cook a feast', 'Clean the whole house'],
      1,
    ),
    q(
      'q5',
      'Which of these have I never tried?',
      ['Paragliding', 'Scuba diving', 'Sushi', 'Camping under the stars'],
      3,
    ),
  ];
}

function quizParticipants(now: number): QuizParticipant[] {
  return [
    { id: makeReplyId(), name: 'Ayesha', score: 5, total: 5, createdAt: now - 2 * DAY },
    { id: makeReplyId(), name: 'Bilal', score: 3, total: 5, createdAt: now - 30 * 3600_000 },
    { id: makeReplyId(), name: 'Zara', score: 2, total: 5, createdAt: now - 6 * 3600_000 },
  ];
}

function decisionData(now: number): DecisionData {
  return {
    question: 'Where should we go for dinner tonight?',
    options: [
      { id: 'o1', label: 'Biryani at home', emoji: '🍛' },
      { id: 'o2', label: 'Pizza night', emoji: '🍕' },
      { id: 'o3', label: 'BBQ by the river', emoji: '🍢' },
      { id: 'o4', label: 'Sushi', emoji: '🍣' },
    ],
    votes: [
      { device: 'seed-device-1', optionId: 'o3', createdAt: now - 9 * 60_000 },
      { device: 'seed-device-2', optionId: 'o1', createdAt: now - 7 * 60_000 },
      { device: 'seed-device-3', optionId: 'o3', createdAt: now - 5 * 60_000 },
      { device: 'seed-device-4', optionId: 'o2', createdAt: now - 3 * 60_000 },
    ],
  };
}

const SPECS: SampleSpec[] = [
  {
    key: 'shayari',
    kind: 'shayari',
    build: (now) => ({ data: shayariData(), expiresAt: now + SAMPLE_TTL }),
  },
  {
    key: 'eidi',
    kind: 'eidi',
    build: (now) => {
      const data: EidiData = {
        to: 'Zara',
        from: 'Bilal',
        message:
          "A little Eidi, just for you. Spend it on something that makes you smile — you've earned it. Eid Mubarak!",
        mode: 'box',
      };
      return { data, expiresAt: now + SAMPLE_TTL };
    },
  },
  {
    key: 'eidi-scratch',
    kind: 'eidi',
    build: (now) => {
      const data: EidiData = {
        to: 'Hamza',
        from: 'Ayesha',
        message: 'Scratch it off and treat yourself today. Eid Mubarak!',
        mode: 'scratch',
      };
      return { data, expiresAt: now + SAMPLE_TTL };
    },
  },
  {
    key: 'wedding',
    kind: 'wedding',
    build: (now) => ({ data: weddingData(now), expiresAt: now + SAMPLE_TTL }),
  },
  {
    key: 'shukriya',
    kind: 'shukriya',
    build: (now) => {
      const revealAt = now + 3 * DAY;
      const data: ShukriyaData = {
        recipient: 'Sir Imran',
        from: 'Class of 2026',
        revealAt,
        messages: [],
      };
      return { data, unlockAt: revealAt, expiresAt: revealAt + 7 * DAY };
    },
  },
  {
    key: 'shukriya-open',
    kind: 'shukriya',
    build: (now) => {
      const revealAt = now - DAY;
      const data: ShukriyaData = {
        recipient: 'Ammi',
        from: 'Your kids',
        revealAt,
        messages: wallMessages(now),
      };
      return { data, unlockAt: revealAt, expiresAt: now + SAMPLE_TTL };
    },
  },
  {
    key: 'santa',
    kind: 'santa',
    build: (now) => ({ data: santaData(), expiresAt: now + SAMPLE_TTL }),
  },
  {
    key: 'quiz',
    kind: 'quiz',
    build: (now) => {
      const data: QuizData = {
        creator: 'Ayesha',
        title: 'How well do you know Ayesha?',
        questions: quizQuestions(),
        participants: quizParticipants(now),
      };
      return { data, expiresAt: now + SAMPLE_TTL };
    },
  },
  {
    key: 'decision',
    kind: 'decision',
    build: (now) => ({ data: decisionData(now), expiresAt: now + SAMPLE_TTL }),
  },
];

// Time Capsule reuses the envelope pipeline (kind: 'capsule') rather than the experiences table.
const CAPSULE_SAMPLE_KEY = 'x:capsule';
const CAPSULE_LETTER =
  "Dear Future Us,\n\nIf you're reading this, some time has passed. I hope the year was gentle with you, that the people you love are still laughing at the same silly jokes, and that you kept every promise you made to each other.\n\nWhatever today looks like, remember this: the person writing this believed in you completely.\n\nWith all my love,\nToday";

function buildCapsule(now: number): EnvelopeRecord {
  const unlockAt = now + SAMPLE_TTL;
  return {
    id: makeEnvelopeId(),
    senderToken: makeSenderToken(),
    theme: 'love' as ThemeId,
    to: 'Ayesha',
    from: 'Hamza',
    openMethod: 'tap' as OpenMethod,
    taps: 3,
    letter: CAPSULE_LETTER,
    letterFont: 'caveat' as LetterFont,
    loveMeter: 95,
    photos: [] as Photo[],
    music: 'none' as MusicTrack,
    passwordHash: null,
    unlockAt,
    createdAt: now,
    expiresAt: unlockAt + 7 * DAY,
    voice: null,
    kind: 'capsule',
  };
}

// ------------------------------------------------------------------ seeding

/**
 * One live preview record per new experience (plus scratch-card, sealed/open
 * wall and capsule variants), reused while still valid. Called at boot.
 */
export async function ensureExperienceSamples(
  storage: StorageAdapter,
  log: (m: string) => void = () => {},
): Promise<ExperienceSampleLink[]> {
  const all = await storage.getSamples();
  const existing = all.filter((s) => s.theme.startsWith('x:'));
  const now = Date.now();

  for (const spec of SPECS) {
    const sampleKey = `x:${spec.key}`;
    const current = existing.find((s) => s.theme === sampleKey);
    if (current) {
      const rec = await storage.getExperience(current.id);
      if (rec && rec.kind === spec.kind && rec.expiresAt > now + 60_000) continue;
      if (rec) await storage.deleteExperience(current.id);
      await storage.deleteSample(sampleKey);
    }

    const built = spec.build(now);
    const record: ExperienceRecord = {
      id: makeEnvelopeId(),
      kind: spec.kind,
      secret: makeSenderToken(),
      data: JSON.stringify(built.data),
      createdAt: now,
      expiresAt: built.expiresAt,
      unlockAt: built.unlockAt ?? null,
      closedAt: null,
    };
    await storage.saveExperience(record);
    await storage.setSample(sampleKey, record.id);
    log(`  ✨ sample ready: ${spec.key}  ${urlFor(spec.kind, record.id)}`);
  }

  // Capsule sample (stored as an envelope record).
  const currentCapsule = existing.find((s) => s.theme === CAPSULE_SAMPLE_KEY);
  let capsuleValid = false;
  if (currentCapsule) {
    const rec = await storage.getEnvelope(currentCapsule.id);
    if (rec && rec.kind === 'capsule' && rec.expiresAt > now + 60_000) {
      capsuleValid = true;
    } else {
      if (rec) await storage.deleteEnvelope(currentCapsule.id);
      await storage.deleteSample(CAPSULE_SAMPLE_KEY);
    }
  }
  if (!capsuleValid) {
    const capsule = buildCapsule(now);
    await storage.saveEnvelope(capsule);
    await storage.setSample(CAPSULE_SAMPLE_KEY, capsule.id);
    log(`  ✨ sample ready: capsule  ${urlFor('capsule', capsule.id)}`);
  }

  return listExperienceSamples(storage);
}

/** Current, still-valid preview links for every seeded experience sample. */
export async function listExperienceSamples(storage: StorageAdapter): Promise<ExperienceSampleLink[]> {
  const samples = (await storage.getSamples()).filter((s) => s.theme.startsWith('x:'));
  const now = Date.now();
  const links: ExperienceSampleLink[] = [];

  const order = new Map<string, number>();
  SPECS.forEach((spec, i) => order.set(spec.key, i));
  order.set('capsule', SPECS.length);

  for (const sample of samples) {
    const kind = keyKind(sample.theme);
    if (!kind) continue;
    const key = sample.theme.replace(/^x:/, '');

    if (kind === 'capsule') {
      const rec = await storage.getEnvelope(sample.id);
      if (!rec || rec.kind !== 'capsule' || rec.expiresAt <= now) continue;
      links.push({
        key,
        kind,
        url: urlFor(kind, rec.id),
        hostUrl: null,
        expiresAt: rec.expiresAt,
        unlockAt: rec.unlockAt,
      });
      continue;
    }

    const rec = await storage.getExperience(sample.id);
    if (!rec || rec.kind !== kind || rec.expiresAt <= now) continue;
    links.push({
      key,
      kind,
      url: urlFor(kind, rec.id),
      hostUrl: hostUrlFor(kind, rec.id, rec.secret),
      expiresAt: rec.expiresAt,
      unlockAt: rec.unlockAt,
    });
  }

  links.sort((a, b) => (order.get(a.key) ?? 99) - (order.get(b.key) ?? 99));
  return links;
}
