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
    RENDERER.localClippingEnabled = true;   // le piante 3D restano dentro il vetro della teca
    // sul tablet: al massimo 1.5 pixel per pixel CSS (la skill threejs-scene-setup consiglia 1.25–1.5)
    RENDERER.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  }
  return RENDERER;
}
// la via di questa città è già costruita? (se no, costruirla blocca per un attimo il gioco)
// la via già costruita (qualunque città): per le anteprime che non devono aspettare una costruzione
export function currentStreet3D() { return INST ? { st: INST, city: INST_CITY } : null; }
export function street3DReady(city) { return !!INST && INST_CITY === (CITIES[city] ? city : 'milano'); }
export function getStreet3D(city = "milano") {
  if (!CITIES[city]) city = "milano";
  if (INST && INST_CITY === city) return INST;
  INST?.dispose();
  INST = build(city);
  INST_CITY = city;
  // tutto pronto subito (siamo sotto la schermata di caricamento): niente costruzioni a metà gioco
  INST.warmup?.();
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
    fog: [12, 80], smog: 0.95, tram: true,
  },
  reykjavik: {
    places: [
      { id: 'solfar', name: 'Sólfar', x: 16, z: -9, clear: 8 },
      { id: 'harpa', name: 'Harpa', x: 46, z: -17, clear: 14 },
      { id: 'hallgrims', name: 'Hallgrímskirkja', x: 88, z: -27, clear: 11 },
      { id: 'perlan', name: 'Perlan', x: 130, z: -16, clear: 11, clearBack: 14 },
    ],
    crossings: ['Laugavegur · Incrocio', 'Skólavörðustígur · Attraversamento', 'Bankastræti · Incrocio', 'Hverfisgata · Attraversamento'],
    fog: [14, 115], smog: 0.65, tram: false,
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
    fog: [9, 62], smog: 1.1, tram: false,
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
  start: 3, end: 142, speed: 3.5,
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
// stile Limbo: edifici, oggetti e personaggi sono masse piene, il tratto a china quasi sparisce
// (resta solo un filo che separa i piani)
let LINE_SCALE = 0.25;
// solo i contorni a china si assottigliano; le linee colorate (tubo, piante, luci) restano piene
const lineK = (c) => (typeof c === 'string' && c.toLowerCase() === INK ? LINE_SCALE : 1);
// anche il personaggio è una sagoma senza contorni, come in Limbo (il nome resta per i punti che lo usano)
const withLines = (fn) => fn();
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
let inkR = mulberry32(4242);
const inkRand = () => inkR();   // casualità separata, così la città resta uguale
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
    stroke() { const k = lineK(g.strokeStyle); for (const sp of subs) inkLine(g, sp.pts, sp.closed, g.lineWidth * k, g.strokeStyle); },
    strokeRect(x, y, w, h) { inkLine(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, g.lineWidth * lineK(g.strokeStyle), g.strokeStyle); },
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
  // masse piene: i toni chiari degli edifici salgono appena verso la luce, mai fino all'azzurro del cielo
  const [A, Bc, u] = v < F.K ? [F.T[0], F.T[1], v / F.K] : [F.T[1], F === FAMS[0] ? hexRGB('#f7f0ed') : F.T[2], (v - F.K) / (1 - F.K) * (F === FAMS[0] ? 0.22 : 1)];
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
    [-46, 12, 34, 0.9, 0.1, 0.004, 2],
    [-30, 9, 26, 0.8, 0.15, 0.007, 3],
    [-17, 6, 18, 0.6, 0.22, 0.011, 3],
    [-8, 3.5, 10, 0.45, 0.28, 0.016, 4],
    // banco di smog basso tra la via e i palazzi: le basi degli edifici affondano nella nebbia
    [-4, 1.6, 4.5, 0.5, 0.2, 0.02, 5],
    // nebbia bassa davanti al personaggio: gli copre appena i piedi
    [2.2, 0.35, 1.3, 0.35, 0.35, 0.024, 6],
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
  // niente fasci di luce (richiesta di Sere): lista vuota, resta solo la nebbia
  for (const [x, w, z] of []) {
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
const LIT = hexRGB(STYLE.yellow), MIN = hexRGB('#f7f0ed'), GLOW_DIM = '#7fc79a', DIM = hexRGB(GLOW_DIM), GLOW_HALF = '#5fa0c8', HALF = hexRGB(GLOW_HALF);
function printify(g, W, H, ppu, glow = false) {
  const img = g.getImageData(0, 0, W, H), d = img.data, P = STYLE.print, s1 = (inkRand() * 4294967295) >>> 0, bs = Math.max(2, ppu * 0.45);
  // senza grana né macchie il risultato dipende solo dal colore: si calcola una volta per colore
  // (la teca della cura si ridipinge 12 volte al secondo: così non pesa sul fotogramma)
  const flat = !P.noise && !P.blotch, memo = flat ? (glow ? PRINT_MEMO_G : PRINT_MEMO) : null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; if (d[i + 3] < 8) continue;
    const r = d[i], gg = d[i + 1], b = d[i + 2], F = FAMS[r > gg + 34 ? 1 : 0];
    let key = 0;
    if (memo) { key = (r << 16) | (gg << 8) | b; const m = memo.get(key); if (m !== undefined) { d[i] = m >> 16; d[i + 1] = (m >> 8) & 255; d[i + 2] = m & 255; continue; } }
    const i0 = i;
    printPx(d, i, r, gg, b, F, x, y, s1, bs, P, glow);
    if (memo && memo.size < 200000) memo.set(key, (d[i0] << 16) | (d[i0 + 1] << 8) | d[i0 + 2]);
  }
  g.putImageData(img, 0, 0);
}
const PRINT_MEMO = new Map(), PRINT_MEMO_G = new Map();
function printPx(d, i, r, gg, b, F, x, y, s1, bs, P, glow) {
  {
    const v = (0.3 * r + 0.59 * gg + 0.11 * b - F.L0) / (F.L2 - F.L0) + (hh(x, y, s1) - 0.5) * 2 * P.noise + blot(x / bs, y / bs, s1) * P.blotch;
    // solo ciò che è acceso (il giallo delle luci, le piante del Bionomad) resta chiaro: il resto è sagoma
    const lit = Math.abs(r - LIT[0]) + Math.abs(gg - LIT[1]) + Math.abs(b - LIT[2]) < 48;
    // le sagome non sono più a gradini: tra ombra e deep blue il tono scorre morbido, così cornici,
    // finestre e fughe restano leggibili come lievi rilievi invece che macchie
    if (lit && v >= 0.72) {
      // edifici pieni: le finestre accese sono un lume fioco caldo, non macchie azzurre
      if (!glow) { const A = F.T[1], k = 0.2; d[i] = A[0] + (MIN[0] - A[0]) * k; d[i + 1] = A[1] + (MIN[1] - A[1]) * k; d[i + 2] = A[2] + (MIN[2] - A[2]) * k; return; }
      const c = glow ? MIN : F.T[2]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; return;
    }
    // seconda luce della teca (piante sul fondo, dentro il vetro): tono medio, dà profondità
    // lato in luce delle foglie (volume 2.5D): un tono scuro appena schiarito
    if (glow && Math.abs(r - HALF[0]) + Math.abs(gg - HALF[1]) + Math.abs(b - HALF[2]) < 40) { const A = F.T[1], k = 0.22; d[i] = A[0] + (MIN[0] - A[0]) * k; d[i + 1] = A[1] + (MIN[1] - A[1]) * k; d[i + 2] = A[2] + (MIN[2] - A[2]) * k; return; }
    if (glow && Math.abs(r - DIM[0]) + Math.abs(gg - DIM[1]) + Math.abs(b - DIM[2]) < 40) { const A = F.T[1], k = 0.5; d[i] = A[0] + (MIN[0] - A[0]) * k; d[i + 1] = A[1] + (MIN[1] - A[1]) * k; d[i + 2] = A[2] + (MIN[2] - A[2]) * k; return; }
    // edifici come il personaggio: quasi una sola massa scura, i dettagli appena accennati
    const t0 = Math.max(0, Math.min(1, (v - 0.08) / 0.6)), u = t0 * t0 * (3 - 2 * t0) * (lit ? 1 : F === FAMS[0] ? 0.45 : 0.92);
    const A = F.T[0], B = F.T[1];
    d[i] = A[0] + (B[0] - A[0]) * u; d[i + 1] = A[1] + (B[1] - A[1]) * u; d[i + 2] = A[2] + (B[2] - A[2]) * u;
  }
}
function face(w, h, paint, ppu = 48, border = 1, glow = w === 1.4 && h === 2.6) {   // glow: fotogrammi del personaggio (HERO_W × HERO_H) e luci da tenere accese
  const p = Math.min(ppu, 2040 / w, 2040 / h);
  const W = Math.max(4, Math.round(w * p)), H = Math.max(4, Math.round(h * p));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g0 = cv.getContext('2d'); g0.setTransform(W / w, 0, 0, H / h, 0, 0);
  const g = inkCtx(g0);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = LW;
  paint(g, w, h);
  if (border) { g.strokeStyle = INK; g.lineWidth = LW * 2.4 * border; g.strokeRect(0, 0, w, h); }
  printify(g0, W, H, p, glow);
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
    // finestre accese: una tenda in controluce in basso, niente tratteggi; spente: un riflesso appena
    if (lit) D.rect(g, x, y + h * 0.62, w, h * 0.38, STYLE.cobaltMid, 0);
    else D.line(g, x + w * 0.5, y + h * 0.2, x + w * 0.2, y + h * 0.5, LW * 0.4, STYLE.glassLine);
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
    // niente coni di luce dipinti sulle facciate: sembravano buchi nelle masse. Gli edifici restano pieni
    return;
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
  const mk = (p, fw, fh, pp, gl = false) => typeof p === 'function' ? face(fw, fh, p, pp, 1, gl) : solid(p, fw, fh);
  const front = mk(P.front ?? STYLE.cobalt, w, h, ppu, !!P.glow);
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
    // lamiera ondulata: costole continue (le linee a tratti lasciavano puntini chiari sulla facciata)
    for (let x = 0.08; x < W; x += 0.16) D.fill(g, STYLE.cobaltMid, x - 0.015, 0, 0.03, H);
    // sporco che scende dal tetto e zoccolo più scuro: la facciata ha un po' di vita senza rumore
    const IR = (a, b) => a + inkRand() * (b - a);   // casualità separata: non sposta la disposizione della città
    for (let x = IR(0.3, 1.2); x < W; x += IR(1.4, 2.6)) D.fill(g, STYLE.cobaltDark, x, 0, IR(0.25, 0.5), IR(0.8, 2.2));
    D.fill(g, STYLE.cobaltDark, 0, H - 0.6, W, 0.6);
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
  // chiome come masse: macchie tonde senza contorno, si fondono in un'unica sagoma
  const poly = (n, rf) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.PI / 6, r = rf(i); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#fff'; g.fill(); };
  g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  if (kind === 'hex') poly(6, () => 13); else if (kind === 'diamond') poly(4, () => 14); else poly(5, () => 13);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const LEAF_KINDS = ['hex', 'diamond', 'pent'];
const leafMats = LEAF_KINDS.map(k => new THREE.MeshBasicMaterial({ map: leafTexture(k), alphaTest: 0.5, side: THREE.DoubleSide }));
const leaves = LEAF_KINDS.map(() => []), segs = [], UP = V(0, 1, 0), ZAX = V(0, 0, 1);
const leaf = (x, y, z, s, c) => leaves[Math.floor(rand() * LEAF_KINDS.length)].push({ p: [x, y, z], r: [R(-0.5, 0.5), R(-0.5, 0.5), R(0, 6.28)], s: [s * 1.25, s * 1.25, s * 1.25], c: STYLE.cobaltDark });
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
// pozza di luce dei lampioni: sfuma nel buio invece del disco pieno
let _lampPool = null;
function lampPoolMat() {
  if (_lampPool) return _lampPool;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(247,240,237,0.8)'); gr.addColorStop(0.35, 'rgba(247,240,237,0.32)'); gr.addColorStop(0.7, 'rgba(247,240,237,0.08)'); gr.addColorStop(1, 'rgba(247,240,237,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return (_lampPool = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
}
const lampXs = [];
for (let x = 4; x < LEVEL.end; x += 11) {
  if (nearEvent(x) || isCrossing(x, 3.4) || Math.abs(x - 130) < 14) continue; lampXs.push(x);
  const lamp = new THREE.Group(); lamp.position.set(x, 0, -1.6); scene.add(lamp);
  pmesh(lamp, new THREE.CylinderGeometry(0.045, 0.07, 4.2, 8), INK, 0, 2.1, 0, 0);
  pmesh(lamp, new THREE.BoxGeometry(0.05, 0.05, 1.1), INK, 0, 4.15, 0.5, 0);
  pmesh(lamp, new THREE.BoxGeometry(0.22, 0.07, 0.7), INK, 0, 4.12, 1.0, 0);
  pmesh(lamp, new THREE.BoxGeometry(0.16, 0.02, 0.6), Y, 0, 4.075, 1.0, 0);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), lampPoolMat()); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.022, 1.0); pool.renderOrder = 1; lamp.add(pool);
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
  pmesh(g, new THREE.CylinderGeometry(0.05, 0.06, 2.9, 8), INK, 2.25, 1.45, 0.48, 0);   // il palo sta dietro al cartello
  pbox(g, 0.6, 0.8, 0.08, 2.25, 2.55, 0.6, { ppu: 120, side: INK, top: INK, front: (c, w, h) => {
    D.fill(c, Y, 0, 0, w, h);
    c.fillStyle = INK; c.font = '800 0.22px Syne, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BUS', w / 2, 0.22);
    D.rect(c, 0.1, 0.42, w - 0.2, 0.28, INK, 0); c.fillStyle = Y; c.font = '700 0.18px Space Grotesk, sans-serif'; c.fillText('94', w / 2, 0.57);
  } });
  return g;
}
function office() {
  // palazzo per uffici razionalista milanese, a volumi veri (2.5D): corpo scuro, lesene che sporgono,
  // finestre incassate con il davanzale, cornicione aggettante, portico al piano terra con l'ingresso acceso
  const g = new THREE.Group();
  const W = 7.2, H = 9, DP = 4, wall = STYLE.cobaltDark, deep = STYLE.navy;
  pbox(g, W, H, DP, 0, H / 2, 0, { ppu: 36, side: (c, w, h) => { D.fill(c, deep, 0, 0, w, h); for (let y = 2.2; y < h; y += 2.1) D.fill(c, INK, 0, h - y, w, 0.06); }, top: INK, front: (c, w, h) => {
    D.fill(c, wall, 0, 0, w, h);
    // fasce marcapiano appena accennate
    for (let y = 2.2; y < h; y += 2.1) D.fill(c, deep, 0, h - y - 0.08, w, 0.08);
    // vani delle finestre (incassati: la profondità la danno i davanzali e le lesene in rilievo)
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
      const x = 0.55 + k * 1.6, y = h - (2.75 + r * 2.1) - 1.25, lit = (r * 4 + k) % 5 === 2;
      D.fill(c, INK, x, y, 1.0, 1.25);
      D.fill(c, lit ? Y : STYLE.navy, x + 0.08, y + 0.08, 0.84, 1.09);
      D.fill(c, INK, x + 0.48, y + 0.08, 0.04, 1.09);
      if (lit) D.fill(c, STYLE.cobaltMid, x + 0.08, y + 0.75, 0.84, 0.42);
    }
    // portico: arcate scure al piano terra
    D.fill(c, INK, 0, h - 2.2, w, 2.2);
    D.marks(c, w, h, 10);
  } });
  // lesene in rilievo tra le finestre
  for (let k = 0; k <= 4; k++) pbox(g, 0.28, H - 2.2, 0.22, -W / 2 + 0.28 + k * 1.6, 2.2 + (H - 2.2) / 2, DP / 2 + 0.11, { front: wall, side: deep, top: wall, ppu: 20 });
  // davanzali che proiettano un filo d'ombra
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) pbox(g, 1.15, 0.08, 0.18, -W / 2 + 1.05 + k * 1.6, 2.7 + r * 2.1, DP / 2 + 0.09, { front: deep, side: INK, top: STYLE.cobaltMid, ppu: 20 });
  // cornicione aggettante
  pbox(g, W + 0.5, 0.35, DP + 0.5, 0, H + 0.17, 0, { front: deep, side: deep, top: INK, ppu: 20 });
  // portico: pilastri davanti, ingresso vetrato acceso in fondo
  for (let k = 0; k <= 4; k++) pbox(g, 0.32, 2.2, 0.32, -W / 2 + 0.28 + k * 1.6, 1.1, DP / 2 + 0.55, { front: deep, side: INK, top: deep, ppu: 20 });
  pbox(g, W, 0.25, 0.9, 0, 2.08, DP / 2 + 0.45, { front: deep, side: deep, top: wall, ppu: 20 });
  pbox(g, 1.6, 1.9, 0.05, 0, 0.95, DP / 2 + 0.02, { front: (c, w, h) => { D.fill(c, Y, 0, 0, w, h); D.fill(c, INK, w / 2 - 0.03, 0, 0.06, h); D.fill(c, INK, 0, 0, w, 0.1); }, side: INK, ppu: 40, glow: true });
  // targa piccola, non un cartello da fumetto
  pbox(g, 1.0, 0.22, 0.04, 0, 2.45, DP / 2 + 0.23, { front: (c, w, h) => { D.fill(c, INK, 0, 0, w, h); c.fillStyle = STYLE.cobaltMid; c.font = '600 0.13px Archivo, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('UFFICI', w / 2, h / 2 + 0.01); }, side: INK, ppu: 120 });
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
// traguardo sobrio: lastra scura con la scritta minerale velata, niente cartello giallo/verde
const drawBanner = () => { const b = bannerCv.getContext('2d'); b.clearRect(0, 0, 512, 128); b.fillStyle = '#111b24'; b.beginPath(); b.roundRect(4, 20, 504, 88, 44); b.fill(); b.fillStyle = 'rgba(247,240,237,0.75)'; b.font = '600 44px Archivo, Arial, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('ARRIVO', 256, 66); bannerTex.needsUpdate = true; };
drawBanner(); document.fonts && document.fonts.ready.then(drawBanner);
const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: bannerTex, transparent: true })); banner.position.set(LEVEL.end, 2.9, -1.68); finish.add(banner);

/* tram moderno a pianale ribassato, vetrate continue e muso arrotondato */
const TRAM_RIDERS = [];
const tram = new THREE.Group(); scene.add(tram);
withBlue(() => {
const L = 12, H = 2.25, Dd = 2.2;
const side = (c, w, h) => {
  D.fill(c, STYLE.cobalt, 0, 0, w, h);
  // vetrate accese come quelle del bus; i passeggeri sono piani a parte (stesse persone sedute del bus)
  D.rect(c, 0.15, 0.3, w - 0.3, 1.05, STYLE.yellow, LW);
  for (let x = 0.15; x < w - 0.3; x += 1.5) {
    D.line(c, x, 0.3, x, 1.35, LW * 0.8);
    if (rand() < 0.55) { const px = x + R(0.3, 1.1); D.shape(c, STYLE.cobaltDark, 0, () => { c.moveTo(px - 0.22, 1.35); c.lineTo(px - 0.2, 0.75); c.quadraticCurveTo(px - 0.12, 0.67, px - 0.05, 0.75); c.lineTo(px - 0.04, 1.35); c.closePath(); }); TRAM_RIDERS.push(px); }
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
  // cerchio d'arrivo acceso: anello bianco minerale (non passa dalla nebbia) e un alone morbido a terra
  const lit = new THREE.MeshBasicMaterial({ color: '#f7f0ed', fog: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.86, 48), lit); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  const gc = document.createElement('canvas'); gc.width = gc.height = 128;
  { const q = gc.getContext('2d'), gr = q.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, 'rgba(247,240,237,0.15)'); gr.addColorStop(0.62, 'rgba(247,240,237,0.75)'); gr.addColorStop(0.75, 'rgba(247,240,237,0.35)'); gr.addColorStop(1, 'rgba(247,240,237,0)'); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06; g.add(glow);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 4), lit); arrow.position.set(0, 2.9, 0); g.add(arrow); arrow.rotation.x = Math.PI;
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
// CROWD: passante di sfondo (0..3): niente zaino, niente maschera chiara, un copricapo suo.
// Così nessuno si confonde col protagonista, l'unico con la teca accesa e il respiratore chiaro.
let CROWD = -1;
let CARRY = 0, CARRY_LOW = false;
// VESTIZIONE (cutscene di casa): cosa indossa (cappotto, sciarpa, maschera) e pose delle braccia
// [u, f] del braccio vicino / lontano. null = vestito come in partita
let DRESS = null;
let NOPACK_ = 0; // senza zaino: posato sull'hub o persone di sfondo
// zaino BIONOMAD come teca trasparente: guscio di vetro acceso dalla luce interna, dentro un piccolo
// ecosistema (terra, muschio, felci e foglie) in controluce. È l'unica cosa luminosa della sagoma.
// x, y = angolo in alto a sinistra del vetro; o: { ph, amp, lit (0..1), water, lean, dust }
function terrarium(g, x, y, w, h, o = {}) {
  const lit = o.lit ?? 1, on = lit > 0.08, B = STYLE.yellow, M = '#2f6b58';
  const r = Math.min(w * 0.5, h * 0.4);
  const shell = () => { g.moveTo(x, y + h); g.lineTo(x, y + r); g.arc(x + w / 2, y + r, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); };
  // vetro: acceso o spento; con poca luce la parte bassa resta in penombra
  // con le piante 3D il vetro spento resta in penombra leggibile: l'interno si vede sempre
  D.shape(g, on ? B : o.plants3d ? GLOW_HALF : M, 0, shell);
  g.save(); g.beginPath(); shell(); g.clip();
  if (!on && o.plants3d) D.fill(g, GLOW_DIM, x, y, w, h * 0.45);
  if (on && lit < 0.98) D.fill(g, GLOW_DIM, x, y + h * (0.15 + 0.8 * lit), w, h);
  const sw = 0.03 * Math.sin(o.ph ?? 0) * (o.amp ?? 1), lean = o.lean ?? 0;
  const soil = y + h * 0.8;
  const P = on ? INK : '#10342b', BK = on ? GLOW_DIM : '#18443a', VEIN = on ? B : M, SH = on ? GLOW_HALF : '#18443a';
  const tip = (bx, len, a, k = 1) => [bx + Math.sin(a + lean) * len + sw * k, soil - Math.cos(a + lean) * len];
  // stelo affusolato (più spesso alla base)
  const stem = (c, bx, tx, ty, wd) => D.shape(g, c, 0, () => { g.moveTo(bx - wd, soil); g.quadraticCurveTo(bx + (tx - bx) * 0.15 - wd * 0.5, soil - (soil - ty) * 0.55, tx, ty); g.quadraticCurveTo(bx + (tx - bx) * 0.15 + wd * 0.5, soil - (soil - ty) * 0.55, bx + wd, soil); g.closePath(); });
  // felce: fronda con foglioline che si accorciano verso la punta, curve verso l'alto
  const fern = (c, bx, len, a, n = 7, k = 1) => {
    const [tx, ty] = tip(bx, len, a, k); stem(c, bx, tx, ty, w * 0.018);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), px = bx + (tx - bx) * t ** 1.4, py = soil + (ty - soil) * t, l = len * 0.3 * (1 - t * 0.75), ang = Math.atan2(ty - soil, tx - bx);
      for (const sd of [-1, 1]) {
        const ex = px + Math.cos(ang + sd * 1.05) * l, ey = py + Math.sin(ang + sd * 1.05) * l;
        D.shape(g, c === P && sd > 0 ? SH : c, 0, () => { g.moveTo(px, py); g.quadraticCurveTo((px + ex) / 2 + Math.cos(ang) * l * 0.35, (py + ey) / 2 + Math.sin(ang) * l * 0.35, ex, ey); g.quadraticCurveTo((px + ex) / 2 - Math.cos(ang) * l * 0.1, (py + ey) / 2 - Math.sin(ang) * l * 0.1, px, py); });
      }
    }
  };
  // foglia larga a cuore con nervature controluce
  const leaf = (c, bx, len, a, wd, veins = true, k = 0.7) => {
    const [tx, ty] = tip(bx, len, a, k), f = 0.42;
    const mx = bx + (tx - bx) * f, my = soil + (ty - soil) * f;
    stem(c, bx, mx, my, w * 0.014);
    const dx = tx - mx, dy = ty - my, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    D.shape(g, c, 0, () => {
      g.moveTo(mx, my);
      g.bezierCurveTo(mx + nx * wd * 1.1 - dx * 0.15, my + ny * wd * 1.1 - dy * 0.15, tx + nx * wd * 0.6 - dx * 0.2, ty + ny * wd * 0.6 - dy * 0.2, tx, ty);
      g.bezierCurveTo(tx - nx * wd * 0.6 - dx * 0.2, ty - ny * wd * 0.6 - dy * 0.2, mx - nx * wd * 1.1 - dx * 0.15, my - ny * wd * 1.1 - dy * 0.15, mx, my);
    });
    if (!veins) return;
    // metà in luce: la foglia si piega lungo la nervatura e prende volume
    D.shape(g, SH, 0, () => {
      g.moveTo(mx, my);
      g.bezierCurveTo(mx + nx * wd * 1.1 - dx * 0.15, my + ny * wd * 1.1 - dy * 0.15, tx + nx * wd * 0.6 - dx * 0.2, ty + ny * wd * 0.6 - dy * 0.2, tx, ty);
      g.lineTo(mx, my);
    });
    g.strokeStyle = VEIN; g.lineWidth = w * 0.012; g.globalAlpha = 0.55;
    g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + dx * 0.85, my + dy * 0.85);
    for (const t of [0.25, 0.45, 0.65]) for (const sd of [-1, 1]) { const px = mx + dx * t, py = my + dy * t; g.moveTo(px, py); g.lineTo(px + nx * sd * wd * 0.7 * (1 - t * 0.5) + dx * 0.12, py + ny * sd * wd * 0.7 * (1 - t * 0.5) + dy * 0.12); }
    g.stroke(); g.globalAlpha = 1;
  };
  // germoglio: gambo sottile con due foglie tonde
  const sprout = (c, bx, len, a) => {
    const [tx, ty] = tip(bx, len, a, 1); stem(c, bx, tx, ty, w * 0.01);
    for (const sd of [-1, 1]) D.shape(g, c, 0, () => g.ellipse(tx + sd * w * 0.045, ty - w * 0.01, w * 0.05, w * 0.028, sd * -0.5, 0, Math.PI * 2));
  };
  // piante vere in 3D davanti al vetro (vista di spalle e zaino sull'hub): qui solo vetro e terra
  if (!o.plants3d) {
  // fondo: piante in seconda fila, velate dalla luce del vetro
  fern(BK, x + w * 0.7, h * 0.7, 0.25, 6, 0.5);
  fern(BK, x + w * 0.15, h * 0.55, -0.35, 5, 0.5);
  leaf(BK, x + w * 0.45, h * 0.62, 0.05, w * 0.16, false, 0.4);
  // primo piano: poche forme grandi e pulite, leggibili anche col personaggio piccolo
  fern(P, x + w * 0.32, h * 0.66, -0.18, 7);
  leaf(P, x + w * 0.62, h * 0.52, 0.32, w * 0.2);
  leaf(P, x + w * 0.18, h * 0.34, -0.8, w * 0.13);
  sprout(P, x + w * 0.84, h * 0.22, 0.5);
  }
  // terra e muschio sul fondo (più scura se bagnata), cuscinetti di muschio arrotondati
  const wet = (o.water ?? 1) > 0.4;
  D.shape(g, wet ? INK : '#18443a', 0, () => { g.moveTo(x, y + h); g.lineTo(x, soil + 0.01); for (let i = 0; i <= 10; i++) g.lineTo(x + (w * i) / 10, soil + 0.01 * Math.sin(i * 2.1)); g.lineTo(x + w, y + h); g.closePath(); });
  if (!o.plants3d) for (let i = 0; i < 6; i++) { const mx = x + w * (0.06 + i * 0.18), rw = w * (0.07 + (i % 2) * 0.03); D.shape(g, P, 0, () => g.ellipse(mx, soil + 0.004, rw, w * 0.045, 0, Math.PI, 0)); D.shape(g, SH, 0, () => g.ellipse(mx - rw * 0.25, soil - w * 0.022, rw * 0.45, w * 0.014, 0, 0, Math.PI * 2)); }
  // polvere nel vetro quando l'aria è viziata
  if (o.dust) for (let i = 0; i < 14; i++) D.circle(g, x + w * (0.08 + ((i * 0.37) % 0.84)), y + h * (0.15 + ((i * 0.23) % 0.6)), w * 0.013, INK, 0);
  g.restore();
  // telaio sottile del vetro (niente contorno spesso)
  D.shape(g, null, HLW * 0.5, shell);
}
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
  const arm = (psi, sleeve, cuff, skin, near = false) => {
    let u = (0.03 + 0.39 * amp) * Math.sin(psi), f = u + 0.18 + 0.06 + (0.35 * Math.max(0, Math.sin(psi)) - 0.06) * amp;
    const dp = DRESS && (near ? DRESS.near : DRESS.far);
    if (dp) { u = dp[0]; f = dp[1]; }
    if (DRESS && !DRESS.coat) sleeve = near ? P.hoodie : STYLE.cobaltDark;
    // braccia che reggono lo zaino davanti al petto (CARRY 0..1) oppure basse in avanti per posarlo (CARRY_LOW)
    if (CARRY > 0) { const [tu, tf] = CARRY_LOW ? [0.45, 0.65] : [0.7, 1.9]; u += (tu - u) * CARRY; f += (tf - f) * CARRY; }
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
  // teca trasparente sopra, base scura con i comandi sotto
  rrect(g, bx, by + bh * 0.72, bw, bh * 0.28, 0.05, P.backpack);
  terrarium(g, bx - 0.04, by - 0.26, bw + 0.08, bh * 0.72 + 0.28, { ph, amp });
  }
  // giacca aperta sulla felpa, cappuccio dietro il collo
  // cappotto lungo fino a metà coscia: l'orlo dietro si apre un poco col passo
  // senza cappotto (prima di vestirsi): solo la felpa, corta fino ai fianchi
  if (DRESS && !DRESS.coat) D.shape(g, P.hoodie, 0, () => { g.moveTo(sx - 0.13, sy - 0.03); g.lineTo(sx + 0.1, sy - 0.02); g.quadraticCurveTo(sx + 0.19, sy + 0.25, hx + 0.17, hy + 0.08); g.lineTo(hx - 0.2, hy + 0.08); g.quadraticCurveTo(sx - 0.24, sy + 0.3, sx - 0.13, sy - 0.03); g.closePath(); });
  else { const fl = 0.05 * Math.abs(Math.sin(ph)) * amp; D.shape(g, P.jacket, 0, () => { g.moveTo(sx - 0.12, sy - 0.03); g.lineTo(sx + 0.1, sy - 0.02); g.quadraticCurveTo(sx + 0.2, sy + 0.25, hx + 0.22, hy + 0.04); g.lineTo(hx + 0.24, hy + 0.34); g.quadraticCurveTo(hx, hy + 0.38, hx - 0.25 - fl, hy + 0.36); g.quadraticCurveTo(hx - 0.24, hy, sx - 0.2, sy + 0.08); g.closePath(); }); }
  if (!DRESS || DRESS.coat) D.poly(g, [[sx + 0.1, sy], [sx + 0.18, sy + 0.2], [hx + 0.22, hy + 0.04], [hx + 0.14, hy + 0.07], [sx + 0.05, sy + 0.08]], P.hoodie, HLW * 0.9);
  D.line(g, hx - 0.06, hy - 0.12, hx + 0.08, hy - 0.13, 0.022);
  D.shape(g, P.hoodie, HLW, () => g.ellipse(sx - 0.07, sy - 0.02, 0.12, 0.07, -0.3, 0, Math.PI * 2));
  // collo e testa
  D.poly(g, [[hdx - 0.07, sy + 0.02], [hdx - 0.05, hdy + 0.1], [hdx + 0.06, hdy + 0.12], [hdx + 0.05, sy]], P.neck, HLW * 0.8);
  // sciarpa avvolta al collo, la coda va indietro e si muove col passo
  if (!DRESS || DRESS.scarf) { const sw = 0.04 * Math.sin(ph * 1) * amp; D.shape(g, P.hoodie, 0, () => g.ellipse(hdx - 0.01, sy - 0.04, 0.13, 0.07, -0.15, 0, Math.PI * 2));
    D.shape(g, P.hoodie, 0, () => { g.moveTo(hdx - 0.1, sy - 0.06); g.quadraticCurveTo(hdx - 0.2, sy + 0.02 + sw, hdx - 0.26, sy + 0.12 + sw); g.lineTo(hdx - 0.21, sy + 0.17 + sw); g.quadraticCurveTo(hdx - 0.2, sy + 0.06, hdx - 0.06, sy); g.closePath(); }); }
  D.shape(g, P.skin, HLW, () => g.ellipse(hdx, hdy, 0.17, 0.2, 0, 0, Math.PI * 2));
  D.poly(g, [[hdx + 0.15, hdy - 0.03], [hdx + 0.23, hdy + 0.06], [hdx + 0.15, hdy + 0.08]], P.skin, HLW * 0.8);
  D.shape(g, P.skin, HLW * 0.8, () => g.ellipse(hdx - 0.03, hdy + 0.02, 0.04, 0.055, 0, 0, Math.PI * 2));
  D.line(g, hdx + 0.1, hdy - 0.02, hdx + 0.1, hdy + 0.03, 0.032);
  D.line(g, hdx + 0.05, hdy - 0.085, hdx + 0.15, hdy - 0.075, 0.03);
  D.line(g, hdx + 0.09, hdy + 0.125, hdx + 0.15, hdy + 0.118, 0.02);
  // capelli: calotta morbida con qualche ciuffo sulla fronte e sulla nuca (niente cresta da fumetto)
  D.shape(g, INK, 0, () => { g.moveTo(hdx + 0.16, hdy - 0.06); g.quadraticCurveTo(hdx + 0.2, hdy - 0.2, hdx + 0.06, hdy - 0.25); g.quadraticCurveTo(hdx - 0.12, hdy - 0.29, hdx - 0.2, hdy - 0.1); g.quadraticCurveTo(hdx - 0.23, hdy + 0.04, hdx - 0.15, hdy + 0.14); g.lineTo(hdx - 0.08, hdy + 0.06); g.quadraticCurveTo(hdx - 0.02, hdy - 0.08, hdx + 0.08, hdy - 0.1); g.lineTo(hdx + 0.12, hdy - 0.04); g.closePath(); });
  for (const [ax, ay, bx2, by2] of [[0.14, -0.12, 0.21, -0.06], [0.08, -0.2, 0.17, -0.17], [-0.17, 0.05, -0.2, 0.12]]) D.shape(g, INK, 0, () => { g.moveTo(hdx + ax - 0.03, hdy + ay); g.quadraticCurveTo(hdx + (ax + bx2) / 2, hdy + (ay + by2) / 2 - 0.03, hdx + bx2, hdy + by2); g.lineTo(hdx + ax + 0.02, hdy + ay + 0.03); g.closePath(); });
  if (FEMALE) {
    // capelli lunghi sciolti dietro le spalle: ondeggiano appena col passo
    const sw = 0.03 * Math.sin(ph) * amp;
    D.shape(g, INK, 0, () => { g.moveTo(hdx - 0.02, hdy - 0.26); g.quadraticCurveTo(hdx - 0.3, hdy - 0.2, hdx - 0.27, hdy + 0.1); g.quadraticCurveTo(hdx - 0.25 + sw, sy + 0.08, hdx - 0.27 + sw, sy + 0.2); g.quadraticCurveTo(hdx - 0.16 + sw, sy + 0.17, hdx - 0.12, sy + 0.02); g.lineTo(hdx - 0.08, hdy + 0.06); g.closePath(); });
  }
  if (CROWD >= 0) {
    // copricapo del passante: cappello a tesa, cappuccio, berretto con visiera, nessuno (coda)
    const C = P.hoodie, v = CROWD % 4;
    if (v === 0) { D.shape(g, C, 0, () => { g.ellipse(hdx, hdy - 0.17, 0.17, 0.12, 0, Math.PI, 0); g.closePath(); }); D.shape(g, C, 0, () => g.ellipse(hdx + 0.01, hdy - 0.17, 0.3, 0.035, 0, 0, Math.PI * 2)); }
    else if (v === 1) D.shape(g, C, 0, () => { g.moveTo(hdx + 0.17, hdy + 0.12); g.quadraticCurveTo(hdx + 0.24, hdy - 0.3, hdx - 0.06, hdy - 0.31); g.quadraticCurveTo(hdx - 0.3, hdy - 0.28, hdx - 0.27, hdy + 0.05); g.quadraticCurveTo(hdx - 0.24, sy + 0.05, hdx - 0.1, sy + 0.08); g.lineTo(hdx - 0.04, hdy + 0.12); g.quadraticCurveTo(hdx - 0.08, hdy - 0.16, hdx + 0.12, hdy - 0.12); g.closePath(); });
    else if (v === 2) { D.shape(g, C, 0, () => { g.ellipse(hdx - 0.01, hdy - 0.12, 0.2, 0.15, 0, Math.PI, 0); g.closePath(); }); D.shape(g, C, 0, () => { g.moveTo(hdx + 0.12, hdy - 0.14); g.quadraticCurveTo(hdx + 0.3, hdy - 0.13, hdx + 0.33, hdy - 0.09); g.lineTo(hdx + 0.12, hdy - 0.1); g.closePath(); }); }
    else D.shape(g, INK, 0, () => { g.ellipse(hdx - 0.22, hdy - 0.06, 0.07, 0.06, 0, 0, Math.PI * 2); });
    // mascherina di stoffa scura, piatta sul viso: niente respiratore chiaro
    D.shape(g, P.pocket, 0, () => { g.moveTo(hdx + 0.06, hdy + 0.02); g.quadraticCurveTo(hdx + 0.21, hdy + 0.02, hdx + 0.22, hdy + 0.12); g.quadraticCurveTo(hdx + 0.2, hdy + 0.21, hdx + 0.07, hdy + 0.2); g.closePath(); });
  } else if (!DRESS || DRESS.mask) {
  // stesso seme per la maschera in ogni fotogramma: i suoi contorni non tremolano camminando
  const keepMR = inkR; inkR = mulberry32(5150);
  // maschera del BIONOMAD su naso e bocca, elastico dietro la testa, tubo che scende allo zaino
  D.line(g, hdx + 0.09, hdy + 0.05, hdx - 0.16, hdy - 0.02, 0.022);
  // tubo della maschera: un solo tratto scuro che scende dietro la spalla ed entra nella base dello zaino
  // (non attraversa più la teca, niente filo chiaro che sfarfalla)
  if (!NOPACK) { g.strokeStyle = STYLE.navy; g.lineWidth = 0.045; g.lineCap = 'round'; g.beginPath(); g.moveTo(hdx + 0.12, hdy + 0.22); g.bezierCurveTo(hdx - 0.04, sy + 0.05, sx - 0.12, sy + 0.32, bx + bw * 0.98, by + bh * 0.8); g.stroke(); }
  // maschera del BIONOMAD: respiratore a muso che sporge dal viso, chiaro sulla sagoma scura così si
  // riconosce subito. Bordo in ombra, lato in luce, tre prese d'aria e la cinghia sopra l'orecchio
  const mask = () => { g.moveTo(hdx + 0.04, hdy - 0.005); g.quadraticCurveTo(hdx + 0.2, hdy - 0.05, hdx + 0.29, hdy + 0.07); g.quadraticCurveTo(hdx + 0.31, hdy + 0.17, hdx + 0.24, hdy + 0.22); g.quadraticCurveTo(hdx + 0.1, hdy + 0.25, hdx + 0.04, hdy + 0.17); g.quadraticCurveTo(hdx + 0.0, hdy + 0.08, hdx + 0.04, hdy - 0.005); };
  D.shape(g, GLOW_DIM, 0, mask);
  g.strokeStyle = STYLE.yellow; g.lineWidth = 0.018; g.lineCap = 'round'; g.beginPath(); g.moveTo(hdx + 0.09, hdy + 0.015); g.quadraticCurveTo(hdx + 0.21, hdy - 0.02, hdx + 0.27, hdy + 0.07); g.stroke();
  D.shape(g, GLOW_HALF, 0, () => { g.moveTo(hdx + 0.04, hdy + 0.17); g.quadraticCurveTo(hdx + 0.12, hdy + 0.245, hdx + 0.24, hdy + 0.22); g.quadraticCurveTo(hdx + 0.14, hdy + 0.21, hdx + 0.07, hdy + 0.15); g.closePath(); });
  for (let k = 0; k < 3; k++) D.line(g, hdx + 0.15 + k * 0.035, hdy + 0.1 + k * 0.012, hdx + 0.17 + k * 0.035, hdy + 0.19 - k * 0.008, 0.016, INK);
  D.line(g, hdx + 0.05, hdy + 0.02, hdx - 0.14, hdy - 0.05, 0.03, GLOW_HALF);
  D.line(g, hdx + 0.05, hdy + 0.16, hdx - 0.12, hdy + 0.12, 0.026, GLOW_HALF);
  // niente pallino del filtro (richiesta di Sere): la maschera è solo una sagoma scura
  inkR = keepMR;
  }
  // cinghia sopra la spalla, poi il braccio vicino
  if (!NOPACK) { g.strokeStyle = INK; g.lineWidth = 0.05; g.beginPath(); g.moveTo(sx - 0.17, sy + 0.03); g.quadraticCurveTo(sx - 0.02, sy - 0.08, sx + 0.07, sy + 0.08); g.lineTo(sx + 0.03, sy + 0.46); g.stroke(); }
  arm(ph + Math.PI, P.jacket, P.hoodie, P.skin, true);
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
  if (NOPACK) return;   // zaino posato sull'hub: di schiena si vede solo la giacca
  for (const s of [-1, 1]) D.line(g, cx + s * 0.16, by + 0.04, cx + s * 0.2, sy - 0.03, 0.05);
  // elastico della maschera dietro la testa e tubo che scende dal lato
  D.line(g, cx - 0.17, hdy + 0.04, cx + 0.17, hdy + 0.06, 0.026, '#eef0cf');
  g.strokeStyle = INK; g.lineWidth = 0.06; g.beginPath(); g.moveTo(cx + 0.17, hdy + 0.12); g.quadraticCurveTo(cx + 0.24, sy, cx + 0.08, by + 0.03); g.stroke();
  g.strokeStyle = STYLE.cobaltMid; g.lineWidth = 0.032; g.beginPath(); g.moveTo(cx + 0.17, hdy + 0.12); g.quadraticCurveTo(cx + 0.24, sy, cx + 0.08, by + 0.03); g.stroke();
  rrect(g, bx, by + bh * 0.7, bw, bh * 0.3, 0.06, P.backpack);
  terrarium(g, bx - 0.03, by - 0.2, bw + 0.06, bh * 0.7 + 0.22, { plants3d: true });
  D.line(g, cx - 0.1, by + bh * 0.85, cx + 0.1, by + bh * 0.85, 0.018, STYLE.cobaltMid);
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
  g.strokeStyle = STYLE.cobaltMid; g.lineWidth = 0.032; g.beginPath(); g.moveTo(cx + 0.17, hdy + 0.12); g.quadraticCurveTo(cx + 0.26, sy - 0.04, cx + 0.12, by + 0.02); g.stroke();
  rrect(g, bx, by + 0.36, bw, bh - 0.36, 0.06, P.backpack);
  // teca trasparente con l'ecosistema; la luce della lampada la accende da dentro
  const wx = bx, wy = by - 0.1, ww = bw, wh = 0.48;
  const lit = o.light > 0.08;
  // la ventola muove le foglie: più aria, più ondeggiano
  terrarium(g, wx, wy, ww, wh, { ph: o.t * (o.venting ? 7 : 2), amp: o.venting ? 2.4 : 0.5, lit: o.light, water: o.water, lean: o.air < 0.4 ? 0.35 : 0, dust: o.air < 0.5 && !o.venting, plants3d: true });
  g.save(); g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.closePath(); g.clip();
  // LUCE: lampada in alto nella teca, i raggi scendono e si allargano con l'intensità
  D.fill(g, INK, wx + ww * 0.25, wy + 0.035, ww * 0.5, 0.018);
  if (lit) for (let i = 0; i < 5; i++) { const lx = wx + ww * (0.3 + i * 0.1), sp = 0.06 * o.light; g.globalAlpha = 0.5; D.poly(g, [[lx - 0.006, wy + 0.055], [lx + 0.006, wy + 0.055], [lx + sp, wy + 0.055 + 0.3 * o.light], [lx - sp, wy + 0.055 + 0.3 * o.light]], STYLE.yellow, 0); g.globalAlpha = 1; }
  // ACQUA: barra con gli ugelli, gocce scure in controluce e schizzi sul terriccio
  const soilY = wy + wh * 0.8;
  D.line(g, wx + 0.04, wy + 0.2, wx + ww - 0.04, wy + 0.2, 0.012, INK);
  for (let k = 0; k < 6; k++) D.circle(g, wx + 0.07 + k * (ww - 0.14) / 5, wy + 0.207, 0.008, INK, 0);
  if (o.irrigating || o.tap) for (let i = 0; i < 18; i++) {
    const col = i % 6, ph = (o.t * 2.2 + i * 0.37) % 1, dx = wx + 0.07 + col * (ww - 0.14) / 5 + Math.sin(i * 3.1) * 0.006, dy = wy + 0.215 + ph * (soilY - wy - 0.215);
    D.shape(g, INK, 0, () => { g.moveTo(dx, dy - 0.016); g.quadraticCurveTo(dx + 0.008, dy, dx, dy + 0.007); g.quadraticCurveTo(dx - 0.008, dy, dx, dy - 0.016); });
    if (ph > 0.85) { const r = (ph - 0.85) / 0.15 * 0.025; g.strokeStyle = INK; g.lineWidth = 0.004; g.beginPath(); g.ellipse(dx, soilY - 0.004, r, r * 0.3, 0, Math.PI, 0); g.stroke(); }
  }
  // ARIA: correnti che attraversano la teca e portano via la polvere
  if (o.venting || o.hold) for (let i = 0; i < 6; i++) {
    const yy = wy + 0.1 + i * 0.05, sh = (o.t * 1.4 + i * 0.23) % 1, x1 = wx - 0.05 + sh * (ww + 0.1);
    g.strokeStyle = GLOW_HALF; g.lineWidth = 0.007; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1 - 0.09, yy); g.bezierCurveTo(x1 - 0.06, yy - 0.02, x1 - 0.03, yy + 0.02, x1, yy); g.stroke();
    D.circle(g, x1 + 0.02, yy + Math.sin(o.t * 6 + i) * 0.01, 0.005, INK, 0);
  }
  // TEMPERATURA: fuori range l'aria trema (onde di calore che salgono)
  if (o.tempOk === false) for (let i = 0; i < 4; i++) {
    const bx0 = wx + ww * (0.2 + i * 0.2), ph = (o.t * 0.8 + i * 0.25) % 1, yy = soilY - ph * (soilY - wy - 0.1);
    g.strokeStyle = GLOW_HALF; g.lineWidth = 0.006; g.beginPath();
    for (let k = 0; k <= 8; k++) { const yk = yy - k * 0.012; g.lineTo(bx0 + Math.sin(k * 1.3 + o.t * 8) * 0.008, yk); }
    g.stroke();
  }
  g.restore();
  // display della temperatura
  const dy0 = by + 0.43;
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
const CARE_PPU = 320;   // teca nitida anche da vicino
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
  // stesso seme a ogni ridisegno: contorni e grana restano fermi (niente tratto che "frigge" di spalle)
  const keepR = inkR; inkR = mulberry32(9137);
  withLines(() => withBlue(() => drawBackCare(g, o)));
  Object.assign(L, keep);
  printify(g0, careCv.width, careCv.height, CARE_PPU, true);
  inkR = keepR;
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
  // fog: false — il personaggio è il punto focale: sagoma netta e teca accesa anche nello smog fitto
  // bordi morbidi: il contorno usa l'alpha sfumata del disegno (con alphaTest alto veniva seghettato da vicino)
  const mat = new THREE.MeshBasicMaterial({ map: idle[0], transparent: true, alphaTest: 0.03, side: THREE.DoubleSide, fog: false });
  const root = new THREE.Group(), flip = new THREE.Group(); root.add(flip);
  const sprite = new THREE.Mesh(new THREE.PlaneGeometry(HERO_W, HERO_H), mat); sprite.position.y = HERO_H / 2 - 0.05; flip.add(sprite);
  const pack = new THREE.Object3D(); pack.position.set(0, 1.37, 0.02); root.add(pack);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), flat(INK)); shadow.rotation.x = -Math.PI / 2; shadow.scale.x = 1.3; shadow.position.y = 0.025; root.add(shadow);
  return { root, flip, sprite, mat, walk, settle, idle, back, pack };
}
const hero = withLines(() => withBlue(makeHero)); hero.root.scale.setScalar(1.12); scene.add(hero.root);
// controluce dietro al personaggio: un alone tenue che stacca la sagoma dai palazzi scuri
// (il punto focale della scena resta sempre leggibile, anche nello smog di Delhi)
{
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(247,240,237,1)'); gr.addColorStop(0.3, 'rgba(247,240,237,0.5)'); gr.addColorStop(0.65, 'rgba(247,240,237,0.12)'); gr.addColorStop(1, 'rgba(247,240,237,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  // controluce: un velo verticale che svanisce verso il basso (non taglia il pavimento)
  // texture quadrata con il gradiente tutto dentro: stirata sul piano diventa un'ellisse morbida, senza bordi
  const vc = document.createElement('canvas'); vc.width = 128; vc.height = 128;
  const vg = vc.getContext('2d'), vr = vg.createRadialGradient(64, 56, 2, 64, 60, 62);
  vr.addColorStop(0, 'rgba(247,240,237,0.9)'); vr.addColorStop(0.5, 'rgba(247,240,237,0.25)'); vr.addColorStop(1, 'rgba(247,240,237,0)');
  vg.fillStyle = vr; vg.fillRect(0, 0, 128, 128);
  vg.globalCompositeOperation = 'destination-in';
  const fade = vg.createLinearGradient(0, 0, 0, 128);   // sfuma anche in alto e in basso fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.25, 'rgba(0,0,0,1)'); fade.addColorStop(0.7, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  vg.fillStyle = fade; vg.fillRect(0, 0, 128, 128);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(vc), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.set(0, 1.85, -0.3); halo.renderOrder = 1; hero.root.add(halo);
  // pozza di luce morbida ai piedi: la teca illumina il marciapiede, bordi che sfumano nel buio
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.03, 0.1); pool.renderOrder = 1; hero.root.add(pool);
  hero.halo = halo; hero.pool = pool;
  // niente alone attorno allo zaino (richiesta di Sere): la teca è accesa da sola
  hero.packGlow = null;
}

