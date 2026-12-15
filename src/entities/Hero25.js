import Phaser from "../phaser.js";
import { Sfx } from "../systems/Sfx.js";
import { RIG, WALK25 } from "../art/o25.js";

// protagonista disegnato (pg.png) animato a pezzi: busto, coscia, stinco e scarpa per gamba.
// La camminata è quella del gioco vecchio (people.js): la coscia oscilla con sin(fase),
// il ginocchio si piega solo mentre la gamba va avanti, il corpo dondola appena.
// Stessa interfaccia del Walker (x, update, frozen, facing, o2Pop, faint, img).
const L1 = RIG.leg / 2;
const L2 = RIG.leg / 2;
const HIP_H = RIG.leg + RIG.sole; // altezza dell'anca da terra a gamba tesa

export class Hero25 {
  constructor(scene, x, feetY, { speed = 250, depth = 500, sound = true, scale = 1, bare = false } = {}) {
    this.scene = scene;
    this.isHero25 = true;
    this.s = scale;
    this.key = "hero25";
    this.pack = !bare;
    this.speed = speed;
    this.stride = 1;
    this.sound = sound;
    this.vx = 0;
    this.phase = 0;
    this.facing = 1;
    this.frozen = false;
    this.minX = 60;
    this.maxX = 1220;
    this.depth = depth;
    this.feetY = feetY;
    this.shadow = scene.add.ellipse(x + 6, feetY + 4, 120 * scale, 14 * scale, 0x141714, 0.2).setDepth(depth - 2);
    const part = (k) => scene.add.image(0, 0, "hero_" + k).setOrigin(RIG[k].ox, RIG[k].oy);
    this.legs = [0, 1].map((i) => {
      const leg = { shoe: part("shoe"), shin: part("shin"), thigh: part("thigh"), dot: scene.add.ellipse(0, 4, 74, 9, 0x101310, 0.35) };
      // la gamba dietro un po' più scura, come nel disegno
      if (i === 1) [leg.shoe, leg.shin, leg.thigh].forEach((p) => p.setTint(0xb9bdb7));
      return leg;
    });
    this.upper = part("upper");
    const [front, back] = this.legs;
    // camminata con lo zaino: i 6 fotogrammi disegnati; le gambe a pezzi servono solo senza zaino
    this.spr = scene.add.image(0, 0, "hero_i0").setOrigin(WALK25.ox, WALK25.oy);
    this.rig = [back.dot, front.dot, back.shoe, back.shin, back.thigh, front.shoe, front.shin, front.thigh, this.upper];
    this.img = scene.add.container(x, feetY, [...this.rig, this.spr]).setDepth(depth).setScale(scale);
    // compatibilità con il vecchio Walker: setTexture non serve più (lo zaino si toglie con setBare)
    this.img.setTexture = () => this.img;
    this.img.setFlipX = (v) => {
      this.facing = v ? -1 : 1;
      this.img.scaleX = this.facing * this.s;
      return this.img;
    };
    this.setBare(bare);
    this.bubbleMs = 600;
    this.pose(0, false);
  }

  get x() {
    return this.img.x;
  }

  set x(v) {
    this.img.x = v;
    this.shadow.x = v + 6;
  }

  // posa delle gambe (cinematica diretta, come i fotogrammi del gioco vecchio)
  pose(a, walking) {
    const bob = walking ? Math.abs(Math.cos(a)) * 3 : 0;
    const hx = 0;
    const hy = -HIP_H - bob;
    this.legs.forEach((leg, i) => {
      const s = i ? Math.PI : 0;
      const th = walking ? Math.sin(a + s) * 0.48 : i ? -0.05 : 0.07;
      const lift = walking ? Math.max(0, Math.cos(a + s)) * 0.75 : 0;
      const t2 = th - lift;
      const kx = hx + Math.sin(th) * L1;
      const ky = hy + Math.cos(th) * L1;
      const ax = kx + Math.sin(t2) * L2;
      const ay = ky + Math.cos(t2) * L2;
      leg.thigh.setPosition(hx, hy).setRotation(RIG.base - th);
      leg.shin.setPosition(kx, ky).setRotation(RIG.base - t2);
      // la scarpa resta quasi in piano: punta un po' su quando la gamba va avanti,
      // un po' giù quando spinge dietro
      const push = walking && Math.cos(a + s) < 0 ? Math.max(0, -Math.sin(a + s)) * 0.22 : 0;
      leg.shoe.setPosition(ax, ay).setRotation(RIG.shoeFlat - lift * 0.22 + push);
      // ombra di contatto: piena quando il piede è a terra
      const up = Math.max(0, -(ay + RIG.sole));
      leg.dot.setPosition(ax + 20, 3).setAlpha(Math.max(0, 1 - up / 24) * 0.9).setScale(Math.max(0.5, 1 - up / 60), 1);
    });
    this.upper.setPosition(hx, hy);
  }

