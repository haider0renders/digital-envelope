# Digital Envelope 💌

A mobile-first web app for sending **animated digital greeting envelopes** through short, temporary links — now with **voice notes**, **12 themes** (including Christmas, Ramadan and Shab-e-Barat) and a hub of **10 standalone shareable experiences** (shayari, Eidi box, wedding invitations, a Shukriya wall, Secret Santa, mini toys, a WhatsApp chat recap, a server-enforced time capsule, a friendship quiz and a swipe-to-vote decision maker).

Pick a theme, write a letter, add photos and an optional voice note, seal it with a little ritual (tap / press-and-hold / slide), and share one link. It opens with a flourish and then quietly disappears. Everything is bilingual (**English + Urdu with RTL**) and runs locally — no accounts, no cloud, no deployment required. It is also an installable PWA: Chrome/Edge can install it as an app from the address bar/menu, and the app shell opens offline.

Built with **React + Vite + TypeScript** on the front end and **Express + SQLite** on the back end. A quality-tier system (`high` / `medium` / `low`) keeps animations, particles, blur/shadows and audio waveforms inside a budget on slower phones.

**Live demo:** <https://hivelops.vercel.app> — hosted on Vercel (Hobby) with Supabase (Free) for Postgres and media storage. No account needed.

---

## Quick start

```bash
npm install
npm run dev
```

Then open the URL printed by Vite:

- Local: <http://localhost:5173>
- LAN: `http://<your-ip>:5173` (printed on start, e.g. `http://192.168.1.8:5173`)

> `npm run dev` starts **both** the API (`:8787`, bound to `0.0.0.0`) and the Vite dev server (`:5173`) together. Vite proxies `/api` and `/uploads` to the API.
>
> For a production check, run `npm run build` and open <http://localhost:8787> — the API server also serves the built `dist/client` app with an SPA fallback, gzip/brotli compression and immutable asset caching.

On boot the server seeds **one sample envelope per theme** plus **live preview records for every new experience** (30-day demo TTL by default; real envelopes keep their 1–24 h lifetime). Seeded experience links are shown on the `/x` hub under “Ready-made samples” and are also listed by `GET /api/x/samples`.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | API + client together (one command) |
| `npm run dev:server` | API only, watch mode (`tsx watch`) |
| `npm run dev:client` | Vite only |
| `npm run build` | Typecheck + production build to `dist/client` |
| `npm run preview` | Serve the built client via Vite preview |
| `npm run seed` | `tsx server/seed.ts` (seeding also runs automatically at server boot) |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm test` | Vitest unit suite (62 tests: derangement, chat parser, MIME sniffing, capsule maths, music catalog/validation, audio levels, PWA manifest/SW checks, terms gate) |
| `npm run test:e2e` | Playwright mobile smoke suite (20 tests) |
| `npm run test:api` | End-to-end API script — `node scripts/verify-experiences.mjs` (51 checks) |
| `npm run lint` | ESLint flat config (TypeScript + React Hooks) |
| `npm run format` / `format:check` | Prettier write / check |
| `node scripts/measure-fps.mjs` | Reads the `?perf=1` overlay under 4× CPU throttling (see [Performance](#performance--mobile-foundation)) |
| `node scripts/gen-icons.mjs` | Regenerates the original PWA/app icons in `client/public/icons/` from inline SVG (uses system Chrome via Playwright) |
| `node scripts/smoke.mjs` | Original envelope API smoke test (create → open → reply → sender, password, unlock, expiry, validation) |

> **Playwright note:** the first `npx playwright install` may fail on the FFmpeg component in restricted networks. The smoke suite only needs a browser — if the bundled Chromium is incomplete, use the system Chrome: `PW_CHANNEL=chrome npm run test:e2e` (PowerShell: `$env:PW_CHANNEL="chrome"; npm run test:e2e`). The default base URL is `http://127.0.0.1:5173` (override with `PW_BASE_URL`).

---

## What's inside

### Sender flow (`/create`)

An eight-step wizard, one clear thing per screen, with big touch targets and a persistent step counter. Drafts persist in `localStorage` (never the password value or photo bytes).

