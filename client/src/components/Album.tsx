import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play, X, ZoomIn } from 'lucide-react';
import type { Photo } from '@shared/types';
import { useI18n } from '@/lib/i18n';

interface Props {
  photos: Photo[];
  accent: string;
  ink: string;
  dark?: boolean;
}

function rotation(i: number) {
  const arr = [-2.2, 1.8, -1.1, 2.4, -2.8, 1.2, 2, -1.6];
  return arr[i % arr.length];
}

export function Album({ photos, accent, ink, dark }: Props) {
  const { t } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const pinch = useRef<{ dist: number; scale: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const scrollTo = useCallback((i: number) => {
    const el = scroller.current;
    if (!el) return;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-photo-card]'));
    const clamped = Math.max(0, Math.min(cards.length - 1, i));
    cards[clamped]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    setIndex(clamped);
  }, []);

  useEffect(() => {
    if (!autoplay || photos.length < 2 || open !== null) return;
    const id = window.setInterval(() => {
      setIndex((current) => {
        const next = (current + 1) % photos.length;
        const el = scroller.current;
        const cards = el ? Array.from(el.querySelectorAll<HTMLElement>('[data-photo-card]')) : [];
        cards[next]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        return next;
      });
    }, 3600);
    return () => window.clearInterval(id);
  }, [autoplay, photos.length, open]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-photo-card]'));
    let best = 0;
    let bestD = Infinity;
    cards.forEach((card, i) => {
      const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - center);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    setIndex(best);
  };

  const show = (i: number) => {
    setOpen(i);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const close = useCallback(() => {
    setOpen(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') setOpen((i) => (i === null ? i : (i + 1) % photos.length));
      if (e.key === 'ArrowLeft') setOpen((i) => (i === null ? i : (i - 1 + photos.length) % photos.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close, photos.length]);

  const current = open !== null ? photos[open] : null;

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const [a, b] = [e.touches[0], e.touches[1]];
      pinch.current = { dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), scale: zoom };
    }
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinch.current) {
      const [a, b] = [e.touches[0], e.touches[1]];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const next = Math.max(1, Math.min(4, (pinch.current.scale * d) / pinch.current.dist));
      setZoom(next);
    }
  };
  const onTouchEnd = () => {
    pinch.current = null;
  };

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between px-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] opacity-55">
          {t('v_sectionPhotos')} · {photos.length}
        </p>
        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => setAutoplay((a) => !a)}
            aria-pressed={autoplay}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-current/15 bg-white/50 px-3 text-[11px] font-semibold backdrop-blur"
            style={{ color: ink }}
          >
            {autoplay ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {autoplay ? t('v_autoplayOff') : t('v_autoplay')}
          </button>
        )}
      </div>

      <div className="relative">
        <div
          ref={scroller}
          onScroll={onScroll}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-10 pb-4 pt-3"
        >
          {photos.map((photo, i) => (
            <motion.button
              key={photo.id}
              data-photo-card
              type="button"
              onClick={() => show(i)}
              initial={{ opacity: 0, y: 28, rotate: rotation(i) * 2 }}
              animate={{ opacity: 1, y: 0, rotate: rotation(i) }}
              transition={{ delay: 0.08 * i, type: 'spring', stiffness: 260, damping: 17 }}
              className="relative w-[72vw] max-w-[286px] shrink-0 snap-center rounded-[6px] bg-[#fffdf7] p-3 pb-12 text-left shadow-lift transition-transform active:scale-[0.98]"
              style={{ rotate: `${rotation(i)}deg` }}
              aria-label={photo.caption || t('a11y_photoAlt', { n: i + 1 })}
            >
              <div className="relative aspect-[4/5] overflow-hidden rounded-[3px] bg-neutral-200">
                <img
                  src={photo.url}
                  alt={photo.caption || t('a11y_photoAlt', { n: i + 1 })}
                  loading={i < 2 ? 'eager' : 'lazy'}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/30 text-white backdrop-blur">
                  <ZoomIn className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-3 line-clamp-2 min-h-[2.4em] font-hand-caveat text-[21px] leading-tight text-[#4a3038]">
                {photo.caption || '\u00A0'}
              </p>
              <span className="absolute bottom-3 right-3 text-[10px] uppercase tracking-[0.14em] text-[#8a6a72]/60">
                {i + 1}/{photos.length}
              </span>
            </motion.button>
          ))}
        </div>

        {photos.length > 1 && (
          <>
            <button
              type="button"
              aria-label={t('v_back')}
              onClick={() => scrollTo(index - 1)}
              disabled={index === 0}
              className="absolute left-0 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/70 shadow backdrop-blur disabled:opacity-20"
              style={{ color: ink }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={t('v_next')}
              onClick={() => scrollTo(index + 1)}
              disabled={index === photos.length - 1}
              className="absolute right-0 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/70 shadow backdrop-blur disabled:opacity-20"
              style={{ color: ink }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      <div className="mt-1 flex items-center justify-center gap-1.5">
        {photos.map((_, i) => (
          <button
            key={i}
            aria-label={`Photo ${i + 1}`}
            onClick={() => scrollTo(i)}
            className="grid h-6 w-4 place-items-center"
          >
            <span
              className="h-1.5 rounded-full transition-all"
              style={{
                width: i === index ? 16 : 6,
                background: i === index ? accent : `${ink}33`,
              }}
            />
          </button>
        ))}
      </div>
      <p className="mt-1 text-center text-[11px] opacity-45">{t('v_openPhotos')}</p>

      {createPortal(
        <AnimatePresence>
          {current && open !== null && (
            <motion.div
              className="fixed inset-0 z-[100] flex flex-col bg-[#1a1218]/95 backdrop-blur-md"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="dialog"
              aria-modal="true"
              aria-label={current.caption || t('a11y_photoAlt', { n: open + 1 })}
            >
              <div className="safe-top flex items-center justify-between px-4 py-2 text-white">
                <button
                  type="button"
                  onClick={close}
                  aria-label={t('a11y_closePhoto')}
                  className="grid h-11 w-11 place-items-center rounded-full bg-white/10 active:scale-95"
                >
                  <X className="h-5 w-5" />
                </button>
                <span className="text-xs font-semibold opacity-70">
                  {t('v_photoOf', { n: open + 1, total: photos.length })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setZoom((z) => (z > 1 ? 1 : 2));
                    setPan({ x: 0, y: 0 });
                  }}
                  aria-label="Zoom"
                  className="grid h-11 w-11 place-items-center rounded-full bg-white/10 active:scale-95"
                >
                  <ZoomIn className="h-5 w-5" />
                </button>
              </div>

              <div
                ref={wrapRef}
                className="relative flex flex-1 items-center justify-center overflow-hidden px-3"
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
                onDoubleClick={() => {
                  setZoom((z) => (z > 1 ? 1 : 2.4));
                  setPan({ x: 0, y: 0 });
                }}
              >
                <motion.img
                  key={current.id}
                  src={current.url}
                  alt={current.caption || t('a11y_photoAlt', { n: open + 1 })}
                  drag={zoom > 1}
                  dragConstraints={wrapRef}
                  dragElastic={0.08}
                  onDragEnd={(_e, info) =>
                    setPan((p) => ({ x: p.x + info.offset.x, y: p.y + info.offset.y }))
                  }
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: zoom }}
                  transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                  className="max-h-full max-w-full rounded-md object-contain shadow-2xl"
                  style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
                />
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label={t('v_back')}
                      onClick={() => {
                        setZoom(1);
                        setOpen((i) => (i === null ? i : (i - 1 + photos.length) % photos.length));
                      }}
                      className="absolute left-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white"
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      type="button"
                      aria-label={t('v_next')}
                      onClick={() => {
                        setZoom(1);
                        setOpen((i) => (i === null ? i : (i + 1) % photos.length));
                      }}
                      className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white"
                    >
                      <ChevronRight />
                    </button>
                  </>
                )}
              </div>

              <div className="safe-bottom px-6 pb-4 pt-2 text-center">
                <p className="font-hand-caveat text-2xl leading-snug text-white/90">{current.caption}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-white/40">
                  {t('v_close')} · Esc
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
