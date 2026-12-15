import Phaser from "../phaser.js";
import { Sfx, setAmbient } from "../systems/Sfx.js";
import { getOrigin } from "../config/origins.js";
import { EMERGENCY_ACTIONS, EVENTS } from "../config/events.js";
import { completeEvent, currentEvent, dayTime, eventAt, failRun, getRun, cityZone, cityTemp, recordTask } from "../systems/RunManager.js";
import { PlantSensors } from "../input/PlantSensors.js";
import { Bionomad } from "../systems/Bionomad.js";
import { snowfall } from "../world/snow.js";
import { Hero25 } from "../entities/Hero25.js";
import { BioPanel, bioKeys } from "../ui/BioPanel.js";
import { eventCue, headAt } from "../ui/eventCue.js";
import { alertCue, C, controls, fadeIn, goTo, HEX, toast, txt, VIEW, BRAND } from "../ui/hud.js";
import { softPanel } from "../ui/hud.js";
import { getStreet3D, mount3D, LOC_X, PX_PER_M } from "../world/street3d.js";
import { airBox, cityChip, goalChip } from "../ui/hud25.js";

const OUTDOOR = new Set(["busstop", "foodtruck", "street"]);
const NAME25 = { reykjavik: "REYKJAVÍK", milano: "MILANO", delhi: "NEW DELHI" };
// all'aperto la logica resta in pixel su 1280 (40 px = 1 m) attorno al punto della via
const STREET_AT = { busstop: { m: LOC_X.busstop, px: 1012, points: { man: 770, stop: 1012 } }, foodtruck: { m: LOC_X.street, px: 640, points: {} } };

const NEAR = 80;
const STEP_BONUS = 0.04;
const EVENT_BONUS = 0.08;
const FEET = 764;
// temperatura esterna di base (all'aperto di giorno / di sera); al chiuso 21 °C
const OUT_TEMP = { day: 13, night: 8 };
// step che si completano appena si arriva
const REACH_TYPES = new Set(["reach"]);
const TARGET_NAMES = { hub: "BIONOMAD", door: "USCITA", boss: "CAPO", sofa: "DIVANO", home: "CASA" };

export class EventScene extends Phaser.Scene {
  constructor() {
    super("EventScene");
  }

