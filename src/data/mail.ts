export interface Mail { id: string; from: string; title: string; body: string; items: Record<string, number>; date: string }
export const MAILS: Mail[] = [
  { id: "mc_gift", from: "NINJIN運営", date: "2026/11/29", title: "旅のはじまり", items: { "char:mc": 1 },
    body: "ヨスガ諸島へようこそ！\n\nあなたの旅の主人公「七彩の旅人」を贈ります。\n受け取るときに、旅人の姿（男の子／女の子）を選んでね。性別だけが違い、能力は同じです。選んだあとは変えられません。" },
  { id: "friends_gift", from: "NINJIN運営", date: "2026/11/29", title: "旅の仲間たち", items: { "char:hinata": 1, "char:ren": 1, "char:shion": 1 },
    body: "旅の仲間を3人贈ります！\n\n・ヒナタ（★4・焔・弓）元気な見習い騎士\n・レン（★4・霜・片手剣）霜夜の策士\n・シオン（★4・閃・法器）紫苑の魔女\n\n「訓練場」ではレベル90・天賦Lv10で技を試せるよ（期間限定）。" },
  { id: "apology_renewal", from: "NINJIN運営", date: "2026/11/27", title: "再リニューアルのお知らせとお詫び", items: { gem: 80000 },
    body: "いつもNINJINを遊んでくれてありがとう！\n\nNINJINは、これからもう一度大きなリニューアルを予定しています。\nご迷惑をおかけしてごめんなさい。\n\nお詫びとして、祈願500回分の星晶を贈ります。\nこれからもよろしくね！" },
  { id: "update_v04", from: "NINJIN運営", date: "2026/11/26", title: "大型アップデートのお知らせとプレゼント", items: { gem: 16000 },
    body: "いつもNINJINを遊んでくれてありがとう！\n\n大型アップデートを行いました。\n・マップが広くなり「木漏れ日の森」が登場\n・キャラクターが26人に！ 全員のスキルをリニューアル、固有天賦も追加\n・祈願をリニューアル（全キャラ恒常、元素ごとのキャラ祈願、★5の指定）\n・交換所、元素の学び舎、イベント「星海の螺旋」を追加\n\nアップデート記念として、祈願100回分の星晶を贈ります。" },
  { id: "apology_v02", from: "NINJIN運営", date: "2026/11/26", title: "バランス調整とメンテナンスのお詫び", items: { gem: 8000 },
    body: "いつもNINJINを遊んでくれてありがとう！\n\n敵やボスが強すぎて先に進めない問題がありました。ごめんなさい。\nバランスを調整したので、もう一度挑戦してみてね。\n\nお詫びとして、祈願50回分の星晶を贈ります。" },
  { id: "welcome_beginner", from: "NINJIN運営", date: "2026/11/26", title: "初心者応援ギフト", items: { ticket_s: 30, ticket_g: 20 },
    body: "ヨスガ諸島へようこそ！\n\n冒険のスタートを応援するプレゼントです。\n・常設祈願 30回分（銀の願い札×30）\n・限定キャラ祈願 10回分＋武器祈願 10回分（金の願い札×20）\n\n「はじめての願い」では、50回以内に好きな★5キャラが必ず手に入るよ！" },
];
