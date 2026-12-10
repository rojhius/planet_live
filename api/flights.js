// Vercel Function: todos los aviones en el aire ahora mismo (OpenSky Network).
// Con OPENSKY_CLIENT_ID y OPENSKY_CLIENT_SECRET (cuenta gratuita) el límite diario es 10 veces mayor.
const TOKEN_URL = 'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';
const STATES_URL = 'https://opensky-network.org/api/states/all';

let token = null;
let tokenExp = 0;

async function getToken() {
  const id = process.env.OPENSKY_CLIENT_ID;
  const secret = process.env.OPENSKY_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (token && Date.now() < tokenExp) return token;
  const r = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error('auth ' + r.status);
  const j = await r.json();
  token = j.access_token;
  tokenExp = Date.now() + Math.max(60, (j.expires_in || 1800) - 120) * 1000;
  return token;
}

const r4 = (v) => Math.round(v * 1e4) / 1e4;

export default async function handler(req, res) {
  try {
    const t = await getToken().catch(() => null);
    const r = await fetch(STATES_URL, {
      headers: t ? { Authorization: `Bearer ${t}` } : {},
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) throw new Error('OpenSky ' + r.status);
    const j = await r.json();
    const f = [];
    for (const s of j.states || []) {
      // s: [icao24, callsign, country, timePos, lastContact, lon, lat, baroAlt, onGround, velocity, track, vRate, sensors, geoAlt, ...]
      if (s[8] || s[5] == null || s[6] == null) continue;
      f.push([
        s[0],
        (s[1] || '').trim(),
        s[2] || '',
        r4(s[6]),
        r4(s[5]),
        Math.round(s[13] ?? s[7] ?? 0),
        Math.round((s[9] || 0) * 10) / 10,
        Math.round(s[10] || 0),
        Math.round((s[11] || 0) * 10) / 10,
      ]);
    }
    // Sin credenciales el cupo es pequeño: se guarda más tiempo en la caché de Vercel.
    const maxAge = t ? 90 : 900;
    res.setHeader('Cache-Control', `public, s-maxage=${maxAge}, stale-while-revalidate=3600`);
    res.status(200).json({ time: j.time || Math.floor(Date.now() / 1000), f });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e?.message || e), cause: String(e?.cause?.code || e?.cause?.message || '') });
  }
}
