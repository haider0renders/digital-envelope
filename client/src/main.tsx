import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

// Base UI fonts are bundled locally (no hot-linking). Handwriting + Nastaliq
// faces are lazy-loaded on demand from ./lib/fonts.ts.
import '@fontsource-variable/outfit';
import '@fontsource-variable/fraunces';

import './index.css';
import App from './App';
import { I18nProvider } from './lib/i18n';
import { PerfProvider, PerfOverlay } from './lib/perf';
import { sound } from './lib/sound';
import { registerServiceWorker } from './lib/pwa';

// PWA: module import above already captures `beforeinstallprompt` early.
// Only register the service worker in production builds so Vite dev never
// serves a cached shell.
if (import.meta.env.PROD) registerServiceWorker();

// Some browsers only allow audio after a real gesture. Unlock once, globally.
if (typeof window !== 'undefined') {
  const unlock = () => {
    sound.unlock();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PerfProvider>
      <I18nProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </I18nProvider>
      <PerfOverlay />
    </PerfProvider>
  </StrictMode>,
);
