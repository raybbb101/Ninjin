// NINJIN original: a flying crescent blade of wind (faces right). Thick hot leading edge, thin speed streaks behind.
import { fit, cycle, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin wind blade", desc: "Flying wind crescent with trailing streaks.", tags: ["ninjin", "projectile", "wind", "loop"], size: [72, 56], origin: [44, 28], duration: 0.3, loop: true, fps: 20, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 2 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 8), ph = t / meta.duration;
  for (let a = -1.25; a <= 1.25; a += 0.02) {
    const u = 1 - Math.abs(a) / 1.25, w = 2 + 7 * u;
    for (let d = 0; d < w; d += 0.5) { const r = 22 - d, x = Math.cos(a) * r * 0.55, y = Math.sin(a) * r; p.px(x, y, d < 1.2 ? WHITE : d < 3.5 ? C[6] : d < 6 ? C[5] : C[3]); }
  }
  cycle(t, meta.duration, 9, o.seed, 0.25, (age, life, r) => { const k = age / life, y = r.range(-16, 16), x = -6 - k * 34 - r.range(0, 6), L = 4 + r.range(0, 8); p.line(x, y, x - L, y, k < 0.4 ? C[6] : C[4], 1 - k); });
  p.glow(4, 0, 22, C[5], 0.45 + 0.1 * Math.sin(ph * TAU));
}
