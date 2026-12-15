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

// ---------------------------------------------------------------- foto di gruppo del team
// I sei del team a figura intera, in controluce come in Limbo: sagome scure con un filo di luce
// sul bordo, in piedi su una collina nella nebbia, la luce dietro di loro. Riconoscibili dalla
// forma (capelli lunghi, chignon, cappellino, barba, gonna, salopette), niente volti accesi.
const GROUP = [
  { x: 190, y: 706, s: 1.0, pose: 0.05 },
  { x: 285, y: 690, s: 1.04, pose: 0.12 },
  { x: 375, y: 710, s: 0.97, pose: 0.02 },
  { x: 465, y: 692, s: 0.95, pose: 0.08 },
  { x: 555, y: 708, s: 0.98, pose: 0.15 },
  { x: 645, y: 692, s: 0.96, pose: 0.04 }
];
export const TEAM_GROUP_HEADS = GROUP.map((p) => ({ x: p.x, y: p.y - 300 * p.s - 28 }));

function figure(X, look, x0, y0, s, tone, pose = 0) {
  const U = 300 * s;
  const px = (v) => x0 + v * U, py = (v) => y0 + v * U;
  X.fillStyle = tone;
  const path = (pts) => { X.beginPath(); pts.forEach(([a, b], i) => (i ? X.lineTo(px(a), py(b)) : X.moveTo(px(a), py(b)))); X.closePath(); X.fill(); };
  const ell = (cx, cy, rx, ry, rot = 0) => { X.beginPath(); X.ellipse(px(cx), py(cy), rx * U, ry * U, rot, 0, 7); X.fill(); };
  // gambe affusolate (coscia, ginocchio, caviglia) e scarpe basse
  const leg = (sd) => {
    const hx = sd * 0.04;
    X.beginPath();
    X.moveTo(px(hx - 0.042), py(-0.47));
    X.quadraticCurveTo(px(hx - 0.04), py(-0.26), px(hx - 0.022), py(-0.03));
    X.lineTo(px(hx + 0.016), py(-0.03));
    X.quadraticCurveTo(px(hx + 0.03), py(-0.26), px(hx + 0.04), py(-0.47));
    X.closePath();
    X.fill();
    ell(hx + sd * 0.006, -0.016, 0.036, 0.016);
  };
  leg(-1);
  leg(1);
  if (look.skirt) path([[-0.085, -0.48], [0.085, -0.48], [0.12, -0.27], [-0.12, -0.27]]);
  // busto: spalle tonde, vita più stretta
  const sw = look.jacket ? 0.112 : 0.1;
  X.beginPath();
  X.moveTo(px(-0.04), py(-0.835));
  X.quadraticCurveTo(px(-sw - 0.012), py(-0.83), px(-sw), py(-0.76));
  X.quadraticCurveTo(px(-sw + 0.02), py(-0.6), px(-0.088), py(-0.46));
  X.lineTo(px(0.088), py(-0.46));
  X.quadraticCurveTo(px(sw - 0.02), py(-0.6), px(sw), py(-0.76));
  X.quadraticCurveTo(px(sw + 0.012), py(-0.83), px(0.04), py(-0.835));
  X.closePath();
  X.fill();
  // braccia: spalla, gomito, polso; pose = quanto si allargano o si piegano
  for (const sd of [-1, 1]) {
    const a = 0.05 + (sd > 0 ? pose : pose * 0.5);
    const sx = sd * (sw - 0.012), sy = -0.79;
    const ex = sx + sd * (0.02 + a * 0.15), ey = -0.62;
    const wx = ex + sd * (a * 0.2) - sd * 0.006, wy = -0.46;
    X.lineCap = "round";
    X.strokeStyle = tone;
    X.lineWidth = 0.05 * U;
    X.beginPath(); X.moveTo(px(sx), py(sy)); X.lineTo(px(ex), py(ey)); X.stroke();
    X.lineWidth = 0.038 * U;
    X.beginPath(); X.moveTo(px(ex), py(ey)); X.lineTo(px(wx), py(wy)); X.stroke();
    ell(wx, wy + 0.018, 0.017, 0.026);
  }
  // collo e testa
  path([[-0.024, -0.87], [0.024, -0.87], [0.028, -0.82], [-0.028, -0.82]]);
  ell(0, -0.915, 0.06, 0.074);
  // capelli e segni di riconoscimento
  if (look.hair === "long") {
    X.beginPath();
    X.moveTo(px(-0.062), py(-0.94));
    X.quadraticCurveTo(px(-0.085), py(-0.8), px(-0.07), py(-0.72));
    X.lineTo(px(0.07), py(-0.72));
    X.quadraticCurveTo(px(0.085), py(-0.8), px(0.062), py(-0.94));
    X.closePath();
    X.fill();
  }
  ell(0, -0.945, 0.064, 0.048);
  if (look.hair === "manbun") ell(0, -1.0, 0.028, 0.026);
  if (look.beard) path([[-0.052, -0.91], [-0.04, -0.86], [0, -0.842], [0.04, -0.86], [0.052, -0.91]]);
  if (look.hat === "cap") { ell(0, -0.965, 0.066, 0.034); path([[0.02, -0.968], [0.115, -0.958], [0.108, -0.948], [0.02, -0.95]]); }
  if (look.frontLocks || look.earLocks) for (const sd of [-1, 1]) path([[sd * 0.048, -0.94], [sd * 0.07, -0.94], [sd * 0.066, -0.84], [sd * 0.052, -0.85]]);
  if (look.overalls) for (const sd of [-1, 1]) { X.strokeStyle = "rgba(84,122,151,0.35)"; X.lineWidth = 0.008 * U; X.beginPath(); X.moveTo(px(sd * 0.05), py(-0.8)); X.lineTo(px(sd * 0.045), py(-0.6)); X.stroke(); }
  if (look.stripes) { X.strokeStyle = "rgba(84,122,151,0.3)"; X.lineWidth = 0.008 * U; for (let k = 0; k < 6; k++) { X.beginPath(); X.moveTo(px(-0.09), py(-0.74 + k * 0.045)); X.lineTo(px(0.09), py(-0.74 + k * 0.045)); X.stroke(); } }
}

