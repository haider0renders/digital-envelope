// Shared tile data for the /x hub and the home strip. Keeping it out of the
// page module means Home can list experiences without eagerly importing any
// experience code.
export interface HubTile {
  to: string;
  emoji: string;
  en: string;
  ur: string;
  subEn: string;
  subUr: string;
  bg: string;
  ink: string;
}

export const HUB_TILES: HubTile[] = [
  {
    to: '/x/shayari',
    emoji: '📜',
    en: 'Shayari Reveal',
    ur: 'شاعری کا انکشاف',
    subEn: 'Lines that unfold one at a time.',
    subUr: 'سطریں جو ایک ایک کر کے کھلیں۔',
    bg: 'linear-gradient(150deg,#ffe7ee,#ffc9dd)',
    ink: '#4b2337',
  },
  {
    to: '/x/eidi',
    emoji: '🎁',
    en: 'Eidi Box',
    ur: 'عیدی کا ڈبہ',
    subEn: 'A gift box or a scratch card.',
    subUr: 'تحفہ ڈبہ یا اسکریچ کارڈ۔',
    bg: 'linear-gradient(150deg,#3a2a12,#7a5320)',
    ink: '#ffe9b8',
  },
  {
    to: '/x/wedding',
    emoji: '💍',
    en: 'Wedding Invitation',
    ur: 'شادی کا دعوت نامہ',
    subEn: 'Events, maps, and a private RSVP list.',
    subUr: 'تقریبات، نقشے، اور نجی آر ایس وی پی فہرست۔',
    bg: 'linear-gradient(150deg,#fbeadf,#e9b79e)',
    ink: '#4a2c26',
  },
  {
    to: '/x/shukriya',
    emoji: '💐',
    en: 'Shukriya Wall',
    ur: 'شکریہ کی دیوار',
    subEn: 'Everyone writes. It opens together.',
    subUr: 'سب لکھتے ہیں۔ سب کچھ ایک ساتھ کھلتا ہے۔',
    bg: 'linear-gradient(150deg,#fff1e4,#ffd9c9)',
    ink: '#5a2a24',
  },
  {
    to: '/x/santa',
    emoji: '🎅',
    en: 'Secret Santa',
    ur: 'خفیہ سانتا',
    subEn: 'A fair draw, private links only.',
    subUr: 'منصفانہ قرعہ، صرف نجی لنک۔',
    bg: 'linear-gradient(150deg,#ffd9d2,#ffb8ac)',
    ink: '#5a1f18',
  },
  {
    to: '/x/toys',
    emoji: '🧸',
    en: 'Mini Toys',
    ur: 'چھوٹے کھلونے',
    subEn: 'Chai counter, countdown, wheel, dil meter.',
    subUr: 'چائے کاؤنٹر، گنتی، چکر، دل کا میٹر۔',
    bg: 'linear-gradient(150deg,#efe8ff,#d7c9ff)',
    ink: '#3f2d5c',
  },
  {
    to: '/x/chat',
    emoji: '💬',
    en: 'Chat Recap',
    ur: 'چیٹ ریکاپ',
    subEn: 'Turn a WhatsApp export into a shareable card.',
    subUr: 'واٹس ایپ ایکسپورٹ کو شیئر ہونے والے کارڈ میں بدلیں۔',
    bg: 'linear-gradient(150deg,#d9f5ea,#a9e5cd)',
    ink: '#1e5a43',
  },
  {
    to: '/x/capsule',
    emoji: '🕰️',
    en: 'Time Capsule',
    ur: 'ٹائم کیپسول',
    subEn: 'Sealed for up to a year. Server enforced.',
    subUr: 'ایک سال تک بند۔ سرور نافذ کرتا ہے۔',
    bg: 'linear-gradient(150deg,#dfe6f5,#b9c6e2)',
    ink: '#2c3550',
  },
  {
    to: '/x/quiz',
    emoji: '🧠',
    en: 'Friendship Quiz',
    ur: 'دوستی کوئز',
    subEn: 'Five to fifteen questions, live leaderboard.',
    subUr: 'پانچ سے پندرہ سوالات، لائیو لیڈر بورڈ۔',
    bg: 'linear-gradient(150deg,#ebe0ff,#c9b0ff)',
    ink: '#3b1e66',
  },
  {
    to: '/x/decision',
    emoji: '🎯',
    en: 'Decision Maker',
    ur: 'فیصلہ ساز',
    subEn: 'Swipe to vote. Ties get a spindle.',
    subUr: 'ووٹ کے لیے سوائپ کریں۔ ٹائی پر پہیہ۔',
    bg: 'linear-gradient(150deg,#dcecff,#aacdf5)',
    ink: '#1d3c60',
  },
];
