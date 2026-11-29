import type { El } from "./elements";
// v0.5 キャラクター全面リニューアル。古いキャラは全員削除。
export type WeaponType = "sword" | "claymore" | "polearm" | "bow" | "catalyst";
export const WEAPON_TYPE_NAME: Record<WeaponType, string> = { sword: "片手剣", claymore: "両手剣", polearm: "長柄武器", bow: "弓", catalyst: "法器" };
export type SkillKind = "wave" | "nova" | "dash" | "turret" | "field" | "shield" | "volley" | "infuse" | "buff" | "meteor" | "chain" | "vortex" | "leap" | "stance" | "aim";
export type Role = "na" | "ca" | "plunge" | "skill" | "burst" | "summon" | "support" | "heal" | "shield" | "dps" | "sub";
export const ROLE_NAME: Record<Role, string> = { na: "通常攻撃アタッカー", ca: "重撃アタッカー", plunge: "落下攻撃アタッカー", skill: "スキルアタッカー", burst: "奥義アタッカー", summon: "召喚・継続ダメージ", support: "サポート", heal: "回復サポート", shield: "シールドサポート", dps: "アタッカー", sub: "サブアタッカー" };
export interface Look { hair: string; style: "short" | "long" | "ponytail" | "twin" | "spiky" | "bob" | "bun" | "braid"; skin: string; eye: string; c1: string; c2: string; c3: string; acc?: "hat" | "horns" | "ears" | "hood" | "band" | "crown" | "flower" | "mask" | "witch" | "goggles"; cape?: boolean; skirt?: boolean; tall?: number; streak?: string; scarf?: string; hideEye?: boolean }
// 数値表：v は天賦Lv1の値。unit: atk=攻撃力%, hp=HP上限%, s=秒, n=そのまま, pct=%
export interface NumRow { label: string; v: number | number[]; unit: "atk" | "hp" | "s" | "n" | "pct" | "stam"; fixed?: boolean }
export interface Talent { name: string; desc: string; rows: NumRow[] }
export interface Passive { name: string; desc: string; code?: string; v?: number }
export interface SkillDef { name: string; kind: SkillKind; mv: number; cd: number; desc: string; r?: number; n?: number; dur?: number; heal?: number; shield?: number; buff?: number }
export interface CharDef {
  id: string; name: string; title: string; rarity: 4 | 5; el: El; weapon: WeaponType; hp: number; atk: number; def: number; asc: { k: string; v: number };
  look: Look; role: Role; bio: string; dist?: boolean; starter?: boolean; limited?: boolean;
  na: Talent; skill: SkillDef & { rows: NumRow[] }; burst: SkillDef & { cost: number; rows: NumRow[] };
  passives: Passive[]; awaken: (Passive & { stat?: Record<string, number> })[]; c3: "skill" | "burst"; c5: "skill" | "burst";
}
const pct = (label: string, v: number | number[]): NumRow => ({ label, v, unit: "atk" });
const sec = (label: string, v: number): NumRow => ({ label, v, unit: "s", fixed: true });
const num = (label: string, v: number): NumRow => ({ label, v, unit: "n", fixed: true });