  // zaino tolto (appoggiato sull'hub) o rimesso
  setBare(v) {
    this.pack = !v;
    this.upper.setTexture(v ? "hero_upper_bare" : "hero_upper");
    this.rig.forEach((o) => o.setVisible(v));
    this.spr.setVisible(!v);
    return this;
  }

  // fotogramma della camminata disegnata (0..5)
  frame(i) {
    this.idleMs = 0;
    this.spr.setTexture("hero_w" + i);
  }

  // da fermo: respiro con i 4 fotogrammi dell'idle, avanti e indietro (0 1 2 3 2 1)
  idle(delta) {
    const seq = [0, 1, 2, 3, 2, 1];
    this.idleMs = (this.idleMs ?? 0) + delta;
    const k = seq[Math.floor(this.idleMs / 230) % seq.length];
    this.spr.setTexture("hero_i" + k);
  }

  update(dir, delta) {
    if (this.dying || this.posing) return;
    this.dtS = this.dtS ? this.dtS + (Math.min(delta, 50) - this.dtS) * 0.25 : Math.min(delta, 50);
    const dt = this.dtS / 1000;
    // passo da camminata, non corsa: in strada al massimo ~3,5 m/s (140 px/s), partenza e frenata dolci
    const target = this.frozen ? 0 : dir * Math.min(this.speed, 140);
    // da fermo (scene automatiche, porte) frena subito: niente scivolate oltre il punto d'arrivo
    this.vx += (target - this.vx) * Math.min(1, dt * (this.frozen ? 14 : 3.5));
    if (Math.abs(this.vx) < 4 && !dir) this.vx = 0;
    this.x = Phaser.Math.Clamp(this.x + this.vx * dt, this.minX, this.maxX);
    if (this.x <= this.minX || this.x >= this.maxX) this.vx = 0;
    if (dir && !this.frozen) this.facing = dir;
    this.img.scaleX = this.facing * this.s;
    this.bubbleMs -= delta;
    if (this.bubbleMs <= 0) {
      this.bubble();
      this.bubbleMs = 700 + Math.random() * 900;
    }
    if (Math.abs(this.vx) > 10) {
      const before = Math.floor(this.phase * 2);
      this.phase = (this.phase + (Math.abs(this.vx) * dt) / WALK25.cycle / this.stride) % 1;
      if (this.sound && Math.floor(this.phase * 2) !== before) Sfx.step(false);
      this.moving = true;
      this.pose(this.phase * Math.PI * 2, true);
      this.frame(Math.floor(this.phase * WALK25.frames) % WALK25.frames);
    } else if (this.moving) {
      // fermata morbida: chiude il passo fino ai piedi uniti
      const goal = this.phase < 0.5 ? 0.5 : 1;
      this.phase = Math.min(goal, this.phase + dt * 1.6);
      if (this.phase >= goal - 0.001) {
        this.phase = goal % 1;
        this.moving = false;
        this.pose(0, false);
        this.idleMs = 0;
        this.idle(0);
      } else {
        this.pose(this.phase * Math.PI * 2, true);
        this.frame(Math.floor(this.phase * WALK25.frames) % WALK25.frames);
      }
    } else this.idle(delta);
  }

  // bollicine di ossigeno dalla felce nello zaino
  bubble(n = 1) {
    if (!this.pack || !this.img.active) return;
    if (!this.screen && !this.img.visible) return;
    const sc = this.scene;
    // personaggio disegnato altrove (via 3D): le bollicine partono dal suo zaino sullo schermo
    const sp = this.screen?.();
    for (let i = 0; i < n; i++) {
      const bx = sp ? sp.x - this.facing * (18 + Math.random() * 10) : this.x - this.facing * (52 + Math.random() * 20) * this.s;
      const by = sp ? sp.y + 20 - Math.random() * 10 : this.img.y - (250 + Math.random() * 20) * this.s;
      const b = sc.add.circle(bx, by, 2 + Math.random() * 1.6, 0xfbe7c9, 0.9).setDepth(this.depth + 1).setScrollFactor(sp ? 0 : this.img.scrollFactorX, sp ? 0 : this.img.scrollFactorY);
      sc.tweens.add({ targets: b, y: by - 60 - Math.random() * 50, x: bx + (Math.random() - 0.5) * 26, alpha: 0, duration: 1500 + Math.random() * 700, delay: i * 120, ease: "Sine.easeOut", onComplete: () => b.destroy() });
    }
  }

