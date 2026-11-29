// NINJIN original: a gentle singing rain around the caster: drops fall inside a ring, splash into ripples, notes drift up.
import { fit, cycle, band, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin rain ring", desc: "Soft rain inside a ring with ripples and drifting notes.", tags: ["ninjin", "water", "heal", "loop"], size: [128, 112], origin: [64, 92], duration: 1.2, loop: true, fps: 16, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 4 } };
export function drawBack(p, t, o) { const C = fit(o.palette, 8); band(p, 0, 0, 34, 0.3, 1.5, 0.7, C, (g) => Math.sin(g) < 0, false); }
export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  band(p, 0, 0, 34, 0.3, 1.5, 0.7, C, (g) => Math.sin(g) >= 0, false);
  cycle(t, meta.duration, 18, o.seed, 0.5, (age, life, r) => { const k = age / life, x = r.range(-30, 30), z = r.range(-8, 8), y = -70 + k * (70 + z); if (k < 0.85) p.line(x, y, x, y - 4, C[6], 0.8); else { const s = (k - 0.85) / 0.15; p.ellipse(x, z, 2 + s * 4, 1 + s * 1.2, C[5], 1 - s); } });
  cycle(t, meta.duration, 3, o.seed + 9, 1.1, (age, life, r) => { const k = age / life, x = r.range(-24, 24) + Math.sin(k * TAU) * 3, y = -10 - k * 50; p.rect(x, y - 5, 1, 5, C[7], 1 - k); p.ellipse(x - 1.5, y, 2, 1.4, C[7], 1 - k); p.px(x + 1, y - 5, WHITE); });
}
