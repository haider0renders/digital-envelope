import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import compression from 'compression';
import { rateLimit } from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import type { EnvelopeAccess, EnvelopeRecord, PublicEnvelope, Reply } from '../shared/types';
import { LIMITS } from '../shared/types';
import { openDatabase } from './db';
import { LocalStorageAdapter } from './storage/LocalStorageAdapter';
import { hashPassword, makeEnvelopeId, makeReplyId, makeSenderToken, verifyPassword } from './lib/crypto';
import { cleanText, parseCreatePayload, isValidEnvelopeId, isValidSenderToken } from './lib/validate';
import { sniffAudio, sniffImage } from './lib/mime';
import { ensureSamples } from './seed';
import { ensureExperienceSamples, listExperienceSamples } from './seedExperiences';
import { env } from './config';
import { logger } from './lib/logs';
import { checkDisk, invalidateDiskCache, readAudioDurationMs } from './lib/media';
import { registerExperienceRoutes } from './experiences';
import { computeCapsuleWindow } from './lib/capsule';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = env.PORT;
const DATA_DIR = env.DATA_DIR || path.join(ROOT, 'server', 'data');
const UPLOAD_DIR = env.UPLOAD_DIR || path.join(ROOT, 'uploads');
const DB_PATH = env.DB_PATH || path.join(DATA_DIR, 'envelopes.db');
const IS_PROD = env.NODE_ENV === 'production';

const db = openDatabase(DB_PATH);
const storage = new LocalStorageAdapter(db, UPLOAD_DIR);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
app.use(compression());

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=()');
  next();
});

// Structured request log (one line per request).
app.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    logger.info('request', {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      ms: Date.now() - started,
    });
  });
  next();
});

app.use(express.json({ limit: '256kb' }));

const createLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many envelopes from this device. Please try again later.' },
});
const unlockLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes.' },
});
const replyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many replies. Please try again later.' },
});

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function publicEnvelope(e: EnvelopeRecord): PublicEnvelope {
  return {
    id: e.id,
    theme: e.theme,
    to: e.to,
    from: e.from,
    openMethod: e.openMethod,
    taps: e.taps,
    letter: e.letter,
    letterFont: e.letterFont,
    loveMeter: e.loveMeter,
    photos: e.photos,
    music: e.music,
    expiresAt: e.expiresAt,
    unlockAt: e.unlockAt,
    hasPassword: Boolean(e.passwordHash),
    createdAt: e.createdAt,
    voice: e.voice,
    kind: e.kind,
  };
}

function teaserOf(e: EnvelopeRecord) {
  return {
    id: e.id,
    theme: e.theme,
    to: e.to,
    from: e.from,
    openMethod: e.openMethod,
    expiresAt: e.expiresAt,
    unlockAt: e.unlockAt,
    hasPassword: Boolean(e.passwordHash),
    createdAt: e.createdAt,
    voice: e.voice ? { hasVoice: true } : null,
    kind: e.kind,
  };
}

