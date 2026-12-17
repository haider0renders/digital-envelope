import { useSyncExternalStore } from 'react';

/** Chromium's non-standard install prompt event (not in lib.dom.d.ts yet). */
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export interface InstallState {
  /** The browser fired `beforeinstallprompt` and we have a deferred prompt. */
  canInstall: boolean;
  /** Already running as an installed app (or installed this session). */
  installed: boolean;
}

const STANDALONE_QUERIES = [
  '(display-mode: standalone)',
  '(display-mode: minimal-ui)',
  '(display-mode: window-controls-overlay)',
];

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (iosStandalone) return true;
  if (typeof window.matchMedia === 'function') {
    return STANDALONE_QUERIES.some((q) => window.matchMedia(q).matches);
  }
  return false;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedThisSession = false;

const listeners = new Set<() => void>();
let snapshot: InstallState = { canInstall: false, installed: false };

function refreshSnapshot(): void {
  const installed = installedThisSession || detectStandalone();
  const next: InstallState = { canInstall: deferredPrompt !== null && !installed, installed };
  if (next.canInstall !== snapshot.canInstall || next.installed !== snapshot.installed) {
    snapshot = next;
  }
}

function notify(): void {
  refreshSnapshot();
  listeners.forEach((listener) => listener());
}

if (typeof window !== 'undefined') {
  refreshSnapshot();

  // Capture the prompt as early as possible so a route-level button can use it
  // later instead of losing the event before React mounts.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedThisSession = true;
    notify();
  });

  if (typeof window.matchMedia === 'function') {
    for (const query of STANDALONE_QUERIES) {
      const media = window.matchMedia(query);
      const onChange = () => notify();
      if (typeof media.addEventListener === 'function') media.addEventListener('change', onChange);
      else if (typeof media.addListener === 'function') media.addListener(onChange);
    }
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): InstallState {
  return snapshot;
}

const SERVER_SNAPSHOT: InstallState = { canInstall: false, installed: false };

function getServerSnapshot(): InstallState {
  return SERVER_SNAPSHOT;
}

export function useInstallPrompt(): InstallState & {
  /** Show the browser's install prompt. Resolves true when the user accepts. */
  install: () => Promise<boolean>;
} {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  async function install(): Promise<boolean> {
    const event = deferredPrompt;
    if (!event) return false;
    // A deferred prompt can only be used once.
    deferredPrompt = null;
    notify();
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === 'accepted') {
        installedThisSession = true;
        notify();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  return { ...state, install };
}

/** Register the production service worker (never run in Vite dev). */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  const register = () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error) => {
      console.warn('[pwa] service worker registration failed', error);
    });
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
