import type { LetterFont, MusicTrack, ThemeId } from '@shared/types';

export type ParticleShape =
  'heart' | 'star' | 'sparkle' | 'petal' | 'confetti' | 'bubble' | 'rain' | 'gold' | 'flower';

export interface ParticleConfig {
  shapes: ParticleShape[];
  colors: string[];
  /** ambient particle target on desktop; scaled down on small screens */
  count: number;
  /** base speed in px/s */
  speed: number;
  /** horizontal sine sway in px */
  sway: number;
  /** particle size range in px */
  size: [number, number];
  direction: 'up' | 'down' | 'float';
  glow?: boolean;
  burst: {
    count: number;
    speed: number;
    gravity: number;
    size?: [number, number];
  };
}

export type AmbientKind =
  | 'love'
  | 'birthday'
  | 'eid'
  | 'sorry'
  | 'anniversary'
  | 'thankyou'
  | 'missyou'
  | 'congrats'
  | 'getwell'
  | 'christmas'
  | 'ramadan'
  | 'shabebarat';

export type SurpriseKind =
  | 'love'
  | 'birthday'
  | 'eid'
  | 'sorry'
  | 'anniversary'
  | 'thankyou'
  | 'missyou'
  | 'congrats'
  | 'getwell'
  | 'christmas'
  | 'ramadan'
  | 'shabebarat';

export type SealAnim = 'beat' | 'wiggle' | 'glow' | 'blink' | 'shimmer' | 'sway' | 'shine';

export interface ThemePalette {
  bg: [string, string];
  bgSolid: string;
  ink: string;
  inkSoft: string;
  accent: string;
  accentSoft: string;
  accentInk: string;
  seal: string;
  sealInk: string;
  envelope: string;
  envelopeFold: string;
  envelopeFlap: string;
  glow: string;
  paper: string;
  paperInk: string;
  surface: string;
  surfaceLine: string;
  dark: boolean;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  nameUr: string;
  emoji: string;
  tagline: string;
  taglineUr: string;
  palette: ThemePalette;
  particles: ParticleConfig;
  ambient: AmbientKind;
  surprise: SurpriseKind;
  sealAnim: SealAnim;
  letterFont: LetterFont;
  music: MusicTrack;
  hasLoveMeter: boolean;
  defaultTo: string;
  defaultFrom: string;
  defaultLetter: string;
}

const love: ThemeConfig = {
  id: 'love',
  name: 'Love',
  nameUr: 'محبت',
  emoji: '❤️',
  tagline: 'For the one who makes everything softer.',
  taglineUr: 'اُس کے لیے جو سب کچھ نرم کر دیتا ہے۔',
  sealAnim: 'beat',
  letterFont: 'caveat',
  music: 'tender',
  hasLoveMeter: true,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#ffe7ee', '#ffd9c8'],
    bgSolid: '#ffe7ee',
    ink: '#4b2337',
    inkSoft: '#8d5b6f',
    accent: '#d94f74',
    accentSoft: '#ffc2d4',
    accentInk: '#ffffff',
    seal: '#d8486e',
    sealInk: '#fff5f7',
    envelope: '#fff1e6',
    envelopeFold: '#f7d2bf',
    envelopeFlap: '#ffe4d3',
    glow: '#ff8aa8',
    paper: '#fffaf4',
    paperInk: '#5a3443',
    surface: 'rgba(255, 250, 246, 0.72)',
    surfaceLine: 'rgba(120, 60, 85, 0.14)',
    dark: false,
  },
  particles: {
    shapes: ['heart', 'sparkle'],
    colors: ['#ff8fae', '#ffc2d4', '#ffffff', '#ff6f91', '#ffd7b8'],
    count: 30,
    speed: 26,
    sway: 24,
    size: [7, 18],
    direction: 'up',
    glow: true,
    burst: { count: 12, speed: 240, gravity: 90 },
  },
  ambient: 'love',
  surprise: 'love',
  defaultLetter:
    "My favourite person,\n\nSome feelings are too big for a text message, so I folded them into this little envelope instead.\n\nEvery ordinary day feels like a small celebration because you're in it. Thank you for your laugh, your patience, and the way you make the whole world softer.\n\nAlways yours.",
};

