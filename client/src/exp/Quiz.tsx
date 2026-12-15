import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Crown, Plus, Sparkles, Trash2, Trophy } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  createExperience,
  getExperience,
  quizAnswer,
  quizHost,
  quizLeaderboard,
  type LeaderboardRow,
} from '@/lib/experiences';
import {
  ExpShell,
  ExpCard,
  Field,
  PrimaryButton,
  ShareBox,
  ExpError,
  inputClass,
} from '@/components/ExpLayout';
import type { QuizData } from '@shared/experiences';

interface DraftQuestion {
  prompt: string;
  options: string[];
  answer: number;
}

const blank = (): DraftQuestion => ({ prompt: '', options: ['', '', '', ''], answer: 0 });

export default function Quiz() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  if (id && params.get('token')) return <QuizHost id={id} token={params.get('token')!} />;
  if (id) return <QuizPlay id={id} />;
  return <QuizCreate />;
}

function QuizCreate() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [questions, setQuestions] = useState<DraftQuestion[]>([blank(), blank(), blank(), blank(), blank()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ url: string; hostUrl?: string } | null>(null);

  const setQ = (i: number, patch: Partial<DraftQuestion>) =>
    setQuestions((list) => list.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));

  const create = async () => {
    const filled = questions
      .map((q) => ({
        prompt: q.prompt.trim(),
        options: q.options.map((o) => o.trim()).filter(Boolean),
        answer: q.options
          .slice(0, q.options.map((o) => o.trim()).filter(Boolean).length)
          .findIndex((_, idx) => idx === q.answer),
      }))
      .filter((q) => q.prompt.length >= 2 && q.options.length >= 2);
    if (filled.length < 5) {
      setError(
        L(
          'Write at least 5 complete questions (prompt + 2 options).',
          'کم از کم 5 مکمل سوال لکھیں (سوال + 2 آپشن)۔',
        ),
      );
      return;
    }
    if (filled.some((q) => q.answer < 0 || q.answer >= q.options.length)) {
      setError(L('Every question needs a marked correct answer.', 'ہر سوال کا درست جواب نشان زد کریں۔'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await createExperience('quiz', { title, creator, questions: filled });
      setResult({ url: res.url, hostUrl: res.hostUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <ExpShell title={L('Your quiz is live', 'آپ کا کوئز تیار ہے')} emoji="🧠">
        <div className="space-y-3">
          <ShareBox url={result.url} label={L('Share the quiz', 'کوئز شیئر کریں')} />
          {result.hostUrl && (
            <div className="rounded-[22px] border border-[#7d4bd6]/30 bg-[#7d4bd6]/5 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5b2fa8]">
                {L('Private host link', 'نجی ہوسٹ لنک')}
              </p>
              <p className="mt-1 text-[11px] opacity-65">
                {L('Shows answers and the full leaderboard.', 'جوابات اور مکمل لیڈر بورڈ دکھاتا ہے۔')}
              </p>
              <a
                href={result.hostUrl}
                className="mt-2 block break-all text-[11px] font-semibold text-[#5b2fa8] underline underline-offset-2"
              >
                {result.hostUrl}
              </a>
            </div>
          )}
          <PrimaryButton onClick={() => navigate('/x')}>
            {L('Back to experiences', 'تجربات پر واپس')}
          </PrimaryButton>
        </div>
      </ExpShell>
    );
  }

  return (
    <ExpShell
      title={L('A Quiz about you', 'آپ کے بارے میں کوئز')}
      subtitle={L(
        '5–15 questions. They see a leaderboard, never the answers.',
        '5 سے 15 سوالات۔ شرکاء لیڈر بورڈ دیکھیں گے، جوابات نہیں۔',
      )}
      emoji="🧠"
      accent="#7d4bd6"
    >
      <div className="space-y-3">
        <ExpCard className="space-y-3">
          <Field label={L('Title', 'عنوان')}>
            <input
              className={inputClass}
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 100))}
              placeholder={L('How well do you know me?', 'آپ مجھے کتنا جانتے ہیں؟')}
            />
          </Field>
          <Field label={L('Your name', 'آپ کا نام')}>
            <input
              className={inputClass}
              value={creator}
              onChange={(e) => setCreator(e.target.value.slice(0, 40))}
              placeholder={L('Optional', 'اختیاری')}
            />
          </Field>
        </ExpCard>

        {questions.map((q, i) => (
          <ExpCard key={i} className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-45">
                {L('Question', 'سوال')} {i + 1}
              </p>
              {questions.length > 5 && (
                <button
                  type="button"
                  onClick={() => setQuestions((list) => list.filter((_, idx) => idx !== i))}
                  aria-label={L('Remove question', 'سوال ہٹائیں')}
                  className="text-[#a33224]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <input
              className={inputClass}
              value={q.prompt}
              onChange={(e) => setQ(i, { prompt: e.target.value.slice(0, 300) })}
              placeholder={L('What is my favourite chai spot?', 'میری پسندیدہ چائے کی جگہ کون سی ہے؟')}
            />
            <div className="space-y-1.5">
              {q.options.map((opt, oi) => (
                <div key={oi} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQ(i, { answer: oi })}
                    aria-label={L('Mark as correct', 'درست نشان زد کریں')}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full border"
                    style={{
                      borderColor: q.answer === oi ? '#7d4bd6' : 'rgba(91,44,69,0.2)',
                      background: q.answer === oi ? '#7d4bd6' : 'transparent',
                      color: q.answer === oi ? '#fff' : undefined,
                    }}
                  >
                    {q.answer === oi ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <span className="text-[9px] font-bold opacity-50">{oi + 1}</span>
                    )}
                  </button>
                  <input
                    className={`${inputClass} !py-2`}
                    value={opt}
                    onChange={(e) =>
                      setQ(i, {
                        options: q.options.map((x, xIdx) => (xIdx === oi ? e.target.value.slice(0, 160) : x)),
                      })
                    }
                    placeholder={
                      oi < 2 ? L('Required option', 'لازمی آپشن') : L('Optional option', 'اختیاری آپشن')
                    }
                  />
                </div>
              ))}
            </div>
          </ExpCard>
        ))}

        {questions.length < 15 && (
          <button
            type="button"
            onClick={() => setQuestions((list) => [...list, blank()])}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#7d4bd6]/35 py-3 text-[12px] font-semibold text-[#5b2fa8]"
          >
            <Plus className="h-4 w-4" /> {L('Add a question', 'سوال شامل کریں')}
          </button>
        )}

        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void create()} disabled={busy} accent="#7d4bd6">
          <Sparkles className="h-4 w-4" />
          {busy ? L('Building…', 'بن رہا ہے…') : L('Create the quiz', 'کوئز بنائیں')}
        </PrimaryButton>
      </div>
    </ExpShell>
  );
}

