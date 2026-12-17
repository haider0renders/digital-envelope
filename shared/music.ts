import { getCatalogTrack } from './musicCatalog.js';

// ---------------------------------------------------------------------------
// Background-music selection model shared by the client and the server.
//
// The database keeps music in a single TEXT column, so a selection is stored
// as `'none'` or as compact JSON. Legacy track names from older versions
// (`tender`, `playful`, `night`, `musicbox`) degrade to "no music" instead of
// breaking existing envelopes.
// ---------------------------------------------------------------------------

export type MusicProvider = 'spotify' | 'youtube' | 'youtube-music' | 'audio';

/** What kind of media a custom link points at. */
export type CustomMediaKind = 'track' | 'album' | 'playlist' | 'video' | 'audio';

export interface NoneMusic {
  kind: 'none';
}

export interface LibraryMusic {
  kind: 'library';
  /** Catalog id, see shared/musicCatalog.ts */
  trackId: string;
}

export interface CustomMusic {
  kind: 'custom';
  provider: MusicProvider;
  mediaKind: CustomMediaKind;
  /** Canonical URL (never contains tracking params or credentials). */
  url: string;
  /** Provider media id when the provider uses one (Spotify/YouTube). */
  id?: string;
}

export type MusicSelection = NoneMusic | LibraryMusic | CustomMusic;

export const NO_MUSIC: NoneMusic = Object.freeze({ kind: 'none' });

/** Old bundled track names. Accepted on input and stored data, mapped to none. */
export const LEGACY_MUSIC_TRACKS = ['tender', 'playful', 'night', 'musicbox'] as const;

export type CustomMusicParseError = 'empty' | 'invalid-url' | 'unsupported' | 'credentials' | 'insecure';

export type CustomMusicParseResult =
  | { ok: true; value: CustomMusic }
  | { ok: false; error: CustomMusicParseError };

export type MusicSelectionError = 'invalid-selection' | 'library-not-found' | 'custom-url';

export type MusicSelectionResult =
  | { ok: true; value: MusicSelection }
  | { ok: false; error: MusicSelectionError; message: string };

const MAX_MUSIC_URL_LENGTH = 2048;
const SPOTIFY_ID_RE = /^[A-Za-z0-9]{22}$/;
const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{6,100}$/;
const AUDIO_EXT_RE = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i;

const SPOTIFY_KINDS = new Set<CustomMediaKind>(['track', 'album', 'playlist']);
const SPOTIFY_HOSTS = new Set(['open.spotify.com', 'play.spotify.com', 'www.spotify.com', 'spotify.com']);
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);
const YOUTU_BE_HOSTS = new Set(['youtu.be', 'www.youtu.be']);

export const MUSIC_URL_ERROR_MESSAGES: Record<CustomMusicParseError, string> = {
  empty: 'Paste a music link first.',
  'invalid-url': "That doesn't look like a valid link.",
  unsupported:
    "That link isn't supported. Use a Spotify track/album/playlist, a YouTube or YouTube Music video/playlist, or a direct audio file link.",
  credentials: 'Music links cannot include a username or password.',
  insecure: 'Only http and https music links are supported.',
};

function parseSpotifyUri(input: string): CustomMusicParseResult | null {
  if (!/^spotify:/i.test(input)) return null;
  const match = /^spotify:([a-z]+):([A-Za-z0-9]+)$/i.exec(input);
  if (!match) return { ok: false, error: 'invalid-url' };
  const kind = match[1].toLowerCase() as CustomMediaKind;
  const id = match[2];
  if (!SPOTIFY_KINDS.has(kind)) return { ok: false, error: 'unsupported' };
  if (!SPOTIFY_ID_RE.test(id)) return { ok: false, error: 'invalid-url' };
  return {
    ok: true,
    value: {
      kind: 'custom',
      provider: 'spotify',
      mediaKind: kind,
      url: `https://open.spotify.com/${kind}/${id}`,
      id,
    },
  };
}

