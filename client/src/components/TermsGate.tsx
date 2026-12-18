import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Clock3, CloudUpload, HeartHandshake, Link2, ShieldCheck, X } from 'lucide-react';
import { LanguageToggle, useI18n } from '@/lib/i18n';
import { acceptTerms, hasAcceptedTerms, termsCopy } from '@/lib/terms';

const SECTION_ICONS = [CloudUpload, Clock3, HeartHandshake, Link2] as const;
const ACCENT = '#c9506f';

/**
 * Strict first-visit Terms & Conditions gate.
 *
 * Mounted once at the app root. While the current terms version has not been
 * accepted in this browser, the app routes are not rendered at all and an
 * undismissable modal (no outside-click / Escape close) sits above everything.
 *
 * The gate is purely client-side, so server-delivered HTML (Open Graph / link
 * preview crawlers) is never affected.
 */
export function TermsGate({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  const reduced = useReducedMotion();
  const copy = termsCopy(lang);
  const [open, setOpen] = useState<boolean>(() => !hasAcceptedTerms());
  const [declined, setDeclined] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 40);
    // Escape must never bypass the gate.
    const blockEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') event.preventDefault();
    };
    window.addEventListener('keydown', blockEscape);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', blockEscape);
    };
  }, [open]);

  const handleAccept = useCallback(() => {
    acceptTerms();
    setDeclined(false);
    setOpen(false);
  }, []);

  const handleDecline = useCallback(() => {
    // Does NOT unlock the app — only shows the polite notice.
    setDeclined(true);
  }, []);

  const trapFocus = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return;
    const root = dialogRef.current;
    if (!root) return;
    const nodes = Array.from(
      root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === root)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }, []);

  const cardSpring = reduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 320, damping: 26, mass: 0.7 };

  return (
    <>
      {/* Routes stay unmounted until the terms are accepted. */}
      {!open && children}

      <AnimatePresence>
        {open && (
          <motion.div
            key="terms-gate"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.16, ease: 'easeOut' }}
            role="presentation"
            className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-[#2a1822]/55 px-3 backdrop-blur-sm sm:px-5"
            style={{
              paddingTop: 'max(env(safe-area-inset-top), 0.75rem)',
              paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)',
            }}
          >
            <motion.div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="terms-title"
              aria-describedby="terms-intro"
              tabIndex={-1}
              onKeyDown={trapFocus}
              initial={{ opacity: 0, scale: reduced ? 1 : 0.94, y: reduced ? 0 : 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{
                opacity: 0,
                scale: reduced ? 1 : 0.97,
                y: reduced ? 0 : 8,
                transition: { duration: reduced ? 0 : 0.18, ease: 'easeOut' },
              }}
              transition={cardSpring}
              className="relative flex w-full max-w-[460px] flex-col overflow-hidden rounded-[28px] border border-white/60 bg-[#fffaf4] text-[#3c2533] shadow-lift outline-none"
              style={{
                maxHeight:
                  'calc(100dvh - max(env(safe-area-inset-top), 0.75rem) - max(env(safe-area-inset-bottom), 0.75rem) - 0.5rem)',
              }}
            >
              {/* soft themed header */}
              <div className="relative shrink-0 px-5 pb-3 pt-5 sm:px-6 sm:pt-6">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#ffe4ec] via-[#fff3e6]/70 to-transparent"
                />
                <div className="relative flex items-start justify-between gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-[18px] bg-white/85 text-[#c9506f] shadow-soft">
                    <ShieldCheck className="h-6 w-6" strokeWidth={2.1} aria-hidden="true" />
                  </span>
                  <LanguageToggle className="border-[#5b2c45]/12 bg-white/65 text-[#5b2c45] backdrop-blur" />
                </div>
                <p className="relative mt-4 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#b56a87]">
                  {copy.eyebrow}
                </p>
                <h2
                  id="terms-title"
                  className="relative mt-1 font-serif-display text-[26px] font-semibold leading-tight tracking-[-0.01em] sm:text-[28px]"
                >
                  {copy.title}
                </h2>
                <p id="terms-intro" className="relative mt-2 text-[13px] leading-relaxed text-[#7a5a68]">
                  {copy.intro}
                </p>
                <div className="relative mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#c9506f]/20 bg-white/75 px-3 py-1.5 text-[11px] font-semibold text-[#a23f5b]">
                  <Clock3 className="h-3.5 w-3.5" strokeWidth={2.1} aria-hidden="true" />
                  {copy.retentionPill}
                </div>
              </div>

              {/* scrollable terms body */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2 [scrollbar-width:thin] sm:px-6">
                <ul className="space-y-2.5">
                  {copy.sections.map((section, index) => {
                    const Icon = SECTION_ICONS[index] ?? ShieldCheck;
                    return (
                      <li
                        key={section.heading}
                        className="flex gap-3 rounded-2xl border border-[#5b2c45]/10 bg-white/60 px-3.5 py-3"
                      >
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#ffe9ef] text-[#c9506f]">
                          <Icon className="h-4 w-4" strokeWidth={2.1} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold leading-snug">{section.heading}</p>
                          <p className="mt-1 text-[12.5px] leading-relaxed text-[#7a5a68]">{section.body}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* sticky actions */}
              <div className="shrink-0 border-t border-[#5b2c45]/10 bg-[#fffaf4]/95 px-5 pb-4 pt-4 sm:px-6 sm:pb-5">
                <AnimatePresence initial={false}>
                  {declined && (
                    <motion.div
                      key="terms-declined"
                      role="status"
                      aria-live="polite"
                      initial={{ opacity: 0, y: reduced ? 0 : 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: reduced ? 0 : 6 }}
                      transition={{ duration: reduced ? 0 : 0.18 }}
                      className="mb-3 flex items-start gap-2 rounded-2xl border border-[#c9506f]/25 bg-[#fde8ee] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#8a3550]"
                    >
                      <X className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                      <span>{copy.declined}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleAccept}
                    className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold text-white shadow-soft transition-transform duration-150 active:scale-[0.98]"
                    style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT}dd)` }}
                  >
                    <Check className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden="true" />
                    {copy.accept}
                  </button>
                  <button
                    type="button"
                    onClick={handleDecline}
                    className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full border border-[#5b2c45]/15 bg-white/70 px-6 text-[14px] font-semibold text-[#5b2c45] transition-transform duration-150 active:scale-[0.98]"
                  >
                    {copy.decline}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
