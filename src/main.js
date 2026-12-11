import Globe from 'globe.gl';
import * as THREE from 'three';
import { twoline2satrec, propagate, gstime, eciToGeodetic } from 'satellite.js';
import { R, toXYZ, subsolar, advance, parseTLE } from './geo.js';
import { AIRLINES, countryEs, placeEs } from './names.js';
import { searchCities, distKm, describePlace, cityList } from './cities.js';
import { predictPasses, sunElevation } from './passes.js';
import { fetchAlerts } from '../lib/gdacs.js';
import './style.css';

/* ---------- utilidades ---------- */
const $ = (s) => document.querySelector(s);
const nf = new Intl.NumberFormat('es-ES');
const nf1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const compass = (h) => COMPASS[Math.round((((h % 360) + 360) % 360) / 45) % 8];
const hhmm = (d) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
function ago(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return 'ahora mismo';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  return `hace ${h} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
const fmtLat = (v) => `${nf1.format(Math.abs(v))}° ${v >= 0 ? 'N' : 'S'}`;
const fmtLng = (v) => `${nf1.format(Math.abs(v))}° ${v >= 0 ? 'E' : 'O'}`;
async function getJSON(url, ms = 30000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
}
async function getText(url, ms = 30000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.text();
}

// Vista previa sin conexión: lee datos de ejemplo guardados junto a la página.
const DEMO = import.meta.env.VITE_DEMO === '1';
const state = {
  layers: { flights: true, quakes: true, fires: true, alerts: true, iss: true, starlink: false, clouds: true, night: true },
  sel: null, // { type, id }
  follow: false,
  rotate: true,
  auto: false,
};
const isMobile = () => matchMedia('(max-width: 720px)').matches;
const HOME = () => ({ lat: 28, lng: -8, altitude: isMobile() ? 3.3 : 2.45 });

/* ---------- globo ---------- */
const world = new Globe($('#globe'), { rendererConfig: { antialias: true, alpha: false } })
  .backgroundImageUrl('img/night-sky.png')
  .showAtmosphere(true)
  .atmosphereColor('#5aa9ff')
  .atmosphereAltitude(0.17)
  .pointOfView(HOME(), 0);

const renderer = world.renderer();
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const camera = world.camera();
const controls = world.controls();
controls.autoRotate = true;
controls.autoRotateSpeed = 0.28;
controls.minDistance = R * 1.0012;

const sunDir = new THREE.Vector3(1, 0, 0);
const globeMat = new THREE.ShaderMaterial({
  uniforms: {
    dayT: { value: null },
    nightT: { value: null },
    todayT: { value: null },
    uToday: { value: 0 },
    sunDir: { value: sunDir },
    mode: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vN; varying vec2 vUv;
    void main() {
      vN = normalize(mat3(modelMatrix) * normal);
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D dayT; uniform sampler2D nightT; uniform sampler2D todayT; uniform float uToday; uniform vec3 sunDir; uniform float mode;
    varying vec3 vN; varying vec2 vUv;
    void main() {
      float i = dot(normalize(vN), sunDir);
      float d = smoothstep(-0.1, 0.12, i);
      float b = mix(1.0, d, mode);
      vec3 day = texture2D(dayT, vUv).rgb;
      if (uToday > 0.5) {
        vec3 sat = texture2D(todayT, vUv).rgb;
        float valid = smoothstep(0.025, 0.07, max(sat.r, max(sat.g, sat.b)));
        day = mix(day, sat * 1.06, valid);
      }
      vec3 night = texture2D(nightT, vUv).rgb * 1.35 + vec3(0.008, 0.012, 0.03);
      if (uToday > 0.5) {
        vec3 sat2 = texture2D(todayT, vUv).rgb;
        float cl = smoothstep(0.55, 0.85, min(sat2.r, min(sat2.g, sat2.b)));
        night += vec3(0.10, 0.12, 0.16) * cl;
      }
      vec3 col = mix(night, day * (0.82 + 0.18 * d), b);
      float tw = (1.0 - abs(d * 2.0 - 1.0)) * mode;
      col += vec3(0.32, 0.13, 0.03) * tw * 0.22;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const texLoader = new THREE.TextureLoader();
const texturesReady = Promise.all([
  texLoader.loadAsync('img/earth-day.jpg'),
  texLoader.loadAsync('img/earth-night.jpg'),
]).then(([d, n]) => {
  for (const t of [d, n]) t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  globeMat.uniforms.dayT.value = d;
  globeMat.uniforms.nightT.value = n;
  world.globeMaterial(globeMat);
});

function updateSun() {
  const s = subsolar(new Date());
  const c = world.getCoords(s.lat, s.lng, 0);
  sunDir.set(c.x, c.y, c.z).normalize();
}

/* ---------- zoom hasta la ciudad: imagen de satélite detallada al acercarse ---------- */
let tileMode = false;
const TILE_ALT = 0.3;
const esriTile = (x, y, l) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${l}/${y}/${x}`;
world.globeTileEngineMaxLevel(18);
function setTileMode(on) {
  if (on === tileMode) return;
  tileMode = on;
  if (on) controls.autoRotate = false;
  world.globeTileEngineUrl(on ? esriTile : null);
  document.body.classList.toggle('zoomed', on);
  // Recolocar lo que depende de la escala de alturas.
  placeFires();
  if (place) drawRing(place.lat, place.lng, NEAR_KM);
}
world.onZoom((pov) => setTileMode(pov.altitude < TILE_ALT));

/* ---------- capa de puntos propia (miles de objetos, actualizables al vuelo) ---------- */
function canvasTex(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
const planeTex = canvasTex((g) => {
  const half = [[0, -27], [3.4, -22], [4, -9], [27, 4], [27, 9], [4, 4], [3.2, 17], [11, 23], [11, 26.5], [0, 23.5]];
  const pts = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  g.translate(32, 32);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.stroke();
  g.fillStyle = '#fff';
  g.fill();
});
const dotTex = canvasTex((g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});

const PV = /* glsl */ `
  uniform float uSize; uniform float uMax; uniform float uScale; uniform float uPR; uniform float uAspect; uniform float uSel; uniform float uOriented;
  attribute vec3 dir;
  attribute float sz;
  varying float vAng; varying float vSel;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vSel = abs(float(gl_VertexID) - uSel) < 0.5 ? 1.0 : 0.0;
    vAng = 0.0;
    if (uOriented > 0.5) {
      vec4 p2 = projectionMatrix * modelViewMatrix * vec4(position + dir, 1.0);
      vec2 d = p2.xy / p2.w - gl_Position.xy / gl_Position.w;
      d.x *= uAspect;
      vAng = atan(d.x, d.y);
    }
    float s = clamp(uSize * uScale / -mv.z, 1.6, uMax);
    gl_PointSize = s * sz * uPR * (1.0 + vSel * 1.1);
  }`;
const PF = /* glsl */ `
  uniform sampler2D uTex; uniform vec3 uColor; uniform float uOpacity;
  varying float vAng; varying float vSel;
  void main() {
    vec2 p = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
    float c = cos(vAng), s = sin(vAng);
    vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + 0.5;
    vec4 t = texture2D(uTex, q);
    if (t.a < 0.04) discard;
    vec3 col = mix(uColor, vec3(1.0), vSel);
    gl_FragColor = vec4(col * t.rgb, t.a * uOpacity);
  }`;

const ringTex = canvasTex((g) => {
  g.beginPath();
  g.arc(32, 32, 26, 0, Math.PI * 2);
  g.lineWidth = 5;
  g.strokeStyle = '#fff';
  g.stroke();
});
const pointLayers = [];
function makePoints({ color, size, tex, oriented = false, additive = false, opacity = 1, max = 26 }) {
  const geom = new THREE.BufferGeometry();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: tex },
      uColor: { value: new THREE.Color(color) },
      uSize: { value: size },
      uMax: { value: max },
      uScale: { value: 1 },
      uPR: { value: renderer.getPixelRatio() },
      uAspect: { value: 1 },
      uSel: { value: -1 },
      uOriented: { value: oriented ? 1 : 0 },
      uOpacity: { value: opacity },
    },
    vertexShader: PV,
    fragmentShader: PF,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const obj = new THREE.Points(geom, mat);
  obj.frustumCulled = false;
  world.scene().add(obj);
  const layer = {
    obj,
    mat,
    n: 0,
    pos: new Float32Array(0),
    resize(n) {
      layer.n = n;
      layer.pos = new Float32Array(n * 3);
      layer.dir = new Float32Array(n * 3);
      layer.sz = new Float32Array(n).fill(1);
      geom.setAttribute('position', new THREE.BufferAttribute(layer.pos, 3).setUsage(THREE.DynamicDrawUsage));
      geom.setAttribute('dir', new THREE.BufferAttribute(layer.dir, 3));
      geom.setAttribute('sz', new THREE.BufferAttribute(layer.sz, 1));
      geom.setDrawRange(0, n);
    },
    touch(dirToo) {
      geom.attributes.position.needsUpdate = true;
      if (dirToo) geom.attributes.dir.needsUpdate = true;
    },
    setPos(arr) {
      if (arr.length !== layer.pos.length) layer.resize(arr.length / 3);
      layer.pos.set(arr);
      layer.touch();
    },
  };
  pointLayers.push(layer);
  return layer;
}
function syncPointUniforms() {
  const h = $('#globe').clientHeight || innerHeight;
  const w = $('#globe').clientWidth || innerWidth;
  for (const l of pointLayers) {
    l.mat.uniforms.uScale.value = h / 2;
    l.mat.uniforms.uAspect.value = w / h;
    l.mat.uniforms.uPR.value = renderer.getPixelRatio();
  }
}
addEventListener('resize', () => {
  world.width(innerWidth).height(innerHeight);
  syncPointUniforms();
});

