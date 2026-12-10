// Vercel Function: aviones en el aire ahora mismo, de las redes comunitarias adsb.lol y adsb.fi.
// (OpenSky Network no acepta conexiones desde los servidores de Vercel.)
import { fetchFlights } from '../lib/adsb.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  try {
    // La rejilla se reparte en varias partes que el navegador pide a la vez (cada una a su ritmo).
    const parts = Math.min(8, Math.max(1, Number(req.query?.parts) || 1));
    const part = Math.min(parts - 1, Math.max(0, Number(req.query?.part) || 0));
    const { tiles, ok, ms, stats, f } = await fetchFlights({ part, parts });
    if (!ok) throw new Error('ninguna zona respondió');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    res.status(200).json({ time: Math.floor(Date.now() / 1000), tiles, ok, ms, stats, f });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e?.message || e), cause: String(e?.cause?.code || e?.cause?.message || '') });
  }
}
