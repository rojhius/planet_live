// Predicción de los pasos de la ISS sobre un lugar, y si se verán a simple vista.
import { propagate, gstime, eciToEcf, ecfToLookAngles } from 'satellite.js';
import { subsolar } from './geo.js';

const D2R = Math.PI / 180;
const EARTH = 6371;

function sunVec(date) {
  const s = subsolar(date);
  const la = s.lat * D2R;
  const lo = s.lng * D2R;
  return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
}

// Grados de elevación del sol en un lugar (aprox. sin paralaje).
export function sunElevation(lat, lng, date = new Date()) {
  const s = sunVec(date);
  const la = lat * D2R;
  const lo = lng * D2R;
  const o = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
  return Math.asin(o[0] * s[0] + o[1] * s[1] + o[2] * s[2]) / D2R;
}

function sunlit(ecf, s) {
  const d = ecf.x * s[0] + ecf.y * s[1] + ecf.z * s[2];
  if (d > 0) return true;
  const px = ecf.x - d * s[0];
  const py = ecf.y - d * s[1];
  const pz = ecf.z - d * s[2];
  return Math.hypot(px, py, pz) > EARTH;
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const dirOf = (azRad) => COMPASS[Math.round(((azRad / D2R) % 360) / 45) % 8];

export function predictPasses(rec, lat, lng, { hours = 72, minEl = 10, max = 6 } = {}) {
  const obs = { latitude: lat * D2R, longitude: lng * D2R, height: 0.1 };
  const start = Date.now();
  const passes = [];
  let cur = null;
  for (let t = start; t < start + hours * 3600e3; t += 20000) {
    const date = new Date(t);
    const p = propagate(rec, date);
    if (!p || !p.position) continue;
    const ecf = eciToEcf(p.position, gstime(date));
    const look = ecfToLookAngles(obs, ecf);
    const el = look.elevation / D2R;
    if (el >= minEl) {
      if (!cur) cur = { start: t, maxEl: el, startAz: look.azimuth, endAz: look.azimuth, visible: false, end: t };
      if (el > cur.maxEl) cur.maxEl = el;
      cur.end = t;
      cur.endAz = look.azimuth;
      if (!cur.visible) {
        const s = sunVec(date);
        if (sunElevation(lat, lng, date) < -6 && sunlit(ecf, s)) cur.visible = true;
      }
    } else if (cur) {
      passes.push({
        start: new Date(cur.start),
        minutes: Math.max(1, Math.round((cur.end - cur.start) / 60000)),
        maxEl: Math.round(cur.maxEl),
        from: dirOf(cur.startAz),
        to: dirOf(cur.endAz),
        visible: cur.visible,
      });
      cur = null;
      if (passes.length >= 40) break;
    }
  }
  const visible = passes.filter((p) => p.visible);
  return { visible: visible.slice(0, max), next: passes[0] || null };
}