function parseSpotifyUrl(url: URL): CustomMusicParseResult {
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return { ok: false, error: 'invalid-url' };

  // Spotify share links sometimes carry a locale prefix (/intl-de/...) or an
  // /embed/ prefix. Strip those before reading the media kind + id.
  if (/^intl-[a-z]{2}(-[a-z]{2})?$/i.test(segments[0])) segments.shift();
  if (segments[0] === 'embed') segments.shift();

  if (segments.length !== 2) return { ok: false, error: 'unsupported' };
  const kind = segments[0].toLowerCase() as CustomMediaKind;
  const id = segments[1];
  if (!SPOTIFY_KINDS.has(kind)) return { ok: false, error: 'unsupported' };
  if (!SPOTIFY_ID_RE.test(id)) return { ok: false, error: 'invalid-url' };

  return {
    ok: true,
    value: {
      kind: 'custom',
      provider: 'spotify',
      mediaKind: kind,
      url: `https://open.spotify.com/${kind}/${id}`,
      id,
    },
  };
}

function youtubeResult(
  provider: 'youtube' | 'youtube-music',
  mediaKind: 'video' | 'playlist',
  id: string,
): CustomMusicParseResult {
  const base =
    provider === 'youtube-music' ? 'https://music.youtube.com' : 'https://www.youtube.com';
  const url =
    mediaKind === 'video'
      ? `${base}/watch?v=${encodeURIComponent(id)}`
      : `${base}/playlist?list=${encodeURIComponent(id)}`;
  return { ok: true, value: { kind: 'custom', provider, mediaKind, url, id } };
}

function parseYouTubeUrl(url: URL, host: string): CustomMusicParseResult {
  const segments = url.pathname.split('/').filter(Boolean);

  if (YOUTU_BE_HOSTS.has(host)) {
    const id = segments[0] ?? '';
    if (segments.length !== 1 || !YOUTUBE_VIDEO_ID_RE.test(id)) {
      return { ok: false, error: 'invalid-url' };
    }
    return youtubeResult('youtube', 'video', id);
  }

  const provider: 'youtube' | 'youtube-music' =
    host === 'music.youtube.com' ? 'youtube-music' : 'youtube';

  // youtu.be-style short paths and embeds: /shorts/ID, /embed/ID, /live/ID, /v/ID
  if (
    segments.length === 2 &&
    ['shorts', 'embed', 'live', 'v'].includes(segments[0]) &&
    segments[1] !== 'videoseries'
  ) {
    const id = segments[1];
    if (!YOUTUBE_VIDEO_ID_RE.test(id)) return { ok: false, error: 'invalid-url' };
    return youtubeResult(provider, 'video', id);
  }

  if (segments[0] === 'embed' && segments[1] === 'videoseries') {
    const list = url.searchParams.get('list') ?? '';
    if (!YOUTUBE_PLAYLIST_ID_RE.test(list)) return { ok: false, error: 'invalid-url' };
    return youtubeResult(provider, 'playlist', list);
  }

  if (segments.length === 1 && segments[0] === 'watch') {
    const videoId = url.searchParams.get('v') ?? '';
    if (videoId) {
      if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) return { ok: false, error: 'invalid-url' };
      return youtubeResult(provider, 'video', videoId);
    }
    const listId = url.searchParams.get('list') ?? '';
    if (listId) {
      if (!YOUTUBE_PLAYLIST_ID_RE.test(listId)) return { ok: false, error: 'invalid-url' };
      return youtubeResult(provider, 'playlist', listId);
    }
    return { ok: false, error: 'invalid-url' };
  }

  if (segments.length === 1 && segments[0] === 'playlist') {
    const listId = url.searchParams.get('list') ?? '';
    if (!YOUTUBE_PLAYLIST_ID_RE.test(listId)) return { ok: false, error: 'invalid-url' };
    return youtubeResult(provider, 'playlist', listId);
  }

  return { ok: false, error: 'unsupported' };
}

