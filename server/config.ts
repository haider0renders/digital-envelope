import { z } from 'zod';

/**
 * Env-based config with validation. Nothing secret is hard-coded; all values can
 * be overridden from the environment (or a local .env file).
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  HOST: z.string().default('0.0.0.0'),
  DATA_DIR: z.string().optional(),
  UPLOAD_DIR: z.string().optional(),
  DB_PATH: z.string().optional(),
  PUBLIC_BASE_URL: z.string().url().optional().or(z.literal('')),
  // Hosted storage (Supabase Postgres + Storage). Required only when deployed.
  SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default('envelopes'),
  MAX_DISK_MB: z.coerce.number().int().positive().default(2048),
  MIN_FREE_MB: z.coerce.number().int().positive().default(300),
  ENABLE_PWA: z
    .string()
    .optional()
    .transform((v) => v !== '0'),
  LOG_PRETTY: z
    .string()
    .optional()
    .transform((v) => v === '1'),
});

export type AppConfig = z.infer<typeof EnvSchema>;

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('[config] invalid environment', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env: AppConfig = parsed.data;
