import { addHiRes } from "../art/hires.js";
import { smogSky, smogBand, menuBackdrop as homeArt } from "../art/menuArt.js";
import Phaser from "../phaser.js";
import { PlantSensors } from "../input/PlantSensors.js";
import { Sfx, setAmbient } from "../systems/Sfx.js";
import { ORIGINS } from "../config/origins.js";
import { startRun } from "../systems/RunManager.js";
import { OPERATORS, operatorKey } from "../art/people.js";
import { buildSkyline } from "../world/skyline.js";
import { ensureMenuBg } from "./MenuScene.js";
import { plantNav } from "../input/plantNav.js";
import { brackets, button, C, fadeIn, goTo, HEX, softPanel, txt, VIEW } from "../ui/hud.js";
import { paperBox } from "../ui/hud25.js";
import { drawBiodomLogo } from "../art/logoPath.js";
import { getStreet3D, street3DReady, currentStreet3D } from "../world/street3d.js";

// scelta in due passi, impaginata come il fascicolo BIONOMAD SYSTEM:
// prima la città, poi l'operatore
const CITY_ORDER = ["reykjavik", "milano", "delhi"];
const NAME = { reykjavik: "REYKJAVÍK", milano: "MILANO", delhi: "NEW DELHI" };
const CODE = { reykjavik: "CT-01", milano: "CT-02", delhi: "CT-03" };
const LEVEL = { reykjavik: 1, milano: 2, delhi: 3 };
const AIR = { reykjavik: "BASSO", milano: "MEDIO", delhi: "ALTO" };
const DIFF = { reykjavik: "FACILE", milano: "MEDIA", delhi: "DIFFICILE" };
const NICE = { reykjavik: "Reykjavík", milano: "Milano", delhi: "New Delhi" };
const NOTE = { reykjavik: "ARIA PULITA · CONSIGLIATA PER INIZIARE", milano: "ZONA ROSSA · ALLERTA LIV. 3", delhi: "EMERGENZA SANITARIA" };
const DOT = { reykjavik: 0x88a4a7, milano: 0x4d7b6f, delhi: 0xf0a245 };
// foto della città in due toni della palette biodom: più smog, più la luce si spegne
// (Reykjavík quasi bianca, Milano grigio-azzurra, Delhi cupa)
const DUO = { reykjavik: ["#1C2B39", "#F7F0ED"], milano: ["#1C2B39", "#A5B5C2"], delhi: ["#111B24", "#7D98AD"] };
function duoCard(scene, id, w, h) {
  const key = `duo_${id}`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get("card_" + id).getSourceImage();
  const c = document.createElement("canvas");
  c.width = w * 2;
  c.height = h * 2;
  c._noFilm = true;
  const x = c.getContext("2d", { willReadFrequently: true });
  // riempie la scheda tagliando la foto al centro
  const k = Math.max(c.width / src.width, c.height / src.height);
  x.drawImage(src, (c.width - src.width * k) / 2, (c.height - src.height * k) / 2, src.width * k, src.height * k);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  const hx = (q) => [parseInt(q.slice(1, 3), 16), parseInt(q.slice(3, 5), 16), parseInt(q.slice(5, 7), 16)];
  const [D0, D1] = DUO[id].map(hx);
  let sd = 77;
  for (let i = 0; i < d.length; i += 4) {
    sd = (sd * 16807) % 2147483647;
    const L = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
    const on = L + (sd / 2147483647 - 0.5) * 0.35 > 0.5;
    const C = on ? D1 : D0;
    d[i] = C[0];
    d[i + 1] = C[1];
    d[i + 2] = C[2];
  }
  x.putImageData(img, 0, 0);
  scene.textures.addCanvas(key, c);
  return key;
}
const FOCUS = { reykjavik: 520, milano: 520, delhi: 520 };
// la città in stile Limbo: gli edifici veri della skyline come sagome piene nello smog.
// Le file lontane si velano di nebbia, la luce filtra dall'alto; più smog = cielo più cupo
const FOGSKY = { reykjavik: ["#A5B5C2", "#F7F0ED"], milano: ["#7D98AD", "#C9D0D6"], delhi: ["#547A97", "#A5B5C2"] };
function limboCity(scene, id, w, h) {
  // foto vera della città trasformata nello stile del personaggio: gli edifici diventano masse
  // piene e scure, il cielo è nebbia chiara con la luce che filtra; più smog = tutto più velato
  const key = `limbo_photo_${id}_${w}x${h}`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get("card_" + id).getSourceImage();
  const c = document.createElement("canvas");
  c.width = w * 2; c.height = h * 2; c._noFilm = true;
  const g = c.getContext("2d", { willReadFrequently: true });
  const k = Math.max(c.width / src.width, c.height / src.height);
  g.drawImage(src, (c.width - src.width * k) / 2, (c.height - src.height * k) / 2, src.width * k, src.height * k);
  g.filter = "none";
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  const hx = (q) => [parseInt(q.slice(1, 3), 16), parseInt(q.slice(3, 5), 16), parseInt(q.slice(5, 7), 16)];
  const [top, low] = FOGSKY[id].map(hx), INK = hx("#111B24"), MID = hx("#1C2B39");
  const smog = { reykjavik: 0.15, milano: 0.35, delhi: 0.55 }[id];
  for (let y = 0; y < c.height; y++) {
    const fy = y / c.height;
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      const L = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
      // soglia morbida: sotto = sagoma, sopra = cielo/nebbia
      const t0 = Math.max(0, Math.min(1, (L - 0.1) / 0.75)), t = t0 * (0.6 + 0.4 * t0);   // filtro leggero: i monumenti restano leggibili
      const sky = top.map((v, j) => v + (low[j] - v) * Math.min(1, 0.35 + fy * 1.3));
      const mass = INK.map((v, j) => v + (MID[j] - v) * fy * 0.6);
      // nebbia: velo che sale dal basso, più fitto con lo smog
      const fog = Math.min(1, Math.max(0, (fy - 0.55) / 0.45)) * (0.1 + smog * 0.3);
      for (let j = 0; j < 3; j++) { const v = mass[j] + (sky[j] - mass[j]) * t; d[i + j] = v + (low[j] - v) * fog; }
    }
  }
  g.putImageData(img, 0, 0);
  const glow = g.createRadialGradient(c.width * 0.6, c.height * 0.2, 4, c.width * 0.6, c.height * 0.2, c.width * 0.75);
  glow.addColorStop(0, "rgba(247,240,237,0.18)"); glow.addColorStop(1, "rgba(247,240,237,0)");
  g.fillStyle = glow; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = "destination-in";
  g.fillStyle = "#000";
  g.beginPath(); g.roundRect(0, 0, c.width, c.height, 28); g.fill();
  scene.textures.addCanvas(key, c);
  return key;
}