const birthday: ThemeConfig = {
  id: 'birthday',
  name: 'Birthday',
  nameUr: 'سالگرہ',
  emoji: '🎂',
  tagline: 'Cake, confetti, and one very loud hug.',
  taglineUr: 'کیک، کنفیٹی، اور ایک بہت زوردار گلے۔',
  sealAnim: 'wiggle',
  letterFont: 'dancing',
  music: 'playful',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#ffeaa9', '#ffc7dd'],
    bgSolid: '#ffe7a6',
    ink: '#4a2530',
    inkSoft: '#8a5b60',
    accent: '#f26b4d',
    accentSoft: '#ffd0a8',
    accentInk: '#ffffff',
    seal: '#f4a51c',
    sealInk: '#5a3300',
    envelope: '#fff2c2',
    envelopeFold: '#ffd27a',
    envelopeFlap: '#ffdf8c',
    glow: '#ffb02e',
    paper: '#fffaf0',
    paperInk: '#5a3b21',
    surface: 'rgba(255, 250, 242, 0.74)',
    surfaceLine: 'rgba(140, 80, 50, 0.14)',
    dark: false,
  },
  particles: {
    shapes: ['confetti', 'star', 'sparkle'],
    colors: ['#ff7a59', '#ffd166', '#ef476f', '#06d6a0', '#8ecae6', '#ffffff'],
    count: 36,
    speed: 22,
    sway: 30,
    size: [5, 13],
    direction: 'up',
    burst: { count: 22, speed: 320, gravity: 260 },
  },
  ambient: 'birthday',
  surprise: 'birthday',
  defaultLetter:
    'Happy birthday!\n\nAnother year of you being the loudest laugh in every room and the first person to show up for everyone else.\n\nI hope today is full of too much cake, terrible dancing, and people who adore you.\n\nBiggest hug.',
};

const eid: ThemeConfig = {
  id: 'eid',
  name: 'Eid',
  nameUr: 'عید',
  emoji: '🌙',
  tagline: 'A little Eidi, wrapped in gold.',
  taglineUr: 'سونے میں لپٹی تھوڑی سی عیدی۔',
  sealAnim: 'glow',
  letterFont: 'kalam',
  music: 'night',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#0d1734', '#33294a'],
    bgSolid: '#0d1734',
    ink: '#fff7e6',
    inkSoft: '#c9c0dd',
    accent: '#e8c476',
    accentSoft: '#5b4a6e',
    accentInk: '#2a1f10',
    seal: '#e3b95f',
    sealInk: '#33240c',
    envelope: '#23305c',
    envelopeFold: '#182347',
    envelopeFlap: '#2b3a6c',
    glow: '#ffd87f',
    paper: '#fff9ec',
    paperInk: '#463322',
    surface: 'rgba(30, 40, 76, 0.58)',
    surfaceLine: 'rgba(255, 226, 168, 0.22)',
    dark: true,
  },
  particles: {
    shapes: ['gold', 'star', 'sparkle'],
    colors: ['#ffe6a8', '#e8c476', '#ffffff', '#c9a44c'],
    count: 32,
    speed: 10,
    sway: 16,
    size: [3, 10],
    direction: 'float',
    glow: true,
    burst: { count: 16, speed: 220, gravity: 30 },
  },
  ambient: 'eid',
  surprise: 'eid',
  defaultLetter:
    'Eid Mubarak!\n\nThere is no Eid without your kitchen smelling like it does, and no joy that feels quite as complete without you in the room.\n\nThank you for every little thing you do before anyone even notices. I hope this year gives some of that kindness back to you.\n\nWith all my love.',
};

