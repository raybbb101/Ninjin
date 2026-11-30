// v0.6 新キャラ4人（ミオ・ルガ・ヨウタ・キョウカ）と、両手剣・長柄武器の動き
import * as THREE from "three";
import type { Game } from "./game";
import type { Member } from "./member";
import type { Enemy } from "./enemy";
import { makeHit, nearestEnemy, faceToward, setAura, type Hit } from "./combat";
import { rowVal } from "./kitdeps";
import { K, KIT_HOOKS, CAT_FX, tv, particles, groundRing, NOTE_O, inf, rng } from "./kits";
import { extraOn } from "./state";
import { bus } from "../core/events";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const fwd = (g: Game) => V(Math.sin(g.player.face), 0, Math.cos(g.player.face));
const right = (g: Game) => V(Math.cos(g.camYaw), 0, -Math.sin(g.camYaw));
// HP%+固定値の行
function tvHF(m: Member, part: "skill" | "burst", label: string): [number, number] {
  const r = m.def[part].rows.find((x) => x.label === label); if (!r) return [0, 0];
  const v = rowVal(r, m.tal[part === "skill" ? 1 : 2]); return Array.isArray(v) ? [v[0], v[1]] : [v, 0];
}
function tvA(m: Member, part: "skill" | "burst", label: string): number[] {
  const r = m.def[part].rows.find((x) => x.label === label); if (!r) return [0];
  const v = rowVal(r, m.tal[part === "skill" ? 1 : 2]); return Array.isArray(v) ? v : [v];
}
const memberOf = (g: Game, id: string) => g.members.find((x) => x.id === id && !x.dead) || null;
const S2 = {
  ring: null as null | { m: Member; t: number; ext: number; tick: number; healT: number; noteT: number; fx: any; touch: Map<number, number> },
  spin: null as null | { m: Member; t: number; tick: number },
  guard: null as null | { m: Member; t: number; hits: number; lastHit: number },
  ovens: [] as { m: Member; pos: THREE.Vector3; t: number; tick: number; face: number; mesh: THREE.Object3D }[],
  foods: [] as { pos: THREE.Vector3; kind: number; t: number; mesh: THREE.Object3D }[],
  wheel: null as null | { m: Member; t: number; ang: number; fx: any; cd: Map<number, number> },
  storm: null as null | { m: Member; t: number; cdT: number; fx: any },
  wolf: null as null | { m: Member; fx: any },
  c1T: 0,
};
export { S2 };
// ---------- 自分の元素（キャラクターについた元素） ----------
function selfAura(g: Game, el: any, t: number) { g.selfAura = { el, t: Math.max(t, g.selfAura?.el === el ? g.selfAura.t : 0) }; }
// ---------- 通常攻撃（両手剣・長柄武器） ----------
export function meleeNA(g: Game, m: Member, step: number, mv: number) {
  const p = g.player, w = m.def.weapon, ie = inf(g, m), rr = rng(g, m);
  faceToward(g, w === "polearm" ? 7 : 6);
  const f = fwd(g);
  let n = 0;
  if (w === "polearm") {
    const a = p.pos.clone().setY(p.pos.y + 0.8), b = a.clone().addScaledVector(f, 3.3);
    g.fxAt("crescent", p.pos.clone().addScaledVector(f, 1.6).setY(p.pos.y + 0.5), ie, 0.85, f.dot(right(g)) < 0);
    n = g.hitCapsule(a, b.clone().sub(a).multiplyScalar(rr).add(a), 0.9 * rr, makeHit(g, m, mv, ie, "na", "na", 2.5, { kb: 0.25 }));
    if (step === 4) n += g.hitArc(p.pos, p.face, 2.6, 1.3, makeHit(g, m, mv * 0.3, ie, "na", "na4", 2.5, { kb: 0.4 }));
  } else {
    g.fxAt("crescent", p.pos.clone().addScaledVector(f, 1.3 * rr).setY(p.pos.y + 0.3), ie, 1.35 * rr, step % 2 === 1);
    n = g.hitArc(p.pos, p.face, 2.9 * rr, 1.25, makeHit(g, m, mv, ie, "na", "na", 2.5, { kb: 0.45, blunt: true, strong: step === naN(m) - 1 } as any));
    if (n) g.shake(0.06);
  }
  KIT_HOOKS.afterNA(g, m, step, n, mv);
}
const naN = (m: Member) => m.def.na.rows.filter((r) => /^\d段ダメージ$/.test(r.label)).length;
// 通常攻撃が当たったあと（全員）
function afterNA(g: Game, m: Member, step: number, n: number, mv: number) {
  const p = g.player, tgt = nearestEnemy(g, p.pos, 5);
  if (m.id === "ruga") {
    if (S2.wolf && n && tgt) { const ex = tv(m, "burst", "雷狼の追加ダメージ（通常攻撃ダメージの）"), star = extraOn("ruga") ? 0.7 : 0; g.later(0.08, () => { if (!tgt.alive) return; g.fxAt("claw", tgt.pos.clone().setY(tgt.pos.y + 0.9), "volt", 0.7, Math.random() < 0.5); g.sendHit(tgt, makeHit(g, m, mv * ex + star, "volt", "burst", "wolf", 2.5)); }); }
    if (m.cOn(6) && (m.st2.c6T || 0) < g.now && n && tgt) { m.st2.c6T = g.now + 10; g.fxAt("bolt", tgt.pos, "volt", 0.8); g.sendHit(tgt, makeHit(g, m, 1, "volt", "na", "c6", 0)); if (!S2.wolf) addMark(g, m); }
  }
  if (m.id === "youta" && m.cOn(2) && step === 4 && n && tgt) { const c = tgt.pos.clone(); g.later(2, () => { g.fxAt("react-bloom", c, "fire", 1); g.hitCircle(c, 2.5, makeHit(g, m, 0.75, "fire", "na", "c2", 0)); }); }
  if (m.id === "kyouka" && m.cOn(4) && (m.st2.c4T || 0) > g.now && n && tgt) g.sendHit(tgt, makeHit(g, m, 0.2, "volt", "na", "c4", 2.5));
}
export { afterNA };
// ---------- 重撃 ----------
export function chargedStart(g: Game, m: Member): boolean {
  const p = g.player, w = m.def.weapon;
  if (w === "claymore") { S2.spin = { m, t: 0, tick: 0 }; return true; }
  if (w === "polearm") {
    faceToward(g, 8); const f = fwd(g);
    p.dash(f.x, f.z, 4.5, 0.2);
    g.later(0.12, () => { const a = p.pos.clone().setY(p.pos.y + 0.8); const ie = inf(g, m); g.fxAt("crescent", a.clone().addScaledVector(f, 1.2), ie, 1.1, f.dot(right(g)) < 0); g.hitCapsule(a.clone().addScaledVector(f, -1), a.clone().addScaledVector(f, 2.6), 1.1, makeHit(g, m, tv(m, "na", "重撃ダメージ"), ie, "ca", "ca", 0.5, { kb: 0.8 })); });
    return true;
  }
  return false;
}
function spinEnd(g: Game) {
  const s = S2.spin; if (!s) return; S2.spin = null; const m = s.m, p = g.player;
  const ie = inf(g, m), rr = rng(g, m); g.fxAt("crescent", p.pos.clone().addScaledVector(fwd(g), 1.3).setY(p.pos.y + 0.4), ie, 1.7 * rr); g.shake(0.18);
  g.hitCircle(p.pos, 3.3 * rr, makeHit(g, m, tv(m, "na", "重撃の最後のダメージ"), ie, "ca", "caF", 0, { kb: 1.4, strong: true, blunt: true } as any));
  g.atkT = 0.45; g.atkFrameT = 0.45;
}
// ---------- スキル ----------
export function skill2(g: Game, m: Member, mode: "tap" | "hold" | "release"): boolean {
  const p = g.player;
  if (m.id === "mio") {
    if (mode === "release") return true;
    S2.ring?.fx?.kill();
    S2.ring = { m, t: 15, ext: 0, tick: 0.3, healT: 5, noteT: 0, fx: g.fx.spawn("rain-ring", p.pos, { el: null, scale: 1.1, loop: true, life: 99, follow: p.bb.root }), touch: new Map() };
    for (let i = 0; i < 4; i++) g.later(i * 0.08, () => g.fxAt("note", p.pos.clone().add(V((Math.random() - 0.5) * 3, 1.2 + Math.random(), (Math.random() - 0.5) * 3)), null, 1, Math.random() < 0.5, NOTE_O()));
    const n = g.hitCircle(p.pos, 3.2, makeHit(g, m, tv(m, "skill", "水滴ダメージ"), "water", "skill", "E", 0));
    if (n) particles(g, p.pos, "water", 2);
    selfAura(g, "water", 2);
    return true;
  }
  if (m.id === "ruga") {
    if (mode === "release") return true;
    if (mode === "tap") {
      faceToward(g, 5); const f = fwd(g), c = p.pos.clone().addScaledVector(f, 1.6);
      g.fxAt("claw", c.clone().setY(c.y + 0.9), "volt", 1.1, f.dot(right(g)) < 0);
      let hit = 0;
      for (const e of g.enemiesNear(p.pos, 3.6)) { const d = e.pos.clone().sub(p.pos).setY(0), l = d.length() || 1; if (d.dot(f) / l < 0.3 && l > 1) continue; g.sendHit(e, makeHit(g, m, tv(m, "skill", "1回押しダメージ"), "volt", "skill", "Et", 0, { kb: 0.6 })); hit++; if (m.cOn(4) && g.role !== "guest") { e.defDown = 0.15; e.defT = 7; } }
      if (hit) { addMark(g, m); particles(g, c, "volt", Math.random() < 0.5 ? 3 : 4); }
    } else {
      g.fxAt("bolt", p.pos, "volt", 1.1); g.fxAt("wind-burst", p.pos.clone().setY(p.pos.y + 0.4), "volt", 1.4); g.shake(0.22);
      const n = g.hitCircle(p.pos, 5, makeHit(g, m, tv(m, "skill", "長押しダメージ"), "volt", "skill", "Eh", 0, { kb: 1.4, strong: true } as any));
      const marks = m.st2.marks || 0; if (marks) { m.energy = Math.min(m.maxEnergy, m.energy + 5 * marks); g.label(p.pos, `雷の印 ×${marks} → エネルギー+${5 * marks}`, "#c8a0ff"); }
      m.st2.marks = 0;
      if (n) particles(g, p.pos, "volt", 4 + (Math.random() < 0.5 ? 1 : 0));
    }
    return true;
  }
  if (m.id === "youta") {
    if (mode === "release") return true;
    for (const o of S2.ovens.filter((x) => x.m === m)) removeOven(g, o);
    const f = fwd(g), pos = p.pos.clone().addScaledVector(f, 1.8); pos.y = Math.max(g.player.groundAt(pos.x, pos.z), pos.y - 2); if (pos.y < -50) pos.y = p.pos.y;
    S2.ovens.push({ m, pos, t: 7, tick: 0.8, face: p.face, mesh: ovenMesh(g, pos) }); g.fxAt("poof", pos, "smoke", 0.6);
    return true;
  }
  if (m.id === "kyouka") {
    if (mode === "release") return true;
    if (mode === "tap") {
      faceToward(g, 6); const f = fwd(g);
      g.fxAt("crescent", p.pos.clone().addScaledVector(f, 1.3).setY(p.pos.y + 0.4), "volt", 1.6, f.dot(right(g)) < 0);
      const n = g.hitArc(p.pos, p.face, 3.2, 1.3, makeHit(g, m, tv(m, "skill", "1回押し・反撃の基本ダメージ"), "volt", "skill", "Et", 0, { kb: 1 }));
      if (n) particles(g, p.pos.clone().addScaledVector(f, 2), "volt", 2 + (Math.random() < 0.5 ? 1 : 0));
      return true;
    }
    const [pc, fl] = tvHF(m, "skill", "シールド吸収量");
    g.addShieldAbs((m.st.hp * pc + fl) * (1 + 0), 2.6); g.shieldEl = "volt"; selfAura(g, "volt", 3);
    S2.guard = { m, t: 0, hits: 0, lastHit: -9 }; m.st2.poiseT = g.now + 2.6;
    g.fxAt("storm-shield", p.pos, "volt", 0.9, false, { follow: p.bb.root, loop: true, life: 2.5 });
    return true;
  }
  return false;
}
function counter(g: Game) {
  const G = S2.guard; if (!G) return; S2.guard = null; const m = G.m, p = g.player;
  let hits = G.hits; const atMoment = g.now - G.lastHit < 0.5;
  if (m.pOn(0) && atMoment) hits = 2;
  hits = Math.min(2, hits);
  const mv = tv(m, "skill", "1回押し・反撃の基本ダメージ") + hits * tv(m, "skill", "受けた攻撃1回ごとの追加ダメージ");
  g.fxAt("bolt", p.pos.clone().addScaledVector(fwd(g), 1.5), "volt", 1); g.fxAt("crescent", p.pos.clone().setY(p.pos.y + 0.4), "volt", 1.9); g.shake(0.25);
  const n = g.hitCircle(p.pos, 3.8, makeHit(g, m, mv, "volt", "skill", "Ec", 0, { kb: 1.6, strong: true } as any));
  if (hits) g.label(p.pos, hits >= 2 ? "最大反撃！" : "反撃！", "#ffd84a", true);
  if (hits >= 2 && m.pOn(1)) { m.st2.momentT = g.now + 10; }
  if (n) particles(g, p.pos, "volt", 2 + hits);
  if (g.shieldT > 0.6) g.shieldT = 0.6;
  g.atkT = 0.4; g.atkFrameT = 0.4;
}
function addMark(g: Game, m: Member) {
  const before = m.st2.marks || 0;
  if (before >= 3 && S2.wolf && starCount(g) >= 2 && (m.st2.resoT || 0) < g.now) { m.st2.resoT = g.now + 1; g.fxAt("bolt", g.player.pos, "volt", 1.2); g.hitCircle(g.player.pos, 4.5, makeHit(g, m, 1.5, "volt", "burst", "reso", 0)); m.energy = Math.min(m.maxEnergy, m.energy + 7); g.label(g.player.pos, "星紋の共鳴", "#c8a0ff", true); }
  m.st2.marks = Math.min(3, before + 1); m.st2.marksT = g.now + 18; if (before < 3) g.label(g.player.pos, `雷の印 ×${m.st2.marks}`, "#c8a0ff");
}
const starCount = (g: Game) => g.members.filter((x) => x.def.extra && !x.def.extra.locked && extraOn(x.id)).length;
function ovenMesh(g: Game, pos: THREE.Vector3) {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.8), new THREE.MeshLambertMaterial({ color: 0xb8643a })); body.position.y = 0.7; grp.add(body);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xc8744a })); dome.position.y = 1.07; grp.add(dome);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.05), new THREE.MeshBasicMaterial({ color: 0xffa03a })); mouth.position.set(0, 0.65, 0.41); mouth.name = "mouth"; grp.add(mouth);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 6), new THREE.MeshLambertMaterial({ color: 0x5a4a44 })); chim.position.set(0.25, 1.35, -0.15); grp.add(chim);
  for (const x of [-0.28, 0.28]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.35, 0.18), new THREE.MeshLambertMaterial({ color: 0x5a4a44 })); leg.position.set(x, 0.17, 0); leg.name = "leg"; grp.add(leg); }
  grp.position.copy(pos); g.gfx.scene.add(grp); return grp;
}
function removeOven(g: Game, o: (typeof S2.ovens)[number]) {
  const i = S2.ovens.indexOf(o); if (i < 0) return; S2.ovens.splice(i, 1); o.mesh.removeFromParent(); g.fxAt("poof", o.pos, "smoke", 0.7);
  if (o.m.pOn(1)) dropFood(g, o.pos.clone());
}
const FOODS = [{ n: "食材A", v: 0.05, t: 5, c: 0xffe08a }, { n: "食材B", v: 0.1, t: 10, c: 0xff9a6a }, { n: "料理", v: 0.15, t: 15, c: 0xffd84a }];
function dropFood(g: Game, pos: THREE.Vector3) {
  const r = Math.random(), kind = r < 0.5 ? 0 : r < 0.85 ? 1 : 2, F = FOODS[kind];
  const grp = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10), new THREE.MeshLambertMaterial({ color: 0xffffff })); grp.add(plate);
  const food = new THREE.Mesh(kind === 2 ? new THREE.SphereGeometry(0.22, 8, 6) : new THREE.BoxGeometry(0.25, 0.18, 0.25), new THREE.MeshLambertMaterial({ color: F.c, emissive: F.c, emissiveIntensity: 0.3 })); food.position.y = 0.15; grp.add(food);
  grp.position.copy(pos).setY(pos.y + 0.5); g.gfx.scene.add(grp);
  S2.foods.push({ pos, kind, t: 20, mesh: grp });
}
// ---------- 奥義 ----------
export function burst2(g: Game, m: Member): boolean {
  const p = g.player;
  if (m.id === "mio") {
    const [pc, fl] = tvHF(m, "burst", "回復量"), amt = (m.st.hp * pc + fl) * (1 + m.st.heal);
    g.fxAt("rainbow", p.pos.clone().setY(p.pos.y + 1.2), null, 1.3);
    for (let i = 0; i < 6; i++) g.later(0.1 + i * 0.1, () => g.fxAt("note", p.pos.clone().add(V((Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4)), null, 1, Math.random() < 0.5, NOTE_O()));
    g.later(0.4, () => { g.healTeamAbs(amt); g.fxAt("mend", p.pos, "water", 1.2); });
    return true;
  }
  if (m.id === "ruga") {
    g.fxAt("bolt", p.pos, "volt", 1.3); g.fxAt("wind-burst", p.pos.clone().setY(p.pos.y + 0.4), "volt", 1.6); g.shake(0.3);
    g.later(0.2, () => g.hitCircle(p.pos, 5, makeHit(g, m, tv(m, "burst", "発動ダメージ"), "volt", "burst", "Q0", 0, { kb: 1.6 })));
    S2.wolf?.fx?.kill(); m.st2.wolfT = g.now + 15; m.st2.poiseT = g.now + 15;
    S2.wolf = { m, fx: g.fx.spawn("wolf-aura", p.pos, { el: "volt", scale: 1.15, loop: true, life: 15, follow: p.bb.root }) };
    if (m.pOn(0)) { m.cdE = 0; m.charges = m.maxCharges; }
    return true;
  }
  if (m.id === "youta") {
    for (let i = 0; i < 3; i++) g.later(i * 0.22, () => { const f = fwd(g); g.fxAt("crescent", p.pos.clone().addScaledVector(f, 1.2).setY(p.pos.y + 0.5), "fire", 1.6 + i * 0.2, i % 2 === 1); g.fxAt("react-bloom", p.pos.clone().addScaledVector(f, 1.5), "fire", 0.8); g.hitCircle(p.pos, 3.6, makeHit(g, m, tvA(m, "burst", "振り回しダメージ（1/2/3回目）")[i], "fire", "burst", "Qs" + i, 0, { kb: 0.6 })); });
    g.later(0.7, () => { S2.wheel?.fx?.kill(); S2.wheel = { m, t: 10 * (m.cOn(4) ? 1.4 : 1), ang: 0, fx: g.fx.spawn("flame-wheel", p.pos, { el: "fire", scale: 1.3, loop: true, life: 99 }), cd: new Map() }; });
    return true;
  }
  if (m.id === "kyouka") {
    g.fxAt("bolt", p.pos, "volt", 1.3); g.fxAt("starfall", p.pos, "volt", 0.7); g.shake(0.3);
    g.later(0.25, () => g.hitCircle(p.pos, 5, makeHit(g, m, tv(m, "burst", "発動ダメージ"), "volt", "burst", "Q0", 0, { kb: 1.4 })));
    S2.storm?.fx?.kill();
    S2.storm = { m, t: 15, cdT: 0, fx: g.fx.spawn("storm-shield", p.pos, { el: "volt", scale: 1.15, loop: true, life: 15, follow: p.bb.root }) };
    if (m.cOn(1)) { g.addShieldAbs(m.st.hp * 0.16, 15); g.shieldEl = "volt"; }
    return true;
  }
  return false;
}
// ---------- 交代 ----------
export function swapOut(g: Game, m: Member) {
  if (m.id === "ruga" && S2.wolf) endWolf(g, true);
  if (S2.spin) S2.spin = null; if (S2.guard) S2.guard = null;
}
function endWolf(g: Game, refund: boolean) {
  const W = S2.wolf; if (!W) return; const m = W.m; S2.wolf = null; W.fx?.kill();
  const left = Math.max(0, (m.st2.wolfT || 0) - g.now); m.st2.wolfT = 0; m.st2.poiseT = 0;
  if (refund && left > 0) { const e = Math.round(10 * (left / 15)); m.energy = Math.min(m.maxEnergy, m.energy + e); }
}
// ---------- 毎フレーム ----------
export function update2(g: Game, dt: number) {
  const p = g.player;
  if (g.selfAura) { g.selfAura.t -= dt; if (g.selfAura.t <= 0) g.selfAura = null; }
  // 歌声の輪
  const R = S2.ring;
  if (R) {
    const m = R.m; R.t -= dt; R.tick -= dt; R.healT -= dt; R.noteT -= dt;
    if (R.fx && !R.fx.alive) R.fx = g.fx.spawn("rain-ring", p.pos, { el: null, scale: 1.1, loop: true, life: 99, follow: p.bb.root });
    if (R.tick <= 0) {
      R.tick = 0.5; selfAura(g, "water", 1);
      if (g.role !== "guest") for (const e of g.enemiesNear(p.pos, 2.4)) { if ((R.touch.get(e.id) || 0) > g.now) continue; R.touch.set(e.id, g.now + 2.5); g.sendHit(e, makeHit(g, m, tv(m, "skill", "水滴ダメージ") * 0.3, "water", "skill", "Er", 2.5)); }
    }
    if (R.healT <= 0) { R.healT = 5; const [pc, fl] = tvHF(m, "skill", "継続回復量（5秒ごと）"); g.healCurAbs((m.st.hp * pc + fl) * (1 + m.st.heal)); g.fxAt("mend", p.pos, "water", 0.9); }
    if (R.noteT <= 0) { R.noteT = 1.1; g.fxAt("note", p.pos.clone().add(V((Math.random() - 0.5) * 2.4, 1.4 + Math.random() * 0.8, (Math.random() - 0.5) * 2.4)), null, 0.9, Math.random() < 0.5, NOTE_O()); }
    if (R.t <= 0) { R.fx?.kill(); S2.ring = null; }
  }
  // ミオ覚醒1：10秒ごとにエネルギー+1
  for (const x of g.members) if (x.id === "mio" && x.cOn(1) && !x.dead) { x.st2.c1 = (x.st2.c1 || 0) + dt; if (x.st2.c1 >= 10) { x.st2.c1 = 0; x.energy = Math.min(x.maxEnergy, x.energy + 1); } }
  // 両手剣の重撃（回転斬り）
  const sp = S2.spin;
  if (sp) {
    const m = sp.m; sp.t += dt; sp.tick -= dt; g.atkT = Math.max(g.atkT, 0.15); g.atkFrameT = Math.max(g.atkFrameT, 0.15);
    const fast = m.id === "kyouka" && (m.st2.momentT || 0) > g.now;
    p.stamina -= 40 * dt * p.stamMul.sprint * (fast ? 0.8 : 1) * (KIT_HOOKS.caStam?.(m) ?? 1); p.stamRegenDelay = 1;
    if (sp.tick <= 0) { const ie = inf(g, m), rr = rng(g, m); sp.tick = fast ? 0.3 : 0.38; p.face += 2.2; g.fxAt("crescent", p.pos.clone().addScaledVector(fwd(g), 1.1).setY(p.pos.y + 0.3), ie, 1.2 * rr, Math.random() < 0.5); g.hitCircle(p.pos, 2.9 * rr, makeHit(g, m, tv(m, "na", "重撃の連続ダメージ"), ie, "ca", "spin", 0.5, { kb: 0.3 })); }
    if (!g.input.atkHeld || p.stamina <= 0 || sp.t > (KIT_HOOKS.spinMax?.(m) ?? 5) || g.cur !== m || p.mode !== "ground") spinEnd(g);
  }
  // 構え（キョウカ）
  const G = S2.guard;
  if (G) { G.t += dt; if (!g.input.eHeld || G.t > 2.5 || g.cur !== G.m) counter(g); }
  // かまど丸
  for (let i = S2.ovens.length - 1; i >= 0; i--) {
    const o = S2.ovens[i], m = o.m; o.t -= dt; o.tick -= dt;
    const legs = o.mesh.children.filter((c) => c.name === "leg"); legs.forEach((l, k) => (l.position.y = 0.17 + Math.max(0, Math.sin(g.now * 9 + k * 3)) * 0.06));
    const tgt = nearestEnemy(g, o.pos, 9); if (tgt) { const want = Math.atan2(tgt.pos.x - o.pos.x, tgt.pos.z - o.pos.z); o.face += Math.atan2(Math.sin(want - o.face), Math.cos(want - o.face)) * Math.min(1, dt * 5); }
    o.mesh.rotation.y = o.face;
    if (o.tick <= 0) {
      o.tick = 1.5; const f = V(Math.sin(o.face), 0, Math.cos(o.face)), rr = 3.6 * (m.pOn(0) ? 1.2 : 1);
      g.fxAt("fire-breath", o.pos.clone().addScaledVector(f, 0.4).setY(o.pos.y + 0.4), "fire", rr / 3.4, false, { dir: f.clone() });
      let n = 0; for (const e of g.enemiesNear(o.pos, rr)) { const d = e.pos.clone().sub(o.pos).setY(0), l = d.length() || 1; if (d.dot(f) / l < 0.5 && l > 1) continue; g.sendHit(e, makeHit(g, m, tv(m, "skill", "火吹きダメージ"), "fire", "skill", "Eo", 0, { tag: "summon" })); n++; if (m.cOn(1) && g.role !== "guest") e.resEl.fire = { v: 0.15, t: 6 }; }
      if (n) particles(g, o.pos, "fire", 1);
      g.elementAt(o.pos.clone().addScaledVector(f, 2), "fire", 1.5);
    }
    if (o.t <= 0) removeOven(g, o);
  }
  for (let i = S2.foods.length - 1; i >= 0; i--) {
    const F = S2.foods[i]; F.t -= dt; F.mesh.rotation.y += dt * 2; F.mesh.position.y = F.pos.y + 0.5 + Math.sin(g.now * 3) * 0.08;
    if ((p.pos.x - F.pos.x) ** 2 + (p.pos.z - F.pos.z) ** 2 < 2.2 && Math.abs(p.pos.y - F.pos.y) < 2) { const d = FOODS[F.kind]; g.foodBuff = { v: d.v, until: g.now + d.t }; g.label(p.pos, `${d.n}を食べた！ 攻撃力+${d.v * 100}%`, "#ffd84a", true); F.t = 0; }
    if (F.t <= 0) { F.mesh.removeFromParent(); S2.foods.splice(i, 1); }
  }
  // 火の輪
  const W = S2.wheel;
  if (W) {
    W.t -= dt; W.ang += dt * 3.4; const q = V(p.pos.x + Math.sin(W.ang) * 2.4, p.pos.y + 0.9, p.pos.z + Math.cos(W.ang) * 2.4);
    if (W.fx) { W.fx.mesh.position.copy(q); if (!W.fx.alive) W.fx = g.fx.spawn("flame-wheel", q, { el: "fire", scale: 1.3, loop: true, life: 99 }); }
    for (const e of g.enemies.values()) { if (!e.alive || (W.cd.get(e.id) || 0) > g.now) continue; if ((e.pos.x - q.x) ** 2 + (e.pos.z - q.z) ** 2 > (1.2 + e.radius) ** 2) continue; W.cd.set(e.id, g.now + 0.6); g.sendHit(e, makeHit(g, W.m, tv(W.m, "burst", "火の輪ダメージ"), "fire", "burst", "Qw", 1)); }
    if (Math.random() < dt * 0.8) g.elementAt(q.clone().setY(p.pos.y), "fire", 1);
    if (W.t <= 0) { W.fx?.kill(); S2.wheel = null; }
  }
  // 雷盾
  const ST = S2.storm;
  if (ST) { ST.t -= dt; if (ST.fx && !ST.fx.alive && ST.t > 0.2) ST.fx = g.fx.spawn("storm-shield", p.pos, { el: "volt", scale: 1.15, loop: true, life: ST.t, follow: p.bb.root }); if (ST.t <= 0) { ST.fx?.kill(); S2.storm = null; } }
  // 雷狼
  if (S2.wolf) { const m = S2.wolf.m; if ((m.st2.wolfT || 0) <= g.now || g.cur !== m) endWolf(g, g.cur !== m); }
  for (const x of g.members) if (x.id === "ruga" && x.st2.marks && (x.st2.marksT || 0) < g.now) x.st2.marks = 0;
}
// ---------- ゲームから呼ばれる計算 ----------
// 元素チャージ効率の追加
export function erBonus(m: Member) { let v = 0; if (m.id === "ruga") { v += 0.2 * (m.st2.marks || 0); if (m.pOn(1) && m.energy <= m.maxEnergy * 0.5) v += 0.3; } return v; }
export function atkSpd(g: Game, m: Member) { let v = 0; if (m.id === "ruga" && S2.wolf) v += tv(m, "burst", "攻撃速度アップ"); if (m.id === "kyouka" && (m.st2.momentT || 0) > g.now) v += 0.15; return v; }
export function dmgBonus(g: Game, m: Member, el: string, cat: string) {
  let v = 0;
  const mio = memberOf(g, "mio"); if (mio && mio.cOn(2) && S2.ring && m === g.cur && el === "water") v += 0.15;
  const yo = memberOf(g, "youta"); if (yo && yo.cOn(6) && S2.wheel && el === "fire") v += 0.15;
  if (m.id === "ruga" && m.cOn(1) && (m.st2.c1T || 0) > g.now) v += 0.1;
  if (m.id === "kyouka" && (m.st2.momentT || 0) > g.now && (cat === "na" || cat === "ca")) v += 0.15;
  return v;
}
export function atkBonus(g: Game, m: Member) { return g.foodBuff && g.foodBuff.until > g.now ? m.st.baseAtk * g.foodBuff.v : 0; }
export function stamMul(g: Game) { const mio = S2.ring?.m; return mio && mio.pOn(0) ? 0.88 : 1; }
export function noCA(g: Game, m: Member) { return m.id === "ruga" && !!S2.wolf; }
export function critAdd(g: Game, e: Enemy, h: Hit) { const m = g.members.find((x) => x.id === h.src); if (m && m.id === "ruga" && m.cOn(2) && e.hp < e.maxHp * 0.3) return 0.1; return 0; }
export function extraCharges(m: Member): number { return KIT_HOOKS.charges3?.(m) || 0; }
export function eCdMul(m: Member, hold: boolean) { const k3 = KIT_HOOKS.cd3?.(m, hold) ?? 1; return k3 * eCdMul0(m, hold); }
function eCdMul0(m: Member, hold: boolean) { if (m.id === "ruga") return (hold ? 10 / 6 : 1) * (m.pOn(0) ? 0.82 : 1); if (m.id === "mio" && m.cOn(2)) return 0.85; return 1; }
// 受けるダメージ
export function dmgTaken(g: Game, m: Member, dmg: number, el: string) {
  if (S2.guard) { S2.guard.hits++; S2.guard.lastHit = g.now; }
  const ky = S2.storm?.m; if (ky) dmg *= 1 - tv(ky, "burst", "受けるダメージ軽減");
  if (m.id === "ruga" && S2.wolf && el === "volt") dmg *= 0.2;
  const kk = memberOf(g, "kyouka"); if (kk && kk === m && kk.cOn(4)) kk.st2.c4T = g.now + 10;
  return dmg;
}
export function poiseBonus(g: Game) { return S2.storm || S2.guard ? 2 : 0; }
// 元素粒子を拾った
export function onParticle(g: Game) {
  const R = S2.ring; if (R && R.m.pOn(1) && R.ext < 5) { R.ext++; R.t += 1; }
  const m = g.cur; if (m.id === "ruga" && m.cOn(1)) m.st2.c1T = g.now + 8;
}
// 出場中のキャラの通常攻撃・重撃が当たった
export function onHit(g: Game, e: Enemy, h: Hit) {
  if (h.cat !== "na" && h.cat !== "ca") return;
  const ST = S2.storm;
  if (ST && g.now >= ST.cdT) {
    ST.cdT = g.now + 1; const k = ST.m, n = 3 + (k.cOn(2) ? 2 : 0), done = new Set<number>(); let cur: Enemy | null = e;
    for (let i = 0; i < n && cur; i++) {
      done.add(cur.id); const tgt = cur;
      g.later(0.08 * i, () => { if (!tgt.alive) return; g.fxAt("bolt", tgt.pos, "volt", 0.6); g.sendHit(tgt, makeHit(g, k, tv(k, "burst", "雷の連鎖ダメージ"), "volt", "burst", "Qc", 0)); if (k.cOn(6) && g.role !== "guest") tgt.resEl.volt = { v: 0.15, t: 3 }; });
      let best: Enemy | null = null, bd = 36; for (const x of g.enemies.values()) { if (!x.alive || done.has(x.id)) continue; const d = x.pos.distanceToSquared(tgt.pos); if (d < bd) { bd = d; best = x; } } cur = best;
    }
  }
}
// ミオの通常攻撃・重撃が当たったときの回復
function mioHeal(g: Game, m: Member, k: number) { const [pc, fl] = tvHF(m, "skill", "通常攻撃1回の回復量"); if (S2.ring) g.healTeamAbs((m.st.hp * pc + fl) * k * (1 + m.st.heal), true); }
export function caHit(g: Game, m: Member, n: number) {
  if (m.id !== "mio" || !n) return; mioHeal(g, m, 4);
  if (m.cOn(4)) { const got = Math.min(n, 5); m.energy = Math.min(m.maxEnergy, m.energy + got); }
}
// 倒れたとき（ミオ覚醒6）
export function revive(g: Game, m: Member): boolean {
  const mio = g.members.find((x) => x.id === "mio" && !x.dead && x !== m && x.cOn(6));
  if (!mio || (mio.st2.c6cd || -1e9) > Date.now()) return false;
  mio.st2.c6cd = Date.now() + 15 * 60 * 1000; m.hp = m.st.hp; g.fxAt("rainbow", g.player.pos.clone().setY(g.player.pos.y + 1), null, 1); bus.emit("toast", "カーテンコール！ ミオの歌で復活した"); return true;
}
export function reset2(g: Game) {
  S2.ring?.fx?.kill(); S2.ring = null; S2.spin = null; S2.guard = null; for (const o of S2.ovens) o.mesh.removeFromParent(); S2.ovens = []; for (const f of S2.foods) f.mesh.removeFromParent(); S2.foods = [];
  S2.wheel?.fx?.kill(); S2.wheel = null; S2.storm?.fx?.kill(); S2.storm = null; S2.wolf?.fx?.kill(); S2.wolf = null; g.selfAura = null; void K; void groundRing; void setAura;
}
CAT_FX.mio = { fx: "note", s: 1.3, el: null };
KIT_HOOKS.naHit = (g, m) => { if (m.id === "mio") mioHeal(g, m, 1); };
KIT_HOOKS.reset = reset2;
Object.assign(KIT_HOOKS, { meleeNA, chargedStart, skill2, burst2, update2, afterNA, caHit });
