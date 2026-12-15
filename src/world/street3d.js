import * as THREE from "../three.js";

// Strada 3D a silhouette nello smog, nella palette biodom (blu): solidi semplici con le
// illustrazioni ridotte a sagome scure, nebbia chiara che li stacca per profondità, strati di
// smog che scorrono e raggi di luce. La densità dello smog segue il PM2.5 della città. La via si costruisce una volta e resta in memoria:
// ogni tragitto del gioco ne mostra un tratto (casa → bus → ufficio → Duomo → Porta Nuova).

// punti della via (metri) per i luoghi degli eventi del gioco
export const LOC_X = { home: 3, busstop: 32, bus: 32, office: 67, street: 88, homeEnd: 142 };
export const PX_PER_M = 40; // la logica di TravelScene lavora in pixel: 40 px = 1 m

// un solo renderer WebGL per tutto il gioco; la via si ricostruisce quando cambia la città
let RENDERER = null, INST = null, INST_CITY = null;
function getRenderer() {
  if (!RENDERER) {
    RENDERER = new THREE.WebGLRenderer({ antialias: true });
    // sul tablet: al massimo 1.5 pixel per pixel CSS (la skill threejs-scene-setup consiglia 1.25–1.5)
    RENDERER.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  }
  return RENDERER;
}
export function getStreet3D(city = "milano") {
  if (!CITIES[city]) city = "milano";
  if (INST && INST_CITY === city) return INST;
  INST?.dispose();
  INST = build(city);
  INST_CITY = city;
  return INST;
}

// luoghi e vie di ogni città: stessi punti per gli eventi del gioco, monumenti diversi
const CITIES = {
  milano: {
    places: [
      { id: 'arco', name: 'Arco della Pace', x: 16, z: -13.5, clear: 8 },
      { id: 'castello', name: 'Castello Sforzesco', x: 46, z: -15.5, clear: 14 },
      { id: 'duomo', name: 'Duomo', x: 88, z: -14.5, clear: 11 },
      { id: 'portaNuova', name: 'Porta Nuova', x: 130, z: -2, clear: 11, clearBack: 14 },
    ],
    crossings: ['Via Canonica · Incrocio', 'Via Dante · Attraversamento', 'Via Torino · Incrocio', 'Via Brera · Attraversamento'],
    fog: [14, 140], smog: 0.8, tram: true,
  },
  reykjavik: {
    places: [
      { id: 'solfar', name: 'Sólfar', x: 16, z: -9, clear: 8 },
      { id: 'harpa', name: 'Harpa', x: 46, z: -17, clear: 14 },
      { id: 'hallgrims', name: 'Hallgrímskirkja', x: 88, z: -27, clear: 11 },
      { id: 'perlan', name: 'Perlan', x: 130, z: -16, clear: 11, clearBack: 14 },
    ],
    crossings: ['Laugavegur · Incrocio', 'Skólavörðustígur · Attraversamento', 'Bankastræti · Incrocio', 'Hverfisgata · Attraversamento'],
    fog: [24, 190], smog: 0.5, tram: false,
  },
  delhi: {
    places: [
      { id: 'indiaGate', name: 'India Gate', x: 16, z: -21, clear: 8 },
      { id: 'redFort', name: 'Forte Rosso', x: 46, z: -16, clear: 14 },
      { id: 'lotus', name: 'Tempio del Loto', x: 88, z: -16, clear: 11 },
      { id: 'qutub', name: 'Qutb Minar', x: 130, z: -24, clear: 11, clearBack: 14 },
    ],
    crossings: ['Rajpath · Incrocio', 'Janpath · Attraversamento', 'Chandni Chowk · Incrocio', 'Connaught Place · Attraversamento'],
    // smog: la nebbia si chiude prima ed è più spessa
    fog: [8, 95], smog: 1, tram: false,
  },
};

function build(CITY_ID) {
const CITY = CITIES[CITY_ID];
/* =====================================================================
   STILE: palette da stampa arancio, marrone e azzurro. Cambiando questi colori
   si ridisegnano tutte le illustrazioni (tutto è disegnato dal codice).
   ===================================================================== */
const STYLE = {
  // palette biodom: le sagome nel blu più profondo, la nebbia e la luce verso il mineral white
  sky: '#a5b5c2',
  fog: { color: '#a5b5c2', near: 16, far: 92 },
  // tratto a mano: tremolio (metri), quanto spesso si interrompe (0 = mai, 1 = spesso), variazione di spessore
  lines: { wobble: 0.006, gaps: 0, pressure: 0.15 },
  // effetto stampa a tre inchiostri come le foto della presentazione: famiglia verde e famiglia corallo
  print: { noise: 0, blotch: 0, orange: ['#10342b', '#2f6b58', '#e3e89c'], blue: ['#10342b', '#e8604b', '#f7c6b6'] },
  ink: '#10342b',
  cobalt: '#2f6b58', cobaltLight: '#5d9478', cobaltMid: '#245646', cobaltDark: '#18443a', navy: '#123a31',
  yellow: '#e3e89c', cream: '#eef0cf', signalRed: '#e8604b', signalGreen: '#e3e89c', road: '#10342b',
  glass: '#18443a', glassLine: '#7fae8e',
  asphalt: '#1b4237', asphaltMark: '#2f6b58', sidewalk: '#2f6b58',
  foliage: ['#245646', '#3f7d62', '#10342b', '#5d9478'],
  houses: ['#2f6b58', '#245646', '#5d9478'],
  plants: ['#245646', '#3f7d62', '#10342b', '#5d9478'],
  // il corallo è solo per ciò che deve attirare l'occhio: personaggio, tram, cose degli eventi
  // personaggio a sagoma: corpo, vestiti e zaino nel blu profondo; restano chiari solo la maschera,
  // il tubo e le piante del Bionomad (l'unica cosa viva e accesa nello smog)
  person: { skin: '#10342b', neck: '#10342b', hair: '#10342b', jacket: '#10342b', hoodie: '#10342b', pocket: '#10342b', pants: '#10342b', boots: '#10342b', sole: '#10342b', backpack: '#10342b', flap: '#10342b', bionomad: '#e3e89c' },
  blue: { cobalt: '#e8604b', cobaltLight: '#f09a85', cobaltMid: '#d4543f', cobaltDark: '#b2402f', navy: '#10342b', yellow: '#e3e89c', cream: '#f7c6b6', glass: '#b2402f', glassLine: '#f7c6b6' },
};
const LINE = 0.055;   // spessore del tratto a china, in metri

/* LIVELLO: luoghi ed eventi (come nella base) */
const LEVEL = {
  start: 3, end: 142, speed: 5.6,
  places: CITY.places,
  // vie trasversali: strisce pedonali, semaforo, cartello e rallentamento
  crossings: [24, 58, 76, 108].map((x, i) => ({ x, name: CITY.crossings[i] })),
  events: [
    { id: 'bus', x: 32, type: 'bus', goal: 'Raggiungi la fermata del bus', title: 'Fermata del bus', text: 'Vuoi salire sul bus in arrivo?' },
    { id: 'ufficio', x: 67, type: 'ufficio', goal: 'Raggiungi l’ufficio', title: 'Ufficio', text: 'Vuoi entrare nell’edificio per iniziare il turno?' },
    { id: 'zaino', x: 88, type: 'zaino', goal: 'Raggiungi il segnale al Duomo', title: 'Lo zaino', text: 'Vuoi controllare lo zaino prima di proseguire?' },
  ],
  finishGoal: 'Arriva a ' + CITY.places[3].name,
};
/* camera ad altezza strada, leggermente di tre quarti per vedere i fianchi dei solidi */
const CAM = { fov: 42, offsetX: -3.2, height: 3.3, distZ: 12.5, ahead: 2.6, lookY: 3.4, lookZ: -8 };

/* ===== utilità ===== */
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = mulberry32(20261205);
const R = (a, b) => a + rand() * (b - a);
const pick = arr => arr[Math.floor(rand() * arr.length)];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const INK = STYLE.ink, LW = LINE;
let Y = STYLE.yellow;
// disegna qualcosa con la famiglia azzurra al posto di quella arancio
function withBlue(fn) { const keep = {}; for (const k in STYLE.blue) { keep[k] = STYLE[k]; STYLE[k] = STYLE.blue[k]; } Y = STYLE.yellow; try { return fn(); } finally { Object.assign(STYLE, keep); Y = STYLE.yellow; } }

/* ===== motore ===== */
const renderer = getRenderer();
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const scene = new THREE.Scene();
scene.background = new THREE.Color(STYLE.sky);
scene.fog = new THREE.Fog(STYLE.fog.color, CITY.fog[0], CITY.fog[1]);
const camera = new THREE.PerspectiveCamera(CAM.fov, 1, 0.1, 500);

/* =====================================================================
   ILLUSTRAZIONI 2D: ogni faccia di un solido riceve un disegno fatto
   su canvas, in metri (1 unità = 1 metro), con tratto nero a china.
   ===================================================================== */
const inkRand = mulberry32(4242);   // casualità separata, così la città resta uguale
const hash1 = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const noise1 = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash1(i) * (1 - u) + hash1(i + 1) * u) * 2 - 1; };
// una linea "a pennino": spessore che respira, tremolio, punte assottigliate e qualche interruzione
function inkLine(g, pts, closed, lw, col) {
  if (pts.length < 2) return;
  if (closed) pts = [...pts, pts[0]];
  const P = [pts[0]], S = [0]; let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 1e-6) continue;
    const n = Math.max(1, Math.ceil(L / 0.08));
    for (let k = 1; k <= n; k++) { P.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]); S.push(s + L * k / n); }
    s += L;
  }
  const total = s; if (total < 0.02) return;
  const L = STYLE.lines, seed = inkRand() * 997, amp = L.wobble * (0.5 + Math.min(1, total / 2) * 0.7), taper = Math.min(0.18, total * 0.3);
  const gapT = -1 + (1 - L.gaps) * 0.9;
  const W = [], Q = [];
  for (let i = 0; i < P.length; i++) {
    const si = S[i];
    const press = 1 + L.pressure * noise1(seed + si * 1.4);
    const open = noise1(seed * 1.7 + 50 + si * 0.5) < gapT ? 0 : 1;
    const tp = closed ? 1 : Math.min(1, si / taper, (total - si) / taper);
    W.push(lw * Math.max(0, press) * (0.3 + 0.7 * tp) * open);
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let nx = a[1] - b[1], ny = b[0] - a[0]; const nl = Math.hypot(nx, ny) || 1;
    const o = noise1(seed * 2.3 + 100 + si * 0.9) * amp;
    Q.push([P[i][0] + nx / nl * o, P[i][1] + ny / nl * o]);
  }
  g.strokeStyle = col; g.lineCap = 'round';
  for (let i = 1; i < Q.length; i++) {
    const w = (W[i - 1] + W[i]) / 2; if (w < lw * 0.15) continue;
    g.lineWidth = w; g.beginPath(); g.moveTo(Q[i - 1][0], Q[i - 1][1]); g.lineTo(Q[i][0], Q[i][1]); g.stroke();
  }
}
// contesto canvas che registra i percorsi: i riempimenti restano netti, i tratti diventano pennellate
function inkCtx(g) {
  let subs = [], cur = null;
  const start = (x, y) => { cur = { pts: [[x, y]], closed: false }; subs.push(cur); };
  const add = (x, y) => { if (!cur) start(x, y); else cur.pts.push([x, y]); };
  const close = () => { if (cur) { cur.closed = true; const p0 = cur.pts[0]; start(p0[0], p0[1]); } };
  const arcPts = (cx, cy, rx, ry, rot, a0, a1, ccw) => {
    const T = Math.PI * 2; let sw = a1 - a0;
    if (!ccw) sw = sw >= T ? T : ((sw % T) + T) % T; else sw = sw <= -T ? -T : -((((a0 - a1) % T) + T) % T);
    const n = Math.max(12, Math.ceil(Math.abs(sw) * Math.max(rx, ry) / 0.05)), cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i <= n; i++) { const a = a0 + sw * i / n, ex = rx * Math.cos(a), ey = ry * Math.sin(a); add(cx + ex * cr - ey * sr, cy + ex * sr + ey * cr); }
  };
  const api = {
    beginPath() { subs = []; cur = null; g.beginPath(); },
    moveTo(x, y) { start(x, y); g.moveTo(x, y); },
    lineTo(x, y) { add(x, y); g.lineTo(x, y); },
    closePath() { close(); g.closePath(); },
    quadraticCurveTo(cx, cy, x, y) { const p = cur ? cur.pts[cur.pts.length - 1] : [cx, cy]; for (let i = 1; i <= 10; i++) { const t = i / 10, a = 1 - t; add(a * a * p[0] + 2 * a * t * cx + t * t * x, a * a * p[1] + 2 * a * t * cy + t * t * y); } g.quadraticCurveTo(cx, cy, x, y); },
    arc(cx, cy, r, a0, a1, ccw = false) { arcPts(cx, cy, r, r, 0, a0, a1, ccw); g.arc(cx, cy, r, a0, a1, ccw); },
    ellipse(cx, cy, rx, ry, rot, a0, a1, ccw = false) { arcPts(cx, cy, rx, ry, rot, a0, a1, ccw); g.ellipse(cx, cy, rx, ry, rot, a0, a1, ccw); },
    rect(x, y, w, h) { start(x, y); add(x + w, y); add(x + w, y + h); add(x, y + h); close(); g.rect(x, y, w, h); },
    stroke() { for (const sp of subs) inkLine(g, sp.pts, sp.closed, g.lineWidth, g.strokeStyle); },
    strokeRect(x, y, w, h) { inkLine(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, g.lineWidth, g.strokeStyle); },
  };
  return new Proxy({}, { get: (_, k) => k in api ? api[k] : (typeof g[k] === 'function' ? g[k].bind(g) : g[k]), set: (_, k, v) => { g[k] = v; return true; } });
}
/* effetto stampa: ogni illustrazione viene ridotta a pochi inchiostri con grana, come una serigrafia o una fotocopia */
const hexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lumA = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
// stile a silhouette: ogni disegno si riduce a tre inchiostri della palette biodom. Quasi tutto
// diventa sagoma (ombra e deep space blue); solo le cose accese (finestre, vetrine, fari) restano
// chiare e fanno da luce. Il colore del cielo è quello della nebbia: le sagome lontane ci svaniscono.
// Più smog = cielo più cupo e luci più spente (Delhi), aria pulita = cielo chiaro (Reykjavík).
const CITY_INK = {
  delhi: { env: ['#111b24', '#1c2b39', '#547a97'], acc: ['#111b24', '#1c2b39', '#f7f0ed'], sky: '#7d98ad' },
  milano: { env: ['#111b24', '#1c2b39', '#a5b5c2'], acc: ['#111b24', '#1c2b39', '#f7f0ed'], sky: '#a5b5c2' },
  reykjavik: { env: ['#111b24', '#1c2b39', '#d3d6d9'], acc: ['#111b24', '#1c2b39', '#f7f0ed'], sky: '#c9d0d6' },
}[CITY_ID] ?? null;
const FAMS = [STYLE.print.orange, STYLE.print.blue].map((t, k) => {
  const B = t.map(hexRGB), T = (CITY_INK ? (k ? CITY_INK.acc : CITY_INK.env) : t).map(hexRGB);
  const L0 = lumA(B[0]), L2 = lumA(B[2]);
  return { T, B, L0, L2, K: (lumA(B[1]) - L0) / (L2 - L0) };
});
// colore pieno (materiali senza disegno, contorni): stessa luminosità, inchiostri della città
const _cityC = {};
function cityColor(c) {
  if (!CITY_INK || typeof c !== 'string' || c[0] !== '#' || c.length !== 7) return c;
  if (_cityC[c]) return _cityC[c];
  const [r, g, b] = hexRGB(c), F = FAMS[r > g + 34 ? 1 : 0];
  const v = Math.max(0, Math.min(1, (lumA([r, g, b]) - F.L0) / (F.L2 - F.L0)));
  const [A, Bc, u] = v < F.K ? [F.T[0], F.T[1], v / F.K] : [F.T[1], F.T[2], (v - F.K) / (1 - F.K)];
  const o = A.map((x, i) => Math.round(x + (Bc[i] - x) * u));
  return (_cityC[c] = '#' + o.map((x) => x.toString(16).padStart(2, '0')).join(''));
}
if (CITY_INK) { scene.background.set(CITY_INK.sky); scene.fog.color.set(CITY_INK.sky); }
const hh = (x, y, s) => { let h = Math.imul(x ^ s, 0x27d4eb2d) ^ Math.imul(y + 0x9e37, 0x165667b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
/* =====================================================================
   SMOG E LUCE: cielo sfumato con un alone chiaro, strati di smog che scorrono a velocità diverse
   (davanti e dietro alle sagome) e qualche raggio di luce che taglia la nebbia dall'alto.
   CITY.smog (0..1) dice quanto è spessa l'aria: Delhi 1, Milano 0.8, Reykjavík 0.5.
   ===================================================================== */
const SMOG = (() => {
  const density = CITY.smog ?? 0.8;
  const fogC = new THREE.Color(scene.fog.color);
  const css = (c, a = 1) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
  const deep = new THREE.Color('#1c2b39'), light = new THREE.Color('#f7f0ed');
  // cielo: in alto più cupo (di più dove l'aria è sporca), all'orizzonte il colore della nebbia
  {
    const c = document.createElement('canvas'); c.width = 16; c.height = 512;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, css(fogC.clone().lerp(deep, 0.35 + density * 0.3)));
    gr.addColorStop(0.42, css(fogC.clone().lerp(light, 0.25 - density * 0.15)));
    gr.addColorStop(0.62, css(fogC));
    gr.addColorStop(1, css(fogC));
    g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    scene.background = t;
  }
  // nuvola di smog: rumore morbido a più ottave, trasparente in alto e in basso, ripetibile in orizzontale
  function cloud(seed, W = 512, H = 192) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    const cell = (x, y, o) => hh(((x % o) + o) % o, y, seed + o);
    const vn = (x, y, o) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      return (cell(xi, yi, o) * (1 - u) + cell(xi + 1, yi, o) * u) * (1 - v) + (cell(xi, yi + 1, o) * (1 - u) + cell(xi + 1, yi + 1, o) * u) * v; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let n = 0, a = 0.55, f = 1;
      for (let k = 0; k < 4; k++) { const o = 4 * f; n += a * vn((x / W) * o, (y / H) * o * 0.5, o); a *= 0.5; f *= 2; }
      const vy = y / H, band = Math.sin(Math.PI * vy) ** 1.4;
      const al = Math.max(0, Math.min(1, (n - 0.3) * 1.9)) * band;
      const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(al * 255);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const layers = [];
  // [z, y centro, altezza, opacità, tinta (0 nebbia → 1 luce), velocità, ripetizioni]
  const SPEC = [
    [-46, 12, 34, 0.75, 0.1, 0.004, 2],
    [-30, 9, 26, 0.6, 0.15, 0.007, 3],
    [-17, 6, 18, 0.45, 0.25, 0.011, 3],
    [-8, 3.5, 10, 0.3, 0.3, 0.016, 4],
    // nebbia bassa davanti al personaggio: gli copre appena i piedi
    [2.2, 0.6, 2.6, 0.35, 0.35, 0.024, 6],
  ];
  SPEC.forEach(([z, y, h, op, tint, sp, rep], i) => {
    const map = cloud(7 + i * 13); map.repeat.set(rep, 1);
    const mat = new THREE.MeshBasicMaterial({ map, color: fogC.clone().lerp(light, tint), transparent: true, opacity: Math.min(1, op * (0.55 + density * 0.6)), depthWrite: false, fog: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(LEVEL.end + 200, h), mat);
    m.position.set(LEVEL.end / 2, y, z); m.renderOrder = 2; scene.add(m);
    layers.push({ m, sp });
  });
  // raggi di luce: colonne sfumate e inclinate, sommate alla scena (più deboli nello smog fitto)
  const rayTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const gx = g.createLinearGradient(0, 0, 64, 0);
    gx.addColorStop(0, 'rgba(255,255,255,0)'); gx.addColorStop(0.5, 'rgba(255,255,255,1)'); gx.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gx; g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = 'destination-in';
    const gy = g.createLinearGradient(0, 0, 0, 256);
    gy.addColorStop(0, 'rgba(0,0,0,1)'); gy.addColorStop(0.7, 'rgba(0,0,0,0.35)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gy; g.fillRect(0, 0, 64, 256);
    return new THREE.CanvasTexture(c);
  })();

  const rays = [];
  for (const [x, w, z] of [[8, 5, -11], [37, 3.5, -14], [62, 6, -10], [96, 4, -13], [124, 5.5, -11], [146, 3, -12]]) {
    const mat = new THREE.MeshBasicMaterial({ map: rayTex, color: light, transparent: true, opacity: 0.2 * (1.25 - density * 0.6), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 34), mat);
    m.position.set(x, 13, z); m.rotation.z = 0.3; m.renderOrder = 3; scene.add(m);
    rays.push({ m, base: mat.opacity, ph: x * 0.37 });
  }
  return {
    update(t, dt) {
      for (const l of layers) l.m.material.map.offset.x += dt * l.sp;
      // la luce respira piano, come se lo smog le passasse davanti
      for (const r of rays) r.m.material.opacity = r.base * (0.7 + 0.3 * Math.sin(t * 0.35 + r.ph));
    },
  };
})();
function blot(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return ((hh(xi, yi, s) * (1 - u) + hh(xi + 1, yi, s) * u) * (1 - v) + (hh(xi, yi + 1, s) * (1 - u) + hh(xi + 1, yi + 1, s) * u) * v) * 2 - 1; }
const LIT = hexRGB(STYLE.yellow);
function printify(g, W, H, ppu) {
  const img = g.getImageData(0, 0, W, H), d = img.data, P = STYLE.print, s1 = (inkRand() * 4294967295) >>> 0, bs = Math.max(2, ppu * 0.45);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; if (d[i + 3] < 8) continue;
    const r = d[i], gg = d[i + 1], b = d[i + 2], F = FAMS[r > gg + 34 ? 1 : 0];
    const v = (0.3 * r + 0.59 * gg + 0.11 * b - F.L0) / (F.L2 - F.L0) + (hh(x, y, s1) - 0.5) * 2 * P.noise + blot(x / bs, y / bs, s1) * P.blotch;
    // solo ciò che è acceso (il giallo delle luci, le piante del Bionomad) resta chiaro: il resto è sagoma
    const lit = Math.abs(r - LIT[0]) + Math.abs(gg - LIT[1]) + Math.abs(b - LIT[2]) < 48;
    const c = F.T[v < 0.3 ? 0 : lit && v >= 0.72 ? 2 : 1]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
  }
  g.putImageData(img, 0, 0);
}
function face(w, h, paint, ppu = 48, border = 1) {
  const p = Math.min(ppu, 2040 / w, 2040 / h);
  const W = Math.max(4, Math.round(w * p)), H = Math.max(4, Math.round(h * p));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g0 = cv.getContext('2d'); g0.setTransform(W / w, 0, 0, H / h, 0, 0);
  const g = inkCtx(g0);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = LW;
  paint(g, w, h);
  if (border) { g.strokeStyle = INK; g.lineWidth = LW * 2.4 * border; g.strokeRect(0, 0, w, h); }
  printify(g0, W, H, p);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  return new THREE.MeshBasicMaterial({ map: t });
}
const plain = c => (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
const flatM = {}, solidM = {};
const flat = c => flatM[c] || (flatM[c] = new THREE.MeshBasicMaterial({ color: cityColor(c) }));
const solid = (c, w, h) => { const k = `${c}|${w.toFixed(1)}|${h.toFixed(1)}`; return solidM[k] || (solidM[k] = face(w, h, plain(c), 16)); };

const D = {
  fill(g, c, x, y, w, h) { g.fillStyle = c; g.fillRect(x, y, w, h); },
  rect(g, x, y, w, h, c, lw = LW) { if (c) { g.fillStyle = c; g.fillRect(x, y, w, h); } if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.strokeRect(x, y, w, h); } },
  line(g, x1, y1, x2, y2, lw = LW, c = INK) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); },
  shape(g, c, lw, draw) { g.beginPath(); draw(); if (c) { g.fillStyle = c; g.fill(); } if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); } },
  poly(g, pts, c, lw = LW) { D.shape(g, c, lw, () => { pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }); },
  circle(g, x, y, r, c, lw = LW) { D.shape(g, c, lw, () => g.arc(x, y, r, 0, Math.PI * 2)); },
  arch(g, cx, base, w, h, c, lw = LW, pointed = false) {
    const r = w / 2;
    D.shape(g, c, lw, () => {
      g.moveTo(cx - r, base);
      if (pointed) { const s = base - h + w * 0.75; g.lineTo(cx - r, s); g.quadraticCurveTo(cx - r, base - h + w * 0.12, cx, base - h); g.quadraticCurveTo(cx + r, base - h + w * 0.12, cx + r, s); }
      else { g.lineTo(cx - r, base - h + r); g.arc(cx, base - h + r, r, Math.PI, 0); }
      g.lineTo(cx + r, base); g.closePath();
    });
  },
  // segnetti sul muro, come nel disegno di riferimento
  marks(g, w, h, n, c = INK) {
    n = Math.round(n * 0.35); // città moderna: poca sporcizia
    for (let i = 0; i < n; i++) {
      const x = R(0.2, w - 0.3), y = R(0.5, h - 0.3), l = R(0.08, 0.16);
      D.line(g, x, y, x + R(-0.03, 0.03), y + l, LW * 0.45, c);
      if (rand() < 0.6) D.line(g, x + 0.08, y + 0.02, x + 0.08 + R(-0.03, 0.03), y + l, LW * 0.45, c);
    }
  },
  bricks(g, x, y, n) { for (let i = 0; i < n; i++) { const r = Math.floor(i / 3); D.rect(g, x + (i % 3) * 0.42 + (r % 2) * 0.21, y + r * 0.2, 0.4, 0.18, null, LW * 0.45); } },
  win(g, x, y, w, h, lit, o = {}) {
    const c = lit ? Y : STYLE.glass;
    if (o.arch || o.pointed) D.arch(g, x + w / 2, y + h, w, h, c, LW, o.pointed); else D.rect(g, x, y, w, h, c, LW);
    const lc = lit ? INK : STYLE.glassLine, lw = LW * 0.5;
    D.line(g, x + w * 0.38, y + h * 0.3, x + w * 0.14, y + h * 0.55, lw, lc);
    D.line(g, x + w * 0.58, y + h * 0.3, x + w * 0.34, y + h * 0.55, lw, lc);
    if (o.cross) { D.line(g, x + w / 2, y + (o.arch ? w / 2 : 0), x + w / 2, y + h, LW * 0.7); D.line(g, x, y + h * 0.55, x + w, y + h * 0.55, LW * 0.7); }
    if (o.sill !== false) D.line(g, x - 0.08, y + h + 0.07, x + w + 0.08, y + h + 0.07, LW * 1.8);
  },
  ac(g, x, y, w = 0.85, h = 0.55) {
    D.poly(g, [[x + 0.1, y + h], [x + w + 0.1, y + h], [x + w + 0.25, y + h + 0.3], [x + 0.25, y + h + 0.3]], INK, 0);
    D.rect(g, x, y, w, h, STYLE.cobaltLight, LW);
    g.save(); g.beginPath(); g.rect(x + 0.08, y + 0.08, w - 0.16, h - 0.16); g.clip();
    for (let k = -h; k < w; k += 0.1) { D.line(g, x + k, y, x + k + h, y + h, LW * 0.35); D.line(g, x + k + h, y, x + k, y + h, LW * 0.35); }
    g.restore(); D.rect(g, x + 0.08, y + 0.08, w - 0.16, h - 0.16, null, LW * 0.6);
  },
  pipe(g, x, y1, y2) { D.rect(g, x, y1, 0.16, y2 - y1, STYLE.cobaltLight, LW * 0.8); for (let y = y1 + 0.7; y < y2; y += 1.5) D.rect(g, x - 0.05, y, 0.26, 0.09, INK, 0); },
  // luce di una lampada a muro che cade sulla parete
  spill(g, cx, y, base, w) {
    D.arch(g, cx, base, w, base - y + w * 0.25, Y, LW);
    D.rect(g, cx - 0.22, y - 0.14, 0.44, 0.2, INK, 0); D.line(g, cx, y - 0.14, cx, y - 0.45, LW); D.line(g, cx, y - 0.45, cx + 0.25, y - 0.45, LW);
  },
  // faro a terra che illumina un monumento
  flood(g, cx, base, wTop, hh) {
    D.shape(g, Y, LW, () => { g.moveTo(cx - 0.22, base); g.lineTo(cx - wTop / 2, base - hh + wTop * 0.35); g.quadraticCurveTo(cx, base - hh - wTop * 0.2, cx + wTop / 2, base - hh + wTop * 0.35); g.lineTo(cx + 0.22, base); g.closePath(); });
    D.rect(g, cx - 0.3, base - 0.22, 0.6, 0.22, INK, 0);
  },
  door(g, x, base, w, h, c = STYLE.cobaltDark) {
    D.fill(g, INK, x - 0.15, base - h - 0.2, w + 0.3, 0.2);
    D.rect(g, x, base - h, w, h, c, LW);
    D.line(g, x + w / 2, base - h, x + w / 2, base, LW * 0.8);
    D.rect(g, x + 0.12, base - h + 0.15, w / 2 - 0.24, h * 0.35, null, LW * 0.5); D.rect(g, x + w / 2 + 0.12, base - h + 0.15, w / 2 - 0.24, h * 0.35, null, LW * 0.5);
    D.rect(g, x + w / 2 - 0.32, base - h * 0.45, 0.22, 0.06, INK, 0); D.rect(g, x + w / 2 + 0.1, base - h * 0.45, 0.22, 0.06, INK, 0);
  },
  shop(g, x, base, w, h) {
    D.rect(g, x - 0.1, base - h - 0.75, w + 0.2, 0.45, STYLE.cobaltDark, LW);
    for (let k = 0; k < 6; k++) D.fill(g, Y, x + 0.2 + k * (w - 0.4) / 6, base - h - 0.62, (w - 0.4) / 6 * 0.6, 0.2);
    D.rect(g, x - 0.15, base - h - 0.3, w + 0.3, 0.3, STYLE.cobalt, LW);
    for (let k = x; k < x + w; k += 0.4) D.fill(g, INK, k, base - h - 0.3, 0.2, 0.3);
    D.rect(g, x, base - h, w, h, Y, LW);
    D.line(g, x, base - h * 0.45, x + w, base - h * 0.45, LW * 0.5); D.line(g, x + w * 0.5, base - h, x + w * 0.5, base, LW * 0.7);
    for (let k = 0; k < 4; k++) D.rect(g, x + 0.15 + k * (w - 0.3) / 4, base - h * 0.45 - 0.3, 0.18, 0.3, INK, 0);
  },
  blob(g, x, y, r, c) {
    D.shape(g, c, LW * 0.8, () => {
      for (const [dx, dy, rr] of [[-0.5, 0, 0.6], [0.5, 0, 0.6], [0, -0.45, 0.65]]) { g.moveTo(x + dx * r + rr * r, y + dy * r); g.arc(x + dx * r, y + dy * r, rr * r, 0, Math.PI * 2); }
    });
  },
  letters(g, x, y, w, h) { for (let k = x; k < x + w - 0.1; k += R(0.16, 0.24)) D.fill(g, INK, k, y, R(0.06, 0.12), h); },
};

