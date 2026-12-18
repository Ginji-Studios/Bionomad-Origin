import Phaser from "../phaser.js";
import { addHiRes } from "../art/hires.js";
import { setAmbient } from "../systems/Sfx.js";
import { PlantSensors } from "../input/PlantSensors.js";
import { setDayMode } from "../world/skyline.js";
import { buildCity } from "../world/city.js";
import { operatorKey, careFrames, holdFrames } from "../art/people.js";
import { brackets, fadeIn, FONT, goTo, HEX, toast, txt, VIEW, Y_ACCENT } from "../ui/hud.js";
import { Sfx } from "../systems/Sfx.js";
import { plantNav } from "../input/plantNav.js";
import { drawBiodomLogo } from "../art/logoPath.js";
import { menuBackdrop as homeArt, smogBand, titleArt } from "../art/menuArt.js";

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
    // homepage a silhouette nello smog: un'unica immagine 2D ferma (nebbia chiara, Milano che svanisce
    // in tre piani, terreno nero dove stanno le voci, foglie di loto in controluce, titolo scuro)
    if (!this.textures.exists("home_art")) this.textures.addCanvas("home_art", homeArt(this));
    this.add.image(0, 0, "home_art").setOrigin(0);
    // smog che scorre piano davanti alla città, a velocità diverse (si ripete senza giunture)
    const band = (key, h, seed, color, alpha) => {
      if (!this.textures.exists(key)) {
        const c = smogBand(1280, h, seed, color, alpha);
        c._noFilm = true;
        this.textures.addCanvas(key, c);
      }
      return key;
    };
    this.smog = [
      [band("menu_smog_a", 260, 31, "#F7F0ED", 0.55), 250, 260, 5, 0.35],
      [band("menu_smog_b", 200, 37, "#A5B5C2", 0.5), 430, 200, 9, 0.45],
      [band("menu_smog_c", 170, 41, "#7D98AD", 0.45), 600, 170, 14, 0.4],
    ].map(([key, y, h, speed, a]) => {
      const ts = this.add.tileSprite(0, y, 1280, h, key).setOrigin(0).setDepth(5).setAlpha(a);
      ts.tileScaleX = ts.tileScaleY = 4; // la nuvola è disegnata a 1/4
      ts.speed = speed;
      return ts;
    });
    // fasci di luce che attraversano la nebbia, respirano piano (additivi, sopra la città)
    if (!this.textures.exists("menu_rays")) {
      const c = document.createElement("canvas");
      c.width = 1280;
      c.height = 800;
      const x = c.getContext("2d");
      for (const [x1, wd, a] of [[700, 70, 0.16], [830, 40, 0.2], [960, 110, 0.12], [1110, 55, 0.15]]) {
        const g = x.createLinearGradient(0, 0, 0, 640);
        g.addColorStop(0, `rgba(247,240,237,${a})`);
        g.addColorStop(1, "rgba(247,240,237,0)");
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(x1, 0);
        x.lineTo(x1 + wd, 0);
        x.lineTo(x1 - 120 + wd * 2.2, 640);
        x.lineTo(x1 - 120, 640);
        x.closePath();
        x.fill();
      }
      c._noFilm = true;
      this.textures.addCanvas("menu_rays", c);
    }
    // niente fasci di luce animati (richiesta di Sere)
    this.rays = null;
    // pulviscolo sospeso nella luce
    this.motes = [...Array(36)].map(() => this.add.circle(560 + Math.random() * 720, 120 + Math.random() * 480, 1 + Math.random() * 1.6, 0xf7f0ed, 0.15 + Math.random() * 0.35).setDepth(6));
    const LIME = "#E9EA9F", CREAM = "#EEEBDF", NIGHT = "#16080F", TEAL = "#003F3A";
    const MONO = '"Roboto Mono", ui-monospace, monospace';
    const mono = (x, y, s, color = LIME, o = [0, 0.5], size = 13) => this.add.text(x, y, s, { fontFamily: MONO, fontSize: `${size}px`, fontStyle: "bold", color, resolution: 2 }).setOrigin(...o).setDepth(22);
    // logo biodom+ in alto a sinistra, dentro gli angoli della cornice
    if (!this.textures.exists("home_biodom")) {
      const c = document.createElement("canvas");
      c._noFilm = true;
      c.width = 560;
      c.height = 132;
      drawBiodomLogo(c.getContext("2d"), 4, 4, 120, "#F7F0ED");
      this.textures.addCanvas("home_biodom", c);
    }
    this.add.image(1222, 58, "home_biodom").setOrigin(1, 0.5).setScale(0.22).setDepth(22);
    // pay-off
    // titolo in alto a sinistra, come il "MENU" di riferimento, e il pay-off sotto
    if (!this.textures.exists("home_title")) this.textures.addCanvas("home_title", titleArt(64, { color: "#F7F0ED", clean: true }));
    this.add.image(120, 96, "home_title").setOrigin(0, 0).setDepth(22);
    // alone leggerissimo dietro il titolo, come una luce nella nebbia
    this.add.image(120, 96, "home_title").setOrigin(0, 0).setDepth(21).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.18).setScale(1.01);
    this.add.text(130, 214, "Each breath is a choice", { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(0, 0.5).setDepth(22).setAlpha(0.72);

    // voci del menu sul nero dello skyline: la voce attiva è un blocco lime come le lettere di "Each"
    const items = [
      ["GIOCA", () => goTo(this, "TutorialScene", { next: "SetupScene" })],
      [plantText(), () => this.connect()]
    ];
    this.sel = 0;
    this.buttons = items.map(([label, fn], i) => {
      // voci in colonna sotto il titolo, solo testo: quella attiva si accende, le altre restano nella nebbia
      const y = 290 + i * 50;
      const g = this.add.graphics().setDepth(21);
      const t = this.add.text(130, y, label, { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#7D98AD", resolution: 2 }).setOrigin(0, 0.5).setDepth(22);
      t.setLetterSpacing?.(2);
      const z = this.add.zone(110, y - 24, 520, 48).setOrigin(0).setInteractive({ useHandCursor: true }).setDepth(23);
      const draw = (on) => {
        g.clear();
        // nessun segno accanto alla voce attiva: si accende solo il testo
        // voci spente: lo stesso bianco minerale ma velato, mai azzurro (si legge meglio sul buio)
        t.setColor("#F7F0ED");
        t.setAlpha(on ? 1 : 0.42);
        t.setShadow(0, 0, on ? "rgba(247,240,237,0.45)" : "rgba(17,27,36,0.9)", on ? 14 : 6);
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
    const hint = mono(130, 404, "PREMI START O TOCCA UNA FOGLIA", "#A5B5C2", [0, 0.5], 12);
    this.tweens.add({ targets: hint, alpha: 0.35, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.plantBtn = this.buttons[1];
    this.plantLabel = (s) => this.plantBtn.setLabel(s);
    const off = PlantSensors.onChange(() => this.plantLabel(plantText()));
    this.events.once("shutdown", off);
    this.plantLabel(plantText());
    // riferimenti del progetto in basso a sinistra (al posto della pagina dei crediti)
    this.add.rectangle(130, 718, 32, 1, 0xf7f0ed, 0.45).setOrigin(0, 0.5).setDepth(22);
    this.add.text(130, 740, "Laboratorio di Sintesi", { fontFamily: FONT, fontSize: "15px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(0, 0.5).setDepth(22).setAlpha(0.8);
    this.add.text(130, 762, "Politecnico di Milano · BIODOM+", { fontFamily: FONT, fontSize: "13px", color: "#F7F0ED", resolution: 2 }).setOrigin(0, 0.5).setDepth(22).setAlpha(0.5);
    // le foglie scorrono le voci, START conferma
    const n = this.buttons.length;
    plantNav(this, { left: () => this.select((this.sel + n - 1) % n), right: () => this.select((this.sel + 1) % n) });
    this.input.keyboard.on("keydown-UP", () => this.select((this.sel + n - 1) % n));
    this.input.keyboard.on("keydown-DOWN", () => this.select((this.sel + 1) % n));
    this.input.keyboard.on("keydown-ENTER", () => this.buttons[this.sel].press());
  }

  // pulsante START del dispositivo: conferma la voce scelta con le foglie (all'inizio è GIOCA)
  onStart() {
    this.buttons?.[this.sel ?? 0]?.press();
  }

  update(time, delta) {
    const dt = delta / 1000;
    for (const s of this.smog ?? []) s.tilePositionX += (s.speed * dt) / 4;
    if (this.rays) {
      this.rays.setAlpha(0.42 + 0.18 * Math.sin(time / 2600));
      this.rays.x = 14 * Math.sin(time / 5200);
    }
    for (const m of this.motes ?? []) {
      m.x += dt * 6;
      m.y += Math.sin((time / 1000) * 0.6 + m.x * 0.01) * dt * 3;
      if (m.x > 1290) m.x = -10;
    }
  }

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

