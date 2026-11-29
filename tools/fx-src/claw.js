// NINJIN original: a beast's claw swipe (faces right): three slanted gashes rip down-forward with sparks off the tips.
import { Particles, Rng, P, fit, clamp, ease, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin claw", desc: "Three slanted claw gashes with tip sparks.", tags: ["ninjin", "melee", "claw", "one-shot"], size: [104, 88], origin: [32, 56], duration: 0.45, loop: false, fps: 24, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 3 } };
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 30, sparks: [C[7], C[6], C[5], C[3]] });
  let t = 0, sp = false;
  return {
    update(dt) { t += dt; if (!sp && t > 0.08) { sp = true; for (let i = 0; i < 14; i++) ps.spawn(P.SPARK, 40 + R.range(-6, 6), 0 + R.range(-6, 6), R.range(40, 200), R.range(-60, 80), R.range(0.12, 0.3)); } ps.update(dt); },
    draw(p) {
      const u = ease.outQuart(clamp(t / 0.1)), fade = 1 - clamp((t - 0.12) / 0.25);
      for (let i = 0; i < 3; i++) {
        const ox = (i - 1) * -9, oy = (i - 1) * 11, x0 = -6 + ox, y0 = -30 + oy, x1 = x0 + 44 * u, y1 = y0 + 34 * u;
        for (let s = 0; s <= 30; s++) { const k = s / 30, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k, w = Math.sin(Math.PI * k) * 2.2; for (let d = -w; d <= w; d += 0.7) p.dot(x + d * 0.6, y - d * 0.8, Math.abs(d) < 0.8 ? WHITE : C[6], fade); }
        if (fade > 0) p.glowLine(x0, y0, x1, y1, 6, C[5], 0.35 * fade);
      }
      ps.draw(p);
    },
  };
}