// miniatura della città: ritaglio della skyline rimpicciolito di metà (retino a pixel pieni)
function cityThumb(scene, id) {
  const key = `thumb2_${id}`;
  if (scene.textures.exists(key)) return key;
  const s = buildSkyline(id, { viewW: VIEW.w, viewH: VIEW.h });
  const full = document.createElement("canvas");
  full.width = VIEW.w;
  full.height = VIEW.h;
  const g = full.getContext("2d", { willReadFrequently: true });
  s.layers.forEach(({ canvas }) => g.drawImage(canvas, 0, 0));
  const w = CW - 32;
  const h = IMG_H;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const cx = Math.round(FOCUS[id] * s.k);
  const cg = c.getContext("2d", { willReadFrequently: true });
  cg.imageSmoothingEnabled = false;
  cg.drawImage(full, cx - w, s.groundY + 60 - h * 2, w * 2, h * 2, 0, 0, w, h);
  scene.textures.addCanvas(key, c);
  return key;
}

// fondo a griglia dei riquadri immagine, come nelle schede dei dispositivi
// sfondo della scheda operatore: una via in stile illustrato piatto (cielo chiaro, palazzi
// blu-grigi con le finestre, marciapiede), disegnata in vettoriale a risoluzione doppia
function gridBg(scene, h = IMG_H) {
  const key = `setup_street_${h}`;
  if (scene.textures.exists(key)) return key;
  const w = CW - 32;
  const S = 2;
  const c = document.createElement("canvas");
  c.width = w * S;
  c.height = h * S;
  const X = c.getContext("2d");
  X.scale(S, S);
  const sky = X.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#B9C5D6");
  sky.addColorStop(1, "#E4E8EE");
  X.fillStyle = sky;
  X.fillRect(0, 0, w, h);
  X.fillStyle = "rgba(255,255,255,0.8)";
  X.beginPath();
  X.ellipse(w * 0.72, 70, 34, 10, 0, 0, 7);
  X.ellipse(w * 0.76, 62, 20, 10, 0, 0, 7);
  X.fill();
  const ground = h - 40;
  const row = (list, col, win) =>
    list.forEach(([x, bw, bh]) => {
      X.fillStyle = col;
      X.fillRect(x, ground - bh, bw, bh);
      if (!win) return;
      X.fillStyle = win;
      for (let y = ground - bh + 14; y < ground - 18; y += 22) for (let wx = x + 8; wx < x + bw - 10; wx += 16) X.fillRect(wx, y, 8, 10);
    });
  row([[-10, 90, 330], [86, 70, 260], [150, 110, 380], [256, 60, 290], [312, 80, 340]], "#A7B4C7");
  row([[0, 80, 200], [96, 64, 150], [200, 92, 230], [300, 60, 170]], "#8296B1", "rgba(228,233,240,0.55)");
  // marciapiede e strada
  X.fillStyle = "#6C7E98";
  X.fillRect(0, ground, w, 40);
  X.fillStyle = "#D7DDE6";
  X.fillRect(0, ground, w, 3);
  X.fillStyle = "rgba(255,255,255,0.5)";
  for (let x = 10; x < w; x += 70) X.fillRect(x, ground + 24, 36, 3);
  addHiRes(scene, key, c, S);
  return key;
}

