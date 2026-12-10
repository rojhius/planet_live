// Vuelos en directo desde redes comunitarias de receptores ADS-B (adsb.lol y adsb.fi).
// Sus API públicas responden por zonas (radio máximo 250 millas náuticas), así que
// se cubren las regiones con tráfico aéreo con una rejilla de círculos.
const REGIONS = [
  // [latMin, latMax, lngMin, lngMax, centro de más tráfico]
  [28, 66, -12, 45, [49, 6]], // Europa, norte de África y Oriente Próximo
  [16, 56, -128, -58, [38, -88]], // Norteamérica, México y Caribe
  [44, 60, -55, -14, [52, -30]], // corredor del Atlántico Norte
  [18, 46, 98, 146, [33, 118]], // China, Corea y Japón
  [8, 34, 66, 92, [22, 78]], // India
  [-10, 16, 92, 126, [5, 104]], // Sudeste asiático
  [-40, -12, 112, 155, [-32, 148]], // Australia
  [-36, 6, -80, -34, [-22, -46]], // Sudamérica
  [18, 32, 46, 60, [25, 54]], // Golfo Pérsico
  [-35, -18, 16, 34, [-28, 27]], // sur de África
  [56, 66, 46, 90, [57, 55]], // Rusia occidental
  [-1, 14, -18, 40, [6, 10]], // África central y oriental
];
const STEP = 9; // grados entre centros

// Orden intercalado entre regiones: si no da tiempo a pedirlas todas, la cobertura queda repartida.
export function tiles() {
  const byRegion = REGIONS.map(([la0, la1, lo0, lo1, [hl, hg]]) => {
    const out = [];
    for (let lat = la0 + STEP / 2; lat <= la1; lat += STEP) {
      const dLng = STEP / Math.max(0.35, Math.cos((lat * Math.PI) / 180));
      for (let lng = lo0 + dLng / 2; lng <= lo1; lng += dLng) out.push([Math.round(lat * 100) / 100, Math.round(lng * 100) / 100]);
    }
    const d = ([a, b]) => (a - hl) ** 2 + ((b - hg) * Math.cos((hl * Math.PI) / 180)) ** 2;
    return out.sort((x, y) => d(x) - d(y));
  });
  const out = [];
  for (let k = 0; byRegion.some((r) => k < r.length); k++) for (const r of byRegion) if (k < r.length) out.push(r[k]);
  return out;
}

// País de matrícula a partir del código ICAO de 24 bits (bloques principales).
const ICAO_BLOCKS = [
  [0x340000, 0x37ffff, 'Spain'], [0xa00000, 0xafffff, 'United States'], [0x400000, 0x43ffff, 'United Kingdom'],
  [0x3c0000, 0x3fffff, 'Germany'], [0x380000, 0x3bffff, 'France'], [0x300000, 0x33ffff, 'Italy'],
  [0x4ca000, 0x4cafff, 'Ireland'], [0x480000, 0x487fff, 'Netherlands'], [0x4b0000, 0x4b7fff, 'Switzerland'],
  [0x440000, 0x447fff, 'Austria'], [0x448000, 0x44ffff, 'Belgium'], [0x458000, 0x45ffff, 'Denmark'],
  [0x4a8000, 0x4affff, 'Sweden'], [0x478000, 0x47ffff, 'Norway'], [0x460000, 0x467fff, 'Finland'],
  [0x488000, 0x48ffff, 'Poland'], [0x490000, 0x497fff, 'Portugal'], [0x4b8000, 0x4bffff, 'Turkey'],
  [0x468000, 0x46ffff, 'Greece'], [0x4d2000, 0x4d23ff, 'Malta'], [0x4d0000, 0x4d03ff, 'Luxembourg'],
  [0x471f00, 0x471fff, 'Hungary'], [0x498000, 0x49ffff, 'Czech Republic'], [0x4a0000, 0x4a7fff, 'Romania'],
  [0x503c00, 0x503fff, 'Latvia'], [0x508000, 0x50ffff, 'Ukraine'], [0x100000, 0x1fffff, 'Russian Federation'],
  [0x896000, 0x896fff, 'United Arab Emirates'], [0x06a000, 0x06a3ff, 'Qatar'], [0x710000, 0x717fff, 'Saudi Arabia'],
  [0x738000, 0x73ffff, 'Israel'], [0x010000, 0x017fff, 'Egypt'], [0x020000, 0x027fff, 'Morocco'],
  [0x780000, 0x7bffff, 'China'], [0x840000, 0x87ffff, 'Japan'], [0x718000, 0x71ffff, 'Republic of Korea'],
  [0x800000, 0x83ffff, 'India'], [0x768000, 0x76ffff, 'Singapore'], [0x880000, 0x887fff, 'Thailand'],
  [0x750000, 0x757fff, 'Malaysia'], [0x8a0000, 0x8a7fff, 'Indonesia'], [0x758000, 0x75ffff, 'Philippines'],
  [0x7c0000, 0x7fffff, 'Australia'], [0xc80000, 0xc87fff, 'New Zealand'], [0xc00000, 0xc3ffff, 'Canada'],
  [0x0d0000, 0x0d7fff, 'Mexico'], [0xe40000, 0xe7ffff, 'Brazil'], [0xe00000, 0xe3ffff, 'Argentina'],
  [0xe80000, 0xe80fff, 'Chile'], [0x0ac000, 0x0acfff, 'Colombia'], [0xe84000, 0xe84fff, 'Peru'],
  [0x008000, 0x00ffff, 'South Africa'], [0x04c000, 0x04cfff, 'Kenya'], [0x040000, 0x040fff, 'Ethiopia'],
  [0x0c0000, 0x0c0fff, 'Panama'], [0x7c8000, 0x7cffff, 'Australia'],
];
export function icaoCountry(hex) {
  const n = parseInt(hex, 16);
  if (!Number.isFinite(n)) return '';
  for (const [a, b, c] of ICAO_BLOCKS) if (n >= a && n <= b) return c;
  return '';
}

