import Phaser from "./phaser.js";
import { toggleMute, unlockAudio } from "./systems/Sfx.js";
import { gameConfig } from "./config/gameConfig.js";
import { PauseScene } from "./scenes/PauseScene.js";
import { PlantSensors } from "./input/PlantSensors.js";
import { filmOverlay, bandBackdrop } from "./ui/film.js";
import { filmLook } from "./art/filmLook.js";
import { installBrand } from "./art/brand.js";
import { installI18n } from "./config/i18n.js";
import { toast } from "./ui/hud.js";

// palette biodom (blu, stile a silhouette nello smog) su tutto quello che Phaser colora
// (riempimenti, linee, testi, sfondi, tinte): i colori scritti nelle scene finiscono sulla rampa blu
installBrand(Phaser);

// stile del riferimento OVUNQUE: ogni disegno che diventa texture (personaggi, zaino, oggetti,
// illustrazioni, crediti, tutorial) passa dalla palette smorzata + grana prima di entrare nel gioco.
// Escluse le texture interne di Phaser ("__…") e i canvas marcati _noFilm (logo del brand).
const addCanvas0 = Phaser.Textures.TextureManager.prototype.addCanvas;
Phaser.Textures.TextureManager.prototype.addCanvas = function (key, source, skipCache) {
  // escluse anche le strisce sottili (sfumature allungate a tutto schermo): la grana stirata
  // diventerebbe righe; la pellicola sopra il gioco le copre già
  const thin = source && (source.width < 48 || source.height < 48);
  if (source && !thin && !String(key).startsWith("__") && !source._noFilm) filmLook(source, source._filmOpts);
  return addCanvas0.call(this, key, source, skipCache);
};
// anche le immagini caricate (foto della home, schede delle città, disegni in png) passano dal brand
const addImage0 = Phaser.Textures.TextureManager.prototype.addImage;
Phaser.Textures.TextureManager.prototype.addImage = function (key, source, dataSource) {
  // le illustrazioni della presentazione (brand_…) restano nei loro colori veri
  if (source && source.width >= 48 && source.height >= 48 && !String(key).startsWith("__") && !String(key).startsWith("brand_") && !dataSource) {
    try {
      const c = document.createElement("canvas");
      c.width = source.width;
      c.height = source.height;
      c.getContext("2d", { willReadFrequently: true }).drawImage(source, 0, 0);
      filmLook(c, { grain: 3 });
      return addCanvas0.call(this, key, c);
    } catch {
      // immagine non leggibile (origine diversa): resta com'è
    }
  }
  return addImage0.call(this, key, source, dataSource);
};

const game = new Phaser.Game({
  ...gameConfig,
  parent: "game"
});
window.game = game;
// italiano / inglese: i testi passano dalle traduzioni (lingua scelta nella schermata città)
installI18n(Phaser, game);
// Phaser è trasparente per lasciar vedere la via 3D sotto: tutte le altre scene
// (tranne la pausa, che sta sopra a un'altra) si ridanno il colore di fondo di sempre
game.events.once("ready", () => {
  for (const s of game.scene.scenes) {
    const key = s.sys.settings.key;
    // la strada e il tutorial hanno sotto la via 3D: niente fondo pieno
    if (["TravelScene", "PauseScene", "TutorialScene", "EventScene", "IntroScene", "OutroScene", "EndScene"].includes(key)) continue;
    s.sys.events.on("create", () => s.cameras.main.setBackgroundColor("#1C2B39"));
  }
});
// grana leggera e vignettatura sopra tutto il gioco
game.events.once("ready", () => filmOverlay(game.canvas));
// smog sfumato nelle bande ai lati del gioco
bandBackdrop();
// niente pulsanti a schermo (ESC, INVIO...): sul tablet si gioca con la pianta e i tasti.
// Schermo intero: il browser lo concede solo dopo un tocco, quindi lo si richiede a ogni tocco
// finché non è attivo (se il gioco è installato come app è già a tutto schermo e non serve).
function goFullscreen() {
  const installed = window.matchMedia("(display-mode: fullscreen)").matches || window.matchMedia("(display-mode: standalone)").matches;
  if (installed || document.fullscreenElement || document.webkitFullscreenElement) return;
  const el = document.documentElement;
  const enter = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!enter) return;
  Promise.resolve(enter.call(el, { navigationUI: "hide" }))
    .then(() => screen.orientation?.lock?.("landscape").catch(() => {}))
    .catch(() => {});
}
window.addEventListener("pointerup", goFullscreen);
window.addEventListener("touchend", goFullscreen);
// pagina ricaricata: se l'Arduino era già stato autorizzato, si ricollega da solo
PlantSensors.autoConnect();
// avviso in qualsiasi schermata quando la pianta si collega o si scollega (cavo o Wi-Fi)
let plantWas = false;
// tablet (schermo touch, senza mouse): con la pianta collegata il touch sul gioco è spento,
// si gioca solo con la pianta e i tasti. Il tocco serve ancora solo per lo schermo intero.
// tablet o telefono: user agent mobile, oppure iPad (si presenta come Mac ma ha il touch)
const ua = navigator.userAgent || "";
const isTablet = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
function touchLock(on) {
  if (!isTablet || !game.input) return;
  // Phaser ascolta il tocco anche su tutta la finestra: si spengono proprio touch e "mouse" (iPad)
  if (game.input.touch) game.input.touch.enabled = !on;
  if (game.input.mouse) game.input.mouse.enabled = !on;
}
game.events.once("ready", () => touchLock(PlantSensors.state.connected));
PlantSensors.onChange((on) => {
  touchLock(on);
  if (on === plantWas) return;
  plantWas = on;
  const scenes = game.scene.getScenes(true);
  const top = scenes[scenes.length - 1];
  if (top) toast(top, on ? "Pianta collegata ✓" : "Pianta scollegata", { duration: on ? 2200 : 3200 });
});

