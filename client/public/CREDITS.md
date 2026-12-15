# Credits & Licences

Digital Envelope is assembled from free, openly licensed libraries and original generated assets. Nothing is hot-linked: fonts, audio, illustrations and sample imagery are bundled, generated locally or written as code. Every dependency below is free for commercial use under the listed licence.

## Runtime libraries

| Package | Licence | Use |
| --- | --- | --- |
| [React](https://react.dev/) / [React DOM](https://react.dev/) | MIT | UI runtime |
| [React Router](https://reactrouter.com/) | MIT | client routing (`/`, `/create`, `/e/:id`, `/s/:token`, `/x/*`, experience host/private routes) |
| [Vite](https://vitejs.dev/) | MIT | dev server & bundler |
| [TypeScript](https://www.typescriptlang.org/) | Apache-2.0 | type safety |
| [Tailwind CSS](https://tailwindcss.com/) | MIT | styling utilities |
| [Framer Motion](https://www.framer.com/motion/) | MIT | springs, gestures, layout animation |
| [lucide-react](https://lucide.dev/) | ISC | icon set |
| [canvas-confetti](https://github.com/catdad/canvas-confetti) | ISC | theme-tuned confetti (lazy-loaded) |
| [qrcode.react](https://github.com/zpao/qrcode.react) | ISC | share QR codes |
| [Express](https://expressjs.com/) | MIT | HTTP API + production static serving |
| [compression](https://github.com/expressjs/compression) | MIT | gzip/brotli response compression |
| [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) | MIT | local SQLite storage |
| [nanoid](https://github.com/ai/nanoid) | MIT | short IDs, sender/host/participant tokens |
| [multer](https://github.com/expressjs/multer) | MIT | multipart photo and voice-note upload |
| [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) | MIT | abuse protection on create/unlock/reply/experience endpoints |
| [zod](https://zod.dev/) | MIT | env config validation and every API input schema |
| [music-metadata](https://github.com/Borewit/music-metadata) | MIT | server-side duration reading for voice notes (magic-byte sniffing is our own code in `server/lib/mime.ts`) |
| [tsx](https://github.com/privatenumber/tsx) | MIT | TypeScript execution for the server |
| [concurrently](https://github.com/open-cli-tools/concurrently) | MIT | run API + Vite together in `npm run dev` |

## Development & test tooling (not shipped in the client bundle)

| Package | Licence | Use |
| --- | --- | --- |
| [Vitest](https://vitest.dev/) | MIT | unit tests (`tests/*.test.ts`) |
| [Playwright](https://playwright.dev/) | Apache-2.0 | mobile browser smoke tests and FPS measurement script |
| [ESLint](https://eslint.org/), [typescript-eslint](https://typescript-eslint.io/), [eslint-plugin-react-hooks](https://github.com/facebook/react) | MIT | linting |
| [Prettier](https://prettier.io/) | MIT | code formatting |
| [Lighthouse](https://github.com/GoogleChrome/lighthouse) | Apache-2.0 | performance measurements reported in the README (run via `npx`, not bundled) |

## Fonts (SIL Open Font License 1.1)

All fonts are self-hosted through [Fontsource](https://fontsource.org/) and redistributed under the SIL OFL:

- **Outfit** — Rodrigo Fuenzalida (UI sans)
- **Fraunces** — Undercase Type (display serif)
- **Caveat** — Impallari Type (handwriting; Love and Christmas default)
- **Dancing Script** — Impallari Type (handwriting)
- **Homemade Apple** — Font Diner (handwriting)
- **Kalam** — Indian Type Foundry (handwriting; Ramadan and Shab-e-Barat default, also Urdu/Nastaliq fallback)
- **Noto Nastaliq Urdu** — Google (Urdu script — loaded only when Urdu is detected)
- **Noto Naskh Arabic** — Google (Arabic script — loaded only with Urdu)

No new font families were added for the new themes or experiences; they reuse the OFL faces above. Emoji render with the operating system's emoji font (Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji); no emoji images are bundled.

## Audio

- `client/public/audio/*.wav` (`tender`, `playful`, `night`, `musicbox`, `pop`, `chime`) is **original synthesis** produced by `scripts/gen-audio.mjs` using plain sine/partial additive synthesis. It is released with this project as placeholder ambience — no third-party samples, loops or recordings are included, so there are no audio licensing obligations. Religious themes (Christmas, Ramadan, Shab-e-Barat) default to no music.
- Voice notes and voice replies are recorded by the sender in the browser (`MediaRecorder`) or uploaded by them; the app bundles no voice samples. The test scripts synthesize a short WAV tone in code at runtime.

To regenerate audio:

```bash
node scripts/gen-audio.mjs
```

## Sample & preview imagery

- The three "memory photos" inside each seeded sample envelope are generated at boot by `server/lib/placeholder.ts` — a small dependency-free PNG encoder drawing gradients, bokeh and a theme motif. They contain no photographs of real people and no stock imagery.
- Seeded preview content for every experience (shayari lines, wedding events, Shukriya notes, Secret Santa names, quiz questions, poll options, capsule letter) is original copy written for this project in `server/seedExperiences.ts`, created with generated IDs at boot. No stock content or third-party datasets are used.
- User photos are compressed in the browser to WebP (JPEG fallback) and stored locally under `uploads/`.

## Design, motion & illustrations

- Theme palettes, letter copy, layout, illustrations and all app code were written for this project and are released with it.
- Christmas, Ramadan and Shab-e-Barat backdrops (snowfall, string lights, lanterns, crescent, starfield, moon, shooting stars, `CandleRow`), the shared `<Candle>` component, surprise interactions, confetti palettes, the 10 experience pages and the `/x` hub art are original CSS/SVG/React code — no third-party illustrations, icon packs, Lottie files or stock footage are bundled. **No Lottie animations are used.**
- The WhatsApp Chat Recap runs entirely in the browser on files the user chooses; the app ships only a short original sample conversation string in `client/src/exp/ChatRecap.tsx`. “WhatsApp” is a trademark of its owner and is referenced only to describe the export format; this project is not affiliated with or endorsed by WhatsApp or Meta.
- The wedding invitation `.ics` file and time-capsule calendar reminders are generated client-side from plain text; no calendar library is bundled.

## Reporting

If you believe something here is mis-attributed, please open an issue with the file and source so it can be corrected.
