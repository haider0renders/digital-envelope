import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

// Original app icon: a warm envelope with a heart seal. Rendered from SVG so
// the artwork stays crisp and the PNGs can be regenerated at any size.
// Usage: node scripts/gen-icons.mjs
const OUT_DIR = path.resolve('client/public/icons');

function iconSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f9e9df"/>
      <stop offset="0.55" stop-color="#f8d7df"/>
      <stop offset="1" stop-color="#f2bfd0"/>
    </linearGradient>
    <linearGradient id="paper" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="#fffaf4"/>
      <stop offset="1" stop-color="#f7dfce"/>
    </linearGradient>
    <linearGradient id="flap" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fbe8da"/>
      <stop offset="1" stop-color="#f1cdbd"/>
    </linearGradient>
    <radialGradient id="seal" cx="0.35" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#e57b95"/>
      <stop offset="0.55" stop-color="#c94f6d"/>
      <stop offset="1" stop-color="#a73858"/>
    </radialGradient>
  </defs>

  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="88" cy="84" r="150" fill="#fff8ef" opacity="0.28"/>
  <circle cx="452" cy="452" r="190" fill="#e79ab4" opacity="0.18"/>

  <g>
    <ellipse cx="256" cy="404" rx="164" ry="24" fill="#7c3a52" opacity="0.14"/>
    <rect x="88" y="154" width="336" height="238" rx="34" fill="url(#paper)" stroke="#5b2c45" stroke-opacity="0.14" stroke-width="7"/>
    <path d="M88 188 L256 306 L424 188 L424 214 L256 332 L88 214 Z" fill="#e9b8ac" opacity="0.34"/>
    <path d="M88 188 L256 306 L424 188" fill="none" stroke="#d59a94" stroke-opacity="0.5" stroke-width="8" stroke-linejoin="round"/>
    <path d="M112 376 L214 294" stroke="#d59a94" stroke-opacity="0.38" stroke-width="8" stroke-linecap="round"/>
    <path d="M400 376 L298 294" stroke="#d59a94" stroke-opacity="0.38" stroke-width="8" stroke-linecap="round"/>
    <path d="M88 154 L256 282 L424 154" fill="url(#flap)" opacity="0.96"/>
    <path d="M88 154 L256 282 L424 154" fill="none" stroke="#5b2c45" stroke-opacity="0.1" stroke-width="7" stroke-linejoin="round"/>

    <circle cx="256" cy="296" r="58" fill="url(#seal)" stroke="#fff3ea" stroke-opacity="0.55" stroke-width="7"/>
    <circle cx="238" cy="278" r="16" fill="#fff4ee" opacity="0.24"/>
    <path d="M256 326 C 231 305, 216 291, 216 272 C 216 256, 229 246, 242 246 C 249 246, 254 250, 256 255 C 258 250, 263 246, 270 246 C 283 246, 296 256, 296 272 C 296 291, 281 305, 256 326 Z" fill="#fff7ef"/>

    <g fill="#fff4e8" opacity="0.9">
      <path d="M126 112 l7 18 18 7 -18 7 -7 18 -7 -18 -18 -7 18 -7 z"/>
      <path d="M398 104 l5 14 14 5 -14 5 -5 14 -5 -14 -14 -5 14 -5 z" opacity="0.75"/>
      <path d="M416 338 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4 z" opacity="0.7"/>
    </g>
  </g>
</svg>`;
}

const sizes = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'icon-maskable-512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
];

fs.mkdirSync(OUT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
  for (const { file, size } of sizes) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent}svg{display:block}</style></head><body>${iconSvg(size)}</body></html>`,
      { waitUntil: 'load' },
    );
    const target = path.join(OUT_DIR, file);
    await page.screenshot({
      path: target,
      clip: { x: 0, y: 0, width: size, height: size },
      omitBackground: true,
    });
    console.log(`wrote ${path.relative(process.cwd(), target)} (${size}x${size})`);
  }
} finally {
  await browser.close();
}
