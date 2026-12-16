// interruzione di un evento (flow definitivo):
//   1) il personaggio si ferma e sopra di lui compare un grande punto esclamativo
//      (come quando si incontra qualcuno per strada nei giochi di ruolo)
//   2) un titolone con il nome dell'evento e la sintesi della task
//   3) il titolo sparisce e si apre lo zaino (lo fa chi chiama, in `done`)
// Il titolo si può chiudere prima con CONFERMA (Invio, spazio, un tocco).
import { Bionomad, IDEAL } from "../systems/Bionomad.js";
import { Sfx } from "../systems/Sfx.js";
import { FONT, softPanel, VIEW } from "./hud.js";

// palette biodom (thread dello stile): pannelli deep space blue, testo mineral white, accento charcoal blue
const T = { teal: 0x1c2b39, night: 0x111b24, lime: 0xf7f0ed, coral: 0x2b5d82, paper: 0xf7f0ed, soft: 0xa5b5c2 };

// nome dell'evento e sintesi della task, per tipo di cura (un passo può avere head/sub suoi)
export const HEADLINES = {
  light: { head: "Illuminazione insufficiente!", sub: "Regola la luminosità per consentire la fotosintesi al tuo BIONOMAD" },
  cold: { head: "Temperatura troppo bassa!", sub: "Gira la manopola e scalda il tuo BIONOMAD prima che la pianta geli" },
  hot: { head: "Temperatura troppo alta!", sub: "Gira la manopola e raffredda il tuo BIONOMAD prima che la pianta soffra" },
  water: { head: "Terreno secco!", sub: "Irriga il tuo BIONOMAD: basta una sola pressione" },
  air: { head: "Aria viziata!", sub: "Ventila il tuo BIONOMAD per ripulire l'aria dentro il vetro" }
};

// la temperatura è "fredda" o "calda" in base a fuori (se il passo non lo dice, conta lo stato attuale)
export function headline(step) {
  let key = step.goal;
  if (key === "temp") {
    const out = step.out ?? Bionomad.state.out ?? 20;
    key = out > IDEAL.tMax ? "hot" : "cold";
  }
  const h = HEADLINES[key] ?? { head: step.text ?? "", sub: step.hint ?? "" };
  return { head: step.head ?? h.head, sub: step.sub ?? h.sub };
}