export class SetupScene extends Phaser.Scene {
  constructor() {
    super("SetupScene");
  }

  create() {
    PlantSensors.send("X"); // menu / nuova partita: buzzer spento
    this._leaving = false;
    fadeIn(this, 300);
    setAmbient(null);
    this.add.image(0, 0, smogBg(this)).setOrigin(0);
    // smog che scorre piano, come nel menu
    this.smog = [["setup_smog_a", 180, 220, 6, 0.22, 21, "#A5B5C2"], ["setup_smog_b", 470, 200, 11, 0.2, 27, "#7D98AD"]].map(([key, y, h, speed, a, seed, col]) => {
      if (!this.textures.exists(key)) { const c = smogBand(1280, h, seed, col, 0.5); c._noFilm = true; this.textures.addCanvas(key, c); }
      const ts = this.add.tileSprite(0, y, 1280, h, key).setOrigin(0).setAlpha(a);
      ts.tileScaleX = ts.tileScaleY = 4; ts.speed = speed; return ts;
    });
    this.events.on("update", (t, d) => { for (const ts of this.smog) ts.tilePositionX += (ts.speed * d) / 4000; });

    this.city = this.registry.get("origin") ?? "milano";
    this.op = "a";
    plantNav(this, { left: () => this.move(-1), right: () => this.move(1) });
    this.layer = this.add.container(0, 0);
    // intestazione pulita: titolo a sinistra, logo a destra, niente riquadri
    this.head = txt(this, 64, 62, "Scegli la città", { size: 30, weight: "600", origin: [0, 0.5], color: "#F7F0ED" });
    this.sub = txt(this, 66, 92, "PIÙ SMOG, PIÙ DIFFICILE RESPIRARE", { size: 11, origin: [0, 0.5], color: "#F7F0ED" }).setAlpha(0.5);
    if (!this.textures.exists("setup_biodom")) {
      const c = document.createElement("canvas");
      c._noFilm = true;
      c.width = 440;
      c.height = 100;
      drawBiodomLogo(c.getContext("2d"), 2, 4, 90, "#F7F0ED");
      this.textures.addCanvas("setup_biodom", c);
    }
    this.add.image(VIEW.w - 64, 62, "setup_biodom").setOrigin(1, 0.5).setScale(0.32).setAlpha(0.85);
    // lingua: due pillole IT / EN (la scelta resta nel registry "lang")
    this.langUi = this.add.container(0, 0);
    this.drawLang();
    // piè di pagina: suggerimento a voce bassa e AVANTI come pillola luminosa
    this.foot = txt(this, VIEW.w / 2, 742, "", { size: 12, color: "#F7F0ED", origin: 0.5 }).setAlpha(0.55);
    const nb = this.add.graphics();
    softPanel(nb, VIEW.w - 252, 714, 188, 54, { fill: 0xf7f0ed, alpha: 0.95, r: 27, rim: false });
    txt(this, VIEW.w - 158, 741, "Avanti  →", { size: 19, weight: "600", origin: 0.5, color: "#1C2B39" });
    this.add.zone(VIEW.w - 252, 714, 188, 54).setOrigin(0).setInteractive({ useHandCursor: true }).on("pointerup", () => this.confirm());
    const kb = this.input.keyboard;
    kb.on("keydown-LEFT", () => this.move(-1));
    kb.on("keydown-A", () => this.move(-1));
    kb.on("keydown-RIGHT", () => this.move(1));
    kb.on("keydown-D", () => this.move(1));
    kb.on("keydown-ENTER", () => this.confirm());
    kb.on("keydown-ESC", () => this.goBack());
    this.showCities();
  }

