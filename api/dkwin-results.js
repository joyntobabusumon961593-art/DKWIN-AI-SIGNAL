import { isAuthorized } from './_auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (!isAuthorized(req)) return res.status(401).json({ ok: false, error: 'Authentication required' });

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const hosts = [
    'https://draw.ar-lottery02.com/WinGo/WinGo_30S/GetHistoryIssuePage.json',
    'https://draw.ar-lottery01.com/WinGo/WinGo_30S/GetHistoryIssuePage.json'
  ];
  const pageKeys = ['pageNo', 'pageNum', 'page', 'currentPage'];
  const failures = [];

  for (const base of hosts) {
    for (const pageKey of pageKeys) {
      try {
        const pages = await Promise.all(Array.from({ length: 5 }, async (_, i) => {
          const url = new URL(base);
          url.searchParams.set('pageSize', '10');
          url.searchParams.set(pageKey, String(i + 1));
          url.searchParams.set('_ts', String(Date.now()) + '-' + i);
          const response = await fetch(url.toString(), {
            headers: {
              'Accept': 'application/json, text/plain, */*',
              'User-Agent': 'Mozilla/5.0 DKWIN-SIGNAL-result-check/1.0',
              'Cache-Control': 'no-cache',
              'Pragma': 'no-cache'
            },
            signal: AbortSignal.timeout(8000),
            cache: 'no-store'
          });
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        }));

        const allRows = pages.flatMap(page => {
          if (page && page.data && Array.isArray(page.data.list)) return page.data.list;
          if (page && page.data && page.data.data && Array.isArray(page.data.data.list)) return page.data.data.list;
          return [];
        });
        const unique = Array.from(new Map(allRows.filter(row => row && row.issueNumber != null).map(row => [String(row.issueNumber), row])).values())
          .sort((a, b) => String(b.issueNumber).localeCompare(String(a.issueNumber)))
          .slice(0, 50);

        // Keep the live feed online even when the upstream ignores pagination.
        // In that case, return the latest available unique rows (usually 10).
        if (unique.length === 0) {
          throw new Error('No history rows returned');
        }

        const first = pages[0];
        const payload = first.data || {};
        return res.status(200).json({
          ok: true,
          verifiedForDkwin: false,
          source: new URL(base).host,
          pagination: pageKey,
          paginationVerified: unique.length >= 50,
          game: 'WinGo_30S',
          fetchedAt: new Date().toISOString(),
          data: {
            ...payload,
            list: unique,
            returnedCount: unique.length
          }
        });
      } catch (error) {
        failures.push({
          host: new URL(base).host,
          pagination: pageKey,
          error: error && error.name === 'TimeoutError' ? 'timeout' : String(error && error.message || 'fetch_error')
        });
      }
    }
  }

  return res.status(502).json({
    ok: false,
    verifiedForDkwin: false,
    error: 'Could not retrieve WinGo history from the public feed.',
    attempts: failures
  });
}
