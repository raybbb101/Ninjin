// NINJIN original: an arrow in flight (faces right): pale shaft, sharp head, two-tone fletching, a faint streak.
import { fit, WHITE } from "../../core/index.js";
export const meta = { name: "Ninjin arrow", desc: "Arrow projectile with fletching and a faint streak.", tags: ["ninjin", "projectile", "arrow", "loop"], size: [48, 16], origin: [36, 8], duration: 0.2, loop: true, fps: 10, bg: "dark", options: { palette: ["#141414", "#2a2a2a", "#484848", "#6c6c6c", "#949494", "#bcbcbc", "#e0e0e0", "#ffffff"], seed: 1 } };
export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  p.line(-24, 0, -6, 0, C[2], 0.5); p.line(-30, 0, -24, 0, C[1], 0.3);
  p.line(-6, 0, 6, 0, C[5]); p.line(-6, -1, 6, -1, C[4], 0.6);
  p.poly([[6, -2], [10, 0], [6, 2]], C[7]); p.px(9, 0, WHITE);
  p.poly([[-7, 0], [-10, -3], [-5, -3], [-3, 0]], C[6]); p.poly([[-7, 0], [-10, 3], [-5, 3], [-3, 0]], C[4]);
  p.glow(8, 0, 6, C[6], 0.35);
}
