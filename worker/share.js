// Short-link store. Holds encrypted documents made by src/lib/share.js seal(); it never sees a key, so it
// cannot read them. KV binding: SHARES. Entries expire on their own after SHARE_DAYS.
import { SHARE_DAYS, MAX_SHARE_BYTES, SHARE_VERSION } from '../src/lib/share.js';

const ID_LEN = 10;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const ID_RE = /^[A-Za-z0-9]{8,16}$/;
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

function newId() {
  // 62 symbols; reject bytes >= 248 so every symbol is equally likely.
  let id = '';
  while (id.length < ID_LEN) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && id.length < ID_LEN) id += ALPHABET[b % 62];
    }
  }
  return id;
}

export async function createShare(request, env) {
  if (!env.SHARES) return json({ error: 'Short links are not set up.' }, 503);
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_SHARE_BYTES) return json({ error: 'Too big.' }, 413);
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.length > MAX_SHARE_BYTES) return json({ error: 'Too big.' }, 413);
  // Only accept what seal() makes: version byte, 12-byte IV, at least a 16-byte AES-GCM tag.
  if (body.length < 1 + 12 + 16 || body[0] !== SHARE_VERSION) return json({ error: 'Not a share.' }, 400);
  let id;
  for (let i = 0; i < 3; i++) {
    id = newId();
    if ((await env.SHARES.get(id, 'stream')) === null) break;
  }
  await env.SHARES.put(id, body, { expirationTtl: SHARE_DAYS * 86400 });
  return json({ id, days: SHARE_DAYS }, 201);
}

export async function readShare(id, env) {
  if (!env.SHARES) return json({ error: 'Short links are not set up.' }, 503);
  if (!ID_RE.test(id)) return json({ error: 'Not found.' }, 404);
  const data = await env.SHARES.get(id, 'arrayBuffer');
  if (data === null) return json({ error: 'Not found.' }, 404);
  // Encrypted and never changed once written, so it can be cached.
  return new Response(data, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'public, max-age=86400', 'X-Robots-Tag': 'noindex' } });
}
