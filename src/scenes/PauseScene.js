import Phaser from "../phaser.js";
import { setAudioPaused } from "../systems/Sfx.js";
import { box, button, C, ditherTitle, HEX, txt, VIEW } from "../ui/hud.js";
import { plantNav } from "../input/plantNav.js";
import { PlantSensors } from "../input/PlantSensors.js";

// pausa (START in partita, START tenuto premuto, tasto P o tocco con tre dita): congela tutto,
// audio compreso; da qui si riprende o si ricomincia per il giocatore successivo
const SKIP = ["BootScene", "PreloadScene", "PauseScene"];

export class PauseScene extends Phaser.Scene {
  constructor() {
    super("PauseScene");
  }

  static toggle(game) {
    const sm = game.scene;
    if (sm.isActive("PauseScene")) {
      sm.getScene("PauseScene").resumeGame();
      return;
    }
    const running = sm.getScenes(true).filter((sc) => !SKIP.includes(sc.scene.key));
    if (!running.length) return;
    const keys = running.map((sc) => sc.scene.key);
    running.forEach((sc) => sc.scene.pause());
    setAudioPaused(true);
    PlantSensors.send("Q"); // buzzer muto in pausa
    sm.run("PauseScene", { keys });
    sm.bringToTop("PauseScene");
  }

  init(data) {
    this.pausedKeys = data.keys ?? [];
  }

  create() {
    // due scelte: RIPRENDI la partita, oppure RICOMINCIA dal menu per il giocatore successivo.
    // Foglie (o frecce) per scegliere, START (o Invio) per confermare
    this.add.rectangle(0, 0, VIEW.w, VIEW.h, C.c0, 0.7).setOrigin(0);
    box(this, VIEW.w / 2 - 300, VIEW.h / 2 - 180, 600, 360, { alpha: 0.96, border: C.c4 });
    ditherTitle(this, VIEW.w / 2, VIEW.h / 2 - 110, "PAUSA", { size: 52, origin: 0.5 });
    const opts = [
      { label: "RIPRENDI ▶", fn: () => this.resumeGame() },
      { label: "NUOVO GIOCATORE ↺", fn: () => this.restartGame() }
    ];
    this.sel = 0;
    this.btns = opts.map((o, i) =>
      button(this, VIEW.w / 2 - 210 + i * 220, VIEW.h / 2 - 20, 200, 76, o.label, () => o.fn(), { primary: i === 0, size: 18 })
    );
    this.opts = opts;
    this.hint = txt(this, VIEW.w / 2, VIEW.h / 2 + 110, "FOGLIE PER SCEGLIERE · START PER CONFERMARE", { size: 14, color: HEX.c3, origin: 0.5 });
    this.mark = this.add.graphics();
    this.drawSel();
    plantNav(this, { left: () => this.move(-1), right: () => this.move(1) });
    this.input.keyboard.on("keydown-LEFT", () => this.move(-1));
    this.input.keyboard.on("keydown-RIGHT", () => this.move(1));
    this.input.keyboard.on("keydown-ENTER", () => this.onStart());
  }

  move(d) {
    this.sel = Phaser.Math.Clamp(this.sel + d, 0, this.opts.length - 1);
    this.drawSel();
  }

  drawSel() {
    const x = VIEW.w / 2 - 210 + this.sel * 220;
    this.mark.clear();
    this.mark.lineStyle(4, C.c4, 1);
    this.mark.strokeRoundedRect(x - 8, VIEW.h / 2 - 28, 216, 92, 12);
  }

  onStart() {
    this.opts[this.sel].fn();
  }

  // nuovo giocatore: si chiude la partita in corso e si torna al menu
  restartGame() {
    setAudioPaused(false);
    PlantSensors.send("X"); // buzzer e luci spenti
    this.pausedKeys.forEach((key) => this.scene.stop(key));
    this.scene.start("MenuScene");
  }

  resumeGame() {
    setAudioPaused(false);
    PlantSensors.send("R"); // il buzzer torna a suonare se serve
    this.pausedKeys.forEach((key) => {
      this.scene.get(key)?.input?.keyboard?.resetKeys();
      this.scene.resume(key);
    });
    this.scene.stop();
  }
}
