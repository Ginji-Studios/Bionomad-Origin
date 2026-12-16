import Phaser from "../phaser.js";
import { Sfx, setAmbient } from "../systems/Sfx.js";
import { getOrigin } from "../config/origins.js";
import { currentEvent } from "../systems/RunManager.js";
import { Hero25 } from "../entities/Hero25.js";
import { getStreet3D, mount3D } from "../world/street3d.js";
import { brackets, C, fadeIn, FONT, goTo, softPanel, VIEW } from "../ui/hud.js";
import { o2Bubbles } from "../ui/o2fx.js";

const FEET = 764;
// limite annuale di PM2.5 raccomandato dall'OMS (linee guida 2021), in µg/m³
const WHO_PM25 = 5;
const INK = "#1C2B39";
const PAPER = 0xf7f0ed;
const MUTED = "rgba(247,240,237,0.6)";

// testi della cutscene (pronti per la traduzione)
const TXT = {
  chapters: ["NOTIZIE DEL MATTINO", "PRONTI PER USCIRE", "INDOSSA IL BIONOMAD"],
  confirm: "CONFERMA ▶",
  start: "CONFERMA per iniziare la giornata",
  masthead: "LA GAZZETTA DELL'ARIA",
  edition: (city) => `Edizione di ${city}  ·  bollettino del mattino (simulazione)`,
  pmLabel: "PM2.5 OGGI",
  whoLabel: "limite OMS",
  times: (k) => (k < 1 ? "sotto il limite OMS" : `${k.toFixed(k < 10 ? 1 : 0).replace(".", ",")}× il limite OMS`),
  advice: "Consiglio del giorno: fuori casa respira solo con il BIONOMAD.",
  news: {
    reykjavik: ["Reykjavík respira, per ora", "Aria quasi pulita, ma il vento porta polveri dal continente. Meglio non rischiare."],
    milano: ["Milano sotto la cappa di smog", "Traffico e riscaldamenti tengono le polveri sottili alte su tutta la città."],
    delhi: ["Nuova Delhi, aria irrespirabile", "Allerta massima: smog fitto dall'alba, scuole chiuse e visibilità ridotta."]
  },
  moans: {
    reykjavik: ["Un'altra giornata là fuori…", "Aria quasi pulita… quasi. Lo zaino lo porto lo stesso."],
    milano: ["Un'altra giornata nello smog…", "Cappotto, sciarpa, maschera… ogni mattina la stessa storia."],
    delhi: ["Non si vede neanche il palazzo di fronte…", "Maschera ben stretta. Oggi l'aria è davvero pesante."]
  },
  hubLine: "Prima sistemo l'hub di casa.",
  hubTitle: "HUB DI CASA",
  hubRows: ["Zaino in carica · 100%", "Pianta controllata", "Hub collegato al BIONOMAD"],
  ready: "Pronto. Si esce!"
};

// cutscene iniziale in 3 scene, nella casa in 3D:
//   1) il giornale con il bollettino dell'aria della città scelta
//   2) l'operatore si veste lamentandosi e sistema l'hub di casa
//   3) indossa il BIONOMAD; con CONFERMA esce dalla porta e la giornata comincia
export class IntroScene extends Phaser.Scene {
  constructor() {
    super("IntroScene");
  }

  create() {
    this._leaving = false;
    fadeIn(this, 600);
    setAmbient(null);
    this.indoor = true;
    const origin = getOrigin(this.registry);
    this.origin = origin;
    this.city = origin.id;
    this.st = getStreet3D(origin.id);
    this.view3d = mount3D(this.game, this.st);
    this.room = this.st.room("home");
    this.points = this.room.points;
    // lo zaino è in carica sull'hub: l'operatore non lo ha ancora addosso
    this.st.bare(true);
    // in felpa: cappotto, sciarpa e maschera li indossa nella scena 2
    this.st.casual?.(true);
    this.events.once("shutdown", () => { this.st.casual?.(false); this.st.room(null); this.st.viewTo(null); this.view3d.hide(); });
    this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
    brackets(this);

    this.walker = new Hero25(this, this.points.sofa + 40, FEET, { sound: true, speed: 95, bare: true });
    this.walker.img.setVisible(false);
    this.walker.shadow.setVisible(false);
    this.walker.maxX = 1240;
    this.walker.screen = () => {
      const p = this.st.project(this.room.toM(this.walker.x), 2.6);
      return { x: p.x * VIEW.w, y: p.y * VIEW.h };
    };
    this.st.frame(0, this.room.toM(this.walker.x), 0);
    this.st.snap();
    this.walkDir = 0;
    this.walkTo = null;
    this.onArrive = null;
    this.waitConfirm = null;
    this.input.keyboard.on("keydown-ENTER", () => this.confirmCue());
    this.input.keyboard.on("keydown-SPACE", () => this.confirmCue());
    this.input.on("pointerup", () => this.confirmCue());
    this.chapterUi();
    this.time.delayedCall(500, () => this.scene1());
  }

