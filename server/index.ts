import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.js';
import { LocalStorageAdapter } from './storage/LocalStorageAdapter.js';
import { createApp } from './app.js';
import { ensureSamples } from './seed.js';
import { ensureExperienceSamples } from './seedExperiences.js';
import { env } from './config.js';
import { logger } from './lib/logs.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = env.PORT;
const DATA_DIR = env.DATA_DIR || path.join(ROOT, 'server', 'data');
const UPLOAD_DIR = env.UPLOAD_DIR || path.join(ROOT, 'uploads');
const DB_PATH = env.DB_PATH || path.join(DATA_DIR, 'envelopes.db');

const db = openDatabase(DB_PATH);
const storage = new LocalStorageAdapter(db, UPLOAD_DIR);

const clientDist = path.join(ROOT, 'dist', 'client');
const app = createApp({
  storage,
  uploadDir: UPLOAD_DIR,
  diskDir: UPLOAD_DIR,
  clientDist: fs.existsSync(clientDist) ? clientDist : null,
  trustProxy: 'loopback',
  isProd: env.NODE_ENV === 'production',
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
