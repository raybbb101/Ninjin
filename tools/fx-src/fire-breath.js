// NINJIN original: a gout of flame (faces right): hot white throat, roiling fire balls rolling forward, smoke curling off the end.
import { Particles, Lights, Rng, P, PF, fit, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin fire breath", desc: "Short flame jet with rolling fire and smoke.", tags: ["ninjin", "fire", "breath", "one-shot"], size: [144, 72], origin: [16, 44], duration: 0.8, loop: false, fps: 20, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 6 } };
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 30 }), lights = new Lights();
  let t = 0; lights.add(20, -6, 50, C[5], 0.7, 0.5);
  return { update(dt) { t += dt; if (t < 0.4) for (let i = 0; i < 3; i++) ps.spawn(P.FIRE, 4, -6 + R.range(-2, 2), R.range(160, 260), R.range(-30, 20), R.range(0.25, 0.45), 0, R.range(2, 4), 0, R.chance(0.3) ? PF.SMOKES : 0); ps.update(dt); lights.update(dt); }, draw(p) { if (t < 0.4) { p.circle(4, -6, 3, WHITE); p.glow(8, -6, 14, C[6], 0.6); } ps.draw(p, "back"); ps.draw(p, "front"); lights.draw(p); } };
}
