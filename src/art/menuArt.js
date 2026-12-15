// Home e crediti come immagini 2D ferme nello stile a silhouette nello smog, palette biodom:
// cielo che sfuma dal deep space blue a una luce chiara all'orizzonte, skyline di Milano in tre
// piani sempre più chiari in lontananza, banchi di smog tra un piano e l'altro, raggi di luce,
// una grande pianta in controluce davanti. Titolo O₂RIGIN in mineral white con i bordi sgranati.
// Le immagini sono già nella palette (_noFilm: niente secondo passaggio).

export const P = { shadow: "#111B24", deep: "#1C2B39", charcoal: "#2B5D82", c80: "#547A97", c60: "#7D98AD", c40: "#A5B5C2", mineral: "#F7F0ED",
  // nomi usati dal titolo
  teal: "#1C2B39", night: "#111B24", cream: "#F7F0ED" };
const art = (f) => new URL(`../assets/brand/${f}`, import.meta.url).href;

export function preloadMenuArt(scene) {
  for (const f of ["fiore.png", "dionea.png", "statua.png", "monstera.png", "petri.png", "eucalipto.png"]) if (!scene.textures.exists("brand_" + f)) scene.load.image("brand_" + f, art(f));
}

// bordo sgranato da stampa: sfoca la maschera, aggiunge grana, la richiude a soglia
function roughen(c, { blur = 1.6, grain = 0.38, cut = 0.5, seed = 7 } = {}) {
  const w = c.width, h = c.height;
  const t = document.createElement("canvas");
  t.width = w;
  t.height = h;
  const x = t.getContext("2d", { willReadFrequently: true });
  x.filter = `blur(${blur}px)`;
  x.drawImage(c, 0, 0);
  x.filter = "none";
  const img = x.getImageData(0, 0, w, h), d = img.data;
  let s = seed * 7919 + 1;
  const src = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const a = d[i + 3] / 255 + (s / 2147483647 - 0.5) * grain;
    const on = a > cut;
    // colore dal disegno originale (il blur sporca i colori ai bordi)
    d[i] = src[i] || d[i];
    d[i + 1] = src[i + 1] || d[i + 1];
    d[i + 2] = src[i + 2] || d[i + 2];
    d[i + 3] = on ? 255 : 0;
  }
  x.putImageData(img, 0, 0);
  return t;
}
// maschera ingrossata (contorno pieno attorno alle lettere)
function grow(c, r, color) {
  const t = document.createElement("canvas");
  t.width = c.width;
  t.height = c.height;
  const x = t.getContext("2d");
  for (let a = 0; a < 24; a++) x.drawImage(c, Math.cos((a / 24) * Math.PI * 2) * r, Math.sin((a / 24) * Math.PI * 2) * r);
  x.drawImage(c, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = color;
  x.fillRect(0, 0, t.width, t.height);
  return t;
}

// titolo O₂RIGIN: grottesco largo e pesante, crema, bordi sgranati, contorno petrolio
export function titleArt(size = 168, { color = P.cream, clean = false } = {}) {
  const c = document.createElement("canvas");
  c.width = Math.round(size * 6.4);
  c.height = Math.round(size * 1.55);
  const x = c.getContext("2d");
  const font = (px) => {
    x.font = `900 ${px}px "Archivo", "Archivo Black", Arial Black, sans-serif`;
    if ("fontStretch" in x) x.fontStretch = "expanded";
  };
  x.fillStyle = color;
  x.textBaseline = "alphabetic";
  const base = Math.round(size * 1.08), x0 = Math.round(size * 0.12);
  font(size);
  x.fillText("O", x0, base);
  const wO = x.measureText("O").width;
  font(Math.round(size * 0.46));
  x.fillText("2", x0 + wO - size * 0.02, base + size * 0.16);
  const w2 = x.measureText("2").width;
  font(size);
  x.fillText("RIGIN", x0 + wO + w2 + size * 0.03, base);
  // versione pulita (home a silhouette): lettere nette, nessun contorno
  if (clean) {
    c._noFilm = true;
    return c;
  }
  const rough = roughen(c, { blur: size / 90, grain: 0.42, seed: 3 });
  const out = document.createElement("canvas");
  out.width = c.width;
  out.height = c.height;
  const o = out.getContext("2d");
  o.drawImage(roughen(grow(rough, size * 0.07, P.teal), { blur: size / 70, grain: 0.5, seed: 9 }), 0, 0);
  o.drawImage(rough, 0, 0);
  out._noFilm = true;
  return out;
}

// skyline di Milano in silhouette: guglie del Duomo, Torre Velasca, Pirellone, Unicredit, CityLife
function skyline(x, W, H, top) {
  x.fillStyle = P.night;
  x.beginPath();
  x.moveTo(0, H);
  const pts = [];
  const add = (px, py) => pts.push([px, py]);
  add(0, top + 70);
  // Duomo: navata e una foresta di guglie, la Madonnina più alta
  add(30, top + 70); add(30, top + 30);
  for (let i = 0; i < 14; i++) { const gx = 40 + i * 17, gh = i === 7 ? 150 : 40 + ((i * 37) % 60); add(gx, top + 30); add(gx + 4, top + 30 - gh); add(gx + 8, top + 30); }
  add(290, top + 30); add(290, top + 60);
  // Torre Velasca: fusto e il "fungo" che sporge
  add(330, top + 60); add(330, top - 40); add(318, top - 52); add(318, top - 110); add(392, top - 110); add(392, top - 52); add(380, top - 40); add(380, top + 60);
  add(430, top + 75); add(470, top + 75);
  // Pirellone: lastra a lente
  add(470, top - 70); add(480, top - 80); add(540, top - 80); add(550, top - 70); add(550, top + 75);
  add(600, top + 90); add(640, top + 90); add(640, top + 40); add(700, top + 40); add(700, top + 95);
  // Unicredit con la guglia
  add(740, top + 95); add(750, top - 50); add(790, top - 60); add(795, top - 160); add(799, top - 60); add(830, top - 40); add(840, top + 95);
  add(880, top + 110); add(940, top + 110); add(940, top + 60); add(990, top + 60); add(990, top + 120);
  add(W, top + 130); add(W, H);
  pts.forEach(([px, py]) => x.lineTo(px, py));
  x.closePath();
  x.fill();
  // antenne
  x.fillRect(355, top - 150, 3, 40);
  x.fillRect(508, top - 120, 2, 40);
}

// sagoma piena di un disegno (solo la forma, tutta in un colore)
function tinted(img, w, h, color) {
  const t = document.createElement("canvas");
  t.width = Math.max(1, Math.round(w));
  t.height = Math.max(1, Math.round(h));
  const x = t.getContext("2d");
  x.drawImage(img, 0, 0, t.width, t.height);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = color;
  x.fillRect(0, 0, t.width, t.height);
  return t;
}
// banco di smog: rumore morbido chiaro, più denso al centro della fascia
// (si ripete senza giunture in orizzontale: si può far scorrere come una texture)
export function smogBand(W, h, seed, color, alpha) {
  const c = document.createElement("canvas");
  const sw = Math.ceil(W / 4), sh = Math.ceil(h / 4);
  c.width = sw;
  c.height = sh;
  const x = c.getContext("2d");
  const img = x.createImageData(sw, sh), d = img.data;
  const hsh = (i, j) => { let v = Math.imul(i * 374761393 + j * 668265263 + seed * 2246822519, 1274126177); v ^= v >>> 13; return ((v >>> 0) % 10000) / 10000; };
  const vn = (u, v, P) => { const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, a = fu * fu * (3 - 2 * fu), b = fv * fv * (3 - 2 * fv), i0 = ((i % P) + P) % P, i1 = (i0 + 1) % P;
    return (hsh(i0, j) * (1 - a) + hsh(i1, j) * a) * (1 - b) + (hsh(i0, j + 1) * (1 - a) + hsh(i1, j + 1) * a) * b; };
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
  for (let y = 0; y < sh; y++) for (let xx = 0; xx < sw; xx++) {
    let n = 0, amp = 0.55, f = 1;
    for (let k = 0; k < 4; k++) { n += amp * vn((xx / sw) * 5 * f, (y / sh) * 1.6 * f, 5 * f); amp *= 0.5; f *= 2; }
    const band = Math.sin(Math.PI * (y / sh)) ** 1.3;
    const i = (y * sw + xx) * 4;
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
    d[i + 3] = Math.round(Math.max(0, Math.min(1, (n - 0.28) * 1.8)) * band * alpha * 255);
  }
  x.putImageData(img, 0, 0);
  return c;
}
// cielo di smog con la luce che filtra (in comune tra home e crediti)
export function smogSky(x, W, H, { glowX = 0.68, glowY = 0.5 } = {}) {
  const sky = x.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, P.deep);
  sky.addColorStop(0.35, P.c80);
  sky.addColorStop(0.62, P.c40);
  sky.addColorStop(1, P.c60);
  x.fillStyle = sky;
  x.fillRect(0, 0, W, H);
  const gl = x.createRadialGradient(W * glowX, H * glowY, 10, W * glowX, H * glowY, W * 0.5);
  gl.addColorStop(0, "rgba(247,240,237,0.95)");
  gl.addColorStop(0.35, "rgba(247,240,237,0.35)");
  gl.addColorStop(1, "rgba(247,240,237,0)");
  x.fillStyle = gl;
  x.fillRect(0, 0, W, H);
}
// raggi di luce obliqui che scendono dall'alto
function lightRays(x, W, H, rays) {
  return; // niente fasci di luce (richiesta di Sere): resta solo l'alone morbido del cielo
  x.save();
  x.globalCompositeOperation = "lighter";
  for (const [cx, w, a] of rays) {
    x.save();
    x.translate(cx, -40);
    x.rotate(0.28);
    const gx = x.createLinearGradient(-w / 2, 0, w / 2, 0);
    gx.addColorStop(0, "rgba(247,240,237,0)");
    gx.addColorStop(0.5, `rgba(247,240,237,${a})`);
    gx.addColorStop(1, "rgba(247,240,237,0)");
    x.fillStyle = gx;
    x.fillRect(-w / 2, 0, w, H * 1.3);
    x.restore();
  }
  x.restore();
}

