import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { LetterFont } from '@shared/types';
import { handwritingClass, isRTLText } from '@/lib/text';
import { useI18n } from '@/lib/i18n';
import { ensureHandwritingFont, ensureUrduFont } from '@/lib/fonts';

export function Handwriting({
  text,
  font,
  to,
  from,
  accent,
  ink = '#4a3240',
  paperClass = 'paper',
}: {
  text: string;
  font: LetterFont;
  to: string;
  from: string;
  accent: string;
  ink?: string;
  paperClass?: string;
}) {
  const { t, lang } = useI18n();
  const reduced = useReducedMotion();
  const [skipped, setSkipped] = useState(false);
  const [finished, setFinished] = useState(false);

  const lines = useMemo(() => {
    const raw = text.replace(/\r/g, '').split('\n');
    return raw.map((line) => ({
      text: line,
      rtl: isRTLText(line),
      font: handwritingClass(font, line),
    }));
  }, [text, font]);

  const timing = useMemo(() => {
    let delay = 0.35;
    return lines.map((line) => {
      const dur = Math.min(2.2, Math.max(0.35, line.text.trim().length * 0.038));
      const item = { delay, dur };
      delay += dur + 0.1;
      return item;
    });
  }, [lines]);

  const total = timing.length ? timing[timing.length - 1].delay + timing[timing.length - 1].dur : 0;

  useEffect(() => {
    ensureHandwritingFont(font);
    if (lines.some((l) => l.rtl)) void ensureUrduFont();
  }, [font, lines]);

  useEffect(() => {
    const id = window.setTimeout(() => setFinished(true), Math.max(400, total * 1000 + 200));
    return () => window.clearTimeout(id);
  }, [total]);

  const reveal = !reduced && !skipped;

  return (
    <div className="w-full">
      <div className="mb-3 flex items-end justify-between px-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] opacity-55">
          {t('v_sectionLetter')} · {to}
        </p>
        {reveal && !finished && (
          <button
            type="button"
            onClick={() => setSkipped(true)}
            className="rounded-full border border-current/15 bg-white/60 px-3 py-1 text-[11px] font-semibold opacity-70 backdrop-blur"
          >
            {t('v_skip')}
          </button>
        )}
      </div>

      <div className="relative mx-auto w-full max-w-[400px]" style={{ rotate: '-0.6deg' }}>
        {/* washi tape */}
        <div
          className="absolute -top-3 left-1/2 z-10 h-6 w-24 -translate-x-1/2 -rotate-2 opacity-80"
          style={{
            background: `repeating-linear-gradient(90deg, ${accent}55 0 6px, ${accent}33 6px 12px)`,
            boxShadow: '0 2px 6px rgba(60,30,40,0.12)',
          }}
        />
        <div
          className={`relative max-h-[54vh] overflow-y-auto rounded-[14px] px-6 pb-8 pt-6 no-scrollbar letter-paper sm:max-h-[60vh] ${paperClass}`}
          style={{ color: ink }}
          onClick={() => reveal && !finished && setSkipped(true)}
        >
          <div className="mb-3 flex items-baseline justify-between gap-2 opacity-55">
            <span className="text-[10px] uppercase tracking-[0.24em]">
              {t('b_to')} {to}
            </span>
            <span className="text-[10px] uppercase tracking-[0.2em]">{t('b_fromValue', { name: from })}</span>
          </div>

          {lines.map((line, i) => {
            const meta = timing[i];
            if (!line.text.trim()) {
              return <div key={i} aria-hidden="true" className="h-[26px]" />;
            }
            return (
              <div
                key={i}
                className="relative"
                style={{
                  minHeight: 46,
                  direction: line.rtl ? 'rtl' : 'ltr',
                  textAlign: line.rtl ? 'right' : 'left',
                }}
              >
                <motion.p
                  className={`${line.font} whitespace-pre-wrap break-words pr-1`}
                  style={{
                    color: ink,
                    fontSize: line.rtl ? 'clamp(22px, 6.4vw, 30px)' : 'clamp(23px, 6.8vw, 31px)',
                    lineHeight: line.rtl ? 2 : 1.55,
                    transform: 'rotate(-0.35deg)',
                    textShadow: '0 1px 0 rgba(255,255,255,0.6)',
                  }}
                  initial={
                    reveal
                      ? { clipPath: line.rtl ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', opacity: 0.2 }
                      : false
                  }
                  animate={{ clipPath: 'inset(0 0 0 0)', opacity: 1 }}
                  transition={
                    reveal
                      ? { delay: meta.delay, duration: meta.dur, ease: [0.42, 0, 0.25, 1] }
                      : { duration: 0 }
                  }
                >
                  {line.text}
                </motion.p>
                {reveal && (
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[38%] h-[5px] w-[5px] rounded-full"
                    style={{ background: accent, boxShadow: `0 0 8px 2px ${accent}88`, insetInlineStart: 0 }}
                    initial={{ opacity: 0, x: line.rtl ? '100%' : '0%' }}
                    animate={{ opacity: [0, 0.9, 0.9, 0], x: line.rtl ? '0%' : '100%' }}
                    transition={{ delay: meta.delay, duration: meta.dur, ease: 'linear' }}
                  />
                )}
              </div>
            );
          })}

          <div className="mt-6 flex items-center justify-between">
            <span className="font-hand-caveat text-xl opacity-60" style={{ color: accent }}>
              ♡
            </span>
            <span className="text-[10px] uppercase tracking-[0.16em] opacity-35">
              {new Date().toLocaleDateString(lang === 'ur' ? 'ur-PK' : undefined, {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>
        </div>
      </div>

      {!reveal && !finished && <p className="mt-3 text-center text-[11px] opacity-45">{t('v_skip')}</p>}
    </div>
  );
}
