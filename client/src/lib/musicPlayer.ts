import { useCallback, useEffect, useRef, useState } from 'react';
import type { CustomMusic, LibraryMusic, MusicSelection } from '@shared/types';
import { libraryTrackSrc, serializeMusic, spotifyUri } from '@shared/music';
import { BACKGROUND_MUSIC_VOLUME } from './audioLevels';

export type MusicStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'blocked' | 'error';

export interface BackgroundMusicState {
  status: MusicStatus;
  playing: boolean;
  blocked: boolean;
  loading: boolean;
  toggle: () => void;
  start: () => void;
}

// ---------------------------------------------------------------------------
// Minimal ambient typings for the two lazy third-party IFrame APIs.
// ---------------------------------------------------------------------------

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume?(volume: number): void;
  destroy(): void;
  getPlayerState(): number;
}

interface YTPlayerEvent {
  data: number;
}

interface YTNamespace {
  Player: new (
    elementId: string,
    options: {
      width?: number | string;
      height?: number | string;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: YTPlayerEvent) => void;
        onError?: () => void;
      };
    },
  ) => YTPlayer;
}

interface SpotifyPlaybackEvent {
  data?: {
    isPaused?: boolean;
    isBuffering?: boolean;
    duration?: number;
    position?: number;
    playingURI?: string;
  };
}

interface SpotifyEmbedController {
  play(): void;
  pause(): void;
  resume(): void;
  destroy(): void;
  addListener(event: string, callback: (event: SpotifyPlaybackEvent) => void): void;
}

interface SpotifyIFrameApi {
  createController(
    element: HTMLElement,
    options: { uri: string; width?: number | string; height?: number | string },
    callback: (controller: SpotifyEmbedController) => void,
  ): void;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
    onSpotifyIframeApiReady?: (api: SpotifyIFrameApi) => void;
  }
}

// ---------------------------------------------------------------------------
// Lazy API loaders (scripts are fetched only when a custom link is actually
// opened, never while building or previewing static catalog tracks).
// ---------------------------------------------------------------------------

let ytApiPromise: Promise<YTNamespace> | null = null;
let spotifyApiPromise: Promise<SpotifyIFrameApi> | null = null;
let ytHostCounter = 0;

function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.YT && typeof window.YT.Player === 'function') return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const scriptSelector = 'script[data-de-yt-api]';
    const timer = window.setTimeout(() => {
      fail(new Error('YouTube player timed out'));
    }, 12000);

    const cleanup = () => {
      window.clearTimeout(timer);
      document.querySelector(scriptSelector)?.remove();
      ytApiPromise = null;
    };
    const fail = (err: Error) => {
      cleanup();
      reject(err);
    };

    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {
        previous?.();
      } catch {
        /* ignore third-party callback errors */
      }
      window.clearTimeout(timer);
      if (window.YT && typeof window.YT.Player === 'function') resolve(window.YT);
      else fail(new Error('YouTube player unavailable'));
    };

    let script = document.querySelector<HTMLScriptElement>(scriptSelector);
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.dataset.deYtApi = '1';
      script.onerror = () => fail(new Error('Could not load YouTube player'));
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function loadSpotifyApi(): Promise<SpotifyIFrameApi> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (spotifyApiPromise) return spotifyApiPromise;

  spotifyApiPromise = new Promise<SpotifyIFrameApi>((resolve, reject) => {
    const scriptSelector = 'script[data-de-spotify-api]';
    const timer = window.setTimeout(() => {
      fail(new Error('Spotify player timed out'));
    }, 12000);

    const cleanup = () => {
      window.clearTimeout(timer);
      document.querySelector(scriptSelector)?.remove();
      spotifyApiPromise = null;
    };
    const fail = (err: Error) => {
      cleanup();
      reject(err);
    };

    const previous = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = (api: SpotifyIFrameApi) => {
      try {
        previous?.(api);
      } catch {
        /* ignore third-party callback errors */
      }
      window.clearTimeout(timer);
      if (api && typeof api.createController === 'function') resolve(api);
      else fail(new Error('Spotify player unavailable'));
    };

    let script = document.querySelector<HTMLScriptElement>(scriptSelector);
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://open.spotify.com/embed/iframe-api/v1';
      script.async = true;
      script.dataset.deSpotifyApi = '1';
      script.onerror = () => fail(new Error('Could not load Spotify player'));
      document.head.appendChild(script);
    }
  });

  return spotifyApiPromise;
}

