// End-to-end check for the new experiences + voice + capsule APIs.
// Run with the dev server on :8787:  node scripts/verify-experiences.mjs
const BASE = process.env.BASE || 'http://127.0.0.1:8787';

let pass = 0;
let fail = 0;
const failures = [];

function check(name, ok, detail = '') {
  if (ok) {
    pass++;
    console.log(`  ok   ${name}`);
  } else {
    fail++;
    failures.push(`${name} ${detail}`);
    console.log(`  FAIL ${name} ${detail}`);
  }
}

async function json(path, init) {
  const res = await fetch(BASE + path, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body && typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  let body = {};
  try {
    body = await res.json();
  } catch {
    /* empty */
  }
  return { res, body };
}

function wav(seconds = 1) {
  const rate = 8000;
  const samples = rate * seconds;
  const buf = Buffer.alloc(44 + samples);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples, 40);
  for (let i = 0; i < samples; i++)
    buf[44 + i] = 128 + Math.round(40 * Math.sin((i / rate) * 2 * Math.PI * 220));
  return buf;
}

async function main() {
  console.log(`\nverify @ ${BASE}\n`);

  // ---------------------------------------------------------------- shayari
  {
    const { res, body } = await json('/api/x/shayari', {
      method: 'POST',
      body: JSON.stringify({ text: 'ہجر کی رات\nتیرا خیال', mood: 'sad', to: 'Sana', author: 'Hira' }),
    });
    check('shayari create', res.status === 201 && typeof body.id === 'string', `${res.status}`);
    if (body.id) {
      const view = await json(`/api/x/shayari/${body.id}`);
      check(
        'shayari read',
        view.res.status === 200 && view.body.data?.text?.includes('تیرا'),
        `${view.res.status}`,
      );
      const missing = await json('/api/x/shayari/zzzzzzz');
      check('shayari 404', missing.res.status === 404);
    }
  }

  // ---------------------------------------------------------------- eidi
  {
    const { res, body } = await json('/api/x/eidi', {
      method: 'POST',
      body: JSON.stringify({ to: 'Ali', from: 'Ammi', message: 'Eidi Mubarak beta', mode: 'scratch' }),
    });
    check('eidi create', res.status === 201 && body.id, `${res.status}`);
    if (body.id) {
      const view = await json(`/api/x/eidi/${body.id}`);
      check('eidi read mode', view.body.data?.mode === 'scratch');
    }
  }

  // ---------------------------------------------------------------- wedding
  {
    const { res, body } = await json('/api/x/wedding', {
      method: 'POST',
      body: JSON.stringify({
        couple: 'Ayesha & Hamza',
        message: 'Please join us',
        dressCode: 'Gold',
        events: [
          { kind: 'nikah', date: Date.now() + 86400000, venue: 'Home', note: '' },
          { kind: 'walima', date: Date.now() + 172800000, venue: 'Hall', note: 'Dinner' },
        ],
      }),
    });
    check(
      'wedding create + hostUrl',
      res.status === 201 && body.hostUrl?.includes('token='),
      `${res.status}`,
    );
    if (body.id) {
      const rsvp = await json(`/api/x/wedding/${body.id}/rsvp`, {
        method: 'POST',
        body: JSON.stringify({ name: 'Zara', guests: 3, message: 'Can’t wait' }),
      });
      check('wedding rsvp', rsvp.res.status === 201 && rsvp.body.count === 1, `${rsvp.res.status}`);
      const token = new URL(body.hostUrl).searchParams.get('token');
      const host = await json(`/api/x/wedding/${body.id}/host?token=${token}`);
      check('wedding host sees rsvp', host.body.data?.rsvps?.length === 1);
      const pub = await json(`/api/x/wedding/${body.id}`);
      check(
        'wedding public hides rsvp names',
        (pub.body.data?.rsvps ?? []).length === 0 && pub.body.data?.rsvpCount === 1,
      );
      const wrong = await json(`/api/x/wedding/${body.id}/host?token=nope`);
      check('wedding host rejects bad token', wrong.res.status === 403);
    }
  }

  // ---------------------------------------------------------------- shukriya
  {
    const revealAt = Date.now() + 11 * 60000;
    const { res, body } = await json('/api/x/shukriya', {
      method: 'POST',
      body: JSON.stringify({ recipient: 'Ammi', from: 'Sana', revealAt }),
    });
    check('shukriya create', res.status === 201 && body.hostUrl, `${res.status}`);
    if (body.id) {
      const add = await json(`/api/x/shukriya/${body.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ name: 'Hira', message: 'Thank you for everything' }),
      });
      check('shukriya message', add.res.status === 201 && add.body.count === 1);
      const pub = await json(`/api/x/shukriya/${body.id}`);
      check(
        'shukriya public locked',
        pub.res.status === 403 && pub.body.status === 'locked' && pub.body.count === 1,
        `${pub.res.status}`,
      );
      const token = new URL(body.hostUrl).searchParams.get('token');
      const host = await json(`/api/x/shukriya/${body.id}/host?token=${token}`);
      const msgId = host.body.data?.messages?.[0]?.id;
      check('shukriya host reads', Boolean(msgId));
      if (msgId) {
        const del = await json(`/api/x/shukriya/${body.id}/messages/${msgId}?token=${token}`, {
          method: 'DELETE',
        });
        check('shukriya delete', del.res.ok && del.body.count === 0);
      }
      const bad = await json('/api/x/shukriya', {
        method: 'POST',
        body: JSON.stringify({ recipient: 'x', revealAt: Date.now() + 60000 }),
      });
      check('shukriya rejects <10min reveal', bad.res.status === 400);
    }
  }

  // ---------------------------------------------------------------- santa
  {
    const { res, body } = await json('/api/x/santa', {
      method: 'POST',
      body: JSON.stringify({
        label: 'santa',
        budget: 'Rs 1500',
        deadline: '24 Dec',
        participants: ['Ayesha', 'Hamza', 'Zara', 'Bilal'],
        exclusions: [[0, 1]],
      }),
    });
    check('santa create', res.status === 201 && body.hostUrl, `${res.status}`);
    if (body.id) {
      const token = new URL(body.hostUrl).searchParams.get('token');
      const waiting = await json(`/api/x/santa/${body.id}/host?token=${token}`);
      check(
        'santa host before draw',
        waiting.body.data?.drawn === false && waiting.body.data?.participants?.length === 4,
      );
      const draw = await json(`/api/x/santa/${body.id}/draw?token=${token}`, { method: 'POST', body: '{}' });
      check('santa draw', draw.res.ok && draw.body.participants?.length === 4, `${draw.res.status}`);
      const links = draw.body.participants ?? [];
      const matches = [];
      for (const p of links) {
        const r = await json('/api' + new URL(p.url).pathname);
        check(
          `santa participant ${p.name}`,
          r.body.status === 'ok' && r.body.match && r.body.match !== p.name,
          JSON.stringify(r.body),
        );
        matches.push(r.body.match);
      }
      check(
        'santa derangement is a permutation',
        new Set(matches).size === matches.length && matches.length === 4,
      );
      check(
        'santa excl pair',
        links[0] && (await json('/api' + new URL(links[0].url).pathname)).body.match !== 'Hamza',
      );
      const again = await json(`/api/x/santa/${body.id}/draw?token=${token}`, { method: 'POST', body: '{}' });
      check('santa draw is idempotent', again.body.alreadyDrawn === true);
      const badToken = await json(`/api/x/santa/${body.id}/p/notarealtoken`);
      check('santa bad participant token', badToken.res.status === 404);
    }
  }

  // ---------------------------------------------------------------- quiz
  {
    const questions = Array.from({ length: 5 }, (_, i) => ({
      prompt: `Question ${i + 1}?`,
      options: ['A', 'B', 'C'],
      answer: i % 3,
    }));
    const { res, body } = await json('/api/x/quiz', {
      method: 'POST',
      body: JSON.stringify({ title: 'How well do you know me?', creator: 'Sana', questions }),
    });
    check('quiz create', res.status === 201 && body.hostUrl, `${res.status}`);
    if (body.id) {
      const pub = await json(`/api/x/quiz/${body.id}`);
      check(
        'quiz hides answers',
        pub.body.data?.questions?.every((q) => q.answer === undefined),
      );
      const ans = await json(`/api/x/quiz/${body.id}/answer`, {
        method: 'POST',
        body: JSON.stringify({ name: 'Zara', answers: [0, 1, 2, 0, 1] }),
      });
      check(
        'quiz score',
        ans.res.status === 201 && ans.body.score === 5 && ans.body.total === 5,
        JSON.stringify(ans.body),
      );
      const lb = await json(`/api/x/quiz/${body.id}/leaderboard`);
      check('quiz leaderboard', lb.body.leaderboard?.[0]?.name === 'Zara');
      const token = new URL(body.hostUrl).searchParams.get('token');
      const host = await json(`/api/x/quiz/${body.id}/host?token=${token}`);
      check('quiz host has answers', host.body.data?.questions?.[0]?.answer !== undefined);
      const short = await json('/api/x/quiz', {
        method: 'POST',
        body: JSON.stringify({ questions: questions.slice(0, 4) }),
      });
      check('quiz rejects <5 questions', short.res.status === 400);
    }
  }

  // ---------------------------------------------------------------- decision
  {
    const { res, body } = await json('/api/x/decision', {
      method: 'POST',
      body: JSON.stringify({
        question: 'Where do we eat?',
        options: [
          { label: 'Pizza', emoji: '🍕' },
          { label: 'Biryani', emoji: '🍛' },
        ],
      }),
    });
    check('decision create', res.status === 201 && body.hostUrl, `${res.status}`);
    if (body.id) {
      await json(`/api/x/decision/${body.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ device: 'device-aaaaaa', optionId: 'o1' }),
      });
      await json(`/api/x/decision/${body.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ device: 'device-bbbbbb', optionId: 'o2' }),
      });
      const dup = await json(`/api/x/decision/${body.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ device: 'device-aaaaaa', optionId: 'o2' }),
      });
      check('decision one vote per device', dup.body.totalVotes === 2, JSON.stringify(dup.body));
      const pub = await json(`/api/x/decision/${body.id}`);
      check(
        'decision counts',
        pub.body.data?.counts?.o2 === 2 && pub.body.data?.totalVotes === 2,
        JSON.stringify(pub.body.data),
      );
      const token = new URL(body.hostUrl).searchParams.get('token');
      const close = await json(`/api/x/decision/${body.id}/close?token=${token}`, {
        method: 'POST',
        body: '{}',
      });
      check('decision close', close.res.ok);
      const after = await json(`/api/x/decision/${body.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ device: 'device-cccccc', optionId: 'o1' }),
      });
      check('decision rejects vote after close', after.res.status === 409);
      const bad = await json(`/api/x/decision/${body.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ device: 'short', optionId: 'o1' }),
      });
      check('decision validates device', bad.res.status === 400 || bad.res.status === 409);
    }
  }

  // ---------------------------------------------------------------- capsule
  {
    const form = new FormData();
    form.append(
      'payload',
      JSON.stringify({
        theme: 'love',
        to: 'Future Me',
        from: 'Me',
        openMethod: 'tap',
        taps: 3,
        letter: 'Remember this day.',
        letterFont: 'caveat',
        loveMeter: 100,
        music: 'none',
        expiryHours: 24,
        photoCaptions: [],
        capsuleDays: 1,
      }),
    );
    const res = await fetch(`${BASE}/api/envelopes`, { method: 'POST', body: form });
    const body = await res.json();
    check('capsule create', res.status === 201 && body.id, `${res.status}`);
    if (body.id) {
      const open = await json(`/api/envelopes/${body.id}`);
      check(
        'capsule locked server-side',
        open.body.status === 'timed' && !JSON.stringify(open.body).includes('Remember this day'),
        JSON.stringify(open.body).slice(0, 120),
      );
      check('capsule unlockAt ~1 day', open.body.unlockAt > Date.now() + 23 * 3600000);
      const tooLong = new FormData();
      tooLong.append(
        'payload',
        JSON.stringify({
          theme: 'love',
          to: 'x',
          from: 'y',
          openMethod: 'tap',
          taps: 3,
          letter: 'z',
          letterFont: 'caveat',
          loveMeter: 100,
          music: 'none',
          expiryHours: 24,
          photoCaptions: [],
          capsuleDays: 9999,
        }),
      );
      const bad = await fetch(`${BASE}/api/envelopes`, { method: 'POST', body: tooLong });
      check('capsule rejects >365 days', bad.status === 400);
    }
  }

  // ---------------------------------------------------------------- voice note
  {
    const voice = wav(1);
    const form = new FormData();
    form.append(
      'payload',
      JSON.stringify({
        theme: 'birthday',
        to: 'Zara',
        from: 'Bilal',
        openMethod: 'tap',
        taps: 3,
        letter: 'Happy birthday!',
        letterFont: 'caveat',
        loveMeter: 100,
        music: 'none',
        expiryHours: 24,
        photoCaptions: [],
        voiceDurationMs: 1000,
      }),
    );
    form.append('voice', new Blob([voice], { type: 'audio/wav' }), 'voice.wav');
    const res = await fetch(`${BASE}/api/envelopes`, { method: 'POST', body: form });
    const body = await res.json();
    check('voice envelope create', res.status === 201 && body.id, `${res.status}`);
    if (body.id) {
      const open = await json(`/api/envelopes/${body.id}`);
      const v = open.body.envelope?.voice;
      check(
        'voice metadata stored',
        v && v.url.startsWith('/uploads/') && v.durationMs >= 500 && v.mime.includes('wav'),
        JSON.stringify(v),
      );
      check('voice kind envelope', open.body.envelope?.kind === 'envelope');
      if (v?.url) {
        const file = await fetch(BASE + v.url);
        check('voice file served', file.ok && (await file.arrayBuffer()).byteLength > 1000);
      }

      const replyForm = new FormData();
      replyForm.append('emoji', '🎉');
      replyForm.append('message', 'Loved it');
      replyForm.append('durationMs', '1000');
      replyForm.append('voice', new Blob([voice], { type: 'audio/wav' }), 'reply.wav');
      const rr = await fetch(`${BASE}/api/envelopes/${body.id}/voice-replies`, {
        method: 'POST',
        body: replyForm,
      });
      const replyBody = await rr.json();
      check(
        'voice reply',
        rr.status === 201 && replyBody.reply?.voice?.url,
        `${rr.status} ${JSON.stringify(replyBody).slice(0, 80)}`,
      );

      const badForm = new FormData();
      badForm.append(
        'payload',
        JSON.stringify({
          theme: 'love',
          to: 'x',
          from: 'y',
          openMethod: 'tap',
          taps: 3,
          letter: 'z',
          letterFont: 'caveat',
          loveMeter: 100,
          music: 'none',
          expiryHours: 24,
          photoCaptions: [],
        }),
      );
      badForm.append(
        'voice',
        new Blob([Buffer.from('not audio at all, just text padding padding')], { type: 'audio/wav' }),
        'fake.wav',
      );
      const badRes = await fetch(`${BASE}/api/envelopes`, { method: 'POST', body: badForm });
      check('voice rejects fake magic bytes', badRes.status === 400);

      const senderForm = new FormData();
      senderForm.append(
        'payload',
        JSON.stringify({
          theme: 'love',
          to: 'x',
          from: 'y',
          openMethod: 'tap',
          taps: 3,
          letter: 'z',
          letterFont: 'caveat',
          loveMeter: 100,
          music: 'none',
          expiryHours: 24,
          photoCaptions: [],
        }),
      );
      senderForm.append(
        'voice',
        new Blob([Buffer.alloc(2 * 1024 * 1024 + 100)], { type: 'audio/wav' }),
        'huge.wav',
      );
      const hugeRes = await fetch(`${BASE}/api/envelopes`, { method: 'POST', body: senderForm });
      check('voice rejects >2MB', hugeRes.status === 400 || hugeRes.status === 413);
    }
  }

  // ---------------------------------------------------------------- samples
  {
    const samples = await json('/api/samples');
    const themes = (samples.body.samples ?? samples.body ?? []).map((s) => s.theme);
    check(
      'samples include new themes',
      ['christmas', 'ramadan', 'shabebarat'].every((t) => themes.includes(t)),
      themes.join(','),
    );
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) {
    console.log('\nfailures:');
    failures.forEach((f) => console.log(' - ' + f));
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
