import Phaser from "../phaser.js";
import { setAmbient } from "../systems/Sfx.js";
import { TEAM_LOOK } from "../art/people.js";
import { productArt, teamBust } from "../art/creditsArt.js";
import { creditsBackdrop } from "../art/menuArt.js";
import { brackets, button, C, fadeIn, goTo, HEX, txt, VIEW } from "../ui/hud.js";
import { plantNav } from "../input/plantNav.js";

// crediti come un fascicolo BIODOM: riquadri con i nodi agli incroci, immagini retinate,
// righe dati etichetta / valore e il grafico dell'ossigeno
const PRODUCTS = [
  {
    code: "BN-01",
    name: "BIONOMAD BACKPACK",
    art: "backpack",
    rows: [["FUNZIONE", "OSSIGENO PERSONALE"], ["SUBSTRATO", "BIOMASSA VEGETALE"], ["COLLEGAMENTO", "TUBO · MASCHERA"], ["MANUTENZIONE", "CONTINUA"]]
  },
  {
    code: "BN-02",
    name: "ACTIVE PACK",
    art: "active",
    rows: [["FUNZIONE", "RISERVA SGANCIABILE"], ["SUBSTRATO", "MICRO-ALGHE"], ["AUTONOMIA", "1-2 ORE"], ["AGGANCIO", "RAPIDO"]]
  },
  {
    code: "BN-03",
    name: "HOME HUB",
    art: "hub",
    rows: [["FUNZIONE", "ARIA DOMESTICA"], ["SUBSTRATO", "SERRA D'INTERNO"], ["RICARICA", "MODULI INDOSSABILI"], ["UTENZA", "FAMIGLIA"]]
  }
];

// sansevieria: foglie a spada con le bande ondulate (come la pianta del gioco)
function sansevieria(X, G, bx, by, s, n = 5) {
  const leaves = [[-12, 0.78, -0.3, 0.5], [-4, 0.95, -0.1, 0.62], [4, 1, 0.04, 0.72], [12, 0.85, 0.2, 0.58], [18, 0.66, 0.38, 0.5], [-8, 0.6, -0.22, 0.8], [8, 0.66, 0.26, 0.82]].slice(0, n + 2);
  leaves.forEach(([dx, hh, tilt, tone], i) => {
    const h = hh * 100 * s;
    const w = 7 * s;
    const x0 = bx + dx * s;
    const tx = x0 + Math.sin(tilt) * h;
    const ty = by - Math.cos(tilt) * h;
    const nx = Math.cos(tilt);
    const ny = Math.sin(tilt);
    X.save();
    X.beginPath();
    X.moveTo(x0 - w * nx, by - w * ny);
    X.quadraticCurveTo(x0 - w * 1.4 * nx + (tx - x0) * 0.5, by - w * 1.4 * ny + (ty - by) * 0.5, tx, ty);
    X.quadraticCurveTo(x0 + w * 1.4 * nx + (tx - x0) * 0.5, by + w * 1.4 * ny + (ty - by) * 0.5, x0 + w * nx, by + w * ny);
    X.closePath();
    const g = X.createLinearGradient(x0 - w, 0, x0 + w, 0);
    g.addColorStop(0, G(tone + 0.18));
    g.addColorStop(1, G(tone - 0.18));
    X.fillStyle = g;
    X.fill();
    X.clip();
    X.strokeStyle = G(tone - 0.35);
    X.lineWidth = 1.6;
    for (let k = 8; k < h; k += 7 + (i % 3)) {
      const cx = x0 + Math.sin(tilt) * k;
      const cy = by - Math.cos(tilt) * k;
      X.beginPath();
      for (let t = -w * 1.4; t <= w * 1.4; t += 2) {
        const px = cx + t * nx;
        const py = cy + t * ny + Math.sin(t + k) * 1.2;
        if (t === -w * 1.4) X.moveTo(px, py);
        else X.lineTo(px, py);
      }
      X.stroke();
    }
    X.restore();
  });
}

