// NINJIN original: a crackling lightning ball (faces right): bright core, jagged arcs flickering off it, a short spark tail.
import { fit, rng, bolt, cycle, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin volt orb", desc: "Crackling orb with flickering arcs and a spark tail.", tags: ["ninjin", "projectile", "electric", "loop"], size: [48, 40], origin: [28, 20], duration: 0.3, loop: true, fps: 20, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 3 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 8), f = Math.floor((t / meta.duration) * 6);
  for (let i = 0; i < 3; i++) { const r = rng(o.seed, f, i), a = r.range(0, TAU), L = r.range(7, 12); p.polyline(bolt(r, 0, 0, Math.cos(a) * L, Math.sin(a) * L, { jag: 0.4, depth: 3 }), C[6]); }
  cycle(t, meta.duration, 6, o.seed, 0.2, (age, life, r) => { const k = age / life; p.px(-4 - k * 16, r.range(-3, 3), k < 0.5 ? C[7] : C[4]); });
  p.circle(0, 0, 4, C[6]); p.circle(-0.5, -0.5, 2.2, WHITE); p.glow(0, 0, 14, C[5], 0.7);
}
