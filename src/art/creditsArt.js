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

// fondo comune: cielo chiaro con un accenno di città e il pavimento
function backdrop(X, w, h, floor = true) {
  const g = X.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#C3CDDA");
  g.addColorStop(1, "#E6E9EE");
  X.fillStyle = g;
  X.fillRect(0, 0, w, h);
  X.fillStyle = "rgba(122,142,169,0.35)";
  [[0.04, 0.42, 0.14], [0.2, 0.3, 0.1], [0.33, 0.5, 0.16], [0.6, 0.36, 0.12], [0.76, 0.46, 0.18]].forEach(([x, top, bw]) => X.fillRect(x * w, top * h, bw * w, h));
  if (floor) {
    X.fillStyle = "#CDD2D0";
    X.fillRect(0, h * 0.84, w, h * 0.16);
    X.fillStyle = "rgba(36,52,75,0.14)";
    X.beginPath();
    X.ellipse(w / 2, h * 0.86, w * 0.3, 14, 0, 0, 7);
    X.fill();
  }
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
  addHiRes(scene, key, c, S);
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

export function teamBust(scene, i, w = 176, h = 186) {
  const key = `cr_team_${i}_${w}_${h}`;
  if (scene.textures.exists(key)) return key;
  const o = { ...TEAM_LOOK[i], ...CREW[i] };
  const [c, X] = canvas(w, h);
  const cx = w / 2, hy = h * 0.44;
  const LW = 2.6;
  // forma piena con il contorno a china
  const sh = (fill, draw, lw = LW) => { X.beginPath(); draw(); if (fill) { X.fillStyle = fill; X.fill(); } if (lw) { X.strokeStyle = INK; X.lineWidth = lw; X.stroke(); } };
  // fondo: colore del brand e skyline in silhouette
  X.fillStyle = o.bg;
  X.fillRect(0, 0, w, h);
  X.fillStyle = o.sky;
  [[0.02, 0.5, 0.13], [0.16, 0.36, 0.09], [0.27, 0.56, 0.15], [0.62, 0.42, 0.1], [0.74, 0.3, 0.07], [0.82, 0.52, 0.18]].forEach(([x, t, bw]) => X.fillRect(x * w, t * h, bw * w, h));
  X.fillRect(0.76 * w, 0.18 * h, 2, 0.12 * h);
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
  // guance
  X.fillStyle = "rgba(255,107,90,0.35)"; X.beginPath(); X.ellipse(cx - 18, hy + 14, 5, 3, 0, 0, 7); X.ellipse(cx + 18, hy + 14, 5, 3, 0, 0, 7); X.fill();
  // grana da stampa, nei colori veri della presentazione (niente secondo passaggio di palette)
  const g = c.getContext("2d", { willReadFrequently: true }), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  let sd = 4242 + i;
  for (let k = 0; k < d.length; k += 4) { sd = (sd * 16807) % 2147483647; const n = (sd / 2147483647 - 0.5) * 22; d[k] += n; d[k + 1] += n; d[k + 2] += n; }
  g.putImageData(im, 0, 0);
  c._noFilm = true;
  addHiRes(scene, key, c, S);
  return key;
}
