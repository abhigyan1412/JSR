import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { openDb } from '../src/db.js';
import { createApp } from '../src/server.js';

const ORIGIN = 'https://jsrnetsol.com';
const good = {
  name: 'Asha Rao', company: 'Acme Ltd', role: 'CIO', email: 'asha@acme.in', phone: '+91 98100 00000',
  city: 'Pune', interest: 'storage', message: 'Need 200TB', privacy_consent: 'Agreed', botcheck: '',
};

async function start(opts = {}) {
  const db = openDb(':memory:');
  const sent = [];
  const mailer = { notify: async i => { if (opts.mailFails) throw new Error('down'); sent.push(i); } };
  const config = { origins: [ORIGIN], policyVersion: '2026-11-30', ratePerHour: opts.rate ?? 100, maxBody: 20480 };
  const server = http.createServer(createApp({ db, mailer, config }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body, headers = {}) => fetch(base + '/inquiry', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...headers }, body: JSON.stringify(body),
  });
  return { db, sent, base, post, close: () => server.close() };
}
const tick = () => new Promise(r => setTimeout(r, 30));

test('valid inquiry is stored with consent and emailed', async () => {
  const s = await start();
  const res = await s.post(good);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN);
  await tick();
  const row = s.db.prepare('SELECT * FROM inquiries').get();
  assert.equal(row.company, 'Acme Ltd');
  assert.equal(row.consent_given, 1);
  assert.equal(row.consent_policy, '2026-11-30');
  assert.equal(row.email_status, 'sent');
  assert.equal(s.sent[0].interestLabel, 'Enterprise Storage Solutions');
  s.close();
});

test('missing consent is rejected', async () => {
  const s = await start();
  const res = await s.post({ ...good, privacy_consent: '' });
  assert.equal(res.status, 422);
  assert.ok((await res.json()).errors.privacy_consent);
  s.close();
});

test('invalid fields are rejected', async () => {
  const s = await start();
  const res = await s.post({ ...good, email: 'nope', interest: 'hacking' });
  const j = await res.json();
  assert.equal(res.status, 422);
  assert.ok(j.errors.email && j.errors.interest);
  s.close();
});

test('honeypot submission is silently dropped', async () => {
  const s = await start();
  const res = await s.post({ ...good, botcheck: 'http://spam' });
  assert.equal(res.status, 200);
  assert.equal(s.db.prepare('SELECT COUNT(*) n FROM inquiries').get().n, 0);
  s.close();
});

test('foreign origin is refused', async () => {
  const s = await start();
  const res = await s.post(good, { Origin: 'https://evil.example' });
  assert.equal(res.status, 403);
  s.close();
});

test('preflight allowed only for our origin', async () => {
  const s = await start();
  const ok = await fetch(s.base + '/inquiry', { method: 'OPTIONS', headers: { Origin: ORIGIN } });
  const bad = await fetch(s.base + '/inquiry', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
  assert.equal(ok.status, 204);
  assert.equal(bad.status, 403);
  s.close();
});

test('rate limit kicks in', async () => {
  const s = await start({ rate: 2 });
  await s.post(good); await s.post(good);
  assert.equal((await s.post(good)).status, 429);
  s.close();
});

test('email outage still keeps the inquiry', async () => {
  const s = await start({ mailFails: true });
  assert.equal((await s.post(good)).status, 200);
  await tick();
  assert.equal(s.db.prepare('SELECT email_status s FROM inquiries').get().s, 'failed');
  s.close();
});

test('oversized and malformed bodies are rejected', async () => {
  const s = await start();
  assert.equal((await s.post({ ...good, message: 'x'.repeat(30000) })).status, 413);
  const bad = await fetch(s.base + '/inquiry', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: '{' });
  assert.equal(bad.status, 400);
  s.close();
});