/* ---------- VUELOS ---------- */
const flights = makePoints({ color: '#ffcb52', size: 3.9, tex: planeTex, oriented: true });
const F = { n: 0, t0: 0, icao: [], cs: [], country: [], lat: null, lng: null, alt: null, vel: null, hdg: null, vr: null };
// De lejos la altura de los aviones se exagera para que se vean; de cerca, altura real.
const flightAlt = (m) => (tileMode ? Math.max(0, m) / 6371000 : 0.004 + (Math.max(0, m) / 13000) * 0.018);
let flightsFetchedAt = 0;

const FLIGHT_PARTS = 5;
async function loadFlights() {
  if (DEMO) {
    const j = await getJSON('demo/flights.json');
    return setFlights(j.f || [], Date.now());
  }
  // Varias partes en paralelo; los aviones aparecen a medida que llega cada una.
  const got = new Map();
  let any = false;
  await Promise.allSettled(Array.from({ length: FLIGHT_PARTS }, async (_, k) => {
    const j = await getJSON(`/api/flights?part=${k}&parts=${FLIGHT_PARTS}`, 70000);
    for (const r of j.f || []) {
      // Avanza cada parte hasta el momento actual para poder mezclarlas.
      const dt = Math.max(0, Date.now() / 1000 - j.time);
      const [la, lo] = advance(r[3], r[4], r[7], r[6] * Math.min(dt, 1200));
      got.set(r[0], [...r.slice(0, 3), la, lo, ...r.slice(5)]);
    }
    any = true;
    setFlights([...got.values()], Date.now());
  }));
  if (!any) throw new Error('sin vuelos');
}
function setFlights(f, t0) {
  const selIcao = state.sel?.type === 'flight' ? state.sel.id : null;
  F.n = f.length;
  F.t0 = t0;
  F.icao = f.map((r) => r[0]);
  F.cs = f.map((r) => r[1]);
  F.country = f.map((r) => r[2]);
  F.lat = Float64Array.from(f, (r) => r[3]);
  F.lng = Float64Array.from(f, (r) => r[4]);
  F.alt = Float32Array.from(f, (r) => r[5]);
  F.vel = Float32Array.from(f, (r) => r[6]);
  F.hdg = Float32Array.from(f, (r) => r[7]);
  F.vr = Float32Array.from(f, (r) => r[8]);
  F.type = f.map((r) => r[9] || '');
  F.reg = f.map((r) => r[10] || '');
  flights.resize(F.n);
  // Dirección de cada avión (para orientar el icono).
  const a = [0, 0, 0];
  const b = [0, 0, 0];
  for (let i = 0; i < F.n; i++) {
    const al = flightAlt(F.alt[i]);
    toXYZ(F.lat[i], F.lng[i], al, a, 0);
    const [la2, lo2] = advance(F.lat[i], F.lng[i], F.hdg[i], 40000);
    toXYZ(la2, lo2, al, b, 0);
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz) || 1;
    flights.dir[i * 3] = (dx / L) * 0.6;
    flights.dir[i * 3 + 1] = (dy / L) * 0.6;
    flights.dir[i * 3 + 2] = (dz / L) * 0.6;
  }
  flights.touch(true);
  updateFlightPositions();
  flightsFetchedAt = Date.now();
  setCount('flights', nf.format(F.n));
  if (selIcao) {
    const i = F.icao.indexOf(selIcao);
    if (i < 0) clearSelection();
    else flights.mat.uniforms.uSel.value = i;
  }
}
function flightNow(i) {
  const dt = Math.min(1200, Math.max(0, (Date.now() - F.t0) / 1000));
  const [lat, lng] = advance(F.lat[i], F.lng[i], F.hdg[i], F.vel[i] * dt);
  return { lat, lng, alt: F.alt[i] + Math.max(-3000, Math.min(3000, F.vr[i] * dt)) };
}
function updateFlightPositions() {
  if (!F.n) return;
  const dt = Math.min(1200, Math.max(0, (Date.now() - F.t0) / 1000));
  const p = flights.pos;
  for (let i = 0; i < F.n; i++) {
    const [lat, lng] = advance(F.lat[i], F.lng[i], F.hdg[i], F.vel[i] * dt);
    toXYZ(lat, lng, flightAlt(F.alt[i]), p, i * 3);
  }
  flights.touch();
}
function flightCard(i) {
  const cs = F.cs[i] || F.icao[i].toUpperCase();
  const airline = AIRLINES[cs.slice(0, 3)];
  return {
    kind: 'Vuelo', color: 'var(--flight)', title: cs,
    sub: [airline, F.country[i] && `Matrícula de ${countryEs(F.country[i])}`].filter(Boolean).join(' · ') || 'Aerolínea sin identificar',
    stats: () => {
      const n = flightNow(i);
      const v = F.vr[i];
      return [
        ['Altitud', `${nf.format(Math.round(n.alt / 10) * 10)} m`, `${nf.format(Math.round(n.alt * 3.28084 / 100) * 100)} ft`],
        ['Velocidad', `${nf.format(Math.round(F.vel[i] * 3.6))} km/h`],
        ['Rumbo', `${Math.round(F.hdg[i])}° ${compass(F.hdg[i])}`],
        ['Vertical', Math.abs(v) < 1 ? 'Nivelado' : v > 0 ? `Sube ${nf.format(Math.round(v))} m/s` : `Baja ${nf.format(Math.round(-v))} m/s`],
        ['Modelo', F.type?.[i] || '—'],
        ['Matrícula', F.reg?.[i] || '—'],
      ];
    },
    follow: true,
    link: { href: `https://adsb.lol/?icao=${encodeURIComponent(F.icao[i])}`, text: 'Ver en adsb.lol' },
    note: 'La posición se estima entre actualizaciones a partir de la velocidad y el rumbo.',
    where: () => { const n = flightNow(i); return { lat: n.lat, lng: n.lng, h: flightAlt(n.alt) }; },
  };
}

/* ---------- TERREMOTOS ---------- */
let quakes = [];
const magColor = (m) => (m < 3 ? '#ffd166' : m < 4.5 ? '#ff9a3d' : m < 6 ? '#ff5a47' : '#ff2d6f');
world
  .pointLat('lat').pointLng('lng')
  .pointAltitude((d) => Math.max(0.006, d.mag * d.mag * 0.0034))
  .pointRadius((d) => 0.14 + Math.max(0, d.mag) * 0.085)
  .pointColor((d) => magColor(d.mag))
  .pointResolution(10)
  .pointsMerge(false)
  .pointsTransitionDuration(900)
  .pointLabel((d) => `<div class="tip-html"><b>M ${esc(nf1.format(d.mag))}</b> · ${esc(placeEs(d.place))}<br><span>${esc(ago(d.time))}</span></div>`)
  .onPointClick((d) => select({ type: 'quake', id: d.id }, true))
  .ringLat('lat').ringLng('lng')
  .ringColor((d) => (t) => `rgba(255, 90, 71, ${Math.max(0, 1 - t) * 0.9})`)
  .ringMaxRadius((d) => 1.2 + d.mag * 0.9)
  .ringPropagationSpeed((d) => 1 + d.mag * 0.3)
  .ringRepeatPeriod((d) => 1600 + (8 - d.mag) * 180);

