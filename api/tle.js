// Vercel Function: órbitas (TLE) de CelesTrak, guardadas en caché varias horas para no saturar su servidor.
const GROUPS = new Set(['stations', 'starlink']);

export default async function handler(req, res) {
  const group = String(req.query?.group || 'stations');
  if (!GROUPS.has(group)) {
    res.status(400).json({ error: 'grupo no válido' });
    return;
  }
  try {
    const r = await fetch(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=tle`, {
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) throw new Error('CelesTrak ' + r.status);
    const text = await r.text();
    if (!/^1 /m.test(text)) throw new Error('respuesta vacía');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    res.status(200).send(text);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e?.message || e), cause: String(e?.cause?.code || e?.cause?.message || '') });
  }
}
