import zlib from 'node:zlib';

// ---------------------------------------------------------------------------
// Tiny dependency-free PNG writer used only to generate demo photos for the
// seeded sample envelopes. (Real receiver photos come from the browser.)
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

export function encodePng(width: number, height: number, rgb: Buffer): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: rgb
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 8 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const hex = (h: string): [number, number, number] => {
  const v = parseInt(h.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

type Motif = 'heart' | 'star' | 'moon' | 'rings' | 'gift' | 'cake' | 'sun' | 'flower' | 'balloon';

function isInsideMotif(motif: Motif, nx: number, ny: number): number {
  // normalized coords -1..1, returns coverage 0..1 (soft)
  switch (motif) {
    case 'heart': {
      const x = nx * 1.25;
      const y = -ny * 1.25 + 0.15;
      const f = Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y * 0.9;
      return f < 0 ? 1 : 0;
    }
    case 'star': {
      const ang = Math.atan2(ny, nx) - Math.PI / 2;
      const r = Math.hypot(nx, ny);
      const k = Math.cos(ang * 5);
      const edge = 0.62 + 0.28 * k;
      return r < edge ? clamp01((edge - r) * 30) : 0;
    }
    case 'moon': {
      const outer = Math.hypot(nx - 0.1, ny) < 0.62;
      const cut = Math.hypot(nx - 0.36, ny + 0.12) < 0.52;
      return outer && !cut ? 1 : 0;
    }
    case 'rings': {
      const d1 = Math.abs(Math.hypot(nx + 0.22, ny) - 0.42);
      const d2 = Math.abs(Math.hypot(nx - 0.22, ny + 0.05) - 0.42);
      const d = Math.min(d1, d2);
      return d < 0.055 ? clamp01((0.055 - d) * 40) : 0;
    }
    case 'gift': {
      const bx = Math.abs(nx) < 0.5 && Math.abs(ny + 0.2) < 0.34;
      const lid = Math.abs(nx) < 0.6 && Math.abs(ny + 0.02) < 0.09;
      const ribbon = Math.abs(nx) < 0.075 && ny > -0.55 && ny < 0.55;
      return bx || lid || ribbon ? 1 : 0;
    }
    case 'cake': {
      const body = Math.abs(nx) < 0.55 && ny > 0.05 && ny < 0.52;
      const top = Math.abs(nx) < 0.55 && ny > -0.02 && ny < 0.09;
      const candle = Math.abs(nx) < 0.04 && ny > -0.38 && ny < 0.02;
      return body || top || candle ? 1 : 0;
    }
    case 'sun': {
      const r = Math.hypot(nx, ny);
      if (r < 0.4) return 1;
      const ang = Math.atan2(ny, nx);
      const ray = Math.abs(Math.cos(ang * 8));
      return r < 0.4 + 0.24 * ray ? clamp01((0.4 + 0.24 * ray - r) * 20) : 0;
    }
    case 'flower': {
      const r = Math.hypot(nx, ny);
      const ang = Math.atan2(ny, nx);
      const petal = 0.24 + 0.2 * Math.abs(Math.cos(ang * 2.5));
      const d = Math.abs(r - petal);
      return (d < 0.07 ? clamp01((0.07 - d) * 25) : 0) + (r < 0.12 ? 1 : 0);
    }
    case 'balloon': {
      const ex = nx / 0.42;
      const ey = (ny + 0.15) / 0.52;
      const body = ex * ex + ey * ey < 1 ? 1 : 0;
      const knot = Math.abs(nx) < 0.06 && ny > 0.3 && ny < 0.42 ? 1 : 0;
      return body || knot ? 1 : 0;
    }
  }
}

/** Dreamy gradient "photo" 640x800 with a soft motivating shape. */
export function makePlaceholderPhoto(
  top: string,
  bottom: string,
  accent: string,
  motif: Motif,
  seed = 1,
): Buffer {
  const w = 640;
  const h = 800;
  const t = hex(top);
  const b = hex(bottom);
  const a = hex(accent);
  const buf = Buffer.alloc(w * h * 3);

  // deterministic pseudo-random bokeh
  const rnd = (i: number) => {
    const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const blobs = Array.from({ length: 7 }, (_, i) => ({
    x: rnd(i + 1) * w,
    y: rnd(i + 9) * h,
    r: 40 + rnd(i + 21) * 130,
    c: i % 2 === 0 ? a : b,
    i: 0.12 + rnd(i + 31) * 0.18,
  }));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gy = y / h;
      const gx = x / w;
      const diag = clamp01(gy * 0.82 + gx * 0.18);
      let r = lerp(t[0], b[0], diag);
      let g = lerp(t[1], b[1], diag);
      let bl = lerp(t[2], b[2], diag);

      for (const bb of blobs) {
        const d = Math.hypot(x - bb.x, y - bb.y) / bb.r;
        if (d < 1) {
          const f = Math.pow(1 - d, 2.4) * bb.i;
          r = lerp(r, bb.c[0], f);
          g = lerp(g, bb.c[1], f);
          bl = lerp(bl, bb.c[2], f);
        }
      }

      // motif silhouette, soft cream
      const nx = ((x - w / 2) / (w / 2)) * 1.0;
      const ny = ((y - h / 2) / (h / 2)) * 1.0;
      const m = isInsideMotif(motif, nx, ny * 1.05);
      if (m > 0) {
        const alpha = 0.16 * m;
        r = lerp(r, 255, alpha);
        g = lerp(g, 250, alpha);
        bl = lerp(bl, 240, alpha);
      }

      // vignette + grain
      const vig = 1 - Math.pow(Math.min(1, Math.hypot(gx - 0.5, gy - 0.5) * 1.25), 2.2) * 0.36;
      const grain = (rnd(x * 0.37 + y * 1.13) - 0.5) * 7;
      const idx = (y * w + x) * 3;
      buf[idx] = Math.max(0, Math.min(255, r * vig + grain));
      buf[idx + 1] = Math.max(0, Math.min(255, g * vig + grain));
      buf[idx + 2] = Math.max(0, Math.min(255, bl * vig + grain));
    }
  }
  return encodePng(w, h, buf);
}
