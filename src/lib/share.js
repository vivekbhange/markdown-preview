// Two kinds of share link.
//
// Short link (default): /s/<id>#<key>. The browser compresses the document, encrypts it with AES-GCM under a
// fresh random key, and stores only the encrypted bytes on the server (worker/share.js), which returns <id>.
// The key travels in the fragment after #, which browsers never send to a server, so the server holds
// bytes it cannot read. Links expire after SHARE_DAYS.
//
// Full link (fallback, and for old links): #md=<document>, deflated and base64url-encoded. Nothing is stored
// anywhere; used when the short-link store cannot be reached.
import { deflateSync, inflateSync, strToU8, strFromU8 } from 'fflate';

const toB64url = (u8) => {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const u8 = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
  return u8;
};

export function encode(markdown) {
  return toB64url(deflateSync(strToU8(markdown), { level: 9 }));
}

export function decode(fragment) {
  const m = String(fragment).match(/(?:^#?|&)md=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try { return strFromU8(inflateSync(fromB64url(m[1]))); } catch { return null; }
}

/** Some chat apps and browsers cut very long links; warn above this length. */
export const LONG_LINK = 8000;

// ---- short links ----
export const SHARE_DAYS = 90;
export const MAX_SHARE_BYTES = 512 * 1024; // encrypted size; the server enforces the same limit
export const SHARE_VERSION = 1;
export const SHORT_PATH = /^\/s\/([A-Za-z0-9]{8,16})\/?$/;
const IV_BYTES = 12;

/** Compress and encrypt. Returns the bytes to store and the key for the link's fragment. */
export async function seal(markdown) {
  const raw = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, deflateSync(strToU8(markdown), { level: 9 })));
  const body = new Uint8Array(1 + IV_BYTES + ct.length);
  body[0] = SHARE_VERSION;
  body.set(iv, 1);
  body.set(ct, 1 + IV_BYTES);
  return { body, key: toB64url(raw) };
}

/** Decrypt and decompress what seal() made. Throws if the key is wrong or the bytes were changed. */
export async function unseal(bytes, keyText) {
  const u8 = new Uint8Array(bytes);
  if (u8[0] !== SHARE_VERSION || u8.length <= 1 + IV_BYTES) throw new Error('Not a share');
  const key = await crypto.subtle.importKey('raw', fromB64url(keyText), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8.subarray(1, 1 + IV_BYTES) }, key, u8.subarray(1 + IV_BYTES));
  return strFromU8(inflateSync(new Uint8Array(plain)));
}

/** Store the encrypted document and return the short link. Throws if the store can't be reached. */
export async function createShortLink(markdown, origin = location.origin) {
  const { body, key } = await seal(markdown);
  if (body.length > MAX_SHARE_BYTES) throw new Error('Too big for a short link');
  const res = await fetch('/api/share', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body });
  if (!res.ok) throw new Error(`Share store answered ${res.status}`);
  const { id } = await res.json();
  if (!/^[A-Za-z0-9]{8,16}$/.test(id)) throw new Error('Bad id');
  return `${origin}/s/${id}#${key}`;
}

/** Fetch and open a short link's document. */
export async function openShortLink(id, keyText) {
  if (!keyText) throw new Error('The link is missing its key');
  const res = await fetch(`/api/share/${id}`);
  if (!res.ok) throw new Error(res.status === 404 ? 'expired' : `Share store answered ${res.status}`);
  return unseal(await res.arrayBuffer(), keyText);
}
