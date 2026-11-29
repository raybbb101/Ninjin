// NINJIN original: a fan of ice shards fired to the right, spinning out with a cold mist and a crust of frost at the root.
import { Particles, Bits, Lights, P, B, Rng, fit, TAU, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin ice spray", desc: "Fan of spinning ice shards with cold mist.", tags: ["ninjin", "ice", "cone", "one-shot"], size: [192, 112], origin: [28, 72], duration: 0.7, loop: false, fps: 24, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 7 } };
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 20, haze: C[5] }), bits = new Bits({ ground: () => 30 }), lights = new Lights();
  lights.add(8, -10, 50, C[5], 0.7, 0.3);
  for (let i = 0; i < 44; i++) { const a = R.range(-0.55, 0.45), sp = R.range(220, 460); bits.add({ kind: B.SHARD, x: 6, y: -10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.1, drag: 1.6, bounce: 0.2, life: R.range(0.45, 0.65), a: R.range(0, TAU), va: R.range(-25, 25), s: R.range(2.5, 5), c: R.pick([WHITE, C[7], C[6], C[5]]) }); }
  for (let i = 0; i < 10; i++) { const a = R.range(-0.5, 0.4); ps.spawn(P.VAPOUR, 10, -10, Math.cos(a) * R.range(80, 200), Math.sin(a) * R.range(80, 200), R.range(0.4, 0.6), C[6], R.range(3, 6)); }
  let t = 0;
  return { update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); }, draw(p) { if (t < 0.07) { p.circle(6, -10, 7, WHITE); p.glow(6, -10, 22, C[6], 0.8); } ps.draw(p); bits.draw(p); lights.draw(p); } };
}
