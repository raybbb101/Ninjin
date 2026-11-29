// NINJIN original: a released wind blast. A white pop, a squashed ring of curved gust strokes racing outward, leaf flecks tumbling.
import { Particles, Lights, P, Rng, fit, clamp, ease, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin wind burst", desc: "Wind blast: pop, outward gust ring, tumbling flecks.", tags: ["ninjin", "wind", "aoe", "one-shot"], size: [176, 128], origin: [88, 80], duration: 0.8, loop: false, fps: 24, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 4 } };
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 40, sparks: [C[7], C[6], C[5], C[3]] }), lights = new Lights();
  lights.add(0, -10, 60, C[5], 0.8, 0.3);
  for (let i = 0; i < 22; i++) { const a = R.range(0, TAU), sp = R.range(80, 220); ps.spawn(P.FLAKE, 0, -10, Math.cos(a) * sp, Math.sin(a) * sp * 0.55 - 20, R.range(0.4, 0.7), R.chance(0.5) ? C[6] : C[5], R.range(0.6, 1.4)); }
  const arcs = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * TAU + R.range(-0.1, 0.1), d: R.range(0, 0.06), L: R.range(0.35, 0.6) }));
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      if (t < 0.08) { p.circle(0, -10, 10 * (1 - t / 0.08) + 3, WHITE); p.glow(0, -10, 30, C[6], 0.8); }
      for (const q of arcs) {
        const u = clamp((t - q.d) / 0.5); if (u <= 0 || u >= 1) continue;
        const r = 10 + 66 * ease.outQuart(u);
        for (let s = 0; s < 24; s++) { const aa = q.a + (s / 24) * q.L, rr = r - s * 0.3, x = Math.cos(aa) * rr, y = -10 + Math.sin(aa) * rr * 0.55; if (u < 0.6) { p.px(x, y, s < 8 ? C[7] : C[5]); p.px(x, y + 1, C[4]); } else p.dot(x, y, s < 8 ? C[7] : C[5], (1 - u) / 0.4); }
      }
      ps.draw(p); lights.draw(p);
    },
  };
}
