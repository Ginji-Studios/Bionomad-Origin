import Phaser from "../phaser.js";
import { tr } from "../config/i18n.js";
import { Sfx, setAmbient } from "../systems/Sfx.js";
import { getOrigin } from "../config/origins.js";
import { getRun } from "../systems/RunManager.js";
import { Hero25 } from "../entities/Hero25.js";
import { getStreet3D, mount3D } from "../world/street3d.js";
import { fadeIn, goTo, txt, VIEW } from "../ui/hud.js";

const FEET = 764;
const BAR = 84; // altezza delle bande da cinema
const NIGHT = 0x16080f; // notte del brand: bande e stanza al buio

// cutscene finale nella casa 3D: rientra, posa il BIONOMAD sull'hub (in carica), va verso il
// divano, le luci si abbassano e resta accesa solo la pianta; poi il riepilogo
export class OutroScene extends Phaser.Scene {
  constructor() {
    super("OutroScene");
  }

  init(data) {
    // inside: la giornata finisce già in casa (niente rientro dalla porta)
    this.inside = Boolean(data?.inside);
    this.wasNight = Boolean(data?.night);
  }

  create() {
    this._leaving = false;
    this.done = false;
    setAmbient(null);
    const run = getRun(this.registry);
    this.o2 = run?.oxygen ?? 1;
    const origin = getOrigin(this.registry);
    this.city = origin.id;
    // l'interfaccia (bande, didascalie) è disegnata dalla stessa camera: niente zoom 2D
    this.st = getStreet3D(origin.id);
    this.view3d = mount3D(this.game, this.st);
    this.room = this.st.room("home");
    this.points = this.room.points;
    this.events.once("shutdown", () => { this.st.room(null); this.view3d.hide(); });
    this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
    // fine giornata davanti alla finestra: la città di notte, il BIONOMAD in carica alle spalle
    this.sofaX = Math.round(11 * this.room.ppm);
    this.night = this.add.rectangle(0, 0, VIEW.w, VIEW.h, NIGHT, 1).setAlpha(0).setOrigin(0).setDepth(800);

    const startX = this.inside ? Math.min(this.points.door - 150, this.points.hub + 330) : this.points.door;
    this.walker = new Hero25(this, startX, FEET, { sound: true, speed: 95 });
    this.walker.img.setVisible(false);
    this.walker.shadow.setVisible(false);
    this.walker.facing = -1;
    this.walker.maxX = this.points.door + 10;
    this.walker.screen = () => this.screenAt(this.walker.x, 2.6);
    this.st.frame(0, this.room.toM(startX), 0);
    this.st.snap();
    if (!this.inside) {
      // rientra: la porta si apre, lui esce dal vano illuminato e chiude alle spalle
      this.walker.frozen = true;
      this.st.heroVisible(false);
      // inquadratura d'apertura: la stanza al buio vista dall'angolo, la porta al centro
      const dm = this.room.toM(this.points.door);
      this.st.viewTo({ x: dm - 4.5, y: 2.4, z: 6.4, lx: dm - 0.5, ly: 1.5, lz: -3.5, drift: 0.3 });
      this.time.delayedCall(700, () => this.st.doorIn(() => {
        this.walker.frozen = false;
        this.doorClosed = true;
      }));
      this.time.delayedCall(2600, () => this.st.viewTo(null));
    } else this.doorClosed = true;
    // sera: la stanza è già in penombra (di notte ancora di più)
    this.night.setAlpha(this.wasNight ? 0.42 : 0.28);
    // la luce della pianta: alone che resta acceso quando la stanza si spegne
    this.glow = this.add.image(0, 0, glowTexture(this)).setDepth(810).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);

