// Vercel Function: la Tierra de ayer vista por satélite (NASA GIBS, VIIRS color real), con nubes y tormentas reales.
export function gibsUrl(date, width = 4096) {
  const day = date.toISOString().slice(0, 10);
  const q = new URLSearchParams({
    SERVICE: 'WMS', REQUEST: 'GetMap', VERSION: '1.3.0',
    LAYERS: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor', STYLES: '',
    FORMAT: 'image/jpeg', CRS: 'EPSG:4326', BBOX: '-90,-180,90,180',
    WIDTH: String(width), HEIGHT: String(width / 2), TIME: day,
  });
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${q}`;
}

export default async function handler(req, res) {
  try {
    const yesterday = new Date(Date.now() - 24 * 3600e3);
    const r = await fetch(gibsUrl(yesterday), { signal: AbortSignal.timeout(45000) });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/')) throw new Error('GIBS ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    res.status(200).send(buf);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e?.message || e), cause: String(e?.cause?.code || e?.cause?.message || '') });
  }
}