// foglia tonda tipo loto in controluce (come nella grafica biodom): lamina con l'incavo verso il
// gambo, bordo appena ondulato, gambo lungo che si assottiglia salendo da terra.
// rim = colore del filo di luce sul bordo alto (controluce), null per la sola sagoma
function lotusLeaf(x, { bx, by, cx, cy, r, tilt, color, seed = 1, rim = null }) {
  // gambo: forma piena che si stringe verso l'alto, con una curva morbida
  const w0 = Math.max(3, r * 0.07), w1 = Math.max(1.5, r * 0.03);
  const mx = bx + (cx - bx) * 0.15 + (seed % 2 ? 14 : -14), my = by - (by - cy) * 0.55;
  x.fillStyle = color;
  x.beginPath();
  x.moveTo(bx - w0, by);
  x.quadraticCurveTo(mx - (w0 + w1) / 2, my, cx - w1, cy);
  x.lineTo(cx + w1, cy);
  x.quadraticCurveTo(mx + (w0 + w1) / 2, my, bx + w0, by);
  x.closePath();
  x.fill();
  if (rim) {
    x.strokeStyle = rim;
    x.globalAlpha = 0.18;
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(bx + w0, by);
    x.quadraticCurveTo(mx + (w0 + w1) / 2, my, cx + w1, cy);
    x.stroke();
    x.globalAlpha = 1;
  }
  x.save();
  x.translate(cx, cy);
  x.rotate(tilt);
  // lamina: ellisse schiacciata (la vediamo di tre quarti), incavo verso il gambo,
  // bordo che si arriccia appena verso il basso ai lati
  const pts = [];
  const notch = 0.2, N = 140;
  for (let i = 0; i <= N; i++) {
    const a = notch + (i / N) * (Math.PI * 2 - notch * 2) + Math.PI / 2;
    const rr = r * (1 + 0.022 * Math.sin(i * 0.45 + seed) + 0.01 * Math.sin(i * 1.3 + seed * 2));
    const px = Math.cos(a) * rr;
    let py = Math.sin(a) * rr * 0.5;
    py -= Math.pow(Math.abs(Math.cos(a)), 3) * r * 0.1; // le punte laterali salgono: foglia a coppa vista un po' dall'alto
    pts.push([px, py]);
  }
  x.fillStyle = color;
  x.beginPath();
  x.moveTo(0, r * 0.06);
  pts.forEach(([px, py]) => x.lineTo(px, py));
  x.closePath();
  x.fill();
  if (rim) {
    // nervature appena più chiare che partono dal centro
    x.strokeStyle = rim;
    x.lineCap = "round";
    x.globalAlpha = 0.07;
    x.lineWidth = Math.max(1, r * 0.012);
    for (let k = 1; k < 9; k++) {
      const [px, py] = pts[Math.round((k / 9) * N)];
      x.beginPath();
      x.moveTo(0, r * 0.04);
      x.quadraticCurveTo(px * 0.5, py * 0.5 - r * 0.04, px * 0.92, py * 0.92);
      x.stroke();
    }
    // filo di luce sul bordo alto, più forte al centro
    x.lineWidth = Math.max(1.4, r * 0.016);
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [px, py] = pts[i];
      if (py > 0) continue; // solo il bordo verso la luce (in alto)
      x.globalAlpha = 0.55 * Math.max(0, -py / (r * 0.5));
      x.beginPath();
      x.moveTo(ax, ay);
      x.lineTo(px, py);
      x.stroke();
    }
    x.globalAlpha = 1;
  }
  x.restore();
}

