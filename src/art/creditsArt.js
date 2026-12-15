// illustrazioni vettoriali dei crediti: i prodotti del BIONOMAD SYSTEM e i ritratti del team,
// nello stesso stile piatto del gioco (cielo blu-grigio chiaro, forme pulite, niente pixel)
import { addHiRes } from "./hires.js";
import { TEAM_LOOK } from "./people.js";
import { hub } from "./places.js";

const S = 2;
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w * S;
  c.height = h * S;
  const X = c.getContext("2d");
  X.scale(S, S);
  X.lineCap = "round";
  X.lineJoin = "round";
  return [c, X];
}

// fondo comune: il soggetto si disegna su trasparente, il fondo in controluce lo mette limboize()
function backdrop() {}

// stile Limbo: il soggetto diventa una sagoma scura (i dettagli restano come lievi variazioni di
// tono), un alone di luce lo stacca dal fondo, dietro nebbia luminosa e una città sfocata.
// fig: canvas a scala S con il soggetto su trasparente. Ritorna un nuovo canvas della stessa misura.
const LB = { shadow: "#111B24", deep: "#1C2B39", charcoal: "#2B5D82", c80: "#547A97", c60: "#7D98AD", c40: "#A5B5C2", mineral: "#F7F0ED" };
function limboize(fig, w, h, { seed = 1, gx = 0.5, gy = 0.55, floor = 0.86, litPlants = false } = {}) {
  const W = fig.width, H = fig.height;
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const X = out.getContext("2d");
  // nebbia: buio in alto e ai lati, luce lattiginosa dietro al soggetto
  const sky = X.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, LB.deep);
  sky.addColorStop(0.55, LB.c80);
  sky.addColorStop(1, LB.c60);
  X.fillStyle = sky;
  X.fillRect(0, 0, W, H);
  const gl = X.createRadialGradient(W * gx, H * gy, 0, W * gx, H * gy, Math.max(W, H) * 0.62);
  gl.addColorStop(0, "rgba(247,240,237,0.95)");
  gl.addColorStop(0.35, "rgba(165,181,194,0.55)");
  gl.addColorStop(1, "rgba(165,181,194,0)");
  X.fillStyle = gl;
  X.fillRect(0, 0, W, H);
  // città sfocata nella nebbia
  let sd = 977 * seed;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  X.save();
  X.filter = `blur(${Math.round(W / 90)}px)`;
  X.fillStyle = "rgba(84,122,151,0.45)";
  for (let x = -0.05; x < 1.05; ) {
    const bw = 0.06 + rnd() * 0.1, top = 0.3 + rnd() * 0.3;
    X.fillRect(x * W, top * H, bw * W, H);
    if (rnd() < 0.3) X.fillRect((x + bw * 0.45) * W, (top - 0.08) * H, W * 0.008, 0.08 * H);
    x += bw + rnd() * 0.04;
  }
  X.restore();
  // terreno scuro
  X.fillStyle = LB.shadow;
  X.fillRect(0, floor * H, W, H);
  X.fillStyle = "rgba(165,181,194,0.35)";
  X.fillRect(0, floor * H, W, Math.max(1, H * 0.004));
  // sagoma: luminanza del disegno schiacciata nei blu più scuri
  const t = document.createElement("canvas");
  t.width = W;
  t.height = H;
  const T = t.getContext("2d", { willReadFrequently: true });
  T.drawImage(fig, 0, 0);
  const im = T.getImageData(0, 0, W, H), d = im.data;
  const lo = [11, 18, 25], hi = [40, 58, 74];
  // le piante (pixel verdi del disegno) restano accese: sono la luce dentro il prodotto
  const lit = document.createElement("canvas");
  lit.width = W;
  lit.height = H;
  const LC = lit.getContext("2d");
  const li = LC.createImageData(W, H), ld = li.data;
  let anyLit = false;
  for (let k = 0; k < d.length; k += 4) {
    if (!d[k + 3]) continue;
    if (litPlants && d[k + 1] > d[k] + 12 && d[k + 1] > d[k + 2] - 4) {
      const l = (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]) / 255;
      const q = 0.55 + 0.45 * l;
      d[k] = 165 + (247 - 165) * q; d[k + 1] = 181 + (240 - 181) * q; d[k + 2] = 194 + (237 - 194) * q;
      ld[k] = 247; ld[k + 1] = 240; ld[k + 2] = 237; ld[k + 3] = 255;
      anyLit = true;
      continue;
    }
    const l = (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]) / 255;
    const q = Math.pow(l, 1.4);
    d[k] = lo[0] + (hi[0] - lo[0]) * q;
    d[k + 1] = lo[1] + (hi[1] - lo[1]) * q;
    d[k + 2] = lo[2] + (hi[2] - lo[2]) * q;
  }
  T.putImageData(im, 0, 0);
  // alone di controluce: la sagoma in bianco, sfocata, sotto quella scura
  const m = document.createElement("canvas");
  m.width = W;
  m.height = H;
  const M = m.getContext("2d");
  M.drawImage(fig, 0, 0);
  M.globalCompositeOperation = "source-in";
  M.fillStyle = LB.mineral;
  M.fillRect(0, 0, W, H);
  X.save();
  X.globalAlpha = 0.55;
  X.filter = `blur(${Math.max(2, Math.round(W / 70))}px)`;
  X.drawImage(m, 0, 0);
  X.restore();
  X.save();
  X.globalAlpha = 0.8;
  X.drawImage(m, -Math.max(1, W / 300), -Math.max(1, W / 300));
  X.restore();
  X.drawImage(t, 0, 0);
  if (anyLit) {
    // alone della luce delle piante, dentro e attorno al vetro
    LC.putImageData(li, 0, 0);
    X.save();
    X.globalCompositeOperation = "lighter";
    X.globalAlpha = 0.5;
    X.filter = `blur(${Math.max(4, Math.round(W / 40))}px)`;
    X.drawImage(lit, 0, 0);
    X.globalAlpha = 0.35;
    X.filter = `blur(${Math.max(10, Math.round(W / 14))}px)`;
    X.drawImage(lit, 0, 0);
    X.restore();
  }
  // vignettatura
  const v = X.createRadialGradient(W * gx, H * gy, Math.min(W, H) * 0.2, W * gx, H * gy, Math.max(W, H) * 0.85);
  v.addColorStop(0, "rgba(17,27,36,0)");
  v.addColorStop(1, "rgba(17,27,36,0.75)");
  X.fillStyle = v;
  X.fillRect(0, 0, W, H);
  out._noFilm = true;
  return out;
}