  create() {
    this.run = getRun(this.registry);
    this.event = currentEvent(this.registry);
    if (!this.run || !this.event) {
      this.scene.start("MenuScene");
      return;
    }
    this._leaving = false;
    this.origin = getOrigin(this.registry);
    this.mode = "play";
    this.stepIndex = 0;
    this.holdMs = 0;
    this.oxygen = this.run.oxygen ?? 1;
    fadeIn(this);

    const loc = this.event.location;
    const outdoor = OUTDOOR.has(loc) || loc === "bus";
    this.indoor = !OUTDOOR.has(loc);
    this.time_ = dayTime(this.run);
    Bionomad.setOutside(cityTemp(this.run, this.event.out ?? (outdoor ? OUT_TEMP[this.time_] : 21)));
    setAmbient(OUTDOOR.has(loc) ? (this.time_ === "night" ? "night" : "city") : null);
    this.events.once("shutdown", () => {
      PlantSensors.send("E0");
      PlantSensors.oxygenOff();
    });
    if (OUTDOOR.has(loc) && this.origin.id === "reykjavik") snowfall(this, { intensity: 0.8 });

    // il mondo è la via 3D della città: gli interni (casa, ufficio, bus) sono stanze 3D, la fermata
    // e l'emergenza stanno sulla via vera. La logica resta in pixel e diventa metri per la scena 3D.
    this.st = getStreet3D(this.origin.id);
    this.view3d = mount3D(this.game, this.st);
    this.events.once("shutdown", () => { this.st.room(null); this.view3d.hide(); });
    this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
    this.wide = loc === "street";
    let startPx = 420;
    if (this.wide) {
      // emergenza: strada lunga fino a casa
      this.st.setLeg(LOC_X.street, LOC_X.homeEnd);
      this.worldW = Math.round((LOC_X.homeEnd - LOC_X.street) * PX_PER_M) + 580;
      this.points = { home: this.worldW - 160 };
      this.toM = (px) => LOC_X.street + (px - 420) / PX_PER_M;
      this.ppm = PX_PER_M;
    } else if (OUTDOOR.has(loc)) {
      const at = STREET_AT[loc] ?? STREET_AT.foodtruck;
      this.st.setLeg(at.m - 10, at.m);
      this.worldW = VIEW.w;
      this.points = { ...at.points };
      this.toM = (px) => at.m + (px - at.px) / PX_PER_M;
      this.ppm = PX_PER_M;
      if (this.points.man) this.man = this.st.npc(this.toM(this.points.man), 2);
    } else {
      // la mensa ha una sua stanza se la via 3D la offre (st.hasRoom("mensa")), altrimenti si usa l'ufficio
      const room = this.st.room(loc === "mensa" && !this.st.hasRoom?.("mensa") ? "office" : loc);
      this.worldW = VIEW.w;
      this.points = { ...room.points };
      this.toM = room.toM;
      this.ppm = room.ppm;
      if (loc === "bus") startPx = room.points.seat - 140;
    }
    this.sf = 0;
    if (loc === "office") this.points.boss = this.points.ac ?? 660;
    if (this.time_ === "night") this.add.rectangle(0, 0, VIEW.w, VIEW.h, 0x1a1208, 0.42).setOrigin(0).setScrollFactor(0).setDepth(30);

    // il personaggio della logica è invisibile: si vede quello disegnato della scena 3D
    this.player = new Hero25(this, startPx, FEET, { sound: true, depth: 500, speed: 230 });
    this.player.img.setVisible(false);
    this.player.shadow.setVisible(false);
    this.player.minX = 60;
    this.player.maxX = this.worldW - 60;
    this.player.screen = () => {
      const p = this.st.project(this.meters(), 2.6);
      return { x: p.x * VIEW.w, y: p.y * VIEW.h };
    };
    this.st.frame(0, this.meters(), 0);
    this.st.snap();
    // a casa si entra dalla porta (come nella cutscene finale), camminando verso sinistra
    if (loc === "home" && this.points.door) this.enterHome();

    // interfaccia pulita: luogo + task in alto a sinistra, respiro in alto al centro
    cityChip(this, NAME25[this.origin.id] ?? "MILANO");
    this.o2 = airBox(this, this.origin.pm25);
    this.chip = { update() {} };
    const goal = goalChip(this);
    this.tasks = {
      set: (title, lines, i = 0) => goal.set(title, [lines[Math.min(i, lines.length - 1)] ?? title]),
      setDark() {},
      setTime() {}
    };
    // solo sinistra / destra: le azioni partono da sole sui cerchi, non serve il tasto ●
    this.pad = controls(this, { action: false });
    this.mark = this.marker3d();
    this.bio = new BioPanel(this);
    // sfondo ravvicinato delle task: il posto in cui si è, di giorno o di sera
    this.bioContext = { kind: ["bus", "office", "home"].includes(loc) ? loc : loc === "mensa" ? (this.st.hasRoom?.("mensa") ? "mensa" : "office") : "street", night: this.time_ === "night" };
    // interni (pareti blu) e sera: testo chiaro; all'aperto di giorno: antracite
    this.tasks.setDark(this.bioContext.night || !OUTDOOR.has(loc));
    this.bioKeys = bioKeys(this);
    this.night = this.add.rectangle(0, 0, VIEW.w, VIEW.h, 0x182226, 0).setOrigin(0).setScrollFactor(0).setDepth(1300);
    this.input.keyboard.on("keydown-ESC", () => goTo(this, "MenuScene"));

    this.stepLabels = this.event.steps.map((s) => s.text.replace(/^[+!]\s*/, ""));
    if (this.event.emergency) this.startEmergency();
    this.startStep();
  }

  get step() {
    return this.event.steps[this.stepIndex];
  }

  refreshTasks(progress = null) {
    const title = `EVENTO ${this.run.index + 1}/${this.run.events.length} · ${this.event.title}`;
    if (this.step?.type === "emergency") {
      const need = this.step.cures;
      const done = Math.min(this.cures ?? 0, need);
      this.tasks.set(title, [done < need ? `TIENI IN VITA IL BIONOMAD · ${done}/${need}` : "TORNA A CASA"], 0, { progress });
      return;
    }
    this.tasks.set(title, this.stepLabels, this.stepIndex, { progress });
  }