const sorry: ThemeConfig = {
  id: 'sorry',
  name: 'Sorry',
  nameUr: 'معافی',
  emoji: '🥺',
  tagline: 'A gentle apology, with the sun waiting behind it.',
  taglineUr: 'ایک نرم معافی، جس کے پیچھے دھوپ منتظر ہے۔',
  sealAnim: 'blink',
  letterFont: 'kalam',
  music: 'musicbox',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#b7c4d6', '#e2e8f0'],
    bgSolid: '#c3cfdf',
    ink: '#2f3c4d',
    inkSoft: '#66758a',
    accent: '#5c7da5',
    accentSoft: '#c4d2e3',
    accentInk: '#ffffff',
    seal: '#7e97b7',
    sealInk: '#f4f8ff',
    envelope: '#eef3f9',
    envelopeFold: '#c7d4e4',
    envelopeFlap: '#dbe5f1',
    glow: '#9db8d9',
    paper: '#fffdf8',
    paperInk: '#3d4655',
    surface: 'rgba(248, 251, 255, 0.7)',
    surfaceLine: 'rgba(60, 85, 115, 0.15)',
    dark: false,
  },
  particles: {
    shapes: ['rain', 'petal'],
    colors: ['#a9bdd6', '#c9d6e6', '#8fa6c2'],
    count: 28,
    speed: 330,
    sway: 8,
    size: [7, 15],
    direction: 'down',
    burst: { count: 9, speed: 150, gravity: 420 },
  },
  ambient: 'sorry',
  surprise: 'sorry',
  defaultLetter:
    "I've rewritten this letter four times because none of the words felt big enough.\n\nI was careless with something that matters to me: you. I'm sorry for the way it landed, not just for the moment itself.\n\nYou don't owe me an answer today. I just wanted you to know that I see it, I'm sorry, and I'd like to do better.",
};

const anniversary: ThemeConfig = {
  id: 'anniversary',
  name: 'Anniversary',
  nameUr: 'سالگرہِ شادی',
  emoji: '💍',
  tagline: 'Rose gold, two rings, one story.',
  taglineUr: 'روز گولڈ، دو انگوٹھیاں، ایک کہانی۔',
  sealAnim: 'shimmer',
  letterFont: 'dancing',
  music: 'tender',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#f9ddcc', '#e9b79e'],
    bgSolid: '#f4d3c0',
    ink: '#4a2c26',
    inkSoft: '#8f6254',
    accent: '#b97254',
    accentSoft: '#e8c4b1',
    accentInk: '#fffaf6',
    seal: '#c18463',
    sealInk: '#fff8f2',
    envelope: '#fbeadf',
    envelopeFold: '#e5c2ae',
    envelopeFlap: '#f5d9c8',
    glow: '#e6a888',
    paper: '#fff9f2',
    paperInk: '#5a3a30',
    surface: 'rgba(255, 249, 243, 0.72)',
    surfaceLine: 'rgba(130, 80, 60, 0.14)',
    dark: false,
  },
  particles: {
    shapes: ['gold', 'sparkle', 'heart'],
    colors: ['#e8b79c', '#c98c74', '#f6d9c2', '#ffe9b8'],
    count: 30,
    speed: 14,
    sway: 20,
    size: [3, 11],
    direction: 'float',
    glow: true,
    burst: { count: 14, speed: 210, gravity: 60 },
  },
  ambient: 'anniversary',
  surprise: 'anniversary',
  defaultLetter:
    'Happy anniversary.\n\nAnother year of shared tea, shared worries, and a shared life built one ordinary morning at a time.\n\nThank you for showing me what patience looks like when nobody is watching. I would choose this, and you, again.\n\nAlways.',
};

const thankyou: ThemeConfig = {
  id: 'thankyou',
  name: 'Thank You',
  nameUr: 'شکریہ',
  emoji: '🙏',
  tagline: 'For the kindness that did not go unnoticed.',
  taglineUr: 'اُس مہربانی کے لیے جو نظر انداز نہیں ہوئی۔',
  sealAnim: 'sway',
  letterFont: 'homemade',
  music: 'musicbox',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#ffe3b3', '#fff1d2'],
    bgSolid: '#ffe7bd',
    ink: '#4a3620',
    inkSoft: '#8f7350',
    accent: '#d89330',
    accentSoft: '#ffe2ae',
    accentInk: '#ffffff',
    seal: '#d79b3a',
    sealInk: '#4a3008',
    envelope: '#fff7e2',
    envelopeFold: '#ecd5a8',
    envelopeFlap: '#fbe9c6',
    glow: '#ffc766',
    paper: '#fffdf7',
    paperInk: '#5a4326',
    surface: 'rgba(255, 251, 242, 0.72)',
    surfaceLine: 'rgba(140, 100, 50, 0.14)',
    dark: false,
  },
  particles: {
    shapes: ['petal', 'flower', 'sparkle'],
    colors: ['#ffce7a', '#ffe6b3', '#f7a072', '#fff5d6', '#e9b949'],
    count: 30,
    speed: 18,
    sway: 26,
    size: [6, 14],
    direction: 'up',
    burst: { count: 12, speed: 200, gravity: 60 },
  },
  ambient: 'thankyou',
  surprise: 'thankyou',
  defaultLetter:
    'You probably think you did nothing special. That is the whole point of this letter.\n\nYou listened, you checked in, and you stayed, on a day when it would have been easier not to. I noticed all of it.\n\nThank you, really.',
};

