// Alertas de GDACS: consulta y formato compacto (lo usan la función de servidor y el navegador).
export function gdacsUrls(now = new Date()) {
  const to = now.toISOString().slice(0, 10);
  const from = new Date(now.getTime() - 30 * 864e5).toISOString().slice(0, 10);
  const base = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH';
  return [
    `${base}?eventlist=TC;FL;VO;DR&fromDate=${from}&toDate=${to}&alertlevel=Green;Orange;Red`,
    // Incendios forestales: solo los graves (los demás ya se ven en la capa de incendios).
    `${base}?eventlist=WF&fromDate=${from}&toDate=${to}&alertlevel=Orange;Red`,
  ];
}

export function compactAlerts(geo) {
  const out = [];
  const seen = new Set();
  for (const f of geo?.features || []) {
    const p = f.properties || {};
    const type = p.eventtype;
    if (!type || type === 'EQ') continue; // los terremotos ya vienen del USGS
    if (String(p.iscurrent).toLowerCase() === 'false') continue;
    const id = `${type}${p.eventid}`;
    if (seen.has(id)) continue;
    seen.add(id);
    let [lng, lat] = f.geometry?.type === 'Point' ? f.geometry.coordinates : [p.longitude ?? p.lon, p.latitude ?? p.lat];
    lat = Number(lat);
    lng = Number(lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    out.push({
      id,
      type,
      level: (p.alertlevel || 'Green').toLowerCase(),
      name: p.eventname || '',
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

export async function fetchAlerts(fetchFn = fetch, timeoutMs = 25000) {
  const res = await Promise.all(gdacsUrls().map(async (u) => {
    const r = await fetchFn(u, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
    if (r.status === 404 || r.status === 204) return { features: [] }; // sin eventos de ese tipo
    if (!r.ok) throw new Error('GDACS ' + r.status);
    const t = await r.text();
    return t ? JSON.parse(t) : { features: [] };
  }));
  return res.flatMap((g) => compactAlerts(g));
}