  startStep() {
    const step = this.step;
    this.holdMs = 0;
    this.refreshTasks();
    const target = step.target && this.points[step.target];
    this.mark.c.setVisible(Boolean(target));
    if (target) {
      this.mark.c.x = target;
      this.mark.setLabel(TARGET_NAMES[step.target] ?? "");
      this.mark.setActive(false);
    }
    if (step.type === "bio") this.openBio(step);
    if (step.type === "notify") this.notify(step);
    if (step.type === "busLeaves") this.busLeaves();
    if (step.type === "emergency") {
      this.cures = 0;
      this.emTimer = 0;
      this.mark.c.x = this.points.home;
      this.mark.setLabel("CASA");
      this.mark.c.setVisible(true);
      this.refreshTasks();
    }
  }

  enterHome() {
    const p = this.player;
    p.x = this.points.door;
    p.maxX = this.points.door + 10;
    p.facing = -1;
    // si vede entrare: la porta si apre, esce dal vano e solo dopo cammina nella stanza
    p.minX = this.points.door;
    this.st.doorIn(() => {
      p.minX = 60;
      this.autoWalk = this.points.door - 170;
    });
  }

  // posizione nella scena 3D (metri) dalla x della logica
  meters() {
    return this.toM(this.player.x);
  }

  // cerchio della meta nella scena 3D, con il nome sopra (proiettato sullo schermo)
  marker3d() {
    const label = txt(this, 0, 0, "", { size: 14, weight: "700", color: "#16080F", origin: 0.5 }).setDepth(900).setVisible(false);
    const bg = this.add.rectangle(0, 0, 10, 26, 0xe9ea9f, 1).setStrokeStyle(2, 0x16080f).setDepth(899).setVisible(false);
    const scene = this;
    const c = {
      x: 0,
      visible: false,
      setVisible(v) {
        c.visible = v;
        scene.st.markAt(v ? scene.toM(c.x) : null);
        label.setVisible(v && !!label.text);
        bg.setVisible(v && !!label.text);
        return c;
      }
    };
    const tick = () => {
      if (!c.visible || !label.text || !label.active) return;
      scene.st.markAt(scene.toM(c.x));
      const p = scene.st.project(scene.toM(c.x), 3.7);
      label.setPosition(p.x * VIEW.w, p.y * VIEW.h);
      bg.setPosition(label.x, label.y).setSize(label.width + 18, 26);
    };
    this.events.on("update", tick);
    this.events.once("shutdown", () => this.events.off("update", tick));
    return {
      c,
      setActive(v) { scene.st.markOn(v); },
      setLabel(t) { label.setText(t); bg.width = label.width + 18; c.setVisible(c.visible); }
    };
  }

  // ---------- notifica (telefono / BIONOMAD) ----------

  notify(step, alerted = false) {
    // allerta poco prima di ogni task (non per la sveglia notturna, che ha già il suo risveglio)
    // se subito dopo si apre lo zaino, l'interruzione ("!" + titolone) la fa openBio
    const nextStep = this.event.steps[this.stepIndex + 1];
    const upcoming = nextStep?.type !== "bio" && this.event.steps.slice(this.stepIndex + 1).some((st) => st.type === "bio");
    if (!alerted && !step.wake && upcoming) {
      PlantSensors.send("A");
      Sfx.heads?.();
      alertCue(this, () => {
        if (this.step === step) this.notify(step, true);
      });
      return;
    }
    // niente attesa a gioco fermo: la notifica arriva subito e si può continuare a camminare.
    // Se il passo dopo apre lo zaino si lascia appena il tempo di leggerla.
    if (step.wake) {
      // svegliato nel cuore della notte: la stanza si schiarisce appena
      this.mode = "busy";
      this.tweens.add({ targets: this.night, fillAlpha: Math.max(0.35, this.duskA ?? 0), duration: 600 });
      this.tasks.setDark(true);
      this.player.img.setTexture(`${this.player.key}_idle`);
    }
    if (step.dusk) {
      // la giornata scorre: la luce cala (fine giornata in ufficio, corrente saltata a casa)
      this.duskA = step.dusk;
      this.tweens.add({ targets: this.night, fillAlpha: step.dusk, duration: 1400, ease: "Sine.easeInOut" });
      this.bioContext.night = true;
      if (step.dusk >= 0.35) this.tasks.setDark(true);
    }
    if (step.out != null) Bionomad.setOutside(cityTemp(this.run, step.out));
    PlantSensors.send("N");
    Sfx.announce?.();
    notification(this, step.line ?? step.text);
    this.tasks.setTime(step.line);
    const next = this.event.steps[this.stepIndex + 1];
    const wait = next?.type === "bio" ? 1100 : step.wake ? 900 : 250;
    this.time.delayedCall(wait, () => {
      if (this.step !== step) return;
      this.mode = "play";
      this.completeStep({ quiet: true });
    });
  }

