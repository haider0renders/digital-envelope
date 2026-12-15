import fs from 'node:fs';
import path from 'node:path';
import { parseBuffer } from 'music-metadata';

/** Best-effort duration read from the container itself, never the client. */
export async function readAudioDurationMs(buf: Buffer, mime: string): Promise<number | null> {
  try {
    const meta = await parseBuffer(buf, { mimeType: mime, size: buf.length });
    const seconds = meta.format.duration;
    if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0) {
      return Math.round(seconds * 1000);
    }
  } catch {
    /* some MediaRecorder webm files have no duration header */
  }
  return null;
}

let cached: { at: number; bytes: number } = { at: 0, bytes: 0 };

async function directorySize(dir: string): Promise<number> {
  if (Date.now() - cached.at < 60_000) return cached.bytes;
  let total = 0;
  try {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) total += await directorySize(full);
      else if (entry.isFile()) {
        try {
          total += (await fs.promises.stat(full)).size;
        } catch {
          /* raced with cleanup */
        }
      }
    }
  } catch {
    /* directory may not exist yet */
  }
  cached = { at: Date.now(), bytes: total };
  return total;
}

export interface DiskState {
  usedMb: number;
  freeMb: number;
  ok: boolean;
}

/** Global disk guard: keep the uploads folder and the filesystem healthy. */
export async function checkDisk(dir: string, maxMb: number, minFreeMb: number): Promise<DiskState> {
  const usedBytes = await directorySize(dir);
  let freeMb = Number.POSITIVE_INFINITY;
  try {
    const stat = await fs.promises.statfs(dir);
    freeMb = Math.round((stat.bavail * stat.bsize) / (1024 * 1024));
  } catch {
    /* statfs is unavailable on a few filesystems */
  }
  // refresh the cache after writes
  cached.at = 0;
  return {
    usedMb: Math.round(usedBytes / (1024 * 1024)),
    freeMb: Number.isFinite(freeMb) ? freeMb : 999_999,
    ok: usedBytes < maxMb * 1024 * 1024 && freeMb > minFreeMb,
  };
}

/** Call after writing a file so the next size check is accurate. */
export function invalidateDiskCache(): void {
  cached.at = 0;
}