const missyou: ThemeConfig = {
  id: 'missyou',
  name: 'Miss You',
  nameUr: 'یاد آرہے ہو',
  emoji: '🌙',
  tagline: 'Same moon, different windows.',
  taglineUr: 'وہی چاند، الگ کھڑکیاں۔',
  sealAnim: 'glow',
  letterFont: 'kalam',
  music: 'night',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#0b132b', '#26355f'],
    bgSolid: '#0b132b',
    ink: '#eef2ff',
    inkSoft: '#a9b6dd',
    accent: '#8fa9ff',
    accentSoft: '#2f3f6b',
    accentInk: '#101832',
    seal: '#93aaff',
    sealInk: '#0d142c',
    envelope: '#1e2b4f',
    envelopeFold: '#141e3a',
    envelopeFlap: '#26355c',
    glow: '#a8bdff',
    paper: '#fffbf2',
    paperInk: '#3d3a4a',
    surface: 'rgba(16, 24, 48, 0.55)',
    surfaceLine: 'rgba(160, 180, 255, 0.22)',
    dark: true,
  },
  particles: {
    shapes: ['star', 'gold', 'sparkle'],
    colors: ['#cdd9ff', '#8fa9ff', '#ffe7a8', '#ffffff'],
    count: 34,
    speed: 7,
    sway: 18,
    size: [2, 7],
    direction: 'float',
    glow: true,
    burst: { count: 12, speed: 190, gravity: 20 },
  },
  ambient: 'missyou',
  surprise: 'missyou',
  defaultLetter:
    'It is 2:04 in the morning and the city has gone quiet, so here I am writing to you.\n\nSome days I miss your voice more than I miss home. I keep finding little things I want to tell you first.\n\nThe distance is temporary. Us, not.\n\nGoodnight from my side of the moon.',
};

const congrats: ThemeConfig = {
  id: 'congrats',
  name: 'Congratulations',
  nameUr: 'مبارک ہو',
  emoji: '🎉',
  tagline: 'A gold-star, confetti-cannon sort of proud.',
  taglineUr: 'سنہری ستارے اور کنفیٹی والا فخر۔',
  sealAnim: 'shine',
  letterFont: 'caveat',
  music: 'playful',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#ffe69a', '#ffc45e'],
    bgSolid: '#ffdf85',
    ink: '#4a2e0f',
    inkSoft: '#8a6628',
    accent: '#d97f16',
    accentSoft: '#ffe1a3',
    accentInk: '#ffffff',
    seal: '#e09a22',
    sealInk: '#4a3008',
    envelope: '#fff6cf',
    envelopeFold: '#efd38b',
    envelopeFlap: '#ffe9ae',
    glow: '#ffd35c',
    paper: '#fffdf4',
    paperInk: '#584018',
    surface: 'rgba(255, 252, 240, 0.74)',
    surfaceLine: 'rgba(140, 100, 30, 0.15)',
    dark: false,
  },
  particles: {
    shapes: ['confetti', 'star', 'gold'],
    colors: ['#ffcf4d', '#ff9f1c', '#ffffff', '#ef476f', '#118ab2'],
    count: 34,
    speed: 20,
    sway: 28,
    size: [5, 12],
    direction: 'up',
    burst: { count: 24, speed: 320, gravity: 240 },
  },
  ambient: 'congrats',
  surprise: 'congrats',
  defaultLetter:
    'You passed! Honestly, nobody is surprised, but we are all extremely proud.\n\nMonths of 3am notes, tiny print, and a coffee ration that broke several health guidelines, and you still made it look easy.\n\nNow put the books down and celebrate properly.',
};