type StatusListener = (status: MusicStatus) => void;
type IsCancelled = () => boolean;

interface MusicController {
  /** Try to start/resume playback. Safe to call from a click or automatically. */
  play(): void;
  pause(): void;
  destroy(): void;
}

// Shared hidden 1x1 mount so third-party players never show a bulky frame.
function makeHiddenHost(kind: 'youtube' | 'spotify'): HTMLDivElement {
  const host = document.createElement('div');
  host.dataset.deMusicPlayer = kind;
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;z-index:-1;border:0;';
  document.body.appendChild(host);
  return host;
}

// ---------------------------------------------------------------------------
// HTMLAudioElement controller (catalog tracks + direct audio URLs)
// ---------------------------------------------------------------------------

async function createAudioController(
  selection: LibraryMusic | CustomMusic,
  onStatus: StatusListener,
  isCancelled: IsCancelled,
): Promise<MusicController | null> {
  if (isCancelled()) return null;
  const src = selection.kind === 'library' ? libraryTrackSrc(selection) : selection.url;
  const volume = BACKGROUND_MUSIC_VOLUME;
  if (!src) {
    onStatus('error');
    return null;
  }

  const audio = new Audio();
  audio.preload = 'auto';
  audio.loop = true;
  audio.volume = volume;
  audio.src = src;

  let destroyed = false;
  let playToken = 0;
  let blockTimer: number | null = null;

  const clearTimer = () => {
    if (blockTimer !== null) window.clearTimeout(blockTimer);
    blockTimer = null;
  };
  const onPlaying = () => {
    if (destroyed) return;
    clearTimer();
    onStatus('playing');
  };
  const onPause = () => {
    if (destroyed) return;
    clearTimer();
    onStatus('paused');
  };
  const onError = () => {
    if (destroyed) return;
    clearTimer();
    onStatus('error');
  };
  audio.addEventListener('playing', onPlaying);
  audio.addEventListener('pause', onPause);
  audio.addEventListener('error', onError);

  return {
    play() {
      if (destroyed) return;
      const token = ++playToken;
      clearTimer();
      onStatus('loading');
      blockTimer = window.setTimeout(() => {
        if (!destroyed && token === playToken && audio.paused) onStatus('blocked');
      }, 3200);
      void audio
        .play()
        .then(() => {
          if (destroyed || token !== playToken) return;
          clearTimer();
          onStatus('playing');
        })
        .catch((err: unknown) => {
          if (destroyed || token !== playToken) return;
          clearTimer();
          const name = (err as { name?: string } | null)?.name;
          if (name === 'NotAllowedError' || name === 'SecurityError') onStatus('blocked');
          else if (name === 'AbortError') {
            /* interrupted by a pause/destroy call */
          } else onStatus('error');
        });
    },
    pause() {
      if (destroyed) return;
      playToken++;
      clearTimer();
      try {
        audio.pause();
      } catch {
        /* ignore */
      }
      onStatus('paused');
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      playToken++;
      clearTimer();
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      try {
        audio.pause();
      } catch {
        /* ignore */
      }
      audio.removeAttribute('src');
      try {
        audio.load();
      } catch {
        /* ignore */
      }
    },
  };
}

// ---------------------------------------------------------------------------
// YouTube / YouTube Music controller via the lazy IFrame API
// ---------------------------------------------------------------------------

const YT_READY_TIMEOUT_MS = 2600;

