import { motion, useReducedMotion } from 'framer-motion';
import type { PublicEnvelope } from '@shared/types';
import type { ThemeConfig } from '@/themes';
import { useI18n } from '@/lib/i18n';
import { useQuality } from '@/lib/perf';
import { VoiceNotePlayer } from './VoiceNotePlayer';

/**
 * Receiver-side voice note: a normal-flow card that fades/floats up out of a
 * little envelope pocket. Because the pocket sits behind the card in normal
 * document flow it can never cover the player controls or the letter section.
 * The idle float only touches transform/opacity and is disabled for reduced
 * motion and low-tier devices.
 */
export function FloatingVoiceReveal({
  envelope,
  theme,
}: {
  envelope: PublicEnvelope;
  theme: ThemeConfig;
}) {
  const { t } = useI18n();
  const p = theme.palette;
  const reduced = useReducedMotion();
  const { tier } = useQuality();
  const voice = envelope.voice;
  if (!voice) return null;

  const float = !reduced && tier !== 'low';

  return (
    <div className="relative pt-1">
      {/* soft halo behind the card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-8 h-40 w-[76%] -translate-x-1/2 rounded-full opacity-60 blur-2xl"
        style={{ background: `${p.glow}55` }}
      />

      <motion.div
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={
          reduced
            ? { duration: 0.2 }
            : { type: 'spring', stiffness: 210, damping: 22, mass: 0.9 }
        }
        className="relative z-10 mx-auto w-full max-w-[420px]"
      >
        <div className={float ? 'de-voice-float' : undefined}>
          <div
            className="rounded-[30px] border p-5 shadow-soft backdrop-blur-md"
            style={{ background: p.surface, borderColor: p.surfaceLine, color: p.ink }}
          >
            <div className="flex items-start gap-3">
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg"
                style={{ background: `${p.accent}1f`, color: p.accent }}
                aria-hidden="true"
              >
                🎙️
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-semibold uppercase tracking-[0.18em] opacity-45">
                  {t('v_sectionVoice')}
                </p>
                <h2 className="mt-0.5 font-serif-display text-[20px] font-semibold leading-tight">
                  {t('v_voiceFrom', { name: envelope.from })}
                </h2>
                <p className="mt-1 text-[11.5px] leading-snug opacity-60">{t('v_voiceTapPlay')}</p>
              </div>
            </div>

            <div className="mt-4" data-no-swipe>
              <VoiceNotePlayer
                src={voice.url}
                durationMs={voice.durationMs}
                mime={voice.mime}
                accent={p.accent}
                ink={p.ink}
                dark={p.dark}
                label={t('v_label')}
              />
            </div>
          </div>
        </div>

        {/* little envelope pocket tucked behind the card */}
        <div
          aria-hidden="true"
          className="relative z-0 mx-auto -mt-5 h-12 w-[88%] overflow-hidden rounded-b-[26px] border border-t-0"
          style={{
            background: `linear-gradient(180deg, ${p.envelopeFold}, ${p.envelope})`,
            borderColor: p.surfaceLine,
            boxShadow: `inset 0 10px 18px -12px ${p.ink}55`,
          }}
        >
          <div className="absolute inset-x-6 top-0 h-px" style={{ background: `${p.ink}14` }} />
          <div
            className="absolute left-1/2 top-2.5 grid h-6 w-6 -translate-x-1/2 place-items-center rounded-full text-[10px]"
            style={{ background: p.seal, color: p.sealInk }}
          >
            {theme.emoji}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