  o2Pop(sign = 1) {
    const sc = this.scene;
    const sp = this.screen?.();
    const x = Math.round(sp ? sp.x : this.x);
    const y = Math.round(sp ? sp.y - 40 : this.img.y - 330 * this.s);
    const t = sc.add.text(0, 0, sign >= 0 ? "O₂+" : "O₂−", { fontFamily: '"Archivo", Arial, sans-serif', fontSize: "22px", fontStyle: "bold", color: sign >= 0 ? "#1B1F1C" : "#ECEEE6", resolution: 2 }).setOrigin(0.5);
    const bg = sc.add.rectangle(0, 0, t.width + 18, t.height + 8, sign >= 0 ? 0xeceee6 : 0x1b1f1c, 1).setStrokeStyle(2, 0x1b1f1c);
    const c = sc.add.container(x, y, [bg, t]).setDepth(1550).setAlpha(0).setScrollFactor(sp ? 0 : this.img.scrollFactorX, 0);
    sc.tweens.add({ targets: c, alpha: 1, y: y - 10, duration: 220, ease: "Sine.easeOut" });
    sc.tweens.add({ targets: c, alpha: 0, y: y - 46, duration: 700, delay: 900, ease: "Sine.easeIn", onComplete: () => c.destroy() });
  }

  // svenimento: barcolla e cade in avanti, la felce si spegne
  faint(onDone) {
    if (this.dying) return;
    this.dying = true;
    this.frozen = true;
    this.vx = 0;
    const sc = this.scene;
    const img = this.img;
    const f = this.facing;
    const bx = img.x;
    this.pose(0, false);
    sc.tweens.add({ targets: img, x: bx + f * 5, duration: 150, yoyo: true, repeat: 3, ease: "Sine.easeInOut" });
    sc.time.delayedCall(1300, () => {
      sc.tweens.add({
        targets: img,
        angle: f * 80,
        x: bx + f * 40,
        y: img.y - 20,
        duration: 560,
        ease: "Quad.easeIn",
        onComplete: () => {
          sc.cameras.main.shake(140, 0.004);
          img.each?.((p) => p.setTint?.(0x9aa096));
          onDone?.();
        }
      });
      sc.tweens.add({ targets: this.shadow, scaleX: 2, x: bx + f * 80, duration: 560 });
    });
  }

  // gesto con lo zaino (intro: lo prende dall'hub e lo indossa; finale: se lo sfila e lo appoggia).
  // Si abbassa un attimo verso l'hub, lo zaino compare (o sparisce) sulla schiena.
  packSwap(mode, { onAttach, onDone, hub } = {}) {
    const sc = this.scene;
    this.posing = true;
    this.moving = false;
    this.vx = 0;
    this.pose(0, false);
    const img = this.img;
    const y0 = img.y;
    const item = hub ? sc.add.image(hub[0], hub[1], "hero_pack_item").setOrigin(0.5, 1).setScale(this.s).setDepth(this.depth - 1).setScrollFactor(img.scrollFactorX, img.scrollFactorY) : null;
    if (item) item.setVisible(mode === "wear");
    sc.tweens.add({ targets: img, y: y0 + 10 * this.s, angle: 4 * this.facing, duration: 420, yoyo: true, hold: 380, ease: "Sine.easeInOut" });
    sc.time.delayedCall(560, () => {
      this.setBare(mode !== "wear");
      if (item) item.setVisible(mode !== "wear");
      Sfx.blip?.();
      onAttach?.();
    });
    sc.time.delayedCall(1300, () => {
      img.y = y0;
      img.angle = 0;
      this.posing = false;
      onDone?.();
    });
  }

  setDepth(d) {
    this.img.setDepth(d);
    this.shadow.setDepth(d - 2);
  }

  destroy() {
    this.img.destroy();
    this.shadow.destroy();
  }
}