export function teamGroupArt() {
  const W = 1280, H = 800;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const X = c.getContext("2d");
  // cielo: buio in alto, una grande luce bassa dietro il gruppo
  const sky = X.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, LB.shadow);
  sky.addColorStop(0.5, LB.deep);
  sky.addColorStop(1, LB.charcoal);
  X.fillStyle = sky;
  X.fillRect(0, 0, W, H);
  const glow = (cx, cy, r, stops) => {
    const g = X.createRadialGradient(cx, cy, 0, cx, cy, r);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    X.fillStyle = g;
    X.fillRect(0, 0, W, H);
  };
  glow(420, 560, 620, [[0, "rgba(125,152,173,0.9)"], [0.5, "rgba(84,122,151,0.45)"], [1, "rgba(84,122,151,0)"]]);
  glow(420, 610, 330, [[0, "rgba(247,240,237,0.85)"], [0.45, "rgba(165,181,194,0.35)"], [1, "rgba(165,181,194,0)"]]);
  // fasci di luce dall'alto
  X.save();
  X.globalCompositeOperation = "lighter";
  for (const [x1, wd, a] of [[300, 90, 0.05], [470, 60, 0.06], [600, 120, 0.04]]) {
    const g = X.createLinearGradient(0, 0, 0, 640);
    g.addColorStop(0, `rgba(247,240,237,${a})`);
    g.addColorStop(1, "rgba(247,240,237,0)");
    X.fillStyle = g;
    X.beginPath();
    X.moveTo(x1 - 60, 0);
    X.lineTo(x1 - 60 + wd, 0);
    X.lineTo(x1 + 40 + wd * 1.6, 640);
    X.lineTo(x1 + 40, 640);
    X.closePath();
    X.fill();
  }
  X.restore();
  // lontano, nella nebbia: alberi spogli e un traliccio, sfocati
  X.save();
  X.filter = "blur(3px)";
  X.fillStyle = "rgba(43,93,130,0.55)";
  let sd = 31;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) {
    const tx = 40 + i * 140 + rnd() * 60, th = 70 + rnd() * 90, ty = 640;
    X.fillRect(tx, ty - th, 5, th);
    for (let k = 0; k < 4; k++) {
      X.beginPath();
      X.moveTo(tx + 2, ty - th * (0.4 + k * 0.15));
      X.lineTo(tx + 2 + (k % 2 ? 1 : -1) * (20 + rnd() * 20), ty - th * (0.6 + k * 0.15));
      X.lineWidth = 3;
      X.strokeStyle = "rgba(43,93,130,0.55)";
      X.stroke();
    }
  }
  X.restore();
  // collina dove sta il gruppo
  const ridge = (x) => 690 + 18 * Math.sin(x / 260) + (x > 820 ? (x - 820) * 0.05 : 0);
  X.fillStyle = LB.shadow;
  X.beginPath();
  X.moveTo(0, H);
  for (let x = 0; x <= W; x += 10) X.lineTo(x, ridge(x));
  X.lineTo(W, H);
  X.closePath();
  X.fill();
  X.strokeStyle = "rgba(165,181,194,0.35)";
  X.lineWidth = 1.2;
  X.beginPath();
  for (let x = 0; x <= W; x += 10) (x ? X.lineTo(x, ridge(x)) : X.moveTo(x, ridge(x)));
  X.stroke();
  // il gruppo: prima la sagoma in bianco sfocata (alone), poi un filo di luce, poi la sagoma scura
  const fig = document.createElement("canvas");
  fig.width = W;
  fig.height = H;
  const F = fig.getContext("2d");
  const order = [1, 3, 5, 0, 2, 4]; // la fila dietro prima
  const tones = ["#121c26", "#0f1821", "#131e28", "#0e171f", "#121b25", "#101921"];
  order.forEach((k) => {
    const p = GROUP[k];
    // filo di luce attorno alla singola figura: la stacca da quelle dietro
    F.save();
    F.shadowColor = "rgba(247,240,237,0.9)";
    F.shadowBlur = 5;
    figure(F, TEAM_LOOK[k], p.x, ridge(p.x) + (p.y - 700), p.s, tones[k], p.pose);
    F.restore();
    figure(F, TEAM_LOOK[k], p.x, ridge(p.x) + (p.y - 700), p.s, tones[k], p.pose);
  });
  const m = document.createElement("canvas");
  m.width = W;
  m.height = H;
  const M = m.getContext("2d");
  M.drawImage(fig, 0, 0);
  M.globalCompositeOperation = "source-in";
  M.fillStyle = LB.mineral;
  M.fillRect(0, 0, W, H);
  X.save();
  X.globalAlpha = 0.35;
  X.filter = "blur(14px)";
  X.drawImage(m, 0, 0);
  X.restore();
  X.drawImage(fig, 0, 0);
  // erba sul crinale, davanti ai piedi
  X.fillStyle = LB.shadow;
  for (let x = 0; x < W; x += 6 + rnd() * 10) {
    const h = 5 + rnd() * 12, gy = ridge(x) + 4, ln = 0.15 + (rnd() - 0.5) * 0.4;
    X.beginPath();
    X.moveTo(x - 1.5, gy + 3);
    X.quadraticCurveTo(x + ln * h * 0.3, gy - h * 0.5, x + ln * h, gy - h);
    X.quadraticCurveTo(x + 1 + ln * h * 0.3, gy - h * 0.5, x + 1.5, gy + 3);
    X.fill();
  }
  // la destra resta buia per il testo
  const lg = X.createLinearGradient(760, 0, W, 0);
  lg.addColorStop(0, "rgba(17,27,36,0)");
  lg.addColorStop(0.35, "rgba(17,27,36,0.75)");
  lg.addColorStop(1, "rgba(17,27,36,0.92)");
  X.fillStyle = lg;
  X.fillRect(760, 0, W - 760, H);
  const v = X.createRadialGradient(430, 560, 300, 430, 560, 1000);
  v.addColorStop(0, "rgba(17,27,36,0)");
  v.addColorStop(1, "rgba(17,27,36,0.8)");
  X.fillStyle = v;
  X.fillRect(0, 0, W, H);
  c._noFilm = true;
  return c;
}