// fiore di loto in boccio, in controluce: petali appuntiti a ventaglio su un gambo sottile
function lotusFlower(x, { bx, by, cx, cy, r, color, rim, glow }) {
  if (glow) {
    const g = x.createRadialGradient(cx, cy - r * 0.5, 0, cx, cy - r * 0.5, r * 2.6);
    g.addColorStop(0, glow);
    g.addColorStop(1, "rgba(247,240,237,0)");
    x.fillStyle = g;
    x.fillRect(cx - r * 3, cy - r * 3.5, r * 6, r * 6);
  }
  x.fillStyle = color;
  x.beginPath();
  x.moveTo(bx - 3, by);
  x.quadraticCurveTo(bx + (cx - bx) * 0.6 - 10, by - (by - cy) * 0.5, cx - 1.6, cy);
  x.lineTo(cx + 1.6, cy);
  x.quadraticCurveTo(bx + (cx - bx) * 0.6 - 6, by - (by - cy) * 0.5, bx + 3, by);
  x.closePath();
  x.fill();
  // petali: dal più esterno al centrale, ognuno una mandorla appuntita
  const petals = [[-1.05, 0.78], [1.05, 0.78], [-0.6, 0.95], [0.6, 0.95], [-0.22, 1.05], [0.22, 1.05], [0, 1.12]];
  for (const [ang, len] of petals) {
    x.save();
    x.translate(cx, cy);
    x.rotate(ang * 0.62);
    const L = r * len * 1.5, Wd = r * 0.42;
    x.beginPath();
    x.moveTo(0, 0);
    x.bezierCurveTo(-Wd, -L * 0.25, -Wd * 0.7, -L * 0.75, 0, -L);
    x.bezierCurveTo(Wd * 0.7, -L * 0.75, Wd, -L * 0.25, 0, 0);
    x.fillStyle = color;
    x.fill();
    if (rim) {
      x.strokeStyle = rim;
      x.globalAlpha = 0.45;
      x.lineWidth = 1.3;
      x.beginPath();
      x.moveTo(-Wd * 0.55, -L * 0.6);
      x.bezierCurveTo(-Wd * 0.6, -L * 0.8, -Wd * 0.2, -L * 0.95, 0, -L);
      x.stroke();
      x.globalAlpha = 1;
    }
    x.restore();
  }
}