// at = posizione sullo schermo della testa del personaggio ({x, y}); emergency = stile allarme
export function eventCue(scene, step, done, { at, emergency = false } = {}) {
  const D = 4900;
  const all = [];
  const { head, sub } = headline(step);
  let finished = false;
  const end = () => {
    if (finished) return;
    finished = true;
    all.forEach((o) => o.destroy());
    off();
    done?.();
  };

  // ---- 1) punto esclamativo sopra il personaggio, nello stile del gioco: un cerchio di vetro scuro
  //         con il "!" in bianco minerale, un alone di luce che respira e un'onda che si allarga
  const bx = Math.round(at?.x ?? VIEW.w / 2);
  const by = Math.round(Math.max(90, at?.y ?? VIEW.h / 2 - 160));
  const R = 38;
  const bang = scene.add.container(bx, by).setScrollFactor(0).setDepth(D);
  const halo = scene.add.image(0, 0, glowTexture(scene)).setBlendMode("ADD").setAlpha(0).setScale(0.55);
  const g = scene.add.graphics();
  softPanel(g, -R, -R, R * 2, R * 2, { fill: T.teal, r: R, alpha: 0.9 });
  // punta morbida verso la testa
  g.fillStyle(T.teal, 0.9);
  g.fillTriangle(-9, R - 3, 9, R - 3, 0, R + 11);
  // anello di luce sottile attorno al vetro
  g.lineStyle(1.5, T.paper, emergency ? 0.85 : 0.55);
  g.strokeCircle(0, 0, R - 5);
  const mark = scene.add.text(0, 1, "!", { fontFamily: FONT, fontSize: "50px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(0.5);
  bang.add([halo, g, mark]);
  all.push(bang);
  // onde di luce che si allargano dal cerchio quando compare (due, in emergenza tre)
  const waves = [];
  for (let i = 0; i < (emergency ? 3 : 2); i++) {
    const w = scene.add.graphics().setScrollFactor(0).setDepth(D - 1).setPosition(bx, by - 10);
    w.lineStyle(2, T.paper, 1);
    w.strokeCircle(0, 0, R);
    w.setAlpha(0).setScale(0.9);
    waves.push(w);
    all.push(w);
    scene.tweens.add({ targets: w, scale: 2.4, alpha: { from: 0.6, to: 0 }, duration: 900, delay: 120 + i * 260, ease: "Sine.easeOut" });
  }
  bang.setScale(0.3).setAlpha(0);
  scene.tweens.add({ targets: bang, scale: 1, alpha: 1, y: by - 10, duration: 320, ease: "Back.easeOut" });
  scene.tweens.add({ targets: halo, alpha: 0.9, duration: 260, delay: 80 });
  // l'alone respira finché il cerchio resta a schermo
  scene.tweens.add({ targets: halo, scale: 0.7, duration: emergency ? 260 : 420, delay: 340, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
  // il "!" fa un piccolo cenno, senza saltelli da fumetto
  scene.tweens.add({ targets: mark, scaleY: { from: 0.7, to: 1 }, duration: 380, delay: 120, ease: "Back.easeOut" });
  Sfx.heads?.();

  // ---- 2) titolone
  let card = null;
  scene.time.delayedCall(950, () => {
    if (finished) return;
    scene.tweens.add({ targets: bang, alpha: 0, scaleX: 0.6, scaleY: 0.6, duration: 160 });
    card = scene.add.container(0, 0).setScrollFactor(0).setDepth(D + 1);
    all.push(card);
    const dim = scene.add.rectangle(0, 0, VIEW.w, VIEW.h, T.night, 0.45).setOrigin(0);
    const H = 236;
    const Y = VIEW.h / 2 - H / 2 - 40;
    const band = scene.add.graphics();
    softPanel(band, 60, Y, VIEW.w - 120, H, { fill: emergency ? T.night : T.teal, r: 20, alpha: 0.88 });
    const kick = scene.add.text(VIEW.w / 2, Y + 40, emergency ? "EMERGENZA" : "EVENTO", { fontFamily: '"Roboto Mono", ui-monospace, monospace', fontSize: "16px", fontStyle: "bold", color: "rgba(247,240,237,0.6)", letterSpacing: 4, resolution: 2 }).setOrigin(0.5);
    const title = scene.add.text(VIEW.w / 2, Y + 104, head, { fontFamily: FONT, fontSize: "64px", fontStyle: "bold", color: "#F7F0ED", align: "center", resolution: 2 }).setOrigin(0.5);
    if (title.width > VIEW.w - 120) title.setScale((VIEW.w - 120) / title.width);
    const subT = scene.add.text(VIEW.w / 2, Y + 172, sub, { fontFamily: FONT, fontSize: "24px", color: "#F7F0ED", align: "center", wordWrap: { width: VIEW.w - 240 }, lineSpacing: 4, resolution: 2 }).setOrigin(0.5, 0);
    const hint = scene.add.text(VIEW.w / 2, Y + H + 46, "CONFERMA per intervenire", { fontFamily: '"Roboto Mono", ui-monospace, monospace', fontSize: "15px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(0.5);
    card.add([dim, band, kick, title, subT, hint]);
    // il titolo entra con un colpo: la banda si apre dal centro, il testo arriva un po' più grande
    dim.setAlpha(0);
    band.setScale(1, 0.05).setY(Y * 0.95 + (H / 2) * 0.95);
    scene.tweens.add({ targets: dim, alpha: 1, duration: 200 });
    scene.tweens.add({ targets: band, scaleY: 1, y: 0, duration: 260, ease: "Cubic.easeOut" });
    [kick, title, subT].forEach((o, i) => {
      const sx = o.scaleX;
      o.setAlpha(0).setScale(sx * 1.15);
      scene.tweens.add({ targets: o, alpha: 1, scale: sx, duration: 260, delay: 140 + i * 90, ease: "Back.easeOut" });
    });
    hint.setAlpha(0);
    scene.tweens.add({ targets: hint, alpha: 0.75, duration: 500, delay: 900, yoyo: true, repeat: -1 });
    Sfx.announce?.();
    // si va avanti da soli dopo il tempo di lettura, o prima con CONFERMA
    scene.time.delayedCall(2600, close);
    scene.time.delayedCall(500, () => {
      if (finished) return;
      kb.once("keydown-ENTER", close);
      kb.once("keydown-SPACE", close);
      scene.input.once("pointerup", close);
      // START del BIONOMAD: durante il titolo conferma invece di mettere in pausa (main.js)
      scene.confirmCue = close;
    });
  });
  const kb = scene.input.keyboard;
  let closing = false;
  function close() {
    if (closing || finished || !card) return;
    closing = true;
    scene.tweens.add({ targets: card, alpha: 0, duration: 200, onComplete: end });
  }
  function off() {
    kb.off("keydown-ENTER", close);
    kb.off("keydown-SPACE", close);
    scene.input.off("pointerup", close);
    if (scene.confirmCue === close) scene.confirmCue = null;
  }
  scene.events.once("shutdown", () => {
    finished = true;
    off();
  });
}

// testa del personaggio sullo schermo (via 3D: proiezione dello zaino; altrimenti lo sprite)
export function headAt(scene, player) {
  // via 3D: punto appena sopra la testa (in metri), così il "!" resta attaccato anche da lontano
  if (scene.st?.project && scene.meters) {
    const p = scene.st.project(scene.meters(), 2.6);
    return { x: p.x * VIEW.w, y: p.y * VIEW.h - 34 };
  }
  const sp = player?.screen?.();
  if (sp) return { x: sp.x, y: sp.y - 75 };
  if (!player?.img) return null;
  return { x: player.img.x - scene.cameras.main.scrollX, y: player.img.y - 380 * (player.s ?? 1) };
}

// alone morbido (luce additiva) dietro al punto esclamativo
function glowTexture(scene) {
  const key = "cue_glow";
  if (scene.textures.exists(key)) return key;
  const S = 256, c = document.createElement("canvas");
  c.width = c.height = S;
  c._noFilm = true;
  const x = c.getContext("2d");
  const gr = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, "rgba(247,240,237,0.5)");
  gr.addColorStop(0.35, "rgba(205,220,230,0.2)");
  gr.addColorStop(1, "rgba(125,152,173,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, S, S);
  scene.textures.addCanvas(key, c);
  return key;
}