const SOURCES = [
  { name: 'adsb.lol', url: (lat, lng) => `https://api.adsb.lol/v2/point/${lat}/${lng}/250`, gap: 1500 },
  { name: 'adsb.fi', url: (lat, lng) => `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lng}/dist/250`, gap: 1050 },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r4 = (v) => Math.round(v * 1e4) / 1e4;

// Cada red tiene su propia cola, a su ritmo, para respetar sus límites de peticiones.
export async function fetchFlights({ deadlineMs = 50000, part = 0, parts = 1 } = {}) {
  const list = tiles().filter((_, k) => k % parts === part);
  const t0 = Date.now();
  const seen = new Map();
  const stats = {};
  let ok = 0;
  const pending = list.map((t, k) => ({ t, k, tries: 0 }));
  const add = (ac) => {
    for (const a of ac) {
      if (a.lat == null || a.lon == null || a.alt_baro === 'ground') continue;
      if (a.seen_pos != null && a.seen_pos > 60) continue;
      if (seen.has(a.hex)) continue;
      const ft = typeof a.alt_geom === 'number' ? a.alt_geom : typeof a.alt_baro === 'number' ? a.alt_baro : 0;
      if (ft < 300 && !(a.gs > 60)) continue;
      seen.set(a.hex, [
        a.hex, (a.flight || '').trim(), icaoCountry(a.hex), r4(a.lat), r4(a.lon), Math.round(ft * 0.3048),
        Math.round((a.gs || 0) * 0.514444 * 10) / 10, Math.round(a.track ?? a.true_heading ?? 0),
        Math.round((a.baro_rate ?? a.geom_rate ?? 0) * 0.00508 * 10) / 10, a.t || '', a.r || '',
      ]);
    }
  };
  // Lanza una petición cada `gap` ms sin esperar a que termine la anterior (el límite es de ritmo, no de simultaneidad).
  async function run(src) {
    let gap = src.gap;
    const inflight = [];
    while (Date.now() - t0 < deadlineMs) {
      if (!pending.length) {
        if (!inflight.some((p) => !p.done)) break;
        await sleep(200);
        continue;
      }
      const job = pending.shift();
      const p = (async () => {
        try {
          const r = await fetch(src.url(...job.t), { headers: { 'User-Agent': 'planet-live (portfolio)' }, signal: AbortSignal.timeout(8000) });
          stats[`${src.name} ${r.status}`] = (stats[`${src.name} ${r.status}`] || 0) + 1;
          if (r.status === 429) { gap = Math.min(gap * 1.6, 5000); throw new Error('429'); }
          if (!r.ok) throw new Error(String(r.status));
          const j = await r.json();
          add(j.ac || j.aircraft || []);
          ok++;
        } catch (e) {
          if (e.message !== '429' && !/^\d+$/.test(e.message)) stats[`${src.name} err`] = (stats[`${src.name} err`] || 0) + 1;
          if (++job.tries < 3) pending.push(job);
        } finally { p.done = true; }
      })();
      inflight.push(p);
      await sleep(gap);
    }
    await Promise.all(inflight);
  }
  await Promise.all(SOURCES.map(run));
  return { tiles: list.length, ok, ms: Date.now() - t0, stats, f: [...seen.values()] };
}