/* ===== piante 3D della teca: geometria vera (non disegnata), illuminata dalla luce interna =====
   foglie piegate lungo la nervatura, felci con foglioline orientate nello spazio, muschio a cuscinetti.
   Ondeggiano e il ciuffo ruota appena: si vede il volume (effetto 2.5D/3D, non un disegno piatto). */
const hubPlants = [];
const PLANT_COL = { base: new THREE.Color('#0f1a22'), mid: new THREE.Color('#284860'), tip: new THREE.Color('#4d6e86'), moss: new THREE.Color('#1c2b39'), soil: new THREE.Color('#0b1218') };
function leafGeo(len, wid, fold = 0.35, bend = 0.25, nV = 9, nU = 4) {
  const pos = [], col = [], idx = [], c = new THREE.Color();
  for (let j = 0; j <= nV; j++) {
    const v = j / nV, hw = wid * Math.sin(Math.PI * Math.min(1, v ** 0.75)) * (1 - 0.2 * v);
    for (let i = 0; i <= nU; i++) {
      const u = i / nU * 2 - 1, x = u * hw;
      // piega a V lungo la nervatura + la foglia si curva all'indietro verso la punta
      const z = Math.abs(x) * fold - bend * len * v * v;
      pos.push(x, len * v, z);
      c.copy(PLANT_COL.base).lerp(PLANT_COL.mid, Math.min(1, v * 1.4)).lerp(PLANT_COL.tip, Math.max(0, v - 0.55) * 1.2 + Math.abs(u) * 0.12);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < nV; j++) for (let i = 0; i < nU; i++) { const a = j * (nU + 1) + i, b = a + nU + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const plantMat = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
function plants3D(k = 1) {
  const root = new THREE.Group(), sway = [], mat = plantMat();
  const stemMat = new THREE.MeshLambertMaterial({ color: PLANT_COL.base, fog: false });
  // piani di taglio (lati, terra, cima del vetro): niente foglie fuori dalla teca
  const clip = [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()];
  mat.clippingPlanes = clip; stemMat.clippingPlanes = clip;
  // ogni pianta è un perno alla base: ruotandolo ondeggia tutta
  const pivot = (x, z, yaw, ph) => { const p = new THREE.Group(); p.position.set(x * k, 0, z * k); p.rotation.y = yaw; root.add(p); sway.push({ p, ph, rz: 0, rx: 0 }); return p; };
  const leaf = (p, len, wid, tilt, roll = 0, fold, bend) => { const m = new THREE.Mesh(leafGeo(len * k, wid * k, fold, bend), mat); m.rotation.set(-tilt, roll, 0, 'YXZ'); p.add(m); return m; };
  // felce: stelo curvo con foglioline alterne che si accorciano verso la punta
  const fern = (x, z, yaw, len, lean, n, ph) => {
    const p = pivot(x, z, yaw, ph);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, len * 0.55 * k, 0), new THREE.Vector3(Math.sin(lean) * len * 0.5 * k, len * k, -0.04 * k));
    p.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.006 * k, 5, false), stemMat));
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), at = curve.getPoint(t), l = len * 0.3 * (1 - t * 0.7);
      for (const sd of [-1, 1]) {
        const m = new THREE.Mesh(leafGeo(l * k, 0.016 * k * (1 - t * 0.4), 0.5, 0.18, 6, 2), mat);
        m.position.copy(at); m.rotation.set(0.35 * sd, sd * 0.5, sd * (1.15 - t * 0.3), 'YXZ'); p.add(m);
      }
    }
    const tip = new THREE.Mesh(leafGeo(len * 0.12 * k, 0.014 * k, 0.4, 0.1, 5, 2), mat); tip.position.copy(curve.getPoint(1)); tip.rotation.z = -lean; p.add(tip);
  };
  // foglie larghe (a cuore), orientate in profondità: una verso chi guarda, una di tre quarti
  const broad = (x, z, yaw, len, wid, tilt, ph, n = 1) => { const p = pivot(x, z, yaw, ph); for (let i = 0; i < n; i++) leaf(p, len * (1 - i * 0.25), wid, tilt + i * 0.5, (i - (n - 1) / 2) * 1.1, 0.45, 0.3); };
  fern(-0.12, -0.04, 0.3, 0.36, 0.25, 8, 0);
  fern(0.14, -0.06, -0.6, 0.3, -0.35, 7, 1.7);
  broad(0.06, 0.03, 0.2, 0.3, 0.1, 0.3, 0.8, 2);
  broad(-0.15, 0.05, -0.9, 0.22, 0.075, 0.5, 2.4, 1);
  broad(0.18, 0.06, 0.9, 0.17, 0.06, 0.25, 3.1, 2);
  // germoglio al centro
  { const p = pivot(-0.02, 0.07, 0, 4); p.add(new THREE.Mesh(new THREE.CylinderGeometry(0.004 * k, 0.006 * k, 0.09 * k, 5).translate(0, 0.045 * k, 0), stemMat));
    for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.022 * k, 10, 6), mat); m.scale.set(1.4, 0.35, 0.9); m.position.set(sd * 0.022 * k, 0.09 * k, 0); m.rotation.z = sd * -0.5; p.add(m); } }
  // muschio: cuscinetti morbidi sulla terra
  const mossMat = new THREE.MeshLambertMaterial({ color: PLANT_COL.moss, fog: false, clippingPlanes: clip });
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045 * k, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mossMat); m.scale.set(1 + (i % 3) * 0.35, 0.55, 0.8); m.position.set((-0.2 + i * 0.066) * k, -0.004 * k, ((i % 2) * 0.04 - 0.01) * k); root.add(m); }
  // luce della teca: dall'alto, calda come la lampada; una seconda da davanti per staccare le foglie
  const top = new THREE.PointLight('#f7f0ed', 2.2, 0, 0); top.position.set(0, 0.42 * k, 0.12 * k); root.add(top);
  const amb = new THREE.HemisphereLight('#a5b5c2', '#111b24', 0.6); root.add(amb);
  root.userData = { sway, top, amb, t: Math.random() * 10, clip, hw: 0.24 * k, hh: 0.4 * k };
  return root;
}
// anima le piante: amp = quanto ondeggiano (la ventola le muove di più), lit = luce della lampada
const _cn = new THREE.Vector3();
function swayPlants(pl, dt, amp = 0.5, lit = 1, lean = 0) {
  const u = pl.userData; u.t += dt;
  for (const s of u.sway) { s.p.rotation.z = (Math.sin(u.t * (1.3 + amp) + s.ph) * 0.05 + lean * 0.5) * (0.5 + amp); s.p.rotation.x = Math.sin(u.t * 0.9 + s.ph * 1.7) * 0.03 * (0.5 + amp); }
  pl.rotation.y = Math.sin(u.t * 0.35) * 0.22;      // il ciuffo gira piano: si vede la profondità
  // mai al buio, mai bruciate: le foglie restano scure e leggibili sul vetro chiaro anche a lampada piena
  u.top.intensity = 0.9 + 1.0 * lit;
  // vetro nello spazio del genitore (fermo): x in [-hw, hw], y tra la terra e la cima
  const P = pl.parent; if (!P) return;
  // matrice di QUESTO fotogramma (non quella vecchia): altrimenti per un istante il vetro
  // "taglia" le piante nel punto sbagliato e spariscono (scatto quando il pg si gira o si sposta)
  P.updateWorldMatrix(true, false);
  const y0 = pl.position.y - 0.004, M = P.matrixWorld;
  u.clip[0].set(_cn.set(1, 0, 0), u.hw).applyMatrix4(M); u.clip[1].set(_cn.set(-1, 0, 0), u.hw).applyMatrix4(M);
  u.clip[2].set(_cn.set(0, 1, 0), -y0).applyMatrix4(M); u.clip[3].set(_cn.set(0, -1, 0), y0 + u.hh).applyMatrix4(M);
}
// piante 3D dello zaino indossato (vista di spalle e cura)
const packPlants = plants3D(1); packPlants.visible = false; hero.flip.add(packPlants);