async function loadQuakes() {
  const j = await getJSON(DEMO ? 'demo/quakes.json' : 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson');
  if (DEMO) {
    const shift = Date.now() - j.metadata.generated;
    for (const f of j.features) f.properties.time += shift;
  }
  quakes = j.features
    .filter((f) => f.geometry && f.properties.mag != null)
    .map((f) => ({
      id: f.id,
      lng: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
      depth: f.geometry.coordinates[2],
      mag: f.properties.mag,
      place: f.properties.place || 'Lugar sin nombre',
      time: f.properties.time,
      url: f.properties.url,
      tsunami: f.properties.tsunami,
      felt: f.properties.felt,
    }))
    .sort((a, b) => a.mag - b.mag);
  applyQuakes();
  setCount('quakes', nf.format(quakes.length));
  renderQuakeList();
}
function applyQuakes() {
  const on = state.layers.quakes;
  world.pointsData(on ? quakes : []);
  world.ringsData(on ? quakes.filter((q) => q.mag >= 2.5 && Date.now() - q.time < 6 * 3600e3) : []);
}
function renderQuakeList() {
  const top = [...quakes].sort((a, b) => b.mag - a.mag).slice(0, 8);
  $('#quake-list').innerHTML = top.length
    ? top.map((q) => `
      <li><button class="q" data-id="${esc(q.id)}">
        <span class="mag" style="--mc:${magColor(q.mag)}">${esc(nf1.format(q.mag))}</span>
        <span><span class="pl">${esc(placeEs(q.place))}</span><span class="tm">${esc(ago(q.time))} · ${esc(nf.format(Math.round(q.depth)))} km prof.</span></span>
      </button></li>`).join('')
    : '<li class="empty">Sin terremotos registrados.</li>';
}
$('#quake-list').addEventListener('click', (e) => {
  const b = e.target.closest('.q');
  if (!b) return;
  if (!state.layers.quakes) toggleLayer('quakes', true);
  select({ type: 'quake', id: b.dataset.id }, true);
  if (isMobile()) $('#feed').classList.add('closed');
});
function quakeCard(q) {
  return {
    kind: 'Terremoto', color: magColor(q.mag), title: `Magnitud ${nf1.format(q.mag)}`,
    sub: placeEs(q.place),
    stats: () => [
      ['Profundidad', `${nf.format(Math.round(q.depth))} km`],
      ['Hora', hhmm(new Date(q.time)), ago(q.time)],
      ['Latitud', fmtLat(q.lat)],
      ['Longitud', fmtLng(q.lng)],
      ['Lo sintieron', q.felt ? `${nf.format(q.felt)} personas` : 'Sin avisos'],
      ['Aviso de tsunami', q.tsunami ? 'Sí' : 'No'],
    ],
    link: q.url ? { href: q.url, text: 'Ficha completa en USGS' } : null,
    where: () => ({ lat: q.lat, lng: q.lng, h: Math.max(0.006, q.mag * q.mag * 0.0034) + 0.004 }),
  };
}

/* ---------- ESTACIONES ESPACIALES (ISS y Tiangong) ---------- */
const STATIONS = [
  { id: 'iss', match: /ISS \(ZARYA\)/, short: 'ISS', name: 'Estación Espacial Internacional', cls: '' },
  { id: 'css', match: /CSS \(TIANHE\)/, short: 'Tiangong', name: 'Estación espacial china', cls: 'css' },
];
const stationObjs = [];
function satAt(rec, date) {
  const p = propagate(rec, date);
  if (!p || !p.position || !Number.isFinite(p.position.x)) return null;
  const g = gstime(date);
  const geo = eciToGeodetic(p.position, g);
  const v = p.velocity;
  return {
    lat: geo.latitude * 57.29577951308232,
    lng: geo.longitude * 57.29577951308232,
    km: geo.height,
    speed: v ? Math.hypot(v.x, v.y, v.z) * 3600 : 0,
  };
}
function stationPath(s) {
  const segs = [[]];
  let prev = null;
  for (let m = -12; m <= 96; m += 0.5) {
    const p = satAt(s.rec, new Date(Date.now() + m * 60000));
    if (!p) continue;
    if (prev && Math.abs(p.lng - prev.lng) > 180) segs.push([]);
    segs[segs.length - 1].push([p.lat, p.lng, p.km / 6371]);
    prev = p;
  }
  return segs.filter((s2) => s2.length > 1).map((pts) => ({ id: s.id, pts }));
}
const ALERT_ICONS = {
  TC: '<path d="M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M5 9a8 8 0 0 1 12-4M19 15a8 8 0 0 1-12 4"/>',
  FL: '<path d="M3 9c3-2 6 2 9 0s6 2 9 0M3 15c3-2 6 2 9 0s6 2 9 0"/>',
  VO: '<path d="M4 20l5-9h6l5 9zM10 7l2-3 2 3"/>',
  DR: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>',
  WF: '<path d="M12 21c-4 0-6-3-6-6 0-4 4-6 4-10 3 2 4 5 4 7 1-1 2-2 2-3 1 2 2 4 2 6 0 3-2 6-6 6z"/>',
};
const LEVEL_COLOR = { red: '#ff3b3b', orange: '#ff9f1c', green: '#3ddc84' };
world
  .htmlLat('lat').htmlLng('lng').htmlAltitude((d) => d.alt ?? 0.004)
  .htmlTransitionDuration(1000)
  .htmlElement((d) => {
    const el = document.createElement('div');
    if (d.kind === 'pin') {
      el.className = 'pin';
      el.innerHTML = `<span>${esc(d.name)}</span><i></i>`;
      return el;
    }
    if (d.kind === 'alert') {
      el.className = 'alert-mk';
      el.style.setProperty('--lv', LEVEL_COLOR[d.level] || LEVEL_COLOR.green);
      el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ALERT_ICONS[d.type] || ALERT_ICONS.DR}</svg>`;
      el.title = alertTitle(d);
      el.addEventListener('click', (e) => { e.stopPropagation(); select({ type: 'alert', id: d.id }, true); });
      return el;
    }
    el.className = `station ${d.cls}`;
    el.innerHTML = `<div class="core"></div><div class="lbl">${esc(d.short)}</div>`;
    el.title = d.name;
    el.addEventListener('click', (e) => { e.stopPropagation(); select({ type: 'station', id: d.id }, true); });
    return el;
  })
  .htmlElementVisibilityModifier((el, vis) => { el.style.opacity = vis ? 1 : 0; el.style.pointerEvents = vis && !el.classList.contains('pin') ? 'auto' : 'none'; })
  .pathPoints('pts').pathPointLat((p) => p[0]).pathPointLng((p) => p[1]).pathPointAlt((p) => p[2])
  .pathColor((d) => (d.id === 'iss' ? ['rgba(95,227,255,0.05)', 'rgba(95,227,255,0.75)'] : ['rgba(255,255,255,0.04)', 'rgba(255,255,255,0.5)']))
  .pathStroke(1.4)
  .pathDashLength(0.012).pathDashGap(0.006).pathDashAnimateTime(40000)
  .pathTransitionDuration(0);

async function loadStations() {
  let txt;
  if (DEMO) txt = await getText('demo/stations.txt');
  else {
    try {
      // Órbitas de la ISS (25544) y Tiangong (48274) desde un servicio público con CORS.
      const tl = await Promise.all([25544, 48274].map((id) => getJSON(`https://tle.ivanstanojevic.me/api/tle/${id}`, 15000)));
      txt = tl.map((t, k) => `${k ? 'CSS (TIANHE)' : 'ISS (ZARYA)'}\n${t.line1}\n${t.line2}`).join('\n');
    } catch {
      txt = await getText('/api/tle?group=stations');
    }
  }
  const tles = parseTLE(txt);
  for (const s of STATIONS) {
    const t = tles.find((x) => s.match.test(x.name));
    if (!t) continue;
    const rec = twoline2satrec(t.l1, t.l2);
    stationObjs.push({ ...s, rec, period: (2 * Math.PI) / rec.no });
  }
  if (!stationObjs.length) throw new Error('sin estaciones');
  tickStations();
  refreshStationPaths();
  setCount('iss', String(stationObjs.length));
}
function tickStations() {
  const now = new Date();
  for (const s of stationObjs) {
    const p = satAt(s.rec, now);
    if (!p) continue;
    s.now = p;
    s.lat = p.lat; s.lng = p.lng; s.alt = p.km / 6371;
  }
  renderHtml();
}
function refreshStationPaths() {
  world.pathsData(state.layers.iss ? stationObjs.flatMap(stationPath) : []);
}
function stationCard(s) {
  return {
    kind: 'Estación espacial', color: s.id === 'iss' ? 'var(--sat)' : '#fff', title: s.short, sub: s.name,
    stats: () => {
      const p = satAt(s.rec, new Date()) || s.now;
      return [
        ['Altitud', `${nf.format(Math.round(p.km))} km`],
        ['Velocidad', `${nf.format(Math.round(p.speed / 10) * 10)} km/h`],
        ['Latitud', fmtLat(p.lat)],
        ['Longitud', fmtLng(p.lng)],
        ['Vuelta a la Tierra', `${nf.format(Math.round(s.period))} min`],
        ['Vueltas al día', nf1.format(1440 / s.period)],
      ];
    },
    follow: true,
    note: 'La línea discontinua marca su recorrido durante la próxima hora y media.',
    where: () => {
      const p = satAt(s.rec, new Date()) || s.now;
      return { lat: p.lat, lng: p.lng, h: p.km / 6371 };
    },
  };
}