  // ---------- interfaccia comune: titolo del capitolo e invito a confermare ----------

  chapterUi() {
    const c = this.add.container(VIEW.w / 2, 46).setScrollFactor(0).setDepth(2100).setAlpha(0);
    const g = this.add.graphics();
    const t = this.add.text(0, 0, "", { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: "#F7F0ED", letterSpacing: 3, resolution: 2 }).setOrigin(0.5);
    const dots = this.add.graphics();
    c.add([g, t, dots]);
    this.chap = { c, g, t, dots };
    this.hint = this.add.text(VIEW.w - 48, VIEW.h - 44, TXT.confirm, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(2100).setAlpha(0);
    this.hintTw = this.tweens.add({ targets: this.hint, alpha: { from: 0.95, to: 0.45 }, duration: 800, yoyo: true, repeat: -1, paused: true });
  }

  setChapter(i) {
    const { c, g, t, dots } = this.chap;
    t.setText(`${i + 1}/3   ${TXT.chapters[i]}`);
    const w = t.width + 120;
    g.clear();
    softPanel(g, -w / 2, -24, w, 48, { fill: C.c0, r: 24, alpha: 0.82 });
    dots.clear();
    for (let k = 0; k < 3; k++) {
      dots.fillStyle(PAPER, k <= i ? 0.95 : 0.25);
      dots.fillCircle(-w / 2 + 26 + k * 14, 0, 4);
    }
    t.setX(14);
    this.tweens.killTweensOf(c);
    c.setAlpha(0).setY(30);
    this.tweens.add({ targets: c, alpha: 1, y: 46, duration: 380, ease: "Sine.easeOut" });
  }

  // aspetta CONFERMA (INVIO, SPAZIO, un tocco o START sul BIONOMAD); con auto si va avanti anche da soli
  askConfirm(next, { label = TXT.confirm, auto = 0 } = {}) {
    this.hint.setText(label);
    this.hintTw.resume();
    this.waitConfirm = next;
    if (auto) this.autoTimer = this.time.delayedCall(auto, () => this.confirmCue());
  }

  confirmCue() {
    const next = this.waitConfirm;
    if (!next) return;
    this.waitConfirm = null;
    this.autoTimer?.remove(false);
    this.hintTw.pause();
    this.hint.setAlpha(0);
    Sfx.confirm?.();
    next();
  }

  // fumetto sopra la testa: le lamentele dell'operatore
  say(text, ms = 2400) {
    this.sayBox?.destroy();
    const sp = this.walker.screen();
    const c = this.add.container(sp.x, sp.y - 60).setScrollFactor(0).setDepth(2050).setAlpha(0);
    const t = this.add.text(0, 0, text, { fontFamily: FONT, fontSize: "21px", color: "#F7F0ED", wordWrap: { width: 380 }, align: "center", resolution: 2 }).setOrigin(0.5);
    const w = t.width + 44, h = t.height + 26;
    const g = this.add.graphics();
    softPanel(g, -w / 2, -h / 2, w, h, { fill: C.c0, r: 18, alpha: 0.88 });
    g.fillStyle(C.c0, 0.88);
    g.fillTriangle(-10, h / 2 - 1, 10, h / 2 - 1, 0, h / 2 + 14);
    c.add([g, t]);
    c.follow = true;
    this.sayBox = c;
    this.tweens.add({ targets: c, alpha: 1, duration: 200 });
    this.time.delayedCall(ms, () => c.active && this.tweens.add({ targets: c, alpha: 0, duration: 250, onComplete: () => c.destroy() }));
  }

  walk(to, onArrive) {
    this.walkTo = to;
    this.walkDir = to > this.walker.x ? 1 : -1;
    this.onArrive = onArrive;
    this.walker.frozen = false;
  }

  update(time, delta) {
    if (!this.walker) return;
    this.view3d.sync();
    this.st.frame(Math.min(delta, 50) / 1000, this.room.toM(this.walker.x), this.walker.vx / this.room.ppm);
    if (this.walkTo != null) {
      this.walker.update(this.walkDir, delta);
      if ((this.walkDir > 0 && this.walker.x >= this.walkTo) || (this.walkDir < 0 && this.walker.x <= this.walkTo)) {
        this.walkTo = null;
        this.walker.update(0, 16);
        const f = this.onArrive;
        this.onArrive = null;
        f?.();
      }
    } else if (this.phase === "exit") this.walker.update(1, delta);
    else this.walker.update(0, delta);
    // il fumetto segue la testa
    if (this.sayBox?.active) {
      const sp = this.walker.screen();
      this.sayBox.setPosition(sp.x, sp.y - 60);
    }
  }

  // ---------- scena 1: il giornale ----------

  scene1() {
    this.phase = "paper";
    this.setChapter(0);
    const sm = this.room.toM(this.walker.x);
    // la camera si avvicina al divano: l'operatore a sinistra, il giornale a destra
    this.st.viewTo({ x: sm + 2.2, y: 2.0, z: 6.2, lx: sm + 2.2, ly: 1.5, lz: -1.5, drift: 0.2 });
    this.time.delayedCall(700, () => {
      Sfx.announce?.();
      this.paper = this.newspaper(VIEW.w * 0.64, VIEW.h * 0.53);
      this.askConfirm(() => this.scene2(), { auto: 14000 });
    });
  }

  newspaper(x, y) {
    const o = this.origin;
    const W = 600, H = 520;
    const c = this.add.container(x, y + 80).setScrollFactor(0).setDepth(2000).setAlpha(0);
    const g = this.add.graphics();
    // ombra morbida e foglio di carta
    for (let k = 1; k <= 5; k++) {
      g.fillStyle(0x0a1118, 0.07);
      g.fillRoundedRect(-W / 2 - k * 3 + 10, -H / 2 - k * 3 + 14, W + k * 6, H + k * 6, 6 + k * 3);
    }
    g.fillStyle(PAPER, 1);
    g.fillRoundedRect(-W / 2, -H / 2, W, H, 4);
    // testata
    g.fillStyle(C.c0, 1);
    g.fillRect(-W / 2 + 28, -H / 2 + 92, W - 56, 3);
    g.fillRect(-W / 2 + 28, -H / 2 + 98, W - 56, 1);
    const tx = (px, py, s, o2 = {}) => this.add.text(px, py, s, { fontFamily: FONT, color: INK, resolution: 2, ...o2 });
    const mast = tx(0, -H / 2 + 46, TXT.masthead, { fontSize: "38px", fontStyle: "bold", letterSpacing: 1 }).setOrigin(0.5);
    const ed = tx(0, -H / 2 + 80, TXT.edition(o.label), { fontSize: "14px", color: "#547A97" }).setOrigin(0.5);
    const [head, lead] = TXT.news[o.id] ?? TXT.news.milano;
    const h1 = tx(-W / 2 + 28, -H / 2 + 116, head, { fontSize: "36px", fontStyle: "bold", wordWrap: { width: W - 56 }, lineSpacing: -4 });
    const p1 = tx(-W / 2 + 28, h1.y + h1.height + 10, lead, { fontSize: "18px", color: "#2B5D82", wordWrap: { width: W - 56 } });
    // riquadro del bollettino: valore di PM2.5 e barra con il limite OMS
    const by = p1.y + p1.height + 22;
    const bh = 160;
    g.fillStyle(C.c0, 1);
    g.fillRoundedRect(-W / 2 + 28, by, W - 56, bh, 10);
    const lab = tx(-W / 2 + 52, by + 20, TXT.pmLabel, { fontSize: "14px", fontStyle: "bold", color: MUTED, letterSpacing: 2 });
    const val = tx(-W / 2 + 52, by + 40, `${String(o.pm25).replace(".", ",")}`, { fontSize: "54px", fontStyle: "bold", color: "#F7F0ED" });
    const unit = tx(val.x + val.width + 8, by + 72, "µg/m³", { fontSize: "18px", color: MUTED });
    const k = o.pm25 / WHO_PM25;
    const times = tx(W / 2 - 52, by + 30, TXT.times(k), { fontSize: "20px", fontStyle: "bold", color: "#F7F0ED", align: "right" }).setOrigin(1, 0);
    // barra: scala logaritmica leggera, così 3,8 e 108 stanno sulla stessa barra
    const bx0 = -W / 2 + 52, bw = W - 104, byb = by + bh - 42;
    const pos = (v) => Math.min(1, Math.log10(1 + v) / Math.log10(1 + 150));
    const bar = this.add.graphics();
    bar.fillStyle(PAPER, 0.18);
    bar.fillRoundedRect(bx0, byb, bw, 8, 4);
    const who = this.add.graphics();
    who.fillStyle(PAPER, 0.9);
    who.fillRect(bx0 + bw * pos(WHO_PM25) - 1, byb - 8, 2, 24);
    const wl = tx(bx0 + bw * pos(WHO_PM25), byb + 14, TXT.whoLabel, { fontSize: "12px", color: MUTED }).setOrigin(0.5, 0);
    const mk = { v: 0 };
    this.tweens.add({
      targets: mk, v: pos(o.pm25), duration: 1400, delay: 700, ease: "Cubic.easeOut",
      onUpdate: () => {
        bar.clear();
        bar.fillStyle(PAPER, 0.18);
        bar.fillRoundedRect(bx0, byb, bw, 8, 4);
        bar.fillStyle(PAPER, 0.95);
        bar.fillRoundedRect(bx0, byb, Math.max(8, bw * mk.v), 8, 4);
      }
    });
    const adv = tx(-W / 2 + 28, by + bh + 18, TXT.advice, { fontSize: "18px", fontStyle: "bold", wordWrap: { width: W - 56 } });
    // colonne finte di testo, per dare l'idea del giornale
    const col = this.add.graphics();
    col.fillStyle(C.c0, 0.14);
    const cy0 = adv.y + adv.height + 16;
    for (let cIdx = 0; cIdx < 3; cIdx++) for (let r = 0; cy0 + r * 12 < H / 2 - 22; r++) {
      const cw = (W - 56 - 32) / 3;
      col.fillRect(-W / 2 + 28 + cIdx * (cw + 16), cy0 + r * 12, cw * (r % 4 === 3 ? 0.6 : 1), 5);
    }
    c.add([g, mast, ed, h1, p1, lab, val, unit, times, bar, who, wl, adv, col]);
    this.tweens.add({ targets: c, alpha: 1, y, duration: 650, ease: "Cubic.easeOut" });
    return c;
  }

  // ---------- scena 2: si veste, si lamenta, sistema l'hub ----------

  scene2() {
    this.phase = "dress";
    this.setChapter(1);
    const p = this.paper;
    this.paper = null;
    this.tweens.add({ targets: p, alpha: 0, y: p.y + 60, angle: 6, duration: 380, ease: "Sine.easeIn", onComplete: () => p.destroy() });
    this.st.viewTo(null);
    const [m1, m2] = TXT.moans[this.city] ?? TXT.moans.milano;
    const hub = this.points.hub;
    const mid = this.walker.x + (hub - 90 - this.walker.x) * 0.45;
    this.time.delayedCall(450, () => {
      this.say(m1, 2300);
      this.time.delayedCall(900, () => this.walk(mid, () => {
        this.walker.frozen = true;
        this.say(m2, 2800);
        // si veste mentre si lamenta: cappotto, sciarpa, maschera (animazione della via 3D, se c'è)
        let dressed = false, waited = false;
        const next = () => {
          if (!dressed || !waited) return;
          this.st.casual?.(false);
          this.walker.frozen = false;
          this.say(TXT.hubLine, 2000);
          this.walk(hub - 90, () => this.setupHub());
        };
        if (this.st.dress) this.st.dress(() => { dressed = true; next(); });
        else dressed = true;
        this.time.delayedCall(2900, () => { waited = true; next(); });
      }));
    });
  }

  setupHub() {
    this.walker.frozen = true;
    const hm = this.room.toM(this.points.hub);
    this.st.viewTo({ x: hm - 1.6, y: 2.0, z: 5.4, lx: hm - 0.4, ly: 1.2, lz: -1.5, drift: 0.2 });
    // schermata dell'hub: tre controlli che si spuntano uno alla volta
    const W = 420, H = 210;
    const c = this.add.container(VIEW.w - W / 2 - 70, 250).setScrollFactor(0).setDepth(2000).setAlpha(0);
    const g = this.add.graphics();
    softPanel(g, -W / 2, -H / 2, W, H, { fill: C.c0, r: 20, alpha: 0.9 });
    const title = this.add.text(-W / 2 + 28, -H / 2 + 22, TXT.hubTitle, { fontFamily: FONT, fontSize: "16px", fontStyle: "bold", color: MUTED, letterSpacing: 3, resolution: 2 });
    c.add([g, title]);
    TXT.hubRows.forEach((row, i) => {
      const y = -H / 2 + 72 + i * 44;
      const dot = this.add.graphics();
      dot.lineStyle(2, PAPER, 0.5);
      dot.strokeCircle(-W / 2 + 42, y, 12);
      const t = this.add.text(-W / 2 + 68, y, row, { fontFamily: FONT, fontSize: "20px", color: "rgba(247,240,237,0.45)", resolution: 2 }).setOrigin(0, 0.5);
      c.add([dot, t]);
      this.time.delayedCall(700 + i * 650, () => {
        dot.clear();
        dot.fillStyle(PAPER, 1);
        dot.fillCircle(-W / 2 + 42, y, 12);
        dot.lineStyle(3, C.c0, 1);
        dot.beginPath();
        dot.moveTo(-W / 2 + 36, y);
        dot.lineTo(-W / 2 + 40, y + 5);
        dot.lineTo(-W / 2 + 48, y - 5);
        dot.strokePath();
        t.setColor("#F7F0ED");
        Sfx.blip?.();
      });
    });
    this.hubUi = c;
    this.tweens.add({ targets: c, alpha: 1, x: c.x - 20, duration: 350, ease: "Sine.easeOut" });
    this.time.delayedCall(700 + 3 * 650 + 300, () => this.askConfirm(() => this.scene3(), { auto: 3500 }));
  }

  // ---------- scena 3: indossa il BIONOMAD ----------

  scene3() {
    this.phase = "wear";
    this.setChapter(2);
    const h = this.hubUi;
    this.hubUi = null;
    this.tweens.add({ targets: h, alpha: 0, duration: 300, onComplete: () => h.destroy() });
    // la camera si stringe sull'hub: lo zaino-teca passa dall'hub alla schiena
    const hm = this.room.toM(this.points.hub);
    this.st.viewTo({ x: hm - 2.2, y: 2.1, z: 5.2, lx: hm - 0.6, ly: 1.4, lz: -1.5, drift: 0.25 });
    this.time.delayedCall(900, () => {
      this.st.bare(false);
      this.walker.setBare?.(false);
      Sfx.attach?.();
    });
    // la pianta si accende e rilascia ossigeno, quando la camera è già ferma sullo zaino
    this.time.delayedCall(1500, () => {
      const p = this.st.project(this.room.toM(this.walker.x), 1.5);
      o2Bubbles(this, p.x * VIEW.w, p.y * VIEW.h, { n: 9, depth: 2040, spread: 60, rise: 200 });
    });
    this.time.delayedCall(2300, () => {
      this.st.viewTo(null);
      this.say(TXT.ready, 2200);
      this.time.delayedCall(700, () => this.askConfirm(() => this.leave(), { label: TXT.start }));
    });
  }

  leave() {
    this.phase = "out";
    this.tweens.add({ targets: this.chap.c, alpha: 0, duration: 300 });
    this.walker.speed = 110;
    this.walk(this.points.door - 4, () => this.exitDoor());
  }

  // uscita: la porta si apre (luce della città nel vano), l'operatore esce, poi si cambia scena
  exitDoor() {
    if (this.phase === "exit") return;
    this.phase = "exit";
    this.walker.frozen = false;
    this.st.door(true);
    this.walker.minX = 0;
    this.walker.maxX = this.points.door;
    this.st.doorOut(() => this.time.delayedCall(250, () => {
      if (this._leaving) return;
      const ev = currentEvent(this.registry);
      goTo(this, ev && (ev.location === "home" || ev.location === "street") ? "EventScene" : "TravelScene");
    }));
  }
}
