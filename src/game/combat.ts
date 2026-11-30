import * as THREE from "three";
import { EL_INFO, type El, type DmgEl } from "../data/elements";
import type { Enemy } from "./enemy";
import type { Member } from "./member";
import type { Game } from "./game";
import { clamp, angDiff } from "../core/math";
import { bus } from "../core/events";

export type Cat = "na" | "ca" | "skill" | "burst" | "plunge" | "react";
export interface Hit {
  src: string; pid: number; atk: number; mv: number; el: DmgEl; cat: Cat; cr: number; cd: number; bonus: number; em: number; lvl: number; rb: number;
  strong?: boolean; icd: string; icdT: number; kb?: number; crit?: boolean; blunt?: boolean; tag?: string; flat?: number; defIgnore?: number;
}
// 中断の強さ：雑魚1、岩兵2、ボス3。キャラの中断耐性を上回るとよろける
// 雑魚は1（ふつうはよろけない）、精鋭（岩兵）は2、ボスは4。たたきつけ攻撃はさらに強い
export const impactOf = (e: Enemy) => (e.boss ? 4 : e.body === "golem" ? 2 : 1);
const smashImpact = (e: Enemy) => impactOf(e) + (e.boss ? 2 : e.body === "golem" ? 1 : 0);
export const reactBase = (lvl: number) => 17 + lvl * 8.6 + Math.pow(lvl / 10, 2) * 13;
const AURA_ELS: El[] = ["fire", "water", "volt", "frost", "grass"];
const SWIRLABLE: El[] = ["fire", "water", "volt", "frost"];
export function makeHit(g: Game, m: Member, mv: number, el: DmgEl, cat: Cat, icd: string, icdT: number, extra: Partial<Hit> = {}): Hit {
  const st = m.st;
  let atk = st.atk + (g.buffAtk > 0 ? g.buffAtkVal : 0);
  if (m.st2.atkBuffT > g.now) atk += st.baseAtk * 0.15;          // ヒナタ：的あて名人
  if (g.teamAtkT > g.now) atk += st.baseAtk * 0.15;               // ヒナタ覚醒6
  atk += g.extraAtk(m);
  let bonus = st.dmg[el] + (st.dmg[cat === "plunge" ? "plunge" : cat] || 0) + (g.partyDmgT > 0 ? g.partyDmgV : 0) + g.extraDmg(m, el, cat);
  let cr = st.cr + (cat === "ca" ? st.dmg.caCr : 0) + g.extraCr(m);
  if (m.id === "hinata" && cat === "burst" && m.pOn(0)) cr += 0.1;
  const crit = Math.random() < cr;
  const frostCr = st.dmg.frostCr + (m.id === "ren" && m.cOn(1) && (cat === "na" || cat === "ca") ? 0.15 : 0);
  return { src: m.id, pid: g.pid, atk, mv, el, cat, cr, cd: st.cd, bonus, em: st.em + g.extraEm(m), lvl: m.cs.lvl, rb: (st.dmg.react || 0) + g.extraRb(m), icd: m.id + icd, icdT, crit, frostCr, ...extra } as Hit;
}
const emT = (em: number) => (16 * em) / (em + 2000);
const emA = (em: number) => (2.78 * em) / (em + 1400);
const emQ = (em: number) => (5 * em) / (em + 1200);
export function setAura(e: Enemy, el: El, t = 7) { if (AURA_ELS.includes(el)) e.aura = { el, t }; }
// ---------------- authority side: damage & reactions ----------------
export function applyHit(g: Game, e: Enemy, h: Hit) {
  if (!e.alive) return;
  const rb = reactBase(h.lvl) * (1 + emT(h.em) + h.rb);
  let amp = 1, label = "", flat = h.flat || 0;
  const el = h.el, aura = e.aura?.el, frozen = e.frozen > 0;
  const react = (name: string) => { label = label ? label + "・" + name : name; g.stats.reacts++; bus.emit("daily", "react", 1); bus.emit("reaction", name, h.pid, e, h); bus.emit("sfx", "react"); };
  const fx = (name: string, c: string, s = 1) => g.fxAt(name, e.pos.clone().setY(e.pos.y + 0.6), c, s);
  // 砕氷：凍った敵を重い攻撃で
  if (frozen && (h.blunt || el === "rock")) { e.frozen = 0; react("砕氷"); fx("hit-spark", "frost", 1.6); g.damageEnemy(e, rb * 1.5 * ((1 - Math.max(-0.5, physRes(e)))), false, "phys", "", h.src, true); }
  // 活性中の閃迅・翠迅
  if (e.quickT > 0 && (el === "volt" || el === "grass")) { flat += reactBase(h.lvl) * (el === "volt" ? 1.15 : 1.25) * (1 + emQ(h.em) + h.rb); label = el === "volt" ? "閃迅" : "翠迅"; }
  const canApply = el !== "phys" && !e.inIcd(h.icd + el, h.icdT, g.now);
  if (canApply) {
    const a = frozen ? "frost" : aura;
    if (el === "wind") {
      if (a && SWIRLABLE.includes(a as El)) {
        react("渦巻"); fx("react-bloom", a, 1.4); h.tag && bus.emit("absorb", h.tag, a);
        g.aoe(e.pos, 4.5, (o) => { if (o !== e) { setAura(o, a as El, 6); } g.damageEnemy(o, rb * 0.6 * resMul(o, a as DmgEl), false, a as DmgEl, "", h.src, true); const d = e.pos.clone().sub(o.pos); d.y = 0; const l = d.length(); if (l > 1 && !o.boss && !o.def.dummy) o.pos.addScaledVector(d, Math.min(0.8, l - 1) / l); });
        if (!frozen) e.aura = null;
      }
    } else if (el === "rock") {
      if (a && SWIRLABLE.includes(a as El)) { react("宝殻"); g.dropCrystal(e.pos.clone(), a as El, h); if (!frozen) e.aura = null; }
    } else if (a && a !== el) {
      const pair = (x: string, y: string) => (el === x && a === y) || (el === y && a === x);
      if (pair("fire", "water")) { amp = el === "water" ? 2 : 1.5; react("湯煙"); fx("react-bloom", "water", 1.1); e.aura = null; }
      else if (pair("fire", "frost")) { amp = el === "fire" ? 2 : 1.5; react("雪解け"); fx("react-bloom", "fire", 1.1); e.aura = null; e.frozen = 0; }
      else if (pair("fire", "volt")) { react("爆轟"); fx("starfall", "fire", 0.5); g.shake(0.15); g.aoe(e.pos, 3.2, (o) => { g.damageEnemy(o, rb * 2.0 * resMul(o, "fire"), false, "fire", "", h.src, true); if (!o.boss && !o.def.dummy) { const d = o.pos.clone().sub(e.pos); d.y = 0; d.normalize(); o.pos.addScaledVector(d, 1.8); } }); e.aura = null; }
      else if (pair("volt", "frost")) { react("凍電"); fx("react-bloom", "frost", 1.2); g.aoe(e.pos, 3, (o) => { g.damageEnemy(o, rb * 0.5 * resMul(o, "frost"), false, "frost", "", h.src, true); o.physDown = 0.4; o.physT = 12; }); e.aura = null; e.frozen = 0; }
      else if (pair("water", "volt")) { react("帯電"); fx("hit-spark", "volt", 1.3); for (const o of g.enemiesNear(e.pos, 4)) if (o === e || o.aura?.el === "water") o.dots.push({ dmg: rb * 1.2, t: 4, tick: 0.3, src: h.src, el: "volt" }); e.aura = null; }
      else if (pair("water", "frost")) { react("氷縛"); fx("react-bloom", "frost", 1); e.frozen = e.boss ? 1.5 : 3.5; e.aura = null; bus.emit("froze", e, h); }
      else if (pair("grass", "fire")) { react("野火"); fx("react-bloom", "fire", 1); e.dots.push({ dmg: rb * 0.5, t: 5, tick: 0.25, src: h.src, el: "fire" }); e.aura = null; }
      else if (pair("grass", "water")) { react("芽吹き"); fx("react-bloom", "grass", 1); g.spawnSeed(e.pos.clone(), h); e.aura = null; }
      else if (pair("grass", "volt")) { react("活性"); fx("react-bloom", "grass", 1); e.quickT = 12; e.aura = null; }
      else setAura(e, el as El);
    } else if (AURA_ELS.includes(el as El)) setAura(e, el as El, h.strong ? 9 : 7);
  }
  if (h.kb && !e.boss && !e.def.dummy && e.alive) { const d = e.pos.clone().sub(g.posOfPid(h.pid)); d.y = 0; d.normalize(); e.pos.addScaledVector(d, h.kb); }
  const defMul = (h.lvl + 100) / (h.lvl + 100 + (e.lvl + 100) * (1 - (e.defT > 0 ? e.defDown : 0)));
  const dmg = (h.atk * h.mv + flat) * (1 + h.bonus + (g.enemyBonus?.(e, h) || 0)) * (h.crit ? 1 + h.cd + ((h as any).cdAdd || 0) : 1) * defMul * resMul(e, el) * amp * (amp > 1 ? 1 + emA(h.em) + h.rb : 1) * (g.enemyTakenMul?.(e) || 1);
  e.lastHit = { src: h.src, cat: h.cat, tag: h.tag };
  g.damageEnemy(e, dmg, !!h.crit, el, label, h.src);
}
function physRes(e: Enemy) { return (e.def.res || 0.1) - (e.physT > 0 ? e.physDown : 0); }
export function resMul(e: Enemy, el: DmgEl) {
  let r = el === "phys" ? physRes(e) : (e.def.res || 0.1) + (e.innate === el ? 0.3 : 0) - (e.resT > 0 ? e.resdown : 0) - (e.resEl[el]?.v || 0);
  return r < 0 ? 1 - r / 2 : 1 - r;
}
export function nearestEnemy(g: Game, pos: THREE.Vector3, r: number, exclude?: Set<Enemy>) {
  let best: Enemy | null = null, bd = r * r;
  for (const e of g.enemies.values()) { if (!e.alive || exclude?.has(e)) continue; const dx = e.pos.x - pos.x, dz = e.pos.z - pos.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = e; } }
  return best;
}
export function faceToward(g: Game, r = 7) { const p = g.player, e = nearestEnemy(g, p.pos, r); if (e) p.face = Math.atan2(e.pos.x - p.pos.x, e.pos.z - p.pos.z); return e; }
// enemy AI (authority) --------------------------------------------------------
export function updateEnemy(g: Game, e: Enemy, dt: number) {
  if (!e.alive) return;
  if (e.aura && e.aura.t < 900) { e.aura.t -= dt; if (e.aura.t <= 0) e.aura = null; }
  if (e.innate && !e.aura) { e.innateCd -= dt; if (e.innateCd <= 0) e.aura = { el: e.innate, t: 999 }; }
  if (e.resT > 0) e.resT -= dt; if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slow = 0; }
  e.quickT = Math.max(0, e.quickT - dt); e.physT = Math.max(0, e.physT - dt); e.defT = Math.max(0, e.defT - dt); e.condT = Math.max(0, e.condT - dt); if (e.condT <= 0) e.cond = 0;
  for (const k in e.resEl) { e.resEl[k].t -= dt; if (e.resEl[k].t <= 0) delete e.resEl[k]; }
  for (const d of e.dots) { d.t -= dt; d.tick -= dt; if (d.tick <= 0) { d.tick = 0.6; g.damageEnemy(e, d.dmg * 0.5, false, d.el as DmgEl, "", d.src, true); } }
  e.dots = e.dots.filter((d) => d.t > 0);
  if (!e.alive) return;
  if (e.frozen > 0) { e.frozen -= dt; return; }
  if (g.enemyHeld?.(e)) return;
  // 切り上げられて浮いている（ゆっくり落ちてくる）
  const fe = e as any; if (fe.floatT > 0) { fe.floatT -= dt; const age = fe.floatMax - fe.floatT; e.pos.y = fe.floatBase + (age < 0.3 ? 3 * (age / 0.3) : 3 * Math.max(0, fe.floatT) / (fe.floatMax - 0.3)); return; }
  if (e.def.dummy) { e.hp = e.maxHp; return; }
  const spd = e.def.spd * (e.slow ? e.slow : 1) * (e.boss && e.hp < e.maxHp * 0.5 ? 1.25 : 1);
  const decoy = g.decoyNear(e.pos, 10);
  const tp = decoy ? { pos: decoy.pos, d: e.pos.distanceToSquared(decoy.pos), pid: 0 } : g.nearestPlayer(e.pos);
  e.stateT += dt; e.atkCd -= dt * (e.boss && e.hp < e.maxHp * 0.5 ? 1.4 : 1);
  const aggro = e.boss ? 28 : 15;
  const ground = (x: number, z: number) => e.groundFn(x, z);
  const step = (tx: number, tz: number, s: number) => { const dx = tx - e.pos.x, dz = tz - e.pos.z, l = Math.hypot(dx, dz); if (l < 0.05) return; e.face = Math.atan2(dx, dz); const k = Math.min(l, s * dt) / l; const nx = e.pos.x + dx * k, nz = e.pos.z + dz * k, ny = ground(nx, nz); if (ny > -50 && Math.abs(ny - e.pos.y) < 2.5 + s * dt) { e.pos.x = nx; e.pos.z = nz; e.pos.y = ny; } };
  if (e.state === "return") { step(e.home.x, e.home.z, spd * 1.5); e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.3 * dt); if (e.pos.distanceTo(e.home) < 1) e.state = "idle"; return; }
  if (!tp || tp.d > aggro * aggro || (!e.arena && e.pos.distanceToSquared(e.home) > 45 * 45)) {
    if (e.state !== "idle") { e.state = e.arena ? "idle" : "return"; e.stateT = 0; }
    if (e.state === "idle" && e.body !== "golem" && Math.sin(g.now * 0.7 + e.id) > 0.92) step(e.home.x + Math.sin(e.id) * 3, e.home.z + Math.cos(e.id) * 3, spd * 0.4);
    return;
  }
  const t = tp.pos, d = Math.sqrt(tp.d);
  if (e.state === "wind") {
    e.face = Math.atan2(t.x - e.pos.x, t.z - e.pos.z);
    if (e.stateT >= (e.boss ? 0.65 : 0.5)) { enemyStrike(g, e, t); e.state = "recover"; e.stateT = 0; }
    return;
  }
  if (e.state === "recover") { if (e.stateT > 0.7) { e.state = "chase"; e.stateT = 0; } return; }
  e.state = "chase";
  const want = e.def.atkKind === "shoot" || e.def.atkKind === "cast" ? Math.min(e.def.range * 0.8, 9) : e.def.range * 0.8;
  if (d > want) step(t.x, t.z, spd);
  else if (e.def.atkKind === "shoot" && d < 4) step(e.pos.x - (t.x - e.pos.x), e.pos.z - (t.z - e.pos.z), spd * 0.7);
  else e.face = Math.atan2(t.x - e.pos.x, t.z - e.pos.z);
  if (d <= e.def.range + 0.5 && e.atkCd <= 0) { e.state = "wind"; e.stateT = 0; e.atkCd = e.def.cd * (0.85 + Math.random() * 0.3); e.moves++; if (e.boss || e.def.atkKind === "cast") g.telegraph(e, t); }
}
function enemyStrike(g: Game, e: Enemy, t: THREE.Vector3) {
  const d = e.def, el = d.atkEl, s = d.scale;
  let kind = d.atkKind;
  if (e.boss) kind = (["smash", "shoot", "cast"] as const)[e.moves % 3];
  if (kind === "lunge") { const dir = t.clone().sub(e.pos).setY(0).normalize(); e.pos.addScaledVector(dir, Math.min(2.2, e.pos.distanceTo(t) - 0.6)); g.enemyAttack(e, e.pos, 1.6 * Math.max(1, s * 0.8), 1.0, el, impactOf(e)); }
  else if (kind === "smash") { const fx = Math.sin(e.face), fz = Math.cos(e.face), c = e.pos.clone().add(new THREE.Vector3(fx * 1.2 * s, 0, fz * 1.2 * s)); g.fxAt("hit-spark", c, el === "phys" ? "phys" : el, 1.2 * Math.max(1, s * 0.6)); if (e.boss) { g.fxAt("sigil-burst", c, el, 1.6); g.shake(0.3); } g.enemyAttack(e, c, (e.boss ? 4.5 : 2.2), e.boss ? 1.4 : 1.2, el, smashImpact(e)); }
  else if (kind === "shoot") { const n = e.boss ? 5 : 1; for (let i = 0; i < n; i++) { const a = Math.atan2(t.x - e.pos.x, t.z - e.pos.z) + (i - (n - 1) / 2) * 0.25; g.enemyProjectile(e, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), el); } }
  else if (kind === "cast") { const c = t.clone(); g.later(0.5, () => { g.fxAt("sigil-burst", c, el, e.boss ? 1.4 : 0.9); g.enemyAttack(e, c, e.boss ? 4 : 2.6, e.boss ? 1.6 : 1.3, el, impactOf(e)); }); }
}
export const elColor = (el: DmgEl) => EL_INFO[el].color;
export { clamp, angDiff };
