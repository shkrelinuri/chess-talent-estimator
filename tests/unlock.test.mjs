import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { puzzles } from '../lib/puzzles.js';

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.example';
process.env.SUPABASE_SECRET_KEY = 'secret';
process.env.GUMROAD_PRODUCT_ID = 'product-1';

const { POST: unlock } = await import('../app/api/verify-license/route.server.js');
const { POST: breakdown } = await import('../app/api/breakdown/route.server.js');

const users = { 'token-a': 'user-a', 'token-b': 'user-b' };
let rows;
let licenses;
let gumroadDown;
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Stand-ins for Supabase and Gumroad.
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input);
  if (url.host === 'api.gumroad.com') {
    if (gumroadDown) return json({}, 503);
    const form = new URLSearchParams(init.body);
    assert.equal(form.get('product_id'), 'product-1');
    const purchase = licenses[form.get('license_key')];
    return purchase ? json({ success: true, purchase }) : json({ success: false }, 404);
  }
  if (url.pathname === '/auth/v1/user') {
    const id = users[new Headers(init.headers).get('authorization')?.replace('Bearer ', '')];
    return id ? json({ id }) : json({ message: 'invalid token' }, 401);
  }
  assert.equal(url.pathname, '/rest/v1/unlocked_users');
  if (init.method === 'POST') {
    const row = JSON.parse(init.body);
    const taken = Object.values(rows).some((item) => item.license_key === row.license_key && item.user_id !== row.user_id);
    if (taken) return json({ code: '23505', message: 'duplicate key' }, 409);
    rows[row.user_id] = row;
    return new Response(null, { status: 201 });
  }
  const row = rows[url.searchParams.get('user_id').replace('eq.', '')];
  return json(row ? [row] : []);
};

const post = (handler, token, body) => handler(new Request('https://app.example', {
  method: 'POST',
  headers: token ? { Authorization: `Bearer ${token}` } : {},
  body: JSON.stringify(body),
}));
const answers = puzzles.slice(0, 10).map((puzzle) => ({ puzzleId: puzzle.id, correct: true, elapsedMs: 5000 }));

beforeEach(() => {
  rows = {};
  licenses = { GOOD: { license_key: 'GOOD' }, REFUNDED: { license_key: 'REFUNDED', refunded: true }, DISPUTED: { license_key: 'DISPUTED', disputed: true } };
  gumroadDown = false;
});

test('a paid key unlocks the breakdown', async () => {
  assert.equal((await post(breakdown, 'token-a', { answers })).status, 403);
  assert.equal((await post(unlock, 'token-a', { licenseKey: ' GOOD ' })).status, 200);
  const response = await post(breakdown, 'token-a', { answers });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).breakdown.rating, '1600-1800 range');
});

test('a visitor who is not signed in gets nothing', async () => {
  for (const token of [null, 'made-up']) {
    assert.equal((await post(unlock, token, { licenseKey: 'GOOD' })).status, 401);
    assert.equal((await post(breakdown, token, { answers })).status, 401);
  }
  assert.deepEqual(rows, {});
});

test('the account comes from the session, not the request', async () => {
  await post(unlock, 'token-a', { licenseKey: 'GOOD', user_id: 'user-b', unlocked: true });
  assert.deepEqual(Object.keys(rows), ['user-a']);
});

test('fake, refunded and disputed keys are refused', async () => {
  for (const licenseKey of ['FAKE', 'REFUNDED', 'DISPUTED', '', 42]) {
    assert.equal((await post(unlock, 'token-a', { licenseKey })).status, 400);
  }
  assert.deepEqual(rows, {});
});

test('one key works for one account', async () => {
  assert.equal((await post(unlock, 'token-a', { licenseKey: 'GOOD' })).status, 200);
  assert.equal((await post(unlock, 'token-a', { licenseKey: 'GOOD' })).status, 200);
  assert.equal((await post(unlock, 'token-b', { licenseKey: 'GOOD' })).status, 409);
  assert.equal((await post(breakdown, 'token-b', { answers })).status, 403);
});

test('a refund ends access, but a Gumroad outage does not', async () => {
  await post(unlock, 'token-a', { licenseKey: 'GOOD' });
  gumroadDown = true;
  assert.equal((await post(breakdown, 'token-a', { answers })).status, 200);
  gumroadDown = false;
  licenses.GOOD.refunded = true;
  assert.equal((await post(breakdown, 'token-a', { answers })).status, 403);
});

test('the breakdown needs a complete round', async () => {
  await post(unlock, 'token-a', { licenseKey: 'GOOD' });
  for (const bad of [undefined, [], answers.slice(1), Array(10).fill(answers[0]), Array(10).fill(null)]) {
    assert.equal((await post(breakdown, 'token-a', { answers: bad })).status, 400);
  }
});
