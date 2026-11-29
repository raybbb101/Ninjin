// NINJIN original: wind gathering in a palm. Curved streaks spiral inward to a pale core that swells and shivers.
import { fit, cycle, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin wind gather", desc: "Spiralling wind streaks drawn into a pulsing core.", tags: ["ninjin", "wind", "charge", "loop"], size: [112, 96], origin: [56, 56], duration: 0.6, loop: true, fps: 20, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 5 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 8), ph = t / meta.duration;
  cycle(t, meta.duration, 14, o.seed, 0.45, (age, life, r) => {
    const k = age / life, a0 = r.range(0, TAU) - k * 3.2, R = (1 - k) * r.range(28, 46);
    for (let s = 0; s < 6; s++) { const a = a0 - s * 0.12, rr = R + s * 1.6; p.dot(Math.cos(a) * rr, Math.sin(a) * rr * 0.62, s < 2 ? C[7] : C[5], (1 - s / 6) * (0.4 + 0.6 * k)); }
  });
  for (let i = 0; i < 3; i++) { const a = ph * TAU * 2 + (i * TAU) / 3; for (let s = 0; s < 14; s++) { const aa = a + s * 0.18, rr = 7 + s * 0.6; p.px(Math.cos(aa) * rr, Math.sin(aa) * rr * 0.62, s < 4 ? WHITE : C[5]); } }
  const pulse = 1 + 0.25 * Math.sin(ph * TAU * 2);
  p.circle(0, 0, 4.5 * pulse, C[6]); p.circle(-1, -1, 2.5 * pulse, WHITE); p.glow(0, 0, 26, C[5], 0.55);
}
