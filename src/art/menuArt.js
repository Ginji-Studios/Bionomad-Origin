// Home e crediti come immagini 2D ferme nello stile della presentazione biodom+ (copertina):
// fondo verde petrolio con la trama di foglie, skyline di Milano nel nero melanzana, titolo
// O₂RIGIN in grottesco largo crema con i bordi sgranati e il contorno petrolio come il logo,
// il fiore della copertina che arriva da destra verso il titolo.
// Le immagini restano nei colori veri della presentazione (_noFilm: niente secondo passaggio).

export const P = { teal: "#003F3A", night: "#16080F", cream: "#EEEBDF", lime: "#E9EA9F", coral: "#FF6B5A", mint: "#D7EAC6", slate: "#7B969A" };
const art = (f) => new URL(`../assets/brand/${f}`, import.meta.url).href;

export function preloadMenuArt(scene) {
  for (const f of ["fondo.jpg", "fiore.png", "dionea.png", "statua.png", "monstera.png", "petri.png", "eucalipto.png"]) if (!scene.textures.exists("brand_" + f)) scene.load.image("brand_" + f, art(f));
}

// bordo sgranato da stampa: sfoca la maschera, aggiunge grana, la richiude a soglia
function roughen(c, { blur = 1.6, grain = 0.38, cut = 0.5, seed = 7 } = {}) {
  const w = c.width, h = c.height;
  const t = document.createElement("canvas");
  t.width = w;
  t.height = h;
  const x = t.getContext("2d", { willReadFrequently: true });
  x.filter = `blur(${blur}px)`;
  x.drawImage(c, 0, 0);
  x.filter = "none";
  const img = x.getImageData(0, 0, w, h), d = img.data;
  let s = seed * 7919 + 1;
  const src = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const a = d[i + 3] / 255 + (s / 2147483647 - 0.5) * grain;
    const on = a > cut;
    // colore dal disegno originale (il blur sporca i colori ai bordi)
    d[i] = src[i] || d[i];
    d[i + 1] = src[i + 1] || d[i + 1];
    d[i + 2] = src[i + 2] || d[i + 2];
    d[i + 3] = on ? 255 : 0;
  }
  x.putImageData(img, 0, 0);
  return t;
}
// maschera ingrossata (contorno pieno attorno alle lettere)
function grow(c, r, color) {
  const t = document.createElement("canvas");
  t.width = c.width;
  t.height = c.height;
  const x = t.getContext("2d");
  for (let a = 0; a < 24; a++) x.drawImage(c, Math.cos((a / 24) * Math.PI * 2) * r, Math.sin((a / 24) * Math.PI * 2) * r);
  x.drawImage(c, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = color;
  x.fillRect(0, 0, t.width, t.height);
  return t;
}

// titolo O₂RIGIN: grottesco largo e pesante, crema, bordi sgranati, contorno petrolio
export function titleArt(size = 168) {
  const c = document.createElement("canvas");
  c.width = Math.round(size * 6.4);
  c.height = Math.round(size * 1.55);
  const x = c.getContext("2d");
  const font = (px) => {
    x.font = `900 ${px}px "Archivo", "Archivo Black", Arial Black, sans-serif`;
    if ("fontStretch" in x) x.fontStretch = "expanded";
  };
  x.fillStyle = P.cream;
  x.textBaseline = "alphabetic";
  const base = Math.round(size * 1.08), x0 = Math.round(size * 0.12);
  font(size);
  x.fillText("O", x0, base);
  const wO = x.measureText("O").width;
  font(Math.round(size * 0.46));
  x.fillText("2", x0 + wO - size * 0.02, base + size * 0.16);
  const w2 = x.measureText("2").width;
  font(size);
  x.fillText("RIGIN", x0 + wO + w2 + size * 0.03, base);
  const rough = roughen(c, { blur: size / 90, grain: 0.42, seed: 3 });
  const out = document.createElement("canvas");
  out.width = c.width;
  out.height = c.height;
  const o = out.getContext("2d");
  o.drawImage(roughen(grow(rough, size * 0.07, P.teal), { blur: size / 70, grain: 0.5, seed: 9 }), 0, 0);
  o.drawImage(rough, 0, 0);
  out._noFilm = true;
  return out;
}

// skyline di Milano in silhouette: guglie del Duomo, Torre Velasca, Pirellone, Unicredit, CityLife
function skyline(x, W, H, top) {
  x.fillStyle = P.night;
  x.beginPath();
  x.moveTo(0, H);
  const pts = [];
  const add = (px, py) => pts.push([px, py]);
  add(0, top + 70);
  // Duomo: navata e una foresta di guglie, la Madonnina più alta
  add(30, top + 70); add(30, top + 30);
  for (let i = 0; i < 14; i++) { const gx = 40 + i * 17, gh = i === 7 ? 150 : 40 + ((i * 37) % 60); add(gx, top + 30); add(gx + 4, top + 30 - gh); add(gx + 8, top + 30); }
  add(290, top + 30); add(290, top + 60);
  // Torre Velasca: fusto e il "fungo" che sporge
  add(330, top + 60); add(330, top - 40); add(318, top - 52); add(318, top - 110); add(392, top - 110); add(392, top - 52); add(380, top - 40); add(380, top + 60);
  add(430, top + 75); add(470, top + 75);
  // Pirellone: lastra a lente
  add(470, top - 70); add(480, top - 80); add(540, top - 80); add(550, top - 70); add(550, top + 75);
  add(600, top + 90); add(640, top + 90); add(640, top + 40); add(700, top + 40); add(700, top + 95);
  // Unicredit con la guglia
  add(740, top + 95); add(750, top - 50); add(790, top - 60); add(795, top - 160); add(799, top - 60); add(830, top - 40); add(840, top + 95);
  add(880, top + 110); add(940, top + 110); add(940, top + 60); add(990, top + 60); add(990, top + 120);
  add(W, top + 130); add(W, H);
  pts.forEach(([px, py]) => x.lineTo(px, py));
  x.closePath();
  x.fill();
  // antenne
  x.fillRect(355, top - 150, 3, 40);
  x.fillRect(508, top - 120, 2, 40);
}

// la home: fondo, skyline, fiore, titolo (resta solo l'interfaccia da mettere sopra)
export function menuBackdrop(scene, heroCv) {
  const W = 1280, H = 800;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  const img = (k) => scene.textures.get("brand_" + k).getSourceImage();
  x.drawImage(img("fondo.jpg"), 0, 0, W, H);
  // skyline sgranato, poi il fiore della copertina intero che scende da destra sopra lo skyline,
  // poi il titolo davanti a tutto (il fiore passa sotto le lettere, come in copertina)
  const s = document.createElement("canvas");
  s.width = W;
  s.height = H;
  skyline(s.getContext("2d"), W, H, 470);
  x.drawImage(roughen(s, { blur: 1.4, grain: 0.5, seed: 5 }), 0, 0);
  const f = img("fiore.png");
  const fh = 800, fw = (fh * f.width) / f.height;
  x.drawImage(f, W - fw + 20, -20, fw, fh);
  // come il logo in copertina: le lettere poggiano sullo skyline e il contorno petrolio le stacca dal nero
  const t = titleArt(190);
  x.drawImage(t, 117, 255);
  // il personaggio dopo il titolo, così resta tutto davanti
  // il personaggio del gioco in piedi sul tetto, rivolto verso il titolo, con lo zaino e la piantina
  if (heroCv) {
    const hh = 230, hw = (hh * heroCv.width) / heroCv.height, fx = 1190, fy = 601;
    x.save();
    x.fillStyle = "rgba(22,8,15,0.55)";
    x.beginPath();
    x.ellipse(fx, fy - 2, 46, 7, 0, 0, Math.PI * 2);
    x.fill();
    x.translate(fx + hw / 2, fy - hh * 0.985);
    x.scale(-1, 1);
    // contorno nero melanzana: il personaggio si stacca dal fiore
    x.drawImage(grow(heroCv, 7, P.night), 0, 0, hw, hh);
    x.drawImage(heroCv, 0, 0, hw, hh);
    x.restore();
  }
  c._noFilm = true;
  return c;
}

// crediti e team: fondo petrolio con la trama, monstera grigio-azzurra e dionea lime ai lati, velati
export function creditsBackdrop(scene) {
  const W = 1280, H = 800;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  const img = (k) => scene.textures.get("brand_" + k).getSourceImage();
  x.drawImage(img("fondo.jpg"), 0, 0, W, H);
  const put = (k, px, py, h, a = 1, flip = false) => {
    const im = img(k), w = (h * im.width) / im.height;
    x.save();
    x.globalAlpha = a;
    if (flip) {
      x.translate(px + w, py);
      x.scale(-1, 1);
      x.drawImage(im, 0, 0, w, h);
    } else x.drawImage(im, px, py, w, h);
    x.restore();
  };
  put("monstera.png", -260, -120, 760, 0.55);
  put("dionea.png", W - 470, 180, 700, 0.5);
  put("petri.png", W - 250, -40, 300, 0.45);
  put("statua.png", -60, 420, 470, 0.35);
  // velo petrolio: le schede crema restano protagoniste
  x.fillStyle = "rgba(0,63,58,0.35)";
  x.fillRect(0, 0, W, H);
  c._noFilm = true;
  return c;
}
