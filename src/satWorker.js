// Calcula en segundo plano la posición de miles de satélites para no frenar la animación.
import { twoline2satrec, propagate, gstime, eciToGeodetic } from 'satellite.js';
import { toXYZ } from './geo.js';

let recs = [];
let timer = null;

function tick() {
  const now = new Date();
  const g = gstime(now);
  const pos = new Float32Array(recs.length * 3);
  for (let i = 0; i < recs.length; i++) {
    let p = null;
    try { p = recs[i] && propagate(recs[i], now); } catch { p = null; }
    const eci = p && p.position;
    if (!eci || !Number.isFinite(eci.x)) { pos[i * 3 + 1] = 0; continue; }
    const geo = eciToGeodetic(eci, g);
    toXYZ(geo.latitude * 57.29577951308232, geo.longitude * 57.29577951308232, geo.height / 6371, pos, i * 3);
  }
  postMessage({ t: now.getTime(), pos }, [pos.buffer]);
}

onmessage = (e) => {
  const { tles, every = 500 } = e.data;
  recs = [];
  for (const t of tles) {
    try { recs.push(twoline2satrec(t.l1, t.l2)); } catch { recs.push(null); }
  }
  clearInterval(timer);
  tick();
  timer = setInterval(tick, every);
};
