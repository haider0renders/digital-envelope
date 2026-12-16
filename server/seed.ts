import type { StorageAdapter } from '../shared/storage.js';
import type { EnvelopeRecord, Photo } from '../shared/types.js';
import { SAMPLES } from './sampleContent.js';
import { makeEnvelopeId, makeSenderToken } from './lib/crypto.js';
import { makePlaceholderPhoto } from './lib/placeholder.js';

const SAMPLE_TTL = 30 * 24 * 3600_000; // long-lived demo copies, refreshed on boot

/**
 * One sample envelope per theme, reused while still valid. Called at boot.
 * Returns the sample theme -> id mapping.
 */
export async function ensureSamples(
  storage: StorageAdapter,
  log: (m: string) => void = () => {},
): Promise<{ theme: string; id: string }[]> {
  const existing = await storage.getSamples();
  const now = Date.now();

  for (const spec of SAMPLES) {
    const current = existing.find((s) => s.theme === spec.theme);
    if (current) {
      const rec = await storage.getEnvelope(current.id);
      if (rec && rec.expiresAt > now + 60_000) continue;
      if (rec) await storage.deleteEnvelope(rec.id);
      await storage.deleteSample(spec.theme);
    }

    const id = makeEnvelopeId();
    const photos: Photo[] = [];
    const palette = [spec.colors[0], spec.colors[2], spec.colors[0]];

    for (let i = 0; i < 3; i++) {
      const png = makePlaceholderPhoto(
        palette[i] ?? spec.colors[0],
        spec.colors[1],
        spec.colors[2],
        spec.motif,
        i * 7 + spec.theme.length,
      );
      const photoId = `s${i + 1}`;
      const url = await storage.savePhoto(id, photoId, png, 'image/png');
      photos.push({ id: photoId, url, caption: spec.captions[i] ?? '' });
    }

    const record: EnvelopeRecord = {
      id,
      senderToken: makeSenderToken(),
      theme: spec.theme,
      to: spec.to,
      from: spec.from,
      openMethod:
        spec.theme === 'birthday'
          ? 'tap'
          : spec.theme === 'eid'
            ? 'hold'
            : spec.theme === 'sorry'
              ? 'slide'
              : 'tap',
      taps: 3,
      letter: spec.letter,
      letterFont: spec.font,
      loveMeter: spec.loveMeter,
      photos,
      music:
        spec.theme === 'love'
          ? 'tender'
          : spec.theme === 'birthday'
            ? 'playful'
            : spec.theme === 'eid'
              ? 'night'
              : 'musicbox',
      passwordHash: null,
      unlockAt: null,
      createdAt: now,
      expiresAt: now + SAMPLE_TTL,
      voice: null,
      kind: 'envelope',
    };

    await storage.saveEnvelope(record);
    await storage.setSample(spec.theme, id);
    log(`  ✉  sample ready: ${spec.theme}  /e/${id}`);
  }

  return (await storage.getSamples()).filter((s) => !s.theme.startsWith('x:'));
}