// la home: nebbia chiara in alto, Milano (Duomo, Velasca, Pirellone, Unicredit) in tre piani che
// svaniscono nello smog, terreno nero in basso dove stanno le voci, foglie di loto in controluce
// home come un menu di Limbo: tutto scuro ai bordi, una luce lattiginosa dietro la nebbia a destra,
// Milano sfocata in lontananza, una collina nera che sale da destra con le foglie di loto.
// Titolo e voci stanno a sinistra, sul buio (li aggiunge MenuScene).
export function menuBackdrop() {
  const W = 1280, H = 800;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  x.fillStyle = P.shadow;
  x.fillRect(0, 0, W, H);
  // luce nella nebbia, spostata a destra
  const glow = (cx, cy, r, stops) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  };
  glow(820, 380, 760, [[0, P.c60], [0.35, P.charcoal], [0.7, P.deep], [1, "rgba(17,27,36,0)"]]);
  glow(860, 360, 420, [[0, "rgba(247,240,237,0.75)"], [0.5, "rgba(165,181,194,0.25)"], [1, "rgba(165,181,194,0)"]]);
  lightRays(x, W, H, [[760, 150, 0.07], [930, 90, 0.06], [1090, 180, 0.05]]);
  // Milano sfocata: due piani, il più lontano quasi sciolto nella luce
  const layer = (top, color, dx, sx, blur, alpha) => {
    const s = document.createElement("canvas");
    s.width = W;
    s.height = H;
    const sc = s.getContext("2d");
    sc.save();
    sc.translate(dx, 0);
    sc.scale(sx, 1);
    skyline(sc, W, H, top);
    sc.restore();
    const t = tinted(s, W, H, color);
    x.save();
    x.globalAlpha = alpha;
    x.filter = `blur(${blur}px)`;
    x.drawImage(t, 0, 0);
    x.restore();
  };
  layer(330, P.c40, 300, 1.0, 5, 0.55);
  x.drawImage(smogBand(W, 240, 3, P.mineral, 0.5), 0, 300, W, 240);
  layer(400, P.c80, 420, 0.95, 2.5, 0.8);
  x.drawImage(smogBand(W, 200, 7, P.c40, 0.4), 0, 420, W, 200);
  // collina nera che sale da destra (come il pendio del menu di riferimento)
  const bez = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  };
  const prof = [];
  for (const [a0, a1, a2, a3] of [[[0, 700], [300, 690], [560, 640], [760, 600]], [[760, 600], [940, 566], [1120, 520], [W, 500]]])
    for (let i = 0; i <= 60; i++) prof.push([bez(a0[0], a1[0], a2[0], a3[0], i / 60), bez(a0[1], a1[1], a2[1], a3[1], i / 60)]);
  const ridge = (gx) => {
    for (let i = 1; i < prof.length; i++) if (prof[i][0] >= gx) {
      const [x0, y0] = prof[i - 1], [x1, y1] = prof[i];
      return y0 + ((gx - x0) / Math.max(1e-6, x1 - x0)) * (y1 - y0);
    }
    return prof[prof.length - 1][1];
  };
  x.fillStyle = P.shadow;
  x.beginPath();
  x.moveTo(0, H);
  prof.forEach(([px, py]) => x.lineTo(px, py));
  x.lineTo(W, H);
  x.closePath();
  x.fill();
  // filo di luce sul crinale, si perde verso sinistra
  const rl = x.createLinearGradient(300, 0, W, 0);
  rl.addColorStop(0, "rgba(165,181,194,0)");
  rl.addColorStop(1, "rgba(165,181,194,0.35)");
  x.strokeStyle = rl;
  x.lineWidth = 1.5;
  x.beginPath();
  prof.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
  x.stroke();
  // erba: ciuffi di fili pieni e affusolati che piegano tutti col vento, più fitti verso destra
  let sd = 5;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  x.fillStyle = P.shadow;
  const blade = (gx, gy, h, lean, w) => {
    const tx = gx + lean * h, ty = gy - h;
    x.beginPath();
    x.moveTo(gx - w, gy + 3);
    x.quadraticCurveTo(gx - w * 0.6 + lean * h * 0.3, gy - h * 0.55, tx, ty);
    x.quadraticCurveTo(gx + w * 0.6 + lean * h * 0.3, gy - h * 0.5, gx + w, gy + 3);
    x.closePath();
    x.fill();
  };
  for (let gx = 360; gx < W; ) {
    const dens = (gx - 360) / (W - 360);
    const n = 3 + Math.floor(rnd() * 5);
    for (let k = 0; k < n; k++) {
      const px = gx + (rnd() - 0.5) * 10;
      const h = (5 + rnd() * 14) * (0.6 + dens * 0.8) * (k === 0 ? 1.3 : 1);
      blade(px, ridge(px), h, 0.18 + (rnd() - 0.5) * 0.5, 1.1 + rnd() * 0.9);
    }
    gx += 10 + rnd() * (34 - dens * 24);
  }
  // foglie di loto e un fiore in boccio, in controluce sulla collina
  lotusFlower(x, { bx: 1085, by: ridge(1085) + 4, cx: 1070, cy: 405, r: 36, color: P.shadow, rim: P.mineral, glow: "rgba(247,240,237,0.18)" });
  for (const l of [
    { bx: 1120, by: ridge(1120) + 4, cx: 1150, cy: 250, r: 130, tilt: 0.12, color: P.shadow, seed: 1, rim: P.mineral },
    { bx: 1010, by: ridge(1010) + 4, cx: 980, cy: 420, r: 78, tilt: -0.2, color: P.shadow, seed: 2, rim: P.mineral },
    { bx: 1220, by: ridge(1220) + 4, cx: 1240, cy: 430, r: 64, tilt: 0.25, color: P.shadow, seed: 3, rim: P.mineral },
  ]) lotusLeaf(x, l);
  // vignettatura: i bordi si chiudono nel buio, la colonna di sinistra resta scura per il testo
  const v = x.createRadialGradient(820, 380, 200, 820, 380, 980);
  v.addColorStop(0, "rgba(17,27,36,0)");
  v.addColorStop(1, "rgba(17,27,36,0.9)");
  x.fillStyle = v;
  x.fillRect(0, 0, W, H);
  const lg = x.createLinearGradient(0, 0, 720, 0);
  lg.addColorStop(0, "rgba(17,27,36,0.92)");
  lg.addColorStop(0.55, "rgba(17,27,36,0.6)");
  lg.addColorStop(1, "rgba(17,27,36,0)");
  x.fillStyle = lg;
  x.fillRect(0, 0, 720, H);
  c._noFilm = true;
  return c;
}

