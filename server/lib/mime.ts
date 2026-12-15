const IMAGE_SIGNATURES: { mime: string; test: (b: Buffer) => boolean }[] = [
  { mime: 'image/jpeg', test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/png',
    test: (b) =>
      b.length > 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47 &&
      b[4] === 0x0d &&
      b[5] === 0x0a &&
      b[6] === 0x1a &&
      b[7] === 0x0a,
  },
  {
    mime: 'image/webp',
    test: (b) =>
      b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
  },
  {
    mime: 'image/gif',
    test: (b) =>
      b.length > 6 && (b.toString('ascii', 0, 6) === 'GIF87a' || b.toString('ascii', 0, 6) === 'GIF89a'),
  },
];

/** Returns the real MIME type by inspecting magic bytes, or null. */
export function sniffImage(buf: Buffer): string | null {
  for (const sig of IMAGE_SIGNATURES) if (sig.test(buf)) return sig.mime;
  return null;
}

const AUDIO_SIGNATURES: { mime: string; test: (b: Buffer) => boolean }[] = [
  {
    mime: 'audio/webm',
    test: (b) => b.length > 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  },
  { mime: 'audio/ogg', test: (b) => b.length > 4 && b.toString('ascii', 0, 4) === 'OggS' },
  {
    mime: 'audio/wav',
    test: (b) =>
      b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WAVE',
  },
  {
    mime: 'audio/mp4',
    test: (b) => b.length > 12 && b.toString('ascii', 4, 8) === 'ftyp',
  },
  {
    mime: 'audio/mpeg',
    test: (b) =>
      b.length > 3 && (b.toString('ascii', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0)),
  },
];

/** Magic-byte audio check — never trust the upload's Content-Type. */
export function sniffAudio(buf: Buffer): string | null {
  for (const sig of AUDIO_SIGNATURES) if (sig.test(buf)) return sig.mime;
  return null;
}