/* ---------- STARLINK (calculado en segundo plano) ---------- */
const starlink = makePoints({ color: '#d6e2ff', size: 2.8, tex: dotTex, additive: true, opacity: 1 });
starlink.obj.visible = false;
const marker = makePoints({ color: '#ffffff', size: 10, tex: ringTex, max: 54 });
marker.resize(1);
marker.obj.visible = false;
marker.obj.renderOrder = 5;
let starNames = [];
let starWorker = null;
async function loadStarlink() {
  let txt;
  try { txt = await getText(DEMO ? 'demo/starlink.txt' : '/api/tle?group=starlink', 45000); }
  catch { txt = await getText('https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle', 45000); }
  const tles = parseTLE(txt);
  if (!tles.length) throw new Error('sin datos');
  starNames = tles.map((t) => t.name);
  starWorker = new Worker(new URL('./satWorker.js', import.meta.url), { type: 'module' });
  starWorker.onmessage = (e) => starlink.setPos(e.data.pos);
  starWorker.postMessage({ tles, every: 600 });
  setCount('starlink', nf.format(tles.length));
}
function starCard(i) {
  const pos = () => {
    const x = starlink.pos[i * 3], y = starlink.pos[i * 3 + 1], z = starlink.pos[i * 3 + 2];
    const r = Math.hypot(x, y, z) || 1;
    const lat = 90 - Math.acos(y / r) * 57.29577951308232;
    let lng = 90 - Math.atan2(z, x) * 57.29577951308232;
    lng = ((lng + 540) % 360) - 180;
    return { lat, lng, km: (r / R - 1) * 6371, h: r / R - 1 };
  };
  return {
    kind: 'Satélite Starlink', color: 'var(--starlink)', title: starNames[i] || 'Starlink', sub: 'Internet por satélite de SpaceX',
    stats: () => {
      const p = pos();
      return [['Altitud', `${nf.format(Math.round(p.km))} km`], ['Velocidad', '≈ 27.000 km/h'], ['Latitud', fmtLat(p.lat)], ['Longitud', fmtLng(p.lng)]];
    },
    follow: true,
    where: pos,
  };
}

/* ---------- INCENDIOS (NASA FIRMS) ---------- */
const fires = makePoints({ color: '#ff6a1f', size: 2.6, tex: dotTex, additive: true, opacity: 0.75 });
let fireData = [];
async function loadFires() {
  const j = await getJSON(DEMO ? 'demo/fires.json' : '/api/fires', 45000);
  fireData = j.fires || [];
  fires.resize(fireData.length);
  placeFires();
  fires.obj.visible = state.layers.fires;
  setCount('fires', nf.format(fireData.reduce((t, f) => t + f[2], 0)));
}
function placeFires() {
  if (!fireData.length) return;
  fireData.forEach(([lat, lng, , frp], i) => {
    toXYZ(lat, lng, tileMode ? 0.00003 : 0.0025, fires.pos, i * 3);
    fires.sz[i] = 0.55 + Math.min(1.6, Math.log10(frp + 1) * 0.45);
  });
  fires.touch();
  fires.obj.geometry.attributes.sz.needsUpdate = true;
}
function fireCard(i) {
  const [lat, lng, n, frp] = fireData[i];
  return {
    kind: 'Incendio activo', color: 'var(--fire)', title: n > 1 ? `${nf.format(n)} focos de fuego` : 'Foco de fuego',
    sub: `Detectado por satélite ${whereText(lat, lng)}`,
    stats: () => [
      ['Potencia del fuego', `${nf.format(frp)} MW`],
      ['Focos en la zona', nf.format(n)],
      ['Latitud', fmtLat(lat)],
      ['Longitud', fmtLng(lng)],
    ],
    note: 'Datos de los satélites MODIS de la NASA en las últimas 24 horas. Puede tratarse de incendios forestales, quemas agrícolas o industria.',
    link: { href: 'https://firms.modaps.eosdis.nasa.gov/map/', text: 'Mapa de la NASA' },
    where: () => ({ lat, lng, h: tileMode ? 0.00003 : 0.003 }),
  };
}

/* ---------- ALERTAS (GDACS) ---------- */
const ALERT_TYPES = { TC: 'Ciclón tropical', FL: 'Inundación', VO: 'Volcán', DR: 'Sequía', WF: 'Incendio forestal' };
const LEVEL_ES = { red: 'roja', orange: 'naranja', green: 'verde' };
const LEVEL_RANK = { red: 3, orange: 2, green: 1 };
let alerts = [];
let placePin = null;
function alertTitle(a) {
  const t = ALERT_TYPES[a.type] || 'Alerta';
  return a.name && !a.name.toLowerCase().includes(t.toLowerCase()) ? `${t} ${a.name}` : a.name || t;
}
function renderHtml() {
  world.htmlElementsData([
    ...(state.layers.iss ? stationObjs.filter((s) => s.now) : []),
    ...(state.layers.alerts ? alerts : []),
    ...(placePin ? [placePin] : []),
  ]);
}
async function loadAlerts() {
  let list;
  if (DEMO) list = (await getJSON('demo/alerts.json')).alerts;
  else {
    try { list = (await getJSON('/api/alerts', 35000)).alerts; }
    catch { list = await fetchAlerts(fetch, 25000); } // alternativa: directamente desde el navegador
  }
  alerts = (list || []).map((a) => ({ ...a, kind: 'alert', alt: 0.004 }))
    .sort((a, b) => (LEVEL_RANK[b.level] || 0) - (LEVEL_RANK[a.level] || 0));
  renderHtml();
  setCount('alerts', nf.format(alerts.length));
}
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '—');
function alertCard(a) {
  return {
    kind: `Alerta ${LEVEL_ES[a.level] || ''}`.trim(), color: LEVEL_COLOR[a.level] || LEVEL_COLOR.green, title: alertTitle(a),
    sub: a.country || describePlace(a.lat, a.lng),
    stats: () => [
      ['Tipo', ALERT_TYPES[a.type] || a.type],
      ['Nivel de alerta', (LEVEL_ES[a.level] || a.level).replace(/^./, (c) => c.toUpperCase())],
      ['Desde', fmtDate(a.from)],
      ['Intensidad', a.severity || '—'],
    ],
    link: a.url ? { href: a.url, text: 'Informe en GDACS' } : null,
    note: 'Fuente: sistema mundial de alertas de desastres de la ONU y la Comisión Europea (GDACS).',
    where: () => ({ lat: a.lat, lng: a.lng, h: 0.004 }),
  };
}

/* ---------- NUBES DEL DÍA (NASA GIBS) ---------- */
async function loadClouds() {
  const y = new Date(Date.now() - 24 * 3600e3);
  const gibs = `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=VIIRS_NOAA20_CorrectedReflectance_TrueColor&STYLES=&FORMAT=image%2Fjpeg&CRS=EPSG%3A4326&BBOX=-90,-180,90,180&WIDTH=4096&HEIGHT=2048&TIME=${y.toISOString().slice(0, 10)}`;
  let tex;
  try { tex = await texLoader.loadAsync(DEMO ? 'demo/clouds.jpg' : '/api/clouds'); }
  catch { tex = await texLoader.loadAsync(gibs); }
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  globeMat.uniforms.todayT.value = tex;
  globeMat.uniforms.uToday.value = state.layers.clouds ? 1 : 0;
  setCount('clouds', y.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }));
}

