// NINJIN original: a tall tornado. A solid funnel body, thick wind bands that wrap and climb, dust orbiting, dark base swirl.
import { fit, cycle, rand, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin tornado", desc: "Solid funnel with thick climbing wind bands and orbiting debris.", tags: ["ninjin", "wind", "tornado", "loop"], size: [112, 176], origin: [56, 164], duration: 0.8, loop: true, fps: 16, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 3 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 8), ph = t / meta.duration;
  const R = (y) => 5 + (-y) * 0.27, sw = (y) => Math.sin(ph * TAU + (-y) * 0.05) * (-y) * 0.05;
  // body
  for (let y = 0; y > -150; y--) { const r = R(y) * 0.92, cx = sw(y); for (let x = -r; x <= r; x++) { const e = Math.abs(x) / r; p.dot(cx + x, y, e > 0.75 ? C[4] : C[3], 0.55 - e * 0.2); } }
  // bands: thick wind strokes wrapping the funnel
  for (let k = 0; k < 22; k++) {
    const y0 = -k * 7 + ((ph * 7 * 2) % 7);
    if (y0 > 2 || y0 < -150) continue;
    const rx = R(y0), ry = rx * 0.3, cx = sw(y0), n = Math.ceil(rx * 7);
    for (let s = 0; s < n; s++) {
      const a = (s / n) * TAU + ph * TAU * 2 + k * 0.7, front = Math.sin(a) > 0, seg = ((a / TAU) * 3 + k * 0.37) % 1;
      if (seg > 0.72) continue;
      const x = cx + Math.cos(a) * rx, y = y0 + Math.sin(a) * ry;
      if (front) { p.px(x, y, seg < 0.12 ? WHITE : C[6]); p.px(x, y + 1, C[5]); }
      else p.dot(x, y, C[4], 0.7);
    }
  }
  // base swirl
  for (let s = 0; s < 40; s++) { const a = (s / 40) * TAU + ph * TAU * 3, x = Math.cos(a) * 14, y = Math.sin(a) * 4; p.px(x, y, Math.sin(a) > 0 ? C[5] : C[2]); }
  cycle(t, meta.duration, 22, o.seed, 0.8, (age, life, r) => { const k = age / life, a = r.range(0, TAU) + k * TAU * 2, h = r.range(0, 140), rr = R(-h) + 4; p.px(Math.cos(a) * rr, -h - k * 10, Math.sin(a) > 0 ? C[7] : C[4]); p.px(Math.cos(a) * rr + 1, -h - k * 10, C[5]); });
  p.glow(0, -70, 56, C[5], 0.3);
  void rand;
}