/* ===== solidi con l'illustrazione appoggiata sopra ===== */
const HULL = new THREE.MeshBasicMaterial({ color: cityColor(INK), side: THREE.BackSide });
// contorno a china attorno alle forme curve (tecnica "inverted hull")
function hull(mesh, t = 0.05) {
  const src = mesh.geometry; src.computeBoundingBox();
  const s = src.boundingBox.getSize(new THREE.Vector3()), c = src.boundingBox.getCenter(new THREE.Vector3());
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', src.attributes.position.clone()); if (src.index) geo.setIndex(src.index);
  const pos = geo.attributes.position, seed = inkRand() * 100, L = STYLE.lines;
  const fit = (v, cc, ss, tt) => cc + (v - cc) * (ss > 1e-3 ? (ss + 2 * tt) / ss : 1);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = noise1(seed + x * 2.1 + y * 1.7 + z * 2.6);
    const tt = n < -1 + (1 - L.gaps) * 0.9 ? 0 : t * Math.max(0.15, 1 + L.pressure * 1.3 * n);
    pos.setXYZ(i, fit(x, c.x, s.x, tt), fit(y, c.y, s.y, tt), fit(z, c.z, s.z, tt));
  }
  mesh.add(new THREE.Mesh(geo, HULL)); return mesh;
}
// materiali: [destra, sinistra, sopra, sotto, fronte, retro]
function pbox(parent, w, h, d, x, y, z, P = {}) {
  const ppu = P.ppu || 48;
  const mk = (p, fw, fh, pp) => typeof p === 'function' ? face(fw, fh, p, pp) : solid(p, fw, fh);
  const front = mk(P.front ?? STYLE.cobalt, w, h, ppu);
  const side = P.side === 'front' ? front : mk(P.side ?? STYLE.cobaltMid, d, h, P.ppuSide || ppu * 0.75);
  const top = mk(P.top ?? STYLE.cobaltDark, w, d, 20);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, flat(INK), front, flat(INK)]);
  m.position.set(x, y, z); parent.add(m); return m;
}
function pcyl(parent, rt, rb, h, seg, x, y, z, paint, o = {}) {
  const circ = Math.PI * 2 * Math.max(rt, rb);
  const side = face(circ, h, (g, w, hh) => {
    paint(g, w, hh);
    if (o.shade !== false) { D.fill(g, INK, w * 0.22, 0, w * 0.26, hh); D.fill(g, STYLE.navy, w * 0.15, 0, w * 0.07, hh); D.line(g, w * 0.15, 0, w * 0.15, hh, LW); }
    D.fill(g, INK, 0, 0, w, LW * 2); D.fill(g, INK, 0, hh - LW * 2, w, LW * 2);
  }, o.ppu || 40, 0);
  const cap = flat(o.cap || STYLE.cobaltDark);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), [side, cap, cap]);
  m.position.set(x, y, z); parent.add(m); if (o.hull !== false) hull(m, o.t || 0.05); return m;
}
function pmesh(parent, geo, c, x, y, z, t = 0.05) { const m = new THREE.Mesh(geo, flat(c)); m.position.set(x, y, z); parent.add(m); if (t) hull(m, t); return m; }
function cutout(parent, w, h, paint, x, y, z, ppu = 64) {
  const m = face(w, h, paint, ppu, 0); m.transparent = false; m.alphaTest = 0.5; m.side = THREE.DoubleSide;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); parent.add(o); return o;
}

/* ===== istanze (alberi) ===== */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
function instanced(geo, material, items) {
  if (!items.length) return null;
  const im = new THREE.InstancedMesh(geo, material, items.length);
  items.forEach((it, i) => {
    if (it.q) _q.copy(it.q); else _q.setFromEuler(_e.set(...(it.r || [0, 0, 0])));
    _m.compose(_v.set(...it.p), _q, _s.set(...it.s)); im.setMatrixAt(i, _m);
    if (it.c) im.setColorAt(i, _c.set(cityColor(it.c)));
  });
  im.frustumCulled = false; scene.add(im); return im;
}

/* =====================================================================
   PALAZZI GENERICI: facciate disegnate a mano dal codice
   ===================================================================== */
function paintSide(base) {
  return (g, d, h) => {
    D.fill(g, base, 0, 0, d, h);
    const fh = 2.3, floors = Math.floor(h / fh);
    if (d > 2.6 && rand() < 0.6) for (let f = 1; f < floors; f++) { const fb = h - f * fh; if (fb - 1.5 < 0.7) break; if (rand() < 0.7) D.win(g, d / 2 - 0.3, fb - 1.5, 0.6, 1.1, rand() < 0.25); }
    if (rand() < 0.5) D.pipe(g, R(0.3, d - 0.5), 0.5, h);
    if (rand() < 0.35 && h > 5) D.ac(g, R(0.3, d - 1.2), h - R(2.6, 4), 0.8, 0.5);
    D.fill(g, INK, 0, 0, d, 0.45);
    D.marks(g, d, h, Math.round(d * h * 0.1));
  };
}
const paintRoof = (g, w, d) => { D.fill(g, STYLE.cobaltDark, 0, 0, w, d); for (let i = 0; i < 3; i++) D.rect(g, R(0.3, w - 1.2), R(0.3, d - 1), R(0.5, 0.9), R(0.4, 0.7), STYLE.navy, LW); };
/* ===== strada, marciapiede, pozzanghere ===== */
function tiled(w, h, paint, ppu, rx, ry) { const m = face(w, h, paint, ppu, 0); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(rx, ry); return m; }
const groundMat = tiled(10, 10, (g, w, h) => {
  D.fill(g, STYLE.asphalt, 0, 0, w, h);
  for (let i = 0; i < 14; i++) { const x = R(0.5, 9.5), y = R(0.5, 9.5); D.poly(g, [[x, y], [x + R(0.1, 0.4), y + R(-0.1, 0.1)], [x + R(0.05, 0.3), y + R(0.1, 0.3)]], pick([STYLE.asphaltMark, INK]), 0); }
  for (let i = 0; i < 3; i++) { g.strokeStyle = INK; g.lineWidth = LW * 0.8; g.beginPath(); let x = R(1, 9), y = R(1, 9); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x = Math.min(9.5, Math.max(0.5, x + R(-0.6, 0.6))); y = Math.min(9.5, Math.max(0.5, y + R(-0.4, 0.4))); g.lineTo(x, y); } g.stroke(); }
}, 28, 90, 42);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 420), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.set(100, 0, -150); scene.add(ground);
const pathLen = LEVEL.end + 80;
const walk = new THREE.Mesh(new THREE.PlaneGeometry(pathLen, 2.9), tiled(16, 2.9, (g, w, h) => {
  D.fill(g, STYLE.sidewalk, 0, 0, w, h);
  for (let x = 0.03; x < w; x += 1.33) D.line(g, x, 0.15, x, h - 0.15, LW * 0.8);
  D.line(g, 0, h / 2, w, h / 2, LW * 0.8);
  D.line(g, 0, 0.1, w, 0.1, LW * 2.6); D.line(g, 0, h - 0.1, w, h - 0.1, LW * 2.6);
  D.marks(g, w, h, 4); if (rand() < 0.8) D.line(g, R(0.3, 1), R(0.2, 1), R(1.5, 2.4), R(0.4, 1.2), LW * 0.6);
  for (let i = 0; i < 5; i++) { const x = inkRand() * (w - 2) + 1, y = 0.3 + inkRand() * (h - 0.6); D.line(g, x, y, x + 0.4 + inkRand() * 0.8, y + (inkRand() - 0.5) * 0.5, LW * 0.6); }
}, 48, pathLen / 16, 1));
walk.rotation.x = -Math.PI / 2; walk.position.set(LEVEL.end / 2, 0.01, 0); scene.add(walk);
const strip = (w, c, z, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(pathLen, w), flat(c)); m.rotation.x = -Math.PI / 2; m.position.set(LEVEL.end / 2, y, z); scene.add(m); };
const railMat = tiled(16, 1.5, (g, w, h) => { D.line(g, -0.2, 0.2, w + 0.2, 0.2, LW * 1.8); D.line(g, -0.2, 1.3, w + 0.2, 1.3, LW * 1.8); }, 48, pathLen / 16, 1); railMat.alphaTest = 0.3;
const rails = new THREE.Mesh(new THREE.PlaneGeometry(pathLen, 1.5), railMat); rails.rotation.x = -Math.PI / 2; rails.position.set(LEVEL.end / 2, 0.016, -2.75); if (CITY.tram) scene.add(rails);
const puddleMat = face(3, 1.4, (g, w, h) => { D.shape(g, STYLE.navy, LW, () => g.ellipse(w / 2, h / 2, w / 2 - 0.08, h / 2 - 0.08, 0, 0, Math.PI * 2)); D.line(g, 0.7, h * 0.45, 1.6, h * 0.45, LW * 0.9, Y); D.line(g, 1.2, h * 0.62, 2.1, h * 0.62, LW * 0.7, STYLE.cobaltLight); }, 48, 0);
puddleMat.alphaTest = 0.5;
for (let i = 0; i < 12; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.4), puddleMat); p.rotation.x = -Math.PI / 2; p.scale.setScalar(R(0.5, 1)); p.position.set(R(0, LEVEL.end), 0.012, R(-1.9, -3.5)); scene.add(p); }