// nomi del team, nello stesso ordine dei ritratti
const TEAM_NAMES = ["CLAUDIA", "FEDERICO", "ANOUK", "SERENA", "FRANCESCA", "MARTA"];

export class CreditsScene extends Phaser.Scene {
  constructor() {
    super("CreditsScene");
  }

  create() {
    this._leaving = false;
    fadeIn(this, 300);
    setAmbient(null);
    // crediti e team sulla stessa nebbia della home: terreno nero, foglie di loto in controluce
    if (!this.textures.exists("credits_art")) this.textures.addCanvas("credits_art", creditsBackdrop(this));
    this.add.image(0, 0, "credits_art").setOrigin(0);
    brackets(this);
    this.page = this.add.container(0, 0);
    this.tabs = ["BIONOMAD SYSTEM", "TEAM"].map((label, i) => button(this, VIEW.w - 600 + i * 280, 716, 260, 56, label, () => this.show(i), { size: 22 }));
    // niente tasto indietro: con la pianta si torna al menu premendo START
    txt(this, 40, 744, "START o PIANTA SINISTRA · TORNA AL MENU", { size: 16, color: "#EFEEE2", origin: [0, 0.5] });
    this.input.keyboard.on("keydown-ESC", () => goTo(this, "MenuScene"));
    this.input.keyboard.on("keydown-ENTER", () => this.onStart());
    this.input.keyboard.on("keydown-LEFT", () => (this.current === 0 ? goTo(this, "MenuScene") : this.show(0)));
    this.input.keyboard.on("keydown-RIGHT", () => this.show(1));
    // foglia sinistra sulla prima scheda = si torna al menu
    plantNav(this, { left: () => (this.current === 0 ? goTo(this, "MenuScene") : this.show(0)), right: () => this.show(1) });
    this.show(0);
  }

  // tasto START del BIONOMAD (o ● / INVIO): si torna al menu
  onStart() {
    goTo(this, "MenuScene");
  }

  // riquadro del fascicolo: linee sottili e un nodo a ogni angolo
  // scheda piatta: carta chiara con angoli arrotondati e ombra leggera
  frame(x, y, w, h, { fill = 0.96 } = {}) {
    const g = this.add.graphics();
    if (fill) {
      g.fillStyle(C.c4, 0.1);
      g.fillRoundedRect(x, y + 4, w, h, 18);
      g.fillStyle(C.c0, fill);
      g.fillRoundedRect(x, y, w, h, 18);
    }
    this.page.add(g);
    return g;
  }

  rows(x, y, w, list, { size = 18, step = 34 } = {}) {
    const g = this.add.graphics();
    g.lineStyle(1, C.c3, 1);
    list.forEach(([label, value], i) => {
      const ry = y + i * step;
      this.page.add(txt(this, x + 10, ry + 7, label, { size, color: HEX.c3 }));
      this.page.add(txt(this, x + w - 10, ry + 7, value, { size, origin: [1, 0] }));
      if (i < list.length - 1) g.lineBetween(x, ry + step, x + w, ry + step);
    });
    this.page.add(g);
  }

  header(code, title) {
    this.frame(40, 34, VIEW.w - 80, 56);
    this.page.add(txt(this, 60, 62, title, { size: 28, weight: "500", origin: [0, 0.5] }));
    this.page.add(txt(this, VIEW.w - 220, 62, code, { size: 20, color: HEX.c3, origin: [1, 0.5] }));
    this.page.add(this.add.image(VIEW.w - 60, 62, "logo_biodom").setOrigin(1, 0.5).setTint(C.c4));
  }

  show(i) {
    this.current = i;
    this.tabs.forEach((t, k) => t.setSelected(k === i));
    this.page.removeAll(true);
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.crew = null;
    if (i === 0) this.ecosystem();
    else this.team();
  }

