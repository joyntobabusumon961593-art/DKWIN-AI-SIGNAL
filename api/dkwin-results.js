export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const candidates = [
    'https://draw.ar-lottery02.com/WinGo/WinGo_30S/GetHistoryIssuePage.json?pageSize=50&pageNo=1',
    'https://draw.ar-lottery01.com/WinGo/WinGo_30S/GetHistoryIssuePage.json?pageSize=50&pageNo=1'
  ];

  const failures = [];
  for (const url of candidates) {
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 DKWIN-SIGNAL-result-check/1.0'
        },
        signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) {
        failures.push({ host: new URL(url).host, status: response.status });
        continue;
      }
      const data = await response.json();
      return res.status(200).json({
        ok: true,
        verifiedForDkwin: false,
        source: new URL(url).host,
        game: 'WinGo_30S',
        fetchedAt: new Date().toISOString(),
        data
      });
    } catch (error) {
      failures.push({
        host: new URL(url).host,
        error: error && error.name === 'TimeoutError' ? 'timeout' : 'fetch_or_json_error'
      });
    }
  }

  return res.status(502).json({
    ok: false,
    verifiedForDkwin: false,
    error: 'No candidate public result feed responded with valid JSON.',
    attempts: failures
  });
}