async function createYouTubeController(
  selection: CustomMusic,
  onStatus: StatusListener,
  isCancelled: IsCancelled,
): Promise<MusicController | null> {
  onStatus('loading');
  let yt: YTNamespace;
  try {
    yt = await loadYouTubeApi();
  } catch {
    if (!isCancelled()) onStatus('error');
    return null;
  }
  if (isCancelled()) return null;

  const host = makeHiddenHost('youtube');
  const mount = document.createElement('div');
  const mountId = `de-yt-player-${++ytHostCounter}`;
  mount.id = mountId;
  host.appendChild(mount);

  let destroyed = false;
  let ready = false;
  let wantPlaying = true;
  let blockTimer: number | null = null;
  let player: YTPlayer | null = null;

  const clearTimer = () => {
    if (blockTimer !== null) window.clearTimeout(blockTimer);
    blockTimer = null;
  };
  const markPlaying = () => {
    if (destroyed) return;
    clearTimer();
    onStatus('playing');
  };
  const armReadyTimeout = () => {
    clearTimer();
    blockTimer = window.setTimeout(() => {
      if (destroyed || !wantPlaying) return;
      let state = -1;
      try {
        state = player?.getPlayerState() ?? -1;
      } catch {
        /* ignore */
      }
      // 1 = playing, 3 = buffering. Anything else means playback did not start.
      if (state !== 1 && state !== 3) onStatus('blocked');
    }, YT_READY_TIMEOUT_MS);
  };
  const startPlayback = () => {
    if (destroyed || !player || !ready || !wantPlaying) return;
    onStatus('loading');
    try {
      player.playVideo();
    } catch {
      onStatus('error');
      return;
    }
    // If the player is already playing, don't wait for the timeout.
    try {
      const state = player.getPlayerState();
      if (state === 1 || state === 3) {
        markPlaying();
        return;
      }
    } catch {
      /* ignore */
    }
    armReadyTimeout();
  };

  const playerVars: Record<string, string | number> = {
    autoplay: 0,
    controls: 0,
    disablekb: 1,
    fs: 0,
    iv_load_policy: 3,
    modestbranding: 1,
    playsinline: 1,
    rel: 0,
    loop: 1,
  };
  const options: ConstructorParameters<YTNamespace['Player']>[1] = {
    width: 1,
    height: 1,
    playerVars,
    events: {
      onReady: () => {
        if (destroyed) return;
        ready = true;
        try {
          player?.setVolume?.(Math.round(BACKGROUND_MUSIC_VOLUME * 100));
        } catch {
          /* ignore third-party volume errors */
        }
        if (wantPlaying) startPlayback();
      },
      onStateChange: (event) => {
        if (destroyed) return;
        const state = event.data;
        if (state === 1 || state === 3) {
          markPlaying();
        } else if (state === 2) {
          // Only report paused when the user asked to pause; otherwise a
          // paused/cued state during autoplay is resolved by the timeout.
          if (!wantPlaying) {
            clearTimer();
            onStatus('paused');
          }
        } else if (state === 0) {
          // Loop single videos / playlists that reached the end.
          if (wantPlaying) {
            try {
              player?.seekTo(0, true);
              player?.playVideo();
              armReadyTimeout();
            } catch {
              /* ignore */
            }
          }
        }
      },
      onError: () => {
        if (destroyed) return;
        clearTimer();
        onStatus('error');
      },
    },
  };

  if (selection.mediaKind === 'playlist' && selection.id) {
    playerVars.listType = 'playlist';
    playerVars.list = selection.id;
  } else if (selection.id) {
    options.videoId = selection.id;
  } else {
    host.remove();
    onStatus('error');
    return null;
  }

  try {
    player = new yt.Player(mountId, options);
  } catch {
    host.remove();
    if (!isCancelled()) onStatus('error');
    return null;
  }

  // Allow autoplay + keep the tiny frame out of the tab order/accessibility tree.
  const frame = host.querySelector<HTMLIFrameElement>('iframe');
  if (frame) {
    frame.setAttribute('allow', 'autoplay; encrypted-media');
    frame.setAttribute('tabindex', '-1');
    frame.setAttribute('title', 'Background music player');
  }

  return {
    play() {
      if (destroyed) return;
      wantPlaying = true;
      onStatus('loading');
      if (ready) startPlayback();
    },
    pause() {
      if (destroyed) return;
      wantPlaying = false;
      clearTimer();
      try {
        player?.pauseVideo();
      } catch {
        /* ignore */
      }
      onStatus('paused');
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      wantPlaying = false;
      clearTimer();
      try {
        player?.destroy();
      } catch {
        /* ignore */
      }
      player = null;
      mount.remove();
      host.remove();
    },
  };
}