/* ===== quartiere: cortina di palazzi milanesi lungo la via + seconda fila + skyline lontano ===== */
const isCrossing = (x, m = 3.6) => LEVEL.crossings.some(c => Math.abs(x - c.x) < m);
const isMonument = (x, half = 0, back = false) => LEVEL.places.some(p => Math.abs(x - p.x) < (back && p.clearBack !== undefined ? p.clearBack : p.clear) + half);
const isSpecial = (x, half = 0) => LEVEL.events.some(e => e.id !== 'zaino' && Math.abs(x - e.x) < 3.2 + half);
const nearEvent = x => LEVEL.events.some(e => Math.abs(x - e.x) < 3) || Math.abs(x - LEVEL.end) < 4;
const PAL = [STYLE.cobalt, STYLE.cobaltLight, '#3f7d62', STYLE.cobaltMid, '#4a8a6c'];
// facciata di palazzo milanese: zoccolo, marcapiano, portone ad arco, persiane, balconi con ringhiera, cornicione
function paintPalazzo(base, wide) {
  return (g, w, h) => {
    const SD = STYLE.cobaltDark, SL = STYLE.cobaltLight;
    D.fill(g, base, 0, 0, w, h);
    D.rect(g, 0, h - 1.1, w, 1.1, SD, LW);
    for (let x = R(0.4, 1); x < w; x += R(0.9, 1.4)) D.line(g, x, h - 1.1, x, h, LW * 0.5);
    D.line(g, 0, h - 0.55, w, h - 0.55, LW * 0.45);
    D.rect(g, -0.1, h - 2.62, w + 0.2, 0.16, SL, LW * 0.8);
    const dw = Math.min(1.25, w * 0.26), side = rand() < 0.5 ? -1 : 1;
    if (w > 4.6 && rand() < 0.6) { const sw = Math.min(1.9, w / 2 - dw / 2 - 0.6); D.shop(g, side > 0 ? w / 2 + dw / 2 + 0.35 : w / 2 - dw / 2 - 0.35 - sw, h - 0.3, sw, 1.3); }
    else D.spill(g, w / 2 + side * (dw / 2 + 0.75), h - 2.3, h, 1.5);
    D.arch(g, w / 2, h, dw + 0.36, 2.35, SL, LW);
    D.arch(g, w / 2, h, dw, 2.1, rand() < 0.3 ? Y : SD, LW);
    D.line(g, w / 2, h - 2.1 + dw / 2, w / 2, h, LW * 0.6);
    for (let y = h - 1.6; y < h - 0.2; y += 0.35) for (const s of [-1, 1]) D.circle(g, w / 2 + s * dw * 0.25, y, 0.025, INK, 0);
    const cols = Math.max(2, Math.floor(w / 1.45)), x0 = w / 2 - (cols - 1) * 1.35 / 2;
    for (let fl = 0; ; fl++) {
      const cy = h - (3.25 + fl * 1.82); if (cy - 0.62 < 0.55) break;
      for (let c = 0; c < cols; c++) {
        const fx = x0 + c * 1.35;
        D.rect(g, fx - 0.4, cy - 0.62, 0.8, 1.24, SL, LW * 0.7);
        if (rand() < 0.22) {
          D.rect(g, fx - 0.3, cy - 0.55, 0.6, 1.1, SD, LW * 0.8); D.line(g, fx, cy - 0.55, fx, cy + 0.55, LW * 0.6);
          for (let y = cy - 0.45; y < cy + 0.5; y += 0.11) D.line(g, fx - 0.3, y, fx + 0.3, y, LW * 0.35);
        } else {
          D.win(g, fx - 0.27, cy - 0.52, 0.54, 1.04, rand() < 0.32, { cross: true, sill: false });
          for (const s2 of [-1, 1]) { const sx = fx + s2 * 0.42 - 0.1; D.rect(g, sx, cy - 0.5, 0.2, 1.0, SD, LW * 0.7); for (let y = cy - 0.42; y < cy + 0.48; y += 0.12) D.line(g, sx, y, sx + 0.2, y, LW * 0.3); }
        }
      }
      if (fl === 0 || (fl === 1 && wide)) {
        const bw = w * 0.76, bx = (w - bw) / 2, by = cy + 0.62;
        D.poly(g, [[bx, by + 0.1], [bx + bw, by + 0.1], [bx + bw + 0.3, by + 0.5], [bx + 0.3, by + 0.5]], INK, 0);
        D.rect(g, bx - 0.05, by - 0.02, bw + 0.1, 0.14, SL, LW * 0.8);
        D.line(g, bx, by - 0.45, bx + bw, by - 0.45, LW * 0.8);
        for (let x = bx + 0.06; x < bx + bw; x += 0.13) D.line(g, x, by - 0.45, x, by - 0.02, LW * 0.35);
        for (let x = bx + 0.3; x < bx + bw; x += 0.65) D.circle(g, x, by - 0.24, 0.07, null, LW * 0.35);
      }
    }
    D.fill(g, INK, 0, 0, w, 0.14);
    for (let x = 0.2; x < w; x += 0.45) D.rect(g, x, 0.14, 0.12, 0.16, SL, LW * 0.5);
    if (rand() < 0.5) D.pipe(g, rand() < 0.5 ? 0.12 : w - 0.28, 0.3, h - 1.1);
    D.marks(g, w, h, Math.round(w * h * 0.1));
  };
}
function palazzo(cx, zc, w, h, d, k, ppu = 44) {
  pbox(scene, w, h, d, cx, h / 2, zc, { front: paintPalazzo(PAL[k % PAL.length], w > 4.4), side: paintSide(STYLE.cobaltMid), top: paintRoof, ppu });
  pbox(scene, w + 0.32, 0.26, d + 0.32, cx, h + 0.13, zc, { front: (g, ww, hh) => { D.fill(g, STYLE.cobaltLight, 0, 0, ww, hh); D.line(g, 0, hh * 0.55, ww, hh * 0.55, LW * 0.5); }, side: STYLE.cobaltLight, top: STYLE.cobaltDark, ppu: 40 });
  const rs = new THREE.Shape(); rs.moveTo(-d / 2 - 0.18, 0); rs.lineTo(d / 2 + 0.18, 0); rs.lineTo(0, 1.15); rs.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: w + 0.24, bevelEnabled: false }), [flat(STYLE.cobaltDark), flat(INK)]);
  roof.rotation.y = Math.PI / 2; roof.position.set(cx - (w + 0.24) / 2, h + 0.26, zc); scene.add(roof); hull(roof, 0.05);
  if (rand() < 0.35) pbox(scene, 0.42, 1.1, 0.42, cx + R(-w / 3, w / 3), h + 0.85, zc - R(0, d / 4), { front: (g, ww, hh) => { D.fill(g, STYLE.cobaltMid, 0, 0, ww, hh); D.fill(g, INK, 0, 0, ww, 0.12); }, side: STYLE.cobaltMid, top: INK, ppu: 40 });
}
/* ===== Milano contemporanea: facciate in vetro, frangisole, logge verdi, tetti con fotovoltaico ===== */
// facciata continua: montanti fini, fasce marcapiano chiare, qualche pannello acceso, negozio a doppia altezza
function paintCurtain(base, fins) {
  return (g, w, h) => {
    D.fill(g, STYLE.glass, 0, 0, w, h);
    const fh = 2.2, gf = 3.2, mod = w / Math.max(2, Math.round(w / 1.25));
    for (let y = h - gf; y > 0.4; y -= fh) {
      for (let x = 0; x < w - 0.01; x += mod) {
        if (rand() < 0.2) D.fill(g, Y, x, y - fh + 0.28, mod, fh - 0.28);
        else if (rand() < 0.35) D.fill(g, STYLE.cobaltDark, x, y - fh + 0.28, mod, fh - 0.28);
        D.line(g, x + mod * 0.25, y - fh + 0.6, x + mod * 0.05, y - fh + 1.2, LW * 0.4, STYLE.glassLine);
        D.line(g, x, y - fh, x, y, LW * 0.55);
      }
      D.rect(g, 0, y - 0.3, w, 0.3, base, LW * 0.6); // fascia del solaio
    }
    if (fins) for (let x = 0.12; x < w; x += 0.55) D.rect(g, x, 0.3, 0.12, h - gf - 0.3, STYLE.cobaltLight, LW * 0.45);
    // piano terra vetrato, insegna, porta girevole
    D.rect(g, 0, h - gf, w, gf, STYLE.cobaltDark, LW);
    D.rect(g, 0.25, h - gf + 0.35, w - 0.5, gf - 0.35, Y, LW);
    for (let x = 0.25; x < w - 0.3; x += 1.6) D.line(g, x, h - gf + 0.35, x, h, LW * 0.6);
    D.rect(g, w / 2 - 0.55, h - 2.2, 1.1, 2.2, STYLE.glass, LW); D.line(g, w / 2, h - 2.2, w / 2, h, LW * 0.6);
    if (rand() < 0.6) { const iw = Math.min(2.6, w * 0.45); D.rect(g, 0.5, h - gf + 0.05, iw, 0.26, INK, 0); D.letters(g, 0.62, h - gf + 0.1, iw - 0.3, 0.14); }
    D.fill(g, INK, 0, 0, w, 0.18);
  };
}
// telaio in cemento chiaro con logge profonde e fioriere (alla Bosco Verticale, in piccolo)
function paintLoggia(base) {
  return (g, w, h) => {
    D.fill(g, base, 0, 0, w, h);
    const fh = 2.3, gf = 3, cols = Math.max(2, Math.round(w / 2.1)), cw = w / cols;
    for (let y = h - gf; y - fh > 0.3; y -= fh) for (let c = 0; c < cols; c++) {
      const x = c * cw;
      D.rect(g, x + 0.18, y - fh + 0.25, cw - 0.36, fh - 0.55, STYLE.navy, LW * 0.8);       // loggia in ombra
      D.rect(g, x + 0.45, y - fh + 0.45, cw - 0.9, fh - 1.0, rand() < 0.25 ? Y : STYLE.glass, LW * 0.5);
      D.rect(g, x + 0.1, y - 0.5, cw - 0.2, 0.32, STYLE.cobaltLight, LW * 0.7);              // fioriera
      for (let k = 0; k < 3; k++) if (rand() < 0.75) D.blob(g, x + 0.4 + k * (cw - 0.8) / 2, y - 0.6, R(0.16, 0.28), pick(STYLE.plants));
    }
    D.rect(g, 0, h - gf, w, gf, STYLE.cobaltDark, LW);
    for (let x = 0.3; x < w - 1; x += 2.2) D.rect(g, x, h - gf + 0.4, 1.8, gf - 0.4, Y, LW * 0.8);
    D.fill(g, INK, 0, 0, w, 0.16);
  };
}
function paintModernSide(base) {
  return (g, d, h) => {
    D.fill(g, base, 0, 0, d, h);
    for (let y = h - 3.2; y > 1; y -= 2.2) { D.rect(g, 0.4, y - 1.6, d - 0.8, 0.9, STYLE.glass, LW * 0.5); D.line(g, 0, y - 0.3, d, y - 0.3, LW * 0.4); }
    D.fill(g, INK, 0, 0, d, 0.18);
  };
}
const paintGreenRoof = (g, w, d) => { D.fill(g, STYLE.cobaltMid, 0, 0, w, d); for (let i = 0; i < w * d * 0.5; i++) D.blob(g, R(0.3, w - 0.3), R(0.3, d - 0.3), R(0.15, 0.32), pick(STYLE.plants)); };
const solarMat = () => face(2, 1.2, (g, w, h) => { D.fill(g, STYLE.navy, 0, 0, w, h); for (let x = 0.25; x < w; x += 0.25) D.line(g, x, 0, x, h, LW * 0.4, STYLE.glassLine); D.line(g, 0, h / 2, w, h / 2, LW * 0.4, STYLE.glassLine); }, 40, 1);
const SOLAR = solarMat();
// copertura: bordo sottile, poi tetto verde o fotovoltaico o un piano arretrato
function roofTop(cx, zc, w, h, d) {
  pbox(scene, w + 0.12, 0.35, d + 0.12, cx, h + 0.175, zc, { front: INK, side: INK, top: STYLE.cobaltMid, ppu: 20 });
  const r = rand();
  if (r < 0.35) pbox(scene, w - 0.6, 0.3, d - 0.6, cx, h + 0.4, zc, { front: STYLE.cobaltMid, side: STYLE.cobaltMid, top: paintGreenRoof, ppu: 24 });
  else if (r < 0.7) for (let x = cx - w / 2 + 1.2; x < cx + w / 2 - 0.9; x += 2.2) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.2), SOLAR); p.rotation.x = -Math.PI / 2 + 0.45; p.position.set(x, h + 0.75, zc); scene.add(p); }
  else { const sw = w * R(0.5, 0.7), sh = R(1.8, 2.6); pbox(scene, sw, sh, d * 0.7, cx + R(-0.5, 0.5), h + 0.35 + sh / 2, zc - d * 0.1, { front: paintCurtain(STYLE.cobaltLight, false), side: paintModernSide(STYLE.cobaltLight), ppu: 30 }); }
}
function modern(cx, zc, w, h, d, ppu = 44) {
  const k = rand();
  const base = pick([STYLE.cobaltLight, STYLE.cream, STYLE.cobalt]);
  const front = k < 0.45 ? paintCurtain(base, rand() < 0.5) : paintLoggia(base);
  pbox(scene, w, h, d, cx, h / 2, zc, { front, side: paintModernSide(base === STYLE.cream ? STYLE.cobaltLight : base), top: STYLE.cobaltDark, ppu });
  roofTop(cx, zc, w, h, d);
}
// Reykjavík: case in lamiera ondulata, cornici bianche, tetto a falde (a volte corallo)
function islandHouse(cx, zc, w, h, d) {
  const base = pick([STYLE.cobaltLight, STYLE.cream, STYLE.cobalt, STYLE.yellow]);
  const tin = (g, W, H) => {
    D.fill(g, base, 0, 0, W, H);
    for (let x = 0.08; x < W; x += 0.16) D.line(g, x, 0, x, H, LW * 0.3, STYLE.cobaltMid);
    const cols = Math.max(1, Math.floor(W / 1.6)), cw = W / cols;
    for (let y = H - 1.0; y - 1.2 > 0.4; y -= 2.4) for (let c = 0; c < cols; c++) { const x = c * cw + cw / 2 - 0.4; D.rect(g, x - 0.08, y - 1.28, 0.96, 1.36, STYLE.cream, LW * 0.7); D.win(g, x, y - 1.2, 0.8, 1.2, rand() < 0.3, { cross: true, sill: false }); }
    D.rect(g, W / 2 - 0.5, H - 2.1, 1.0, 2.1, STYLE.cobaltDark, LW); D.rect(g, W / 2 - 0.7, H - 0.18, 1.4, 0.18, INK, 0);
  };
  pbox(scene, w, h, d, cx, h / 2, zc, { front: tin, side: tin, top: STYLE.cobaltDark, ppu: 40 });
  const rs = new THREE.Shape(); rs.moveTo(-d / 2 - 0.25, 0); rs.lineTo(d / 2 + 0.25, 0); rs.lineTo(0, R(1.4, 2.2)); rs.closePath();
  const roofC = rand() < 0.3 ? '#e8604b' : pick([STYLE.cobaltDark, STYLE.navy, STYLE.cobaltMid]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: w + 0.3, bevelEnabled: false }), [flat(STYLE.cream), flat(roofC)]);
  roof.rotation.y = Math.PI / 2; roof.position.set(cx - (w + 0.3) / 2, h, zc); scene.add(roof); hull(roof, 0.05);
  if (rand() < 0.5) pmesh(scene, new THREE.BoxGeometry(0.35, 0.9, 0.35), STYLE.cream, cx + R(-w / 3, w / 3), h + 1.1, zc, 0.03);
}
// Nuova Delhi: palazzine in cemento con balconi, condizionatori, insegne, serbatoi neri sul tetto
function delhiBlock(cx, zc, w, h, d, ppu = 40) {
  const base = pick([STYLE.cream, STYLE.cobaltLight, STYLE.yellow, STYLE.cobaltLight]);
  const facade = (g, W, H) => {
    D.fill(g, base, 0, 0, W, H);
    const fh = 2.6, cols = Math.max(2, Math.round(W / 2));
    for (let y = H - 3.2; y - fh > 0.3; y -= fh) {
      for (let c = 0; c < cols; c++) { const x = c * W / cols + 0.3; D.win(g, x, y - fh + 0.5, W / cols - 0.6, 1.3, rand() < 0.25, { cross: rand() < 0.5, sill: false }); if (rand() < 0.3) D.ac(g, x + 0.1, y - fh + 1.85, 0.7, 0.45); }
      if (rand() < 0.7) { D.rect(g, 0.1, y - 0.55, W - 0.2, 0.18, STYLE.cobaltDark, LW * 0.6); for (let x = 0.2; x < W - 0.2; x += 0.16) D.line(g, x, y - 1.2, x, y - 0.55, LW * 0.35); D.line(g, 0.1, y - 1.2, W - 0.1, y - 1.2, LW * 0.8); }
      if (rand() < 0.25) for (let x = R(0.5, 2); x < W - 0.5; x += R(0.3, 0.6)) D.rect(g, x, y - 1.15, R(0.15, 0.3), R(0.3, 0.5), pick([STYLE.yellow, STYLE.cobaltLight, STYLE.cream]), LW * 0.3);   // panni stesi
    }
    // negozi con la saracinesca alzata e l'insegna
    const sw = (W - 0.4) / Math.max(1, Math.round(W / 3));
    for (let x = 0.2; x < W - 0.3; x += sw) { D.rect(g, x + 0.08, H - 2.6, sw - 0.16, 0.55, pick([STYLE.cobaltDark, INK, STYLE.cobalt]), LW * 0.6); D.letters(g, x + 0.25, H - 2.45, sw - 0.5, 0.22); D.rect(g, x + 0.15, H - 2.0, sw - 0.3, 2.0, rand() < 0.5 ? Y : STYLE.glass, LW * 0.7); }
    D.fill(g, INK, 0, 0, W, 0.2);
  };
  pbox(scene, w, h, d, cx, h / 2, zc, { front: facade, side: paintSide(STYLE.cobaltLight), top: STYLE.cobaltDark, ppu });
  pbox(scene, w + 0.1, 0.9, d + 0.1, cx, h + 0.45, zc, { front: (g, W, H) => { D.fill(g, base, 0, 0, W, H); for (let x = 0.3; x < W; x += 0.5) D.rect(g, x, 0.2, 0.25, 0.5, STYLE.navy, LW * 0.4); }, side: base, top: STYLE.cobaltDark, ppu: 30 });
  for (let i = 0, n = 1 + Math.floor(rand() * 2); i < n; i++) pcyl(scene, 0.55, 0.55, 1.0, 12, cx + R(-w / 3, w / 3), h + 1.4, zc - R(0, d / 3), (g, W, H) => { D.fill(g, INK, 0, 0, W, H); D.line(g, 0, 0.3, W, 0.3, LW * 0.5, STYLE.cobaltMid); D.line(g, 0, 0.7, W, 0.7, LW * 0.5, STYLE.cobaltMid); }, { ppu: 24 });
}
const ROW = {
  milano: { front: (cx, zc, w, d) => rand() < 0.28 ? palazzo(cx, zc, w, R(6.8, 8.6), d, bk++) : modern(cx, zc, w, R(8.5, 13), d), back: (cx, w) => modern(cx, -13.5, w, R(12, 22), 5, 26) },
  reykjavik: { front: (cx, zc, w, d) => rand() < 0.3 ? modern(cx, zc, w, R(7, 10), d) : islandHouse(cx, zc, w, R(4.8, 7.2), d), back: (cx, w) => rand() < 0.4 ? modern(cx, -13.5, w, R(8, 13), 5, 26) : islandHouse(cx, -13.5, w, R(6, 9), 5) },
  delhi: { front: (cx, zc, w, d) => rand() < 0.22 ? modern(cx, zc, w, R(9, 13), d) : delhiBlock(cx, zc, w, R(7, 11), d), back: (cx, w) => rand() < 0.35 ? modern(cx, -13.5, w, R(12, 20), 5, 26) : delhiBlock(cx, -13.5, w, R(9, 15), 5, 26) },
}[CITY_ID];
// prima fila lungo la via
let rowX = -16, bk = 0;
while (rowX < LEVEL.end + 28) {
  const w = R(5, 7.5), cx = rowX + w / 2;
  if (!isCrossing(cx, 2.9 + w / 2) && !isMonument(cx, w / 2) && !isSpecial(cx, w / 2)) { const d = R(3.8, 4.6); ROW.front(cx, -3.9 - d / 2, w, d); rowX += w + R(0.06, 0.9); }
  else rowX += 1;
}
// massa di città in sagoma (stile Limbo): un blocco basso in un solo colore scuro, la nebbia lo
// schiarisce con la distanza. Serve solo da tessuto urbano tra un monumento e l'altro.
// Sagome lontane "fotografiche" (non passano dalla stampa a tre inchiostri): blu profondo pieno,
// griglia di finestre appena più chiara, foschia che sale dal basso e bordi sfocati se lontane.
const SIL = '#16222e';
function silTexture(w, h, paint, { ppu = 8, windows = true, blur = 0, seed = 1 } = {}) {
  const W = Math.max(8, Math.round(w * ppu)), H = Math.max(8, Math.round(h * ppu));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.save(); g.scale(ppu, ppu); paint(g, w, h); g.restore();
  g.globalCompositeOperation = 'source-in'; g.fillStyle = SIL; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-atop';
  if (windows) {
    const r = mulberry32(seed * 7717), fw = 0.55 * ppu, fh = 0.75 * ppu;
    for (let y = 1.2 * ppu; y < H - 1.5 * ppu; y += 1.5 * ppu) for (let x = 0.6 * ppu; x < W - fw; x += 1.25 * ppu) {
      const v = r(); g.fillStyle = `rgba(165,181,194,${v < 0.04 ? 0.42 : 0.08 + v * 0.08})`; g.fillRect(x, y, fw, fh);
    }
  }
  // la foschia del suolo schiarisce la base delle sagome
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(165,181,194,0)'); gr.addColorStop(0.65, 'rgba(165,181,194,0.08)'); gr.addColorStop(1, 'rgba(165,181,194,0.42)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  let out = cv;
  if (blur) { out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d'); o.filter = `blur(${blur}px)`; o.drawImage(cv, 0, 0); }
  const t = new THREE.CanvasTexture(out); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  return t;
}
function silPlane(w, h, paint, x, z, opts) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: silTexture(w, h, paint, opts), transparent: true, alphaTest: 0.02, depthWrite: false }));
  m.position.set(x, h / 2, z); m.renderOrder = -1; scene.add(m); return m;
}
// facciate a finestre per il tessuto di città (poche varianti, riusate)
const SIL_FACES = [1, 2, 3].map((k) => new THREE.MeshBasicMaterial({ map: silTexture(8, 20, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }, { seed: k }) }));
const SIL_SIDE = new THREE.MeshBasicMaterial({ color: SIL });
function silBlock(cx, z, w, h, d) {
  const face = SIL_FACES[Math.floor(rand() * SIL_FACES.length)].clone();
  face.map = face.map.clone(); face.map.needsUpdate = true; face.map.repeat.set(w / 8, h / 20); face.map.wrapS = face.map.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [SIL_SIDE, SIL_SIDE, SIL_SIDE, SIL_SIDE, face, SIL_SIDE]);
  m.position.set(cx, h / 2, z); scene.add(m);
}
// skyline lontano: sagome di edifici REALI di ogni città, disegnate di profilo e messe in fila
// dietro la via, nello smog. Misure in metri, già ridotte (circa 1/3 del vero).
const SKY = {
  milano: [
    // Torre Velasca: fusto e "fungo" più largo in cima, con i puntoni
    ['Torre Velasca', 12, 38, (g, W, H) => { const s = 7, t = 12.5; D.poly(g, [[W / 2 - s / 2, H], [W / 2 - s / 2, H - 25], [W / 2 - t / 2, H - 27], [W / 2 - t / 2, H - 37], [W / 2 + t / 2, H - 37], [W / 2 + t / 2, H - 27], [W / 2 + s / 2, H - 25], [W / 2 + s / 2, H]], INK, 0); D.fill(g, INK, W / 2 - 1, H - 38, 2, 1.2); }],
    // Pirellone: lastra sottile a lente
    ['Pirellone', 22, 43, (g, W, H) => { D.poly(g, [[W / 2 - 10, H], [W / 2 - 10.5, H - 42], [W / 2 - 8, H - 43], [W / 2 + 8, H - 43], [W / 2 + 10.5, H - 42], [W / 2 + 10, H]], INK, 0); }],
    // Torre Unicredit: vetro curvo che sale a spirale fino alla guglia
    ['Torre Unicredit', 16, 78, (g, W, H) => { D.poly(g, [[W / 2 - 7, H], [W / 2 - 7, H - 30], [W / 2 - 4, H - 46], [W / 2 - 0.8, H - 52], [W / 2 - 0.3, H - 78], [W / 2 + 0.3, H - 78], [W / 2 + 0.8, H - 52], [W / 2 + 6, H - 40], [W / 2 + 7, H]], INK, 0); }],
    // Bosco Verticale: due torri col bordo frastagliato dagli alberi sui balconi
    ['Bosco Verticale', 26, 38, (g, W, H) => { const tower = (x0, w, h) => { const pts = [[x0, H]]; for (let y = 0; y < h; y += 1.4) { pts.push([x0 - 0.8 - (y % 2.8 ? 0.6 : 0), H - y], [x0 - 0.2, H - y - 0.7]); } pts.push([x0, H - h], [x0 + w, H - h]); for (let y = h; y > 0; y -= 1.4) pts.push([x0 + w + 0.2, H - y + 0.7], [x0 + w + 0.8 + (y % 2.8 ? 0.6 : 0), H - y]); pts.push([x0 + w, H]); D.poly(g, pts, INK, 0); }; tower(2, 9, 37); tower(15, 8, 26); }],
    // Palazzo Lombardia: torre a vele con le ali basse attorno
    ['Palazzo Lombardia', 34, 54, (g, W, H) => { D.poly(g, [[0, H], [0, H - 10], [10, H - 12], [12, H - 50], [17, H - 54], [22, H - 50], [24, H - 12], [W, H - 10], [W, H]], INK, 0); }],
  ],
  delhi: [
    // Jama Masjid: tre cupole a cipolla e due minareti
    ['Jama Masjid', 40, 30, (g, W, H) => { D.fill(g, INK, 4, H - 10, W - 8, 10); const dome = (cx, r, y) => D.shape(g, INK, 0, () => { g.moveTo(cx - r, y); g.quadraticCurveTo(cx - r * 1.1, y - r * 1.4, cx, y - r * 2); g.quadraticCurveTo(cx + r * 1.1, y - r * 1.4, cx + r, y); g.closePath(); }); dome(W / 2, 5, H - 10); dome(W / 2 - 10, 3.5, H - 10); dome(W / 2 + 10, 3.5, H - 10); D.fill(g, INK, W / 2 - 0.2, H - 23, 0.4, 3); for (const x of [2, W - 4]) { D.fill(g, INK, x, H - 27, 2, 27); D.poly(g, [[x - 0.6, H - 27], [x + 1, H - 30], [x + 2.6, H - 27]], INK, 0); } }],
    // Tomba di Humayun: basamento ad archi, grande cupola, chhatri ai lati
    ['Tomba di Humayun', 40, 26, (g, W, H) => { D.fill(g, INK, 0, H - 6, W, 6); D.fill(g, INK, 8, H - 14, W - 16, 8); D.shape(g, INK, 0, () => { g.moveTo(W / 2 - 7, H - 14); g.quadraticCurveTo(W / 2 - 8, H - 24, W / 2, H - 25); g.quadraticCurveTo(W / 2 + 8, H - 24, W / 2 + 7, H - 14); g.closePath(); }); D.fill(g, INK, W / 2 - 0.2, H - 26.5, 0.4, 1.8); for (const x of [10, W - 13]) { D.fill(g, INK, x, H - 16, 3, 2); D.shape(g, INK, 0, () => g.arc(x + 1.5, H - 16, 1.6, Math.PI, 0)); } }],
    // Pitampura TV Tower: fusto altissimo con la piattaforma in cima
    ['Pitampura TV Tower', 12, 80, (g, W, H) => { D.poly(g, [[W / 2 - 3, H], [W / 2 - 1.2, H - 58], [W / 2 + 1.2, H - 58], [W / 2 + 3, H]], INK, 0); D.poly(g, [[W / 2 - 5.5, H - 58], [W / 2 - 4.5, H - 64], [W / 2 + 4.5, H - 64], [W / 2 + 5.5, H - 58]], INK, 0); D.fill(g, INK, W / 2 - 0.3, H - 80, 0.6, 16); }],
    // Rashtrapati Bhavan: palazzo lungo e basso con la cupola al centro
    ['Rashtrapati Bhavan', 60, 22, (g, W, H) => { D.fill(g, INK, 0, H - 8, W, 8); D.fill(g, INK, W / 2 - 12, H - 11, 24, 3); D.fill(g, INK, W / 2 - 6, H - 14, 12, 3); D.shape(g, INK, 0, () => g.ellipse(W / 2, H - 14, 6, 7, 0, Math.PI, 0)); D.fill(g, INK, W / 2 - 0.3, H - 22, 0.6, 2); }],
    // Civic Centre: la torre più alta della città
    ['Civic Centre', 18, 36, (g, W, H) => { D.poly(g, [[2, H], [2, H - 30], [W / 2, H - 34], [W - 2, H - 30], [W - 2, H]], INK, 0); D.fill(g, INK, W / 2 - 0.3, H - 36, 0.6, 3); }],
  ],
  reykjavik: [
    // Höfðatorg: la torre più alta, lastra sottile
    ['Höfðatorg', 10, 26, (g, W, H) => { D.poly(g, [[1, H], [1, H - 25], [W - 1, H - 26], [W - 1, H]], INK, 0); }],
    // Landakotskirkja: chiesa con la torre a tetto piatto
    ['Landakotskirkja', 22, 18, (g, W, H) => { D.poly(g, [[0, H], [0, H - 7], [6, H - 11], [12, H - 7], [12, H]], INK, 0); D.fill(g, INK, 12, H - 17, 6, 17); D.fill(g, INK, 11.5, H - 18, 7, 1); }],
    // Smáratorg: torre per uffici a Kópavogur
    ['Smáratorg', 12, 28, (g, W, H) => { D.poly(g, [[1, H], [1, H - 26], [W / 2, H - 28], [W - 1, H - 26], [W - 1, H]], INK, 0); }],
    // Ráðhús (municipio): due corpi bassi sul lago
    ['Ráðhús', 34, 9, (g, W, H) => { D.fill(g, INK, 0, H - 7, 15, 7); D.fill(g, INK, 18, H - 8, 16, 8); D.poly(g, [[18, H - 8], [26, H - 9], [34, H - 8]], INK, 0); }],
  ],
}[CITY_ID] ?? [];
(function farSkyline() {
  // due passate a profondità diverse: le stesse sagome, più lontane e più sbiadite la seconda volta
  const span = LEVEL.end + 160;
  for (const [z, off] of [[-88, -50], [-125, -30]]) {
    const step = span / Math.max(1, SKY.length);
    SKY.forEach(([name, w, h, paint], i) => {
      const x = off + i * step + R(-step * 0.15, step * 0.15), sc = z < -100 ? 1.25 : 1;
      silPlane(w * sc, h * sc, (g, W, H) => { g.save(); g.scale(sc, sc); paint(g, W / sc, H / sc); g.restore(); }, x, z, { windows: !/Masjid|Humayun|Bhavan|kirkja|Ráðhús|TV Tower/.test(name), blur: z < -100 ? 3 : 1.2, seed: i + 1 });
    });
  }
})();
// seconda fila: si vede negli incroci e sopra i tetti
let backX = -22;
while (backX < LEVEL.end + 34) {
  const w = R(6, 9), cx = backX + w / 2;
  if (!isCrossing(cx, 2.9 + w / 2) && !isMonument(cx, w / 2, true)) { ROW.back(cx, w); backX += w + R(0.5, 2.5); }
  else backX += 1.5;
}
// sfondo: torri lontane (Milano, Delhi nello smog) o le montagne dell'Esja e il mare (Reykjavík)
function farTower(x, z, w, h, d) { silBlock(x, z, w, h, d); }
if (CITY_ID === 'reykjavik') {
  for (const [z, hgt, col, seed] of [[-150, 34, STYLE.cobaltLight, 1], [-120, 22, STYLE.cobalt, 2]]) cutout(scene, 520, hgt + 2, (g, W, H) => {
    const r2 = mulberry32(seed * 977), pts = [[0, H]];
    for (let x = 0; x <= W; x += 6) pts.push([x, H - hgt * (0.35 + 0.65 * Math.abs(Math.sin(x / 70 + seed)) * (0.7 + r2() * 0.3))]);
    pts.push([W, H]);
    D.poly(g, pts, col, LW * 3);
    // neve sulle cime
    g.save(); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.clip();
    for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i]; if (y < H - hgt * 0.75) D.poly(g, [[x - 9, y + 5], [x, y - 1], [x + 9, y + 5], [x + 3, y + 3], [x - 3, y + 6]], STYLE.cream, 0); }
    g.restore();
  }, 60, (hgt + 2) / 2 - 0.5, z, 3);
  // il mare: la baia dietro il Sólfar
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), tiled(10, 10, (g, w, h) => { D.fill(g, STYLE.cobaltMid, 0, 0, w, h); for (let i = 0; i < 9; i++) { const x = R(0, 8), y = R(0.5, 9.5); D.line(g, x, y, x + R(0.8, 2), y, LW * 1.2, STYLE.yellow); } }, 24, 9, 6));
  sea.rotation.x = -Math.PI / 2; sea.position.set(15, 0.015, -42); scene.add(sea);
} else {
  // tessuto di città basso in sagoma tra la via e lo skyline dei monumenti
  for (let x = -70; x < LEVEL.end + 90; x += R(5, 10)) if (CITY_ID !== 'milano' || x < -5 || x > 32) farTower(x, R(-34, -55), R(5, 10), CITY_ID === 'delhi' ? R(6, 14) : R(8, 18), R(5, 9));
}
// CityLife sullo sfondo di Milano: il Dritto (Isozaki), lo Storto (Hadid, ruota salendo), il Curvo (Libeskind)
if (CITY_ID === 'milano') (function cityLife() {
  const z = -78, base = 6;
  const glass = (g, W, H) => { D.fill(g, STYLE.cobaltMid, 0, 0, W, H); for (let y = 0.6; y < H; y += 1.2) D.fill(g, STYLE.navy, 0, y, W, 0.45); for (let x = 0.4; x < W; x += 1.4) D.fill(g, STYLE.cobaltLight, x, 0, 0.12, H); };
  // il Dritto: lastra alta con i contrafforti gialli ai lati e la corona
  pbox(scene, 7, 52, 4, base, 26, z, { front: glass, side: glass, ppu: 6, ppuSide: 6 });
  for (const s of [-1, 1]) { const b = pmesh(scene, new THREE.BoxGeometry(0.5, 30, 0.5), STYLE.yellow, base + s * 3.7, 15, z + 2.2, 0.04); b.rotation.z = s * 0.12; }
  pbox(scene, 7.6, 2.4, 4.6, base, 53.2, z, { front: INK, side: INK, ppu: 6 });
  // lo Storto: piani che ruotano un poco l'uno sull'altro
  const fl = [];
  for (let i = 0; i < 36; i++) fl.push({ p: [base + 16 + Math.sin(i / 35 * 1.2) * 1.2, 0.6 + i * 1.2, z - 4], ry: i / 35 * 0.9, s: [1, 1, 1] });
  instIn(scene, new THREE.BoxGeometry(6.4, 1.15, 6.4), [solid(STYLE.cobaltLight, 6.4, 1.15), solid(STYLE.cobaltLight, 6.4, 1.15), flat(INK), flat(INK), solid(STYLE.cobaltLight, 6.4, 1.15), solid(STYLE.cobaltLight, 6.4, 1.15)], fl, 0.05);
  // il Curvo: spicchio di cilindro inclinato che si chiude in alto
  const cur = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5, 38, 24, 1, false, -1.2, 2.4), [face(10, 38, glass, 6, 0), flat(STYLE.cobaltDark), flat(STYLE.cobaltDark)]);
  cur.position.set(base - 16, 19, z + 2); cur.rotation.z = 0.08; scene.add(cur); hull(cur, 0.08);
})();

/* ===== alberi: chiome di forme ritagliate col bordo nero ===== */
function leafTexture(kind) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d'); g.translate(16, 16);
  const poly = (n, rf) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.PI / 6, r = rf(i); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); };
  if (kind === 'hex') poly(6, () => 13); else if (kind === 'diamond') poly(4, () => 14); else poly(5, () => 13);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const LEAF_KINDS = ['hex', 'diamond', 'pent'];
const leafMats = LEAF_KINDS.map(k => new THREE.MeshBasicMaterial({ map: leafTexture(k), alphaTest: 0.5, side: THREE.DoubleSide }));
const leaves = LEAF_KINDS.map(() => []), segs = [], UP = V(0, 1, 0), ZAX = V(0, 0, 1);
const leaf = (x, y, z, s, c) => leaves[Math.floor(rand() * LEAF_KINDS.length)].push({ p: [x, y, z], r: [R(-0.5, 0.5), R(-0.5, 0.5), R(0, 6.28)], s: [s, s, s], c });
function cluster(c, s, colors, n) { n = n || Math.round(34 * s); for (let i = 0; i < n; i++) { const u = rand() * Math.PI * 2, v = Math.acos(R(-1, 1)), rr = Math.cbrt(rand()); leaf(c.x + Math.sin(v) * Math.cos(u) * rr * 1.45 * s, c.y + Math.cos(v) * rr * 1.05 * s, c.z + Math.sin(v) * Math.sin(u) * rr * 0.9 * s, R(0.32, 0.58) * s, pick(colors)); } }
function seg(a, b, r) { const d = b.clone().sub(a), len = d.length(); segs.push({ p: [a.x, a.y, a.z], q: new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), s: [r, len, r] }); }
function tree(x, z, size) {
  const colors = [...STYLE.foliage].sort(() => rand() - 0.5).slice(0, 2);
  const grow = (p, dir, len, r, depth) => {
    const end = p.clone().addScaledVector(dir, len); seg(p, end, r);
    if (depth >= 3) { cluster(end, size * R(0.9, 1.2), colors); return; }
    if (depth >= 1 && rand() < 0.5) cluster(p.clone().lerp(end, 0.6), size * 0.68, colors);
    for (let i = 0, n = depth === 0 ? 3 : 2; i < n; i++) { const nd = dir.clone().applyAxisAngle(ZAX, (i - (n - 1) / 2) * R(0.55, 0.85) + R(-0.22, 0.22)); nd.z += R(-0.32, 0.32); nd.y += 0.18; nd.normalize(); grow(end, nd, len * R(0.62, 0.78), r * 0.66, depth + 1); }
  };
  grow(V(x, 0, z), V(R(-0.08, 0.08), 1, 0).normalize(), 2.5 * size, 0.2 * size, 0);
}
const treeGap = CITY_ID === 'reykjavik' ? [16, 26] : CITY_ID === 'delhi' ? [7, 11] : [8, 13];
for (let x = -18; x < LEVEL.end + 30; x += R(...treeGap)) if (!isCrossing(x, 3.4) && !isMonument(x, 1)) tree(x, -19.5, R(1, 1.3));
if (CITY_ID === 'milano') for (const x of [119.5, 140.5]) tree(x, R(-5.2, -6), R(0.75, 0.85));   // il parco di Porta Nuova

/* ===== arredo urbano contemporaneo: lampioni LED, BikeMi, fioriere, panchine ===== */
const lampXs = [];
for (let x = 4; x < LEVEL.end; x += 11) {
  if (nearEvent(x) || isCrossing(x, 3.4) || Math.abs(x - 130) < 14) continue; lampXs.push(x);
  const lamp = new THREE.Group(); lamp.position.set(x, 0, -1.6); scene.add(lamp);
  pmesh(lamp, new THREE.CylinderGeometry(0.045, 0.07, 4.2, 8), INK, 0, 2.1, 0, 0);
  pmesh(lamp, new THREE.BoxGeometry(0.05, 0.05, 1.1), INK, 0, 4.15, 0.5, 0);
  pmesh(lamp, new THREE.BoxGeometry(0.22, 0.07, 0.7), INK, 0, 4.12, 1.0, 0);
  pmesh(lamp, new THREE.BoxGeometry(0.16, 0.02, 0.6), Y, 0, 4.075, 1.0, 0);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.3, 28), flat(Y)); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.022, 1.0); pool.scale.y = 0.75; lamp.add(pool);
}
// fioriera con erbe alte e panchina in legno
const planterFront = (g, w, h) => { D.fill(g, STYLE.cobaltLight, 0, 0, w, h); D.line(g, 0, 0.08, w, 0.08, LW * 0.7); };
const bikeMat = face(1.8, 1.0, (g, w, h) => {
  const wh = (x) => { D.circle(g, x, h - 0.33, 0.31, null, LW * 1.6); D.line(g, x, h - 0.33, x, h - 0.33, LW); };
  wh(0.38); wh(1.42); D.line(g, 0.38, h - 0.33, 0.85, h - 0.33, LW * 1.4); D.line(g, 0.85, h - 0.33, 1.1, h - 0.75, LW * 1.4); D.line(g, 0.38, h - 0.33, 0.68, h - 0.75, LW * 1.4); D.line(g, 0.68, h - 0.75, 1.15, h - 0.75, LW * 1.4); D.line(g, 1.15, h - 0.75, 1.42, h - 0.33, LW * 1.4);
  D.line(g, 0.62, h - 0.85, 0.78, h - 0.85, LW * 2.4); D.line(g, 1.12, h - 0.9, 1.25, h - 0.95, LW * 2); D.rect(g, 1.0, h - 0.83, 0.28, 0.14, Y, LW * 0.6);
}, 90, 0); bikeMat.alphaTest = 0.5; bikeMat.side = THREE.DoubleSide;
for (let x = 9; x < LEVEL.end - 8; x += R(10, 16)) {
  if (nearEvent(x) || isCrossing(x, 4)) continue;
  const grp = new THREE.Group(); scene.add(grp);
  const k = rand();
  if (k < 0.4) {
    pbox(grp, 2.2, 0.55, 0.8, 0, 0.275, 0, { front: planterFront, side: STYLE.cobaltLight, top: STYLE.cobaltMid, ppu: 40 });
    for (let i = 0; i < 26; i++) leaf(x + R(-0.95, 0.95), R(0.6, 0.95), 2.0 + R(-0.25, 0.25), R(0.18, 0.3), pick(STYLE.plants));
    grp.position.set(x, 0, 2.0);
  } else if (k < 0.7) {
    // stallo BikeMi: totem e tre biciclette
    pbox(grp, 0.35, 1.5, 0.25, -1.3, 0.75, 0, { front: (g, w, h) => { D.fill(g, STYLE.cobaltDark, 0, 0, w, h); D.rect(g, 0.06, 0.15, w - 0.12, 0.3, Y, LW * 0.5); }, side: STYLE.cobaltDark, ppu: 80 });
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.0), bikeMat); b.position.set(-0.5 + i * 0.7, 0.5, 0.1); b.rotation.y = Math.PI / 2 - 0.2; grp.add(b); }
    grp.position.set(x, 0, 2.05);
  } else {
    // panchina con schienale a doghe
    const slats = (g, w, h) => { D.fill(g, STYLE.cobaltLight, 0, 0, w, h); for (let y = 0.12; y < h; y += 0.14) D.line(g, 0, y, w, y, LW * 0.5); };
    pbox(grp, 1.9, 0.08, 0.5, 0, 0.46, 0, { front: STYLE.cobaltLight, side: STYLE.cobaltLight, top: slats, ppu: 60 });
    pbox(grp, 1.9, 0.45, 0.06, 0, 0.75, -0.22, { front: slats, side: STYLE.cobaltLight, ppu: 60 });
    for (const s of [-0.8, 0.8]) pmesh(grp, new THREE.BoxGeometry(0.06, 0.46, 0.45), INK, s, 0.23, 0, 0);
    grp.position.set(x, 0, 2.1);
  }
}

