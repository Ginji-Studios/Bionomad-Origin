import Phaser from "../phaser.js";
import { Sfx, setAmbient } from "../systems/Sfx.js";
import { getOrigin } from "../config/origins.js";
import { dayTime, failRun, getRun, nextDestination, cityZone, cityTemp, travelTask, recordTask } from "../systems/RunManager.js";
import { Bionomad } from "../systems/Bionomad.js";
import { PlantSensors } from "../input/PlantSensors.js";
import { BioPanel, bioKeys } from "../ui/BioPanel.js";
import { biodomPoster } from "../art/biodom.js";
import { buildSkyline } from "../world/skyline.js";
import { Walker, smoothFollow } from "../entities/Walker.js";
import { npcKey, operatorKey, warmBare } from "../art/people.js";
import { snowfall } from "../world/snow.js";
import { careWithPack } from "../entities/packGesture.js";
import { controls, fadeIn, goTo, toast, VIEW } from "../ui/hud.js";
import { eventCue, headAt } from "../ui/eventCue.js";
import { Hero25 } from "../entities/Hero25.js";
import { getStreet3D, mount3D, LOC_X, PX_PER_M } from "../world/street3d.js";
import { actChip, airBox, cityChip, goalChip, placePill } from "../ui/hud25.js";

const FEET = 764;
const NAME25 = { reykjavik: "REYKJAVÍK", milano: "MILANO", delhi: "NEW DELHI" };
const PLACE_NAME = { home: "CASA", office: "UFFICIO", mensa: "MENSA", bus: "FERMATA DEL BUS", busstop: "FERMATA DEL BUS", foodtruck: "FOOD TRUCK", street: "STRADA" };
// tappe della giornata sulla via (metri): la mensa è poco oltre l'ufficio, il bus del ritorno
// lascia a una fermata vicino a casa
const LOC = { ...LOC_X, mensa: LOC_X.office + 12, busHome: LOC_X.homeEnd - 22 };

// tragitto a piedi tra un evento e l'altro: si cammina verso destra fino al riquadro
export class TravelScene extends Phaser.Scene {
  constructor() {
    super("TravelScene");
  }

