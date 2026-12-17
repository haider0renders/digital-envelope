import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const publicDir = path.join(root, 'client', 'public');
const manifestPath = path.join(publicDir, 'manifest.webmanifest');
const swPath = path.join(publicDir, 'sw.js');
const indexHtmlPath = path.join(root, 'client', 'index.html');

function readPngSize(file: string): { width: number; height: number } {
  const buf = fs.readFileSync(file);
  // PNG signature (8) + IHDR length/type (8), then width/height big-endian.
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('PWA manifest', () => {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    id: string;
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    theme_color: string;
    background_color: string;
    icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
    shortcuts?: Array<{ name: string; url: string; icons?: Array<{ src: string; sizes: string }> }>;
  };

  it('has the fields Chrome needs for installability', () => {
    expect(manifest.name).toBe('Digital Envelope');
    expect(manifest.short_name.length).toBeGreaterThan(0);
    expect(manifest.start_url.startsWith('/')).toBe(true);
    expect(manifest.scope).toBe('/');
    expect(['standalone', 'fullscreen', 'minimal-ui']).toContain(manifest.display);
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(manifest.id).toBe('/');
  });

  it('declares any + maskable PNG icons at 192 and 512', () => {
    const sizes = manifest.icons.map((icon) => `${icon.purpose ?? 'any'}:${icon.sizes}`);
    expect(sizes).toContain('any:192x192');
    expect(sizes).toContain('any:512x512');
    expect(sizes).toContain('maskable:512x512');

    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png');
      const file = path.join(publicDir, icon.src.replace(/^\//, ''));
      expect(fs.existsSync(file), `${icon.src} should exist`).toBe(true);
      const [w, h] = icon.sizes.split('x').map(Number);
      expect(readPngSize(file)).toEqual({ width: w, height: h });
    }
  });

  it('points its shortcut icons at real files', () => {
    for (const shortcut of manifest.shortcuts ?? []) {
      expect(shortcut.url.startsWith('/')).toBe(true);
      for (const icon of shortcut.icons ?? []) {
        const file = path.join(publicDir, icon.src.replace(/^\//, ''));
        expect(fs.existsSync(file), `${icon.src} should exist`).toBe(true);
      }
    }
  });
});

describe('PWA wiring', () => {
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const sw = fs.readFileSync(swPath, 'utf8');
  const main = fs.readFileSync(path.join(root, 'client', 'src', 'main.tsx'), 'utf8');

  it('links the manifest and touch icons from index.html', () => {
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('/icons/apple-touch-icon.png');
    expect(html).toContain('name="theme-color"');
    expect(html).toContain('name="mobile-web-app-capable"');
    const touch = path.join(publicDir, 'icons', 'apple-touch-icon.png');
    expect(readPngSize(touch)).toEqual({ width: 180, height: 180 });
  });

  it('registers the service worker only in production builds', () => {
    expect(main).toContain("import.meta.env.PROD");
    expect(main).toContain('registerServiceWorker');
  });

  it('precaches the app shell and never caches private or media routes', () => {
    for (const shellFile of [
      "'/'",
      "'/index.html'",
      "'/manifest.webmanifest'",
      "'/favicon.svg'",
      "'/icons/icon-192.png'",
      "'/icons/icon-512.png'",
    ]) {
      expect(sw).toContain(shellFile);
    }
    expect(sw).toContain("request.method !== 'GET'");
    expect(sw).toContain("path.startsWith('/api/')");
    expect(sw).toContain("path.startsWith('/uploads/')");
    expect(sw).toContain("path.startsWith('/audio/')");
    expect(sw).toContain("path === '/sw.js'");
    expect(sw).toContain('skipWaiting');
    expect(sw).toContain('clients.claim');
    expect(sw).toContain('caches.delete');
  });
});
