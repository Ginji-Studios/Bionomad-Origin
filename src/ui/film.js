// Grana leggera e vignettatura scura sopra tutto il gioco (stile a silhouette nello smog):
// niente movimento. È uno strato HTML sopra
// il canvas: non pesa sulle scene, non intercetta tocchi, vale per menu, gioco e cutscene.

function noiseTile(size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  const img = x.createImageData(size, size);
  const d = img.data;
  let s = 12345;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 16807) % 2147483647;
    // grigio medio ± rumore: con "overlay" il grigio 128 è neutro, il resto scurisce/schiarisce
    const v = 128 + ((s / 2147483647) - 0.5) * 150;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c.toDataURL();
}

export function filmOverlay(canvas, parent = document.getElementById("game")) {
  if (!parent || document.getElementById("film")) return;
  const style = document.createElement("style");
  style.textContent = `
    #film { position: absolute; inset: 0; pointer-events: none; z-index: 5; }
    #film { background-image: url(${noiseTile()}); background-size: 256px 256px; mix-blend-mode: overlay; opacity: .07; }
    /* bordi che si chiudono nel buio: la luce resta al centro, come un vecchio obiettivo */
    #film-vignette { position: absolute; pointer-events: none; z-index: 5;
      background: radial-gradient(ellipse 75% 70% at 50% 45%, rgba(17,27,36,0) 55%, rgba(17,27,36,.42) 82%, rgba(17,27,36,.78) 100%); }
  `;
  document.head.appendChild(style);
  const film = document.createElement("div");
  film.id = "film";
  parent.appendChild(film);
  const vignette = document.createElement("div");
  vignette.id = "film-vignette";
  parent.appendChild(vignette);
  // la pellicola copre esattamente il canvas (non le bande nere ai lati)
  const fit = () => {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const p = parent.getBoundingClientRect();
    [film, vignette].forEach((el) => Object.assign(el.style, { inset: "auto", left: `${r.left - p.left}px`, top: `${r.top - p.top}px`, width: `${r.width}px`, height: `${r.height}px` }));
  };
  fit();
  window.addEventListener("resize", () => setTimeout(fit, 60));
  if (window.ResizeObserver && canvas) new ResizeObserver(fit).observe(canvas);
}

// bande ai lati del gioco: buio blu con un alone di smog chiaro al centro, ferme dietro al canvas.
// Si vedono solo dove il gioco non arriva (schermi più larghi o più alti di 16:10).
export function bandBackdrop() {
  if (document.getElementById("film-bands")) return;
  const style = document.createElement("style");
  style.id = "film-bands";
  style.textContent = `
    html, body {
      background-color: #111b24;
      background-image: radial-gradient(ellipse 60% 55% at 50% 40%, #2b3f52 0%, #1c2b39 45%, #111b24 100%);
      background-attachment: fixed;
    }
  `;
  document.head.appendChild(style);
}