function baseUrl(req: Request): string {
  const origin = req.get('origin');
  if (origin && /^https?:\/\//i.test(origin)) return origin.replace(/\/$/, '');
  if (env.PUBLIC_BASE_URL) return env.PUBLIC_BASE_URL.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

async function readValidEnvelope(id: string): Promise<EnvelopeRecord | null> {
  if (!isValidEnvelopeId(id)) return null;
  const rec = await storage.getEnvelope(id);
  if (!rec) return null;
  if (rec.expiresAt <= Date.now()) {
    await storage.deleteEnvelope(id);
    return null;
  }
  return rec;
}

const noStore = (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};

async function guardDisk(res: Response): Promise<boolean> {
  const state = await checkDisk(UPLOAD_DIR, env.MAX_DISK_MB, env.MIN_FREE_MB);
  if (!state.ok) {
    logger.warn('disk guard tripped', { ...state });
    res.status(507).json({
      error: 'Storage is full right now. Please try again later, or create a smaller envelope.',
    });
    return false;
  }
  return true;
}

/** Decide how long a voice note really is (container first, client second). */
async function voiceMeta(
  file: Express.Multer.File,
  reportedMs: number,
  maxSeconds: number,
): Promise<{ mime: string; durationMs: number } | { error: string }> {
  if (file.size > LIMITS.maxVoiceBytes) return { error: 'The voice note is larger than 2 MB.' };
  const mime = sniffAudio(file.buffer);
  if (!mime) return { error: 'That audio file is not a supported format.' };
  const parsed = await readAudioDurationMs(file.buffer, mime);
  const fallback = Number.isFinite(reportedMs) && reportedMs > 0 ? Math.round(reportedMs) : null;
  const durationMs = parsed ?? fallback;
  if (durationMs === null) return { error: 'We could not read that audio file. Please try another one.' };
  if (durationMs > maxSeconds * 1000 + 1500) {
    return { error: `The voice note can be at most ${maxSeconds} seconds.` };
  }
  return { mime, durationMs };
}

// ---------------------------------------------------------------------------
// uploads
// ---------------------------------------------------------------------------

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: LIMITS.maxPhotos + 1, fileSize: LIMITS.maxPhotoBytes, fields: 8 },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'voice') {
      return cb(null, /^audio\//.test(file.mimetype) || /octet-stream/.test(file.mimetype));
    }
    if (!/^image\//.test(file.mimetype)) return cb(new Error('Only image uploads are allowed.'));
    cb(null, true);
  },
});

const fields = upload.fields([
  { name: 'photos', maxCount: LIMITS.maxPhotos },
  { name: 'voice', maxCount: 1 },
]);

function handleUpload(req: Request, res: Response, next: NextFunction) {
  fields(req, res, (err: unknown) => {
    if (err) {
      const message =
        err instanceof multer.MulterError
          ? err.code === 'LIMIT_FILE_SIZE'
            ? 'One of the files is larger than 4 MB.'
            : err.code === 'LIMIT_FILE_COUNT'
              ? `You can add up to ${LIMITS.maxPhotos} photos.`
              : 'Upload failed. Please try again.'
          : err instanceof Error
            ? err.message
            : 'Upload failed.';
      return res.status(400).json({ error: message });
    }
    next();
  });
}

function uploaded(req: Request) {
  const bag = (req.files as Record<string, Express.Multer.File[]> | undefined) ?? {};
  return {
    photos: bag.photos ?? [],
    voice: bag.voice?.[0] ?? null,
  };
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, now: Date.now() });
});

app.get('/healthz', async (_req, res, next) => {
  try {
    const disk = await checkDisk(UPLOAD_DIR, env.MAX_DISK_MB, env.MIN_FREE_MB);
    const experiences = await storage.countExperiences();
    res.status(disk.ok ? 200 : 507).json({
      ok: disk.ok,
      uptime: Math.round(process.uptime()),
      now: Date.now(),
      disk,
      experiences,
    });
  } catch (err) {
    next(err);
  }
});

