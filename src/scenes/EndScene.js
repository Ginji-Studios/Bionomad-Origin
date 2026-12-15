import Phaser from "../phaser.js";
import { Sfx, setAmbient } from "../systems/Sfx.js";
import { getOrigin } from "../config/origins.js";
import { getRun, verdict } from "../systems/RunManager.js";
import { getStreet3D, mount3D, LOC_X } from "../world/street3d.js";
import { FONT, goTo, fadeIn, VIEW } from "../ui/hud.js";
import { softPanel } from "../ui/hud.js";

// palette biodom+ (come la scheda delle task)
const T = { teal: 0x003f3a, night: 0x16080f, lime: 0xe9ea9f, coral: 0xff6b5a, cream: 0xeeebdf, slate: 0x7b969a };
const MONO = '"Roboto Mono", ui-monospace, monospace';
const NAME = { reykjavik: "REYKJAVÍK", milano: "MILANO", delhi: "NEW DELHI" };

// riepilogo di fine giornata, sopra la scena 3D: a casa di notte con il BIONOMAD in carica
// sull'hub (giornata riuscita) oppure in strada, svenuto (ossigeno finito)
export class EndScene extends Phaser.Scene {
  constructor() {
    super("EndScene");
  }

  create(data) {
    this._leaving = false;
    fadeIn(this, 400);
    setAmbient(null);
    const run = getRun(this.registry);
    const win = data?.result !== "lose" && !run?.failed;
    // verdetto (flow definitivo): pronto se a casa con almeno il 70% delle cure riuscite
    const vd = verdict(run);
    const ready = win && vd.ready;
    const origin = getOrigin(this.registry);
    this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");

    // ---- sfondo 3D
    const st = getStreet3D(origin.id);
    const v3 = mount3D(this.game, st);
    this.events.once("shutdown", () => { st.room(null); st.setView(null); v3.hide(); });
    let heroM;
    if (win) {
      const room = st.room("home");
      heroM = room.toM(room.points.hub) - 1.6;
      st.bare(true);
      st.viewTo({ x: heroM + 2.4, y: 2.6, z: 7.4, lx: heroM + 3.2, ly: 1.7, lz: -2, drift: 0.35 });
    } else {
      heroM = (LOC_X.street ?? 88) - 2;
      st.setLeg(heroM - 2, heroM);
      st.faint();
      st.viewTo({ x: heroM + 3, y: 2.2, z: 6.5, lx: heroM + 3.6, ly: 1.2, lz: -2, drift: 0.35 });
    }
    st.frame(0.016, heroM, 0);
    st.snap();
    let faintT = win ? 0 : 1.2;
    this.events.on("update", (_t, delta) => {
      v3.sync();
      // da svenuto la caduta si vede ancora per un attimo, poi resta a terra
      if (faintT > 0) faintT -= delta / 1000;
      st.frame(Math.min(delta, 50) / 1000, heroM, 0);
    });
    // notte: la stanza è in penombra, la scheda si legge bene
    this.add.rectangle(0, 0, VIEW.w, VIEW.h, T.night, win ? 0.35 : 0.45).setOrigin(0);

    // ---- scheda dell'esito (stile delle schede del gioco: petrolio, bordo lime, ombra corallo)
    const X = 560, Y = 150, W = 640, H = 500;
    const g = this.add.graphics();
    // stile Limbo: vetro scuro con alone di luce, niente ombra piena
    softPanel(g, X, Y, W, H, { fill: T.night, alpha: 0.88, r: 22 });
    const text = (x, y, str, size, color, o = {}) =>
      this.add.text(x, y, str, { fontFamily: o.mono ? MONO : FONT, fontSize: `${size}px`, fontStyle: o.bold === false ? "normal" : "bold", color, resolution: 2 }).setOrigin(o.ox ?? 0, o.oy ?? 0.5);

    text(X + 44, Y + 44, `${NAME[origin.id] ?? origin.city} · FINE GIORNATA`, 13, "#FF6B5A", { mono: true });
    text(X + 44, Y + 86, win ? "Giornata conclusa" : "Ossigeno esaurito", 40, "#E9EA9F");
    // il verdetto sulla bravura del giocatore
    this.add.text(X + 44, Y + 114, ready ? "Sei pronto ad adoperare dispositivi BIONOMAD!" : "Riprova la simulazione per acquisire esperienza.", { fontFamily: FONT, fontSize: "21px", color: "#EEEBDF", wordWrap: { width: W - 88 }, lineSpacing: 4, resolution: 2 }).setOrigin(0, 0);

    // esito
    const pw = 340, py = Y + 172;
    if (ready) {
      g.fillStyle(T.lime, 1);
      g.fillRect(X + 44, py, pw, 46);
    } else {
      g.lineStyle(2, T.coral, 1);
      g.strokeRect(X + 45, py + 1, pw - 2, 44);
    }
    text(X + 44 + pw / 2, py + 23, ready ? "✓  OPERATORE PRONTO" : "✗  SERVE PIÙ ESPERIENZA", 17, ready ? "#16080F" : "#FF6B5A", { ox: 0.5 });

    // numeri della giornata
    const done = vd.ok;
    const total = vd.total;
    const o2 = win ? run?.oxygen ?? 0 : 0;
    const stat = (sx, label, value) => {
      text(sx, Y + 244, label, 12, "#7B969A", { mono: true });
      text(sx, Y + 278, value, 32, "#EEEBDF");
    };
    stat(X + 44, "CURE RIUSCITE", `${done}/${total}`);
    stat(X + 220, "OSSIGENO FINALE", `${Math.round(o2 * 100)}%`);
    stat(X + 430, "DIFFICOLTÀ", origin.difficulty ?? "");
    // barra dell'ossigeno che si riempie
    const bx = X + 44, by = Y + 322, bw = W - 88;
    g.fillStyle(T.night, 1);
    g.fillRect(bx, by, bw, 12);
    g.lineStyle(2, T.lime, 0.8);
    g.strokeRect(bx, by, bw, 12);
    const fill = this.add.graphics();
    const prog = { p: 0 };
    this.tweens.add({
      targets: prog, p: o2, duration: 900, delay: 350, ease: "Cubic.easeOut",
      onUpdate: () => { fill.clear(); fill.fillStyle(o2 < 0.3 ? T.coral : T.lime, 1); fill.fillRect(bx + 2, by + 2, Math.max(0, (bw - 4) * prog.p), 8); }
    });

    // pulsanti: blocco lime con ombra corallo (come il menu) e contorno lime
    const btn = (x, w, label, primary, cb) => {
      const by2 = Y + 384, h = 68;
      const b = this.add.graphics();
      const draw = (hover) => {
        b.clear();
        if (primary) {
          b.fillStyle(hover ? T.cream : T.lime, 1);
          b.fillRoundedRect(x, by2, w, h, 16);
        } else {
          b.fillStyle(hover ? T.lime : T.night, hover ? 0.15 : 0.6);
          b.fillRoundedRect(x, by2, w, h, 16);
          b.lineStyle(1.5, T.lime, 0.5);
          b.strokeRoundedRect(x + 1, by2 + 1, w - 2, h - 2, 16);
        }
      };
      draw(false);
      text(x + w / 2, by2 + h / 2, label, primary ? 24 : 21, primary ? "#16080F" : "#E9EA9F", { ox: 0.5 });
      this.add.zone(x, by2, w, h).setOrigin(0).setInteractive({ useHandCursor: true })
        .on("pointerover", () => draw(true)).on("pointerout", () => draw(false)).on("pointerup", cb);
    };
    btn(X + 44, 320, ready ? "RIGIOCA  ▶" : "RIPROVA  ▶", true, () => goTo(this, "SetupScene"));
    btn(X + 388, 208, "MENU", false, () => goTo(this, "MenuScene"));
    text(X + 44, Y + H - 20, "INVIO rigioca  ·  ESC menu  ·  START menu", 11, "#7B969A", { mono: true });

    this.input.keyboard.on("keydown-ENTER", () => goTo(this, "SetupScene"));
    this.input.keyboard.on("keydown-ESC", () => goTo(this, "MenuScene"));
    win ? Sfx.win() : Sfx.gameOver();
  }

  // START = nuovo giocatore: si torna al menu
  onStart() {
    goTo(this, "MenuScene");
  }
}