// scena di nebbia comune a home e crediti; leaves = foglie di loto (di default a destra)
function fogScene(x, W, H, { leaves: leafList, ground = 560, menu = false } = {}) {
  const sky = x.createLinearGradient(0, 0, 0, H);
  if (menu) {
    // home: in alto il buio blu, poi il charcoal blue, la luce bianca dietro la città all'orizzonte
    sky.addColorStop(0, P.shadow);
    sky.addColorStop(0.22, P.deep);
    sky.addColorStop(0.42, P.charcoal);
    sky.addColorStop(0.6, P.c60);
    sky.addColorStop(0.72, "#D9DDE0");
    sky.addColorStop(1, P.c40);
  } else {
    sky.addColorStop(0, P.c60);
    sky.addColorStop(0.3, P.c40);
    sky.addColorStop(0.55, "#D9DDE0");
    sky.addColorStop(1, P.c40);
  }
  x.fillStyle = sky;
  x.fillRect(0, 0, W, H);
  const gl = x.createRadialGradient(W * 0.62, H * 0.5, 10, W * 0.62, H * 0.5, W * 0.55);
  gl.addColorStop(0, "rgba(247,240,237,0.9)");
  gl.addColorStop(0.4, "rgba(247,240,237,0.35)");
  gl.addColorStop(1, "rgba(247,240,237,0)");
  x.fillStyle = gl;
  x.fillRect(0, 0, W, H);
  lightRays(x, W, H, [[700, 140, 0.12], [880, 80, 0.1], [1040, 170, 0.08]]);
  // tre piani di skyline: più sono lontani, più lo smog li schiarisce
  const layer = (top, color, dx, sx) => {
    const s = document.createElement("canvas");
    s.width = W;
    s.height = H;
    const sc = s.getContext("2d");
    sc.save();
    sc.translate(dx, 0);
    sc.scale(sx, 1);
    skyline(sc, W, H, top);
    sc.restore();
    x.drawImage(tinted(s, W, H, color), 0, 0);
  };
  layer(340, "#B9C4CE", -220, 1.3);
  x.drawImage(smogBand(W, 220, 3, P.mineral, 0.75), 0, 330, W, 220);
  layer(400, P.c60, 140, 1.12);
  x.drawImage(smogBand(W, 200, 7, P.mineral, 0.55), 0, 420, W, 200);
  layer(470, P.c80, -40, 1);
  x.drawImage(smogBand(W, 160, 11, P.c40, 0.5), 0, 480, W, 160);
  // foglie di loto in controluce a destra, di profondità diverse (le più lontane più chiare);
  // i gambi partono sotto il terreno
  const leaves = leafList ?? [
    { bx: 1080, by: 640, cx: 1100, cy: 330, r: 105, tilt: -0.25, color: P.c80, seed: 4 },
    { bx: 1150, by: 660, cx: 1185, cy: 170, r: 140, tilt: 0.3, color: P.shadow, seed: 1 },
    { bx: 1100, by: 680, cx: 1060, cy: 455, r: 80, tilt: -0.45, color: P.shadow, seed: 2 },
    { bx: 1230, by: 700, cx: 1255, cy: 470, r: 70, tilt: 0.45, color: P.shadow, seed: 3 },
  ];
  for (const l of leaves) lotusLeaf(x, l);
  // terreno nero: una collinetta morbida che chiude in basso
  x.fillStyle = P.shadow;
  x.beginPath();
  x.moveTo(0, H);
  x.lineTo(0, ground);
  x.bezierCurveTo(260, ground - 30, 520, ground - 12, 760, ground);
  x.bezierCurveTo(980, ground + 12, 1140, ground - 20, W, ground - 12);
  x.lineTo(W, H);
  x.closePath();
  x.fill();
  // erba rada sul bordo del terreno
  x.strokeStyle = P.shadow;
  x.lineWidth = 2;
  let sd = 5;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 160; i++) {
    const gx = rnd() * W, gy = ground - 5 + Math.sin(gx / 90) * 8, h = 6 + rnd() * 16;
    x.beginPath();
    x.moveTo(gx, gy + 4);
    x.quadraticCurveTo(gx + 2, gy - h * 0.5, gx + (rnd() - 0.5) * 8, gy - h);
    x.stroke();
  }
}

// crediti e team: la stessa nebbia della home, terreno nero più basso, foglie di loto ai due lati
export function creditsBackdrop() {
  // crediti nello stesso buio della home: luce nella nebbia, città sfocata, collina con i loti
  return menuBackdrop();
}

export function creditsBackdropLight() {
  const W = 1280, H = 800;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  fogScene(x, W, H, {
    ground: 700,
    leaves: [
      { bx: 60, by: 760, cx: 40, cy: 160, r: 120, tilt: -0.3, color: P.shadow, seed: 5 },
      { bx: 140, by: 760, cx: 170, cy: 420, r: 80, tilt: 0.35, color: P.c80, seed: 6 },
      { bx: 1180, by: 760, cx: 1230, cy: 200, r: 130, tilt: 0.3, color: P.shadow, seed: 1 },
      { bx: 1120, by: 760, cx: 1080, cy: 470, r: 75, tilt: -0.4, color: P.c80, seed: 2 },
    ],
  });
  c._noFilm = true;
  return c;
}
