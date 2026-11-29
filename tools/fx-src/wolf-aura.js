// NINJIN original: a lightning beast aura: crackling arcs climb around the body, two pointed sparks flick up like ears.
import { fit, rng, bolt, cycle, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin beast aura", desc: "Crackling arcs around a body with ear-like spark points.", tags: ["ninjin", "electric", "aura", "loop"], size: [72, 80], origin: [36, 72], duration: 0.5, loop: true, fps: 16, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 4 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 8), f = Math.floor((t / meta.duration) * 8);
  for (let i = 0; i < 4; i++) { const r = rng(o.seed, f, i), s = i % 2 ? 1 : -1, y0 = -r.range(4, 30); p.polyline(bolt(r, s * r.range(10, 16), y0, s * r.range(4, 10), y0 - r.range(10, 20), { jag: 0.5, depth: 3 }), r.chance(0.5) ? C[7] : C[5]); }
  for (const s of [-1, 1]) { const r = rng(o.seed, f, 9 + s); p.polyline(bolt(r, s * 5, -38, s * 9, -50, { jag: 0.3, depth: 2 }), C[6]); }
  cycle(t, meta.duration, 8, o.seed, 0.3, (age, life, r) => { const k = age / life; p.px(r.range(-14, 14), -k * 40 - r.range(0, 10), k < 0.5 ? C[7] : C[5]); });
  p.glow(0, -20, 30, C[5], 0.35);
}
