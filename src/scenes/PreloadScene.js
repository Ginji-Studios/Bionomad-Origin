import Phaser from "../phaser.js";
import { loadLogos } from "../ui/logo.js";
import { loadPosters } from "../ui/posters.js";
import { registerPeople } from "../art/people.js";
import { FONT, HEX, txt } from "../ui/hud.js";
import { preload25 } from "../art/o25.js";
import { preloadMenuArt } from "../art/menuArt.js";
import { getStreet3D } from "../world/street3d.js";
import * as Bio from "../ui/BioPanel.js";

// i font (Archivo per i testi, Roboto Mono di riserva) arrivano da Google Fonts (index.html); se il tablet è offline
// si usa il monospace di sistema dopo al massimo 3 secondi
async function loadFont() {
  try {
    await Promise.race([Promise.all([document.fonts.load('400 24px "Archivo"'), document.fonts.load('800 24px "Archivo"'), document.fonts.load('expanded 900 24px "Archivo"'), document.fonts.load('400 24px "Roboto Mono"')]), new Promise((r) => setTimeout(r, 3000))]);
  } catch (error) {
    console.warn("Font non caricato, uso il monospace di sistema", error);
  }
}

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super("PreloadScene");
  }

  // fondali e personaggio del nuovo stile 2.5D (immagini in public/assets/o25)
  preload() {
    preload25(this);
    // illustrazioni della presentazione per la home e i crediti
    preloadMenuArt(this);
  }

  async create() {
    // la scritta resta sotto l'animazione HTML di caricamento (index.html), utile solo se manca
    const label = txt(this, 640, 400, "CARICAMENTO…", { size: 24, origin: 0.5, color: HEX.c3 });
    await loadFont();
    label.setFontFamily(FONT);
    // lascia disegnare la scritta prima dei calcoli pesanti
    await new Promise((r) => setTimeout(r, 30));
    registerPeople(this);
    await loadLogos(this);
    await loadPosters(this);
    // la via 3D di Milano si costruisce adesso, durante il caricamento (serve anche al personaggio della home)
    getStreet3D("milano");
    // texture dello zaino delle task (le disegna BioPanel): pronte adesso, non alla prima task
    Bio.warmBioTextures?.(this);
    this.scene.start("MenuScene");
    // la home è pronta: la teca di caricamento sfuma via
    window.o2Loader?.hide();
  }
}