// ---------------------------------------------------------------------------
// Spotify controller via the lazy official iFrame API
// ---------------------------------------------------------------------------

const SPOTIFY_READY_TIMEOUT_MS = 2800;

async function createSpotifyController(
  selection: CustomMusic,
  onStatus: StatusListener,
  isCancelled: IsCancelled,
): Promise<MusicController | null> {
  onStatus('loading');
  let api: SpotifyIFrameApi;
  try {
    api = await loadSpotifyApi();
  } catch {
    if (!isCancelled()) onStatus('error');
    return null;
  }
  if (isCancelled()) return null;
  if (!selection.id) {
    onStatus('error');
    return null;
  }

  const host = makeHiddenHost('spotify');
  const mount = document.createElement('div');
  host.appendChild(mount);

  let destroyed = false;
  let ready = false;
  let wantPlaying = true;
  let isPlaying = false;
  let hasStarted = false;
  let readyTimer: number | null = null;
  let blockTimer: number | null = null;
  let controller: SpotifyEmbedController | null = null;

  const clearTimers = () => {
    if (readyTimer !== null) window.clearTimeout(readyTimer);
    if (blockTimer !== null) window.clearTimeout(blockTimer);
    readyTimer = null;
    blockTimer = null;
  };
  const markPlaying = () => {
    if (destroyed) return;
    clearTimers();
    isPlaying = true;
    hasStarted = true;
    onStatus('playing');
  };
  const armBlockTimeout = () => {
    if (blockTimer !== null) window.clearTimeout(blockTimer);
    blockTimer = window.setTimeout(() => {
      if (destroyed || !wantPlaying || isPlaying) return;
      onStatus('blocked');
    }, SPOTIFY_READY_TIMEOUT_MS);
  };
  const startPlayback = () => {
    if (destroyed || !controller || !ready || !wantPlaying) return;
    isPlaying = false;
    onStatus('loading');
    try {
      // resume() starts playback if it was not started yet, or resumes it.
      controller.resume();
    } catch {
      onStatus('error');
      return;
    }
    armBlockTimeout();
  };

  // If the embed never signals ready, surface an error rather than hanging.
  readyTimer = window.setTimeout(() => {
    if (!destroyed && !ready) {
      clearTimers();
      onStatus('error');
    }
  }, 10000);

  try {
    api.createController(
      mount,
      { uri: spotifyUri(selection), width: 80, height: 80 },
      (embed) => {
        if (destroyed) {
          try {
            embed.destroy();
          } catch {
            /* ignore */
          }
          host.remove();
          return;
        }
        controller = embed;
        embed.addListener('ready', () => {
          if (destroyed) return;
          ready = true;
          hasStarted = false;
          isPlaying = false;
          if (readyTimer !== null) window.clearTimeout(readyTimer);
          readyTimer = null;
          if (wantPlaying) startPlayback();
        });
        embed.addListener('playback_started', () => {
          if (destroyed || !wantPlaying) return;
          markPlaying();
        });
        embed.addListener('playback_update', (event) => {
          if (destroyed) return;
          const data = event.data;
          if (!data) return;
          if (data.isPaused === false) {
            if (wantPlaying) markPlaying();
          } else if (data.isPaused === true) {
            isPlaying = false;
            // Only report paused for a user-initiated pause; otherwise the
            // timeout decides whether autoplay was blocked.
            if (!wantPlaying && hasStarted) onStatus('paused');
          }
        });
      },
    );
  } catch {
    clearTimers();
    host.remove();
    if (!isCancelled()) onStatus('error');
    return null;
  }

  return {
    play() {
      if (destroyed) return;
      wantPlaying = true;
      onStatus('loading');
      if (ready) startPlayback();
    },
    pause() {
      if (destroyed) return;
      wantPlaying = false;
      clearTimers();
      isPlaying = false;
      try {
        controller?.pause();
      } catch {
        /* ignore */
      }
      onStatus('paused');
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      wantPlaying = false;
      clearTimers();
      try {
        controller?.destroy();
      } catch {
        /* ignore */
      }
      controller = null;
      mount.remove();
      host.remove();
    },
  };
}

