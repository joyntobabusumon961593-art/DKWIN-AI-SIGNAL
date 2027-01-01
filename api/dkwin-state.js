import { isAuthorized } from './_auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (!isAuthorized(req)) return res.status(401).json({ ok: false, error: 'Authentication required' });
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const supabaseUrl = 'https://dsnceriiagmdiyxvsuox.supabase.co';
  const publicKey = 'sb_publishable_VaCxwC3_GkQ4UuSUH8sUKw_tKTenkNW';
  try {
    const cutoff = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString();
    const url = new URL('/rest/v1/dkwin_signals', supabaseUrl);
    url.searchParams.set('select', 'period,signal,result,created_at,result_at');
    url.searchParams.set('created_at', 'gte.' + cutoff);
    url.searchParams.set('order', 'period.desc');
    url.searchParams.set('limit', '6000');
    const response = await fetch(url, {
      headers: { apikey: publicKey, Authorization: 'Bearer ' + publicKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store'
    });
    if (!response.ok) throw new Error('Supabase HTTP ' + response.status);
    const rows = await response.json();
    return res.status(200).json({ ok: true, rows });
  } catch (error) {
    return res.status(502).json({ ok: false, error: String(error && error.message || 'State unavailable') });
  }
}
