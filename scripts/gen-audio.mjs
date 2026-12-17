// Generates the 48 bundled, original background loops (4 per theme) + tiny UI
// sounds. Every loop is synthesised from scratch with sine partials and
// filtered noise, so it is 100% original and free to use. Loops are encoded as
// lightweight mono MP3s with ffmpeg (libmp3lame).
//
// Run: node scripts/gen-audio.mjs   (requires `ffmpeg` on PATH)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SR = 22050;
const LOOP_SECONDS = 18;
const OUT = path.resolve('client/public/audio');
const CATALOG_FILE = path.resolve('shared/musicCatalog.ts');
fs.mkdirSync(OUT, { recursive: true });

// Keep the generator aligned with the shared catalog: read the canonical
// `/audio/<theme>/<slug>.mp3` paths in catalog order.
const catalogText = fs.readFileSync(CATALOG_FILE, 'utf8');
const TRACK_SRCS = [...catalogText.matchAll(/src:\s*'(\/audio\/[^']+\.mp3)'/g)].map((m) => m[1]);
if (TRACK_SRCS.length !== 48) {
  throw new Error(`Expected 48 catalog tracks, found ${TRACK_SRCS.length}`);
}

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ------------------------------------------------------------------ WAV / MP3

function toWav(samples) {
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
    const v = clamp(samples[i], -1, 1);
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buf;
}

function writeWav(relPath, samples) {
  const out = path.join(OUT, relPath);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const buf = toWav(samples);
  fs.writeFileSync(out, buf);
  console.log('wrote', relPath, (buf.length / 1024).toFixed(0) + 'KB');
}

function writeMp3(relPath, samples) {
  const out = path.join(OUT, relPath);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const res = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'wav',
      '-i',
      'pipe:0',
      '-ac',
      '1',
      '-ar',
      String(SR),
      '-codec:a',
      'libmp3lame',
      '-b:a',
      '48k',
      out,
    ],
    { input: toWav(samples), stdio: ['pipe', 'ignore', 'inherit'] },
  );
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error(`ffmpeg failed for ${relPath} (exit ${res.status})`);
  const kb = fs.statSync(out).size / 1024;
  console.log('wrote', relPath, kb.toFixed(0) + 'KB');
}

// ------------------------------------------------------------------ synthesis

/** One soft voice, wrapped around the loop boundary so tails join seamlessly. */
function tone(out, start, dur, freq, amp, opts = {}) {
  const {
    attack = 0.01,
    release = 0.4,
    decay = 2,
    partials = [1],
    vibrato = 0,
    vibRate = 4.8,
    detune = 0,
  } = opts;
  const n = out.length;
  const s0 = Math.floor(start * SR);
  const total = Math.max(1, Math.floor((dur + release) * SR));
  const aSamples = Math.max(1, Math.floor(attack * SR));
  const relSamples = Math.max(1, Math.floor(release * SR));
  const durSamples = Math.max(1, Math.floor(dur * SR));
  const twoPi = Math.PI * 2;
  for (let k = 0; k < total; k++) {
    const t = k / SR;
    const a = k < aSamples ? k / aSamples : 1;
    const r = k > durSamples ? Math.max(0, 1 - (k - durSamples) / relSamples) : 1;
    const env = a * r * Math.exp(-t * decay);
    const vib = vibrato ? 1 + vibrato * Math.sin(twoPi * vibRate * t) : 1;
    const f = freq * vib;
    let v = 0;
    for (let p = 0; p < partials.length; p++) {
      v += Math.sin(twoPi * f * (p + 1) * t) * partials[p];
    }
    if (detune) {
      v += Math.sin(twoPi * f * (1 + detune) * t + 0.7) * 0.35;
    }
    out[(s0 + k) % n] += v * env * amp;
  }
}

