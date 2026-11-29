// v0.8 新キャラ4人（シグレ・ミヤビ・タクミ・サチ）
import * as THREE from "three";
import type { Game } from "./game";
import type { Member } from "./member";
import type { Enemy } from "./enemy";
import { makeHit, nearestEnemy, faceToward, type Hit } from "./combat";
import { rowVal } from "./kitdeps";
import { KIT_HOOKS, CAT_FX, tv, particles } from "./kits";
import { extraOn } from "./state";
import { bus } from "../core/events";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const fwd = (g: Game) => V(Math.sin(g.player.face), 0, Math.cos(g.player.face));
const G_ = () => (window as any).NINJIN as Game;
function rowA(m: Member, part: "skill" | "burst", label: string): number[] { const r = m.def[part].rows.find((x) => x.label === label); if (!r) return [0, 0]; const v = rowVal(r, m.tal[part === "skill" ? 1 : 2]); return Array.isArray(v) ? v : [v, 0]; }
const mem = (g: Game, id: string) => g.members.find((x) => x.id === id && !x.dead) || null;
const meleeW = (m: Member) => ["sword", "claymore", "polearm"].includes(m.def.weapon);
const S4 = {
  swords: null as null | { m: Member; n: number; t: number; fx: any[]; ang: number },
  rain: null as null | { m: Member; t: number; cdT: number; count: number },
  jade: 0,
  screen: null as null | { m: Member; pos: THREE.Vector3; hp: number; t: number; mesh: THREE.Object3D; face: number; crossed: boolean },
  nocto: null as null | { m: Member; pos: THREE.Vector3; t: number; tick: number; mesh: THREE.Object3D },
  wing: null as null | { m: Member; t: number; hit: Set<number>; tick: number; fx: any },
  fireCamp: null as null | { m: Member; pos: THREE.Vector3; t: number; tick: number; mesh: THREE.Mesh; fxT: number },
  charge: null as null | { m: Member; t: number; lvl: number },
  rockBuffT: 0, starAtkT: 0, starEmT: 0,
};
export { S4 };
const inCamp = (g: Game, pos = g.player.pos) => { const C = S4.fireCamp; return !!C && (pos.x - C.pos.x) ** 2 + (pos.z - C.pos.z) ** 2 < 16; };
function ring(g: Game, c: THREE.Vector3, r: number, color: number) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(r - 0.3, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.65, depthWrite: false, side: THREE.DoubleSide }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(c.x, c.y + 0.1, c.z); mesh.renderOrder = 4; g.gfx.scene.add(mesh); return mesh;
}
// ================= シグレ =================
const maxSwords = (m: Member) => 3 + (m.cOn(1) ? 1 : 0);
function giveSwords(g: Game, m: Member, t: number) {
  const S = S4.swords; const n = maxSwords(m);
  if (S) { S.n = n; S.t = Math.max(S.t, t); syncSwordFx(g); return; }
  S4.swords = { m, n, t, fx: [], ang: 0 }; syncSwordFx(g);
}
function syncSwordFx(g: Game) {
  const S = S4.swords; if (!S) return;
  while (S.fx.length > S.n) S.fx.pop()?.kill();
  while (S.fx.length < S.n) S.fx.push(g.fx.spawn("arrow", g.player.pos, { el: "water", scale: 0.9, loop: true, life: 99, dir: V(0, -1, 0) }));
}
function breakSword(g: Game) {
  const S = S4.swords; if (!S || S.n <= 0) return;
  if (S4.rain) return; // 奥義中は最大数のまま
  S.n--; syncSwordFx(g); swordHeal(g, S.m); if (S.n <= 0) endSwords(g, false);
}
function swordHeal(g: Game, m: Member) { if (m.pOn(0)) g.healCurAbs(m.st.hp * 0.06 * (1 + m.st.heal)); }
function endSwords(g: Game, timeout: boolean) { const S = S4.swords; if (!S) return; S.fx.forEach((f) => f?.kill()); S4.swords = null; if (timeout) swordHeal(g, S.m); }
function rainVolley(g: Game, e: Enemy) {
  const R = S4.rain; if (!R) return; const m = R.m; R.count++;
  const big = m.cOn(6) && R.count % 3 === 0, n = big ? 5 : R.count % 2 ? 2 : 3;
  for (let i = 0; i < n; i++) g.later(i * 0.08, () => {
    if (!e.alive) return; const c = e.pos.clone().add(V((Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 1.2));
    g.fxAt("arrow-rain", c, "water", big ? 0.55 : 0.4);
    g.sendHit(e, makeHit(g, m, tv(m, "burst", "剣の雨ダメージ（1本）"), "water", "burst", "Qr", 1));
    if (m.cOn(2) && g.role !== "guest") e.resEl.water = { v: 0.15, t: 4 };
  });
  if (big) m.energy = Math.min(m.maxEnergy, m.energy + 3);
}
// ================= ミヤビ =================
const maxJade = (m: Member) => (m.cOn(6) ? 7 : 3);
function gemShot(g: Game, m: Member, from: THREE.Vector3, tgt: Enemy | null, h: Hit, scale = 0.9) {
  g.shoot(m, from, tgt, 16, h, { r: 0.8, scale, fx: "orb", fxEl: "rock", homing: true });
}
function screenMesh(g: Game, pos: THREE.Vector3, face: number) {
  const grp = new THREE.Group();
  for (let i = 0; i < 3; i++) { const pan = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.1, 0.12), new THREE.MeshLambertMaterial({ color: 0xd8a83a, emissive: 0x5a3a08, emissiveIntensity: 0.4 })); pan.position.set((i - 1) * 1.05, 1.15, (i === 1 ? 0 : -0.18)); pan.rotation.y = (i - 1) * -0.35; grp.add(pan); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), new THREE.MeshBasicMaterial({ color: 0xffe08a })); gem.position.set((i - 1) * 1.05, 1.5, (i === 1 ? 0.08 : -0.1)); grp.add(gem); }
  grp.position.copy(pos); grp.rotation.y = face; g.gfx.scene.add(grp); return grp;
}
function breakScreen(g: Game, natural: boolean) {
  const Sc = S4.screen; if (!Sc) return; S4.screen = null; Sc.mesh.removeFromParent(); g.fxAt("poof", Sc.pos, "rock", 1.1);
  const m = Sc.m; if (!natural && m.cOn(2) && (m.st2.c2T || 0) < g.now) { m.st2.c2T = g.now + 6; m.cdE = 0; m.charges = m.maxCharges; }
}
// ================= タクミ =================
function noctoMesh(g: Game, pos: THREE.Vector3) {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshLambertMaterial({ color: 0x1a1424 })); grp.add(body);
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 4), new THREE.MeshLambertMaterial({ color: 0x1a1424 })); ear.position.set(s * 0.13, 0.27, 0); grp.add(ear); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd84a })); eye.position.set(s * 0.1, 0.05, 0.24); grp.add(eye); const w = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(s * 0.6, 0.25, -0.05), V(s * 0.45, -0.1, -0.05)]), new THREE.MeshBasicMaterial({ color: 0x7a3ad8, side: THREE.DoubleSide })); w.name = "wing" + (s > 0 ? "R" : "L"); grp.add(w); }
  grp.position.copy(pos); g.gfx.scene.add(grp); return grp;
}
function summonNocto(g: Game, m: Member, pos: THREE.Vector3, t: number, dmg: boolean) {
  if (S4.nocto) { S4.nocto.mesh.removeFromParent(); }
  const p = pos.clone(); p.y += 1.8;
  S4.nocto = { m, pos: p, t, tick: 0.6, mesh: noctoMesh(g, p) };
  if (dmg) { g.fxAt("bolt", pos, "volt", 0.9); const R = m.cOn(2) ? 3.5 : 2.5; const n = g.hitCircle(pos, R, makeHit(g, m, tv(m, "skill", "召喚ダメージ") + (m.cOn(2) ? 2 : 0), "volt", "skill", "Es", 0)); if (n) particles(g, pos, "volt", 1); }
}
// ================= スキル =================
function skill4(g: Game, m: Member, mode: "tap" | "hold" | "release"): boolean {
  const p = g.player;
  if (m.id === "shigure") {
    if (mode === "release") return true;
    faceToward(g, 6); const [a, b] = rowA(m, "skill", "スキルダメージ（1段目/2段目）"), k = m.cOn(4) && S4.rain ? 1.5 : 1;
    for (const [i, mv] of [[0, a], [1, b]] as [number, number][]) g.later(i * 0.2, () => { const f = fwd(g); g.fxAt("crescent", p.pos.clone().addScaledVector(f, 1.3).setY(p.pos.y + 0.4), "water", 1.3, i === 1); const n = g.hitArc(p.pos, p.face, 3, 1.2, makeHit(g, m, mv * k, "water", "skill", "E" + i, 0, { kb: 0.5 })); if (n && i === 1) particles(g, p.pos.clone().addScaledVector(f, 2), "water", 4 + (Math.random() < 0.5 ? 1 : 0)); });
    giveSwords(g, m, 15); g.selfAura = { el: "water", t: 3 } as any;
    return true;
  }
  if (m.id === "miyabi") {
    if (mode === "release") return true;
    const f = fwd(g), pos = p.pos.clone().addScaledVector(f, 2.2); pos.y = Math.max(g.player.groundAt(pos.x, pos.z), p.pos.y - 3); if (pos.y < -50) pos.y = p.pos.y;
    if (S4.screen) breakScreen(g, true);
    g.fxAt("sigil-burst", pos, "rock", 1.1); g.shake(0.15);
    const n = g.hitCircle(pos, 3.5, makeHit(g, m, tv(m, "skill", "スキルダメージ"), "rock", "skill", "E", 0, { kb: 1 }));
    if (n) particles(g, pos, "rock", 3 + (Math.random() < 0.67 ? 1 : 0));
    S4.screen = { m, pos, hp: m.st.hp * tv(m, "skill", "屏風の耐久力"), t: 30, mesh: screenMesh(g, pos, p.face), face: p.face, crossed: false };
    return true;
  }
  if (m.id === "takumi") {
    if (mode === "release") return true;
    const tgt = mode === "tap" ? nearestEnemy(g, p.pos, 10) : null, pos = tgt ? tgt.pos.clone() : p.pos.clone().addScaledVector(fwd(g), mode === "hold" ? 8 : 3); pos.y = Math.max(g.player.groundAt(pos.x, pos.z), p.pos.y - 3);
    m.st2.noctoCast = g.now; summonNocto(g, m, pos, 10 + (m.cOn(6) ? 2 : 0), true);
    return true;
  }
  if (m.id === "sachi") {
    if (mode === "release") return true;
    if (mode === "tap") { sachiStrike(g, m, 0); return true; }
    S4.charge = { m, t: 0, lvl: 0 };
    return true;
  }
  return false;
}
function sachiCd(g: Game, m: Member, base: number) { return base * (m.pOn(0) ? 0.8 : 1) * (m.pOn(1) && inCamp(g) ? 0.5 : 1) * (1 - m.st.cdr); }
function sachiStrike(g: Game, m: Member, lvl: number) {
  const p = g.player; faceToward(g, 6); const f = fwd(g);
  if (lvl === 0) { g.fxAt("crescent", p.pos.clone().addScaledVector(f, 1.2).setY(p.pos.y + 0.4), "fire", 1.3); p.dash(f.x, f.z, 3, 0.12); const n = g.hitArc(p.pos, p.face, 2.8, 1.2, makeHit(g, m, tv(m, "skill", "1回押しダメージ"), "fire", "skill", "Et", 0, { kb: 0.4 })); if (n) particles(g, p.pos, "fire", 2 + (Math.random() < 0.5 ? 1 : 0)); m.cdE = sachiCd(g, m, 5); return; }
  const hits = rowA(m, "skill", lvl === 1 ? "1段チャージダメージ" : "2段チャージダメージ");
  hits.forEach((mv, i) => g.later(i * 0.2, () => { const ff = fwd(g); g.fxAt("crescent", p.pos.clone().addScaledVector(ff, 1.2).setY(p.pos.y + 0.4), "fire", 1.4, i % 2 === 1); const n = g.hitArc(p.pos, p.face, 3, 1.2, makeHit(g, m, mv, "fire", "skill", "Ec" + i, 0, { kb: lvl === 1 && i === hits.length - 1 ? 1.4 : 0.4 })); if (n && i === hits.length - 1) particles(g, p.pos, "fire", lvl === 1 ? 3 : 4); }));
  if (lvl === 1 && m.cOn(4)) m.st2.c4win = g.now + 0.9;
  if (lvl === 2) g.later(0.45, () => {
    const c = p.pos.clone().addScaledVector(fwd(g), 1.6); g.fxAt("starfall", c, "fire", 0.6); g.shake(0.25);
    g.hitCircle(c, 3.2, makeHit(g, m, tv(m, "skill", "爆発ダメージ"), "fire", "skill", "Ex", 0, { kb: 2 }));
    if (!(m.pOn(1) && inCamp(g))) { const b = fwd(g).multiplyScalar(-1); p.dash(b.x, b.z, 5, 0.25); p.invuln = Math.max(p.invuln, 0.4); }
  });
  m.cdE = sachiCd(g, m, lvl === 1 ? 7.5 : 10);
}
// ================= 奥義 =================
function burst4(g: Game, m: Member): boolean {
  const p = g.player;
  if (m.id === "shigure") {
    g.fxAt("arrow-rain", p.pos, "water", 0.9); g.shake(0.15);
    S4.rain = { m, t: 15 + (m.cOn(2) ? 3 : 0), cdT: 0, count: 0 }; giveSwords(g, m, S4.rain.t);
    return true;
  }
  if (m.id === "miyabi") {
    g.fxAt("sigil-burst", p.pos, "rock", 1); const from = p.pos.clone().setY(p.pos.y + 1.4);
    const ens = [...g.enemies.values()].filter((e) => e.alive && e.pos.distanceToSquared(p.pos) < 225);
    const fire = (src: THREE.Vector3, k: number) => { for (let i = 0; i < 6; i++) g.later(k + i * 0.07, () => { const t = ens.length ? ens[i % ens.length] : null; gemShot(g, m, src.clone().add(V(Math.cos(i) * 0.8, Math.sin(i * 2) * 0.4, Math.sin(i) * 0.8)), t, makeHit(g, m, tv(m, "burst", "宝石ダメージ（1つにつき）"), "rock", "burst", "Q", 0.5), 1.1); }); };
    fire(from, 0.1); if (S4.screen) fire(S4.screen.pos.clone().setY(S4.screen.pos.y + 1.5), 0.3);
    if (m.cOn(6)) S4.jade = 7;
    return true;
  }
  if (m.id === "takumi") {
    g.fxAt("bolt", p.pos, "volt", 1.2); S4.wing?.fx?.kill();
    S4.wing = { m, t: 4, hit: new Set(), tick: 0, fx: g.fx.spawn("wolf-aura", p.pos, { el: "volt", scale: 1.1, loop: true, life: 4, follow: p.bb.root }) };
    if (m.cOn(4)) { g.hitCircle(p.pos, 4, makeHit(g, m, 2.22, "volt", "burst", "c4", 0)); g.later(4, () => g.healCurAbs(m.st.hp * 0.2)); }
    return true;
  }
  if (m.id === "sachi") {
    g.fxAt("starfall", p.pos, "fire", 0.7); g.shake(0.25);
    const c = p.pos.clone(); g.later(0.2, () => g.hitCircle(c, 4, makeHit(g, m, tv(m, "burst", "スキルダメージ"), "fire", "burst", "Q", 0, { kb: 1.2 })));
    if (S4.fireCamp) S4.fireCamp.mesh.removeFromParent();
    S4.fireCamp = { m, pos: c, t: 12, tick: 0.5, mesh: ring(g, c, 4, 0xff8a3c), fxT: 0 };
    return true;
  }
  return false;
}
// ================= 毎フレーム =================
function update4(g: Game, dt: number) {
  const p = g.player;
  // 時雨の剣
  const S = S4.swords;
  if (S) { S.t -= dt; S.ang += dt * 2.2; S.fx.forEach((f, i) => { if (!f) return; const a = S.ang + (i * Math.PI * 2) / S.fx.length; f.mesh.position.set(p.pos.x + Math.sin(a) * 1.1, p.pos.y + 1.4 + Math.sin(g.now * 3 + i) * 0.1, p.pos.z + Math.cos(a) * 1.1); if (!f.alive) { f.alive = true; f.mesh.visible = true; } }); if (S.t <= 0) endSwords(g, true); }
  const R = S4.rain; if (R) { R.t -= dt; if (R.t <= 0) S4.rain = null; else if (S4.swords) S4.swords.n = maxSwords(R.m); }
  // 屏風
  const Sc = S4.screen;
  if (Sc) {
    Sc.t -= dt; const d = p.pos.clone().sub(Sc.pos); d.y = 0;
    const near = d.length() < 1.4; if (near && !Sc.crossed && Sc.m.pOn(1)) { Sc.crossed = true; S4.rockBuffT = g.now + 10; g.label(p.pos, "黄金のくぐり戸", "#f0b84a"); } if (!near) Sc.crossed = false;
    if (Sc.t <= 0 || Sc.hp <= 0) breakScreen(g, Sc.t <= 0);
  }
  // ノクト
  const N = S4.nocto;
  if (N) {
    N.t -= dt; N.tick -= dt; const wl = N.mesh.getObjectByName("wingL"), wr = N.mesh.getObjectByName("wingR"), fl = Math.sin(g.now * 14) * 0.5; if (wl) wl.rotation.y = fl; if (wr) wr.rotation.y = -fl; N.mesh.position.copy(N.pos).setY(N.pos.y + Math.sin(g.now * 3) * 0.15); N.mesh.rotation.y = g.camYaw;
    if (N.tick <= 0) { N.tick = 1; const e = nearestEnemy(g, N.pos, 11); if (e) { g.shoot(N.m, N.pos.clone(), e, 22, makeHit(g, N.m, tv(N.m, "skill", "ノクトの攻撃ダメージ"), "volt", "skill", "En", 2.5, { tag: "summon" }), { r: 0.6, scale: 0.7, fx: "volt-orb", homing: true }); } }
    if (N.t <= 0) { N.mesh.removeFromParent(); S4.nocto = null; }
  }
  // 黒雷の翼
  const W = S4.wing;
  if (W) {
    W.t -= dt; W.tick -= dt; p.spdMul *= 1.8; p.invuln = Math.max(p.invuln, 0.1);
    if (W.tick <= 0) { W.tick = 0.15; for (const e of g.enemiesNear(p.pos, 4)) { if (W.hit.has(e.id)) continue; W.hit.add(e.id); g.fxAt("bolt", e.pos, "volt", 0.8); g.sendHit(e, makeHit(g, W.m, tv(W.m, "burst", "落雷ダメージ"), "volt", "burst", "Q", 0)); } }
    if (W.t <= 0 || g.cur !== W.m) { W.fx?.kill(); S4.wing = null; summonNocto(g, W.m, p.pos.clone(), 10 + (W.m.cOn(6) ? 2 : 0), false); }
  }
  // サチのため
  const C = S4.charge;
  if (C) {
    C.t += dt; g.atkT = Math.max(g.atkT, 0.1);
    const lvl = C.t < 0.7 ? 1 : 2; if (lvl !== C.lvl) { C.lvl = lvl; g.fxAt("hit-spark", p.pos.clone().setY(p.pos.y + 1), "fire", 0.6 + lvl * 0.3); g.label(p.pos, `ため${lvl}段`, "#ffb06a"); }
    if (!g.input.eHeld || C.t > 2 || g.cur !== C.m) { S4.charge = null; if (g.cur === C.m) sachiStrike(g, C.m, C.lvl); }
  }
  // 焚き火の輪
  const F = S4.fireCamp;
  if (F) {
    const m = F.m; F.t -= dt; F.tick -= dt; F.fxT -= dt;
    if (F.fxT <= 0) { F.fxT = 0.35; const a = Math.random() * 6.28, r = Math.random() * 3.6; g.fxAt("mote", F.pos.clone().add(V(Math.sin(a) * r, 0.3, Math.cos(a) * r)), "fire", 0.8, false, { life: 0.9, vel: V(0, 1.4, 0) }); }
    if (inCamp(g)) {
      g.selfAura = { el: "fire", t: 0.5 } as any;
      if (F.tick <= 0) { F.tick = 1; const x = g.cur; const cap = m.cOn(1) ? 1 : 0.7; if (!x.dead && x.hp < x.st.hp * cap) { const [pc, fl] = rowA(m, "burst", "継続回復量（毎秒）"); const amt = (m.st.hp * pc + fl) * (1 + m.st.heal); const lim = m.cOn(1) ? x.st.hp : x.st.hp * 0.7 - 1; const nh = Math.min(lim, x.hp + amt); if (nh > x.hp) { g.num(p.pos, "+" + Math.round(nh - x.hp), "#8aff8a", false); x.hp = nh; } } }
    }
    if (F.t <= 0) { F.mesh.removeFromParent(); S4.fireCamp = null; }
  }
  // サチ覚醒2
  for (const x of g.members) if (x.id === "sachi") x.st2.c2er = x.cOn(2) && x.hp <= x.st.hp * 0.7 ? 0.3 : 0;
}
// ================= ゲームから呼ばれる計算 =================
export function atkBonus4(g: Game, m: Member) {
  let v = 0;
  const F = S4.fireCamp; if (F && m === g.cur && inCamp(g)) { const s = F.m; if (s.cOn(1) || m.hp > m.st.hp * 0.7) v += s.st.baseAtk * (tv(s, "burst", "攻撃力アップ（基礎攻撃力の）") + (s.cOn(1) ? 0.2 : 0)); }
  if (S4.starAtkT > g.now && (m === g.cur || m.id === "takumi")) v += m.st.baseAtk * 0.225;
  return v;
}
export function dmgBonus4(g: Game, m: Member, el: string, cat: string) {
  let v = 0;
  if (m.id === "shigure" && m.pOn(1) && el === "water") v += 0.2;
  if (S4.rockBuffT > g.now && el === "rock") v += 0.12;
  const sa = mem(g, "sachi"); if (sa && sa.cOn(6) && S4.fireCamp && inCamp(g) && meleeW(m) && el === "fire" && m === g.cur) v += 0.15;
  void cat; return v;
}
export function emBonus4(g: Game, m: Member) { return S4.starEmT > g.now && (m === g.cur || m.id === "takumi") ? 90 : 0; }
export function erBonus4(m: Member) { return m.st2.c2er || 0; }
export function dmgTaken4(g: Game, m: Member, dmg: number, el: string) {
  const S = S4.swords;
  if (S && S.n > 0) { const sh = S.m; const conv = Math.min(0.24, 0.2 * (sh.st.dmg.water + (sh.pOn(1) ? 0.2 : 0))); dmg *= 1 - (tv(sh, "skill", "ダメージ軽減") + conv); breakSword(g); }
  const Sc = S4.screen; if (Sc && Sc.m.cOn(4) && el !== "phys" && g.player.pos.distanceToSquared(Sc.pos) < 36) dmg *= 0.9;
  void m; return dmg;
}
export function onHit4(g: Game, e: Enemy, h: Hit) {
  const m = g.members.find((x) => x.id === h.src); if (!m || h.tag === "extra") return;
  // 剣の雨（出場中のキャラの通常攻撃）
  if (S4.rain && h.cat === "na" && m === g.cur && g.now >= S4.rain.cdT) { S4.rain.cdT = g.now + 1; rainVolley(g, e); }
  // ノクトがいるとき：タクミ覚醒6
  if (S4.nocto && h.cat === "na" && m === g.cur && S4.nocto.m.cOn(6) && (S4.nocto.m.st2.c6T || 0) < g.now) { S4.nocto.m.st2.c6T = g.now + 0.5; g.sendHit(e, makeHit(g, S4.nocto.m, 0.3, "volt", "skill", "c6", 2.5)); }
  // タクミ覚醒1：ノクトがいないとき
  if (m.id === "takumi" && h.cat === "na" && !S4.nocto && m.cOn(1)) g.sendHit(e, makeHit(g, m, 0.22, "volt", "na", "c1", 99, { tag: "extra" }));
  // ミヤビ：通常攻撃で宝晶
  if (m.id === "miyabi" && h.cat === "na") { S4.jade = Math.min(maxJade(m), S4.jade + 1); if (m.cOn(1)) g.hitCircle(e.pos, 1.8, { ...h, mv: h.mv * 0.5, icd: h.icd + "c1", tag: "extra" }); }
}
// 閃元素の反応（タクミ）
bus.on("reaction", (name: string, pid: number, e?: Enemy) => {
  const g = G_(); if (!g || pid !== g.pid || !S4.nocto) return; const t = S4.nocto.m;
  const volt = ["爆轟", "帯電", "凍電", "活性", "閃迅", "雷の実"].includes(name);
  if (volt && e && t.pOn(1) && (t.st2.p2T || 0) < g.now) { t.st2.p2T = g.now + 0.5; g.later(0.1, () => { if (!e.alive) return; g.fxAt("bolt", e.pos, "volt", 0.7); g.sendHit(e, makeHit(g, t, 0.8, "volt", "skill", "p2", 99)); }); }
  if (extraOn("takumi") && g.members.filter((x) => extraOn(x.id)).length >= 2) { if (name === "爆轟") S4.starAtkT = g.now + 10; if (name === "帯電") S4.starEmT = g.now + 10; }
});
// 敵の飛び道具を屏風が止める
KIT_HOOKS.blockEProj = (g: Game, q: any) => { const Sc = S4.screen; if (!Sc) return false; const dx = q.pos.x - Sc.pos.x, dz = q.pos.z - Sc.pos.z; if (dx * dx + dz * dz < 2.6 && q.pos.y < Sc.pos.y + 2.6) { Sc.hp -= q.dmg; g.fxAt("hit-spark", q.pos, "rock", 0.7); return true; } return false; };
KIT_HOOKS.caCost = (g: Game, m: Member) => (m.id === "miyabi" && S4.jade > 0 && m.pOn(0) ? 0 : undefined);
KIT_HOOKS.poise4 = (g: Game) => (S4.swords && S4.swords.n > 0 ? 2 : 0);
// ミヤビの重撃
{ const prev = KIT_HOOKS.chargedStart; KIT_HOOKS.chargedStart = (g: Game, m: Member) => {
  if (m.id !== "miyabi") return prev?.(g, m);
  const p = g.player, tgt = faceToward(g, 15), from = p.pos.clone().setY(p.pos.y + 1.3);
  gemShot(g, m, from, tgt, makeHit(g, m, tv(m, "na", "重撃ダメージ"), "rock", "ca", "ca", 0.5), 1.6);
  const n = S4.jade; S4.jade = 0;
  for (let i = 0; i < n; i++) g.later(0.08 * (i + 1), () => gemShot(g, m, from.clone().add(V(Math.cos(i * 2) * 0.7, 0.3, Math.sin(i * 2) * 0.7)), tgt, makeHit(g, m, tv(m, "na", "宝晶ダメージ（1つにつき）"), "rock", "ca", "cj", 0.5), 0.8));
  return true;
}; }
// タクミ固有天賦1：溜めた狙い撃ちがノクトの近く
KIT_HOOKS.aimed = (g: Game, m: Member, full: boolean, A: any) => {
  const N = S4.nocto; if (!N || !full || m.id !== "takumi" || !m.pOn(0)) return;
  const p = g.player.pos, to = A.point, d = to.clone().sub(p), L = d.length() || 1, t = Math.max(0, Math.min(1, N.pos.clone().sub(p).dot(d) / (L * L))), q = p.clone().addScaledVector(d, t);
  if (q.distanceTo(N.pos) < 3.5 || (A.tgt && A.tgt.pos.distanceTo(N.pos) < 5)) g.later(0.2, () => { g.fxAt("bolt", N.pos.clone().setY(N.pos.y - 1.8), "volt", 1); g.hitCircle(N.pos.clone().setY(N.pos.y - 1.8), 3.5, makeHit(g, m, 1.527, "volt", "ca", "p1", 0)); });
};
// サチ覚醒4
{ const prev = KIT_HOOKS.afterNA; KIT_HOOKS.afterNA = (g: Game, m: Member, step: number, n: number, mv: number) => { prev?.(g, m, step, n, mv); if (m.id === "sachi" && (m.st2.c4win || 0) > g.now) { m.st2.c4win = 0; const mv2 = rowA(m, "skill", "1段チャージダメージ")[1] * 1.35; g.hitArc(g.player.pos, g.player.face, 3, 1.2, makeHit(g, m, mv2, "fire", "skill", "c4", 0, { kb: 1 })); g.fxAt("crescent", g.player.pos.clone().addScaledVector(fwd(g), 1.3).setY(g.player.pos.y + 0.4), "fire", 1.6); } }; }
// サチ覚醒6：焔元素付与
{ const prev = KIT_HOOKS.naEl; KIT_HOOKS.naEl = (g: Game, m: Member) => { const a = prev?.(g, m); if (a) return a; const sa = mem(g, "sachi"); if (sa && sa.cOn(6) && meleeW(m) && inCamp(g)) return "fire"; return null; }; }
export function reset4(g: Game) {
  endSwords(g, false); S4.rain = null; if (S4.screen) S4.screen.mesh.removeFromParent(); S4.screen = null; if (S4.nocto) S4.nocto.mesh.removeFromParent(); S4.nocto = null;
  S4.wing?.fx?.kill(); S4.wing = null; if (S4.fireCamp) S4.fireCamp.mesh.removeFromParent(); S4.fireCamp = null; S4.charge = null; S4.jade = 0;
}
export const isLocked4 = () => !!S4.charge;
const chain = (k: string, f: (...a: any[]) => any) => { const prev = KIT_HOOKS[k]; KIT_HOOKS[k] = (...a: any[]) => f(...a) || prev?.(...a); };
chain("skill2", skill4); chain("burst2", burst4);
{ const prev = KIT_HOOKS.update2; KIT_HOOKS.update2 = (g: Game, dt: number) => { prev?.(g, dt); update4(g, dt); }; }
{ const prev = KIT_HOOKS.reset; KIT_HOOKS.reset = (g: Game) => { prev?.(g); reset4(g); }; }
{ const prev = KIT_HOOKS.cd3; KIT_HOOKS.cd3 = (m: Member, hold: boolean) => (prev ? prev(m, hold) : 1) * (m.id === "sachi" ? 0.8 : 1); }
CAT_FX.miyabi = { fx: "orb", s: 0.8, el: "rock" };
// タクミ：ノクトがいるときの1回押しは、クールタイム中でもノクトを呼び寄せる
KIT_HOOKS.freeE = (g: Game, m: Member, mode: string) => {
  if (m.id !== "takumi" || !S4.nocto || mode !== "tap" || (m.st2.noctoCast || 0) > g.now - 0.5) return false;
  const p = g.player.pos, s = p.clone().add(V(Math.cos(g.camYaw) * 1.2, 0, -Math.sin(g.camYaw) * 1.2)); S4.nocto.pos.copy(s).setY(p.y + 1.8); g.fxAt("poof", S4.nocto.pos, "volt", 0.6); return true;
};
