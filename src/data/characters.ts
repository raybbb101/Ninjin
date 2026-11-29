import type { El } from "./elements";
// v0.5 キャラクター全面リニューアル。古いキャラは全員削除。
export type WeaponType = "sword" | "claymore" | "polearm" | "bow" | "catalyst";
export const WEAPON_TYPE_NAME: Record<WeaponType, string> = { sword: "片手剣", claymore: "両手剣", polearm: "長柄武器", bow: "弓", catalyst: "法器" };
export type SkillKind = "wave" | "nova" | "dash" | "turret" | "field" | "shield" | "volley" | "infuse" | "buff" | "meteor" | "chain" | "vortex" | "leap" | "stance" | "aim";
export type Role = "na" | "ca" | "plunge" | "skill" | "burst" | "summon" | "support" | "heal" | "shield" | "dps" | "sub";
export const ROLE_NAME: Record<Role, string> = { na: "通常攻撃アタッカー", ca: "重撃アタッカー", plunge: "落下攻撃アタッカー", skill: "スキルアタッカー", burst: "奥義アタッカー", summon: "召喚・継続ダメージ", support: "サポート", heal: "回復サポート", shield: "シールドサポート", dps: "アタッカー", sub: "サブアタッカー" };
export interface Look { hair: string; style: "short" | "long" | "ponytail" | "twin" | "spiky" | "bob" | "bun" | "braid"; skin: string; eye: string; c1: string; c2: string; c3: string; acc?: "hat" | "horns" | "ears" | "hood" | "band" | "crown" | "flower" | "mask" | "witch" | "goggles" | "wolf" | "tricorne" | "bandana"; tail?: string; drop?: boolean; apron?: string; gourd?: boolean; pan?: boolean; cape?: boolean; skirt?: boolean; tall?: number; streak?: string; scarf?: string; hideEye?: boolean }
// 数値表：v は天賦Lv1の値。unit: atk=攻撃力%, hp=HP上限%, s=秒, n=そのまま, pct=%
export interface NumRow { label: string; v: number | number[]; unit: "atk" | "hp" | "s" | "n" | "pct" | "stam" | "hpflat" | "flat"; fixed?: boolean; g?: number | number[] }
export interface Talent { name: string; desc: string; rows: NumRow[] }
export interface Passive { name: string; desc: string; code?: string; v?: number }
export interface SkillDef { icon?: string; name: string; kind: SkillKind; mv: number; cd: number; desc: string; r?: number; n?: number; dur?: number; heal?: number; shield?: number; buff?: number }
export interface CharDef {
  id: string; name: string; title: string; rarity: 4 | 5; el: El; weapon: WeaponType; hp: number; atk: number; def: number; asc: { k: string; v: number };
  look: Look; role: Role; bio: string; dist?: boolean; starter?: boolean; limited?: boolean;
  na: Talent; skill: SkillDef & { rows: NumRow[] }; burst: SkillDef & { cost: number; rows: NumRow[] };
  passives: Passive[]; awaken: (Passive & { stat?: Record<string, number> })[]; c3: "skill" | "burst"; c5: "skill" | "burst"; extra?: { name: string; desc: string; locked?: boolean };
}
const pct = (label: string, v: number | number[]): NumRow => ({ label, v, unit: "atk" });
const sec = (label: string, v: number): NumRow => ({ label, v, unit: "s", fixed: true });
const num = (label: string, v: number): NumRow => ({ label, v, unit: "n", fixed: true });
// Lv1の値と、あるレベルの値から伸び方を決める
const gOf = (v1: number, vL: number, L: number) => (vL / v1 - 1) / (L - 1);
const pg = (label: string, v1: number, vL: number, L: number): NumRow => ({ label, v: v1, unit: "atk", g: gOf(v1, vL, L) });
const hpf = (label: string, p1: number, f1: number, pL?: number, fL?: number, L = 8): NumRow => ({ label, v: [p1, f1], unit: "hpflat", g: pL ? [gOf(p1, pL, L), gOf(f1, fL!, L)] : [0.1, 0.125] });
const pct2 = (label: string, v1: number, vL: number, L: number): NumRow => ({ label, v: v1, unit: "pct", g: gOf(v1, vL, L) });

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
    skill: { icon: "windball", name: "颪の掌", kind: "vortex", mv: 1.76, cd: 5, desc: "手のひらに真空の渦を集め、前方の敵に嵐元素ダメージを与え続ける。\n【1回押し】すぐに風を解き放つ。\n【長押し】渦がだんだん大きくなり、離すと大きな爆風になる。\n【元素変化】渦が焔・潮・閃・霜に触れると、その元素を取りこみ、追加でその元素のダメージを与える（スキル1回につき1度だけ）。",
      rows: [pct("初期切裂ダメージ", 0.12), pct("最大切裂ダメージ", 0.168), pct("初期爆風ダメージ", 1.76), pct("最大爆風ダメージ", 1.92), sec("1回押しのクールタイム", 5), sec("長押しのクールタイム", 8)] },
    burst: { icon: "tornado", name: "迅嵐の行進", kind: "wave", mv: 0.808, cd: 15, cost: 60, desc: "前に進み続ける竜巻を呼び、巻きこんだ敵に嵐元素ダメージを与え続ける。\n【元素変化】竜巻が焔・潮・閃・霜に触れると、その元素を取りこみ、追加でその元素のダメージを与える（1度だけ）。",
      rows: [pct("竜巻ダメージ", 0.808), pct("付加元素ダメージ", 0.248), sec("継続時間", 6), sec("クールタイム", 15), num("元素エネルギー", 60)] },
    passives: [{ name: "風刃", desc: "通常攻撃の最後の一撃で風の刃を放ち、経路上の敵に攻撃力60%分の嵐元素ダメージを与える。" }, { name: "凪の息吹", desc: "スキルで敵を倒すと、5秒間、毎秒HPを2%回復する。5秒に1回まで。" }],
    awaken: [{ name: "呼び風", desc: "スキルの渦が、周囲5mより外の敵もゆっくりと自分の前へ吸い寄せる。" }, { name: "追い風", desc: "元素チャージ効率+16%。", stat: { er: 0.16 } }, { name: "嵐の記憶", desc: "奥義のレベル+3。" }, { name: "凪の衣", desc: "スキルの間、受けるダメージ-10%。さらに中断されにくくなる。" }, { name: "颪の記憶", desc: "スキルのレベル+3。" }, { name: "天つ風", desc: "奥義が当たった敵の嵐元素耐性-20%。元素変化していた場合、その元素の耐性も-20%。" }] },
  { id: "hinata", name: "ヒナタ", title: "見習い騎士", rarity: 4, el: "fire", weapon: "bow", hp: 793, atk: 19, def: 50, asc: { k: "atkP", v: 0.24 }, dist: true, role: "sub", c3: "burst", c5: "skill",
    look: { hair: "#ff8a3a", style: "braid", skin: "#fcd4b0", eye: "#8a3a1a", c1: "#c83a2a", c2: "#f4e4c8", c3: "#3a2a2a", acc: "goggles" },
    bio: "騎士団の見習い。いつも元気で明るく、町の子どもたちの人気者。手作りのからくりを作るのが得意。",
    na: { name: "見習いの射法", desc: "【通常攻撃】最大5回の連続射撃。\n【狙い撃ち】攻撃ボタンを長押しすると照準モード（動きながらでもOK）。溜めの途中は物理ダメージ、溜めきると焔をまとった矢になる。溜めきった矢は「弱点命中」になる。\n【落下攻撃】空中から矢の雨を放ちながら急降下し、着地時に範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.361), pct("2段ダメージ", 0.361), pct("3段ダメージ", 0.464), pct("4段ダメージ", 0.473), pct("5段ダメージ", 0.593), pct("狙い撃ち", 0.439), pct("フルチャージ狙い撃ち", 1.24), pct("落下期間のダメージ", 0.568), pct("低空落下攻撃", 1.14), pct("高空落下攻撃", 1.42)] },
    skill: { icon: "firebird", name: "からくり火鳥", kind: "turret", mv: 1.23, cd: 15, desc: "手作りの「からくり火鳥」を投げる。火鳥は周りの敵を挑発して攻撃を引きつける。耐久力はヒナタのHP上限で決まる。壊れるか時間が切れると爆発し、焔元素の範囲ダメージを与える。\n【長押し】投げる方向と距離を調整できる（長く押すほど遠くへ）。",
      rows: [pct("爆発ダメージ", 1.23), { label: "火鳥の耐久力", v: 0.416, unit: "hp", fixed: true }, sec("継続時間", 8.2), sec("クールタイム", 15)] },
    burst: { icon: "arrowrain", name: "炎羽の驟雨", kind: "volley", mv: 5.05, cd: 12, cost: 40, desc: "前方に火の矢の雨を降らせ、焔元素の範囲ダメージを与え続ける。",
      rows: [pct("矢の雨の合計ダメージ", 5.05), pct("矢の雨1回のダメージ", 0.2525), sec("継続時間", 2), sec("クールタイム", 12), num("元素エネルギー", 40)] },
    passives: [{ name: "張り切り", desc: "奥義の会心率+10%、範囲+30%。" }, { name: "的あて名人", desc: "狙い撃ちが弱点に命中すると、攻撃力+15%（10秒）。" }, { name: "軽い翼", desc: "チーム全員の滑空で消費するスタミナ-20%。同じ効果の天賦とは重ならない。", code: "glide", v: 0.2 }],
    awaken: [{ name: "二の矢", desc: "狙い撃ちのとき、矢を2本続けて放つ。2本目は元の20%のダメージ。" }, { name: "改造火鳥", desc: "フルチャージの狙い撃ちが火鳥の下半分に当たると、火鳥をその場で起爆する。この方法で起爆すると、追加で200%のダメージ。" }, { name: "炎の記憶", desc: "奥義のレベル+3。" }, { name: "量産型", desc: "スキルのクールタイム-20%、使える回数+1。" }, { name: "火鳥の記憶", desc: "スキルのレベル+3。" }, { name: "みんなで突撃", desc: "奥義を使ってから10秒間、チーム全員の移動速度+15%、攻撃力+15%。" }] },
  { id: "ren", name: "レン", title: "霜夜の策士", rarity: 4, el: "frost", weapon: "sword", hp: 976, atk: 19, def: 66, asc: { k: "er", v: 0.267 }, dist: true, role: "sub", c3: "skill", c5: "burst",
    look: { hair: "#2a3a6a", style: "spiky", skin: "#e8c4a8", eye: "#7ac8ff", c1: "#1e2a4a", c2: "#f4f6ff", c3: "#5a9ad8", cape: true, hideEye: true, scarf: "#f4f6ff" },
    bio: "騎士団の副隊長。いつも細い目でにこにこ笑っているが、腹の中では何手も先を読んでいる策士。",
    na: { name: "霜月流剣術", desc: "【通常攻撃】剣で最大5段の連続攻撃。\n【重撃】スタミナを消費して、前方に2回斬りつける。\n【落下攻撃】空中から落下して地面を打ち、経路上の敵を攻撃。着地時に範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.538), pct("2段ダメージ", 0.553), pct("3段ダメージ", 0.697), pct("4段ダメージ", 0.756), pct("5段ダメージ", 0.944), pct("重撃ダメージ", [0.748, 0.993]), num("重撃スタミナ消費", 20), pct("落下期間のダメージ", 0.639), pct("低空落下攻撃", 1.28), pct("高空落下攻撃", 1.6)] },
    skill: { icon: "iceshards", name: "霜返し", kind: "nova", mv: 1.91, cd: 6, desc: "一瞬で凍りつく冷気を放ち、前方の敵に霜元素ダメージを与える。",
      rows: [pct("スキルダメージ", 1.91), sec("クールタイム", 6)] },
    burst: { icon: "icecrescent", name: "三日月氷輪", kind: "field", mv: 0.776, cd: 15, cost: 60, desc: "空気中の霜を集め、自分のまわりを回る三日月の氷刃を3本呼ぶ。氷刃はレンと一緒に動き、触れた敵に霜元素ダメージを与える。",
      rows: [pct("氷刃ダメージ", 0.776), sec("継続時間", 8), sec("クールタイム", 15), num("元素エネルギー", 60)] },
    passives: [{ name: "凍てつく恩恵", desc: "スキルが敵1体に当たるたびに、攻撃力15%分のHPを回復する。" }, { name: "霜の収穫", desc: "スキルで敵を凍らせると、その敵から元素粒子が2つ多く出る。" }, { name: "抜け道上手", desc: "チーム全員のダッシュで消費するスタミナ-20%。同じ効果の天賦とは重ならない。", code: "stam", v: 0.2 }],
    awaken: [{ name: "策士の目", desc: "霜がついた敵に対して、通常攻撃と重撃の会心率+15%。" }, { name: "長い冬", desc: "奥義の間に敵を倒すと、効果時間+2.5秒（最大15秒）。" }, { name: "霜の記憶", desc: "スキルのレベル+3。" }, { name: "とっておきの策", desc: "HPが20%未満になると、HP上限30%分のシールドを張る（20秒）。霜元素ダメージを250%の効率で吸収する。60秒に1回まで。" }, { name: "氷輪の記憶", desc: "奥義のレベル+3。" }, { name: "四日月", desc: "奥義の氷刃が1本増え、奥義を使うと元素エネルギーが15回復する。" }] },
  { id: "shion", name: "シオン", title: "紫苑の魔女", rarity: 4, el: "volt", weapon: "catalyst", hp: 802, atk: 19, def: 48, asc: { k: "em", v: 96 }, dist: true, role: "sub", c3: "burst", c5: "skill",
    look: { hair: "#6a3aa8", style: "long", skin: "#fde4d0", eye: "#b47aff", c1: "#4a2a6a", c2: "#c8a8e8", c3: "#ffd84a", acc: "witch", skirt: true },
    bio: "町はずれの古い図書館に住む魔女。おっとりしているが、怒らせると雷が落ちる。紫苑の花とランタンが大好き。",
    na: { name: "紫電の詠唱", desc: "【通常攻撃】閃電による最大4段の攻撃で、閃元素ダメージを与える。\n【重撃】スタミナを消費し、短く詠唱してから閃元素の範囲ダメージを与える。\n【落下攻撃】雷の力を集めながら落下し、着地時に閃元素の範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.396), pct("2段ダメージ", 0.359), pct("3段ダメージ", 0.428), pct("4段ダメージ", 0.549), pct("重撃ダメージ", 1.77), num("重撃スタミナ消費", 50), pct("落下期間のダメージ", 0.568), pct("低空落下攻撃", 1.14), pct("高空落下攻撃", 1.42)] },
    skill: { icon: "voltorb", name: "紫電の灯", kind: "chain", mv: 0.8, cd: 1, desc: "【1回押し】自動で敵を追いかける稲妻の玉を放つ。当たると閃元素ダメージを与え、近くの敵に「誘雷」を1重つける（最大3重）。\n【長押し】短く詠唱してから雷を落とし、周りのすべての敵に閃元素ダメージ。「誘雷」がついた敵は、重なった数に応じてダメージが大きくなり、誘雷が消える。",
      rows: [pct("1回押しダメージ", 0.8), sec("1回押しのクールタイム", 1), pct("長押しダメージ（誘雷なし）", 3.2), pct("長押しダメージ（誘雷1重）", 3.68), pct("長押しダメージ（誘雷2重）", 4.24), pct("長押しダメージ（誘雷3重）", 4.87), sec("長押しのクールタイム", 16)] },
    burst: { icon: "lantern", name: "紫苑の雷灯", kind: "turret", mv: 0.366, cd: 20, cost: 80, desc: "紫苑の雷灯を呼び、強い雷の力で周りの敵を吹き飛ばす。15秒間、雷灯は周りの敵に放電し続け、閃元素ダメージを与える（高さの制限なし）。",
      rows: [pct("放電ダメージ", 0.366), sec("継続時間", 15), sec("クールタイム", 20), num("元素エネルギー", 80)] },
    passives: [{ name: "誘い雷", desc: "重撃が当たった敵にも「誘雷」をつける。" }, { name: "静電の帳", desc: "奥義の攻撃を受けた敵の防御力-15%（10秒）。" }, { name: "調合上手", desc: "調合のとき、20%の確率で材料の一部が戻ってくる。（調合はまだ準備中）" }],
    awaken: [{ name: "帯びる魔力", desc: "スキルを長押しで使ったあと、敵に当たるたびに元素エネルギーが2回復する。1回で最大10まで。" }, { name: "魔女の構え", desc: "スキルを長押ししている間、防御力+25%、中断されにくくなる。" }, { name: "雷灯の記憶", desc: "奥義のレベル+3。" }, { name: "三叉の稲妻", desc: "奥義の放電が1〜3本に増える。" }, { name: "紫電の記憶", desc: "スキルのレベル+3。" }, { name: "お出迎え", desc: "シオンが登場したとき、周りの敵に「誘雷」を3重つける。5秒に1回まで。" }] },
  { id: "mio", name: "ミオ", title: "雨音の歌い手", rarity: 4, el: "water", weapon: "catalyst", hp: 821, atk: 13, def: 56, asc: { k: "hpP", v: 0.24 }, dist: true, role: "heal", c3: "burst", c5: "skill",
    look: { hair: "#9a5a3a", style: "twin", skin: "#fde4d0", eye: "#4a9ad8", c1: "#9ad0f0", c2: "#fff4e0", c3: "#5a9ad8", cape: true, skirt: true, drop: true },
    bio: "山あいの村の聖歌隊でいちばん元気な女の子。雨の日が大好きで、雨音に合わせて歌うと、まわりのみんなが元気になる。いつも小さな傘を持ち歩いている。",
    na: { name: "波音の調べ", desc: "【通常攻撃】水の音符で最大4段の攻撃を行い、潮元素ダメージを与える。\n【重撃】スタミナを消費し、少し歌ってから潮元素の範囲ダメージを与える。\n【落下攻撃】水の力を集めながら落下し、着地時に潮元素の範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.378), pct("2段ダメージ", 0.355), pct("3段ダメージ", 0.41), pct("4段ダメージ", 0.552), pct("重撃ダメージ", 1.66), num("重撃スタミナ消費", 50), pct("落下期間のダメージ", 0.568), pct("低空落下攻撃", 1.14), pct("高空落下攻撃", 1.42)] },
    skill: { icon: "raindrop", name: "雨音のハーモニー", kind: "field", mv: 0.58, cd: 32, desc: "歌う水の玉を呼び、自分のまわりに「歌声の輪」を作る。呼び出したときと、輪が敵に触れたとき、潮元素ダメージを与える。輪はキャラクターと触れた敵を潮元素で濡らす。\n【歌声の輪】・ミオの通常攻撃が当たるたびに、チーム全員のHPを回復する。重撃が当たると、その4倍回復する。\n・5秒ごとに、出場中のキャラクターのHPを回復する。\n輪は出場中のキャラクターについていく。",
      rows: [pct("水滴ダメージ", 0.58), hpf("通常攻撃1回の回復量", 0.0075, 72), hpf("継続回復量（5秒ごと）", 0.04, 385), sec("継続時間", 15), sec("クールタイム", 32)] },
    burst: { icon: "rainbow", name: "虹のフィナーレ", kind: "buff", mv: 0, cd: 20, cost: 80, desc: "とびきりの歌で空に虹をかけ、チーム全員のHPを大きく回復する。",
      rows: [hpf("回復量", 0.176, 1694, 0.282, 3177, 8), sec("クールタイム", 20), num("元素エネルギー", 80)] },
    passives: [{ name: "息つぎ", desc: "歌声の輪がある間、出場中のキャラクターが消費するスタミナ-12%。輪が消えるまで、交代しても続く。" }, { name: "アンコール", desc: "歌声の輪がある間、出場中のキャラクターが元素粒子・元素オーブを拾うと、輪の継続時間+1秒（スキル1回につき最大+5秒）。" }, { name: "おいしい差し入れ", desc: "料理を作るとき、12%の確率で2倍できる。（料理はまだ準備中）" }],
    awaken: [{ name: "発声練習", desc: "10秒ごとに、元素エネルギーが1回復する。" }, { name: "デュエット", desc: "スキルのクールタイム-15%。スキルの間、出場中のキャラクターの潮元素ダメージ+15%。" }, { name: "雨音の記憶", desc: "奥義のレベル+3。" }, { name: "声援", desc: "重撃が敵に当たるたびに、元素エネルギーが1回復する（1回の重撃で最大5）。" }, { name: "合唱の記憶", desc: "スキルのレベル+3。" }, { name: "カーテンコール", desc: "ミオが控えにいるとき、出場中のキャラクターが倒れると、HP100%で復活させる。15分に1回まで。" }] },
  { id: "ruga", name: "ルガ", title: "雷牙の狼少年", rarity: 4, el: "volt", weapon: "claymore", hp: 1003, atk: 20, def: 63, asc: { k: "phys", v: 0.3 }, dist: true, role: "dps", c3: "burst", c5: "skill",
    look: { hair: "#9aa0aa", style: "spiky", skin: "#e8c4a0", eye: "#ffb03a", c1: "#5a4a3a", c2: "#c8b898", c3: "#b47aff", acc: "wolf", tail: "#8a909a", streak: "#b47aff" },
    bio: "森で狼たちに育てられた少年。言葉は少なく荒っぽいが、むやみに暴れることはない。腕の包帯の下には、紫の雷の紋様がある。",
    na: { name: "狼牙剣", desc: "【通常攻撃】両手剣で最大4段の連続攻撃。\n【重撃】スタミナを消費し続けて剣を振り回す。最後に強い一撃。\n【落下攻撃】空中から落下して地面を打ち、着地時に範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.959), pct("2段ダメージ", 0.826), pct("3段ダメージ", 1.033), pct("4段ダメージ", 1.36), pct("重撃の連続ダメージ", 0.625), pct("重撃の最後のダメージ", 1.13), num("重撃スタミナ消費（毎秒）", 40), pct("落下期間のダメージ", 0.818), pct("低空落下攻撃", 1.64), pct("高空落下攻撃", 2.04)] },
    skill: { icon: "claw", name: "雷爪", kind: "dash", mv: 1.99, cd: 6, desc: "【1回押し】雷の爪で引っかき、閃元素ダメージ。敵に当たると「雷の印」を1つ得る（最大3つ、18秒。新しく得ると時間が戻る）。印1つにつき元素チャージ効率+20%。\n【長押し】「雷哮」：力をため、周りに閃元素の範囲ダメージ。雷の印をすべて使い、1つにつき元素エネルギーを5回復する。",
      rows: [pg("1回押しダメージ", 1.99, 3.19, 8), pg("長押しダメージ", 2.95, 4.72, 8), { label: "雷の印1つの元素チャージ効率", v: 0.2, unit: "pct", fixed: true }, num("雷の印1つの元素エネルギー回復", 5), sec("1回押しのクールタイム", 6), sec("長押しのクールタイム", 10)] },
    burst: { icon: "wolf", name: "雷狼化", kind: "buff", mv: 1.6, cd: 20, cost: 80, desc: "雷の狼の霊が体に重なり、周りに閃元素ダメージを与える。15秒間：\n・通常攻撃のたびに、雷狼も追加で攻撃する（通常攻撃ダメージの一定割合）\n・攻撃速度アップ、閃元素耐性+80%、帯電のダメージを受けない、中断されにくい\n・重撃は使えない\n控えに戻ると終わり、残り時間に応じて元素エネルギーが最大10戻る。",
      rows: [pg("発動ダメージ", 1.6, 2.72, 9), pct2("雷狼の追加ダメージ（通常攻撃ダメージの）", 0.24, 0.408, 9), pct2("攻撃速度アップ", 0.26, 0.39, 9), { label: "閃元素耐性アップ", v: 0.8, unit: "pct", fixed: true }, sec("継続時間", 15), sec("クールタイム", 20), num("元素エネルギー", 80)] },
    passives: [{ name: "狩りの勘", desc: "スキルのクールタイム-18%。奥義を使うと、スキルのクールタイムがリセットされる。" }, { name: "飢えた牙", desc: "元素エネルギーが50%以下のとき、元素チャージ効率+30%。" }, { name: "獣道", desc: "チーム全員のダッシュで消費するスタミナ-20%。同じ効果の天賦とは重ならない。", code: "stam", v: 0.2 }],
    extra: { name: "星紋の目覚め", desc: "（本来はレベル90で目覚める天賦。今は試しにON/OFFできます）\nルガは「星紋」キャラクターになる。チームに星紋キャラクターが2人以上いると「星紋の共鳴」が起こる：雷狼化の間に雷の印があふれると、攻撃力150%の閃元素範囲ダメージ（元素エネルギー+7、1秒に1回まで）。\nまた、雷狼の追加攻撃のダメージが攻撃力70%分アップする。" },
    awaken: [{ name: "獲物の匂い", desc: "元素粒子・元素オーブを拾うと、与えるダメージ+10%（8秒）。" }, { name: "とどめの牙", desc: "HP30%未満の敵への会心率+10%。" }, { name: "雷狼の記憶", desc: "奥義のレベル+3。" }, { name: "裂爪", desc: "スキルの1回押しが当たった敵の防御力-15%（7秒）。" }, { name: "雷爪の記憶", desc: "スキルのレベル+3。" }, { name: "迅雷の牙", desc: "10秒ごとに、次の通常攻撃で雷を落とし、攻撃力100%の閃元素ダメージ。雷狼化していないときは、雷の印も1つ得る。" }] },
  { id: "youta", name: "ヨウタ", title: "旅する料理人", rarity: 4, el: "fire", weapon: "polearm", hp: 912, atk: 19, def: 56, asc: { k: "em", v: 96 }, dist: true, role: "sub", c3: "skill", c5: "burst",
    look: { hair: "#5a3a2a", style: "short", skin: "#f4c8a0", eye: "#c8602a", c1: "#f4f0e8", c2: "#8a5a3a", c3: "#ff8a2a", acc: "bandana", apron: "#8a5a3a", pan: true },
    bio: "世界中のおいしいものを探して旅する料理人。相棒は、火を吹いて歩く手作りのかまどロボ「かまど丸」。食べることも作ることも大好き。",
    na: { name: "厨房槍術", desc: "【通常攻撃】長柄武器で最大5段の連続攻撃。\n【重撃】スタミナを消費し、前へ突進しながら突く。\n【落下攻撃】空中から落下して地面を打ち、着地時に範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.421), pct("2段ダメージ", 0.421), pct("3段ダメージ", 0.522), pct("4段ダメージ", 0.565), pct("5段ダメージ", 0.71), pct("重撃ダメージ", 1.22), num("重撃スタミナ消費", 25), pct("落下期間のダメージ", 0.639), pct("低空落下攻撃", 1.28), pct("高空落下攻撃", 1.6)] },
    skill: { icon: "oven", name: "出動！かまど丸", kind: "turret", mv: 1.11, cd: 12, desc: "かまどロボ「かまど丸」を呼び出す。かまど丸は前の敵に向かって火を吹き続け、焔元素の範囲ダメージを与える。",
      rows: [pg("火吹きダメージ", 1.11, 1.67, 7), sec("継続時間", 7), sec("クールタイム", 12)] },
    burst: { icon: "firering", name: "旋火輪", kind: "field", mv: 0.72, cd: 20, cost: 80, desc: "槍を3回振り回して炎を放ち、そのあと火の輪を呼ぶ。火の輪はキャラクターのまわりを回り、触れた敵に焔元素ダメージを与える。交代しても残る。",
      rows: [{ label: "振り回しダメージ（1/2/3回目）", v: [0.72, 0.88, 1.1], unit: "atk", g: [gOf(0.72, 1.37, 11), gOf(0.88, 1.67, 11), gOf(1.1, 2.08, 11)] }, pg("火の輪ダメージ", 1.12, 2.13, 11), sec("継続時間", 10), sec("クールタイム", 20), num("元素エネルギー", 80)] },
    passives: [{ name: "火力調整", desc: "かまど丸の火吹きの範囲+20%。" }, { name: "まかない", desc: "かまど丸が消えるとき、ランダムで食べ物を落とす。拾うと攻撃力アップ：食材A（+5%・5秒）、食材B（+10%・10秒）、料理（+15%・15秒）。" }, { name: "隠し味", desc: "料理を作るとき、まれに特別な料理ができる。（料理はまだ準備中）" }],
    awaken: [{ name: "焦がし", desc: "かまど丸の攻撃を受けた敵の焔元素耐性-15%（6秒）。" }, { name: "圧力鍋", desc: "通常攻撃の最後の一撃が当たると、2秒後に爆発して攻撃力75%の焔元素範囲ダメージ。" }, { name: "かまどの記憶", desc: "スキルのレベル+3。" }, { name: "とろ火", desc: "奥義の継続時間+40%。" }, { name: "火の輪の記憶", desc: "奥義のレベル+3。" }, { name: "満腹", desc: "奥義の間、チーム全員の焔元素ダメージ+15%。" }] },
  { id: "kyouka", name: "キョウカ", title: "嵐海の女船長", rarity: 4, el: "volt", weapon: "claymore", hp: 1094, atk: 19, def: 54, asc: { k: "volt", v: 0.24 }, dist: true, role: "shield", c3: "skill", c5: "burst",
    look: { hair: "#d8c8a0", style: "long", skin: "#f4d0b0", eye: "#b47aff", c1: "#1e2a4a", c2: "#f4ecd8", c3: "#d8b04a", acc: "tricorne", cape: true, gourd: true },
    bio: "嵐の海を渡る海賊船の船長。豪快でさっぱりした性格で、仲間からの信頼もあつい。お酒が大好きだけど、すぐ酔ってしまう。",
    na: { name: "船上剣法", desc: "【通常攻撃】錨のような大剣で最大5段の連続攻撃。\n【重撃】スタミナを消費し続けて剣を振り回す。最後に強い一撃。\n【落下攻撃】空中から落下して地面を打ち、着地時に範囲ダメージ。",
      rows: [pct("1段ダメージ", 0.711), pct("2段ダメージ", 0.709), pct("3段ダメージ", 0.883), pct("4段ダメージ", 0.865), pct("5段ダメージ", 1.12), pct("重撃の連続ダメージ", 0.562), pct("重撃の最後のダメージ", 1.02), num("重撃スタミナ消費（毎秒）", 40), pct("落下期間のダメージ", 0.746), pct("低空落下攻撃", 1.49), pct("高空落下攻撃", 1.86)] },
    skill: { icon: "waveshield", name: "荒波返し", kind: "shield", mv: 1.22, cd: 7.5, desc: "【1回押し】大剣を振り、閃元素ダメージ。\n【長押し】大剣を盾にして構え、シールドを張る（閃元素にとても強い。自分に閃元素がつく）。離すか時間が切れると反撃し、閃元素ダメージ。構えている間に攻撃を受けるたびに、反撃のダメージがアップする（最大2回）。",
      rows: [pg("1回押し・反撃の基本ダメージ", 1.22, 1.82, 7), pg("受けた攻撃1回ごとの追加ダメージ", 1.6, 2.4, 7), hpf("シールド吸収量", 0.144, 1386, 0.216, 2392, 7), { label: "閃元素への吸収効果", v: 2.5, unit: "pct", fixed: true }, sec("クールタイム", 7.5)] },
    burst: { icon: "stormshield", name: "荒天の雷盾", kind: "buff", mv: 1.22, cd: 20, cost: 80, desc: "雷を呼び、周りの敵に閃元素ダメージ。15秒間、出場中のキャラクターの通常攻撃・重撃が敵に当たると、雷が連鎖して閃元素ダメージを与える（1秒に1回）。また、中断されにくくなり、受けるダメージが減る。交代しても続く。",
      rows: [pg("発動ダメージ", 1.22, 2.19, 10), pg("雷の連鎖ダメージ", 0.96, 1.73, 10), pct2("受けるダメージ軽減", 0.2, 0.34, 10), num("連鎖する敵の数", 3), sec("継続時間", 15), sec("クールタイム", 20), num("元素エネルギー", 80)] },
    passives: [{ name: "受けて立つ", desc: "攻撃を受けたその瞬間に反撃すると、最大のダメージアップを得る。" }, { name: "勝負どころ", desc: "最大ダメージアップの反撃をしたあと10秒間、通常攻撃と重撃の速度+15%、ダメージ+15%。重撃が早く出せる。" }, { name: "海の女", desc: "チーム全員の水泳で消費するスタミナ-20%。同じ効果の天賦とは重ならない。", code: "swim", v: 0.2 }],
    extra: { name: "天輝伝導", locked: true, desc: "（まだ目覚めていない天賦です）\nスキルを長押ししている間、0.8秒ごとに自動で反撃の力を1つためる。反撃が当たると、ためた数に応じて、スキルのクールタイム短縮・元素エネルギー+8（15秒に1回）。「極光の場」の中では「天輝伝導」の状態になる。" },
    awaken: [{ name: "船長の盾", desc: "奥義を使うと、HP上限16%分のシールドを張る（15秒、閃元素にとても強い）。" }, { name: "雷の分かれ道", desc: "奥義の雷の連鎖が、さらに2体多く連鎖する。" }, { name: "荒波の記憶", desc: "スキルのレベル+3。" }, { name: "返り討ち", desc: "攻撃を受けたあと10秒間、通常攻撃に攻撃力20%分の閃元素ダメージが加わる。" }, { name: "雷盾の記憶", desc: "奥義のレベル+3。" }, { name: "嵐の支配者", desc: "奥義の間、周りの敵の閃元素耐性-15%。（まだ目覚めていない天賦がそろうと、さらに強くなる）" }] },
];
export const charById = (id: string) => CHARS.find((c) => c.id === id)!;
export function applyMcGender(g: "m" | "f") { const c = charById("mc"); c.name = MC_NAME[g]; c.look = MC_LOOK[g]; }
// 数値表の実際の値（天賦レベルで伸びる）
export const rowVal = (r: NumRow, lvl: number) => { const gr = (i: number) => (r.fixed ? 0 : Array.isArray(r.g) ? r.g[i] ?? 0.1 : r.g ?? 0.1), m = (i: number) => 1 + (lvl - 1) * gr(i); return Array.isArray(r.v) ? r.v.map((x, i) => x * m(i)) : r.v * m(0); };
