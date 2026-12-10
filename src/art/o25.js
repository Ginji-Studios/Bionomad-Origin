// stile 2.5D dei mockup: fondali fotografici in parallasse, marciapiede in primo piano,
// lampioni con le catene davanti, personaggio disegnato (pg.png) animato a pezzi.
// Le immagini stanno in src/assets/o25 (fondali già ripuliti da HUD, lampioni e catene).

export const FEET25 = 668; // linea del marciapiede (y dei piedi) a 1280x800
export const PAR = 0.42; // velocità del fondale rispetto al passo: profondità
export const LAMP_GAP = 560;
export const LANDMARKS = {"milano": [{"key": "milano_0", "name": "Navigli", "w": 1441, "h": 671}, {"key": "milano_1", "name": "Duomo", "w": 1457, "h": 671}, {"key": "milano_2", "name": "Porta Nuova", "w": 1489, "h": 671}], "reykjavik": [{"key": "reykjavik_0", "name": "Hallgrímskirkja", "w": 1461, "h": 671}, {"key": "reykjavik_1", "name": "Sólfar", "w": 1611, "h": 671}, {"key": "reykjavik_2", "name": "Harpa", "w": 1941, "h": 671}], "delhi": [{"key": "delhi_0", "name": "India Gate", "w": 1489, "h": 671}, {"key": "delhi_1", "name": "Lotus Temple", "w": 1573, "h": 671}, {"key": "delhi_2", "name": "Red Fort", "w": 1461, "h": 671}]};
export const GROUND = {"milano": {"w": 429, "h": 145}, "reykjavik": {"w": 639, "h": 145}, "delhi": {"w": 750, "h": 144}};
// fotogrammi disegnati della camminata (6 per ciclo), ancorati ai piedi
export const WALK25 = { frames: 6, ox: 0.4808, oy: 0.9600, cycle: 300 };
export const RIG = {"upper": {"ox": 0.7216981132075472, "oy": 0.9028925619834711}, "thigh": {"ox": 0.43352601156069365, "oy": 0.1141552511415525}, "shin": {"ox": 0.35, "oy": 0.12}, "shoe": {"ox": 0.16352201257861634, "oy": 0.30275229357798167}, "leg": 109.52499988587081, "base": 0.3089307439237416, "sole": 26.389908256880734, "shoeFlat": 0.12};
// le immagini stanno in src/assets/o25 e si risolvono rispetto a questo file: funziona con
// "npm run dev" (anche senza riavviarlo), con la build e aprendo i file direttamente
const url = (f) => new URL(`../assets/o25/${f}`, import.meta.url).href;

export function preload25(scene) {
  const L = scene.load;
  for (const c of Object.keys(LANDMARKS)) {
    for (const p of LANDMARKS[c]) {
      L.image(p.key, url(p.key + ".jpg"));
      L.image(p.key + "_fog", url(p.key + "_fog.png"));
    }
    L.image(c + "_ground", url(c + "_ground.jpg"));
    L.image("card_" + c, url("card_" + c + ".jpg"));
  }
  for (let i = 0; i < 6; i++) L.image("hero_w" + i, url("hero_w" + i + ".png"));
  for (const k of ["upper", "upper_bare", "pack_item", "thigh", "shin", "shoe"]) L.image("hero_" + k, url("hero_" + k + ".png"));
  L.image("home_bg", url("home.jpg"));
}

