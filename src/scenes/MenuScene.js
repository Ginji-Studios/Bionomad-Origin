import Phaser from "../phaser.js";
import { addHiRes } from "../art/hires.js";
import { setAmbient } from "../systems/Sfx.js";
import { PlantSensors } from "../input/PlantSensors.js";
import { setDayMode } from "../world/skyline.js";
import { buildCity } from "../world/city.js";
import { operatorKey, careFrames, holdFrames } from "../art/people.js";
import { brackets, fadeIn, goTo, HEX, toast, txt, VIEW, Y_ACCENT } from "../ui/hud.js";
import { Sfx } from "../systems/Sfx.js";
import { plantNav } from "../input/plantNav.js";
import { drawBiodomLogo } from "../art/logoPath.js";

export function ensureMenuBg(scene) {
  if (!scene.textures.exists("menu_bg")) scene.textures.addCanvas("menu_bg", menuBackdrop());
}

// versione di giorno dello stesso sfondo (finestre spente, cielo chiaro): serve al ciclo del menu
export function ensureMenuDayBg(scene) {
  if (!scene.textures.exists("menu_bg_day")) {
    setDayMode(true);
    scene.textures.addCanvas("menu_bg_day", menuBackdrop(true));
    setDayMode(false);
    // alba e tramonto: un passaggio intermedio tra notte e giorno
    scene.textures.addCanvas("menu_bg_dusk", menuBackdrop("dusk"));
  }
}

// sfondo del menu: la città nel nuovo stile, tutti i livelli composti in un'unica immagine larga
export function menuBackdrop(day = false) {
  const W = 2560;
  const compose = (time) => {
    const b = buildCity("milano", { viewW: W, viewH: VIEW.h, time, zone: 0 });
    const c = document.createElement("canvas");
    c.width = W;
    c.height = VIEW.h;
    const x = c.getContext("2d", { willReadFrequently: true });
    b.layers.forEach(({ canvas, f }) => {
      if (f !== 1) return x.drawImage(canvas, Math.round(-(canvas.width - W) / 2), 0);
      // primo piano: il Duomo (x logico 520) al centro della parte libera dello schermo,
      // la strada continua a sinistra con la coda dello stesso livello
      const off = Math.round(1500 - 520 * b.k);
      x.drawImage(canvas, off, 0);
      x.drawImage(canvas, off - canvas.width, 0);
    });
    c._film = true; // i livelli hanno già palette e grana: niente secondo passaggio
    return c;
  };
  if (day === "dusk") {
    const c = compose("night");
    const d = compose("day");
    const x = c.getContext("2d", { willReadFrequently: true });
    x.globalAlpha = 0.5;
    x.drawImage(d, 0, 0);
    x.globalAlpha = 0.18;
    x.fillStyle = "#7D909F";
    x.fillRect(0, 0, W, VIEW.h);
    c._film = true;
    return c;
  }
  return compose(day ? "day" : "night");
}

// menu: Milano di notte, il titolo e quattro pulsanti grandi
export class MenuScene extends Phaser.Scene {
  constructor() {
    super("MenuScene");
  }