/* ===== festa di fine task / passo del tutorial: la teca si accende, un'onda di luce si allarga
   e piccole luci (ossigeno) salgono morbide dallo zaino. Tutto additivo, senza scatti. ===== */
const celFx = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const q = c.getContext('2d');
  const dot = q.createRadialGradient(64, 64, 0, 64, 64, 64); dot.addColorStop(0, 'rgba(247,240,237,1)'); dot.addColorStop(0.35, 'rgba(247,240,237,0.5)'); dot.addColorStop(1, 'rgba(247,240,237,0)');
  q.fillStyle = dot; q.fillRect(0, 0, 128, 128);
  const r = document.createElement('canvas'); r.width = r.height = 256;
  const rq = r.getContext('2d'), rg = rq.createRadialGradient(128, 128, 80, 128, 128, 128);
  rg.addColorStop(0, 'rgba(247,240,237,0)'); rg.addColorStop(0.72, 'rgba(247,240,237,0.85)'); rg.addColorStop(1, 'rgba(247,240,237,0)');
  rq.fillStyle = rg; rq.fillRect(0, 0, 256, 256);
  const add = (tex) => new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tex), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false });
  const g = new THREE.Group(); g.visible = false; g.renderOrder = 5; hero.root.add(g);
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), add(r)); ring.renderOrder = 5; g.add(ring);
  const bloom = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), add(c)); bloom.renderOrder = 5; g.add(bloom);
  const motes = [...Array(16)].map((_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), add(c)); m.renderOrder = 5; g.add(m); m.userData = { a: (i / 16) * Math.PI * 2 + Math.random() * 0.4, sp: 0.6 + Math.random() * 0.7, d: Math.random() * 0.35, s: 0.06 + Math.random() * 0.07 }; return m; });
  return { g, ring, bloom, motes, t: -1, at: new THREE.Vector3() };
})();
const easeOut = (u) => 1 - (1 - u) ** 3;
function celebrate() { celFx.t = 0; celFx.g.visible = true; }
function updateCelebrate(dt) {
  if (celFx.t < 0) return;
  celFx.t += dt;
  const t = celFx.t, T = 2.2;
  if (t > T) { celFx.t = -1; celFx.g.visible = false; return; }
  // centro: la teca (di spalle è al centro della schiena, di lato dietro le spalle)
  const back = hero.mat.map === careTex || hero.mat.map === hero.back[0];
  celFx.g.position.set(back ? 0 : -0.32 * hero.flip.scale.x, back ? (hero.mat.map === careTex ? 1.62 : 1.55) : 1.62, 0.12);
  // onda di luce che si allarga e svanisce
  const u = Math.min(1, t / 1.1);
  celFx.ring.scale.setScalar(0.3 + 1.4 * easeOut(u)); celFx.ring.material.opacity = 0.3 * (1 - u) ** 1.5;
  // la teca si illumina e poi torna normale
  const b = t < 0.25 ? t / 0.25 : Math.max(0, 1 - (t - 0.25) / 1.2);
  celFx.bloom.material.opacity = 0.16 * b; celFx.bloom.scale.setScalar(0.9 + 0.3 * b);
  // luci che salgono ondeggiando
  for (const m of celFx.motes) {
    const k = m.userData, v = Math.max(0, t - k.d) / (T - k.d);
    const r = 0.12 + 0.35 * easeOut(Math.min(1, v * 1.6));
    m.position.set(Math.cos(k.a) * r + Math.sin(t * 3 + k.a) * 0.04, v * 1.3 * k.sp, Math.sin(k.a) * 0.05);
    m.scale.setScalar(k.s * (1 - v * 0.5));
    m.material.opacity = v <= 0 ? 0 : Math.min(1, v * 6) * (1 - v) ** 1.2;
  }
  // le piante 3D fanno un piccolo "respiro" e prendono più luce
  if (packPlants.visible) { const s = 1 + 0.12 * Math.sin(Math.min(1, t / 0.9) * Math.PI); packPlants.scale.setScalar(s); packPlants.userData.top.intensity += 0.6 * b; }
  else packPlants.scale.setScalar(1);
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
const _hp = new THREE.Vector3(), _hw = new THREE.Vector3(), _pp = new THREE.Vector3(), _pl = new THREE.Vector3();
const SHOW = { cam: null, px: 0, py: 0, decor: [], pose: null, care: null, careAt: -1 };
const _pk = new THREE.Vector3();
// il personaggio senza zaino (posato sull'hub): disegnato solo la prima volta che serve
let bare = null;
function bareSet() {
  if (bare) return bare;
  const L = STYLE.lines, keep = { ...L };
  Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 }); NOPACK = true;
  const frame = (draw) => withLines(() => face(HERO_W, HERO_H, draw, 180, 0).map);
  withBlue(() => {
    bare = {
      walk: [...Array(WALK_N)].map((_, i) => frame((g) => drawSide(g, (i / WALK_N) * Math.PI * 2, true))),
      settle: [0, Math.PI].map((ph) => SETTLE.map((a) => frame((g) => drawSide(g, ph, true, a)))),
      idle: [frame((g) => drawSide(g, 0, false))],
      back: [frame((g) => drawBack(g))],
    };
  });
  NOPACK = false; Object.assign(L, keep);
  return bare;
}
// VESTIZIONE: in casa, prima di uscire, è in felpa (camminata e posa); poi si infila il cappotto,
// si avvolge la sciarpa e si mette la maschera. Senza zaino (è ancora sull'hub)
let casual = null, dressFr = null;
function casualSet() {
  if (casual) return casual;
  const L = STYLE.lines, keep = { ...L };
  Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 }); NOPACK = true; DRESS = { coat: false, scarf: false, mask: false };
  const frame = (draw) => withLines(() => face(HERO_W, HERO_H, draw, 180, 0).map);
  withBlue(() => {
    casual = {
      walk: [...Array(WALK_N)].map((_, i) => frame((g) => drawSide(g, (i / WALK_N) * Math.PI * 2, true))),
      settle: [0, Math.PI].map((ph) => SETTLE.map((a) => frame((g) => drawSide(g, ph, true, a)))),
      idle: [frame((g) => drawSide(g, 0, false))],
      back: [frame((g) => drawBack(g))],
    };
  });
  NOPACK = false; DRESS = null; Object.assign(L, keep);
  return casual;
}
// la sequenza: [durata, cosa indossa, braccio vicino [u, f], braccio lontano [u, f]]
const DRESS_SEQ = [
  [0.35, { coat: false, scarf: false, mask: false }, null, null],
  // il cappotto: il braccio lontano entra nella manica dietro la schiena, poi le spalle si sistemano
  [0.3, { coat: true, scarf: false, mask: false }, null, [-0.55, -0.25]],
  [0.3, { coat: true, scarf: false, mask: false }, [0.35, 0.9], [-0.35, 0.1]],
  [0.3, { coat: true, scarf: false, mask: false }, [0.9, 2.7], null],
  // la sciarpa: la mano gira attorno al collo
  [0.35, { coat: true, scarf: true, mask: false }, [0.7, 3.6], null],
  [0.3, { coat: true, scarf: true, mask: false }, [0.55, 3.3], null],
  // la maschera: la mano sale al viso, la preme, poi scende
  [0.25, { coat: true, scarf: true, mask: false }, [1.05, 3.05], null],
  [0.45, { coat: true, scarf: true, mask: true }, [1.25, 3.2], null],
  [0.25, { coat: true, scarf: true, mask: true }, [0.7, 2.2], null],
];
function dressFrames() {
  if (dressFr) return dressFr;
  const L = STYLE.lines, keep = { ...L };
  Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 }); NOPACK = true;
  withBlue(() => { dressFr = DRESS_SEQ.map(([, wear, near, far]) => { DRESS = { ...wear, near, far }; const t = withLines(() => face(HERO_W, HERO_H, (g) => drawSide(g, 0, false), 180, 0).map); DRESS = null; return t; }); });
  NOPACK = false; Object.assign(L, keep);
  return dressFr;
}
// fotogrammi del personaggio che porta lo zaino in mano: braccia che salgono (reach), camminata
// con lo zaino davanti, braccia basse per posarlo. Senza zaino sulla schiena (è nelle mani)
let carry = null;
function carrySet() {
  if (carry) return carry;
  const L = STYLE.lines, keep = { ...L };
  Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 }); NOPACK = true;
  const frame = (draw) => withLines(() => face(HERO_W, HERO_H, draw, 180, 0).map);
  withBlue(() => {
    const at = (c, low, fn) => { CARRY = c; CARRY_LOW = low; const t = frame(fn); CARRY = 0; CARRY_LOW = false; return t; };
    carry = {
      reach: [0.35, 0.7, 1].map((c) => at(c, false, (g) => drawSide(g, 0, false))),
      walk: [...Array(12)].map((_, i) => at(1, false, (g) => drawSide(g, (i / 12) * Math.PI * 2, true, 0.6))),
      low: [0.5, 1].map((c) => at(c, true, (g) => drawSide(g, 0, false))),
    };
  });
  NOPACK = false; Object.assign(L, keep);
  return carry;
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
  // interni in stile Limbo: stanze in penombra (pareti e pavimento nei blu scuri), l'unica luce
  // entra dalle finestre sulla città nello smog
  milano: { wall: STYLE.cobalt, floor: 'oak', trim: STYLE.cobaltDark, sofa: STYLE.cobaltDark, accent: STYLE.cobaltMid, glass: true },
  reykjavik: { wall: STYLE.cobalt, floor: 'planks', trim: STYLE.cobaltDark, sofa: STYLE.cobaltDark, accent: STYLE.cobalt, planks: true, stove: true },
  delhi: { wall: STYLE.cobalt, floor: 'tiles', trim: STYLE.cobaltDark, sofa: STYLE.cobaltDark, accent: STYLE.cobalt, fan: true, jaali: true },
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
  NOPACK = true; npcTex[k] = withLines(() => face(HERO_W, HERO_H, (g) => drawSide(g, 0, false), 130, 0).map); NOPACK = false;
  Object.assign(L, kl); STYLE.person = keep;
  return npcTex[k];
}
const npcs = [];
function addNpc(parent, x, z, k, faceLeft = true) {
  // stessa sagoma dei passanti (niente respiratore chiaro): nessuno si confonde col protagonista
  const m = new THREE.Mesh(new THREE.PlaneGeometry(HERO_W, HERO_H), new THREE.MeshBasicMaterial({ map: crowdSet(k % 4).idle, transparent: true, alphaTest: 0.03, side: THREE.DoubleSide, fog: false }));
  const root = new THREE.Group(); root.position.set(x, 0, z); root.scale.setScalar(1.12);
  m.position.y = HERO_H / 2 - 0.05; if (faceLeft) m.scale.x = -1; root.add(m);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), flat(INK)); sh.rotation.x = -Math.PI / 2; sh.scale.x = 1.3; sh.position.y = 0.025; root.add(sh);
  parent.add(root); npcs.push(root); return root;
}
// città vista dalle finestre: cielo chiaro, tre file di sagome che si velano con la distanza
// (lontano = tono medio della luce, vicino = sagome piene), qualche finestra accesa fioca
const viewPaint = (g, w, h) => {
  D.fill(g, STYLE.yellow, 0, 0, w, h);
  for (let x = -0.3; x < w; x += R(0.35, 0.7)) { const bh = R(h * 0.35, h * 0.95), bw = R(0.3, 0.6); D.fill(g, GLOW_DIM, x, h - bh, bw, bh); if (rand() < 0.3) D.fill(g, GLOW_DIM, x + bw * 0.45, h - bh - 0.35, 0.03, 0.35); }
  for (let x = -0.2; x < w; x += R(0.5, 1.0)) { const bh = R(h * 0.2, h * 0.6), bw = R(0.45, 0.85); D.fill(g, STYLE.cobaltDark, x, h - bh, bw, bh); for (let y = h - bh + 0.18; y < h - 0.1; y += 0.28) for (let k = 0; k < 2; k++) if (rand() < 0.25) D.fill(g, GLOW_DIM, x + 0.1 + k * bw * 0.45, y, bw * 0.18, 0.08); }
  D.fill(g, INK, 0, h * 0.9, w, h * 0.1);
  for (let x = 0; x < w; x += R(0.6, 1.3)) D.fill(g, INK, x, h * 0.82, R(0.3, 0.7), h * 0.1);
};
const roomBeamTex = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(247,240,237,0)'); g.addColorStop(0.18, 'rgba(247,240,237,0.75)'); g.addColorStop(1, 'rgba(247,240,237,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 256);
  const s2 = x.createLinearGradient(0, 0, 64, 0); s2.addColorStop(0, 'rgba(0,0,0,1)'); s2.addColorStop(0.35, 'rgba(0,0,0,0)'); s2.addColorStop(0.65, 'rgba(0,0,0,0)'); s2.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = s2; x.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
})();
const roomShadeTex = (() => {
  const c = document.createElement('canvas'); c.width = 8; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(17,27,36,0.7)'); g.addColorStop(0.35, 'rgba(17,27,36,0)'); g.addColorStop(0.7, 'rgba(17,27,36,0)'); g.addColorStop(1, 'rgba(17,27,36,0.85)');
  x.fillStyle = g; x.fillRect(0, 0, 8, 128);
  return new THREE.CanvasTexture(c);
})();
const roomPoolTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(247,240,237,0.9)'); g.addColorStop(1, 'rgba(247,240,237,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
// veduta dalle finestre di ufficio e mensa: UN solo panorama continuo dietro tutte le finestre (ogni vetro
// ne mostra un pezzo diverso, niente ripetizioni). Edifici e monumenti veri della città disegnati come
// sagome nello smog (stile Limbo): tre piani, quelli lontani velati di nebbia, nitidi a qualunque zoom
const PANO_MONUMENTS = {
  // [nome, disegno(q, x, base, s)] — s = scala in px per metro di disegno
  milano: [
    ['Torre Velasca', (q, x, b, s) => { q.fillRect(x - 5 * s, b - 70 * s, 10 * s, 70 * s); q.beginPath(); q.moveTo(x - 5 * s, b - 70 * s); q.lineTo(x - 8 * s, b - 76 * s); q.lineTo(x - 8 * s, b - 100 * s); q.lineTo(x + 8 * s, b - 100 * s); q.lineTo(x + 8 * s, b - 76 * s); q.lineTo(x + 5 * s, b - 70 * s); q.fill(); q.fillRect(x - 6 * s, b - 104 * s, 12 * s, 4 * s); }],
    ['Duomo', (q, x, b, s) => { q.fillRect(x - 30 * s, b - 38 * s, 60 * s, 38 * s); q.beginPath(); q.moveTo(x - 30 * s, b - 38 * s); q.lineTo(x, b - 52 * s); q.lineTo(x + 30 * s, b - 38 * s); q.fill(); for (let i = -14; i <= 14; i++) { const px = x + i * 2.1 * s, ph = (i % 2 ? 46 : 52) - Math.abs(i) * 0.6; q.fillRect(px - 0.5 * s, b - ph * s, 1 * s, ph * s); q.beginPath(); q.moveTo(px - 0.8 * s, b - ph * s); q.lineTo(px, b - (ph + 6) * s); q.lineTo(px + 0.8 * s, b - ph * s); q.fill(); } q.fillRect(x - 3 * s, b - 82 * s, 6 * s, 30 * s); q.beginPath(); q.moveTo(x - 3 * s, b - 82 * s); q.lineTo(x, b - 98 * s); q.lineTo(x + 3 * s, b - 82 * s); q.fill(); }],
    ['Pirellone', (q, x, b, s) => { q.beginPath(); q.moveTo(x - 9 * s, b); q.lineTo(x - 7 * s, b - 112 * s); q.lineTo(x + 7 * s, b - 112 * s); q.lineTo(x + 9 * s, b); q.fill(); q.fillRect(x - 5 * s, b - 116 * s, 10 * s, 4 * s); }],
    ['Bosco Verticale', (q, x, b, s) => { for (const [dx, hh] of [[-8, 100], [9, 80]]) { q.fillRect(x + (dx - 5) * s, b - hh * s, 10 * s, hh * s); for (let y = 6; y < hh; y += 7) for (const sd of [-1, 1]) { q.beginPath(); q.arc(x + (dx + sd * 5.5) * s, b - y * s, 2.4 * s, 0, Math.PI * 2); q.fill(); } } }],
    ['Torre UniCredit', (q, x, b, s) => { q.beginPath(); q.moveTo(x - 10 * s, b); q.quadraticCurveTo(x - 9 * s, b - 90 * s, x, b - 150 * s); q.quadraticCurveTo(x + 4 * s, b - 90 * s, x + 6 * s, b); q.fill(); q.fillRect(x - 0.4 * s, b - 230 * s, 0.8 * s, 80 * s); }],
  ],
  reykjavik: [
    ['Hallgrímskirkja', (q, x, b, s) => { const st = [[16, 34], [13, 46], [10, 58], [7, 70]]; for (const [hw, hh] of st) q.fillRect(x - hw * s, b - hh * s, 2 * hw * s, hh * s); q.fillRect(x - 3 * s, b - 80 * s, 6 * s, 12 * s); q.beginPath(); q.moveTo(x - 3 * s, b - 80 * s); q.lineTo(x, b - 92 * s); q.lineTo(x + 3 * s, b - 80 * s); q.fill(); q.fillRect(x - 0.4 * s, b - 96 * s, 0.8 * s, 5 * s); q.fillRect(x - 26 * s, b - 18 * s, 52 * s, 18 * s); }],
    ['Harpa', (q, x, b, s) => { q.beginPath(); q.moveTo(x - 34 * s, b); q.lineTo(x - 34 * s, b - 22 * s); q.lineTo(x - 6 * s, b - 34 * s); q.lineTo(x + 30 * s, b - 28 * s); q.lineTo(x + 34 * s, b); q.fill(); }],
    ['Perlan', (q, x, b, s) => { for (let i = -3; i <= 3; i += 2) q.fillRect(x + i * 6 * s - 4 * s, b - 22 * s, 8 * s, 22 * s); q.beginPath(); q.ellipse(x, b - 22 * s, 22 * s, 14 * s, 0, Math.PI, 0); q.fill(); }],
    ['case di Reykjavík', (q, x, b, s) => { for (let i = -2; i <= 2; i++) { const cx = x + i * 13 * s, hh = 12 + (i & 1) * 4; q.fillRect(cx - 5.5 * s, b - hh * s, 11 * s, hh * s); q.beginPath(); q.moveTo(cx - 6.5 * s, b - hh * s); q.lineTo(cx, b - (hh + 7) * s); q.lineTo(cx + 6.5 * s, b - hh * s); q.fill(); q.fillRect(cx + 2 * s, b - (hh + 7) * s, 1.6 * s, 4 * s); } }],
    ['Höfði e Esja', (q, x, b, s) => { q.beginPath(); q.moveTo(x - 60 * s, b); q.quadraticCurveTo(x - 30 * s, b - 30 * s, x, b - 34 * s); q.quadraticCurveTo(x + 30 * s, b - 36 * s, x + 60 * s, b - 8 * s); q.lineTo(x + 60 * s, b); q.fill(); }],
  ],
  delhi: [
    ['India Gate', (q, x, b, s) => { q.beginPath(); q.moveTo(x - 14 * s, b); q.lineTo(x - 14 * s, b - 42 * s); q.lineTo(x + 14 * s, b - 42 * s); q.lineTo(x + 14 * s, b); q.lineTo(x + 6 * s, b); q.lineTo(x + 6 * s, b - 24 * s); q.arc(x, b - 24 * s, 6 * s, 0, Math.PI, true); q.lineTo(x - 6 * s, b); q.closePath(); q.fill(); q.fillRect(x - 9 * s, b - 48 * s, 18 * s, 6 * s); q.beginPath(); q.ellipse(x, b - 48 * s, 5 * s, 3 * s, 0, Math.PI, 0); q.fill(); }],
    ['Qutub Minar', (q, x, b, s) => { q.beginPath(); q.moveTo(x - 7 * s, b); q.lineTo(x - 3 * s, b - 72 * s); q.lineTo(x + 3 * s, b - 72 * s); q.lineTo(x + 7 * s, b); q.fill(); for (const y of [18, 34, 50, 64]) q.fillRect(x - (7.5 - y * 0.06) * s, b - y * s, (15 - y * 0.12) * s, 2 * s); q.fillRect(x - 1.5 * s, b - 78 * s, 3 * s, 6 * s); }],
    ['Lotus Temple', (q, x, b, s) => { for (const [dx, hh, w] of [[-14, 18, 10], [14, 18, 10], [-7, 26, 10], [7, 26, 10], [0, 32, 11]]) { q.beginPath(); q.moveTo(x + (dx - w) * s, b); q.quadraticCurveTo(x + (dx - w * 0.6) * s, b - hh * 0.8 * s, x + dx * s, b - hh * s); q.quadraticCurveTo(x + (dx + w * 0.6) * s, b - hh * 0.8 * s, x + (dx + w) * s, b); q.fill(); } }],
    ['Jama Masjid', (q, x, b, s) => { q.fillRect(x - 26 * s, b - 16 * s, 52 * s, 16 * s); for (const [dx, r] of [[-14, 7], [0, 10], [14, 7]]) { q.beginPath(); q.ellipse(x + dx * s, b - 16 * s, r * s, r * 1.2 * s, 0, Math.PI, 0); q.fill(); q.fillRect(x + dx * s - 0.4 * s, b - (16 + r * 1.2 + 4) * s, 0.8 * s, 4 * s); } for (const dx of [-30, 30]) { q.fillRect(x + dx * s - 1.6 * s, b - 44 * s, 3.2 * s, 44 * s); q.beginPath(); q.ellipse(x + dx * s, b - 44 * s, 2.4 * s, 3 * s, 0, Math.PI, 0); q.fill(); } }],
    ['Rashtrapati Bhavan', (q, x, b, s) => { q.fillRect(x - 40 * s, b - 14 * s, 80 * s, 14 * s); q.fillRect(x - 12 * s, b - 22 * s, 24 * s, 8 * s); q.beginPath(); q.ellipse(x, b - 22 * s, 10 * s, 9 * s, 0, Math.PI, 0); q.fill(); }],
  ],
};
function officePhotoView(g, wins, z) {
  const minX = Math.min(...wins.map((w) => w[0])), maxX = Math.max(...wins.map((w) => w[0] + w[2]));
  const top = Math.max(...wins.map((w) => w[1] + w[3])), bot = Math.min(...wins.map((w) => w[1]));
  const span = maxX - minX, tall = top - bot, PPU = 90;
  const W = Math.min(4096, Math.round(span * PPU)), H = Math.round(tall * PPU);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const q = c.getContext('2d');
  const rnd = mulberry32(CITY_ID.length * 977 + Math.round(span * 13));
  const RR = (a, b) => a + rnd() * (b - a);
  // cielo di smog: chiaro in alto a destra, più denso verso il basso
  const sky = q.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#dfe2e3'); sky.addColorStop(0.6, '#c3ccd3'); sky.addColorStop(1, '#a9b6c1');
  q.fillStyle = sky; q.fillRect(0, 0, W, H);
  const veil = (a) => { const f = q.createLinearGradient(0, H * 0.35, 0, H); f.addColorStop(0, `rgba(201,208,214,0)`); f.addColorStop(1, `rgba(201,208,214,${a})`); q.fillStyle = f; q.fillRect(0, 0, W, H); };
  const base = H * 0.97;
  // piano lontano: blocchi bassi della città, quasi sciolti nella nebbia
  q.fillStyle = '#9aa9b6';
  for (let x = -20; x < W; x += RR(40, 90)) { const bw = RR(30, 80), bh = RR(H * 0.12, H * 0.32); q.fillRect(x, base - bh, bw, bh); }
  veil(0.5);
  // piano medio: i monumenti veri, distribuiti lungo tutta la veduta (uno per tratto, mai ripetuti)
  const mons = PANO_MONUMENTS[CITY_ID] ?? PANO_MONUMENTS.milano, s = H / 140;
  q.fillStyle = '#6f8597';
  mons.forEach(([, draw], i) => { const x = W * (i + 0.5) / mons.length + RR(-W * 0.03, W * 0.03); draw(q, x, base, s * RR(0.9, 1.1)); });
  // palazzi del piano medio tra un monumento e l'altro
  for (let x = -10; x < W; x += RR(60, 120)) { const bw = RR(28, 60), bh = RR(H * 0.1, H * 0.24); q.fillRect(x, base - bh, bw, bh); }
  veil(0.35);
  // primo piano: tetti scuri vicini con abbaini, comignoli e antenne (sagome piene)
  q.fillStyle = '#26384a';
  for (let x = -10; x < W; x += RR(70, 150)) {
    const bw = RR(60, 140), bh = RR(H * 0.06, H * 0.16);
    q.fillRect(x, base - bh, bw, bh + 10);
    if (rnd() < 0.6) q.fillRect(x + RR(5, bw - 15), base - bh - RR(8, 16), RR(5, 9), 16);
    if (rnd() < 0.35) { const ax = x + RR(10, bw - 10); q.fillRect(ax, base - bh - RR(22, 34), 1.5, 34); q.fillRect(ax - 6, base - bh - 26, 12, 1.5); }
    // poche finestre accese, calde e piccole
    q.fillStyle = 'rgba(247,240,237,0.55)';
    for (let k = 0; k < 4; k++) if (rnd() < 0.3) q.fillRect(x + RR(6, bw - 10), base - bh + RR(4, bh - 4), 4, 5);
    q.fillStyle = '#26384a';
  }
  // nebbia bassa sopra tutto, più fitta in fondo
  veil(0.18);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = ANISO;
  // ogni vetro inquadra il suo tratto del panorama
  wins.forEach(([wx, wy, ww, wh]) => {
    const t = tex.clone(); t.needsUpdate = true;
    t.repeat.set(ww / span, wh / tall); t.offset.set((wx - minX) / span, (wy - bot) / tall);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: t, fog: false }));
    m.position.set(wx + ww / 2, wy + wh / 2, z); g.add(m);
    const mu = new THREE.Mesh(new THREE.PlaneGeometry(0.06, wh), new THREE.MeshBasicMaterial({ color: '#111b24', fog: false }));
    mu.position.set(wx + ww / 2, wy + wh / 2, z + 0.004); g.add(mu);
  });
}
// teca dell'Home Hub (riferimento di Sere): vetro squadrato, bonsai, luce dall'alto, basamento con comandi
// Home Hub in volume: basamento con pannello acceso, teca di vetro con montanti scuri, fondale
// di luce, barra luminosa in alto, bonsai 3D (tronco torto, chiome a cuscino) acceso da dentro
function hub3D(g, x, y, z, s) {
  const W = 1.0 * s, D3 = 0.62 * s, BH = 0.6 * s, GH = 1.1 * s, gy = y + BH;
  z += D3 / 2 - 0.02;   // il retro del mobile appoggia alla parete, non ci entra
  // basamento: lato e cima scuri, davanti il pannello coi comandi
  pbox(g, W, BH, D3, x, y + BH / 2, z, { front: (q, w, h) => {
    D.fill(q, STYLE.navy, 0, 0, w, h); D.fill(q, INK, 0, 0, w, h * 0.06);
    D.fill(q, STYLE.cobaltDark, w * 0.28, h * 0.2, w * 0.44, h * 0.6);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) D.circle(q, w * (0.35 + k * 0.1), h * (0.38 + r * 0.16), w * 0.018, r === 0 ? STYLE.yellow : GLOW_DIM, 0);
    D.fill(q, STYLE.yellow, w * 0.36, h * 0.24, w * 0.11, h * 0.05); D.fill(q, STYLE.yellow, w * 0.53, h * 0.24, w * 0.11, h * 0.05);
  }, side: STYLE.navy, top: INK, ppu: 160, glow: true });
  // fondale di luce dietro il vetro: pieno in alto, velato in basso
  pbox(g, W * 0.94, GH, 0.02, x, gy + GH / 2, z - D3 / 2 + 0.03, { front: (q, w, h) => { D.fill(q, STYLE.yellow, 0, 0, w, h); D.fill(q, GLOW_DIM, 0, h * 0.75, w, h * 0.25); }, side: STYLE.yellow, ppu: 60, glow: true });
  // vetro: lastre appena velate (davanti e sui lati), così si vede il volume
  const glass = new THREE.MeshBasicMaterial({ color: '#f7f0ed', transparent: true, opacity: 0.1, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const pane = (w, h, px, py, pz, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); m.position.set(px, py, pz); m.rotation.y = ry; g.add(m); };
  pane(W, GH, x, gy + GH / 2, z + D3 / 2, 0); pane(D3, GH, x - W / 2, gy + GH / 2, z, Math.PI / 2); pane(D3, GH, x + W / 2, gy + GH / 2, z, Math.PI / 2);
  // montanti e telaio scuri
  const bar = (w, h, d, px, py, pz) => pmesh(g, new THREE.BoxGeometry(w, h, d), INK, px, py, pz, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bar(0.04 * s, GH, 0.04 * s, x + sx * W / 2, gy + GH / 2, z + sz * D3 / 2);
  for (const sz of [-1, 1]) bar(W, 0.05 * s, 0.04 * s, x, gy + GH, z + sz * D3 / 2);
  for (const sx of [-1, 1]) bar(0.04 * s, 0.05 * s, D3, x + sx * W / 2, gy + GH, z);
  // barra di luce sotto il coperchio
  pmesh(g, new THREE.BoxGeometry(W * 0.86, 0.03 * s, D3 * 0.5), STYLE.yellow, x, gy + GH - 0.06 * s, z, 0);
  // terra e vaso basso
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c, fog: false });
  const soil = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, 0.06 * s, D3 * 0.9), lam('#0b1218')); soil.position.set(x, gy + 0.03 * s, z); g.add(soil);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * s, 0.21 * s, 0.1 * s, 24, 1), lam('#111b24')); pot.scale.z = 0.6; pot.position.set(x, gy + 0.11 * s, z); g.add(pot);
  // bonsai: tronco a S che si assottiglia, rami, chiome a cuscino piatte sotto e gonfie sopra
  const T = new THREE.Group(); T.position.set(x, gy + 0.16 * s, z); g.add(T);
  const bark = lam('#16222d'), leaf = lam('#2c4a60');
  const tube = (pts, r0, r1) => { const c = new THREE.CatmullRomCurve3(pts.map(([a, b, cc]) => new THREE.Vector3(a * s, b * s, cc * s))); const geo = new THREE.TubeGeometry(c, 24, r0 * s, 8, false);
    const pos = geo.attributes.position, n = 24, ring = 9; // tronco affusolato: le sezioni si stringono verso la punta
    for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), k = (r1 + (r0 - r1) * (1 - i / n)) / r0; for (let j = 0; j < ring; j++) { const id = i * ring + j, vx = pos.getX(id) - p.x, vy = pos.getY(id) - p.y, vz = pos.getZ(id) - p.z; pos.setXYZ(id, p.x + vx * k, p.y + vy * k, p.z + vz * k); } }
    geo.computeVertexNormals(); T.add(new THREE.Mesh(geo, bark)); };
  tube([[-0.02, 0, 0], [0.06, 0.18, 0.02], [-0.05, 0.36, -0.02], [0.03, 0.55, 0], [0.0, 0.7, 0.01]], 0.055, 0.018);
  tube([[0.0, 0.32, 0], [-0.14, 0.36, 0.03], [-0.27, 0.34, 0.02]], 0.022, 0.01);
  tube([[0.02, 0.42, 0], [0.16, 0.44, -0.02], [0.28, 0.4, 0]], 0.022, 0.01);
  tube([[0.01, 0.6, 0], [-0.12, 0.64, 0.02], [-0.19, 0.66, 0.02]], 0.016, 0.008);
  const cushion = (cx, cy, cz, rw, rh) => { for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), leaf); m.scale.set(rw * s * (0.55 + 0.1 * (k % 2)), rh * s, rw * s * 0.5); m.position.set((cx + (k - 2) * rw * 0.32) * s, (cy + (k % 2) * rh * 0.4) * s, (cz + ((k * 37) % 5 - 2) * 0.02) * s); T.add(m); } };
  cushion(-0.27, 0.37, 0.02, 0.16, 0.055); cushion(0.28, 0.43, 0, 0.15, 0.05); cushion(-0.18, 0.69, 0.02, 0.13, 0.05); cushion(0.14, 0.72, 0, 0.13, 0.05); cushion(0.0, 0.8, 0, 0.16, 0.06);
  // luce dentro la teca: dall'alto e un poco da davanti, come la barra
  const L = new THREE.PointLight('#f7f0ed', 1.6, 3 * s, 1.2); L.position.set(x, gy + GH - 0.15 * s, z + 0.25 * s); g.add(L);
  const H = new THREE.HemisphereLight('#a5b5c2', '#111b24', 0.25); H.position.set(x, gy + GH, z); g.add(H);
}
function hubCase(q, w, h) {
  const B = STYLE.yellow, base = h * 0.36, cy = h - base;                 // cy: piano del basamento
  // basamento: blocco scuro con il pannello e i comandi accesi
  D.fill(q, STYLE.navy, w * 0.04, cy, w * 0.92, base);
  D.fill(q, INK, w * 0.04, cy, w * 0.92, h * 0.025);
  D.fill(q, STYLE.cobaltDark, w * 0.3, cy + base * 0.18, w * 0.4, base * 0.62);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) D.circle(q, w * (0.36 + k * 0.093), cy + base * (0.32 + r * 0.17), w * 0.016, r === 0 ? B : GLOW_DIM, 0);
  D.fill(q, B, w * 0.37, cy + base * 0.2, w * 0.1, base * 0.06); D.fill(q, B, w * 0.53, cy + base * 0.2, w * 0.1, base * 0.06);
  // vetro: luce piena in alto, più velata in basso (profondità)
  const gx = w * 0.06, gw = w * 0.88, gy = h * 0.02, gh = cy - gy;
  D.fill(q, B, gx, gy, gw, gh);
  D.fill(q, GLOW_DIM, gx, gy + gh * 0.72, gw, gh * 0.28);
  // barra di luce e tubi sottili sul soffitto della teca
  D.fill(q, INK, gx, gy, gw, gh * 0.05);
  q.strokeStyle = GLOW_DIM; q.lineWidth = w * 0.008;
  for (let k = 0; k < 3; k++) { q.beginPath(); q.moveTo(gx + gw * 0.1, gy + gh * (0.1 + k * 0.035)); q.lineTo(gx + gw * 0.9, gy + gh * (0.1 + k * 0.035)); q.stroke(); }
  // bonsai: vaso basso, tronco che si torce, chiome a nuvola
  const px = w / 2, py = cy - gh * 0.04;
  D.shape(q, INK, 0, () => { q.moveTo(px - w * 0.26, py - gh * 0.1); q.lineTo(px + w * 0.26, py - gh * 0.1); q.lineTo(px + w * 0.22, py); q.lineTo(px - w * 0.22, py); q.closePath(); });
  D.shape(q, INK, 0, () => { q.moveTo(px - w * 0.05, py - gh * 0.1); q.bezierCurveTo(px - w * 0.02, py - gh * 0.3, px + w * 0.12, py - gh * 0.35, px + w * 0.02, py - gh * 0.48); q.bezierCurveTo(px - w * 0.06, py - gh * 0.56, px - w * 0.02, py - gh * 0.62, px + w * 0.01, py - gh * 0.66); q.lineTo(px + w * 0.035, py - gh * 0.65); q.bezierCurveTo(px + w * 0.02, py - gh * 0.6, px + w * 0.0, py - gh * 0.55, px + w * 0.07, py - gh * 0.47); q.bezierCurveTo(px + w * 0.16, py - gh * 0.36, px + w * 0.05, py - gh * 0.28, px + w * 0.06, py - gh * 0.1); q.closePath(); });
  // rami
  q.strokeStyle = INK; q.lineWidth = w * 0.02; q.lineCap = 'round';
  for (const [x1, y1, x2, y2] of [[0.03, 0.45, -0.25, 0.42], [0.04, 0.4, 0.27, 0.36], [0.02, 0.57, -0.17, 0.62], [0.03, 0.6, 0.2, 0.66]]) { q.beginPath(); q.moveTo(px + w * x1, py - gh * y1); q.quadraticCurveTo(px + w * (x1 + x2) / 2, py - gh * (Math.max(y1, y2) + 0.04), px + w * x2, py - gh * y2); q.stroke(); }
  // chiome: nuvole di foglie piatte sotto, gonfie sopra
  const pad = (cx, cy2, rw, rh) => { for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI; D.shape(q, INK, 0, () => q.ellipse(px + w * cx + Math.cos(a) * w * rw * 0.7, py - gh * cy2 - Math.sin(a) * gh * rh * 0.6, w * rw * 0.38, gh * rh * 0.55, 0, 0, Math.PI * 2)); } D.fill(q, INK, px + w * (cx - rw * 0.95), py - gh * cy2 - gh * rh * 0.1, w * rw * 1.9, gh * rh * 0.3); };
  pad(-0.25, 0.44, 0.14, 0.07); pad(0.27, 0.38, 0.13, 0.07); pad(-0.17, 0.64, 0.12, 0.065); pad(0.2, 0.68, 0.12, 0.065); pad(0.02, 0.73, 0.15, 0.08);
  // telaio del vetro: montanti sottili, riflesso verticale
  for (const fx of [gx, gx + gw - w * 0.02]) D.fill(q, INK, fx, gy, w * 0.02, gh);
  D.fill(q, STYLE.cream, gx + gw * 0.08, gy + gh * 0.12, w * 0.012, gh * 0.55);
}
function buildRoom(kind) {
  const base = { home: 300, office: 360, bus: 420, mensa: 480 }[kind];
  const x0 = base, x1 = base + ROOM_W, cxr = base + ROOM_W / 2, H = kind === 'bus' ? 3.6 : 5, BACK = kind === 'bus' ? -2.6 : -4.6;
  const g = new THREE.Group(); scene.add(g);
  const at = (px) => x0 + px / ROOM_PPM;
  const lk = ROOM_LOOK;
  // pavimento
  const floorPaint = (q, w, h) => {
    // pavimenti scuri: le fughe si leggono appena, la luce la danno le pozze sotto le finestre
    if (kind === 'bus') { D.fill(q, STYLE.cobaltDark, 0, 0, w, h); for (let x = 0.3; x < w; x += 0.6) D.line(q, x, 0, x, h, LW * 0.3, STYLE.navy); return; }
    if (lk.floor === 'tiles' || kind === 'mensa') { D.fill(q, STYLE.cobaltDark, 0, 0, w, h); for (let x = 0; x < w; x += 0.8) for (let y = 0; y < h; y += 0.8) { D.rect(q, x, y, 0.8, 0.8, null, LW * 0.3, STYLE.navy); D.poly(q, [[x + 0.4, y + 0.1], [x + 0.7, y + 0.4], [x + 0.4, y + 0.7], [x + 0.1, y + 0.4]], (Math.floor(x / 0.8) + Math.floor(y / 0.8)) % 2 ? STYLE.cobaltMid : STYLE.navy, 0); } return; }
    D.fill(q, STYLE.cobaltDark, 0, 0, w, h);
    for (let y = 0.2; y < h; y += 0.22) { D.line(q, 0, y, w, y, LW * 0.3, STYLE.navy); for (let x = R(0, 1.2); x < w; x += R(1.2, 2.4)) D.line(q, x, y - 0.22, x, y, LW * 0.3, STYLE.navy); }
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W + 2, 9), tiled(6, 6, floorPaint, 40, (ROOM_W + 2) / 6, 9 / 6));
  floor.rotation.x = -Math.PI / 2; floor.position.set(cxr, 0.02, BACK + 4.5); g.add(floor);
  // parete di fondo con le finestre (la città fuori), zoccolo
  const wins = kind === 'bus' ? [...Array(9)].map((_, i) => [1.2 + i * 3.2, 0.9, 2.6, 1.6]) : kind === 'office' ? [[2, 0.9, 6, 3.4], [9, 0.9, 6, 3.4], [16, 0.9, 6, 3.4]] : kind === 'mensa' ? [[2.5, 2.3, 8.5, 1.9], [12.5, 2.3, 8.5, 1.9]] : [[7, 1.4, 3.2, 2.4], [11.6, 1.4, 3.2, 2.4]];
  const wallPaint = (q, w, h) => {
    D.fill(q, lk.wall, 0, 0, w, h);
    // mensa: piastrelle fino a metà parete, la parte alta resta liscia (sotto le finestre a nastro)
    if (kind === 'mensa') { D.fill(q, STYLE.navy, 0, h - 1.9, w, 1.9); for (let x = 0; x < w; x += 0.3) D.line(q, x, h - 1.9, x, h, LW * 0.3, STYLE.cobaltDark); for (let y = h - 1.9; y < h; y += 0.3) D.line(q, 0, y, w, y, LW * 0.3, STYLE.cobaltDark); D.line(q, 0, h - 1.9, w, h - 1.9, LW * 0.8, lk.trim); }
    if (lk.planks && kind !== 'bus' && kind !== 'mensa') for (let x = 0.15; x < w; x += 0.3) D.line(q, x, 0, x, h, LW * 0.35, STYLE.cobaltMid);
    for (const [wx, wy, ww, wh] of wins) {
      D.rect(q, wx - 0.08, h - wy - wh - 0.08, ww + 0.16, wh + 0.16, lk.trim, LW);
      q.save(); q.beginPath(); q.rect(wx, h - wy - wh, ww, wh); q.clip(); q.translate(wx, h - wy - wh); viewPaint(q, ww, wh); q.restore();
      D.rect(q, wx, h - wy - wh, ww, wh, null, LW);
      if (kind !== 'bus') D.line(q, wx + ww / 2, h - wy - wh, wx + ww / 2, h - wy, LW * 0.8);
      if (lk.jaali && kind === 'home') for (let jx = wx + 0.2; jx < wx + ww; jx += 0.4) for (let jy = h - wy - wh + 0.2; jy < h - wy; jy += 0.4) D.circle(q, jx, jy, 0.14, null, LW * 0.5);
    }
    D.rect(q, 0, h - 0.25, w, 0.25, lk.trim, LW * 0.6);
  };
  pbox(g, ROOM_W + 2, H, 0.3, cxr, H / 2, BACK - 0.15, { front: wallPaint, side: lk.trim, top: INK, ppu: 30, glow: true });
  // ufficio: fuori dalle finestre la città vera, una foto filtrata nei toni del gioco (palazzi
  // scuri, cielo di nebbia chiara). Le finestre sono un'unica veduta che continua da un vetro all'altro
  if (kind === 'office' || kind === 'mensa') officePhotoView(g, wins.map(([wx, wy, ww, wh]) => [x0 - 1 + wx, wy, ww, wh]), BACK + 0.012);
  // le finestre sbavano luce nella stanza: alone morbido sulla parete (niente rettangoli piatti)
  for (const [wx, wy, ww, wh] of wins) {
    const bloom = new THREE.Mesh(new THREE.PlaneGeometry(ww * 1.7, wh * 1.9), new THREE.MeshBasicMaterial({ map: roomPoolTex, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    bloom.position.set(x0 - 1 + wx + ww / 2, wy + wh / 2, BACK + 0.05); g.add(bloom);
  }
  // penombra: il buio sale dal pavimento verso la camera, la stanza ha profondità
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W + 2, H), new THREE.MeshBasicMaterial({ map: roomShadeTex, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
  shade.position.set(cxr, H / 2, BACK + 0.08); g.add(shade);
  // pareti di lato e soffitto: la stanza è chiusa, la camera resta dentro
  for (const sx of [x0 - 1, x1 + 1]) pbox(g, 0.4, H, 9, sx, H / 2, BACK + 4.5, { front: lk.wall, side: (q, w, h) => { D.fill(q, lk.wall, 0, 0, w, h); D.rect(q, 0, h - 0.25, w, 0.25, lk.trim, LW * 0.6); }, ppu: 20 });
  pbox(g, ROOM_W + 3, 0.3, 9.5, cxr, H + 0.15, BACK + 4.5, { front: INK, side: INK, top: INK, ppu: 10 });
  // luci al soffitto
  for (let x = x0 + 3; x < x1; x += 6) pbox(g, 1.6, 0.08, 0.4, x, H - 0.05, BACK + 2.5, { front: INK, side: INK, top: INK, ppu: 20 });
  // la luce delle finestre: un fascio che scende nella polvere e una pozza chiara sul pavimento
  for (const [wx, wy, ww, wh] of wins) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(ww * 1.1, H * 1.2), new THREE.MeshBasicMaterial({ map: roomBeamTex, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    beam.position.set(x0 - 1 + wx + ww / 2, H * 0.45, BACK + 1.6);
    beam.rotation.x = -0.55;
    // fasci di luce tolti (richiesta di Sere): resta la pozza sul pavimento
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(ww * 1.5, 3.4), new THREE.MeshBasicMaterial({ map: roomPoolTex, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x0 - 1 + wx + ww / 2, 0.04, BACK + 2.4);
    g.add(pool);
  }
  const R0 = { kind, x0, x1, at, g, back: BACK, door: null, hub: null, hubPack: null };
  const plant = (x, z, s = 1) => { pcyl(g, 0.28 * s, 0.22 * s, 0.5 * s, 12, x, 0.25 * s, z, (q, w, h) => { D.fill(q, '#e8604b', 0, 0, w, h); D.line(q, 0, 0.08, w, 0.08, LW * 0.6); }, { ppu: 40 }); for (let i = 0; i < 6; i++) pmesh(g, new THREE.IcosahedronGeometry(R(0.16, 0.26) * s, 0), pick(STYLE.plants), x + R(-0.25, 0.25) * s, (0.65 + R(0, 0.45)) * s, z + R(-0.15, 0.15), 0.025); };
  // l'Home Hub: una stazione grande quanto un mobile, a terra. Base con lo schermo, cupola di vetro
  // illuminata con l'ecosistema dentro (stesse piante dello zaino), alone di luce sul pavimento
  const hubAt = (x, y, z, s = 1.6) => {
    // l'Home Hub come nel riferimento: teca di vetro squadrata con il bonsai, barra di luce in alto,
    // basamento con il pannello dei comandi. Disegnata come sagoma piatta, accesa da dentro
    // in 2.5D: un mobile vero (basamento, teca di vetro con profondità, bonsai in 3D illuminato)
    hub3D(g, x, y, z, s);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4 * s, 2.4 * s), new THREE.MeshBasicMaterial({ map: roomPoolTex, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.position.set(x, y + 1.15 * s, z - 0.05); g.add(glow);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(3 * s, 1.8 * s), new THREE.MeshBasicMaterial({ map: roomPoolTex, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.05, z + 0.8); g.add(pool);
    // lo zaino posato sull'hub (si vede solo quando il personaggio lo appoggia): la teca accesa
    // base di ricarica accanto all'hub: lo zaino ci viene posato sopra (striscia di luce quando è in carica)
    pbox(g, 0.7, 0.55, 0.5, x + 0.8 * s, y + 0.275, z + 0.75, { front: (q, w, h) => { D.fill(q, STYLE.navy, 0, 0, w, h); D.fill(q, INK, 0, 0, w, 0.05); D.fill(q, STYLE.yellow, w * 0.2, h * 0.3, w * 0.6, 0.035); }, side: STYLE.navy, top: INK, ppu: 80, glow: true });
    const pk = new THREE.Group(); pk.position.set(x + 0.8 * s, y + 0.55, z + 0.75); pk.visible = false; g.add(pk);
    // stesso disegno della teca sulla schiena (vetro acceso, piante dipinte, base scura): posata o in
    // spalla, il BIONOMAD è lo stesso oggetto
    const pkMat = face(0.5, 0.9, (q, w, h) => { rrect(q, 0.02, h * 0.66, w - 0.04, h * 0.34, 0.05, STYLE.person.backpack); terrarium(q, 0, 0, w, h * 0.7, { lit: 1 }); }, 200, 0, true);
    pkMat.transparent = true; pkMat.alphaTest = 0.4; pkMat.side = THREE.DoubleSide;
    const pkM = new THREE.Mesh(new THREE.PlaneGeometry(0.5 * 1.1, 0.9 * 1.1), pkMat); pkM.position.y = 0.45 * 1.1; pk.add(pkM);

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
    hubAt(hx, 0, BACK + 1.1);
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
      // colleghi al lavoro, di spalle, davanti al monitor (una scrivania resta libera)
      if (i !== 1) sitPerson(g, dx + 0.15, 0.62, BACK + 2.7, i, 'back', true);
    }
    // bancone con l'hub, cestino, condizionatore e capo
    const hx = at(P.hub);
    hubAt(hx, 0, BACK + 1.0);
    pcyl(g, 0.25, 0.2, 0.6, 12, at(P.can), 0.3, BACK + 1.2, (q, w, h) => { D.fill(q, STYLE.cobaltMid, 0, 0, w, h); for (let x = 0.1; x < w; x += 0.12) D.line(q, x, 0, x, h, LW * 0.35); }, { ppu: 40 });
    pbox(g, 1.6, 0.5, 0.35, at(P.ac), 3.8, BACK + 0.2, { front: (q, w, h) => { D.fill(q, STYLE.cream, 0, 0, w, h); for (let y = 0.3; y < h; y += 0.06) D.line(q, 0.1, y, w - 0.1, y, LW * 0.4); }, side: STYLE.cream, ppu: 50 });
    addNpc(g, at(P.ac) + 1, BACK + 1.6, 3, true);
    if (lk.fan) for (const fx of [x0 + 8, x0 + 18]) { pmesh(g, new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), INK, fx, H - 0.3, BACK + 3, 0); for (let k = 0; k < 3; k++) { const b = pmesh(g, new THREE.BoxGeometry(1.4, 0.03, 0.22), STYLE.cream, fx, H - 0.6, BACK + 3, 0.02); b.rotation.y = k * 2.09; b.userData.fan = true; R0.fans = (R0.fans ?? []).concat(b); } }
    plant(x0 + 1.2, BACK + 0.8, 1.4); plant(at(P.door) - 2.2, BACK + 0.8, 1.2);
    R0.door = doorAt(g, at(P.door), BACK, H);
    R0.points = P;
  } else if (kind === 'mensa') {
    // MENSA: tavoli lunghi con le panche e i vassoi, lampade a sospensione calde sopra i tavoli,
    // bancone self-service con il vetro e le lampade scaldavivande, lavagna del menu. Niente scrivanie
    const P = { hub: 640, door: 1154, counter: 260 };
    const warm = '#e3e89c';
    // bancone self-service a sinistra: blocco scuro, vetro parafiato acceso, vassoi in fila
    const cx = at(P.counter);
    pbox(g, 5.2, 1.05, 1.0, cx, 0.52, BACK + 0.9, { front: (q, w, h) => { D.fill(q, STYLE.navy, 0, 0, w, h); for (let x = 0.4; x < w; x += 1.3) D.rect(q, x, 0.25, 1.0, h - 0.4, null, LW * 0.4, STYLE.cobaltDark); }, side: INK, top: STYLE.cobaltMid, ppu: 40 });
    pbox(g, 5.2, 0.45, 0.04, cx, 1.35, BACK + 1.25, { front: (q, w, h) => { D.fill(q, warm, 0, 0, w, h); }, side: INK, ppu: 30, glow: true });
    for (let i = 0; i < 4; i++) { pmesh(g, new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), INK, cx - 1.9 + i * 1.27, 2.3, BACK + 0.9, 0); pmesh(g, new THREE.ConeGeometry(0.28, 0.3, 14, 1, true), INK, cx - 1.9 + i * 1.27, 1.55, BACK + 0.9, 0.02); }
    { const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.2), new THREE.MeshBasicMaterial({ map: roomPoolTex, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); pool.position.set(cx, 1.2, BACK + 1.0); g.add(pool); }
    // lavagna del menu sopra il bancone (righe di gesso, nessuna scritta leggibile)
    pbox(g, 2.6, 1.2, 0.06, cx, 3.55, BACK + 0.08, { front: (q, w, h) => { D.fill(q, INK, 0, 0, w, h); D.rect(q, 0.08, 0.08, w - 0.16, h - 0.16, null, LW * 0.6, STYLE.cobaltMid); for (let y = 0.3; y < h - 0.15; y += 0.18) D.line(q, 0.25, y, 0.25 + R(0.9, 1.9), y, LW * 0.5, '#a5b5c2'); }, side: INK, ppu: 50 });
    // due file di tavoli lunghi con le panche; vassoi e bicchieri sopra
    const table = (tx, tz, len) => {
      pbox(g, len, 0.08, 1.0, tx, 0.78, tz, { front: STYLE.cobaltMid, side: STYLE.cobaltMid, top: STYLE.cobaltDark, ppu: 20 });
      for (const s of [-1, 1]) pmesh(g, new THREE.BoxGeometry(0.08, 0.76, 0.8), INK, tx + s * (len / 2 - 0.3), 0.38, tz, 0);
      for (const dz of [-0.75, 0.75]) { pbox(g, len, 0.07, 0.35, tx, 0.46, tz + dz, { front: INK, side: INK, top: STYLE.navy, ppu: 20 }); for (const s of [-1, 1]) pmesh(g, new THREE.BoxGeometry(0.06, 0.44, 0.3), INK, tx + s * (len / 2 - 0.4), 0.22, tz + dz, 0); }
      for (let x = tx - len / 2 + 0.6; x < tx + len / 2 - 0.4; x += 1.1) for (const dz of [-0.25, 0.25]) if (R(0, 1) > 0.35) {
        pbox(g, 0.5, 0.03, 0.34, x + R(-0.1, 0.1), 0.84, tz + dz, { front: STYLE.cobaltLight, side: STYLE.cobaltLight, top: STYLE.cobaltLight, ppu: 20 });
        pmesh(g, new THREE.CylinderGeometry(0.11, 0.08, 0.05, 12), STYLE.cream, x, 0.88, tz + dz, 0.01);
        if (R(0, 1) > 0.5) pmesh(g, new THREE.CylinderGeometry(0.04, 0.035, 0.14, 8), STYLE.cobaltLight, x + 0.18, 0.93, tz + dz - 0.08, 0.01);
      }
      // lampade a sospensione: cavo, paralume, luce calda sul tavolo
      for (let x = tx - len / 2 + 1.2; x < tx + len / 2; x += 2.4) {
        pmesh(g, new THREE.CylinderGeometry(0.012, 0.012, H - 2.6, 4), INK, x, (H + 2.6) / 2, tz, 0);
        pmesh(g, new THREE.ConeGeometry(0.42, 0.32, 18, 1, true), INK, x, 2.55, tz, 0.02);
        // lampadina accesa sotto il paralume e alone morbido attorno (si vede anche di lato)
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: '#f7f0ed', fog: false })); bulb.position.set(x, 2.38, tz); g.add(bulb);
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: roomPoolTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.set(x, 2.3, tz + 0.05); g.add(halo);
        const lp = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), new THREE.MeshBasicMaterial({ map: roomPoolTex, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        lp.rotation.x = -Math.PI / 2; lp.position.set(x, 0.86, tz); g.add(lp);
      }
    };
    table(at(P.hub) + 0.4, BACK + 2.1, 8.5);
    table(at(P.hub) + 1.2, BACK + 3.6, 6.5);
    // colleghi a pranzo: di fronte sulla panca lontana, di spalle su quella vicina
    { let k = 0;
      for (const dx of [-3.4, -1.2, 1.9, 3.3]) sitPerson(g, at(P.hub) + 0.4 + dx, 0.5, BACK + 2.1 - 0.75, k++, 'front');
      for (const dx of [-2.6, 0.8]) sitPerson(g, at(P.hub) + 0.4 + dx, 0.5, BACK + 2.1 + 0.75, k++, 'back');
      for (const dx of [-2.2, 0.3, 2.4]) sitPerson(g, at(P.hub) + 1.2 + dx, 0.5, BACK + 3.6 - 0.75, k++, 'front'); }
    // colleghi a pranzo e chi aspetta al bancone
    addNpc(g, cx + 1.2, BACK + 1.9, 1, false);
    plant(at(P.door) - 2.2, BACK + 0.8, 1.2);
    R0.door = doorAt(g, at(P.door), BACK, H);
    R0.points = P;
  } else {
    const P = { seat: 593 };
    // BUS: sedili imbottiti di profilo sotto i finestrini (rivolti verso la marcia), passeggeri
    // seduti in controluce, pali e maniglie, una striscia di luce sul soffitto, display di linea
    const FAB = STYLE.cobaltMid, FRAME = STYLE.navy;
    const seat = (sx, z, k) => {
      pbox(g, 0.62, 0.14, 0.52, sx, 0.52, z, { front: FAB, side: FAB, top: FAB, ppu: 20 });
      const back = new THREE.Group(); back.position.set(sx - 0.3, 0.55, z); back.rotation.z = 0.12; g.add(back);
      pbox(back, 0.13, 0.82, 0.52, 0, 0.41, 0, { front: FAB, side: FAB, top: FAB, ppu: 20 });
      pbox(back, 0.17, 0.2, 0.46, 0.01, 0.9, 0, { front: FRAME, side: FRAME, top: FRAME, ppu: 20 });
      pmesh(g, new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8), FRAME, sx, 0.23, z, 0);
      pmesh(back, new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), FRAME, 0.02, 1.0, z > -2 ? 0.27 : -0.27, 0);
      if (k >= 0) sitter(sx, z + 0.05, k);
    };
    const sitter = (sx, z, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5), new THREE.MeshBasicMaterial({ map: seatedTex(k), transparent: true, alphaTest: 0.03, side: THREE.DoubleSide, fog: false }));
      m.position.set(sx + 0.1, 0.88, z + 0.27); m.scale.setScalar(1.32); g.add(m);
    };
    const who = [0, -1, 2, 1, -1, 3, 1, -1, 0, 2, -1, 3, 0, -1, 1, 2, -1, 3];
    for (let i = 0; i < 9; i++) {
      const bx = x0 + 1.6 + i * 3.2;
      seat(bx - 0.45, BACK + 0.6, i === 4 ? -1 : who[i * 2]);
      seat(bx + 0.75, BACK + 0.6, i === 4 ? -1 : who[i * 2 + 1]);
      // palo verticale con il pulsante di fermata
      pmesh(g, new THREE.CylinderGeometry(0.035, 0.035, H, 10), FRAME, bx + 1.6, H / 2, BACK + 1.7, 0);
      pmesh(g, new THREE.SphereGeometry(0.06, 12, 8), STYLE.yellow, bx + 1.6, 1.25, BACK + 1.76, 0);
    }
    // corrimano e maniglie appese
    pmesh(g, new THREE.CylinderGeometry(0.03, 0.03, ROOM_W, 8), FRAME, x0 + ROOM_W / 2, H - 0.45, BACK + 1.7, 0).rotation.z = Math.PI / 2;
    for (let x = x0 + 1; x < x1; x += 1.1) {
      pmesh(g, new THREE.CylinderGeometry(0.008, 0.008, 0.22, 4), FRAME, x, H - 0.58, BACK + 1.7, 0);
      pmesh(g, new THREE.TorusGeometry(0.075, 0.018, 6, 14), FRAME, x, H - 0.76, BACK + 1.7, 0);
    }
    // striscia di luce sul soffitto, con il suo alone morbido
    const strip = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W - 1, 0.06, 0.3), flat(STYLE.yellow)); strip.position.set(cxr, H - 0.05, BACK + 1.3); g.add(strip);
    { const c = document.createElement('canvas'); c.width = 16; c.height = 64; const q = c.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, 'rgba(247,240,237,0.55)'); gr.addColorStop(1, 'rgba(247,240,237,0)'); q.fillStyle = gr; q.fillRect(0, 0, 16, 64);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W - 1, 1.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      halo.position.set(cxr, H - 0.75, BACK + 0.05); g.add(halo); }
    // display di linea acceso sopra il corridoio, ripetuto
    for (const dx of [x0 + 5, x0 + 17]) pbox(g, 1.5, 0.3, 0.08, dx, H - 0.3, BACK + 2.6, { front: (q, w, h) => { D.fill(q, INK, 0, 0, w, h); for (let i = 0; i < 9; i++) D.fill(q, STYLE.yellow, 0.12 + i * 0.13, 0.11, 0.08, 0.08); }, side: INK, ppu: 60 });
    // in piedi: un paio di passeggeri aggrappati, lontani dal protagonista
    for (const [px, k] of [[760, 1], [1180, 3]]) {
      const set = crowdSet(k);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(HERO_W, HERO_H), new THREE.MeshBasicMaterial({ map: set.idle, transparent: true, alphaTest: 0.03, side: THREE.DoubleSide, fog: false }));
      m.position.set(at(px), HERO_H / 2 * 1.08 - 0.05, BACK + 1.35); m.scale.setScalar(1.08); g.add(m);
    }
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
// PASSANTI: gente a sagoma che cammina sul marciapiede di fronte, oltre la strada (più piccola e
// velata dalla nebbia), e qualcuno fermo ad aspettare. Senza zaino né respiratore chiaro: il solo
// con la teca accesa resta il protagonista.
const CROWD_N = 8;
const crowdSets = {};
function crowdSet(k) {
  if (crowdSets[k]) return crowdSets[k];
  const keep = STYLE.person, L = STYLE.lines, kl = { ...L };
  STYLE.person = { ...keep, ...NPC_LOOKS[k % 3] };
  Object.assign(L, { wobble: 0.012, gaps: 0.15, pressure: 0.45 });
  NOPACK = true; CROWD = k;
  const fr = (ph, w) => withLines(() => face(HERO_W, HERO_H, (g) => drawSide(g, ph, w), 110, 0).map);
  const set = { walk: [...Array(CROWD_N)].map((_, i) => fr(i / CROWD_N * Math.PI * 2, true)), idle: fr(0, false) };
  NOPACK = false; CROWD = -1; Object.assign(L, kl); STYLE.person = keep;
  return (crowdSets[k] = set);
}
// passeggero seduto di profilo (rivolto a destra), stessa famiglia di sagome dei passanti
const seatedTexs = {};
function seatedTex(k) {
  if (seatedTexs[k]) return seatedTexs[k];
  const P = { ...STYLE.person, ...NPC_LOOKS[k % 3] }, v = k % 4;
  seatedTexs[k] = withBlue(() => face(0.9, 1.5, (g) => {
    // gambe: coscia in orizzontale sul sedile, stinco giù fino al pavimento
    capsule(g, [0.3, 0.98], [0.68, 0.98], 0.085, 0.075, P.pants);
    capsule(g, [0.68, 0.98], [0.7, 1.38], 0.07, 0.06, P.pants);
    D.poly(g, [[0.64, 1.35], [0.84, 1.38], [0.85, 1.46], [0.62, 1.46]], P.boots, 0);
    // busto un poco all'indietro, cappotto fino al sedile
    D.shape(g, P.jacket, 0, () => { g.moveTo(0.2, 1.02); g.quadraticCurveTo(0.16, 0.6, 0.27, 0.38); g.quadraticCurveTo(0.38, 0.33, 0.47, 0.4); g.quadraticCurveTo(0.53, 0.7, 0.5, 1.02); g.closePath(); });
    // braccio con la mano in grembo
    capsule(g, [0.4, 0.44], [0.47, 0.74], 0.06, 0.055, P.hoodie); capsule(g, [0.47, 0.74], [0.62, 0.9], 0.055, 0.05, P.hoodie);
    // testa, copricapo, mascherina di stoffa
    const hx = 0.42, hy = 0.22;
    D.circle(g, hx, hy, 0.12, P.skin);
    if (v === 0) { D.shape(g, P.hoodie, 0, () => { g.ellipse(hx, hy - 0.06, 0.13, 0.09, 0, Math.PI, 0); g.closePath(); }); D.shape(g, P.hoodie, 0, () => g.ellipse(hx, hy - 0.06, 0.22, 0.03, 0, 0, Math.PI * 2)); }
    else if (v === 1) D.shape(g, P.hoodie, 0, () => { g.arc(hx - 0.01, hy, 0.15, Math.PI * 0.55, Math.PI * 2.15); g.lineTo(hx + 0.05, hy + 0.02); g.quadraticCurveTo(hx - 0.04, hy - 0.1, hx - 0.1, hy + 0.12); g.closePath(); });
    else if (v === 2) { D.shape(g, P.hoodie, 0, () => { g.ellipse(hx - 0.01, hy - 0.03, 0.14, 0.11, 0, Math.PI, 0); g.closePath(); }); D.shape(g, P.hoodie, 0, () => { g.moveTo(hx + 0.08, hy - 0.05); g.lineTo(hx + 0.24, hy - 0.02); g.lineTo(hx + 0.08, hy - 0.01); g.closePath(); }); }
    else D.shape(g, INK, 0, () => { g.arc(hx - 0.01, hy - 0.02, 0.13, Math.PI * 0.9, Math.PI * 1.9); g.closePath(); });
    D.shape(g, P.pocket, 0, () => { g.moveTo(hx + 0.04, hy + 0.02); g.quadraticCurveTo(hx + 0.15, hy + 0.02, hx + 0.15, hy + 0.08); g.quadraticCurveTo(hx + 0.13, hy + 0.14, hx + 0.04, hy + 0.13); g.closePath(); });
  }, 140, 0, false).map);
  return seatedTexs[k];
}
// colleghi seduti visti di spalle (scrivania, panca vicina) o di fronte (panca lontana in mensa).
// act: 0/1 = due fotogrammi che si alternano (battere sui tasti, portare la forchetta alla bocca)
const personTexs = {};
function personTex(k, view, act, chair = false) {
  const key = `${k}_${view}_${act}_${chair}`;
  if (personTexs[key]) return personTexs[key];
  const P = { ...STYLE.person, ...NPC_LOOKS[k % 3] }, v = k % 4;
  personTexs[key] = withBlue(() => face(0.9, 1.3, (g, w, h) => {
    const cx = w / 2, hy = 0.5, sy = 0.72;
    // busto
    D.shape(g, P.jacket, 0, () => { g.moveTo(cx - 0.2, h); g.quadraticCurveTo(cx - 0.25, sy + 0.1, cx - 0.21, sy); g.quadraticCurveTo(cx, sy - 0.08, cx + 0.21, sy); g.quadraticCurveTo(cx + 0.25, sy + 0.1, cx + 0.2, h); g.closePath(); });
    // braccia
    if (view === 'back') {
      const e = act ? 0.02 : -0.01;
      capsule(g, [cx - 0.2, sy + 0.04], [cx - 0.28, sy + 0.28 + e], 0.055, 0.05, P.hoodie); capsule(g, [cx - 0.28, sy + 0.28 + e], [cx - 0.14, sy + 0.34], 0.05, 0.045, P.hoodie);
      capsule(g, [cx + 0.2, sy + 0.04], [cx + 0.28, sy + 0.28 - e], 0.055, 0.05, P.hoodie); capsule(g, [cx + 0.28, sy + 0.28 - e], [cx + 0.14, sy + 0.34], 0.05, 0.045, P.hoodie);
    } else {
      capsule(g, [cx - 0.2, sy + 0.04], [cx - 0.27, sy + 0.3], 0.055, 0.05, P.hoodie); capsule(g, [cx - 0.27, sy + 0.3], [cx - 0.08, sy + 0.38], 0.05, 0.045, P.hoodie);
      if (act) { capsule(g, [cx + 0.2, sy + 0.04], [cx + 0.29, sy + 0.24], 0.055, 0.05, P.hoodie); capsule(g, [cx + 0.29, sy + 0.24], [cx + 0.09, hy + 0.1], 0.05, 0.045, P.hoodie); D.line(g, cx + 0.09, hy + 0.1, cx + 0.03, hy + 0.02, 0.018, STYLE.cobaltLight); }
      else { capsule(g, [cx + 0.2, sy + 0.04], [cx + 0.27, sy + 0.3], 0.055, 0.05, P.hoodie); capsule(g, [cx + 0.27, sy + 0.3], [cx + 0.08, sy + 0.38], 0.05, 0.045, P.hoodie); }
    }
    // collo e testa
    D.fill(g, P.skin, cx - 0.05, hy + 0.08, 0.1, 0.14);
    D.circle(g, cx, hy, 0.12, P.skin);
    if (view === 'back') D.shape(g, INK, 0, () => { g.arc(cx, hy, 0.125, Math.PI * 0.9, Math.PI * 2.1); g.quadraticCurveTo(cx, hy + 0.12, cx - 0.12, hy + 0.04); g.closePath(); });
    else {
      D.shape(g, INK, 0, () => { g.arc(cx, hy, 0.125, Math.PI * 1.05, Math.PI * 1.95); g.quadraticCurveTo(cx, hy - 0.06, cx - 0.12, hy - 0.03); g.closePath(); });
      // mascherina di stoffa: sul viso, oppure abbassata sotto il mento mentre mangia
      if (act) D.fill(g, P.pocket, cx - 0.09, hy + 0.11, 0.18, 0.05); else D.shape(g, P.pocket, 0, () => { g.moveTo(cx - 0.1, hy + 0.01); g.lineTo(cx + 0.1, hy + 0.01); g.quadraticCurveTo(cx + 0.09, hy + 0.11, cx, hy + 0.12); g.quadraticCurveTo(cx - 0.09, hy + 0.11, cx - 0.1, hy + 0.01); g.closePath(); });
    }
    // copricapo
    if (v === 0) { D.shape(g, P.hoodie, 0, () => { g.ellipse(cx, hy - 0.06, 0.13, 0.09, 0, Math.PI, 0); g.closePath(); }); D.shape(g, P.hoodie, 0, () => g.ellipse(cx, hy - 0.06, 0.21, 0.03, 0, 0, Math.PI * 2)); }
    else if (v === 1) D.shape(g, P.hoodie, 0, () => { g.arc(cx, hy, 0.155, Math.PI * 0.85, Math.PI * 2.15); if (view === 'back') g.arc(cx, hy, 0.155, Math.PI * 0.15, Math.PI * 0.85); g.closePath(); });
    else if (v === 2) D.shape(g, P.hoodie, 0, () => { g.ellipse(cx, hy - 0.04, 0.135, 0.1, 0, Math.PI, 0); g.closePath(); });
    // schienale della sedia d'ufficio davanti alla schiena
    if (chair) { D.shape(g, INK, 0, () => { g.moveTo(cx - 0.22, h - 0.02); g.lineTo(cx - 0.2, sy + 0.2); g.quadraticCurveTo(cx, sy + 0.14, cx + 0.2, sy + 0.2); g.lineTo(cx + 0.22, h - 0.02); g.closePath(); }); }
  }, 140, 0, false).map);
  return personTexs[key];
}
// persone delle stanze che si muovono appena (due fotogrammi che si alternano a ritmo proprio)
const roomPeople = [];
function sitPerson(parent, x, seatY, z, k, view, chair = false) {
  const A = personTex(k, view, 0, chair), B = personTex(k, view, 1, chair), sc = 1.12;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3), new THREE.MeshBasicMaterial({ map: A, transparent: true, alphaTest: 0.03, side: THREE.DoubleSide, fog: false }));
  m.scale.setScalar(sc); m.position.set(x, seatY + 0.65 * sc - 0.02, z); parent.add(m);
  // chi è alla scrivania scrive a raffiche (tasti a ritmo fisso, poi una pausa per leggere);
  // chi mangia porta la forchetta alla bocca, mastica, e ricomincia con calma
  const type = view === 'back' && chair;
  roomPeople.push({ m, A, B, type, t: Math.random() * 4, beat: type ? 0.16 + Math.random() * 0.04 : 0, cyc: type ? 3 + Math.random() * 1.5 : 3.6 + Math.random() * 1.6 });
  return m;
}
function updateRoomPeople(dt) {
  for (const p of roomPeople) {
    if (!p.m.parent?.visible) continue;
    p.t = (p.t + dt) % p.cyc;
    let on;
    if (p.type) { const burst = p.cyc * 0.65; on = p.t < burst && Math.floor(p.t / p.beat) % 2 === 1; }
    else on = p.t < 0.9;   // forchetta su per poco meno di un secondo, poi giù a masticare
    const map = on ? p.B : p.A;
    if (p.m.material.map !== map) p.m.material.map = map;
  }
}
const crowd = [];
// PASSANTI CON UNA META: ognuno cammina sul lato destro del suo marciapiede (corsia per verso),
// rallenta e si ferma al bordo delle strisce quando il semaforo pedonale non è verde, chi deve
// prendere il bus va alla pensilina e fa la fila finché il bus non arriva (poi sale e sparisce),
// e nessuno tampona chi gli cammina davanti. Partenze e frenate morbide, fermo = posa ferma.
const CROWD_LANE = { 1: -4.05, [-1]: -4.45 }, QUEUE_Z = -3.8;
function makeCrowd() {
  const r = mulberry32(777);
  const busX = LEVEL.events[0].x;
  for (let i = 0; i < 14; i++) {
    const k = i % 4, set = crowdSet(k);
    // 3 in fila alla fermata fin dall'inizio, 2 che stanno andando a prendere il bus, il resto di passaggio
    const role = i < 3 ? 'queue' : i < 5 ? 'tobus' : 'walk';
    const mat = new THREE.MeshBasicMaterial({ map: set.walk[0], transparent: true, alphaTest: 0.03, side: THREE.DoubleSide, fog: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(HERO_W, HERO_H), mat); m.position.y = HERO_H / 2 - 0.05;
    // disegnati dopo i veli di smog: la nebbia non li sbianca, restano sagome del loro colore
    m.renderOrder = 10;
    const root = new THREE.Group(); root.add(m);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), flat(INK)); sh.rotation.x = -Math.PI / 2; sh.scale.x = 1.3; sh.position.y = 0.02; sh.material = sh.material.clone(); sh.material.transparent = true; sh.material.opacity = 0.5; root.add(sh);
    let dir = r() < 0.5 ? -1 : 1;
    const sc = 0.94 + r() * 0.12, cruise = 1.05 + r() * 0.35;
    root.scale.setScalar(sc);
    let x = LEVEL.start + 4 + ((i - 5) / 9 + r() * 0.08) * (LEVEL.end - 6);
    if (role === 'tobus') { dir = i === 3 ? 1 : -1; x = busX - dir * (14 + r() * 6); }
    if (role === 'queue') { dir = -1; x = busX - 0.4 + i * 0.85; }
    root.position.set(x, 0, role === 'queue' ? QUEUE_Z : CROWD_LANE[dir]);
    m.scale.x = dir;
    root.userData = { m, set, dir, role, cruise, v: role === 'queue' ? 0 : cruise, ph: r() * 10, wait: 0, slot: role === 'queue' ? i : -1 };
    if (role === 'queue') mat.map = set.idle;
    scene.add(root); crowd.push(root);
  }
}
// semaforo pedonale di ogni incrocio: verde, giallo, rosso (stesso ciclo che si vede sul palo)
const PED_CYCLE = 11;
const lightState = (i) => { const tl = trafficLights[i]; if (!tl) return 'g'; const g = (S.t + tl.phase * 2) % PED_CYCLE; return g < 4.5 ? 'g' : g < 6 ? 'a' : 'r'; };
// ostacoli lungo le corsie dei passanti (pensilina, edifici, lampioni, monumenti): un raggio
// orizzontale per corsia a due altezze; ogni oggetto colpito diventa un tratto "occupato"
const _ray = new THREE.Raycaster();
function laneBlocks(z) {
  const out = [], x0 = LEVEL.start - 30;
  const skip = (o) => { for (let p = o; p; p = p.parent) if (crowd.includes(p) || p === hero.root) return true; const m = o.material; return !o.visible || !m || m.depthWrite === false || m.blending === THREE.AdditiveBlending || (m.transparent && !m.alphaTest && (m.opacity ?? 1) < 0.9); };
  for (const y of [0.4, 1.0, 1.7]) {
    _ray.set(new THREE.Vector3(x0, y, z), new THREE.Vector3(1, 0, 0)); _ray.far = LEVEL.end + 70;
    const by = new Map();
    for (const h of _ray.intersectObjects(scene.children, true)) { if (skip(h.object)) continue; const r = by.get(h.object) ?? [Infinity, -Infinity]; r[0] = Math.min(r[0], h.point.x); r[1] = Math.max(r[1], h.point.x); by.set(h.object, r); }
    for (const [a, b2] of by.values()) out.push([a - 0.55, b2 + 0.55]);
  }
  return out;
}
const blocked = (list, x) => list.some(([a, b]) => x > a && x < b);
function updateCrowd(dt, heroX) {
  if (!crowd.length) {
    withBlue(makeCrowd);
    scene.updateMatrixWorld(true);
    const lanes = new Map();
    for (const c of crowd) {
      const z = c.position.z; if (!lanes.has(z)) lanes.set(z, laneBlocks(z));
      c.userData.blocks = lanes.get(z);
      for (const zz of Object.values(CROWD_LANE)) if (!lanes.has(zz)) lanes.set(zz, laneBlocks(zz));
      c.userData.lanes = lanes;
    }
  }
  const on = !SHOW.room;
  const busX = LEVEL.events[0].x, busHere = !!(SHOW.bus && busCar && Math.abs(busCar.position.x - busX) < 3);
  const queue = crowd.filter((c) => c.userData.role === 'queue').sort((a, b) => a.position.x - b.position.x);
  for (const c of crowd) {
    const u = c.userData; c.visible = on && !u.gone;
    if (!on) continue;
    // chi è salito sul bus riappare più tardi, in fondo alla via, come un nuovo passante
    if (u.gone) { u.wait -= dt; if (u.wait <= 0) { u.gone = false; u.role = 'walk'; u.dir = Math.random() < 0.5 ? 1 : -1; c.position.set(u.dir > 0 ? LEVEL.start - 6 : LEVEL.end + 8, 0, CROWD_LANE[u.dir]); u.blocks = u.lanes.get(CROWD_LANE[u.dir]); u.v = u.cruise; u.m.scale.x = u.dir; } continue; }
    let vt = u.cruise;
    if (u.role === 'queue') {
      // in fila: guarda da dove arriva il bus; quando il bus è fermo davanti, sale uno alla volta
      vt = 0;
      if (busHere) { u.wait += dt; if (u.wait > 0.6 + queue.indexOf(c) * 0.5) { u.gone = true; u.wait = 18 + Math.random() * 14; u.role = 'walk'; u.slot = -1; } }
      else u.wait = 0;
      // ogni tanto qualcuno si stanca di aspettare e se ne va a piedi
      if (!busHere && queue.length > 3 && queue[queue.length - 1] === c && Math.random() < dt / 25) { u.role = 'walk'; u.dir = 1; c.position.z = CROWD_LANE[1]; u.blocks = u.lanes.get(CROWD_LANE[1]); u.m.scale.x = 1; }
    } else if (u.role === 'tobus') {
      // va alla pensilina e si mette in fondo alla fila
      const back = busX - 0.4 + queue.length * 0.85, d = (back - c.position.x) * u.dir;
      if (d < 0.1) { u.role = 'queue'; u.v = 0; c.position.z = QUEUE_Z; u.blocks = null; u.dir = -1; u.m.scale.x = -1; c.position.x = back; }
      else vt = Math.min(u.cruise, d * 0.9 + 0.15);
      if (u.role === 'tobus' && d < 1.2) c.position.z += (QUEUE_Z - c.position.z) * Math.min(1, dt * 3);
    }
    if (u.role !== 'queue') {
      // semaforo: chi non è già sulle strisce si ferma al bordo finché non torna verde
      const x = c.position.x;
      LEVEL.crossings.forEach((cr, i) => {
        const curb = cr.x - u.dir * 2.7, d = (curb - x) * u.dir;
        if (d > -0.05 && d < 3.2 && lightState(i) !== 'g') vt = Math.min(vt, Math.max(0, d - 0.05) * 1.1);
      });
      // distanza da chi cammina davanti nello stesso verso: rallenta e si accoda, non lo tampona
      for (const o of crowd) {
        if (o === c || o.userData.gone || o.position.z !== c.position.z || o.userData.dir !== u.dir) continue;
        const gap = (o.position.x - x) * u.dir;
        if (gap > 0 && gap < 1.6) vt = Math.min(vt, Math.max(0, (gap - 0.75) * 1.2));
      }
    }
    // partenze e frenate morbide (accelera piano, frena un po' più deciso)
    const acc = vt > u.v ? 1.1 : 2.6;
    u.v += Math.sign(vt - u.v) * Math.min(Math.abs(vt - u.v), acc * dt);
    c.position.x += u.dir * u.v * dt;
    // dietro un ostacolo (lampione, edificio) il passante sfuma e riappare oltre
    const inside = blocked(u.blocks ?? [], c.position.x), mm = u.m.material;
    mm.opacity += ((inside ? 0 : 1) - mm.opacity) * Math.min(1, dt * 6);
    c.children[1].material.opacity = 0.5 * mm.opacity;
    if (c.position.x > LEVEL.end + 8) c.position.x = LEVEL.start - 6;
    if (c.position.x < LEVEL.start - 6) c.position.x = LEVEL.end + 8;
    // passi legati alla velocità vera: fermo = posa ferma, niente camminata sul posto
    if (u.v < 0.12) { if (u.m.material.map !== u.set.idle) u.m.material.map = u.set.idle; u.ph = 0; }
    else {
      u.ph += u.v * dt / 1.25;   // un passo doppio ogni 1.25 m
      const f = Math.floor((u.ph % 1) * CROWD_N);
      if (u.m.material.map !== u.set.walk[f]) u.m.material.map = u.set.walk[f];
    }
    c.rotation.y = Math.atan2(camera.position.x - c.position.x, camera.position.z - c.position.z) * 0.6;
  }
}
// bus cittadino che arriva, si ferma e riparte (evento alla fermata)
let busCar = null;
// passeggeri del tram di Milano (la sagoma si dipinge prima che esistano le persone sedute)
function tramRiders() {
  if (!CITY.tram || tram.userData.riders) return; tram.userData.riders = true;
  withBlue(() => TRAM_RIDERS.forEach((px, n) => {
    const tx = seatedTex(n % 4).clone(); tx.repeat.set(1, 0.6); tx.offset.set(0, 0.4); tx.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.03 }));
    // foglio del fianco: x da -6 (coda), y dal tetto (2.6) in giù; vetrata tra 0.3 e 1.35
    m.position.set(-6 + px + 0.08, 2.6 - 1.35 + 0.45 + 0.02, 1.102); tram.add(m);
  }));
}
function makeBus() {
  // sagoma scura nello smog: unica luce i finestrini, con i passeggeri in controluce
  const g = new THREE.Group();
  const riders = [];
  const side = (q, w, h) => {
    D.fill(q, STYLE.navy, 0, 0, w, h);
    let n = 0;
    for (let x = 0.6; x < w - 1.8; x += 1.5) {
      D.rect(q, x, 0.45, 1.3, 1.15, STYLE.yellow, 0);
      // passeggero: schienale disegnato nel vetro, la persona è un piano a parte (stessa sagoma
      // dei passeggeri dentro il bus, con copricapo e mascherina), non un'ombra piatta
      if ((n++ * 7) % 3) { const px = x + 0.35 + (n % 2) * 0.4; D.shape(q, STYLE.cobaltDark, 0, () => { q.moveTo(px - 0.22, 1.6); q.lineTo(px - 0.2, 0.98); q.quadraticCurveTo(px - 0.12, 0.9, px - 0.05, 0.98); q.lineTo(px - 0.04, 1.6); q.closePath(); }); riders.push([px, n]); }
      D.fill(q, STYLE.navy, x + 1.3, 0.45, 0.2, 1.15);
    }
    // porta a due ante con i vetri accesi, linea di cintura sotto i finestrini
    D.rect(q, w - 1.45, 0.4, 1.0, h - 0.8, STYLE.cobaltDark, 0);
    D.fill(q, STYLE.yellow, w - 1.38, 0.5, 0.4, 1.5); D.fill(q, STYLE.yellow, w - 0.92, 0.5, 0.4, 1.5);
    D.fill(q, STYLE.cobaltDark, 0, 1.68, w - 1.5, 0.06);
    D.fill(q, INK, 0, h - 0.55, w, 0.55);
  };
  // tetto: gruppo del clima e bordo arrotondato; muso con parabrezza acceso e insegna di linea
  pbox(g, 3.2, 0.32, 1.7, -1.5, 3.45, 0, { front: STYLE.navy, side: STYLE.navy, top: STYLE.navy, ppu: 20 });
  { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 11, 16, 1, false, 0, Math.PI / 2), flat(STYLE.navy)); r.rotation.z = Math.PI / 2; r.position.set(0, 2.95, 0.9); g.add(r); }
  pbox(g, 0.08, 1.5, 2.2, 5.53, 2.0, 0, { front: STYLE.yellow, side: (q, w, h) => { D.fill(q, STYLE.yellow, 0, 0, w, h); D.fill(q, INK, 0, 0, w, 0.08); D.line(q, w * 0.5, 0.1, w * 0.5, h, LW * 1.2, STYLE.navy); }, top: STYLE.navy, ppu: 30, glow: true });
  pbox(g, 0.1, 0.3, 2.0, 5.52, 3.05, 0, { front: INK, side: (q, w, h) => { D.fill(q, INK, 0, 0, w, h); for (let i = 0; i < 10; i++) D.fill(q, STYLE.yellow, 0.15 + i * 0.17, 0.1, 0.1, 0.1); }, top: INK, ppu: 50, glow: true });
  // specchietto e passaruota
  pmesh(g, new THREE.BoxGeometry(0.08, 0.35, 0.12), INK, 5.75, 2.4, 1.35, 0);
  for (const wx of [-3.6, 3.4]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 18, 1, false, -Math.PI / 2, Math.PI), flat(INK)); a.rotation.x = Math.PI / 2; a.position.set(wx, 0.5, 1.27); g.add(a); }
  // fanale posteriore: una piccola luce calda
  pmesh(g, new THREE.BoxGeometry(0.06, 0.4, 0.25), STYLE.yellow, -5.53, 1.0, 1.0, 0);
  pbox(g, 11, 3.1, 2.5, 0, 1.75, 0, { front: side, side: (q, w, h) => { D.fill(q, STYLE.navy, 0, 0, w, h); D.rect(q, 0.25, 0.4, w - 0.5, 1.25, STYLE.yellow, 0); }, top: STYLE.navy, ppu: 30, glow: true });
  // passeggeri ai finestrini: la parte alta del passeggero seduto (testa, spalle, braccio)
  for (const [px, n] of riders) {
    const src = seatedTex(n % 4), tx = src.clone(); tx.repeat.set(1, 0.6); tx.offset.set(0, 0.4); tx.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.03 }));
    // il foglio del fianco va da x -5.5 (coda) e da y 3.3 (tetto) in giù; finestrino tra 0.45 e 1.6
    m.position.set(-5.5 + px + 0.08, 3.3 - 1.6 + 0.45 + 0.02, 1.252); g.add(m);
  }
  // ruote: dischi pieni con il mozzo appena più chiaro
  const wheels = [];
  for (const wx of [-3.6, 3.4]) {
    // ruota: disco pieno con mozzo e cinque bulloni (si vede girare)
    const w = new THREE.Group(); w.position.set(wx, 0.5, 1.15); w.rotation.x = Math.PI / 2; g.add(w); wheels.push(w);
    w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 20), flat(INK)));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 14), flat(STYLE.navy)); hub.position.y = 0.18; w.add(hub);
    for (let k = 0; k < 5; k++) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 6), flat(STYLE.cobaltMid)); const a = k / 5 * Math.PI * 2; bt.position.set(Math.cos(a) * 0.1, 0.19, Math.sin(a) * 0.1); w.add(bt); }
  }
  g.userData.wheels = wheels;
  // fari: un cono di luce morbido davanti, nella nebbia
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const q = c.getContext('2d'), gr = q.createLinearGradient(0, 0, 128, 0);
  gr.addColorStop(0, 'rgba(247,240,237,0.9)'); gr.addColorStop(1, 'rgba(247,240,237,0)');
  q.fillStyle = gr; q.beginPath(); q.moveTo(0, 26); q.lineTo(128, 0); q.lineTo(128, 64); q.lineTo(0, 38); q.closePath(); q.fill();
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  beam.position.set(8.4, 0.9, 1.3); g.add(beam);
  // corsia davanti alla pensilina: il bus non la attraversa più (cassa un poco più stretta)
  g.scale.z = 0.92;
  g.position.set(-999, 0, -2.62); g.visible = false; scene.add(g);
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

