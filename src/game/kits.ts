// v0.5 キャラクターごとの技（通常攻撃・重撃・狙い撃ち・落下攻撃・スキル・奥義・天賦・覚醒）
import * as THREE from "three";
import type { Game } from "./game";
import type { Member } from "./member";
import type { Enemy } from "./enemy";
import { makeHit, nearestEnemy, faceToward, setAura, type Hit } from "./combat";
import { rowVal, EL_INFO, type El } from "./kitdeps";
import { heightAt } from "../world/terrain";
import { bus } from "../core/events";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const fwd = (g: Game) => V(Math.sin(g.player.face), 0, Math.cos(g.player.face));
// 天賦の数値（天賦レベル込み）
export function tv(m: Member, part: "na" | "skill" | "burst", label: string): number {
  const d = m.def, rows = part === "na" ? d.na.rows : d[part].rows, r = rows.find((x) => x.label === label);
  if (!r) return 0; const lv = m.tal[part === "na" ? 0 : part === "skill" ? 1 : 2]; const v = rowVal(r, lv); return Array.isArray(v) ? v[0] : v;
}
const tvArr = (m: Member, label: string) => { const r = m.def.na.rows.find((x) => x.label === label)!; const v = rowVal(r, m.tal[0]); return Array.isArray(v) ? v : [v]; };
export const NA_DUR: Record<string, number[]> = { sword: [0.3, 0.3, 0.34, 0.38, 0.48], bow: [0.32, 0.32, 0.34, 0.36, 0.44], catalyst: [0.4, 0.38, 0.4, 0.5] };
export const naCount = (m: Member) => (m.def.weapon === "catalyst" ? 4 : 5);
// ---------- 元素粒子 ----------
export function particles(g: Game, pos: THREE.Vector3, el: El, n: number) { for (let i = 0; i < n; i++) g.spawnParticle(pos.clone().add(V((Math.random() - 0.5) * 1.5, 0.8, (Math.random() - 0.5) * 1.5)), el); }
// ---------- 通常攻撃 ----------
export function normalAttack(g: Game, m: Member, step: number) {
  const p = g.player, w = m.def.weapon, mv = tvArr(m, `${step + 1}段ダメージ`)[0];
  if (w === "bow") {
    const tgt = faceToward(g, 18);
    g.shoot(m, p.pos.clone().add(V(0, 1.1, 0)).addScaledVector(fwd(g), 0.8), tgt, 26, makeHit(g, m, mv, "phys", "na", "na", 2.5), { r: 0.6, scale: 0.6 });
  } else if (w === "catalyst") {
    const tgt = faceToward(g, 14);
    g.shoot(m, p.pos.clone().add(V(0, 1.2, 0)).addScaledVector(fwd(g), 0.6), tgt, 15, makeHit(g, m, mv, m.def.el, "na", "na", 2.5), { r: 0.7, scale: 0.8 });
  } else {
    faceToward(g, 6); const c = p.pos.clone().addScaledVector(fwd(g), 1.1);
    g.fxAt("crescent", c.setY(c.y + 0.2), "phys", 1, step % 2 === 1);
    g.hitArc(p.pos, p.face, 2.4, 1.2, makeHit(g, m, mv, "phys", "na", "na", 2.5, { kb: 0.25 }));
    if (m.id === "mc" && step === 4 && m.pOn(0)) g.shootDir(m, p.pos.clone().add(V(0, 1, 0)), fwd(g), 20, makeHit(g, m, 0.6, "wind", "na", "blade", 0.5, { tag: "mcBlade" }), { r: 1.5, pierce: true, scale: 1.5, life: 0.6 });
  }
  if (Math.random() < 0.1) g.later(0.3, () => { const e = nearestEnemy(g, p.pos, 8); if (e) particles(g, e.pos, m.def.el, 1); });
}
// 重撃（弓以外）
export function chargedAttack(g: Game, m: Member) {
  const p = g.player, w = m.def.weapon;
  if (w === "catalyst") {
    const tgt = faceToward(g, 14), c = tgt ? tgt.pos.clone() : p.pos.clone().addScaledVector(fwd(g), 4);
    g.fxAt("sigil-burst", c, m.def.el, 0.8);
    g.later(0.6, () => { g.fxAt("react-bloom", c, m.def.el, 1); const hit = makeHit(g, m, tv(m, "na", "重撃ダメージ"), m.def.el, "ca", "ca", 0.5); const n = g.hitCircle(c, 3, hit); if (m.id === "shion" && m.pOn(0) && n) for (const e of g.enemiesNear(c, 3)) addCond(g, e, 1); });
    return;
  }
  faceToward(g, 6); const [a, b] = tvArr(m, "重撃ダメージ");
  for (const [i, mv] of [[0, a], [1, b ?? a]] as [number, number][]) g.later(i * 0.15, () => { g.fxAt("crescent", p.pos.clone().addScaledVector(fwd(g), 1.2).setY(p.pos.y + 0.3), "phys", 1.2, i === 1); g.hitArc(p.pos, p.face, 2.6, 1.1, makeHit(g, m, mv, "phys", "ca", "ca" + i, 2.5, { kb: 0.5 })); });
}
// 狙い撃ち（弓）：chargeT 秒溜めて離した
export const FULL_CHARGE = 1.5;
export function aimedShot(g: Game, m: Member, chargeT: number) {
  const p = g.player, full = chargeT >= FULL_CHARGE, tgt = faceToward(g, 30);
  const mv = full ? tv(m, "na", "フルチャージ狙い撃ち") : tv(m, "na", "狙い撃ち");
  const hit = makeHit(g, m, mv, full ? m.def.el : "phys", "ca", "aim", 0, { strong: full, ...(full ? { fc: true } : {}) } as any);
  const from = p.pos.clone().add(V(0, 1.1, 0)).addScaledVector(fwd(g), 0.8);
  const weak = () => { if (full && m.id === "hinata" && m.pOn(1)) { m.st2.atkBuffT = g.now + 10; } };
  if (full) g.label(p.pos, "弱点命中！", "#ffd84a");
  g.shoot(m, from, tgt, 34, hit, { r: 0.7, scale: full ? 1.1 : 0.7, forceCrit: full }, weak);
  if (m.id === "hinata" && m.cOn(1)) g.later(0.12, () => g.shoot(m, from.clone(), tgt, 34, { ...hit, mv: mv * 0.2 }, { r: 0.6, scale: 0.6 }));
  if (m.id === "hinata" && m.cOn(2) && full) { const d = K.decoys.find((x) => x.owner === m); if (d) { const dir = d.pos.clone().sub(p.pos).setY(0).normalize(); if (dir.dot(fwd(g)) > 0.92) g.later(0.1, () => explodeDecoy(g, d, 2.0)); } }
}
// 落下攻撃
export function plungeAttack(g: Game, m: Member, fall: number) {
  const p = g.player, high = fall > 7, mv = tv(m, "na", high ? "高空落下攻撃" : "低空落下攻撃");
  const el = m.def.weapon === "catalyst" ? m.def.el : "phys";
  g.fxAt("sigil-burst", p.pos, el, high ? 0.9 : 0.7); g.shake(high ? 0.3 : 0.2);
  if (m.id === "hinata") for (let i = 0; i < 6; i++) g.later(i * 0.03, () => g.fxAt("hit-spark", p.pos.clone().add(V((Math.random() - 0.5) * 4, 0.3, (Math.random() - 0.5) * 4)), "fire", 0.6));
  g.hitCircle(p.pos, high ? 3.4 : 2.8, makeHit(g, m, mv, el, "plunge", "pl", 1, { kb: 1.2, blunt: true }));
}
// ---------- 状態（奥義の竜巻・氷刃・雷灯・火鳥・渦） ----------
interface Tornado { m: Member; pos: THREE.Vector3; dir: THREE.Vector3; t: number; tick: number; fxT: number; abs: El | null }
interface Blades { m: Member; n: number; t: number; add: number; ang: number; fx: any[]; cd: Map<string, number> }
interface Lantern { m: Member; pos: THREE.Vector3; t: number; tick: number; mesh: THREE.Object3D }
export interface Decoy { owner: Member; pos: THREE.Vector3; hp: number; max: number; t: number; mesh: THREE.Object3D }
interface Channel { m: Member; t: number; tick: number; abs: El | null; tap: boolean; gave: boolean }
export const K = { tornados: [] as Tornado[], blades: [] as Blades[], lanterns: [] as Lantern[], decoys: [] as Decoy[], ch: null as Channel | null, throwHold: null as null | { m: Member; t: number } };
export function resetKits(g: Game) {
  for (const b of K.blades) b.fx.forEach((f) => f?.kill()); for (const l of K.lanterns) l.mesh.removeFromParent(); for (const d of K.decoys) d.mesh.removeFromParent();
  K.tornados = []; K.blades = []; K.lanterns = []; K.decoys = []; K.ch = null; K.throwHold = null; void g;
}
function addCond(g: Game, e: Enemy, n: number) { e.cond = Math.min(3, e.cond + n); e.condT = 15; g.label(e.pos, `誘雷×${e.cond}`, "#c8a0ff", true); }
// ---------- スキル ----------
// mode: tap / hold（長押しが始まった）/ release（長押しを離した）
export function skill(g: Game, m: Member, mode: "tap" | "hold" | "release") {
  const p = g.player, el = m.def.el;
  if (m.id === "mc") {
    if (mode === "release") { if (K.ch && !K.ch.tap) K.ch.t = Math.max(K.ch.t, 9); return; }
    K.ch = { m, t: 0, tick: 0, abs: null, tap: mode === "tap", gave: false };
    if (m.cOn(4)) m.st2.poiseT = g.now + 3;
    return;
  }
  if (m.id === "hinata") {
    if (mode === "hold") { K.throwHold = { m, t: 0 }; return; }
    const dist = mode === "release" && K.throwHold ? 4 + Math.min(1, K.throwHold.t / 1.5) * 6 : 4; K.throwHold = null;
    if (mode === "release" || mode === "tap") throwDecoy(g, m, dist);
    return;
  }
  if (m.id === "ren") {
    faceToward(g, 7);
    const f = fwd(g), c = p.pos.clone().addScaledVector(f, 1.5);
    g.fxAt("crescent", c.clone().setY(c.y + 0.4), "frost", 1.5); g.fxAt("sigil-burst", p.pos.clone().addScaledVector(f, 2.5), "frost", 0.9);
    let hits = 0;
    for (const e of g.enemiesNear(p.pos, 5.5)) { const d = e.pos.clone().sub(p.pos).setY(0); const l = d.length() || 1; if (d.dot(f) / l < 0.6 && l > 1.2) continue; g.sendHit(e, makeHit(g, m, tv(m, "skill", "スキルダメージ"), "frost", "skill", "E", 0, { tag: "renE" })); hits++; }
    if (hits) { particles(g, p.pos.clone().addScaledVector(f, 3), "frost", Math.random() < 0.5 ? 3 : 4); if (m.pOn(0)) g.healActive(0, m, m.st.atk * 0.15 * hits); }
    return;
  }
  if (m.id === "shion") {
    if (mode === "release") return;
    if (mode === "tap") {
      const tgt = nearestEnemy(g, p.pos, 15);
      g.shoot(m, p.pos.clone().add(V(0, 1.2, 0)), tgt, 13, makeHit(g, m, tv(m, "skill", "1回押しダメージ"), "volt", "skill", "Et", 0.5), { r: 0.8, scale: 1.1, homing: true }, () => { if (tgt) for (const e of g.enemiesNear(tgt.pos, 2.5)) addCond(g, e, 1); if (Math.random() < 0.5) particles(g, tgt ? tgt.pos : p.pos, "volt", 1); });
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
function throwDecoy(g: Game, m: Member, dist: number) {
  const p = g.player, pos = p.pos.clone().addScaledVector(fwd(g), dist); pos.y = g.player.groundAt(pos.x, pos.z); if (pos.y < -50) pos.y = p.pos.y;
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
  if (m.id === "mc") { faceToward(g, 10); const d = fwd(g); K.tornados.push({ m, pos: p.pos.clone().addScaledVector(d, 2.5), dir: d, t: 6, tick: 0, fxT: 0, abs: null }); g.shake(0.2); return; }
  if (m.id === "hinata") {
    const tgt = nearestEnemy(g, p.pos, 12), c = tgt ? tgt.pos.clone() : p.pos.clone().addScaledVector(f, 6); c.y = Math.max(g.player.groundAt(c.x, c.z), c.y);
    const r = 4 * (m.pOn(0) ? 1.3 : 1); g.fxAt("sigil-burst", c, "fire", r / 3);
    for (let i = 0; i < 20; i++) g.later(0.1 * i, () => { g.fxAt("hit-spark", c.clone().add(V((Math.random() - 0.5) * r * 1.6, 0.4, (Math.random() - 0.5) * r * 1.6)), "fire", 0.7); g.hitCircle(c, r, makeHit(g, m, tv(m, "burst", "矢の雨1回のダメージ"), "fire", "burst", "Q", 1)); });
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
  // 主人公の渦
  const ch = K.ch;
  if (ch) {
    const m = ch.m; ch.t += dt; ch.tick -= dt;
    const holding = !ch.tap && ch.t < 2.5 && g.input.eHeld;
    const big = ch.t >= 1.25, r = ch.tap ? 2.6 : 2.5 + Math.min(2.5, ch.t) * 0.8, c = p.pos.clone().addScaledVector(fwd(g), 2.2);
    if (ch.tick <= 0 && (holding || (ch.tap && ch.t < 0.45))) {
      ch.tick = 0.25; g.fxAt("react-bloom", c.clone().setY(c.y + 0.6), ch.abs || "wind", r / 3);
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
      K.ch = null; const mv = tv(m, "skill", big && !ch.tap ? "最大爆風ダメージ" : "初期爆風ダメージ"), R = r + 0.8;
      g.fxAt("sigil-burst", c, ch.abs || "wind", R / 3); g.shake(0.15);
      const n = g.hitCircle(c, R, makeHit(g, m, mv, "wind", "skill", "Es", 0, { kb: 1.5, tag: "mcE" }));
      if (ch.abs) g.hitCircle(c, R, makeHit(g, m, mv * 0.25, ch.abs, "skill", "Esa", 0));
      if (n) particles(g, c, "wind", ch.tap ? 2 : big ? 4 : 3);
    }
  }
  if (K.throwHold) { K.throwHold.t += dt; if (!g.input.eHeld) skill(g, K.throwHold.m, "release"); }
  // 竜巻
  for (let i = K.tornados.length - 1; i >= 0; i--) {
    const T = K.tornados[i], m = T.m; T.t -= dt; T.tick -= dt; T.fxT -= dt;
    const ny = g.player.groundAt(T.pos.x + T.dir.x * 3.2 * dt, T.pos.z + T.dir.z * 3.2 * dt); if (ny > -50) { T.pos.addScaledVector(T.dir, 3.2 * dt); T.pos.y = ny; }
    if (T.fxT <= 0) { T.fxT = 0.18; g.fxAt("react-bloom", T.pos.clone().setY(T.pos.y + 0.5 + Math.random() * 1.5), T.abs && Math.random() < 0.5 ? T.abs : "wind", 1.2); }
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
    if (T.t <= 0) K.tornados.splice(i, 1);
  }
  // 氷刃
  for (let i = K.blades.length - 1; i >= 0; i--) {
    const B = K.blades[i], m = B.m; B.t -= dt; B.ang += dt * 2.6;
    const ps = Array.from({ length: B.n }, (_, k) => { const a = B.ang + (k * Math.PI * 2) / B.n; return V(p.pos.x + Math.sin(a) * 2.4, p.pos.y + 1, p.pos.z + Math.cos(a) * 2.4); });
    ps.forEach((q, k) => { const f = B.fx[k]; if (f) { f.mesh.position.copy(q); f.alive = true; f.mesh.visible = true; } });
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
