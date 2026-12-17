import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Library,
  Link2,
  Loader2,
  Music as MusicIcon,
  Pause,
  Play,
  VolumeX,
} from 'lucide-react';
import type { MusicSelection, ThemeId } from '@shared/types';
import { NO_MUSIC, parseCustomMusicUrl, type CustomMusicParseError } from '@shared/music';
import { BACKGROUND_MUSIC_VOLUME } from '@/lib/audioLevels';
import { getCatalogTrack, tracksForTheme, type CatalogTrack } from '@shared/musicCatalog';
import { THEME_LIST, getTheme } from '@/themes';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import { customMusicLabel, musicSelectionLabel } from '@/lib/musicLabels';

type Mode = 'none' | 'library' | 'custom';

const MODE_TABS: { mode: Mode; labelKey: TranslationKey; icon: typeof VolumeX }[] = [
  { mode: 'none', labelKey: 'b_musicNone', icon: VolumeX },
  { mode: 'library', labelKey: 'b_musicLibrary', icon: Library },
  { mode: 'custom', labelKey: 'b_musicCustom', icon: Link2 },
];

const CUSTOM_ERROR_KEYS: Record<CustomMusicParseError, TranslationKey> = {
  empty: 'musicErrEmpty',
  'invalid-url': 'musicErrInvalid',
  unsupported: 'musicErrUnsupported',
  credentials: 'musicErrCredentials',
  insecure: 'musicErrInsecure',
};

function disposeAudio(audio: HTMLAudioElement | null) {
  if (!audio) return;
  audio.onplaying = null;
  audio.onerror = null;
  audio.onpause = null;
  try {
    audio.pause();
  } catch {
    /* already paused */
  }
  audio.removeAttribute('src');
  try {
    audio.load();
  } catch {
    /* ignore */
  }
}

