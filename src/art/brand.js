// Palette biodom (blu) e "traduttore" di colori per lo stile a silhouette nello smog.
// Ogni colore del gioco (riempimenti, linee, testi, sfondi delle camere, tinte, illustrazioni,
// foto) viene riportato su un'unica rampa in base alla sua luminosità:
//   ombra (sagome) → deep space blue → charcoal blue → charcoal 80/60/40% → mineral white (luce)
// I colori della palette restano identici, quindi si possono usare direttamente.

export const BRAND = {
  shadow: "#111B24", // sagome in primo piano: il blu più profondo, quasi nero
  deep: "#1C2B39", // deep space blue
  charcoal: "#2B5D82", // charcoal blue
  charcoal80: "#547A97",
  charcoal60: "#7D98AD",
  charcoal40: "#A5B5C2",
  mineral: "#F7F0ED", // mineral white: luce, testi chiari
  // nomi della palette precedente, tenuti per chi li usa ancora
  ink: "#111B24",
  forest: "#1C2B39",
  green: "#2B5D82",
  sage: "#547A97",
  mint: "#7D98AD",
  lime: "#A5B5C2",
  cream: "#F7F0ED",
  red: "#2B5D82",
  coral: "#7D98AD",
  blush: "#A5B5C2"
};
export const BRAND_INT = Object.fromEntries(Object.entries(BRAND).map(([k, v]) => [k, parseInt(v.slice(1), 16)]));

const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lum = ([r, g, b]) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;
// le tappe stanno alla luminosità del colore stesso: così un colore della palette torna uguale
const stops = (list, top) => {
  const s = list.map((h) => [lum(rgb(h)), rgb(h)]).sort((a, b) => a[0] - b[0]);
  return [[0, s[0][1]], ...s, [1, top]];
};
const RAMP = stops([BRAND.shadow, BRAND.deep, BRAND.charcoal, BRAND.charcoal80, BRAND.charcoal60, BRAND.charcoal40, BRAND.mineral], rgb(BRAND.mineral));

function rampAt(R, v) {
  for (let i = 1; i < R.length; i++)
    if (v <= R[i][0]) {
      const [t0, a] = R[i - 1];
      const [t1, b] = R[i];
      const u = t1 > t0 ? (v - t0) / (t1 - t0) : 0;
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
  return R[R.length - 1][1];
}

// un colore qualunque → colore del brand (stessa luminosità, rampa verde o corallo)
export function brandRGB(r, g, b) {
  return rampAt(RAMP, (0.3 * r + 0.59 * g + 0.11 * b) / 255);
}

export function brandInt(c) {
  if (typeof c !== "number" || !isFinite(c)) return c;
  const [r, g, b] = brandRGB((c >> 16) & 255, (c >> 8) & 255, c & 255);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

const hex2 = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
export function brandStr(s) {
  if (typeof s !== "string") return typeof s === "number" ? brandInt(s) : s;
  let m = s.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const [r, g, b] = brandRGB(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16));
    return `#${hex2(r)}${hex2(g)}${hex2(b)}${h.length === 8 ? h.slice(6) : ""}`;
  }
  m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (m) {
    const [r, g, b] = brandRGB(+m[1], +m[2], +m[3]);
    return m[4] != null ? `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${m[4]})` : `#${hex2(r)}${hex2(g)}${hex2(b)}`;
  }
  return s;
}

// aggancia la palette a Phaser: tutto quello che viene colorato passa dal brand
export function installBrand(Phaser) {
  const wrap = (proto, name, fn) => {
    const orig = proto?.[name];
    if (!orig || orig._brand) return;
    const w = function (...a) {
      return orig.apply(this, fn(a));
    };
    w._brand = true;
    proto[name] = w;
  };
  const G = Phaser.GameObjects.Graphics.prototype;
  wrap(G, "fillStyle", ([c, ...r]) => [brandInt(c), ...r]);
  wrap(G, "lineStyle", ([w, c, ...r]) => [w, brandInt(c), ...r]);
  wrap(G, "fillGradientStyle", ([a, b, c, d, ...r]) => [brandInt(a), brandInt(b), brandInt(c), brandInt(d), ...r]);
  wrap(G, "lineGradientStyle", ([w, a, b, c, d, ...r]) => [w, brandInt(a), brandInt(b), brandInt(c), brandInt(d), ...r]);
  const S = Phaser.GameObjects.Shape?.prototype;
  wrap(S, "setFillStyle", ([c, ...r]) => [brandInt(c), ...r]);
  wrap(S, "setStrokeStyle", ([w, c, ...r]) => [w, brandInt(c), ...r]);
  const T = Phaser.GameObjects.TextStyle?.prototype;
  wrap(T, "setColor", ([c, ...r]) => [brandStr(c), ...r]);
  wrap(T, "setStroke", ([c, ...r]) => [brandStr(c), ...r]);
  wrap(T, "setBackgroundColor", ([c, ...r]) => [brandStr(c), ...r]);
  wrap(T, "setShadowColor", ([c, ...r]) => [brandStr(c), ...r]);
  wrap(T, "setStyle", ([st, ...r]) => {
    if (st && typeof st === "object") {
      st = { ...st };
      for (const k of ["color", "stroke", "backgroundColor"]) if (st[k] != null) st[k] = brandStr(st[k]);
      if (st.shadow?.color) st.shadow = { ...st.shadow, color: brandStr(st.shadow.color) };
    }
    return [st, ...r];
  });
  const cam = Phaser.Cameras.Scene2D.Camera.prototype;
  wrap(cam, "setBackgroundColor", ([c, ...r]) => [brandStr(c), ...r]);
  // le tinte bianche non cambiano niente: si lasciano stare
  const tint = (a) => a.map((c) => (typeof c === "number" && c !== 0xffffff ? brandInt(c) : c));
  for (const k of ["Image", "Sprite", "TileSprite"]) {
    const p = Phaser.GameObjects[k]?.prototype;
    wrap(p, "setTint", tint);
    wrap(p, "setTintFill", tint);
  }
}
