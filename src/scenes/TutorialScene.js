import Phaser from "../phaser.js";
import { fadeIn, FONT, goTo, VIEW, controls, softPanel } from "../ui/hud.js";
import { setAmbient, Sfx } from "../systems/Sfx.js";
import { PlantSensors } from "../input/PlantSensors.js";
import { Bionomad, IDEAL } from "../systems/Bionomad.js";
import { bioKeys } from "../ui/BioPanel.js";
import { getStreet3D, mount3D } from "../world/street3d.js";

// Tutorial giocato: sulla via 3D di Milano il personaggio fa davvero ogni gesto del gioco.
// Una scheda nello stile del prototipo spiega il passo e mostra la corrispondenza tra i tre modi
// di comandare: la pianta / il BIONOMAD veri, la tastiera, lo schermo (che si può toccare).
// Ogni passo finisce solo quando il comando viene dato davvero.

// palette biodom in stile Limbo: vetro scuro, testo minerale, nessun colore acceso
const C = { teal: 0x1c2b39, night: 0x111b24, cream: 0xf7f0ed, lime: 0xf7f0ed, coral: 0xf7f0ed, slate: 0x547a97, mineral: 0xf7f0ed };
const HEX = { teal: "#1C2B39", night: "#111B24", cream: "#F7F0ED", lime: "#F7F0ED", coral: "#A5B5C2" };
const MONO = '"Roboto Mono", ui-monospace, monospace';

const START_X = 20; // metri della via: si parte poco prima della fermata del bus
const CIRCLE_X = 32; // il cerchio a terra della fermata
const SPEED = 3.4; // m/s, più piano che in partita

// i passi: per ognuno i tre modi di dare il comando
const STEPS = [
  {
    id: "walk",
    title: "Cammina",
    text: "Tocca la foglia destra della pianta per andare avanti, quella sinistra per tornare indietro.",
    real: ["PIANTA VERA", "Foglia destra · sinistra", "leaf"],
    keys: ["TASTIERA", "Frecce → e ←", "key"],
    screen: ["SCHERMO", "Tieni premuto ▶ o ◀", "pad"]
  },
  {
    id: "circle",
    title: "Sali sul cerchio",
    text: "Il cerchio a terra indica dove andare. Quando ci sei sopra, l'azione parte da sola.",
    real: ["PIANTA VERA", "Foglia destra", "leaf"],
    keys: ["TASTIERA", "Freccia →", "key"],
    screen: ["SCHERMO", "Tieni premuto ▶", "pad"]
  },
  {
    id: "water",
    title: "Annaffia la pianta",
    text: "La terra è secca. Premi ACQUA una volta sola: con due la terra si allaga.",
    real: ["BIONOMAD", "Premi ACQUA 1 volta", "button"],
    keys: ["TASTIERA", "Premi R 1 volta", "key"],
    screen: ["SCHERMO", "Tocca 1 volta", "tap"],
    lamp: "I"
  },
  {
    id: "air",
    title: "Pulisci l'aria",
    text: "L'aria nel vetro è viziata. Tieni premuto ARIA: la ventola gira finché non lo lasci.",
    real: ["BIONOMAD", "Tieni premuto ARIA", "button"],
    keys: ["TASTIERA", "Tieni premuto V", "key"],
    screen: ["SCHERMO", "Tieni il dito qui", "tap"],
    lamp: "A"
  },
  {
    id: "light",
    title: "Regola la luce",
    text: "Gira la manopola LUCE e porta l'indicatore nella fascia chiara della barra.",
    real: ["BIONOMAD", "Gira la manopola LUCE", "knob"],
    keys: ["TASTIERA", "L più luce · K meno", "key"],
    screen: ["SCHERMO", "Tocca ◀ meno · più ▶", "turn"]
  },
  {
    id: "temp",
    title: "Scalda lo zaino",
    text: "Fuori fa freddo. Gira la manopola TEMP finché il display segna tra 17 e 25 °C.",
    real: ["BIONOMAD", "Gira la manopola TEMP", "knob"],
    keys: ["TASTIERA", "W più caldo · S freddo", "key"],
    screen: ["SCHERMO", "Tocca ◀ freddo · caldo ▶", "turn"]
  },
  {
    id: "start",
    title: "Pronto a partire",
    text: "Premi START per scegliere la città. Durante la partita START mette in pausa.",
    real: ["BIONOMAD", "Premi START", "button"],
    keys: ["TASTIERA", "Premi INVIO", "key"],
    screen: ["SCHERMO", "Tocca qui", "tap"],
    lamp: "S"
  }
];

