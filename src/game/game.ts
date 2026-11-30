import * as THREE from "three";
import { Gfx, QUALITY } from "../gfx/renderer";
import { WorldView, CH, addCollider } from "../gfx/worldview";
import { FxSystem, type FxOpts } from "../gfx/fx";
import { PlayerActor, dirFor } from "./actor";
import { Member } from "./member";
import { Enemy } from "./enemy";
import { applyHit, updateEnemy, reactBase, type Hit } from "./combat";
import * as KIT from "./kits";
import * as KIT2 from "./kits2";
import * as KIT3 from "./kits3";
import * as KIT4 from "./kits4";
import * as KIT5 from "./kits5";
import { worldElement, updateWorldFx } from "./worldfx";
import { S, persist, markDirty, addItem, has, MODE } from "./state";
import { initWorld, POIS, byId, START, type Poi } from "../world/worldgen";
import { heightAt, regionAt, SEA, HALF } from "../world/terrain";
import { EL_INFO, type DmgEl } from "../data/elements";
import { DROP_FAMILY } from "../data/items";
import { enemyById } from "../data/enemies";
import { bus } from "../core/events";
import { clamp, lerp, dist2, Rng } from "../core/math";
import { addAR, worldLevel, rollRelic } from "./progression";
import { FR, buildAtlas, FW, FH } from "../gfx/charsprite";
import { Billboard } from "../gfx/billboard";
import { charById } from "../data/characters";
import { questOnEvent, dailyEvent } from "./quests";
import { CHARS } from "../data/characters";
import { WEAPONS } from "../data/weapons";
import { REACT_LIST, type El as ElT } from "../data/elements";
import { CARDS, cardById } from "../data/cards";
import { EXTRA } from "./stats";

