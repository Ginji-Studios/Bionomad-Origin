// immagini del personaggio disegnato (camminata, idle, pezzi) e schede città.
// La strada non usa più fondali fotografici: è la via 3D in world/street3d.js.

export const FEET25 = 668; // linea del marciapiede (y dei piedi) a 1280x800
// fotogrammi disegnati: camminata (6 per ciclo) e idle (4, respiro), ancorati ai piedi
export const WALK25 = { frames: 6, idle: 4, ox: 0.4821, oy: 0.9464, cycle: 300 };
export const RIG = {"upper": {"ox": 0.7216981132075472, "oy": 0.9028925619834711}, "thigh": {"ox": 0.43352601156069365, "oy": 0.1141552511415525}, "shin": {"ox": 0.35, "oy": 0.12}, "shoe": {"ox": 0.16352201257861634, "oy": 0.30275229357798167}, "leg": 109.52499988587081, "base": 0.3089307439237416, "sole": 26.389908256880734, "shoeFlat": 0.12};
// le immagini stanno in src/assets/o25 e si risolvono rispetto a questo file: funziona con
// "npm run dev" (anche senza riavviarlo), con la build e aprendo i file direttamente
const url = (f) => new URL(`../assets/o25/${f}`, import.meta.url).href;

export function preload25(scene) {
  const L = scene.load;
  // la strada ora è la via 3D (world/street3d.js): qui restano solo le schede città e il personaggio
  for (const c of ["milano", "reykjavik", "delhi"]) L.image("card_" + c, url("card_" + c + ".jpg"));
  for (let i = 0; i < 6; i++) L.image("hero_w" + i, url("hero_w" + i + ".png"));
  for (let i = 0; i < 4; i++) L.image("hero_i" + i, url("hero_i" + i + ".png"));
  for (const k of ["upper", "upper_bare", "pack_item", "thigh", "shin", "shoe"]) L.image("hero_" + k, url("hero_" + k + ".png"));
}

