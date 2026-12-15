// Generates the bundled, original ambient loops + tiny UI sounds.
// Everything here is synthesised from sine waves, so it is 100% original and
// free to use. Run: node scripts/gen-audio.mjs
import fs from 'node:fs';
import path from 'node:path';

const SR = 22050;
const OUT = path.resolve('client/public/audio');
fs.mkdirSync(OUT, { recursive: true });

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

function writeWav(name, samples) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    let v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log('wrote', name, (buf.length / 1024).toFixed(0) + 'KB');
}

function synth(seconds, fn) {
  const n = Math.floor(seconds * SR);
  const out = new Float32Array(n);
  fn(out, n);
  // gentle feedback delay for air
  const d = Math.floor(0.26 * SR);
  for (let i = d; i < n; i++) out[i] += out[i - d] * 0.22;
  // normalise softly
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) for (let i = 0; i < n; i++) out[i] = (out[i] / peak) * 0.82;
  return out;
}

/** add a voice, wrapping the tail so the loop is seamless */
function tone(out, start, dur, freq, amp, opts = {}) {
  const { attack = 0.02, release = 0.5, partials = [1], decay = 2.2, vibrato = 0 } = opts;
  const n = out.length;
  const s0 = Math.floor(start * SR);
  const total = Math.floor((dur + release) * SR);
  for (let k = 0; k < total; k++) {
    const t = k / SR;
    const env = Math.min(1, t / attack) * Math.exp(-t * decay);
    const vib = vibrato ? 1 + 0.004 * Math.sin(2 * Math.PI * 4.7 * t) : 1;
    let v = 0;
    for (let p = 0; p < partials.length; p++) {
      v += Math.sin(2 * Math.PI * freq * (p + 1) * vib * t) * partials[p];
    }
    const idx = (s0 + k) % n;
    out[idx] += v * env * amp;
  }
}

function pad(out, start, dur, notes, amp = 0.1) {
  for (const n of notes) {
    tone(out, start, dur, midi(n), amp, {
      attack: 0.9,
      release: 1.8,
      decay: 0.55,
      partials: [1, 0.28, 0.12, 0.05],
      vibrato: true,
    });
  }
}

function pluck(out, start, freq, amp = 0.18, decay = 4.5) {
  tone(out, start, 0.4, freq, amp, { attack: 0.005, release: 0.9, decay, partials: [1, 0.3, 0.14] });
}

// ── tender: warm Cmaj7 / Am7 / Fmaj7 / G, slow arpeggio ─────────────────────
{
  const secs = 16;
  const chords = [
    [60, 64, 67, 71],
    [57, 60, 64, 67],
    [53, 57, 60, 64],
    [55, 59, 62, 67],
  ];
  const samples = synth(secs, (out) => {
    chords.forEach((ch, bar) => {
      pad(out, bar * 4, 4.2, ch, 0.055);
      for (let i = 0; i < 4; i++) {
        const n = ch[(i + bar) % ch.length] + 12;
        pluck(out, bar * 4 + i * 0.95, midi(n), 0.07, 3.0);
      }
    });
  });
  writeWav('tender.wav', samples);
}

// ── playful: bouncy marimba birthday-ish loop ───────────────────────────────
{
  const secs = 16;
  const bars = [
    [72, 76, 79, 84, 79, 76, 72, 76],
    [77, 81, 84, 89, 84, 81, 77, 81],
    [79, 83, 86, 91, 86, 83, 79, 83],
    [72, 76, 79, 84, 88, 84, 79, 76],
  ];
  const samples = synth(secs, (out) => {
    bars.forEach((bar, b) => {
      bar.forEach((n, i) => {
        const t = b * 4 + i * 0.5;
        tone(out, t, 0.32, midi(n), 0.15, {
          attack: 0.005,
          release: 0.35,
          decay: 7,
          partials: [1, 0.35, 0.12],
        });
      });
      // soft bass
      tone(out, b * 4, 1.8, midi(bars[b][0] - 24), 0.09, { decay: 1.2, partials: [1, 0.4] });
      tone(out, b * 4 + 2, 1.8, midi(bars[b][2] - 24), 0.07, { decay: 1.2, partials: [1, 0.3] });
    });
  });
  writeWav('playful.wav', samples);
}

// ── night: low drone + pentatonic plucks (Eid / miss-you) ───────────────────
{
  const secs = 16;
  const scale = [62, 65, 67, 69, 72, 74, 77, 79]; // D minor-ish
  const samples = synth(secs, (out) => {
    pad(out, 0, 16.5, [38, 45, 50, 57], 0.075);
    for (let i = 0; i < 22; i++) {
      const t = (i * 0.72 + (i % 3) * 0.15) % secs;
      const n = scale[(i * 3) % scale.length];
      pluck(out, t, midi(n), 0.075 + (i % 4) * 0.008, 3.4);
    }
    for (let i = 0; i < 6; i++) {
      tone(out, i * 2.6, 2.2, midi(50 + (i % 3) * 7), 0.03, {
        attack: 1.2,
        release: 2,
        decay: 0.5,
        partials: [1, 0.2],
      });
    }
  });
  writeWav('night.wav', samples);
}

// ── musicbox: sparse high bells ─────────────────────────────────────────────
{
  const secs = 16;
  const melody = [84, 88, 91, 96, 91, 88, 84, 86, 89, 93, 96, 93];
  const samples = synth(secs, (out) => {
    pad(out, 0, 16, [48, 55, 60, 64], 0.06);
    melody.forEach((n, i) => {
      const t = i * 1.3;
      tone(out, t, 0.9, midi(n), 0.12, {
        attack: 0.004,
        release: 1.2,
        decay: 4.5,
        partials: [1, 0.18, 0.08],
      });
      if (i % 2 === 0) tone(out, t + 0.08, 0.8, midi(n + 12), 0.035, { decay: 6, partials: [1] });
    });
  });
  writeWav('musicbox.wav', samples);
}

// ── tiny UI sounds ──────────────────────────────────────────────────────────
{
  const pop = synth(0.22, (out) => {
    const n = out.length;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 620 * Math.exp(-t * 12) + 180;
      const env = Math.exp(-t * 22);
      out[i] = Math.sin(2 * Math.PI * f * t) * env * 0.5;
    }
  });
  writeWav('pop.wav', pop);
}
{
  const chime = synth(1.1, (out) => {
    tone(out, 0, 0.5, 880, 0.2, { attack: 0.003, release: 0.9, decay: 3.5, partials: [1, 0.4, 0.2] });
    tone(out, 0.09, 0.5, 1320, 0.12, { attack: 0.003, release: 0.9, decay: 4, partials: [1, 0.2] });
    tone(out, 0.18, 0.5, 1760, 0.07, { attack: 0.003, release: 0.9, decay: 4.5, partials: [1] });
  });
  writeWav('chime.wav', chime);
}
console.log('done');