// porta in memoria (CPU e scheda video) tutto quello che altrimenti si costruirebbe a metà gioco:
// le quattro stanze, il bus, i passanti, il personaggio senza zaino, il disegno della cura e tutti i
// fotogrammi. Si chiama durante il caricamento, così camminata e task partono senza scatti
const _texSeen = new Set();
function uploadTex(list) { for (const t of list) if (t && !_texSeen.has(t)) { _texSeen.add(t); try { renderer.initTexture(t); } catch (e) { /* texture non ancora pronta */ } } }
function heroTextures() { return [...hero.walk, ...hero.settle.flat(), ...hero.idle, ...hero.back, careTex, ...(bare ? [...bare.walk, ...bare.settle.flat(), ...bare.idle, ...bare.back] : []), ...(carry ? [...carry.reach, ...carry.walk, ...carry.low] : [])]; }
function warmup() {
  for (const k of ['home', 'office', 'mensa', 'bus']) if (!ROOMS[k]) buildRoom(k);
  updateCrowd(0, S.x);
  bareSet(); carrySet(); casualSet(); dressFrames(); tramRiders();
  busCar ??= withBlue(makeBus);
  try { paintCare({ action: 'water', goal: 'water', t: 0, water: 0.5, air: 0.8, light: 0.5, temp: 0.5, tempC: 20, lift: 0, press: 0 }); } catch (e) { /* si disegnerà alla prima cura */ }
  const maps = [];
  scene.traverse((o) => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) if (m.map) maps.push(m.map); });
  for (const k in crowdSets) maps.push(...crowdSets[k].walk, crowdSets[k].idle);
  uploadTex([...maps, ...heroTextures()]);
  // shader di tutti i materiali compilati adesso, non al primo quadro in cui compaiono
  const vis = []; scene.traverse((o) => { if (!o.visible) { vis.push(o); o.visible = true; } });
  try { renderer.compile(scene, camera); } finally { for (const o of vis) o.visible = false; }
}