export const MC_LOOK: Record<"m" | "f", Look> = {
  m: { hair: "#e8eef4", style: "short", skin: "#fcd8b8", eye: "#3a9a8a", c1: "#2a3a4a", c2: "#e8e4d8", c3: "#d8b060", cape: true, streak: "#6ae8c0", scarf: "#6ae8c0" },
  f: { hair: "#e8eef4", style: "long", skin: "#fde0c8", eye: "#3a9a8a", c1: "#2a3a4a", c2: "#e8e4d8", c3: "#d8b060", cape: true, skirt: true, streak: "#6ae8c0", scarf: "#6ae8c0" },
};
export const MC_NAME = { m: "カナタ", f: "ハルカ" };
export const CHARS: CharDef[] = [
  { id: "mc", name: "カナタ", title: "七彩の旅人", rarity: 5, el: "wind", weapon: "sword", hp: 912, atk: 18, def: 57, asc: { k: "atkP", v: 0.24 }, dist: true, starter: true, role: "dps", c3: "burst", c5: "skill",
    look: MC_LOOK.m, bio: "空から落ちてきた星とともに目を覚ました旅人。この島で、いくつもの元素の力を手にしていく唯一の存在。",
    na: { name: "旅路の剣", desc: "【通常攻撃】剣で最大5段の連続攻撃。\n【重撃】スタミナを消費して、前方に2回斬りつける。\n【落下攻撃】空中から落下して地面を打ち、経路上の敵を攻撃。着地時に範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.445), pct("2段ダメージ", 0.434), pct("3段ダメージ", 0.53), pct("4段ダメージ", 0.583), pct("5段ダメージ", 0.708), pct("重撃ダメージ", [0.559, 0.607]), num("重撃スタミナ消費", 20), pct("落下期間のダメージ", 0.639), pct("低空落下攻撃", 1.28), pct("高空落下攻撃", 1.6)] },
    skill: { name: "颪の掌", kind: "vortex", mv: 1.76, cd: 5, desc: "手のひらに真空の渦を集め、前方の敵に嵐元素ダメージを与え続ける。\n【1回押し】すぐに風を解き放つ。\n【長押し】渦がだんだん大きくなり、離すと大きな爆風になる。\n【元素変化】渦が焔・潮・閃・霜に触れると、その元素を取りこみ、追加でその元素のダメージを与える（スキル1回につき1度だけ）。",
      rows: [pct("初期切裂ダメージ", 0.12), pct("最大切裂ダメージ", 0.168), pct("初期爆風ダメージ", 1.76), pct("最大爆風ダメージ", 1.92), sec("1回押しのクールタイム", 5), sec("長押しのクールタイム", 8)] },
    burst: { name: "迅嵐の行進", kind: "wave", mv: 0.808, cd: 15, cost: 60, desc: "前に進み続ける竜巻を呼び、巻きこんだ敵に嵐元素ダメージを与え続ける。\n【元素変化】竜巻が焔・潮・閃・霜に触れると、その元素を取りこみ、追加でその元素のダメージを与える（1度だけ）。",
      rows: [pct("竜巻ダメージ", 0.808), pct("付加元素ダメージ", 0.248), sec("継続時間", 6), sec("クールタイム", 15), num("元素エネルギー", 60)] },
    passives: [{ name: "風刃", desc: "通常攻撃の最後の一撃で風の刃を放ち、経路上の敵に攻撃力60%分の嵐元素ダメージを与える。" }, { name: "凪の息吹", desc: "スキルで敵を倒すと、5秒間、毎秒HPを2%回復する。5秒に1回まで。" }],
    awaken: [{ name: "呼び風", desc: "スキルの渦が、周囲5mより外の敵もゆっくりと自分の前へ吸い寄せる。" }, { name: "追い風", desc: "元素チャージ効率+16%。", stat: { er: 0.16 } }, { name: "嵐の記憶", desc: "奥義のレベル+3。" }, { name: "凪の衣", desc: "スキルの間、受けるダメージ-10%。さらに中断されにくくなる。" }, { name: "颪の記憶", desc: "スキルのレベル+3。" }, { name: "天つ風", desc: "奥義が当たった敵の嵐元素耐性-20%。元素変化していた場合、その元素の耐性も-20%。" }] },
  { id: "hinata", name: "ヒナタ", title: "見習い騎士", rarity: 4, el: "fire", weapon: "bow", hp: 793, atk: 19, def: 50, asc: { k: "atkP", v: 0.24 }, dist: true, role: "sub", c3: "burst", c5: "skill",
    look: { hair: "#ff8a3a", style: "braid", skin: "#fcd4b0", eye: "#8a3a1a", c1: "#c83a2a", c2: "#f4e4c8", c3: "#3a2a2a", acc: "goggles" },
    bio: "騎士団の見習い。いつも元気で明るく、町の子どもたちの人気者。手作りのからくりを作るのが得意。",
    na: { name: "見習いの射法", desc: "【通常攻撃】最大5回の連続射撃。\n【狙い撃ち】攻撃ボタンを長押しすると照準モード（動きながらでもOK）。溜めの途中は物理ダメージ、溜めきると焔をまとった矢になる。溜めきった矢は「弱点命中」になる。\n【落下攻撃】空中から矢の雨を放ちながら急降下し、着地時に範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.361), pct("2段ダメージ", 0.361), pct("3段ダメージ", 0.464), pct("4段ダメージ", 0.473), pct("5段ダメージ", 0.593), pct("狙い撃ち", 0.439), pct("フルチャージ狙い撃ち", 1.24), pct("落下期間のダメージ", 0.568), pct("低空落下攻撃", 1.14), pct("高空落下攻撃", 1.42)] },
    skill: { name: "からくり火鳥", kind: "turret", mv: 1.23, cd: 15, desc: "手作りの「からくり火鳥」を投げる。火鳥は周りの敵を挑発して攻撃を引きつける。耐久力はヒナタのHP上限で決まる。壊れるか時間が切れると爆発し、焔元素の範囲ダメージを与える。\n【長押し】投げる方向と距離を調整できる（長く押すほど遠くへ）。",
      rows: [pct("爆発ダメージ", 1.23), { label: "火鳥の耐久力", v: 0.416, unit: "hp", fixed: true }, sec("継続時間", 8.2), sec("クールタイム", 15)] },
    burst: { name: "炎羽の驟雨", kind: "volley", mv: 5.05, cd: 12, cost: 40, desc: "前方に火の矢の雨を降らせ、焔元素の範囲ダメージを与え続ける。",
      rows: [pct("矢の雨の合計ダメージ", 5.05), pct("矢の雨1回のダメージ", 0.2525), sec("継続時間", 2), sec("クールタイム", 12), num("元素エネルギー", 40)] },
    passives: [{ name: "張り切り", desc: "奥義の会心率+10%、範囲+30%。" }, { name: "的あて名人", desc: "狙い撃ちが弱点に命中すると、攻撃力+15%（10秒）。" }, { name: "軽い翼", desc: "チーム全員の滑空で消費するスタミナ-20%。同じ効果の天賦とは重ならない。", code: "glide", v: 0.2 }],
    awaken: [{ name: "二の矢", desc: "狙い撃ちのとき、矢を2本続けて放つ。2本目は元の20%のダメージ。" }, { name: "改造火鳥", desc: "フルチャージの狙い撃ちが火鳥の下半分に当たると、火鳥をその場で起爆する。この方法で起爆すると、追加で200%のダメージ。" }, { name: "炎の記憶", desc: "奥義のレベル+3。" }, { name: "量産型", desc: "スキルのクールタイム-20%、使える回数+1。" }, { name: "火鳥の記憶", desc: "スキルのレベル+3。" }, { name: "みんなで突撃", desc: "奥義を使ってから10秒間、チーム全員の移動速度+15%、攻撃力+15%。" }] },
  { id: "ren", name: "レン", title: "霜夜の策士", rarity: 4, el: "frost", weapon: "sword", hp: 976, atk: 19, def: 66, asc: { k: "er", v: 0.267 }, dist: true, role: "sub", c3: "skill", c5: "burst",
    look: { hair: "#2a3a6a", style: "spiky", skin: "#e8c4a8", eye: "#7ac8ff", c1: "#1e2a4a", c2: "#f4f6ff", c3: "#5a9ad8", cape: true, hideEye: true, scarf: "#f4f6ff" },
    bio: "騎士団の副隊長。いつも細い目でにこにこ笑っているが、腹の中では何手も先を読んでいる策士。",
    na: { name: "霜月流剣術", desc: "【通常攻撃】剣で最大5段の連続攻撃。\n【重撃】スタミナを消費して、前方に2回斬りつける。\n【落下攻撃】空中から落下して地面を打ち、経路上の敵を攻撃。着地時に範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.538), pct("2段ダメージ", 0.553), pct("3段ダメージ", 0.697), pct("4段ダメージ", 0.756), pct("5段ダメージ", 0.944), pct("重撃ダメージ", [0.748, 0.993]), num("重撃スタミナ消費", 20), pct("落下期間のダメージ", 0.639), pct("低空落下攻撃", 1.28), pct("高空落下攻撃", 1.6)] },
    skill: { name: "霜返し", kind: "nova", mv: 1.91, cd: 6, desc: "一瞬で凍りつく冷気を放ち、前方の敵に霜元素ダメージを与える。",
      rows: [pct("スキルダメージ", 1.91), sec("クールタイム", 6)] },
    burst: { name: "三日月氷輪", kind: "field", mv: 0.776, cd: 15, cost: 60, desc: "空気中の霜を集め、自分のまわりを回る三日月の氷刃を3本呼ぶ。氷刃はレンと一緒に動き、触れた敵に霜元素ダメージを与える。",
      rows: [pct("氷刃ダメージ", 0.776), sec("継続時間", 8), sec("クールタイム", 15), num("元素エネルギー", 60)] },
    passives: [{ name: "凍てつく恩恵", desc: "スキルが敵1体に当たるたびに、攻撃力15%分のHPを回復する。" }, { name: "霜の収穫", desc: "スキルで敵を凍らせると、その敵から元素粒子が2つ多く出る。" }, { name: "抜け道上手", desc: "チーム全員のダッシュで消費するスタミナ-20%。同じ効果の天賦とは重ならない。", code: "stam", v: 0.2 }],
    awaken: [{ name: "策士の目", desc: "霜がついた敵に対して、通常攻撃と重撃の会心率+15%。" }, { name: "長い冬", desc: "奥義の間に敵を倒すと、効果時間+2.5秒（最大15秒）。" }, { name: "霜の記憶", desc: "スキルのレベル+3。" }, { name: "とっておきの策", desc: "HPが20%未満になると、HP上限30%分のシールドを張る（20秒）。霜元素ダメージを250%の効率で吸収する。60秒に1回まで。" }, { name: "氷輪の記憶", desc: "奥義のレベル+3。" }, { name: "四日月", desc: "奥義の氷刃が1本増え、奥義を使うと元素エネルギーが15回復する。" }] },
  { id: "shion", name: "シオン", title: "紫苑の魔女", rarity: 4, el: "volt", weapon: "catalyst", hp: 802, atk: 19, def: 48, asc: { k: "em", v: 96 }, dist: true, role: "sub", c3: "burst", c5: "skill",
    look: { hair: "#6a3aa8", style: "long", skin: "#fde4d0", eye: "#b47aff", c1: "#4a2a6a", c2: "#c8a8e8", c3: "#ffd84a", acc: "witch", skirt: true },
    bio: "町はずれの古い図書館に住む魔女。おっとりしているが、怒らせると雷が落ちる。紫苑の花とランタンが大好き。",
    na: { name: "紫電の詠唱", desc: "【通常攻撃】閃電による最大4段の攻撃で、閃元素ダメージを与える。\n【重撃】スタミナを消費し、短く詠唱してから閃元素の範囲ダメージを与える。\n【落下攻撃】雷の力を集めながら落下し、着地時に閃元素の範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.396), pct("2段ダメージ", 0.359), pct("3段ダメージ", 0.428), pct("4段ダメージ", 0.549), pct("重撃ダメージ", 1.77), num("重撃スタミナ消費", 50), pct("落下期間のダメージ", 0.568), pct("低空落下攻撃", 1.14), pct("高空落下攻撃", 1.42)] },
    skill: { name: "紫電の灯", kind: "chain", mv: 0.8, cd: 1, desc: "【1回押し】自動で敵を追いかける稲妻の玉を放つ。当たると閃元素ダメージを与え、近くの敵に「誘雷」を1重つける（最大3重）。\n【長押し】短く詠唱してから雷を落とし、周りのすべての敵に閃元素ダメージ。「誘雷」がついた敵は、重なった数に応じてダメージが大きくなり、誘雷が消える。",
      rows: [pct("1回押しダメージ", 0.8), sec("1回押しのクールタイム", 1), pct("長押しダメージ（誘雷なし）", 3.2), pct("長押しダメージ（誘雷1重）", 3.68), pct("長押しダメージ（誘雷2重）", 4.24), pct("長押しダメージ（誘雷3重）", 4.87), sec("長押しのクールタイム", 16)] },
    burst: { name: "紫苑の雷灯", kind: "turret", mv: 0.366, cd: 20, cost: 80, desc: "紫苑の雷灯を呼び、強い雷の力で周りの敵を吹き飛ばす。15秒間、雷灯は周りの敵に放電し続け、閃元素ダメージを与える（高さの制限なし）。",
      rows: [pct("放電ダメージ", 0.366), sec("継続時間", 15), sec("クールタイム", 20), num("元素エネルギー", 80)] },
    passives: [{ name: "誘い雷", desc: "重撃が当たった敵にも「誘雷」をつける。" }, { name: "静電の帳", desc: "奥義の攻撃を受けた敵の防御力-15%（10秒）。" }, { name: "調合上手", desc: "調合のとき、20%の確率で材料の一部が戻ってくる。（調合はまだ準備中）" }],
    awaken: [{ name: "帯びる魔力", desc: "スキルを長押しで使ったあと、敵に当たるたびに元素エネルギーが2回復する。1回で最大10まで。" }, { name: "魔女の構え", desc: "スキルを長押ししている間、防御力+25%、中断されにくくなる。" }, { name: "雷灯の記憶", desc: "奥義のレベル+3。" }, { name: "三叉の稲妻", desc: "奥義の放電が1〜3本に増える。" }, { name: "紫電の記憶", desc: "スキルのレベル+3。" }, { name: "お出迎え", desc: "シオンが登場したとき、周りの敵に「誘雷」を3重つける。5秒に1回まで。" }] },
];
export const charById = (id: string) => CHARS.find((c) => c.id === id)!;
export function applyMcGender(g: "m" | "f") { const c = charById("mc"); c.name = MC_NAME[g]; c.look = MC_LOOK[g]; }
// 数値表の実際の値（天賦レベルで伸びる）
export const rowVal = (r: NumRow, lvl: number) => { const m = r.fixed ? 1 : 1 + (lvl - 1) * 0.1; return Array.isArray(r.v) ? r.v.map((x) => x * m) : r.v * m; };
