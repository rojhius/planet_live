// Vercel Function: aviones en el aire ahora mismo, de las redes comunitarias adsb.lol y adsb.fi.
// (OpenSky Network no acepta conexiones desde los servidores de Vercel.)
import { fetchFlights } from '../lib/adsb.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  try {
    const { tiles, ok, ms, stats, f } = await fetchFlights();
    if (!ok) throw new Error('ninguna zona respondió');
    res.setHeader('Cache-Control', 'public, s-maxage=240, stale-while-revalidate=3600');
    res.status(200).json({ time: Math.floor(Date.now() / 1000), tiles, ok, ms, stats, f });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e?.message || e), cause: String(e?.cause?.code || e?.cause?.message || '') });
  }
}