app.post('/api/envelopes', createLimiter, handleUpload, async (req, res, next) => {
  try {
    if (!(await guardDisk(res))) return;

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(String(req.body?.payload || '{}')) as Record<string, unknown>;
    } catch {
      return res.status(400).json({ error: 'Invalid envelope data.' });
    }

    const { input, password } = parseCreatePayload(payload);
    const { photos: files, voice: voiceFile } = uploaded(req);

    if (files.length > LIMITS.maxPhotos) {
      return res.status(400).json({ error: `You can add up to ${LIMITS.maxPhotos} photos.` });
    }
    const total = files.reduce((sum, f) => sum + f.size, 0);
    if (total > LIMITS.maxTotalPhotoBytes) {
      return res.status(413).json({ error: 'Those photos add up to more than 24 MB. Please remove one.' });
    }

    const now = Date.now();
    const capsuleDays = Number(payload.capsuleDays);
    const isCapsule = Number.isFinite(capsuleDays) && capsuleDays > 0;
    let unlockAt = input.unlockAt ?? null;
    let expiresAt = now + input.expiryHours * 3600_000;

    if (isCapsule) {
      const window = computeCapsuleWindow(capsuleDays, now, {
        min: LIMITS.capsuleDaysMin,
        max: LIMITS.capsuleDaysMax,
        retentionDays: LIMITS.capsuleRetentionDays,
      });
      if (!window) {
        return res.status(400).json({ error: 'Choose an unlock date between 1 and 365 days.' });
      }
      unlockAt = window.unlockAt;
      expiresAt = window.expiresAt;
    } else if (unlockAt && unlockAt >= expiresAt) {
      return res.status(400).json({ error: 'The unlock time must be before the envelope expires.' });
    }

    const id = makeEnvelopeId();
    const photos: PublicEnvelope['photos'] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      const mime = sniffImage(file.buffer);
      if (!mime) {
        return res.status(400).json({ error: 'One of the photos is not a valid JPG, PNG, WebP or GIF.' });
      }
      const photoId = `p${i + 1}`;
      const url = await storage.savePhoto(id, photoId, file.buffer, mime);
      photos.push({ id: photoId, url, caption: input.photoCaptions[i] || '' });
    }

    let voice: EnvelopeRecord['voice'] = null;
    if (voiceFile) {
      const meta = await voiceMeta(voiceFile, Number(payload.voiceDurationMs), LIMITS.voiceMaxSeconds);
      if ('error' in meta) return res.status(400).json({ error: meta.error });
      const url = await storage.saveVoice(id, voiceFile.buffer, meta.mime);
      voice = { url, mime: meta.mime, durationMs: meta.durationMs, size: voiceFile.size };
    }

    const record: EnvelopeRecord = {
      id,
      senderToken: makeSenderToken(),
      theme: input.theme,
      to: input.to,
      from: input.from,
      openMethod: input.openMethod,
      taps: input.taps,
      letter: input.letter,
      letterFont: input.letterFont,
      loveMeter: input.loveMeter,
      photos,
      music: input.music,
      passwordHash: password ? hashPassword(password) : null,
      unlockAt,
      createdAt: now,
      expiresAt,
      voice,
      kind: isCapsule ? 'capsule' : 'envelope',
    };
    await storage.saveEnvelope(record);
    invalidateDiskCache();

    const base = baseUrl(req);
    res.status(201).json({
      id,
      url: `${base}/e/${id}`,
      senderUrl: `${base}/s/${record.senderToken}`,
      expiresAt,
      unlockAt,
      kind: record.kind,
    });
  } catch (err) {
    if (err instanceof Error && err.message && !/SQLITE|UNIQUE|constraint/i.test(err.message)) {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
});

app.get('/api/envelopes/:id', noStore, async (req, res, next) => {
  try {
    const raw = req.params.id;
    if (!isValidEnvelopeId(raw)) {
      return res.status(404).json({ status: 'invalid' } satisfies EnvelopeAccess);
    }
    const rec = await storage.getEnvelope(raw);
    if (!rec) return res.status(404).json({ status: 'invalid' } satisfies EnvelopeAccess);
    if (rec.expiresAt <= Date.now()) {
      await storage.deleteEnvelope(rec.id);
      return res.status(410).json({ status: 'expired' } satisfies EnvelopeAccess);
    }
    if (rec.unlockAt && Date.now() < rec.unlockAt) {
      // The server never returns the letter/photos/voice before unlockAt.
      return res.json({
        status: 'timed',
        teaser: teaserOf(rec),
        unlockAt: rec.unlockAt,
      } satisfies EnvelopeAccess);
    }
    if (rec.passwordHash) {
      return res.status(401).json({
        status: 'locked',
        teaser: teaserOf(rec),
      } satisfies EnvelopeAccess);
    }
    return res.json({ status: 'ok', envelope: publicEnvelope(rec) } satisfies EnvelopeAccess);
  } catch (err) {
    next(err);
  }
});