function agave(X, cx, base, h, n, spread, cols = ["#5F8F62", "#76A574", "#4E7C55"]) {
  for (let i = 0; i < n; i++) {
    const lean = (i - (n - 1) / 2) * spread;
    const hh = h * (0.65 + ((i * 37) % 10) / 28);
    X.fillStyle = cols[i % cols.length];
    X.beginPath();
    X.moveTo(cx - 6 + i * 1.4 - n * 0.7, base);
    X.quadraticCurveTo(cx + lean * 0.3, base - hh * 0.6, cx + lean, base - hh);
    X.quadraticCurveTo(cx + lean * 0.3 + 7, base - hh * 0.6, cx + 6 + i * 1.4 - n * 0.7, base);
    X.fill();
  }
}

// ---------------------------------------------------------------- prodotti
export function productArt(scene, kind, w, h) {
  const key = `cr_prod_${kind}_${w}_${h}`;
  if (scene.textures.exists(key)) return key;
  const [c, X] = canvas(w, h);
  backdrop(X, w, h);
  const cx = w / 2;
  const base = h * 0.86;
  if (kind === "backpack") {
    // zaino BIONOMAD: guscio bianco, cupola di vetro con le agavi, spallacci, tubo e maschera
    const pw = 150;
    const ph = 230;
    const top = base - ph;
    X.fillStyle = "#2E4350";
    [-1, 1].forEach((d) => {
      X.beginPath();
      X.moveTo(cx + d * 60, top + 50);
      X.quadraticCurveTo(cx + d * 100, top + 140, cx + d * 86, base);
      X.lineTo(cx + d * 70, base);
      X.quadraticCurveTo(cx + d * 82, top + 140, cx + d * 48, top + 50);
      X.fill();
    });
    X.fillStyle = "#ECEAE4";
    X.beginPath();
    X.moveTo(cx - pw / 2, top + 70);
    X.quadraticCurveTo(cx - pw / 2, top, cx, top);
    X.quadraticCurveTo(cx + pw / 2, top, cx + pw / 2, top + 70);
    X.lineTo(cx + pw / 2, base - 10);
    X.quadraticCurveTo(cx + pw / 2, base, cx + pw / 2 - 10, base);
    X.lineTo(cx - pw / 2 + 10, base);
    X.quadraticCurveTo(cx - pw / 2, base, cx - pw / 2, base - 10);
    X.closePath();
    X.fill();
    X.fillStyle = "#D8D5CD";
    X.fillRect(cx + pw / 2 - 18, top + 40, 18, ph - 50);
    // vetro
    X.fillStyle = "#C6D6EA";
    X.beginPath();
    X.moveTo(cx - 52, top + 150);
    X.lineTo(cx - 52, top + 60);
    X.quadraticCurveTo(cx - 52, top + 18, cx, top + 18);
    X.quadraticCurveTo(cx + 52, top + 18, cx + 52, top + 60);
    X.lineTo(cx + 52, top + 150);
    X.closePath();
    X.fill();
    X.save();
    X.clip();
    agave(X, cx, top + 150, 110, 11, 8);
    X.fillStyle = "#8C7A68";
    X.fillRect(cx - 52, top + 140, 104, 12);
    X.restore();
    X.fillStyle = "rgba(255,255,255,0.5)";
    X.fillRect(cx - 42, top + 50, 5, 70);
    // display e tasti
    X.fillStyle = "#2E4350";
    X.beginPath();
    X.roundRect(cx - 52, top + 166, 62, 30, 6);
    X.fill();
    X.fillStyle = "#8FD0A6";
    X.fillRect(cx - 44, top + 186, 30, 3);
    [["#7D909F", 26], ["#3F8FE0", 46]].forEach(([col, dx]) => {
      X.fillStyle = "#F7F6F2";
      X.beginPath();
      X.arc(cx + dx, top + 181, 9, 0, 7);
      X.fill();
      X.fillStyle = col;
      X.beginPath();
      X.arc(cx + dx, top + 181, 4, 0, 7);
      X.fill();
    });
    // tubo verso la maschera
    X.strokeStyle = "#B3BCB7";
    X.lineWidth = 7;
    X.beginPath();
    X.moveTo(cx, top);
    X.bezierCurveTo(cx + 10, top - 50, cx + 120, top - 40, cx + 120, top + 30);
    X.stroke();
    X.fillStyle = "#D6DAE0";
    X.beginPath();
    X.ellipse(cx + 120, top + 50, 24, 28, 0, 0, 7);
    X.fill();
    X.fillStyle = "#8D99AA";
    X.beginPath();
    X.arc(cx + 120, top + 54, 9, 0, 7);
    X.fill();
  } else if (kind === "active") {
    // ACTIVE PACK: modulo sganciabile con le micro-alghe che fanno bolle
    const mw = 170;
    const mh = 130;
    const y0 = base - mh - 30;
    X.fillStyle = "#ECEAE4";
    X.beginPath();
    X.roundRect(cx - mw / 2, y0, mw, mh, 26);
    X.fill();
    X.fillStyle = "#D8D5CD";
    X.beginPath();
    X.roundRect(cx + mw / 2 - 24, y0 + 10, 18, mh - 20, 8);
    X.fill();
    X.fillStyle = "#7FB07E";
    X.beginPath();
    X.roundRect(cx - mw / 2 + 18, y0 + 18, mw - 56, mh - 36, 14);
    X.fill();
    X.fillStyle = "#5E9563";
    X.fillRect(cx - mw / 2 + 18, y0 + mh - 50, mw - 56, 32);
    X.fillStyle = "rgba(255,255,255,0.75)";
    [[20, 30, 5], [44, 50, 3.5], [70, 26, 4], [90, 60, 6], [36, 72, 3], [64, 80, 4.5], [100, 36, 3]].forEach(([dx, dy, r]) => {
      X.beginPath();
      X.arc(cx - mw / 2 + 18 + dx, y0 + 18 + dy, r, 0, 7);
      X.fill();
    });
    // aggancio rapido
    X.fillStyle = "#2E4350";
    X.beginPath();
    X.roundRect(cx - 30, y0 + mh - 4, 60, 22, 6);
    X.fill();
    X.fillStyle = "#7D909F";
    X.fillRect(cx - 18, y0 + mh + 4, 36, 5);
  } else if (kind === "hub") {
    // HOME HUB: la stessa teca con il bonsai che si vede nel gioco, più grande
    hub({ X }, cx, base, Math.min(1.25, (h * 0.78) / 218));
  }
  addHiRes(scene, key, limboize(c, w, h, { seed: kind.length, gy: 0.5, litPlants: true }), S);
  return key;
}

