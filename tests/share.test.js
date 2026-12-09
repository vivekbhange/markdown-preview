import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seal, unseal, MAX_SHARE_BYTES } from '../src/lib/share.js';
import worker from '../worker/index.js';
import { highlight } from '../src/lib/highlight.js';

// In-memory stand-in for the SHARES KV namespace.
function fakeKV() {
  const m = new Map();
  return {
    m,
    async get(k, type) { const v = m.get(k); if (v === undefined) return null; return type === 'arrayBuffer' ? v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) : v; },
    async put(k, v, opts) { m.set(k, new Uint8Array(v)); this.lastOpts = opts; },
  };
}
const env = (kv) => ({ SHARES: kv, ASSETS: { fetch: async () => new Response('<!doctype html>editor', { headers: { 'Content-Type': 'text/html' } }) } });
const ORIGIN = 'https://markdown.vivekbhange.tech';

test('short links: seal and unseal round-trip, including Unicode', async () => {
  const doc = '# Héllo 👋\n\n| a | b |\n|---|---|\n| 1 | 2 |\n'.repeat(200);
  const { body, key } = await seal(doc);
  assert.equal(body[0], 1);
  assert.match(key, /^[A-Za-z0-9_-]{22}$/);
  assert.equal(await unseal(body, key), doc);
});

test('short links: a wrong key or changed bytes are refused', async () => {
  const { body, key } = await seal('secret');
  const other = (await seal('x')).key;
  await assert.rejects(unseal(body, other));
  const bent = body.slice(); bent[bent.length - 1] ^= 1;
  await assert.rejects(unseal(bent, key));
});

test('worker stores a share and returns it, with a 90-day expiry', async () => {
  const kv = fakeKV();
  const { body, key } = await seal('# Shared');
  const res = await worker.fetch(new Request(`${ORIGIN}/api/share`, { method: 'POST', body, headers: { Origin: ORIGIN } }), env(kv));
  assert.equal(res.status, 201);
  const { id } = await res.json();
  assert.match(id, /^[A-Za-z0-9]{10}$/);
  assert.equal(kv.lastOpts.expirationTtl, 90 * 86400);
  const got = await worker.fetch(new Request(`${ORIGIN}/api/share/${id}`), env(kv));
  assert.equal(got.status, 200);
  assert.equal(await unseal(await got.arrayBuffer(), key), '# Shared');
});

test('worker refuses junk, oversize, other sites and unknown ids', async () => {
  const kv = fakeKV();
  const post = (body, origin = ORIGIN) => worker.fetch(new Request(`${ORIGIN}/api/share`, { method: 'POST', body, headers: { Origin: origin } }), env(kv));
  assert.equal((await post(new TextEncoder().encode('plain text, not a share'))).status, 400);
  const big = new Uint8Array(MAX_SHARE_BYTES + 1); big[0] = 1;
  assert.equal((await post(big)).status, 413);
  assert.equal((await post((await seal('x')).body, 'https://evil.example')).status, 403);
  assert.equal(kv.m.size, 0);
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/share/Zz12345678`), env(kv))).status, 404);
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/share/..%2Fx`), env(kv))).status, 404);
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/share`), env(kv))).status, 405);
});

test('worker without the KV store answers 503, so the page falls back to a full link', async () => {
  const res = await worker.fetch(new Request(`${ORIGIN}/api/share`, { method: 'POST', body: (await seal('x')).body }), { ASSETS: env(null).ASSETS });
  assert.equal(res.status, 503);
});

test('/s/<id> serves the editor and is kept out of search results', async () => {
  const res = await worker.fetch(new Request(`${ORIGIN}/s/Ab3xK9pQ2z`), env(fakeKV()));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('X-Robots-Tag'), 'noindex');
  assert.match(await res.text(), /editor/);
});

test('editor colouring escapes HTML and keeps one numbered line per source line', () => {
  const html = highlight('# Title\n<script>alert(1)</script>\n\n**b** `c`');
  assert.equal((html.match(/class="ln"/g) || []).length, 4);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /class="t-h"/);
  assert.match(html, /class="t-b"/);
  assert.match(html, /class="t-c"/);
});