const getwell: ThemeConfig = {
  id: 'getwell',
  name: 'Get Well Soon',
  nameUr: 'جلدی صحت یاب ہوں',
  emoji: '🌼',
  tagline: 'Sunshine, soup, and a garden of get-well-soon.',
  taglineUr: 'دھوپ، سوپ، اور صحت کی دعاؤں کا باغ۔',
  sealAnim: 'sway',
  letterFont: 'caveat',
  music: 'musicbox',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#e3f2c6', '#fff2ba'],
    bgSolid: '#e9f4cd',
    ink: '#33452c',
    inkSoft: '#6c8058',
    accent: '#76a957',
    accentSoft: '#d6e9b8',
    accentInk: '#ffffff',
    seal: '#8bbb68',
    sealInk: '#23371a',
    envelope: '#f9ffe9',
    envelopeFold: '#d9e8b8',
    envelopeFlap: '#edf7d3',
    glow: '#b6dd8d',
    paper: '#fffdf5',
    paperInk: '#41522f',
    surface: 'rgba(253, 255, 246, 0.74)',
    surfaceLine: 'rgba(90, 120, 60, 0.15)',
    dark: false,
  },
  particles: {
    shapes: ['bubble', 'flower', 'sparkle'],
    colors: ['#cfe8b0', '#fff0a8', '#ffffff', '#a7d48c'],
    count: 28,
    speed: 14,
    sway: 22,
    size: [6, 16],
    direction: 'up',
    burst: { count: 10, speed: 180, gravity: -20 },
  },
  ambient: 'getwell',
  surprise: 'getwell',
  defaultLetter:
    'Sending you a small army of sunshine, flowers, and gentle days.\n\nRest properly, drink something warm, and let everyone fuss over you for once. The world can wait; you have always been more important than the to-do list.\n\nWe will come by with soup soon.',
};

/* ───────────────────────────── CHRISTMAS ───────────────────────────── */
const christmas: ThemeConfig = {
  id: 'christmas',
  name: 'Christmas',
  nameUr: 'کرسمس',
  emoji: '🎄',
  tagline: 'Pine, snow, and a little candlelight.',
  taglineUr: 'دیودار، برف، اور تھوڑی سی موم بتی۔',
  sealAnim: 'shimmer',
  letterFont: 'caveat',
  music: 'none',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#0c2a22', '#133a2c'],
    bgSolid: '#0c2a22',
    ink: '#fff6e4',
    inkSoft: '#bcae95',
    accent: '#e8c476',
    accentSoft: '#2f5344',
    accentInk: '#20260f',
    seal: '#d9b65f',
    sealInk: '#2a2408',
    envelope: '#1b4034',
    envelopeFold: '#123026',
    envelopeFlap: '#234b3d',
    glow: '#ffd98a',
    paper: '#fffaf0',
    paperInk: '#42382a',
    surface: 'rgba(18, 48, 38, 0.62)',
    surfaceLine: 'rgba(232, 196, 118, 0.24)',
    dark: true,
  },
  particles: {
    shapes: ['sparkle', 'gold', 'star'],
    colors: ['#ffffff', '#ffe9b8', '#e8c476', '#cfd8d0'],
    count: 34,
    speed: 30,
    sway: 22,
    size: [2.5, 7],
    direction: 'down',
    glow: true,
    burst: { count: 16, speed: 210, gravity: 70 },
  },
  ambient: 'christmas',
  surprise: 'christmas',
  defaultLetter:
    'Merry Christmas.\n\nAnother year of warm rooms, cold windows, and people who make the winter feel short.\n\nI hope your day smells of cinnamon and pine, and ends with someone you love falling asleep on the sofa beside you.\n\nWith all my heart.',
};

