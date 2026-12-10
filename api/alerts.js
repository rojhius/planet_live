// Vercel Function: alertas de desastres en curso (GDACS: ciclones, inundaciones, volcanes, sequías, incendios graves).
import { fetchAlerts } from '../lib/gdacs.js';

export default async function handler(req, res) {
  try {
    const alerts = await fetchAlerts();
    res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=21600');
    res.status(200).json({ alerts });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e?.message || e), cause: String(e?.cause?.code || e?.cause?.message || '') });
  }
}