/* ---------- ¿QUÉ PASA SOBRE MI CABEZA? ---------- */
const NEAR_KM = 150;
let place = null;
const ringMat = new THREE.LineBasicMaterial({ color: 0x5fe3ff, transparent: true, opacity: 0.85 });
const placeRing = new THREE.LineLoop(new THREE.BufferGeometry(), ringMat);
placeRing.visible = false;
world.scene().add(placeRing);

function drawRing(lat, lng, km) {
  const n = 128;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [la, lo] = advance(lat, lng, (i / n) * 360, km * 1000);
    toXYZ(la, lo, tileMode ? 0.00002 : 0.003, arr, i * 3);
  }
  placeRing.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  placeRing.geometry.computeBoundingSphere();
  placeRing.visible = true;
}
const dayFmt = (d, tz) => {
  const o = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
  try { return d.toLocaleString('es-ES', tz ? { ...o, timeZone: tz } : o); } catch { return d.toLocaleString('es-ES', o); }
};
function skyText(lat, lng) {
  const e = sunElevation(lat, lng);
  const later = sunElevation(lat, lng, new Date(Date.now() + 15 * 60000));
  if (e > 6) return `Es de día: el sol está a ${Math.round(e)}° sobre el horizonte.`;
  if (e > -6) return later > e ? 'Está amaneciendo ahora mismo.' : 'Está atardeciendo ahora mismo.';
  return 'Es de noche. Buen momento para mirar al cielo.';
}
function nearFlights(lat, lng) {
  const out = [];
  for (let i = 0; i < F.n; i++) {
    if (Math.abs(F.lat[i] - lat) > 3) continue;
    const n = flightNow(i);
    const d = distKm(lat, lng, n.lat, n.lng);
    if (d <= NEAR_KM) out.push({ i, d, alt: n.alt });
  }
  return out.sort((a, b) => a.d - b.d);
}
function renderNear() {
  if (!place) return;
  const list = nearFlights(place.lat, place.lng);
  const el = $('#near-wrap');
  if (!el) return;
  el.innerHTML = `
    <h4>Aviones a menos de ${NEAR_KM} km · ${nf.format(list.length)}</h4>
    ${list.length ? `<ul class="near">${list.slice(0, 8).map(({ i, d, alt }) => {
      const cs = F.cs[i] || F.icao[i].toUpperCase();
      const who = AIRLINES[cs.slice(0, 3)] || countryEs(F.country[i]);
      return `<li><button data-icao="${esc(F.icao[i])}"><b>${esc(cs)}</b><span class="d">${esc(nf.format(Math.round(d)))} km</span><small>${esc(who)} · ${esc(nf.format(Math.round(alt / 100) * 100))} m de altura · rumbo ${esc(compass(F.hdg[i]))}</small></button></li>`;
    }).join('')}</ul>` : `<p class="empty">${F.n ? 'Ahora mismo no hay aviones cerca.' : 'Cargando vuelos…'}</p>`}`;
}
function renderLocal() {
  if (!place) return;
  const { lat, lng } = place;
  const iss = stationObjs.find((s) => s.id === 'iss');
  let passHTML = '<p class="empty">Calculando la órbita de la ISS…</p>';
  if (iss) {
    const { visible, next } = predictPasses(iss.rec, lat, lng);
    passHTML = visible.length
      ? `<ul class="pass">${visible.slice(0, 4).map((p) => `<li><b>${esc(dayFmt(p.start, place.tz))}</b><span class="el">${esc(p.maxEl)}°</span><small>${esc(p.minutes)} min visible · aparece por el ${esc(p.from)} y se va por el ${esc(p.to)}</small></li>`).join('')}</ul>
         <p class="empty" style="margin-top:8px">Se ve como una estrella muy brillante que cruza el cielo sin parpadear. El ángulo es su altura máxima sobre el horizonte. ${place.tz ? `Hora local de ${esc(place.name)}.` : 'Horas de tu dispositivo.'}</p>`
      : `<p class="empty">En los próximos 3 días no se verá a simple vista desde aquí (pasa de día o muy baja).${next ? ` Su próximo paso por encima será el ${esc(dayFmt(next.start, place.tz))}.` : ''}</p>`;
  }
  const qs = quakes.filter((q) => distKm(lat, lng, q.lat, q.lng) < 500);
  const big = qs.reduce((m, q) => (!m || q.mag > m.mag ? q : m), null);
  const fs = fireData.filter(([a, b]) => distKm(lat, lng, a, b) < 300).reduce((t, f) => t + f[2], 0);
  const al = alerts.filter((a) => distKm(lat, lng, a.lat, a.lng) < 1000);
  $('#local-body').innerHTML = `
    <span class="kind"><i style="--c:var(--sat)"></i>Sobre tu cabeza</span>
    <h3>${esc(place.name)}</h3>
    <p class="sub">${esc(place.country || describePlace(lat, lng))}</p>
    <p class="sky">${esc(skyText(lat, lng))}</p>
    <div class="actions"><button class="btn primary" id="btn-dive">Ver la ciudad desde arriba</button></div>
    <h4>Cuándo verás pasar la Estación Espacial</h4>
    ${passHTML}
    <div id="near-wrap"></div>
    <h4>Alrededores hoy</h4>
    <p class="empty">${esc(qs.length ? `${qs.length} terremoto${qs.length > 1 ? 's' : ''} a menos de 500 km (el mayor, de magnitud ${nf1.format(big.mag)}).` : 'Ningún terremoto a menos de 500 km.')}
    ${esc(fs ? `${nf.format(fs)} focos de incendio a menos de 300 km.` : 'Sin incendios cerca.')}
    ${esc(al.length ? `${al.length} alerta${al.length > 1 ? 's' : ''} de desastre a menos de 1.000 km.` : '')}</p>`;
  renderNear();
  $('#local').hidden = false;
  $('#local').classList.toggle('covered', !$('#card').hidden);
}
function setPlace(p) {
  stopAuto();
  place = p;
  placePin = { kind: 'pin', name: p.name, lat: p.lat, lng: p.lng, alt: 0.003 };
  renderHtml();
  drawRing(p.lat, p.lng, NEAR_KM);
  clearSelection();
  stopRotate();
  world.pointOfView({ lat: p.lat - 4, lng: p.lng, altitude: 0.75 }, 1800);
  renderLocal();
}
function clearPlace() {
  place = null;
  placePin = null;
  placeRing.visible = false;
  renderHtml();
  $('#local').hidden = true;
}
$('#local-close').addEventListener('click', clearPlace);
$('#local').addEventListener('click', (e) => {
  if (e.target.closest('#btn-dive') && place) {
    stopRotate();
    world.pointOfView({ lat: place.lat, lng: place.lng, altitude: 0.004 }, 3500);
    return;
  }
  const b = e.target.closest('[data-icao]');
  if (b) select({ type: 'flight', id: b.dataset.icao }, true);
});

