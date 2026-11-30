// キャラクターボイス：ゲーム内の行動（bus の "voice" イベント）に合わせてセリフを鳴らす。
// 音声ファイルは public/voice/<キャラ>/final/<id>.mp3 （ボイス選びアプリで決定したテイク）。
import { bus } from "../core/events";
import { S } from "../game/state";

export type VoiceScene =
  | "attack" | "heavy" | "skill" | "skill_hold" | "skill_release" | "burst" | "dodge" | "plunge"
  | "hurt_light" | "hurt_heavy" | "low_hp" | "down" | "switch_in";

// セリフのファイル名（拡張子なし）を場面ごとに並べる。複数あるときはランダム。
const VOICES: Record<string, Partial<Record<VoiceScene, string[]>>> = {
  kanata: {
    attack: ["kanata_atk_01", "kanata_atk_02", "kanata_atk_03"],
    heavy: ["kanata_heavy_01", "kanata_heavy_02"],
    skill: ["kanata_skill_01", "kanata_skill_02"],
    skill_hold: ["kanata_hold_01", "kanata_hold_02"],
    skill_release: ["kanata_release_01"],
    burst: ["kanata_burst_01", "kanata_burst_02", "kanata_burst_03"],
    dodge: ["kanata_dodge_01", "kanata_dodge_02", "kanata_dodge_03"],
    plunge: ["kanata_plunge_01"],
    hurt_light: ["kanata_hurt_01", "kanata_hurt_02"],
    hurt_heavy: ["kanata_hurtbig_01"],
    low_hp: ["kanata_lowhp_01"],
    down: ["kanata_down_01"],
    switch_in: ["kanata_switch_01", "kanata_switch_02"],
  },
};

// 優先度が高い声は低い声に割り込まれない。chance は鳴らす確率、gap は同じ場面を続けて鳴らさない秒数。
const RULE: Record<VoiceScene, { pri: number; chance: number; gap: number }> = {
  burst: { pri: 5, chance: 1, gap: 0 },
  down: { pri: 5, chance: 1, gap: 0 },
  low_hp: { pri: 4, chance: 1, gap: 20 },
  skill: { pri: 3, chance: 1, gap: 0 },
  skill_hold: { pri: 3, chance: 1, gap: 0 },
  skill_release: { pri: 3, chance: 1, gap: 0 },
  hurt_heavy: { pri: 3, chance: 1, gap: 3 },
  switch_in: { pri: 2, chance: 1, gap: 0 },
  heavy: { pri: 2, chance: 0.7, gap: 1.5 },
  plunge: { pri: 2, chance: 0.8, gap: 2 },
  hurt_light: { pri: 1, chance: 0.6, gap: 4 },
  dodge: { pri: 1, chance: 0.5, gap: 2.5 },
  attack: { pri: 1, chance: 0.3, gap: 1.8 },
};

/** ボイスの持ち主：旅人は選んだ性別で カナタ / ハルカ に分かれる */
export function voiceKey(charId: string): string {
  if (charId === "mc") return S.flags.mcGender === "f" ? "haruka" : "kanata";
  return charId;
}

const cache = new Map<string, HTMLAudioElement>();
const lastAt: Partial<Record<VoiceScene, number>> = {};
const lastPick = new Map<string, string>();
let cur: { el: HTMLAudioElement; pri: number } | null = null;

function audioFor(key: string, file: string) {
  let el = cache.get(file);
  if (!el) { el = new Audio(`./voice/${key}/final/${file}.mp3`); el.preload = "auto"; el.volume = 0.9; cache.set(file, el); }
  return el;
}
function preload(key: string) { const set = VOICES[key]; if (set) for (const files of Object.values(set)) for (const f of files!) audioFor(key, f); }

export function playVoice(scene: VoiceScene, charId: string) {
  if (S.settings.voice === false) return;
  const key = voiceKey(charId), files = VOICES[key]?.[scene];
  if (!files || !files.length) return;
  const rule = RULE[scene], now = performance.now() / 1000;
  if (rule.gap && now - (lastAt[scene] ?? -99) < rule.gap) return;
  if (Math.random() > rule.chance) return;
  if (cur && !cur.el.paused && !cur.el.ended && cur.pri > rule.pri) return;
  // 同じセリフが続かないようにする
  const prev = lastPick.get(scene);
  const pool = files.length > 1 ? files.filter((f) => f !== prev) : files;
  const file = pool[Math.floor(Math.random() * pool.length)];
  lastPick.set(scene, file); lastAt[scene] = now;
  if (cur) { cur.el.pause(); }
  const el = audioFor(key, file);
  try { el.currentTime = 0; } catch { }
  cur = { el, pri: rule.pri };
  el.play().catch(() => { });
}

export function stopVoice() { if (cur) { cur.el.pause(); cur = null; } }

export function initVoice() {
  bus.on("voice", (scene: VoiceScene, charId: string) => playVoice(scene, charId));
  bus.on("party", () => { if (S.flags.mcGender) preload(voiceKey("mc")); });
  if (S.flags.mcGender) preload(voiceKey("mc"));
}
