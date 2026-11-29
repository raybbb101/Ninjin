// NINJIN original: a storm shield: a tilted ring of lightning circles the body, arcs leap from it toward the ground.
import { fit, rng, bolt, band, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin storm shield", desc: "Tilted lightning ring around the body with leaping arcs.", tags: ["ninjin", "electric", "shield", "loop"], size: [88, 88], origin: [44, 76], duration: 0.6, loop: true, fps: 16, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 6 } };
export function drawBack(p, t, o) { const C = fit(o.palette, 8); band(p, 0, -18, 26, 0.35, 2, 0.8, C, (g) => Math.sin(g) < 0, false); }
export function draw(p, t, o) {
  const C = fit(o.palette, 8), f = Math.floor((t / meta.duration) * 9);
  band(p, 0, -18, 26, 0.35, 2, 0.9, C, (g) => Math.sin(g) >= 0, false);
  for (let i = 0; i < 3; i++) { const r = rng(o.seed, f, i), a = r.range(0, TAU), x = Math.cos(a) * 26, y = -18 + Math.sin(a) * 9; p.polyline(bolt(r, x, y, x * 0.8 + r.range(-6, 6), r.range(-2, 2), { jag: 0.45, depth: 3 }), r.chance(0.5) ? WHITE : C[6]); }
  const r = rng(o.seed, f, 7), a = r.range(0, TAU); p.px(Math.cos(a) * 26, -18 + Math.sin(a) * 9, WHITE);
  p.glow(0, -18, 34, C[5], 0.25);
}
