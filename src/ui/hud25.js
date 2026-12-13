import { FONT } from "./hud.js";

// HUD della strada nello stile della presentazione biodom+: etichette verde bosco con il filo lime
// e l'ombra salvia, pillola lime col nome del luogo, corallo quando si attraversa un incrocio
// o l'ossigeno sta finendo.
export const PAPER = 0xefeee2;
export const INK25 = 0x10342b;
export const COBALT = 0xe3e89c;
export const COBALT_DK = 0x2f6b58;
export const MAGENTA = 0xe8604b;
export const YELLOW = 0xe3e89c;
export const SAGE = 0x5d9478;
const D = 1500;
const HEX = { paper: "#EFEEE2", ink: "#10342B", yellow: "#E3E89C", blue: "#E8604B" };

function t(scene, x, y, s, { size = 15, color = HEX.paper, bold = true, origin = 0, spacing = 0 } = {}) {
  const o = scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: bold ? "bold" : "normal", color, resolution: 2 });
  o.setOrigin(...(Array.isArray(origin) ? origin : [origin, origin])).setScrollFactor(0).setDepth(D + 1);
  if (spacing) o.setLetterSpacing?.(spacing);
  return o;
}

// etichetta: fondo verde bosco, filo lime, ombra salvia piena (piatta come nella presentazione)
export function chipBox(g, x, y, w, h) {
  g.fillStyle(SAGE, 1);
  g.fillRect(x + 4, y + 4, w, h);
  g.fillStyle(INK25, 1);
  g.fillRect(x, y, w, h);
  g.lineStyle(2, COBALT, 1);
  g.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

// riquadro carta (per schede e pannelli): carta, bordo china, ombra piena
export function paperBox(g, x, y, w, h, { fill = PAPER, ink = INK25, shadow = 3, bw = 2, alpha = 1, shadowColor } = {}) {
  if (shadow) {
    g.fillStyle(shadowColor ?? ink, 1);
    g.fillRect(x + shadow, y + shadow, w, h);
  }
  g.fillStyle(fill, alpha);
  g.fillRect(x, y, w, h);
  if (bw) {
    g.lineStyle(bw, ink, 1);
    g.strokeRect(x, y, w, h);
  }
}

export function cityChip(scene, label) {
  const tx = t(scene, 0, 0, label, { size: 15, spacing: 3 });
  const w = tx.width + 32;
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  chipBox(g, 24, 24, w, 40);
  tx.setPosition(24 + 16, 44).setOrigin(0, 0.5);
  return { g, tx };
}

export function placePill(scene) {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  const tx = t(scene, 640, 106, "", { size: 26, color: HEX.ink, origin: 0.5 });
  const c = [g, tx];
  c.forEach((o) => o.setAlpha(0));
  let shown = "";
  let timer = null;
  let muted = false;
  const hide = () => {
    timer?.remove?.();
    shown = "";
    scene.tweens.killTweensOf(c);
    c.forEach((o) => o.setAlpha(0));
  };
  // durante una task il nome del luogo (monumento, incrocio) non va sopra alla scheda
  scene.events.on("bio-open", () => { muted = true; hide(); });
  scene.events.on("bio-close", () => { muted = false; });
  scene.events.once("shutdown", () => { scene.events.off("bio-open"); scene.events.off("bio-close"); });
  return {
    hide,
    show(name, ms = 3400, caution = /rallenta/i.test(name)) {
      if (muted || shown === name) return;
      shown = name;
      tx.setText(name).setFontSize(caution ? 19 : 26);
      const w = tx.width + 48;
      g.clear();
      g.fillStyle(INK25, 1);
      g.fillRect(640 - w / 2 + 5, 80 + 5, w, 52);
      g.fillStyle(caution ? MAGENTA : YELLOW, 1);
      g.fillRect(640 - w / 2, 80, w, 52);
      g.lineStyle(3, INK25, 1);
      g.strokeRect(640 - w / 2, 80, w, 52);
      scene.tweens.killTweensOf(c);
      scene.tweens.add({ targets: c, alpha: 1, duration: 350 });
      timer?.remove?.();
      timer = scene.time.delayedCall(ms, () => {
        shown = "";
        scene.tweens.add({ targets: c, alpha: 0, duration: 450 });
      });
    }
  };
}

// obiettivo in alto a destra: casella + testo + distanza; stessa interfaccia del vecchio taskPanel
export function goalChip(scene) {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  const tx = t(scene, 0, 44, "", { size: 15, origin: [0, 0.5] });
  const dist = t(scene, 0, 44, "", { size: 14, color: HEX.yellow, origin: [0, 0.5] });
  let done = false;
  scene.events.on("bio-open", () => { g.setVisible(false); tx.setVisible(false); dist.setVisible(false); });
  scene.events.on("bio-close", () => { g.setVisible(true); tx.setVisible(true); dist.setVisible(true); });
  scene.events.once("shutdown", () => { scene.events.off("bio-open"); scene.events.off("bio-close"); });
  const layout = () => {
    const w = 16 + 16 + 12 + tx.width + (dist.text ? 14 + dist.width : 0) + 18;
    const x = 1280 - 30 - w;
    g.clear();
    chipBox(g, x, 24, w, 40);
    g.lineStyle(2, PAPER, 1);
    g.strokeRect(x + 16, 36, 16, 16);
    if (done) {
      g.lineStyle(3, YELLOW, 1);
      g.beginPath();
      g.moveTo(x + 19, 44);
      g.lineTo(x + 24, 49);
      g.lineTo(x + 31, 38);
      g.strokePath();
    }
    tx.setX(x + 44);
    dist.setX(tx.x + tx.width + 14);
  };
  const nice = (s) => {
    const v = String(s ?? "").replace(/^VAI A:\s*/i, "Raggiungi: ");
    return v.charAt(0) + v.slice(1).toLowerCase();
  };
  return {
    set(title, lines = []) {
      tx.setText(nice(lines[0] ?? title));
      layout();
    },
    setDist(m) {
      dist.setText(m == null ? "" : `${Math.max(0, Math.round(m))} m`);
      layout();
    },
    setDone(v) {
      done = v;
      layout();
    },
    setTime() {},
    setDark() {}
  };
}

// riquadro ARIA: valore PM2.5 della città e barra = ossigeno della pianta
export function airBox(scene, pm) {
  const x = 24;
  const y = 800 - 30 - 64;
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  chipBox(g, x, y, 300, 64);
  t(scene, x + 16, y + 21, "OSSIGENO", { size: 13, color: HEX.yellow, origin: [0, 0.5], spacing: 2 });
  const val = t(scene, x + 284, y + 21, `PM2.5 · ${pm} µg/m³`, { size: 13, bold: false, origin: [1, 0.5] });
  const bar = scene.add.graphics().setScrollFactor(0).setDepth(D + 1);
  let last = -1;
  return {
    set(v) {
      const k = Math.round(Math.max(0, Math.min(1, v)) * 200) / 200;
      if (k === last) return;
      last = k;
      bar.clear();
      bar.fillStyle(COBALT_DK, 1);
      bar.fillRect(x + 16, y + 40, 268, 9);
      // a corto di ossigeno la barra diventa azzurra (il colore che attira l'occhio)
      bar.fillStyle(k < 0.3 ? MAGENTA : YELLOW, 1);
      bar.fillRect(x + 16, y + 40, 268 * k, 9);
      bar.lineStyle(2, INK25, 1);
      bar.strokeRect(x + 16, y + 40, 268, 9);
    },
    val
  };
}

export function actChip(scene, label = "Interagisci") {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  const tx = t(scene, 0, 800 - 30 - 20, label, { size: 15, origin: [0, 0.5] });
  const k = t(scene, 0, 800 - 30 - 20, "E", { size: 13, origin: 0.5 });
  const w = 16 + 26 + 12 + tx.width + 18;
  // in basso a destra: al centro ci sono i tasti ◀ ▶ del tablet
  const x = 1280 - 30 - w;
  const y = 800 - 30 - 40;
  chipBox(g, x, y, w, 40);
  g.fillStyle(YELLOW, 1);
  g.fillRect(x + 18, y + 9, 26, 24);
  g.fillStyle(COBALT, 1);
  g.fillRect(x + 16, y + 7, 26, 24);
  g.lineStyle(2, INK25, 1);
  g.strokeRect(x + 16, y + 7, 26, 24);
  k.setX(x + 29);
  tx.setX(x + 54);
  const all = [g, tx, k];
  const api = {
    setOn(on) {
      all.forEach((o) => o.setAlpha(on ? 1 : 0.55));
      return api;
    },
    setVisible(v) {
      all.forEach((o) => o.setVisible(v));
      return api;
    }
  };
  return api.setOn(false);
}