  drawLang() {
    this.langUi.removeAll(true);
    const lang = this.registry.get("lang") ?? "it";
    [["it", "IT"], ["en", "EN"]].forEach(([id, label], i) => {
      const x = 64 + i * 62, y = 722, on = id === lang;
      const g = this.add.graphics();
      if (on) softPanel(g, x, y, 54, 34, { fill: 0xf7f0ed, alpha: 0.92, r: 17, rim: false, glow: false });
      else { g.lineStyle(1, 0xf7f0ed, 0.35); g.strokeRoundedRect(x + 0.5, y + 0.5, 53, 33, 17); }
      const t = txt(this, x + 27, y + 17, label, { size: 13, weight: "600", origin: 0.5, color: on ? "#1C2B39" : "#F7F0ED" }).setAlpha(on ? 1 : 0.6);
      const z = this.add.zone(x, y, 54, 34).setOrigin(0).setInteractive({ useHandCursor: true }).on("pointerup", () => {
        if (id === lang) return;
        Sfx.blip(); this.registry.set("lang", id); this.drawLang();
      });
      this.langUi.add([g, t, z]);
    });
  }

  // ---- la città: tre finestre sulla città nello smog. La scelta è accesa, le altre restano in penombra
  showCities() {
    this.step = "city";
    this.head?.setText("Scegli la città");
    this.sub?.setText("PIÙ SMOG, PIÙ DIFFICILE RESPIRARE");
    this.foot?.setText("");
    this.layer.removeAll(true);
    this.tweens.killAll();
    const W = 344;
    const G = 32;
    const x0 = (VIEW.w - (W * 3 + G * 2)) / 2;
    CITY_ORDER.forEach((id, i) => {
      const sel = id === this.city;
      const x = x0 + i * (W + G);
      const y = 132 - (sel ? 10 : 0);
      const o = ORIGINS.find((v) => v.id === id);
      const H = 548;
      const card = this.add.container(0, 0);
      this.layer.add(card);
      const g = this.add.graphics();
      softPanel(g, x, y, W, H, { fill: 0x111b24, alpha: 0.94, r: 22, glow: sel, rim: true });
      card.add(g);
      // la città: sagome vere nello smog
      const IH = 270;
      const img = this.add.image(x + 12, y + 12, limboCity(this, id, W - 24, IH)).setOrigin(0).setDisplaySize(W - 24, IH);
      card.add(img);
      card.add(txt(this, x + 26, y + IH + 46, NICE[id], { size: 28, weight: "600", origin: [0, 0.5], color: "#F7F0ED" }));
      card.add(txt(this, x + 28, y + IH + 74, NOTE[id], { size: 10, color: "#F7F0ED", origin: [0, 0.5] }).setAlpha(0.6));
      // dati essenziali, senza tabelle: valore grande, etichetta piccola
      const ry = y + IH + 118;
      card.add(txt(this, x + 28, ry, "PM2.5", { size: 11, color: "#F7F0ED", origin: [0, 0.5] }).setAlpha(0.55));
      card.add(txt(this, x + 28, ry + 28, `${o.pm25} µg/m³`, { size: 22, weight: "600", origin: [0, 0.5], color: "#F7F0ED" }));
      card.add(txt(this, x + W - 32, ry, "SMOG", { size: 11, color: "#F7F0ED", origin: [1, 0.5] }).setAlpha(0.55));
      const dg = this.add.graphics();
      for (let q = 0; q < 3; q++) {
        const cx = x + W - 40 - (2 - q) * 22, on = q < LEVEL[id];
        if (on) { dg.fillStyle(0xf7f0ed, 0.12); dg.fillCircle(cx, ry + 28, 11); dg.fillStyle(0xf7f0ed, 0.95); dg.fillCircle(cx, ry + 28, 6); }
        else { dg.lineStyle(1.2, 0xf7f0ed, 0.4); dg.strokeCircle(cx, ry + 28, 6); }
      }
      card.add(dg);
      // difficoltà come pillola: piena se scelta
      const by = y + H - 76;
      const bg = this.add.graphics();
      if (sel) softPanel(bg, x + 24, by, W - 48, 50, { fill: 0xf7f0ed, alpha: 0.95, r: 25, rim: false, glow: false });
      else { bg.lineStyle(1, 0xf7f0ed, 0.4); bg.strokeRoundedRect(x + 24.5, by + 0.5, W - 49, 49, 25); }
      card.add(bg);
      card.add(txt(this, x + W / 2, by + 25, DIFF[id], { size: 15, weight: "600", origin: 0.5, color: sel ? "#1C2B39" : "#F7F0ED" }));
      if (sel) this.tweens.add({ targets: img, alpha: { from: 0.86, to: 1 }, duration: 2400, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      if (!sel) { const sh = this.add.graphics(); sh.fillStyle(0x111b24, 0.55); sh.fillRoundedRect(x, y, W, H, 22); card.add(sh); }
      const z = this.add.zone(x, y, W, H).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on("pointerup", () => (this.city === id ? this.confirm() : this.pickCity(id)));
      this.layer.add(z);
    });
  }

  pickCity(id) {
    Sfx.blip();
    this.city = id;
    this.showCities();
  }

  onStart() {
    this.confirm();
  }

  // ---- il personaggio: ragazzo o ragazza, disegnati come in partita (nei colori della città scelta)
  showOps() {
    this.step = "op";
    this.head.setText("Scegli il personaggio");
    this.sub?.setText(`${NICE[this.city].toUpperCase()} · ${o3(this.city)}`);
    this.foot.setText("");
    this.layer.removeAll(true);
    this.tweens.killAll();
    // anteprime dalla via già pronta: la città scelta si costruisce dopo, quando si conferma il personaggio
    const cur = street3DReady(this.city) ? { st: getStreet3D(this.city), city: this.city } : currentStreet3D() ?? { st: getStreet3D(this.city), city: this.city };
    const st = cur.st;
    const OPS = [["a", "m", "Ragazzo"], ["b", "f", "Ragazza"]];
    const W = 360, G = 48, H = 548;
    const x0 = (VIEW.w - (W * 2 + G)) / 2;
    OPS.forEach(([id, look, name], i) => {
      const sel = id === this.op;
      const x = x0 + i * (W + G), y = 132 - (sel ? 10 : 0);
      const card = this.add.container(0, 0);
      this.layer.add(card);
      const g = this.add.graphics();
      softPanel(g, x, y, W, H, { fill: 0x111b24, alpha: 0.94, r: 22, glow: sel, rim: true });
      card.add(g);
      // il personaggio in controluce, nel cono di luce, con la teca accesa sulla schiena
      card.add(this.add.image(x + W / 2, y + 236, spotTex(this)).setOrigin(0.5).setAlpha(sel ? 0.9 : 0.45));
      const key = `op_preview_${cur.city}_${look}`;
      if (!this.textures.exists(key)) {
        const cv = st.heroPreview(look);
        cv._noFilm = true;
        this.textures.addCanvas(key, cv);
      }
      const fl = this.add.graphics();
      fl.fillStyle(0xf7f0ed, 0.1); fl.fillEllipse(x + W / 2, y + 404, 190, 26);
      fl.fillStyle(0x111b24, 0.7); fl.fillEllipse(x + W / 2, y + 404, 120, 14);
      card.add(fl);
      const img = this.add.image(x + W / 2, y + 410, key).setOrigin(0.5, 1);
      img.setScale(340 / img.height);
      card.add(img);
      if (sel) this.tweens.add({ targets: img, y: img.y - 3, duration: 1800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      const by = y + H - 76;
      const bg = this.add.graphics();
      if (sel) softPanel(bg, x + 24, by, W - 48, 50, { fill: 0xf7f0ed, alpha: 0.95, r: 25, rim: false, glow: false });
      else { bg.lineStyle(1, 0xf7f0ed, 0.4); bg.strokeRoundedRect(x + 24.5, by + 0.5, W - 49, 49, 25); }
      card.add(bg);
      card.add(txt(this, x + W / 2, by + 25, sel ? "Gioca con questo personaggio" : "Seleziona", { size: 15, weight: "600", origin: 0.5, color: sel ? "#1C2B39" : "#F7F0ED" }));
      if (!sel) { const sh = this.add.graphics(); sh.fillStyle(0x111b24, 0.55); sh.fillRoundedRect(x, y, W, H, 22); card.add(sh); }
      const z = this.add.zone(x, y, W, H).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on("pointerup", () => (this.op === id ? this.confirm() : this.pickOp(id)));
      this.layer.add(z);
    });
  }

  pickOp(id) {
    Sfx.blip();
    this.op = id;
    this.showOps();
  }

  // foglia sinistra sulla prima città = si torna al menu
  move(dir) {
    if (this.step === "busy") return;
    if (this.step === "op") {
      if (dir < 0 && this.op === "a") return this.showCities();
      const next = dir > 0 ? "b" : "a";
      if (next !== this.op) this.pickOp(next);
      return;
    }
    const at = CITY_ORDER.indexOf(this.city);
    if (dir < 0 && at === 0) return this.goBack();
    const i = Phaser.Math.Clamp(at + dir, 0, CITY_ORDER.length - 1);
    if (i !== at) this.pickCity(CITY_ORDER[i]);
  }

  confirm() {
    if (this.step === "city") {
      Sfx.confirm();
      this.op = this.registry.get("operator") ?? "a";
      this.showOps();
      return;
    }
    if (this.step !== "op") return;
    Sfx.confirm();
    this.registry.set("origin", this.city);
    this.registry.set("operator", this.op);
    startRun(this.registry, this.city);
    // la via 3D della città scelta si costruisce adesso, dopo il personaggio: sotto la teca di caricamento
    if (!street3DReady(this.city) && window.o2Loader) {
      this.step = "busy";
      window.o2Loader.show();
      setTimeout(() => {
        getStreet3D(this.city);
        window.o2Loader.hide();
        this.scene.start("IntroScene");
      }, 60);
      return;
    }
    goTo(this, "IntroScene");
  }

  goBack() {
    if (this.step === "busy") return;
    if (this.step === "op") return this.showCities();
    goTo(this, "MenuScene");
  }
}

const o3 = (id) => `PM2.5 ${ORIGINS.find((v) => v.id === id)?.pm25 ?? ""} µg/m³`;
// cono di luce dall'alto per il personaggio
function spotTex(scene) {
  const key = "setup_spot";
  if (scene.textures.exists(key)) return key;
  const c = document.createElement("canvas");
  c.width = 320; c.height = 420; c._noFilm = true;
  const g = c.getContext("2d");
  const lg = g.createLinearGradient(0, 0, 0, 420);
  lg.addColorStop(0, "rgba(247,240,237,0.5)"); lg.addColorStop(1, "rgba(247,240,237,0.04)");
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(130, 0); g.lineTo(190, 0); g.lineTo(300, 420); g.lineTo(20, 420); g.closePath(); g.fill();
  g.globalCompositeOperation = "destination-in";
  const sg = g.createLinearGradient(0, 0, 320, 0);
  sg.addColorStop(0, "rgba(0,0,0,0)"); sg.addColorStop(0.35, "rgba(0,0,0,1)"); sg.addColorStop(0.65, "rgba(0,0,0,1)"); sg.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = sg; g.fillRect(0, 0, 320, 420);
  scene.textures.addCanvas(key, c);
  return key;
}

// fondo della scelta in stile Limbo: buio in alto, una luce lontana, la città vera (Milano,
// Reykjavík e Delhi in fila) come sagome nella nebbia in basso, banchi di smog sopra
function smogBg(scene) {
  const key = "setup_smog_bg";
  if (scene.textures.exists(key)) return key;
  const W = VIEW.w, H = VIEW.h, c = document.createElement("canvas");
  c.width = W; c.height = H; c._noFilm = true;
  const g = c.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#0d151d"); sky.addColorStop(0.55, "#1C2B39"); sky.addColorStop(0.85, "#2B3B4A"); sky.addColorStop(1, "#1C2B39");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.5, H * 0.62, 10, W * 0.5, H * 0.62, W * 0.55);
  glow.addColorStop(0, "rgba(165,181,194,0.45)"); glow.addColorStop(1, "rgba(165,181,194,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  // stesso paesaggio di nebbia del menu (niente file di sagome): sfocato e più scuro, fa da quinta alle card
  if (!scene.textures.exists("home_art")) scene.textures.addCanvas("home_art", homeArt(scene));
  const art = scene.textures.get("home_art").getSourceImage();
  g.save(); g.filter = "blur(10px)"; g.globalAlpha = 0.7; g.drawImage(art, -40, -30, W + 80, H + 60); g.restore();
  g.fillStyle = "rgba(13,21,29,0.45)"; g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, "rgba(13,21,29,0)"); v.addColorStop(1, "rgba(13,21,29,0.75)");
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  scene.textures.addCanvas(key, c);
  return key;
}
function raysTex(scene) {
  const key = "setup_rays";
  if (scene.textures.exists(key)) return key;
  const W = VIEW.w, H = VIEW.h, c = document.createElement("canvas");
  c.width = W; c.height = H; c._noFilm = true;
  const g = c.getContext("2d");
  for (const [x, w, a] of [[0.3, 90, 0.08], [0.46, 140, 0.1], [0.62, 70, 0.07], [0.75, 110, 0.06]]) {
    const gr = g.createLinearGradient(0, 0, 0, H * 0.9);
    gr.addColorStop(0, `rgba(247,240,237,${a})`); gr.addColorStop(1, "rgba(247,240,237,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(W * x, 0); g.lineTo(W * x + w, 0); g.lineTo(W * x + w * 2.2 + 120, H * 0.9); g.lineTo(W * x + 120, H * 0.9); g.closePath(); g.fill();
  }
  scene.textures.addCanvas(key, c);
  return key;
}

// fondo della scelta (vecchio): cielo di smog con la luce che filtra e grandi foglie in controluce (fermo)
function leavesBg(scene) {
  const key = "setup_leaves";
  if (scene.textures.exists(key)) return key;
  const c = document.createElement("canvas");
  c.width = VIEW.w;
  c.height = VIEW.h;
  c._noFilm = true;
  const g = c.getContext("2d");
  let sd = 11;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  smogSky(g, VIEW.w, VIEW.h, { glowX: 0.5, glowY: 0.45 });
  for (let i = 0; i < 70; i++) {
    const x = rnd() * VIEW.w, y = rnd() * VIEW.h, L = 90 + rnd() * 240, a = rnd() * Math.PI * 2, wd = 10 + rnd() * 28;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.globalAlpha = 0.05 + rnd() * 0.08;
    g.fillStyle = rnd() < 0.5 ? "#111B24" : "#1C2B39";
    g.beginPath();
    g.moveTo(-L / 2, 0);
    g.quadraticCurveTo(0, -wd, L / 2, 0);
    g.quadraticCurveTo(0, wd * 0.6, -L / 2, 0);
    g.fill();
    g.restore();
  }
  scene.textures.addCanvas(key, c);
  return key;
}