/* =====================================================================
   MONUMENTI: solidi semplici + illustrazioni dei dettagli disegnate sopra
   ===================================================================== */
const DUOMO = { mode: 'code', ready: false };
const SL = STYLE.cobaltLight, SC = STYLE.cobalt, SM = STYLE.cobaltMid, SD = STYLE.cobaltDark;
// istanze dentro un gruppo, con il contorno a china anch'esso a istanze (2 disegni in tutto)
function instIn(parent, geo, mat, items, t = 0.05) {
  const put = (im) => {
    items.forEach((it, i) => {
      _q.setFromEuler(_e.set(it.rx || 0, it.ry || 0, it.rz || 0, it.order || 'XYZ'));
      _m.compose(_v.set(...it.p), _q, _s.set(...(it.s || [1, 1, 1]))); im.setMatrixAt(i, _m);
      if (it.c && im.material !== HULL) im.setColorAt(i, _c.set(cityColor(it.c)));
    });
    im.frustumCulled = false; parent.add(im); return im;
  };
  const im = put(new THREE.InstancedMesh(geo, mat, items.length));
  if (t) put(new THREE.InstancedMesh(hull(new THREE.Mesh(geo, mat), t).children[0].geometry, HULL, items.length));
  return im;
}
// beccatelli: archetti su mensole sotto i merli (mura del Castello)
const corbels = (base = SC) => (c, w, h) => { D.fill(c, base, 0, 0, w, h); D.line(c, 0, h * 0.28, w, h * 0.28, LW * 0.8); for (let x = 0.15; x < w; x += 0.55) { D.arch(c, x + 0.2, h, 0.4, h * 0.62, INK, LW * 0.6); D.fill(c, INK, x - 0.04, h * 0.38, 0.08, h * 0.62); } };
// merlo ghibellino (a coda di rondine), largo 0.55, alto 0.75
const swallow = (() => { const s = new THREE.Shape(); [[-0.275, 0], [0.275, 0], [0.275, 0.75], [0.07, 0.75], [0, 0.5], [-0.07, 0.75], [-0.275, 0.75]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false }); g.translate(0, 0, -0.18); return g; })();

function buildArco() {
  const g = new THREE.Group();
  // basamento a due gradini
  pbox(g, 14, 0.35, 5.2, 0, 0.175, 0, { front: SM, side: SM, top: SC });
  pbox(g, 13.2, 0.4, 4.5, 0, 0.55, 0, { front: (c, w, h) => { D.fill(c, SM, 0, 0, w, h); D.line(c, 0, h * 0.5, w, h * 0.5, LW * 0.6); }, side: SM, top: SC });
  const W = 12, H = 7.6, DEP = 3, Y0 = 0.75;
  const ARCH = [[-3.9, 1.8, 3.9], [0, 3.4, 5.9], [3.9, 1.8, 3.9]];
  // corpo con i tre fornici aperti davvero: si vede attraverso
  const s = new THREE.Shape(); s.moveTo(-W / 2, 0);
  for (const [cx, aw, ah] of ARCH) { const r = aw / 2; s.lineTo(cx - r, 0); s.lineTo(cx - r, ah - r); s.absarc(cx, ah - r, r, Math.PI, 0, true); s.lineTo(cx + r, 0); }
  s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath();
  const fm = face(W, H, (c, w, hh) => {
    D.fill(c, SL, 0, 0, w, hh);
    for (let y = hh - 0.55; y > 0; y -= 0.55) D.line(c, 0, y, w, y, LW * 0.35);
    for (const [cx, aw, ah] of ARCH) {
      const x = cx + w / 2;
      D.arch(c, x, hh, aw + 0.7, ah + 0.35, SC, LW);           // archivolto
      D.arch(c, x, hh, aw, ah, STYLE.navy, LW);                // fornice (scavato)
      for (let k = -3; k <= 3; k++) { const a = Math.PI / 2 + k * 0.42, r = aw / 2; D.line(c, x + Math.cos(a) * r, hh - ah + r - Math.sin(a) * r, x + Math.cos(a) * (r + 0.35), hh - ah + r - Math.sin(a) * (r + 0.35), LW * 0.5); }
      D.poly(c, [[x - 0.18, hh - ah - 0.35], [x + 0.18, hh - ah - 0.35], [x + 0.12, hh - ah + 0.15], [x - 0.12, hh - ah + 0.15]], SM, LW * 0.7); // chiave
    }
    // vittorie alate nei pennacchi del fornice centrale
    for (const sx of [-1, 1]) { const x = w / 2 + sx * 2.35, y = hh - 6.3; D.circle(c, x, y, 0.16, INK, 0); D.line(c, x, y + 0.15, x - sx * 0.5, y + 0.5, LW * 1.2); D.poly(c, [[x, y + 0.05], [x + sx * 0.5, y - 0.4], [x + sx * 0.25, y + 0.2]], INK, 0); }
    // pannelli a bassorilievo sopra i fornici laterali
    for (const sx of [-1, 1]) { const x = w / 2 + sx * 3.9; D.rect(c, x - 1.3, hh - 6.9, 2.6, 1.6, SC, LW); for (let k = 0; k < 7; k++) { const fx = x - 1.05 + k * 0.35; D.circle(c, fx, hh - 6.55, 0.08, INK, 0); D.line(c, fx, hh - 6.47, fx + R(-0.08, 0.08), hh - 5.55, LW * 0.8); } }
    for (const sx of [-1, 1]) D.flood(c, w / 2 + sx * 3.9, hh, 2.2, 5.6);
    D.marks(c, w, hh, 30);
  }, 56, 0);
  fm.map.repeat.set(1 / W, 1 / H); fm.map.offset.set(0.5, 0);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: DEP, bevelEnabled: false }), [fm, flat(SM)]);
  body.position.set(0, Y0, -DEP / 2); g.add(body);
  // colonne corinzie su piedistallo, davanti e dietro
  const cols = [];
  for (const z of [DEP / 2 + 0.42, -DEP / 2 - 0.42]) for (const x of [-5.4, -2.35, 2.35, 5.4]) cols.push({ p: [x, 0, z] });
  const at = (dy) => cols.map(o => ({ p: [o.p[0], o.p[1] + dy, o.p[2]] }));
  instIn(g, new THREE.BoxGeometry(0.95, 1.4, 0.95), face(0.95, 1.4, (c, w, h) => { D.fill(c, SM, 0, 0, w, h); D.rect(c, 0.12, 0.25, w - 0.24, h - 0.5, SC, LW * 0.6); }, 48), at(Y0 + 0.7));
  const shaftH = H - 1.4 - 0.6;
  instIn(g, new THREE.CylinderGeometry(0.3, 0.33, shaftH, 12), face(2.1, shaftH, (c, w, h) => { D.fill(c, SL, 0, 0, w, h); for (let x = 0.09; x < w; x += 0.175) D.line(c, x, 0.1, x, h - 0.1, LW * 0.45); D.fill(c, INK, w * 0.25, 0, w * 0.22, h); }, 40), at(Y0 + 1.4 + shaftH / 2), 0.04);
  instIn(g, new THREE.BoxGeometry(0.85, 0.6, 0.85), face(0.85, 0.6, (c, w, h) => { D.fill(c, SL, 0, 0, w, h); for (let x = 0.1; x < w; x += 0.2) D.blob(c, x, h * 0.6, 0.09, SC); }, 48), at(Y0 + H - 0.3));
  // trabeazione aggettante, cornicione, attico con l'iscrizione
  pbox(g, 12.9, 0.9, 4.3, 0, Y0 + H + 0.45, 0, { front: (c, w, h) => { D.fill(c, SM, 0, 0, w, h); D.line(c, 0, 0.3, w, 0.3, LW * 0.6); for (let x = 0.3; x < w; x += 0.5) D.rect(c, x, 0.45, 0.14, 0.32, INK, 0); }, side: SM });
  pbox(g, 13.4, 0.3, 4.8, 0, Y0 + H + 1.05, 0, { front: (c, w, h) => { D.fill(c, SL, 0, 0, w, h); for (let x = 0.15; x < w; x += 0.3) D.fill(c, INK, x, h * 0.5, 0.12, h * 0.5); }, side: SL, top: SC });
  const aY = Y0 + H + 1.2;
  pbox(g, 9.4, 2, 3, 0, aY + 1, 0, { front: (c, w, h) => { D.fill(c, SL, 0, 0, w, h); D.rect(c, 0.5, 0.35, w - 1, h - 0.7, SC, LW); D.letters(c, 0.8, 0.7, w - 1.6, 0.2); D.letters(c, 1.2, 1.1, w - 2.4, 0.2); }, side: SL });
  pbox(g, 9.8, 0.3, 3.4, 0, aY + 2.15, 0, { front: SM, side: SM, top: SC });
  for (const x of [-5.7, 5.7]) pbox(g, 1.5, 0.9, 2.6, x, aY + 0.45, 0, { front: SM, side: SM, top: SC });
  // la Sestiga della Pace in cima e le Vittorie a cavallo agli angoli (sagome in bronzo)
  cutout(g, 3.8, 2.4, (c, w, h) => {
    D.rect(c, 0.2, h - 0.35, w - 0.4, 0.35, INK, 0);
    for (let i = 0; i < 6; i++) { const x = 0.45 + i * 0.58 + (i >= 3 ? 0.25 : 0), dir = i < 3 ? -1 : 1;
      c.fillStyle = INK; c.beginPath(); c.ellipse(x, h - 0.85, 0.3, 0.15, 0, 0, Math.PI * 2); c.fill();
      D.poly(c, [[x + dir * 0.18, h - 0.9], [x + dir * 0.32, h - 1.35], [x + dir * 0.48, h - 1.3], [x + dir * 0.32, h - 0.85]], INK, 0);
      for (const lx of [-0.2, -0.05, 0.12, 0.24]) D.line(c, x + lx, h - 0.8, x + lx + R(-0.05, 0.05), h - 0.35, LW * 1.3); }
    D.circle(c, w / 2, h - 0.75, 0.32, INK, 0); D.rect(c, w / 2 - 0.4, h - 1.25, 0.8, 0.45, INK, 0);
    D.poly(c, [[w / 2 - 0.15, h - 1.25], [w / 2 + 0.15, h - 1.25], [w / 2 + 0.1, h - 2.0], [w / 2 - 0.1, h - 2.0]], INK, 0);
    D.circle(c, w / 2, h - 2.12, 0.13, INK, 0); D.line(c, w / 2 + 0.1, h - 1.85, w / 2 + 0.55, h - 2.3, LW * 1.6);
  }, 0, aY + 2.3 + 1.2, 0);
  for (const x of [-5.7, 5.7]) cutout(g, 1.4, 1.5, (c, w, h) => {
    c.fillStyle = INK; c.beginPath(); c.ellipse(w / 2, h - 0.6, 0.45, 0.2, 0, 0, Math.PI * 2); c.fill();
    for (const lx of [-0.3, -0.12, 0.15, 0.32]) D.line(c, w / 2 + lx, h - 0.5, w / 2 + lx, h, LW * 1.2);
    D.line(c, w / 2 + 0.4, h - 0.7, w / 2 + 0.6, h - 1.05, LW * 2); D.circle(c, w / 2 - 0.05, h - 1.0, 0.16, INK, 0); D.circle(c, w / 2 - 0.05, h - 1.28, 0.1, INK, 0);
  }, x, aY + 0.9 + 0.75, 0);
  return g;
}

function buildCastello() {
  const g = new THREE.Group();
  // fossato asciutto davanti alle mura e ponte verso la porta
  pbox(g, 30, 0.06, 3, 0, 0.03, 2.7, { front: INK, side: INK, top: STYLE.navy });
  pbox(g, 3.4, 0.4, 3.2, 0, 0.2, 2.7, { front: (c, w, h) => { D.fill(c, SM, 0, 0, w, h); D.arch(c, w / 2, h, 1.6, 0.3, INK, 0); }, side: SM, top: SC });
  const brick = (c, w, h) => {
    D.fill(c, SC, 0, 0, w, h);
    for (let y = 0.3, r = 0; y < h; y += 0.3, r++) { D.line(c, 0, y, w, y, LW * 0.3); for (let x = (r % 2) * 0.3; x < w; x += 0.6) if (rand() < 0.35) D.line(c, x, y - 0.3, x, y, LW * 0.3); }
    for (const fx of [3.2, w - 3.2]) D.flood(c, fx, h, 2.6, 4.2);
    for (const px of [-8, -6, -4, 4, 6, 8]) D.win(c, w / 2 + px - 0.25, 1.4, 0.5, 0.9, rand() < 0.4, { arch: true, sill: false });
    D.marks(c, w, h, 24);
  };
  pbox(g, 22, 4.6, 2.2, 0, 2.3, 0, { ppu: 44, front: brick, side: SC });
  // parapetto su beccatelli e merli a coda di rondine
  pbox(g, 22.4, 0.7, 2.6, 0, 4.95, 0.15, { front: corbels(), side: corbels() });
  const ml = [];
  for (let x = -10.75; x <= 10.8; x += 0.9) ml.push({ p: [x, 5.3, 1.25] });
  // torrioni rotondi: scarpa alla base, bugnato a punta di diamante, beccatelli, merli
  const diamond = (c, w, h) => {
    D.fill(c, SL, 0, 0, w, h);
    for (let y = 0, r = 0; y < h; y += 0.5, r++) for (let x = (r % 2) * 0.25; x < w; x += 0.5) {
      D.poly(c, [[x, y + 0.25], [x + 0.25, y], [x + 0.5, y + 0.25], [x + 0.25, y + 0.5]], null, LW * 0.35);
      D.poly(c, [[x + 0.25, y + 0.25], [x + 0.5, y + 0.25], [x + 0.25, y + 0.5]], SM, 0);
    }
    D.marks(c, w, h, 10);
  };
  for (const x of [-11.8, 11.8]) {
    pcyl(g, 2.2, 2.75, 1.6, 28, x, 0.8, 0, diamond);
    pcyl(g, 2.2, 2.2, 5.2, 28, x, 4.2, 0, diamond);
    pcyl(g, 2.5, 2.5, 0.75, 28, x, 7.17, 0, corbels(SL), { shade: false });
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; ml.push({ p: [x + Math.cos(a) * 2.32, 7.55, Math.sin(a) * 2.32], ry: Math.PI / 2 - a }); }
  }
  // Torre del Filarete: porta, orologio, tre piani che si stringono, lanterna con cupola
  pbox(g, 3.8, 8.2, 3.6, 0, 4.1, 0.6, { ppu: 56, side: (c, w, h) => { D.fill(c, SM, 0, 0, w, h); D.win(c, w / 2 - 0.3, 2.2, 0.6, 1.1, false, { arch: true }); D.marks(c, w, h, 8); }, front: (c, w, h) => {
    D.fill(c, SC, 0, 0, w, h);
    for (let y = 0.3; y < h; y += 0.3) D.line(c, 0, y, w, y, LW * 0.3);
    D.flood(c, w / 2, h, 2.6, 5.2);
    D.arch(c, w / 2, h, 1.9, 3.2, Y);
    for (let x = w / 2 - 0.85; x < w / 2 + 0.9; x += 0.25) D.line(c, x, h - 3.1, x, h, LW * 0.6);
    for (let y = h - 2.8; y < h; y += 0.4) D.line(c, w / 2 - 0.95, y, w / 2 + 0.95, y, LW * 0.6);
    D.rect(c, w / 2 - 0.55, h - 4.6, 1.1, 1.1, SL, LW); D.circle(c, w / 2, h - 4.05, 0.18, INK, 0); // stemma
    D.circle(c, w / 2, 1.5, 0.62, Y); D.line(c, w / 2, 1.5, w / 2, 1.08, LW * 1.2); D.line(c, w / 2, 1.5, w / 2 + 0.3, 1.62, LW * 1.2);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; D.line(c, w / 2 + Math.cos(a) * 0.5, 1.5 + Math.sin(a) * 0.5, w / 2 + Math.cos(a) * 0.58, 1.5 + Math.sin(a) * 0.58, LW * 0.5); }
    for (const s of [-1, 1]) D.win(c, w / 2 + s * 1.05 - 0.22, 2.7, 0.44, 0.95, s > 0, { arch: true, cross: true });
    D.marks(c, w, h, 12);
  } });
  pbox(g, 4.3, 0.6, 4.1, 0, 8.5, 0.6, { front: corbels(), side: corbels() });
  for (let x = -1.8; x <= 1.85; x += 0.6) ml.push({ p: [x, 8.8, 2.55] });
  pbox(g, 2.9, 2.6, 2.7, 0, 10.1, 0.6, { side: 'front', front: (c, w, h) => { D.fill(c, SC, 0, 0, w, h); for (let y = 0.3; y < h; y += 0.3) D.line(c, 0, y, w, y, LW * 0.3); D.win(c, 0.45, 0.6, 0.5, 1.2, true, { arch: true, cross: true }); D.win(c, w - 0.95, 0.6, 0.5, 1.2, false, { arch: true, cross: true }); D.marks(c, w, h, 4); } });
  pbox(g, 3.3, 0.45, 3.1, 0, 11.6, 0.6, { front: corbels(), side: corbels() });
  pbox(g, 2.0, 1.6, 1.9, 0, 12.6, 0.6, { side: 'front', front: (c, w, h) => { D.fill(c, SL, 0, 0, w, h); D.win(c, w / 2 - 0.25, 0.35, 0.5, 0.9, false, { arch: true }); } });
  pcyl(g, 0.95, 0.95, 1.3, 8, 0, 14.05, 0.6, (c, w, h) => { D.fill(c, SL, 0, 0, w, h); for (let x = 0.4; x < w; x += 0.75) D.arch(c, x, h - 0.15, 0.32, 0.85, Y, LW * 0.8); });
  pmesh(g, new THREE.SphereGeometry(0.98, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), SD, 0, 14.7, 0.6);
  pmesh(g, new THREE.ConeGeometry(0.08, 0.8, 6), INK, 0, 16.0, 0.6, 0);
  instIn(g, swallow, [solid(SC, 0.55, 0.75), flat(SM)], ml, 0.03);
  return g;
}

function buildPortaNuova() {
  const g = new THREE.Group();
  // piazza Gae Aulenti: basamento circolare da cui salgono le torri curve
  pcyl(g, 9, 9.3, 0.8, 40, 6, 0.4, -34, (c, w, h) => { D.fill(c, SM, 0, 0, w, h); for (let x = 0.5; x < w; x += 1.4) D.rect(c, x, 0.15, 0.9, 0.45, STYLE.glass, LW * 0.5); }, { shade: false });
  const curtain = (base, litP) => (c, w, h) => {
    D.fill(c, base, 0, 0, w, h);
    for (let y = 0.35; y < h; y += 0.7) for (let x = 0.1; x < w; x += 0.6) if (rand() < litP) D.fill(c, Y, x, y, 0.6, 0.7);
    for (let x = 0.1; x < w; x += 0.6) D.line(c, x, 0, x, h, LW * 0.4);
    for (let y = 0.35; y < h; y += 0.7) D.line(c, 0, y, w, y, LW * 0.6);
    for (let x = w * 0.08; x < w; x += w * 0.25) D.fill(c, STYLE.navy, x, 0, w * 0.035, h); // montanti
  };
  // torri curve: spicchi di cilindro rivolti alla piazza, che si stringono salendo
  const curved = (x, z, rb, rt, h, ry, litP) => {
    const len = Math.PI * 1.15, circ = rb * len;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 36, 1, false, -len / 2, len), [face(circ, h, curtain(SM, litP), 26, 0), flat(SD), flat(SD)]);
    m.position.set(x, 0.8 + h / 2, z); m.rotation.y = ry; g.add(m); hull(m, 0.06); return m;
  };
  curved(6, -32.5, 3.6, 2.5, 17, 0, 0.12);       // torre UniCredit
  curved(0.3, -37, 3.0, 2.6, 7.5, 0.6, 0.15);
  curved(12, -37, 2.9, 2.5, 9.5, -0.6, 0.15);
  // la guglia a spirale sulla torre più alta
  pmesh(g, new THREE.CylinderGeometry(0.06, 0.32, 9, 8), SL, 6, 17.8 + 4.5, -31.2, 0.04);
  pmesh(g, new THREE.TorusGeometry(0.6, 0.06, 6, 24), SL, 6, 18.4, -31.2, 0.03).rotation.x = Math.PI / 2;
  pmesh(g, new THREE.OctahedronGeometry(0.16, 0), Y, 6, 27.1, -31.2, 0.03);
  // Bosco Verticale: due torri con balconi sfalsati piano per piano e alberi sui bordi
  const glassBand = (c, w, h) => { D.fill(c, STYLE.glass, 0, 0, w, h); for (let y = 0.2; y < h; y += 1.0) { D.fill(c, SM, 0, y, w, 0.5); for (let x = 0.2; x < w; x += 0.5) if (rand() < 0.2) D.fill(c, Y, x, y + 0.55, 0.35, 0.35); } };
  const slabs = [], plants = [];
  const tower = (tx, th) => {
    pbox(g, 3.4, th, 3.4, tx, th / 2, -24, { front: glassBand, side: glassBand, ppu: 36 });
    pbox(g, 3.6, 0.4, 3.6, tx, th + 0.2, -24, { front: INK, side: INK });
    for (let y = 1, k = 0; y < th; y += 1, k++) {
      const off = k % 2 ? 0.35 : -0.35;
      slabs.push({ p: [tx + off, y, -24 + (k % 2 ? -0.2 : 0.2)] });
      for (let i = 0; i < 7; i++) {
        const side = i % 3, sz = R(0.28, 0.5) * (rand() < 0.2 ? 1.5 : 1);
        const p = side === 0 ? [tx + off + R(-1.9, 1.9), y + sz * 0.8, -24 + 2.05] : [tx + off + (side === 1 ? -2.05 : 2.05), y + sz * 0.8, -24 + R(-1.6, 1.6)];
        plants.push({ p, s: [sz, sz * R(0.9, 1.3), sz], ry: R(0, 6), c: pick(STYLE.plants) });
      }
    }
  };
  tower(-7, 14.4); tower(-1.6, 11.4);
  instIn(g, new THREE.BoxGeometry(4.3, 0.16, 4.3), [solid(SD, 4.3, 0.16), solid(SD, 4.3, 0.16), flat(SC), flat(INK), solid(SD, 4.3, 0.16), flat(INK)], slabs, 0.03);
  instIn(g, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }), plants, 0.06);
  return g;
}