// lampione + catena: una tessera larga LAMP_GAP che si ripete (palo nero, base, globo bianco)
export function lampTexture(scene) {
  const key = "lamp25";
  if (scene.textures.exists(key)) return key;
  const W = LAMP_GAP, H = FEET25 + 20, S = 2;
  const c = document.createElement("canvas");
  c.width = W * S;
  c.height = H * S;
  c._noFilm = true;
  const g = c.getContext("2d");
  g.scale(S, S);
  const px = 120, top = 196, sag = 64;
  // catena: due metà, così la tessera si ripete senza stacchi
  for (const [a, b] of [[px - W, px], [px, px + W]]) {
    g.lineCap = "round";
    g.strokeStyle = "#262b28";
    g.lineWidth = 7;
    g.beginPath();
    for (let t = 0; t <= 1.0001; t += 0.025) {
      const x = a + (b - a) * t, y = top + sag * 4 * t * (1 - t);
      t ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    g.strokeStyle = "rgba(170,176,166,.35)";
    g.lineWidth = 1.5;
    g.beginPath();
    for (let t = 0; t <= 1.0001; t += 0.025) {
      const x = a + (b - a) * t, y = top - 2 + sag * 4 * t * (1 - t);
      t ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  // palo
  g.fillStyle = "#232825";
  g.fillRect(px - 6, 190, 12, FEET25 - 190 + 4);
  g.fillStyle = "rgba(150,156,146,.35)";
  g.fillRect(px - 4, 196, 2, FEET25 - 200);
  g.fillStyle = "#232825";
  g.beginPath();
  g.moveTo(px - 13, FEET25 + 4);
  g.lineTo(px - 9, FEET25 - 34);
  g.lineTo(px + 9, FEET25 - 34);
  g.lineTo(px + 13, FEET25 + 4);
  g.fill();
  g.fillRect(px - 10, 182, 20, 10);
  const glow = g.createRadialGradient(px, 166, 4, px, 166, 46);
  glow.addColorStop(0, "rgba(240,242,236,.55)");
  glow.addColorStop(1, "rgba(240,242,236,0)");
  g.fillStyle = glow;
  g.beginPath();
  g.arc(px, 166, 46, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#eef0ea";
  g.strokeStyle = "#262b28";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(px, 166, 17, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // luce a terra
  g.fillStyle = "rgba(236,238,230,.5)";
  g.beginPath();
  g.ellipse(px + 260, FEET25 + 12, 22, 4, 0, 0, Math.PI * 2);
  g.fill();
  const tex = scene.textures.addCanvas(key, c);
  tex.setFilter?.(1);
  return key;
}

// veli di foschia: macchie chiare morbide che scorrono a velocità diverse (profondità)
export function fogTexture(scene) {
  const key = "fog25";
  if (scene.textures.exists(key)) return key;
  const W = 1800, H = 800;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  c._noFilm = true;
  const g = c.getContext("2d");
  for (const [x, y, r, a] of [[300, 430, 420, 0.22], [1050, 380, 520, 0.18], [1550, 470, 380, 0.2], [700, 560, 300, 0.14]]) {
    const gr = g.createRadialGradient(x, y, 10, x, y, r);
    gr.addColorStop(0, `rgba(208,213,204,${a})`);
    gr.addColorStop(1, "rgba(208,213,204,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    // ripetizione: la stessa macchia a cavallo del bordo
    const g2 = g.createRadialGradient(x - W, y, 10, x - W, y, r);
    g2.addColorStop(0, `rgba(208,213,204,${a})`);
    g2.addColorStop(1, "rgba(208,213,204,0)");
    g.fillStyle = g2;
    g.fillRect(0, 0, W, H);
  }
  scene.textures.addCanvas(key, c);
  return key;
}

// strada 2.5D di un tragitto: il monumento del tragitto (uno per tappa) in parallasse,
// con la foschia ai lati, marciapiede e lampioni che scorrono col passo
export function buildStreet25(scene, cityId, leg) {
  const list = LANDMARKS[cityId] ?? LANDMARKS.milano;
  const lm = list[((leg % list.length) + list.length) % list.length];
  const PAD = 900;
  const x1 = PAD + lm.w;
  const scrollMax = Math.ceil((x1 + 260 - 1280) / PAR);
  const worldW = scrollMax + 1280;
  const top = FEET25 + 3 - lm.h;
  const far = scrollMax * PAR + 1280 + 40;
  const objs = [];
  const fogL = scene.add.image(-20, top, lm.key + "_fog").setOrigin(0).setDisplaySize(PAD + 24, lm.h).setScrollFactor(PAR, 0).setDepth(0);
  const panel = scene.add.image(PAD, top, lm.key).setOrigin(0).setScrollFactor(PAR, 0).setDepth(1);
  const fogR = scene.add.image(x1 - 2, top, lm.key + "_fog").setOrigin(0).setDisplaySize(Math.max(10, far - x1 + 4), lm.h).setScrollFactor(PAR, 0).setDepth(0);
  if (top > 0) objs.push(scene.add.rectangle(0, 0, 1280, top + 2, 0xc4c9c0).setOrigin(0).setScrollFactor(0).setDepth(-1));
  const fog = scene.add.tileSprite(0, 0, 1280, 800, fogTexture(scene)).setOrigin(0).setScrollFactor(0).setDepth(5);
  const g = GROUND[cityId] ?? GROUND.milano;
  const ground = scene.add.tileSprite(0, FEET25 - 8, 1280, Math.max(g.h, 800 - FEET25 + 8), cityId + "_ground").setOrigin(0).setScrollFactor(0).setDepth(10);
  const lamps = scene.add.tileSprite(0, 0, 1280, FEET25 + 20, lampTexture(scene)).setOrigin(0).setScrollFactor(0).setDepth(20);
  lamps.setTileScale(0.5, 0.5);
  const front = scene.add.tileSprite(0, 0, 1280, 800, fogTexture(scene)).setOrigin(0).setScrollFactor(0).setDepth(700).setAlpha(0.35);
  objs.push(fogL, panel, fogR, fog, ground, lamps, front);
  return {
    worldW,
    landmark: lm,
    centerX: PAD + lm.w / 2,
    objs,
    update(scrollX) {
      fog.tilePositionX = scrollX * 0.6;
      ground.tilePositionX = scrollX;
      lamps.tilePositionX = scrollX * 2;
      front.tilePositionX = scrollX * 1.25;
    },
    // il monumento è al centro dello schermo?
    landmarkOnScreen(scrollX) {
      return Math.abs(PAD + lm.w / 2 - scrollX * PAR - 640) < 360;
    }
  };
}

// cerchio a terra della meta (l'unico segnale: niente frecce né cartelli)
export function floorCircle(scene, x, y = FEET25 + 10) {
  const g = scene.add.graphics().setDepth(15);
  let on = false;
  scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: 1100,
    yoyo: true,
    repeat: -1,
    onUpdate: (tw) => {
      const p = tw.getValue();
      g.clear();
      g.fillStyle(0xeceee6, on ? 0.28 : 0.14);
      g.fillEllipse(x, y, 140 + p * 8, 24);
      g.lineStyle(3, 0xeceee6, 0.6 + 0.35 * p);
      g.strokeEllipse(x, y, 140 + p * 8, 24);
    }
  });
  return {
    g,
    setActive(v) {
      on = v;
      return this;
    }
  };
}
