// NINJIN original: burning grass: a cluster of small flame tongues flicker along the ground, embers rise, a wisp of smoke.
import { fit, cycle, rand, loopNoise, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin grass fire", desc: "Small ground flames flickering with embers and smoke.", tags: ["ninjin", "fire", "ground", "loop"], size: [64, 56], origin: [32, 50], duration: 0.8, loop: true, fps: 12, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 3 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 8), ph = t / meta.duration;
  for (let i = 0; i < 7; i++) {
    const x = -18 + i * 6 + rand(i, 1) * 3, h = 8 + rand(i, 2) * 10 + Math.sin(ph * TAU * 2 + i * 1.7) * 3, w = 2.5 + rand(i, 3);
    for (let y = 0; y < h; y++) { const k = y / h, ww = w * (1 - k * 0.8), sx = Math.sin(ph * TAU + y * 0.4 + i) * k * 2; for (let xx = -ww; xx <= ww; xx += 1) p.dot(x + xx + sx, -y, k < 0.25 ? (Math.abs(xx) < 1 ? WHITE : C[6]) : k < 0.6 ? C[6] : C[4], 1 - k * 0.5); }
  }
  cycle(t, meta.duration, 6, o.seed, 0.7, (age, life, r) => { const k = age / life; p.px(r.range(-18, 18) + Math.sin(k * 6) * 2, -10 - k * 30, k < 0.5 ? C[6] : C[3]); });
  p.glow(0, -6, 26, C[5], 0.4); void loopNoise;
}
