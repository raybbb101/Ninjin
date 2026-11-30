// v0.9 新しい★5キャラ4人（ホムラ・ヒサメ・スバル・トウヤ）
import * as THREE from "three";
import type { Game } from "./game";
import type { Member } from "./member";
import type { Enemy } from "./enemy";
import { makeHit, nearestEnemy, faceToward, setAura, type Hit } from "./combat";
import { rowVal } from "./kitdeps";
import { KIT_HOOKS, CAT_FX, tv, particles, chargedAttack } from "./kits";
import { extraOn } from "./state";
import { WF } from "./worldfx";
import { bus } from "../core/events";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const fwd = (g: Game) => V(Math.sin(g.player.face), 0, Math.cos(g.player.face));
const G_ = () => (window as any).NINJIN as Game;
function rowA(m: Member, part: "skill" | "burst", label: string): number[] { const r = m.def[part].rows.find((x) => x.label === label); if (!r) return [0, 0]; const v = rowVal(r, m.tal[part === "skill" ? 1 : 2]); return Array.isArray(v) ? v : [v, 0]; }
const mem = (g: Game, id: string) => g.members.find((x) => x.id === id && !x.dead) || null;
const S5 = {
  // ホムラ
  infuse: null as null | { m: Member; t: number },
  // ヒサメ
  ghost: null as null | { m: Member; t: number; healT: number; tickT: number; mesh: THREE.Object3D; ang: number; cd: Map<number, number> },
  marks: new Map<number, number>(), healCdT: 0, healRecvT: 0,
  // スバル
  phantoms: [] as { m: Member; pos: THREE.Vector3; t: number; tick: number; mesh: THREE.Object3D; kind: "skill" | "dash"; dmgK: number }[],
  stream: null as null | { m: Member; t: number; made: boolean },
  bubbles: new Map<number, { t: number; mesh: THREE.Object3D; ext: number }>(), omen: new Map<number, number>(), c1T: 0, readStacks: 0, readT: 0, extCdT: 0,
  // トウヤ
  mark: null as null | { m: Member; pos: THREE.Vector3; t: number; air: boolean; mesh: THREE.Object3D },
  voltInfT: 0, slash: null as null | { m: Member; t: number; n: number; tick: number },
};
export { S5 };
const isBubbled = (e: Enemy) => (S5.bubbles.get(e.id)?.t || 0) > 0 || (S5.omen.get(e.id) || 0) > G_().now;
// ================= ホムラ =================
function homuraSlash(g: Game, m: Member) {
  const p = g.player, C = m.st2.chain as { n: number; until: number; last: number };
  faceToward(g, 7); const f = fwd(g); p.dash(f.x, f.z, 2.6, 0.18);
  const glowOn = m.cOn(4) && g.now >= C.last + 2 && g.now <= C.last + 4;
  const mv = tv(m, "skill", `${C.n + 1}段ダメージ`) * (glowOn ? 1.4 : 1);
  g.later(0.08, () => { g.fxAt("crescent", p.pos.clone().addScaledVector(fwd(g), 1.4).setY(p.pos.y + 0.4), "fire", 1.8, C.n % 2 === 1); const n = g.hitArc(p.pos, p.face, 3.3, 1.2, makeHit(g, m, mv, "fire", "skill", "E" + C.n, 0, { kb: 0.6 })); if (n) particles(g, p.pos, "fire", Math.random() < 0.5 ? 1 : 2); });
  if (glowOn) g.label(p.pos, "焔の律動！", "#ffb06a");
  C.n++; C.last = g.now; C.until = g.now + 4;
  if (m.cOn(4) && C.n < 3) g.later(2, () => { if (m.st2.chain && m.st2.chain.n === C.n) { g.fxAt("hit-spark", g.player.pos.clone().setY(g.player.pos.y + 1), "fire", 0.7); } });
  if (m.cOn(6)) { m.st2.c6n = 2; m.st2.c6T = g.now + 6; g.comboT = Math.max(g.comboT, 3); } else g.combo = 0;
  g.atkT = 0.35; g.atkFrameT = 0.35;
}
// ================= ヒサメ =================
function ghostMesh(g: Game, pos: THREE.Vector3) {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.85 })); grp.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 8), new THREE.MeshBasicMaterial({ color: 0xc8e4ff, transparent: true, opacity: 0.7 })); tail.rotation.x = Math.PI; tail.position.y = -0.35; grp.add(tail);
  for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), new THREE.MeshBasicMaterial({ color: 0x2a3a5a })); eye.position.set(s * 0.1, 0.05, 0.28); grp.add(eye); }
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), new THREE.MeshBasicMaterial({ color: 0x8ad8ff })); lamp.position.set(0.4, -0.1, 0); grp.add(lamp);
  grp.position.copy(pos); g.gfx.scene.add(grp); return grp;
}
const hisameExtra = () => extraOn("hisame");
function hisameHealHit(g: Game, m: Member) {
  const [pc, fl] = rowA(m, "skill", "命中時の回復量"); g.healTeamAbs((m.st.atk * pc + fl) * (1 + m.st.heal), true);
}
// ================= スバル =================
function phantomMesh(g: Game, pos: THREE.Vector3) {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.5, 10), new THREE.MeshBasicMaterial({ color: 0x6ab8ff, transparent: true, opacity: 0.45 })); body.position.y = 0.8; grp.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.5 })); head.position.y = 1.75; grp.add(head);
  grp.position.copy(pos); g.gfx.scene.add(grp); return grp;
}
function makePhantom(g: Game, m: Member, pos: THREE.Vector3, t: number, kind: "skill" | "dash", dmgK: number) {
  for (const P of S5.phantoms.filter((x) => x.kind === kind)) popPhantom(g, P);
  S5.phantoms.push({ m, pos: pos.clone(), t, tick: 1, mesh: phantomMesh(g, pos), kind, dmgK });
  g.fxAt("react-bloom", pos, "water", 0.9);
}
function popPhantom(g: Game, P: (typeof S5.phantoms)[number]) {
  const i = S5.phantoms.indexOf(P); if (i < 0) return; S5.phantoms.splice(i, 1); P.mesh.removeFromParent();
  g.fxAt("react-bloom", P.pos, "water", 1.3); const n = g.hitCircle(P.pos, 3.5, makeHit(g, P.m, tv(P.m, "skill", "はじけるダメージ") * P.dmgK, "water", "skill", "Ep" + P.kind, 0, { kb: 0.8 }));
  if (n && P.kind === "skill") particles(g, P.pos, "water", 3);
}
function bubbleMesh(g: Game) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: 0x8ad0ff, transparent: true, opacity: 0.3, depthWrite: false })); g.gfx.scene.add(m); return m; }
function popBubble(g: Game, e: Enemy) {
  const B = S5.bubbles.get(e.id); if (!B) return; S5.bubbles.delete(e.id); B.mesh.removeFromParent();
  const m = mem(g, "subaru") || g.members.find((x) => x.id === "subaru"); if (!m) return;
  g.fxAt("hit-spark", e.pos.clone().setY(e.pos.y + 1), "water", 1.6);
  g.later(0.05, () => { g.sendHit(e, makeHit(g, m, tv(m, "burst", "星泡がはじけるダメージ"), "water", "burst", "Qp", 0, { tag: "extra" })); S5.omen.set(e.id, g.now + 5); });
}
// ================= トウヤ =================
function markMesh(g: Game, pos: THREE.Vector3) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), new THREE.MeshBasicMaterial({ color: 0xc89aff })); m.position.copy(pos).setY(pos.y + 0.8); g.gfx.scene.add(m); return m; }
function clearMark(g: Game, startCd: boolean) {
  const M = S5.mark; if (!M) return; S5.mark = null; M.mesh.removeFromParent();
  if (startCd) { M.m.cdE = M.m.eCd(false); M.m.charges = 0; }
}
function touyaRecast(g: Game, m: Member) {
  const M = S5.mark!, p = g.player, from = p.pos.clone();
  if (m.cOn(1)) { g.fxAt("bolt", from, "volt", 0.8); g.hitCircle(from, 2.5, makeHit(g, m, 0.5, "volt", "skill", "c1a", 0)); }
  p.pos.copy(M.pos); if (M.air) { p.mode = "air"; p.vel.set(0, 0, 0); p.fallStartY = p.pos.y; } p.invuln = Math.max(p.invuln, 0.3);
  g.fxAt("bolt", M.pos, "volt", 0.9); g.fxAt("crescent", M.pos.clone().setY(M.pos.y + 0.5), "volt", 1.8);
  const n = g.hitCircle(M.pos, 3.2, makeHit(g, m, tv(m, "skill", "斬撃ダメージ"), "volt", "skill", "Es", 0, { kb: 0.6 }));
  if (n) particles(g, M.pos, "volt", 2 + (Math.random() < 0.5 ? 1 : 0));
  if (m.cOn(1)) g.hitCircle(M.pos, 2.5, makeHit(g, m, 0.5, "volt", "skill", "c1b", 0));
  if (m.pOn(0)) S5.voltInfT = g.now + 5;
  c6Stack(g, m, "skill"); clearMark(g, true);
}
function c6Stack(g: Game, m: Member, kind: string) { if (m.id === "touya" && m.cOn(6)) { m.st2.c6 ||= {}; m.st2.c6[kind] = g.now + 8; } }
// ================= スキル =================
function skill5(g: Game, m: Member, mode: "tap" | "hold" | "release"): boolean {
  const p = g.player;
  if (m.id === "homura") { if (mode === "release") return true; m.st2.chain = { n: 0, until: g.now + 4, last: -9 }; homuraSlash(g, m); return true; }
  if (m.id === "hisame") {
    if (mode === "release") return true;
    g.fxAt("sigil-burst", p.pos, "frost", 1); const n = g.hitCircle(p.pos, 3.2, makeHit(g, m, tv(m, "skill", "スキルダメージ"), "frost", "skill", "E", 0));
    if (n) { particles(g, p.pos, "frost", 2); if (m.cOn(1)) { let got = 0; for (const e of g.enemiesNear(p.pos, 3.2)) if ((S5.marks.get(e.id) || 0) > g.now) got += 2; if (got) m.energy = Math.min(m.maxEnergy, m.energy + got); } }
    if (S5.ghost) S5.ghost.mesh.removeFromParent();
    S5.ghost = { m, t: 15, healT: 2.5, tickT: 0.5, mesh: ghostMesh(g, p.pos.clone().setY(p.pos.y + 1.5)), ang: 0, cd: new Map() };
    return true;
  }
  if (m.id === "subaru") {
    if (mode === "release") return true;
    if (mode === "hold") { const b = fwd(g).multiplyScalar(-1); p.dash(b.x, b.z, 5, 0.25); }
    const pos = p.pos.clone().addScaledVector(fwd(g), mode === "hold" ? 0 : 1.5);
    g.later(mode === "hold" ? 0.25 : 0, () => makePhantom(g, m, mode === "hold" ? g.player.pos.clone().addScaledVector(fwd(g), 1.8) : pos, 5, "skill", 1));
    return true;
  }
  if (m.id === "touya") {
    if (mode === "release") return true;
    const hold = mode === "hold"; let pos: THREE.Vector3, air = false;
    const tgt = hold ? null : nearestEnemy(g, p.pos, 10);
    if (tgt) pos = tgt.pos.clone(); else { pos = p.pos.clone().addScaledVector(fwd(g), hold ? 10 : 7); const gy = g.player.groundAt(pos.x, pos.z); if (hold) { pos.y = Math.max(gy, p.pos.y) + 2.5; air = true; } else pos.y = gy > -50 ? gy : p.pos.y; }
    g.shootDir(m, p.pos.clone().setY(p.pos.y + 1.1), pos.clone().setY(pos.y + 0.5).sub(p.pos.clone().setY(p.pos.y + 1.1)).normalize(), 30, makeHit(g, m, 0, "volt", "skill", "Ew", 9), { r: 0.3, life: 0.01, fx: "arrow", fxEl: "volt", directional: true });
    g.later(0.25, () => { g.fxAt("hit-spark", pos, "volt", 1); g.hitCircle(pos, 1.8, makeHit(g, m, tv(m, "skill", "雷楔ダメージ"), "volt", "skill", "Ew", 0)); });
    if (S5.mark) clearMark(g, false);
    S5.mark = { m, pos, t: 6, air, mesh: markMesh(g, pos) }; m.cdE = 999; m.charges = 0; c6Stack(g, m, "skill");
    return true;
  }
  return false;
}
// クールタイム中でも使える追加の操作
{ const prev = KIT_HOOKS.freeE; KIT_HOOKS.freeE = (g: Game, m: Member, mode: string) => {
  if (m.id === "homura" && m.st2.chain && m.st2.chain.n < 3 && g.now < m.st2.chain.until && mode !== "release") { homuraSlash(g, m); return true; }
  if (m.id === "touya" && S5.mark && S5.mark.m === m && mode !== "release") { touyaRecast(g, m); return true; }
  return prev?.(g, m, mode) || false;
}; }
// ================= 奥義 =================
function burst5(g: Game, m: Member): boolean {
  const p = g.player;
  if (m.id === "homura") {
    g.fxAt("starfall", p.pos, "fire", 0.7); g.shake(0.3);
    g.later(0.15, () => g.hitCircle(p.pos, 4, makeHit(g, m, tv(m, "burst", "斬撃ダメージ"), "fire", "burst", "Q0", 0, { kb: 1.8 })));
    g.later(0.5, () => {
      faceToward(g, 12); const f = fwd(g), from = p.pos.clone().setY(p.pos.y + 1.2);
      g.shootDir(m, from, f, 13, makeHit(g, m, tv(m, "burst", "継続ダメージ"), "fire", "burst", "Qd", 0.4), { r: 1.6, scale: 2.4, life: 1, fx: "flame-wheel", pierce: true });
      for (let i = 1; i <= 4; i++) g.later(i * 0.2, () => g.fxAt("mote", from.clone().addScaledVector(f, 13 * i * 0.2), "fire", 1.2, false, { life: 0.6 }));
      g.later(1, () => { const c = from.clone().addScaledVector(f, 13).setY(p.pos.y); g.fxAt("starfall", c, "fire", 0.8); g.shake(0.25); g.hitCircle(c, 4, makeHit(g, m, tv(m, "burst", "爆発ダメージ"), "fire", "burst", "Qx", 0, { kb: 1.4 })); });
    });
    S5.infuse = { m, t: 8 + (m.pOn(1) ? 4 : 0) };
    return true;
  }
  if (m.id === "hisame") {
    g.fxAt("starfall", p.pos, "frost", 0.7); g.shake(0.2);
    g.later(0.2, () => {
      for (const e of g.enemiesNear(p.pos, 6)) { S5.marks.set(e.id, g.now + 15); g.fxAt("hit-spark", e.pos.clone().setY(e.pos.y + 1.4), "frost", 0.8); }
      g.hitCircle(p.pos, 6, makeHit(g, m, tv(m, "burst", "スキルダメージ"), "frost", "burst", "Q", 0));
      if (hisameExtra()) for (const e of g.enemiesNear(p.pos, 6)) { g.label(e.pos, "星伝導", "#9ae8ff"); g.sendHit(e, makeHit(g, m, tv(m, "burst", "星伝導ダメージ（追加天賦）"), "frost", "burst", "Qs", 99, { tag: "extra" })); }
    });
    if (m.cOn(6) && (m.st2.c6cd || -1e9) < Date.now()) { const dead = g.members.filter((x) => x.dead); if (dead.length) { m.st2.c6cd = Date.now() + 15 * 60 * 1000; for (const x of dead) { x.dead = false; x.hp = x.st.hp * 0.5; } bus.emit("toast", "雪解けの約束：仲間がよみがえった！"); bus.emit("party"); } }
    return true;
  }
  if (m.id === "subaru") {
    g.fxAt("rain-ring", p.pos, null, 2.2, false, { life: 1.2 }); g.fxAt("sigil-burst", p.pos, "water", 1.6); g.shake(0.2);
    g.later(0.3, () => { for (const e of g.enemiesNear(p.pos, 8)) { if (!e.alive) continue; setAura(e, "water", 8); const old = S5.bubbles.get(e.id); old?.mesh.removeFromParent(); S5.bubbles.set(e.id, { t: 8, mesh: bubbleMesh(g), ext: 0 }); } });
    if (m.cOn(2)) m.st2.c2Force = g.now + 5;
    return true;
  }
  if (m.id === "touya") {
    g.fxAt("bolt", p.pos, "volt", 1.3); g.shake(0.25);
    g.hitCircle(p.pos, 4.5, makeHit(g, m, tv(m, "burst", "スキルダメージ"), "volt", "burst", "Q0", 0));
    S5.slash = { m, t: 0, n: 0, tick: 0.25 }; p.hidden = true; p.invuln = Math.max(p.invuln, 2);
    if (m.pOn(1)) m.st2.p2T = g.now + 8;
    c6Stack(g, m, "burst");
    return true;
  }
  return false;
}
// ================= 毎フレーム =================
function update5(g: Game, dt: number) {
  const p = g.player;
  // ホムラ
  for (const x of g.members) if (x.id === "homura" && x.st2.chain && (g.now > x.st2.chain.until || x.st2.chain.n >= 3 || g.cur !== x)) x.st2.chain = null;
  if (S5.infuse) { S5.infuse.t -= dt; if (S5.infuse.t <= 0 || g.cur !== S5.infuse.m) S5.infuse = null; }
  // ヒサメの守霊
  const Gh = S5.ghost;
  if (Gh) {
    const m = Gh.m; Gh.t -= dt; Gh.healT -= dt; Gh.tickT -= dt; Gh.ang += dt * 2;
    const q = V(p.pos.x + Math.sin(Gh.ang) * 1.6, p.pos.y + 1.4 + Math.sin(g.now * 3) * 0.15, p.pos.z + Math.cos(Gh.ang) * 1.6); Gh.mesh.position.copy(q); Gh.mesh.rotation.y = g.camYaw;
    if (Gh.tickT <= 0) { Gh.tickT = 0.5; for (const e of g.enemiesNear(q.clone().setY(p.pos.y), 1.6)) { if ((Gh.cd.get(e.id) || 0) > g.now) continue; Gh.cd.set(e.id, g.now + 1); g.sendHit(e, makeHit(g, m, tv(m, "skill", "ユキボウのダメージ"), "frost", "skill", "Eg", 2.5, { tag: "extra" })); } }
    if (Gh.healT <= 0) { Gh.healT = 2.5; const [pc, fl] = rowA(m, "skill", "継続回復量"); g.healCurAbs((m.st.atk * pc + fl) * (1 + m.st.heal) * 0.3); }
    if (Gh.t <= 0) { Gh.mesh.removeFromParent(); S5.ghost = null; }
  }
  // スバルの幻
  for (let i = S5.phantoms.length - 1; i >= 0; i--) {
    const P = S5.phantoms[i]; P.t -= dt; P.tick -= dt; P.mesh.rotation.y += dt;
    if (P.kind === "skill" && P.tick <= 0) { P.tick = 1; g.hitCircle(P.pos, 3, makeHit(g, P.m, tv(P.m, "skill", "継続ダメージ"), "water", "skill", "Ec", 2.5)); }
    if (P.t <= 0) popPhantom(g, P);
  }
  // 激流（ダッシュのかわり）
  const St = S5.stream;
  if (St) {
    St.t += dt; WF.walkWater = true; p.hidden = true;
    if (Math.random() < dt * 12) g.fxAt("mote", p.pos.clone().add(V((Math.random() - 0.5) * 0.8, 0.3, (Math.random() - 0.5) * 0.8)), "water", 1, false, { life: 0.5 });
    if (!St.made && St.t >= 2 && St.m.pOn(1) && nearestEnemy(g, p.pos, 8)) { St.made = true; makePhantom(g, St.m, p.pos, 2, "dash", 0.5); }
    const holding = g.input.sprintHold || g.sprintLatch || p.mode === "dash";
    if ((!holding && St.t > 0.3) || p.stamina <= 0 || g.cur !== St.m || p.mode === "air" || p.mode === "climb") endStream(g);
  }
  // 星泡
  for (const [id, B] of S5.bubbles) {
    const e = g.enemies.get(id); if (!e || !e.alive) { B.mesh.removeFromParent(); S5.bubbles.delete(id); continue; }
    B.t -= dt; B.mesh.position.copy(e.pos).setY(e.pos.y + 0.9 * e.def.scale); B.mesh.scale.setScalar(1.1 * e.def.scale);
    if (B.t <= 0) popBubble(g, e);
  }
  for (const [id, t] of S5.omen) if (t < g.now) S5.omen.delete(id);
  // スバル覚醒6
  for (const x of g.members) if (x.id === "subaru" && x.cOn(6)) { const near = S5.stream || [...g.enemies.values()].some((e) => e.alive && isBubbled(e) && e.pos.distanceToSquared(p.pos) < 100); if (near) { x.st2.c6v = Math.min(1.8, (x.st2.c6v || 0) + 0.6 * dt); x.st2.c6T = g.now + 8; } if ((x.st2.c6T || 0) < g.now) x.st2.c6v = 0; }
  // トウヤの印
  const M = S5.mark; if (M) { M.t -= dt; M.mesh.rotation.y += dt * 4; if (M.t <= 0 || g.cur !== M.m) clearMark(g, true); }
  const Sl = S5.slash;
  if (Sl) {
    Sl.t += dt; Sl.tick -= dt; const m = Sl.m;
    if (Sl.tick <= 0 && Sl.n < 8) { Sl.tick = 0.12; Sl.n++; const ens = g.enemiesNear(p.pos, 6); const e = ens[Math.floor(Math.random() * ens.length)]; if (e) { g.fxAt("crescent", e.pos.clone().setY(e.pos.y + 0.8), "volt", 1.1, Math.random() < 0.5); g.sendHit(e, makeHit(g, m, tv(m, "burst", "連続斬りダメージ（8回）"), "volt", "burst", "Qn", 0.5)); } }
    if (Sl.n >= 8 && Sl.t > 1.2) { S5.slash = null; p.hidden = false; g.fxAt("bolt", p.pos, "volt", 1.2); g.shake(0.3); g.hitCircle(p.pos, 4.5, makeHit(g, m, tv(m, "burst", "最後の一撃ダメージ"), "volt", "burst", "Qf", 0, { kb: 1.2 })); }
    g.atkT = Math.max(g.atkT, 0.1);
  }
}
function endStream(g: Game) {
  const St = S5.stream; if (!St) return; S5.stream = null; WF.walkWater = false; g.player.hidden = false;
  g.fxAt("react-bloom", g.player.pos, "water", 1);
  if (g.role !== "guest") for (const e of g.enemiesNear(g.player.pos, 4)) setAura(e, "water", 6);
}
// ダッシュを激流にする（スバル）
KIT_HOOKS.dodge = (g: Game) => {
  const m = g.cur; if (m.id !== "subaru" || !m.pOn(0)) return false;
  const p = g.player; if (p.mode !== "ground" && p.mode !== "swim") return false;
  if (!p.spendStam(10)) return true;
  if (p.mode === "swim") { p.mode = "ground"; p.pos.y = 0.05; }
  S5.stream = { m, t: 0, made: false }; WF.walkWater = true; return true;
};
// ================= 計算 =================
export function atkBonus5(g: Game, m: Member) {
  let v = 0;
  if (m.id === "homura" && m.cOn(2) && (m.st2.c2T || 0) > g.now) v += m.st.baseAtk * 0.1 * (m.st2.c2n || 0);
  if (m.id === "hisame" && m.cOn(2) && extraOn("hisame")) v += m.st.baseAtk * 0.5;
  if (m.id === "touya" && m.cOn(4) && (m.st2.c4T || 0) > g.now) v += m.st.baseAtk * 0.25;
  return v;
}
export function dmgBonus5(g: Game, m: Member, el: string, cat: string) {
  let v = 0;
  if (m.id === "homura" && S5.infuse && el === "fire" && m.pOn(1)) v += 0.2;
  if (m.id === "homura" && cat === "na" && (m.st2.c6n || 0) > 0 && (m.st2.c6T || 0) > g.now) v += 0.3;
  if (m.id === "subaru" && el === "water" && m.pOn(2)) v += 0.2 * m.st.er;
  if (m.id === "subaru" && cat === "ca") v += m.st2.c6v || 0;
  if (m.id === "touya" && el === "volt" && m.cOn(6) && m.st2.c6) v += 0.06 * Object.values(m.st2.c6 as Record<string, number>).filter((t) => t > g.now).length;
  return v;
}
export function atkSpd5(g: Game, m: Member) { let v = 0; if (m.id === "homura" && m.cOn(2) && (m.st2.c2T || 0) > g.now) v += 0.05 * (m.st2.c2n || 0); if (m.id === "homura" && (m.st2.c6n || 0) > 0 && (m.st2.c6T || 0) > g.now) v += 0.3; return v; }
export function crAdd5(g: Game, m: Member) { return m.id === "touya" && (m.st2.p2T || 0) > g.now ? 0.15 : 0; }
export function erBonus5(m: Member) { const g = G_(); return m.id === "touya" && g && (m.st2.p2T || 0) > g.now ? 0.15 : 0; }
export function rbBonus5(g: Game, m: Member) {
  let v = 0;
  if (S5.ghost && hisameExtra()) v += 0.5;
  if (S5.c1T > g.now) v += extraOn(m.id) ? 0.24 : 0.15;
  if (m.id !== "subaru" && S5.readStacks > 0 && S5.readT > g.now) v += 0.05 * S5.readStacks;
  return v;
}
export function healRecv5(g: Game) { return S5.healRecvT > g.now ? 0.2 : 0; }
// 敵ごとのダメージアップ
export function enemyBonus5(g: Game, e: Enemy, h: Hit) {
  let v = 0;
  if (h.src === "homura" && e.hp > e.maxHp * 0.5) { const m = mem(g, "homura"); if (m?.cOn(1)) v += 0.15; }
  if (h.src === "hisame" && (h.cat === "na" || h.cat === "ca") && (e.aura?.el === "frost" || e.frozen > 0)) { const m = mem(g, "hisame"); if (m?.cOn(2)) v += 0.15; }
  if (h.src === "subaru" && h.cat === "ca" && isBubbled(e)) { const m = mem(g, "subaru"); if (m?.cOn(6)) v += m.st2.c6v || 0; }
  return v;
}
export function enemyTakenMul5(e: Enemy) { return (S5.omen.get(e.id) || 0) > G_().now ? 1.6 : 1; }
export function enemyAtkMul5(e: Enemy) { const g = G_(); const m = g && mem(g, "hisame"); return m && m.cOn(4) && (S5.marks.get(e.id) || 0) > g.now ? 0.8 : 1; }
export function critAdd5(g: Game, e: Enemy, h: Hit) { const m = mem(g, "subaru"); if (m && m.cOn(4) && isBubbled(e)) { if (extraOn(h.src)) (h as any).cdAdd = 0.15; return 0.15; } return 0; }
// 当たったとき
export function onHit5(g: Game, e: Enemy, h: Hit) {
  const m = g.members.find((x) => x.id === h.src); if (!m || h.tag === "extra") return;
  const naca = h.cat === "na" || h.cat === "ca";
  // 星泡は攻撃を受けるとはじける
  if (S5.bubbles.has(e.id)) { const sb = g.members.find((x) => x.id === "subaru"); if (sb?.cOn(1)) S5.c1T = g.now + 8; popBubble(g, e); }
  if ((S5.omen.get(e.id) || 0) > g.now) { const sb = g.members.find((x) => x.id === "subaru"); if (sb?.cOn(1)) S5.c1T = g.now + 8; }
  // ヒサメ
  const Gh = S5.ghost;
  if (Gh && m === g.cur && (Gh.m.st2.addCdT || 0) < g.now) { Gh.m.st2.addCdT = g.now + 2.2; g.later(0.1, () => { if (e.alive) g.sendHit(e, makeHit(g, Gh.m, tv(Gh.m, "skill", "ユキボウの追加攻撃ダメージ"), "frost", "skill", "Ea", 2.5, { tag: "extra" })); }); }
  if (m.id === "hisame" && naca && Gh) hisameHealHit(g, m);
  if (m.id === "hisame" && naca && m.pOn(1) && (m.st2.p2T || 0) < g.now && Math.random() < (hisameExtra() ? 1 : 0.5)) { m.st2.p2T = g.now + (hisameExtra() ? 15 : 30); S5.marks.set(e.id, Math.max(S5.marks.get(e.id) || 0, g.now + 6)); g.label(e.pos, "還魂の札", "#9ae8ff"); }
  if ((S5.marks.get(e.id) || 0) > g.now && S5.healCdT < g.now) { const hs = g.members.find((x) => x.id === "hisame"); if (hs) { S5.healCdT = g.now + 0.5; const [pc, fl] = rowA(hs, "burst", "回復量"); g.healCurAbs((hs.st.atk * pc + fl) * (1 + hs.st.heal) * 0.25); if (hs.cOn(4)) { const low = g.members.filter((x) => !x.dead).sort((a, b) => a.hp / a.st.hp - b.hp / b.st.hp)[0]; if (low) low.hp = Math.min(low.st.hp, low.hp + hs.st.atk * 1.8 * 0.25); } } }
  if (m.id === "hisame" && hisameExtra() && m.cOn(1) && (h.cat === "skill") && (m.st2.c1x || 0) < g.now) { m.st2.c1x = g.now + 6; m.energy = Math.min(m.maxEnergy, m.energy + 6); }
  // スバル
  if (m.id === "subaru" && naca) {
    if (extraOn("subaru") && g.members.filter((x) => extraOn(x.id)).length >= 2) { if (S5.readT < g.now) S5.readStacks = 0; if ((m.st2.readCd || 0) < g.now) { m.st2.readCd = g.now + 0.1; S5.readStacks = Math.min(3, S5.readStacks + 1); S5.readT = g.now + 8; } if (S5.extCdT < g.now) { S5.extCdT = g.now + 0.5; for (const [, B] of S5.bubbles) if (B.ext < 8) { B.ext += 2; B.t += 2; } } }
    if (h.cat === "ca") { if (m.cOn(2)) for (const x of g.members) { x.st2.emAdd = Math.max(x.st2.emAdd && x.st2.emT > g.now ? x.st2.emAdd : 0, 80); x.st2.emT = g.now + 12; } m.st2.c6v = 0; }
  }
  // トウヤ
  if (m.id === "touya" && naca && m.cOn(2) && (e.aura?.el === "volt") && (m.st2.c2T || 0) < g.now && Math.random() < 0.5) { m.st2.c2T = g.now + 5; particles(g, e.pos, "volt", 1); }
  if (m.id === "touya" && naca) c6Stack(g, m, h.cat);
  // ホムラ覚醒6
  if (m.id === "homura" && h.cat === "na" && (m.st2.c6n || 0) > 0) m.st2.c6n--;
}
// スバルの通常攻撃（自動重撃）
{ const prev = KIT_HOOKS.naHit; KIT_HOOKS.naHit = (g: Game, m: Member) => { prev?.(g, m); if (m.id !== "subaru" || !m.cOn(2)) return; const force = (m.st2.c2Force || 0) > g.now; if (force || ((m.st2.c2cd || 0) < g.now && Math.random() < 0.2)) { m.st2.c2Force = 0; m.st2.c2cd = g.now + 5; g.later(0.15, () => chargedAttack(g, m)); } }; }
// ホムラ覚醒2：ダメージを受けると
export function onHurt5(g: Game, m: Member) { if (m.id === "homura" && m.cOn(2) && (m.st2.c2cd || 0) < g.now) { m.st2.c2cd = g.now + 1.5; m.st2.c2n = Math.min(3, ((m.st2.c2T || 0) > g.now ? m.st2.c2n || 0 : 0) + 1); m.st2.c2T = g.now + 10; } }
// 反応
bus.on("reaction", (name: string, pid: number, e?: Enemy, h?: Hit) => {
  const g = G_(); if (!g || pid !== g.pid) return;
  if (S5.ghost && S5.ghost.m.pOn(0)) S5.healRecvT = g.now + 8;
  if (name === "湯煙" && h && h.src !== "subaru") S5.readStacks = 0;
  if (h && h.src === "touya" && ["爆轟", "帯電", "凍電", "活性", "閃迅", "雷の実"].includes(name)) { const t = mem(g, "touya"); if (t?.cOn(4)) t.st2.c4T = g.now + 10; }
  void e;
});
// トウヤの重撃（印があるとき）
{ const prev = KIT_HOOKS.chargedStart; KIT_HOOKS.chargedStart = (g: Game, m: Member) => {
  if (m.id === "touya") { c6Stack(g, m, "ca"); if (S5.mark && S5.mark.m === m) { const M = S5.mark, [a, b] = rowA(m, "skill", "連続の雷斬りダメージ"); [a, b].forEach((mv, i) => g.later(0.15 + i * 0.2, () => { g.fxAt("bolt", M.pos, "volt", 0.9); g.hitCircle(M.pos, 3, makeHit(g, m, mv, "volt", "skill", "Ec" + i, 0)); })); clearMark(g, true); return true; } }
  return prev?.(g, m);
}; }
// 元素付与
{ const prev = KIT_HOOKS.naEl; KIT_HOOKS.naEl = (g: Game, m: Member) => { if (S5.infuse && S5.infuse.m === m) return "fire"; if (m.id === "touya" && S5.voltInfT > g.now) return "volt"; return prev?.(g, m); }; }
KIT_HOOKS.spinMax = (m: Member) => (m.id === "homura" && m.pOn(0) ? 8 : 5);
{ const prev = KIT_HOOKS.caStam; KIT_HOOKS.caStam = (m: Member) => (prev ? prev(m) : 1) * (m.id === "homura" && m.pOn(0) ? 0.5 : 1); }
{ const prev = KIT_HOOKS.cd3; KIT_HOOKS.cd3 = (m: Member, hold: boolean) => (prev ? prev(m, hold) : 1) * (m.id === "hisame" && extraOn("hisame") ? 0.8 : 1); }
// 挑発（スバルの幻）
KIT_HOOKS.taunt = (pos: THREE.Vector3, r: number) => { for (const P of S5.phantoms) if (P.kind === "skill" && P.pos.distanceToSquared(pos) < r * r) return { pos: P.pos }; return null; };
KIT_HOOKS.enemyFrozen = (e: Enemy) => { const B = S5.bubbles.get(e.id); return !!B && B.t > 0 && !e.boss && e.body !== "golem"; };
export function reset5(g: Game) {
  if (S5.ghost) S5.ghost.mesh.removeFromParent(); S5.ghost = null; S5.marks.clear(); for (const P of S5.phantoms) P.mesh.removeFromParent(); S5.phantoms = [];
  if (S5.stream) endStream(g); for (const [, B] of S5.bubbles) B.mesh.removeFromParent(); S5.bubbles.clear(); S5.omen.clear();
  if (S5.mark) S5.mark.mesh.removeFromParent(); S5.mark = null; S5.slash = null; S5.infuse = null; g.player.hidden = false;
}
export const isLocked5 = () => !!S5.slash;
const chain = (k: string, f: (...a: any[]) => any) => { const prev = KIT_HOOKS[k]; KIT_HOOKS[k] = (...a: any[]) => f(...a) || prev?.(...a); };
chain("skill2", skill5); chain("burst2", burst5);
{ const prev = KIT_HOOKS.update2; KIT_HOOKS.update2 = (g: Game, dt: number) => { prev?.(g, dt); update5(g, dt); }; }
{ const prev = KIT_HOOKS.reset; KIT_HOOKS.reset = (g: Game) => { prev?.(g); reset5(g); }; }
CAT_FX.subaru = { fx: "orb", s: 0.9, el: "water" };
