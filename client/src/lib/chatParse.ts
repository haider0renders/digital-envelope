// Pure chat-export parsing and statistics.
//
// Kept free of worker/browser globals so it can run inside the Web Worker and
// also be unit-tested directly in Node. Nothing here ever touches the network:
// the export never leaves the device.

export interface ChatParticipant {
  name: string;
  messages: number;
  words: number;
  media: number;
  emoji: number;
  night: number;
  medianReplyMs: number | null;
}

export interface ChatStats {
  totalMessages: number;
  participants: ChatParticipant[];
  start: number;
  end: number;
  activeDays: number;
  avgPerDay: number;
  longestStreak: number;
  busiestDay: { date: string; count: number } | null;
  busiestHour: { hour: number; count: number } | null;
  topEmojis: { emoji: string; count: number }[];
  topWords: { word: string; count: number }[];
  mediaCount: number;
  longestGap: { ms: number; from: string } | null;
  totalWords: number;
  dateOrder: 'DMY' | 'MDY';
}

export interface RecapRequest {
  text: string;
  anonymize: boolean;
}

export interface RecapResponse {
  ok: boolean;
  error?: 'empty' | 'unparsed' | 'failed';
  stats?: ChatStats;
}

const DAY = 86_400_000;

const STOPWORDS = new Set(
  `the a an and or but if then than that this these those i you he she it we they me him her us them my your his its our their is are was were be been being am do does did doing have has had having not no yes so just very really too also about from with for to of in on at by as up down out over under again once here there when where why how what which who whom will would can could should shall may might must okay ok haha hahaha lol hmm hain hai ka ki ke ko se mein main hum tum aap aapki aapka tumhara meri mera mujhe kya kyun kahan kab aur ya phir bhi nahi han haan kar karo kiya kia raha rahi rahe tha thi the wala wali walay bhi ab to kal aaj par pe ne na kuch bohot bohat sab sabko usko isko mera tera teri`.split(
    /\s+/,
  ),
);

// Real exports wrap these in invisible bidi marks and capitalise them, and the
// Android form is "Media omitted" while iOS writes "<Media omitted>".
const MEDIA_RE =
  /[\u200e\u200f]*<?\s*(?:media|image|video|audio|sticker|gif|document|contact card|video note|animation)\s+omitted\s*>?|(?:^|\s)null(?:\s|$)/i;

// [12/03/2024, 21:04] Ayesha: ...
// 12/03/2024, 9:04 pm - Ayesha: ...
export const HEADER_RE =
  /^(?:\[)?(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})[,]?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?(?:\])?\s*[-\u2013]?\s*([\s\S]*)$/i;

// `\p{Extended_Pictographic}` matches ❤ on its own, dropping the U+FE0F
// variation selector, which would render a plain text glyph on the share card.
// Segmenting by grapheme keeps ❤️, 👍🏽 and 👨‍👩‍👧 whole.
const EMOJI_SINGLE = /\p{Extended_Pictographic}/u;
const EMOJI_FALLBACK = /\p{Extended_Pictographic}\uFE0F?/gu;

function extractEmojis(text: string): string[] {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
    const found: string[] = [];
    for (const { segment } of segmenter.segment(text)) {
      if (EMOJI_SINGLE.test(segment)) found.push(segment);
    }
    return found;
  }
  return text.match(EMOJI_FALLBACK) ?? [];
}

export interface ParsedMessage {
  ts: number;
  name: string;
  body: string;
}

function normSpace(value: string) {
  return value.replace(/[\u202f\u00a0]/g, ' ');
}

/**
 * Splits an export into messages. Handles the Android bracketless form, the iOS
 * bracketed form, 24h and 12h clocks, and day-first vs month-first dates.
 * System lines (no `Name:`) are dropped; continuation lines are appended.
 */