  create() {
    PlantSensors.send("X"); // menu / nuova partita: buzzer spento
    fadeIn(this, 500);
    this._leaving = false;
    setAmbient(null);
    // homepage del mockup: Milano nella foschia vista dal tetto, a sinistra la carta chiara
    this.add.image(VIEW.w, 0, "home_bg").setOrigin(1, 0).setDisplaySize(1455, 800);
    this.bg = true;
    // angoli della cornice
    const fr = this.add.graphics().setDepth(20);
    fr.lineStyle(2, 0x1b1f1c, 1);
    for (const [x, y, dx, dy] of [[28, 28, 1, 1], [28, 772, 1, -1], [1252, 28, -1, 1], [1252, 772, -1, -1]]) {
      fr.beginPath();
      fr.moveTo(x, y + dy * 24);
      fr.lineTo(x, y);
      fr.lineTo(x + dx * 24, y);
      fr.strokePath();
    }
    // logo biodom+ vero (tracciato ufficiale) e PRESENTS
    if (!this.textures.exists("home_biodom")) {
      const c = document.createElement("canvas");
      c._noFilm = true;
      c.width = 560;
      c.height = 132;
      drawBiodomLogo(c.getContext("2d"), 4, 4, 120, "#1B1F1C");
      this.textures.addCanvas("home_biodom", c);
    }
    this.add.image(82, 58, "home_biodom").setOrigin(0).setScale(0.31).setDepth(21);
    txt(this, 88, 108, "P R E S E N T S", { size: 12, color: "#6C7369" }).setDepth(21);
    // titolo O₂RIGIN con l'ombra verde e il germoglio sulla O
    if (!this.textures.exists("home_title")) addHiRes(this, "home_title", homeTitle(), 2);
    this.add.image(76, 136, "home_title").setOrigin(0).setDepth(21);
    txt(this, 82, 350, "Each breath is a choice", { size: 19, color: "#3B423C" }).setDepth(21);

    // voci del menu: la voce attiva è il riquadro scuro con l'ombra verde
    const items = [
      ["GIOCA", () => goTo(this, "TutorialScene", { next: "SetupScene" })],
      [plantText(), () => this.connect()],
      ["CREDITI", () => goTo(this, "CreditsScene")]
    ];
    this.sel = 0;
    this.buttons = items.map(([label, fn], i) => {
      const y = 438 + i * 74;
      const g = this.add.graphics().setDepth(21);
      const num = txt(this, 104, y, `0${i + 1}`, { size: 12, color: "#7C837A", origin: [0, 0.5] }).setDepth(22);
      const t = txt(this, 148, y, label, { size: 22, weight: "500", origin: [0, 0.5], color: "#1B1F1C" }).setDepth(22);
      const z = this.add.zone(82, y - 32, 380, 64).setOrigin(0).setInteractive({ useHandCursor: true }).setDepth(23);
      const draw = (on) => {
        g.clear();
        if (on) {
          g.fillStyle(0x5aa83a, 1);
          g.fillRect(88, y - 26, 372, 56);
          g.fillStyle(0x0e120f, 1);
          g.fillRoundedRect(82, y - 31, 372, 56, 3);
        } else {
          g.lineStyle(1.5, 0x1b1f1c, 0.25);
          g.lineBetween(100, y + 30, 446, y + 30);
        }
        t.setColor(on ? "#EEF0EA" : "#1B1F1C");
        num.setColor(on ? "#5AA83A" : "#7C837A");
      };
      const press = () => {
        Sfx.blip?.();
        fn();
      };
      z.on("pointerover", () => this.select(i));
      z.on("pointerup", press);
      return { press, draw, setLabel: (l) => t.setText(l) };
    });
    this.select = (i) => {
      this.sel = i;
      this.buttons.forEach((b, k) => b.draw(k === i));
    };
    this.select(0);
    // piè di pagina: START del dispositivo o una foglia
    const foot = this.add.graphics().setDepth(21);
    foot.fillStyle(0x1b201c, 1);
    foot.fillRoundedRect(82, 696, 336, 46, 3);
    foot.lineStyle(2, 0x5aa83a, 1);
    foot.strokeCircle(108, 719, 11);
    foot.fillStyle(0x5aa83a, 1);
    foot.fillTriangle(104, 713, 104, 725, 114, 719);
    txt(this, 130, 719, "Premi START o tocca una foglia", { size: 14, color: "#D9DCD4", origin: [0, 0.5] }).setDepth(22);
    this.plantBtn = this.buttons[1];
    this.plantLabel = (s) => this.plantBtn.setLabel(s);
    const off = PlantSensors.onChange(() => this.plantLabel(plantText()));
    this.events.once("shutdown", off);
    this.plantLabel(plantText());
    // le foglie scorrono le voci, START conferma
    plantNav(this, { left: () => this.select((this.sel + 2) % 3), right: () => this.select((this.sel + 1) % 3) });
    this.input.keyboard.on("keydown-UP", () => this.select((this.sel + 2) % 3));
    this.input.keyboard.on("keydown-DOWN", () => this.select((this.sel + 1) % 3));
    this.input.keyboard.on("keydown-ENTER", () => this.buttons[this.sel].press());
  }