export interface Proj { pos: THREE.Vector3; vel: THREE.Vector3; hit: Hit; life: number; r: number; pierce: boolean; hitIds: Set<number>; fx: any; home?: Enemy | null; aoe?: number }
export interface Field { pos: THREE.Vector3; r: number; t: number; tick: number; every: number; onTick: (f: Field) => void; follow?: boolean; off?: number[]; fxName?: string; el?: DmgEl; fxEvery?: number; fxT?: number; fxScale?: number }
export interface Input { mx: number; my: number; sprint: boolean; atkHeld: boolean; atkTap: boolean; atkHold: boolean; eTap: boolean; eHold: boolean; eHeld: boolean; qTap: boolean; jump: boolean; atkRelease: boolean; dodge: boolean; sprintHold: boolean; gadget: boolean; camDX: number; camDY: number; zoom: number }
export interface Num { x: number; y: number; z: number; text: string; color: string; t: number; big: boolean }
export class RemotePlayer {
  bb: Billboard; charId = ""; pos = new THREE.Vector3(); target = new THREE.Vector3(); face = 0; f = 0; mode = "ground"; name = "友達"; hp = 1; members: string[] = [];
  constructor(public scene: THREE.Scene, id: string) { this.bb = new Billboard(buildAtlas(id, charById(id).look, charById(id).weapon), FW, FH); scene.add(this.bb.root); scene.add(this.bb.shadow); this.charId = id; }
  setChar(id: string) { if (id === this.charId || !charById(id)) return; this.bb.dispose(); this.bb = new Billboard(buildAtlas(id, charById(id).look, charById(id).weapon), FW, FH); this.scene.add(this.bb.root); this.scene.add(this.bb.shadow); this.charId = id; }
  render(dt: number, yaw: number, tint: THREE.Color) {
    this.pos.lerp(this.target, Math.min(1, dt * 10));
    const { dir, flip } = dirFor(this.face, yaw); const row = this.mode === "climb" ? 1 : dir;
    this.bb.setFrame(this.f, row, row === 2 ? flip : false); this.bb.root.position.copy(this.pos); this.bb.face(yaw, tint);
    this.bb.shadow.position.set(this.pos.x, Math.max(heightAt(this.pos.x, this.pos.z), SEA) + 0.06, this.pos.z);
  }
  dispose() { this.bb.dispose(); }
}
export class Game {
  gfx: Gfx; view: WorldView; fx = new FxSystem(64); player: PlayerActor; members: Member[] = []; active = 0;
  enemies = new Map<number, Enemy>(); projs: Proj[] = []; eprojs: { pos: THREE.Vector3; vel: THREE.Vector3; dmg: number; el: DmgEl; life: number; fx: any; local: boolean }[] = []; fields: Field[] = [];
  timers: { t: number; f: () => void }[] = []; nums: Num[] = []; tele: { mesh: THREE.Mesh; t: number; max: number }[] = [];
  camYaw = 0; camPitch = 0.42; camDist = 11; camT = new THREE.Vector3(); shakeT = 0;
  input: Input = { mx: 0, my: 0, sprint: false, atkHeld: false, atkTap: false, atkHold: false, eTap: false, eHold: false, eHeld: false, qTap: false, jump: false, atkRelease: false, dodge: false, sprintHold: false, gadget: false, camDX: 0, camDY: 0, zoom: 0 };
  now = 0; hour = 9; stats = { reacts: 0 }; eclipse = 0; evMove = 0; partyDmgT = 0; partyDmgV = 0; buffAtk = 0; buffAtkVal = 0; shield = 0; shieldT = 0; switchCd = 0;
  combo = 0; comboT = 0; atkT = 0; atkFrameT = 0; atkQueued = false; holdT = 0; charging = false; burstLock = 0;
  pid = 1; role: "solo" | "host" | "guest" = "solo"; net: any = null; remotes = new Map<number, RemotePlayer>(); netEcho = false;
  chestObjs = new Map<string, THREE.Object3D>(); shardObjs = new Map<string, THREE.Mesh>(); interactables: { id: string; label: string; act: () => void; d: number }[] = [];
  arena: null | { kind: string; id: string; lv: number; waves: string[][]; wave: number; t: number; center: THREE.Vector3; ret: THREE.Vector3; mesh: THREE.Object3D; elvl: number; done: boolean; tlimit: number } = null;
  trial: null | { key: string; name: string; n: number; need: number; els: [ElT, ElT] } = null;
  ev: null | { floor: number; picks: string[]; special: Set<string>; vampCd: number } = null;
  bossActive: Enemy | null = null; paused = false; dialogOpen = false; spawnT = 0; saveT = 0; netT = 0; lastWpCheck = 0; dead = false;
  private telePool: THREE.Mesh[] = []; npcs: { id: string; bb: Billboard; x: number; z: number; face: number }[] = [];
  constructor(canvas: HTMLCanvasElement) {
    initWorld();
    this.gfx = new Gfx(canvas);
    this.gfx.tilt = S.settings.tilt; this.gfx.setQuality(S.settings.quality as any);
    this.view = new WorldView(this.gfx.scene);
    this.gfx.scene.add(this.fx.group);
    this.applyQuality();
    if ((!S.pos.x && !S.pos.z) || !S.flags.v03) { S.pos = { x: START.x, y: heightAt(START.x, START.z), z: START.z }; S.flags.v03 = 1; }
    this.player = new PlayerActor(this.gfx.scene, S.party[0]);
    this.player.pos.set(S.pos.x, heightAt(S.pos.x, S.pos.z), S.pos.z); this.player.stamMax = S.stamMax; this.player.stamina = S.stamMax;
    this.player.onPlungeLand = () => { bus.emit("voice", "plunge", this.cur.id); KIT.plungeAttack(this, this.cur, this.player.fallStartY - this.player.pos.y); }; this.player.onDrown = () => this.wipe("溺れてしまった…");
    this.camYaw = 0; this.player.face = Math.PI; this.camT.copy(this.player.pos);
    this.buildParty();
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.6, depthWrite: false })); m.visible = false; m.renderOrder = 3; this.gfx.scene.add(m); this.telePool.push(m); }
    for (const p of POIS) if (p.type === "shard" && !S.shards[p.id]) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), new THREE.MeshBasicMaterial({ color: 0x9af0ff })); m.position.set(p.x, p.y, p.z); m.visible = false; this.gfx.scene.add(m); this.shardObjs.set(p.id, m); }
    for (const q of POIS) if (q.type === "npc") { const bb = new Billboard(buildAtlas(q.id, q.data.look, "none" as any), FW, FH); bb.root.position.set(q.x, q.y, q.z); bb.shadow.position.set(q.x, q.y + 0.06, q.z); this.gfx.scene.add(bb.root, bb.shadow); this.npcs.push({ id: q.id, bb, x: q.x, z: q.z, face: 0 }); addCollider({ x: q.x, z: q.z, r: 0.5 }); }
    bus.on("chars", () => { if (this.trial) return; const ids = this.myParty().filter((id) => S.chars[id]); if (ids.join() !== this.members.map((m) => m.id).join()) this.buildParty(); else this.members.forEach((m) => m.refresh()); });
    bus.on("daily", (k: string, n: number) => dailyEvent(k, n));
    bus.on("reaction", (name: string, pid: number) => this.onReaction(name, pid));
    bus.on("kill", (e: Enemy) => {
      const lh = e.lastHit; const mc = this.members.find((x) => x.id === "mc");
      if (mc && lh?.src === "mc" && lh.cat === "skill" && mc.pOn(1) && (mc.st2.regenCd || 0) < this.now) { mc.st2.regenCd = this.now + 5; mc.st2.regenUntil = this.now + 5; }
      for (const B of KIT.K.blades) if (B.m.cOn(2) && B.add < 7) { B.add += 2.5; B.t += 2.5; }
    });
    bus.on("froze", (e: Enemy, h: Hit) => { const ren = this.members.find((x) => x.id === "ren"); if (h.tag === "renE" && ren?.pOn(1)) KIT.particles(this, e.pos, "frost", 2); });
  }
  applyQuality() { const Q = QUALITY[this.gfx.q]; this.view.near = Q.near; this.view.grassN = Q.grass; }
  get cur() { return this.members[this.active]; }
  myParty() { return this.role === "solo" ? S.party.slice(0, 4) : S.party.slice(0, 2); }
  buildParty() {
    const ids = this.myParty().filter((id) => S.chars[id]); const old = new Map(this.members.map((m) => [m.id, m]));
    this.members = ids.map((id) => { const m = old.get(id); if (m) { m.party = ids; m.refresh(); return m; } return new Member(id, ids); });
    this.active = clamp(this.active, 0, this.members.length - 1); if (this.cur.dead) this.active = Math.max(0, this.members.findIndex((m) => !m.dead));
    this.player.setChar(this.cur.id); bus.emit("party");
  }
  // ---------------- helpers used by combat ----------------
  later(t: number, f: () => void) { this.timers.push({ t, f }); }
  shake(a: number) { this.shakeT = Math.max(this.shakeT, a); }
  fxAt(name: string, pos: THREE.Vector3, el: DmgEl | string | null, scale = 1, flip = false, o: FxOpts = {}) {
    this.fx.spawn(name, pos, { el, scale, flip, ...o });
    if (this.net && !this.netEcho && !o.vel) this.net.send({ t: "fx", n: name, p: [pos.x, pos.y, pos.z], e: el, s: scale, f: flip });
  }
  enemiesNear(pos: THREE.Vector3, r: number) { const out: Enemy[] = []; for (const e of this.enemies.values()) if (e.alive && dist2(e.pos.x, e.pos.z, pos.x, pos.z) < (r + e.radius) ** 2 && Math.abs(e.pos.y - pos.y) < 6 + r) out.push(e); return out; }
  aoe(pos: THREE.Vector3, r: number, f: (e: Enemy) => void) { for (const e of this.enemiesNear(pos, r)) f(e); }
  sendHit(e: Enemy, h: Hit) {
    this.elementAt(e.pos, h.el, 1.5, h);
    if (this.ev?.special.has("vamp") && this.now - this.ev.vampCd > 1) { this.ev.vampCd = this.now; const m = this.cur; if (!m.dead) m.hp = Math.min(m.st.hp, m.hp + m.st.hp * 0.015); }
    if (this.role === "guest") { this.net?.send({ t: "hit", id: e.id, h }); e.hurtFlash = 0.15; }
    else applyHit(this, e, h);
    if (h.pid === this.pid && h.src === this.cur.id) KIT2.onHit(this, e, h);
    if (h.pid === this.pid) { KIT3.onHit3(this, e, h); KIT4.onHit4(this, e, h); KIT5.onHit5(this, e, h); }
  }
  rollCrit(e: Enemy, h: Hit) { if ((h as any).fc) return true; const frost = e.aura?.el === "frost" || e.frozen > 0; return Math.random() < h.cr + (frost ? (h as any).frostCr || 0 : 0) + KIT2.critAdd(this, e, h); }
  hitCircle(c: THREE.Vector3, r: number, h: Hit) { let n = 0; for (const e of this.enemiesNear(c, r)) { this.sendHit(e, { ...h, crit: this.rollCrit(e, h) }); n++; } this.elementAt(c, h.el, r, h); return n; }
  hitArc(c: THREE.Vector3, face: number, r: number, arc: number, h: Hit) {
    let n = 0; const fx = Math.sin(face), fz = Math.cos(face);
    for (const e of this.enemiesNear(c, r)) { const dx = e.pos.x - c.x, dz = e.pos.z - c.z, l = Math.hypot(dx, dz) || 1; if ((dx * fx + dz * fz) / l > Math.cos(arc) || l < 1) { this.sendHit(e, { ...h, crit: this.rollCrit(e, h) }); n++; this.fxAt("hit-spark", e.pos.clone().setY(e.pos.y + 0.9), h.el, 0.8); } }
    this.elementAt(c.clone().add(new THREE.Vector3(fx * r * 0.6, 0, fz * r * 0.6)), h.el, r * 0.6, h);
    if (n) this.hitStop(0.04);
    return n;
  }
  hitCapsule(a: THREE.Vector3, b: THREE.Vector3, r: number, h: Hit) {
    let n = 0; const ab = b.clone().sub(a); const L = ab.lengthSq() || 1;
    for (const e of this.enemies.values()) { if (!e.alive) continue; const t = clamp(e.pos.clone().sub(a).dot(ab) / L); const q = a.clone().addScaledVector(ab, t); if (dist2(q.x, q.z, e.pos.x, e.pos.z) < (r + e.radius) ** 2) { this.sendHit(e, { ...h, crit: Math.random() < h.cr }); n++; } }
    return n;
  }
  hitStopT = 0; hitStop(t: number) { this.hitStopT = Math.max(this.hitStopT, t); }
  shoot(m: Member, from: THREE.Vector3, tgt: Enemy | null, speed: number, h: Hit, o: { r?: number; scale?: number; aoe?: number; pierce?: boolean; life?: number; [k: string]: any } = {}, onHit?: () => void) {
    const dir = tgt ? tgt.pos.clone().add(new THREE.Vector3(0, tgt.body === "wisp" ? 1.3 * tgt.def.scale : 0.7 * tgt.def.scale, 0)).sub(from).normalize() : new THREE.Vector3(Math.sin(this.player.face), 0, Math.cos(this.player.face));
    this.shootDir(m, from, dir, speed, h, o, onHit, tgt);
  }
  shootDir(m: Member, from: THREE.Vector3, dir: THREE.Vector3, speed: number, h: Hit, o: { r?: number; scale?: number; aoe?: number; pierce?: boolean; life?: number; fx?: string; fxEl?: string | null; [k: string]: any } = {}, onHit?: () => void, home: Enemy | null = null) {
    const vel = dir.clone().multiplyScalar(speed);
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)), flip = vel.dot(right) < 0;
    const fn = o.fx || "orb", fe = o.fxEl !== undefined ? o.fxEl : h.el;
    const f = this.fx.spawn(fn, from, { el: fe, scale: o.scale || 1, loop: true, life: o.life || 1.2, flip, vel, dirFromVel: !!o.directional });
    if (this.net && !this.netEcho) this.net.send({ t: "proj", p: [from.x, from.y, from.z], v: [vel.x, vel.y, vel.z], e: fe, s: o.scale || 1, l: o.life || 1.2, n: fn });
    this.projs.push({ pos: from.clone(), vel, hit: h, life: o.life || 1.2, r: o.r || 0.6, pierce: !!o.pierce, hitIds: new Set(), fx: f, home, aoe: o.aoe, ...(onHit ? { onHit } : {}) } as any);
  }
  addField(f: Field) { this.fields.push(f); }
  pullEnemies(c: THREE.Vector3, r: number, k: number) { if (this.role === "guest") { this.net?.send({ t: "pull", c: [c.x, c.y, c.z], r, k }); return; } for (const e of this.enemiesNear(c, r)) { if (e.boss || e.def.dummy) continue; const d = c.clone().sub(e.pos); d.y = 0; const l = d.length(); if (l > 0.8) e.pos.addScaledVector(d, Math.min(k, l - 0.8) / l); } }
  gainEnergy(n: number, m: Member | null, particle = false) {
    for (const x of this.members) { if (x.dead) continue; const same = m && x.def.el === m.def.el ? 1.3 : 1, on = x === this.cur ? 1 : 0.6; x.energy = Math.min(x.maxEnergy, x.energy + n * same * on * (x.st.er + KIT2.erBonus(x) + KIT4.erBonus4(x) + KIT5.erBonus5(x))); }
    if (particle && m) this.fxAt("mote", this.player.pos.clone().setY(this.player.pos.y + 1.6), m.def.el, 1.2, false, { life: 0.5, loop: true });
  }
  healParty(v: number, pid: number, src?: Member) { if (pid !== this.pid) { this.net?.send({ t: "heal", v, to: pid }); return; } const hb = src ? 1 + src.st.heal : 1; for (const m of this.members) if (!m.dead) m.hp = Math.min(m.st.hp, m.hp + m.st.hp * v * hb); this.num(this.player.pos, "+" + Math.round(this.cur.st.hp * v * hb), "#8aff8a", false); }
  healActive(v: number, src: Member, flat = 0) { const m = this.cur; if (m.dead) return; const amt = ((src.st.hp * 0.3 + m.st.hp * 0.7) * v + flat) * (1 + src.st.heal); m.hp = Math.min(m.st.hp, m.hp + amt); this.num(this.player.pos, "+" + Math.round(amt), "#8aff8a", false); }
  addShield(v: number, pid: number) { if (pid !== this.pid) { this.net?.send({ t: "shield", v, to: pid }); return; } this.addShieldAbs(this.cur.st.hp * v, 12); }
  addShieldAbs(v: number, t: number) { this.shield = Math.max(this.shield, v); this.shieldT = t; this.fxAt("ward", this.player.pos, this.cur.def.el, 1.2, false, { follow: this.player.bb.root, loop: true, life: Math.min(t, 6) }); }
  posOfPid(pid: number) { if (pid === this.pid) return this.player.pos; return this.remotes.get(pid)?.pos || this.player.pos; }
  nearestPlayer(p: THREE.Vector3): { pos: THREE.Vector3; d: number; pid: number } | null {
    let best: any = null;
    const consider = (pos: THREE.Vector3, pid: number, dead: boolean) => { if (dead) return; const d = dist2(pos.x, pos.z, p.x, p.z) + (pos.y - p.y) ** 2 * 0.3; if (!best || d < best.d) best = { pos, d, pid }; };
    consider(this.player.pos, this.pid, this.dead || this.player.mode === "dead");
    for (const [pid, r] of this.remotes) consider(r.pos, pid, r.hp <= 0);
    return best;
  }
  telegraph(e: Enemy, t: THREE.Vector3) {
    const kind = e.boss ? (["smash", "shoot", "cast"] as const)[e.moves % 3] : e.def.atkKind;
    if (kind === "shoot" || kind === "lunge") return;
    const c = kind === "cast" ? t.clone() : e.pos.clone().add(new THREE.Vector3(Math.sin(e.face) * 1.2 * e.def.scale, 0, Math.cos(e.face) * 1.2 * e.def.scale));
    const r = kind === "cast" ? (e.boss ? 4 : 2.6) : e.boss ? 4.5 : 2.2;
    this.showTele(c, r, kind === "cast" ? 1.1 : 0.65);
    if (this.net && !this.netEcho) this.net.send({ t: "tele", p: [c.x, c.y, c.z], r, d: kind === "cast" ? 1.1 : 0.65 });
  }
  showTele(c: THREE.Vector3, r: number, dur: number) { const m = this.telePool.find((x) => !x.visible); if (!m) return; m.visible = true; m.position.set(c.x, (this.arena ? this.arena.center.y : heightAt(c.x, c.z)) + 0.12, c.z); m.scale.setScalar(r); this.tele.push({ mesh: m, t: 0, max: dur }); }
  enemyAttack(e: Enemy, c: THREE.Vector3, r: number, mult: number, el: DmgEl, impact = 1) {
    const dmg = e.atk * mult * (e.slowT > 0 ? 0.7 : 1) * KIT5.enemyAtkMul5(e);
    for (const d of KIT.K.decoys) if (dist2(d.pos.x, d.pos.z, c.x, c.z) < (r + 0.6) ** 2) d.hp -= dmg;
    this.checkPlayerHit(c, r, dmg, el, e.lvl, impact);
    if (this.net) this.net.send({ t: "eatk", c: [c.x, c.y, c.z], r, dmg, el, lvl: e.lvl, im: impact });
  }
  checkPlayerHit(c: THREE.Vector3, r: number, dmg: number, el: DmgEl, lvl: number, impact = 1) { const p = this.player.pos; if (dist2(p.x, p.z, c.x, c.z) < (r + 0.4) ** 2 && Math.abs(p.y - c.y) < 3 + r * 0.3) this.hurt(dmg, el, lvl, impact, c); }
  decoyNear(pos: THREE.Vector3, r: number) { let best: KIT.Decoy | null = null, bd = r * r; for (const d of KIT.K.decoys) { const dd = dist2(d.pos.x, d.pos.z, pos.x, pos.z); if (dd < bd) { bd = dd; best = d; } } return best || KIT.KIT_HOOKS.taunt?.(pos, r) || null; }
  teamAtkT = 0; teamMoveT = 0; shieldEl: DmgEl | null = null; staggerT = 0;
  label(pos: THREE.Vector3, text: string, color: string, small = false) { this.nums.push({ x: pos.x, y: pos.y + (small ? 2.2 : 2.8), z: pos.z, text, color, t: 0, big: !small }); }
  // ---------- 元素粒子・結晶・種 ----------
  parts: { pos: THREE.Vector3; el: ElT; t: number; fx: any }[] = [];
  crystals: { pos: THREE.Vector3; el: ElT; t: number; mesh: THREE.Mesh; v: number }[] = [];
  seeds: { pos: THREE.Vector3; t: number; mesh: THREE.Mesh; h: Hit }[] = [];
  spawnParticle(pos: THREE.Vector3, el: ElT) { if (this.parts.length > 30) return; const fx = this.fx.spawn("mote", pos, { el, scale: 1.4, loop: true, life: 99 }); this.parts.push({ pos: pos.clone(), el, t: 0, fx }); }
  dropCrystal(pos: THREE.Vector3, el: ElT, h: Hit) {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), new THREE.MeshBasicMaterial({ color: EL_INFO[el].color })); mesh.position.copy(pos).setY(pos.y + 0.6); this.gfx.scene.add(mesh);
    this.crystals.push({ pos: pos.clone(), el, t: 15, mesh, v: reactBase(h.lvl) * 1.6 * (1 + (4.44 * h.em) / (h.em + 1400)) });
  }
  spawnSeed(pos: THREE.Vector3, h: Hit) {
    if (this.seeds.length >= 5) { const s = this.seeds.shift()!; this.burstSeed(s, "grass"); }
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0x8ad84a })); mesh.position.copy(pos).setY(pos.y + 0.4); this.gfx.scene.add(mesh);
    this.seeds.push({ pos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)), t: 6, mesh, h });
  }
  burstSeed(s: { pos: THREE.Vector3; mesh: THREE.Mesh; h: Hit }, kind: "grass" | "fire" | "volt") {
    s.mesh.removeFromParent(); const rb = reactBase(s.h.lvl) * (1 + (16 * s.h.em) / (s.h.em + 2000) + s.h.rb);
    if (this.role === "guest") return;
    if (kind === "grass") { this.fxAt("react-bloom", s.pos, "grass", 1.2); for (const e of this.enemiesNear(s.pos, 3)) this.damageEnemy(e, rb * 2, false, "grass", "", s.h.src, true); }
    if (kind === "fire") { this.fxAt("starfall", s.pos, "fire", 0.7); this.label(s.pos, "火の実", "#ffb06a"); bus.emit("reaction", "火の実", s.h.pid); for (const e of this.enemiesNear(s.pos, 5)) this.damageEnemy(e, rb * 3, false, "grass", "", s.h.src, true); }
    if (kind === "volt") { const e = KIT.K && [...this.enemies.values()].filter((x) => x.alive).sort((a, b) => a.pos.distanceToSquared(s.pos) - b.pos.distanceToSquared(s.pos))[0]; this.label(s.pos, "雷の実", "#d0a0ff"); bus.emit("reaction", "雷の実", s.h.pid); if (e) { this.fx.spawn("orb", s.pos, { el: "grass", scale: 1, loop: true, life: 0.3, vel: e.pos.clone().sub(s.pos).multiplyScalar(3) }); this.later(0.3, () => this.damageEnemy(e, rb * 3, false, "grass", "", s.h.src, true)); } }
  }
  updateParts(dt: number) {
    const p = this.player;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const q = this.parts[i]; q.t += dt;
      if (q.t > 0.5) { const tg = p.pos.clone().setY(p.pos.y + 1); const d = tg.clone().sub(q.pos); const l = d.length(); q.pos.addScaledVector(d, Math.min(1, (12 * dt) / Math.max(0.01, l))); if (l < 0.8 || q.t > 6) { this.gainParticle(q.el); q.fx?.kill(); this.parts.splice(i, 1); continue; } }
      if (q.fx) q.fx.mesh.position.copy(q.pos);
    }
    for (let i = this.crystals.length - 1; i >= 0; i--) {
      const c = this.crystals[i]; c.t -= dt; c.mesh.rotation.y += dt * 2;
      if (dist2(c.pos.x, c.pos.z, p.pos.x, p.pos.z) < 2.2 && Math.abs(c.pos.y - p.pos.y) < 2) { this.addShieldAbs(c.v, 15); this.shieldEl = c.el; this.label(p.pos, "宝殻シールド", EL_INFO[c.el].color, true); c.mesh.removeFromParent(); this.crystals.splice(i, 1); continue; }
      if (c.t <= 0) { c.mesh.removeFromParent(); this.crystals.splice(i, 1); }
    }
    for (let i = this.seeds.length - 1; i >= 0; i--) { const s = this.seeds[i]; s.t -= dt; s.mesh.scale.setScalar(1 + Math.sin(this.now * 8) * 0.1); if (s.t <= 0) { this.seeds.splice(i, 1); this.burstSeed(s, "grass"); } }
  }
  gainParticle(el: ElT) {
    for (const x of this.members) { if (x.dead) continue; const base = x.def.el === el ? 3 : 1; const on = x === this.cur ? 1 : 0.6; x.energy = Math.min(x.maxEnergy, x.energy + base * on * (x.st.er + KIT2.erBonus(x) + KIT4.erBonus4(x) + KIT5.erBonus5(x))); }
    KIT2.onParticle(this); KIT3.onParticle3(this);
  }
  enemyProjectile(e: Enemy, dir: THREE.Vector3, el: DmgEl) {
    const from = e.pos.clone().add(new THREE.Vector3(0, e.body === "wisp" ? 1.3 * e.def.scale : 1, 0)), vel = dir.clone().multiplyScalar(e.boss ? 13 : 11);
    const dmg = e.atk * (e.boss ? 0.9 : 0.85);
    this.spawnEProj(from, vel, dmg, el, true);
    if (this.net) this.net.send({ t: "eproj", p: [from.x, from.y, from.z], v: [vel.x, vel.y, vel.z], dmg, el });
  }
  spawnEProj(from: THREE.Vector3, vel: THREE.Vector3, dmg: number, el: DmgEl, local: boolean) {
    const f = this.fx.spawn("orb", from, { el: el === "phys" ? "smoke" : el, scale: 0.8, loop: true, life: 2, vel });
    this.eprojs.push({ pos: from.clone(), vel, dmg, el, life: 2, fx: f, local });
  }
  hurt(raw: number, el: DmgEl, lvl: number, impact = 1, from?: THREE.Vector3) {
    const p = this.player, m = this.cur;
    if (p.invuln > 0 || m.dead || this.burstLock > 0) return;
    const def = m.st.def * (m.st2.defBuffT > this.now ? 1.25 : 1);
    let dmg = raw * (1 - def / (def + 5 * lvl + 500));
    if (m.id === "mc" && m.cOn(4) && KIT.K.ch) dmg *= 0.9;
    dmg = KIT2.dmgTaken(this, m, dmg, el); dmg = KIT3.dmgTaken3(this, dmg); dmg = KIT4.dmgTaken4(this, m, dmg, el);
    if (this.shield > 0) { const k = this.shieldEl && this.shieldEl === el ? 2.5 : 1; const a = Math.min(this.shield * k, dmg); this.shield -= a / k; dmg -= a; if (this.shield <= 0) { this.shieldT = 0; this.shieldEl = null; } }
    if (dmg <= 0) return;
    m.hp -= dmg; KIT5.onHurt5(this, m); p.hurtT = 0.25; p.invuln = 0.35; this.num(p.pos, Math.round(dmg) + "", "#ff6a6a", false); this.shake(0.12);
    // 中断耐性：攻撃の強さが耐性を上回るとよろける
    const poise = 1 + (this.shield > 0 ? 2 : 0) + (m.st2.poiseT > this.now ? 2 : 0) + KIT2.poiseBonus(this) + (KIT.KIT_HOOKS.poise4?.(this) || 0);
    if (impact > poise && from && p.mode === "ground") { const d = p.pos.clone().sub(from).setY(0); if (d.lengthSq() < 0.01) d.set(0, 0, 1); d.normalize(); p.pos.addScaledVector(d, 0.6 + impact * 0.25); p.collide(); this.staggerT = 0.45; p.hurtT = 0.45; this.atkT = 0; this.aiming = false; if (KIT.K.ch) KIT.K.ch.t = 9; }
    if (m.id === "ren" && m.cOn(4) && m.hp < m.st.hp * 0.2 && m.hp > 0 && (m.st2.c4cd || 0) < this.now) { m.st2.c4cd = this.now + 60; this.addShieldAbs(m.st.hp * 0.3, 20); this.shieldEl = "frost"; this.label(p.pos, "とっておきの策", "#9ae8ff"); }
    if (m.hp <= 0) this.memberDown();
    else this.hurtVoice(m, dmg, this.staggerT > 0);
  }
  private lowHpVoiced = new Set<string>();
  hurtVoice(m: Member, dmg: number, staggered: boolean) {
    const frac = m.hp / m.st.hp;
    if (frac > 0.5) this.lowHpVoiced.delete(m.id);
    if (frac < 0.3 && !this.lowHpVoiced.has(m.id)) { this.lowHpVoiced.add(m.id); bus.emit("voice", "low_hp", m.id); return; }
    bus.emit("voice", staggered || dmg > m.st.hp * 0.15 ? "hurt_heavy" : "hurt_light", m.id);
  }
  memberDown() {
    const m = this.cur; if (KIT2.revive(this, m)) return; m.hp = 0; m.dead = true; bus.emit("toast", `${m.def.name}が倒れた`); bus.emit("voice", "down", m.id); this.lowHpVoiced.delete(m.id);
    const next = this.members.findIndex((x) => !x.dead);
    if (next < 0) { this.wipe("全員倒れてしまった…"); return; }
    this.switchTo(next, true);
  }
  wipe(msg: string) {
    bus.emit("toast", msg);
    for (const m of this.members) { m.dead = false; m.hp = m.st.hp * 0.3; }
    this.player.stamina = this.player.stamMax;
    if (this.arena && this.role !== "solo") { this.player.pos.copy(this.arena.center).add(new THREE.Vector3(0, 0, 10)); this.player.mode = "ground"; return; }
    if (this.arena) { this.leaveArena(false); return; }
    const wp = this.nearestWaypoint(this.player.pos.x, this.player.pos.z) || byId.get("wp_beach")!;
    this.teleport(wp.x + 2, wp.z + 2);
  }
  nearestWaypoint(x: number, z: number) { let best: Poi | null = null, bd = Infinity; for (const p of POIS) if (p.type === "waypoint" && (S.wps[p.id] || p.id === "wp_beach")) { const d = dist2(x, z, p.x, p.z); if (d < bd) { bd = d; best = p; } } return best; }
  teleport(x: number, z: number) {
    if (this.arena) return;
    this.player.pos.set(x, heightAt(x, z), z); this.player.vel.set(0, 0, 0); this.player.mode = this.player.waterDeep(x, z) ? "swim" : "ground"; this.camT.copy(this.player.pos);
    for (const e of [...this.enemies.values()]) if (!e.arena && this.role !== "guest") this.removeEnemy(e);
    this.fxAt("beacon", this.player.pos, "water", 1);
  }
  num(pos: THREE.Vector3, text: string, color: string, big: boolean) { this.nums.push({ x: pos.x + (Math.random() - 0.5) * 0.6, y: pos.y + 1.8, z: pos.z, text, color, t: 0, big }); if (this.nums.length > 60) this.nums.shift(); }
  damageEnemy(e: Enemy, dmg: number, crit: boolean, el: DmgEl, label: string, src: string, dot = false) {
    if (!e.alive) return;
    dmg = Math.max(1, Math.round(dmg)); e.hp -= dmg; if (!dot) bus.emit("sfx", label ? "react" : "hit"); e.hurtFlash = dot ? 0.05 : 0.15;
    const col = EL_INFO[el].color; this.num(e.pos, dmg + "", crit ? "#ffe04a" : el === "phys" ? "#ffffff" : col, crit);
    if (label) { this.nums.push({ x: e.pos.x, y: e.pos.y + 2.6, z: e.pos.z, text: label, color: col, t: 0, big: true }); }
    if (this.net) this.net.send({ t: "dmg", id: e.id, d: dmg, c: crit, e: el, l: label });
    if (e.hp <= 0) this.killEnemy(e);
  }
  killEnemy(e: Enemy) {
    e.hp = 0; e.state = "dead"; this.fxAt("poof", e.pos, "smoke", e.def.scale);
    this.later(0.6, () => this.removeEnemy(e));
    this.rewardKill(e.def.id, e.lvl, e.pos);
    if (this.net) this.net.send({ t: "kill", id: e.id, def: e.def.id, lvl: e.lvl });
    if (e.camp && !e.arena) this.checkCamp(e.camp);
    if (e.bossId) this.bossDefeated(e.bossId, e);
    bus.emit("kill", e);
  }
  rewardKill(defId: string, lvl: number, pos?: THREE.Vector3) {
    const d = enemyById(defId), fam = DROP_FAMILY[d.drop], tier = lvl >= 40 ? 2 : lvl >= 20 ? 1 : 0, rng = Math.random;
    addItem("coin", Math.round((40 + lvl * 6) * (d.boss ? 12 : 1) * (1 + this.members.reduce((a, x) => a + x.passive("coin"), 0))));
    addItem(fam[tier], d.boss ? 4 : rng() < 0.6 ? 1 : 2); if (tier > 0 && rng() < 0.5) addItem(fam[tier - 1], 1); if (rng() < 0.08 + (d.boss ? 1 : 0)) addItem(fam[Math.min(2, tier + 1)], 1);
    addAR(d.boss ? 100 : 3); S.stats.kills++; if (!d.boss && Math.random() < 0.06) addItem("gem", 5);
    if (d.boss && d.el) addItem("gem_" + d.el, 2 + Math.floor(lvl / 25));
    if (d.boss) { for (let i = 0; i < 2; i++) rollRelic(new Rng(Date.now() + i), lvl >= 40 ? 5 : 4); addItem("gem", 40); addItem("exp3", 1); bus.emit("toast", "遺紋を手に入れた！"); dailyEvent("boss", 1); }
    if (d.body === "golem" || d.body === "wisp") dailyEvent("elite", 1);
    dailyEvent("kill", 1); this.gainEnergy(d.boss ? 10 : 2, null); markDirty();
    void pos;
  }
  removeEnemy(e: Enemy) { e.dispose(); this.enemies.delete(e.id); if (this.bossActive === e) this.bossActive = null; }
  // element puzzles ------------------------------------------------------------
  elementAt(pos: THREE.Vector3, el: DmgEl, r = 1.5, h?: Hit) {
    if (el !== "phys") worldElement(this, pos, el, r, h);
    if (el === "phys" || this.role === "guest") return;
    if (el === "fire" || el === "volt") for (let i = this.seeds.length - 1; i >= 0; i--) { const s = this.seeds[i]; if (dist2(s.pos.x, s.pos.z, pos.x, pos.z) < (r + 2) ** 2) { this.seeds.splice(i, 1); this.burstSeed(s, el); } }
    for (const p of POIS) {
      if (p.type !== "puzzle" || S.opened["puz" + p.id] || dist2(p.x, p.z, pos.x, pos.z) > 100) continue;
      const lit = (S.flags["lit_" + p.id] ||= [0, 0, 0]) as number[];
      (p.data.els as string[]).forEach((pe, i) => {
        const a = (i / 3) * Math.PI * 2, x = p.x + Math.cos(a) * 4, z = p.z + Math.sin(a) * 4;
        if (pe === el && !lit[i] && dist2(x, z, pos.x, pos.z) < (r + 1.6) ** 2) {
          lit[i] = 1; const o = this.view.poiObjs.get(p.id)?.getObjectByName("orb" + i) as THREE.Mesh; if (o) (o.material as THREE.MeshBasicMaterial).color.set(EL_INFO[el].color);
          this.fxAt("hit-spark", new THREE.Vector3(x, heightAt(p.x, p.z) + 2.8, z), el, 1.2); markDirty();
          if (lit.every((v) => v)) { S.opened["puz" + p.id] = 1; bus.emit("toast", "仕掛けが解けた！宝箱が現れた"); S.flags["pzc_" + p.id] = 1; }
        }
      });
    }
  }
  // ---------------- world population ----------------
  levelAt(x: number, z: number) {
    const reg = regionAt(x, z), dTown = Math.hypot(x - 20, z - 236);
    const base = reg === "plains" ? Math.min(12, 1 + Math.floor(dTown / 45)) : reg === "canyon" ? 22 : reg === "peaks" ? 32 : 45;
    return Math.min(95, base + worldLevel() * 8);
  }
  spawnAround() {
    if (this.arena || this.role === "guest") return;
    const pts = [this.player.pos, ...[...this.remotes.values()].map((r) => r.pos)];
    const near = (p: Poi, r: number) => pts.some((q) => dist2(q.x, q.z, p.x, p.z) < r * r);
    const nowMs = Date.now();
    for (const p of POIS) {
      if (p.type === "camp") {
        const live = [...this.enemies.values()].filter((e) => e.camp === p.id);
        const cleared = S.camps[p.id] && nowMs - S.camps[p.id] < 300000;
        if (!live.length && !cleared && near(p, 85)) {
          const lv = this.levelAt(p.x, p.z);
          (p.data.enemies as string[]).forEach((id, i) => { const a = (i / p.data.enemies.length) * Math.PI * 2; const e = this.addEnemy(id, lv + (id === "golem" ? 2 : 0), p.x + Math.cos(a) * 3.5, p.z + Math.sin(a) * 3.5); e.camp = p.id; });
        } else if (live.length && !near(p, 130) && live.every((e) => e.state === "idle")) live.forEach((e) => this.removeEnemy(e));
      } else if (p.type === "boss") {
        const live = [...this.enemies.values()].find((e) => e.bossId === p.id);
        const ready = !S.bosses[p.id] || nowMs - S.bosses[p.id] > 60000;
        if (p.id === "b_knight" && !this.questAllowsKnight()) continue;
        if (!live && ready && near(p, 70)) { const e = this.addEnemy(p.data.enemy, this.levelAt(p.x, p.z) + 4, p.x, p.z); e.bossId = p.id; }
        else if (live && !near(p, 120)) this.removeEnemy(live);
      }
    }
  }
  questAllowsKnight() { return true; }
  addEnemy(defId: string, lvl: number, x: number, z: number, id?: number) { const e = new Enemy(this.gfx.scene, defId, lvl, x, z, id); this.enemies.set(e.id, e); return e; }
  checkCamp(id: string) {
    const left = [...this.enemies.values()].filter((e) => e.camp === id && e.alive);
    if (left.length) return;
    S.camps[id] = Date.now(); markDirty();
    if (!S.opened["campchest_" + id]) { S.flags["cc_" + id] = 1; bus.emit("toast", "拠点を制圧した！宝箱が現れた"); }
    questOnEvent(this, "camp", id);
  }
  bossDefeated(id: string, e: Enemy) {
    S.bosses[id] = Date.now(); const first = (S.flags.bossFirst ||= {}); bus.emit("toast", `${e.def.name}を倒した！`);
    if (!first[id]) { first[id] = 1; addItem("gem", 800); addItem("ticket_g", 2); bus.emit("loot", ["初めての撃破ボーナス！", "星晶 ×800", "金の願い札 ×2"]); }
    markDirty(); questOnEvent(this, "boss", id); }
  // ---------------- chests & interactables ----------------
  chestList() {
    const list: { id: string; x: number; z: number; tier: number }[] = [];
    for (const p of POIS) {
      if (p.type === "chest" && !S.opened[p.id]) list.push({ id: p.id, x: p.x, z: p.z, tier: p.data.tier });
      if (p.type === "camp" && S.flags["cc_" + p.id] && !S.opened["campchest_" + p.id]) list.push({ id: "campchest_" + p.id, x: p.x, z: p.z, tier: 2 });
      if (p.type === "puzzle" && S.flags["pzc_" + p.id] && !S.opened["pzchest_" + p.id]) list.push({ id: "pzchest_" + p.id, x: p.x, z: p.z, tier: 3 });
    }
    return list;
  }
  openChest(id: string, tier: number) {
    if (this.role === "guest") { bus.emit("toast", "マルチプレイ中は他の人の世界の宝箱は開けられません"); return; }
    S.opened[id] = 1; const o = this.chestObjs.get(id); if (o) { const lid = o.getObjectByName("lid"); if (lid) { lid.rotation.x = -1.2; lid.position.z -= 0.3; lid.position.y += 0.2; } this.later(1.2, () => { o.removeFromParent(); this.chestObjs.delete(id); }); }
    const gems = [0, 5, 12, 25, 50][tier], coin = [0, 1000, 3000, 8000, 15000][tier];
    addItem("gem", gems); addItem("coin", coin);
    const r = Math.random(), loot: string[] = [`星晶 ×${gems}`, `コイン ×${coin}`];
    const give = (k: string, n: number, nm: string) => { addItem(k, n); loot.push(`${nm} ×${n}`); };
    if (tier >= 2) { give("exp2", tier + 1, "冒険家の手記"); give("ore2", tier, "精鉄"); } else { give("exp1", 3, "旅の手記"); give("ore1", 2, "鉄の欠片"); }
    if (tier >= 4) give("ticket_s", 1, "銀の願い札");
    if (tier >= 3) { rollRelic(new Rng(Date.now()), tier >= 4 ? 5 : 4); loot.push("遺紋 ×1"); }
    if (Math.random() < 0.3) give("food1", 1, "おにぎり");
    addAR([0, 10, 20, 40, 80][tier]); dailyEvent("chest", 1); markDirty();
    this.fxAt("wish-star", this.player.pos.clone().setY(this.player.pos.y + 1.5), tier >= 3 ? "gold" : "blue", 0.35);
    bus.emit("loot", loot);
  }
  updateInteract() {
    const p = this.player.pos, list: Game["interactables"] = [];
    const add = (id: string, x: number, z: number, r: number, label: string, act: () => void) => { const d = dist2(p.x, p.z, x, z); if (d < r * r) list.push({ id, label, act, d }); };
    for (const c of this.chestList()) {
      if (dist2(p.x, p.z, c.x, c.z) < 70 * 70 && !this.chestObjs.has(c.id)) { const m = this.view.chestMesh(c.tier); m.position.set(c.x, heightAt(c.x, c.z), c.z); m.rotation.y = (c.x * 13) % 6; this.gfx.scene.add(m); this.chestObjs.set(c.id, m); }
      add(c.id, c.x, c.z, 2.6, "宝箱を開ける", () => this.openChest(c.id, c.tier));
    }
    for (const [id, o] of this.chestObjs) if (dist2(p.x, p.z, o.position.x, o.position.z) > 90 * 90) { o.removeFromParent(); this.chestObjs.delete(id); }
    if (!this.arena) for (const q of POIS) {
      if (q.type === "npc") add(q.id, q.x, q.z, 4.2, `${q.name}と話す`, () => bus.emit("npc", q.id));
      else if (q.type === "statue") add(q.id, q.x, q.z, 6, "星の像に祈る", () => bus.emit("statue", q.id));
      else if (q.type === "domain") add(q.id, q.x, q.z, 6, `${q.name}に入る`, () => bus.emit("domain", q.id));
      else if (q.type === "tower") add(q.id, q.x, q.z + 3, 6, "星の塔に挑む", () => bus.emit("tower"));
      else if (q.type === "school") add(q.id, q.x, q.z, 6, "元素の学び舎に入る", () => bus.emit("school"));
      else if (q.type === "event") add(q.id, q.x, q.z, 6, "星海の螺旋（イベント）", () => bus.emit("eventMenu"));
      else if (q.type === "waypoint" && !S.wps[q.id] && dist2(p.x, p.z, q.x, q.z) < 36) { S.wps[q.id] = 1; markDirty(); addAR(20); bus.emit("toast", `ワープポイント「${q.name}」を解放した`); this.fxAt("beacon", new THREE.Vector3(q.x, q.y, q.z), "water", 1.2); questOnEvent(this, "goto", q.id); }
    }
    // quest goto targets
    if (this.now - this.lastWpCheck > 0.5) { this.lastWpCheck = this.now; questOnEvent(this, "near", ""); }
    list.sort((a, b) => a.d - b.d); this.interactables = list.slice(0, 3);
    // shards
    for (const [id, m] of this.shardObjs) {
      const d = dist2(p.x, p.z, m.position.x, m.position.z); m.visible = d < 120 * 120; if (!m.visible) continue;
      m.rotation.y += 0.03; m.position.y = byId.get(id)!.y + Math.sin(this.now * 2 + m.position.x) * 0.2;
      if (d < 1.8 && Math.abs(p.y + 1 - m.position.y) < 2.2) { S.shards[id] = 1; addItem("shard", 1); addAR(10); m.removeFromParent(); this.shardObjs.delete(id); this.fxAt("hit-spark", m.position, "water", 1.2); bus.emit("toast", "星の欠片を手に入れた"); dailyEvent("shard", 1); markDirty(); }
    }
  }
  // ---------------- arenas (domains & tower) ----------------
  domainLevel(lv: number) { return [8, 24, 42, 62][lv - 1] + worldLevel() * 2; }
  startDomain(id: string, lv: number) {
    const kind = byId.get(id)!.data.kind;
    const pool = kind === "relic" ? ["bandit", "archer", "shaman", "golem"] : kind === "book" ? ["puff_fire", "puff_water", "wisp_volt", "wisp_grass"] : ["golem", "wisp_frost", "puff_frost", "bandit"];
    const r = new Rng(lv * 7 + id.length), coop = this.role === "host" ? 1 : 0;
    const waves = [0, 1, 2].slice(0, lv >= 3 ? 3 : 2).map((w) => Array.from({ length: 3 + w + (lv >= 3 ? 1 : 0) + coop }, () => r.pick(pool)));
    this.enterArena("domain", id, lv, waves, this.domainLevel(lv));
  }
  enterArena(kind: string, id: string, lv: number, waves: string[][], elvl: number, tlimit = 0) {
    if (this.role === "guest" || (this.role === "host" && kind !== "domain" && kind !== "event")) { bus.emit("toast", kind === "domain" ? "ホストだけが秘境を始められます" : "マルチプレイ中は入れません"); return; }
    if (this.arena) return;
    const center = new THREE.Vector3(0, 60, -760);
    const g = new THREE.Group();
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(20, 16, 4, 24), new THREE.MeshLambertMaterial({ color: kind === "tower" ? 0x5a5a8a : 0x7a6a5a })); plat.position.y = -2; g.add(plat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(19.5, 0.3, 4, 32), new THREE.MeshBasicMaterial({ color: kind === "tower" ? 0xffd84a : 0x9a70ff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; g.add(ring);
    g.position.copy(center); this.gfx.scene.add(g);
    for (const e of [...this.enemies.values()]) this.removeEnemy(e);
    this.arena = { kind, id, lv, waves, wave: -1, t: 0, center, ret: this.player.pos.clone(), mesh: g, elvl, done: false, tlimit };
    this.player.arenaR = 20; this.player.arenaC.copy(center); this.player.pos.copy(center).add(new THREE.Vector3(0, 0, 12)); this.player.mode = "ground";
    for (const m of this.members) { m.dead = false; m.hp = m.st.hp; } this.player.stamina = this.player.stamMax;
    this.camT.copy(this.player.pos); this.camYaw = 0;
    bus.emit("arena", true); this.later(1.2, () => this.nextWave());
    if (this.role === "host") this.net?.send({ t: "arenaIn", kind, id, lv, c: [center.x, center.y, center.z] });
  }
  // guest follows the host into a domain: same platform, host runs the enemies
  joinArena(kind: string, id: string, lv: number, c: number[]) {
    if (this.arena) return;
    const center = new THREE.Vector3(c[0], c[1], c[2]), g = new THREE.Group();
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(20, 16, 4, 24), new THREE.MeshLambertMaterial({ color: 0x7a6a5a })); plat.position.y = -2; g.add(plat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(19.5, 0.3, 4, 32), new THREE.MeshBasicMaterial({ color: 0x9a70ff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; g.add(ring);
    g.position.copy(center); this.gfx.scene.add(g);
    for (const e of [...this.enemies.values()]) this.removeEnemy(e);
    this.arena = { kind, id, lv, waves: [], wave: 0, t: 0, center, ret: this.player.pos.clone(), mesh: g, elvl: 0, done: false, tlimit: 0, remote: true } as any;
    this.player.arenaR = 20; this.player.arenaC.copy(center); this.player.pos.copy(center).add(new THREE.Vector3(3, 0, 12)); this.player.mode = "ground";
    for (const m of this.members) { m.dead = false; m.hp = m.st.hp; } this.player.stamina = this.player.stamMax;
    this.camT.copy(this.player.pos); this.camYaw = 0; bus.emit("arena", true);
    if (kind === "event") { this.resetEvent(); bus.emit("cardPick", () => {}); bus.emit("toast", "ホストと一緒に星海の螺旋に入った！"); } else bus.emit("toast", "ホストと一緒に秘境に入った！");
  }
  nextWave() {
    const A = this.arena!; A.wave++;
    if (A.wave >= A.waves.length) { this.arenaDone(); return; }
    bus.emit("toast", `ウェーブ ${A.wave + 1} / ${A.waves.length}`); this.net?.send({ t: "toast", s: `ウェーブ ${A.wave + 1} / ${A.waves.length}` });
    A.waves[A.wave].forEach((id, i) => { const a = (i / A.waves[A.wave].length) * Math.PI * 2, tr = A.kind === "trial" || A.kind === "training"; const e = this.addEnemy(id, A.elvl + (enemyById(id).boss ? 3 : 0), tr ? A.center.x + (i - 1) * 2.6 : A.center.x + Math.cos(a) * 9, tr ? A.center.z + 8.5 : A.center.z - 2 + Math.sin(a) * 6); e.arena = true; e.groundFn = (x, z) => this.player.groundAt(x, z); if (A.kind === "trial" && this.trial) { const au = (this.trial as any).aura; e.innate = au; e.aura = { el: au, t: 999 }; } e.pos.y = A.center.y; e.home.copy(e.pos); this.fxAt("beacon", e.pos, "wind", 0.8); });
  }
  leaveArena(win: boolean) {
    const A = this.arena; if (!A) return;
    for (const e of [...this.enemies.values()]) this.removeEnemy(e);
    A.mesh.removeFromParent(); this.arena = null; this.player.arenaR = 0;
    if (this.role === "host") this.net?.send({ t: "arenaOut" });
    this.player.pos.copy(A.ret); this.player.mode = "ground"; this.camT.copy(this.player.pos);
    KIT.resetKits(this);
    if (this.trial || this.training) { this.trial = null; this.training = null; MODE.training = false; this.members = []; this.buildParty(); }
    if (A.kind === "event") this.endEvent();
    bus.emit("arena", false); void win;
  }
  arenaDone() {
    const A = this.arena!; if (A.kind === "training") return; A.done = true;
    if (A.kind === "event") { this.net?.send({ t: "evClear", floor: this.ev?.floor }); this.eventFloorClear(); }
    else bus.emit("arenaWin", A);
  }
  // ---------------- 元素の試練 ----------------
  // 試練用キャラ：その元素を使えるキャラ（なければ挑戦できない）
  static trialChar(use: string) { const el = use === "frozen" ? "frost" : use; return CHARS.find((c) => c.el === el); }
  makeTempMembers(ids: string[], lvl: number, asc: number, tal: number) { return ids.map((id) => new Member(id, ids, { cs: { id, lvl, exp: 0, asc, cons: 0, tal: [tal, tal, tal], weapon: -1, relics: {} }, w: null })); }
  startTrial(key: string) {
    if (this.role !== "solo") { bus.emit("toast", "マルチ中は試練に入れません"); return; }
    const r = REACT_LIST.find((x) => x.id === key)!, tr = r.trial!, c = Game.trialChar(tr.use as string);
    if (!c) { bus.emit("toast", "このキャラクターはまだいません"); return; }
    const ids = [c.id]; this.members = this.makeTempMembers(ids, 60, 4, 8);
    this.active = 0; this.player.setChar(ids[0]); bus.emit("party");
    this.trial = { key, name: r.name, n: 0, need: 3, els: [tr.aura, (tr.use === "frozen" ? "frost" : tr.use) as ElT], aura: tr.aura } as any;
    this.enterArena("trial", key, 1, [["dummy", "dummy", "dummy"]], 30);
  }
  // 訓練場：レベル90・天賦10で戦える（期間限定）
  training: null | { mode: string; enemy: string; lvl: number } = null; aiming = false; aimT = 0; sprintLatch = false; dodgeT = 0;
  startTraining(mode: "dummy" | "enemy" | "none", enemy = "bandit", lvl = 50) {
    if (this.role !== "solo") { bus.emit("toast", "マルチ中は入れません"); return; }
    const ids = this.myParty().filter((id) => S.chars[id]); if (!ids.length) return;
    this.members = this.makeTempMembers(ids, 90, 6, 10); this.active = 0; this.player.setChar(ids[0]); bus.emit("party");
    this.training = { mode, enemy, lvl }; MODE.training = true; this.members.forEach((x) => x.refresh(true));
    const waves = mode === "dummy" ? [["dummy", "dummy", "dummy"]] : mode === "enemy" ? [[enemy, enemy, enemy]] : [[]];
    this.enterArena("training", "training", 1, waves, lvl);
  }
  onReaction(name: string, pid: number) {
    if (this.trial && pid === this.pid && (name === this.trial.name || (this.trial.key === "voltseed" && name === "雷の実") || (this.trial.key === "fireseed" && name === "火の実")) && !this.arena?.done) {
      this.trial.n++; bus.emit("toast", `「${name}」${this.trial.n} / ${this.trial.need}`);
      if (this.trial.n >= this.trial.need) { this.arena!.done = true; const first = !(S.flags.trials ||= {})[this.trial.key]; S.flags.trials[this.trial.key] = 1; if (first) { addItem("gem", 60); addItem("exp2", 2); } markDirty(); bus.emit("trialWin", this.trial, first); }
    }
  }
  // ---------------- 星海の螺旋（イベント） ----------------
  static readonly EV_FLOORS = 12;
  weekSeed() { return Math.floor((Date.now() / 86400000 + 3) / 7); }
  eventWaves(floor: number): string[][] {
    const r = new Rng(this.weekSeed() * 97 + floor * 13), coop = this.role === "host" ? 1 : 0;
    const pool = ["bandit", "archer", "shaman", "guard", "golem", "golem_frost", "puff_fire", "puff_water", "puff_volt", "puff_frost", "wisp_grass", "wisp_wind", "mage_fire", "mage_water", "mage_volt", "mage_frost"];
    const n = 3 + Math.floor(floor / 3) + coop;
    const w1 = Array.from({ length: n }, () => r.pick(pool));
    const w2 = floor % 4 === 0 ? [["boss_puff", "boss_storm", "boss_wisp", "boss_grove", "boss_golem", "boss_knight"][(floor / 4 - 1 + this.weekSeed()) % 6]] : Array.from({ length: n }, () => r.pick(pool));
    return [w1, w2];
  }
  eventLevel(floor: number) { return 18 + floor * 6 + worldLevel() * 2; }
  startEvent() {
    if (this.role === "guest") { this.net?.send({ t: "evReq" }); bus.emit("toast", "ホストに挑戦をお願いしました"); return; }
    this.resetEvent(); bus.emit("cardPick", () => this.enterArena("event", "ev", 1, this.eventWaves(1), this.eventLevel(1)));
  }
  resetEvent() { for (const k in EXTRA) delete EXTRA[k]; this.ev = { floor: 1, picks: [], special: new Set(), vampCd: 0 }; this.evMove = 0; this.members.forEach((m) => m.refresh()); }
  pickCard(id: string) {
    if (!this.ev) return; const c = cardById(id); this.ev.picks.push(id);
    if (c.stat) for (const k in c.stat) EXTRA[k] = (EXTRA[k] || 0) + c.stat[k];
    if (c.special) this.ev.special.add(c.special); if (c.special === "move") this.evMove += 0.2;
    this.members.forEach((m) => m.refresh());
    this.floorStartBuffs();
  }
  floorStartBuffs() {
    if (!this.ev) return;
    if (this.ev.special.has("shield")) this.addShieldAbs(this.cur.st.hp * 0.3, 30);
    if (this.ev.special.has("energy")) for (const m of this.members) m.energy = Math.min(m.maxEnergy, m.energy + 30);
  }
  offerCards(): string[] { const r = new Rng(Date.now()); const ids = CARDS.map((c) => c.id); const out: string[] = []; while (out.length < 3) { const id = r.pick(ids); if (!out.includes(id)) out.push(id); } return out; }
  eventFloorClear() {
    const ev = this.ev; if (!ev) return; const f = ev.floor;
    const wk = this.weekSeed(), st = (S.flags.ev ||= { week: wk, cleared: {} }); if (st.week !== wk) { st.week = wk; st.cleared = {}; }
    const loot: string[] = [];
    if (!st.cleared[f]) { st.cleared[f] = 1; const gems = 30 + f * 5; addItem("gem", gems); loot.push(`星晶 ×${gems}（今週はじめて）`); }
    addItem("coin", 2000 + f * 600); loot.push(`コイン ×${2000 + f * 600}`); if (f % 3 === 0) { addItem("ore2", 3); addItem("exp2", 3); loot.push("精鉄 ×3", "冒険家の手記 ×3"); }
    markDirty(); bus.emit("evFloor", f, loot, f >= Game.EV_FLOORS);
  }
  nextEventFloor() {
    const A = this.arena; if (!A || !this.ev || this.role === "guest") return;
    this.ev.floor++; A.lv = this.ev.floor; A.waves = this.eventWaves(this.ev.floor); A.wave = -1; A.done = false; A.t = 0; A.elvl = this.eventLevel(this.ev.floor);
    for (const m of this.members) { m.dead = false; m.hp = Math.max(m.hp, m.st.hp * 0.5); }
    this.net?.send({ t: "toast", s: `第${this.ev.floor}層へ！` }); this.net?.send({ t: "evNext", floor: this.ev.floor }); bus.emit("toast", `第${this.ev.floor}層`);
    this.later(1.5, () => this.nextWave());
  }
  endEvent() { if (!this.ev) return; this.ev = null; for (const k in EXTRA) delete EXTRA[k]; this.evMove = 0; this.members.forEach((m) => m.refresh()); }
  // ---------------- main update ----------------
  switchTo(i: number, force = false) {
    if (i === this.active || i >= this.members.length || this.members[i].dead) return;
    if (!force && (this.switchCd > 0 || this.atkT > 0 || !["ground", "air", "glide", "swim"].includes(this.player.mode))) return;
    if (KIT.K.ch) KIT.K.ch.t = 9; if (KIT.K.throwHold) { KIT.K.throwHold.mark.removeFromParent(); KIT.K.throwHold = null; } this.aiming = false;
    KIT2.swapOut(this, this.cur); KIT3.swapOut3(this, this.cur);
    this.active = i; this.switchCd = 1; this.player.setChar(this.cur.id); this.fxAt("hit-spark", this.player.pos.clone().setY(this.player.pos.y + 1), this.cur.def.el, 1.2); bus.emit("party");
    KIT.swapIn(this, this.cur);
    bus.emit("voice", "switch_in", this.cur.id);
  }
  tryE(mode: "tap" | "hold") {
    const m = this.cur; if (KIT.KIT_HOOKS.freeE?.(this, m, mode)) return;
    if (m.charges <= 0 || this.player.mode === "climb" || this.player.mode === "swim" || this.player.mode === "dash" || this.staggerT > 0) return;
    m.charges--; if (m.cdE <= 0) m.cdE = m.eCd(mode === "hold"); this.atkT = mode === "hold" ? 0.15 : 0.35; this.atkFrameT = 0.35; this.aiming = false;
    KIT.skill(this, m, mode); bus.emit("sfx", "skill"); bus.emit("voice", mode === "hold" ? "skill_hold" : "skill", m.id);
  }
  tryQ() {
    const m = this.cur; if (m.energy < m.maxEnergy || ["climb", "swim", "dash", "glide"].includes(this.player.mode)) return;
    m.energy = 0; this.burstLock = 0.8; this.atkT = 0.6; this.atkFrameT = 0.6; this.player.invuln = 1; this.aiming = false; bus.emit("burst", m.id); bus.emit("voice", "burst", m.id);
    KIT.burst(this, m);
  }
  update(dt: number) {
    this.fx.cam = this.gfx.camera;
    if (this.hitStopT > 0) { this.hitStopT -= dt; dt *= 0.15; }
    this.now += dt; this.hour = (this.hour + dt / 60) % 24; if (this.role !== "guest") this.gfx.setDayTime(this.hour); else this.gfx.setDayTime(this.hour);
    S.stats.play += dt;
    const I = this.input, p = this.player, m = this.cur;
    // camera input
    this.camYaw -= I.camDX * 0.006; this.camPitch = clamp(this.camPitch + I.camDY * 0.004, 0.12, 1.05); I.camDX = I.camDY = 0;
    this.camDist = clamp(this.camDist + I.zoom, 5, 16); I.zoom = 0;
    // movement relative to camera
    const sx = Math.sin(this.camYaw), cz = Math.cos(this.camYaw);
    let mx = I.my * sx + I.mx * cz, mz = I.my * cz - I.mx * sx;
    const locked = this.atkT > 0 && p.mode === "ground" || this.dialogOpen || this.paused;
    if (this.dialogOpen || this.paused) { mx = mz = 0; }
    // 回避とダッシュ：短く押すと回避、少し長押しすると離しても走り続ける
    if (I.dodge && !locked && KIT.KIT_HOOKS.dodge?.(this)) I.dodge = false;
    if (I.dodge) { I.dodge = false; if (!locked && p.mode === "ground" && this.dodgeT <= 0 && p.spendStam(18 * p.stamMul.sprint)) { const l = Math.hypot(mx, mz), dx = l > 0.1 ? mx / l : Math.sin(p.face), dz = l > 0.1 ? mz / l : Math.cos(p.face); p.dash(dx, dz, 4.2, 0.24); p.invuln = Math.max(p.invuln, 0.32); this.dodgeT = 0.35; this.atkT = 0; this.aiming = false; this.fxAt("poof", p.pos, "smoke", 0.4); this.holdSprintT = 0; bus.emit("voice", "dodge", m.id); } }
    this.dodgeT -= dt; if (I.sprintHold) { this.holdSprintT += dt; if (this.holdSprintT > 0.22) this.sprintLatch = true; }
    const moving = Math.hypot(mx, mz) > 0.1; if (!moving || p.stamina <= 0 || this.atkT > 0) this.sprintLatch = false;
    if (this.staggerT > 0) { this.staggerT -= dt; mx = mz = 0; }
    if (KIT2.S2.guard || KIT3.isLocked(this) || KIT4.isLocked4() || KIT5.isLocked5()) { mx = mz = 0; }
    if (KIT.K.throwHold) { this.holdDir = Math.hypot(mx, mz) > 0.2 ? Math.atan2(mx, mz) : this.holdDir; mx = mz = 0; }
    const aimSlow = this.aiming ? 0.45 : 1; p.spdMul *= aimSlow;
    p.update(dt, mx * aimSlow, mz * aimSlow, (this.sprintLatch || I.sprintHold) && !locked && !this.aiming, locked || this.staggerT > 0);
    if (this.aiming) { const a = this.aimInfo(); p.face = Math.atan2(a.dir.x, a.dir.z); }
    if (p.landDamage) { const dd = m.st.hp * p.landDamage; p.landDamage = 0; m.hp -= dd; this.num(p.pos, Math.round(dd) + "", "#ff6a6a", false); if (m.hp <= 0) this.memberDown(); }
    // timers
    this.switchCd -= dt; this.burstLock -= dt; this.eclipse = Math.max(0, this.eclipse - dt); this.buffAtk = Math.max(0, this.buffAtk - dt);
    if (this.shieldT > 0) { this.shieldT -= dt; if (this.shieldT <= 0) this.shield = 0; }
    this.partyDmgT = Math.max(0, this.partyDmgT - dt);
    const pp = (c: string) => this.members.reduce((a, x) => Math.max(a, x.passive(c)), 0); // 同じ効果は重ならない
    p.stamMul.sprint = Math.max(0.3, 1 - pp("stam")); p.stamMul.climb = Math.max(0.3, 1 - pp("climb")); p.stamMul.glide = Math.max(0.3, 1 - pp("glide")); p.stamMul.swim = Math.max(0.3, 1 - pp("swim"));
    { const sm = KIT2.stamMul(this); p.stamMul.sprint *= sm; p.stamMul.climb *= sm; p.stamMul.glide *= sm; p.stamMul.swim *= sm; }
    p.jumpMul = 1; p.spdMul = 1 + (this.teamMoveT > this.now ? 0.15 : 0) + (this.evMove || 0);
    for (const x of this.members) { x.critT = Math.max(0, x.critT - dt); x.leapT = Math.max(0, x.leapT - dt); x.stanceT = Math.max(0, x.stanceT - dt); x.spdT = Math.max(0, x.spdT - dt); x.healCd -= dt; if (x.charges > x.maxCharges) x.charges = x.maxCharges; if (x.cdE > 0) { x.cdE -= dt; if (x.cdE <= 0) { x.cdE = 0; x.charges = Math.min(x.maxCharges, x.charges + 1); if (x.charges < x.maxCharges) x.cdE = x.eCdFull; } } else if (x.charges < x.maxCharges) x.cdE = x.eCdFull; if (x.infuse) { x.infuse.t -= dt; if (x.infuse.t <= 0) x.infuse = null; } }
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.f(); } }
    // actions
    if (!this.dialogOpen && !this.paused && !this.dead) {
      if (I.jump) { I.jump = false; p.jump(); }
      if (I.atkTap) {
        I.atkTap = false;
        if (p.mode === "air" || p.mode === "glide") { if (p.pos.y - p.groundAt(p.pos.x, p.pos.z) > 1.2) p.mode = "plunge"; }
        else if (p.mode === "ground") { if (this.atkT > 0.08) this.atkQueued = true; else this.doAttack(false); }
      }
      if (I.atkHold) { I.atkHold = false; if (p.mode === "ground" && this.atkT <= 0.1 && this.staggerT <= 0) { if (m.def.weapon === "bow") { this.aiming = true; this.aimT = 0; } else if (KIT2.noCA(this, m)) { this.doAttack(false); } else if (p.spendStam((KIT.KIT_HOOKS.caCost?.(this, m) ?? ({ catalyst: 50, claymore: 0, polearm: 25 } as Record<string, number>)[m.def.weapon] ?? 20))) { this.combo = 0; this.atkT = 0.55; this.atkFrameT = 0.55; KIT.chargedAttack(this, m); bus.emit("voice", "heavy", m.id); } } }
      if (I.atkRelease) { I.atkRelease = false; if (this.aiming) { this.aiming = false; this.atkT = 0.3; this.atkFrameT = 0.3; KIT.aimedShot(this, m, this.aimT); } }
      if (this.aiming) { this.aimT += dt; if (!I.atkHeld && this.aimT > 0.1) { this.aiming = false; KIT.aimedShot(this, m, this.aimT); } }
      if (I.eTap || I.eHold) { const h = I.eHold; I.eTap = I.eHold = false; this.tryE(h ? "hold" : "tap"); }
      if (I.gadget) { I.gadget = false; if (this.training) { for (const x of this.members) x.energy = x.maxEnergy; this.label(p.pos, "元素エネルギー満タン！", "#ffd84a", true); } }
      if (I.qTap) { I.qTap = false; this.tryQ(); }
    }
    if (this.atkT > 0) { this.atkT -= dt; if (this.atkT <= 0 && this.atkQueued) { this.atkQueued = false; this.doAttack(false); } }
    this.atkFrameT -= dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    KIT.updateKits(this, dt); this.updateParts(dt); updateWorldFx(this, dt);
    for (const x of this.members) if (x.st2.regenUntil > this.now && !x.dead && x === this.cur) x.hp = Math.min(x.st.hp, x.hp + x.st.hp * 0.02 * dt);
    if (this.training && this.training.mode === "enemy" && this.arena && ![...this.enemies.values()].some((e) => e.alive) && !this.trainRespawn) { this.trainRespawn = true; this.later(2, () => { this.trainRespawn = false; if (this.arena && this.training) { this.arena.wave = -1; this.nextWave(); } }); }
    // projectiles
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const pr = this.projs[i] as any; pr.life -= dt;
      if (pr.home && pr.home.alive) { const want = pr.home.pos.clone().add(new THREE.Vector3(0, 0.8, 0)).sub(pr.pos).normalize().multiplyScalar(pr.vel.length()); pr.vel.lerp(want, Math.min(1, dt * 6)); if (pr.fx) pr.fx.o.vel = pr.vel; }
      pr.pos.addScaledVector(pr.vel, dt); if (pr.fx) pr.fx.mesh.position.copy(pr.pos);
      let done = pr.life <= 0 || pr.pos.y < (this.arena ? this.arena.center.y - 1 : heightAt(pr.pos.x, pr.pos.z) - 0.3);
      for (const e of this.enemies.values()) {
        if (!e.alive || pr.hitIds.has(e.id)) continue;
        const ey = e.pos.y + (e.body === "wisp" ? 1.3 * e.def.scale : 0.7 * e.def.scale);
        if (dist2(e.pos.x, e.pos.z, pr.pos.x, pr.pos.z) < (pr.r + e.radius) ** 2 && Math.abs(ey - pr.pos.y) < 1.4 * e.def.scale + pr.r) {
          pr.hitIds.add(e.id); this.sendHit(e, { ...pr.hit, crit: this.rollCrit(e, pr.hit) }); this.fxAt("hit-spark", pr.pos, pr.hit.el, 0.8); pr.onHit?.();
          if (pr.aoe) this.hitCircle(pr.pos, pr.aoe, { ...pr.hit, mv: pr.hit.mv * 0.5 });
          if (!pr.pierce) { done = true; break; }
        }
      }
      if (done) { if (pr.aoe && pr.life > 0) this.fxAt("react-bloom", pr.pos, pr.hit.el, 0.6); this.elementAt(pr.pos, pr.hit.el, 1.5, pr.hit); pr.fx?.kill(); this.projs.splice(i, 1); }
    }
    for (let i = this.eprojs.length - 1; i >= 0; i--) {
      const q = this.eprojs[i]; q.life -= dt; q.pos.addScaledVector(q.vel, dt); if (q.fx) q.fx.mesh.position.copy(q.pos);
      let done = q.life <= 0 || !!KIT.KIT_HOOKS.blockEProj?.(this, q);
      if (!done && dist2(q.pos.x, q.pos.z, p.pos.x, p.pos.z) < 0.7 && Math.abs(q.pos.y - p.pos.y - 0.9) < 1.3) { this.hurt(q.dmg, q.el, 20 + worldLevel() * 8); done = true; }
      if (done) { q.fx?.kill(); this.eprojs.splice(i, 1); }
    }
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i]; f.t -= dt; f.tick -= dt;
      if (f.off) { f.pos.set(p.pos.x + f.off[0], p.pos.y + f.off[1] + Math.sin(this.now * 3 + i) * 0.2, p.pos.z + f.off[2]); }
      if (f.tick <= 0) { f.tick = f.every; f.onTick(f); }
      if (f.fxName) { f.fxT = (f.fxT ?? 0) - dt; if (f.fxT <= 0) { f.fxT = f.fxEvery || 1; this.fxAt(f.fxName, f.pos, f.el || null, f.fxScale || 1); } }
      if (f.t <= 0) this.fields.splice(i, 1);
    }
    // enemies
    if (this.role !== "guest") for (const e of this.enemies.values()) updateEnemy(this, e, dt);
    else for (const e of this.enemies.values()) { e.pos.lerp(e.netPos, Math.min(1, dt * 8)); }
    let boss: Enemy | null = null; for (const e of this.enemies.values()) if (e.boss && e.alive && e.pos.distanceToSquared(p.pos) < 40 * 40) boss = e; this.bossActive = boss;
    // arena
    if (this.arena && !this.arena.done && !(this.arena as any).remote) { this.arena.t += dt; if (this.arena.wave >= 0 && ![...this.enemies.values()].some((e) => e.alive)) { this.arena.wave >= this.arena.waves.length - 1 ? (this.arena.wave++, this.arenaDone()) : this.nextWave(); } if (this.arena.tlimit && this.arena.t > this.arena.tlimit) { bus.emit("toast", "時間切れ…"); this.leaveArena(false); } }
    // spawn & interact
    this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 0.7; this.spawnAround(); }
    this.updateInteract();
    // world view
    const ft = this.arena ? this.arena.ret : p.pos; this.view.tint.copy(this.gfx.tint); this.view.update(ft.x, ft.z, this.now);
    if (this.net) this.net.tick(dt);
    // save
    this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 8; if (!this.arena) S.pos = { x: p.pos.x, y: p.pos.y, z: p.pos.z }; markDirty(); persist(); }
    this.render(dt);
  }
  holdSprintT = 0; trainRespawn = false; holdDir = 0;
  selfAura: { el: ElT; t: number } | null = null; foodBuff: { v: number; until: number } | null = null;
  extraAtk(m: Member) { return KIT2.atkBonus(this, m) + KIT3.atkBonus3(this, m) + KIT4.atkBonus4(this, m) + KIT5.atkBonus5(this, m); }
  extraDmg(m: Member, el: string, cat: string) { return KIT2.dmgBonus(this, m, el, cat) + KIT3.dmgBonus3(this, m, el, cat) + KIT4.dmgBonus4(this, m, el, cat) + KIT5.dmgBonus5(this, m, el, cat); }
  extraCr(m: Member) { return KIT5.crAdd5(this, m); }
  extraRb(m: Member) { return KIT5.rbBonus5(this, m); }
  enemyBonus(e: Enemy, h: Hit) { return KIT5.enemyBonus5(this, e, h); }
  enemyTakenMul(e: Enemy) { return KIT5.enemyTakenMul5(e); }
  enemyHeld(e: Enemy) { return !!KIT.KIT_HOOKS.enemyFrozen?.(e); }
  extraEm(m: Member) { return KIT3.emBonus(this, m) + KIT4.emBonus4(this, m); }
  healTeamAbs(amt: number, quiet = false) { amt *= 1 + KIT5.healRecv5(this); for (const x of this.members) if (!x.dead) x.hp = Math.min(x.st.hp, x.hp + amt); if (!quiet) this.num(this.player.pos, "+" + Math.round(amt), "#8aff8a", false); }
  healCurAbs(amt: number) { amt *= 1 + KIT5.healRecv5(this); const x = this.cur; if (x.dead) return; x.hp = Math.min(x.st.hp, x.hp + amt); this.num(this.player.pos, "+" + Math.round(amt), "#8aff8a", false); }
  // 狙い撃ち：カメラの向きに狙う。近くの敵には少し吸いつく
  aimInfo(): { dir: THREE.Vector3; tgt: Enemy | null; point: THREE.Vector3 } {
    const p = this.player, f = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    let best: Enemy | null = null, bs = 0.975;
    for (const e of this.enemies.values()) { if (!e.alive) continue; const d = e.pos.clone().sub(p.pos).setY(0); const l = d.length(); if (l > 30 || l < 0.5) continue; const c = d.dot(f) / l; if (c > bs) { bs = c; best = e; } }
    const from = p.pos.clone().setY(p.pos.y + 1.1);
    if (best) { const pt = best.pos.clone().setY(best.pos.y + (best.body === "wisp" ? 1.3 : 0.7) * best.def.scale); return { dir: pt.clone().sub(from).normalize(), tgt: best, point: pt }; }
    const pt = from.clone().addScaledVector(f, 11); pt.y += 0.4;
    return { dir: pt.clone().sub(from).normalize(), tgt: null, point: pt };
  }
  doAttack(_charged: boolean) {
    const m = this.cur, n = KIT.naCount(m), step = this.combo % n, dur = KIT.NA_DUR[m.def.weapon] || KIT.NA_DUR.sword;
    this.atkT = (dur[step] || 0.35) / (1 + KIT2.atkSpd(this, m) + KIT3.atkSpd3(this, m) + KIT5.atkSpd5(this, m)); this.atkFrameT = this.atkT; this.comboT = this.atkT + 0.6; this.combo++;
    KIT.normalAttack(this, m, step);
    bus.emit("voice", "attack", m.id);
  }
  render(dt: number) {
    const p = this.player, tint = this.gfx.tint;
    // camera
    const tgt = p.pos.clone().add(new THREE.Vector3(0, 1.3, 0)); this.camT.lerp(tgt, Math.min(1, dt * 8));
    const d = this.camDist, cp = Math.cos(this.camPitch), cam = this.gfx.camera;
    cam.position.set(this.camT.x + Math.sin(this.camYaw) * d * cp, this.camT.y + Math.sin(this.camPitch) * d, this.camT.z + Math.cos(this.camYaw) * d * cp);
    const gh = this.arena ? -999 : heightAt(cam.position.x, cam.position.z) + 0.8; if (cam.position.y < gh) cam.position.y = gh;
    if (this.shakeT > 0) { this.shakeT -= dt; const s = this.shakeT * 0.6; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; }
    cam.lookAt(this.camT);
    // sprites
    let af = -1;
    if (this.aiming) af = FR.atk[0];
    else if (this.atkFrameT > 0) { const m = this.cur, k = 1 - this.atkFrameT / Math.max(0.01, this.atkT || 0.4); af = m.def.weapon === "catalyst" || this.burstLock > 0 ? FR.cast[0] : FR.atk[Math.min(2, Math.floor(k * 3))]; }
    if (p.mode === "plunge") af = FR.atk[1];
    p.render(dt, this.camYaw, tint, af);
    this.lastFrame = af >= 0 ? af : (p.bb.tex.offset.x * p.bb.W) / FW;
    for (const e of this.enemies.values()) e.render(dt, this.camYaw, tint);
    for (const r of this.remotes.values()) r.render(dt, this.camYaw, tint);
    for (const n of this.npcs) { const d2 = dist2(n.x, n.z, p.pos.x, p.pos.z); n.bb.root.visible = n.bb.shadow.visible = d2 < 120 * 120; if (!n.bb.root.visible) continue; if (d2 < 64) n.face = Math.atan2(p.pos.x - n.x, p.pos.z - n.z); const { dir, flip } = dirFor(n.face, this.camYaw); n.bb.setFrame(Math.floor(this.now * 1.5 + n.x) % 2, dir, dir === 2 ? flip : false); n.bb.face(this.camYaw, tint); }
    this.fx.update(dt, this.camYaw);
    for (let i = this.tele.length - 1; i >= 0; i--) { const t = this.tele[i]; t.t += dt; (t.mesh.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.5 * (t.t / t.max); if (t.t >= t.max) { t.mesh.visible = false; this.tele.splice(i, 1); } }
    for (const [id, m] of this.view.poiObjs) { const gem = m.getObjectByName("gem"); if (gem) { gem.rotation.y += dt; const w = byId.get(id); if (w?.type === "waypoint") ((gem as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(S.wps[id] ? 0x5ae8ff : 0x6a6a7a); } }
    this.gfx.render();
  }
  lastFrame = 0;
}
