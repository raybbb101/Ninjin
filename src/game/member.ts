import { charById, type CharDef } from "../data/characters";
import { S, type CharState } from "./state";
import { statsOf, computeStats, talentLevels, talentMult, type Stats } from "./stats";
import type { El } from "../data/elements";
import { passOn, consOn } from "./state";
import { eCdMul, extraCharges } from "./kits2";

export class Member {
  def: CharDef; st!: Stats; hp = 1; energy = 0; cdE = 0; infuse: { el: El; t: number; bonus: number } | null = null; dead = false; tal = [1, 1, 1]; charges = 1; critT = 0; naCount = 0; healCd = 0;
  leapT = 0; leapBuff = 0; stanceT = 0; stanceBuff = 0; stanceMv = 0; aimN = 0; aimBuff = 0; aimMv = 0; spdT = 0; ocs: CharState | null = null; ow: any = null;
  constructor(public id: string, public party: string[], trial?: { cs: CharState; w: any }) { this.def = charById(id); if (trial) { this.ocs = trial.cs; this.ow = trial.w; } this.refresh(true); }
  get cs(): CharState { return this.ocs || S.chars[this.id]; }
  refresh(full = false) {
    const ratio = this.st ? this.hp / this.st.hp : 1;
    this.st = this.ocs ? computeStats(this.ocs, this.ow, [], this.party) : statsOf(this.id, this.party); this.tal = talentLevels(this.cs);
    this.hp = full ? this.st.hp : Math.max(this.dead ? 0 : 1, ratio * this.st.hp);
  }
  cv(_code: string) { return 0; }
  pOn(i: number) { return passOn(this.id, i, this.cs); }
  cOn(i: number) { return consOn(this.id, i - 1, this.cs); }
  get maxCharges() { return (this.id === "hinata" && this.cOn(4) ? 2 : 1) + extraCharges(this); }
  eCd(hold = false) { let cd = this.def.skill.cd; if (this.id === "mc" && hold) cd = 8; if (this.id === "shion" && hold) cd = 16; if (this.id === "hinata" && this.cOn(4)) cd *= 0.8; cd *= eCdMul(this, hold); return cd * (1 - this.st.cdr); }
  get eCdFull() { return this.eCd(false); }
  passive(code: string) { let t = 0; this.def.passives.forEach((p, i) => { if (p.code === code && this.pOn(i)) t = Math.max(t, p.v || 0); }); return t; }
  // 戦闘中の状態
  st2: Record<string, any> = {};
  mult(i: number) { return talentMult(this.tal[i]); }
  get maxEnergy() { return this.def.burst.cost; }
}