// Buscador
const input = $('#search-input');
const sug = $('#suggest');
let sugItems = [];
let sugAct = -1;
let geoTimer = 0;
function showSuggest(items, msg) {
  sugItems = items;
  sugAct = items.length ? 0 : -1;
  sug.innerHTML = items.length
    ? items.map((c, k) => `<li><button type="button" data-k="${k}" class="${k === 0 ? 'act' : ''}"><span>${esc(c.name)}</span><small>${esc(c.country || '')}</small></button></li>`).join('')
    : `<li class="msg">${esc(msg || 'No encuentro esa ciudad.')}</li>`;
  sug.hidden = false;
}
input.addEventListener('input', () => {
  const q = input.value.trim();
  clearTimeout(geoTimer);
  if (!q) { sug.hidden = true; return; }
  const local = searchCities(q);
  if (local.length || q.length < 3) showSuggest(local, q.length < 3 ? 'Sigue escribiendo…' : undefined);
  if (DEMO || q.length < 3) return;
  geoTimer = setTimeout(async () => {
    try {
      const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=es&format=json`, 8000);
      if (input.value.trim() !== q) return;
      const remote = (j.results || []).map((r) => ({ name: r.name, country: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lng: r.longitude, tz: r.timezone }));
      if (remote.length) showSuggest(remote);
      else if (!local.length) showSuggest([], 'No encuentro esa ciudad.');
    } catch { if (!local.length) showSuggest([], 'No encuentro esa ciudad.'); }
  }, 280);
});
input.addEventListener('keydown', (e) => {
  if (sug.hidden || !sugItems.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    sugAct = (sugAct + (e.key === 'ArrowDown' ? 1 : -1) + sugItems.length) % sugItems.length;
    sug.querySelectorAll('button').forEach((b, k) => b.classList.toggle('act', k === sugAct));
  } else if (e.key === 'Escape') sug.hidden = true;
});
$('#search').addEventListener('submit', (e) => {
  e.preventDefault();
  if (sugItems[sugAct]) choose(sugItems[sugAct]);
});
sug.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-k]');
  if (b) choose(sugItems[+b.dataset.k]);
});
function choose(c) {
  sug.hidden = true;
  input.value = c.name;
  input.blur();
  setPlace({ name: c.name, country: c.country, lat: c.lat, lng: c.lng, tz: c.tz });
}
document.addEventListener('click', (e) => { if (!e.target.closest('#search')) sug.hidden = true; });
$('#btn-locate').addEventListener('click', () => {
  if (!navigator.geolocation) return showSuggest([], 'Tu navegador no permite obtener la ubicación. Escribe tu ciudad.');
  showSuggest([], 'Buscando tu ubicación…');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      sug.hidden = true;
      const { latitude: lat, longitude: lng } = pos.coords;
      setPlace({ name: 'Tu ubicación', country: describePlace(lat, lng), lat, lng, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
    },
    () => showSuggest([], 'No se ha podido obtener tu ubicación. Escribe tu ciudad.'),
    { timeout: 10000, maximumAge: 600000 },
  );
});

/* ---------- PILOTO AUTOMÁTICO ---------- */
const AUTO_MS = 11000;
let scenes = [];
let sceneIdx = 0;
let sceneStart = 0;
let scene = null;
let lastInput = performance.now();
const whereText = (lat, lng) => {
  const d = describePlace(lat, lng);
  return d.startsWith('a ') ? d : `sobre ${d}`;
};
function busiestCell(items, size, weight) {
  const m = new Map();
  for (const it of items) {
    const k = `${Math.floor(it.lat / size)}|${Math.floor(it.lng / size)}`;
    const e = m.get(k) || { lat: 0, lng: 0, w: 0, n: 0 };
    const w = weight(it);
    e.lat += it.lat * w; e.lng += it.lng * w; e.w += w; e.n += 1;
    m.set(k, e);
  }
  let best = null;
  for (const e of m.values()) if (!best || e.w > best.w) best = e;
  return best && { lat: best.lat / best.w, lng: best.lng / best.w, w: best.w, n: best.n };
}
function buildScenes() {
  const list = [];
  if (F.n) list.push(() => {
    const pts = [];
    for (let i = 0; i < F.n; i += 1) pts.push({ lat: F.lat[i], lng: F.lng[i] });
    const c = busiestCell(pts, 12, () => 1);
    return { kicker: 'Tráfico aéreo', color: 'var(--flight)', title: `${nf.format(F.n)} aviones están volando ahora mismo`,
      sub: `La zona con más tráfico está ${whereText(c.lat, c.lng)}: unos ${nf.format(c.n)} aviones en este momento.`, lat: c.lat, lng: c.lng, alt: 1.7 };
  });
  const big = quakes.reduce((m, q) => (!m || q.mag > m.mag ? q : m), null);
  if (big) list.push(() => ({ kicker: 'Terremotos', color: magColor(big.mag), title: `Magnitud ${nf1.format(big.mag)}: el terremoto más fuerte de las últimas 24 horas`,
    sub: `${placeEs(big.place)} · ${ago(big.time)} · ${nf.format(Math.round(big.depth))} km de profundidad`, lat: big.lat, lng: big.lng, alt: 1.25, mark: { lat: big.lat, lng: big.lng, h: 0.02 } }));
  const iss = stationObjs.find((s) => s.id === 'iss');
  if (iss) list.push(() => {
    const p = satAt(iss.rec, new Date());
    return { kicker: 'Estación Espacial Internacional', color: 'var(--sat)', title: `La ISS sobrevuela ahora ${describePlace(p.lat, p.lng).replace(/^a /, 'una zona a ')}`,
      sub: `Viaja a ${nf.format(Math.round(p.speed / 100) * 100)} km/h y a ${nf.format(Math.round(p.km))} km de altura: da una vuelta a la Tierra cada ${Math.round(iss.period)} minutos.`,
      lat: p.lat, lng: p.lng, alt: 1.45, follow: () => { const q = satAt(iss.rec, new Date()); return { lat: q.lat, lng: q.lng }; } };
  });
  if (fireData.length) list.push(() => {
    const c = busiestCell(fireData.map(([lat, lng, n, frp]) => ({ lat, lng, n, frp })), 8, (f) => f.n);
    return { kicker: 'Incendios', color: 'var(--fire)', title: `Fuego activo ${whereText(c.lat, c.lng)}`,
      sub: `Los satélites de la NASA han detectado ${nf.format(Math.round(c.w))} focos en esta zona en las últimas 24 horas.`, lat: c.lat, lng: c.lng, alt: 1.15 };
  });
  const sun = (() => {
    let best = null;
    for (const c of cityList()) {
      const e = sunElevation(c.lat, c.lng);
      if (e < -1.5 || e > 4) continue;
      const rising = sunElevation(c.lat, c.lng, new Date(Date.now() + 10 * 60000)) > e;
      if (!best || (rising && !best.rising) || (rising === best.rising && Math.abs(e) < Math.abs(best.e))) best = { c, e, rising };
    }
    return best;
  })();
  if (sun) list.push(() => ({ kicker: 'El sol ahora', color: 'var(--sun)', title: `${sun.rising ? 'Está amaneciendo' : 'Está anocheciendo'} en ${sun.c.name}`,
    sub: `${sun.rising ? 'El sol asoma ahora mismo por el horizonte' : 'El sol se esconde ahora mismo'} en ${sun.c.country}. La línea entre el día y la noche avanza a unos 1.600 km/h en el ecuador.`,
    lat: sun.c.lat, lng: sun.c.lng, alt: 1.6, mark: { lat: sun.c.lat, lng: sun.c.lng, h: 0.004 } }));
  const recent = quakes.filter((q) => q.mag >= 4.5 && q !== big).reduce((m, q) => (!m || q.time > m.time ? q : m), null);
  if (recent) list.push(() => ({ kicker: 'Terremotos', color: magColor(recent.mag), title: `${ago(recent.time).replace(/^./, (c) => c.toUpperCase())} tembló la tierra: magnitud ${nf1.format(recent.mag)}`,
    sub: `${placeEs(recent.place)} · ${nf.format(Math.round(recent.depth))} km de profundidad`, lat: recent.lat, lng: recent.lng, alt: 1.25, mark: { lat: recent.lat, lng: recent.lng, h: 0.02 } }));
  const al = alerts[0];
  if (al) list.push(() => ({ kicker: `Alerta ${LEVEL_ES[al.level] || ''}`, color: LEVEL_COLOR[al.level], title: alertTitle(al),
    sub: [al.country, al.severity].filter(Boolean).join(' · ') || describePlace(al.lat, al.lng), lat: al.lat, lng: al.lng, alt: 1.3 }));
  if (F.n) list.push(() => {
    let b = -1;
    for (let i = 0; i < F.n; i++) if (F.alt[i] > 8000 && (b < 0 || F.vel[i] > F.vel[b])) b = i;
    if (b < 0) return null;
    const cs = F.cs[b] || F.icao[b].toUpperCase();
    const icao = F.icao[b];
    const n = flightNow(b);
    return { kicker: 'Récord del momento', color: 'var(--flight)', title: `El avión más rápido del cielo ahora: ${cs}`,
      sub: `${AIRLINES[cs.slice(0, 3)] || `Matrícula de ${countryEs(F.country[b])}`} · ${nf.format(Math.round(F.vel[b] * 3.6))} km/h respecto al suelo (con el viento a favor) · ${nf.format(Math.round(F.alt[b] / 100) * 100)} m`,
      lat: n.lat, lng: n.lng, alt: 0.6,
      follow: () => { const i = F.icao.indexOf(icao); if (i < 0) return null; const q = flightNow(i); return { lat: q.lat, lng: q.lng, h: flightAlt(q.alt) }; } };
  });
  return list;
}
function showScene() {
  let s = null;
  while (!s && sceneIdx < scenes.length) { try { s = scenes[sceneIdx](); } catch { s = null; } if (!s) sceneIdx++; }
  if (!s) { scenes = buildScenes(); sceneIdx = 0; if (!scenes.length) return stopAuto(); return showScene(); }
  scene = s;
  sceneStart = performance.now();
  controls.autoRotate = false;
  world.pointOfView({ lat: s.lat - (isMobile() ? 6 : 3), lng: s.lng, altitude: s.alt }, 3200);
  $('#hl-kicker').innerHTML = `<i style="--c:${s.color}"></i>${esc(s.kicker)}`;
  $('#hl-title').textContent = s.title;
  $('#hl-sub').textContent = s.sub;
  const h = $('#headline');
  h.hidden = false;
  h.classList.remove('in');
  void h.offsetWidth;
  h.classList.add('in');
}
function nextScene() {
  sceneIdx++;
  if (sceneIdx >= scenes.length) { scenes = buildScenes(); sceneIdx = 0; }
  showScene();
}
function startAuto() {
  if (state.auto) return;
  scenes = buildScenes();
  if (!scenes.length) return;
  state.auto = true;
  clearSelection();
  setFollow(false);
  document.body.classList.add('auto');
  $('#btn-auto').setAttribute('aria-pressed', 'true');
  sceneIdx = 0;
  showScene();
}
function stopAuto() {
  if (!state.auto) return;
  state.auto = false;
  scene = null;
  document.body.classList.remove('auto');
  $('#headline').hidden = true;
  $('#btn-auto').setAttribute('aria-pressed', 'false');
  lastInput = performance.now();
  controls.autoRotate = canAutoRotate();
}
$('#btn-auto').addEventListener('click', () => (state.auto ? stopAuto() : startAuto()));
$('#hl-stop').addEventListener('click', stopAuto);
$('#hl-next').addEventListener('click', nextScene);
for (const ev of ['pointerdown', 'keydown', 'wheel']) {
  addEventListener(ev, (e) => {
    lastInput = performance.now();
    if (state.auto && !e.target.closest?.('#headline, #btn-auto')) stopAuto();
  }, { passive: true });
}
function autoTick(t) {
  if (!state.auto || !scene) return;
  const el = t - sceneStart;
  $('#hl-progress').style.width = `${Math.min(100, (el / AUTO_MS) * 100)}%`;
  if (scene.follow && el > 3300) {
    const w = scene.follow();
    if (w) world.pointOfView({ lat: w.lat - (isMobile() ? 6 : 3), lng: w.lng, altitude: world.pointOfView().altitude }, 0);
  }
  if (el > AUTO_MS) nextScene();
}

/* ---------- selección y ficha ---------- */
let card = null;
function buildCard(sel) {
  if (sel.type === 'flight') {
    const i = F.icao.indexOf(sel.id);
    return i < 0 ? null : flightCard(i);
  }
  if (sel.type === 'quake') {
    const q = quakes.find((x) => x.id === sel.id);
    return q ? quakeCard(q) : null;
  }
  if (sel.type === 'station') {
    const s = stationObjs.find((x) => x.id === sel.id);
    return s ? stationCard(s) : null;
  }
  if (sel.type === 'star') return starCard(sel.id);
  if (sel.type === 'fire') return fireData[sel.id] ? fireCard(sel.id) : null;
  if (sel.type === 'alert') {
    const a = alerts.find((x) => x.id === sel.id);
    return a ? alertCard(a) : null;
  }
  return null;
}
function statsHTML(rows) {
  return rows.map(([k, v, extra]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}${extra ? ` <small>${esc(extra)}</small>` : ''}</dd></div>`).join('');
}
function select(sel, fly) {
  state.sel = sel;
  setFollow(false);
  card = buildCard(sel);
  flights.mat.uniforms.uSel.value = sel.type === 'flight' ? F.icao.indexOf(sel.id) : -1;
  starlink.mat.uniforms.uSel.value = sel.type === 'star' ? sel.id : -1;
  fires.mat.uniforms.uSel.value = sel.type === 'fire' ? sel.id : -1;
  if (!card) return clearSelection();
  $('#card-body').innerHTML = `
    <span class="kind"><i style="--c:${card.color}"></i>${esc(card.kind)}</span>
    <h3>${esc(card.title)}</h3>
    <p class="sub">${esc(card.sub)}</p>
    <dl class="stats" id="card-stats">${statsHTML(card.stats())}</dl>
    <div class="actions">
      ${card.follow ? '<button class="btn primary" id="btn-follow" aria-pressed="false">Seguir</button>' : ''}
      ${card.link ? `<a class="btn" href="${esc(card.link.href)}" target="_blank" rel="noopener">${esc(card.link.text)}</a>` : ''}
    </div>
    ${card.note ? `<p class="note">${esc(card.note)}</p>` : ''}`;
  $('#card').hidden = false;
  $('#local').classList.add('covered');
  $('#btn-follow')?.addEventListener('click', () => setFollow(!state.follow));
  if (fly) {
    const w = card.where();
    const alt = Math.min(world.pointOfView().altitude, sel.type === 'quake' ? 1.4 : 1.2);
    stopRotate();
    world.pointOfView({ lat: w.lat, lng: w.lng, altitude: alt }, 1400);
  }
}
function clearSelection() {
  state.sel = null;
  card = null;
  setFollow(false);
  flights.mat.uniforms.uSel.value = -1;
  starlink.mat.uniforms.uSel.value = -1;
  $('#card').hidden = true;
  $('#local').classList.remove('covered');
}
$('#card-close').addEventListener('click', clearSelection);
addEventListener('keydown', (e) => { if (e.key === 'Escape') clearSelection(); });
function setFollow(on) {
  state.follow = on;
  const b = $('#btn-follow');
  if (b) { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Siguiendo' : 'Seguir'; }
  if (on) {
    stopRotate();
    const w = card?.where();
    if (w) world.pointOfView({ lat: w.lat, lng: w.lng, altitude: Math.min(world.pointOfView().altitude, 1.1) }, 900);
    followStart = performance.now() + 950;
  }
}
let followStart = 0;

/* ---------- interacción con los puntos propios ---------- */
const tmpV = new THREE.Vector3();
function pick(clientX, clientY, maxPx = 14) {
  const rect = renderer.domElement.getBoundingClientRect();
  const cam = camera.position;
  const c2 = cam.x * cam.x + cam.y * cam.y + cam.z * cam.z;
  let best = null;
  let bestD = maxPx * maxPx;
  const check = (layer, type) => {
    if (!layer.obj.visible) return;
    const p = layer.pos;
    for (let i = 0; i < layer.n; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      const r2 = x * x + y * y + z * z;
      if (r2 < 1 || r2 > c2) continue;
      // Solo la cara del planeta que mira a la cámara.
      if (x * cam.x + y * cam.y + z * cam.z < R * R) continue;
      tmpV.set(x, y, z).project(camera);
      if (tmpV.z > 1) continue;
      const sx = (tmpV.x + 1) / 2 * rect.width + rect.left;
      const sy = (1 - tmpV.y) / 2 * rect.height + rect.top;
      const d = (sx - clientX) ** 2 + (sy - clientY) ** 2;
      if (d < bestD) { bestD = d; best = { type, i }; }
    }
  };
  check(flights, 'flight');
  check(starlink, 'star');
  check(fires, 'fire');
  return best;
}
const canvasEl = renderer.domElement;
let down = null;
canvasEl.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY };
  if (state.follow) setFollow(false);
  stopRotate();
});
canvasEl.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6;
  down = null;
  if (moved) return;
  const hit = pick(e.clientX, e.clientY, e.pointerType === 'touch' ? 22 : 14);
  if (hit) select(hit.type === 'flight' ? { type: 'flight', id: F.icao[hit.i] } : { type: hit.type, id: hit.i }, false);
});
world.onGlobeClick((c, e) => {
  // Si debajo del clic hay un avión o satélite, ese clic ya lo gestiona la selección propia.
  if (e && pick(e.clientX, e.clientY, 22)) return;
  clearSelection();
});

