// NINJIN original: a healing finale. A rainbow arc draws itself over the party, sparkles twinkle along it and fade.
import { cycle, clamp, ease, smooth, fit, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin rainbow", desc: "Rainbow arc draws in with twinkles, then fades.", tags: ["ninjin", "heal", "rainbow", "one-shot"], size: [208, 128], origin: [104, 112], duration: 1.5, loop: false, fps: 16, bg: "dark", options: { palette: ["#ff6a6a", "#ffb04a", "#ffe46a", "#7ae07a", "#6ab8ff", "#9a7aff"], seed: 2 } };
export function draw(p, t, o) {
  const cols = fit(o.palette, 6), grow = ease.outCubic(clamp(t / 0.5)), fade = 1 - smooth(1.0, 1.5, t);
  if (fade <= 0) return;
  for (let b = 0; b < cols.length; b++) { const r = 84 - b * 3; for (let a = Math.PI; a <= Math.PI + Math.PI * grow; a += 0.006) { const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8; if (fade > 0.6) p.px(x, y, cols[b]); else p.dot(x, y, cols[b], fade / 0.6); p.px(x, y + 1, cols[b]); } }
  cycle(t, 1.5, 12, o.seed, 0.4, (age, life, r) => { const k = age / life, a = Math.PI + r.range(0, Math.PI * grow), rr = r.range(66, 86); const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.8; p.px(x, y, WHITE); if (k < 0.5) { p.px(x - 1, y, WHITE); p.px(x + 1, y, WHITE); } });
  p.glow(0, -40, 90, cols[4], 0.12 * fade);
}
