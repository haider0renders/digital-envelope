import type { Express, Request, RequestHandler, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { StorageAdapter } from '../shared/storage.js';
import type { ExperienceKind, ExperienceRecord } from '../shared/types.js';
import type {
  DecisionData,
  EidiData,
  QuizData,
  SantaData,
  ShayariData,
  ShukriyaData,
  WallMessage,
  WeddingData,
} from '../shared/experiences.js';
import { makeEnvelopeId, makeReplyId, makeSenderToken } from './lib/crypto.js';
import { cleanText } from './lib/validate.js';
import { drawDerangement, pairKey } from './lib/derange.js';
import { logger } from './lib/logs.js';

const HOUR = 3600_000;
const DAY = 24 * HOUR;

const createLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 24,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many experiences from this device. Please try again later.' },
});

const submitLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many submissions. Please wait a moment.' },
});

const voteLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many votes. Please slow down.' },
});

function noStoreFn(res: Response) {
  res.setHeader('Cache-Control', 'no-store');
}

const noStore: RequestHandler = (_req, res, next) => {
  noStoreFn(res);
  next();
};

function baseUrl(req: Request): string {
  const origin = req.get('origin');
  if (origin && /^https?:\/\//i.test(origin)) return origin.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

function bad(res: Response, message: string, status = 400) {
  return res.status(status).json({ error: message });
}

function firstIssue(err: z.ZodError): string {
  const issue = err.issues[0];
  if (!issue) return 'Please check the details and try again.';
  return `${issue.path.join('.') || 'field'}: ${issue.message}`;
}

function expiryFrom(raw: Record<string, unknown>, fallbackHours: number, maxHours = 720): number {
  const n = Number(raw.expiresInHours ?? fallbackHours);
  const hours = Number.isFinite(n) ? Math.min(maxHours, Math.max(1, Math.round(n))) : fallbackHours;
  return Date.now() + hours * HOUR;
}

function pathFor(kind: ExperienceKind, id: string): string {
  if (kind === 'santa') return `/x/santa/${id}`;
  if (kind === 'capsule') return `/x/capsule/${id}`;
  return `/x/${kind}/${id}`;
}

const mood = z.enum(['love', 'sad', 'eid', 'dosti']);
const weddingKind = z.enum(['nikah', 'mehndi', 'barat', 'walima']);

const ShayariSchema = z.object({
  text: z.string().min(3).max(1200),
  author: z.string().max(80).optional(),
  mood: mood.default('love'),
  to: z.string().max(40).optional(),
});

const EidiSchema = z.object({
  to: z.string().max(40).optional(),
  from: z.string().max(40).optional(),
  message: z.string().min(1).max(1000),
  mode: z.enum(['box', 'scratch']).default('box'),
});

const WeddingSchema = z.object({
  couple: z.string().min(1).max(80),
  message: z.string().max(1200).optional(),
  dressCode: z.string().max(160).optional(),
  events: z
    .array(
      z.object({
        kind: weddingKind,
        enabled: z.boolean().default(true),
        date: z.number(),
        venue: z.string().max(160).optional(),
        mapsUrl: z.string().url().max(500).or(z.literal('')).optional(),
        note: z.string().max(200).optional(),
      }),
    )
    .min(1)
    .max(4),
});

const ShukriyaSchema = z.object({
  recipient: z.string().min(1).max(40),
  from: z.string().max(40).optional(),
  revealAt: z.number(),
});

const SantaSchema = z.object({
  label: z.enum(['santa', 'qurrah']).default('santa'),
  budget: z.string().max(80).optional(),
  deadline: z.string().max(80).optional(),
  participants: z.array(z.string().min(1).max(40)).min(3).max(30),
  exclusions: z
    .array(z.tuple([z.number(), z.number()]))
    .max(200)
    .optional(),
});

const QuizSchema = z.object({
  creator: z.string().max(40).optional(),
  title: z.string().max(100).optional(),
  questions: z
    .array(
      z.object({
        prompt: z.string().min(2).max(300),
        options: z.array(z.string().min(1).max(160)).min(2).max(6),
        answer: z.number().int().min(0),
      }),
    )
    .min(5)
    .max(15),
});

const DecisionSchema = z.object({
  question: z.string().min(2).max(160),
  options: z
    .array(z.object({ label: z.string().min(1).max(60), emoji: z.string().max(8).optional() }))
    .min(2)
    .max(12),
});

function clean(value: unknown, max: number): string {
  return cleanText(value, max);
}

export function registerExperienceRoutes(app: Express, storage: StorageAdapter): void {
  async function save(
    kind: ExperienceKind,
    secret: string,
    data: unknown,
    expiresAt: number,
    unlockAt: number | null = null,
  ): Promise<ExperienceRecord> {
    const record: ExperienceRecord = {
      id: makeEnvelopeId(),
      kind,
      secret,
      data: JSON.stringify(data),
      createdAt: Date.now(),
      expiresAt,
      unlockAt,
      closedAt: null,
    };
    await storage.saveExperience(record);
    return record;
  }

  async function load(kind: ExperienceKind, id: string): Promise<ExperienceRecord | null> {
    const rec = await storage.getExperience(id);
    if (!rec || rec.kind !== kind) return null;
    if (rec.expiresAt <= Date.now()) {
      await storage.deleteExperience(id);
      return null;
    }
    return rec;
  }

  function parse<T>(rec: ExperienceRecord): T {
    try {
      return JSON.parse(rec.data) as T;
    } catch {
      return {} as T;
    }
  }

  // ---------------------------------------------------------------- create
  app.post('/api/x/:kind', createLimiter, async (req, res, next) => {
    try {
      const kind = req.params.kind as ExperienceKind;
      const body = (req.body ?? {}) as Record<string, unknown>;
      const base = baseUrl(req);
      const now = Date.now();

      if (kind === 'shayari') {
        const parsed = ShayariSchema.safeParse(body);
        if (!parsed.success) return bad(res, firstIssue(parsed.error));
        const data: ShayariData = {
          text: clean(parsed.data.text, 1200),
          author: clean(parsed.data.author, 80),
          mood: parsed.data.mood,
          to: clean(parsed.data.to, 40),
        };
        const rec = await save(kind, makeSenderToken(), data, expiryFrom(body, 7 * 24));
        return res
          .status(201)
          .json({ id: rec.id, url: `${base}${pathFor(kind, rec.id)}`, expiresAt: rec.expiresAt });
      }

      if (kind === 'eidi') {
        const parsed = EidiSchema.safeParse(body);
        if (!parsed.success) return bad(res, firstIssue(parsed.error));
        const data: EidiData = {
          to: clean(parsed.data.to, 40),
          from: clean(parsed.data.from, 40),
          message: clean(parsed.data.message, 1000),
          mode: parsed.data.mode,
        };
        const rec = await save(kind, makeSenderToken(), data, expiryFrom(body, 7 * 24));
        return res
          .status(201)
          .json({ id: rec.id, url: `${base}${pathFor(kind, rec.id)}`, expiresAt: rec.expiresAt });
      }

      if (kind === 'wedding') {
        const parsed = WeddingSchema.safeParse(body);
        if (!parsed.success) return bad(res, firstIssue(parsed.error));
        const events = parsed.data.events.map((e, i) => ({
          id: `e${i + 1}`,
          kind: e.kind,
          enabled: e.enabled,
          date: e.date,
          venue: clean(e.venue, 160),
          mapsUrl: clean(e.mapsUrl, 500),
          note: clean(e.note, 200),
        }));
        const data: WeddingData = {
          couple: clean(parsed.data.couple, 80),
          message: clean(parsed.data.message, 1200),
          dressCode: clean(parsed.data.dressCode, 160),
          events,
          rsvps: [],
        };
        const secret = makeSenderToken();
        const rec = await save(kind, secret, data, expiryFrom(body, 14 * 24, 24 * 30));
        return res.status(201).json({
          id: rec.id,
          url: `${base}${pathFor(kind, rec.id)}`,
          hostUrl: `${base}/x/wedding/${rec.id}/host?token=${secret}`,
          expiresAt: rec.expiresAt,
        });
      }

      if (kind === 'shukriya') {
        const parsed = ShukriyaSchema.safeParse(body);
        if (!parsed.success) return bad(res, firstIssue(parsed.error));
        if (parsed.data.revealAt < now + 10 * 60_000) {
          return bad(res, 'Pick a reveal time at least 10 minutes from now.');
        }
        if (parsed.data.revealAt > now + 365 * DAY) {
          return bad(res, 'The reveal date is too far away.');
        }
        const data: ShukriyaData = {
          recipient: clean(parsed.data.recipient, 40),
          from: clean(parsed.data.from, 40),
          revealAt: parsed.data.revealAt,
          messages: [],
        };
        const secret = makeSenderToken();
        const rec = await save(kind, secret, data, parsed.data.revealAt + 7 * DAY, parsed.data.revealAt);
        return res.status(201).json({
          id: rec.id,
          url: `${base}${pathFor(kind, rec.id)}`,
          hostUrl: `${base}/x/shukriya/${rec.id}/host?token=${secret}`,
          expiresAt: rec.expiresAt,
          revealAt: parsed.data.revealAt,
        });
      }

      if (kind === 'santa') {
        const parsed = SantaSchema.safeParse(body);
        if (!parsed.success) return bad(res, firstIssue(parsed.error));
        const names = parsed.data.participants.map((n, i) => {
          const name = clean(n, 40) || `Guest ${i + 1}`;
          return name;
        });
        const participants = names.map((name, i) => ({
          id: `p${i + 1}`,
          name,
          token: makeSenderToken(),
          exclude: [] as string[],
        }));
        const excluded = new Set<string>();
        for (const [a, b] of parsed.data.exclusions ?? []) {
          if (!Number.isInteger(a) || !Number.isInteger(b)) continue;
          if (a < 0 || b < 0 || a >= names.length || b >= names.length || a === b) continue;
          participants[a]!.exclude.push(`p${b + 1}`);
          participants[b]!.exclude.push(`p${a + 1}`);
          excluded.add(pairKey(a, b));
          excluded.add(pairKey(b, a));
        }
        const data: SantaData = {
          label: parsed.data.label,
          budget: clean(parsed.data.budget, 80),
          deadline: clean(parsed.data.deadline, 80),
          participants,
          assignments: {},
          drawn: false,
        };
        const secret = makeSenderToken();
        const rec = await save(kind, secret, data, expiryFrom(body, 14 * 24, 24 * 30));
        return res.status(201).json({
          id: rec.id,
          url: `${base}/x/santa/${rec.id}`,
          hostUrl: `${base}/x/santa/${rec.id}/host?token=${secret}`,
          expiresAt: rec.expiresAt,
        });
      }

      if (kind === 'quiz') {
        const parsed = QuizSchema.safeParse(body);
        if (!parsed.success) return bad(res, firstIssue(parsed.error));
        const questions = parsed.data.questions.map((q, i) => {
          if (q.answer >= q.options.length) {
            throw new Error('Every question needs a correct option.');
          }
          return {
            id: `q${i + 1}`,
            prompt: clean(q.prompt, 300),
            options: q.options.map((o) => clean(o, 160)),
            answer: q.answer,
          };
        });
        const data: QuizData = {
          creator: clean(parsed.data.creator, 40),
          title: clean(parsed.data.title, 100) || 'How well do you know me?',
          questions,
          participants: [],
        };
        const secret = makeSenderToken();
        const rec = await save(kind, secret, data, expiryFrom(body, 7 * 24, 24 * 30));
        return res.status(201).json({
          id: rec.id,
          url: `${base}${pathFor(kind, rec.id)}`,
          hostUrl: `${base}/x/quiz/${rec.id}/host?token=${secret}`,
          expiresAt: rec.expiresAt,
        });
      }

      if (kind === 'decision') {
        const parsed = DecisionSchema.safeParse(body);
        if (!parsed.success) return bad(res, firstIssue(parsed.error));
        const data: DecisionData = {
          question: clean(parsed.data.question, 160),
          options: parsed.data.options.map((o, i) => ({
            id: `o${i + 1}`,
            label: clean(o.label, 60),
            emoji: clean(o.emoji, 8),
          })),
          votes: [],
        };
        const secret = makeSenderToken();
        const rec = await save(kind, secret, data, expiryFrom(body, 6, 24 * 7));
        return res.status(201).json({
          id: rec.id,
          url: `${base}${pathFor(kind, rec.id)}`,
          hostUrl: `${base}/x/decision/${rec.id}/host?token=${secret}`,
          expiresAt: rec.expiresAt,
        });
      }

      return bad(res, 'Unknown experience.', 404);
    } catch (err) {
      if (err instanceof Error && /correct option/.test(err.message)) return bad(res, err.message);
      next(err);
    }
  });

  // ---------------------------------------------------------------- public read
  app.get('/api/x/:kind/:id', noStore, async (req, res, next) => {
    try {
      const kind = req.params.kind as ExperienceKind;
      const rec = await load(kind, req.params.id);
      if (!rec) return bad(res, 'This link has expired.', 404);

      if (rec.unlockAt && Date.now() < rec.unlockAt) {
        const data = parse<ShukriyaData>(rec);
        return res.status(403).json({
          status: 'locked',
          unlockAt: rec.unlockAt,
          recipient: data.recipient,
          from: data.from,
          count: data.messages?.length ?? 0,
        });
      }

      if (kind === 'wedding') {
        const data = parse<WeddingData>(rec);
        return res.json({
          id: rec.id,
          kind,
          createdAt: rec.createdAt,
          expiresAt: rec.expiresAt,
          data: { ...data, rsvps: [], rsvpCount: data.rsvps.length },
        });
      }

      if (kind === 'quiz') {
        const data = parse<QuizData>(rec);
        return res.json({
          id: rec.id,
          kind,
          createdAt: rec.createdAt,
          expiresAt: rec.expiresAt,
          data: {
            creator: data.creator,
            title: data.title,
            questions: data.questions.map(({ answer: _answer, ...q }) => q),
            participantCount: data.participants.length,
          },
        });
      }

      if (kind === 'santa') {
        const data = parse<SantaData>(rec);
        return res.json({
          id: rec.id,
          kind,
          createdAt: rec.createdAt,
          expiresAt: rec.expiresAt,
          data: {
            label: data.label,
            budget: data.budget,
            deadline: data.deadline,
            participantCount: data.participants.length,
            drawn: data.drawn,
          },
        });
      }

      if (kind === 'decision') {
        const data = parse<DecisionData>(rec);
        const counts: Record<string, number> = {};
        for (const o of data.options) counts[o.id] = 0;
        for (const v of data.votes) counts[v.optionId] = (counts[v.optionId] ?? 0) + 1;
        return res.json({
          id: rec.id,
          kind,
          createdAt: rec.createdAt,
          expiresAt: rec.expiresAt,
          closedAt: rec.closedAt,
          data: { question: data.question, options: data.options, counts, totalVotes: data.votes.length },
        });
      }

      return res.json({
        id: rec.id,
        kind,
        createdAt: rec.createdAt,
        expiresAt: rec.expiresAt,
        data: parse(rec),
      });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------- wedding rsvp
  app.post('/api/x/wedding/:id/rsvp', submitLimiter, async (req, res, next) => {
    try {
      const rec = await load('wedding', req.params.id);
      if (!rec) return bad(res, 'This invitation has expired.', 404);
      const schema = z.object({
        name: z.string().min(1).max(40),
        guests: z.number().int().min(1).max(20),
        message: z.string().max(300).optional(),
      });
      const parsed = schema.safeParse(req.body ?? {});
      if (!parsed.success) return bad(res, firstIssue(parsed.error));
      const data = parse<WeddingData>(rec);
      if (data.rsvps.length >= 500) return bad(res, 'This RSVP list is full.');
      data.rsvps.push({
        id: makeReplyId(),
        name: clean(parsed.data.name, 40),
        guests: parsed.data.guests,
        message: clean(parsed.data.message, 300),
        createdAt: Date.now(),
      });
      rec.data = JSON.stringify(data);
      await storage.updateExperience(rec);
      return res.status(201).json({ ok: true, count: data.rsvps.length });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/x/wedding/:id/host', noStore, async (req, res, next) => {
    try {
      const rec = await load('wedding', req.params.id);
      if (!rec) return bad(res, 'This invitation has expired.', 404);
      if (String(req.query.token || '') !== rec.secret) return bad(res, 'Wrong host link.', 403);
      return res.json({ id: rec.id, expiresAt: rec.expiresAt, data: parse<WeddingData>(rec) });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------- shukriya wall
  app.post('/api/x/shukriya/:id/messages', submitLimiter, async (req, res, next) => {
    try {
      const rec = await load('shukriya', req.params.id);
      if (!rec) return bad(res, 'This wall has expired.', 404);
      const data = parse<ShukriyaData>(rec);
      if (Date.now() >= data.revealAt) return bad(res, 'This wall is sealed until the reveal.');
      if (data.messages.length >= 300) return bad(res, 'This wall is full.');

      const schema = z.object({
        name: z.string().max(40).optional(),
        anonymous: z.boolean().optional(),
        message: z.string().min(1).max(500),
      });
      const parsed = schema.safeParse(req.body ?? {});
      if (!parsed.success) return bad(res, firstIssue(parsed.error));

      const msg: WallMessage = {
        id: makeReplyId(),
        name: clean(parsed.data.name, 40) || (parsed.data.anonymous ? '' : 'A friend'),
        anonymous: Boolean(parsed.data.anonymous),
        message: clean(parsed.data.message, 500),
        createdAt: Date.now(),
      };
      data.messages.push(msg);
      rec.data = JSON.stringify(data);
      await storage.updateExperience(rec);
      return res.status(201).json({ ok: true, count: data.messages.length });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/x/shukriya/:id/host', noStore, async (req, res, next) => {
    try {
      const rec = await load('shukriya', req.params.id);
      if (!rec) return bad(res, 'This wall has expired.', 404);
      if (String(req.query.token || '') !== rec.secret) return bad(res, 'Wrong host link.', 403);
      return res.json({ id: rec.id, expiresAt: rec.expiresAt, data: parse<ShukriyaData>(rec) });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/x/shukriya/:id/messages/:messageId', async (req, res, next) => {
    try {
      const rec = await load('shukriya', req.params.id);
      if (!rec) return bad(res, 'This wall has expired.', 404);
      if (String(req.query.token || '') !== rec.secret) return bad(res, 'Wrong host link.', 403);
      const data = parse<ShukriyaData>(rec);
      data.messages = data.messages.filter((m) => m.id !== req.params.messageId);
      rec.data = JSON.stringify(data);
      await storage.updateExperience(rec);
      return res.json({ ok: true, count: data.messages.length });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------- secret santa
  app.post('/api/x/santa/:id/draw', submitLimiter, async (req, res, next) => {
    try {
      const rec = await load('santa', req.params.id);
      if (!rec) return bad(res, 'This draw has expired.', 404);
      if (String(req.query.token || '') !== rec.secret) return bad(res, 'Wrong host link.', 403);
      const data = parse<SantaData>(rec);
      if (data.drawn) {
        return res.json({
          ok: true,
          alreadyDrawn: true,
          participants: data.participants.map(toParticipantLink(req)),
        });
      }

      const index = new Map(data.participants.map((p, i) => [p.id, i]));
      const excluded = new Set<string>();
      for (let a = 0; a < data.participants.length; a++) {
        for (const target of data.participants[a]!.exclude) {
          const b = index.get(target);
          if (b !== undefined) excluded.add(pairKey(a, b));
        }
      }

      const result = drawDerangement(data.participants.length, excluded);
      if (!result) return bad(res, 'These exclusions make a fair draw impossible. Loosen one pair.');
      data.assignments = {};
      data.participants.forEach((p, i) => {
        data.assignments[p.id] = data.participants[result[i]!]!.id;
      });
      data.drawn = true;
      rec.data = JSON.stringify(data);
      await storage.updateExperience(rec);
      logger.info('santa drawn', { id: rec.id, participants: data.participants.length });
      return res.json({ ok: true, participants: data.participants.map(toParticipantLink(req)) });
    } catch (err) {
      next(err);
    }
  });

  function toParticipantLink(req: Request) {
    return (p: { id: string; name: string; token: string }) => ({
      id: p.id,
      name: p.name,
      url: `${baseUrl(req)}/x/santa/${req.params.id}/p/${p.token}`,
    });
  }

  app.get('/api/x/santa/:id/host', noStore, async (req, res, next) => {
    try {
      const rec = await load('santa', req.params.id);
      if (!rec) return bad(res, 'This draw has expired.', 404);
      if (String(req.query.token || '') !== rec.secret) return bad(res, 'Wrong host link.', 403);
      const data = parse<SantaData>(rec);
      return res.json({
        id: rec.id,
        expiresAt: rec.expiresAt,
        data: {
          label: data.label,
          budget: data.budget,
          deadline: data.deadline,
          drawn: data.drawn,
          participants: data.participants.map(toParticipantLink(req)),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/x/santa/:id/p/:token', noStore, async (req, res, next) => {
    try {
      const rec = await load('santa', req.params.id);
      if (!rec) return bad(res, 'This draw has expired.', 404);
      const data = parse<SantaData>(rec);
      const participant = data.participants.find((p) => p.token === req.params.token);
      if (!participant) return bad(res, 'This private link is not valid.', 404);
      if (!data.drawn) return res.json({ status: 'waiting', name: participant.name });
      const matchId = data.assignments[participant.id];
      const match = data.participants.find((p) => p.id === matchId);
      if (!match) return bad(res, 'This draw is incomplete.', 409);
      return res.json({
        status: 'ok',
        name: participant.name,
        match: match.name,
        label: data.label,
        budget: data.budget,
        deadline: data.deadline,
      });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------- quiz
  app.post('/api/x/quiz/:id/answer', submitLimiter, async (req, res, next) => {
    try {
      const rec = await load('quiz', req.params.id);
      if (!rec) return bad(res, 'This quiz has expired.', 404);
      const data = parse<QuizData>(rec);
      if (data.participants.length >= 100) return bad(res, 'This quiz is full (100 players).');

      const schema = z.object({
        name: z.string().min(1).max(40),
        answers: z.array(z.number().int()).min(1),
      });
      const parsed = schema.safeParse(req.body ?? {});
      if (!parsed.success) return bad(res, firstIssue(parsed.error));
      if (parsed.data.answers.length !== data.questions.length) {
        return bad(res, 'Please answer every question.');
      }

      let score = 0;
      data.questions.forEach((q, i) => {
        if (parsed.data.answers[i] === q.answer) score++;
      });
      data.participants.push({
        id: makeReplyId(),
        name: clean(parsed.data.name, 40),
        score,
        total: data.questions.length,
        createdAt: Date.now(),
      });
      rec.data = JSON.stringify(data);
      await storage.updateExperience(rec);

      const leaderboard = [...data.participants]
        .sort((a, b) => b.score - a.score || a.createdAt - b.createdAt)
        .slice(0, 50)
        .map((p) => ({ name: p.name, score: p.score, total: p.total }));

      return res.status(201).json({
        score,
        total: data.questions.length,
        leaderboard,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/x/quiz/:id/leaderboard', noStore, async (req, res, next) => {
    try {
      const rec = await load('quiz', req.params.id);
      if (!rec) return bad(res, 'This quiz has expired.', 404);
      const data = parse<QuizData>(rec);
      const leaderboard = [...data.participants]
        .sort((a, b) => b.score - a.score || a.createdAt - b.createdAt)
        .slice(0, 50)
        .map((p) => ({ name: p.name, score: p.score, total: p.total }));
      return res.json({ leaderboard, count: data.participants.length });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/x/quiz/:id/host', noStore, async (req, res, next) => {
    try {
      const rec = await load('quiz', req.params.id);
      if (!rec) return bad(res, 'This quiz has expired.', 404);
      if (String(req.query.token || '') !== rec.secret) return bad(res, 'Wrong host link.', 403);
      return res.json({ id: rec.id, expiresAt: rec.expiresAt, data: parse<QuizData>(rec) });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------- decision maker
  app.post('/api/x/decision/:id/vote', voteLimiter, async (req, res, next) => {
    try {
      const rec = await load('decision', req.params.id);
      if (!rec) return bad(res, 'This poll has expired.', 404);
      if (rec.closedAt) return bad(res, 'This poll is closed.', 409);
      const schema = z.object({
        device: z.string().min(6).max(64),
        optionId: z.string().min(1).max(16),
      });
      const parsed = schema.safeParse(req.body ?? {});
      if (!parsed.success) return bad(res, firstIssue(parsed.error));
      const data = parse<DecisionData>(rec);
      if (!data.options.some((o) => o.id === parsed.data.optionId)) {
        return bad(res, 'That option no longer exists.');
      }
      data.votes = data.votes.filter((v) => v.device !== parsed.data.device);
      data.votes.push({
        device: parsed.data.device,
        optionId: parsed.data.optionId,
        createdAt: Date.now(),
      });
      rec.data = JSON.stringify(data);
      await storage.updateExperience(rec);
      return res.status(201).json({ ok: true, totalVotes: data.votes.length });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/x/decision/:id/close', async (req, res, next) => {
    try {
      const rec = await load('decision', req.params.id);
      if (!rec) return bad(res, 'This poll has expired.', 404);
      if (String(req.query.token || '') !== rec.secret) return bad(res, 'Wrong host link.', 403);
      rec.closedAt = Date.now();
      await storage.updateExperience(rec);
      return res.json({ ok: true, closedAt: rec.closedAt });
    } catch (err) {
      next(err);
    }
  });
}