function noiseHit(out, start, dur, amp, decay, seed, bright = 0.5) {
  const n = out.length;
  const s0 = Math.floor(start * SR);
  const total = Math.max(1, Math.floor(dur * SR));
  let s = (seed >>> 0) || 1;
  let prev = 0;
  for (let k = 0; k < total; k++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const white = (s / 0xffffffff) * 2 - 1;
    // Crude high-pass: bright=1 is noise, bright=0 is darker/softer.
    const filtered = white - prev * (1 - bright);
    prev = white;
    const env = Math.exp(-(k / SR) * decay) * Math.min(1, k / Math.max(1, 0.002 * SR));
    out[(s0 + k) % n] += filtered * env * amp;
  }
}

const PRESETS = {
  piano: { attack: 0.006, release: 0.5, decay: 1.45, partials: [1, 0.32, 0.12, 0.05] },
  guitar: { attack: 0.004, release: 0.5, decay: 2.5, partials: [1, 0.45, 0.2, 0.08] },
  pluck: { attack: 0.003, release: 0.4, decay: 4.2, partials: [1, 0.28, 0.12, 0.05] },
  marimba: { attack: 0.003, release: 0.25, decay: 5.5, partials: [1, 0.18, 0.06] },
  bell: { attack: 0.003, release: 1.2, decay: 2.6, partials: [1, 0.3, 0.12, 0.06, 0.03] },
  musicbox: { attack: 0.002, release: 1.0, decay: 3.8, partials: [1, 0.22, 0.09, 0.04] },
  oud: { attack: 0.004, release: 0.45, decay: 3.3, partials: [1, 0.5, 0.26, 0.12, 0.06] },
  flute: {
    attack: 0.09,
    release: 0.35,
    decay: 0.85,
    partials: [1, 0.18, 0.06],
    vibrato: 0.006,
    vibRate: 5.2,
  },
  horn: { attack: 0.05, release: 0.4, decay: 1.1, partials: [1, 0.42, 0.25, 0.12] },
  handpan: { attack: 0.006, release: 1.0, decay: 2.2, partials: [1, 0.35, 0.14, 0.06] },
  pad: {
    attack: 0.7,
    release: 1.4,
    decay: 0.28,
    partials: [1, 0.25, 0.12, 0.06],
    vibrato: 0.003,
    vibRate: 3.8,
  },
  soft: { attack: 0.45, release: 1.2, decay: 0.5, partials: [1, 0.2, 0.08] },
  strings: {
    attack: 0.55,
    release: 1.2,
    decay: 0.34,
    partials: [1, 0.35, 0.18, 0.1, 0.05],
    vibrato: 0.004,
    vibRate: 4.4,
  },
  bass: { attack: 0.015, release: 0.35, decay: 1.1, partials: [1, 0.35, 0.08] },
};

// Melodic shapes: [beatOffset, chordToneIndex, octave, durationBeats]
const MELODY_SHAPES = [
  [
    [0, 0, 1, 1.2],
    [1.5, 2, 1, 0.8],
    [2.5, 1, 1, 1.2],
  ],
  [
    [0, 1, 1, 1],
    [1, 2, 1, 0.8],
    [2, 3, 1, 1],
    [3, 2, 1, 0.8],
  ],
  [
    [0, 2, 1, 0.9],
    [0.75, 1, 1, 0.7],
    [1.5, 0, 1, 1.4],
    [3, 2, 1, 0.9],
  ],
  [
    [0, 0, 1, 1.5],
    [2, 2, 1, 1],
    [2.75, 1, 1, 0.8],
    [3.5, 3, 1, 1],
  ],
];

