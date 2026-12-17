// End-to-end API smoke test (local only)
import { readFileSync } from 'node:fs';

const API = 'http://localhost:8787';
const ORIGIN = 'http://localhost:5173';
const log = (...a) => console.log(...a);

async function json(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function payload(overrides = {}) {
  return {
    theme: 'thankyou',
    to: 'Test Friend',
    from: 'Tester',
    openMethod: 'tap',
    taps: 2,
    letter:
      'Thank you for testing this little envelope.\n\nIt travelled through the whole stack and landed here.',
    letterFont: 'caveat',
    loveMeter: 100,
    music: { kind: 'none' },
    expiryHours: 1,
    photoCaptions: ['test memory'],
    ...overrides,
  };
}

async function create(overrides = {}, withPhoto = true) {
  const form = new FormData();
  form.append('payload', JSON.stringify(payload(overrides)));
  if (withPhoto) {
    const png = readFileSync('uploads/3wk4NFy-s1.png');
    form.append('photos', new Blob([png], { type: 'image/png' }), 'memory-1.png');
  }
  const res = await fetch(`${API}/api/envelopes`, {
    method: 'POST',
    headers: { Origin: ORIGIN },
    body: form,
  });
  return { status: res.status, body: await json(res) };
}

function assert(cond, label) {
  log(`${cond ? 'PASS' : 'FAIL'}  ${label}`);
  if (!cond) process.exitCode = 1;
}

// 1. create
const c = await create();
log('\ncreate â†’', c.status, JSON.stringify(c.body).slice(0, 300));
assert(c.status === 201 && c.body.id && c.body.url, 'create returns id + url');
assert(c.body.senderUrl && c.body.senderUrl.includes('/s/'), 'create returns senderUrl');
const id = c.body.id;
const token = c.body.senderUrl.split('/s/')[1];

// 2. open
let r = await fetch(`${API}/api/envelopes/${id}`);
let b = await json(r);
log('open    â†’', r.status, b.status || JSON.stringify(b).slice(0, 200));
assert(r.status === 200 && b.status === 'ok', 'open is ok');
assert(b.envelope?.to === 'Test Friend', 'envelope payload round-trips');
assert(Array.isArray(b.envelope?.photos) && b.envelope.photos.length === 1, 'photo attached');
if (b.envelope?.photos?.[0]) {
  const photo = await fetch(`${ORIGIN}${b.envelope.photos[0].url}`);
  assert(photo.status === 200, 'photo is served');
}

// 3. reply
r = await fetch(`${API}/api/envelopes/${id}/replies`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
  body: JSON.stringify({ emoji: '❤️', message: 'Thank you back!' }),
});
b = await json(r);
log('reply   â†’', r.status, JSON.stringify(b).slice(0, 160));
assert(r.status === 201 || r.status === 200, 'reply accepted');

// 4. sender
r = await fetch(`${API}/api/sender/${token}`);
b = await json(r);
log('sender  â†’', r.status, JSON.stringify(b).slice(0, 240));
assert(r.status === 200 && b.envelope?.id === id, 'sender page shows envelope');
assert(Array.isArray(b.replies) && b.replies.length === 1, 'sender page shows reply');

// 5. bad reply reaction
r = await fetch(`${API}/api/envelopes/${id}/replies`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
  body: JSON.stringify({ emoji: '<script>', message: 'x' }),
});
assert(r.status === 400, 'invalid reaction rejected');

// 6. password envelope
const pc = await create({ theme: 'love', password: 'hunter22', photoCaptions: [], withPhoto: false }, false);
assert(pc.status === 201, 'password envelope created');
r = await fetch(`${API}/api/envelopes/${pc.body.id}`);
b = await json(r);
assert(b.status === 'locked', 'password envelope is locked');
r = await fetch(`${API}/api/envelopes/${pc.body.id}/unlock`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
  body: JSON.stringify({ password: 'wrong' }),
});
assert(r.status === 401, 'wrong password rejected');
r = await fetch(`${API}/api/envelopes/${pc.body.id}/unlock`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
  body: JSON.stringify({ password: 'hunter22' }),
});
b = await json(r);
assert(r.status === 200 && b.status === 'ok', 'right password unlocks');

// 7. unlock-at envelope
const fc = await create(
  { theme: 'birthday', unlockAt: Date.now() + 3600_000, expiryHours: 5, photoCaptions: [], withPhoto: false },
  false,
);
assert(fc.status === 201, 'future unlock envelope created');
r = await fetch(`${API}/api/envelopes/${fc.body.id}`);
b = await json(r);
assert(b.status === 'timed' && b.unlockAt, 'future unlock is timed');

// 8. unlockAt after expiry rejected
const bad = await create(
  {
    theme: 'birthday',
    unlockAt: Date.now() + 10 * 3600_000,
    expiryHours: 1,
    photoCaptions: [],
    withPhoto: false,
  },
  false,
);
assert(bad.status === 400, 'unlockAt after expiry rejected');

// 9. invalid id
r = await fetch(`${API}/api/envelopes/ZZZZZZZ`);
assert(r.status === 404, 'unknown id is 404');

// 10. bad theme
const badTheme = await create({ theme: 'nope', photoCaptions: [], withPhoto: false }, false);
assert(badTheme.status === 400, 'invalid theme rejected');

// 11. oversize text
const longText = await create({ letter: 'x'.repeat(9000), photoCaptions: [], withPhoto: false }, false);
assert(longText.status === 201, 'oversize letter accepted then capped');
const lid = longText.body.id;
const lr = await json(await fetch(`${API}/api/envelopes/${lid}`));
assert(lr.envelope?.letter?.length <= 4000, 'oversize letter capped at 4000');

// 12. samples
r = await fetch(`${API}/api/samples`);
b = await json(r);
assert(Array.isArray(b.samples) && b.samples.length === 9, 'nine samples seeded');

log('\ndone');