export function parseChat(raw: string): { messages: ParsedMessage[]; dateOrder: 'DMY' | 'MDY' } {
  const lines = normSpace(raw).replace(/\r\n?/g, '\n').split('\n');
  const provisional: {
    d: number;
    m: number;
    y: number;
    h: number;
    min: number;
    name: string;
    body: string;
  }[] = [];
  let current: (typeof provisional)[number] | null = null;

  for (const line of lines) {
    const m = HEADER_RE.exec(line);
    if (!m) {
      if (current) current.body += `\n${line}`;
      continue;
    }
    const rest = m[8] ?? '';
    const named = /^([^:\n]{1,60}):\s?([\s\S]*)$/.exec(rest);
    if (!named) {
      current = null; // system message
      continue;
    }
    let h = Number(m[4]);
    const ampm = (m[7] || '').replace(/\./g, '').toLowerCase();
    if (ampm === 'pm' && h < 12) h += 12;
    if (ampm === 'am' && h === 12) h = 0;
    const y = m[3]!.length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    current = {
      d: Number(m[1]),
      m: Number(m[2]),
      y,
      h,
      min: Number(m[5]),
      name: named[1]!.trim(),
      body: named[2]!,
    };
    provisional.push(current);
  }

  // A value above 12 in the first slot can only be a day, and vice versa.
  const dateOrder: 'DMY' | 'MDY' = provisional.some((p) => p.d > 12)
    ? 'DMY'
    : provisional.some((p) => p.m > 12)
      ? 'MDY'
      : 'DMY';

  const messages: ParsedMessage[] = [];
  for (const p of provisional) {
    if (!p.name || p.name.length > 40) continue;
    const day = dateOrder === 'DMY' ? p.d : p.m;
    const month = dateOrder === 'DMY' ? p.m : p.d;
    if (day < 1 || day > 31 || month < 1 || month > 12) continue;
    const ts = new Date(p.y, month - 1, day, p.h, p.min).getTime();
    if (!Number.isFinite(ts)) continue;
    messages.push({ ts, name: p.name, body: p.body.trim() });
  }
  messages.sort((a, b) => a.ts - b.ts);
  return { messages, dateOrder };
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

function dayKey(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function computeStats(messages: ParsedMessage[], dateOrder: 'DMY' | 'MDY'): ChatStats {
  const perName = new Map<string, ChatParticipant>();
  const days = new Map<string, number>();
  const hours = new Array<number>(24).fill(0);
  const emojiCount = new Map<string, number>();
  const wordCount = new Map<string, number>();
  const replyGaps = new Map<string, number[]>();
  let mediaCount = 0;
  let totalWords = 0;
  let longestGap: ChatStats['longestGap'] = null;
  let prev: ParsedMessage | null = null;
  let prevName = '';

  for (const msg of messages) {
    const entry =
      perName.get(msg.name) ??
      ({
        name: msg.name,
        messages: 0,
        words: 0,
        media: 0,
        emoji: 0,
        night: 0,
        medianReplyMs: null,
      } as ChatParticipant);
    entry.messages += 1;

    const hour = new Date(msg.ts).getHours();
    hours[hour] += 1;
    const key = dayKey(msg.ts);
    days.set(key, (days.get(key) ?? 0) + 1);
    if (hour >= 23 || hour < 5) entry.night += 1;

    if (MEDIA_RE.test(msg.body)) {
      entry.media += 1;
      mediaCount += 1;
    } else {
      const words = msg.body.split(/\s+/).filter(Boolean);
      entry.words += words.length;
      totalWords += words.length;
      for (const w of words) {
        const clean = w
          .toLowerCase()
          .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
          .replace(/[^\p{L}\p{N}'\u0600-\u06FF]/gu, '');
        if (clean.length < 3 || STOPWORDS.has(clean) || /^\d+$/.test(clean)) continue;
        wordCount.set(clean, (wordCount.get(clean) ?? 0) + 1);
      }
    }

    for (const e of extractEmojis(msg.body)) {
      emojiCount.set(e, (emojiCount.get(e) ?? 0) + 1);
      entry.emoji += 1;
    }

    // reply speed: a new sender replying to the previous sender
    if (prev && msg.name !== prevName) {
      const gap = msg.ts - prev.ts;
      if (gap > 1000 && gap < 6 * 3600_000) {
        const list = replyGaps.get(msg.name) ?? [];
        list.push(gap);
        replyGaps.set(msg.name, list);
      }
    }
    if (prev) {
      const gap = msg.ts - prev.ts;
      if (gap > 0 && (!longestGap || gap > longestGap.ms)) {
        longestGap = { ms: gap, from: prev.name };
      }
    }

    perName.set(msg.name, entry);
    prev = msg;
    prevName = msg.name;
  }

  for (const [name, gaps] of replyGaps) {
    const entry = perName.get(name);
    if (entry) entry.medianReplyMs = median(gaps);
  }

  const participants = [...perName.values()].sort((a, b) => b.messages - a.messages).slice(0, 12);

  // longest consecutive-day streak
  const sortedDays = [...days.keys()].sort();
  let streak = 0;
  let best = 0;
  let lastTs = 0;
  for (const key of sortedDays) {
    const ts = new Date(`${key}T00:00:00`).getTime();
    if (lastTs && ts - lastTs === DAY) streak += 1;
    else streak = 1;
    best = Math.max(best, streak);
    lastTs = ts;
  }

  let busiestDay: ChatStats['busiestDay'] = null;
  for (const [date, count] of days) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { date, count };
  }
  let busiestHour: ChatStats['busiestHour'] = null;
  hours.forEach((count, hour) => {
    if (!busiestHour || count > busiestHour.count) busiestHour = { hour, count };
  });

  const names = new Set([...perName.keys()].map((n) => n.toLowerCase()));
  const topWords = [...wordCount.entries()]
    .filter(([w]) => !names.has(w))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  const start = messages[0]?.ts ?? Date.now();
  const end = messages[messages.length - 1]?.ts ?? Date.now();
  const activeDays = Math.max(1, Math.round((end - start) / DAY) + 1);

  return {
    totalMessages: messages.length,
    participants,
    start,
    end,
    activeDays,
    avgPerDay: Math.round((messages.length / activeDays) * 10) / 10,
    longestStreak: best,
    busiestDay,
    busiestHour,
    topEmojis: [...emojiCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([emoji, count]) => ({ emoji, count })),
    topWords,
    mediaCount,
    longestGap,
    totalWords,
    dateOrder,
  };
}

/** One-shot helper used by the worker and by tests. */
export function summarizeChat(text: string): RecapResponse {
  if (!text || text.length < 20) return { ok: false, error: 'empty' };
  try {
    const { messages, dateOrder } = parseChat(text);
    if (messages.length < 5) return { ok: false, error: 'unparsed' };
    return { ok: true, stats: computeStats(messages, dateOrder) };
  } catch {
    return { ok: false, error: 'failed' };
  }
}