// Accompaniment shapes: [beatOffset, chordToneIndex, octave, durationBeats]
const COMP_SHAPES = {
  arp: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((b, i) => [
    b,
    [0, 1, 2, 3, 2, 1, 2, 3][i],
    0,
    0.55,
  ]),
  broken: [
    [0, 0, 0, 1.2],
    [1, 1, 0, 1.2],
    [2, 2, 1, 1.2],
    [3, 3, 0, 1.2],
  ],
  sparse: [
    [0, 0, 0, 1.4],
    [1.5, 2, 1, 0.9],
    [2.5, 1, 0, 1.3],
  ],
  bounce: [
    [0, 0, 0, 0.45],
    [0.5, 1, 0, 0.4],
    [1.5, 2, 0, 0.45],
    [2, 3, 0, 0.45],
    [2.5, 1, 1, 0.4],
    [3.5, 2, 1, 0.45],
  ],
  pluck: [
    [0, 0, 0, 0.7],
    [0.75, 2, 0, 0.6],
    [1.5, 1, 1, 0.7],
    [2.25, 3, 0, 0.6],
    [3, 2, 1, 0.7],
  ],
  waltz: [
    [0, 0, 0, 0.9],
    [1, 1, 0, 0.8],
    [2, 2, 0, 0.8],
  ],
  bell: [
    [0, 1, 1, 1.2],
    [1.25, 2, 1, 1],
    [2.5, 3, 1, 1.3],
  ],
  fanfare: [
    [0, 0, 0, 0.45],
    [0.5, 1, 0, 0.4],
    [0.75, 2, 1, 0.6],
    [1.5, 3, 1, 0.5],
    [2, 2, 1, 0.5],
    [2.5, 1, 1, 0.7],
  ],
  groove: [
    [0, 0, 0, 0.45],
    [0.5, 2, 0, 0.4],
    [1.5, 1, 1, 0.45],
    [2, 3, 0, 0.45],
    [3, 2, 1, 0.4],
    [3.5, 1, 0, 0.45],
  ],
  melody: [
    [0, 0, 0, 0.9],
    [1, 1, 0, 0.9],
    [2, 2, 1, 0.9],
    [3, 1, 0, 0.9],
  ],
};

// ------------------------------------------------------------------ themes