// ---------------------------------------------------------------- il team in cerchio, visto dal basso
// Sei teste chine sulla camera, come in una foto di gruppo scattata da terra: al centro il cielo
// nella nebbia, chiaro, e le teste in controluce attorno, con un filo di luce sul bordo. I volti
// restano scuri, appena disegnati; capelli e accessori li rendono riconoscibili.
const RING = { cx: 380, cy: 400, r: 178, sky: 215 };
export const TEAM_RING_LABELS = [0, 1, 2, 3, 4, 5].map((k) => {
  const a = -Math.PI / 2 + (k * Math.PI) / 3 - Math.PI / 6;
  return { x: RING.cx + Math.cos(a) * 296, y: RING.cy + Math.sin(a) * 286, a };
});

function mixHex(a, b, t) {
  const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, "0")).join("");
}

function ringHead(X, look, k, part) {
  const a = -Math.PI / 2 + (k * Math.PI) / 3 - Math.PI / 6;
  const hx = RING.cx + Math.cos(a) * RING.r, hy = RING.cy + Math.sin(a) * RING.r;
  const hair = mixHex("#0b1219", "#2b4254", (look.hairTone ?? 0.3) * (look.balayage ? 1 : 0.7));
  const face = "#1b2936", line = "rgba(125,152,173,0.55)";
  X.save();
  X.translate(hx, hy);
  X.rotate(a + Math.PI / 2); // in locale: -y verso l'esterno (la nuca), +y verso il centro (il mento)
  const RX = 62, RY = 76;
  const head = () => { X.beginPath(); X.ellipse(0, 0, RX, RY, 0, 0, 7); };
  // prima passata: spalle e collo dietro, verso l'esterno (tutte prima delle teste)
  if (part === "body") {
    // spalle appena accennate, sfumate nel buio
    const sg = X.createRadialGradient(0, -100, 10, 0, -100, 120);
    sg.addColorStop(0, "rgba(13,21,29,1)");
    sg.addColorStop(1, "rgba(13,21,29,0)");
    X.fillStyle = sg;
    X.beginPath(); X.ellipse(0, -100, 130, 90, 0, 0, 7); X.fill();
    X.restore();
    return;
  }
  // capelli lunghi: ricadono ai lati del viso, verso la camera
  if (look.hair === "long") {
    // capelli che ricadono morbidi ai lati del viso, verso la camera
    X.fillStyle = hair;
    X.beginPath(); X.ellipse(0, -12, RX + 12, RY + 10, 0, 0, 7); X.fill();
    for (const sd of [-1, 1]) { X.beginPath(); X.ellipse(sd * (RX - 2), 34, 22, 62, sd * 0.12, 0, 7); X.fill(); }
  }
  if (look.hair === "manbun") { X.fillStyle = hair; X.beginPath(); X.arc(0, -RY - 14, 28, 0, 7); X.fill(); }
  // viso
  X.fillStyle = face;
  head();
  X.fill();
  // orecchie
  for (const s of [-1, 1]) { X.beginPath(); X.ellipse(s * (RX + 4), 4, 10, 16, 0, 0, 7); X.fill(); }
  // capelli sopra (la parte verso la nuca), con la riga o la frangia
  X.save();
  head();
  X.clip();
  X.fillStyle = hair;
  X.beginPath();
  X.ellipse(0, -RY * 0.55, RX * 1.15, RY * (look.hair === "manbun" ? 0.6 : 0.7), 0, 0, 7);
  X.fill();
  if (look.frontLocks || look.earLocks) for (const s of [-1, 1]) { X.beginPath(); X.ellipse(s * RX * 0.78, 10, 18, 52, s * -0.15, 0, 7); X.fill(); }
  if (look.beard) { X.beginPath(); X.ellipse(0, RY * 0.62, RX * 0.85, RY * 0.5, 0, 0, 7); X.fill(); }
  X.restore();
  if (look.hat === "cap") {
    X.fillStyle = "#0b1219";
    X.beginPath(); X.ellipse(0, -RY * 0.45, RX * 1.08, RY * 0.68, 0, Math.PI, 0); X.fill();
    X.beginPath(); X.ellipse(0, -RY * 0.42, RX * 1.25, 16, 0, 0, 7); X.fill();
  }
  // tratti del viso appena accennati, nel blu: niente luce negli occhi
  X.strokeStyle = line;
  X.lineWidth = 3;
  X.lineCap = "round";
  X.fillStyle = line;
  for (const s of [-1, 1]) { X.beginPath(); X.arc(s * 20, 10, 3.5, 0, 7); X.fill(); }
  for (const s of [-1, 1]) { X.beginPath(); X.moveTo(s * 12, -6); X.lineTo(s * 29, -9); X.stroke(); }
  X.beginPath(); X.moveTo(-2, 22); X.quadraticCurveTo(5, 30, -2, 33); X.stroke();
  if (!look.beard) { X.beginPath(); X.moveTo(-9, 47); X.quadraticCurveTo(0, 52, 9, 47); X.stroke(); }
  if (look.glasses) { X.lineWidth = 2.5; for (const s of [-1, 1]) { X.beginPath(); X.arc(s * 20, 10, 12.5, 0, 7); X.stroke(); } X.beginPath(); X.moveTo(-7.5, 8); X.lineTo(7.5, 8); X.stroke(); }
  if (look.earrings) for (const s of [-1, 1]) { X.beginPath(); X.arc(s * (RX + 4), 24, 4, 0, 7); X.fill(); }
  // filo di luce sul lato verso il centro (il cielo è lì)
  X.strokeStyle = "rgba(247,240,237,0.75)";
  X.lineWidth = 2.5;
  X.beginPath();
  X.ellipse(0, 0, RX + 1, RY + 1, 0, 0.25, Math.PI - 0.25);
  X.stroke();
  X.restore();
}

