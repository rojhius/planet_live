// Vercel Function: alertas de desastres en curso (GDACS: ciclones, inundaciones, volcanes, sequías, incendios).
const GDACS = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/EVENTS4APP';

export function compactAlerts(geo) {
  const out = [];
  for (const f of geo?.features || []) {
    const p = f.properties || {};
    const type = p.eventtype;
    if (!type || type === 'EQ') continue; // los terremotos ya vienen del USGS
    if (String(p.iscurrent).toLowerCase() === 'false') continue;
    let [lng, lat] = f.geometry?.type === 'Point' ? f.geometry.coordinates : [p.longitude ?? p.lon, p.latitude ?? p.lat];
    lat = Number(lat);
    lng = Number(lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    out.push({
      id: `${type}${p.eventid}`,
      type,
      level: (p.alertlevel || 'Green').toLowerCase(),
      name: p.eventname || p.name || '',
      country: p.country || '',
      from: p.fromdate || null,
      to: p.todate || null,
      severity: p.severitydata?.severitytext || '',
      url: p.url?.report || null,
      lat,
      lng,
    });
  }
  return out;
}

export default async function handler(req, res) {
  try {
    const r = await fetch(GDACS, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error('GDACS ' + r.status);
    const alerts = compactAlerts(await r.json());
    res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=21600');
    res.status(200).json({ alerts });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e?.message || e) });
  }
}