  // pulsante START del dispositivo = GIOCA
  onStart() {
    this.buttons?.[0]?.press();
  }

  update() {}

  // (animazione del vecchio menu, non più usata)
  _oldUpdate(time, delta) {
    if (!this.bg) return;
    // sfondo fermo (la deriva lenta sembrava uno scatto)
    const CYCLE = 9200;
    const prev = this.cycle;
    this.cycle = (this.cycle + delta) % CYCLE;
    const t = this.cycle;
    const op = this.opImg;
    // posizioni dello zaino (coordinate del disegno 120x200): sulla schiena e tenuto davanti
    const at = (cx, cy) => [op.x + (cx - 60) * 2, op.y - (200 - cy) * 2];
    const span = (a, b) => Phaser.Math.Clamp((t - a) / (b - a), 0, 1);
    // un solo gesto continuo: la mano va alla spalla, sfila lo zaino e lo porta davanti
    // (lo zaino resta attaccato alla mano), lo cura, poi lo rimette con il gesto inverso
    const T1 = 1800, T2 = 2250, T3 = 3150, T4 = 6450, T5 = 7350, T6 = 7800;
    let key = this.opKey;
    let frame = "idle";
    let v = -1; // posizione del gesto con lo zaino in mano (0 = mano alla spalla, 1 = davanti)
    let tapY = 0;
    if (t >= T1 && t < T2) frame = ["c0", "c1", "c2"][Math.min(2, Math.floor(span(T1, T2) * 3))];
    else if (t >= T5 && t < T6) frame = ["c2", "c1", "c0"][Math.min(2, Math.floor(span(T5, T6) * 3))];
    else if (t >= T2 && t < T5) {
      key = this.bareKey;
      if (t < T3) v = Math.min(4, Math.floor(span(T2, T3) * 5)) / 4;
      else if (t >= T4) v = 1 - Math.min(4, Math.floor(span(T4, T5) * 5)) / 4;
      else v = 1;
      if (v < 1 || t < T3 || t >= T4) frame = `m${Math.round(v * 4)}`;
      else {
        const i = Math.floor((t - T3) / 110) % 8;
        frame = `h${i}`;
        tapY = -2.5 + 2.5 * Math.cos((i / 8) * Math.PI * 2);
      }
    }
    // lo zaino segue la mano: angolo in alto a sinistra = mano + scostamento
    let pack = null;
    if (v >= 0) {
      // zaino in mano: da sulla schiena (20,55) a davanti al petto (74,70)
      pack = at(20 + 54 * v, 55 + 15 * v);
    }
    const front = v > 0.4;
    op.setTexture(`${key}_${frame}`);
    this.packImg.setVisible(!!pack).setDepth(front ? op.depth + 1 : op.depth - 1);
    if (pack) this.packImg.setPosition(Math.round(pack[0]), Math.round(pack[1] + (tapY < -3 ? 2 : 0)));
    // la pianta si accende mentre la cura: un alone che pulsa
    const caring = t >= T3 && t < T4 && v === 1;
    this.glow.setVisible(caring);
    if (caring) {
      this.glow.setPosition(this.packImg.x + 28, this.packImg.y + 26).setAlpha(0.18 + 0.12 * Math.sin(t / 160));
      // ogni tanto un piccolo sbuffo di ossigeno
      if (Math.floor(prev / 520) !== Math.floor(t / 520)) this.bubbles(3);
    }
    // respiro: un leggerissimo su e giù quando è fermo
    op.setScale(2, 2 * (1 + 0.006 * Math.sin(time / 520)));
    // a metà della cura la pianta rilascia ossigeno
  }

  // bollicine di O₂ che salgono dallo zaino (pixel quadrati, nei colori del gioco)
  bubbles(n = 9) {
    const px = this.packImg.x + 28;
    const py = this.packImg.y + 14;
    for (let i = 0; i < n; i++) {
      const size = 4 + (i % 3) * 2;
      const b = this.add.circle(px + (Math.random() - 0.5) * 30, py, size / 2 + 1, 0xe6e9e5).setAlpha(0).setDepth(13);
      this.tweens.add({
        targets: b,
        y: py - 120 - Math.random() * 90,
        x: b.x + (Math.random() - 0.5) * 50,
        alpha: { from: 0.9, to: 0 },
        duration: 1600 + Math.random() * 900,
        delay: i * 140,
        ease: "Sine.easeOut",
        onComplete: () => b.destroy()
      });
    }
  }