  ecosystem() {
    this.header("DOSSIER · BN-SYS", "BIONOMAD SYSTEM");
    const cw = 384;
    PRODUCTS.forEach((p, k) => {
      const x = 40 + k * (cw + 24);
      const y = 110;
      this.frame(x, y, cw, 582);
      this.page.add(txt(this, x + 16, y + 14, p.code, { size: 16, color: HEX.c3 }));
      this.page.add(txt(this, x + cw - 16, y + 14, p.name, { size: 18, weight: "500", origin: [1, 0] }));
      const img = this.add.image(x + 16, y + 44, productArt(this, p.art, cw - 32, 340)).setOrigin(0);
      this.page.add(img);
      // angoli arrotondati dell'illustrazione
      const m = this.make.graphics({ add: false });
      m.fillStyle(0xffffff, 1);
      m.fillRoundedRect(x + 16, y + 44, cw - 32, 340, 12);
      img.setMask(m.createGeometryMask());
      this.rows(x + 16, y + 400, cw - 32, p.rows, { size: 18, step: 42 });
    });
  }

  // team come i titoli di coda di Limbo: sei ritratti in controluce dentro archi di luce,
  // i nomi sotto, e poche righe centrate che sfumano nel buio (niente tabelle)
  team() {
    this.page.add(txt(this, 60, 70, "IL TEAM", { size: 40, weight: "700", origin: [0, 0.5] }));
    this.page.add(txt(this, 62, 108, "Chi ha dato forma a O₂RIGIN", { size: 18, color: "#F7F0ED", origin: [0, 0.5] }).setAlpha(0.6));
    this.page.add(this.add.image(VIEW.w - 60, 70, "logo_biodom").setOrigin(1, 0.5).setTint(C.c4));
    const n = TEAM_LOOK.length;
    const cw = 170, ch = 250;
    const gap = (VIEW.w - 120 - n * cw) / (n - 1);
    TEAM_LOOK.forEach((_, k) => {
      const x = Math.round(60 + k * (cw + gap));
      const y = 160 + (k % 2) * 18;
      // alone morbido dietro l'arco
      const g = this.add.graphics();
      for (let j = 1; j <= 6; j++) {
        g.fillStyle(0xf7f0ed, 0.018);
        g.fillCircle(x + cw / 2, y + cw / 2, cw / 2 + j * 6);
        g.fillRect(x - j * 6, y + cw / 2, cw + j * 12, ch - cw / 2 + j * 3);
      }
      const img = this.add.image(x + cw / 2, y + ch, teamBust(this, k, cw, ch, { arch: true })).setOrigin(0.5, 1);
      const rim = this.add.graphics();
      rim.fillStyle(0xf7f0ed, 0.5);
      rim.fillRect(x + 20, y + ch + 10, cw - 40, 1);
      const label = txt(this, x + cw / 2, y + ch + 34, TEAM_NAMES[k], { size: 20, weight: "700", origin: 0.5 });
      label.setLetterSpacing?.(3);
      this.page.add([g, img, rim, label]);
      if (this.tweens) this.tweens.add({ targets: img, alpha: { from: 0, to: 1 }, duration: 600, delay: 120 * k });
    });
    // titoli di coda: righe centrate, sempre più tenui
    const lines = [
      ["O₂RIGIN · una macchina comunicativa per BIODOM+", 20, 0.95],
      ["Laboratorio di Sintesi · Politecnico di Milano", 17, 0.7],
      ["Phaser · three.js · Arduino UNO R4 WiFi", 15, 0.5],
      ["grazie per aver giocato", 15, 0.35]
    ];
    lines.forEach(([s2, size, a], i) => this.page.add(txt(this, VIEW.w / 2, 540 + i * 34, s2, { size, origin: 0.5 }).setAlpha(a)));
  }

  drawCrew({ g, x, y, cw, label }) {
    g.fillStyle(C.c4, 0.1);
    g.fillRoundedRect(x, y + 4, cw, 222, 16);
    g.fillStyle(C.c0, 0.97);
    g.fillRoundedRect(x, y, cw, 222, 16);
    label.setColor(HEX.c4);
  }
}