export class TutorialScene extends Phaser.Scene {
  constructor() {
    super("TutorialScene");
  }

  create(data) {
    this._leaving = false;
    this.next = data?.next ?? "MenuScene";
    fadeIn(this, 300);
    setAmbient(null);
    // la via 3D sotto, Phaser trasparente sopra con la sola interfaccia
    this.st = getStreet3D("milano");
    this.v3 = mount3D(this.game, this.st);
    this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
    this.st.setView(null);
    this.st.pose(null);
    this.st.setLeg(START_X, CIRCLE_X);
    this.events.once("shutdown", () => {
      this.st.pose(null);
      this.st.setView(null);
      this.v3.hide();
    });
    this.x = START_X;
    this.vel = 0;
    // lo zaino parte con la terra secca, l'aria viziata, la luce spenta e il freddo fuori
    Bionomad.reset({ out: 6 });
    Object.assign(Bionomad.state, { water: 0.18, air: 0.3 });
    Bionomad.sim.lightKnob = 0;
    Bionomad.sim.knob = 0.5;
    this.bio = { open: false, step: null, lightDir: 0, knobDir: 0 };
    this.bioTick = bioKeys(this);
    this.pad = controls(this, { action: false });
    this.ui = this.add.container(0, 0).setDepth(1500);
    this.fx = this.add.graphics().setDepth(1600);
    this.gauge = this.add.graphics().setDepth(1550);
    this.gaugeText = this.add.text(640, 0, "", { fontFamily: MONO, fontSize: "14px", fontStyle: "bold", color: HEX.cream, resolution: 2 }).setOrigin(0.5).setDepth(1551);
    this.skipBtn();
    this.input.keyboard.on("keydown-ENTER", () => this.onStart());
    this.input.keyboard.on("keydown-ESC", () => goTo(this, "MenuScene"));
    this.show(0);
  }

  // START (sul Bionomad, INVIO, o il riquadro dello schermo): all'ultimo passo si parte,
  // prima salta il tutorial (come il tasto SALTA)
  onStart() {
    if (this._leaving) return;
    Sfx.confirm?.();
    goTo(this, this.next);
  }