// Chords are semitone offsets from the theme root; every theme has 4 bars.
const THEMES = [
  {
    name: 'love',
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      [0, 4, 7, 11],
      [-3, 0, 4, 7],
      [-7, -3, 0, 4],
      [-5, -1, 2, 7],
    ],
    bpms: [78, 88, 98, 70],
    patterns: ['arp', 'pluck', 'bounce', 'sparse'],
    leads: ['piano', 'guitar', 'bell', 'musicbox'],
    comps: ['guitar', 'piano', 'pluck', 'piano'],
    pads: ['pad', 'soft', 'pad', 'strings'],
    perc: ['none', 'shaker', 'none', 'none'],
    transpose: [0, 0, 2, -2],
  },
  {
    name: 'birthday',
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      [0, 4, 7, 12],
      [-7, -3, 0, 4],
      [-5, -1, 2, 7],
      [-3, 0, 4, 7],
    ],
    bpms: [120, 130, 112, 106],
    patterns: ['bounce', 'arp', 'fanfare', 'pluck'],
    leads: ['marimba', 'bell', 'pluck', 'piano'],
    comps: ['pluck', 'marimba', 'piano', 'guitar'],
    pads: ['soft', 'none', 'pad', 'soft'],
    perc: ['shaker', 'snap', 'shaker', 'kick'],
    transpose: [0, 2, -2, 0],
  },
  {
    name: 'eid',
    root: 62,
    scale: [0, 1, 4, 5, 7, 8, 10],
    chords: [
      [0, 3, 7, 10],
      [-4, 0, 3, 7],
      [-7, -4, 0, 3],
      [-5, -1, 2, 7],
    ],
    bpms: [82, 94, 76, 68],
    patterns: ['pluck', 'arp', 'broken', 'sparse'],
    leads: ['oud', 'pluck', 'handpan', 'bell'],
    comps: ['oud', 'pluck', 'handpan', 'oud'],
    pads: ['strings', 'pad', 'soft', 'strings'],
    perc: ['frame', 'none', 'frame', 'none'],
    transpose: [0, 0, -2, 2],
  },
  {
    name: 'sorry',
    root: 57,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      [0, 3, 7, 10],
      [-4, 0, 3, 7],
      [-9, -5, -2, 2],
      [-2, 2, 5, 9],
    ],
    bpms: [64, 74, 70, 82],
    patterns: ['sparse', 'broken', 'arp', 'pluck'],
    leads: ['piano', 'pluck', 'bell', 'guitar'],
    comps: ['piano', 'guitar', 'pluck', 'piano'],
    pads: ['pad', 'soft', 'strings', 'pad'],
    perc: ['none', 'none', 'none', 'shaker'],
    transpose: [0, -2, 2, 0],
  },
  {
    name: 'anniversary',
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      [0, 4, 7, 11],
      [-3, 0, 4, 7],
      [-7, -3, 0, 4],
      [-5, -1, 2, 5],
    ],
    bpms: [90, 80, 96, 72],
    patterns: ['waltz', 'waltz', 'broken', 'arp'],
    leads: ['piano', 'musicbox', 'bell', 'guitar'],
    comps: ['guitar', 'piano', 'musicbox', 'guitar'],
    pads: ['strings', 'pad', 'soft', 'strings'],
    perc: ['none', 'none', 'none', 'none'],
    transpose: [0, 2, -2, 0],
  },
  {
    name: 'thankyou',
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      [0, 4, 7, 11],
      [-7, -3, 0, 4],
      [-5, -1, 2, 7],
      [-3, 0, 4, 7],
    ],
    bpms: [98, 106, 86, 90],
    patterns: ['pluck', 'arp', 'broken', 'bounce'],
    leads: ['guitar', 'pluck', 'bell', 'piano'],
    comps: ['guitar', 'pluck', 'piano', 'guitar'],
    pads: ['pad', 'soft', 'pad', 'strings'],
    perc: ['shaker', 'none', 'shaker', 'none'],
    transpose: [0, 2, 0, -2],
  },
  {
    name: 'missyou',
    root: 62,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      [0, 3, 7, 10],
      [-4, 0, 3, 7],
      [-7, -4, 0, 3],
      [-5, -2, 2, 5],
    ],
    bpms: [72, 82, 66, 76],
    patterns: ['broken', 'arp', 'sparse', 'bell'],
    leads: ['piano', 'bell', 'pluck', 'musicbox'],
    comps: ['piano', 'pluck', 'guitar', 'bell'],
    pads: ['strings', 'pad', 'soft', 'strings'],
    perc: ['none', 'shaker', 'none', 'none'],
    transpose: [0, -2, 2, 0],
  },
  {
    name: 'congrats',
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      [0, 4, 7, 12],
      [-7, -3, 0, 4],
      [-5, -1, 2, 7],
      [-3, 0, 4, 7],
    ],
    bpms: [126, 134, 118, 114],
    patterns: ['fanfare', 'bounce', 'groove', 'arp'],
    leads: ['horn', 'bell', 'pluck', 'piano'],
    comps: ['piano', 'pluck', 'guitar', 'marimba'],
    pads: ['soft', 'pad', 'pad', 'strings'],
    perc: ['kick', 'snap', 'shaker', 'kick'],
    transpose: [0, 2, 0, -2],
  },
  {
    name: 'getwell',
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      [0, 4, 7, 11],
      [-3, 0, 4, 7],
      [-7, -3, 0, 4],
      [-5, -1, 2, 7],
    ],
    bpms: [86, 78, 74, 68],
    patterns: ['broken', 'sparse', 'pluck', 'broken'],
    leads: ['guitar', 'musicbox', 'flute', 'piano'],
    comps: ['guitar', 'bell', 'guitar', 'piano'],
    pads: ['pad', 'soft', 'pad', 'strings'],
    perc: ['none', 'none', 'none', 'none'],
    transpose: [0, 2, 0, -2],
  },
  {
    name: 'christmas',
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: [
      [0, 4, 7, 11],
      [-3, 0, 4, 7],
      [-7, -3, 0, 4],
      [-5, -1, 2, 5],
    ],
    bpms: [102, 94, 110, 82],
    patterns: ['bounce', 'waltz', 'bell', 'broken'],
    leads: ['bell', 'pluck', 'musicbox', 'piano'],
    comps: ['bell', 'pluck', 'musicbox', 'piano'],
    pads: ['strings', 'pad', 'soft', 'strings'],
    perc: ['shaker', 'none', 'shaker', 'none'],
    transpose: [0, 2, -2, 0],
  },
  {
    name: 'ramadan',
    root: 62,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      [0, 3, 7, 10],
      [-4, 0, 3, 7],
      [-7, -4, 0, 3],
      [-5, -1, 2, 7],
    ],
    bpms: [68, 64, 74, 60],
    patterns: ['pluck', 'sparse', 'broken', 'arp'],
    leads: ['oud', 'flute', 'handpan', 'piano'],
    comps: ['oud', 'handpan', 'pluck', 'piano'],
    pads: ['strings', 'soft', 'pad', 'strings'],
    perc: ['none', 'none', 'frame', 'none'],
    transpose: [0, 0, -2, 2],
  },
  {
    name: 'shabebarat',
    root: 57,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [
      [0, 3, 7, 10],
      [-4, 0, 3, 7],
      [-9, -5, -2, 2],
      [-2, 2, 5, 9],
    ],
    bpms: [64, 70, 68, 74],
    patterns: ['sparse', 'arp', 'broken', 'bell'],
    leads: ['piano', 'flute', 'bell', 'piano'],
    comps: ['piano', 'guitar', 'pluck', 'bell'],
    pads: ['strings', 'pad', 'soft', 'strings'],
    perc: ['none', 'none', 'none', 'none'],
    transpose: [0, 2, -2, 0],
  },
];