/**
 * Parse a user-pasted custom music link into a canonical, validated selection.
 * Accepts only Spotify track/album/playlist links, YouTube / YouTube Music
 * video & playlist links, and direct audio-file URLs over http(s).
 */
export function parseCustomMusicUrl(input: string): CustomMusicParseResult {
  if (typeof input !== 'string') return { ok: false, error: 'empty' };
  const raw = input.trim();
  if (!raw) return { ok: false, error: 'empty' };
  if (raw.length > MAX_MUSIC_URL_LENGTH) return { ok: false, error: 'invalid-url' };
  // Whitespace inside a URL is never valid and can hide injected tokens.
  if (/\s/.test(raw)) return { ok: false, error: 'invalid-url' };

  const spotifyUri = parseSpotifyUri(raw);
  if (spotifyUri) return spotifyUri;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: 'invalid-url' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: 'insecure' };
  }
  if (url.username || url.password) {
    return { ok: false, error: 'credentials' };
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const hasUnexpectedPort =
    url.port !== '' && !((url.protocol === 'http:' && url.port === '80') || (url.protocol === 'https:' && url.port === '443'));
  if (hasUnexpectedPort) return { ok: false, error: 'unsupported' };

  if (SPOTIFY_HOSTS.has(host)) return parseSpotifyUrl(url);
  if (YOUTUBE_HOSTS.has(host) || YOUTU_BE_HOSTS.has(host)) return parseYouTubeUrl(url, host);

  // Everything else is treated as a direct audio link, but only when the path
  // has a known audio extension. Pages (SoundCloud, random sites) are rejected.
  if (!host || !AUDIO_EXT_RE.test(url.pathname)) {
    return { ok: false, error: 'unsupported' };
  }
  url.hash = '';
  return {
    ok: true,
    value: {
      kind: 'custom',
      provider: 'audio',
      mediaKind: 'audio',
      url: url.toString(),
    },
  };
}

function isLegacyMusicString(value: string): boolean {
  return (
    value === 'none' ||
    (LEGACY_MUSIC_TRACKS as readonly string[]).includes(value)
  );
}

/**
 * Validate an arbitrary request value into a MusicSelection. Legacy strings map
 * to "none"; malformed selections are rejected so the API can return a clear
 * 400 instead of storing garbage.
 */
export function parseMusicSelection(input: unknown): MusicSelectionResult {
  if (input === undefined || input === null) {
    return { ok: true, value: NO_MUSIC };
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed || isLegacyMusicString(trimmed)) {
      return { ok: true, value: NO_MUSIC };
    }
    // Tolerate JSON-encoded selections (e.g. from a stale client or import).
    if (trimmed.startsWith('{')) {
      try {
        return parseMusicSelection(JSON.parse(trimmed) as unknown);
      } catch {
        /* fall through to invalid-selection */
      }
    }
    return {
      ok: false,
      error: 'invalid-selection',
      message: 'Please choose a valid music option.',
    };
  }

  if (typeof input !== 'object' || Array.isArray(input)) {
    return {
      ok: false,
      error: 'invalid-selection',
      message: 'Please choose a valid music option.',
    };
  }

  const value = input as Record<string, unknown>;
  if (value.kind === 'none') return { ok: true, value: NO_MUSIC };

  if (value.kind === 'library') {
    const trackId = typeof value.trackId === 'string' ? value.trackId : '';
    if (!getCatalogTrack(trackId)) {
      return {
        ok: false,
        error: 'library-not-found',
        message: 'That music track is not available. Please pick another one.',
      };
    }
    return { ok: true, value: { kind: 'library', trackId } };
  }

  if (value.kind === 'custom') {
    const url = typeof value.url === 'string' ? value.url : '';
    const parsed = parseCustomMusicUrl(url);
    if (!parsed.ok) {
      return {
        ok: false,
        error: 'custom-url',
        message: MUSIC_URL_ERROR_MESSAGES[parsed.error],
      };
    }
    const expected = parsed.value;
    const mismatchedProvider =
      value.provider !== undefined && value.provider !== expected.provider;
    const mismatchedKind =
      value.mediaKind !== undefined && value.mediaKind !== expected.mediaKind;
    const mismatchedId = value.id !== undefined && value.id !== expected.id;
    if (mismatchedProvider || mismatchedKind || mismatchedId) {
      return {
        ok: false,
        error: 'custom-url',
        message: 'That music link is inconsistent. Please paste it again.',
      };
    }
    return { ok: true, value: expected };
  }

  return {
    ok: false,
    error: 'invalid-selection',
    message: 'Please choose a valid music option.',
  };
}

