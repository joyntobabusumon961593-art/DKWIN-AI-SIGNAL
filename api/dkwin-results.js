function uniquePageNumbers(pages) {
  return new Set(pages.map(page => page && page.data && page.data.pageNo).filter(value => value != null).map(String));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const hosts = [
    'https://draw.ar-lottery02.com/WinGo/WinGo_30S/GetHistoryIssuePage.json',
    'https://draw.ar-lottery01.com/WinGo/WinGo_30S/GetHistoryIssuePage.json'
  ];
  const failures = [];

  for (const base of hosts) {
    try {
      const pages = await Promise.all(Array.from({ length: 5 }, async (_, i) => {
        const url = base + '?pageSize=10&pageNo=' + (i + 1) + '&_=' + Date.now() + '-' + i;
        const response = await fetch(url, {
          headers: {
            'Accept': 'application/json, text/plain, */*',
            'User-Agent': 'Mozilla/5.0 DKWIN-SIGNAL-result-check/1.0',
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache'
          },
          signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      }));

      const first = pages[0];
      const allRows = pages.flatMap(page => page && page.data && Array.isArray(page.data.list) ? page.data.list : []);
      if (!allRows.length) throw new Error('Empty result history');
      if (uniquePageNumbers(pages).length < 2) throw new Error('Pagination did not advance; upstream returned the same page for every request.');

      const unique = Array.from(new Map(allRows.map(row => [String(row.issueNumber), row])).values())
        .sort((a, b) => String(b.issueNumber).localeCompare(String(a.issueNumber)))
        .slice(0, 50);

      return res.status(200).json({
        ok: true,
        verifiedForDkwin: false,
        source: new URL(base).host,
        game: 'WinGo_30S',
        fetchedAt: new Date().toISOString(),
        data: {
          ...first.data,
          data: { ...first.data.data, list: unique, returnedCount: unique.length }
        }
      });
    } catch (error) {
      failures.push({
        host: new URL(base).host,
        error: error && error.name === 'TimeoutError' ? 'timeout' : String(error && error.message || 'fetch_error')
      });
    }
  }

  return res.status(502).json({
    ok: false,
    verifiedForDkwin: false,
    error: 'No candidate public result feed returned five valid pages.',
    attempts: failures
  });
}