function buildDuomo() {
  const g = new THREE.Group();
  const h = x => { const a = Math.abs(x); return a >= 5.4 ? 6 + (9 - a) / 3.6 * 0.7 : 6.7 + (5.4 - a) / 5.4 * 2.1; };
  pbox(g, 15, 6.6, 12, 0, 3.3, -7.5, { ppu: 40, side: (c, w, hh) => {
    D.fill(c, SM, 0, 0, w, hh);
    for (let x = 0.8; x < w - 0.5; x += 1.5) { D.win(c, x, 1.2, 0.7, 3.6, rand() < 0.25, { pointed: true, cross: true, sill: false }); D.rect(c, x + 0.95, 0.4, 0.25, hh - 0.4, SC, LW * 0.7); }
    D.marks(c, w, hh, 16);
  } });
  const code = new THREE.Group(), fig = new THREE.Group(); g.add(code, fig); DUOMO.code = code; DUOMO.figma = fig; fig.visible = false;
  const facade = new THREE.Shape(); [[-9, 0], [9, 0], [9, 6], [5.4, 6.7], [0, 8.8], [-5.4, 6.7], [-9, 6]].forEach(([x, y], i) => i ? facade.lineTo(x, y) : facade.moveTo(x, y)); facade.closePath();
  const fMat = face(18, 8.8, (c, w, hh) => {
    const pts = [[-9, 0], [9, 0], [9, 6], [5.4, 6.7], [0, 8.8], [-5.4, 6.7], [-9, 6]].map(([x, y]) => [x + 9, hh - y]);
    D.fill(c, SL, 0, 0, w, hh);
    for (const fx of [-7.5, -4.5, 4.5, 7.5]) D.flood(c, fx + 9, hh, 2.0, 6.2);
    for (let y = 4.1; y < 5.4; y += 0.6) for (let x = 0.6; x < w - 0.4; x += 0.5) D.arch(c, x, y, 0.28, 0.5, SC, LW * 0.5, true);
    [[-6, 1.3, 2.8], [-3, 1.3, 2.8], [0, 1.8, 3.6], [3, 1.3, 2.8], [6, 1.3, 2.8]].forEach(([x, dw, dh]) => {
      const cx = x + 9;
      D.rect(c, cx - dw / 2 - 0.25, hh - dh - 0.5, dw + 0.5, dh + 0.5, SC, LW);
      D.poly(c, [[cx - dw / 2 - 0.35, hh - dh - 0.5], [cx + dw / 2 + 0.35, hh - dh - 0.5], [cx, hh - dh - 1.25]], SC, LW);
      D.rect(c, cx - dw / 2, hh - dh, dw, dh, SD, LW);
      for (let k = 1; k < 3; k++) D.line(c, cx - dw / 2, hh - dh + k * dh / 3, cx + dw / 2, hh - dh + k * dh / 3, LW * 0.5);
      D.line(c, cx, hh - dh, cx, hh, LW * 0.7);
      D.win(c, cx - dw * 0.32, hh - (dh + 1.25 + dh * 0.68), dw * 0.64, dh * 0.68, x === 0 || rand() < 0.5, { pointed: true, cross: true, sill: false });
    });
    D.poly(c, pts, null, LW * 2.4);
    D.marks(c, w, hh, 30);
  }, 60, 0);
  fMat.map.repeat.set(1 / 18, 1 / 8.8); fMat.map.offset.set(0.5, 0);
  const fac = new THREE.Mesh(new THREE.ExtrudeGeometry(facade, { depth: 1.6, bevelEnabled: false }), [fMat, flat(SM)]); fac.position.set(0, 0, -1.6); code.add(fac); hull(fac, 0.05);
  pbox(code, 18.2, 0.22, 0.3, 0, 3.55, 0.12, { front: SM });
  const niches = (c, w, hh) => { D.fill(c, SC, 0, 0, w, hh); for (let y = hh - 0.6; y > 0.8; y -= 1.3) { D.arch(c, w / 2, y, 0.3, 0.75, INK, LW * 0.5, true); } };
  const spire = (x, y, z, tall) => {
    pmesh(code, new THREE.CylinderGeometry(0.15, 0.17, tall, 8), SL, x, y + tall / 2, z, 0.04);
    pmesh(code, new THREE.ConeGeometry(0.22, 0.9, 8), SL, x, y + tall + 0.45, z, 0.04);
    pmesh(code, new THREE.OctahedronGeometry(0.12, 0), Y, x, y + tall + 0.95, z, 0.02);
  };
  for (const x of [-8.7, -5.4, -1.9, 1.9, 5.4, 8.7]) { const t = h(x) + 0.3; pbox(code, 0.6, t, 0.5, x, t / 2, 0.25, { front: niches, side: SC, ppu: 60 }); spire(x, t, 0.25, 1.3); }
  for (const z of [-3.5, -6.5, -9.5, -12.5]) for (const x of [-7.2, -3.6, 3.6, 7.2]) spire(x, 6.6, z, Math.abs(x) > 5 ? 2 : 2.6);
  pcyl(code, 1.5, 1.6, 2, 8, 0, 7.6, -9, (c, w, hh) => { D.fill(c, SL, 0, 0, w, hh); for (let x = 0.6; x < w; x += 1.25) D.win(c, x - 0.25, 0.4, 0.5, 1.3, rand() < 0.4, { pointed: true, sill: false }); });
  pcyl(code, 1, 1.15, 1.4, 8, 0, 9.3, -9, (c, w, hh) => { D.fill(c, SL, 0, 0, w, hh); for (let x = 0.4; x < w; x += 0.9) D.arch(c, x, hh - 0.2, 0.3, 0.9, INK, LW * 0.6, true); });
  pmesh(code, new THREE.ConeGeometry(0.45, 3.2, 8), SL, 0, 11.6, -9);
  pmesh(code, new THREE.CylinderGeometry(0.05, 0.14, 0.5, 8), Y, 0, 13.4, -9, 0.03); pmesh(code, new THREE.OctahedronGeometry(0.13, 0), Y, 0, 13.75, -9, 0.03);
  // solo la versione disegnata dal codice (più realistica): niente illustrazione Figma
  fig.visible = false;
  return g;
}
/* ===== REYKJAVÍK ===== */
// Sólfar: lo scheletro d'acciaio della nave del sole, su un basamento di granito in riva al mare
function buildSolfar() {
  const g = new THREE.Group();
  pcyl(g, 3.4, 3.6, 0.45, 24, 0, 0.225, 0, (c, w, h) => { D.fill(c, SL, 0, 0, w, h); for (let x = 0.5; x < w; x += 1.1) D.line(c, x, 0, x, h, LW * 0.5); }, { shade: false });
  const steel = flat(SL);
  const tube = (pts, r) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 24, r, 6), steel); g.add(m); hull(m, 0.035); };
  tube([[-3.2, 1.9, 0], [-2.2, 0.85, 0], [0, 0.65, 0], [2.2, 0.85, 0], [3.4, 2.6, 0]], 0.09);          // chiglia
  for (let i = 0; i < 7; i++) {                                                                          // costole
    const x = -2.1 + i * 0.7, k = 1 - Math.abs(x) / 3.2, top = 1.5 + k * 1.1;
    for (const s of [-1, 1]) tube([[x, 0.72 + (1 - k) * 0.2, 0], [x, 0.9, s * 0.45 * k], [x + 0.05, top, s * 0.55 * k]], 0.045);
  }
  for (const [x, h] of [[-0.9, 3.4], [-0.2, 3.9], [0.5, 3.6], [1.2, 3.0], [-1.6, 2.8]]) tube([[x, 0.8, 0], [x + 0.06, h * 0.6, 0], [x + 0.14, h, 0]], 0.04);   // alberi e remi
  pmesh(g, new THREE.BoxGeometry(0.5, 0.2, 0.3), SL, -2.6, 0.6, 0, 0.03);
  pmesh(g, new THREE.BoxGeometry(0.5, 0.2, 0.3), SL, 2.3, 0.6, 0, 0.03);
  return g;
}
// Harpa: blocco di vetro sfaccettato, tetto inclinato, cellule di vetro che si accendono
function buildHarpa() {
  const g = new THREE.Group(), W = 22, Hh = 10.5, DEP = 12;
  const sh = new THREE.Shape(); [[-11, 0], [11, 0], [11, 7], [4, 10.5], [-6, 9], [-11, 8]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath();
  const fm = face(W, Hh, (c, w, h) => {
    D.fill(c, STYLE.glass, 0, 0, w, h);
    for (let y = h, r = 0; y > 0; y -= 0.9, r++) for (let x = (r % 2) * 0.55 - 0.55; x < w; x += 1.1) {
      const lit = rand(); const col = lit < 0.16 ? Y : lit < 0.36 ? STYLE.cobaltLight : lit < 0.55 ? STYLE.cobalt : null;
      D.poly(c, [[x, y - 0.45], [x + 0.28, y - 0.9], [x + 0.82, y - 0.9], [x + 1.1, y - 0.45], [x + 0.82, y], [x + 0.28, y]], col, LW * 0.45);
    }
    D.rect(c, 0, h - 1.6, w, 1.6, STYLE.navy, LW); for (let x = 1; x < w - 1; x += 2.2) D.rect(c, x, h - 1.5, 1.6, 1.5, Y, LW * 0.6);
  }, 40, 0);
  fm.map.repeat.set(1 / W, 1 / Hh); fm.map.offset.set(0.5, 0);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: DEP, bevelEnabled: false }), [fm, flat(STYLE.cobaltDark)]);
  body.position.z = -DEP / 2; g.add(body); hull(body, 0.06);
  pbox(g, 26, 0.3, 4, 0, 0.15, DEP / 2 + 2, { front: SM, side: SM, top: SL });     // piazza davanti
  return g;
}
// Hallgrímskirkja: torre centrale e colonne di basalto a gradini ai lati, navata dietro, Leifur davanti
function buildHallgrims() {
  const g = new THREE.Group();
  const conc = (c, w, h) => { D.fill(c, STYLE.cream, 0, 0, w, h); D.line(c, w * 0.5, 0.3, w * 0.5, h, LW * 0.4); D.fill(c, STYLE.cobaltLight, w * 0.8, 0, w * 0.2, h); };
  const cols = [];
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const h = 3.5 + 17 * Math.pow(1 - i / 8, 1.5); cols.push({ p: [s * (2.1 + i * 0.95), h / 2, 0], s: [1, h, 1] }); }
  instIn(g, new THREE.BoxGeometry(0.95, 1, 3), face(0.95, 1, conc, 60, 1), cols, 0.04);
  pbox(g, 3.4, 22.5, 3.4, 0, 11.25, 0, { ppu: 30, side: 'front', front: (c, w, h) => {
    D.fill(c, STYLE.cream, 0, 0, w, h);
    for (let x = 0.42; x < w; x += 0.85) D.line(c, x, 1.5, x, h - 3.5, LW * 0.5, STYLE.cobaltLight);
    D.circle(c, w / 2, 2.8, 0.7, Y); D.line(c, w / 2, 2.8, w / 2, 2.3, LW); D.line(c, w / 2, 2.8, w / 2 + 0.4, 2.9, LW);
    for (const x of [0.6, 1.5, 2.4]) D.arch(c, x + 0.2, 6.2, 0.4, 2.2, STYLE.navy, LW * 0.7, true);
    D.arch(c, w / 2, h, 1.6, 3.4, STYLE.navy, LW, true);
  } });
  pmesh(g, new THREE.ConeGeometry(1.9, 3.2, 4), STYLE.cream, 0, 24.1, 0, 0.05).rotation.y = Math.PI / 4;
  pmesh(g, new THREE.BoxGeometry(0.08, 1.2, 0.08), INK, 0, 26.2, 0, 0);
  pmesh(g, new THREE.BoxGeometry(0.6, 0.08, 0.08), INK, 0, 26.4, 0, 0);
  // navata con tetto ripido
  pbox(g, 7, 9, 14, 0, 4.5, -9, { front: STYLE.cream, side: (c, w, h) => { D.fill(c, STYLE.cream, 0, 0, w, h); for (let x = 1; x < w; x += 2) D.arch(c, x, h - 1.5, 0.6, 4, STYLE.navy, LW * 0.6, true); }, ppu: 24 });
  const rs = new THREE.Shape(); rs.moveTo(-3.8, 0); rs.lineTo(3.8, 0); rs.lineTo(0, 5); rs.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 14, bevelEnabled: false }), [flat(STYLE.cream), flat(STYLE.cobaltMid)]);
  roof.position.set(0, 9, -16); g.add(roof); hull(roof, 0.05);
  // statua di Leifur Eiríksson sul suo piedistallo
  pbox(g, 1.6, 2.4, 1.6, 0, 1.2, 9, { front: (c, w, h) => { D.fill(c, SL, 0, 0, w, h); D.line(c, 0, 0.5, w, 0.5, LW * 0.6); }, side: SL, top: SM, ppu: 50 });
  cutout(g, 1.4, 2.4, (c, w, h) => { D.shape(c, INK, 0, () => { c.moveTo(w * 0.3, h); c.lineTo(w * 0.35, h * 0.35); c.lineTo(w * 0.5, h * 0.18); c.lineTo(w * 0.65, h * 0.35); c.lineTo(w * 0.72, h); c.closePath(); }); D.circle(c, w / 2, h * 0.12, 0.16, INK, 0); D.line(c, w * 0.75, h * 0.25, w * 0.82, h * 0.95, LW * 1.6); D.poly(c, [[w * 0.2, h * 0.45], [w * 0.05, h * 0.55], [w * 0.2, h * 0.8], [w * 0.32, h * 0.6]], INK, 0); }, 0, 3.6, 9);
  return g;
}
// Perlan: la cupola di vetro sopra sei serbatoi sulla collina
function buildPerlan() {
  const g = new THREE.Group();
  pmesh(g, new THREE.CylinderGeometry(9, 15, 3.2, 32), SM, 0, 1.6, 0, 0.06);
  const tank = (c, w, h) => { D.fill(c, STYLE.cream, 0, 0, w, h); for (let y = 0.6; y < h; y += 0.9) D.line(c, 0, y, w, y, LW * 0.4, STYLE.cobaltLight); };
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.26; pcyl(g, 1.7, 1.7, 3.8, 18, Math.cos(a) * 5.2, 3.2 + 1.9, Math.sin(a) * 5.2, tank, { ppu: 24 }); }
  pmesh(g, new THREE.CylinderGeometry(6.8, 6.8, 0.4, 32), SD, 0, 7.3, 0, 0.04);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5.4, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), face(34, 8.5, (c, w, h) => {
    D.fill(c, STYLE.glass, 0, 0, w, h);
    for (let x = 0; x < w; x += 1.1) D.line(c, x, 0, x, h, LW * 0.6, STYLE.cobaltLight);
    for (let y = 0.9; y < h; y += 1.1) D.line(c, 0, y, w, y, LW * 0.6, STYLE.cobaltLight);
    for (let i = 0; i < 26; i++) D.fill(c, Y, Math.floor(R(0, 30)) * 1.1 + 0.05, Math.floor(R(1, 7)) * 1.1 + 0.05, 1.0, 1.0);
  }, 20, 0));
  dome.position.y = 7.5; g.add(dome); hull(dome, 0.06);
  return g;
}

/* ===== NUOVA DELHI ===== */
// India Gate: grande arco in arenaria con l'attico a gradoni e la coppa in cima
function buildIndiaGate() {
  const g = new THREE.Group(), W = 10, H = 13, DEP = 3.4;
  pbox(g, 13, 0.5, 6, 0, 0.25, 0, { front: SM, side: SM, top: SC });
  const s = new THREE.Shape(); s.moveTo(-W / 2, 0);
  const r = 2.1; s.lineTo(-r, 0); s.lineTo(-r, 8.6 - r); s.absarc(0, 8.6 - r, r, Math.PI, 0, true); s.lineTo(r, 0);
  s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath();
  const fm = face(W, H, (c, w, h) => {
    D.fill(c, SL, 0, 0, w, h);
    for (let y = h - 0.6; y > 0; y -= 0.6) D.line(c, 0, y, w, y, LW * 0.35);
    D.arch(c, w / 2, h, 4.2 + 0.9, 8.6 + 0.45, SC, LW);
    D.arch(c, w / 2, h, 4.2, 8.6, STYLE.navy, LW);
    for (const sx of [-1, 1]) { D.rect(c, w / 2 + sx * 3.6 - 0.6, h - 8.5, 1.2, 4.5, SC, LW * 0.7); D.rect(c, w / 2 + sx * 3.6 - 0.35, h - 8.2, 0.7, 3.8, STYLE.navy, LW * 0.6); }
    D.rect(c, 1, 0.5, w - 2, 1.6, SC, LW); c.fillStyle = INK; c.font = '800 0.9px Syne, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('INDIA', w / 2, 1.35);
    D.line(c, 0, 2.6, w, 2.6, LW * 1.2);
  }, 48, 0);
  fm.map.repeat.set(1 / W, 1 / H); fm.map.offset.set(0.5, 0);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: DEP, bevelEnabled: false }), [fm, flat(SM)]);
  body.position.set(0, 0.5, -DEP / 2); g.add(body);
  let y = H + 0.5;
  for (const [w2, h2, d2] of [[10.6, 0.4, 4], [8.4, 1.4, 3.2], [7, 0.8, 2.8], [5.6, 0.7, 2.4]]) { pbox(g, w2, h2, d2, 0, y + h2 / 2, 0, { front: (c, w, h) => { D.fill(c, SL, 0, 0, w, h); D.line(c, 0, h * 0.7, w, h * 0.7, LW * 0.5); }, side: SL, top: SC, ppu: 40 }); y += h2; }
  const cup = pmesh(g, new THREE.SphereGeometry(1.5, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), SC, 0, y + 1.0, 0, 0.04); cup.scale.y = 0.6;
  // il baldacchino (chhatri) a lato, con la cupola
  const ch = new THREE.Group(); ch.position.set(-9, 0, 4); g.add(ch);
  pbox(ch, 3, 0.4, 3, 0, 0.2, 0, { front: SM, side: SM, top: SC });
  instIn(ch, new THREE.CylinderGeometry(0.15, 0.15, 3.2, 8), flat(SL), [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].map(([x, z]) => ({ p: [x, 2, z] })), 0.03);
  pbox(ch, 3, 0.5, 3, 0, 3.85, 0, { front: SL, side: SL, top: SC });
  pmesh(ch, new THREE.SphereGeometry(1.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), SL, 0, 4.1, 0, 0.04);
  return g;
}
// Forte Rosso: mura di arenaria rossa con merli arrotondati, la Porta di Lahore con i chioschi e le torri ottagonali
function buildRedFort() {
  const g = new THREE.Group(), RC = '#e8604b', RL = '#f09a85', RD = '#b2402f';
  const wall = (c, w, h) => { D.fill(c, RC, 0, 0, w, h); for (let y = 0.5; y < h; y += 0.5) D.line(c, 0, y, w, y, LW * 0.3); for (let x = 2; x < w - 1; x += 3.2) D.arch(c, x, h - 0.6, 1.2, 2.0, RD, LW * 0.6, true); D.fill(c, RD, 0, h - 0.8, w, 0.8); };
  pbox(g, 34, 6.5, 2.4, 0, 3.25, 0, { front: wall, side: RC, top: RD, ppu: 30 });
  const merl = [];
  for (let x = -16.6; x <= 16.7; x += 0.9) merl.push({ p: [x, 6.85, 1.05] });
  instIn(g, new THREE.CylinderGeometry(0.3, 0.3, 0.7, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), flat(RC), merl, 0.03);
  // la porta: torre con grande arco a sesto acuto e fila di chioschi bianchi
  pbox(g, 8, 11, 3.6, 0, 5.5, 0.8, { ppu: 40, side: RC, top: RD, front: (c, w, h) => {
    D.fill(c, RC, 0, 0, w, h);
    D.rect(c, 0.5, 0.5, w - 1, 1.5, RL, LW * 0.8); for (let x = 1; x < w - 1; x += 0.8) D.arch(c, x + 0.2, 1.9, 0.4, 1.1, RD, LW * 0.5, true);
    D.arch(c, w / 2, h, 4.0, 7.6, RL, LW, true); D.arch(c, w / 2, h, 3.0, 6.6, STYLE.navy, LW, true);
    for (const sx of [0.9, w - 1.7]) D.arch(c, sx + 0.4, h - 3, 0.8, 2.6, RD, LW * 0.6, true);
  } });
  const kiosks = []; for (let i = 0; i < 7; i++) kiosks.push({ p: [-3 + i, 11.5, 2.2] });
  instIn(g, new THREE.BoxGeometry(0.7, 1, 0.7), face(0.7, 1, (c, w, h) => { D.fill(c, STYLE.cream, 0, 0, w, h); D.arch(c, w / 2, h, 0.4, 0.7, STYLE.navy, LW * 0.5); }, 60), kiosks, 0.03);
  instIn(g, new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), flat(STYLE.cream), kiosks.map(k => ({ p: [k.p[0], 12.0, k.p[2]] })), 0.03);
  // torri ottagonali ai lati con il padiglione e la cupola bianca
  for (const sx of [-1, 1]) {
    const x = sx * 5.2;
    pcyl(g, 1.4, 1.6, 12, 8, x, 6, 1.2, (c, w, h) => { D.fill(c, RC, 0, 0, w, h); for (let y = 1; y < h; y += 2.2) D.line(c, 0, y, w, y, LW * 0.6, RD); for (let xx = 0.6; xx < w; xx += 1.2) D.arch(c, xx, 2.8, 0.4, 1.2, RD, LW * 0.5, true); }, { ppu: 24 });
    instIn(g, new THREE.CylinderGeometry(0.09, 0.09, 1.6, 6), flat(STYLE.cream), [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ p: [x + Math.cos(i / 8 * 6.283) * 1.1, 12.8, 1.2 + Math.sin(i / 8 * 6.283) * 1.1] })), 0.02);
    pmesh(g, new THREE.CylinderGeometry(1.5, 1.5, 0.25, 8), STYLE.cream, x, 13.7, 1.2, 0.03);
    const dm = pmesh(g, new THREE.SphereGeometry(1.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), STYLE.cream, x, 13.8, 1.2, 0.04); dm.scale.y = 1.25;
    pmesh(g, new THREE.ConeGeometry(0.1, 0.8, 6), INK, x, 15.6, 1.2, 0);
  }
  return g;
}
// Tempio del Loto: 27 petali di marmo in tre anelli, su un basamento con le vasche
function buildLotus() {
  const g = new THREE.Group();
  pcyl(g, 13, 13.6, 0.8, 9, 0, 0.4, 0, (c, w, h) => { D.fill(c, SL, 0, 0, w, h); for (let x = 1; x < w; x += 2) D.line(c, x, 0, x, h, LW * 0.4); }, { shade: false });
  const pools = []; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; pools.push({ p: [Math.cos(a) * 9.5, 0.82, Math.sin(a) * 9.5], ry: -a }); }
  instIn(g, new THREE.BoxGeometry(2.4, 0.06, 3.6), flat(STYLE.cobaltMid), pools, 0);
  const prof = [[0, 0], [0.9, 0.35], [1.25, 1.3], [1.05, 2.6], [0.55, 3.6], [0, 4.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const petal = new THREE.LatheGeometry(prof, 14, -0.62, 1.24);
  const pm = face(2, 4.2, (c, w, h) => { D.fill(c, STYLE.cream, 0, 0, w, h); for (let x = w * 0.15; x < w; x += w * 0.17) D.line(c, x, h * 0.1, x, h * 0.85, LW * 0.45, STYLE.cobaltLight); D.fill(c, STYLE.cobaltLight, 0, h * 0.85, w, h * 0.15); }, 60, 1.2);
  pm.side = THREE.DoubleSide;
  const ring = (n, rad, y, sc, tilt, off) => { const it = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + off; it.push({ p: [Math.sin(a) * rad, y, Math.cos(a) * rad], ry: a, rx: tilt, order: 'YXZ', s: [sc, sc, sc] }); } return it; };
  instIn(g, petal, pm, ring(9, 4.6, 0.8, 1.25, 0.5, 0), 0);          // petali aperti, piegati verso fuori
  instIn(g, petal, pm, ring(9, 3.4, 0.8, 1.45, 0.12, Math.PI / 9), 0);   // petali dritti
  instIn(g, petal, pm, ring(9, 1.6, 0.8, 1.6, -0.22, 0), 0);          // il bocciolo al centro
  return g;
}
// Qutb Minar: torre scanalata in cinque ordini, con i balconi su mensole
function buildQutub() {
  const g = new THREE.Group();
  pbox(g, 7, 0.5, 7, 0, 0.25, 0, { front: SM, side: SM, top: SC });
  const tiers = [[2.4, 1.95, 8.5], [1.95, 1.6, 6.5], [1.6, 1.3, 5.5], [1.3, 1.1, 3.5], [1.1, 0.9, 3.0]];
  let y = 0.5;
  tiers.forEach(([rb, rt, h], i) => {
    pcyl(g, rt, rb, h, 24, 0, y + h / 2, 0, (c, w, h2) => {
      D.fill(c, i % 2 ? SL : SC, 0, 0, w, h2);
      for (let x = 0; x < w; x += w / 24) { D.line(c, x, 0, x, h2, LW * 0.6); D.fill(c, i % 2 ? SC : SM, x + w / 96, 0, w / 96, h2); }
      for (const by of [h2 * 0.25, h2 * 0.5]) { D.rect(c, 0, by, w, 0.45, SL, LW * 0.6); D.letters(c, 0.2, by + 0.12, w - 0.4, 0.2); }
    }, { ppu: 26 });
    y += h;
    // balcone su mensole a nido d'ape
    pcyl(g, rt + 0.55, rt + 0.15, 0.6, 24, 0, y - 0.1, 0, (c, w, h2) => { D.fill(c, SL, 0, 0, w, h2); for (let x = 0.15; x < w; x += 0.3) D.arch(c, x, h2, 0.24, h2 * 0.7, SM, LW * 0.4); }, { ppu: 40 });
    pcyl(g, rt + 0.5, rt + 0.5, 0.35, 24, 0, y + 0.375, 0, (c, w, h2) => { D.fill(c, SC, 0, 0, w, h2); for (let x = 0.1; x < w; x += 0.25) D.line(c, x, 0, x, h2, LW * 0.4); }, { ppu: 40, shade: false });
  });
  pmesh(g, new THREE.SphereGeometry(0.8, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), SL, 0, y + 0.55, 0, 0.04);
  pmesh(g, new THREE.ConeGeometry(0.08, 0.9, 6), INK, 0, y + 1.6, 0, 0);
  return g;
}

const BUILD = { arco: buildArco, castello: buildCastello, duomo: buildDuomo, portaNuova: buildPortaNuova,
  solfar: buildSolfar, harpa: buildHarpa, hallgrims: buildHallgrims, perlan: buildPerlan,
  indiaGate: buildIndiaGate, redFort: buildRedFort, lotus: buildLotus, qutub: buildQutub };
for (const p of LEVEL.places) { const g = BUILD[p.id](); g.position.set(p.x, 0, p.z); scene.add(g); }

/* ===== vie trasversali: asfalto, strisce pedonali, semaforo e cartello ===== */
const roadMat = tiled(4.6, 8, (g, w, h) => {
  D.fill(g, STYLE.road, 0, 0, w, h);
  D.line(g, 0.08, -0.2, 0.08, h + 0.2, LW * 2); D.line(g, w - 0.08, -0.2, w - 0.08, h + 0.2, LW * 2);
  for (const y0 of [0.6, 3.4, 6.2]) D.rect(g, w / 2 - 0.08, y0, 0.16, 1.3, STYLE.cream, LW * 0.6);
  for (let i = 0; i < 6; i++) { const x = 0.4 + inkRand() * (w - 0.8), y = 0.3 + inkRand() * (h - 0.6); D.line(g, x, y, x + 0.3 + inkRand() * 0.5, y + (inkRand() - 0.5) * 0.4, LW * 0.6); }
}, 40, 1, 74 / 8);
const zebraMat = face(4.6, 2.9, (g, w, h) => { D.fill(g, STYLE.road, 0, 0, w, h); for (let z = 0.2; z < h - 0.1; z += 0.45) D.rect(g, 0.5, z, w - 1, 0.24, STYLE.cream, LW * 0.7); }, 56, 0);
const trafficLights = [];
function crossStreet(cx) {
  const g = new THREE.Group(); g.position.set(cx, 0, 0); scene.add(g);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 74), roadMat); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.013, -18); g.add(road);
  const zebra = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.9), zebraMat); zebra.rotation.x = -Math.PI / 2; zebra.position.set(0, 0.02, 0); g.add(zebra);
  const px = -2.65, pz = -1.55;
  pmesh(g, new THREE.CylinderGeometry(0.055, 0.07, 3.1, 8), INK, px, 1.55, pz, 0);
  pbox(g, 0.3, 0.7, 0.26, px, 2.78, pz + 0.08, { ppu: 90, side: INK, top: INK, front: (c, w, h) => { D.fill(c, INK, 0, 0, w, h); for (const y of [0.15, 0.35, 0.55]) D.shape(c, null, LW * 0.6, () => c.arc(w / 2, y, 0.1, Math.PI, 0)); } });
  const bulb = (col, y) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.075, 16), new THREE.MeshBasicMaterial({ color: cityColor(col) })); m.position.set(px, y, pz + 0.215); g.add(m); return m; };
  trafficLights.push({ red: bulb(STYLE.signalRed, 2.98), amber: bulb(Y, 2.78), green: bulb(STYLE.signalGreen, 2.58), phase: R(0, 6) });
  const sx = 2.65;
  pmesh(g, new THREE.CylinderGeometry(0.045, 0.055, 2.6, 8), INK, sx, 1.3, pz, 0);
  pbox(g, 0.55, 0.55, 0.06, sx, 2.45, pz, { ppu: 120, side: INK, top: INK, front: (c, w, h) => {
    D.fill(c, STYLE.cobalt, 0, 0, w, h);
    D.poly(c, [[w / 2, 0.06], [w - 0.06, h - 0.07], [0.06, h - 0.07]], STYLE.cream, LW * 0.6);
    D.circle(c, w / 2 + 0.01, 0.2, 0.03, INK, 0); D.line(c, w / 2, 0.24, w / 2 - 0.02, 0.36, 0.025);
    D.line(c, w / 2 - 0.02, 0.36, w / 2 - 0.07, 0.45, 0.022); D.line(c, w / 2 - 0.02, 0.36, w / 2 + 0.04, 0.45, 0.022);
    D.line(c, w / 2, 0.27, w / 2 + 0.06, 0.32, 0.02); D.line(c, w / 2, 0.27, w / 2 - 0.06, 0.31, 0.02);
  } });
}
for (const cr of LEVEL.crossings) crossStreet(cr.x);

/* ===== fermata del bus e ufficio ===== */
function busStop() {
  const g = new THREE.Group();
  pbox(g, 3.8, 0.14, 1.7, 0, 0.07, 0, { front: STYLE.cobaltDark, side: STYLE.cobaltDark, top: STYLE.cobaltMid });
  pbox(g, 3.9, 0.18, 1.85, 0, 2.65, 0, { front: (c, w, h) => { D.fill(c, INK, 0, 0, w, h); D.fill(c, Y, 0.1, h - 0.06, w - 0.2, 0.03); }, side: INK, top: INK, ppu: 60 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.1), face(3.3, 2.1, (c, w, h) => {
    D.fill(c, STYLE.glass, 0, 0, w, h);
    for (let i = 0; i < 3; i++) D.line(c, 0.35 + i * 0.6, 0.4, 0.1 + i * 0.6, 1.0, LW * 0.5, STYLE.glassLine);
    D.rect(c, w - 1.25, 0.25, 1.05, 1.5, Y, LW);
    D.circle(c, w - 0.72, 0.72, 0.22, STYLE.sky, LW * 0.7); D.letters(c, w - 1.12, 1.15, 0.8, 0.09); D.letters(c, w - 1.12, 1.35, 0.6, 0.09);
  }, 64, 1));
  back.position.set(0, 1.4, -0.75); g.add(back);
  pbox(g, 2.2, 0.1, 0.45, 0, 0.55, -0.35, { front: STYLE.cobaltLight, side: STYLE.cobaltLight, top: STYLE.cobaltLight });
  for (const x of [-0.9, 0.9]) pmesh(g, new THREE.BoxGeometry(0.06, 0.5, 0.06), INK, x, 0.3, -0.35, 0);
  for (const x of [-1.7, 1.7]) pmesh(g, new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), INK, x, 1.3, 0.7, 0);
  pmesh(g, new THREE.CylinderGeometry(0.05, 0.06, 2.9, 8), INK, 2.25, 1.45, 0.6, 0);
  pbox(g, 0.6, 0.8, 0.08, 2.25, 2.55, 0.6, { ppu: 120, side: INK, top: INK, front: (c, w, h) => {
    D.fill(c, Y, 0, 0, w, h);
    c.fillStyle = INK; c.font = '800 0.22px Syne, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BUS', w / 2, 0.22);
    D.rect(c, 0.1, 0.42, w - 0.2, 0.28, INK, 0); c.fillStyle = Y; c.font = '700 0.18px Space Grotesk, sans-serif'; c.fillText('94', w / 2, 0.57);
  } });
  return g;
}
function office() {
  const g = new THREE.Group();
  pbox(g, 5.8, 6.8, 3.8, 0, 3.4, 0, { ppu: 52, side: paintSide(STYLE.cobaltMid), top: paintRoof, front: (c, w, h) => {
    D.fill(c, STYLE.cobaltLight, 0, 0, w, h);
    D.rect(c, 0, h - 1.2, w, 1.2, STYLE.cobaltDark, LW);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
      const x = w / 2 - 1.65 + k * 1.65 - 0.62, y = h - (2.3 + r * 2.1) - 0.78;
      D.rect(c, x, y, 1.25, 1.55, Y, LW); D.line(c, x + 0.62, y, x + 0.62, y + 1.55, LW * 0.6); D.line(c, x, y + 0.9, x + 1.25, y + 0.9, LW * 0.6);
      D.rect(c, x + 0.15, y + 1.2, 0.95, 0.07, INK, 0); D.rect(c, x + 0.25, y + 0.95, 0.32, 0.25, INK, 0);
      if (inkRand() < 0.5) { D.circle(c, x + 0.88, y + 1.0, 0.08, INK, 0); D.rect(c, x + 0.79, y + 1.08, 0.18, 0.13, INK, 0); }
    }
    D.rect(c, w / 2 - 1.2, h - 1.62, 2.4, 0.42, Y, LW);
    c.fillStyle = INK; c.font = '800 0.28px Syne, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('UFFICI', w / 2, h - 1.41);
    D.arch(c, w / 2, h, 1.35, 1.05, Y, LW); D.line(c, w / 2, h - 0.9, w / 2, h, LW * 0.6);
    D.fill(c, INK, 0, 0, w, 0.22); D.marks(c, w, h, 14);
  } });
  pbox(g, 6.1, 0.28, 4.1, 0, 6.94, 0, { front: INK, side: INK, top: INK });
  return g;
}
const busGroup = withBlue(busStop); busGroup.position.set(LEVEL.events[0].x, 0, -4.75); scene.add(busGroup);
if (!isMonument(LEVEL.events[0].x)) ROW.front(LEVEL.events[0].x, -7.8, 6.2, 4);   // edificio dietro la pensilina, se non c'è un monumento
const officeGroup = withBlue(office); officeGroup.position.set(LEVEL.events[1].x, 0, -5.8); scene.add(officeGroup);

