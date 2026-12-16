import Phaser from "../phaser.js";
import { fadeIn, FONT, goTo, VIEW, controls, softPanel } from "../ui/hud.js";
import { setAmbient, Sfx } from "../systems/Sfx.js";
import { PlantSensors } from "../input/PlantSensors.js";
import { Bionomad, IDEAL } from "../systems/Bionomad.js";
import { bioKeys } from "../ui/BioPanel.js";
import { o2Bubbles } from "../ui/o2fx.js";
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
    real: ["PIANTA VERA", "Foglia destra · sinistra", "leaf", "both"],
    keys: ["TASTIERA", "Frecce → e ←", "key", ["←", "→"]],
    screen: ["SCHERMO", "Tieni premuto ▶ o ◀", "pad"]
  },
  {
    id: "circle",
    title: "Sali sul cerchio",
    text: "Il cerchio a terra indica dove andare. Quando ci sei sopra, l'azione parte da sola.",
    real: ["PIANTA VERA", "Foglia destra", "leaf", "right"],
    keys: ["TASTIERA", "Freccia →", "key", ["→"]],
    screen: ["SCHERMO", "Tieni premuto ▶", "pad"]
  },
  {
    id: "water",
    title: "Annaffia la pianta",
    text: "La terra è secca. Premi ACQUA una volta sola: con due la terra si allaga.",
    real: ["BIONOMAD", "Premi ACQUA 1 volta", "button", "drop"],
    keys: ["TASTIERA", "Premi R 1 volta", "key", ["R"]],
    screen: ["SCHERMO", "Tocca 1 volta", "tap"],
    lamp: "I"
  },
  {
    id: "air",
    title: "Pulisci l'aria",
    text: "L'aria nel vetro è viziata. Tieni premuto ARIA: la ventola gira finché non lo lasci.",
    real: ["BIONOMAD", "Tieni premuto ARIA", "button", "fan"],
    keys: ["TASTIERA", "Tieni premuto V", "key", ["V"]],
    screen: ["SCHERMO", "Tieni il dito qui", "tap"],
    lamp: "A"
  },
  {
    id: "light",
    title: "Regola la luce",
    text: "Gira la manopola LUCE e porta l'indicatore nella fascia chiara della barra.",
    real: ["BIONOMAD", "Gira la manopola LUCE", "knob", "sun"],
    keys: ["TASTIERA", "L più luce · K meno", "key", ["K", "L"]],
    screen: ["SCHERMO", "Tocca ◀ meno · più ▶", "turn"]
  },
  {
    id: "temp",
    title: "Scalda lo zaino",
    text: "Fuori fa freddo. Gira la manopola TEMP finché il display segna tra 17 e 25 °C.",
    real: ["BIONOMAD", "Gira la manopola TEMP", "knob", "temp"],
    keys: ["TASTIERA", "W più caldo · S freddo", "key", ["S", "W"]],
    screen: ["SCHERMO", "Tocca ◀ freddo · caldo ▶", "turn"]
  },
  {
    id: "start",
    title: "Pronto a partire",
    text: "Premi START per scegliere la città. Durante la partita START mette in pausa.",
    real: ["BIONOMAD", "Premi START", "button", "play"],
    keys: ["TASTIERA", "Premi INVIO", "key", ["INVIO"]],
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
    // due modi di dare il comando, affiancati: la pianta (o il BIONOMAD) e la tastiera
    const cw = (W - 56 - 16) / 2;
    [s.real, s.keys].forEach(([label, how, icon, extra], k) => this.chip(X + 28 + k * (cw + 16), Y + 156, cw, 60, label, how, icon, extra));
  }

  // un riquadro: icona disegnata, etichetta, gesto
  chip(x, y, w, h, label, how, icon, extra) {
    const g = this.add.graphics();
    // riquadro morbido: vetro più scuro, filo chiaro appena visibile
    g.fillStyle(C.night, 0.55);
    g.fillRoundedRect(x, y, w, h, 12);
    g.lineStyle(1, C.mineral, 0.15);
    g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, 12);
    this.ui.add(g);
    const key = tutIcon(this, icon, extra);
    const img = this.add.image(x + 12, y + h / 2, key).setOrigin(0, 0.5).setDisplaySize(this.textures.get(key).source[0].width / 2, 48);
    this.ui.add(img);
    const tx = x + 24 + img.displayWidth;
    this.ui.add(this.add.text(tx, y + 18, label, { fontFamily: MONO, fontSize: "11px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(0, 0.5).setAlpha(0.6));
    this.ui.add(this.add.text(tx, y + 40, how, { fontFamily: FONT, fontSize: "15px", fontStyle: "bold", color: HEX.cream, resolution: 2 }).setOrigin(0, 0.5));
  }

  // passo superato: la scheda lo dice, bollicine di O₂ dallo zaino, poi il passo dopo
  complete() {
    if (this.done) return;
    this.done = true;
    Sfx.confirm?.();
    this.titleT.setText(`${STEPS[this.i].title}  ✓`);
    // passo riuscito: il titolo respira, la teca si accende e le luci salgono dallo zaino
    this.tweens.killTweensOf(this.titleT);
    this.titleT.setScale(1);
    this.tweens.add({ targets: this.titleT, scale: 1.08, duration: 260, yoyo: true, ease: "Sine.easeInOut" });
    this.st.celebrate?.();
    this.bubbles();
    this.time.delayedCall(1100, () => {
      if (this.i < STEPS.length - 1) this.show(this.i + 1);
    });
  }

  bubbles() {
    const p = this.st.project(this.x, 1.5);
    o2Bubbles(this, p.x * VIEW.w, p.y * VIEW.h, { n: 11, depth: 1600, spread: 60, rise: 240 });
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

// icone dei comandi, disegnate su canvas (curve morbide, bianco minerale, piccolo alone)
// leaf: pianta in vaso con la foglia da toccare accesa; key: tasti veri con la lettera;
// button/knob: il comando del BIONOMAD con il suo simbolo (goccia, ventola, sole, termometro, play)
function tutIcon(scene, icon, extra) {
  const tag = `tut_${icon}_${Array.isArray(extra) ? extra.join("") : extra ?? ""}`;
  if (scene.textures.exists(tag)) return tag;
  const S = 2, H = 48 * S;
  const caps = icon === "key" ? (extra ?? ["?"]) : null;
  const capW = (t) => (t.length > 1 ? 30 + t.length * 9 : 34) * S;
  const W = caps ? caps.reduce((a, t) => a + capW(t), 0) + (caps.length - 1) * 6 * S + 8 * S : 52 * S;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const q = c.getContext("2d");
  const M = "#F7F0ED", DIM = "rgba(247,240,237,0.35)", NIGHT = "#111B24";
  q.lineCap = "round"; q.lineJoin = "round";
  const glow = (on) => { q.shadowColor = on ? "rgba(247,240,237,0.8)" : "transparent"; q.shadowBlur = on ? 10 * S : 0; };
  const rr = (x, y, w, h, r) => { q.beginPath(); q.moveTo(x + r, y); q.arcTo(x + w, y, x + w, y + h, r); q.arcTo(x + w, y + h, x, y + h, r); q.arcTo(x, y + h, x, y, r); q.arcTo(x, y, x + w, y, r); q.closePath(); };
  const cx = W / 2, cy = H / 2;
  if (icon === "leaf") {
    // vaso
    q.fillStyle = DIM; q.beginPath(); q.moveTo(cx - 11 * S, cy + 8 * S); q.lineTo(cx + 11 * S, cy + 8 * S); q.lineTo(cx + 8 * S, cy + 21 * S); q.lineTo(cx - 8 * S, cy + 21 * S); q.closePath(); q.fill();
    q.strokeStyle = M; q.lineWidth = 2 * S; q.beginPath(); q.moveTo(cx, cy + 8 * S); q.quadraticCurveTo(cx - 1 * S, cy - 4 * S, cx, cy - 12 * S); q.stroke();
    const leaf = (sd, on) => {
      glow(on); q.fillStyle = on ? M : DIM;
      q.beginPath(); q.moveTo(cx, cy - 2 * S);
      q.quadraticCurveTo(cx + sd * 8 * S, cy - 18 * S, cx + sd * 22 * S, cy - 12 * S);
      q.quadraticCurveTo(cx + sd * 14 * S, cy + 2 * S, cx, cy - 2 * S); q.fill(); glow(false);
      q.strokeStyle = on ? "rgba(17,27,36,0.45)" : "rgba(17,27,36,0.3)"; q.lineWidth = 1.2 * S;
      q.beginPath(); q.moveTo(cx + sd * 2 * S, cy - 3 * S); q.quadraticCurveTo(cx + sd * 11 * S, cy - 10 * S, cx + sd * 19 * S, cy - 11 * S); q.stroke();
    };
    leaf(-1, extra === "both"); leaf(1, true);
    // germoglio in cima
    q.fillStyle = M; q.beginPath(); q.ellipse(cx, cy - 14 * S, 3 * S, 4 * S, 0, 0, 7); q.fill();
  } else if (icon === "key") {
    let x = 4 * S;
    for (const t of caps) {
      const w = capW(t), y = 6 * S, h = 36 * S;
      // tasto: corpo con lo spessore sotto, faccia chiara, lettera scura
      q.fillStyle = DIM; rr(x, y + 4 * S, w, h, 7 * S); q.fill();
      glow(true); q.fillStyle = M; rr(x, y, w, h - 2 * S, 7 * S); q.fill(); glow(false);
      q.fillStyle = NIGHT; q.font = `bold ${(t.length > 1 ? 11 : 17) * S}px Archivo, Arial, sans-serif`; q.textAlign = "center"; q.textBaseline = "middle";
      q.fillText(t, x + w / 2, y + h / 2 - 1 * S);
      x += w + 6 * S;
    }
  } else {
    // comando del BIONOMAD: pulsante tondo o manopola con il simbolo dentro
    const R = 19 * S;
    q.fillStyle = "rgba(247,240,237,0.12)"; q.beginPath(); q.arc(cx, cy, R + 3 * S, 0, 7); q.fill();
    glow(true); q.fillStyle = M; q.beginPath(); q.arc(cx, cy, R, 0, 7); q.fill(); glow(false);
    if (icon === "knob") {
      // tacche attorno e indice della manopola
      q.strokeStyle = NIGHT; q.lineWidth = 1.6 * S;
      for (let i = 0; i < 7; i++) { const a = Math.PI * (0.75 + i * 0.25); q.beginPath(); q.moveTo(cx + Math.cos(a) * R * 0.78, cy + Math.sin(a) * R * 0.78); q.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92); q.stroke(); }
      q.lineWidth = 2.4 * S; q.beginPath(); q.moveTo(cx, cy); q.lineTo(cx + R * 0.42, cy - R * 0.42); q.stroke();
    }
    q.fillStyle = NIGHT; q.strokeStyle = NIGHT; q.lineWidth = 2 * S;
    const k = icon === "knob" ? 0.55 : 1;
    q.save(); q.translate(cx, cy + (icon === "knob" ? 5 * S : 0)); q.scale(k, k);
    if (extra === "drop") { q.beginPath(); q.moveTo(0, -11 * S); q.quadraticCurveTo(9 * S, 1 * S, 7 * S, 5 * S); q.arc(0, 4 * S, 7 * S, 0.1, Math.PI - 0.1); q.quadraticCurveTo(-9 * S, 1 * S, 0, -11 * S); q.fill(); }
    else if (extra === "fan") { for (let i = 0; i < 3; i++) { q.save(); q.rotate(i * 2.094); q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(10 * S, -3 * S, 9 * S, -10 * S); q.quadraticCurveTo(2 * S, -9 * S, 0, 0); q.fill(); q.restore(); } q.fillStyle = M; q.beginPath(); q.arc(0, 0, 2.2 * S, 0, 7); q.fill(); }
    else if (extra === "sun") { q.beginPath(); q.arc(0, 0, 5 * S, 0, 7); q.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; q.beginPath(); q.moveTo(Math.cos(a) * 8 * S, Math.sin(a) * 8 * S); q.lineTo(Math.cos(a) * 11 * S, Math.sin(a) * 11 * S); q.stroke(); } }
    else if (extra === "temp") { rr(-3 * S, -12 * S, 6 * S, 16 * S, 3 * S); q.stroke(); q.beginPath(); q.arc(0, 7 * S, 5 * S, 0, 7); q.fill(); q.fillRect(-1 * S, -4 * S, 2 * S, 10 * S); }
    else { q.beginPath(); q.moveTo(-5 * S, -9 * S); q.lineTo(-5 * S, 9 * S); q.lineTo(9 * S, 0); q.closePath(); q.fill(); }
    q.restore();
  }
  c._noFilm = true;
  scene.textures.addCanvas(tag, c);
  return tag;
}