/* ───────────────────────────── RAMADAN ───────────────────────────── */
const ramadan: ThemeConfig = {
  id: 'ramadan',
  name: 'Ramadan',
  nameUr: 'رمضان',
  emoji: '🌙',
  tagline: 'Lanterns, prayers, and a quiet, generous month.',
  taglineUr: 'قندیلیں، دعائیں، اور ایک خاموش، سخی مہینہ۔',
  sealAnim: 'glow',
  letterFont: 'kalam',
  music: 'none',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#0b1230', '#241a44'],
    bgSolid: '#0b1230',
    ink: '#f6efdd',
    inkSoft: '#c4b8d8',
    accent: '#ecc878',
    accentSoft: '#4a3d6b',
    accentInk: '#2a1f10',
    seal: '#e6bd63',
    sealInk: '#33240c',
    envelope: '#202a56',
    envelopeFold: '#141b40',
    envelopeFlap: '#293562',
    glow: '#ffdc8f',
    paper: '#fff9ec',
    paperInk: '#463322',
    surface: 'rgba(24, 30, 66, 0.6)',
    surfaceLine: 'rgba(255, 226, 168, 0.24)',
    dark: true,
  },
  particles: {
    shapes: ['gold', 'star', 'sparkle'],
    colors: ['#ffe6a8', '#ecc878', '#ffffff', '#c9a44c'],
    count: 32,
    speed: 9,
    sway: 16,
    size: [2.5, 9],
    direction: 'float',
    glow: true,
    burst: { count: 14, speed: 200, gravity: 30 },
  },
  ambient: 'ramadan',
  surprise: 'ramadan',
  defaultLetter:
    'Ramadan Mubarak.\n\nMay this month be soft on your heart and generous with its quiet moments.\n\nI hope your prayers are answered in the way that is best for you, and that your iftar table is always full of the people you love.\n\nWith duaa for you.',
};

/* ───────────────────────────── SHAB-E-BARAT ───────────────────────────── */
const shabebarat: ThemeConfig = {
  id: 'shabebarat',
  name: 'Shab-e-Barat',
  nameUr: 'شبِ برات',
  emoji: '🕯️',
  tagline: 'A night of light, mercy, and whispered prayers.',
  taglineUr: 'روشنی، رحمت، اور دبی ہوئی دعاؤں کی رات۔',
  sealAnim: 'glow',
  letterFont: 'kalam',
  music: 'none',
  hasLoveMeter: false,
  defaultTo: '',
  defaultFrom: '',
  palette: {
    bg: ['#0a0f22', '#1c2347'],
    bgSolid: '#0a0f22',
    ink: '#eef2ff',
    inkSoft: '#aab4d6',
    accent: '#cfd9ff',
    accentSoft: '#2c3763',
    accentInk: '#101732',
    seal: '#cbd6ff',
    sealInk: '#101732',
    envelope: '#1d2748',
    envelopeFold: '#131a34',
    envelopeFlap: '#26315a',
    glow: '#dbe4ff',
    paper: '#fffbf2',
    paperInk: '#3a3a4a',
    surface: 'rgba(16, 22, 46, 0.58)',
    surfaceLine: 'rgba(190, 205, 255, 0.24)',
    dark: true,
  },
  particles: {
    shapes: ['star', 'gold', 'sparkle'],
    colors: ['#e3e9ff', '#cfd9ff', '#ffffff', '#ffe7a8'],
    count: 30,
    speed: 8,
    sway: 18,
    size: [2.2, 7],
    direction: 'float',
    glow: true,
    burst: { count: 12, speed: 190, gravity: 20 },
  },
  ambient: 'shabebarat',
  surprise: 'shabebarat',
  defaultLetter:
    'Shab-e-Barat Mubarak.\n\nOn a night this quiet, I found myself thinking of you and wishing you every good thing.\n\nMay the year ahead be gentler than the last, and may the prayers you never said out loud still find their way home.\n\nYou are in mine tonight.',
};

export const THEMES: Record<ThemeId, ThemeConfig> = {
  love,
  birthday,
  eid,
  sorry,
  anniversary,
  thankyou,
  missyou,
  congrats,
  getwell,
  christmas,
  ramadan,
  shabebarat,
};

export const THEME_LIST: ThemeConfig[] = [
  love,
  birthday,
  eid,
  sorry,
  anniversary,
  thankyou,
  missyou,
  congrats,
  getwell,
  christmas,
  ramadan,
  shabebarat,
];

export function getTheme(id: ThemeId | string | undefined): ThemeConfig {
  if (id && id in THEMES) return THEMES[id as ThemeId];
  return love;
}

/** theme-tinted page background, used inline so every theme can be unique */
export function themeBackground(theme: ThemeConfig): string {
  return `radial-gradient(120% 90% at 20% 0%, ${theme.palette.bg[0]} 0%, ${theme.palette.bg[1]} 100%)`;
}
