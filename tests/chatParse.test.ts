import { describe, expect, it } from 'vitest';
import { parseChat, computeStats, summarizeChat } from '../client/src/lib/chatParse';

const SAMPLE = `12/03/2024, 21:04 - Ayesha: yaar suno
12/03/2024, 21:05 - Hamza: bolo
12/03/2024, 21:05 - Ayesha: chai peene chalein? ☕
12/03/2024, 21:06 - Hamza: <Media omitted>
12/03/2024, 21:07 - Ayesha: haan abhi
12/03/2024, 21:08 - Hamza: theek hai 10 minute
13/03/2024, 01:12 - Ayesha: ghar pohnch gaye?
13/03/2024, 01:14 - Hamza: pohnch gaya, shukriya ❤️
14/03/2024, 18:20 - Hamza: kal ka plan?
14/03/2024, 18:26 - Ayesha: tum batao`;

describe('parseChat', () => {
  it('reads the Android export shape', () => {
    const { messages, dateOrder } = parseChat(SAMPLE);
    expect(messages.length).toBe(10);
    expect(dateOrder).toBe('DMY');
    expect(messages[0]!.name).toBe('Ayesha');
    expect(messages[0]!.body).toBe('yaar suno');
  });

  it('keeps continuation lines on the previous message', () => {
    const chat = `12/03/2024, 21:04 - Ayesha: line one
line two
12/03/2024, 21:05 - Hamza: reply`;
    const { messages } = parseChat(chat);
    expect(messages.length).toBe(2);
    expect(messages[0]!.body).toBe('line one\nline two');
  });

  it('drops system lines without a sender', () => {
    const chat = `12/03/2024, 21:04 - Messages and calls are end-to-end encrypted.
12/03/2024, 21:05 - Ayesha: hello there
12/03/2024, 21:06 - Hamza: hi`;
    const { messages } = parseChat(chat);
    expect(messages.length).toBe(2);
    expect(messages.map((m) => m.name)).toEqual(['Ayesha', 'Hamza']);
  });

  it('reads the iOS bracketed 12-hour shape', () => {
    const chat = `[3/12/24, 9:04:11 PM] Ayesha: first
[3/12/24, 9:05:00 PM] Hamza: second
[3/13/24, 10:00:00 AM] Ayesha: third`;
    const { messages, dateOrder } = parseChat(chat);
    expect(messages.length).toBe(3);
    expect(dateOrder).toBe('MDY');
    expect(new Date(messages[0]!.ts).getFullYear()).toBe(2024);
    expect(new Date(messages[0]!.ts).getHours()).toBe(21);
  });

  it('sorts messages chronologically', () => {
    const chat = `12/03/2024, 21:05 - Ayesha: later
12/03/2024, 21:04 - Hamza: earlier
12/03/2024, 21:06 - Ayesha: latest`;
    const { messages } = parseChat(chat);
    expect(messages.map((m) => m.body)).toEqual(['earlier', 'later', 'latest']);
  });

  it('reads 24-hour times', () => {
    const chat = `01/04/2024, 23:55 - A: night
01/04/2024, 00:05 - B: after midnight`;
    const { messages } = parseChat(chat);
    // Sorted by time, so the 00:05 message comes first on this date.
    expect(new Date(messages[0]!.ts).getHours()).toBe(0);
    expect(new Date(messages[1]!.ts).getHours()).toBe(23);
  });
});

describe('computeStats', () => {
  const { messages, dateOrder } = parseChat(SAMPLE);
  const stats = computeStats(messages, dateOrder);

  it('counts messages, media and emoji', () => {
    expect(stats.totalMessages).toBe(10);
    expect(stats.mediaCount).toBe(1);
    expect(stats.topEmojis.map((e) => e.emoji)).toEqual(expect.arrayContaining(['☕', '❤️']));
    expect(stats.totalWords).toBeGreaterThan(10);
  });

  it('ranks participants by message count', () => {
    const [first, second] = stats.participants;
    expect(stats.participants.length).toBe(2);
    expect(first!.name).toBe('Ayesha');
    expect(first!.messages).toBe(5);
    expect(second!.name).toBe('Hamza');
  });

  it('derives a date range and active days', () => {
    expect(stats.activeDays).toBeGreaterThanOrEqual(3);
    expect(stats.busiestDay).not.toBeNull();
    expect(stats.busiestHour).not.toBeNull();
    expect(stats.avgPerDay).toBeGreaterThan(0);
  });

  it('finds the longest silence', () => {
    expect(stats.longestGap).not.toBeNull();
    expect(stats.longestGap!.ms).toBeGreaterThan(3600_000);
  });

  it('reports a median reply time for both sides', () => {
    for (const p of stats.participants) {
      expect(p.medianReplyMs === null || p.medianReplyMs > 0).toBe(true);
    }
  });

  it('handles an empty conversation without throwing', () => {
    const empty = computeStats([], 'DMY');
    expect(empty.totalMessages).toBe(0);
    expect(empty.participants).toEqual([]);
    expect(empty.activeDays).toBe(1);
  });
});

describe('summarizeChat', () => {
  it('accepts a real-looking export', () => {
    const result = summarizeChat(SAMPLE);
    expect(result.ok).toBe(true);
    expect(result.stats!.totalMessages).toBe(10);
  });

  it('rejects empty input', () => {
    expect(summarizeChat('')).toEqual({ ok: false, error: 'empty' });
    expect(summarizeChat('too short')).toMatchObject({ ok: false, error: 'empty' });
  });

  it('rejects text that is not a chat export', () => {
    const notAChat = 'This is just a paragraph of text with no timestamps at all. '.repeat(3);
    expect(summarizeChat(notAChat)).toMatchObject({ ok: false, error: 'unparsed' });
  });
});
