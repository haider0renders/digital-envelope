import { describe, expect, it } from 'vitest';
import {
  NO_MUSIC,
  parseCustomMusicUrl,
  parseMusicSelection,
  parseStoredMusic,
  serializeMusic,
  spotifyEmbedUrl,
  spotifyUri,
  youtubeEmbedUrl,
} from '../shared/music';
import { MUSIC_CATALOG, getCatalogTrack, tracksForTheme } from '../shared/musicCatalog';
import { THEME_IDS } from '../shared/types';
import { BACKGROUND_MUSIC_VOLUME, VOICE_NOTE_VOLUME } from '../client/src/lib/audioLevels';

describe('audio levels', () => {
  it('keeps background music at 50% and voice notes at 100%', () => {
    expect(BACKGROUND_MUSIC_VOLUME).toBe(0.5);
    expect(VOICE_NOTE_VOLUME).toBe(1);
  });
});

describe('music catalog', () => {
  it('has four tracks for every theme with unique ids and paths', () => {
    expect(MUSIC_CATALOG).toHaveLength(THEME_IDS.length * 4);
    const ids = new Set(MUSIC_CATALOG.map((t) => t.id));
    const srcs = new Set(MUSIC_CATALOG.map((t) => t.src));
    expect(ids.size).toBe(MUSIC_CATALOG.length);
    expect(srcs.size).toBe(MUSIC_CATALOG.length);
    for (const theme of THEME_IDS) {
      const tracks = tracksForTheme(theme);
      expect(tracks).toHaveLength(4);
      for (const track of tracks) {
        expect(track.theme).toBe(theme);
        expect(track.src.startsWith(`/audio/${theme}/`)).toBe(true);
        expect(track.src.endsWith('.mp3')).toBe(true);
      }
    }
  });

  it('looks up tracks by id', () => {
    expect(getCatalogTrack('love-golden-hour')?.title).toBe('Golden Hour');
    expect(getCatalogTrack('nope')).toBeUndefined();
  });
});

describe('parseCustomMusicUrl', () => {
  it('parses Spotify track, album and playlist links into canonical URLs', () => {
    expect(parseCustomMusicUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc')).toEqual({
      ok: true,
      value: {
        kind: 'custom',
        provider: 'spotify',
        mediaKind: 'track',
        url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
        id: '4cOdK2wGLETKBW3PvgPWqT',
      },
    });
    const album = parseCustomMusicUrl('https://open.spotify.com/intl-de/album/1DFixLWuPkv3KT3TnV35m3');
    expect(album.ok && album.value.mediaKind).toBe('album');
    const playlist = parseCustomMusicUrl('spotify:playlist:37i9dQZF1DXcBWIGoYBM5M');
    expect(playlist.ok && playlist.value.url).toBe(
      'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
    );
    const embed = parseCustomMusicUrl('https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT');
    expect(embed.ok && embed.value.mediaKind).toBe('track');
  });

  it('parses YouTube and YouTube Music videos and playlists', () => {
    expect(parseCustomMusicUrl('https://youtu.be/dQw4w9WgXcQ?t=4')).toEqual({
      ok: true,
      value: {
        kind: 'custom',
        provider: 'youtube',
        mediaKind: 'video',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        id: 'dQw4w9WgXcQ',
      },
    });
    const yt = parseCustomMusicUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890');
    expect(yt.ok && yt.value.mediaKind).toBe('video');
    const playlist = parseCustomMusicUrl('https://www.youtube.com/playlist?list=PL1234567890');
    expect(playlist).toMatchObject({
      ok: true,
      value: {
        provider: 'youtube',
        mediaKind: 'playlist',
        url: 'https://www.youtube.com/playlist?list=PL1234567890',
        id: 'PL1234567890',
      },
    });
    const music = parseCustomMusicUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=x');
    expect(music).toMatchObject({
      ok: true,
      value: {
        provider: 'youtube-music',
        mediaKind: 'video',
        url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
        id: 'dQw4w9WgXcQ',
      },
    });
    const musicAlbum = parseCustomMusicUrl(
      'https://music.youtube.com/playlist?list=OLAK5uy_k1234567890',
    );
    expect(musicAlbum).toMatchObject({
      ok: true,
      value: { provider: 'youtube-music', mediaKind: 'playlist' },
    });
    const shorts = parseCustomMusicUrl('https://youtube.com/shorts/dQw4w9WgXcQ');
    expect(shorts.ok && shorts.value.id).toBe('dQw4w9WgXcQ');
  });

  it('accepts direct audio URLs with audio extensions only', () => {
    const audio = parseCustomMusicUrl('https://cdn.example.com/music/song.mp3?token=abc#frag');
    expect(audio).toEqual({
      ok: true,
      value: {
        kind: 'custom',
        provider: 'audio',
        mediaKind: 'audio',
        url: 'https://cdn.example.com/music/song.mp3?token=abc',
      },
    });
    expect(parseCustomMusicUrl('http://example.com/a/b.m4a').ok).toBe(true);
    expect(parseCustomMusicUrl('https://example.com/song.mp3/').ok).toBe(false);
    expect(parseCustomMusicUrl('https://example.com/page').ok).toBe(false);
    expect(parseCustomMusicUrl('https://soundcloud.com/artist/song').ok).toBe(false);
  });

  it('rejects unsafe, malformed and unsupported links', () => {
    expect(parseCustomMusicUrl('')).toEqual({ ok: false, error: 'empty' });
    expect(parseCustomMusicUrl('not a url')).toEqual({ ok: false, error: 'invalid-url' });
    expect(parseCustomMusicUrl('javascript:alert(1)')).toEqual({ ok: false, error: 'insecure' });
    expect(parseCustomMusicUrl('data:audio/mp3;base64,AAAA')).toEqual({
      ok: false,
      error: 'insecure',
    });
    expect(parseCustomMusicUrl('https://user:pass@example.com/a.mp3')).toEqual({
      ok: false,
      error: 'credentials',
    });
    expect(parseCustomMusicUrl('https://open.spotify.com/track/short')).toEqual({
      ok: false,
      error: 'invalid-url',
    });
    expect(parseCustomMusicUrl('https://open.spotify.com/user/someone')).toEqual({
      ok: false,
      error: 'unsupported',
    });
    expect(parseCustomMusicUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT/extra')).toEqual(
      { ok: false, error: 'unsupported' },
    );
    expect(parseCustomMusicUrl('https://www.youtube.com/watch?v=short')).toEqual({
      ok: false,
      error: 'invalid-url',
    });
    expect(parseCustomMusicUrl('https://www.youtube.com/channel/abc')).toEqual({
      ok: false,
      error: 'unsupported',
    });
    expect(parseCustomMusicUrl('https://spoti.fi/abc')).toEqual({
      ok: false,
      error: 'unsupported',
    });
    expect(parseCustomMusicUrl('https://open.spotify.com:8443/track/4cOdK2wGLETKBW3PvgPWqT')).toEqual({
      ok: false,
      error: 'unsupported',
    });
  });
});

