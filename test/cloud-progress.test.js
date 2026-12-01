import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloudSync } from '../public/src/cloud-progress.js';
import { emptyProgress, recordStroke, recordSession } from '../public/src/progress.js';
import auth from '../api/lapwing.js';

function device(initial, fetcher) {
  const values = new Map();
  return createCloudSync({
    storage: { getItem: id => values.get(id), setItem: (id, value) => values.set(id, value) },
    initial, onUpdate() {}, onStatus() {}, fetcher
  });
}

test('first Google sign-in uploads legacy lesson progress and merges attempts across devices', async () => {
  const uploads = new Map();
  const owner = '10000000-0000-4000-8000-000000000001';
  let signedIn = true;
  const fetcher = async (url, request) => {
    const { snapshot, device: id } = JSON.parse(request.body);
    if (url.endsWith('sign-out')) {
      signedIn = false;
      return Response.json({ signedOut: true });
    }
    if (!signedIn) return Response.json({}, { status: 401 });
    if (snapshot) uploads.set(id, snapshot);
    return Response.json({ id: owner, devices: [...uploads].map(([device, snapshot]) => ({ device, snapshot })) });
  };
  const laptop = emptyProgress();
  laptop.started = true;
  for (let index = 1; index <= 7; index++) laptop.mastered['lesson-' + index] = index;
  recordStroke(laptop, 'SAT', 'AT', 250, 1000);
  recordSession(laptop, 'lesson', 'Starting P', 9, 10, 1000);
  const a = device(laptop, fetcher);
  assert.equal(await a.sync(), true);
  const other = emptyProgress();
  const b = device(other, fetcher);
  assert.equal(await b.sync(), true);
  assert.equal(Object.keys(other.mastered).length, 7);
  assert.equal(other.history.length, 1);
  assert.equal(other.chords.SAT.attempts, 1);
  recordStroke(other, 'SAT', 'SAT', 100, 2000);
  other.mastered['lesson-8'] = 2000;
  b.capture(other);
  await b.sync();
  await a.sync();
  assert.equal(laptop.mastered['lesson-8'], 2000);
  assert.equal(laptop.chords.SAT.attempts, 2);
  assert.equal(laptop.chords.SAT.streak, 1);
  await b.signOut();
  assert.equal(b.connected(), false);
  assert.equal(other.mastered['lesson-8'], 2000);
});

function mockResponse() {
  return {
    headers: new Map(),
    setHeader(key, value) { this.headers.set(key, value); },
    status(status) { this.statusCode = status; return this; },
    json(payload) { this.payload = payload; },
    redirect(status, url) { this.statusCode = status; this.location = url; }
  };
}

test('Google sign-in uses an HTTP-only PKCE verifier and a fixed callback', async () => {
  const res = mockResponse();
  await auth({ method: 'GET', query: { action: 'sign-in' }, headers: {} }, res);
  const url = new URL(res.location);
  assert.equal(res.statusCode, 303);
  assert.equal(url.searchParams.get('provider'), 'google');
  assert.equal(url.searchParams.get('code_challenge_method'), 's256');
  assert.equal(url.searchParams.get('redirect_to'), 'https://steno-jig-sooty.vercel.app/api/lapwing?action=callback');
  assert.match(res.headers.get('Set-Cookie')[0], /HttpOnly; Secure; SameSite=Lax/);
});

test('cross-origin writes and unsigned sync requests are rejected', async () => {
  const foreign = mockResponse();
  await auth({ method: 'POST', query: { action: 'sync' }, headers: { origin: 'https://example.org' } }, foreign);
  assert.equal(foreign.statusCode, 403);
  const guest = mockResponse();
  await auth({ method: 'POST', query: { action: 'sync' }, headers: {
    origin: 'https://steno-jig-sooty.vercel.app', 'content-type': 'application/json'
  } }, guest);
  assert.equal(guest.statusCode, 401);
});

test('the custom domain supplies its own callback, browser origin and cookie scope', async () => {
  const { default: mounted } = await import('../api/steno-lapwing.js');
  const login = mockResponse();
  await mounted({ method: 'GET', query: { action: 'sign-in' }, headers: {} }, login);
  assert.equal(new URL(login.location).searchParams.get('redirect_to'),
    'https://nattie.co/steno/api/lapwing?action=callback');
  assert.match(login.headers.get('Set-Cookie')[0], /Path=\/steno\/api\/lapwing;/);
  const callback = mockResponse();
  await mounted({ method: 'GET', query: { action: 'callback' }, headers: {} }, callback);
  assert.equal(callback.location, '/steno/?sync=error');
  const sync = mockResponse();
  await mounted({ method: 'POST', query: { action: 'sync' }, headers: {
    origin: 'https://nattie.co', 'content-type': 'application/json'
  } }, sync);
  assert.equal(sync.statusCode, 401);
});
