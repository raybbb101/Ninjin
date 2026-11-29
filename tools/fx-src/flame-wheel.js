// NINJIN original: a spinning ring of fire: three flame tongues chase each other round a bright hub, embers fly off.
import { fit, cycle, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin flame wheel", desc: "Spinning fire ring with chasing flame tongues and embers.", tags: ["ninjin", "fire", "wheel", "loop"], size: [56, 56], origin: [28, 28], duration: 0.3, loop: true, fps: 20, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 2 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 8), ph = t / meta.duration;
  for (let i = 0; i < 3; i++) for (let s = 0; s < 22; s++) { const a = ph * TAU + (i * TAU) / 3 - s * 0.07, r = 11 + Math.sin(s * 0.5) * 1.5; p.dot(Math.cos(a) * r, Math.sin(a) * r, s < 4 ? WHITE : s < 10 ? C[6] : C[4], 1 - s / 24); }
  cycle(t, meta.duration, 6, o.seed, 0.25, (age, life, r) => { const k = age / life, a = r.range(0, TAU), rr = 12 + k * 10; p.px(Math.cos(a) * rr, Math.sin(a) * rr - k * 4, C[5]); });
  p.circle(0, 0, 3, C[6]); p.glow(0, 0, 18, C[5], 0.55);
}