  create() {
    this.run = getRun(this.registry);
    if (!this.run) {
      this.scene.start("MenuScene");
      return;
    }
    this._leaving = false;
    this.origin = getOrigin(this.registry);
    this.dest = nextDestination(this.registry);
    this.finished = this.run.index >= this.run.events.length;
    this.oxygen = this.run.oxygen ?? 1;
    this.events.once("shutdown", () => PlantSensors.oxygenOff());
    this.done = false;
    this.indoor = false;
    fadeIn(this);
    this.time_ = dayTime(this.run);
    setAmbient(this.time_ === "night" ? "night" : "city");

    // via 3D "Stampa arancio": questo tragitto è un tratto della via, dal luogo dell'ultimo evento
    // al prossimo (casa → bus → ufficio → Duomo → Porta Nuova). La logica resta in pixel: 40 px = 1 m.
    this.st = getStreet3D(this.origin.id);
    this.view3d = mount3D(this.game, this.st);
    const fromLoc = this.run.lastLocation ?? "home";
    this.fromM = LOC[fromLoc] ?? LOC.home;
    this.toM = this.dest.location === "home" ? LOC.homeEnd : LOC[this.dest.location] ?? LOC.homeEnd;
    if (Math.abs(this.toM - this.fromM) < 6) this.toM = Math.min(LOC_X.homeEnd, this.fromM + 24);
    this.back = this.toM < this.fromM;
    this.worldW = Math.round(Math.abs(this.toM - this.fromM) * PX_PER_M) + 420 + 170;
    this.st.setLeg(this.fromM, this.toM);
    this.events.once("shutdown", () => this.view3d.hide());
    this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
    // di sera la stessa via, più scura
    if (this.time_ === "night") this.add.rectangle(0, 0, VIEW.w, VIEW.h, 0x1a1208, 0.42).setOrigin(0).setScrollFactor(0).setDepth(30);
    this.passers = [];
    this.warm = [];
    const startX = this.back ? this.worldW - 420 : 420;
    // il personaggio della logica è invisibile: quello che si vede è l'omino disegnato della via 3D
    this.player = new Hero25(this, startX, 0, { sound: true, depth: 500, speed: 224 });
    this.player.img.setVisible(false);
    this.player.shadow.setVisible(false);
    this.player.minX = 60;
    this.player.maxX = this.worldW - 60;
    this.player.screen = () => {
      const p = this.st.project(this.meters(), 2.6);
      return { x: p.x * VIEW.w, y: p.y * VIEW.h };
    };
    if (this.back) this.player.facing = -1;
    this.goalX = this.back ? 170 : this.worldW - 170;
    this.mark = { setActive() {} };

    // HUD nello stile del prototipo (carta, china, ombra azzurra)
    cityChip(this, NAME25[this.origin.id] ?? "MILANO");
    this.place = placePill(this);
    this.o2 = airBox(this, this.origin.pm25);
    this.chip = { update() {} };
    this.tasks = goalChip(this);
    this.act = actChip(this);
    this.taskTitle = this.finished ? "FINE GIORNATA" : `VERSO L'EVENTO ${this.run.index + 1}/${this.run.events.length}`;
    this.goalLabel = `VAI A: ${PLACE_NAME[this.dest.location] ?? "ARRIVO"}`;
    this.tasks.set(this.taskTitle, [this.goalLabel], 0);
    // il BIONOMAD all'aperto: fuori fa più freddo, di sera ancora di più
    Bionomad.setOutside(cityTemp(this.run, this.time_ === "night" ? 8 : 13));
    this.bio = new BioPanel(this);
    this.bioContext = { kind: "street", night: this.time_ === "night" };
    this.tasks?.setDark(this.bioContext.night);
    this.bioKeys = bioKeys(this);
    this.mode = "play";
    // la cura del tragitto è decisa a inizio giornata (così non si ripete): arriva a metà strada
    this.travelCare = this.finished ? null : travelTask(this.run);
    this.taskAt = this.travelCare ? 0.32 + Math.random() * 0.22 : null;
    // anche in strada ci sono tutti e tre i tasti (◀ ▶ ●), come nelle stanze
    // solo sinistra / destra: le azioni partono da sole sui cerchi, non serve il tasto ●
    this.pad = controls(this, { action: false });
    this.pad.highlight(false);
    this.input.keyboard.on("keydown-ESC", () => goTo(this, "MenuScene"));
  }

  // posizione sulla via (metri) dalla x della logica
  meters() {
    const px = this.player.x;
    return this.back ? this.fromM - (this.worldW - 420 - px) / PX_PER_M : this.fromM + (px - 420) / PX_PER_M;
  }

  // il passante si ferma, si gira verso lo zaino, lo annaffia e la pianta rilascia ossigeno
  care(w) {
    // si ferma e cura la capsula esattamente come il protagonista nel menu
    w.caring = 4600;
    w.update(0, 16);
    w.vx = 0;
    careWithPack(this, w);
  }


  // manifesti BIODOM nel nuovo stile: pochi, a un terzo e a due terzi del percorso
  addPosters() {
    const spots = [0.34, 0.68].map((f, i) => [Math.round(this.worldW * f), (this.run.index * 2 + i) % 4]);
    // i cartelloni stanno DIETRO al marciapiede su cui si cammina: i pali poggiano più indietro
    // (sopra i piedi del personaggio), così chi passa è sempre davanti, mai a metà
    for (const [x, v] of spots) this.add.image(x, FEET - 38, biodomPoster(this, v)).setOrigin(0.5, 1).setScale(0.88).setDepth(150);
  }

  // notifica del BIONOMAD durante il tragitto: il personaggio si ferma, compare il "!",
  // poi il titolone dell'evento e infine si apre lo zaino
  travelTask() {
    const t = this.travelCare;
    this.mode = "busy";
    this.pad.setVisible(false);
    PlantSensors.send("A");
    this.tasks.setTime(t.line);
    this.tasks.set(this.taskTitle, [t.text, this.goalLabel], 0);
    eventCue(this, t, () => {
      PlantSensors.send("N");
      this.mode = "bio";
      this.bio.show(t);
    }, { at: headAt(this, this.player) });
  }