/** Tolerant reader for the persisted TEXT column: corrupt/legacy data -> none. */
export function parseStoredMusic(raw: unknown): MusicSelection {
  if (raw === null || raw === undefined) return NO_MUSIC;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || isLegacyMusicString(trimmed)) return NO_MUSIC;
    if (trimmed.startsWith('{') || trimmed.startsWith('"')) {
      try {
        const parsed = parseMusicSelection(JSON.parse(trimmed) as unknown);
        return parsed.ok ? parsed.value : NO_MUSIC;
      } catch {
        return NO_MUSIC;
      }
    }
    return NO_MUSIC;
  }
  if (typeof raw === 'object') {
    const parsed = parseMusicSelection(raw);
    return parsed.ok ? parsed.value : NO_MUSIC;
  }
  return NO_MUSIC;
}

/** Serialise a validated selection for the single TEXT `music` column. */
export function serializeMusic(selection: MusicSelection): string {
  if (selection.kind === 'none') return 'none';
  if (selection.kind === 'library') {
    return JSON.stringify({ kind: 'library', trackId: selection.trackId });
  }
  const payload: CustomMusic = {
    kind: 'custom',
    provider: selection.provider,
    mediaKind: selection.mediaKind,
    url: selection.url,
  };
  if (selection.id) payload.id = selection.id;
  return JSON.stringify(payload);
}

export function isNoMusic(selection: MusicSelection): selection is NoneMusic {
  return selection.kind === 'none';
}

// ---------------------------------------------------------------------------
// Embed helpers used by the lazy background-music players.
// ---------------------------------------------------------------------------

/** Official Spotify IFrame API URI (spotify:track:ID etc.). */
export function spotifyUri(selection: CustomMusic): string {
  return selection.id ? `spotify:${selection.mediaKind}:${selection.id}` : selection.url;
}

/** Official Spotify embed URL (fallback / tests). */
export function spotifyEmbedUrl(selection: CustomMusic): string {
  if (!selection.id) return '';
  const kind =
    selection.mediaKind === 'album' || selection.mediaKind === 'playlist'
      ? selection.mediaKind
      : 'track';
  return `https://open.spotify.com/embed/${kind}/${encodeURIComponent(selection.id)}?utm_source=generator&theme=0`;
}

/** Official YouTube embed URL for a single video or a playlist. */
export function youtubeEmbedUrl(selection: CustomMusic): string {
  if (!selection.id) return '';
  const params =
    'enablejsapi=1&playsinline=1&rel=0&modestbranding=1&controls=0&disablekb=1&fs=0&iv_load_policy=3';
  if (selection.mediaKind === 'playlist') {
    return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(selection.id)}&${params}`;
  }
  return `https://www.youtube.com/embed/${encodeURIComponent(selection.id)}?${params}`;
}

/** Resolve the bundled file path for a library selection. */
export function libraryTrackSrc(selection: LibraryMusic): string {
  return getCatalogTrack(selection.trackId)?.src ?? '';
}