let hoverRaf = 0;
canvasEl.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || down) return;
  cancelAnimationFrame(hoverRaf);
  hoverRaf = requestAnimationFrame(() => {
    const hit = pick(e.clientX, e.clientY);
    const tip = $('#tip');
    if (!hit) { tip.hidden = true; canvasEl.style.cursor = ''; return; }
    canvasEl.style.cursor = 'pointer';
    if (hit.type === 'flight') {
      const i = hit.i;
      const cs = F.cs[i] || F.icao[i].toUpperCase();
      const al = AIRLINES[cs.slice(0, 3)];
      tip.innerHTML = `<b>${esc(cs)}</b><span>${esc(al || countryEs(F.country[i]))} · ${esc(nf.format(Math.round(F.alt[i] / 100) * 100))} m</span>`;
    } else if (hit.type === 'fire') {
      const f = fireData[hit.i];
      tip.innerHTML = `<b>Incendio activo</b><span>${esc(nf.format(f[2]))} focos · ${esc(nf.format(f[3]))} MW</span>`;
    } else {
      tip.innerHTML = `<b>${esc(starNames[hit.i] || 'Starlink')}</b><span>satélite</span>`;
    }
    tip.style.left = e.clientX + 'px';
    tip.style.top = e.clientY + 'px';
    tip.hidden = false;
  });
});
canvasEl.addEventListener('pointerleave', () => { $('#tip').hidden = true; });

