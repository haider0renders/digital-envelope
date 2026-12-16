import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { createApp } from '../server/app.js';
import { ensureSamples } from '../server/seed.js';
import { ensureExperienceSamples } from '../server/seedExperiences.js';
import {
  createSupabaseStorageFromEnv,
  type SupabaseStorageAdapter,
} from '../server/storage/SupabaseStorageAdapter.js';
import { logger } from '../server/lib/logs.js';

/**
 * Vercel Function entry point.
 *
 * Everything under `/api/*` and `/healthz` is rewritten to this single
 * Express app. The local SQLite bootstrap (`server/index.ts`) is not loaded
 * here: persistence is Supabase (Postgres + Storage) via the service-role key.
 *
 * Cold starts stay cheap. Demo samples are seeded lazily only when a route
 * needs them (`/api/samples`, `/api/x/samples`, health checks), and expired
 * rows are cleaned up at most once every five minutes per instance.
 */
function buildApp(): Express {
  let storage: SupabaseStorageAdapter;
  try {
    storage = createSupabaseStorageFromEnv();
  } catch (err) {
    logger.error('cloud storage is not configured', {
      error: err instanceof Error ? err.message : String(err),
    });
    const broken = express();
    broken.all('*', (_req, res) => {
      res.status(503).json({
        error:
          'Hosted storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the deployment environment.',
      });
    });
    return broken;
  }

  const api = createApp({
    storage,
    uploadDir: null,
    diskDir: null,
    clientDist: null,
    trustProxy: 1,
    isProd: true,
  });

  let ready: Promise<void> | null = null;
  const ensureCloudReady = (): Promise<void> => {
    if (!ready) {
      ready = (async () => {
        await ensureSamples(storage, (m) => logger.info('seed', { message: m.trim() }));
        await ensureExperienceSamples(storage, (m) => logger.info('seed', { message: m.trim() }));
      })().catch((err) => {
        // Allow the next request to retry if Supabase was briefly unreachable.
        ready = null;
        throw err;
      });
    }
    return ready;
  };

  let lastCleanup = 0;
  const CLEANUP_INTERVAL_MS = 5 * 60_000;
  const scheduleCleanup = (): void => {
    const now = Date.now();
    if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
    lastCleanup = now;
    void Promise.allSettled([storage.deleteExpired(), storage.deleteExpiredExperiences()]).then((results) => {
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value > 0) {
          logger.info('cleanup', { removed: result.value });
        } else if (result.status === 'rejected') {
          logger.warn('cleanup failed', { error: String(result.reason) });
        }
      }
    });
  };

  const root = express();
  root.disable('x-powered-by');
  root.use((req: Request, _res: Response, next: NextFunction) => {
    scheduleCleanup();
    const path = req.path;
    const wantsSamples =
      req.method === 'GET' &&
      (path === '/api/samples' || path === '/api/x/samples' || path === '/healthz' || path === '/api/health');
    if (!wantsSamples) {
      next();
      return;
    }
    ensureCloudReady().then(() => next(), next);
  });
  root.use(api);
  return root;
}

const app = buildApp();

export default app;