describe('music selections', () => {
  it('validates library selections against the catalog', () => {
    expect(parseMusicSelection({ kind: 'library', trackId: 'eid-gold-lanterns' })).toEqual({
      ok: true,
      value: { kind: 'library', trackId: 'eid-gold-lanterns' },
    });
    expect(parseMusicSelection({ kind: 'library', trackId: 'missing' }).ok).toBe(false);
  });

  it('re-validates custom links and rejects mismatched metadata', () => {
    const ok = parseMusicSelection({
      kind: 'custom',
      provider: 'spotify',
      mediaKind: 'track',
      url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=1',
      id: '4cOdK2wGLETKBW3PvgPWqT',
    });
    expect(ok).toEqual({
      ok: true,
      value: {
        kind: 'custom',
        provider: 'spotify',
        mediaKind: 'track',
        url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
        id: '4cOdK2wGLETKBW3PvgPWqT',
      },
    });
    expect(
      parseMusicSelection({
        kind: 'custom',
        provider: 'youtube',
        mediaKind: 'track',
        url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
      }).ok,
    ).toBe(false);
    expect(
      parseMusicSelection({ kind: 'custom', provider: 'audio', url: 'https://example.com/x.mp3' }),
    ).toMatchObject({
      ok: true,
      value: { provider: 'audio', mediaKind: 'audio', url: 'https://example.com/x.mp3' },
    });
    expect(parseMusicSelection({ kind: 'custom', url: 'https://example.com/page' }).ok).toBe(false);
  });

  it('maps legacy values to none and rejects malformed new values', () => {
    for (const legacy of ['none', 'tender', 'playful', 'night', 'musicbox', '', null, undefined]) {
      expect(parseMusicSelection(legacy)).toEqual({ ok: true, value: NO_MUSIC });
    }
    expect(parseMusicSelection('bogus').ok).toBe(false);
    expect(parseMusicSelection({ kind: 'nope' }).ok).toBe(false);
    expect(parseMusicSelection(42).ok).toBe(false);
  });

  it('round-trips through the stored TEXT format and degrades corrupt data safely', () => {
    const selections = [
      NO_MUSIC,
      { kind: 'library', trackId: 'love-golden-hour' } as const,
      {
        kind: 'custom',
        provider: 'youtube',
        mediaKind: 'video',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        id: 'dQw4w9WgXcQ',
      } as const,
      {
        kind: 'custom',
        provider: 'audio',
        mediaKind: 'audio',
        url: 'https://cdn.example.com/song.mp3',
      } as const,
    ];
    for (const selection of selections) {
      const stored = serializeMusic(selection);
      expect(typeof stored).toBe('string');
      expect(parseStoredMusic(stored)).toEqual(selection);
    }
    expect(serializeMusic(NO_MUSIC)).toBe('none');
    expect(parseStoredMusic('tender')).toEqual(NO_MUSIC);
    expect(parseStoredMusic('{not json')).toEqual(NO_MUSIC);
    expect(parseStoredMusic(JSON.stringify({ kind: 'library', trackId: 'gone' }))).toEqual(NO_MUSIC);
    expect(parseStoredMusic(null)).toEqual(NO_MUSIC);
  });

  it('builds provider embed helpers', () => {
    const spotify = parseCustomMusicUrl('spotify:album:1DFixLWuPkv3KT3TnV35m3');
    if (!spotify.ok) throw new Error('expected spotify parse');
    expect(spotifyUri(spotify.value)).toBe('spotify:album:1DFixLWuPkv3KT3TnV35m3');
    expect(spotifyEmbedUrl(spotify.value)).toBe(
      'https://open.spotify.com/embed/album/1DFixLWuPkv3KT3TnV35m3?utm_source=generator&theme=0',
    );

    const video = parseCustomMusicUrl('https://youtu.be/dQw4w9WgXcQ');
    if (!video.ok) throw new Error('expected video parse');
    expect(youtubeEmbedUrl(video.value)).toContain('https://www.youtube.com/embed/dQw4w9WgXcQ?');
    expect(youtubeEmbedUrl(video.value)).toContain('enablejsapi=1');

    const playlist = parseCustomMusicUrl('https://www.youtube.com/playlist?list=PL1234567890');
    if (!playlist.ok) throw new Error('expected playlist parse');
    expect(youtubeEmbedUrl(playlist.value)).toContain(
      'https://www.youtube.com/embed/videoseries?list=PL1234567890&',
    );
  });
});