1. **Theme** — 12 moods, each with its own palette, ambient motion, particles, seal animation and surprise. Religious themes start with music off.
2. **Names** — who it's for / from, previewed on the envelope front (auto RTL for Urdu).
3. **Open method** — tap (1–5 taps), press-and-hold (~1.9 s ring), or slide the seal.
4. **Letter** — handwriting fonts (Caveat, Dancing Script, Homemade Apple, Kalam) with Urdu/Nastaliq auto-detection. Only the chosen handwriting face is downloaded; Nastaliq only loads when Urdu text is actually present.
5. **Photos** — up to 8, compressed **on-device** to max 1600 px WebP (JPEG fallback) at ~0.8 quality, with captions, reordering and delete. Server sniffs magic bytes and caps each file at 4 MB / 24 MB total.
6. **Extras** — background music (with an explicit “none” option; Christmas/Ramadan/Shab-e-Barat default to none and music is opt-in), expiry (1 / 5 / 10 / 24 h), optional password, optional unlock date & time, love meter (love theme).
7. **Voice note** — optional recording or audio upload (see [Voice notes](#voice-notes)).
8. **Review & live preview** — try the real receiver experience before sending, then create the link.

The result screen gives you the link with **copy**, **WhatsApp share**, a **QR code**, a link to open the real envelope, and the **secret sender page** link.

### Voice notes

**Recording & upload (builder step 7 and the receiver's reply box):**

- In-browser recording with `MediaRecorder`, capped at **60 s** for an envelope note and **30 s** for a reply. The mime type is negotiated from `audio/webm;codecs=opus`, `audio/webm`, `audio/mp4`, `audio/mp4;codecs=mp4a.40.2`, `audio/ogg;codecs=opus)` support, falling back to the browser default.
- Live timer, animated mic ring, **re-record** and **delete**; object URLs are revoked and the mic stream is stopped on unmount/delete.
- Or upload `mp3 / m4a / webm / ogg / wav` up to **2 MB**.
- If microphone permission is denied or unsupported, the recorder shows a friendly bilingual message and points to the upload option (no dead end).
- The server re-validates every voice upload from **magic bytes** (`OggS`, `RIFF…WAVE`, `ftyp`, `ID3`/MPEG frame sync, EBML/WebM) and reads the real duration with `music-metadata`. Client-reported duration is only used when a container carries none. Size ≤ 2 MB and duration ≤ 60 s / 30 s are enforced server-side.

**Playback (receiver):**

- The voice note appears as its own **step after the letter**, as a themed bubble with a glow ring. Tap to play at **100% volume**; the ring animates while playing. Background music stays at **50% volume**.
- On `high` and `medium` tiers the waveform is driven by a real **Web Audio `AnalyserNode`** sampled on the shared rAF loop; on `low` it is a pure CSS waveform (`waveform: 'css'` budget).
- Includes scrubbing, elapsed/total time and a `canPlayType` fallback when the browser cannot decode the recorded container (with a download link), plus bilingual error copy.
- On the **sender page**, a 30-second voice reply recorded by the receiver appears alongside text/emoji replies (deleted with the envelope and its files).

### Receiver flow (`/e/:id`)

- Sealed envelope with the chosen opening ritual, tap ripple and theme particles.
- **Handwriting reveal** line by line, per-line RTL, with a skip button.
- **Voice note step** after the letter (see above).
- **Polaroid album** — snap-scroll, captions, autoplay, full-screen viewer with pinch/double-tap zoom; only the first two images load eagerly, the rest are `loading="lazy"` with `decoding="async"`.
- **Theme surprise** — a different interactive moment per theme.
- **Reply** — pick a reaction emoji, write a note, and optionally attach a 30-second voice reply for the sender's private page.
- Live **time-left** chip, music toggle (starts after the first tap), replay, full EN/UR UI with RTL.
- Friendly **“flown away”** page for expired or invalid links, **password gate** and **unlock-at countdown** with automatic refresh.

### Sender page (`/s/:token`)

A private, unguessable page showing the envelope status, live expiry countdown and every reply (text, emoji and voice replies), with copy-link and open-envelope actions.

### Time Capsule (reuses the envelope pipeline)

The capsule is just an envelope with `kind: 'capsule'` and a server-computed window: choosing 1–365 days sets `unlockAt = now + days` and `expiresAt = unlockAt + 7 days`. Timed access returns HTTP 200 with `{ status: 'timed', teaser, unlockAt }` and **no letter, photos or voice** until the server clock passes `unlockAt`; after unlock the same `/e/:id` envelope opens normally. The capsule page also generates an `.ics` calendar reminder client-side.

---

## Themes

Twelve themes, each with its own palette, ambient backdrop, seal animation, default font, particle shape and surprise:

| Theme | Mood | Envelope / seal | Ambient | Surprise |
| --- | --- | --- | --- | --- |
| **Love** | Blush pink, warm cream | Heart seal beats, envelope floats | Rising hearts & sparkles | Hold to fill a liquid heart to the love meter |
| **Birthday** | Butter yellow, confetti | Seal wiggles, envelope bobs | Balloons, rotating sun rays | Light 5 candles (tap or blow into the mic) → confetti |
| **Eid** | Midnight blue, gold | Seal glows, gold stars, crescents | Lanterns, stars, skyline | Tap the gift box; lid flies off, note rises |
| **Sorry** | Rainy blue-grey | Seal “blinks” with the rain | Rain, drifting clouds, vignette | The “No” button keeps dodging; “Yes” stops the rain, sun + rainbow |
| **Anniversary** | Rose gold | Shimmer sweep across the seal | Floating rings, soft sparkles | Drag the two rings together |
| **Thank You** | Warm amber | Seal sways | Sun rays, floating petals/flowers | Tap to build a 5-flower bouquet in a vase |
| **Miss You** | Deep navy | Seal glows under stars | Moon, shooting stars, skyline | Tap the moon 3× to send wishes and shooting stars |
| **Congratulations** | Golden | Shine sweep on the seal | Sun rays, gold stars | Tap the trophy for fireworks |
| **Get Well Soon** | Sage & sunshine | Seal sways | Growing garden, sunbeams | Pop every bubble; flowers grow in the garden |
| **Christmas** 🎄 *(new)* | Deep pine green & warm gold | Shimmering gold seal over a pine envelope | Snowfall, string lights, stars | **Light the tree** — tap each bauble to wake the lights → festive burst |
| **Ramadan** 🌙 *(new)* | Midnight indigo & gold | Glowing gold seal | Crescent, hanging lanterns, stars, candle row | **Light the lanterns** — tap each lantern and make a quiet wish |
| **Shab-e-Barat** 🕯️ *(new)* | Night blue & pearl | Soft glowing seal | Full moon, dense starfield, shooting stars, candle row | **Light the candles** — one candle for every wish you are carrying |

- **Religious themes & sound:** Christmas, Ramadan and Shab-e-Barat default to `music: 'none'`; music (and the festive sound effects/celebrations that go with them) is **off unless the sender opts in** in the Extras step. The receiver can always mute.
- **Shared `<Candle>` component:** a single flickering candle is reused across the Ramadan and Shab-e-Barat backdrops and surprises. On `low` tier the flicker animation is disabled by CSS and the glow/shadow layers are dropped.
- **Surprise & celebration palette:** each theme has its own confetti/celebration colours in `client/src/lib/celebrate.ts`.
- **Seasonal banner:** `config/seasons.ts` holds month/day windows (Christmas: Nov 1 – Dec 31, shown now). The home hub features the active season automatically, linking to that theme's sample envelope when present (otherwise to `/create`). Adding a season is just a data entry.
- **Hub tiles:** `client/src/lib/hubTiles.ts` is the single source of truth for the 10 experience tiles used on both the home strip and the `/x` hub.

**Motion checklist (all themes):**

- [x] Spring-based transitions (stiffness ~300, damping ~14–30), no linear easing for UI.
- [x] Squash & stretch on seal taps, envelope bobs, card entrances.
- [x] 50–120 ms stagger between list/grid items and letter lines.
- [x] Tap ripple + 3–8 particles at the point of contact (global `TapFeedback`).
- [x] Ambient particle layer, budgeted by quality tier (≈40 / 20 / 8 particles) on a shared object-pooled canvas.
- [x] Burst particles from the seal, surprises and replies.
- [x] `prefers-reduced-motion` honoured: static particle field, no loops, instant reveals.
- [x] Optional haptics (`navigator.vibrate`) on tap, hold milestones and opening.
- [x] Urdu RTL layout and Nastaliq/Naskh typography throughout.

Reusable components live in `client/src/components/`: `<ParticleSystem>`, `<GlowSeal>`, `<Envelope3D>`, `<PercentRing>`, `<HeartFill>`, `<Rainbow>`, `<Lantern>`, `<Cake>`, `<Candle>`, `<VoiceRecorder>`, `<VoiceNotePlayer>`, `<ErrorBoundary>`, `<ThemeBackdrop>`, `<Album>`, `<ExpLayout>` and `surprises.tsx`.

---

## Experiences hub (`/x`)

Ten standalone, bilingual, temporary experiences. Every route is **lazy-loaded and wrapped in its own Error Boundary**; every server-backed kind reuses the shared `experiences` table, 7-character ids, 26-character secret/host tokens, expiry checks and the 3-minute cleanup job. “Live” views use **polling (5 s), never websockets**.

| # | Experience | Route | What it does | Host / private link & limits |
| --- | --- | --- | --- | --- |
| D1 | **Shayari Reveal** 📜 | `/x/shayari` → `/x/shayari/:id` | Pick a mood (Love / Longing / Eid / Friendship), write lines that reveal one at a time | Public link only · expiry default 7 days |
| D2 | **Eidi Box** 🎁 | `/x/eidi` → `/x/eidi/:id` | A gift box that opens with a note, or a **scratch card** the receiver rubs off | Public link only · expiry default 7 days |
| D3 | **Wedding Invitation** 💍 | `/x/wedding` → `/x/wedding/:id` | Couple, message, dress code and up to 4 events (Nikah / Mehndi / Barat / Walima) with dates, venues and map links | **Host page** `/x/wedding/:id/host?token=…` shows the RSVP list · RSVP = name, 1–20 guests, message · public view never exposes the guest list (only a count) · expiry default 14 days |
| D4 | **Shukriya Wall** 💐 | `/x/shukriya` → `/x/shukriya/:id` | A sealed thank-you wall: everyone adds notes **before** the reveal time; at reveal all notes open together | **Host page** `/x/shukriya/:id/host?token=…` lists notes and lets the host delete any · sealed public read returns 403 `{status:'locked', unlockAt, recipient, from, count}` · expiry = reveal + 7 days |
| D5 | **Secret Santa** 🎅 | `/x/santa` → `/x/santa/:id` | Add 3–30 participants and optional exclusion pairs; the host runs a fair **derangement** draw (no self-gifting, exclusions respected) | **Host page** `/x/santa/:id/host?token=…` is the only place the Draw button exists; after drawing it reveals private participant links `/x/santa/:id/p/:token`, each showing only that person’s match · undrawn participants see a “waiting” screen · expiry default 14 days |
| D6 | **Mini Toys** 🧸 | `/x/toys` | Four offline toys: chai counter (with daily reset), occasion countdown, Eidi wheel and dil ka meter | Client-only, no server record; state lives in `localStorage` (`de-toys-v1`) |
| D7 | **WhatsApp Chat Recap** 💬 | `/x/chat` | Drop a WhatsApp `.txt` export (≤ **20 MB**) — parsed **in-browser in a Web Worker** with date-format detection and multilingual message support; produces stats, a leaderboard-style summary and 9:16 story cards you can export as PNG (with an **anonymise names** toggle) | Client-only: the file never leaves the browser · parser is a pure module (`client/src/lib/chatParse.ts`) with a thin worker wrapper · worker terminated and object URLs revoked on unmount |
| D8 | **Time Capsule** 🕰️ | `/x/capsule`, `/x/capsule/:id`, opens at `/e/:id` | Write a letter to the future, sealed for **1–365 days**; server enforces the unlock time; includes an `.ics` reminder download | New capsules are shared as `/e/:id` (the server returns only a timed teaser until unlock); `/x/capsule/:id` is a countdown landing page with an `.ics` download (used by the seeded sample) · expiry = unlock + 7 days |
| D9 | **Friendship / Couple Quiz** 🧠 | `/x/quiz` → `/x/quiz/:id` | 5–15 multiple-choice questions; friends answer, get a score and appear on a live leaderboard (polls every 5 s) | **Host page** `/x/quiz/:id/host?token=…` shows answers and the full leaderboard · **cap 100 players** · public payload strips the answer key and exposes only the participant count · expiry default 7 days |
| D10 | **Decision Maker** 🎯 | `/x/decision` → `/x/decision/:id` | 2–12 options with emojis; receivers vote by swiping cards (one vote per device, changeable until close); results poll every 5 s; a tie spins a **spindle tiebreak** | **Host page** `/x/decision/:id/host?token=…` has the close-poll controls · default expiry **6 hours** (1–168 h allowed) · per-device votes deduplicated by a local device id |

Other hub details:

- `client/src/exp/*.tsx` pages use a small inline `L(en, ur)` helper for long copy plus shared dictionary keys, so every legal/UI string is bilingual.
- All form inputs are validated client-side and again on the server with **Zod** on every API input (lengths, bounds, enums, integer ranges).
- Host and participant links use secret tokens in the query string; the server compares them strictly and never returns a host token from a public endpoint.
- Seeded previews cover every variant: shayari, Eidi box, Eidi scratch card, wedding (with 2 RSVPs and 4 events), sealed Shukriya wall, open Shukriya wall (3 notes), Secret Santa (4 people, one exclusion pair), quiz (5 questions, 3 seeded players), open poll (4 options, 4 votes) and a sealed capsule (+30 days). They are listed live by `GET /api/x/samples` and on the `/x` hub.

---

## Performance & mobile foundation

### Quality tiers

`client/src/lib/perf.tsx` picks a tier at boot from `navigator.hardwareConcurrency`, `deviceMemory`, `saveData`, `prefers-reduced-motion`, and small-screen heuristics:

| Budget | `high` | `medium` | `low` |
| --- | --- | --- | --- |
| Ambient particles | 40 | 20 | 8 |
| Canvas DPR cap | 1.5 | 1.25 | 1 |
| Backdrop blur / heavy blur layers | allowed | disabled | disabled |
| Soft shadows / glows | allowed | disabled | disabled |
| Voice waveform | real `AnalyserNode` | real `AnalyserNode` | CSS waveform |
| Motion extras (decor CSS loops, candle flicker) | full | reduced kill-list | full kill-list |

- **URL overrides:** `?quality=low|medium|high` wins over detection. When an explicit override is present, auto-downgrade is disabled (so measurements are deterministic).
- **Auto-downgrade:** a 2-second FPS monitor on the shared rAF loop lowers the tier once when FPS drops below threshold; it **never upgrades** mid-session/animation. A `low` tier stays `low`.
- **`?perf=1` overlay:** a tiny fixed badge (dismissible, `aria-label="Hide performance overlay"`) showing `fps`, `tier`, particle count and DPR cap; shows `auto-downgraded` when the monitor stepped in.
- The active tier is mirrored to `html[data-tier="…"]`; CSS in `client/src/index.css` strips backdrop blur, shadows, large blur-3xl decor, rays/balloons/sway/pulse loops, snow, string-lights, candle flicker and shooting stars on medium/low.
- **One shared rAF loop** (`client/src/lib/raf.ts`) drives all canvas effects, FPS sampling and analyser sampling — no per-component loops, **object-pooled particles** (no per-frame allocation, no per-frame `setState`), and loops pause when the tab is hidden or the canvas is off-screen.
- **Memory hygiene:** rAF callbacks and listeners are cancelled, object URLs revoked, media tracks stopped and `AudioContext`s closed on unmount (recorder, player, cake mic, chat recap worker).
- **Error boundaries** wrap every lazy experience route and the receiver experience tree, with a bilingual fallback.

### Installable app (PWA)

- Hand-rolled, dependency-free PWA: [`client/public/manifest.webmanifest`](client/public/manifest.webmanifest), [`client/public/sw.js`](client/public/sw.js) and original PNG icons in `client/public/icons/` (generated by `node scripts/gen-icons.mjs`).
- Chrome/Edge offer **Install Digital Envelope** from the address bar/menu once the app is served over HTTPS (or localhost). When `beforeinstallprompt` fires, the home page also shows a bilingual **Install app** pill; it hides once installed or running standalone. Manifest shortcuts open `/create` directly.
- The service worker registers **only in production builds** (`import.meta.env.PROD`), so Vite dev never serves a stale shell. It precaches the shell (document, manifest, favicon, icons), uses network-first for navigations with the cached shell as the offline fallback, cache-first for hashed `/assets/*` and public icons, and removes old `de-*` caches on activate.
- **Never cached:** `/api/*`, `/uploads/*`, `/audio/*`, `/sw.js`, non-GET requests, cross-origin requests and range requests. Envelope data, photos, voice notes and music are always fetched from the network.
- Hosting headers for `/sw.js` (`Cache-Control: no-cache`, `Service-Worker-Allowed: /`), `/manifest.webmanifest` (`application/manifest+json`, `no-cache`) and `/icons/*` are set in both `vercel.json` and the Express static server.
- `tests/pwa.test.ts` checks manifest fields, real PNG icon dimensions, index.html wiring, production-only registration and the service worker's cache exclusions.

### First-visit Terms & Conditions gate

- A new visitor (no saved acceptance) gets a compact, centred, bilingual (EN/UR, RTL-aware) Terms & Conditions modal before any route renders — the app stays unmounted behind it until **I Agree** is tapped.
- **Accept** saves `{ accepted: true, version, acceptedAt }` to `localStorage` under `terms_accepted` and unlocks immediately. **Decline** keeps the gate closed and shows a polite notice. Outside clicks and Escape cannot dismiss it; focus is trapped and body scroll is locked while the modal is open.
- Copy covers media/voice storage, retention period, respectful use and shared-link privacy. Everything editable — **version**, **retention days** (rendered into the copy as `{days}`), storage key and EN/UR text — lives in [`client/src/lib/terms.ts`](client/src/lib/terms.ts); the modal UI is [`client/src/components/TermsGate.tsx`](client/src/components/TermsGate.tsx). Bump `version` to re-prompt everyone after changing the terms.
- The gate is client-side only, so raw HTML is unchanged for link-preview crawlers; static Open Graph/Twitter tags live in `client/index.html`. Transitions animate only `opacity`/`transform` and respect `prefers-reduced-motion`.
- `tests/terms.test.ts` covers acceptance storage, version mismatches, clearing and copy interpolation.

### Loading, fonts, media & caching

- **Route-level code splitting:** `Builder`, `View`, `Sender` and `Experiences` are `React.lazy`; the ten experience pages are separate dynamic imports; `canvas-confetti` and the chat Web Worker load on demand.
- **Initial production JS is ~122.5 kB gzip** (`index-*.js`, 370 kB raw) plus **~12.6 kB gzip CSS** — under the ~200 kB gzip target. Largest lazy chunk is `Experience` at 31.95 kB gzip (Builder 15.97 kB gzip); individual experience pages are 2.5–5.3 kB gzip. The chat worker is 4.8 kB raw.
- **Fonts:** self-hosted via Fontsource (OFL), `font-display: swap`, variable Outfit + Fraunces for the UI. Handwriting fonts are split into per-font dynamic CSS imports loaded only for the chosen font; Noto Nastaliq Urdu + Naskh Arabic load only when Urdu text is detected. No Lottie animations are used (nothing to budget there).
- **Images:** user photos are re-encoded on-device to WebP (JPEG fallback), album images use `loading="lazy"` / `decoding="async"` (first two eager for the reveal), with async decode.
- **Audio:** `<audio preload="metadata" playsInline>`; background music (library, custom direct audio and YouTube embeds) plays at **50%** volume, while voice notes and voice replies play at **100%** (`client/src/lib/audioLevels.ts`). Only the UI's small synthesized WAV ambience is bundled and music never autoplays before a gesture.
- **Server:** gzip/brotli via `compression`, hashed `/assets/*` served `Cache-Control: public, max-age=31536000, immutable`, envelope/experience data and `/api/samples` always `no-store` (+ `nosniff`). The production service worker caches only the app shell, hashed assets and icons — never API responses, uploads, audio, or non-GET requests.

### Measured results (Lighthouse 13.8.0, production build on `http://127.0.0.1:8787`)

Method: Lighthouse CLI mobile preset, 360×640 viewport, DPR 2, **4× CPU slowdown**, default **Slow 4G** throttling (`--only-categories=performance`, `--chrome-flags="--headless=new"`). Numbers vary by run; ranges reflect actual recorded runs.

| Page | Tier | Perf | FCP | LCP | TBT | CLS | Speed Index |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` home | auto | 73 | 1.6 s | 2.2 s | 1,240 ms | 0 | 2.6 s |
| `/` home | `?quality=high` | 78 | 1.6 s | 2.3 s | 770 ms | 0.002 | 2.9 s |
| `/` home | `?quality=low` | 97 | 1.6 s | 2.5 s | 90 ms | 0 | 1.8 s |
| `/e/PjVHTtz` (Christmas) | `?quality=high` | 69 | 0.8 s | 2.9 s | 1,360 ms | 0 | 3.3 s |
| `/e/PjVHTtz` (Christmas) | auto | 93 | 0.8 s | 2.9 s | 150 ms | 0 | 2.1 s |
| `/e/PjVHTtz` (Christmas) | `?quality=low` (3 runs) | 89–94 | 0.8–1.1 s | 2.9–3.5 s | 80–130 ms | 0 | 1.8–2.8 s |
| `/x` hub | `?quality=low` | 97 | 1.7 s | 2.1 s | 90 ms | 0.001 | 1.7 s |

Initial network transfer on Slow 4G: `index-*.js` 124,991 B, CSS 12,556 B, Outfit woff2 32,752 B, Fraunces woff2 36,904 B. Main-thread cost on `high` is dominated by the animated home/receiver experience; forcing `low` cuts TBT by ~85–94% and lifts Perf from 69–78 to 89–97.

### FPS under 4× CPU throttling (`node scripts/measure-fps.mjs`, headless Chrome via Playwright, 360×640 DPR 2)

| Route | Tier | Avg FPS | Min FPS |
| --- | --- | --- | --- |
| `/?quality=high&perf=1` | high | 59 | 57 |
| `/?quality=low&perf=1` | low | 59 | 57 |
| `/e/PjVHTtz?quality=high&perf=1` | high | 59 | 57 |
| `/e/PjVHTtz?quality=low&perf=1` | low | 59 | 57 |

### Targets and honest status

- **Frame rate:** target ≥ 30 fps on the `low` tier. Measured ~59 fps average / 57 fps minimum even under 4× CPU throttling on desktop Chrome with mobile emulation — comfortably above target.
- **LCP < 2.5 s:** home meets it on auto/high (2.2–2.3 s); home on forced `low` is borderline (2.5 s); the receiver's LCP is **2.9–3.5 s** (Lighthouse perf still 89–94 on low/auto). The LCP element is text that must wait on the initial JS chunk plus the lazy `View`/`Experience` chunks and webfont on Slow 4G. That receiver gap is real, not hidden.
- **Before/after note:** a true pre-retrofit Lighthouse baseline was not captured before the performance work landed, so this README does not invent one. Instead it reports the worst case (`?quality=high`, full effects) against `auto` and `?quality=low` on the same build and hardware. The forced-high runs are the closest available proxy for “old behaviour” (same visuals, unbounded for the device): moving to auto/low cuts TBT from 0.8–1.4 s to 80–150 ms and raises Perf by 15–28 points while keeping identical content, and repeated runs show no regression across tiers.
- **Remaining opportunities:** the receiver's initial JS chain + two UI webfonts set the LCP floor on Slow 4G. Preloading the lazy `View` chunk or inlining critical hero text/font metrics would be the next step; the per-experience chunks are already small.

---

## Architecture

```
config/
  seasons.ts         seasonal home banner data (Christmas active Nov 1 – Dec 31)
shared/
  types.ts           shared types, LIMITS, theme ids, experience kinds
  experiences.ts     JSON shapes for each experience kind
  storage.ts         StorageAdapter interface (shared by client docs & server)
server/
  index.ts           Express API, rate limits, compression, static uploads, cleanup, /healthz, LAN URLs
  config.ts          Zod-validated env config
  db.ts              SQLite schema + versioned migrations (better-sqlite3, WAL)
  storage/           LocalStorageAdapter — the only disk/SQL implementation
  experiences.ts     all /api/x experience routes (Zod validation, host secrets, quotas)
  seed.ts            one sample envelope per theme (+ generated placeholder photos)
  seedExperiences.ts live preview records for every new experience + /api/x/samples data
  sampleContent.ts   sample letter/name copy per theme
  lib/               crypto (scrypt, nanoid), validate (Zod + cleanText), mime (audio/image
                     magic bytes), media (disk guard, duration), derange (fair Secret Santa),
                     capsule (unlock window maths), logs (JSON lines), placeholder PNG generator
client/
  src/themes/        registry + 12 theme configs (palette, particles, ambient, seal, music)
  src/components/    envelope, particles, album, letter, surprises, Candle, voice recorder/player,
                     ExpLayout, ErrorBoundary, UI primitives
  src/exp/           10 lazy experience pages (Shayari, Eidi, Wedding, Shukriya, Santa, Toys,
                     ChatRecap, Capsule, Quiz, Decision)
  src/pages/         Home, Builder, View, Sender, Experiences (/x hub + nested routes)
  src/lib/           api, experiences client, perf tiers, raf scheduler, fonts, recorder,
                     chatParse, sound, i18n (EN/UR), image compression, celebrate, hubTiles,
                     pwa (install prompt + SW registration)
  src/workers/       chatRecap.worker.ts (thin wrapper over chatParse)
  src/main.tsx       providers (ErrorBoundary, I18n, Perf) + PerfOverlay + prod SW registration
  public/            manifest.webmanifest, sw.js, icons/ (PWA), favicon.svg, audio/
tests/               Vitest unit suites (incl. pwa.test.ts) + Playwright e2e/smoke.spec.ts
scripts/             gen-audio, gen-icons, smoke, verify-experiences, measure-fps
```

### Storage seam

All persistence goes through `shared/storage.ts`:

```ts
interface StorageAdapter {
  saveEnvelope(e: EnvelopeRecord): Promise<void>;
  getEnvelope(id: string): Promise<EnvelopeRecord | null>;
  getEnvelopeBySenderToken(token: string): Promise<EnvelopeRecord | null>;
  deleteEnvelope(id: string): Promise<void>;
  savePhoto(envelopeId: string, photoId: string, data: Buffer, mime: string): Promise<string>;
  deletePhoto(url: string): Promise<void>;
  saveVoice(envelopeId: string, data: Buffer, mime: string): Promise<string>;
  deleteVoice(url: string): Promise<void>;
  deleteExpired(now?: number): Promise<number>;
  saveReply(reply: Reply): Promise<void>;
  getReplies(envelopeId: string): Promise<Reply[]>;
  saveExperience(x: ExperienceRecord): Promise<void>;
  getExperience(id: string): Promise<ExperienceRecord | null>;
  updateExperience(x: ExperienceRecord): Promise<void>;
  deleteExperience(id: string): Promise<void>;
  deleteExpiredExperiences(now?: number): Promise<number>;
  countExperiences(): Promise<number>;
  setSample(theme: string, id: string): Promise<void>;
  getSamples(): Promise<{ theme: string; id: string }[]>;
  deleteSample(theme: string): Promise<void>;
  close(): void;
}
```

Swapping to Supabase/S3/R2 means writing one new adapter and changing the single instantiation in `server/index.ts` or `api/index.ts`; route handlers never touch SQL or the filesystem. A Supabase (Postgres + Storage) adapter ships in `server/storage/SupabaseStorageAdapter.ts` for the hosted deployment described below, while local dev keeps SQLite. Schema changes are versioned migrations in `server/db.ts` (v1 envelopes/replies/photos, v2 voice notes, replies with voice, experiences, capsules, samples), so existing databases and links keep working after an upgrade.

### Configuration (environment)

All values are parsed and validated with Zod in `server/config.ts` at boot (invalid values exit with a message). Defaults work out of the box.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` / `production` / `test` |
| `PORT` | `8787` | API (and production static) port |
| `HOST` | `0.0.0.0` | Bind address — LAN preview works by default |
| `DATA_DIR` | `server/data` | SQLite database directory |
| `UPLOAD_DIR` | `uploads` | Photos + voice note files |
| `DB_PATH` | `<DATA_DIR>/envelopes.db` | Explicit SQLite file override |
| `PUBLIC_BASE_URL` | *(derived)* | Public origin used when building share links behind a proxy |
| `SUPABASE_URL` | — | Hosted only: your Supabase project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | — | Hosted only: server-side Supabase `service_role` key (never expose to the client) |
| `SUPABASE_STORAGE_BUCKET` | `envelopes` | Hosted only: public Storage bucket for photos and voice notes |
| `MAX_DISK_MB` | `2048` | Disk guard: refuse uploads when project data exceeds this |
| `MIN_FREE_MB` | `300` | Disk guard: refuse uploads when free disk space is below this |
| `ENABLE_PWA`, `LOG_PRETTY` | - | Parsed and reserved (`ENABLE_PWA` is not wired; the service worker is always registered in production builds; logs are always JSON lines) |

### Deploy free: Vercel (Hobby) + Supabase (Free)

The local app keeps using SQLite with zero setup. For a hosted deployment, the same Express routes run as one Vercel Function (`api/index.ts`) and persist everything through `SupabaseStorageAdapter` (`server/storage/SupabaseStorageAdapter.ts`): envelope/experience metadata in Postgres, photos and voice notes in a public Storage bucket. No server sleeps and no paid services are required.

1. **Create a Supabase project** (Free plan) and open **SQL Editor**. Paste and run [`supabase/schema.sql`](./supabase/schema.sql). It creates the four tables (`envelopes`, `replies`, `samples`, `experiences`), enables RLS with no client policies, grants access to `service_role`, creates the public `envelopes` storage bucket, and asks PostgREST to reload its schema.
2. **Copy credentials** from **Project Settings -> API Keys**: the project URL and the `service_role` secret (legacy JWT or `sb_secret_...` both work). Keep them server-side only.
3. **(Optional) Seed demo samples before the first request** using the project env vars in your shell (they are read from the environment and never committed):
   ```bash
   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<service-role-key> npm run seed:cloud
   ```
   The deployed function also seeds lazily on the first `/api/samples`, `/api/x/samples` or health request, and cleans up expired rows at most every 5 minutes per instance.
4. **Import the GitHub repo into Vercel** (Hobby plan). `vercel.json` supplies the build (`npm run build`), output directory (`dist/client`), function entry (`api/index.ts`, 60 s max duration), API/SPA rewrites and immutable asset caching.
5. **Add Vercel environment variables** (Production, and Preview if desired): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=envelopes`, and optionally `PUBLIC_BASE_URL=https://hivelops.vercel.app` (share links also derive the origin per request). Redeploy after changing variables.
6. **Verify** `https://hivelops.vercel.app/healthz` returns `ok: true`, then create → open → reply on an envelope and check `/x` samples. Media URLs point at `…/storage/v1/object/public/envelopes/…`.
7. **Domains.** Production is served from `https://hivelops.vercel.app` (Project → Settings → Domains). The earlier `timeline-envelops.vercel.app` address stays attached as an alias so links shared before the rename keep working.

Hosted caveats: Vercel Functions cap a single request body at about **4.5 MB**. The builder compresses each photo in the browser (WebP, max 1600 px) and allows up to 10 photos / 24 MB for local runs, so a hosted create with several large photos can hit the platform limit before the app's own 24 MB guard; the envelope limit on Vercel is therefore effectively smaller (keep total upload under ~4.5 MB). Local SQLite mode is unchanged and still supports the full 24 MB.

### API

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/healthz` | Liveness, uptime, server clock, disk guard state, experience count (507 when the disk guard is tripped) |
| `GET` | `/api/health` | Liveness + server clock |
| `POST` | `/api/envelopes` | Multipart create (`payload` JSON + `photos[]` + optional `voice`, or `capsuleDays` for a capsule) |
| `GET` | `/api/envelopes/:id` | Access state: `ok` / `locked` / `timed` / `expired` / `invalid` (200 with `status: 'timed'` + teaser while a capsule is sealed) |
| `POST` | `/api/envelopes/:id/unlock` | Password check |
| `POST` | `/api/envelopes/:id/replies` | Reaction + message (emoji allow-list) |
| `POST` | `/api/envelopes/:id/voice-replies` | Multipart 30 s voice reply (magic bytes + duration validated) |
| `GET` | `/api/sender/:token` | Private sender view + replies (incl. voice replies) |
| `GET` | `/api/samples` | Seeded demo envelopes (one per theme; `x:` experience rows filtered out) |
| `GET` | `/api/x/samples` | Live preview links for every seeded experience sample, with host links |
| `POST` | `/api/x/:kind` | Create an experience (`shayari`, `eidi`, `wedding`, `shukriya`, `santa`, `quiz`, `decision`); returns public + host URLs |
| `GET` | `/api/x/:kind/:id` | Sanitised public view; sealed Shukriya returns 403 `{status:'locked', unlockAt, …}`; quiz strips answers; wedding hides the RSVP list; santa exposes no assignments |
| `POST` | `/api/x/wedding/:id/rsvp` | Add an RSVP (name, 1–20 guests, optional message) |
| `GET` | `/api/x/wedding/:id/host?token=…` | Private host view with the RSVP list |
| `POST` | `/api/x/shukriya/:id/messages` | Add a note while the wall is still sealed |
| `GET` | `/api/x/shukriya/:id/host?token=…` | Private host view with all notes |
| `DELETE` | `/api/x/shukriya/:id/messages/:messageId?token=…` | Host deletes a note |
| `POST` | `/api/x/santa/:id/draw?token=…` | Host-only fair derangement draw; returns private participant links (idempotent) |
| `GET` | `/api/x/santa/:id/host?token=…` | Host view (participants + links, never assignments) |
| `GET` | `/api/x/santa/:id/p/:token` | Participant’s private match, or `{status:'waiting'}` before the draw |
| `POST` | `/api/x/quiz/:id/answer` | Submit answers → score + leaderboard (cap 100 players) |
| `GET` | `/api/x/quiz/:id/leaderboard` | Polled leaderboard (top 50) |
| `GET` | `/api/x/quiz/:id/host?token=…` | Host view with answer key |
| `POST` | `/api/x/decision/:id/vote` | One vote/change per device |
| `POST` | `/api/x/decision/:id/close?token=…` | Host closes the poll |
| `GET` | `/uploads/:file` | Uploaded photos + voice files (no directory listing, `nosniff`) |

Static `/assets/*` in production is served with immutable caching, SPA routes fall back to `index.html`, and unknown `/api/*` paths return JSON 404. All API input is validated with Zod or explicit validators; text is stripped of control characters and bidi overrides, length-capped and escaped by React.

---

## Testing & quality

- **Unit tests — Vitest (`npm test`, 37 passing):**
  - `tests/derange.test.ts` — Secret Santa derangement distribution/validity, exclusion handling, impossibility detection, `pairKey`.
  - `tests/chatParse.test.ts` — WhatsApp header regexes (24 h, AM/PM, brackets, dash/dot dates, bidi marks), multilingual names/messages, media omission, emoji grapheme counting, streak/day-hour stats and summary.
  - `tests/mime.test.ts` — audio and image magic-byte sniffing (valid, truncated, spoofed headers).
  - `tests/capsule.test.ts` — capsule window maths, bounds, open-state transitions.
- **API end-to-end — `npm run test:api` (51 checks passing):** `scripts/verify-experiences.mjs` spins up real records on a running server and exercises every experience kind, RSVP/auth failures, Santa draw & private links, quiz scoring/leaderboard, sealed and open Shukriya walls, decision votes/close, capsule locking/bounds, voice uploads (valid, fake magic bytes rejected, >2 MB rejected), voice replies and sample themes.
- **Browser smoke — Playwright mobile (`mobile-chrome` project, Pixel 5 emulation, 20 tests passing):** home hub + seasonal banner + tiles, builder theme picker with new themes, all 11 `/x` routes, experience-hub live samples, chat recap sample parse, decision poll creation through the UI, receiver sample load, language toggle (`lang="ur"`), quality override/`?perf=1`, and `/x/does-not-exist` fallback. Console/page errors fail every test. See the `PW_CHANNEL=chrome` note under [Scripts](#scripts).
- **FPS measurement — `node scripts/measure-fps.mjs [baseUrl]`:** opens routes with `?perf=1` under CDP `Emulation.setCPUThrottlingRate: 4`, reads the overlay across several samples and prints average/min FPS.
- **Lighthouse:** CLI 13.8.0, mobile preset with 4× CPU and Slow 4G (numbers above).
- **Static checks:** `npm run typecheck` (strict TS, clean), `npm run lint` (0 errors; remaining warnings are non-blocking `no-explicit-any`/unused/unused-deps notes in older components), `npm run format:check` (Prettier-clean). ESLint flat config covers TypeScript + React Hooks rules; `.prettierrc.json` is the single style source.
- **Responsive sizes:** generated placeholder samples are fixed PNGs from the dependency-free writer; real user photos are WebP at up to 1600 px with `loading="lazy"`/`decoding="async"` — there is no CDN/image-resizer in a local app, so no `srcset` pipeline is shipped.

---

## Security, privacy & operations

- Envelope and experience IDs use a 7-character nanoid alphabet without look-alike characters (`0/O`, `1/l/I`); sender/host/participant tokens are 26 characters (`crypto`-secure nanoid).
- Passwords are hashed with **scrypt** (`node:crypto`) and compared in constant time.
- All text goes through `cleanText` (control characters and bidi overrides stripped, hard length caps) and is rendered by React; reply emoji are checked against a fixed allow-list (client and server lists kept in sync).
- Photo uploads are limited to 8 files / 4 MB each / 24 MB total; **real MIME type is sniffed from magic bytes**, not the client header. Voice uploads are capped at 2 MB / 60 s (30 s for replies) and verified from magic bytes plus `music-metadata` duration.
- **Zod validation on every API input:** envelope payloads, unlock/reply bodies, every experience create/RSVP/vote/answer/draw body, and the server env config.
- **Rate limits** (`express-rate-limit`): envelopes create 30/h, unlock 40/10 min, replies 30/10 min, experience create 24/h, experience submissions (RSVP, notes, Santa draw, quiz answers) 60/10 min, votes 120/10 min; JSON bodies capped at 256 kB.
- **Quotas:** one envelope has ≤ 8 photos and one voice note; experiences are bounded — wedding ≤ 500 RSVPs, Shukriya wall ≤ 300 notes, Secret Santa 3–30 participants, quiz 5–15 questions and **100 players**, decision 2–12 options, capsules 1–365 days.
- **Expiry enforcement:** every read checks `expiresAt`/`unlockAt` against the server clock (capsules never return letter/photos/voice early — even if the device clock is changed); a cleanup job runs every 3 minutes and at boot, deleting expired envelopes with their photos/replies/voice files and expired experiences.
- **Disk guard:** `/healthz` and create endpoints call `checkDisk` against `MAX_DISK_MB` / `MIN_FREE_MB`; writes are refused with HTTP 507 when tripped.
- **Headers & caching:** `no-store` on envelope/experience data and samples, `nosniff`, `SAMEORIGIN` frame policy, restrictive permissions policy, immutable hashed assets, gzip/brotli responses.
- **Structured logs:** one JSON line per event (`ts`, `level`, `message`, plus request method/path/status/ms, startup info, cleanup counts, disk-guard warnings, unhandled errors) via `server/lib/logs.ts`.
- **Bilingual UI:** every new label, button, helper note and legal/privacy string ships in English and Urdu (RTL), including the experience pages' long copy via a local `L(en, ur)` helper. Server API error messages are English strings shown inside those bilingual layouts, and the client maps common failure cases to local copy.
- **No websockets, no game servers, no real-time multiplayer:** all “live” features are HTTP polling (5 s) or one-shot requests.

This is a local demo, not a hardened production service: there is no auth for the sender/host pages beyond their secret links, there are no user accounts, and SQLite + uploads live under `server/data` and `uploads/` (git-ignored).

---

## Preview & sample data

The server seeds these automatically on boot (and refreshes expired ones); IDs below are from the current seed. Live copies: `GET /api/samples` and `GET /api/x/samples`.

### Sample envelopes — one per theme

| Theme | Link | Preview notes |
| --- | --- | --- |
| Christmas | `/e/PjVHTtz` | New theme, music off by default, bauble surprise |
| Ramadan | `/e/jZ4XfJR` | New theme, lantern surprise |
| Shab-e-Barat | `/e/q2Ntumc` | New theme, candle surprise |
| Love | `/e/FtpWBiq` | Original sample, love meter |
| Birthday | `/e/SUkXJ2H` | Original sample, candles/mic surprise |
| Eid | `/e/dUiumei` | Original sample, gift box surprise |
| Sorry | `/e/gj5YGVt` | Original sample, dodging “No” button |
| Anniversary | `/e/3wk4NFy` | Original sample |
| Thank You | `/e/gFJQw3a` | Original sample |
| Miss You | `/e/pD6i3zu` | Original sample |
| Congratulations | `/e/bgPx6Xu` | Original sample |
| Get Well Soon | `/e/6F3PfNk` | Original sample |

Example: `http://localhost:5173/e/PjVHTtz`.

### Experience previews (also one-click from the `/x` hub → “Ready-made samples”)

| Sample | Public URL | Host / private URL | Notes |
| --- | --- | --- | --- |
| Shayari reveal | `/x/shayari/kE76say` | — | Love mood, 4 lines |
| Eidi box | `/x/eidi/Jc2NETy` | — | Tap-to-open box |
| Eidi scratch card | `/x/eidi/fKLmKNk` | — | Scratch mode |
| Wedding invitation | `/x/wedding/RPDBy4i` | `/x/wedding/RPDBy4i/host?token=fVtKjkptHCM47jP8Td6KLGk2b3` | 4 events (+13…+16 days), 2 RSVPs seeded |
| Shukriya wall (sealed) | `/x/shukriya/ALJcQw9` | `/x/shukriya/ALJcQw9/host?token=KW9aehDqH7YiUhPd5y26wc5XVH` | Reveals in 3 days; add notes now |
| Shukriya wall (open) | `/x/shukriya/JZ4avrQ` | `/x/shukriya/JZ4avrQ/host?token=CyCa7EzCFGqkZ6vdEfEUcmCSBR` | Already revealed with 3 notes |
| Secret Santa | `/x/santa/Qjci5w6` | Host: `/x/santa/Qjci5w6/host?token=pNZStuxkNkDSF4npTsYUCPn9V6` | 4 people, p1↔p2 excluded, not yet drawn — run the draw from the host page |
| Friendship quiz | `/x/quiz/xiK6jwL` | `/x/quiz/xiK6jwL/host?token=vTfwchUbrjv8KPB3Fg3qTzSWCW` | 5 questions, 3 seeded players |
| Decision poll | `/x/decision/Ne2af9H` | `/x/decision/Ne2af9H/host?token=PuAHYpyxiQgR4NscqZ2cSgSrQ5` | 4 options, 4 votes |
| Time capsule | `/x/capsule/3xkTR6x` | — | Sealed +30 days; opens at `/e/3xkTR6x`, expires unlock + 7 days |

Example: `http://localhost:5173/x/shayari/kE76say` (swap `localhost` for your LAN IP when testing from a phone). Client-only experiences: `/x/toys` and `/x/chat`; the hub lives at `/x`.

> Need a password/timed/Urdu receiver test envelope? Create one in `/create`, or run `npm run test:api` / `scripts/smoke.mjs` against the running server to generate fresh records. Any records created by those scripts are ordinary expiry-bound demo data and are cleaned up automatically.

---

## Assets & credits

See [CREDITS.md](./CREDITS.md) (also served at `/CREDITS.md`). In short:

- Fonts are bundled locally via Fontsource under the SIL OFL 1.1 (Outfit, Fraunces, Caveat, Dancing Script, Homemade Apple, Kalam, Noto Nastaliq Urdu, Noto Naskh Arabic).
- Music and UI sounds are **original synthesis** generated by `scripts/gen-audio.mjs` — no third-party audio licensing.
- Sample photos are generated at boot with a tiny built-in PNG writer; the new themes, candles, backdrops and surprise art are original code/CSS, so no stock images or new third-party assets were added.
- Icons: lucide-react (ISC). Confetti: canvas-confetti (ISC — the package itself is ISC). QR: qrcode.react (ISC).
- New runtime packages: `compression`, `zod`, `music-metadata`; dev/test tooling: Vitest, Playwright, ESLint + typescript-eslint + eslint-plugin-react-hooks, Prettier. Full licence table in CREDITS.

To regenerate audio: `node scripts/gen-audio.mjs`.

---

## Notes & limitations

- Real envelopes expire after 1/5/10/24 hours; experience records have their own limits (above) and capsules expire 7 days after unlocking. Samples use a 30-day demo TTL (a sealed Shukriya sample reseeds itself 10 days after its +3-day reveal), so the demo stays usable while real content keeps its short life.
- Music starts only after the first user gesture (browser autoplay rules) and can be muted; the preference is remembered. Religious themes default to no music — the sender must opt in.
- Photos are compressed in the browser, so very old browsers without `canvas.toBlob('image/webp')` fall back to JPEG. Voice recording needs `MediaRecorder` + `getUserMedia`; unsupported browsers can still upload an audio file, and voice playback falls back when `canPlayType` rejects a container.
- The receiver's Lighthouse LCP on Slow 4G + 4× CPU is above the 2.5 s target (see [Targets and honest status](#targets-and-honest-status)); home and the hub meet it. True pre-retrofit Lighthouse baselines were not captured — comparisons use forced `?quality=high` vs `auto`/`?quality=low`.
- There is no real-time multiplayer (polling only), no accounts, and no remote push notifications by design. The PWA service worker caches only the app shell, icons and hashed assets so the app opens offline; envelope content always requires the network.
- The app is designed around a ~360–390 px viewport but scales up to desktop; builder and experience forms remain single-column on purpose.
- The interface ships in English and Urdu (RTL) only; Urdu content is auto-detected for Nastaliq/Naskh typography.
