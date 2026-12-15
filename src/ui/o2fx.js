// bolle di ossigeno in stile Limbo: sfere di vetro trasparenti con un bordo di luce e un piccolo
// riflesso, che nascono piccole dallo zaino, crescono salendo, ondeggiano come in acqua e alla
// fine scoppiano in un anello sottile. Una delle bolle porta la scritta O₂.
// Uso: o2Bubbles(scene, x, y, { n: 10, depth: 1600, spread: 50, rise: 220 })
const KEY = "o2_bubble_fx";

function bubbleTexture(scene) {
  if (scene.textures.exists(KEY)) return KEY;
  const S = 96, c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d");
  const r = S / 2 - 4;
  // interno appena velato, bordo più chiaro (come una bolla vera in controluce)
  const g = x.createRadialGradient(S / 2, S / 2, r * 0.2, S / 2, S / 2, r);
  g.addColorStop(0, "rgba(247,240,237,0.04)");
  g.addColorStop(0.75, "rgba(247,240,237,0.12)");
  g.addColorStop(0.93, "rgba(247,240,237,0.65)");
  g.addColorStop(1, "rgba(247,240,237,0)");
  x.fillStyle = g;
  x.beginPath();
  x.arc(S / 2, S / 2, r, 0, 7);
  x.fill();
  // riflesso in alto a sinistra
  x.strokeStyle = "rgba(247,240,237,0.9)";
  x.lineWidth = 3.5;
  x.lineCap = "round";
  x.beginPath();
  x.arc(S / 2, S / 2, r * 0.66, Math.PI * 1.08, Math.PI * 1.42);
  x.stroke();
  x.fillStyle = "rgba(247,240,237,0.95)";
  x.beginPath();
  x.arc(S / 2 + r * 0.34, S / 2 - r * 0.42, 3, 0, 7);
  x.fill();
  c._noFilm = true;
  scene.textures.addCanvas(KEY, c);
  return KEY;
}

export function o2Bubbles(scene, x, y, { n = 10, depth = 1600, spread = 50, rise = 220, label = true } = {}) {
  const key = bubbleTexture(scene);
  for (let i = 0; i < n; i++) {
    const big = label && i === Math.floor(n / 2);
    const size = big ? 0.62 : 0.14 + Math.random() * 0.3;
    const x0 = x + (Math.random() - 0.5) * spread;
    const b = scene.add.image(x0, y, key).setDepth(depth).setScale(0.05).setAlpha(0);
    const tag = big ? scene.add.text(x0, y, "O₂", { fontFamily: "Archivo, Arial, sans-serif", fontSize: "18px", fontStyle: "bold", color: "#F7F0ED", resolution: 2 }).setOrigin(0.5).setDepth(depth + 1).setAlpha(0) : null;
    const drift = (Math.random() - 0.5) * 60, wob = 6 + Math.random() * 10, freq = 2 + Math.random() * 2, ph = Math.random() * 6.28;
    const dist = rise * (0.6 + Math.random() * 0.6) * (big ? 1.1 : 1);
    const st = { t: 0 };
    scene.tweens.add({
      targets: st,
      t: 1,
      delay: i * 90 + Math.random() * 120,
      duration: (big ? 2400 : 1500) + Math.random() * 800,
      ease: "Sine.easeOut",
      onUpdate: () => {
        const t = st.t;
        const bx = x0 + drift * t + Math.sin(ph + t * freq * 6.28) * wob * t;
        const by = y - dist * t;
        // nasce, cresce in fretta, poi resta: un leggero schiacciamento mentre ondeggia
        const s = size * Math.min(1, t * 3.5);
        b.setPosition(bx, by).setScale(s * (1 + 0.05 * Math.sin(ph + t * 20)), s * (1 - 0.05 * Math.sin(ph + t * 20)));
        b.setAlpha(Math.min(1, t * 5) * (t > 0.85 ? 1 - (t - 0.85) / 0.15 * 0.3 : 1));
        if (tag) tag.setPosition(bx, by).setAlpha(Math.min(1, t * 4) * 0.95).setScale(Math.min(1, t * 3));
      },
      onComplete: () => {
        // scoppio: la bolla si allarga e svanisce, resta un anello che si apre
        const ring = scene.add.circle(b.x, b.y, 48 * b.scaleX, 0, 0).setStrokeStyle(1.5, 0xf7f0ed, 0.7).setDepth(depth);
        scene.tweens.add({ targets: ring, scale: 1.6, alpha: 0, duration: 260, ease: "Quad.easeOut", onComplete: () => ring.destroy() });
        scene.tweens.add({ targets: [b, tag].filter(Boolean), scale: b.scaleX * 1.35, alpha: 0, duration: 140, onComplete: () => { b.destroy(); tag?.destroy(); } });
      }
    });
  }
}
