// v0.5 キャラクターごとの技（通常攻撃・重撃・狙い撃ち・落下攻撃・スキル・奥義・天賦・覚醒）
import * as THREE from "three";
import type { Game } from "./game";
import type { Member } from "./member";
import type { Enemy } from "./enemy";
import { makeHit, nearestEnemy, faceToward, setAura, type Hit } from "./combat";
import { rowVal, EL_INFO, type El } from "./kitdeps";
import { heightAt } from "../world/terrain";
import { bus } from "../core/events";
import { freezeCone, freezeWater } from "./worldfx";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const fwd = (g: Game) => V(Math.sin(g.player.face), 0, Math.cos(g.player.face));
// 天賦の数値（天賦レベル込み）
export function tv(m: Member, part: "na" | "skill" | "burst", label: string): number {
  const d = m.def, rows = part === "na" ? d.na.rows : d[part].rows, r = rows.find((x) => x.label === label);
  if (!r) return 0; const lv = m.tal[part === "na" ? 0 : part === "skill" ? 1 : 2]; const v = rowVal(r, lv); return Array.isArray(v) ? v[0] : v;
}
const tvArr = (m: Member, label: string) => { const r = m.def.na.rows.find((x) => x.label === label)!; const v = rowVal(r, m.tal[0]); return Array.isArray(v) ? v : [v]; };
export const NA_DUR: Record<string, number[]> = { sword: [0.3, 0.3, 0.34, 0.38, 0.48], bow: [0.32, 0.32, 0.34, 0.36, 0.44], catalyst: [0.4, 0.38, 0.4, 0.5], claymore: [0.52, 0.55, 0.58, 0.62, 0.78], polearm: [0.3, 0.32, 0.36, 0.38, 0.5] };
export const naCount = (m: Member) => m.def.na.rows.filter((r) => /^\d段ダメージ$/.test(r.label)).length || 4;
// ---------- 元素粒子 ----------
export function particles(g: Game, pos: THREE.Vector3, el: El, n: number) { for (let i = 0; i < n; i++) g.spawnParticle(pos.clone().add(V((Math.random() - 0.5) * 1.5, 0.8, (Math.random() - 0.5) * 1.5)), el); }
// ---------- 通常攻撃 ----------
export function normalAttack(g: Game, m: Member, step: number) {
  const p = g.player, w = m.def.weapon, mv = tvArr(m, `${step + 1}段ダメージ`)[0];
  if (w === "bow") {
    const tgt = faceToward(g, 18);
    g.shoot(m, p.pos.clone().add(V(0, 1.1, 0)).addScaledVector(fwd(g), 0.8), tgt, 28, makeHit(g, m, mv, "phys", "na", "na", 2.5), { r: 0.6, scale: 0.8, fx: "arrow", directional: true });
  } else if (w === "catalyst") {
    const tgt = faceToward(g, 14);
    const cf = CAT_FX[m.id] || { fx: "orb", s: 0.8 };
    g.shoot(m, p.pos.clone().add(V(0, 1.2, 0)).addScaledVector(fwd(g), 0.6), tgt, 15, makeHit(g, m, mv, m.def.el, "na", "na", 2.5), { r: 0.7, scale: cf.s, fx: cf.fx, fxEl: cf.el }, () => KIT_HOOKS.naHit?.(g, m));
  } else if (w === "claymore" || w === "polearm") { KIT_HOOKS.meleeNA(g, m, step, mv); }
  else {
    faceToward(g, 6); const c = p.pos.clone().addScaledVector(fwd(g), 1.1);
    const ie = inf(g, m), rr = rng(g, m);
    g.fxAt("crescent", c.setY(c.y + 0.2), ie, rr, step % 2 === 1);
    const nh = g.hitArc(p.pos, p.face, 2.4 * rr, 1.2, makeHit(g, m, mv, ie, "na", "na", 2.5, { kb: 0.25 })); KIT_HOOKS.afterNA?.(g, m, step, nh, mv);
    if (m.id === "mc" && step === 4 && m.pOn(0)) g.shootDir(m, p.pos.clone().add(V(0, 1, 0)), fwd(g), 20, makeHit(g, m, 0.6, "wind", "na", "blade", 0.5, { tag: "mcBlade" }), { r: 1.5, pierce: true, scale: 1.4, life: 0.6, fx: "wind-blade", directional: true });
  }
  if (Math.random() < 0.1) g.later(0.3, () => { const e = nearestEnemy(g, p.pos, 8); if (e) particles(g, e.pos, m.def.el, 1); });
}
// 重撃（弓以外）
export function chargedAttack(g: Game, m: Member) {
  const p = g.player, w = m.def.weapon;
  if (KIT_HOOKS.chargedStart?.(g, m)) return;
  if (w === "catalyst" && m.id === "shion") {
    const tgt = faceToward(g, 14), hit = makeHit(g, m, tv(m, "na", "重撃ダメージ"), m.def.el, "ca", "ca", 0.5);
    g.shoot(m, p.pos.clone().add(V(0, 1.3, 0)), tgt, 11, { ...hit, mv: 0 }, { r: 0.9, scale: 1.6, fx: "volt-orb", life: 1.4 }, () => { const c = tgt && tgt.alive ? tgt.pos.clone() : p.pos.clone().addScaledVector(fwd(g), 4); g.fxAt("hit-spark", c.clone().setY(c.y + 0.8), "volt", 1.6); const n = g.hitCircle(c, 3, hit); if (m.pOn(0) && n) for (const e of g.enemiesNear(c, 3)) addCond(g, e, 1); });
    return;
  }
  if (w === "catalyst") {
    const tgt = faceToward(g, 14), c = tgt ? tgt.pos.clone() : p.pos.clone().addScaledVector(fwd(g), 4);
    if (m.id === "mio") for (let i = 0; i < 4; i++) g.later(i * 0.12, () => g.fxAt("note", c.clone().add(V((Math.random() - 0.5) * 2.5, 0.8 + Math.random(), (Math.random() - 0.5) * 2.5)), null, 1.1, Math.random() < 0.5, NOTE_O())); else g.fxAt("sigil-burst", c, m.def.el, 0.8);
    g.later(0.6, () => { g.fxAt("react-bloom", c, m.def.el, 1); const hit = makeHit(g, m, tv(m, "na", "重撃ダメージ"), m.def.el, "ca", "ca", 0.5); const n = g.hitCircle(c, 3, hit); KIT_HOOKS.caHit?.(g, m, n); if (m.id === "shion" && m.pOn(0) && n) for (const e of g.enemiesNear(c, 3)) addCond(g, e, 1); });
    return;
  }
  faceToward(g, 6); const [a, b] = tvArr(m, "重撃ダメージ");
  if (KIT_HOOKS.caSword?.(g, m)) return;
  for (const [i, mv] of [[0, a], [1, b ?? a]] as [number, number][]) g.later(i * 0.15, () => { const ie = inf(g, m); g.fxAt("crescent", p.pos.clone().addScaledVector(fwd(g), 1.2).setY(p.pos.y + 0.3), ie, 1.2, i === 1); g.hitArc(p.pos, p.face, 2.6, 1.1, makeHit(g, m, mv, ie, "ca", "ca" + i, 2.5, { kb: 0.5 })); });
}
// 狙い撃ち（弓）：chargeT 秒溜めて離した
export const FULL_CHARGE = 1.5;
export function aimedShot(g: Game, m: Member, chargeT: number) {
  const p = g.player, full = chargeT >= FULL_CHARGE, A = g.aimInfo(), tgt = A.tgt;
  const mv = full ? tv(m, "na", "フルチャージ狙い撃ち") : tv(m, "na", "狙い撃ち");
  const hit = makeHit(g, m, mv, full ? m.def.el : "phys", "ca", "aim", 0, { strong: full, ...(full ? { fc: true } : {}) } as any);
  const from = p.pos.clone().add(V(0, 1.1, 0)).addScaledVector(fwd(g), 0.8);
  const weak = () => { if (full && m.id === "hinata" && m.pOn(1)) { m.st2.atkBuffT = g.now + 10; } };
  if (full) g.label(p.pos, "弱点命中！", "#ffd84a");
  const ao = (sc: number) => ({ r: 0.7, scale: sc, fx: "arrow", fxEl: full ? m.def.el : "phys", life: 1.4, directional: true });
  g.shootDir(m, from, A.dir, 36, hit, ao(full ? 1.3 : 0.9), weak, null);
  if (full) g.fxAt("hit-spark", from, m.def.el, 0.7);
  KIT_HOOKS.aimed?.(g, m, full, A);
  if (m.id === "hinata" && m.cOn(1)) g.later(0.12, () => g.shootDir(m, from.clone(), A.dir.clone(), 36, { ...hit, mv: mv * 0.2 }, ao(0.8), undefined, null));
  if (m.id === "hinata" && m.cOn(2) && full) { const d = K.decoys.find((x) => x.owner === m); if (d) { const dir = d.pos.clone().sub(p.pos).setY(0).normalize(); if (dir.dot(fwd(g)) > 0.92) g.later(0.1, () => explodeDecoy(g, d, 2.0)); } }
}
// 落下攻撃
export function plungeAttack(g: Game, m: Member, fall: number) {
  const p = g.player, high = fall > 7, mv = tv(m, "na", high ? "高空落下攻撃" : "低空落下攻撃");
  const el = m.def.weapon === "catalyst" ? m.def.el : inf(g, m);
  g.fxAt("sigil-burst", p.pos, el, high ? 0.9 : 0.7); g.shake(high ? 0.3 : 0.2);
  if (m.id === "hinata") for (let i = 0; i < 6; i++) g.later(i * 0.03, () => g.fxAt("hit-spark", p.pos.clone().add(V((Math.random() - 0.5) * 4, 0.3, (Math.random() - 0.5) * 4)), "fire", 0.6));
  g.hitCircle(p.pos, high ? 3.4 : 2.8, makeHit(g, m, mv, el, "plunge", "pl", 1, { kb: 1.2, blunt: true }));
}
// 音符はふわっと上にのぼって消える
export const NOTE_O = () => ({ life: 1.1 + Math.random() * 0.4, vel: V((Math.random() - 0.5) * 0.4, 1.1, (Math.random() - 0.5) * 0.4) });
// 法器の弾の見た目
export const CAT_FX: Record<string, { fx: string; s: number; el?: string | null }> = { shion: { fx: "volt-orb", s: 1.1 } };
// 新キャラ用のフック（kits2.ts で登録）
export const KIT_HOOKS: Record<string, any> = {};
// 元素付与（なければ物理）
export const inf = (g: Game, m: Member): any => KIT_HOOKS.naEl?.(g, m) || "phys";
export const rng = (g: Game, m: Member): number => KIT_HOOKS.naRange?.(g, m) || 1;
// 地面の範囲表示
export function groundRing(g: Game, c: THREE.Vector3, r: number, color: number, t: number) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(r - 0.25, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(c.x, c.y + 0.1, c.z); mesh.renderOrder = 4; g.gfx.scene.add(mesh); K.rings.push({ mesh, t: 0, max: t }); return mesh;
}
// ---------- 状態（奥義の竜巻・氷刃・雷灯・火鳥・渦） ----------
interface Tornado { m: Member; pos: THREE.Vector3; dir: THREE.Vector3; t: number; tick: number; fxT: number; abs: El | null; fx?: any; fx2?: any }
interface Blades { m: Member; n: number; t: number; add: number; ang: number; fx: any[]; cd: Map<string, number>; iceT?: number }
interface Lantern { m: Member; pos: THREE.Vector3; t: number; tick: number; mesh: THREE.Object3D }
export interface Decoy { owner: Member; pos: THREE.Vector3; hp: number; max: number; t: number; mesh: THREE.Object3D }
interface Channel { m: Member; t: number; tick: number; abs: El | null; tap: boolean; gave: boolean; fx?: any }
export const K = { tornados: [] as Tornado[], blades: [] as Blades[], lanterns: [] as Lantern[], decoys: [] as Decoy[], ch: null as Channel | null, throwHold: null as null | { m: Member; t: number; mark: THREE.Object3D }, rings: [] as { mesh: THREE.Mesh; t: number; max: number }[] };
export function resetKits(g: Game) {
  for (const b of K.blades) b.fx.forEach((f) => f?.kill()); for (const l of K.lanterns) l.mesh.removeFromParent(); for (const d of K.decoys) d.mesh.removeFromParent();
  K.throwHold?.mark.removeFromParent(); for (const r of K.rings) r.mesh.removeFromParent(); K.ch?.fx?.kill(); for (const T of K.tornados) { T.fx?.kill(); T.fx2?.kill(); }
  K.tornados = []; K.blades = []; K.lanterns = []; K.decoys = []; K.ch = null; K.throwHold = null; K.rings = []; KIT_HOOKS.reset?.(g);
}
function addCond(g: Game, e: Enemy, n: number) { e.cond = Math.min(3, e.cond + n); e.condT = 15; g.label(e.pos, `誘雷×${e.cond}`, "#c8a0ff", true); }
// ---------- スキル ----------
// mode: tap / hold（長押しが始まった）/ release（長押しを離した）
export function skill(g: Game, m: Member, mode: "tap" | "hold" | "release") {
  if (mode === "release") bus.emit("voice", "skill_release", m.id);
  const p = g.player, el = m.def.el;
  if (KIT_HOOKS.skill2?.(g, m, mode)) return;
  if (m.id === "mc") {
    if (mode === "release") { if (K.ch && !K.ch.tap) K.ch.t = Math.max(K.ch.t, 9); return; }
    K.ch = { m, t: 0, tick: 0, abs: null, tap: mode === "tap", gave: false };
    if (m.cOn(4)) m.st2.poiseT = g.now + 3;
    return;
  }
  if (m.id === "hinata") {
    if (mode === "hold") { g.holdDir = p.face; K.throwHold = { m, t: 0, mark: holdMarker(g) }; return; }
    if (mode === "release" && K.throwHold) { const H = K.throwHold; K.throwHold = null; H.mark.removeFromParent(); const d = holdDist(H.t); p.face = g.holdDir; throwDecoyAt(g, m, p.pos.clone().add(V(Math.sin(g.holdDir) * d, 0, Math.cos(g.holdDir) * d))); return; }
    if (mode === "tap") { const e = nearestEnemy(g, p.pos, 12); let pos: THREE.Vector3; if (e) { const d = p.pos.clone().sub(e.pos).setY(0); const l = d.length() || 1; pos = e.pos.clone().addScaledVector(d, Math.min(l * 0.5, 1.8) / l); p.face = Math.atan2(e.pos.x - p.pos.x, e.pos.z - p.pos.z); } else pos = p.pos.clone().addScaledVector(fwd(g), 4); throwDecoyAt(g, m, pos); }
    return;
  }
  if (m.id === "ren") {
    faceToward(g, 7);
    const f = fwd(g), c = p.pos.clone().addScaledVector(f, 1.5);
    void c; const right = V(Math.cos(g.camYaw), 0, -Math.sin(g.camYaw)), sd = f.dot(right);
    g.fxAt("ice-spray", p.pos.clone().addScaledVector(f, 0.6).setY(p.pos.y + 0.5), "frost", 1.05, false, { dir: f.clone() });
    if (Math.abs(sd) < 0.5) for (let k = 0; k < 5; k++) g.later(k * 0.03, () => g.fxAt("hit-spark", p.pos.clone().addScaledVector(f, 1.5 + k * 0.8).add(V((Math.random() - 0.5) * 2, 0.6, 0)), "frost", 0.7));
    freezeCone(g, p.pos, p.face, 6, Math.max(1, m.cdE) + 1.5);
    let hits = 0;
    for (const e of g.enemiesNear(p.pos, 5.5)) { const d = e.pos.clone().sub(p.pos).setY(0); const l = d.length() || 1; if (d.dot(f) / l < 0.6 && l > 1.2) continue; g.sendHit(e, makeHit(g, m, tv(m, "skill", "スキルダメージ"), "frost", "skill", "E", 0, { tag: "renE" })); hits++; }
    if (hits) { particles(g, p.pos.clone().addScaledVector(f, 3), "frost", Math.random() < 0.5 ? 3 : 4); if (m.pOn(0)) g.healActive(0, m, m.st.atk * 0.15 * hits); }
    return;
  }
  if (m.id === "shion") {
    if (mode === "release") return;
    if (mode === "tap") {
      const tgt = nearestEnemy(g, p.pos, 15);
      g.shoot(m, p.pos.clone().add(V(0, 1.2, 0)), tgt, 13, makeHit(g, m, tv(m, "skill", "1回押しダメージ"), "volt", "skill", "Et", 0.5), { r: 0.8, scale: 1.4, homing: true, fx: "volt-orb" }, () => { if (tgt) for (const e of g.enemiesNear(tgt.pos, 2.5)) addCond(g, e, 1); if (Math.random() < 0.5) particles(g, tgt ? tgt.pos : p.pos, "volt", 1); });
      return;
    }
    // 長押し：詠唱してから落雷
    m.st2.chantT = g.now + 1; if (m.cOn(2)) { m.st2.poiseT = g.now + 1.2; m.st2.defBuffT = g.now + 1.2; }
    g.fxAt("sigil-burst", p.pos, "volt", 1.4);
    g.later(1, () => {
      let gained = 0; const rows = ["長押しダメージ（誘雷なし）", "長押しダメージ（誘雷1重）", "長押しダメージ（誘雷2重）", "長押しダメージ（誘雷3重）"];
      g.fxAt("starfall", p.pos, "volt", 1); g.shake(0.25);
      for (const e of g.enemiesNear(p.pos, 5.5)) { const st = e.cond; g.sendHit(e, makeHit(g, m, tv(m, "skill", rows[st]), "volt", "skill", "Eh", 0, { strong: true })); e.cond = 0; g.fxAt("hit-spark", e.pos.clone().setY(e.pos.y + 0.8), "volt", 1.4); if (m.cOn(1) && gained < 10) { gained += 2; m.energy = Math.min(m.maxEnergy, m.energy + 2); } }
      particles(g, p.pos.clone().addScaledVector(fwd(g), 2), "volt", 5);
    });
    return;
  }
}
const holdDist = (t: number) => 1.5 + Math.min(1, t / 1.8) * 8.5;
function holdMarker(g: Game) {
  const grp = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 24), new THREE.MeshBasicMaterial({ color: 0xffa04a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; grp.add(ring);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.25, 12), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.9, depthWrite: false })); dot.rotation.x = -Math.PI / 2; grp.add(dot);
  grp.renderOrder = 4; g.gfx.scene.add(grp); return grp;
}
function throwDecoyAt(g: Game, m: Member, pos: THREE.Vector3) {
  const p = g.player; pos.y = g.player.groundAt(pos.x, pos.z); if (pos.y < -50) pos.y = p.pos.y;
  g.fxAt("poof", p.pos.clone().setY(p.pos.y + 1), "fire", 0.4);
  const mesh = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 6), new THREE.MeshLambertMaterial({ color: 0xff7a3c })); body.rotation.x = Math.PI / 2; body.position.y = 0.7; mesh.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.4), new THREE.MeshLambertMaterial({ color: 0xffd84a })); wing.position.y = 0.75; wing.name = "wing"; mesh.add(wing);
  mesh.position.copy(pos); g.gfx.scene.add(mesh);
  const d: Decoy = { owner: m, pos, hp: m.st.hp * 0.416, max: m.st.hp * 0.416, t: 8.2, mesh };
  for (const o of K.decoys.filter((x) => x.owner === m)) if (K.decoys.filter((x) => x.owner === m).length >= m.maxCharges) explodeDecoy(g, o, 0);
  K.decoys.push(d); g.fxAt("beacon", pos, "fire", 0.5);
}
export function explodeDecoy(g: Game, d: Decoy, extra: number) {
  const i = K.decoys.indexOf(d); if (i < 0) return; K.decoys.splice(i, 1); d.mesh.removeFromParent();
  const m = d.owner; g.fxAt("starfall", d.pos, "fire", 0.55); g.shake(0.2);
  if (g.hitCircle(d.pos, 3, makeHit(g, m, tv(m, "skill", "爆発ダメージ") + extra, "fire", "skill", "Ed", 0))) particles(g, d.pos, "fire", 4);
}
// ---------- 奥義 ----------
export function burst(g: Game, m: Member) {
  const p = g.player, f = fwd(g);
  if (KIT_HOOKS.burst2?.(g, m)) return;
  if (m.id === "mc") { faceToward(g, 10); const d = fwd(g); K.tornados.push({ m, pos: p.pos.clone().addScaledVector(d, 2.5), dir: d, t: 6, tick: 0, fxT: 0, abs: null }); g.shake(0.2); return; }
  if (m.id === "hinata") {
    const tgt = nearestEnemy(g, p.pos, 12), c = tgt ? tgt.pos.clone() : p.pos.clone().addScaledVector(f, 6); c.y = Math.max(g.player.groundAt(c.x, c.z), c.y);
    const r = 4 * (m.pOn(0) ? 1.3 : 1); groundRing(g, c, r, 0xff8a3c, 2.3);
    for (let i = 0; i < 20; i++) g.later(0.1 * i, () => { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r * 0.8; if (i % 2 === 0) g.fxAt("arrow-rain", c.clone().add(V(Math.sin(a) * d, 0, Math.cos(a) * d)), "fire", 0.55 + Math.random() * 0.2); g.hitCircle(c, r, makeHit(g, m, tv(m, "burst", "矢の雨1回のダメージ"), "fire", "burst", "Q", 1)); });
    if (m.cOn(6)) { g.teamAtkT = g.now + 10; g.teamMoveT = g.now + 10; bus.emit("toast", "みんなで突撃！ 移動速度・攻撃力アップ"); }
    return;
  }
  if (m.id === "ren") {
    const n = m.cOn(6) ? 4 : 3; if (m.cOn(6)) m.energy = Math.min(m.maxEnergy, m.energy + 15);
    for (const b of K.blades.filter((x) => x.m === m)) { b.fx.forEach((x) => x?.kill()); K.blades.splice(K.blades.indexOf(b), 1); }
    const fx = Array.from({ length: n }, () => g.fx.spawn("orb", p.pos, { el: "frost", scale: 1.3, loop: true, life: 99 }));
    K.blades.push({ m, n, t: 8, add: 0, ang: 0, fx, cd: new Map() }); g.fxAt("sigil-burst", p.pos, "frost", 1.1);
    return;
  }
  if (m.id === "shion") {
    const pos = p.pos.clone(), mesh = new THREE.Group();
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.8, 6), new THREE.MeshBasicMaterial({ color: 0xc89aff })); lamp.position.y = 2.2; mesh.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.4, 6), new THREE.MeshLambertMaterial({ color: 0x4a2a6a })); cap.position.y = 2.8; mesh.add(cap);
    mesh.position.copy(pos); g.gfx.scene.add(mesh);
    K.lanterns.push({ m, pos, t: 15, tick: 0.5, mesh });
    g.fxAt("starfall", pos, "volt", 0.8); g.shake(0.25);
    g.later(0.3, () => g.hitCircle(pos, 4, makeHit(g, m, tv(m, "burst", "放電ダメージ"), "volt", "burst", "Q0", 0, { kb: 1.6 })));
    return;
  }
}
export function swapIn(g: Game, m: Member) {
  if (m.id === "shion" && m.cOn(6) && (m.st2.c6cd || 0) < g.now) { m.st2.c6cd = g.now + 5; for (const e of g.enemiesNear(g.player.pos, 5)) { e.cond = 3; e.condT = 15; } g.fxAt("hit-spark", g.player.pos.clone().setY(g.player.pos.y + 1), "volt", 1.5); }
}
// ---------- 毎フレーム ----------
export function updateKits(g: Game, dt: number) {
  const p = g.player;
  KIT_HOOKS.update2?.(g, dt);
  // 主人公の渦
  const ch = K.ch;
  if (ch) {
    const m = ch.m; ch.t += dt; ch.tick -= dt;
    const holding = !ch.tap && ch.t < 2.5 && g.input.eHeld;
    const big = ch.t >= 1.25, r = ch.tap ? 2.6 : 2.5 + Math.min(2.5, ch.t) * 0.8, c = p.pos.clone().addScaledVector(fwd(g), 2.2);
    if (ch.tick <= 0 && (holding || (ch.tap && ch.t < 0.45))) {
      ch.tick = 0.25;
      if (!ch.fx || !ch.fx.alive) ch.fx = g.fx.spawn("wind-gather", c.clone().setY(c.y + 1), { el: ch.abs || "wind", scale: r / 2.6, loop: true, life: 3 });
      if (ch.fx) { ch.fx.mesh.position.copy(c).setY(c.y + 1); const k = r / 2.6; ch.fx.mesh.scale.set(k, k, 1); }
      const mv = tv(m, "skill", big ? "最大切裂ダメージ" : "初期切裂ダメージ");
      for (const e of g.enemiesNear(c, r)) {
        if (!ch.abs && e.aura && ["fire", "water", "volt", "frost"].includes(e.aura.el)) { ch.abs = e.aura.el; g.label(p.pos, `${EL_INFO[ch.abs].name}を取りこんだ！`, EL_INFO[ch.abs].color); }
        g.sendHit(e, makeHit(g, m, mv, "wind", "skill", "Ec", 0.5, { tag: "mcE" }));
        if (ch.abs) g.sendHit(e, makeHit(g, m, mv * 0.25, ch.abs, "skill", "Eca", 0.5));
      }
      const pr = m.cOn(1) ? 10 : r;
      if (g.role !== "guest") for (const e of g.enemiesNear(c, pr)) { if (e.boss || e.def.dummy) continue; const d = c.clone().sub(e.pos).setY(0); const l = d.length(); if (l > 1) e.pos.addScaledVector(d, Math.min(l - 1, (l > r ? 1.2 : 2.5) * 0.25) / l); }
    }
    if (!holding && (ch.tap ? ch.t >= 0.45 : true)) {
      K.ch = null; ch.fx?.kill(); const mv = tv(m, "skill", big && !ch.tap ? "最大爆風ダメージ" : "初期爆風ダメージ"), R = r + 0.8;
      g.fxAt("wind-burst", c.clone().setY(c.y + 0.4), ch.abs || "wind", R / 3); g.shake(0.15);
      const n = g.hitCircle(c, R, makeHit(g, m, mv, "wind", "skill", "Es", 0, { kb: 1.5, tag: "mcE" }));
      if (ch.abs) g.hitCircle(c, R, makeHit(g, m, mv * 0.25, ch.abs, "skill", "Esa", 0));
      if (n) particles(g, c, "wind", ch.tap ? 2 : big ? 4 : 3);
    }
  }
  if (K.throwHold) { const H = K.throwHold; H.t += dt; const d = holdDist(H.t), x = p.pos.x + Math.sin(g.holdDir) * d, z = p.pos.z + Math.cos(g.holdDir) * d; let y = g.player.groundAt(x, z); if (y < -50) y = p.pos.y; H.mark.position.set(x, y + 0.12, z); p.face = g.holdDir; if (!g.input.eHeld || g.cur !== H.m) skill(g, H.m, "release"); }
  for (let i = K.rings.length - 1; i >= 0; i--) { const r = K.rings[i]; r.t += dt; (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.7 * Math.min(1, (r.max - r.t) / 0.4); if (r.t >= r.max) { r.mesh.removeFromParent(); K.rings.splice(i, 1); } }
  // 竜巻
  for (let i = K.tornados.length - 1; i >= 0; i--) {
    const T = K.tornados[i], m = T.m; T.t -= dt; T.tick -= dt; T.fxT -= dt;
    const ny = g.player.groundAt(T.pos.x + T.dir.x * 3.2 * dt, T.pos.z + T.dir.z * 3.2 * dt); if (ny > -50) { T.pos.addScaledVector(T.dir, 3.2 * dt); T.pos.y = ny; }
    if (!T.fx || !T.fx.alive) T.fx = g.fx.spawn("tornado", T.pos, { el: "wind", scale: 1.25, loop: true, life: T.t + 0.2 });
    if (T.fx) T.fx.mesh.position.copy(T.pos);
    if (T.fxT <= 0) { T.fxT = 0.3; if (T.abs) { T.fx2 ||= g.fx.spawn("tornado", T.pos, { el: T.abs, scale: 0.8, loop: true, life: T.t + 0.2, speed: 1.4 }); } g.fxAt("poof", T.pos, "smoke", 0.6); }
    if (T.fx2) T.fx2.mesh.position.copy(T.pos).setY(T.pos.y + 0.05);
    if (g.role !== "guest") for (const e of g.enemiesNear(T.pos, 5)) { if (e.boss || e.def.dummy) continue; const d = T.pos.clone().sub(e.pos).setY(0); const l = d.length(); if (l > 0.6) e.pos.addScaledVector(d, Math.min(l - 0.6, 3 * dt) / l); }
    if (T.tick <= 0) {
      T.tick = 0.45;
      for (const e of g.enemiesNear(T.pos, 3)) {
        if (!T.abs && e.aura && ["fire", "water", "volt", "frost"].includes(e.aura.el)) { T.abs = e.aura.el; g.label(T.pos, `${EL_INFO[T.abs].name}を取りこんだ！`, EL_INFO[T.abs].color); }
        g.sendHit(e, makeHit(g, m, tv(m, "burst", "竜巻ダメージ"), "wind", "burst", "Q", 1, { tag: "mcQ" }));
        if (T.abs) g.sendHit(e, makeHit(g, m, tv(m, "burst", "付加元素ダメージ"), T.abs, "burst", "Qa", 1));
        if (m.cOn(6)) { e.resEl.wind = { v: 0.2, t: 10 }; if (T.abs) e.resEl[T.abs] = { v: 0.2, t: 10 }; }
      }
    }
    if (T.t <= 0) { T.fx?.kill(); T.fx2?.kill(); K.tornados.splice(i, 1); }
  }
  // 氷刃
  for (let i = K.blades.length - 1; i >= 0; i--) {
    const B = K.blades[i], m = B.m; B.t -= dt; B.ang += dt * 2.6;
    const ps = Array.from({ length: B.n }, (_, k) => { const a = B.ang + (k * Math.PI * 2) / B.n; return V(p.pos.x + Math.sin(a) * 2.4, p.pos.y + 1, p.pos.z + Math.cos(a) * 2.4); });
    ps.forEach((q, k) => { const f = B.fx[k]; if (f) { f.mesh.position.copy(q); f.alive = true; f.mesh.visible = true; } });
    B.iceT = (B.iceT || 0) - dt; if (B.iceT <= 0) { B.iceT = 0.15; for (const q of ps) freezeWater(g, q.x, q.z, 1.1, 1.5); }
    for (const e of g.enemies.values()) {
      if (!e.alive) continue;
      ps.forEach((q, k) => { const key = e.id + ":" + k; if ((B.cd.get(key) || 0) > g.now) return; if ((e.pos.x - q.x) ** 2 + (e.pos.z - q.z) ** 2 > (1 + e.radius) ** 2) return; B.cd.set(key, g.now + 0.5); g.sendHit(e, makeHit(g, m, tv(m, "burst", "氷刃ダメージ"), "frost", "burst", "Q", 1, { tag: "renQ" })); });
    }
    if (B.t <= 0) { B.fx.forEach((f) => f?.kill()); K.blades.splice(i, 1); }
  }
  // 雷灯
  for (let i = K.lanterns.length - 1; i >= 0; i--) {
    const L = K.lanterns[i], m = L.m; L.t -= dt; L.tick -= dt; L.mesh.rotation.y += dt;
    if (L.tick <= 0) {
      L.tick = 0.5;
      const tgts: Enemy[] = []; const n = m.cOn(4) ? 1 + Math.floor(Math.random() * 3) : 1;
      const cand = [...g.enemies.values()].filter((e) => e.alive && (e.pos.x - L.pos.x) ** 2 + (e.pos.z - L.pos.z) ** 2 < 36).sort((a, b) => a.pos.distanceToSquared(L.pos) - b.pos.distanceToSquared(L.pos));
      for (const e of cand.slice(0, n)) tgts.push(e);
      for (const e of tgts) { g.fxAt("hit-spark", e.pos.clone().setY(e.pos.y + 0.9), "volt", 1.1); g.sendHit(e, makeHit(g, m, tv(m, "burst", "放電ダメージ"), "volt", "burst", "Q", 2.5)); if (m.pOn(1) && g.role !== "guest") { e.defDown = 0.15; e.defT = 10; } }
    }
    if (L.t <= 0) { L.mesh.removeFromParent(); K.lanterns.splice(i, 1); }
  }
  // 火鳥
  for (let i = K.decoys.length - 1; i >= 0; i--) {
    const D = K.decoys[i]; D.t -= dt; const w = D.mesh.getObjectByName("wing"); if (w) w.rotation.z = Math.sin(g.now * 12) * 0.3;
    if (D.t <= 0 || D.hp <= 0) explodeDecoy(g, D, 0);
  }
}
export { setAura };
void heightAt; void (null as unknown as Hit);