app.post('/api/envelopes/:id/unlock', unlockLimiter, noStore, async (req, res, next) => {
  try {
    const rec = await readValidEnvelope(req.params.id);
    if (!rec) return res.status(404).json({ status: 'invalid' } satisfies EnvelopeAccess);
    if (rec.unlockAt && Date.now() < rec.unlockAt) {
      return res.status(403).json({ status: 'timed', teaser: teaserOf(rec), unlockAt: rec.unlockAt });
    }
    const password = cleanText(req.body?.password, LIMITS.passwordMax);
    if (!verifyPassword(password, rec.passwordHash)) {
      return res.status(401).json({ error: 'That password is not quite right.' });
    }
    return res.json({ status: 'ok', envelope: publicEnvelope(rec) } satisfies EnvelopeAccess);
  } catch (err) {
    next(err);
  }
});

const REPLY_EMOJIS = ['❤️', '😢', '😍', '🤗', '🎉', '🌙', '🙏', '💐', '😘', '😂', '🌟', '🤍'];

app.post('/api/envelopes/:id/replies', replyLimiter, async (req, res, next) => {
  try {
    const rec = await readValidEnvelope(req.params.id);
    if (!rec) return res.status(404).json({ error: 'This envelope has flown away.' });

    const emoji = String(req.body?.emoji ?? '');
    if (!REPLY_EMOJIS.includes(emoji)) return res.status(400).json({ error: 'Pick a reaction below.' });
    const message = cleanText(req.body?.message, LIMITS.replyMax);

    const reply: Reply = {
      id: makeReplyId(),
      envelopeId: rec.id,
      emoji,
      message,
      voice: null,
      createdAt: Date.now(),
    };
    await storage.saveReply(reply);
    res.status(201).json({ reply });
  } catch (err) {
    next(err);
  }
});

/** Receiver voice reply (max 30s) — multipart: voice, emoji, message, durationMs. */
app.post('/api/envelopes/:id/voice-replies', replyLimiter, handleUpload, async (req, res, next) => {
  try {
    if (!(await guardDisk(res))) return;
    const rec = await readValidEnvelope(req.params.id);
    if (!rec) return res.status(404).json({ error: 'This envelope has flown away.' });

    const voiceFile = uploaded(req).voice;
    if (!voiceFile) return res.status(400).json({ error: 'No voice note was attached.' });

    const emoji = String(req.body?.emoji ?? '🤍');
    if (!REPLY_EMOJIS.includes(emoji)) return res.status(400).json({ error: 'Pick a reaction below.' });
    const message = cleanText(req.body?.message, LIMITS.replyMax);

    const meta = await voiceMeta(voiceFile, Number(req.body?.durationMs), LIMITS.replyVoiceMaxSeconds);
    if ('error' in meta) return res.status(400).json({ error: meta.error });

    const url = await storage.saveVoice(rec.id, voiceFile.buffer, meta.mime);
    const reply: Reply = {
      id: makeReplyId(),
      envelopeId: rec.id,
      emoji,
      message,
      voice: { url, mime: meta.mime, durationMs: meta.durationMs, size: voiceFile.size },
      createdAt: Date.now(),
    };
    await storage.saveReply(reply);
    invalidateDiskCache();
    res.status(201).json({ reply });
  } catch (err) {
    next(err);
  }
});

