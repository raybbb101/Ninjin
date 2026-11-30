// v0.6 フィールドの元素：水面を凍らせて足場にする／草むらに火がつく
import * as THREE from "three";
import type { Game } from "./game";
import { heightAt, regionAt, SEA } from "../world/terrain";
import { setAura } from "./combat";

interface Ice { x: number; z: number; r: number; t: number; max: number; mesh: THREE.Mesh; cracked: boolean }
interface Fire { x: number; z: number; y: number; t: number; tick: number; fx: any; gen: number }
interface Scorch { mesh: THREE.Mesh; t: number }
export const ICE: Ice[] = [];
const FIRES: Fire[] = [], SCORCH: Scorch[] = [];
let iceTex: THREE.Texture[] | null = null, geo: THREE.CircleGeometry | null = null;
function tex() {
  if (iceTex) return iceTex;
  const mk = (crack: boolean) => {
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d")!;
    const gr = c.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, "#e8fbff"); gr.addColorStop(0.75, "#a8e4f8"); gr.addColorStop(1, "rgba(168,228,248,0)");
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64); c.fillStyle = "rgba(255,255,255,.7)"; for (let i = 0; i < 6; i++) c.fillRect(10 + ((i * 37) % 40), 12 + ((i * 23) % 38), 6, 1);
    if (crack) { c.strokeStyle = "rgba(40,90,130,.85)"; c.lineWidth = 1.2; for (let k = 0; k < 6; k++) { c.beginPath(); let x = 32, y = 32; c.moveTo(x, y); const a = (k / 6) * 6.283 + 0.3; for (let s = 0; s < 4; s++) { x += Math.cos(a + (s % 2 ? 0.4 : -0.3)) * 7; y += Math.sin(a + (s % 2 ? 0.4 : -0.3)) * 7; c.lineTo(x, y); } c.stroke(); } }
    const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  iceTex = [mk(false), mk(true)]; geo = new THREE.CircleGeometry(1, 20); return iceTex;
}
export const isWater = (x: number, z: number) => heightAt(x, z) < SEA - 0.4;
export function iceAt(x: number, z: number) { for (const i of ICE) if ((x - i.x) ** 2 + (z - i.z) ** 2 < i.r * i.r) return true; return false; }
// 水面を凍らせる（t秒）。弱い霜は1秒くらい
export function freezeWater(g: Game, x: number, z: number, r: number, t: number) {
  if (g.arena || !isWater(x, z)) return;
  for (const i of ICE) if ((x - i.x) ** 2 + (z - i.z) ** 2 < (i.r * 0.5) ** 2) { if (i.t < t) { i.t = t; i.max = Math.max(i.max, t); i.r = Math.max(i.r, r); i.mesh.scale.setScalar(i.r); } return; }
  if (ICE.length > 60) { const o = ICE.shift()!; o.mesh.removeFromParent(); }
  const T = tex(); const mesh = new THREE.Mesh(geo!, new THREE.MeshBasicMaterial({ map: T[0], transparent: true, depthWrite: false, opacity: 0.95 }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, SEA + 0.04, z); mesh.scale.setScalar(r); mesh.renderOrder = 3; g.gfx.scene.add(mesh);
  ICE.push({ x, z, r, t, max: t, mesh, cracked: false });
  if (t > 1.5) g.fxAt("hit-spark", new THREE.Vector3(x, SEA + 0.3, z), "frost", 0.6, false);
}
// 霜を扇形にまく（レンのスキルなど）
export function freezeCone(g: Game, from: THREE.Vector3, face: number, len: number, t: number) {
  for (let d = 1.2; d <= len; d += 1.3) for (const off of d > 2.5 ? [-0.35, 0, 0.35] : [0]) { const a = face + off, x = from.x + Math.sin(a) * d, z = from.z + Math.cos(a) * d; freezeWater(g, x, z, 1.4, t); }
}
const grassy = (x: number, z: number) => { const h = heightAt(x, z); if (h < SEA + 0.4) return false; const r = regionAt(x, z); return r === "plains" || r === "forest"; };
export function igniteGrass(g: Game, x: number, z: number, gen = 0) {
  if (g.arena || !grassy(x, z)) return;
  for (const f of FIRES) if ((x - f.x) ** 2 + (z - f.z) ** 2 < 2.2) return;
  if (FIRES.length > 28) return;
  const y = heightAt(x, z), fx = g.fx.spawn("grass-fire", new THREE.Vector3(x, y, z), { el: "fire", scale: 0.9, loop: true, life: 99 });
  FIRES.push({ x, z, y, t: 4 + Math.random() * 2, tick: 0.3, fx, gen });
}
// 元素がフィールドに当たったとき
// 強い霜（ユキナ）：キャラの技が登録する
export const WF = { strongFrost: (_g: Game, _h: any): number => 0, walkWater: false };
export function worldElement(g: Game, pos: THREE.Vector3, el: string, r: number, h?: any) {
  if (el === "frost") { if (isWater(pos.x, pos.z)) { const t = h ? WF.strongFrost(g, h) : 0; freezeWater(g, pos.x, pos.z, t ? Math.min(2.6, Math.max(1.8, r)) : Math.min(2.2, Math.max(1.2, r)), t || 1); } }
  else if (el === "fire" && Math.random() < 0.6) igniteGrass(g, pos.x, pos.z);
}
export function updateWorldFx(g: Game, dt: number) {
  const T = iceTex;
  for (let k = ICE.length - 1; k >= 0; k--) {
    const i = ICE[k]; i.t -= dt; const m = i.mesh.material as THREE.MeshBasicMaterial;
    if (!i.cracked && i.t < Math.min(0.7, i.max * 0.4)) { i.cracked = true; if (T) m.map = T[1]; m.needsUpdate = true; }
    if (i.t < 0.35) { const k2 = Math.max(0, i.t / 0.35); m.opacity = 0.95 * k2; i.mesh.scale.setScalar(i.r * (0.6 + 0.4 * k2)); }
    if (i.t <= 0) { i.mesh.removeFromParent(); m.dispose(); ICE.splice(k, 1); }
  }
  const p = g.player;
  for (let k = FIRES.length - 1; k >= 0; k--) {
    const f = FIRES[k]; f.t -= dt; f.tick -= dt;
    if (f.tick <= 0) {
      f.tick = 0.6;
      if (g.role !== "guest") for (const e of g.enemiesNear(new THREE.Vector3(f.x, f.y, f.z), 1.6)) { if (e.def.dummy) continue; g.damageEnemy(e, Math.max(1, e.maxHp * 0.015), false, "fire", "", "grass", true); if (!e.aura) setAura(e, "fire", 3); }
      void p;
      if (f.gen < 3 && Math.random() < 0.18) { const a = Math.random() * 6.283; igniteGrass(g, f.x + Math.sin(a) * 2.2, f.z + Math.cos(a) * 2.2, f.gen + 1); }
    }
    if (f.fx) f.fx.mesh.position.set(f.x, f.y, f.z);
    if (f.t <= 0) {
      f.fx?.kill(); FIRES.splice(k, 1);
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(1.1, 10), new THREE.MeshBasicMaterial({ color: 0x2a2018, transparent: true, opacity: 0.55, depthWrite: false }));
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(f.x, f.y + 0.05, f.z); mesh.renderOrder = 2; g.gfx.scene.add(mesh); SCORCH.push({ mesh, t: 25 });
      if (SCORCH.length > 40) { const o = SCORCH.shift()!; o.mesh.removeFromParent(); }
    }
  }
  for (let k = SCORCH.length - 1; k >= 0; k--) { const s = SCORCH[k]; s.t -= dt; if (s.t < 3) (s.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 * (s.t / 3); if (s.t <= 0) { s.mesh.removeFromParent(); SCORCH.splice(k, 1); } }
}
export function clearWorldFx() { for (const i of ICE) i.mesh.removeFromParent(); ICE.length = 0; for (const f of FIRES) f.fx?.kill(); FIRES.length = 0; }
