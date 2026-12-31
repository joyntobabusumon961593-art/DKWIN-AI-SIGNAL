import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'dkwin_access';
const MAX_AGE = 30 * 24 * 60 * 60;

function signature(payload) {
  return createHmac('sha256', process.env.DKWIN_AUTH_SECRET || '').update(payload).digest('hex');
}

export function isAuthorized(req) {
  const raw = String(req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(COOKIE + '='));
  if (!raw || !process.env.DKWIN_AUTH_SECRET) return false;
  const token = decodeURIComponent(raw.slice(COOKIE.length + 1));
  const parts = token.split('.');
  if (parts.length !== 2 || !/^\d+$/.test(parts[0])) return false;
  const expires = Number(parts[0]);
  if (!Number.isSafeInteger(expires) || expires < Date.now()) return false;
  const expected = Buffer.from(signature(parts[0]));
  const supplied = Buffer.from(parts[1]);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function setAccessCookie(res) {
  const expires = String(Date.now() + MAX_AGE * 1000);
  const token = expires + '.' + signature(expires);
  res.setHeader('Set-Cookie', COOKIE + '=' + encodeURIComponent(token) + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + MAX_AGE);
}
