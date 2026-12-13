import { addHiRes } from "../art/hires.js";
import Phaser from "../phaser.js";
import { PlantSensors } from "../input/PlantSensors.js";
import { Sfx, setAmbient } from "../systems/Sfx.js";
import { ORIGINS } from "../config/origins.js";
import { startRun } from "../systems/RunManager.js";
import { OPERATORS, operatorKey } from "../art/people.js";
import { buildSkyline } from "../world/skyline.js";
import { ensureMenuBg } from "./MenuScene.js";
import { plantNav } from "../input/plantNav.js";
import { brackets, button, C, fadeIn, goTo, HEX, txt, VIEW } from "../ui/hud.js";
import { paperBox } from "../ui/hud25.js";
import { drawBiodomLogo } from "../art/logoPath.js";
import { getStreet3D } from "../world/street3d.js";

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
// colori per smog, dalla presentazione: aria buona ardesia/petrolio, aria pesante lime/petrolio,
// aria tossica corallo/nero
// ogni città ha il suo colore: Delhi arancio, Milano petrolio, Reykjavík ardesia
const DUO = { reykjavik: ["#133432", "#B9CACB"], milano: ["#10302B", "#DDE5CA"], delhi: ["#241D12", "#F0A245"] };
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
const CW = 384;
const GAP = 24;
const TOP = 112;
const CH = 568;
const IMG_H = 300;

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
    this.add.image(0, 0, leavesBg(this)).setOrigin(0);
    this.city = this.registry.get("origin") ?? "milano";
    this.op = "a";
    plantNav(this, { left: () => this.move(-1), right: () => this.move(1) });
    this.layer = this.add.container(0, 0);
    // intestazione: carta con ombra, titolo e logo biodom+ vero
    const h = this.add.graphics();
    paperBox(h, 40, 30, VIEW.w - 80, 60, { shadow: 5 });
    this.head = txt(this, 66, 60, "Scegli la città", { size: 24, weight: "500", origin: [0, 0.5], color: "#1B1F1C" });
    if (!this.textures.exists("setup_biodom")) {
      const c = document.createElement("canvas");
      c._noFilm = true;
      c.width = 440;
      c.height = 100;
      drawBiodomLogo(c.getContext("2d"), 2, 4, 90, "#1B1F1C");
      this.textures.addCanvas("setup_biodom", c);
    }
    this.add.image(VIEW.w - 66, 60, "setup_biodom").setOrigin(1, 0.5).setScale(0.36);
    // piè di pagina: frecce per cambiare e AVANTI
    const f = this.add.graphics();
    f.fillStyle(0x1b201c, 1);
    f.fillRoundedRect(VIEW.w / 2 - 110, 716, 220, 40, 3);
    this.foot = txt(this, VIEW.w / 2, 736, "← →   CAMBIA CITTÀ", { size: 13, color: "#D9DCD4", origin: 0.5 });
    const nb = this.add.graphics();
    nb.fillStyle(0x5aa83a, 1);
    nb.fillRect(VIEW.w - 262, 712, 210, 56);
    nb.fillStyle(0x0e120f, 1);
    nb.fillRoundedRect(VIEW.w - 268, 706, 210, 56, 3);
    txt(this, VIEW.w - 248, 734, "Avanti  →", { size: 20, weight: "500", origin: [0, 0.5], color: "#EEF0EA" });
    this.add.zone(VIEW.w - 268, 706, 210, 56).setOrigin(0).setInteractive({ useHandCursor: true }).on("pointerup", () => this.confirm());
    const kb = this.input.keyboard;
    kb.on("keydown-LEFT", () => this.move(-1));
    kb.on("keydown-A", () => this.move(-1));
    kb.on("keydown-RIGHT", () => this.move(1));
    kb.on("keydown-D", () => this.move(1));
    kb.on("keydown-ENTER", () => this.confirm());
    kb.on("keydown-ESC", () => this.goBack());
    this.showCities();
  }

  // ---- la città: tre schede come nel mockup (la scelta si alza, ha l'ombra e l'etichetta verde)
  showCities() {
    this.step = "city";
    this.head?.setText("Scegli la città");
    this.foot?.setText("← →   CAMBIA CITTÀ");
    this.layer.removeAll(true);
    this.tweens.killAll();
    const W = 340;
    const G = 46;
    const x0 = (VIEW.w - (W * 3 + G * 2)) / 2;
    CITY_ORDER.forEach((id, i) => {
      const sel = id === this.city;
      const x = x0 + i * (W + G);
      const y = 124 - (sel ? 14 : 0);
      const o = ORIGINS.find((v) => v.id === id);
      const H = 540;
      const g = this.add.graphics();
      paperBox(g, x, y, W, H, { shadow: sel ? 7 : 0, bw: sel ? 2.5 : 1.5, ink: sel ? 0x1b1f1c : 0x4a514b });
      this.layer.add(g);
      if (sel) {
        const tg = this.add.graphics();
        tg.fillStyle(0x5aa83a, 1);
        tg.fillRect(x + W / 2 - 66, y - 13, 132, 26);
        tg.lineStyle(1.5, 0x0e120f, 1);
        tg.strokeRect(x + W / 2 - 66, y - 13, 132, 26);
        this.layer.add(tg);
        this.layer.add(txt(this, x + W / 2, y, "SELEZIONATA", { size: 11, weight: "500", origin: 0.5, color: "#0E120F" }));
      }
      this.layer.add(txt(this, x + 16, y + 26, CODE[id], { size: 12, color: "#6C7369", origin: [0, 0.5] }));
      this.layer.add(txt(this, x + W - 16, y + 26, NICE[id], { size: 22, weight: "500", origin: [1, 0.5], color: "#1B1F1C" }));
      // foto della città in duotono secondo lo smog, come nella slide "Emergenza sanitaria"
      const img = this.add.image(x + 16, y + 48, duoCard(this, id, W - 32, 200)).setOrigin(0);
      img.setDisplaySize(W - 32, 200);
      this.layer.add(img);
      const lt = this.add.text(x + 28, y + 62, NICE[id], { fontFamily: '"Roboto Mono", monospace', fontSize: "12px", color: "#EEEBDF", backgroundColor: "#16080F", padding: { x: 7, y: 4 }, resolution: 2 }).setOrigin(0);
      this.layer.add(lt);
      const fr = this.add.graphics();
      fr.lineStyle(1.5, 0x1b1f1c, 1);
      fr.strokeRect(x + 16, y + 48, W - 32, 200);
      this.layer.add(fr);
      const rows = [["PM2.5", `${o.pm25} µg/m³`], ["INQUINAMENTO", AIR[id]], ["DIFFICOLTÀ", LEVEL[id]]];
      rows.forEach(([label, value], k) => {
        const ry = y + 262 + k * 50;
        const rg = this.add.graphics();
        rg.lineStyle(1.5, 0x1b1f1c, 0.3);
        rg.strokeRect(x + 16, ry, W - 32, 40);
        this.layer.add(rg);
        this.layer.add(txt(this, x + 30, ry + 20, label, { size: 13, color: "#2A2F2B", origin: [0, 0.5] }));
        if (typeof value === "number") {
          for (let q = 0; q < 3; q++) {
            const bx = x + W - 30 - (3 - q) * 24;
            if (q < value) {
              rg.fillStyle(sel ? 0x0e120f : 0x7d857b, 1);
              rg.fillRect(bx, ry + 14, 18, 12);
            } else {
              rg.lineStyle(1.5, 0x3b423c, 1);
              rg.strokeRect(bx, ry + 14, 18, 12);
            }
          }
        } else {
          const vt = txt(this, x + W - 30, ry + 20, value, { size: 13, color: "#1B1F1C", origin: [1, 0.5] });
          this.layer.add(vt);
          if (k === 1) {
            rg.fillStyle(DOT[id], 1);
            rg.fillCircle(vt.x - vt.width - 12, ry + 20, 5);
          }
        }
      });
      const by = y + 420;
      const bg = this.add.graphics();
      if (sel) {
        bg.fillStyle(0x0e120f, 1);
        bg.fillRect(x + 16, by, W - 32, 46);
      } else {
        bg.lineStyle(1.5, 0x1b1f1c, 1);
        bg.strokeRect(x + 16, by, W - 32, 46);
      }
      this.layer.add(bg);
      this.layer.add(txt(this, x + W / 2, by + 23, DIFF[id], { size: 15, weight: "500", origin: 0.5, color: sel ? "#EEF0EA" : "#1B1F1C" }));
      this.layer.add(txt(this, x + 16, by + 74, NOTE[id], { size: 11, color: "#6C7369", origin: [0, 0.5] }));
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
    this.foot.setText("← →   CAMBIA PERSONAGGIO");
    this.layer.removeAll(true);
    this.tweens.killAll();
    const st = getStreet3D(this.city);
    const OPS = [["a", "m", "Ragazzo"], ["b", "f", "Ragazza"]];
    const W = 360, G = 60, H = 540;
    const x0 = (VIEW.w - (W * 2 + G)) / 2;
    const [dark, light] = DUO[this.city];
    const d = Phaser.Display.Color.HexStringToColor(dark).color, l = Phaser.Display.Color.HexStringToColor(light).color;
    OPS.forEach(([id, look, name], i) => {
      const sel = id === this.op;
      const x = x0 + i * (W + G), y = 124 - (sel ? 14 : 0);
      const g = this.add.graphics();
      paperBox(g, x, y, W, H, { shadow: sel ? 7 : 0, bw: sel ? 2.5 : 1.5, ink: sel ? 0x1b1f1c : 0x4a514b });
      g.fillStyle(l, 1);
      g.fillRect(x + 16, y + 48, W - 32, 380);
      g.fillStyle(d, 1);
      g.fillRect(x + 16, y + 360, W - 32, 68);
      g.lineStyle(1.5, 0x1b1f1c, 1);
      g.strokeRect(x + 16, y + 48, W - 32, 380);
      this.layer.add(g);
      const key = `op_preview_${this.city}_${look}`;
      if (!this.textures.exists(key)) {
        const cv = st.heroPreview(look);
        cv._noFilm = true;
        this.textures.addCanvas(key, cv);
      }
      const img = this.add.image(x + W / 2, y + 400, key).setOrigin(0.5, 1);
      img.setScale(330 / img.height);
      this.layer.add(img);
      if (sel) {
        const tg = this.add.graphics();
        tg.fillStyle(0x5aa83a, 1);
        tg.fillRect(x + W / 2 - 66, y - 13, 132, 26);
        tg.lineStyle(1.5, 0x0e120f, 1);
        tg.strokeRect(x + W / 2 - 66, y - 13, 132, 26);
        this.layer.add(tg);
        this.layer.add(txt(this, x + W / 2, y, "SELEZIONATO", { size: 11, weight: "500", origin: 0.5, color: "#0E120F" }));
      }
      this.layer.add(txt(this, x + 16, y + 26, `OP-0${i + 1}`, { size: 12, color: "#6C7369", origin: [0, 0.5] }));
      this.layer.add(txt(this, x + W - 16, y + 26, name, { size: 22, weight: "500", origin: [1, 0.5], color: "#1B1F1C" }));
      const by = y + 448;
      const bg = this.add.graphics();
      if (sel) {
        bg.fillStyle(0x0e120f, 1);
        bg.fillRect(x + 16, by, W - 32, 46);
      } else {
        bg.lineStyle(1.5, 0x1b1f1c, 1);
        bg.strokeRect(x + 16, by, W - 32, 46);
      }
      this.layer.add(bg);
      this.layer.add(txt(this, x + W / 2, by + 23, sel ? "Gioca con questo personaggio" : "Seleziona", { size: 15, weight: "500", origin: 0.5, color: sel ? "#EEF0EA" : "#1B1F1C" }));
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
    Sfx.confirm();
    this.registry.set("origin", this.city);
    this.registry.set("operator", this.op);
    startRun(this.registry, this.city);
    goTo(this, "IntroScene");
  }

  goBack() {
    if (this.step === "op") return this.showCities();
    goTo(this, "MenuScene");
  }
}

// fondo della scelta: crema come le slide, con grandi foglie appena accennate (fermo)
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
  const gr = g.createLinearGradient(0, 0, 0, VIEW.h);
  gr.addColorStop(0, "#EEEBDF");
  gr.addColorStop(1, "#E6E3D4");
  g.fillStyle = gr;
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * VIEW.w, y = rnd() * VIEW.h, L = 90 + rnd() * 240, a = rnd() * Math.PI * 2, wd = 10 + rnd() * 28;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.globalAlpha = 0.05 + rnd() * 0.08;
    g.fillStyle = rnd() < 0.5 ? "#E9EA9F" : "#003F3A";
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
