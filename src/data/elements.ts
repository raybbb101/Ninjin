// v0.5：7元素（焔・潮・閃・霜・嵐・磐・翠）と、原神と同じしくみのオリジナル名の元素反応
export type El = "fire" | "water" | "volt" | "frost" | "wind" | "rock" | "grass";
export type DmgEl = El | "phys";
export const ELS: El[] = ["fire", "water", "volt", "frost", "wind", "rock", "grass"];
export const EL_INFO: Record<DmgEl, { name: string; color: string; pal: string[] }> = {
  fire: { name: "焔", color: "#ff7a3c", pal: ["#1f0b10", "#4a1118", "#8c1d1c", "#cc3a1a", "#f2701f", "#ffae35", "#ffe27a", "#fff8d6"] },
  water: { name: "潮", color: "#3cb0ff", pal: ["#081830", "#0e2e5a", "#14508c", "#1c76bc", "#36a2e0", "#78ccf4", "#c4ecff", "#ffffff"] },
  volt: { name: "閃", color: "#b47aff", pal: ["#140a26", "#2b1252", "#481c88", "#6b2cc0", "#9a48ec", "#c684ff", "#ecc8ff", "#ffffff"] },
  frost: { name: "霜", color: "#9ae8ff", pal: ["#0c1430", "#162c5c", "#1f4f94", "#2f7fcc", "#58b4ec", "#9bdcff", "#d8f4ff", "#ffffff"] },
  wind: { name: "嵐", color: "#6ae8c0", pal: ["#062018", "#0c3a2c", "#145a44", "#1f8a66", "#38b88a", "#72e0b4", "#c4fbe4", "#ffffff"] },
  rock: { name: "磐", color: "#f0b84a", pal: ["#1e1206", "#4a2c08", "#86520c", "#c48412", "#f0b424", "#ffe066", "#fff6c4", "#ffffff"] },
  grass: { name: "翠", color: "#8ad84a", pal: ["#0c1a0e", "#163418", "#225224", "#357530", "#4f9a3a", "#7cc048", "#b4e070", "#e4ffb0"] },
  phys: { name: "物理", color: "#e8e8e8", pal: ["#141418", "#2a2a33", "#484a56", "#6c6f7e", "#9499a8", "#bcc0cc", "#e2e4ec", "#ffffff"] },
};
// 元素反応の一覧（学び舎・説明用）。実際の処理は game/combat.ts の applyHit にある。
export interface ReactInfo { id: string; name: string; els: string; desc: string; color: string; kind: string; trial?: { aura: El; use: El | "seed" | "frozen" } }
export const REACT_LIST: ReactInfo[] = [
  { id: "steam", name: "湯煙", els: "焔＋潮", kind: "増幅", desc: "その一撃のダメージが増える。潮で焔を攻撃すると2倍、焔で潮を攻撃すると1.5倍。", color: "#ffc89a", trial: { aura: "water", use: "fire" } },
  { id: "thaw", name: "雪解け", els: "焔＋霜", kind: "増幅", desc: "その一撃のダメージが増える。焔で霜を攻撃すると2倍、霜で焔を攻撃すると1.5倍。", color: "#ffb08a", trial: { aura: "frost", use: "fire" } },
  { id: "blast", name: "爆轟", els: "焔＋閃", kind: "範囲", desc: "爆発して周りの敵に焔ダメージを与え、吹き飛ばす。", color: "#ff8ac8", trial: { aura: "volt", use: "fire" } },
  { id: "chill", name: "凍電", els: "閃＋霜", kind: "弱体", desc: "周りに霜ダメージを与え、敵の物理耐性を40%下げる（12秒）。", color: "#c8c8ff", trial: { aura: "frost", use: "volt" } },
  { id: "charge", name: "帯電", els: "潮＋閃", kind: "継続", desc: "しばらく電気が流れ続け、近くの濡れた敵にも閃ダメージを与える。", color: "#b4a0ff", trial: { aura: "water", use: "volt" } },
  { id: "bind", name: "氷縛", els: "潮＋霜", kind: "拘束", desc: "敵を凍らせて動けなくする。", color: "#c8f4ff", trial: { aura: "water", use: "frost" } },
  { id: "shatter", name: "砕氷", els: "凍った敵＋重い攻撃", kind: "物理", desc: "凍った敵を両手剣・落下攻撃・磐元素で攻撃すると、氷を砕いて大きな物理ダメージ。", color: "#e8f4ff", trial: { aura: "water", use: "frozen" } },
  { id: "swirl", name: "渦巻", els: "嵐＋焔/潮/閃/霜", kind: "拡散", desc: "その元素を周りの敵に広げてダメージ。敵を少し吸い寄せる。", color: "#a0ffe0", trial: { aura: "fire", use: "wind" } },
  { id: "crystal", name: "宝殻", els: "磐＋焔/潮/閃/霜", kind: "防御", desc: "結晶が落ちる。拾うとその元素に強いシールドになる。", color: "#ffe8a0", trial: { aura: "fire", use: "rock" } },
  { id: "burn", name: "野火", els: "翠＋焔", kind: "継続", desc: "燃え続けて焔の継続ダメージを与える。", color: "#ffa04a", trial: { aura: "grass", use: "fire" } },
  { id: "sprout", name: "芽吹き", els: "翠＋潮", kind: "設置", desc: "「種」が生まれ、少しすると破裂して周りにダメージ。", color: "#a8f08a", trial: { aura: "grass", use: "water" } },
  { id: "fireseed", name: "火の実", els: "種＋焔", kind: "範囲", desc: "種が燃えて、広い範囲で大爆発する。", color: "#ffb06a", trial: { aura: "grass", use: "seed" } },
  { id: "voltseed", name: "雷の実", els: "種＋閃", kind: "追尾", desc: "種が敵を追いかけて飛び、当たると閃ダメージ。", color: "#d0a0ff", trial: { aura: "grass", use: "seed" } },
  { id: "quicken", name: "活性", els: "翠＋閃", kind: "強化", desc: "敵が「活性」状態になる。その間、閃の攻撃は「閃迅」、翠の攻撃は「翠迅」でダメージが上がる。", color: "#c0f08a", trial: { aura: "grass", use: "volt" } },
];
export const RESONANCE: Record<El, { name: string; desc: string }> = {
  fire: { name: "燃える意志", desc: "攻撃力+25%" },
  water: { name: "癒やしの潮", desc: "HP+25%" },
  volt: { name: "迸る閃光", desc: "元素チャージ効率+20%" },
  frost: { name: "凍てつく心", desc: "霜がついた敵への会心率+15%" },
  wind: { name: "吹き抜ける嵐", desc: "スタミナ消費-15%、移動速度+10%、スキルのクールタイム-5%" },
  rock: { name: "揺るがぬ磐", desc: "シールド強化+15%、与えるダメージ+15%（シールド中）" },
  grass: { name: "芽吹く翠", desc: "元素熟知+50" },
};
