// Vercel Function: incendios activos de las últimas 24 h (NASA FIRMS, satélites MODIS), agrupados en celdas.
const URL_MODIS = 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv';

export function aggregateFires(csv, cell = 0.25, max = 6000) {
  const lines = csv.split(/\r?\n/);
  const head = lines[0].split(',');
  const iLat = head.indexOf('latitude');
  const iLng = head.indexOf('longitude');
  const iFrp = head.indexOf('frp');
  const iConf = head.indexOf('confidence');
  const cells = new Map();
  for (let k = 1; k < lines.length; k++) {
    const c = lines[k].split(',');
    if (c.length < head.length) continue;
    const conf = Number(c[iConf]);
    if (Number.isFinite(conf) && conf < 30) continue;
    const lat = Number(c[iLat]);
    const lng = Number(c[iLng]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const key = `${Math.floor(lat / cell)}|${Math.floor(lng / cell)}`;
    const frp = Number(c[iFrp]) || 0;
    const e = cells.get(key);
    if (e) { e[0] += lat; e[1] += lng; e[2] += 1; e[3] += frp; }
    else cells.set(key, [lat, lng, 1, frp]);
  }
  return [...cells.values()]
    .map(([la, lo, n, frp]) => [Math.round((la / n) * 100) / 100, Math.round((lo / n) * 100) / 100, n, Math.round(frp)])
    .sort((a, b) => b[3] - a[3])
    .slice(0, max);
}

export default async function handler(req, res) {
  try {
    const r = await fetch(URL_MODIS, { signal: AbortSignal.timeout(40000) });
    if (!r.ok) throw new Error('FIRMS ' + r.status);
    const csv = await r.text();
    const fires = aggregateFires(csv);
    res.setHeader('Cache-Control', 'public, s-maxage=10800, stale-while-revalidate=86400');
    res.status(200).json({ updated: Date.now(), fires });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e?.message || e), cause: String(e?.cause?.code || e?.cause?.message || '') });
  }
}
