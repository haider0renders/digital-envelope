import { describe, expect, it } from 'vitest';
import { sniffAudio, sniffImage } from '../server/lib/mime';

const buf = (...bytes: number[]) => Buffer.from(bytes);
const ascii = (s: string, pad = 16) => Buffer.concat([Buffer.from(s, 'ascii'), Buffer.alloc(pad)]);

describe('sniffAudio', () => {
  it('recognises a WAV header', () => {
    const wav = Buffer.concat([
      Buffer.from('RIFF', 'ascii'),
      Buffer.alloc(4),
      Buffer.from('WAVE', 'ascii'),
      Buffer.alloc(8),
    ]);
    expect(sniffAudio(wav)).toBe('audio/wav');
  });

  it('recognises Ogg', () => {
    expect(sniffAudio(ascii('OggS'))).toBe('audio/ogg');
  });

  it('recognises an ID3-tagged mp3', () => {
    expect(sniffAudio(ascii('ID3'))).toBe('audio/mpeg');
  });

  it('recognises a bare mp3 frame sync', () => {
    expect(sniffAudio(buf(0xff, 0xfb, 0x90, 0x64, 0, 0, 0, 0))).toBe('audio/mpeg');
  });

  it('recognises an mp4/m4a ftyp box', () => {
    const m4a = Buffer.concat([
      Buffer.from([0, 0, 0, 0x20]),
      Buffer.from('ftypM4A ', 'ascii'),
      Buffer.alloc(8),
    ]);
    expect(sniffAudio(m4a)).toBe('audio/mp4');
  });

  it('recognises a WebM header', () => {
    expect(sniffAudio(buf(0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0))).toBe('audio/webm');
  });

  it('rejects text pretending to be audio', () => {
    expect(sniffAudio(Buffer.from('this is definitely not audio, just text padding', 'ascii'))).toBeNull();
    expect(sniffAudio(Buffer.alloc(0))).toBeNull();
    expect(sniffAudio(buf(0, 1, 2))).toBeNull();
  });
});

describe('sniffImage', () => {
  it('recognises PNG, JPEG, WebP and GIF', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    expect(sniffImage(png)).toBe('image/png');
    expect(sniffImage(buf(0xff, 0xd8, 0xff, 0xe0, 0, 0))).toBe('image/jpeg');
    const webp = Buffer.concat([
      Buffer.from('RIFF', 'ascii'),
      Buffer.alloc(4),
      Buffer.from('WEBP', 'ascii'),
      Buffer.alloc(4),
    ]);
    expect(sniffImage(webp)).toBe('image/webp');
    expect(sniffImage(ascii('GIF89a'))).toBe('image/gif');
  });

  it('rejects a renamed text file', () => {
    expect(sniffImage(Buffer.from('<script>alert(1)</script>', 'ascii'))).toBeNull();
  });
});
