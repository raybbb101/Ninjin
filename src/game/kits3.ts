// v0.7 新キャラ4人（ユヅル・ユキナ・テオ・セイラン）
import * as THREE from "three";
import type { Game } from "./game";
import type { Member } from "./member";
import type { Enemy } from "./enemy";
import { makeHit, nearestEnemy, faceToward, type Hit } from "./combat";
import { rowVal } from "./kitdeps";
import { KIT_HOOKS, tv, particles, groundRing } from "./kits";
import { extraOn } from "./state";
import { bus } from "../core/events";
import { WF, freezeWater } from "./worldfx";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const fwd = (g: Game) => V(Math.sin(g.player.face), 0, Math.cos(g.player.face));
function rowA(m: Member, part: "skill" | "burst", label: string): number[] { const r = m.def[part].rows.find((x) => x.label === label); if (!r) return [0, 0]; const v = rowVal(r, m.tal[part === "skill" ? 1 : 2]); return Array.isArray(v) ? v : [v, 0]; }
const mem = (g: Game, id: string) => g.members.find((x) => x.id === id && !x.dead) || null;
// 防御力で決まるダメージ
function defHit(g: Game, m: Member, defPct: number, el: any, cat: any, icd: string, icdT: number, extra: any = {}): Hit { const h = makeHit(g, m, 0, el, cat, icd, icdT, extra); h.mv = (m.st.def * defPct) / Math.max(1, h.atk); return h; }
function ring(g: Game, c: THREE.Vector3, r: number, color: number) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(r - 0.3, r, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(c.x, c.y + 0.1, c.z); mesh.renderOrder = 4; g.gfx.scene.add(mesh); return mesh;
}
// ユキナの氷の足場：レンより少しだけ短い
export const YUKINA_ICE = 6;
const S3 = {
  guard: null as null | { m: Member; t: number; fx: any; healCd: number },
  dress: null as null | { m: Member; t: number; ext: number; fx: any },
  field: null as null | { m: Member; pos: THREE.Vector3; t: number; r: number; mesh: THREE.Mesh; fxT: number },
  infT: 0,
  pocco: [] as { m: Member; pos: THREE.Vector3; t: number; fx: any }[],
  flask: null as null | { m: Member; pos: THREE.Vector3; t: number; tick: number; abs: string | null; fx: any; fx2: any },
  gale: null as null | { m: Member; t: number; fx: any; dir: number },
  garden: null as null | { m: Member; pos: THREE.Vector3; t: number; tick: number; mesh: THREE.Mesh; inside: Set<number>; fxT: number },
  resoSmall: 0, resoBig: 0, c6Ele: null as string | null, c6T: 0, seiC6: 0, seiC6Hits: 0, teamSpdT: 0,
};
export { S3 };
const inGarden = (g: Game, pos: THREE.Vector3) => { const G = S3.garden; return !!G && (pos.x - G.pos.x) ** 2 + (pos.z - G.pos.z) ** 2 < 36; };
const inField = (g: Game) => { const F = S3.field; if (!F) return false; const p = g.player.pos; return (p.x - F.pos.x) ** 2 + (p.z - F.pos.z) ** 2 < F.r * F.r; };
const meleeW = (m: Member) => ["sword", "claymore", "polearm"].includes(m.def.weapon);
// ---------- スキル ----------
function skill3(g: Game, m: Member, mode: "tap" | "hold" | "release"): boolean {
  const p = g.player;
  if (m.id === "yuzuru") {
    if (mode === "release") return true;
    g.fxAt("sigil-burst", p.pos, "rock", 1.1); g.shake(0.15);
    const n = g.hitCircle(p.pos, 3.2, defHit(g, m, tv(m, "skill", "スキルダメージ"), "rock", "skill", "E", 0, { kb: 0.8 }));
    if (n) particles(g, p.pos, "rock", 4);
    const [pc, fl] = rowA(m, "skill", "シールド吸収量");
    g.addShieldAbs((m.st.def * pc + fl) * 1.5, 12); g.shieldEl = null;
    S3.guard = { m, t: 12, healCd: 0, fx: null };
    return true;
  }
  if (m.id === "yukina") {
    if (mode === "release") return true;
    faceToward(g, 6); const c = p.pos.clone().addScaledVector(fwd(g), 2.2); c.y = Math.max(g.player.groundAt(c.x, c.z), p.pos.y - 3);
    if (c.y < 0) c.y = 0.05;
    g.fxAt("sigil-burst", c, "frost", 1.3); g.fxAt("ice-spray", p.pos.clone().setY(p.pos.y + 0.4), "frost", 0.9, false, { dir: fwd(g) }); g.shake(0.2);
    const n = g.hitCircle(c, 3.6, makeHit(g, m, tv(m, "skill", "スキルダメージ"), "frost", "skill", "E", 0, { kb: 0.8 }));
    if (n) particles(g, c, "frost", 4);
    if (S3.field) endField(g, false);
    for (let a = 0; a < 6.28; a += 0.9) for (const d of [0, 1.8, 3.2]) freezeWater(g, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, 1.8, YUKINA_ICE);
    S3.field = { m, pos: c, t: 10, r: 5, mesh: ring(g, c, 5, 0x9ae8ff), fxT: 0 };
    if (m.cOn(6)) g.later(0.3, () => spiritBlade(g, m, c, 1, 0));
    return true;
  }
  if (m.id === "teo") {
    if (mode === "release") return true;
    const tgt = nearestEnemy(g, p.pos, 9), c = tgt ? tgt.pos.clone() : p.pos.clone().addScaledVector(fwd(g), 4); c.y = Math.max(g.player.groundAt(c.x, c.z), p.pos.y - 3);
    const fx = g.fx.spawn("wind-gather", c.clone().setY(c.y + 1), { el: "wind", scale: 1, loop: true, life: 0.9 });
    S3.pocco.push({ m, pos: c, t: 0.8, fx });
    resonance(g, "small");
    return true;
  }
  if (m.id === "seiran") {
    if (mode === "release") return true;
    if (mode === "tap") { galeShot(g, m, 1); return true; }
    S3.gale = { m, t: 0, dir: p.face, fx: g.fx.spawn("wind-gather", p.pos, { el: "wind", scale: 1.1, loop: true, life: 6 }) };
    return true;
  }
  return false;
}
function galeShot(g: Game, m: Member, k: number) {
  const p = g.player; const tgt = S3.gale ? null : faceToward(g, 8); void tgt; const f = fwd(g), c = p.pos.clone().addScaledVector(f, 2.2);
  g.fxAt("wind-burst", c.clone().setY(c.y + 0.6), "wind", 1.2); g.shake(0.18);
  g.shootDir(m, p.pos.clone().setY(p.pos.y + 1), f, 18, makeHit(g, m, 0, "wind", "skill", "Eg", 0), { r: 1.2, scale: 1.3, life: 0.35, fx: "wind-blade", directional: true, pierce: true });
  let n = 0;
  for (const e of g.enemiesNear(c, 3.2)) { g.sendHit(e, makeHit(g, m, tv(m, "skill", "スキルダメージ") * k, "wind", "skill", "E", 0, { kb: 0, tag: "sei" })); n++; if (g.role !== "guest" && !e.boss && !e.def.dummy) { const push = f.clone().multiplyScalar(e.body === "golem" ? 2 : 5); e.pos.add(push); e.pos.y = Math.max(e.pos.y, g.player.groundAt(e.pos.x, e.pos.z)); } }
  if (n) particles(g, c, "wind", 2 + (Math.random() < 0.67 ? 1 : 0));
}
function spiritBlade(g: Game, m: Member, c: THREE.Vector3, mvMul: number, delay: number) {
  g.later(delay, () => {
    g.fxAt("bolt", c, "frost", 1.1); g.fxAt("sigil-burst", c, "frost", 0.9); g.shake(0.2);
    for (const e of g.enemiesNear(c, 3.2)) {
      const lower = m.cOn(6) && e.hp / e.maxHp < m.hp / m.st.hp ? 0.15 : 0;
      g.sendHit(e, makeHit(g, m, tv(m, "burst", "霊剣ダメージ") * mvMul, "frost", "burst", "Q", 0.5, { kb: 1.6 }));
      if (lower) g.sendHit(e, makeHit(g, m, tv(m, "burst", "霊剣ダメージ") * mvMul * lower, "frost", "burst", "Q6", 99));
    }
  });
}
function endField(g: Game, natural: boolean) {
  const F = S3.field; if (!F) return; S3.field = null; F.mesh.removeFromParent();
  if (natural && F.m.pOn(1)) {
    const e = nearestEnemy(g, F.pos, 8), c = e ? e.pos.clone() : F.pos.clone();
    g.fxAt("bolt", c, "frost", 0.9); g.hitCircle(c, 3, makeHit(g, F.m, tv(F.m, "skill", "スキルダメージ"), "frost", "skill", "Ep", 0));
    if (g.role !== "guest") for (const x of g.enemiesNear(c, 3)) x.resEl.frost = { v: 0.1, t: 8 };
  }
}
// ---------- 奥義 ----------
function burst3(g: Game, m: Member): boolean {
  const p = g.player;
  if (m.id === "yuzuru") {
    g.fxAt("starfall", p.pos, "rock", 0.8); g.shake(0.3);
    g.later(0.2, () => g.hitCircle(p.pos, 4.5, makeHit(g, m, tv(m, "burst", "発動ダメージ"), "rock", "burst", "Q0", 0, { kb: 1.2 })));
    g.later(0.45, () => { g.fxAt("crescent", p.pos.clone().addScaledVector(fwd(g), 1.5).setY(p.pos.y + 0.4), "rock", 2.2); g.hitCircle(p.pos, 4.5, makeHit(g, m, tv(m, "burst", "振り下ろしダメージ"), "rock", "burst", "Q1", 0, { kb: 1 })); });
    S3.dress = { m, t: 15, ext: 0, fx: null };
    return true;
  }
  if (m.id === "yukina") {
    faceToward(g, 10); const f = fwd(g), n = m.cOn(6) ? 4 : 3, base = p.pos.clone().addScaledVector(f, 3.5);
    g.fxAt("sigil-burst", p.pos, "frost", 0.8);
    for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * 1.6, c = base.clone().add(V(Math.cos(p.face) * off, 0, -Math.sin(p.face) * off)).addScaledVector(f, i % 2 ? 1.2 : 0); c.y = Math.max(g.player.groundAt(c.x, c.z), p.pos.y - 3); spiritBlade(g, m, c, 1, 0.35 + i * 0.3); }
    if (inField(g) && m.cOn(2)) m.st2.qcdCut = 1;
    return true;
  }
  if (m.id === "teo") {
    const tgt = nearestEnemy(g, p.pos, 10), c = tgt ? tgt.pos.clone() : p.pos.clone().addScaledVector(fwd(g), 5); c.y = Math.max(g.player.groundAt(c.x, c.z), p.pos.y - 3);
    g.fxAt("poof", c, "wind", 1);
    S3.flask?.fx?.kill(); S3.flask?.fx2?.kill();
    S3.flask = { m, pos: c, t: 6 + (m.cOn(2) ? 2 : 0), tick: 0.3, abs: null, fx: g.fx.spawn("wind-gather", c.clone().setY(c.y + 1.5), { el: "wind", scale: 1.8, loop: true, life: 99 }), fx2: null };
    resonance(g, "big");
    return true;
  }
  if (m.id === "seiran") {
    const c = p.pos.clone(); g.fxAt("wind-burst", c.clone().setY(c.y + 0.5), "wind", 2); g.shake(0.3);
    g.later(0.2, () => { g.hitCircle(c, 5, makeHit(g, m, tv(m, "burst", "発動ダメージ"), "wind", "burst", "Q0", 0, { kb: 2 })); const [pc, fl] = rowA(m, "burst", "発動時の回復量"); g.healTeamAbs((m.st.atk * pc + fl) * (1 + m.st.heal)); g.fxAt("mend", g.player.pos, "wind", 1.3); });
    if (S3.garden) S3.garden.mesh.removeFromParent();
    S3.garden = { m, pos: c, t: 10, tick: 1, mesh: ring(g, c, 6, 0x9af0c8), inside: new Set(), fxT: 0 };
    if (m.pOn(1)) g.later(0.1, () => { m.energy = Math.min(m.maxEnergy, m.energy + m.maxEnergy * 0.2); });
    return true;
  }
  return false;
}
// ---------- 重撃（セイランの切り上げ） ----------
function caSword(g: Game, m: Member): boolean {
  if (m.id !== "seiran") return false;
  const p = g.player; faceToward(g, 5); const f = fwd(g);
  g.fxAt("crescent", p.pos.clone().addScaledVector(f, 1.1).setY(p.pos.y + 0.8), "wind", 1.4, false);
  g.fxAt("wind-burst", p.pos.clone().addScaledVector(f, 1.5).setY(p.pos.y + 0.5), "wind", 0.7);
  g.hitArc(p.pos, p.face, 2.8, 1.1, makeHit(g, m, tv(m, "na", "重撃ダメージ"), "wind", "ca", "ca", 0, { kb: 0 }));
  if (g.role !== "guest") for (const e of g.enemiesNear(p.pos, 3)) { const d = e.pos.clone().sub(p.pos).setY(0), l = d.length() || 1; if (d.dot(f) / l < 0.2 && l > 1) continue; if (e.boss || e.def.dummy || e.body === "golem") continue; const fe = e as any; fe.floatMax = fe.floatT = 2.6; fe.floatBase = e.pos.y; }
  return true;
}
// ---------- 星紋の共鳴 ----------
const starN = (g: Game) => g.members.filter((x) => extraOn(x.id)).length;
function resonance(g: Game, kind: "small" | "big") { if (starN(g) < 2 || !extraOn("teo")) return; if (kind === "small") S3.resoSmall = g.now + 15; else S3.resoBig = g.now + 20; g.label(g.player.pos, "星紋の共鳴", "#c8a0ff", true); }
// ---------- 毎フレーム ----------
function update3(g: Game, dt: number) {
  const p = g.player;
  // 磐甲
  const Gd = S3.guard;
  if (Gd) { Gd.t -= dt; Gd.healCd -= dt; if (Gd.t <= 0 || g.shield <= 0) { S3.guard = null; Gd.fx?.kill(); if (Gd.m.cOn(4)) { g.fxAt("sigil-burst", p.pos, "rock", 1); g.hitCircle(p.pos, 3.5, makeHit(g, Gd.m, 4, "rock", "skill", "c4", 0)); } } }
  // 磐纏い
  const D = S3.dress; if (D) { D.t -= dt; if (Math.random() < dt * 4) g.fxAt("mote", p.pos.clone().add(V((Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.4, (Math.random() - 0.5) * 1.6)), "rock", 0.8, false, { life: 0.6, vel: V(0, 1.2, 0) }); if (D.t <= 0 || g.cur !== D.m) { D.fx?.kill(); S3.dress = null; } }
  // 執事の心得（控えのときのシールド）
  const yz = mem(g, "yuzuru"); if (yz && yz !== g.cur && yz.pOn(0) && !g.cur.dead && g.cur.hp < g.cur.st.hp * 0.3 && (yz.st2.p1cd || 0) < g.now) { yz.st2.p1cd = g.now + 60; g.addShieldAbs(yz.st.def * 4 * 1.5, 20); g.shieldEl = null; g.label(p.pos, "執事の心得", "#f0b84a", true); }
  // 雪華陣
  const F = S3.field;
  if (F) { F.t -= dt; F.fxT -= dt; if (F.fxT <= 0) { F.fxT = 0.5; const a = Math.random() * 6.28, r = Math.random() * F.r; g.fxAt("mote", F.pos.clone().add(V(Math.sin(a) * r, 0.6 + Math.random(), Math.cos(a) * r)), "frost", 0.8, false, { life: 0.8 }); } if (inField(g)) S3.infT = g.now + 3; if (F.t <= 0) endField(g, true); }
  // ポッコ
  for (let i = S3.pocco.length - 1; i >= 0; i--) {
    const P = S3.pocco[i]; P.t -= dt;
    if (g.role !== "guest") for (const e of g.enemiesNear(P.pos, 6)) { if (e.boss || e.def.dummy) continue; const d = P.pos.clone().sub(e.pos).setY(0), l = d.length(); if (l > 0.6) e.pos.addScaledVector(d, Math.min(l - 0.6, 7 * dt) / l); }
    if (P.t <= 0) { P.fx?.kill(); S3.pocco.splice(i, 1); g.fxAt("wind-burst", P.pos.clone().setY(P.pos.y + 0.5), "wind", 1.1); const n = g.hitCircle(P.pos, 3.5, makeHit(g, P.m, tv(P.m, "skill", "スキルダメージ"), "wind", "skill", "E", 0, { kb: 2, tag: "teo" })); if (n) particles(g, P.pos, "wind", 4); }
  }
  // 大きな風霊
  const Fl = S3.flask;
  if (Fl) {
    Fl.t -= dt; Fl.tick -= dt;
    if (g.role !== "guest") for (const e of g.enemiesNear(Fl.pos, 7)) { if (e.boss || e.def.dummy) continue; const d = Fl.pos.clone().sub(e.pos).setY(0), l = d.length(); if (l > 1) e.pos.addScaledVector(d, Math.min(l - 1, 3.5 * dt) / l); }
    if (Fl.tick <= 0) {
      Fl.tick = 1.8;
      for (const e of g.enemiesNear(Fl.pos, 4)) {
        if (!Fl.abs && e.aura && ["fire", "water", "volt", "frost"].includes(e.aura.el)) { Fl.abs = e.aura.el; Fl.fx2 = g.fx.spawn("wind-gather", Fl.pos.clone().setY(Fl.pos.y + 1.5), { el: Fl.abs, scale: 1.2, loop: true, life: Fl.t + 0.1, speed: 1.4 }); g.label(Fl.pos, "元素変化！", "#ffffff"); if (Fl.m.cOn(6)) { S3.c6Ele = Fl.abs; S3.c6T = g.now + Fl.t; } }
        g.sendHit(e, makeHit(g, Fl.m, tv(Fl.m, "burst", "継続ダメージ"), "wind", "burst", "Q", 0, { kb: 1, tag: "teo" }));
        if (Fl.abs) g.sendHit(e, makeHit(g, Fl.m, tv(Fl.m, "burst", "付加元素ダメージ"), Fl.abs as any, "burst", "Qa", 0));
      }
    }
    if (Fl.t <= 0) { Fl.fx?.kill(); Fl.fx2?.kill(); S3.flask = null; g.fxAt("wind-burst", Fl.pos, "wind", 1.4); }
  }
  // 長押しの嵐（セイラン）
  const Ga = S3.gale;
  if (Ga) {
    const m = Ga.m; Ga.t += dt; const I = g.input;
    const sx = Math.sin(g.camYaw), cz = Math.cos(g.camYaw), mx = I.my * sx + I.mx * cz, mz = I.my * cz - I.mx * sx;
    if (Math.hypot(mx, mz) > 0.2) { const want = Math.atan2(mx, mz); Ga.dir += Math.atan2(Math.sin(want - Ga.dir), Math.cos(want - Ga.dir)) * Math.min(1, dt * 4); }
    p.face = Ga.dir; const c = p.pos.clone().addScaledVector(fwd(g), 2);
    if (Ga.fx) Ga.fx.mesh.position.copy(c).setY(c.y + 1);
    p.stamina -= 20 * dt; p.stamRegenDelay = 1;
    const fast = m.cOn(1) && Ga.t > 1 ? 2 : 1;
    if (g.role !== "guest") for (const e of g.enemiesNear(c, 7)) { if (e.boss || e.def.dummy) continue; const d = c.clone().sub(e.pos).setY(0), l = d.length(); if (l > 0.8) e.pos.addScaledVector(d, Math.min(l - 0.8, 4 * fast * dt) / l); }
    g.atkT = Math.max(g.atkT, 0.1);
    if (!I.eHeld || Ga.t >= 5 || p.stamina <= 0 || g.cur !== m) { Ga.fx?.kill(); S3.gale = null; if (g.cur === m) galeShot(g, m, m.cOn(1) && Ga.t >= 1 ? 1.4 : 1); }
  }
  // 風花の庭
  const Gn = S3.garden;
  if (Gn) {
    const m = Gn.m; Gn.t -= dt; Gn.tick -= dt; Gn.fxT -= dt;
    if (Gn.fxT <= 0) { Gn.fxT = 0.25; const a = Math.random() * 6.28, r = Math.random() * 6; g.fxAt("mote", Gn.pos.clone().add(V(Math.sin(a) * r, 0.4 + Math.random() * 1.5, Math.cos(a) * r)), "wind", 0.9, false, { life: 1, vel: V(0.6, 0.5, 0) }); }
    if (inGarden(g, p.pos)) { g.selfAura = { el: "wind", t: 0.5 } as any; if (m.cOn(6)) { S3.seiC6 = g.now + 10; S3.seiC6Hits = 0; } }
    if (Gn.tick <= 0) { Gn.tick = 1; if (inGarden(g, p.pos)) { const [pc, fl] = rowA(m, "burst", "継続回復量（毎秒）"); g.healCurAbs((m.st.atk * pc + fl) * (1 + m.st.heal)); } }
    for (const e of g.enemies.values()) {
      if (!e.alive) continue; const isIn = inGarden(g, e.pos), was = Gn.inside.has(e.id);
      if (isIn !== was) { if (isIn) Gn.inside.add(e.id); else Gn.inside.delete(e.id); g.sendHit(e, makeHit(g, m, tv(m, "burst", "庭の出入りダメージ"), "wind", "burst", "Qe", 0.5)); }
      if (isIn && m.cOn(4) && g.role !== "guest") e.resEl.wind = { v: 0.4, t: 0.5 };
    }
    if (Gn.t <= 0) { Gn.mesh.removeFromParent(); S3.garden = null; }
  }
  // ユキナ覚醒2：陣の中で使った奥義のクールタイム（目安として、奥義のエネルギーを少し戻す）
  for (const x of g.members) if (x.st2.qcdCut) { x.st2.qcdCut = 0; x.energy = Math.min(x.maxEnergy, x.energy + x.maxEnergy * 0.15); }
  void groundRing;
}
// ---------- ゲームから呼ばれる計算 ----------
export function naEl(g: Game, m: Member): string | null {
  if (S3.dress && S3.dress.m === m) return "rock";
  if (meleeW(m) && (inField(g) || S3.infT > g.now)) return "frost";
  return null;
}
export function naRange(g: Game, m: Member) { return S3.dress && S3.dress.m === m ? 1.6 : 1; }
export function atkSpd3(g: Game, m: Member) { let v = 0; const yk = S3.field?.m; if (yk && yk.pOn(0) && meleeW(m) && inField(g)) v += 0.08; if (S3.teamSpdT > g.now) v += 0.15; return v; }
export function atkBonus3(g: Game, m: Member) { if (S3.dress && S3.dress.m === m) return m.st.def * (tv(m, "burst", "攻撃力アップ（防御力の）") + (m.cOn(6) ? 0.5 : 0)); return 0; }
export function dmgBonus3(g: Game, m: Member, el: string, cat: string) {
  let v = 0;
  if (extraOn(m.id) && starN(g) >= 2 && ["na", "ca", "plunge", "skill", "burst"].includes(cat)) { if (S3.resoBig > g.now) v += 0.0714285; else if (S3.resoSmall > g.now) v += 0.0571428; }
  if (S3.c6Ele && S3.c6T > g.now && el === S3.c6Ele) v += 0.2;
  if (m.id === "yuzuru" && m.cOn(2) && cat === "ca") v += 0.15;
  return v;
}
export function dmgTaken3(g: Game, dmg: number) {
  const sm = mem(g, "seiran");
  if (sm && sm.cOn(6) && (inGarden(g, g.player.pos) || (S3.seiC6 > g.now && S3.seiC6Hits < 3))) { if (!inGarden(g, g.player.pos)) S3.seiC6Hits++; dmg *= 0.65; }
  return dmg;
}
export function onParticle3(g: Game) { const sm = mem(g, "seiran"); if (sm && sm.cOn(2) && g.cur === sm) { S3.teamSpdT = g.now + 15; g.teamMoveT = Math.max(g.teamMoveT, g.now + 15); } }
export function speedRegen() { return 0; }
// 攻撃が当たった（このプレイヤーの攻撃すべて）
export function onHit3(g: Game, e: Enemy, h: Hit) {
  const m = g.members.find((x) => x.id === h.src); if (!m) return;
  const naca = h.cat === "na" || h.cat === "ca";
  if (m.id === "yuzuru" && naca) {
    const Gd = S3.guard;
    if (Gd && Gd.healCd <= 0) { Gd.healCd = 0.2; const rate = m.cOn(1) && S3.dress ? 1 : tv(m, "skill", "回復の発動率"); if (Math.random() < rate) { const [pc, fl] = rowA(m, "skill", "回復量"); g.healTeamAbs((m.st.def * pc + fl) * (1 + m.st.heal)); } }
    if (m.pOn(1) && (m.st2.cntT || 0) < g.now) { m.st2.cntT = g.now + 0.1; m.st2.cnt = (m.st2.cnt || 0) + 1; if (m.st2.cnt >= 4) { m.st2.cnt = 0; if (m.cdE > 0) m.cdE = Math.max(0, m.cdE - 1); } }
    if (S3.dress && m.cOn(6)) { /* 倒したら延長：下の kill で処理 */ }
  }
  if (m.id === "yukina" && m.cOn(4) && (e.aura?.el === "frost" || e.frozen > 0) && (m.st2.c4T || 0) < g.now) { m.st2.c4T = g.now + 2; m.energy = Math.min(m.maxEnergy, m.energy + 1); }
  if (m.id === "teo") {
    if (naca && m.cOn(4) && (m.st2.cntT || 0) < g.now) { m.st2.cntT = g.now + 0.1; m.st2.cnt = (m.st2.cnt || 0) + 1; if (m.st2.cnt >= 7) { m.st2.cnt = 0; if (m.cdE > 0) m.cdE = Math.max(0, m.cdE - (1 + Math.floor(Math.random() * 7))); } }
    if ((h.cat === "skill" || h.cat === "burst") && m.pOn(1)) { const add = m.st.em * 0.2; for (const x of g.members) if (x !== m) { x.st2.emAdd = Math.max(x.st2.emAdd && x.st2.emT > g.now ? x.st2.emAdd : 0, add); x.st2.emT = g.now + 8; } }
  }
  if (m.id === "seiran" && h.cat === "na" && m.pOn(0) && (m.st2.healCd || 0) < g.now && Math.random() < 0.5) { m.st2.healCd = g.now + 0.3; g.healTeamAbs(m.st.atk * 0.15 * (1 + m.st.heal), true); }
}
// 通常攻撃の最後の一撃（ユキナ覚醒1）
const prevAfter = KIT_HOOKS.afterNA;
KIT_HOOKS.afterNA = (g: Game, m: Member, step: number, n: number, mv: number) => {
  prevAfter?.(g, m, step, n, mv);
  if (m.id === "yukina" && m.cOn(1) && step === 3) { const p = g.player; for (const a of [-0.3, 0, 0.3]) { const d = V(Math.sin(p.face + a), 0, Math.cos(p.face + a)); g.shootDir(m, p.pos.clone().setY(p.pos.y + 1), d, 16, makeHit(g, m, 0.5, "frost", "na", "c1", 0.5), { r: 0.9, scale: 0.9, life: 0.5, fx: "wind-blade", fxEl: "frost", directional: true, pierce: true }); } }
};
// 元素熟知アップ（テオ）
export function emBonus(g: Game, m: Member) { let v = 0; if (m.st2.emAdd && m.st2.emT > g.now) v += m.st2.emAdd; if (m.st2.swirlEmT > g.now) v += 50; return v; }
bus.on("absorb", (tag: string, el: string) => { if (tag !== "teo") return; const g = (window as any).NINJIN as Game; if (!g) return; const t = mem(g, "teo"); if (!t || !t.pOn(0)) return; for (const x of g.members) if (x !== t && x.def.el === el) x.st2.swirlEmT = g.now + 8; });
bus.on("kill", () => { const g = (window as any).NINJIN as Game; const D = S3.dress; if (g && D && D.m.cOn(6) && D.ext < 10) { D.ext++; D.t += 1; } });
export function reset3(g: Game) {
  S3.guard?.fx?.kill(); S3.guard = null; S3.dress?.fx?.kill(); S3.dress = null; if (S3.field) S3.field.mesh.removeFromParent(); S3.field = null;
  for (const P of S3.pocco) P.fx?.kill(); S3.pocco = []; S3.flask?.fx?.kill(); S3.flask?.fx2?.kill(); S3.flask = null; S3.gale?.fx?.kill(); S3.gale = null;
  if (S3.garden) S3.garden.mesh.removeFromParent(); S3.garden = null; void g;
}
export function swapOut3(g: Game, m: Member) { if (S3.gale && S3.gale.m === m) { S3.gale.fx?.kill(); S3.gale = null; } void g; }
export function isLocked(g: Game) { return !!S3.gale; }
// 登録（前の登録をつないでおく）
const chain = (k: string, f: (...a: any[]) => any) => { const prev = KIT_HOOKS[k]; KIT_HOOKS[k] = (...a: any[]) => f(...a) || prev?.(...a); };
chain("skill2", skill3); chain("burst2", burst3); chain("caSword", caSword);
{ const prev = KIT_HOOKS.update2; KIT_HOOKS.update2 = (g: Game, dt: number) => { prev?.(g, dt); update3(g, dt); }; }
{ const prev = KIT_HOOKS.reset; KIT_HOOKS.reset = (g: Game) => { prev?.(g); reset3(g); }; }
KIT_HOOKS.naEl = naEl; KIT_HOOKS.naRange = naRange;
KIT_HOOKS.caStam = (m: Member) => (m.id === "yuzuru" && m.cOn(2) ? 0.8 : 1);
KIT_HOOKS.charges3 = (m: Member) => (m.id === "teo" && m.cOn(1) ? 1 : 0);
KIT_HOOKS.cd3 = (m: Member) => { const g = (window as any).NINJIN as Game; return g && S3.field && m.cOn && mem(g, "yukina")?.cOn(2) && inField(g) ? 0.85 : 1; };

// ユキナの技・雪華陣の霜元素付与の攻撃は、強い氷の足場を作る
WF.strongFrost = (g: Game, h: any) => {
  if (h.el !== "frost") return 0;
  if (h.src === "yukina" && (h.cat === "skill" || h.cat === "burst")) return YUKINA_ICE;
  const m = g.members.find((x) => x.id === h.src);
  if (m && meleeW(m) && ["na", "ca", "plunge"].includes(h.cat) && (inField(g) || S3.infT > g.now) && !(S3.dress && S3.dress.m === m)) return YUKINA_ICE;
  return 0;
};