// ------------------------------------------------------------------ compose

function composeTrack(theme, variation, themeIndex) {
  const bpm = theme.bpms[variation];
  const beat = 60 / bpm;
  const pattern = theme.patterns[variation];
  const beatsPerBar = pattern === 'waltz' ? 3 : 4;
  const barSec = beat * beatsPerBar;
  const leadPreset = theme.leads[variation];
  const compPreset = theme.comps[variation];
  const padPreset = theme.pads[variation];
  const perc = theme.perc[variation];
  const transpose = theme.transpose[variation] ?? 0;
  const root = theme.root + transpose;
  const rotation = variation;

  const chords = theme.chords.map((chord) => chord.map((n) => root + n));
  const out = new Float32Array(Math.floor(LOOP_SECONDS * SR));
  const compShape = COMP_SHAPES[pattern];
  const leadOctave = leadPreset === 'bell' || leadPreset === 'musicbox' ? 2 : 1;

  const bars = Math.ceil(LOOP_SECONDS / barSec) + 1;
  for (let bar = 0; bar < bars; bar++) {
    const barStart = bar * barSec;
    if (barStart >= LOOP_SECONDS) break;
    const chord = chords[(bar + rotation) % chords.length];
    const low = chord[0] - 12;

    // Warm pad bed
    if (padPreset !== 'none') {
      const pad = PRESETS[padPreset];
      chord.forEach((note, i) => {
        tone(out, barStart, barSec * 0.94, midi(note - (i === 0 ? 12 : 0)), 0.042, pad);
      });
    }

    // Bass root
    tone(out, barStart, beat * (beatsPerBar === 3 ? 2.4 : 1.8), midi(low), 0.1, PRESETS.bass);
    if (beatsPerBar === 4) {
      tone(out, barStart + beat * 2, beat * 1.4, midi(low), 0.075, PRESETS.bass);
    }

    // Accompaniment pattern
    const comp = PRESETS[compPreset];
    compShape.forEach(([beatOffset, degree, octave, durBeats]) => {
      if (beatOffset >= beatsPerBar) return;
      const note = chord[degree % chord.length] + octave * 12;
      tone(out, barStart + beatOffset * beat, Math.max(0.16, durBeats * beat), midi(note), 0.09, comp);
    });

    // Lead melody
    const lead = PRESETS[leadPreset];
    const shape = MELODY_SHAPES[(bar * 3 + variation * 2 + themeIndex) % MELODY_SHAPES.length];
    shape.forEach(([beatOffset, degree, octave, durBeats], noteIdx) => {
      if (beatOffset >= beatsPerBar) return;
      // Occasionally borrow a passing tone from the theme scale for colour.
      const useScale = (bar + noteIdx + variation) % 5 === 4;
      const scaleDegree = theme.scale[(degree + bar + variation) % theme.scale.length];
      const note = useScale
        ? root + scaleDegree + leadOctave * 12
        : chord[degree % chord.length] + (octave + leadOctave - 1) * 12;
      tone(
        out,
        barStart + beatOffset * beat,
        Math.max(0.2, durBeats * beat),
        midi(note),
        0.13,
        lead,
      );
    });

    // Light percussion
    if (perc === 'shaker') {
      for (let b = 0; b < beatsPerBar * 2; b++) {
        noiseHit(out, barStart + b * beat * 0.5, 0.09, b % 2 === 0 ? 0.035 : 0.022, 38, 97 + bar * 13 + b, 0.9);
      }
    } else if (perc === 'snap') {
      for (const b of [1, 3]) {
        if (b < beatsPerBar) noiseHit(out, barStart + b * beat, 0.12, 0.075, 34, 211 + bar * 7 + b, 0.7);
      }
    } else if (perc === 'kick') {
      for (const b of [0, 2]) {
        if (b < beatsPerBar) {
          tone(out, barStart + b * beat, 0.22, midi(low - 12), 0.16, {
            attack: 0.002,
            release: 0.15,
            decay: 12,
            partials: [1, 0.15],
          });
        }
      }
    } else if (perc === 'frame') {
      for (const b of [0, 1.5, 2.5]) {
        if (b < beatsPerBar) {
          tone(out, barStart + b * beat, 0.18, midi(low), 0.11, {
            attack: 0.003,
            release: 0.22,
            decay: 8,
            partials: [1, 0.3, 0.1],
          });
          noiseHit(out, barStart + b * beat, 0.06, 0.02, 45, 401 + bar + b * 3, 0.5);
        }
      }
    }
  }

  // Circular echoes (wrap around the loop boundary for a seamless join).
  const d1 = Math.floor(0.23 * SR);
  const d2 = Math.floor(0.47 * SR);
  const dry = out.slice();
  const n = out.length;
  for (let i = 0; i < n; i++) {
    out[i] = dry[i] + dry[(i - d1 + n) % n] * 0.16 + dry[(i - d2 + n) % n] * 0.07;
  }

  // Soft normalise, leaving headroom for MP3 encoding.
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) {
    const gain = 0.82 / peak;
    for (let i = 0; i < n; i++) out[i] *= gain;
  }
  return out;
}