return {
  warmup,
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
    updateCrowd(dt, x);
    updateRoomPeople(dt);
    // velocità vera: se la logica dice "cammina" ma il personaggio è fermo (bloccato a un limite,
    // congelato in una cutscene) le gambe non devono muoversi sul posto
    if (dt > 0) {
      const real = (x - (S.lastX ?? x)) / dt;
      S.realV = (S.realV ?? 0) + (real - (S.realV ?? 0)) * Math.min(1, dt * 14);
      if (vel && Math.abs(S.realV) < Math.abs(vel)) vel = Math.sign(vel) * Math.abs(S.realV);
    }
    S.lastX = x;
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
      // si ferma: le gambe si chiudono subito verso la posa d'appoggio più vicina (niente mezzo passo
      // fatto sul posto), il passo si richiude in ~0.25 s mentre la fase scivola alla posa
      const target = Math.round(S.phase / Math.PI) * Math.PI;
      S.phase += (target - S.phase) * Math.min(1, dt * 10);
      S.amt = Math.max(0, S.amt - dt * 4);
    }
    if (going) S.vel0 = Math.abs(S.vel);
    let tex;
    const H = SHOW.casual ? casualSet() : SHOW.bare ? bareSet() : hero;
    if (S.amt >= 0.999) tex = H.walk[Math.floor(((S.phase / (Math.PI * 2)) % 1) * WALK_N) % WALK_N];
    else if (S.amt <= 0.001) tex = H.idle[0];
    else {
      const which = Math.round(S.phase / Math.PI) % 2, k = Math.min(SETTLE.length - 1, Math.floor((1 - S.amt) * SETTLE.length));
      tex = H.settle[which][k];
    }
    if (SHOW.pose === 'back') tex = (SHOW.casual ? casualSet() : SHOW.bare ? bareSet() : hero).back[0];
    // vestizione: la sequenza di gesti, fermo sul posto; alla fine è vestito come in partita
    if (SHOW.dress) {
      const dr = SHOW.dress, F = dressFrames(); dr.t += dt;
      let t = dr.t, i = 0; while (i < DRESS_SEQ.length - 1 && t > DRESS_SEQ[i][0]) { t -= DRESS_SEQ[i][0]; i++; }
      tex = F[i];
      if (dr.t > DRESS_SEQ.reduce((a, d) => a + d[0], 0)) { SHOW.dress = null; SHOW.casual = false; tex = bareSet().idle[0]; dr.done?.(); }
    }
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
    if (hero.packGlow) { const bk = SHOW.pose === 'back' || SHOW.care; hero.packGlow.position.x = bk ? 0 : -0.3; hero.packGlow.position.y = bk ? 1.5 : 1.62; hero.packGlow.material.opacity = 0.42 + 0.1 * Math.sin(performance.now() / 700); hero.packGlow.visible = !SHOW.bare || !!SHOW.care; }
    // scarto lasciato dalla posa/presa dello zaino: si assorbe solo camminando (mai uno scatto)
    if (SHOW.heroOff) { const k = Math.min(Math.abs(SHOW.heroOff), Math.abs(S.vel ?? 0) * 0.55 * dt); SHOW.heroOff -= Math.sign(SHOW.heroOff) * k; if (Math.abs(SHOW.heroOff) < 0.005) SHOW.heroOff = 0; }
    hero.root.position.x = S.x + (SHOW.heroOff || 0);
    // attraversa la porta: entra nel vano di spalle (uscita) o ne esce verso la stanza (entrata)
    if (SHOW.dw) {
      const w = SHOW.dw, Rm = SHOW.room, zIn = (Rm?.back ?? -4.6) + 0.3, ease = (u) => u * u * (3 - 2 * u);
      w.t += dt;
      if (w.mode === 'out') {
        // 1) cammina (con i passi veri, niente scivolata) fino al vano; 2) si gira di spalle;
        // 3) entra nel buio della porta rimpicciolendo e sfumando; 4) la porta si richiude
        const H = SHOW.bare ? bareSet() : hero;
        w.x0 ??= hero.root.position.x;
        const dx = Rm?.door ? Rm.door.pivot.position.x + 0.62 : w.x0, dist = Math.abs(dx - w.x0);
        w.tA ??= dist < 0.05 ? 0 : Math.min(0.9, Math.max(0.3, dist / 2.4));
        const tB = w.tA + 0.18, tEnd = tB + 1.35;
        if (Rm?.door) Rm.door.want = w.t < tEnd - 0.2 ? 1 : 0;
        if (w.t < w.tA) {
          const a = w.t / w.tA, e = a * a * (3 - 2 * a);
          hero.root.position.x = w.x0 + (dx - w.x0) * e;
          hero.flip.scale.x = dx >= w.x0 ? 1 : -1;
          const walked = Math.abs(dx - w.x0) * e;
          tex = H.walk[Math.floor(walked / 1.25 * WALK_N) % WALK_N];
        } else {
          hero.root.position.x = dx;
          if (w.t > w.tA + 0.06) { tex = H.back[0]; hero.flip.scale.x = 1; }
        }
        const u = ease(Math.min(1, Math.max(0, (w.t - tB) / 1.2)));
        SHOW.hz = zIn * u; SHOW.hs = 1 - 0.14 * u;
        SHOW.bob = w.t > tB && u < 1 ? Math.abs(Math.sin((w.t - tB) * 7.5)) * 0.025 : 0;
        hero.mat.opacity = 1 - Math.max(0, (u - 0.55) / 0.45);
        if (w.t > tEnd) { hero.root.visible = false; hero.mat.opacity = 1; SHOW.hz = 0; SHOW.hs = 1; SHOW.bob = 0; SHOW.dw = null; w.done?.(); }
      } else {
        if (w.t < 0.05) hero.root.visible = true;
        if (Rm?.door) Rm.door.want = w.t < 1.9 ? 1 : 0;
        const u = ease(Math.min(1, Math.max(0, (w.t - 0.4) / 1.2)));
        // esce dal buio del vano: compare sfumando, passi morbidi
        hero.mat.opacity = Math.min(1, Math.max(0, (w.t - 0.3) / 0.5));
        SHOW.hz = zIn * (1 - u); SHOW.hs = 0.86 + 0.14 * u; SHOW.bob = u > 0 && u < 1 ? Math.abs(Math.sin(w.t * 7.5)) * 0.025 : 0;
        if (w.t > 1.6 && !w.fired) { w.fired = true; w.done?.(); }
        if (w.t > 2.3) { SHOW.dw = null; hero.mat.opacity = 1; }
      }
      if (hero.mat.map !== tex) hero.mat.map = tex;
      if (hero.packGlow) hero.packGlow.material.opacity *= hero.mat.opacity;
    }
    hero.root.position.z = SHOW.hz ?? 0;
    hero.root.position.y = SHOW.bob ?? 0;
    hero.root.scale.setScalar(1.12 * (SHOW.hs ?? 1));
    hero.root.rotation.y = Math.atan2(camera.position.x - S.x, camera.position.z - (SHOW.hz ?? 0));
    // piante 3D davanti al vetro quando lo zaino si vede di spalle (cura o posa di spalle)
    {
      const care = !!SHOW.care || hero.mat.map === careTex, bk = care || hero.mat.map === hero.back[0] || SHOW.pose === 'back';
      // durante una task lo zaino è sempre sulla schiena (anche se prima era posato sull'hub)
      packPlants.visible = bk && (!SHOW.bare || care) && hero.mat.opacity > 0.6;
      if (packPlants.visible) {
        const c = SHOW.care;
        // terra della teca: cura (vetro più grande) o posa di spalle; coordinate del foglio → spazio locale
        // un poco davanti al foglio: le foglie che girano non finiscono mai dietro al vetro disegnato
        packPlants.position.set(0, care ? 2.55 - 1.134 : 2.55 - 1.19, 0.24);
        packPlants.userData.hw = 0.205; packPlants.userData.hh = care ? 0.34 : 0.45;
        swayPlants(packPlants, dt, c ? (c.venting || c.hold && c.goal === 'air' ? 2.4 : 0.5) : 0.4, c ? (c.light ?? 1) : 1, c && (c.air ?? 1) < 0.4 ? 0.35 : 0);
      }
      if (SHOW.room?.hubPack) SHOW.room.hubPack.visible = SHOW.bare && !SHOW.care;
      if (SHOW.packFly && SHOW.room?.hubPack) {
        // il personaggio porta lo zaino con le mani: lo toglie dalla schiena, cammina fino alla base,
        // lo posa e torna al suo posto (ripresa = stessi gesti al contrario)
        const f = SHOW.packFly, pk = SHOW.room.hubPack, C = carrySet(), B0 = bareSet(); f.t += dt;
        const sc = hero.root.scale.x, sm = (u) => u * u * (3 - 2 * u), cl = (u) => Math.min(1, Math.max(0, u));
        const d = f.d, dist = Math.abs(f.stand - f.x0), tw = Math.max(0.05, dist / 1.3);
        const hold = (hx) => _hp.set(hx + 0.6 * d * sc / 1.12, 1.11, 0.0);
        const low = (hx) => _hp.set(hx + 0.45 * d * sc / 1.12, 0.62, 0.0);
        const back = (hx, dd) => _hp.set(hx - 0.34 * dd * sc, 1.29, 0.12);
        // fasi: [nome, durata]
        // niente ritorno al punto di partenza: resta dov'è e riparte da lì (non si gira avanti e indietro)
        const P = f.v ? [['reach', 0.45], ['walk', tw], ['lower', 0.5], ['let', 0.3]] : [['go', tw], ['lift', 0.5], ['up', 0.45]];
        let t = f.t, i = 0; while (i < P.length - 1 && t > P[i][1]) { t -= P[i][1]; i++; }
        const [ph, du] = P[i], u = cl(t / du), e = sm(u);
        let hx = f.x0, face = d, tex = null; const W = _hw.copy(f.homeW);
        if (ph === 'reach' || ph === 'up') {
          const k = ph === 'reach' ? e : 1 - e; tex = C.reach[Math.min(2, Math.floor(k * 3))];
          hx = ph === 'up' ? f.stand : f.x0;
          const from = back(hx, d).clone(), to = hold(hx).clone(); _pp.lerpVectors(from, to, k); _pp.y += Math.sin(Math.PI * k) * 0.25;
        } else if (ph === 'walk' || ph === 'go' || ph === 'ret') {
          const toward = ph !== 'ret'; hx = toward ? f.x0 + (f.stand - f.x0) * e : f.stand + (f.x0 - f.stand) * e; face = toward ? d : -d;
          const walked = Math.abs(hx - (toward ? f.x0 : f.stand)), carrying = ph === 'walk' || (ph === 'ret' && !f.v);
          tex = carrying ? C.walk[Math.floor(walked / 1.25 * 12) % 12] : B0.walk[Math.floor(walked / 1.25 * WALK_N) % WALK_N];
          if (carrying) { face = toward ? d : -d; _pp.copy(hold(hx)); _pp.x = hx + 0.6 * face * sc / 1.12; } else _pp.copy(W);
        } else {
          // posa o presa: braccia basse, lo zaino scende (o sale) tra le mani e la base
          hx = f.stand; const k = ph === 'lower' ? e : ph === 'lift' ? 1 - e : 0;
          tex = ph === 'let' ? (u < 0.5 ? C.low[0] : B0.idle[0]) : C.low[k > 0.5 ? 1 : 0];
          if (ph === 'let') _pp.copy(W); else { const from = hold(hx).clone(); _pp.lerpVectors(from, W, k); }
        }
        // zaino: posizione nel mondo → spazio della stanza; in mano resta appena dietro al personaggio
        if (!(ph === 'let' || ((ph === 'go') && true) || (ph === 'ret' && f.v))) _pp.z = hero.root.position.z - 0.06 + (_pp.z ? 0 : 0);
        _pl.copy(_pp); pk.parent.updateMatrixWorld(); pk.parent.worldToLocal(_pl); pk.position.copy(_pl);
        pk.rotation.z = 0; pk.scale.setScalar(1);
        if (ph === 'let') { const k2 = Math.sin(Math.min(1, u / 0.6) * Math.PI) * (1 - Math.min(1, u / 0.6)); pk.scale.set(1 + 0.06 * k2, 1 - 0.09 * k2, 1); }
        pk.visible = true;
        hero.root.position.x = hx; hero.flip.scale.x = face; if (tex && hero.mat.map !== tex) hero.mat.map = tex;
        if (f.t > P.reduce((a2, p2) => a2 + p2[1], 0)) {
          pk.position.copy(f.to);
          if (!f.v) { SHOW.bare = false; pk.visible = false; }
          // il personaggio resta accanto alla base, rivolto verso di essa; la distanza dal punto
          // logico si recupera piano mentre torna a camminare
          SHOW.heroOff = hx - S.x; S.dir = face; hero.flip.scale.x = face; SHOW.packFly = null;
        }
      }
      for (const pl of hubPlants) if (pl.parent?.visible) swayPlants(pl, dt, 0.3, 1);
      // fine task riuscita: festa nella teca (una volta sola per esito)
      const cc = SHOW.care;
      if (cc && cc.result === 'ok' && !cc.celebrated) { cc.celebrated = true; celebrate(); }
      updateCelebrate(dt);
    }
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
      // moto con un po' di fisica: frenata a decelerazione costante fino alla fermata, sosta,
      // ripartenza in accelerazione. La cassa sta su molle: beccheggia in avanti quando frena,
      // si siede indietro quando accelera, oscilla e si assesta; piccole buche della strada
      const [t1, t2, t3] = [2.6, 3.6, 6.2], D = 30, aB = 2 * D / (t1 * t1), aG = 3.2;
      const x = b.t < t1 ? b.x - 0.5 * aB * (t1 - b.t) ** 2 : b.t < t2 ? b.x : b.x + 0.5 * aG * (b.t - t2) ** 2;
      const acc = b.t < t1 ? -aB : b.t < t2 ? 0 : aG, vel = b.t < t1 ? aB * (t1 - b.t) : b.t < t2 ? 0 : aG * (b.t - t2);
      const sp = b.sp ??= { p: 0, pv: 0, y: 0, yv: 0, roll: 0 };
      const h = Math.min(dt, 1 / 30);
      // beccheggio (rotazione attorno all'asse z): molla + smorzamento, spinta dall'accelerazione
      sp.pv += (-60 * sp.p - 7 * sp.pv + 0.0045 * acc) * h; sp.p += sp.pv * h;
      // sospensione verticale: le buche arrivano solo quando il bus si muove
      const bump = vel > 0.5 ? (Math.sin(x * 2.1) * Math.sin(x * 0.73)) * 0.012 * Math.min(1, vel / 6) : 0;
      sp.yv += (-90 * (sp.y - bump) - 9 * sp.yv) * h; sp.y += sp.yv * h;
      busCar.position.x = x; busCar.position.y = sp.y;
      busCar.rotation.z = sp.p;
      // ruote che girano con la strada percorsa
      for (const w of busCar.userData.wheels ?? []) w.rotation.y = -x / 0.5;
      if (b.t >= t3) { busCar.visible = false; const cb = b.done; SHOW.bus = null; cb?.(); }
    }
    tram.position.x -= dt * 2.5;
    if (tram.position.x < -40) tram.position.x = LEVEL.end + 40;
    trafficLights.forEach((tl, i) => {
      const st = lightState(i);
      if (tl.st === st) return; tl.st = st;
      tl.green.material.color.set(cityColor(st === 'g' ? STYLE.signalGreen : '#10342b'));
      tl.amber.material.color.set(cityColor(st === 'a' ? Y : '#10342b'));
      tl.red.material.color.set(cityColor(st === 'r' ? STYLE.signalRed : '#10342b'));
    });
    // tempo di quadro levigato: un singolo quadro lento non fa più dare uno strattone alla camera
    S.dts = S.dts ? S.dts + (dt - S.dts) * 0.2 : dt;
    S.ahead += (S.dir * CAM.ahead - S.ahead) * (1 - Math.exp(-S.dts * 1.6));
    cameraTarget();
    const k = 1 - Math.exp(-S.dts * 4);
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
  // festa di luce attorno allo zaino (fine di un passo del tutorial o di una task)
  celebrate() { celebrate(); },
  hasRoom(kind) { return ['home', 'office', 'bus', 'mensa'].includes(kind); },
  room(kind) {
    for (const n of streetNpcs.splice(0)) scene.remove(n);
    SHOW.bare = false; SHOW.casual = false; SHOW.dress = null; hero.root.visible = true; roomMark.visible = false; SHOW.cam = null; SHOW.care = null; SHOW.pose = null; SHOW.dw = null; SHOW.hz = 0; SHOW.hs = 1; SHOW.bob = 0;
    SHOW.packFly = null; SHOW.roomAt = S.t;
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
    const old = [...hero.walk, ...hero.settle.flat(), ...hero.idle, ...hero.back, ...(bare ? [...bare.walk, ...bare.settle.flat(), ...bare.idle, ...bare.back] : [])];
    const frame = (draw) => face(HERO_W, HERO_H, draw, 180, 0).map;
    withBlue(() => {
      hero.walk.splice(0, WALK_N, ...[...Array(WALK_N)].map((_, i) => frame((g) => drawSide(g, (i / WALK_N) * Math.PI * 2, true))));
      [0, Math.PI].forEach((ph, j) => hero.settle[j].splice(0, SETTLE.length, ...SETTLE.map((a) => frame((g) => drawSide(g, ph, true, a)))));
      hero.idle[0] = frame((g) => drawSide(g, 0, false));
      hero.back[0] = frame((g) => drawBack(g));
    });
    Object.assign(L, keep);
    bare = null; carry = null; casual = null; dressFr = null;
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
  // zaino posato (v = true) o ripreso dall'hub: la teca vola dalla schiena all'hub con un arco
  // morbido, si posa con un piccolo assestamento; ripresa = stesso arco al contrario
  // in casa prima di vestirsi: felpa senza cappotto, sciarpa e maschera (v = true)
  casual(v) { SHOW.casual = !!v; if (!v) SHOW.dress = null; },
  // si veste sul posto (cappotto, sciarpa, maschera); done quando ha finito
  dress(done) { if (!SHOW.casual) { done?.(); return; } SHOW.dress = { t: 0, done }; },
  dressTime() { return DRESS_SEQ.reduce((a, d) => a + d[0], 0); },
  bare(v) {
    const pk = SHOW.room?.hubPack;
    pk && (pk.userData.home ??= pk.position.clone());
    // volo solo quando il personaggio è davvero accanto all'hub e la stanza è già in scena:
    // a inizio scena (o da lontano) lo zaino è subito al suo posto, niente teca che attraversa lo schermo
    const near = pk && Math.abs(pk.parent.localToWorld(pk.userData.home.clone()).x - hero.root.position.x) < 4.5;
    const fresh = S.t - (SHOW.roomAt ?? -9) < 0.8;
    if (!pk || !hero.root.visible || SHOW.bare === v || !near || fresh) { SHOW.bare = v; if (pk) { pk.visible = v; if (pk.userData.home) { pk.position.copy(pk.userData.home); pk.rotation.z = 0; pk.scale.setScalar(1); } } SHOW.packFly = null; return; }
    pk.parent.updateMatrixWorld();
    const homeW = pk.parent.localToWorld(pk.userData.home.clone()), x0 = hero.root.position.x, d = homeW.x >= x0 ? 1 : -1;
    // dove si ferma: con le mani sopra la base di ricarica
    const stand = homeW.x - 0.45 * d;
    SHOW.packFly = { t: 0, v, x0, d, stand, homeW, to: pk.userData.home.clone() };
    if (v) SHOW.bare = true;   // la teca lascia subito la schiena: è nelle mani
    pk.visible = true;
  },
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