/* traguardo */
const finish = new THREE.Group(); scene.add(finish);
for (const dx of [-1.8, 1.8]) pmesh(finish, new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), INK, LEVEL.end + dx, 1.6, -1.7, 0);
const bannerCv = document.createElement('canvas'); bannerCv.width = 512; bannerCv.height = 128;
const bannerTex = new THREE.CanvasTexture(bannerCv); bannerTex.colorSpace = THREE.SRGBColorSpace;
const drawBanner = () => { const b = bannerCv.getContext('2d'); b.fillStyle = INK; b.fillRect(0, 0, 512, 128); b.strokeStyle = Y; b.lineWidth = 10; b.strokeRect(6, 6, 500, 116); b.fillStyle = Y; b.font = '800 62px Syne, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('ARRIVO', 256, 66); bannerTex.needsUpdate = true; };
drawBanner(); document.fonts && document.fonts.ready.then(drawBanner);
const banner = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: bannerTex })); banner.position.set(LEVEL.end, 2.9, -1.68); finish.add(banner);

/* tram moderno a pianale ribassato, vetrate continue e muso arrotondato */
const tram = new THREE.Group(); scene.add(tram);
withBlue(() => {
const L = 12, H = 2.25, Dd = 2.2;
const side = (c, w, h) => {
  D.fill(c, STYLE.cobalt, 0, 0, w, h);
  D.rect(c, 0.15, 0.3, w - 0.3, 1.05, STYLE.navy, LW);
  for (let x = 0.15; x < w - 0.3; x += 1.5) {
    D.line(c, x, 0.3, x, 1.35, LW * 0.8);
    if (rand() < 0.55) { const px = x + R(0.3, 1.1); D.circle(c, px, 0.85, 0.14, STYLE.yellow, LW * 0.5); D.shape(c, STYLE.yellow, LW * 0.5, () => { c.moveTo(px - 0.3, 1.35); c.quadraticCurveTo(px, 0.95, px + 0.3, 1.35); c.closePath(); }); }
  }
  for (const dx of [w * 0.22, w * 0.58]) { D.rect(c, dx, 0.3, 0.9, h - 0.38, STYLE.navy, LW); D.line(c, dx + 0.45, 0.3, dx + 0.45, h - 0.08, LW * 0.7); }
  D.fill(c, STYLE.cream, 0, 1.55, w, 0.1); D.fill(c, INK, 0, h - 0.12, w, 0.12);
};
pbox(tram, L, H, Dd, 0, 0.35 + H / 2, 0, { ppu: 48, front: side, side: STYLE.cobalt });
for (const sx of [-1, 1]) {
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(Dd / 2, Dd / 2, H, 18, 1, false, 0, Math.PI), [face(3.5, H, (c, w, h) => { D.fill(c, STYLE.cobalt, 0, 0, w, h); D.rect(c, 0.3, 0.25, w - 0.6, 1.0, STYLE.navy, LW); D.fill(c, INK, 0, h - 0.12, w, 0.12); D.circle(c, 0.45, 1.6, 0.1, STYLE.yellow, LW * 0.5); D.circle(c, w - 0.45, 1.6, 0.1, STYLE.yellow, LW * 0.5); }, 48, 0), flat(STYLE.cobaltDark), flat(STYLE.cobaltDark)]);
  nose.scale.set(1, 1, 0.55); nose.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2; nose.position.set(sx * L / 2, 0.35 + H / 2, 0); tram.add(nose); hull(nose, 0.05);
}
pbox(tram, L - 0.3, 0.35, Dd - 0.2, 0, 0.175, 0, { front: INK, side: INK });
pbox(tram, 3, 0.3, 1.4, 0, 0.35 + H + 0.15, 0, { front: STYLE.cobaltDark, side: STYLE.cobaltDark });
const pant = pmesh(tram, new THREE.BoxGeometry(1.4, 0.05, 0.05), INK, 0.3, 3.4, 0, 0); pant.rotation.z = 0.5;
});
tram.position.set(LEVEL.end + 30, 0, -2.75);
tram.visible = !!CITY.tram;   // il tram passa solo a Milano

/* costruisce gli alberi */
instanced(new THREE.CylinderGeometry(0.7, 1, 1, 6).translate(0, 0.5, 0), flat(INK), segs);
leaves.forEach((list, k) => instanced(new THREE.PlaneGeometry(1, 1), leafMats[k], list));

/* ===== segnale dell'evento ===== */
function makeMarker() {
  const g = new THREE.Group();
  const ink = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.92, 32), flat(INK)); ink.rotation.x = -Math.PI / 2; ink.position.y = 0.04; g.add(ink);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.86, 32), flat(Y)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  const arrow = pmesh(g, new THREE.ConeGeometry(0.32, 0.68, 4), Y, 0, 2.9, 0, 0.04); arrow.rotation.x = Math.PI;
  g.userData = { ring: g, arrow }; return g;
}
const markers = withBlue(() => LEVEL.events.map(ev => { const m = makeMarker(); m.position.set(ev.x, 0, 0); scene.add(m); return m; }));

/* =====================================================================
   PERSONAGGIO 2D: disegnato a china come il resto della città, su un
   foglio piatto che guarda sempre la camera (stessi vestiti della base).
   Camminata in 8 disegni; da fermo e durante gli eventi il tratto "vibra".
   ===================================================================== */
const HERO_W = 1.4, HERO_H = 2.6, HLW = 0.04, WALK_N = 24, SETTLE = [0.85, 0.65, 0.45, 0.25, 0.1];
function capsule(g, a, b, ra, rb, c, lw = HLW) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6, nx = -dy / L, ny = dx / L, tn = Math.atan2(ny, nx);
  D.shape(g, c, lw, () => { g.moveTo(a[0] + nx * ra, a[1] + ny * ra); g.lineTo(b[0] + nx * rb, b[1] + ny * rb); g.arc(b[0], b[1], rb, tn, tn - Math.PI, true); g.lineTo(a[0] - nx * ra, a[1] - ny * ra); g.arc(a[0], a[1], ra, tn + Math.PI, tn, true); g.closePath(); });
}
function rrect(g, x, y, w, h, r, c, lw = HLW) {
  D.shape(g, c, lw, () => { g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); });
}
// di profilo, rivolto a destra; ph = fase della camminata
// amp: ampiezza del passo (1 = camminata piena, 0 = fermo), per partire e fermarsi senza scatti
let NOPACK = false, FEMALE = false; // FEMALE: la protagonista (capelli lunghi raccolti)
let NOPACK_ = 0; // senza zaino: posato sull'hub o persone di sfondo
function drawSide(g, ph, walking, amp = 1) {
  if (!walking) amp = 0;
  const P = STYLE.person, GROUND = 2.55, LT = 0.55, LS = 0.5, BOOT = 0.1, A = 0.46 * amp;
  const legAt = psi => { const a = A * Math.sin(psi), k = 0.04 + (0.85 * Math.max(0, Math.cos(psi)) ** 2 - 0.04) * amp; return { a, s: a - k }; };
  const nearL = legAt(ph), farL = legAt(ph + Math.PI), drop = l => LT * Math.cos(l.a) + LS * Math.cos(l.s);
  const hx = 0.64, hy = GROUND - BOOT - Math.max(drop(nearL), drop(farL));
  const sx = hx + 0.04 + 0.05 * amp, sy = hy - 0.56, hdx = sx + 0.06, hdy = sy - 0.32;
  const boot = (ank, s, body, sole) => {
    g.save(); g.translate(ank[0], ank[1]); g.rotate(-s * (s < 0 ? 0.6 : 0.3));
    D.poly(g, [[-0.07, -0.07], [0.07, -0.05], [0.23, 0], [0.26, 0.06], [0.25, 0.1], [-0.09, 0.1], [-0.09, 0]], body, HLW);
    D.poly(g, [[-0.09, 0.06], [0.255, 0.06], [0.25, 0.11], [-0.09, 0.11]], sole, HLW * 0.8);
    g.restore();
  };
  const leg = (l, bootC, soleC) => {
    const k = [hx + LT * Math.sin(l.a), hy + LT * Math.cos(l.a)], an = [k[0] + LS * Math.sin(l.s), k[1] + LS * Math.cos(l.s)];
    capsule(g, [hx, hy], k, 0.1, 0.086, INK); capsule(g, k, an, 0.086, 0.07, INK); boot(an, l.s, bootC, soleC);
    D.line(g, k[0] - 0.03, k[1] - 0.14, k[0] + 0.02, k[1] - 0.03, 0.02, STYLE.cobaltDark);
  };
  const arm = (psi, sleeve, cuff, skin) => {
    const u = (0.03 + 0.39 * amp) * Math.sin(psi), f = u + 0.18 + 0.06 + (0.35 * Math.max(0, Math.sin(psi)) - 0.06) * amp;
    const sh = [sx, sy + 0.06], el = [sh[0] + 0.38 * Math.sin(u), sh[1] + 0.38 * Math.cos(u)], wr = [el[0] + 0.32 * Math.sin(f), el[1] + 0.32 * Math.cos(f)];
    capsule(g, sh, el, 0.078, 0.07, sleeve); capsule(g, el, wr, 0.07, 0.062, sleeve);
    capsule(g, wr, [wr[0] + 0.025 * Math.sin(f), wr[1] + 0.025 * Math.cos(f)], 0.066, 0.066, cuff, HLW * 0.8);
    D.circle(g, wr[0] + 0.075 * Math.sin(f), wr[1] + 0.075 * Math.cos(f), 0.064, skin);
  };
  arm(ph, STYLE.cobaltDark, STYLE.cobaltMid, P.neck);          // braccio lontano, più scuro
  leg(farL, STYLE.navy, STYLE.cobaltMid);                              // gamba lontana
  leg(nearL, P.boots, P.sole);
  // zaino giallo sulla schiena
  const bx = sx - 0.5, by = sy - 0.02, bw = 0.34, bh = hy - sy - 0.02;
  if (!NOPACK) {
  rrect(g, bx, by, bw, bh, 0.09, P.backpack);
  rrect(g, bx - 0.05, by + bh * 0.42, 0.17, bh * 0.42, 0.05, P.pocket);
  D.shape(g, INK, HLW, () => { g.moveTo(bx, by + 0.18); g.lineTo(bx, by + 0.09); g.quadraticCurveTo(bx, by, bx + 0.09, by); g.lineTo(bx + bw - 0.04, by); g.lineTo(bx + bw - 0.02, by + 0.2); g.closePath(); });
  D.rect(g, bx + 0.05, by + 0.18, 0.07, 0.045, STYLE.cream, HLW * 0.6);
  // le piante del Bionomad che spuntano dallo zaino: chiare, si leggono anche nella sagoma
  { const px = bx + bw * 0.45, py = by + 0.02, sw = 0.05 * Math.sin(ph) * amp, B = STYLE.person.bionomad || '#e3e89c';
    const lf = (ax, ay, tx, ty, c1x, c1y, c2x, c2y) => D.shape(g, B, HLW * 0.6, () => { g.moveTo(ax, ay); g.quadraticCurveTo(c1x, c1y, tx, ty); g.quadraticCurveTo(c2x, c2y, ax, ay); });
    D.line(g, px, py, px + sw, py - 0.3, 0.03, B);
    D.line(g, px - 0.06, py, px - 0.1 + sw * 0.6, py - 0.2, 0.025, B);
    lf(px + sw * 0.5, py - 0.14, px - 0.3, py - 0.14, px - 0.2, py - 0.34, px - 0.14, py - 0.06);
    lf(px + sw, py - 0.26, px + 0.34, py - 0.28, px + 0.2, py - 0.5, px + 0.18, py - 0.16);
    lf(px + sw, py - 0.3, px + sw * 1.4 - 0.04, py - 0.56, px - 0.12, py - 0.44, px + 0.1, py - 0.42); }
  }
  // giacca aperta sulla felpa, cappuccio dietro il collo
  D.poly(g, [[hx - 0.2, hy + 0.08], [sx - 0.19, sy + 0.08], [sx - 0.12, sy - 0.03], [sx + 0.1, sy - 0.02], [sx + 0.18, sy + 0.2], [hx + 0.22, hy + 0.04], [hx + 0.23, hy + 0.13], [hx - 0.2, hy + 0.15]], P.jacket);
  D.poly(g, [[sx + 0.1, sy], [sx + 0.18, sy + 0.2], [hx + 0.22, hy + 0.04], [hx + 0.14, hy + 0.07], [sx + 0.05, sy + 0.08]], P.hoodie, HLW * 0.9);
  D.line(g, hx - 0.06, hy - 0.12, hx + 0.08, hy - 0.13, 0.022);
  D.shape(g, P.hoodie, HLW, () => g.ellipse(sx - 0.07, sy - 0.02, 0.12, 0.07, -0.3, 0, Math.PI * 2));
  // collo e testa
  D.poly(g, [[hdx - 0.07, sy + 0.02], [hdx - 0.05, hdy + 0.1], [hdx + 0.06, hdy + 0.12], [hdx + 0.05, sy]], P.neck, HLW * 0.8);
  D.shape(g, P.skin, HLW, () => g.ellipse(hdx, hdy, 0.17, 0.2, 0, 0, Math.PI * 2));
  D.poly(g, [[hdx + 0.15, hdy - 0.03], [hdx + 0.23, hdy + 0.06], [hdx + 0.15, hdy + 0.08]], P.skin, HLW * 0.8);
  D.shape(g, P.skin, HLW * 0.8, () => g.ellipse(hdx - 0.03, hdy + 0.02, 0.04, 0.055, 0, 0, Math.PI * 2));
  D.line(g, hdx + 0.1, hdy - 0.02, hdx + 0.1, hdy + 0.03, 0.032);
  D.line(g, hdx + 0.05, hdy - 0.085, hdx + 0.15, hdy - 0.075, 0.03);
  D.line(g, hdx + 0.09, hdy + 0.125, hdx + 0.15, hdy + 0.118, 0.02);
  D.shape(g, INK, HLW, () => { g.moveTo(hdx + 0.14, hdy - 0.1); g.lineTo(hdx + 0.23, hdy - 0.21); g.quadraticCurveTo(hdx + 0.14, hdy - 0.31, hdx + 0.01, hdy - 0.26); g.quadraticCurveTo(hdx - 0.19, hdy - 0.26, hdx - 0.2, hdy - 0.01); g.lineTo(hdx - 0.16, hdy + 0.15); g.lineTo(hdx - 0.07, hdy + 0.1); g.lineTo(hdx - 0.07, hdy - 0.05); g.quadraticCurveTo(hdx + 0.04, hdy - 0.11, hdx + 0.14, hdy - 0.1); g.closePath(); });
  if (FEMALE) {
    // coda di cavallo che scende dietro la nuca, elastico corallo
    D.shape(g, INK, HLW, () => { g.moveTo(hdx - 0.12, hdy - 0.21); g.quadraticCurveTo(hdx - 0.38, hdy - 0.12, hdx - 0.31, hdy + 0.12); g.quadraticCurveTo(hdx - 0.27, sy + 0.06, hdx - 0.37, sy + 0.16); g.quadraticCurveTo(hdx - 0.17, sy + 0.04, hdx - 0.17, hdy + 0.08); g.closePath(); });
    D.circle(g, hdx - 0.22, hdy - 0.13, 0.045, '#e8604b', HLW * 0.6);
  }
  D.line(g, hdx - 0.12, hdy - 0.17, hdx - 0.02, hdy - 0.21, 0.02, STYLE.cobaltMid); D.line(g, hdx + 0.03, hdy - 0.21, hdx + 0.13, hdy - 0.2, 0.02, STYLE.cobaltMid);
  // maschera del BIONOMAD su naso e bocca, elastico dietro la testa, tubo che scende allo zaino
  D.line(g, hdx + 0.09, hdy + 0.05, hdx - 0.16, hdy - 0.02, 0.022);
  if (!NOPACK) { g.strokeStyle = INK; g.lineWidth = 0.06; g.beginPath(); g.moveTo(hdx + 0.15, hdy + 0.2); g.quadraticCurveTo(hdx - 0.02, sy + 0.12, bx + bw * 0.55, by + 0.03); g.stroke();
  g.strokeStyle = STYLE.person.bionomad || '#9cbc8a'; g.lineWidth = 0.032; g.beginPath(); g.moveTo(hdx + 0.15, hdy + 0.2); g.quadraticCurveTo(hdx - 0.02, sy + 0.12, bx + bw * 0.55, by + 0.03); g.stroke(); }
  D.poly(g, [[hdx + 0.07, hdy + 0.03], [hdx + 0.22, hdy + 0.02], [hdx + 0.26, hdy + 0.12], [hdx + 0.15, hdy + 0.2], [hdx + 0.06, hdy + 0.14]], STYLE.person.bionomad || '#eef0cf', HLW);
  D.circle(g, hdx + 0.2, hdy + 0.13, 0.05, '#e3e89c', HLW * 0.9); D.circle(g, hdx + 0.2, hdy + 0.13, 0.018, INK, 0);
  // cinghia sopra la spalla, poi il braccio vicino
  if (!NOPACK) { g.strokeStyle = INK; g.lineWidth = 0.05; g.beginPath(); g.moveTo(sx - 0.17, sy + 0.03); g.quadraticCurveTo(sx - 0.02, sy - 0.08, sx + 0.07, sy + 0.08); g.lineTo(sx + 0.03, sy + 0.46); g.stroke(); }
  arm(ph + Math.PI, P.jacket, P.hoodie, P.skin);
}
// di spalle, per gli eventi sullo zaino
function drawBack(g) {
  const P = STYLE.person, cx = 0.7, GROUND = 2.55, hy = GROUND - 0.1 - 1.04, sy = hy - 0.56, hdy = sy - 0.32;
  for (const s of [-1, 1]) {
    capsule(g, [cx + s * 0.1, hy], [cx + s * 0.1, hy + 0.53], 0.1, 0.088, INK); capsule(g, [cx + s * 0.1, hy + 0.53], [cx + s * 0.1, GROUND - 0.12], 0.088, 0.075, INK);
    rrect(g, cx + s * 0.1 - 0.09, GROUND - 0.17, 0.18, 0.13, 0.04, P.boots); D.rect(g, cx + s * 0.1 - 0.095, GROUND - 0.06, 0.19, 0.05, P.sole, HLW * 0.7);
  }
  for (const s of [-1, 1]) {
    const sh = [cx + s * 0.25, sy + 0.08], el = [cx + s * 0.3, sy + 0.45], wr = [cx + s * 0.31, sy + 0.76];
    capsule(g, sh, el, 0.078, 0.07, P.jacket); capsule(g, el, wr, 0.07, 0.062, P.jacket);
    capsule(g, wr, [wr[0], wr[1] + 0.025], 0.066, 0.066, P.hoodie, HLW * 0.8); D.circle(g, wr[0], wr[1] + 0.09, 0.064, P.skin);
  }
  D.poly(g, [[cx - 0.24, hy + 0.14], [cx - 0.26, sy + 0.1], [cx - 0.18, sy - 0.02], [cx + 0.18, sy - 0.02], [cx + 0.26, sy + 0.1], [cx + 0.24, hy + 0.14]], P.jacket);
  D.shape(g, P.hoodie, HLW, () => g.ellipse(cx, sy - 0.01, 0.16, 0.07, 0, 0, Math.PI * 2));
  D.rect(g, cx - 0.06, hdy + 0.1, 0.12, sy - hdy - 0.08, P.neck, HLW * 0.8);
  for (const s of [-1, 1]) D.shape(g, P.skin, HLW * 0.8, () => g.ellipse(cx + s * 0.17, hdy + 0.03, 0.04, 0.055, 0, 0, Math.PI * 2));
  D.shape(g, INK, HLW, () => g.ellipse(cx, hdy - 0.01, 0.18, 0.22, 0, 0, Math.PI * 2));
  if (FEMALE) { D.shape(g, INK, HLW, () => { g.moveTo(cx - 0.18, hdy + 0.02); g.lineTo(cx - 0.21, sy + 0.14); g.quadraticCurveTo(cx, sy + 0.24, cx + 0.21, sy + 0.14); g.lineTo(cx + 0.18, hdy + 0.02); g.closePath(); }); D.rect(g, cx - 0.09, hdy + 0.06, 0.18, 0.05, '#e8604b', HLW * 0.6); }
  D.line(g, cx - 0.08, hdy - 0.15, cx - 0.02, hdy - 0.05, 0.02, STYLE.cobaltMid); D.line(g, cx + 0.05, hdy - 0.17, cx + 0.1, hdy - 0.08, 0.02, STYLE.cobaltMid);
  const bx = cx - 0.22, by = sy + 0.04, bw = 0.44, bh = 0.58;
  for (const s of [-1, 1]) D.line(g, cx + s * 0.16, by + 0.04, cx + s * 0.2, sy - 0.03, 0.05);
  // elastico della maschera dietro la testa e tubo che scende dal lato
  D.line(g, cx - 0.17, hdy + 0.04, cx + 0.17, hdy + 0.06, 0.026, '#eef0cf');
  g.strokeStyle = INK; g.lineWidth = 0.06; g.beginPath(); g.moveTo(cx + 0.17, hdy + 0.12); g.quadraticCurveTo(cx + 0.24, sy, cx + 0.08, by + 0.03); g.stroke();
  g.strokeStyle = STYLE.person.bionomad || '#9cbc8a'; g.lineWidth = 0.032; g.beginPath(); g.moveTo(cx + 0.17, hdy + 0.12); g.quadraticCurveTo(cx + 0.24, sy, cx + 0.08, by + 0.03); g.stroke();
  rrect(g, bx, by, bw, bh, 0.1, P.backpack);
  D.shape(g, INK, HLW, () => { g.moveTo(bx, by + 0.2); g.lineTo(bx, by + 0.1); g.quadraticCurveTo(bx, by, bx + 0.1, by); g.lineTo(bx + bw - 0.1, by); g.quadraticCurveTo(bx + bw, by, bx + bw, by + 0.1); g.lineTo(bx + bw, by + 0.2); g.quadraticCurveTo(cx, by + 0.27, bx, by + 0.2); g.closePath(); });
  rrect(g, cx - 0.15, by + 0.3, 0.3, 0.22, 0.05, P.pocket);
  for (const s of [-1, 1]) D.rect(g, cx + s * 0.1 - 0.035, by + 0.2, 0.07, 0.05, STYLE.cream, HLW * 0.6);
  D.line(g, cx - 0.1, by + 0.41, cx + 0.1, by + 0.41, 0.018);
}
// di spalle, inquadratura sullo zaino (come nel prototipo) durante le azioni: sullo zaino si vede
// cosa succede quando il giocatore usa i comandi (o: water, air, light 0..1, tempC, tempOk,
// irrigating, venting, press 0..1, turn, action, t)
function drawBackCare(g, o) {
  const P = STYLE.person, cx = 0.7, GROUND = 2.55, hy = GROUND - 0.1 - 1.04, sy = hy - 0.56, hdy = sy - 0.32;
  for (const s of [-1, 1]) {
    capsule(g, [cx + s * 0.1, hy], [cx + s * 0.1, hy + 0.53], 0.1, 0.088, INK); capsule(g, [cx + s * 0.1, hy + 0.53], [cx + s * 0.1, GROUND - 0.12], 0.088, 0.075, INK);
    rrect(g, cx + s * 0.1 - 0.09, GROUND - 0.17, 0.18, 0.13, 0.04, P.boots);
  }
  // braccio sinistro lungo il fianco
  { const sh = [cx - 0.25, sy + 0.08], el = [cx - 0.3, sy + 0.45], wr = [cx - 0.31, sy + 0.76];
    capsule(g, sh, el, 0.078, 0.07, P.jacket); capsule(g, el, wr, 0.07, 0.062, P.jacket); D.circle(g, wr[0], wr[1] + 0.09, 0.064, P.skin); }
  D.poly(g, [[cx - 0.24, hy + 0.14], [cx - 0.26, sy + 0.1], [cx - 0.18, sy - 0.02], [cx + 0.18, sy - 0.02], [cx + 0.26, sy + 0.1], [cx + 0.24, hy + 0.14]], P.jacket);
  D.rect(g, cx - 0.06, hdy + 0.1, 0.12, sy - hdy - 0.08, P.neck, HLW * 0.8);
  for (const s of [-1, 1]) D.shape(g, P.skin, HLW * 0.8, () => g.ellipse(cx + s * 0.17, hdy + 0.03, 0.04, 0.055, 0, 0, Math.PI * 2));
  D.shape(g, INK, HLW, () => g.ellipse(cx, hdy - 0.01, 0.18, 0.22, 0, 0, Math.PI * 2));
  if (FEMALE) { D.shape(g, INK, HLW, () => { g.moveTo(cx - 0.18, hdy + 0.02); g.lineTo(cx - 0.21, sy + 0.14); g.quadraticCurveTo(cx, sy + 0.24, cx + 0.21, sy + 0.14); g.lineTo(cx + 0.18, hdy + 0.02); g.closePath(); }); D.rect(g, cx - 0.09, hdy + 0.06, 0.18, 0.05, '#e8604b', HLW * 0.6); }
  D.line(g, cx - 0.17, hdy + 0.04, cx + 0.17, hdy + 0.06, 0.026, '#eef0cf');
  // lo zaino BIONOMAD, un po' più grande per leggere i dettagli
  const bw = 0.5, bh = 0.66, bx = cx - bw / 2, by = sy + 0.0;
  for (const s of [-1, 1]) D.line(g, cx + s * 0.18, by + 0.04, cx + s * 0.2, sy - 0.03, 0.05);
  g.strokeStyle = INK; g.lineWidth = 0.06; g.beginPath(); g.moveTo(cx + 0.17, hdy + 0.12); g.quadraticCurveTo(cx + 0.26, sy - 0.04, cx + 0.12, by + 0.02); g.stroke();
  g.strokeStyle = STYLE.person.bionomad || '#9cbc8a'; g.lineWidth = 0.032; g.beginPath(); g.moveTo(cx + 0.17, hdy + 0.12); g.quadraticCurveTo(cx + 0.26, sy - 0.04, cx + 0.12, by + 0.02); g.stroke();
  rrect(g, bx, by, bw, bh, 0.08, P.backpack);
  // finestra di vetro con la pianta; in alto la striscia della lampada
  const wx = bx + 0.05, wy = by + 0.07, ww = bw - 0.1, wh = 0.32;
  const lit = o.light > 0.08;
  D.rect(g, wx, wy, ww, wh, lit ? '#e3e89c' : '#18443a', HLW);
  if (lit) for (let i = 0; i < 4; i++) { const lx = wx + 0.05 + i * (ww - 0.1) / 3; D.poly(g, [[lx - 0.015, wy + 0.04], [lx + 0.015, wy + 0.04], [lx + 0.05 * o.light, wy + 0.04 + 0.2 * o.light], [lx - 0.05 * o.light, wy + 0.04 + 0.2 * o.light]], '#eef0cf', 0); }
  D.rect(g, wx + 0.02, wy + 0.01, ww - 0.04, 0.035, lit ? '#eef0cf' : '#2f6b58', HLW * 0.6);
  // terra: più scura quando è bagnata; foglie che si piegano se l'aria è viziata
  D.rect(g, wx + 0.01, wy + wh - 0.07, ww - 0.02, 0.07, o.water > 0.4 ? '#10342b' : '#5d9478', HLW * 0.5);
  const lean = o.air < 0.4 ? 0.35 : 0;
  for (const [lx, h, a] of [[0.06, 0.15, -0.5], [0.13, 0.2, -0.15], [0.2, 0.18, 0.25], [0.28, 0.14, 0.6]]) {
    const x0 = wx + lx + 0.02, y0 = wy + wh - 0.07;
    D.shape(g, lit ? '#2f6b58' : '#9cbc8a', HLW * 0.6, () => { g.moveTo(x0, y0); g.quadraticCurveTo(x0 + Math.sin(a + lean) * h * 0.9 - 0.03, y0 - h * 0.6, x0 + Math.sin(a + lean) * h, y0 - h); g.quadraticCurveTo(x0 + Math.sin(a + lean) * h * 0.4 + 0.04, y0 - h * 0.5, x0, y0); g.closePath(); });
  }
  // irrigazione: barra con gli ugelli e acqua che scende
  D.line(g, wx + 0.03, wy + 0.07, wx + ww - 0.03, wy + 0.07, 0.014, INK);
  if (o.irrigating) for (let i = 0; i < 12; i++) { const dx = wx + 0.04 + (i % 6) * (ww - 0.08) / 5, dy = wy + 0.08 + ((o.t * 1.8 + i * 0.37) % 1) * (wh - 0.16); D.shape(g, '#eef0cf', HLW * 0.4, () => g.ellipse(dx, dy, 0.009, 0.02, 0, 0, Math.PI * 2)); }
  // aria viziata: polvere nel vetro; con la ventola le righe dell'aria la portano via
  if (o.air < 0.5) for (let i = 0; i < 14; i++) D.circle(g, wx + 0.03 + (i * 0.113) % (ww - 0.06), wy + 0.1 + (i * 0.067) % (wh - 0.2), 0.007, INK, 0);
  if (o.venting) for (let i = 0; i < 4; i++) { const yy = wy + 0.1 + i * 0.045, sh = (o.t * 1.6 + i * 0.27) % 1; D.line(g, wx + 0.02 + sh * (ww - 0.12), yy, wx + 0.1 + sh * (ww - 0.12), yy, 0.01, '#eef0cf'); }
  D.line(g, wx + 0.03, wy + 0.06, wx + 0.07, wy + 0.04, HLW * 0.7, '#eef0cf');
  // display della temperatura
  const dy0 = wy + wh + 0.04;
  D.rect(g, bx + 0.06, dy0, bw - 0.24, 0.1, INK, HLW * 0.6);
  g.fillStyle = o.tempOk ? '#e3e89c' : '#ff6b5a'; g.font = '700 0.075px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(`${(o.tempC ?? 21).toFixed(1)}°`, bx + 0.06 + (bw - 0.24) / 2, dy0 + 0.052);
  // ventola: le pale girano mentre si tiene ARIA
  const fx = bx + bw - 0.1, fy = dy0 + 0.05, fa = o.venting ? o.t * 14 : 0;
  D.circle(g, fx, fy, 0.055, '#2f6b58', HLW * 0.7);
  for (let k = 0; k < 3; k++) { const a = fa + k * 2.09; D.line(g, fx, fy, fx + Math.cos(a) * 0.045, fy + Math.sin(a) * 0.045, 0.018, '#eef0cf'); }
  // tasca bassa con i comandi: ACQUA e ARIA si illuminano quando sono premuti, le manopole girano
  const ry = dy0 + 0.18;
  const on = (id) => (id === 'water' && (o.irrigating || o.press > 0.5)) || (id === 'air' && o.venting);
  D.circle(g, bx + 0.1, ry, 0.035, on('water') ? '#ff6b5a' : '#b2402f', HLW * 0.7);
  D.circle(g, bx + 0.2, ry, 0.035, on('air') ? '#eef0cf' : '#5d9478', HLW * 0.7);
  for (const [kx, v] of [[bx + 0.31, o.light], [bx + 0.41, o.temp]]) { const a = -Math.PI * 0.75 + (v ?? 0.5) * Math.PI * 1.5; D.circle(g, kx, ry, 0.035, INK, HLW * 0.7); D.line(g, kx, ry, kx + Math.sin(a) * 0.03, ry - Math.cos(a) * 0.03, 0.012, '#eef0cf'); }
  // braccio destro: quando il giocatore usa il comando la mano va alla tasca dello zaino
  const act = (o.press ?? 0) > 0.3 || o.turn;
  const sh = [cx + 0.25, sy + 0.08];
  const tx = { water: bx + 0.1, air: bx + 0.2, light: bx + 0.31, temp: bx + 0.41 }[o.action] ?? bx + 0.2;
  if (act) {
    const at = [tx + 0.02, ry + 0.05];
    capsule(g, sh, [cx + 0.36, sy + 0.42], 0.078, 0.07, P.jacket); capsule(g, [cx + 0.36, sy + 0.42], at, 0.07, 0.062, P.jacket);
    D.circle(g, at[0], at[1], 0.058, P.skin);
  } else {
    const el = [cx + 0.3, sy + 0.45], wr = [cx + 0.31, sy + 0.76];
    capsule(g, sh, el, 0.078, 0.07, P.jacket); capsule(g, el, wr, 0.07, 0.062, P.jacket); D.circle(g, wr[0], wr[1] + 0.09, 0.064, P.skin);
  }
}
// disegno della cura ridisegnato al volo (12 volte al secondo, il tratto "vibra" come nel prototipo)
const careCv = document.createElement('canvas');
const CARE_PPU = 170;
careCv.width = Math.round(1.4 * CARE_PPU); careCv.height = Math.round(2.6 * CARE_PPU);
const careTex = new THREE.CanvasTexture(careCv); careTex.colorSpace = THREE.SRGBColorSpace;
function paintCare(o) {
  const g0 = careCv.getContext('2d', { willReadFrequently: true });
  g0.setTransform(1, 0, 0, 1, 0, 0); g0.clearRect(0, 0, careCv.width, careCv.height);
  g0.setTransform(CARE_PPU, 0, 0, CARE_PPU, 0, 0);
  const g = inkCtx(g0);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = LW;
  const L = STYLE.lines, keep = { ...L };
  Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 });
  withBlue(() => drawBackCare(g, o));
  Object.assign(L, keep);
  printify(g0, careCv.width, careCv.height, CARE_PPU);
  careTex.needsUpdate = true;
}