/* ---------- capas, herramientas y reloj ---------- */
function setCount(layer, text, err = false) {
  const el = $(`#ct-${layer}`);
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('err', err);
}
const loaders = { flights: loadFlights, quakes: loadQuakes, iss: loadStations, starlink: loadStarlink, fires: loadFires, alerts: loadAlerts, clouds: loadClouds };
const loaded = {};
function ensure(layer) {
  if (!loaders[layer] || loaded[layer]) return;
  loaded[layer] = true;
  setCount(layer, '…');
  loaders[layer]().catch((err) => {
    console.warn(layer, err);
    loaded[layer] = false;
    setCount(layer, 'sin conexión', true);
    if (layer === 'quakes') $('#quake-list').innerHTML = '<li class="empty">No se han podido cargar los datos sísmicos. Se reintentará en un momento.</li>';
  });
}
function toggleLayer(layer, on = !state.layers[layer]) {
  state.layers[layer] = on;
  const b = document.querySelector(`.layer[data-layer="${layer}"]`);
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', String(on));
  if (layer === 'flights') flights.obj.visible = on;
  if (layer === 'starlink') starlink.obj.visible = on;
  if (layer === 'quakes') applyQuakes();
  if (layer === 'iss') { tickStations(); refreshStationPaths(); }
  if (layer === 'night') globeMat.uniforms.mode.value = on ? 1 : 0;
  if (layer === 'fires') fires.obj.visible = on;
  if (layer === 'alerts') renderHtml();
  if (layer === 'clouds') globeMat.uniforms.uToday.value = on && globeMat.uniforms.todayT.value ? 1 : 0;
  if (on) ensure(layer);
  const selLayer = { flight: 'flights', quake: 'quakes', station: 'iss', star: 'starlink', fire: 'fires', alert: 'alerts' }[state.sel?.type];
  if (!on && selLayer === layer) clearSelection();
}
$('#layers').addEventListener('click', (e) => {
  const b = e.target.closest('.layer');
  if (b) toggleLayer(b.dataset.layer);
});
$('#feed-toggle').addEventListener('click', () => {
  const f = $('#feed');
  f.classList.toggle('closed');
  $('#feed-toggle').setAttribute('aria-expanded', String(!f.classList.contains('closed')));
});
if (isMobile()) { $('#feed').classList.add('closed'); $('#feed-toggle').setAttribute('aria-expanded', 'false'); }

let resumeTimer = 0;
const canAutoRotate = () => state.rotate && !state.follow && !state.auto && !tileMode && !place;
function stopRotate() {
  controls.autoRotate = false;
  clearTimeout(resumeTimer);
  if (state.rotate) resumeTimer = setTimeout(() => { if (canAutoRotate()) controls.autoRotate = true; }, 30000);
}
$('#btn-rotate').addEventListener('click', () => {
  state.rotate = !state.rotate;
  controls.autoRotate = canAutoRotate();
  const b = $('#btn-rotate');
  b.classList.toggle('on', state.rotate);
  b.setAttribute('aria-pressed', String(state.rotate));
});
$('#btn-home').addEventListener('click', () => {
  setFollow(false);
  world.pointOfView(HOME(), 1400);
  setTimeout(() => (controls.autoRotate = canAutoRotate()), 1600);
});

const clockEl = $('#clock');
function tickClock() {
  clockEl.textContent = new Date().toLocaleTimeString('es-ES');
}

/* ---------- bucles ---------- */
let lastFlightTick = 0;
let lastSlowTick = 0;
function frame(t) {
  if (t - lastFlightTick > 250) {
    lastFlightTick = t;
    if (state.layers.flights) updateFlightPositions();
  }
  if (t - lastSlowTick > 1000) {
    lastSlowTick = t;
    tickClock();
    updateSun();
    if (stationObjs.length) tickStations();
    if (card && !$('#card').hidden) $('#card-stats').innerHTML = statsHTML(card.stats());
    if (place && Math.floor(t / 1000) % 2 === 0) renderNear();
    // Piloto automático al cabo de un minuto sin tocar nada.
    if (!state.auto && !splashOpen && !card && !place && !tileMode && !document.hidden && t - lastInput > 60000 && (F.n || quakes.length)) startAuto();
  }
  autoTick(t);
  const markAt = card && !$('#card').hidden ? card.where() : state.auto && scene ? (scene.follow ? scene.follow() : scene.mark) : null;
  if (markAt) {
    const w = markAt;
    toXYZ(w.lat, w.lng, w.h ?? 0.01, marker.pos, 0);
    marker.touch();
    marker.mat.uniforms.uSize.value = 9 + Math.sin(t / 260) * 1.6;
    marker.obj.visible = true;
  } else marker.obj.visible = false;
  if (state.follow && card && t > followStart) {
    const w = card.where();
    world.pointOfView({ lat: w.lat, lng: w.lng, altitude: world.pointOfView().altitude }, 0);
  }
  requestAnimationFrame(frame);
}

// Refrescos periódicos de datos
setInterval(() => { if (state.layers.flights && loaded.flights) loadFlights().catch(() => {}); }, 60000);
setInterval(() => { if (loaded.quakes) loadQuakes().catch(() => {}); else if (state.layers.quakes) ensure('quakes'); renderQuakeList(); }, 120000);
setInterval(() => { if (state.layers.iss) refreshStationPaths(); }, 60000);
setInterval(() => { for (const l of ['flights', 'iss']) if (state.layers[l] && !loaded[l]) ensure(l); }, 90000);

/* ---------- arranque ---------- */
if (DEMO) {
  const b = document.createElement('p');
  b.className = 'demo-badge';
  b.textContent = 'Vista previa · datos de ejemplo';
  document.body.classList.add('demo');
  document.querySelector('.brand > div').appendChild(b);
}
syncPointUniforms();
updateSun();
tickClock();
for (const l of ['flights', 'quakes', 'iss', 'fires', 'alerts', 'clouds']) ensure(l);
// Portada: 5 segundos mientras se cargan los datos; después, cualquier tecla (o un toque) para entrar.
const splash = $('#splash');
let splashOpen = true;
let splashReady = false;
setTimeout(() => {
  splashReady = true;
  splash.classList.add('ready');
  $('#splash-hint').textContent = matchMedia('(pointer: coarse)').matches ? 'Toca la pantalla para entrar' : 'Pulsa cualquier tecla para entrar';
}, 5000);
// Pantalla completa: el navegador solo la permite tras un gesto del usuario, así que se pide al entrar.
const canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function goFull() {
  if (!canFull || isFull()) return;
  const el = document.documentElement;
  try { (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' })?.catch?.(() => {}); } catch { /* el navegador no lo permite */ }
}
function exitFull() {
  try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch { /* nada */ }
}
const fullBtn = $('#btn-full');
fullBtn.hidden = !canFull;
fullBtn.addEventListener('click', () => (isFull() ? exitFull() : goFull()));
const syncFull = () => {
  fullBtn.setAttribute('aria-pressed', String(isFull()));
  fullBtn.querySelector('span').textContent = isFull() ? 'Salir de pantalla completa' : 'Pantalla completa';
  fullBtn.title = fullBtn.querySelector('span').textContent;
};
document.addEventListener('fullscreenchange', syncFull);
document.addEventListener('webkitfullscreenchange', syncFull);

function enterApp() {
  if (!splashOpen || !splashReady) return;
  goFull();
  splashOpen = false;
  splash.classList.add('out');
  lastInput = performance.now();
  setTimeout(() => splash.remove(), 800);
}
addEventListener('keydown', (e) => {
  if (!splashOpen) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  enterApp();
}, { capture: true });
splash.addEventListener('pointerdown', enterApp);
requestAnimationFrame(frame);

// Para pruebas: acceso a la escena desde la consola.
window.__planeta = { world, F, flights, starlink, fires, state, select, toggleLayer, setPlace, startAuto, nextScene, get alerts() { return alerts; }, get quakes() { return quakes; }, stationObjs, flightsFetchedAt: () => flightsFetchedAt };