  // ---------- pannello del BIONOMAD ----------

  // interruzione: il personaggio si ferma, "!" sopra la testa, titolone dell'evento, poi lo zaino
  openBio(step, emergency = false) {
    this.mode = "busy";
    this.bioEmergency = emergency;
    this.pad.setVisible(false);
    PlantSensors.send("A");
    eventCue(this, step, () => {
      if (this.mode !== "busy") return;
      this.mode = "bio";
      this.bio.show(step, { emergency });
    }, { at: headAt(this, this.player), emergency });
  }

  // task fallita: prima la schermata "EVENTO FALLITO", poi (con START) si va avanti
  closeBio(success) {
    if (!success) {
      // il feedback "non ce l'hai fatta in tempo" l'ha già mostrato lo zaino
      this.bio.close();
      this.finishBio(false);
      return;
    }
    this.finishBio(true);
  }

  showFailed(onContinue) {
    this.mode = "failed";
    this.pad.setVisible(false);
    const W = VIEW.w;
    const H = VIEW.h;
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(5000);
    const dim = this.add.rectangle(0, 0, W, H, 0x0b1220, 0.6).setOrigin(0);
    const card = this.add.graphics();
    softPanel(card, W / 2 - 270, H / 2 - 150, 540, 300, { alpha: 0.95, r: 24 });
    // X rossa in un cerchio
    const x = this.add.graphics();
    x.fillStyle(0x262b2c, 1);
    x.fillCircle(W / 2, H / 2 - 52, 52);
    x.lineStyle(12, 0xffffff, 1);
    x.lineBetween(W / 2 - 22, H / 2 - 74, W / 2 + 22, H / 2 - 30);
    x.lineBetween(W / 2 + 22, H / 2 - 74, W / 2 - 22, H / 2 - 30);
    const title = txt(this, W / 2, H / 2 + 36, "EVENTO FALLITO", { size: 40, weight: "700", color: "#262B2C", origin: 0.5 });
    const hint = txt(this, W / 2, H / 2 + 96, "si riparte tra un attimo…", { size: 18, color: HEX.c3, origin: 0.5 });
    c.add([dim, card, x, title, hint]);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 220 });
    this.tweens.add({ targets: hint, alpha: 0.35, duration: 700, yoyo: true, repeat: -1, delay: 400 });
    this.failCard = c;
    this.failContinue = onContinue;
    // si continua da soli dopo un attimo (START in partita mette solo in pausa);
    // dal PC si può accelerare con Invio, spazio o un tocco
    this.time.delayedCall(2600, () => {
      if (this.failCard === c) this.continueFailed();
    });
    this.time.delayedCall(400, () => {
      if (this.failCard !== c) return;
      const go = () => this.continueFailed();
      this.input.keyboard.once("keydown-ENTER", go);
      this.input.keyboard.once("keydown-SPACE", go);
      this.input.once("pointerup", go);
    });
  }

  continueFailed() {
    if (this.mode !== "failed" || !this.failCard) return;
    const c = this.failCard;
    const cb = this.failContinue;
    this.failCard = null;
    this.failContinue = null;
    this.tweens.killTweensOf(c.list);
    c.destroy();
    this.mode = "play";
    cb?.();
  }


  finishBio(success) {
    this.bio.close();
    recordTask(this.registry, success);
    this.run = getRun(this.registry);
    this.pad.setVisible(true);
    if (success) PlantSensors.send("G");
    if (this.bioEmergency) {
      this.bioEmergency = false;
      this.mode = "play";
      this.emTimer = 0;
      if (success) {
        this.cures += 1;
        const left = this.step.cures - this.cures;
        const bonus = left > 0 ? 0.18 : 0.4;
        this.addOxygen(bonus, true);
        this.player.o2Pop(1);
        this.player.bubble?.(10);
        Sfx.o2Gain();
        toast(this, left > 0 ? `CURA RIUSCITA · NE MANCANO ${left}` : "BIONOMAD STABILE · VAI A CASA", { duration: 1600 });
      } else {
        this.addOxygen(-0.08, true);
        this.player.o2Pop(-1);
        Sfx.negligence();
        this.cameras.main.shake(200, 0.006);
        toast(this, "TROPPO TARDI", { duration: 1600 });
      }
      this.refreshTasks();
      return;
    }
    this.mode = "play";
    this.completeStep();
  }

  negligence(type) {
    const messages = {
      forgot: "NEGLIGENZA · NON L'HAI CURATO IN TEMPO",
      dark: "NEGLIGENZA · IL BIONOMAD È RIMASTO AL BUIO",
      flood: "NEGLIGENZA · TROPPA ACQUA",
      cold: "NEGLIGENZA · TEMPERATURA SBAGLIATA",
      late: "NEGLIGENZA · SEI INTERVENUTO TROPPO TARDI"
    };
    // gioco più semplice: errori che costano la metà
    const cost = { forgot: 0.09, dark: 0.07, flood: 0.07, cold: 0.06 }[type] ?? 0.05;
    Sfx.negligence();
    this.player.o2Pop(-1);
    this.addOxygen(-cost, true);
    this.cameras.main.shake(220, 0.006);
    // a task finita il feedback dello zaino dice già com'è andata: niente scritta doppia
    if (!this.bio?.open || type === "flood") toast(this, messages[type] ?? "NEGLIGENZA", { y: 640, duration: 2200 });
    this.run.negligence = (this.run.negligence ?? 0) + 1;
    this.registry.set("run", this.run);
  }

  // ---------- BIONOMAD sul tavolo (ufficio) ----------

  placePack() {
    this.st.bare(true);
    this.player.setBare?.(true);
    Sfx.attach();
  }

  takePack() {
    this.st.bare(false);
    this.player.setBare?.(false);
    Sfx.attach();
  }

  // ---------- bus che parte ----------

  busLeaves() {
    this.mode = "busy";
    Sfx.whoosh?.();
    this.st.busPass(this.toM(this.points.stop ?? 1012), () => {
      toast(this, "IL BUS È PARTITO · FUORI FA FREDDO", { duration: 1800 });
      this.time.delayedCall(250, () => {
        if (this.mode === "done") return;
        this.mode = "play";
        this.completeStep({ quiet: true });
      });
    });
  }

  // ---------- emergenza ----------

  startEmergency() {
    PlantSensors.send("E1");
    const alarm = this.add.rectangle(0, 0, VIEW.w, VIEW.h, 0x262b2c, 0).setOrigin(0).setScrollFactor(0).setDepth(1400);
    this.tweens.add({ targets: alarm, fillAlpha: 0.08, duration: 450, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.alarm = alarm;
    toast(this, "EMERGENZA · IL BIONOMAD È COMPROMESSO", { duration: 2600 });
  }

  // ---------- azioni ----------

  near() {
    const t = this.step?.target && this.points[this.step.target];
    return t !== undefined && t !== null && Math.abs(this.player.x - t) < NEAR;
  }

  onAction() {
    const step = this.step;
    if (this.mode !== "play" || !step || !this.near()) return;
    if (REACH_TYPES.has(step.type)) return;
    // vicino al divano basta una pressione (● a schermo, SPAZIO o START del BIONOMAD)
    if (step.type === "sleep") return this.fallAsleep(step);
    if (step.type === "talk") {
      toast(this, step.line ?? "", { duration: 2400 });
      this.mode = "busy";
      this.time.delayedCall(900, () => {
        this.mode = "play";
        this.completeStep();
      });
      return;
    }
    if (step.type === "place") this.placePack();
    if (step.type === "take") this.takePack();
    this.completeStep();
  }

  // uscita automatica come l'entrata in casa: la porta si apre, si cammina fino al vano,
  // si sparisce oltre la soglia, la porta si richiude e il passo è completato
  walkOut() {
    if (this.leaving || this.mode !== "play") return;
    this.leaving = true;
    this.mode = "busy";
    this.mark.setActive(false);
    this.mark.c.setVisible(false);
    this.pad.highlight(false);
    const p = this.player;
    const dx = this.points.door;
    this.st.door(true);
    p.minX = Math.min(p.minX, dx - 10);
    p.maxX = Math.max(p.maxX, dx + 10);
    this.autoDir = dx >= p.x ? 1 : -1;
    this.autoWalk = dx;
    this.autoDone = () => {
      // si gira verso la porta, entra nel vano e la porta si richiude dietro di lui
      this.st.doorOut(() => {
        this.leaving = false;
        this.mode = "play";
        this.completeStep();
      });
    };
  }

  // ci si addormenta da soli: la stanza si spegne piano, poi il passo è completato
  fallAsleep(step) {
    if (this.mode !== "play" || this.sleeping) return;
    this.sleeping = true;
    this.mode = "busy";
    this.mark.setActive(false);
    this.pad.highlight(false);
    const p = { v: 0 };
    const from = this.night.fillAlpha;
    this.tweens.add({
      targets: p,
      v: 1,
      duration: step.duration ?? 1500,
      ease: "Sine.easeInOut",
      onUpdate: () => {
        this.refreshTasks(p.v);
        this.night.fillAlpha = Math.max(from, p.v * 0.7);
      },
      onComplete: () => {
        this.sleeping = false;
        this.mode = "play";
        this.completeStep({ quiet: true });
      }
    });
  }

  completeStep({ quiet = false } = {}) {
    // a evento chiuso (o dopo la fine dei passi) non si avanza più: niente doppie chiusure
    if (this.mode === "done" || this.stepIndex >= this.event.steps.length) return;
    if (!quiet) {
      Sfx.o2Gain();
      this.addOxygen(STEP_BONUS);
      this.player.o2Pop(1);
    }
    this.stepIndex += 1;
    if (this.stepIndex >= this.event.steps.length) this.finishEvent();
    else this.startStep();
  }

  finishEvent() {
    this.mode = "done";
    this.mark.c.setVisible(false);
    this.tasks.set(`EVENTO · ${this.event.title}`, ["EVENTO COMPLETATO"], 1);
    this.addOxygen(EVENT_BONUS);
    Sfx.task();
    toast(this, "EVENTO COMPLETATO", { duration: 1500 });
    PlantSensors.send("E0");
    this.time.delayedCall(1100, () => {
      const here = this.event.endsAt ?? this.event.location;
      const finished = completeEvent(this.registry, Math.min(1, this.oxygen));
      const run = getRun(this.registry);
      const nextId = run.events[run.index];
      // già a casa a fine giornata: niente tragitto, si va alla cutscene finale.
      // Evento successivo nello stesso posto (ufficio → ufficio, casa → casa): si resta lì.
      if (finished && here === "home") goTo(this, "OutroScene", { inside: this.event.location === "home", night: this.event.steps.some((st) => st.type === "sleep") });
      else if (!finished && nextId && eventAt(run)?.location === here) goTo(this, "EventScene");
      else goTo(this, "TravelScene");
    });
  }

  addOxygen(amount, raw = false) {
    const gain = amount > 0 && !raw ? amount * (this.origin.regen ?? 1) : amount;
    this.oxygen = Phaser.Math.Clamp(this.oxygen + gain, 0, 1);
  }

  fail() {
    if (this.mode === "done") return;
    this.mode = "done";
    this.oxygen = 0;
    this.bio.close();
    this.mark.c.setVisible(false);
    this.pad.setVisible(false);
    failRun(this.registry);
    PlantSensors.send("L"); // buzzer: partita persa
    Sfx.gameOver();
    toast(this, "OSSIGENO ESAURITO", { duration: 3000 });
    this.st.faint();
    this.player.faint(() => this.time.delayedCall(900, () => goTo(this, "EndScene", { result: "lose" })));
  }

  update(time, delta) {
    if (!this.player || this.mode === "done") {
      this.o2?.set(this.oxygen ?? 0, time);
      if (this.player) this.st.frame(Math.min(delta, 50) / 1000, this.meters(), 0);
      return;
    }
    this.bioKeys(delta);
    Bionomad.update(delta);
    this.chip.update(time);
    const input = this.pad.poll();
    let dir = input.dir;
    if (this.autoWalk != null) {
      // entrata in casa / uscita dall'ufficio: qualche passo da solo
      dir = this.autoDir ?? -1;
      if (dir < 0 ? this.player.x <= this.autoWalk : this.player.x >= this.autoWalk) {
        this.autoWalk = null;
        this.autoDir = null;
        this.player.maxX = this.worldW - 60;
        const cb = this.autoDone;
        this.autoDone = null;
        cb?.();
      }
    }
    this.player.frozen = this.mode !== "play" && this.autoWalk == null;
    this.player.update(dir, delta);
    this.view3d.sync();
    this.st.frame(Math.min(delta, 50) / 1000, this.meters(), this.player.vx / this.ppm);

    const step = this.step;
    if (this.mode === "bio") {
      const r = this.bio.update(delta);
      if (r.negligence) this.negligence(r.negligence);
      if (r.done) this.closeBio(true);
      else if (r.failed) this.closeBio(false);
    } else if (this.mode === "play" && step) {
      const near = this.near();
      this.mark.setActive(near);
      this.pad.highlight(false);
      // niente conferme: arrivati sul cerchio l'azione parte da sola (prendere o posare lo zaino,
      // parlare, addormentarsi, uscire dalla porta)
      if (near && step.type === "exit") this.walkOut();
      else if (near && REACH_TYPES.has(step.type)) this.completeStep({ quiet: true });
      else if (near && ["place", "take", "talk", "sleep"].includes(step.type)) this.onAction();
      if (step.type === "emergency") this.updateEmergency(delta);
    }

    // mentre è aperta la schermata di evento fallito l'ossigeno non scende
    if (this.mode !== "failed") this.addOxygen(-(delta * Bionomad.stress()) / (this.origin.drainSeconds * 1000), true);
    this.o2.set(this.oxygen, time);
    // livello di ossigeno al LED RGB del dispositivo (solo quando cambia)
    const o = Math.round(this.oxygen * 100);
    PlantSensors.oxygen(o);
    if (o !== this.lastO2) {
      this.lastO2 = o;
      PlantSensors.send(`O:${o}`);
    }
    if (this.oxygen <= 0) this.fail();
  }

  updateEmergency(delta) {
    const step = this.step;
    this.emTimer += delta;
    const stable = this.cures >= step.cures;
    const atHome = this.player.x >= this.points.home - 40;
    if (!stable && this.emTimer > step.actionEveryMs) {
      // tre cure diverse fra loro, mai la stessa due volte
      if (!this.emBag?.length) this.emBag = Phaser.Utils.Array.Shuffle([...EMERGENCY_ACTIONS]);
      this.openBio(this.emBag.pop(), true);
    }
    else if (atHome && !stable) {
      if (!this.blockToast || this.time.now - this.blockToast > 2500) {
        this.blockToast = this.time.now;
        toast(this, "PRIMA METTI IN SICUREZZA IL BIONOMAD", { duration: 1600 });
      }
      this.emTimer = Math.max(this.emTimer, step.actionEveryMs - 900);
    } else if (atHome) {
      PlantSensors.send("E0");
      this.tweens.killTweensOf(this.alarm);
      this.alarm?.destroy();
      this.completeStep();
    }
  }
}

// notifica in stile telefono: scende dall'alto, resta un attimo e risale
export function notification(scene, line) {
  // notifica come sul telefono: arriva da destra in alto (non copre luogo, task e respiro),
  // icona del BIONOMAD colorata in base al bisogno, titolo, messaggio e tempo che scorre
  const msg = String(line).replace(/^NOTIFICA\s*·\s*/i, "");
  const low = msg.toLowerCase();
  const kind = /emergenza|subito|!/.test(low) ? "alert" : /acqua|irrig|sete/.test(low) ? "water" : /aria|polvere|ventil/.test(low) ? "air" : /luce|buio/.test(low) ? "light" : /freddo|caldo|temperatura|riscald/.test(low) ? "temp" : "info";
  // colori del brand biodom+ (verdi-acqua e inchiostro); l'urgenza resta in inchiostro scuro
  const col = { alert: BRAND.ink, water: BRAND.teal2, air: BRAND.teal3, light: BRAND.teal, temp: BRAND.teal2, info: BRAND.teal }[kind];
  const w = 420;
  const LIFE = 3400;
  const c = scene.add.container(VIEW.w + w / 2 + 20, 0).setDepth(2300).setScrollFactor(0);
  const g = scene.add.graphics();
  const icon = scene.add.graphics();
  const title = txt(scene, -w / 2 + 76, 0, "BIONOMAD", { size: 12, color: HEX.c3, origin: [0, 0] });
  title.setLetterSpacing?.(2);
  const when = txt(scene, w / 2 - 20, 0, "ora", { size: 12, color: HEX.c3, origin: [1, 0] });
  const t = txt(scene, -w / 2 + 76, 0, msg, { size: 17, weight: "500", wrap: w - 100, origin: [0, 0] });
  const h = Math.max(78, t.height + 52);
  title.y = -h / 2 + 14;
  when.y = -h / 2 + 14;
  t.y = -h / 2 + 32;
  softPanel(g, -w / 2, -h / 2, w, h, { alpha: 0.95, r: 22 });
  // icona: cerchio colorato con la foglia
  const ix = -w / 2 + 40;
  icon.fillStyle(col, 1);
  icon.fillCircle(ix, 0, 22);
  icon.fillStyle(0xffffff, 1);
  icon.beginPath();
  icon.moveTo(ix, 10);
  icon.lineTo(ix - 9, -2);
  icon.lineTo(ix, -13);
  icon.lineTo(ix + 9, -2);
  icon.closePath();
  icon.fillPath();
  icon.lineStyle(2, col, 1);
  icon.lineBetween(ix, 9, ix, -9);
  // anello che pulsa attorno all'icona e barra del tempo
  const ring = scene.add.graphics();
  const bar = scene.add.graphics();
  c.add([g, ring, icon, title, when, t, bar]);
  const y = 96 + h / 2;
  c.y = y;
  scene.tweens.add({ targets: c, x: VIEW.w - 28 - w / 2, duration: 420, ease: "Cubic.easeOut" });
  const t0 = scene.time.now;
  const tick = () => {
    if (!c.scene) return;
    const e = scene.time.now - t0;
    const p = Math.min(1, e / LIFE);
    ring.clear();
    const k = (e % 1000) / 1000;
    ring.lineStyle(3, col, 0.6 * (1 - k));
    ring.strokeCircle(ix, 0, 22 + k * 12);
    bar.clear();
    bar.fillStyle(C.c1, 1);
    bar.fillRoundedRect(-w / 2 + 76, h / 2 - 12, w - 100, 4, 2);
    bar.fillStyle(col, 1);
    bar.fillRoundedRect(-w / 2 + 76, h / 2 - 12, Math.max(4, (w - 100) * (1 - p)), 4, 2);
  };
  scene.events.on("update", tick);
  // un piccolo scossone all'arrivo, come una vibrazione
  scene.time.delayedCall(430, () => scene.tweens.add({ targets: c, angle: { from: -1.2, to: 1.2 }, duration: 60, yoyo: true, repeat: 2, onComplete: () => c.setAngle(0) }));
  let gone = false;
  const leave = () => {
    if (gone || !c.scene) return;
    gone = true;
    scene.tweens.add({
      targets: c,
      x: VIEW.w + w / 2 + 20,
      alpha: 0,
      duration: 340,
      ease: "Cubic.easeIn",
      onComplete: () => {
        scene.events.off("update", tick);
        c.destroy();
      }
    });
  };
  scene.time.delayedCall(LIFE, leave);
  // quando si apre lo zaino la notifica ha già fatto il suo lavoro: esce subito
  scene.events.once("bio-open", leave);
  return c;
}
