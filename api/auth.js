import { timingSafeEqual } from 'node:crypto';
import { isAuthorized, setAccessCookie } from './_auth.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'GET') {
    // Require a fresh password on every new page load: revoke any prior access cookie.
    res.setHeader('Set-Cookie', 'dkwin_access=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT');
    return res.status(200).json({ ok: true, authenticated: false });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  const expected = process.env.DKWIN_LOGIN_PASSWORD || '';
  const supplied = String((req.body && req.body.password) || '');
  if (!expected || !supplied) return res.status(400).json({ ok: false, error: 'Password required' });
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return res.status(401).json({ ok: false, error: 'Incorrect password' });
  setAccessCookie(res);
  return res.status(200).json({ ok: true, authenticated: true });
}