  skipBtn() {
    const x = VIEW.w - 214, y = VIEW.h - 74;
    const g = this.add.graphics().setDepth(1700);
    // vetro scuro con filo chiaro, come gli altri pannelli (niente ombra piena da stampa)
    softPanel(g, x, y, 180, 48, { alpha: 0.82, r: 24, glow: false });
    this.add.text(x + 90, y + 24, "SALTA ▶▶", { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(0.5).setDepth(1701);
    this.add.zone(x, y, 180, 48).setOrigin(0).setInteractive({ useHandCursor: true }).setDepth(1702).on("pointerup", () => this.onStart());
  }

  // la scheda del passo, in alto (il personaggio resta libero in basso)
  show(i) {
    this.i = i;
    const s = STEPS[i];
    this.stepT = 0;
    this.okT = 0;
    this.done = false;
    this.lampNow = s.lamp ?? "S";
    this.bio = { open: ["water", "air", "light", "temp"].includes(s.id), step: { goal: s.id }, lightDir: 0, knobDir: 0 };
    this._simIrr = false;
    this._simAir = false;
    this.ui.removeAll(true);
    const W = 860, X = (VIEW.w - W) / 2, Y = 26, H = 236;
    const g = this.add.graphics();
    // stile Limbo: vetro scuro nella nebbia con alone di luce, nessuna ombra piena
    softPanel(g, X, Y, W, H, { fill: C.teal, alpha: 0.88, r: 20 });
    this.ui.add(g);
    this.ui.add(this.add.text(X + 28, Y + 24, `TUTORIAL · ${i + 1}/${STEPS.length}`, { fontFamily: MONO, fontSize: "13px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(0, 0.5).setAlpha(0.6));
    // pallini di avanzamento: fatti pieni, quello attuale con un alone, gli altri appena accennati
    for (let k = 0; k < STEPS.length; k++) {
      const d = this.add.graphics();
      const dx = X + W - 34 - (STEPS.length - 1 - k) * 18, dy = Y + 24;
      if (k === i) {
        d.fillStyle(C.mineral, 0.15);
        d.fillCircle(dx, dy, 9);
      }
      d.fillStyle(C.mineral, k <= i ? 1 : 0.25);
      d.fillCircle(dx, dy, k === i ? 5 : 4);
      this.ui.add(d);
    }
    this.titleT = this.add.text(X + 28, Y + 62, s.title, { fontFamily: FONT, fontSize: "38px", fontStyle: "bold", color: HEX.lime, resolution: 2 }).setOrigin(0, 0.5);
    this.ui.add(this.titleT);
    this.ui.add(this.add.text(X + 28, Y + 96, s.text, { fontFamily: FONT, fontSize: "18px", color: "#F7F0ED", wordWrap: { width: W - 56 }, lineSpacing: 4, resolution: 2 }).setOrigin(0, 0).setAlpha(0.8));
    // i tre modi di dare il comando, affiancati
    const cw = (W - 56 - 2 * 16) / 3;
    [s.real, s.keys, s.screen].forEach(([label, how, icon], k) => this.chip(X + 28 + k * (cw + 16), Y + 156, cw, 60, label, how, icon, k === 2));
  }

  // un riquadro: etichetta, icona, gesto. Il riquadro SCHERMO è anche un tasto vero.
  chip(x, y, w, h, label, how, icon, touch) {
    const g = this.add.graphics();
    // riquadro morbido: vetro più scuro, filo chiaro appena visibile
    g.fillStyle(C.night, 0.55);
    g.fillRoundedRect(x, y, w, h, 12);
    g.lineStyle(1, C.mineral, 0.15);
    g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, 12);
    const ix = x + 32, iy = y + h / 2;
    g.fillStyle(C.lime, 1);
    g.lineStyle(2, C.lime, 1);
    if (icon === "leaf") {
      g.fillEllipse(ix, iy, 34, 16);
      g.lineStyle(2, C.night, 1);
      g.lineBetween(ix - 14, iy, ix + 14, iy);
    } else if (icon === "key") {
      g.fillRoundedRect(ix - 16, iy - 14, 32, 28, 5);
      g.fillStyle(C.night, 1);
      g.fillRoundedRect(ix - 12, iy - 11, 24, 18, 3);
    } else if (icon === "button") {
      g.fillStyle(C.mineral, 0.12);
      g.fillCircle(ix, iy, 20);
      g.fillStyle(C.mineral, 0.9);
      g.fillCircle(ix, iy, 11);
      g.lineStyle(1.5, C.mineral, 0.6);
      g.strokeCircle(ix, iy, 16);
    } else if (icon === "knob") {
      g.strokeCircle(ix, iy, 15);
      g.fillCircle(ix, iy, 9);
      g.lineStyle(3, C.night, 1);
      g.lineBetween(ix, iy, ix + 6, iy - 6);
    } else {
      g.strokeRoundedRect(ix - 18, iy - 14, 36, 28, 5);
      g.fillTriangle(ix - 5, iy - 7, ix - 5, iy + 7, ix + 7, iy);
    }
    this.ui.add(g);
    this.ui.add(this.add.text(x + 62, y + 18, label, { fontFamily: MONO, fontSize: "11px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(0, 0.5).setAlpha(0.6));
    this.ui.add(this.add.text(x + 62, y + 40, how, { fontFamily: FONT, fontSize: "15px", fontStyle: "bold", color: HEX.cream, resolution: 2 }).setOrigin(0, 0.5));
    if (!touch) return;
    const id = STEPS[this.i].id;
    const z = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    this.ui.add(z);
    // tocco sul riquadro = lo stesso comando del dispositivo
    const left = (p) => p.x < x + w / 2;
    z.on("pointerdown", (p) => {
      if (id === "water") this._simIrr = true;
      else if (id === "air") this._simAir = true;
      else if (id === "light") this.bio.lightDir = left(p) ? -1 : 1;
      else if (id === "temp") this.bio.knobDir = left(p) ? -1 : 1;
      else if (id === "start") this.onStart();
      else if (id === "walk" || id === "circle") this.pad.st.right = true;
    });
    const up = () => {
      this._simIrr = false;
      this._simAir = false;
      this.bio.lightDir = 0;
      this.bio.knobDir = 0;
      this.pad.st.right = false;
    };
    z.on("pointerup", up);
    z.on("pointerout", up);
  }

  // passo superato: la scheda lo dice, bollicine di O₂ dallo zaino, poi il passo dopo
  complete() {
    if (this.done) return;
    this.done = true;
    Sfx.confirm?.();
    this.titleT.setText(`${STEPS[this.i].title}  ✓`);
    this.bubbles();
    this.time.delayedCall(1100, () => {
      if (this.i < STEPS.length - 1) this.show(this.i + 1);
    });
  }

  bubbles() {
    const p = this.st.project(this.x, 1.5);
    for (let k = 0; k < 10; k++) {
      const b = this.add.circle(p.x * VIEW.w + (Math.random() - 0.5) * 60, p.y * VIEW.h, 4 + Math.random() * 5, C.lime).setDepth(1600).setAlpha(0.95);
      this.tweens.add({ targets: b, y: b.y - 120 - Math.random() * 120, x: b.x + (Math.random() - 0.5) * 70, alpha: 0, duration: 1300 + Math.random() * 700, delay: k * 60, onComplete: () => b.destroy() });
    }
  }

  // barra di una manopola sotto lo zaino, con la fascia buona in lime
  drawGauge(v, lo, hi, label) {
    const g = this.gauge;
    g.clear();
    const W = 420, X = (VIEW.w - W) / 2, Y = 300;
    // barra sottile e arrotondata: la fascia buona è una luce soffusa, il cursore un punto luminoso
    softPanel(g, X - 18, Y - 16, W + 36, 64, { fill: C.night, alpha: 0.7, r: 16, glow: false, rim: false });
    g.fillStyle(C.slate, 0.6);
    g.fillRoundedRect(X, Y + 3, W, 8, 4);
    for (let k = 3; k >= 1; k--) {
      g.fillStyle(C.mineral, 0.08);
      g.fillRoundedRect(X + lo * W - k * 3, Y + 3 - k * 3, (hi - lo) * W + k * 6, 8 + k * 6, 4 + k * 3);
    }
    g.fillStyle(C.mineral, 0.55);
    g.fillRoundedRect(X + lo * W, Y + 3, (hi - lo) * W, 8, 4);
    const cx = X + Phaser.Math.Clamp(v, 0, 1) * W;
    g.fillStyle(C.mineral, 0.18);
    g.fillCircle(cx, Y + 7, 13);
    g.fillStyle(C.mineral, 1);
    g.fillCircle(cx, Y + 7, 7);
    this.gaugeText.setPosition(640, Y + 32).setText(label).setVisible(true);
  }

  update(time, delta) {
    if (!this.st) return;
    this.v3.sync();
    const dt = Math.min(delta, 50) / 1000;
    const real = Math.min(delta, 250) / 1000; // tempo vero per i controlli tenuti (vale anche a pochi fps)
    const s = STEPS[this.i];
    this.stepT += dt;
    this.bioTick(delta);
    Bionomad.update(delta);
    // camminare solo nei primi due passi; poi il personaggio è fermo sul cerchio
    const walking = s.id === "walk" || s.id === "circle";
    const dir = walking ? this.pad.poll().dir : 0;
    this.pad.setVisible(walking);
    this.vel += (dir * SPEED - this.vel) * Math.min(1, real * 6);
    this.x = Phaser.Math.Clamp(this.x + this.vel * real, START_X - 4, CIRCLE_X);
    if (s.id === "walk" && !this.done && this.x > START_X + 4) this.complete();
    if (s.id === "circle" && !this.done && this.x >= CIRCLE_X - 0.25) {
      // arrivato sul cerchio: si ferma, si gira di spalle e la camera va sullo zaino
      this.x = CIRCLE_X;
      this.vel = 0;
      this.st.pose("back");
      this.st.viewTo({ pack: true });
      this.complete();
    }
    const b = Bionomad.state, pu = Bionomad.pulse;
    this.gauge.clear();
    this.gaugeText.setVisible(false);
    if (!this.done) {
      if (s.id === "water") {
        if (this._irr0 === undefined) this._irr0 = pu.irrPresses;
        this.drawGauge(b.water, IDEAL.wMin, IDEAL.wMax, `TERRA ${Math.round(b.water * 100)}%`);
        if (pu.irrPresses > this._irr0) this.complete();
      } else if (s.id === "air") {
        this.drawGauge(b.air, IDEAL.aMin, 1, `ARIA ${Math.round(b.air * 100)}%`);
        if (b.venting) this.okT += real;
        if (this.okT > 1.2) this.complete();
      } else if (s.id === "light") {
        this.drawGauge(b.lightLvl, IDEAL.lMin, IDEAL.lMax, `LUCE ${Math.round(b.lightLvl * 100)}%`);
        this.okT = Bionomad.lightOk() ? this.okT + real : 0;
        if (this.okT > 0.8) this.complete();
      } else if (s.id === "temp") {
        const t = b.temp, lo = (IDEAL.tMin + 10) / 50, hi = (IDEAL.tMax + 10) / 50;
        this.drawGauge((t + 10) / 50, lo, hi, `ZAINO ${t.toFixed(1)} °C · FUORI ${b.out} °C`);
        this.okT = Bionomad.tempOk() ? this.okT + real : 0;
        if (this.okT > 1) this.complete();
      }
    }
    if (s.id !== "water") this._irr0 = undefined;
    this.st.frame(dt, this.x, this.vel);
  }
}
