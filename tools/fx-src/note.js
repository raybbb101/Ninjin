// NINJIN original: a floating music note projectile with a twinkle and a soft ring.
import { fit, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin note", desc: "Bobbing music note with twinkle.", tags: ["ninjin", "projectile", "music", "loop"], size: [32, 32], origin: [16, 18], duration: 0.6, loop: true, fps: 16, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 1 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 8), ph = t / meta.duration, b = Math.round(Math.sin(ph * TAU) * 1.5);
  p.ellipse(-3, 4 + b, 3.2, 2.4, C[6]); p.ellipse(-3.5, 3.5 + b, 1.5, 1, WHITE);
  p.rect(-0.5, -8 + b, 1.6, 12, C[6]); p.poly([[1, -8 + b], [7, -5 + b], [7, -2 + b], [1, -5 + b]], C[5]);
  const k = (Math.sin(ph * TAU * 2) + 1) / 2; p.px(8, -9, WHITE); if (k > 0.5) { p.px(7, -9, C[6]); p.px(9, -9, C[6]); p.px(8, -10, C[6]); p.px(8, -8, C[6]); }
  p.glow(0, 0, 12, C[5], 0.4);
}