async function createController(
  selection: Exclude<MusicSelection, { kind: 'none' }>,
  onStatus: StatusListener,
  isCancelled: IsCancelled,
): Promise<MusicController | null> {
  if (selection.kind === 'library') {
    return createAudioController(selection, onStatus, isCancelled);
  }
  if (selection.provider === 'youtube' || selection.provider === 'youtube-music') {
    return createYouTubeController(selection, onStatus, isCancelled);
  }
  if (selection.provider === 'spotify') {
    return createSpotifyController(selection, onStatus, isCancelled);
  }
  return createAudioController(selection, onStatus, isCancelled);
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

interface Session {
  controller: MusicController | null;
  status: MusicStatus;
}

/**
 * Background music for an opened envelope. Nothing is loaded or played until
 * `active` is true (i.e. the envelope has been opened). The hook owns all
 * audio objects, iframes, timers and listeners and tears them down on change,
 * close or unmount.
 */
export function useBackgroundMusic(
  selection: MusicSelection,
  active: boolean,
): BackgroundMusicState {
  const [status, setStatus] = useState<MusicStatus>('idle');
  const statusRef = useRef<MusicStatus>('idle');
  const sessionRef = useRef<Session>({ controller: null, status: 'idle' });
  const selectionKey = selection.kind === 'none' ? 'none' : serializeMusic(selection);

  const applyStatus = useCallback((next: MusicStatus) => {
    statusRef.current = next;
    const session = sessionRef.current;
    session.status = next;
    setStatus(next);
  }, []);

  useEffect(() => {
    if (!active || selection.kind === 'none') {
      const empty: Session = { controller: null, status: 'idle' };
      sessionRef.current = empty;
      statusRef.current = 'idle';
      setStatus('idle');
      return;
    }

    let cancelled = false;
    const session: Session = { controller: null, status: 'loading' };
    sessionRef.current = session;
    statusRef.current = 'loading';
    setStatus('loading');

    const onStatus = (next: MusicStatus) => {
      if (cancelled || sessionRef.current !== session) return;
      session.status = next;
      statusRef.current = next;
      setStatus(next);
    };

    void createController(selection, onStatus, () => cancelled || sessionRef.current !== session)
      .then((controller) => {
        if (!controller) return;
        if (cancelled || sessionRef.current !== session) {
          controller.destroy();
          return;
        }
        session.controller = controller;
        controller.play();
      })
      .catch(() => {
        if (!cancelled && sessionRef.current === session) onStatus('error');
      });

    return () => {
      cancelled = true;
      const controller = session.controller;
      session.controller = null;
      try {
        controller?.destroy();
      } catch {
        /* ignore */
      }
      if (sessionRef.current === session) {
        sessionRef.current = { controller: null, status: 'idle' };
        statusRef.current = 'idle';
      }
    };
    // `selectionKey` captures the selection's content; selection object identity is irrelevant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey, active, applyStatus]);

  const start = useCallback(() => {
    const session = sessionRef.current;
    if (!session.controller) return;
    session.controller.play();
  }, []);

  const toggle = useCallback(() => {
    const session = sessionRef.current;
    const controller = session.controller;
    if (!controller) return;
    const current = statusRef.current;
    if (current === 'playing' || current === 'loading') controller.pause();
    else controller.play();
  }, []);

  return {
    status,
    playing: status === 'playing',
    blocked: status === 'blocked',
    loading: status === 'loading',
    toggle,
    start,
  };
}
