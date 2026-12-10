import { FONT } from "./hud.js";

// HUD dei mockup 2.5D: chip scuro della città, pillola carta col nome del luogo,
// obiettivo con casella e distanza, riquadro ARIA con la barra, "E Interagisci".
export const PAPER = 0xeceee6;
export const INK25 = 0x1b1f1c;
const D = 1500;

function t(scene, x, y, s, { size = 15, color = "#1B1F1C", bold = false, origin = 0, spacing = 0 } = {}) {
  const o = scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: bold ? "bold" : "normal", color, resolution: 2 });
  o.setOrigin(...(Array.isArray(origin) ? origin : [origin, origin])).setScrollFactor(0).setDepth(D + 1);
  if (spacing) o.setLetterSpacing?.(spacing);
  return o;
}

// riquadro carta con bordo scuro e ombra piena spostata (come i chip dei mockup)
export function paperBox(g, x, y, w, h, { fill = PAPER, ink = INK25, shadow = 3, bw = 2, alpha = 1 } = {}) {
  if (shadow) {
    g.fillStyle(ink, 1);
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
  const tx = t(scene, 0, 0, label, { size: 15, color: "#ECEEE6", bold: true, spacing: 3 });
  const w = tx.width + 28;
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  g.fillStyle(INK25, 1);
  g.fillRoundedRect(28, 28, w, 36, 3);
  tx.setPosition(28 + 14, 46).setOrigin(0, 0.5);
  return { g, tx };
}

export function placePill(scene) {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  const tx = t(scene, 640, 56, "", { size: 24, bold: true, origin: 0.5 });
  const c = [g, tx];
  c.forEach((o) => o.setAlpha(0));
  let shown = "";
  let timer = null;
  return {
    show(name, ms = 3400) {
      if (shown === name) return;
      shown = name;
      tx.setText(name);
      const w = tx.width + 48;
      g.clear();
      paperBox(g, 640 - w / 2, 30, w, 52, { shadow: 4 });
      scene.tweens.killTweensOf(c);
      scene.tweens.add({ targets: c, alpha: 1, duration: 380 });
      timer?.remove?.();
      timer = scene.time.delayedCall(ms, () => scene.tweens.add({ targets: c, alpha: 0, duration: 500 }));
    }
  };
}

// obiettivo in alto a destra: casella + testo + distanza; stessa interfaccia del vecchio taskPanel
export function goalChip(scene) {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  const tx = t(scene, 0, 47, "", { size: 15, origin: [0, 0.5] });
  const dist = t(scene, 0, 47, "", { size: 14, color: "#7A8178", origin: [0, 0.5] });
  let done = false;
  let main = "";
  const layout = () => {
    const w = 18 + 16 + 12 + tx.width + (dist.text ? 14 + dist.width : 0) + 18;
    const x = 1280 - 28 - w;
    g.clear();
    paperBox(g, x, 28, w, 38, { shadow: 0, bw: 2 });
    g.lineStyle(2, INK25, 1);
    g.strokeRect(x + 18, 39, 16, 16);
    if (done) {
      g.lineStyle(3, INK25, 1);
      g.beginPath();
      g.moveTo(x + 21, 47);
      g.lineTo(x + 26, 52);
      g.lineTo(x + 33, 41);
      g.strokePath();
    }
    tx.setX(x + 46);
    dist.setX(tx.x + tx.width + 14);
  };
  const nice = (s) => {
    const v = String(s ?? "").replace(/^VAI A:\s*/i, "Raggiungi: ");
    return v.charAt(0) + v.slice(1).toLowerCase();
  };
  return {
    set(title, lines = []) {
      main = nice(lines[0] ?? title);
      tx.setText(main);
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
  const x = 28;
  const y = 800 - 28 - 64;
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  g.fillStyle(0x131614, 0.9);
  g.fillRoundedRect(x, y, 300, 64, 3);
  t(scene, x + 16, y + 20, "ARIA", { size: 13, color: "#A9AFA6", origin: [0, 0.5], spacing: 2 });
  const val = t(scene, x + 284, y + 20, `PM2.5 · ${pm} µg/m³`, { size: 13, color: "#ECEEE6", origin: [1, 0.5] });
  const bar = scene.add.graphics().setScrollFactor(0).setDepth(D + 1);
  const high = pm > 60;
  let last = -1;
  return {
    set(v) {
      const k = Math.round(Math.max(0, Math.min(1, v)) * 200) / 200;
      if (k === last) return;
      last = k;
      bar.clear();
      bar.fillStyle(0x4a4f4a, 1);
      bar.fillRect(x + 16, y + 40, 268, 7);
      // a corto di ossigeno (o a Delhi con aria pessima) la barra diventa rossa
      bar.fillStyle(k < 0.3 || high ? 0xd8522f : 0xd9dcd3, 1);
      bar.fillRect(x + 16, y + 40, 268 * k, 7);
    },
    val
  };
}

export function actChip(scene, label = "Interagisci") {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(D);
  const tx = t(scene, 0, 800 - 28 - 21, label, { size: 15, origin: [0, 0.5] });
  const k = t(scene, 0, 800 - 28 - 21, "E", { size: 13, color: "#ECEEE6", bold: true, origin: 0.5 });
  const w = 18 + 26 + 12 + tx.width + 18;
  // in basso a destra: al centro ci sono i tasti ◀ ▶ del tablet
  const x = 1280 - 28 - w;
  const y = 800 - 28 - 42;
  paperBox(g, x, y, w, 42, { shadow: 0, bw: 1 });
  g.fillStyle(INK25, 1);
  g.fillRoundedRect(x + 16, y + 8, 26, 26, 3);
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