export function teamRingArt() {
  const W = 1280, H = 800;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const X = c.getContext("2d");
  X.fillStyle = LB.shadow;
  X.fillRect(0, 0, W, H);
  // il cielo al centro del cerchio: nebbia luminosa con un sole velato
  const g = X.createRadialGradient(RING.cx, RING.cy, 0, RING.cx, RING.cy, RING.sky + 70);
  g.addColorStop(0, "#F7F0ED");
  g.addColorStop(0.35, "#C9D2DA");
  g.addColorStop(0.62, LB.c60);
  g.addColorStop(0.85, "rgba(84,122,151,0.6)");
  g.addColorStop(1, "rgba(84,122,151,0)");
  X.fillStyle = g;
  X.beginPath();
  X.arc(RING.cx, RING.cy, RING.sky + 70, 0, 7);
  X.fill();
  // nuvole di smog che attraversano il cielo
  X.save();
  X.beginPath();
  X.arc(RING.cx, RING.cy, RING.sky + 40, 0, 7);
  X.clip();
  X.filter = "blur(10px)";
  X.fillStyle = "rgba(125,152,173,0.45)";
  for (const [dx, dy, rx, ry] of [[-120, -80, 140, 30], [60, -20, 170, 26], [-40, 70, 150, 24], [110, 110, 120, 22]]) { X.beginPath(); X.ellipse(RING.cx + dx, RING.cy + dy, rx, ry, -0.2, 0, 7); X.fill(); }
  X.restore();
  // alone fuori dal cerchio
  const h = X.createRadialGradient(RING.cx, RING.cy, RING.sky, RING.cx, RING.cy, RING.sky + 260);
  h.addColorStop(0, "rgba(84,122,151,0.5)");
  h.addColorStop(1, "rgba(84,122,151,0)");
  X.fillStyle = h;
  X.fillRect(0, 0, W, H);
  // le teste
  TEAM_LOOK.forEach((look, k) => ringHead(X, look, k, "head"));
  // vignettatura e la destra scura per il testo
  const v = X.createRadialGradient(RING.cx, RING.cy, 260, RING.cx, RING.cy, 900);
  v.addColorStop(0, "rgba(17,27,36,0)");
  v.addColorStop(1, "rgba(17,27,36,0.85)");
  X.fillStyle = v;
  X.fillRect(0, 0, W, H);
  c._noFilm = true;
  return c;
}
