import { useSyncExternalStore } from 'react';
import type { MusicTrack } from '@shared/types';

type Sfx = 'pop' | 'chime';

const sfxCache = new Map<Sfx, HTMLAudioElement>();

class SoundEngine {
  private muted: boolean;
  private unlocked = false;
  private music: HTMLAudioElement | null = null;
  private track: MusicTrack = 'none';
  private listeners = new Set<() => void>();
  private fadeTimer: number | null = null;

  constructor() {
    this.muted = localStorage.getItem('de-muted') === '1';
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
    localStorage.setItem('de-muted', next ? '1' : '0');
    if (this.music) {
      if (next) this.fade(0, 160, () => this.music?.pause());
      else {
        this.music.volume = 0;
        void this.music.play().catch(() => {});
        this.fade(0.32, 600);
      }
    }
    this.emit();
  }

  /** Must be called from a user gesture (autoplay policies). */
  unlock() {
    this.unlocked = true;
    if (this.track !== 'none' && !this.muted) this.playMusic(this.track);
  }

  playMusic(track: MusicTrack) {
    if (track === 'none') {
      this.stopMusic();
      this.track = 'none';
      return;
    }
    this.track = track;
    if (!this.unlocked || this.muted) return;

    const src = `/audio/${track}.wav`;
    if (!this.music) {
      this.music = new Audio();
      this.music.loop = true;
      this.music.preload = 'auto';
      this.music.volume = 0;
    }
    if (!this.music.src.endsWith(src)) {
      this.music.src = src;
      this.music.currentTime = 0;
    }
    if (this.music.paused) {
      void this.music
        .play()
        .then(() => this.fade(0.32, 900))
        .catch(() => {});
    }
  }

  stopMusic() {
    if (this.fadeTimer) window.clearInterval(this.fadeTimer);
    if (this.music) {
      this.music.pause();
    }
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

  private fade(target: number, ms: number, done?: () => void) {
    if (!this.music) return;
    if (this.fadeTimer) window.clearInterval(this.fadeTimer);
    const el = this.music;
    const start = el.volume;
    const t0 = performance.now();
    this.fadeTimer = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      el.volume = start + (target - start) * p;
      if (p >= 1) {
        if (this.fadeTimer) window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        done?.();
      }
    }, 40);
  }
}

export const sound = new SoundEngine();

export function useMuted(): [boolean, (v: boolean) => void] {
  const muted = useSyncExternalStore(sound.subscribe, sound.getMuted, () => false);
  return [muted, (v: boolean) => sound.setMuted(v)];
}
