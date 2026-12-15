// Palette biodom applicata a qualunque disegno o foto (personaggi, zaino, oggetti, illustrazioni
// del tutorial, crediti, interfacce disegnate, schede città): ogni colore torna sull'unica rampa
// blu (ombra → deep space blue → charcoal blue → mineral white) in base alla luminosità, poi si
// aggiunge una grana da pellicola leggera. Vedi art/brand.js.
import { brandRGB } from "./brand.js";

export function filmLook(c, { grain = 4, seed = 9, keep, mix, protect = [], keepHue = null } = {}) {
  // _film = true vuol dire "già passato dalla vecchia palette": il brand ci passa sopra lo stesso
  if (!c || c._film === "brand" || !c.getContext) return c;
  const w = c.width;
  const h = c.height;
  if (!w || !h) return c;
  const x = c.getContext("2d", { willReadFrequently: true });
  let img;
  try {
    img = x.getImageData(0, 0, w, h);
  } catch {
    return c;
  }
  const d = img.data;
  let s = seed * 7919 + 1;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const L = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    const sat = mx ? (mx - mn) / mx : 0;
    // tinta approssimata (0-360)
    let hue = 0;
    if (mx !== mn) {
      if (mx === r) hue = (60 * ((g - b) / (mx - mn)) + 360) % 360;
      else if (mx === g) hue = 60 * ((b - r) / (mx - mn)) + 120;
      else hue = 60 * ((r - g) / (mx - mn)) + 240;
    }
    // colori protetti (tratti distintivi delle persone del team): restano veri, solo la grana
    s = (s * 16807) % 2147483647;
    const n0 = (s / 2147483647 - 0.5) * grain;
    const hues = keepHue ? (Array.isArray(keepHue[0]) ? keepHue : [keepHue]) : [];
    if ((sat > 0.2 && hues.some(([lo, hi]) => hue >= lo && hue <= hi)) || protect.some(([pr, pg, pb, tol = 26]) => Math.abs(r - pr) + Math.abs(g - pg) + Math.abs(b - pb) < tol)) {
      d[i] = r + n0;
      d[i + 1] = g + n0;
      d[i + 2] = b + n0;
      continue;
    }
    // colore del brand; con keep/mix si può tenere una parte del colore di partenza
    const [br, bg, bb] = brandRGB(r, g, b);
    const t = mix != null ? mix : 1;
    const k = keep != null ? keep : 0;
    s = (s * 16807) % 2147483647;
    const n = (s / 2147483647 - 0.5) * grain;
    d[i] = (r * k + br * (1 - k)) * t + r * (1 - t) + n;
    d[i + 1] = (g * k + bg * (1 - k)) * t + g * (1 - t) + n;
    d[i + 2] = (b * k + bb * (1 - k)) * t + b * (1 - t) + n;
  }
  x.putImageData(img, 0, 0);
  c._film = "brand";
  return c;
}