// ---------------------------------------------------------------- ritratti del team
// Stile del gioco: forme piene a tratto di china, colori della presentazione, grana da stampa.
// Ogni scheda ha il fondo di un colore del brand con lo skyline in silhouette.
const INK = "#16080F";
const BR = { teal: "#003F3A", night: "#16080F", cream: "#EEEBDF", lime: "#E9EA9F", coral: "#FF6B5A", mint: "#D7EAC6", slate: "#7B969A", sage: "#5D9478" };
const SKIN = "#F7C6B6", SKIN_D = "#EE9F8A";
const BLOND = "#EBDB96", BROWN = "#5A3626", DARK = "#2A1A14";
// aspetto di ogni persona del team (stesso ordine di TEAM_NAMES)
const CREW = [
  { bg: BR.teal, sky: BR.sage, hair: BLOND, top: BR.slate, earrings: true },                                // Claudia
  { bg: BR.lime, sky: BR.mint, hair: DARK, top: BR.teal },                                                   // Federico
  { bg: BR.coral, sky: "#E2503F", hair: BROWN, top: BR.sage, cap: BR.teal, tuft: BR.coral },                // Anouk
  { bg: BR.cream, sky: BR.mint, hair: BROWN, top: BR.lime },                                                 // Serena
  { bg: BR.teal, sky: BR.sage, hair: BLOND, tips: "#E0559C", top: BR.teal, stripes: BR.cream },             // Francesca: bionda con le punte fucsia
  { bg: BR.lime, sky: BR.mint, hair: DARK, top: BR.cream, overalls: BR.teal }                                // Marta
];

