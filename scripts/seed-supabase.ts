/**
 * Seed the hosted Supabase project with demo samples (and drop expired rows).
 *
 * Usage (env vars are read from the shell, never committed):
 *   SUPABASE_URL=https://<ref>.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=<service_role key> \
 *   npm run seed:cloud
 *
 * The deployed API also seeds lazily, but running this once right after
 * applying `supabase/schema.sql` keeps the first cold start fast.
 */
import { ensureSamples } from '../server/seed';
import { ensureExperienceSamples, listExperienceSamples } from '../server/seedExperiences';
import { createSupabaseStorageFromEnv } from '../server/storage/SupabaseStorageAdapter';

async function main(): Promise<void> {
  const storage = createSupabaseStorageFromEnv();
  try {
    const removedEnvelopes = await storage.deleteExpired();
    const removedExperiences = await storage.deleteExpiredExperiences();
    if (removedEnvelopes + removedExperiences > 0) {
      console.log(`removed expired rows: envelopes=${removedEnvelopes} experiences=${removedExperiences}`);
    }

    const envelopes = await ensureSamples(storage, (m) => console.log(m));
    const experiences = await ensureExperienceSamples(storage, (m) => console.log(m));
    const links = await listExperienceSamples(storage);

    console.log(
      JSON.stringify(
        {
          ok: true,
          envelopeSamples: envelopes.length,
          experienceSamples: experiences.length,
          sampleLinks: links.map((l) => ({ key: l.key, kind: l.kind, url: l.url })),
        },
        null,
        2,
      ),
    );
  } finally {
    storage.close();
  }
}

main().catch((err) => {
  console.error('cloud seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