// Remove the old bundled loops (replaced by the per-theme catalog).
for (const old of ['tender.wav', 'playful.wav', 'night.wav', 'musicbox.wav']) {
  fs.rmSync(path.join(OUT, old), { force: true });
}

let trackIndex = 0;
for (let t = 0; t < THEMES.length; t++) {
  const theme = THEMES[t];
  for (let v = 0; v < 4; v++) {
    const src = TRACK_SRCS[trackIndex++];
    if (!src.startsWith(`/audio/${theme.name}/`)) {
      throw new Error(`Catalog order mismatch at ${src} (expected /audio/${theme.name}/...)`);
    }
    const samples = composeTrack(theme, v, t);
    // Catalog paths look like `/audio/<theme>/<slug>.mp3`; OUT is `client/public/audio`.
    writeMp3(src.replace(/^\/audio\//, ''), samples);
  }
}

// ------------------------------------------------------------------ UI sounds

{
  const n = Math.floor(0.22 * SR);
  const pop = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 620 * Math.exp(-t * 12) + 180;
    const env = Math.exp(-t * 22);
    pop[i] = Math.sin(2 * Math.PI * f * t) * env * 0.5;
  }
  writeWav('pop.wav', pop);
}
{
  const n = Math.floor(1.1 * SR);
  const chime = new Float32Array(n);
  tone(chime, 0, 0.5, 880, 0.2, { attack: 0.003, release: 0.9, decay: 3.5, partials: [1, 0.4, 0.2] });
  tone(chime, 0.09, 0.5, 1320, 0.12, { attack: 0.003, release: 0.9, decay: 4, partials: [1, 0.2] });
  tone(chime, 0.18, 0.5, 1760, 0.07, { attack: 0.003, release: 0.9, decay: 4.5, partials: [1] });
  writeWav('chime.wav', chime);
}
console.log('done');