interface PublicQuiz {
  creator: string;
  title: string;
  questions: { id: string; prompt: string; options: string[] }[];
  participantCount: number;
}

function QuizPlay({ id }: { id: string }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [quiz, setQuiz] = useState<PublicQuiz | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [answers, setAnswers] = useState<number[]>([]);
  const [started, setStarted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; total: number } | null>(null);
  const [board, setBoard] = useState<LeaderboardRow[]>([]);

  useEffect(() => {
    getExperience<PublicQuiz>('quiz', id)
      .then((r) => {
        setQuiz(r.data);
        setAnswers(new Array(r.data.questions.length).fill(-1));
      })
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id]);

  const poll = useCallback(() => {
    quizLeaderboard(id)
      .then((r) => setBoard(r.leaderboard))
      .catch(() => undefined);
  }, [id]);

  useEffect(() => {
    if (!result) return;
    poll();
    const timer = window.setInterval(poll, 5000);
    return () => window.clearInterval(timer);
  }, [result, poll]);

  const submit = async () => {
    if (!name.trim() || !quiz) return;
    if (answers.some((a) => a < 0)) {
      setError(L('Please answer every question.', 'براہ کرم ہر سوال کا جواب دیں۔'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await quizAnswer(id, { name: name.trim(), answers });
      setResult({ score: res.score, total: res.total });
      setBoard(res.leaderboard);
    } catch (e) {
      setError(e instanceof Error ? e.message : '');
    } finally {
      setSubmitting(false);
    }
  };

  if (error && !quiz)
    return (
      <ExpShell title={L('Not here', 'یہاں نہیں')} emoji="🧠">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  if (!quiz)
    return (
      <ExpShell title={L('Opening…', 'کھل رہا ہے…')} emoji="🧠">
        <div className="h-56 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  if (result) {
    const percent = Math.round((result.score / result.total) * 100);
    return (
      <ExpShell
        title={quiz.title}
        subtitle={quiz.creator ? L(`by ${quiz.creator}`, `${quiz.creator} کی طرف سے`) : undefined}
        emoji="🏆"
        accent="#7d4bd6"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-[30px] p-6 text-center text-white shadow-lift"
          style={{ background: 'linear-gradient(150deg,#3b1e66,#7d4bd6)' }}
        >
          <Trophy className="mx-auto h-9 w-9 text-[#ffe08a]" />
          <p className="mt-2 font-serif-display text-[46px] font-semibold leading-none">
            {result.score}/{result.total}
          </p>
          <p className="text-[12px] opacity-75">
            {percent === 100
              ? L('Perfect. You actually listen.', 'مکمل! آپ واقعی سنتے ہیں۔')
              : percent >= 70
                ? L('Very good. A little suspicious, even.', 'بہت اچھا۔ تھوڑا مشکوک حد تک۔')
                : percent >= 40
                  ? L('Not bad. There is room to grow.', 'برا نہیں۔ بہتری کی گنجائش ہے۔')
                  : L('We need to talk more.', 'ہمیں مزید بات کرنی چاہیے۔')}
          </p>
        </motion.div>
        <Leaderboard rows={board} highlight={name} />
      </ExpShell>
    );
  }

  if (!started) {
    return (
      <ExpShell
        title={quiz.title}
        subtitle={quiz.creator ? L(`by ${quiz.creator}`, `${quiz.creator} کی طرف سے`) : undefined}
        emoji="🧠"
        accent="#7d4bd6"
      >
        <ExpCard className="space-y-3 text-center">
          <p className="text-[12px] opacity-65">
            {quiz.questions.length} {L('questions', 'سوالات')} · {quiz.participantCount}{' '}
            {L('have played', 'کھیل چکے')}
          </p>
          <Field label={L('Your name', 'آپ کا نام')}>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 40))}
              placeholder={L('So the leaderboard knows you', 'تاکہ لیڈر بورڈ آپ کو پہچانے')}
            />
          </Field>
          <PrimaryButton onClick={() => setStarted(true)} disabled={!name.trim()} accent="#7d4bd6">
            {L('Start', 'شروع کریں')}
          </PrimaryButton>
          <p className="text-[10px] opacity-45">
            {L('One attempt per person. Answers stay secret.', 'ہر شخص ایک بار۔ جوابات خفیہ رہتے ہیں۔')}
          </p>
        </ExpCard>
      </ExpShell>
    );
  }

  return (
    <ExpShell
      title={quiz.title}
      subtitle={L('Pick one answer per question', 'ہر سوال کا ایک جواب منتخب کریں')}
      emoji="🧠"
      accent="#7d4bd6"
    >
      <div className="space-y-3">
        {quiz.questions.map((q, qi) => (
          <ExpCard key={q.id} className="space-y-2">
            <p className="text-[14px] font-semibold leading-snug">
              {qi + 1}. {q.prompt}
            </p>
            <div className="grid gap-1.5">
              {q.options.map((opt, oi) => {
                const active = answers[qi] === oi;
                return (
                  <button
                    key={oi}
                    type="button"
                    onClick={() => setAnswers((list) => list.map((a, idx) => (idx === qi ? oi : a)))}
                    className="rounded-xl border px-3 py-2.5 text-left text-[12.5px] font-medium transition"
                    style={{
                      borderColor: active ? '#7d4bd6' : 'rgba(91,44,69,0.14)',
                      background: active ? '#7d4bd610' : 'rgba(255,255,255,0.55)',
                    }}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </ExpCard>
        ))}
        {error && <ExpError message={error} />}
        <PrimaryButton onClick={() => void submit()} disabled={submitting} accent="#7d4bd6">
          <Check className="h-4 w-4" />
          {submitting ? L('Scoring…', 'اسکور ہو رہا ہے…') : L('Submit answers', 'جوابات جمع کریں')}
        </PrimaryButton>
      </div>
    </ExpShell>
  );
}

function Leaderboard({ rows, highlight }: { rows: LeaderboardRow[]; highlight?: string }) {
  const { lang } = useI18n();
  return (
    <ExpCard className="mt-3">
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] opacity-45">
        <Crown className="h-3.5 w-3.5" /> {lang === 'ur' ? 'لیڈر بورڈ' : 'Leaderboard'}
      </p>
      <div className="mt-2 space-y-1.5">
        {rows.length === 0 && (
          <p className="py-4 text-center text-[11px] opacity-45">
            {lang === 'ur' ? 'ابھی کوئی اسکور نہیں۔' : 'No scores yet.'}
          </p>
        )}
        {rows.map((r, i) => {
          const me = highlight && r.name === highlight;
          return (
            <div
              key={`${r.name}-${i}`}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2"
              style={{ background: me ? '#7d4bd614' : 'rgba(255,255,255,0.5)' }}
            >
              <span className="w-5 text-center text-[11px] font-bold opacity-45">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{r.name}</span>
              <span className="text-[12px] font-semibold tabular-nums text-[#5b2fa8]">
                {r.score}/{r.total}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-center text-[9px] opacity-40">
        {lang === 'ur' ? 'ہر 5 سیکنڈ بعد تازہ ہوتا ہے' : 'Refreshes every 5 seconds'}
      </p>
    </ExpCard>
  );
}

function QuizHost({ id, token }: { id: string; token: string }) {
  const { lang } = useI18n();
  const L = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  const [data, setData] = useState<QuizData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    quizHost(id, token)
      .then((r) => setData(r.data as unknown as QuizData))
      .catch((e) => setError(e instanceof Error ? e.message : ''));
  }, [id, token]);

  const board = useMemo(
    () => [...(data?.participants ?? [])].sort((a, b) => b.score - a.score || a.createdAt - b.createdAt),
    [data],
  );

  if (error)
    return (
      <ExpShell title={L('Host link', 'ہوسٹ لنک')} emoji="🔐">
        <ExpCard>
          <p className="text-center text-sm opacity-70">{error}</p>
        </ExpCard>
      </ExpShell>
    );
  if (!data)
    return (
      <ExpShell title={L('Loading…', 'لوڈ ہو رہا ہے…')} emoji="🔐">
        <div className="h-48 animate-pulse rounded-[26px] bg-white/40" />
      </ExpShell>
    );

  return (
    <ExpShell
      title={data.title}
      subtitle={data.creator ? L(`by ${data.creator}`, `${data.creator} کی طرف سے`) : undefined}
      emoji="🔐"
      accent="#7d4bd6"
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <ExpCard className="!p-4 text-center">
            <p className="text-[24px] font-semibold">{data.participants.length}</p>
            <p className="text-[9px] uppercase tracking-[0.14em] opacity-50">{L('players', 'کھلاڑی')}</p>
          </ExpCard>
          <ExpCard className="!p-4 text-center">
            <p className="text-[24px] font-semibold">{data.questions.length}</p>
            <p className="text-[9px] uppercase tracking-[0.14em] opacity-50">{L('questions', 'سوالات')}</p>
          </ExpCard>
        </div>

        <ExpCard>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-45">
            {L('Answers', 'جوابات')}
          </p>
          <div className="mt-2 space-y-2">
            {data.questions.map((q, i) => (
              <div key={q.id} className="rounded-xl bg-white/55 px-3 py-2">
                <p className="text-[12px] font-semibold leading-snug">
                  {i + 1}. {q.prompt}
                </p>
                <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#2f7d4b]">
                  <Check className="h-3 w-3" /> {q.options[q.answer]}
                </p>
              </div>
            ))}
          </div>
        </ExpCard>

        <ExpCard>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-45">
            {L('Scores', 'اسکور')}
          </p>
          <div className="mt-2 space-y-1.5">
            {board.length === 0 && (
              <p className="py-4 text-center text-[11px] opacity-45">
                {L('Nobody has played yet.', 'ابھی کوئی نہیں کھیلا۔')}
              </p>
            )}
            {board.map((p, i) => (
              <div key={p.id} className="flex items-center gap-2 rounded-xl bg-white/55 px-2.5 py-2">
                <span className="w-5 text-center text-[11px] font-bold opacity-45">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{p.name}</span>
                <span className="text-[11px] tabular-nums text-[#5b2fa8]">
                  {p.score}/{p.total}
                </span>
              </div>
            ))}
          </div>
        </ExpCard>
      </div>
    </ExpShell>
  );
}
