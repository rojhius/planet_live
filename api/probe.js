// Temporal: diagnóstico de conectividad desde Vercel.
const URLS = [
  'https://opensky-network.org/api/states/all?lamin=40&lamax=41&lomin=-4&lomax=-3',
  'https://api.adsb.lol/v2/point/40.4/-3.7/250',
  'https://opendata.adsb.fi/api/v2/lat/40.4/lon/-3.7/dist/250',
  'https://re-api.adsb.lol/?box=40,41,-4,-3',
];
export async function probe() {
  return Promise.all(URLS.map(async (u) => {
    const t0 = Date.now();
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(9000), headers: { 'User-Agent': 'planet-live/1.0' } });
      const t = await r.text();
      return `${u} → ${r.status} ${Date.now() - t0}ms ${t.length}B ${t.slice(0, 80)}`;
    } catch (e) {
      return `${u} → ERR ${e.message} ${e.cause?.code || ''} ${Date.now() - t0}ms`;
    }
  }));
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await probe());
}