  closeTask(ok) {
    this.bio.close();
    recordTask(this.registry, ok);
    this.run = getRun(this.registry);
    this.pad.setVisible(true);
    this.mode = "play";
    this.tasks.set(this.taskTitle, [this.goalLabel], 0);
    if (ok) {
      PlantSensors.send("G");
      Sfx.o2Gain();
      this.oxygen = Math.min(1, this.oxygen + 0.1);
      this.player.o2Pop(1);
    } else {
      Sfx.negligence();
      this.oxygen = Math.max(0, this.oxygen - 0.12);
      this.player.o2Pop(-1);
    }
  }

  update(time, delta) {
    if (!this.player) return;
    this.view3d?.sync();
    if (this.warm?.length) {
      const g = this.warm[0];
      if (g.next().done) this.warm.shift();
    }
    this.passers.forEach((w) => {
      if (w.x <= w.minX + 5) w.dir = 1;
      if (w.x >= w.maxX - 5) w.dir = -1;
      // ogni tanto un passante si ferma a curare il suo zaino-serra
      if (w.caring > 0) {
        w.caring -= delta;
        w.update(0, delta);
        if (w.caring <= 0) {
          w.facing = w.dir;
          w.careIn = 5000 + Math.random() * 8000;
        }
        return;
      }
      w.careIn -= delta;
      if (w.careIn <= 0) this.care(w);
      w.update(w.dir, delta);
    });
    if (this.done) {
      this.o2.set(this.oxygen, time);
      this.st.frame(Math.min(delta, 50) / 1000, this.meters(), 0);
      return;
    }
    this.bioKeys(delta);
    Bionomad.update(delta);
    this.chip.update(time);
    const input = this.pad.poll();
    this.player.frozen = this.mode !== "play";
    this.player.update(input.dir, delta);
    if (this.mode === "bio") {
      const r = this.bio.update(delta);
      if (r.negligence === "flood") {
        Sfx.negligence();
        this.oxygen = Math.max(0, this.oxygen - 0.1);
      }
      if (r.done) this.closeTask(true);
      else if (r.failed) this.closeTask(false);
    }
    if (this.mode === "play" && this.taskAt != null) {
      const p = this.back ? (this.worldW - this.player.x) / this.worldW : this.player.x / this.worldW;
      if (p >= this.taskAt) {
        this.taskAt = null;
        this.travelTask();
      }
    }
    const drain = (this.origin.travelDrainSeconds ?? 300) * 1000;
    this.oxygen = Math.max(0, this.oxygen - (delta * Bionomad.stress()) / drain);
    this.o2.set(this.oxygen, time);
    // livello di ossigeno al dispositivo (buzzer quando è basso), solo quando cambia
    const o = Math.round(this.oxygen * 100);
    PlantSensors.oxygen(o);
    if (o !== this.lastO2) {
      this.lastO2 = o;
      PlantSensors.send(`O:${o}`);
    }
    const nearGoal = Math.abs(this.player.x - this.goalX) < 90;
    this.mark.setActive(nearGoal);
    this.pad.highlight(nearGoal);
    this.act.setOn(nearGoal);
    this.tasks.setDist(Math.abs(this.goalX - this.player.x) / 40);
    const m = this.meters();
    // agli incroci si rallenta, come nel prototipo
    this.player.speed = this.st.atCrossing(m) ? 116 : 224;
    this.st.frame(Math.min(delta, 50) / 1000, m, this.player.vx / PX_PER_M);
    const pl = this.st.placeAt(m);
    if (pl) this.place.show(pl.name);

    if (this.oxygen <= 0) {
      this.done = true;
      failRun(this.registry);
      PlantSensors.send("L"); // buzzer: partita persa
      Sfx.gameOver();
      toast(this, "OSSIGENO ESAURITO", { duration: 3000 });
      this.st.faint();
      this.player.faint(() => this.time.delayedCall(900, () => goTo(this, "EndScene", { result: "lose" })));
      return;
    }
    if (this.mode === "play" && (this.back ? this.player.x <= this.goalX + 20 : this.player.x >= this.goalX - 20)) {
      this.done = true;
      this.run.oxygen = this.oxygen;
      this.run.lastLocation = this.dest.location;
      this.registry.set("run", this.run);
      Sfx.confirm();
      goTo(this, this.finished ? "OutroScene" : "EventScene");
    }
  }
}
