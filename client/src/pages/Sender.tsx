import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Copy, Eye, ExternalLink, Lock, MessageCircle, Timer } from 'lucide-react';
import type { SenderView } from '@shared/types';
import { getSenderView, ApiError } from '@/lib/api';
import { useI18n, formatDuration, LanguageToggle } from '@/lib/i18n';
import { getTheme } from '@/themes';
import { TapFeedback } from '@/components/TapFeedback';
import { useCopy } from '@/lib/useCopy';
import { VoiceNotePlayer } from '@/components/VoiceNotePlayer';

function useNow(ms = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export default function Sender() {
  const { token } = useParams<{ token: string }>();
  const { t, lang } = useI18n();
  const { copied, copy } = useCopy();
  const [data, setData] = useState<SenderView | null>(null);
  const [err, setErr] = useState<null | 'notfound' | 'expired'>(null);
  const now = useNow();

  useEffect(() => {
    let alive = true;
    if (!token) {
      setErr('notfound');
      return;
    }
    getSenderView(token)
      .then((d) => alive && setData(d))
      .catch((e) => {
        if (!alive) return;
        setErr(e instanceof ApiError && e.status === 410 ? 'expired' : 'notfound');
      });
    return () => {
      alive = false;
    };
  }, [token]);

  if (err) {
    return (
      <div className="relative min-h-[100dvh] bg-[#f8f1ea]">
        <div className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
          <span className="text-4xl">✉️</span>
          <h1 className="mt-4 font-serif-display text-[28px] font-semibold">
            {err === 'expired' ? t('sender_expired') : t('sender_notFound')}
          </h1>
          <p className="mt-2 max-w-[300px] text-sm text-[#7a5a68]">
            {err === 'expired' ? t('sender_expiredNote') : t('sender_notFoundSub')}
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#3c2533] px-6 text-sm font-semibold text-white"
          >
            {t('sender_backHome')}
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-[#f8f1ea]">
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="flex flex-col items-center gap-3"
        >
          <span className="text-3xl">💌</span>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a88d99]">
            {t('sender_loading')}
          </p>
        </motion.div>
      </div>
    );
  }

  const theme = getTheme(data.envelope.theme);
  const p = theme.palette;
  const remaining = data.envelope.expiresAt - now;
  const expired = remaining <= 0;
  const senderUrl = window.location.href;
  const envelopeUrl = `${window.location.origin}/e/${data.envelope.id}`;

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[#f8f1ea] text-[#3c2533]">
      <div className="pointer-events-none fixed inset-0 z-0">
        <div
          className="absolute -right-[10%] top-[-10%] h-[50vh] w-[70vw] rounded-full opacity-50 blur-3xl"
          style={{ background: p.accentSoft }}
        />
        <div className="absolute -left-[20%] bottom-0 h-[40vh] w-[60vw] rounded-full bg-[#ffe3c7] opacity-60 blur-3xl" />
      </div>
      <TapFeedback config={theme.particles} color={p.accent} />

      <div className="relative z-10 mx-auto max-w-2xl px-5 pb-16 pt-5">
        <header className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-base shadow-soft">
              💌
            </span>
            <span className="font-serif-display text-[15px] font-semibold">{t('appName')}</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void copy(senderUrl)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#5b2c45]/12 bg-white/60 px-3 text-[11px] font-semibold"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? t('copied') : t('sender_copy')}
            </button>
            <LanguageToggle className="h-9 min-h-9 border-[#5b2c45]/12 bg-white/50 px-2.5 text-[11px]" />
          </div>
        </header>

        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 overflow-hidden rounded-[30px] border border-white/50 bg-white/60 shadow-soft backdrop-blur-md"
        >
          <div
            className="relative px-5 py-6"
            style={{ background: `linear-gradient(150deg, ${p.bg[0]}, ${p.bg[1]})`, color: p.ink }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] opacity-55">
                  {lang === 'ur' ? theme.nameUr : theme.name} · {t('sender_pageTitle')}
                </p>
                <h1 className="mt-1 font-serif-display text-[28px] font-semibold leading-tight">
                  {data.envelope.to}
                </h1>
                <p className="mt-0.5 text-sm opacity-65">{t('v_fromName', { name: data.envelope.from })}</p>
              </div>
              <span className="text-[40px] leading-none">{theme.emoji}</span>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/45 px-3 py-1.5 text-[11px] font-semibold">
                <Timer className="h-3.5 w-3.5" />
                {expired
                  ? t('sender_expired')
                  : t('sender_expires', { time: formatDuration(remaining, lang) })}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/45 px-3 py-1.5 text-[11px] font-semibold">
                <MessageCircle className="h-3.5 w-3.5" />
                {data.replies.length === 0
                  ? t('sender_noReplies')
                  : data.replies.length === 1
                    ? t('sender_one')
                    : t('sender_many', { n: data.replies.length })}
              </span>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                to={`/e/${data.envelope.id}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#3c2533] px-4 text-[12px] font-semibold text-[#fff7ee] active:scale-[0.98]"
              >
                <Eye className="h-4 w-4" />
                {t('sender_view')}
              </Link>
              <a
                href={envelopeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-current/15 bg-white/40 px-4 text-[12px] font-semibold"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                /e/{data.envelope.id}
              </a>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a88d99]">
                {t('sender_pageSub')}
              </p>
              <Lock className="h-3.5 w-3.5 text-[#a88d99]" />
            </div>
            {data.replies.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-[#5b2c45]/15 bg-[#fffaf5]/70 px-5 py-8 text-center">
                <span className="text-3xl">💌</span>
                <p className="mt-3 font-hand-caveat text-xl text-[#7a5263]">{t('sender_noReplies')}</p>
                <p className="mt-1 text-[11px] leading-snug text-[#a88d99]">{t('sender_emptyHint')}</p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {data.replies.map((r, i) => (
                  <motion.div
                    key={r.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}
                    className="rounded-2xl bg-[#fffaf5]/90 p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-2xl"
                        style={{ background: `${p.accent}16` }}
                      >
                        {r.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        {r.message ? (
                          <p className="font-hand-kalam text-[19px] leading-snug text-[#4a3428]">
                            “{r.message}”
                          </p>
                        ) : !r.voice ? (
                          <p className="text-sm text-[#8a6a72]">♡</p>
                        ) : null}
                        {r.voice && (
                          <div className="mt-2">
                            <VoiceNotePlayer
                              src={r.voice.url}
                              durationMs={r.voice.durationMs}
                              mime={r.voice.mime}
                              accent={p.accent}
                              ink="#4a3428"
                              label={t('v_replyVoice')}
                            />
                          </div>
                        )}
                        <p className="mt-1.5 text-[10px] uppercase tracking-[0.12em] text-[#b29aa4]">
                          {new Date(r.createdAt).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
            <p className="mt-6 text-center text-[10px] leading-relaxed text-[#a88d99]">{t('sender_note')}</p>
          </div>
        </motion.section>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/60 bg-white/50 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a88d99]">
              {t('b_sender')}
            </p>
            <p className="mt-1 text-[11px] leading-snug text-[#7a5a68]">{t('b_senderSub')}</p>
            <button
              type="button"
              onClick={() => void copy(senderUrl)}
              className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#3c2533] px-3.5 text-[11px] font-semibold text-white"
            >
              <Copy className="h-3 w-3" />
              {copied ? t('copied') : t('sender_copy')}
            </button>
          </div>
          <div className="rounded-2xl border border-white/60 bg-white/50 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a88d99]">
              {t('b_resultTitle')}
            </p>
            <p className="mt-1 text-[11px] leading-snug text-[#7a5a68]">{t('b_resultSub')}</p>
            <Link
              to="/create"
              className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#5b2c45]/15 px-3.5 text-[11px] font-semibold"
            >
              {t('b_new')}
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <p className="mt-8 text-center text-[10px] uppercase tracking-[0.16em] text-[#b29aa4]">
          {t('appName')} · {t('home_timeNote')}
        </p>
      </div>
    </div>
  );
}
