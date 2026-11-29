// NINJIN original: a lightning strike from the sky: forked bolt snaps down, white ground flash, sparks scatter.
import { Particles, Lights, Rng, P, rng, fit, bolt, forks, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin bolt", desc: "Forked lightning strike with ground flash and sparks.", tags: ["ninjin", "electric", "strike", "one-shot"], size: [64, 176], origin: [32, 164], duration: 0.45, loop: false, fps: 24, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 5 } };
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 0, sparks: [C[7], C[6], C[5], C[3]] }), lights = new Lights();
  lights.add(0, -4, 40, C[5], 1, 0.3); for (let i = 0; i < 12; i++) ps.spawn(P.SPARK, 0, -2, R.range(-120, 120), -R.range(40, 160), R.range(0.15, 0.3));
  const path = bolt(rng(o.seed, 1), R.range(-8, 8), -160, 0, 0, { jag: 0.18, depth: 5 }), fk = forks(rng(o.seed, 2), path, { count: 3, len: 22 });
  let t = 0;
  return { update(dt) { t += dt; ps.update(dt); lights.update(dt); }, draw(p) { const k = t < 0.06 ? 1 : t < 0.2 ? 0.6 : 0; if (k) { p.polyline(path, WHITE, k); for (const f of fk) p.polyline(f, C[6], k * 0.8); for (let i = 0; i < path.length; i += 3) p.light(path[i][0], path[i][1], C[5], 0.4 * k); } if (t < 0.12) { p.ellipse(0, 0, 14, 4, WHITE, 1 - t / 0.12); p.glow(0, -4, 30, C[6], 0.8); } ps.draw(p); lights.draw(p); } };
}