// schermo sempre acceso finché il gioco è aperto (niente standby di PC / tablet durante la mostra).
// Il browser lo toglie quando la pagina va in secondo piano: lo si richiede appena torna visibile.
let wakeLock = null;
async function keepAwake() {
  try {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible" || wakeLock) return;
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => (wakeLock = null));
  } catch {
    // non supportato o negato: si riprova al prossimo tocco
  }
}
keepAwake();
document.addEventListener("visibilitychange", keepAwake);
window.addEventListener("pointerdown", keepAwake);
window.addEventListener("keydown", keepAwake);

// audio: si sblocca al primo tocco; M lo attiva e disattiva
window.addEventListener("keydown", (e) => {
  unlockAudio();
  if (e.code === "KeyM") toggleMute();
  // P: pausa per il team
  if (e.code === "KeyP" && !e.repeat) PauseScene.toggle(game);
});
window.addEventListener("pointerdown", () => unlockAudio());
// sul tablet: tocco con tre dita = pausa per il team
window.addEventListener("touchstart", (e) => {
  // con la pianta collegata il touch è spento: niente pausa con le dita (si usa START tenuto premuto)
  if (e.touches.length === 3 && !PlantSensors.state.connected) PauseScene.toggle(game);
});

// pulsante START (PLAY) del BIONOMAD
//   nei menu e nel tutorial  conferma (onStart() della scena)
//   durante la partita       mette in pausa; dalla pausa si riprende o si ricomincia per il
//                            giocatore successivo (le foglie scelgono, START conferma)
//   tenuto premuto           pausa / riprendi, ovunque
// Nel gameplay START non serve a nient'altro: le azioni partono da sole sui cerchi a terra.
// luci dei tasti arcade:
//   START         acceso nei menu, nel tutorial e in pausa (lì serve), spento in partita
//   ACQUA / ARIA  solo durante la task di irrigazione / ventilazione
const MENU_SCENES = new Set(["MenuScene", "TutorialScene", "SetupScene", "CreditsScene", "EndScene"]);
const topScene = (sm) => sm.getScenes(true).filter((sc) => !["BootScene", "PreloadScene"].includes(sc.scene.key)).pop();
function lampsFor(sm) {
  const top = topScene(sm);
  if (!top) return "";
  if (top.scene.key === "PauseScene") return "S";
  if (MENU_SCENES.has(top.scene.key)) return top.lampNow ?? "S";
  const goal = top.bio?.open && !top.bio.done ? top.bio.step?.goal : null;
  if (goal === "water") return "I";
  if (goal === "air") return "A";
  return "";
}

game.events.on("poststep", () => {
  const sm = game.scene;
  PlantSensors.lamps(lampsFor(sm));
  if (PlantSensors.takePause()) return PauseScene.toggle(game);
  if (!PlantSensors.takeStart()) return;
  // in pausa START conferma la voce scelta (riprendi / ricomincia)
  if (sm.isActive("PauseScene")) return sm.getScene("PauseScene").onStart();
  const top = topScene(sm);
  if (!top) return;
  if (MENU_SCENES.has(top.scene.key)) top.onStart?.();
  // titolone di un evento aperto: START conferma e apre lo zaino
  else if (top.confirmCue) top.confirmCue();
  else PauseScene.toggle(game);
});
