import type { CustomMusic, MusicSelection } from '@shared/types';
import { getCatalogTrack } from '@shared/musicCatalog';
import type { TranslationKey } from './i18n';

export const MUSIC_PROVIDER_KEYS: Record<CustomMusic['provider'], TranslationKey> = {
  spotify: 'musicProviderSpotify',
  youtube: 'musicProviderYouTube',
  'youtube-music': 'musicProviderYouTubeMusic',
  audio: 'musicProviderAudio',
};

export const MUSIC_KIND_KEYS: Record<CustomMusic['mediaKind'], TranslationKey> = {
  track: 'musicKindTrack',
  album: 'musicKindAlbum',
  playlist: 'musicKindPlaylist',
  video: 'musicKindVideo',
  audio: 'musicKindAudio',
};

type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

export function customMusicLabel(custom: CustomMusic, t: Translate): string {
  return `${t(MUSIC_PROVIDER_KEYS[custom.provider])} · ${t(MUSIC_KIND_KEYS[custom.mediaKind])}`;
}

/** Human-friendly value for the review row and picker summary. */
export function musicSelectionLabel(selection: MusicSelection, t: Translate): string {
  if (selection.kind === 'none') return t('b_musicNone');
  if (selection.kind === 'library') {
    return getCatalogTrack(selection.trackId)?.title ?? selection.trackId;
  }
  return customMusicLabel(selection, t);
}
