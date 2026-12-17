import { useSyncExternalStore } from 'react';

type Sfx = 'pop' | 'chime';

const sfxCache = new Map<Sfx, HTMLAudioElement>();

/**
 * Tiny UI sound engine (pop / chime only). Background music is handled
 * separately by `useBackgroundMusic`, so nothing here plays on its own.
 */
class SoundEngine {
  private muted: boolean;
  private unlocked = false;
  private listeners = new Set<() => void>();

  constructor() {
    try {
      this.muted = localStorage.getItem('de-muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getMuted = () => this.muted;

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  setMuted(next: boolean) {
    this.muted = next;
    try {
      localStorage.setItem('de-muted', next ? '1' : '0');
    } catch {
      /* storage blocked */
    }
    this.emit();
  }

  /** Must be called from a user gesture (autoplay policies for UI sounds). */
  unlock() {
    this.unlocked = true;
  }

  sfx(kind: Sfx) {
    if (this.muted || !this.unlocked) return;
    let base = sfxCache.get(kind);
    if (!base) {
      base = new Audio(`/audio/${kind}.wav`);
      base.preload = 'auto';
      sfxCache.set(kind, base);
    }
    try {
      const clone = base.cloneNode(true) as HTMLAudioElement;
      clone.volume = kind === 'pop' ? 0.16 : 0.3;
      void clone.play().catch(() => {});
    } catch {
      /* ignore */
    }
  }
}

export const sound = new SoundEngine();

export function useMuted(): [boolean, (v: boolean) => void] {
  const muted = useSyncExternalStore(sound.subscribe, sound.getMuted, () => false);
  return [muted, (v: boolean) => sound.setMuted(v)];
}