    this.buildUi();
    fadeIn(this, 700);
    this.phase = "in";
    this.target = this.points.hub + 70;
    this.caption(this.wasNight ? "03:20 · DI NUOVO A DORMIRE" : this.inside ? "21:40 · FINE SERATA" : "21:40 · RIENTRO A CASA");
    this.input.on("pointerup", () => this.finish());
    this.input.keyboard.on("keydown-ENTER", () => this.finish());
    this.input.keyboard.on("keydown-ESC", () => this.finish());
  }

  screenAt(px, y) {
    const p = this.st.project(this.room.toM(px), y);
    return { x: p.x * VIEW.w, y: p.y * VIEW.h };
  }

  // bande nere che entrano dall'alto e dal basso, didascalia e "tocca per saltare"
  ui$(go) {
    return go;
  }

  buildUi() {
    // bande alte quanto metà schermo: entrano per BAR px, alla fine si chiudono del tutto
    const top = this.ui$(this.add.rectangle(0, -VIEW.h / 2, VIEW.w, VIEW.h / 2, NIGHT, 1).setOrigin(0).setDepth(3000));
    const bot = this.ui$(this.add.rectangle(0, VIEW.h, VIEW.w, VIEW.h / 2, NIGHT, 1).setOrigin(0).setDepth(3000));
    this.barTop = top;
    this.barBot = bot;
    this.tweens.add({ targets: top, y: BAR - VIEW.h / 2, duration: 700, ease: "Cubic.easeOut" });
    this.tweens.add({ targets: bot, y: VIEW.h - BAR, duration: 700, ease: "Cubic.easeOut" });
    const line = this.ui$(this.add.graphics().setDepth(3001));
    line.fillStyle(0x7d909f, 1);
    line.fillRect(40, VIEW.h - BAR / 2 - 1, 6, 6);
    this.cap = this.ui$(txt(this, 60, VIEW.h - BAR / 2 + 2, "", { size: 24, color: "#E6E9E5", origin: [0, 0.5] }).setDepth(3001));
    this.ui$(txt(this, VIEW.w - 40, BAR / 2, "TOCCA PER SALTARE", { size: 16, color: "#8C9893", origin: [1, 0.5] }).setDepth(3001));
    this.ui$(txt(this, 40, BAR / 2, "FINE GIORNATA", { size: 16, color: "#8C9893", origin: [0, 0.5] }).setDepth(3001));
  }

  caption(text) {
    // tradotta prima di scriverla lettera per lettera
    text = tr(text);
    this.capEv?.remove();
    let i = 0;
    this.cap.setText("");
    this.capEv = this.time.addEvent({
      delay: 32,
      repeat: text.length - 1,
      callback: () => {
        i++;
        this.cap.setText(text.slice(0, i));
      }
    });
  }

  update(time, delta) {
    if (!this.walker) return;
    if (this.phase === "in") {
      this.walker.update(-1, delta);
      // passato il vano, la porta si richiude alle sue spalle
      if (this.walker.x <= this.target) this.unpack();
    } else if (this.phase === "sofa") {
      this.walker.update(-1, delta);
      if (this.walker.x <= this.sofaX) this.phase = "stop";
    } else if (this.phase === "stop") {
      this.walker.update(0, delta);
      if (Math.abs(this.walker.vx) < 1) this.sitDown();
    } else this.walker.update(0, delta);
    this.view3d.sync();
    this.st.frame(Math.min(delta, 50) / 1000, this.room.toM(this.walker.x), this.walker.vx / this.room.ppm);
    // mentre è in carica, la pianta sull'hub rilascia ossigeno
    if (this.charging) {
      const h = this.screenAt(this.points.hub, 1.6);
      this.glow.setPosition(h.x, h.y).setScale(1 + Math.sin(time / 520) * 0.05);
      if ((this.chargeMs -= delta) <= 0) {
        this.chargeMs = 380;
        const b = this.add.circle(h.x - 8 + Math.random() * 16, h.y - 10, 1.6 + Math.random() * 1.4, Math.random() < 0.7 ? 0xeeebdf : 0xe9ea9f, 0.9).setDepth(820);
        this.tweens.add({ targets: b, y: b.y - 70 - Math.random() * 50, x: b.x + (Math.random() - 0.5) * 24, alpha: 0, duration: 1600, ease: "Sine.easeOut", onComplete: () => b.destroy() });
      }
    }
  }

  // si toglie lo zaino e lo appoggia sull'hub: la camera si avvicina
  unpack() {
    this.phase = "unpack";
    this.walker.frozen = true;
    this.walker.update(0, 16);
    const hm = this.room.toM(this.points.hub);
    this.st.viewTo({ x: hm + 1.8, y: 2.1, z: 5.2, lx: hm + 0.4, ly: 1.4, lz: -1.5, drift: 0.25 });
    this.caption("BIONOMAD SULL'HUB · IN RICARICA");
    this.time.delayedCall(700, () => {
      this.st.bare(true);
      this.walker.setBare?.(true);
      Sfx.attach();
      this.charging = true;
      this.chargeMs = 0;
      this.tweens.add({ targets: this.glow, alpha: 0.6, duration: 900 });
    });
    this.time.delayedCall(1900, () => {
      // controcampo: si allarga l'inquadratura e lui va verso il divano
      this.st.viewTo(null);
      this.walker.frozen = false;
      this.phase = "sofa";
      this.caption(`OSSIGENO A FINE GIORNATA · ${Math.round(this.o2 * 100)}%`);
    });
  }

  // davanti alla finestra: si gira e guarda fuori, la camera gli sta alle spalle
  sitDown() {
    this.phase = "sit";
    const sm = this.room.toM(this.sofaX);
    this.st.pose("back");
    this.st.viewTo({ x: sm + 1.2, y: 2.3, z: 4.6, lx: sm - 0.2, ly: 2.2, lz: -4.6, drift: 0.35 });
    this.caption("LA CITTÀ RESPIRA ANCORA. ANCHE GRAZIE A TE.");
    this.time.delayedCall(2200, () => this.lightsOut());
  }

  // le luci si abbassano, resta accesa solo la pianta; poi il riepilogo
  lightsOut() {
    this.time.delayedCall(500, () => {
      Sfx.blip?.();
      this.caption("BUONANOTTE. DOMANI SI RIPARTE.");
      Sfx.win?.();
      this.tweens.add({ targets: this.night, alpha: 0.62, duration: 1800, ease: "Sine.easeInOut" });
      this.tweens.add({ targets: this.glow, alpha: 1, duration: 1800 });
      // si allarga: la stanza al buio, la pianta che brilla sull'hub, lui alla finestra
      this.time.delayedCall(1900, () => {
        const sm = this.room.toM(this.sofaX), hm = this.room.toM(this.points.hub);
        this.st.viewTo({ x: (sm + hm) / 2, y: 2.8, z: 8.6, lx: (sm + hm) / 2, ly: 1.7, lz: -2, drift: 0.5 });
      });
      this.time.delayedCall(3600, () => {
        this.caption("O₂RIGIN · GIORNATA COMPLETATA");
        this.tweens.add({ targets: this.barTop, y: -40, duration: 1400, ease: "Cubic.easeInOut" });
        this.tweens.add({ targets: this.barBot, y: VIEW.h / 2 + 40, duration: 1400, ease: "Cubic.easeInOut" });
      });
      this.time.delayedCall(5400, () => this.finish());
    });
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.charging = false;
    
    goTo(this, "EndScene", { result: "win", quiet: true });
  }
}

// alone della pianta: sfumatura radiale morbida nei blu del brand
function glowTexture(scene) {
  const key = "outro_glow2";
  if (scene.textures.exists(key)) return key;
  const R = 120;
  const c = document.createElement("canvas");
  c.width = R * 2;
  c.height = R * 2;
  const X = c.getContext("2d");
  const gr = X.createRadialGradient(R, R, 0, R, R, R);
  gr.addColorStop(0, "rgba(190,214,240,0.75)");
  gr.addColorStop(0.35, "rgba(127,166,227,0.38)");
  gr.addColorStop(1, "rgba(127,166,227,0)");
  X.fillStyle = gr;
  X.fillRect(0, 0, R * 2, R * 2);
  scene.textures.addCanvas(key, c);
  return key;
}