app.get('/api/sender/:token', noStore, async (req, res, next) => {
  try {
    const token = req.params.token;
    if (!isValidSenderToken(token)) return res.status(404).json({ error: 'Sender page not found.' });
    const rec = await storage.getEnvelopeBySenderToken(token);
    if (!rec) return res.status(404).json({ error: 'Sender page not found.' });
    if (rec.expiresAt <= Date.now()) {
      await storage.deleteEnvelope(rec.id);
      return res.status(410).json({ error: 'This envelope has expired.' });
    }
    const replies = await storage.getReplies(rec.id);
    res.json({ envelope: publicEnvelope(rec), replies });
  } catch (err) {
    next(err);
  }
});

app.get('/api/samples', noStore, async (_req, res, next) => {
  try {
    const samples = await storage.getSamples();
    const now = Date.now();
    const result = [];
    for (const s of samples) {
      // Experience previews use the same table under `x:` keys; see /api/x/samples.
      if (s.theme.startsWith('x:')) continue;
      const rec = await storage.getEnvelope(s.id);
      if (rec && rec.expiresAt > now) {
        result.push({ theme: s.theme, id: s.id, to: rec.to, from: rec.from, expiresAt: rec.expiresAt });
      }
    }
    res.json({ samples: result });
  } catch (err) {
    next(err);
  }
});

app.get('/api/x/samples', noStore, async (_req, res, next) => {
  try {
    const samples = await listExperienceSamples(storage);
    res.json({ samples });
  } catch (err) {
    next(err);
  }
});

// Standalone experiences (shayari, wedding, quiz, decision, ...)
registerExperienceRoutes(app, storage);

// Uploads: no directory listings, no sniffing surprises, long cache (names are random).
app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    index: false,
    dotfiles: 'deny',
    fallthrough: false,
    maxAge: '7d',
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  }),
);

// Serve the production build if it exists.
const clientDist = path.join(ROOT, 'dist', 'client');
if (fs.existsSync(clientDist)) {
  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders: (res, filePath) => {
        if (/\/assets\/.+\.(js|css|woff2?|png|webp|svg)$/.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  logger.error('unhandled', {
    message: err instanceof Error ? err.message : String(err),
    stack: IS_PROD ? undefined : err instanceof Error ? err.stack : undefined,
  });
  const status =
    typeof (err as { status?: number })?.status === 'number' ? (err as { status: number }).status : 500;
  res
    .status(status)
    .json({ error: status === 500 ? 'Something went wrong on our side.' : (err as Error).message });
});

// ---------------------------------------------------------------------------
// start
// ---------------------------------------------------------------------------

function lanAddresses(): string[] {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i): i is os.NetworkInterfaceInfo => Boolean(i))
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
}

app.listen(PORT, env.HOST, () => {
  const lan = lanAddresses();
  logger.info('server started', { port: PORT, host: env.HOST, lan });
  console.log('');
  console.log('  ┌─────────────────────────────────────────────┐');
  console.log('  │  Digital Envelope · API                      │');
  console.log('  └─────────────────────────────────────────────┘');
  console.log(`  API       http://localhost:${PORT}/api/health`);
  console.log(`  Health    http://localhost:${PORT}/healthz`);
  for (const ip of lan) console.log(`  LAN API   http://${ip}:${PORT}/healthz`);
  console.log('');

  ensureSamples(storage, console.log)
    .then(() => ensureExperienceSamples(storage, console.log))
    .then(() => console.log('  ✉  samples seeded\n'))
    .catch((e) => logger.error('sample seeding failed', { error: String(e) }));
});

// Cleanup: every 3 minutes plus an immediate pass.
const cleanup = async () => {
  try {
    const n = await storage.deleteExpired();
    const x = await storage.deleteExpiredExperiences();
    if (n + x > 0) logger.info('cleanup', { envelopes: n, experiences: x });
  } catch (e) {
    logger.error('cleanup failed', { error: String(e) });
  }
};
void cleanup();
const interval = setInterval(cleanup, 3 * 60 * 1000);
interval.unref();

function shutdown() {
  clearInterval(interval);
  storage.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
