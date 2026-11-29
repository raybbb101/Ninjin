// NINJIN original: a volley landing. Arrows streak down at a slant across an area, each stabs in with a puff and spark.
import { Particles, Rng, P, fit, clamp, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin arrow rain", desc: "Slanted arrows rain into an area, each lands with a puff.", tags: ["ninjin", "arrow", "aoe", "one-shot"], size: [176, 128], origin: [88, 104], duration: 0.9, loop: false, fps: 20, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 6 } };
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 8, sparks: [C[7], C[6], C[5], C[3]] });
  const arrows = Array.from({ length: 9 }, () => ({ x: R.range(-64, 64), y: R.range(-6, 10), d: R.range(0, 0.35), hit: false }));
  let t = 0; const FALL = 0.22;
  return {
    update(dt) { t += dt; for (const a of arrows) if (!a.hit && t > a.d + FALL) { a.hit = true; for (let i = 0; i < 4; i++) ps.spawn(P.SPARK, a.x, a.y, R.range(-60, 60), -R.range(40, 110), R.range(0.12, 0.25)); ps.spawn(P.DUST, a.x, a.y, R.range(-20, 20), -R.range(5, 15), R.range(0.3, 0.5), C[4], R.range(2, 3)); } ps.update(dt); },
    draw(p) {
      for (const a of arrows) {
        const u = clamp((t - a.d) / FALL); if (u <= 0) continue;
        if (u < 1) { const x = a.x - 30 * (1 - u), y = a.y - 90 * (1 - u); p.line(x, y, x - 6, y - 18, C[6]); p.px(x, y, WHITE); p.line(x - 6, y - 18, x - 9, y - 27, C[3], 0.5); }
        else { const k = clamp((t - a.d - FALL) / 0.5); p.line(a.x, a.y, a.x - 3, a.y - 9, C[5], 1 - k); p.px(a.x - 3, a.y - 9, C[6]); if (k < 0.2) p.glow(a.x, a.y, 8, C[6], 0.6 * (1 - k * 5)); }
      }
      ps.draw(p);
    },
  };
}
