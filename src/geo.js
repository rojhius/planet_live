// Utilidades geográficas compartidas (mismo sistema de coordenadas que three-globe).
export const R = 100;
const D2R = Math.PI / 180;

export function toXYZ(lat, lng, alt, out, i) {
  const phi = (90 - lat) * D2R;
  const theta = (90 - lng) * D2R;
  const r = R * (1 + alt);
  const s = Math.sin(phi);
  out[i] = r * s * Math.cos(theta);
  out[i + 1] = r * Math.cos(phi);
  out[i + 2] = r * s * Math.sin(theta);
}

// Punto subsolar (dónde está el sol en vertical ahora mismo).
export function subsolar(date) {
  const n = date.getTime() / 864e5 + 2440587.5 - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = (357.528 + 0.9856003 * n) * D2R;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R;
  const eps = (23.439 - 0.0000004 * n) * D2R;
  const decl = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / D2R;
  const gmst = (280.46061837 + 360.98564736629 * n) % 360;
  let lng = ra - gmst;
  lng = ((lng + 540) % 360) - 180;
  return { lat: decl / D2R, lng };
}

// Avanza una posición siguiendo un rumbo (navegación a estima).
export function advance(lat, lng, headingDeg, meters) {
  const d = meters / 6371000;
  const h = headingDeg * D2R;
  const la = lat * D2R;
  const lo = lng * D2R;
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(h));
  const lo2 = lo + Math.atan2(Math.sin(h) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
  return [la2 / D2R, ((lo2 / D2R + 540) % 360) - 180];
}

export function parseTLE(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trimEnd()).filter(Boolean);
  const out = [];
  for (let i = 0; i < lines.length - 2; i++) {
    if (lines[i + 1].startsWith('1 ') && lines[i + 2].startsWith('2 ')) {
      out.push({ name: lines[i].trim(), l1: lines[i + 1], l2: lines[i + 2] });
      i += 2;
    }
  }
  return out;
}