  async connect() {
    if (PlantSensors.state.connected) return;
    try {
      await PlantSensors.connect();
      this.plantLabel(plantText());
      toast(this, "Pianta collegata");
    } catch (error) {
      toast(this, error?.message ?? "Collegamento non riuscito", { duration: 3200 });
    }
  }
}

// voce del menu per la pianta: con la spunta finché l'Arduino è collegato
function plantText() {
  return PlantSensors.state.connected ? "PIANTA COLLEGATA ✓" : "COLLEGA LA PIANTA";
}

// titolo O₂RIGIN vettoriale (canvas 3x): lettere grandi blu notte, il 2 in giallo
function titleVector() {
  const S = 3;
  const W = 460;
  const H = 120;
  const c = document.createElement("canvas");
  c.width = W * S;
  c.height = H * S;
  const X = c.getContext("2d");
  X.scale(S, S);
  X.fillStyle = "#2E4350";
  X.font = '800 104px "Helvetica Neue", "Inter", Arial, sans-serif';
  X.textBaseline = "alphabetic";
  X.fillText("O", 0, 100);
  const ow = X.measureText("O").width;
  X.fillStyle = "#7D909F";
  X.font = '800 52px "Helvetica Neue", "Inter", Arial, sans-serif';
  X.fillText("2", ow + 2, 116);
  const tw = X.measureText("2").width;
  X.fillStyle = "#2E4350";
  X.font = '800 104px "Helvetica Neue", "Inter", Arial, sans-serif';
  if ("letterSpacing" in X) X.letterSpacing = "-2px";
  X.fillText("RIGIN", ow + tw + 6, 100);
  return c;
}


// titolo O₂RIGIN della homepage: lettere nere pesanti con l'ombra verde, il 2 in pedice
// e il germoglio che spunta dalla O (canvas 2x)
function homeTitle() {
  const S = 2;
  const W = 560;
  const H = 176;
  const c = document.createElement("canvas");
  c.width = W * S;
  c.height = H * S;
  c._noFilm = true;
  const X = c.getContext("2d");
  X.scale(S, S);
  const font = (px) => `900 ${px}px "Archivo Black", "Arial Black", Roboto, "Helvetica Neue", sans-serif`;
  const draw = (dx, dy, col) => {
    X.fillStyle = col;
    X.font = font(116);
    X.textBaseline = "alphabetic";
    X.fillText("O", 0 + dx, 150 + dy);
    const ow = X.measureText("O").width;
    X.font = font(50);
    X.fillText("2", ow - 6 + dx, 170 + dy);
    const tw = X.measureText("2").width;
    X.font = font(116);
    X.fillText("RIGIN", ow + tw + 4 + dx, 150 + dy);
    return ow;
  };
  draw(6, 6, "#5AA83A");
  const ow = draw(0, 0, "#0E120F");
  // germoglio sulla O
  const cx = ow * 0.52;
  X.strokeStyle = "#0E120F";
  X.lineWidth = 5;
  X.lineCap = "round";
  X.beginPath();
  X.moveTo(cx, 70);
  X.bezierCurveTo(cx, 50, cx - 2, 36, cx + 2, 22);
  X.stroke();
  X.fillStyle = "#5AA83A";
  X.lineWidth = 3;
  X.beginPath();
  X.moveTo(cx + 2, 26);
  X.bezierCurveTo(cx - 16, 26, cx - 28, 14, cx - 28, 2);
  X.bezierCurveTo(cx - 12, 2, cx + 2, 10, cx + 2, 26);
  X.fill();
  X.stroke();
  X.beginPath();
  X.moveTo(cx + 3, 20);
  X.bezierCurveTo(cx + 10, 4, cx + 26, -2, cx + 40, 0);
  X.bezierCurveTo(cx + 38, 16, cx + 22, 26, cx + 3, 20);
  X.fill();
  X.stroke();
  return c;
}