function makeHero() {
  const L = STYLE.lines, keep = { ...L };
  Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 });      // tratto più fine per una figura piccola
  const frame = draw => face(HERO_W, HERO_H, draw, 180, 0).map;
  // 24 disegni per passo doppio: il fotogramma segue i metri percorsi, così i piedi non scivolano
  const walk = [...Array(WALK_N)].map((_, i) => frame(g => drawSide(g, i / WALK_N * Math.PI * 2, true)));
  // partenza/arresto: il passo si chiude piano sulle due pose di appoggio (fase 0 e π)
  const settle = [0, Math.PI].map(ph => SETTLE.map(a => frame(g => drawSide(g, ph, true, a))));
  const idle = [frame(g => drawSide(g, 0, false))];
  const back = [frame(g => drawBack(g))];
  Object.assign(L, keep);
  const mat = new THREE.MeshBasicMaterial({ map: idle[0], alphaTest: 0.5, side: THREE.DoubleSide });
  const root = new THREE.Group(), flip = new THREE.Group(); root.add(flip);
  const sprite = new THREE.Mesh(new THREE.PlaneGeometry(HERO_W, HERO_H), mat); sprite.position.y = HERO_H / 2 - 0.05; flip.add(sprite);
  const pack = new THREE.Object3D(); pack.position.set(0, 1.37, 0.02); root.add(pack);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), flat(INK)); shadow.rotation.x = -Math.PI / 2; shadow.scale.x = 1.3; shadow.position.y = 0.025; root.add(shadow);
  return { root, flip, sprite, mat, walk, settle, idle, back, pack };
}
const hero = withBlue(makeHero); hero.root.scale.setScalar(1.12); scene.add(hero.root);
// controluce dietro al personaggio: un alone tenue che stacca la sagoma dai palazzi scuri
// (il punto focale della scena resta sempre leggibile, anche nello smog di Delhi)
{
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(247,240,237,1)'); gr.addColorStop(0.45, 'rgba(247,240,237,0.35)'); gr.addColorStop(1, 'rgba(247,240,237,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.set(0, 1.35, -0.25); halo.renderOrder = 1; hero.root.add(halo);
}



/* ===== vetrina (home, tutorial, crediti): inquadratura libera e illustrazioni della presentazione ===== */
// rapporto larghezza/altezza delle sagome in src/assets/brand
const BRAND_ART = { 'fiore.png': 782 / 1024, 'eucalipto.png': 872 / 1024, 'dionea.png': 851 / 1024, 'statua.png': 561 / 741, 'monstera.png': 1024 / 1015, 'petri.png': 232 / 300, 'muffa.png': 300 / 274 };
const texLoader = new THREE.TextureLoader();
const brandTex = {};
function brandTexture(name) {
  if (!brandTex[name]) {
    const t = texLoader.load(new URL(`../assets/brand/${name}`, import.meta.url).href);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
    brandTex[name] = t;
  }
  return brandTex[name];
}
const SHOW = { cam: null, px: 0, py: 0, decor: [], pose: null, care: null, careAt: -1 };
const _pk = new THREE.Vector3();
// il personaggio senza zaino (posato sull'hub): disegnato solo la prima volta che serve
let bare = null;
function bareSet() {
  if (bare) return bare;
  const L = STYLE.lines, keep = { ...L };
  Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 }); NOPACK = true;
  const frame = (draw) => face(HERO_W, HERO_H, draw, 180, 0).map;
  withBlue(() => {
    bare = {
      walk: [...Array(WALK_N)].map((_, i) => frame((g) => drawSide(g, (i / WALK_N) * Math.PI * 2, true))),
      settle: [0, Math.PI].map((ph) => SETTLE.map((a) => frame((g) => drawSide(g, ph, true, a)))),
      idle: [frame((g) => drawSide(g, 0, false))],
    };
  });
  NOPACK = false; Object.assign(L, keep);
  return bare;
}
function addDecor(list) {
  const made = list.map((d) => {
    const h = d.h, w = h * (BRAND_ART[d.img] ?? 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: brandTexture(d.img), color: '#111b24', transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, fog: false }));
    m.position.set(d.x, d.y, d.z); m.rotation.set(0, d.ry || 0, d.rz || 0);
    if (d.flip) m.scale.x = -1;
    m.userData = { rz: d.rz || 0, sway: d.sway ?? 0.03, sp: d.sp ?? 0.6, ph: Math.random() * 6, y: d.y, bob: d.bob ?? 0.08 };
    scene.add(m); SHOW.decor.push(m); return m;
  });
  return {
    remove() {
      for (const m of made) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); SHOW.decor.splice(SHOW.decor.indexOf(m), 1); }
    }
  };
}

/* =====================================================================
   INTERNI: casa, ufficio, bus. Stanze aperte verso la camera (come un plastico), costruite una
   volta lontano dalla via. I punti degli oggetti sono quelli dei luoghi del gioco (in pixel su
   1280): 1 m = 1280 / 30 px. Ogni città ha i suoi materiali.
   ===================================================================== */
const ROOM_W = 30, ROOM_PPM = 1280 / ROOM_W;
const ROOM_LOOK = {
  milano: { wall: STYLE.cobaltLight, floor: 'oak', trim: STYLE.cream, sofa: '#e8604b', accent: STYLE.yellow, glass: true },
  reykjavik: { wall: STYLE.cream, floor: 'planks', trim: STYLE.cobaltMid, sofa: STYLE.cobalt, accent: '#e8604b', planks: true, stove: true },
  delhi: { wall: STYLE.yellow, floor: 'tiles', trim: STYLE.cobaltDark, sofa: '#e8604b', accent: STYLE.cobalt, fan: true, jaali: true },
}[CITY_ID];
const ROOMS = {};
// persona di sfondo: stesso disegno del personaggio con altri colori (verde, salvia, crema)
const NPC_LOOKS = [
  // passanti a sagoma: tutti nel blu profondo, con piccole differenze di tono
  { skin: '#2f6b58', neck: '#2f6b58', jacket: '#2f6b58', hoodie: '#245646', pocket: '#10342b', pants: '#10342b', boots: '#10342b', sole: '#10342b', backpack: '#245646' },
  { skin: '#2f6b58', neck: '#2f6b58', jacket: '#245646', hoodie: '#2f6b58', pocket: '#10342b', pants: '#2f6b58', boots: '#10342b', sole: '#10342b', backpack: '#2f6b58' },
  { skin: '#2f6b58', neck: '#2f6b58', jacket: '#10342b', hoodie: '#2f6b58', pocket: '#10342b', pants: '#10342b', boots: '#10342b', sole: '#10342b', backpack: '#245646' },
  { skin: '#2f6b58', neck: '#2f6b58', jacket: '#10342b', hoodie: '#245646', pocket: '#2f6b58', pants: '#10342b', boots: '#10342b', sole: '#10342b', backpack: '#2f6b58' }, // il capo
];
const npcTex = {};
function npcTexture(k) {
  if (npcTex[k]) return npcTex[k];
  const keep = STYLE.person, L = STYLE.lines, kl = { ...L };
  STYLE.person = { ...keep, ...NPC_LOOKS[k % NPC_LOOKS.length] };
  Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 });
  NOPACK = true; npcTex[k] = face(HERO_W, HERO_H, (g) => drawSide(g, 0, false), 130, 0).map; NOPACK = false;
  Object.assign(L, kl); STYLE.person = keep;
  return npcTex[k];
}
const npcs = [];
function addNpc(parent, x, z, k, faceLeft = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(HERO_W, HERO_H), new THREE.MeshBasicMaterial({ map: npcTexture(k), alphaTest: 0.5, side: THREE.DoubleSide }));
  const root = new THREE.Group(); root.position.set(x, 0, z); root.scale.setScalar(1.12);
  m.position.y = HERO_H / 2 - 0.05; if (faceLeft) m.scale.x = -1; root.add(m);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), flat(INK)); sh.rotation.x = -Math.PI / 2; sh.scale.x = 1.3; sh.position.y = 0.025; root.add(sh);
  parent.add(root); npcs.push(root); return root;
}
// città vista dalle finestre: silhouette di edifici sul cielo lime
const viewPaint = (g, w, h) => {
  D.fill(g, STYLE.yellow, 0, 0, w, h);
  for (let x = -0.2; x < w; x += R(0.5, 1.1)) { const bh = R(h * 0.25, h * 0.85), bw = R(0.4, 0.9); D.fill(g, pick([STYLE.cobaltLight, STYLE.cobalt, STYLE.cobaltMid]), x, h - bh, bw, bh); for (let y = h - bh + 0.15; y < h - 0.1; y += 0.25) D.fill(g, STYLE.yellow, x + 0.1, y, bw * 0.25, 0.08); }
};
function buildRoom(kind) {
  const base = { home: 300, office: 360, bus: 420 }[kind];
  const x0 = base, x1 = base + ROOM_W, cxr = base + ROOM_W / 2, H = kind === 'bus' ? 3.6 : 5, BACK = kind === 'bus' ? -2.6 : -4.6;
  const g = new THREE.Group(); scene.add(g);
  const at = (px) => x0 + px / ROOM_PPM;
  const lk = ROOM_LOOK;
  // pavimento
  const floorPaint = (q, w, h) => {
    if (kind === 'bus') { D.fill(q, STYLE.cobaltMid, 0, 0, w, h); for (let x = 0.3; x < w; x += 0.6) D.line(q, x, 0, x, h, LW * 0.4); return; }
    if (lk.floor === 'tiles') { D.fill(q, STYLE.cream, 0, 0, w, h); for (let x = 0; x < w; x += 0.8) for (let y = 0; y < h; y += 0.8) { D.rect(q, x, y, 0.8, 0.8, null, LW * 0.5); D.poly(q, [[x + 0.4, y + 0.1], [x + 0.7, y + 0.4], [x + 0.4, y + 0.7], [x + 0.1, y + 0.4]], (Math.floor(x / 0.8) + Math.floor(y / 0.8)) % 2 ? '#e8604b' : STYLE.cobalt, LW * 0.4); } return; }
    D.fill(q, lk.floor === 'planks' ? STYLE.cobaltLight : STYLE.yellow, 0, 0, w, h);
    for (let y = 0.2; y < h; y += 0.22) { D.line(q, 0, y, w, y, LW * 0.4); for (let x = R(0, 1.2); x < w; x += R(1.2, 2.4)) D.line(q, x, y - 0.22, x, y, LW * 0.4); }
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W + 2, 9), tiled(6, 6, floorPaint, 40, (ROOM_W + 2) / 6, 9 / 6));
  floor.rotation.x = -Math.PI / 2; floor.position.set(cxr, 0.02, BACK + 4.5); g.add(floor);
  // parete di fondo con le finestre (la città fuori), zoccolo
  const wins = kind === 'bus' ? [...Array(9)].map((_, i) => [1.2 + i * 3.2, 0.9, 2.6, 1.6]) : kind === 'office' ? [[2, 0.9, 6, 3.4], [9, 0.9, 6, 3.4], [16, 0.9, 6, 3.4]] : [[7, 1.4, 3.2, 2.4], [11.6, 1.4, 3.2, 2.4]];
  const wallPaint = (q, w, h) => {
    D.fill(q, kind === 'bus' ? STYLE.cream : lk.wall, 0, 0, w, h);
    if (lk.planks && kind !== 'bus') for (let x = 0.15; x < w; x += 0.3) D.line(q, x, 0, x, h, LW * 0.35, STYLE.cobaltMid);
    for (const [wx, wy, ww, wh] of wins) {
      D.rect(q, wx - 0.08, h - wy - wh - 0.08, ww + 0.16, wh + 0.16, lk.trim, LW);
      q.save(); q.beginPath(); q.rect(wx, h - wy - wh, ww, wh); q.clip(); q.translate(wx, h - wy - wh); viewPaint(q, ww, wh); q.restore();
      D.rect(q, wx, h - wy - wh, ww, wh, null, LW);
      if (kind !== 'bus') D.line(q, wx + ww / 2, h - wy - wh, wx + ww / 2, h - wy, LW * 0.8);
      if (lk.jaali && kind === 'home') for (let jx = wx + 0.2; jx < wx + ww; jx += 0.4) for (let jy = h - wy - wh + 0.2; jy < h - wy; jy += 0.4) D.circle(q, jx, jy, 0.14, null, LW * 0.5);
    }
    D.rect(q, 0, h - 0.25, w, 0.25, lk.trim, LW * 0.6);
  };
  pbox(g, ROOM_W + 2, H, 0.3, cxr, H / 2, BACK - 0.15, { front: wallPaint, side: lk.trim, top: INK, ppu: 30 });
  // pareti di lato e soffitto: la stanza è chiusa, la camera resta dentro
  for (const sx of [x0 - 1, x1 + 1]) pbox(g, 0.4, H, 9, sx, H / 2, BACK + 4.5, { front: lk.wall, side: (q, w, h) => { D.fill(q, kind === 'bus' ? STYLE.cream : lk.wall, 0, 0, w, h); D.rect(q, 0, h - 0.25, w, 0.25, lk.trim, LW * 0.6); }, ppu: 20 });
  pbox(g, ROOM_W + 3, 0.3, 9.5, cxr, H + 0.15, BACK + 4.5, { front: INK, side: INK, top: INK, ppu: 10 });
  // luci al soffitto
  for (let x = x0 + 3; x < x1; x += 6) pbox(g, 1.6, 0.08, 0.4, x, H - 0.05, BACK + 2.5, { front: STYLE.yellow, side: STYLE.yellow, top: STYLE.yellow, ppu: 20 });
  const R0 = { kind, x0, x1, at, g, back: BACK, door: null, hub: null, hubPack: null };
  const plant = (x, z, s = 1) => { pcyl(g, 0.28 * s, 0.22 * s, 0.5 * s, 12, x, 0.25 * s, z, (q, w, h) => { D.fill(q, '#e8604b', 0, 0, w, h); D.line(q, 0, 0.08, w, 0.08, LW * 0.6); }, { ppu: 40 }); for (let i = 0; i < 6; i++) pmesh(g, new THREE.IcosahedronGeometry(R(0.16, 0.26) * s, 0), pick(STYLE.plants), x + R(-0.25, 0.25) * s, (0.65 + R(0, 0.45)) * s, z + R(-0.15, 0.15), 0.025); };
  // l'Home Hub: base con lo schermo, cupola di vetro, bonsai
  const hubAt = (x, y, z) => {
    pcyl(g, 0.34, 0.38, 0.32, 18, x, y + 0.16, z, (q, w, h) => { D.fill(q, STYLE.cream, 0, 0, w, h); D.rect(q, w * 0.4, 0.07, w * 0.18, 0.16, INK, LW * 0.5); for (let k = 0; k < 3; k++) D.circle(q, w * 0.44 + k * 0.08, 0.15, 0.02, STYLE.yellow, 0); }, { ppu: 60 });
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.7, 18, 1, true), new THREE.MeshBasicMaterial({ color: cityColor(STYLE.yellow), transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    dome.position.set(x, y + 0.67, z); g.add(dome);
    pmesh(g, new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), STYLE.yellow, x, y + 1.02, z, 0.03).material = new THREE.MeshBasicMaterial({ color: cityColor(STYLE.yellow), transparent: true, opacity: 0.35 });
    pmesh(g, new THREE.CylinderGeometry(0.03, 0.05, 0.4, 6), INK, x, y + 0.52, z, 0);
    for (const [dx, dy] of [[-0.1, 0.78], [0.1, 0.72], [0, 0.85]]) pmesh(g, new THREE.IcosahedronGeometry(0.11, 0), '#2f6b58', x + dx, y + dy, z, 0.02);
    // lo zaino posato sull'hub (si vede solo quando il personaggio lo appoggia)
    const pk = new THREE.Group(); pk.position.set(x + 0.55, y, z); pk.visible = false; g.add(pk);
    pbox(pk, 0.5, 0.66, 0.3, 0, 0.33, 0, { front: (q, w, h) => { D.fill(q, STYLE.yellow, 0, 0, w, h); D.rect(q, 0.05, 0.07, w - 0.1, 0.3, '#18443a', LW * 0.8); D.rect(q, 0.06, 0.45, w - 0.24, 0.1, INK, LW * 0.5); }, side: STYLE.yellow, top: STYLE.yellow, ppu: 80 });
    R0.hubPack = pk;
  };
  if (kind === 'home') {
    const P = { hub: 874, door: 1154, sofa: 222 };
    // divano con i cuscini
    const sx = at(P.sofa);
    pbox(g, 3.4, 0.5, 1.2, sx, 0.45, BACK + 1.2, { front: lk.sofa, side: lk.sofa, top: lk.sofa, ppu: 30 });
    pbox(g, 3.4, 0.9, 0.35, sx, 0.95, BACK + 0.65, { front: lk.sofa, side: lk.sofa, top: lk.sofa, ppu: 30 });
    for (const dx of [-1.1, 1.1]) pbox(g, 0.3, 0.7, 1.2, sx + dx * 1.45, 0.55, BACK + 1.2, { front: lk.sofa, side: lk.sofa, top: lk.sofa, ppu: 30 });
    for (const dx of [-0.8, 0.8]) pbox(g, 0.7, 0.55, 0.2, sx + dx, 1.0, BACK + 0.95, { front: lk.accent, side: lk.accent, top: lk.accent, ppu: 40 }).rotation.z = dx * 0.1;
    // tappeto, tavolino con l'hub, lampada, mensola, piante
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.6), face(5, 2.6, (q, w, h) => { D.fill(q, lk.accent, 0, 0, w, h); D.rect(q, 0.2, 0.2, w - 0.4, h - 0.4, null, LW); for (let x = 0.5; x < w - 0.4; x += 0.5) D.line(q, x, 0.35, x, h - 0.35, LW * 0.5); }, 30, 0));
    rug.rotation.x = -Math.PI / 2; rug.position.set(sx + 1, 0.03, BACK + 3); g.add(rug);
    const hx = at(P.hub);
    pbox(g, 1.6, 0.75, 0.9, hx, 0.375, BACK + 1.1, { front: (q, w, h) => { D.fill(q, STYLE.cobaltDark, 0, 0, w, h); D.line(q, 0, 0.12, w, 0.12, LW); }, side: STYLE.cobaltDark, top: STYLE.cream, ppu: 40 });
    hubAt(hx, 0.75, BACK + 1.1);
    pmesh(g, new THREE.CylinderGeometry(0.03, 0.05, 2.6, 6), INK, sx + 2.4, 1.3, BACK + 0.6, 0);
    pmesh(g, new THREE.ConeGeometry(0.4, 0.45, 16, 1, true), lk.accent, sx + 2.4, 2.65, BACK + 0.6, 0.03);
    pbox(g, 3, 0.12, 0.4, at(P.hub) - 4, 2.6, BACK + 0.2, { front: lk.trim, side: lk.trim, top: lk.trim, ppu: 20 });
    for (let i = 0; i < 7; i++) pbox(g, 0.18, R(0.4, 0.6), 0.3, at(P.hub) - 5.3 + i * 0.3, 2.66 + 0.25, BACK + 0.2, { front: pick(['#e8604b', STYLE.cobalt, STYLE.yellow, STYLE.cream]), side: STYLE.cobaltMid, ppu: 30 });
    plant(x0 + 1.2, BACK + 0.8, 1.3); plant(at(P.door) - 2, BACK + 0.7, 1);
    if (lk.stove) { pbox(g, 0.9, 1.1, 0.7, at(P.hub) + 3.5, 0.55, BACK + 0.5, { front: (q, w, h) => { D.fill(q, INK, 0, 0, w, h); D.rect(q, 0.15, 0.2, w - 0.3, 0.45, '#e8604b', LW); }, side: INK, top: INK, ppu: 50 }); pmesh(g, new THREE.CylinderGeometry(0.1, 0.1, 3.5, 8), INK, at(P.hub) + 3.5, 2.85, BACK + 0.5, 0); }
    R0.door = doorAt(g, at(P.door), BACK, H);
    R0.points = P;
  } else if (kind === 'office') {
    const P = { can: 607, hub: 696, ac: 978, door: 1154 };
    // scrivanie con i monitor e le sedie
    for (let i = 0; i < 4; i++) {
      const dx = x0 + 3 + i * 3.4;
      pbox(g, 2.6, 0.08, 1.2, dx, 1.0, BACK + 1.6, { front: STYLE.cream, side: STYLE.cream, top: STYLE.cream, ppu: 20 });
      for (const s of [-1, 1]) pmesh(g, new THREE.BoxGeometry(0.06, 1, 1), INK, dx + s * 1.2, 0.5, BACK + 1.6, 0);
      pbox(g, 0.9, 0.6, 0.06, dx, 1.45, BACK + 1.3, { front: (q, w, h) => { D.fill(q, INK, 0, 0, w, h); D.rect(q, 0.05, 0.05, w - 0.1, h - 0.14, i % 2 ? STYLE.yellow : STYLE.cobaltLight, 0); }, side: INK, ppu: 60 });
      pbox(g, 0.6, 0.12, 0.6, dx + 0.3, 0.6, BACK + 2.6, { front: INK, side: INK, top: STYLE.cobaltMid, ppu: 20 });
      pmesh(g, new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), INK, dx + 0.3, 0.3, BACK + 2.6, 0);
    }
    // bancone con l'hub, cestino, condizionatore e capo
    const hx = at(P.hub);
    pbox(g, 2.2, 1.0, 0.9, hx, 0.5, BACK + 1.0, { front: (q, w, h) => { D.fill(q, lk.trim, 0, 0, w, h); D.line(q, 0, 0.1, w, 0.1, LW); }, side: lk.trim, top: STYLE.cream, ppu: 40 });
    hubAt(hx, 1.0, BACK + 1.0);
    pcyl(g, 0.25, 0.2, 0.6, 12, at(P.can), 0.3, BACK + 1.2, (q, w, h) => { D.fill(q, STYLE.cobaltMid, 0, 0, w, h); for (let x = 0.1; x < w; x += 0.12) D.line(q, x, 0, x, h, LW * 0.35); }, { ppu: 40 });
    pbox(g, 1.6, 0.5, 0.35, at(P.ac), 3.8, BACK + 0.2, { front: (q, w, h) => { D.fill(q, STYLE.cream, 0, 0, w, h); for (let y = 0.3; y < h; y += 0.06) D.line(q, 0.1, y, w - 0.1, y, LW * 0.4); }, side: STYLE.cream, ppu: 50 });
    addNpc(g, at(P.ac) + 1, BACK + 1.6, 3, true);
    addNpc(g, x0 + 4, BACK + 2.8, 0, false);
    if (lk.fan) for (const fx of [x0 + 8, x0 + 18]) { pmesh(g, new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), INK, fx, H - 0.3, BACK + 3, 0); for (let k = 0; k < 3; k++) { const b = pmesh(g, new THREE.BoxGeometry(1.4, 0.03, 0.22), STYLE.cream, fx, H - 0.6, BACK + 3, 0.02); b.rotation.y = k * 2.09; b.userData.fan = true; R0.fans = (R0.fans ?? []).concat(b); } }
    plant(x0 + 1.2, BACK + 0.8, 1.4); plant(at(P.door) - 2.2, BACK + 0.8, 1.2);
    R0.door = doorAt(g, at(P.door), BACK, H);
    R0.points = P;
  } else {
    const P = { seat: 593 };
    // sedili a coppie contro il fianco del bus, pali gialli, maniglie, passeggeri
    for (let i = 0; i < 9; i++) {
      const sx = x0 + 1.6 + i * 3.2;
      pbox(g, 1.1, 0.12, 0.6, sx, 0.75, BACK + 0.7, { front: lk.accent === '#e8604b' ? STYLE.cobalt : '#e8604b', side: STYLE.cobaltMid, top: '#e8604b', ppu: 30 });
      pbox(g, 1.1, 0.8, 0.1, sx, 1.2, BACK + 0.45, { front: '#e8604b', side: '#e8604b', ppu: 30 });
      pmesh(g, new THREE.CylinderGeometry(0.04, 0.04, 3.6, 8), STYLE.yellow, sx + 1.6, 1.8, BACK + 2.2, 0.025);
    }
    pmesh(g, new THREE.CylinderGeometry(0.03, 0.03, ROOM_W, 6), STYLE.yellow, x0 + ROOM_W / 2, 3.1, BACK + 2.2, 0.02).rotation.z = Math.PI / 2;
    for (let x = x0 + 1; x < x1; x += 1.4) pmesh(g, new THREE.TorusGeometry(0.1, 0.025, 6, 12), STYLE.yellow, x, 2.85, BACK + 2.2, 0.015);
    for (const [px, k] of [[260, 1], [880, 2], [1060, 0]]) addNpc(g, at(px), BACK + 1.5, k, true);
    R0.points = P;
    // la città scorre fuori dai finestrini
    const out = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W + 2, 3), tiled(8, 3, viewPaint, 24, (ROOM_W + 2) / 8, 1));
    out.position.set(cxr, 1.8, BACK - 0.35); g.add(out); R0.outside = out;
  }
  ROOMS[kind] = R0;
  return R0;
}
// porta nella parete di fondo: telaio e anta che si apre ruotando
function doorAt(g, x, back, H) {
  // vano con la luce di fuori (scale, pianerottolo): quando la porta è aperta ci si vede dentro
  pbox(g, 1.6, 2.6, 0.2, x, 1.3, back + 0.05, { front: (q, w, h) => {
    D.fill(q, ROOM_LOOK.trim, 0, 0, w, h);
    D.rect(q, 0.12, 0.12, w - 0.24, h - 0.12, STYLE.cream, 0);
    D.fill(q, STYLE.yellow, 0.25, 0.3, w - 0.5, h - 0.9);
    D.fill(q, STYLE.cobaltLight, 0.12, h - 0.45, w - 0.24, 0.45);
    for (let k = 0; k < 3; k++) D.line(q, 0.12, h - 0.45 + k * 0.15, w - 0.12, h - 0.45 + k * 0.15, LW * 0.6);
  }, side: ROOM_LOOK.trim, ppu: 40 });
  // stipiti e architrave: la soglia ha profondità, il personaggio ci entra dentro
  for (const sx of [-0.71, 0.71]) pbox(g, 0.18, 2.6, 0.34, x + sx, 1.3, back + 0.32, { front: ROOM_LOOK.trim, side: ROOM_LOOK.trim, top: ROOM_LOOK.trim, ppu: 20 });
  pbox(g, 1.6, 0.16, 0.34, x, 2.62, back + 0.32, { front: ROOM_LOOK.trim, side: ROOM_LOOK.trim, top: ROOM_LOOK.trim, ppu: 20 });
  const pivot = new THREE.Group(); pivot.position.set(x - 0.62, 0, back + 0.45); g.add(pivot);
  pbox(pivot, 1.24, 2.42, 0.08, 0.62, 1.21, 0, { front: (q, w, h) => { D.fill(q, STYLE.cobaltDark, 0, 0, w, h); D.rect(q, 0.15, 0.2, w - 0.3, 0.9, null, LW * 0.6); D.rect(q, 0.15, 1.3, w - 0.3, 0.9, null, LW * 0.6); D.circle(q, w - 0.18, h * 0.5, 0.05, STYLE.yellow, LW * 0.5); }, side: INK, ppu: 50 });
  return { pivot, open: 0, want: 0 };
}