export function teamBust(scene, i, w = 176, h = 186, { arch = false } = {}) {
  const key = `cr_team_${i}_${w}_${h}${arch ? "_arch" : ""}`;
  if (scene.textures.exists(key)) return key;
  const o = { ...TEAM_LOOK[i], ...CREW[i] };
  const [c, X] = canvas(w, h);
  const cx = w / 2, hy = h * 0.44;
  const LW = 2.6;
  // forma piena con il contorno a china
  const sh = (fill, draw, lw = LW) => { X.beginPath(); draw(); if (fill) { X.fillStyle = fill; X.fill(); } if (lw) { X.strokeStyle = INK; X.lineWidth = lw; X.stroke(); } };
  // fondo: colore del brand e skyline in silhouette
  // capelli lunghi dietro
  if (o.hair_ !== false && TEAM_LOOK[i].hair === "long") {
    sh(o.hair, () => { X.moveTo(cx - 40, hy - 10); X.quadraticCurveTo(cx - 48, hy + 60, cx - 36, hy + 80); X.lineTo(cx + 36, hy + 80); X.quadraticCurveTo(cx + 48, hy + 60, cx + 40, hy - 10); X.closePath(); });
    if (o.tips) {
      X.save(); X.beginPath(); X.moveTo(cx - 40, hy - 10); X.quadraticCurveTo(cx - 48, hy + 60, cx - 36, hy + 80); X.lineTo(cx + 36, hy + 80); X.quadraticCurveTo(cx + 48, hy + 60, cx + 40, hy - 10); X.closePath(); X.clip();
      X.fillStyle = o.tips; X.beginPath(); X.moveTo(0, hy + 52); for (let x = 0; x <= w; x += 8) X.lineTo(x, hy + 48 + ((x / 8) % 2) * 8); X.lineTo(w, h); X.lineTo(0, h); X.fill();
      X.restore();
      sh(null, () => { X.moveTo(cx - 40, hy - 10); X.quadraticCurveTo(cx - 48, hy + 60, cx - 36, hy + 80); X.lineTo(cx + 36, hy + 80); X.quadraticCurveTo(cx + 48, hy + 60, cx + 40, hy - 10); });
    }
  }
  // busto
  const bust = () => { X.moveTo(cx - 72, h + 4); X.quadraticCurveTo(cx - 68, hy + 62, cx - 20, hy + 56); X.lineTo(cx + 20, hy + 56); X.quadraticCurveTo(cx + 68, hy + 62, cx + 72, h + 4); X.closePath(); };
  sh(o.top, bust);
  if (o.stripes) { X.save(); X.beginPath(); bust(); X.clip(); X.fillStyle = o.stripes; for (let y = hy + 68; y < h; y += 14) X.fillRect(0, y, w, 6); X.restore(); sh(null, bust); }
  if (o.overalls) { sh(o.overalls, () => X.rect(cx - 28, hy + 76, 56, h)); sh(o.overalls, () => X.rect(cx - 34, hy + 58, 9, 30)); sh(o.overalls, () => X.rect(cx + 25, hy + 58, 9, 30)); sh(BR.lime, () => X.arc(cx, hy + 94, 4, 0, 7), 1.6); }
  // collo e colletto
  sh(SKIN_D, () => X.rect(cx - 9, hy + 28, 18, 30));
  sh(BR.cream, () => X.ellipse(cx, hy + 58, 26, 7, 0, 0, 7), 2);
  // testa e orecchie
  sh(SKIN, () => X.ellipse(cx - 30, hy + 4, 6, 9, 0, 0, 7));
  sh(SKIN, () => X.ellipse(cx + 30, hy + 4, 6, 9, 0, 0, 7));
  sh(SKIN, () => X.ellipse(cx, hy, 30, 36, 0, 0, 7));
  if (o.earrings) { sh(BR.coral, () => X.arc(cx - 31, hy + 16, 3.4, 0, 7), 1.6); sh(BR.coral, () => X.arc(cx + 31, hy + 16, 3.4, 0, 7), 1.6); }
  if (TEAM_LOOK[i].beard) sh(o.hair, () => { X.moveTo(cx - 29, hy + 2); X.quadraticCurveTo(cx - 27, hy + 42, cx, hy + 42); X.quadraticCurveTo(cx + 27, hy + 42, cx + 29, hy + 2); X.quadraticCurveTo(cx + 14, hy + 16, cx, hy + 16); X.quadraticCurveTo(cx - 14, hy + 16, cx - 29, hy + 2); X.closePath(); });
  // capelli sopra
  sh(o.hair, () => { X.moveTo(cx - 32, hy + 2); X.quadraticCurveTo(cx - 37, hy - 43, cx, hy - 41); X.quadraticCurveTo(cx + 37, hy - 43, cx + 32, hy + 2); X.quadraticCurveTo(cx + 18, hy - 22, cx - 4, hy - 21); X.quadraticCurveTo(cx - 22, hy - 19, cx - 32, hy + 2); X.closePath(); });
  if (TEAM_LOOK[i].hair === "manbun") sh(o.hair, () => X.arc(cx, hy - 46, 12, 0, 7));
  if (TEAM_LOOK[i].frontLocks || TEAM_LOOK[i].earLocks) for (const s2 of [-1, 1]) sh(o.hair, () => { X.moveTo(cx + s2 * 30, hy - 6); X.quadraticCurveTo(cx + s2 * 37, hy + 20, cx + s2 * 28, hy + 34); X.lineTo(cx + s2 * 24, hy + 4); X.closePath(); }, 2);
  if (o.cap) {
    sh(o.cap, () => { X.moveTo(cx - 34, hy - 12); X.quadraticCurveTo(cx - 34, hy - 50, cx, hy - 50); X.quadraticCurveTo(cx + 34, hy - 50, cx + 34, hy - 12); X.closePath(); });
    sh(o.cap, () => X.rect(cx - 40, hy - 17, 80, 7));
    if (o.tuft) sh(o.tuft, () => { X.moveTo(cx - 30, hy - 10); X.quadraticCurveTo(cx - 14, hy - 15, cx - 4, hy - 6); X.quadraticCurveTo(cx - 18, hy - 4, cx - 24, hy + 4); X.closePath(); }, 2);
  }
  // viso
  X.fillStyle = INK;
  X.beginPath(); X.ellipse(cx - 11, hy + 2, 3, 3.8, 0, 0, 7); X.ellipse(cx + 11, hy + 2, 3, 3.8, 0, 0, 7); X.fill();
  X.strokeStyle = o.hair === BLOND ? "#B99A55" : o.hair; X.lineWidth = 3;
  X.beginPath(); X.moveTo(cx - 17, hy - 8); X.lineTo(cx - 6, hy - 10); X.moveTo(cx + 6, hy - 10); X.lineTo(cx + 17, hy - 8); X.stroke();
  X.strokeStyle = SKIN_D; X.lineWidth = 2.2;
  X.beginPath(); X.moveTo(cx, hy + 4); X.quadraticCurveTo(cx + 5, hy + 12, cx - 1, hy + 13); X.stroke();
  if (TEAM_LOOK[i].beard) sh(BR.coral, () => { X.moveTo(cx - 8, hy + 22); X.quadraticCurveTo(cx, hy + 19, cx + 8, hy + 22); X.quadraticCurveTo(cx, hy + 29, cx - 8, hy + 22); X.closePath(); }, 1.6);
  else { X.strokeStyle = INK; X.lineWidth = 2.4; X.beginPath(); X.moveTo(cx - 7, hy + 21); X.quadraticCurveTo(cx, hy + 26, cx + 7, hy + 21); X.stroke(); }
  if (TEAM_LOOK[i].glasses) { X.strokeStyle = INK; X.lineWidth = 2.6; X.beginPath(); X.arc(cx - 11, hy + 2, 9, 0, 7); X.moveTo(cx + 20, hy + 2); X.arc(cx + 11, hy + 2, 9, 0, 7); X.moveTo(cx - 2, hy + 1); X.lineTo(cx + 2, hy + 1); X.stroke(); }
  // sagoma in controluce: niente occhi accesi, solo gli occhiali come un filo di luce appena visibile
  const out = limboize(c, w, h, { seed: i + 3, gx: 0.5, gy: 0.42, floor: 1.1 });
  const O = out.getContext("2d");
  O.scale(S, S);
  if (TEAM_LOOK[i].glasses) {
    O.strokeStyle = "rgba(165,181,194,0.22)";
    O.lineWidth = 1.4;
    O.beginPath();
    O.arc(cx - 11, hy + 2, 9, 0, 7);
    O.moveTo(cx + 20, hy + 2);
    O.arc(cx + 11, hy + 2, 9, 0, 7);
    O.moveTo(cx - 2, hy + 1);
    O.lineTo(cx + 2, hy + 1);
    O.stroke();
  }
  if (arch) {
    // ritaglio ad arco (finestra di luce) direttamente nella texture, con il filo chiaro sul bordo
    const r = w / 2;
    const path = () => { O.beginPath(); O.moveTo(0, h); O.lineTo(0, r); O.arc(r, r, r, Math.PI, 0); O.lineTo(w, h); O.closePath(); };
    O.globalCompositeOperation = "destination-in";
    O.fillStyle = "#000";
    path();
    O.fill();
    O.globalCompositeOperation = "source-over";
    O.strokeStyle = "rgba(247,240,237,0.4)";
    O.lineWidth = 1.5;
    O.beginPath(); O.moveTo(0.75, h); O.lineTo(0.75, r); O.arc(r, r, r - 0.75, Math.PI, 0); O.lineTo(w - 0.75, h); O.stroke();
  }
  addHiRes(scene, key, out, S);
  return key;
}