export function MusicPicker({
  theme,
  value,
  onChange,
}: {
  /** Current envelope category — the library opens on this mood. */
  theme: ThemeId;
  value: MusicSelection;
  onChange: (next: MusicSelection) => void;
}) {
  const { t, lang } = useI18n();
  const p = getTheme(theme).palette;

  const [mode, setMode] = useState<Mode>(() => value.kind);
  const [category, setCategory] = useState<ThemeId>(() => {
    if (value.kind === 'library') return getCatalogTrack(value.trackId)?.theme ?? theme;
    return theme;
  });
  const [customInput, setCustomInput] = useState(() =>
    value.kind === 'custom' ? value.url : '',
  );

  // Single lazy preview player shared by every track in the library.
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);

  const stopPreview = useCallback(() => {
    const audio = audioRef.current;
    audioRef.current = null;
    disposeAudio(audio);
    setPreviewId(null);
    setPreviewLoading(null);
    setPreviewError(false);
  }, []);

  // Release the preview player when the picker goes away.
  useEffect(
    () => () => {
      const audio = audioRef.current;
      audioRef.current = null;
      disposeAudio(audio);
    },
    [],
  );

  // Follow the envelope theme: the library starts on that mood.
  useEffect(() => {
    setCategory(theme);
  }, [theme]);

  const valueKey =
    value.kind === 'none'
      ? 'none'
      : value.kind === 'library'
        ? `library:${value.trackId}`
        : `custom:${value.url}`;

  // Changing tabs/selection/mood always silences the preview.
  useEffect(() => {
    stopPreview();
  }, [mode, category, valueKey, stopPreview]);

  const switchMode = (next: Mode) => {
    setMode(next);
    stopPreview();
    if (next === 'none') {
      if (value.kind !== 'none') onChange(NO_MUSIC);
      return;
    }
    if (next === 'library') {
      if (value.kind === 'library') {
        const track = getCatalogTrack(value.trackId);
        if (track) setCategory(track.theme);
      }
    }
    if (next === 'custom' && value.kind === 'custom') {
      setCustomInput(value.url);
    }
  };

  const togglePreview = (track: CatalogTrack) => {
    const activeForTrack = previewId === track.id || previewLoading === track.id;
    if (activeForTrack) {
      stopPreview();
      return;
    }
    stopPreview();
    setPreviewError(false);
    setPreviewLoading(track.id);

    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = true;
    audio.volume = BACKGROUND_MUSIC_VOLUME;
    audio.src = track.src;
    audioRef.current = audio;

    audio.onplaying = () => {
      if (audioRef.current !== audio) return;
      setPreviewLoading(null);
      setPreviewId(track.id);
    };
    audio.onerror = () => {
      if (audioRef.current !== audio) return;
      audioRef.current = null;
      disposeAudio(audio);
      setPreviewId(null);
      setPreviewLoading(null);
      setPreviewError(true);
    };
    try {
      const attempt = audio.play();
      if (attempt) {
        attempt.catch(() => {
          if (audioRef.current !== audio) return;
          audioRef.current = null;
          disposeAudio(audio);
          setPreviewId(null);
          setPreviewLoading(null);
          setPreviewError(true);
        });
      }
    } catch {
      audioRef.current = null;
      disposeAudio(audio);
      setPreviewId(null);
      setPreviewLoading(null);
      setPreviewError(true);
    }
  };

  const selectTrack = (track: CatalogTrack) => {
    stopPreview();
    onChange({ kind: 'library', trackId: track.id });
  };

  const parsedCustom = useMemo(() => {
    if (!customInput.trim()) return null;
    return parseCustomMusicUrl(customInput);
  }, [customInput]);

  const customError =
    parsedCustom && !parsedCustom.ok ? t(CUSTOM_ERROR_KEYS[parsedCustom.error]) : '';
  const customValid = parsedCustom?.ok ? parsedCustom.value : null;
  const customAlreadySelected =
    !!customValid &&
    value.kind === 'custom' &&
    value.provider === customValid.provider &&
    value.mediaKind === customValid.mediaKind &&
    value.url === customValid.url &&
    value.id === customValid.id;

  const applyCustom = () => {
    if (!customValid) return;
    stopPreview();
    onChange(customValid);
  };

  const tracks = useMemo(() => tracksForTheme(category), [category]);
  const currentLabel = musicSelectionLabel(value, t);
  const currentDetail =
    value.kind === 'library' ? getCatalogTrack(value.trackId)?.vibe ?? '' : '';

  return (
    <section
      aria-label={t('b_music')}
      className="rounded-[24px] border p-4 shadow-soft backdrop-blur-md"
      style={{ background: p.surface, borderColor: p.surfaceLine, color: p.ink }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-serif-display text-[16px] font-semibold">
            <MusicIcon className="h-4 w-4 shrink-0" style={{ color: p.accent }} aria-hidden="true" />
            {t('b_music')}
          </p>
          <p className="mt-0.5 text-[10.5px] leading-snug opacity-55">
            {mode === 'none'
              ? t('b_musicNoneSub')
              : mode === 'library'
                ? t('b_musicLibrarySub')
                : t('b_musicCustomSub')}
          </p>
        </div>
      </div>

      {/* mode tabs */}
      <div
        role="tablist"
        aria-label={t('b_music')}
        className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl p-1"
        style={{ background: `${p.ink}08` }}
      >
        {MODE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.mode;
          return (
            <button
              key={tab.mode}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchMode(tab.mode)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-1.5 text-[11px] font-semibold leading-tight transition-colors active:scale-[0.98]"
              style={{
                background: active ? p.accent : 'transparent',
                color: active ? p.accentInk : p.ink,
              }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{t(tab.labelKey)}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        {mode === 'none' && (
          <div
            className="flex flex-col items-center gap-2 rounded-2xl border border-dashed px-4 py-5 text-center"
            style={{ borderColor: `${p.ink}1f`, background: `${p.ink}04` }}
          >
            <span
              className="grid h-11 w-11 place-items-center rounded-full"
              style={{ background: `${p.ink}0d`, color: p.inkSoft }}
              aria-hidden="true"
            >
              <VolumeX className="h-5 w-5" />
            </span>
            <p className="font-serif-display text-[15px] font-semibold">{t('b_musicNone')}</p>
            <p className="max-w-[250px] text-[11px] leading-snug opacity-55">{t('b_musicNoneSub')}</p>
          </div>
        )}

        {mode === 'library' && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-45">
              {t('b_musicCategories')}
            </p>
            <div
              role="group"
              aria-label={t('b_musicCategories')}
              className="no-scrollbar -mx-1 mt-1.5 flex gap-1.5 overflow-x-auto px-1 pb-1"
            >
              {THEME_LIST.map((item) => {
                const active = item.id === category;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(item.id)}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-full border px-3 text-[11px] font-semibold transition active:scale-[0.97]"
                    style={{
                      background: active ? p.accent : `${p.ink}05`,
                      borderColor: active ? p.accent : `${p.ink}1a`,
                      color: active ? p.accentInk : p.ink,
                    }}
                  >
                    <span aria-hidden="true">{item.emoji}</span>
                    <span>{lang === 'ur' ? item.nameUr : item.name}</span>
                  </button>
                );
              })}
            </div>

            <ul className="mt-2 space-y-2">
              {tracks.map((track) => {
                const selected = value.kind === 'library' && value.trackId === track.id;
                const loading = previewLoading === track.id;
                const playing = previewId === track.id && !loading;
                return (
                  <li
                    key={track.id}
                    className="flex items-center gap-1.5 rounded-2xl border p-1.5 transition-colors"
                    style={{
                      borderColor: selected ? p.accent : `${p.ink}14`,
                      background: selected
                        ? `${p.accent}14`
                        : p.dark
                          ? 'rgba(255,255,255,0.05)'
                          : 'rgba(255,255,255,0.5)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => togglePreview(track)}
                      aria-label={
                        playing
                          ? t('b_musicPreviewPause', { title: track.title })
                          : t('b_musicPreviewPlay', { title: track.title })
                      }
                      aria-pressed={playing}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full transition active:scale-95"
                      style={{
                        background: playing ? p.accent : `${p.ink}0d`,
                        color: playing ? p.accentInk : p.ink,
                      }}
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : playing ? (
                        <Pause className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4 translate-x-[1px]" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => selectTrack(track)}
                      aria-pressed={selected}
                      className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-xl px-1.5 py-1 text-left"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold leading-tight">
                          {track.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[10.5px] leading-snug opacity-55">
                          {track.vibe}
                        </span>
                      </span>
                      <span
                        className="grid h-6 w-6 shrink-0 place-items-center rounded-full border"
                        style={{
                          background: selected ? p.accent : 'transparent',
                          borderColor: selected ? p.accent : `${p.ink}26`,
                          color: p.accentInk,
                        }}
                        aria-hidden="true"
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {previewError && (
              <p
                role="alert"
                className="mt-2 flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-medium"
                style={{ background: '#c0392b14', color: '#9e2f24' }}
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t('b_musicPreviewError')}
              </p>
            )}
          </div>
        )}

        {mode === 'custom' && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              applyCustom();
            }}
          >
            <label className="block">
              <span className="sr-only">{t('b_musicCustom')}</span>
              <input
                type="text"
                inputMode="url"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                dir="ltr"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value.slice(0, 4096))}
                placeholder={t('b_musicCustomPlaceholder')}
                aria-invalid={!!customError}
                aria-describedby="de-music-custom-status"
                className="w-full rounded-2xl border bg-white/85 px-3.5 py-3 text-left text-[16px] text-[#3c2533] shadow-inner outline-none transition placeholder:text-[#8d6a7a]/70 focus:ring-4"
                style={{
                  borderColor: customError ? '#c0392b' : `${p.ink}20`,
                }}
              />
            </label>

            <div id="de-music-custom-status" aria-live="polite" className="mt-2 min-h-[34px]">
              {customError ? (
                <p
                  role="alert"
                  className="flex items-start gap-1.5 rounded-xl px-3 py-2 text-[11px] font-medium"
                  style={{ background: '#c0392b14', color: '#9e2f24' }}
                >
                  <AlertCircle className="mt-[1px] h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{customError}</span>
                </p>
              ) : customValid ? (
                <p
                  className="flex items-start gap-1.5 rounded-xl px-3 py-2 text-[11px] font-medium"
                  style={{ background: `${p.accent}14`, color: p.inkSoft }}
                >
                  <CheckCircle2
                    className="mt-[1px] h-3.5 w-3.5 shrink-0"
                    style={{ color: p.accent }}
                    aria-hidden="true"
                  />
                  <span>
                    {t('b_musicCustomValid', { value: customMusicLabel(customValid, t) })}
                  </span>
                </p>
              ) : (
                <p className="px-1 text-[10.5px] leading-snug opacity-50">{t('b_musicCustomHint')}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={!customValid}
              className="mt-1 inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              style={{
                background: customValid ? p.accent : `${p.ink}14`,
                color: customValid ? p.accentInk : p.ink,
              }}
            >
              {customAlreadySelected && <Check className="h-4 w-4" aria-hidden="true" />}
              {customAlreadySelected ? t('b_musicSelected') : t('b_musicUseLink')}
            </button>
          </form>
        )}
      </div>

      {/* current selection summary */}
      <div
        className="mt-3 flex items-center gap-2 rounded-2xl px-3 py-2"
        style={{ background: `${p.ink}06` }}
      >
        <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: p.accent }} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] opacity-45">
            {t('b_musicCurrent')}
          </p>
          <p className="truncate text-[12px] font-semibold leading-snug" title={currentLabel}>
            {currentLabel}
            {currentDetail ? (
              <span className="font-normal opacity-55"> · {currentDetail}</span>
            ) : null}
          </p>
        </div>
      </div>

      <p className="mt-2 text-[10px] leading-snug opacity-45">{t('b_musicNote')}</p>
    </section>
  );
}