const roomMark = withBlue(makeMarker); roomMark.visible = false; scene.add(roomMark);
const streetNpcs = [];
// bus cittadino che arriva, si ferma e riparte (evento alla fermata)
let busCar = null;
function makeBus() {
  const g = new THREE.Group();
  const side = (q, w, h) => {
    D.fill(q, STYLE.cobaltMid, 0, 0, w, h);
    D.rect(q, 0, h - 0.5, w, 0.5, INK, 0);
    for (let x = 0.6; x < w - 1.6; x += 1.5) D.rect(q, x, 0.35, 1.25, 1.2, STYLE.yellow, LW);
    D.rect(q, w - 1.4, 0.3, 1.1, h - 0.7, STYLE.cream, LW);
    D.rect(q, 0, 1.75, w, 0.22, '#e8604b', 0);
  };
  pbox(g, 11, 3.1, 2.5, 0, 1.75, 0, { front: side, side: (q, w, h) => { D.fill(q, STYLE.cobaltMid, 0, 0, w, h); D.rect(q, 0.25, 0.35, w - 0.5, 1.3, STYLE.yellow, LW); }, top: STYLE.cobaltDark, ppu: 30 });
  for (const wx of [-3.6, 3.4]) { const w = pcyl(g, 0.5, 0.5, 0.35, 16, wx, 0.5, 1.15, (q, w, h) => D.fill(q, INK, 0, 0, w, h), { ppu: 20, shade: false }); w.rotation.x = Math.PI / 2; }
  g.position.set(-999, 0, -3.3); g.visible = false; scene.add(g);
  return g;
}

/* ===== stato della camminata (lo guida TravelScene) ===== */
const S = { x: LEVEL.start, vel: 0, vel0: 0, dir: 1, phase: 0, amt: 0, ahead: CAM.ahead, t: 0, faint: 0 };
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
let distMul = 1;
function cameraTarget() {
  const v = SHOW.cam;
  if (v && (v.pack || v.care)) {
    // come nel prototipo: la camera si avvicina allo zaino, il personaggio è di spalle
    hero.pack.getWorldPosition(_pk);
    // lo zaino resta nella metà bassa dello schermo: sopra c'è la scheda del passo
    // (v.near / v.lookY: distanza e altezza dello sguardo, per avere lo zaino più in alto)
    const near = v.near ?? (v.care ? 0.78 : 1);
    wantPos.set(_pk.x - 0.9 * near + SHOW.px * 0.3, _pk.y + 1.0 * near, _pk.z + 3.3 * near);
    wantLook.set(_pk.x, _pk.y + (v.lookY ?? (v.care ? 0.2 : 0.55)), _pk.z);
    return;
  }
  if (v) {
    // vetrina: la camera respira piano e segue un poco il dito / il mouse
    wantPos.set(v.x + Math.sin(S.t * 0.13) * (v.drift ?? 1.4) + SHOW.px * 1.1, v.y + Math.sin(S.t * 0.09) * 0.25 - SHOW.py * 0.4, v.z * distMul);
    wantLook.set(v.lx + Math.sin(S.t * 0.11) * 0.6 + SHOW.px * 0.5, v.ly, v.lz);
    return;
  }
  if (SHOW.room) {
    // dentro una stanza: la camera resta fra le pareti e segue il personaggio di lato
    const Rm = SHOW.room, bus = Rm.kind === 'bus', cx = Math.min(Rm.x1 - 5.6, Math.max(Rm.x0 + 5.6, S.x + S.ahead * 0.35));
    wantPos.set(cx, bus ? 1.9 : 2.5, (bus ? 6.1 : 8.2) * Math.min(1.15, distMul));
    wantLook.set(cx, bus ? 1.45 : 1.75, -1.2);
    return;
  }
  wantPos.set(S.x + CAM.offsetX + S.ahead * 0.4, CAM.height, CAM.distZ * distMul);
  wantLook.set(S.x + S.ahead, CAM.lookY, CAM.lookZ);
}
function snapCamera() {
  S.ahead = CAM.ahead * S.dir;
  cameraTarget();
  camPos.copy(wantPos);
  camLook.copy(wantLook);
}
function resize(w, h) {
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  distMul = Math.min(1.7, Math.max(1, 1.45 / camera.aspect));
  camera.updateProjectionMatrix();
}
const _pv = new THREE.Vector3();

return {
  canvas: renderer.domElement,
  renderer,
  scene,
  LEVEL,
  resize,
  // tratto della via di questo tragitto: solo il segnale della meta resta acceso
  setLeg(fromX, toX) {
    SHOW.room = null; SHOW.bare = false; hero.root.visible = true; roomMark.visible = false;
    for (const n of streetNpcs.splice(0)) scene.remove(n);
    S.x = fromX;
    S.vel = 0;
    S.dir = toX >= fromX ? 1 : -1;
    S.faint = 0;
    hero.root.rotation.z = 0;
    hero.root.position.y = 0;
    LEVEL.events.forEach((ev, i) => (markers[i].visible = Math.abs(ev.x - toX) < 1.5));
    snapCamera();
  },
  // un fotogramma: x in metri, velocità in m/s (dalla logica di Phaser)
  frame(dt, x, vel) {
    S.t += dt;
    SMOG.update(S.t, dt);
    S.vel = vel;
    S.x = x;
    if (Math.abs(vel) > 0.15) S.dir = Math.sign(vel);
    const moving = Math.min(1, Math.abs(S.vel) / LEVEL.speed);
    const going = Math.abs(S.vel) > 0.12;
    if (going && S.amt >= 0.999) {
      S.phase += Math.abs(S.vel) * dt * 2.35;
    } else if (going) {
      S.amt = Math.min(1, S.amt + dt * 5);                       // riparte: il passo si apre in ~0.2 s
    } else {
      // si ferma: finisce il mezzo passo fino alla posa d'appoggio, poi chiude le gambe
      const target = Math.ceil(S.phase / Math.PI - 1e-4) * Math.PI;
      if (target - S.phase > 1e-4) S.phase = Math.min(target, S.phase + Math.max(2.5, S.vel0 * 2.35) * dt);
      else S.amt = Math.max(0, S.amt - dt * 4);
    }
    if (going) S.vel0 = Math.abs(S.vel);
    let tex;
    const H = SHOW.bare ? bareSet() : hero;
    if (S.amt >= 0.999) tex = H.walk[Math.floor(((S.phase / (Math.PI * 2)) % 1) * WALK_N) % WALK_N];
    else if (S.amt <= 0.001) tex = H.idle[0];
    else {
      const which = Math.round(S.phase / Math.PI) % 2, k = Math.min(SETTLE.length - 1, Math.floor((1 - S.amt) * SETTLE.length));
      tex = H.settle[which][k];
    }
    if (SHOW.pose === 'back') tex = hero.back[0];
    // cura dello zaino: il disegno si rifà al volo con i valori veri (manopole, acqua, aria)
    if (SHOW.care) {
      const c = SHOW.care;
      c.t = (c.t ?? 0) + dt;
      if (c.leaving) { SHOW.care = null; SHOW.careAt = -1; }
      // il dito scende quando il giocatore preme (tap breve o tasto tenuto)
      c.tapT = Math.max(0, (c.tapT ?? 0) - dt);
      const want = c.hold || c.tapT > 0 ? 1 : 0;
      c.press = (c.press ?? 0) + (want - (c.press ?? 0)) * Math.min(1, dt * 14);
    }
    if (SHOW.care) {
      const c = SHOW.care;
      if (Math.floor(c.t * 12) !== SHOW.careAt) { SHOW.careAt = Math.floor(c.t * 12); paintCare(c); }
      tex = careTex;
    }
    if (hero.mat.map !== tex) hero.mat.map = tex;
    // da fermo respira appena (niente tratto che vibra)
    hero.flip.scale.y = 1 + (1 - S.amt) * 0.012 * Math.sin(S.t * 2.4);
    hero.flip.scale.x = SHOW.pose === 'back' || SHOW.care ? 1 : S.dir;
    hero.root.position.x = S.x;
    // attraversa la porta: entra nel vano di spalle (uscita) o ne esce verso la stanza (entrata)
    if (SHOW.dw) {
      const w = SHOW.dw, Rm = SHOW.room, zIn = (Rm?.back ?? -4.6) + 0.3, ease = (u) => u * u * (3 - 2 * u);
      w.t += dt;
      if (w.mode === 'out') {
        if (Rm?.door) Rm.door.want = w.t < 1.75 ? 1 : 0;
        const u = ease(Math.min(1, Math.max(0, (w.t - 0.45) / 1.2)));
        SHOW.hz = zIn * u; SHOW.hs = 1 - 0.1 * u; SHOW.bob = w.t > 0.45 && w.t < 1.65 ? Math.abs(Math.sin(w.t * 8)) * 0.05 : 0;
        if (w.t > 0.4) tex = (SHOW.bare ? hero.back : hero.back)[0];
        if (w.t > 2.25) { hero.root.visible = false; SHOW.hz = 0; SHOW.hs = 1; SHOW.bob = 0; SHOW.dw = null; w.done?.(); }
      } else {
        if (w.t < 0.05) hero.root.visible = true;
        if (Rm?.door) Rm.door.want = w.t < 1.9 ? 1 : 0;
        const u = ease(Math.min(1, Math.max(0, (w.t - 0.5) / 1.1)));
        SHOW.hz = zIn * (1 - u); SHOW.hs = 0.9 + 0.1 * u; SHOW.bob = w.t > 0.5 && w.t < 1.6 ? Math.abs(Math.sin(w.t * 8)) * 0.05 : 0;
        if (w.t > 1.6 && !w.fired) { w.fired = true; w.done?.(); }
        if (w.t > 2.3) SHOW.dw = null;
      }
      if (hero.mat.map !== tex) hero.mat.map = tex;
    }
    hero.root.position.z = SHOW.hz ?? 0;
    hero.root.position.y = SHOW.bob ?? 0;
    hero.root.scale.setScalar(1.12 * (SHOW.hs ?? 1));
    hero.root.rotation.y = Math.atan2(camera.position.x - S.x, camera.position.z - (SHOW.hz ?? 0));
    if (S.faint > 0) {
      S.faint = Math.min(1, S.faint + dt * 1.6);
      hero.root.rotation.z = -S.dir * S.faint * 1.35;
    }
    markers.forEach((m) => {
      const u = m.userData;
      u.arrow.position.y = 2.9 + Math.sin(S.t * 3) * 0.18;
      u.arrow.rotation.y += dt * 1.4;
    });
    for (const m of SHOW.decor) { const u = m.userData; m.rotation.z = u.rz + Math.sin(S.t * u.sp + u.ph) * u.sway; m.position.y = u.y + Math.sin(S.t * u.sp * 0.7 + u.ph) * u.bob; }
    if (SHOW.room) {
      const Rm = SHOW.room;
      if (Rm.door) { const d = Rm.door; d.open += (d.want - d.open) * Math.min(1, dt * 5); d.pivot.rotation.y = -d.open * 1.45; }
      for (const b of Rm.fans ?? []) b.rotation.y += dt * 5;
      if (Rm.outside) Rm.outside.material.map.offset.x += dt * 0.09;
    }
    roomMark.userData.arrow.position.y = 2.9 + Math.sin(S.t * 3) * 0.18; roomMark.userData.arrow.rotation.y += dt * 1.4;
    roomMark.scale.setScalar(SHOW.markOn ? 1.15 + Math.sin(S.t * 6) * 0.05 : 1);
    if (SHOW.bus) {
      const b = SHOW.bus; b.t += dt;
      const [t1, t2, t3] = [2.2, 3.0, 5.4];
      const x = b.t < t1 ? b.x - 34 * (1 - b.t / t1) ** 2 : b.t < t2 ? b.x : b.x + 40 * ((b.t - t2) / (t3 - t2)) ** 2;
      busCar.position.x = x; busCar.position.y = Math.abs(Math.sin(b.t * 9)) * 0.03;
      if (b.t >= t3) { busCar.visible = false; const cb = b.done; SHOW.bus = null; cb?.(); }
    }
    tram.position.x -= dt * 2.5;
    if (tram.position.x < -40) tram.position.x = LEVEL.end + 40;
    for (const tl of trafficLights) tl.amber.material.color.set(cityColor(Math.sin(S.t * 4.5 + tl.phase) > 0 ? Y : "#10342b"));
    S.ahead += (S.dir * CAM.ahead - S.ahead) * Math.min(1, dt * 1.6);
    cameraTarget();
    const k = 1 - Math.exp(-dt * 4);
    camPos.lerp(wantPos, k);
    camLook.lerp(wantLook, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    renderer.render(scene, camera);
  },
  // dove sta sullo schermo un punto del personaggio (0..1), per bollicine e scritte di Phaser
  project(x, y = 1.5) {
    _pv.set(x, y, 0).project(camera);
    return { x: (_pv.x + 1) / 2, y: (1 - _pv.y) / 2 };
  },
  // luogo o incrocio vicino (per il nome in alto)
  placeAt(x) {
    const cr = LEVEL.crossings.find((c) => Math.abs(x - c.x) < 2.8);
    if (cr) return { name: cr.name + " · rallenta", caution: true };
    const p = LEVEL.places.find((p) => Math.abs(x - p.x) < 10);
    return p ? { name: p.name, caution: false } : null;
  },
  atCrossing(x) {
    return LEVEL.crossings.some((c) => Math.abs(x - c.x) < 2.6);
  },
  faint() {
    S.faint = 0.001;
  },
  snap: snapCamera,
  // vetrina: { x, y, z, lx, ly, lz, drift } oppure null per tornare a seguire il personaggio
  setView(v, heroX) {
    SHOW.cam = v;
    if (v) SHOW.room = null;
    if (heroX != null) { S.x = heroX; S.vel = 0; S.amt = 0; S.faint = 0; hero.root.rotation.z = 0; markers.forEach((m) => (m.visible = false)); }
    snapCamera();
  },
  // il disegno del personaggio (canvas), per metterlo nelle schermate 2D: 'idle', 'back' o 'walk'
  heroCanvas(kind = 'idle', i = 0) { return (kind === 'back' ? hero.back[0] : kind === 'walk' ? hero.walk[i % WALK_N] : hero.idle[0]).image; },
  // posa del personaggio: 'back' (di spalle, per le azioni sullo zaino) oppure null
  pose(p) { SHOW.pose = p; },
  // camera morbida verso una nuova inquadratura (senza scatto): { pack: true } = sullo zaino
  viewTo(v) { SHOW.cam = v; },
  // cura dello zaino: action = 'water' | 'air' | 'light' | 'temp' (null = finita); vals = valori
  // del BIONOMAD da mostrare (water, air, light, temp 0..1, venting, irrigating)
  care(action, vals) {
    if (!action) { if (SHOW.care) SHOW.care.leaving = true; return; }
    if (!SHOW.care || SHOW.care.action !== action || SHOW.care.leaving) SHOW.care = { action, t: 0, lift: 0, water: 0.5, air: 0.8, light: 0.5, temp: 0.5 };
    if (vals) Object.assign(SHOW.care, vals);
    // tap: il giocatore ha appena premuto un tasto (ACQUA): il dito scende per un attimo
    if (vals?.tap) SHOW.care.tapT = 0.35;
  },
  // posizione del dito / del mouse, da -1 a 1
  pointer(x, y) { SHOW.px = x; SHOW.py = y; },
  // illustrazioni della presentazione come sagome nello spazio: [{ img, x, y, z, h, rz, ry, flip, sway, sp, bob }]
  decor: addDecor,
  // INTERNI: kind = 'home' | 'office' | 'bus' (null = di nuovo in strada). Ritorna la stanza:
  // { x0, ppm, points (px su 1280), toM(px) } per passare dalla logica in pixel ai metri
  room(kind) {
    for (const n of streetNpcs.splice(0)) scene.remove(n);
    SHOW.bare = false; hero.root.visible = true; roomMark.visible = false; SHOW.cam = null; SHOW.care = null; SHOW.pose = null; SHOW.dw = null; SHOW.hz = 0; SHOW.hs = 1; SHOW.bob = 0;
    if (!kind) { SHOW.room = null; return null; }
    const Rm = ROOMS[kind] ?? buildRoom(kind);
    SHOW.room = Rm; Rm.door && (Rm.door.want = 0, Rm.door.open = 0);
    if (Rm.hubPack) Rm.hubPack.visible = false;
    return { x0: Rm.x0, ppm: ROOM_PPM, points: Rm.points, toM: Rm.at };
  },
  // persona ferma in strada (la fermata del bus)
  npc(x, k = 0) { const n = addNpc(scene, x, -0.9, k, true); streetNpcs.push(n); return n; },
  // protagonista: 'm' (ragazzo) o 'f' (ragazza). Ridisegna i fotogrammi solo se cambia
  look(kind) {
    const f = kind === 'f';
    if (f === FEMALE) return;
    FEMALE = f;
    const L = STYLE.lines, keep = { ...L };
    Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 });
    const old = [...hero.walk, ...hero.settle.flat(), ...hero.idle, ...hero.back, ...(bare ? [...bare.walk, ...bare.settle.flat(), ...bare.idle] : [])];
    const frame = (draw) => face(HERO_W, HERO_H, draw, 180, 0).map;
    withBlue(() => {
      hero.walk.splice(0, WALK_N, ...[...Array(WALK_N)].map((_, i) => frame((g) => drawSide(g, (i / WALK_N) * Math.PI * 2, true))));
      [0, Math.PI].forEach((ph, j) => hero.settle[j].splice(0, SETTLE.length, ...SETTLE.map((a) => frame((g) => drawSide(g, ph, true, a)))));
      hero.idle[0] = frame((g) => drawSide(g, 0, false));
      hero.back[0] = frame((g) => drawBack(g));
    });
    Object.assign(L, keep);
    bare = null;
    hero.mat.map = hero.idle[0];
    old.forEach((t) => t.dispose());
  },
  // anteprima della protagonista per la scelta del personaggio (canvas), senza toccare quella in gioco
  heroPreview(kind) {
    const keepF = FEMALE, L = STYLE.lines, keep = { ...L };
    FEMALE = kind === 'f';
    Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 });
    let t; withBlue(() => { t = face(HERO_W, HERO_H, (g) => drawSide(g, 0, false), 220, 0).map; });
    Object.assign(L, keep); FEMALE = keepF;
    return t.image;
  },
  // zaino posato sull'hub: il personaggio cammina senza
  bare(v) { SHOW.bare = v; if (SHOW.room?.hubPack) SHOW.room.hubPack.visible = v; },
  door(open) { if (SHOW.room?.door) SHOW.room.door.want = open ? 1 : 0; },
  // esce dalla porta (il personaggio deve già essere davanti alla porta): done quando è fuori
  doorOut(done) { SHOW.dw = { mode: 'out', t: 0, done }; },
  // entra dalla porta: done quando è nella stanza e può camminare
  doorIn(done) { SHOW.dw = { mode: 'in', t: 0, done }; SHOW.hz = (SHOW.room?.back ?? -4.6) + 0.3; SHOW.hs = 0.9; hero.root.visible = true; },
  heroVisible(v) { hero.root.visible = v; },
  // cerchio della meta (x in metri, null = nascosto), acceso quando si è vicini
  markAt(x) { roomMark.visible = x != null; if (x != null) roomMark.position.set(x, 0, 0); },
  markOn(v) { SHOW.markOn = v; },
  // il bus arriva alla fermata (x), si ferma e riparte senza di te
  busPass(x, done) { busCar ??= withBlue(makeBus); busCar.visible = true; SHOW.bus = { x, t: 0, done }; },
  // libera la memoria della città precedente (il renderer resta)
  dispose() {
    const done = new Set();
    const free = (x) => { if (x && !done.has(x)) { done.add(x); x.dispose(); } };
    scene.traverse((o) => {
      free(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m) { free(m.map); free(m); } }
    });
    [...hero.walk, ...hero.settle.flat(), ...hero.idle, ...hero.back, careTex, ...(bare ? [...bare.walk, ...bare.settle.flat(), ...bare.idle] : []), ...Object.values(npcTex)].forEach(free);
    renderer.renderLists.dispose();
  }
};
}

// Il canvas 3D sta sotto quello di Phaser, nella stessa cornice, con le stesse misure a schermo.
// Phaser in quella scena non disegna lo sfondo (è trasparente) e ci mette sopra solo l'HUD.
export function mount3D(game, st) {
  // ragazzo o ragazza, come scelto prima della partita
  st.look?.(game.registry.get("operator") === "b" ? "f" : "m");
  const pc = game.canvas;
  const parent = pc.parentElement;
  const cv = st.canvas;
  if (cv.parentElement !== parent) parent.insertBefore(cv, pc);
  cv.style.position = "absolute";
  cv.style.zIndex = "0";
  cv.style.pointerEvents = "none";
  cv.style.display = "block";
  pc.style.position = pc.style.position || "relative";
  let last = "";
  const sync = () => {
    const r = pc.getBoundingClientRect();
    const pr = parent.getBoundingClientRect();
    const key = `${r.left - pr.left},${r.top - pr.top},${r.width},${r.height}`;
    if (key === last) return;
    last = key;
    cv.style.left = `${r.left - pr.left + parent.scrollLeft}px`;
    cv.style.top = `${r.top - pr.top + parent.scrollTop}px`;
    cv.style.width = `${r.width}px`;
    cv.style.height = `${r.height}px`;
    st.resize(Math.round(r.width), Math.round(r.height));
  };
  sync();
  return {
    sync,
    hide() {
      cv.style.display = "none";
    }
  };
}

// Vetrina 3D sotto una scena di Phaser (home, tutorial, crediti): la via di una città con
// un'inquadratura libera e le illustrazioni della presentazione. Phaser resta trasparente sopra.
export function show3D(scene, { city = "milano", view, heroX, decor = [], walk = 0 } = {}) {
  const st = getStreet3D(city);
  const v3 = mount3D(scene.game, st);
  st.setView(view, heroX);
  const d = st.decor(decor);
  scene.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
  let x = heroX ?? 0;
  const tick = (_t, delta) => {
    v3.sync();
    const p = scene.input.activePointer;
    if (p) st.pointer((p.x / 1280) * 2 - 1, (p.y / 800) * 2 - 1);
    // walk > 0: il personaggio passeggia avanti e indietro (per il tutorial)
    let vel = 0;
    if (walk) {
      const ph = (scene.time.now / 1000) % 16;
      vel = ph < 6 ? walk : ph < 8 ? 0 : ph < 14 ? -walk : 0;
      x += (vel * Math.min(delta, 50)) / 1000;
    }
    st.frame(Math.min(delta, 50) / 1000, x, vel);
  };
  scene.events.on("update", tick);
  scene.events.once("shutdown", () => {
    scene.events.off("update", tick);
    d.remove();
    st.setView(null);
    v3.hide();
  });
  return st;
}
