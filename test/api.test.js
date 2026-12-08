import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';

let server, base;
const TOKEN = 'test-token';

before(async () => {
  const config = { ...loadConfig({}), dbPath: ':memory:', adminToken: TOKEN, acceptAfterDeadline: true };
  const { app } = createApp(config);
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const post = (path, body, headers = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const admin = (path, opts = {}) => fetch(base + '/api/admin' + path, { ...opts, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } });
const valid = { name: 'Asha Kapoor', email: 'asha@example.com', company: 'Glow Labs', website: 'glowlabs.in', platform: 'Shopify', market: 'India', goal: 'More mobile sales', referral: 'Arun Krishna' };

test('serves the landing page and content', async () => {
  const page = await fetch(base + '/');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /2027 Website Rebirth/);
  const c = await (await fetch(base + '/api/content')).json();
  assert.equal(c.pricing.IN.price, '₹49,999');
  assert.equal(c.market, null);
  assert.deepEqual(c.availability.A, { capacity: 10, taken: 0 });
});

test('ships critical Proof and Voices content in the HTML for non-JavaScript crawlers', async () => {
  const page = await fetch(base + '/');
  const html = await page.text();
  assert.match(html, /Brinovelle<\/h3>/);
  assert.match(html, /Baseline → Day 30/);
  assert.match(html, /The team made me feel smart, never silly/);
  assert.match(html, /I used to dread customer messages saying the site wasn't working/);
});

test('detects market from CDN country header', async () => {
  const inC = await (await fetch(base + '/api/content', { headers: { 'cf-ipcountry': 'IN' } })).json();
  const usC = await (await fetch(base + '/api/content', { headers: { 'cf-ipcountry': 'US' } })).json();
  assert.equal(inC.market, 'IN');
  assert.equal(usC.market, 'INTL');
});

test('validates applications', async () => {
  const res = await post('/api/applications', { ...valid, email: 'nope' });
  assert.equal(res.status, 422);
  assert.ok((await res.json()).fields.email);
});

test('stores an application, normalises the URL and dedupes', async () => {
  const res = await post('/api/applications', valid);
  assert.equal(res.status, 201);
  const { id } = await res.json();
  assert.ok(id > 0);
  const again = await post('/api/applications', valid);
  assert.equal(again.status, 200);
  assert.equal((await again.json()).duplicate, true);
  const { applications } = await (await admin('/applications')).json();
  assert.equal(applications[0].website, 'https://glowlabs.in');
  assert.equal(applications[0].amount, 49999);
  assert.equal(applications[0].referral, 'Arun Krishna');
});

test('silently drops honeypot submissions', async () => {
  const res = await post('/api/applications', { ...valid, email: 'bot@example.com', company_website: 'spam' });
  assert.equal(res.status, 201);
  const { applications } = await (await admin('/applications?q=bot@example.com')).json();
  assert.equal(applications.length, 0);
});

test('admin requires a token', async () => {
  assert.equal((await fetch(base + '/api/admin/stats')).status, 401);
  assert.equal((await fetch(base + '/api/admin/stats', { headers: { Authorization: 'Bearer wrong' } })).status, 401);
});

test('paid status needs a cohort and fills a seat', async () => {
  const { applications } = await (await admin('/applications')).json();
  const id = applications[0].id;
  const noCohort = await admin(`/applications/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'paid' }) });
  assert.equal(noCohort.status, 422);
  const ok = await admin(`/applications/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'paid', cohort: 'A' }) });
  assert.equal(ok.status, 200);
  const c = await (await fetch(base + '/api/content')).json();
  assert.equal(c.availability.A.taken, 1);
  const stats = await (await admin('/stats')).json();
  assert.equal(stats.byStatus.paid, 1);
});

test('exports CSV', async () => {
  const res = await admin('/applications.csv');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Glow Labs/);
});
