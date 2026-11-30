// ボタンのアイコン（キャラごとのスキル・奥義、武器ごとの攻撃、ジャンプ、ダッシュ）
const cache = new Map<string, string>();
type C2 = CanvasRenderingContext2D;
function mk(key: string, draw: (c: C2) => void, S = 64) {
  if (cache.has(key)) return cache.get(key)!;
  const cv = document.createElement("canvas"); cv.width = cv.height = S; const c = cv.getContext("2d")!;
  c.translate(S / 2, S / 2); c.lineCap = "round"; c.lineJoin = "round"; draw(c);
  const u = cv.toDataURL(); cache.set(key, u); return u;
}
const star = (c: C2, x: number, y: number, r: number) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); };
const arrow = (c: C2, x0: number, y0: number, x1: number, y1: number, head = 8) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); const a = Math.atan2(y1 - y0, x1 - x0); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - Math.cos(a - 0.5) * head, y1 - Math.sin(a - 0.5) * head); c.moveTo(x1, y1); c.lineTo(x1 - Math.cos(a + 0.5) * head, y1 - Math.sin(a + 0.5) * head); c.stroke(); };
const bolt = (c: C2, pts: number[][]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
export function skillIcon(key: string, color: string, burst = false): string {
  return mk("sk:" + key + color + burst, (c) => {
    c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 4; c.shadowColor = color; c.shadowBlur = burst ? 10 : 4;
    switch (key) {
      case "windball": for (let k = 0; k < 3; k++) { c.beginPath(); for (let t = 0; t < 4.2; t += 0.15) { const a = t + (k * Math.PI * 2) / 3, r = 4 + t * 3.4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); } c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill(); break;
      case "tornado": for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(Math.sin(i) * 2, -18 + i * 7, 18 - i * 2.6, 3.5, 0, 0, 7); c.stroke(); } break;
      case "firebird": c.beginPath(); c.moveTo(-18, 6); c.quadraticCurveTo(-6, -16, 4, -4); c.quadraticCurveTo(14, -18, 20, -10); c.quadraticCurveTo(12, 2, 4, 4); c.quadraticCurveTo(-4, 16, -18, 6); c.fill(); c.fillStyle = "#1a1424"; c.beginPath(); c.arc(10, -8, 2, 0, 7); c.fill(); break;
      case "arrowrain": c.lineWidth = 3; for (const [x, y] of [[-14, -18], [0, -22], [14, -16], [-7, -4], [8, -2]]) arrow(c, x - 6, y - 4, x + 4, y + 14, 6); c.beginPath(); c.ellipse(0, 20, 20, 4, 0, 0, 7); c.stroke(); break;
      case "iceshards": for (let i = 0; i < 5; i++) { const a = -0.7 + i * 0.35; c.save(); c.rotate(a); c.beginPath(); c.moveTo(-14, 0); c.lineTo(4, -4); c.lineTo(22, 0); c.lineTo(4, 4); c.closePath(); c.fill(); c.restore(); } break;
      case "icecrescent": for (let i = 0; i < 3; i++) { c.save(); c.rotate((i * Math.PI * 2) / 3); c.beginPath(); c.arc(0, -14, 9, Math.PI * 0.15, Math.PI * 0.95); c.arc(3, -17, 7, Math.PI * 0.9, Math.PI * 0.2, true); c.fill(); c.restore(); } c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); break;
      case "voltorb": c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); c.lineWidth = 3; bolt(c, [[9, -3], [16, -8], [14, -2], [22, -6]]); bolt(c, [[-8, 5], [-15, 10], [-13, 4], [-21, 8]]); bolt(c, [[2, -10], [-2, -18], [4, -16], [1, -24]]); break;
      case "lantern": c.lineWidth = 3; c.strokeRect(-9, -10, 18, 20); c.beginPath(); c.moveTo(-11, -10); c.lineTo(0, -18); c.lineTo(11, -10); c.stroke(); c.beginPath(); c.arc(0, -22, 3, 0, 7); c.stroke(); bolt(c, [[-2, -6], [3, 0], [-2, 1], [3, 7]]); break;
      case "raindrop": for (const [x, y, s] of [[-10, -8, 1], [8, -14, 0.8], [2, 6, 1.2]]) { c.beginPath(); c.moveTo(x, y - 9 * s); c.quadraticCurveTo(x + 7 * s, y + 1, x, y + 5 * s); c.quadraticCurveTo(x - 7 * s, y + 1, x, y - 9 * s); c.fill(); } c.fillRect(14, 2, 2.5, 12); c.beginPath(); c.ellipse(12, 14, 4, 3, 0, 0, 7); c.fill(); break;
      case "rainbow": c.shadowBlur = 0; ["#ff6a6a", "#ffb04a", "#ffe46a", "#7ae07a", "#6ab8ff", "#9a7aff"].forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(0, 10, 22 - i * 3, Math.PI, 0); c.stroke(); }); c.fillStyle = "#fff"; star(c, 0, -2, 5); break;
      case "claw": c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-16 + i * 8, -18); c.quadraticCurveTo(-2 + i * 8, -2, 4 + i * 6, 18); c.stroke(); } break;
      case "wolf": c.beginPath(); c.moveTo(-18, 12); c.lineTo(-14, -16); c.lineTo(-4, -6); c.lineTo(4, -6); c.lineTo(14, -16); c.lineTo(18, 12); c.lineTo(0, 20); c.closePath(); c.fill(); c.fillStyle = "#1a1424"; c.fillRect(-9, 0, 5, 3); c.fillRect(4, 0, 5, 3); c.strokeStyle = "#fff"; c.lineWidth = 2; bolt(c, [[-4, 8], [0, 12], [-2, 14], [2, 18]]); break;
      case "oven": c.beginPath(); c.arc(0, 4, 15, Math.PI, 0); c.lineTo(15, 16); c.lineTo(-15, 16); c.closePath(); c.fill(); c.fillRect(6, -18, 6, 10); c.fillStyle = "#1a1424"; c.beginPath(); c.arc(0, 10, 6, Math.PI, 0); c.fill(); c.fillStyle = "#ffd84a"; c.beginPath(); c.moveTo(-4, 10); c.quadraticCurveTo(0, 0, 4, 10); c.fill(); break;
      case "firering": c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.stroke(); for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3, x = Math.cos(a) * 14, y = Math.sin(a) * 14; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); } break;
      case "waveshield": c.beginPath(); c.moveTo(0, -20); c.lineTo(17, -12); c.lineTo(14, 8); c.lineTo(0, 20); c.lineTo(-14, 8); c.lineTo(-17, -12); c.closePath(); c.stroke(); c.lineWidth = 3; bolt(c, [[-2, -10], [4, -2], [-3, 2], [3, 12]]); break;
      case "stormshield": c.lineWidth = 3; c.beginPath(); c.ellipse(0, 4, 22, 9, 0, 0, 7); c.stroke(); c.beginPath(); c.arc(0, -2, 9, 0, 7); c.fill(); bolt(c, [[-20, 2], [-14, -10], [-10, -4], [-4, -18]]); bolt(c, [[20, 2], [14, -10], [10, -4], [4, -18]]); break;
      case "rockguard": c.beginPath(); c.moveTo(0, -20); c.lineTo(16, -12); c.lineTo(13, 8); c.lineTo(0, 20); c.lineTo(-13, 8); c.lineTo(-16, -12); c.closePath(); c.fill(); c.fillStyle = "#1a1424"; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 0); c.lineTo(0, 10); c.lineTo(-7, 0); c.closePath(); c.fill(); break;
      case "rockbroom": c.save(); c.rotate(-0.6); c.fillRect(-3, -24, 6, 34); c.beginPath(); c.moveTo(-8, 8); c.lineTo(8, 8); c.lineTo(12, 22); c.lineTo(-12, 22); c.closePath(); c.fill(); c.restore(); for (const [x, y] of [[14, -14], [18, 4], [-16, 14]]) { c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 5); c.lineTo(x - 5, y); c.closePath(); c.fill(); } break;
      case "frostseal": c.lineWidth = 3; c.beginPath(); c.ellipse(0, 8, 20, 8, 0, 0, 7); c.stroke(); for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * Math.PI) / 3); c.beginPath(); c.moveTo(0, -4); c.lineTo(0, -16); c.moveTo(0, -12); c.lineTo(4, -16); c.moveTo(0, -12); c.lineTo(-4, -16); c.stroke(); c.restore(); } break;
      case "spiritblades": for (const x of [-12, 0, 12]) { c.beginPath(); c.moveTo(x, 20 - (x === 0 ? 6 : 0)); c.lineTo(x - 4, -10); c.lineTo(x, -22); c.lineTo(x + 4, -10); c.closePath(); c.fill(); } break;
      case "windspirit": c.beginPath(); c.arc(0, 2, 12, 0, 7); c.fill(); c.fillStyle = "#1a1424"; c.fillRect(-6, -1, 3, 4); c.fillRect(3, -1, 3, 4); c.lineWidth = 3; c.beginPath(); c.arc(0, 2, 18, -2.6, -0.6); c.stroke(); c.beginPath(); c.arc(0, 2, 18, 0.5, 2.5); c.stroke(); break;
      case "flask": c.beginPath(); c.moveTo(-4, -20); c.lineTo(4, -20); c.lineTo(4, -6); c.lineTo(16, 16); c.lineTo(-16, 16); c.lineTo(-4, -6); c.closePath(); c.fill(); c.fillStyle = "#1a1424"; c.beginPath(); c.arc(-4, 8, 3, 0, 7); c.arc(6, 4, 2, 0, 7); c.fill(); break;
      case "gale": c.lineWidth = 4; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-20, -10 + k * 10); c.quadraticCurveTo(6, -16 + k * 10, 20, -6 + k * 10); c.stroke(); } break;
      case "windgarden": for (let i = 0; i < 5; i++) { c.save(); c.rotate((i * Math.PI * 2) / 5); c.beginPath(); c.ellipse(0, -11, 6, 10, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = "#ffffff"; c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill(); break;
      case "rainswords": for (const x of [-12, 0, 12]) { c.beginPath(); c.moveTo(x, 18); c.lineTo(x - 3, -8); c.lineTo(x, -14); c.lineTo(x + 3, -8); c.closePath(); c.fill(); c.fillRect(x - 6, -10, 12, 2.5); } c.beginPath(); c.arc(0, -20, 3, 0, 7); c.fill(); break;
      case "swordrain": c.lineWidth = 3; for (const [x, y] of [[-14, -16], [-2, -20], [10, -14], [-8, -2], [6, 0], [16, 4]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + 12); c.stroke(); } c.beginPath(); c.ellipse(0, 20, 18, 3, 0, 0, 7); c.fill(); break;
      case "gemscreen": for (const [x, r] of [[-13, -0.3], [0, 0], [13, 0.3]]) { c.save(); c.translate(x, 2); c.rotate(r); c.fillRect(-6, -16, 12, 30); c.restore(); } c.fillStyle = "#1a1424"; c.beginPath(); c.moveTo(0, -8); c.lineTo(4, -3); c.lineTo(0, 2); c.lineTo(-4, -3); c.closePath(); c.fill(); break;
      case "gemstorm": for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, x = Math.cos(a) * 15, y = Math.sin(a) * 15; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 5, y); c.lineTo(x, y + 6); c.lineTo(x - 5, y); c.closePath(); c.fill(); } c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill(); break;
      case "nightcat": c.beginPath(); c.arc(0, 4, 11, 0, 7); c.fill(); c.beginPath(); c.moveTo(-10, -2); c.lineTo(-8, -14); c.lineTo(-2, -6); c.moveTo(10, -2); c.lineTo(8, -14); c.lineTo(2, -6); c.fill(); c.beginPath(); c.moveTo(-10, 4); c.lineTo(-24, -6); c.lineTo(-18, 8); c.closePath(); c.moveTo(10, 4); c.lineTo(24, -6); c.lineTo(18, 8); c.closePath(); c.fill(); c.fillStyle = "#ffd84a"; c.fillRect(-6, 1, 3, 3); c.fillRect(3, 1, 3, 3); break;
      case "blackthunder": c.beginPath(); c.moveTo(-24, -4); c.quadraticCurveTo(-10, -16, 0, -4); c.quadraticCurveTo(10, -16, 24, -4); c.lineTo(14, 2); c.lineTo(0, 0); c.lineTo(-14, 2); c.closePath(); c.fill(); c.lineWidth = 3; bolt(c, [[0, 2], [-5, 10], [2, 10], [-3, 22]]); break;
      case "dashslash": c.lineWidth = 4; c.beginPath(); c.arc(-4, 4, 18, -1.2, 0.6); c.stroke(); c.lineWidth = 2.5; for (const y of [-6, 2, 10]) { c.beginPath(); c.moveTo(-22, y); c.lineTo(-12, y); c.stroke(); } break;
      case "campfire": c.lineWidth = 3; c.beginPath(); c.moveTo(-14, 18); c.lineTo(14, 10); c.moveTo(14, 18); c.lineTo(-14, 10); c.stroke(); c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(14, -2, 8, 10); c.quadraticCurveTo(0, 4, -8, 10); c.quadraticCurveTo(-14, -2, 0, -20); c.fill(); break;
      case "flameslash": c.lineWidth = 5; c.beginPath(); c.arc(0, 6, 20, -2.6, -0.4); c.stroke(); c.lineWidth = 2; for (const x of [-10, 2, 14]) { c.beginPath(); c.moveTo(x, 10); c.quadraticCurveTo(x + 4, 2, x, -4); c.stroke(); } break;
      case "phoenix": c.beginPath(); c.moveTo(0, -18); c.quadraticCurveTo(6, -6, 24, -12); c.quadraticCurveTo(14, 0, 6, 4); c.lineTo(10, 20); c.lineTo(0, 10); c.lineTo(-10, 20); c.lineTo(-6, 4); c.quadraticCurveTo(-14, 0, -24, -12); c.quadraticCurveTo(-6, -6, 0, -18); c.fill(); break;
      case "lanternghost": c.beginPath(); c.arc(-4, -4, 11, Math.PI, 0); c.lineTo(7, 12); c.lineTo(3, 8); c.lineTo(-1, 12); c.lineTo(-5, 8); c.lineTo(-9, 12); c.lineTo(-15, 12); c.closePath(); c.fill(); c.fillStyle = "#1a1424"; c.fillRect(-9, -6, 3, 3); c.fillRect(-2, -6, 3, 3); c.fillStyle = color; c.fillRect(12, -2, 8, 10); break;
      case "talisman": c.fillRect(-9, -20, 18, 40); c.fillStyle = "#1a1424"; c.fillRect(-2, -15, 4, 22); c.fillRect(-6, -10, 12, 3); c.fillRect(-6, -2, 12, 3); c.beginPath(); c.arc(0, 13, 3, 0, 7); c.fill(); break;
      case "starshadow": c.globalAlpha = 0.7; c.beginPath(); c.arc(0, -10, 7, 0, 7); c.fill(); c.beginPath(); c.moveTo(-9, -2); c.lineTo(9, -2); c.lineTo(12, 20); c.lineTo(-12, 20); c.closePath(); c.fill(); c.globalAlpha = 1; c.fillStyle = "#ffffff"; star(c, 0, 6, 5); break;
      case "starbubble": c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 18, 0, 7); c.stroke(); star(c, -4, -2, 7); c.beginPath(); c.arc(8, -9, 3, 0, 7); c.fill(); break;
      case "wedge": c.save(); c.rotate(-Math.PI / 4); c.beginPath(); c.moveTo(0, -22); c.lineTo(5, 0); c.lineTo(0, 6); c.lineTo(-5, 0); c.closePath(); c.fill(); c.fillRect(-7, 6, 14, 3); c.fillRect(-2, 9, 4, 10); c.restore(); c.lineWidth = 2.5; bolt(c, [[10, -18], [14, -10], [10, -8], [16, 2]]); break;
      case "thousandbolts": c.lineWidth = 3; for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; c.save(); c.rotate(a); bolt(c, [[0, 4], [3, -6], [-2, -8], [2, -22]]); c.restore(); } c.beginPath(); c.arc(0, 10, 6, 0, 7); c.fill(); break;
      default: c.beginPath(); c.arc(0, 0, 14, 0, 7); c.stroke();
    }
    if (burst) { c.shadowBlur = 0; c.lineWidth = 2; c.strokeStyle = "rgba(255,255,255,.65)"; c.beginPath(); c.arc(0, 0, 29, 0, 7); c.stroke(); }
  });
}
export function btnIcon(key: string): string {
  return mk("bt:" + key, (c) => {
    c.strokeStyle = "#fff"; c.fillStyle = "#fff"; c.lineWidth = 4; c.shadowColor = "#000"; c.shadowBlur = 3;
    switch (key) {
      case "sword": c.save(); c.rotate(-Math.PI / 4); c.fillRect(-2.5, -24, 5, 30); c.beginPath(); c.moveTo(-2.5, -24); c.lineTo(0, -29); c.lineTo(2.5, -24); c.fill(); c.fillRect(-9, 6, 18, 3.5); c.fillRect(-1.8, 9, 3.6, 10); c.restore(); break;
      case "claymore": c.save(); c.rotate(-Math.PI / 4); c.fillRect(-5, -24, 10, 30); c.beginPath(); c.moveTo(-5, -24); c.lineTo(0, -30); c.lineTo(5, -24); c.fill(); c.fillRect(-12, 6, 24, 4); c.fillRect(-2.5, 10, 5, 11); c.restore(); break;
      case "polearm": c.save(); c.rotate(-Math.PI / 4); c.fillRect(-1.8, -14, 3.6, 40); c.beginPath(); c.moveTo(-5, -14); c.lineTo(0, -30); c.lineTo(5, -14); c.fill(); c.restore(); break;
      case "bow": c.lineWidth = 3.5; c.beginPath(); c.arc(-6, 0, 22, -1.1, 1.1); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-6 + Math.cos(-1.1) * 22, Math.sin(-1.1) * 22); c.lineTo(-6 + Math.cos(1.1) * 22, Math.sin(1.1) * 22); c.stroke(); c.lineWidth = 2.5; arrow(c, -14, 0, 22, 0, 7); break;
      case "catalyst": c.beginPath(); c.moveTo(-18, -12); c.lineTo(0, -8); c.lineTo(18, -12); c.lineTo(18, 14); c.lineTo(0, 18); c.lineTo(-18, 14); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(0, -8); c.lineTo(0, 18); c.stroke(); star(c, 10, -20, 5); break;
      case "jump": c.lineWidth = 4; arrow(c, 0, 16, 0, -18, 10); c.beginPath(); c.moveTo(-14, 20); c.lineTo(14, 20); c.stroke(); break;
      case "glide": c.beginPath(); c.moveTo(-22, 2); c.quadraticCurveTo(0, -18, 22, 2); c.quadraticCurveTo(0, -6, -22, 2); c.fill(); c.lineWidth = 2; c.beginPath(); c.moveTo(0, -6); c.lineTo(0, 14); c.stroke(); break;
      case "climb": c.lineWidth = 3; arrow(c, 0, 18, 0, -16, 8); c.beginPath(); c.moveTo(-14, -6); c.lineTo(-8, 0); c.moveTo(14, 4); c.lineTo(8, 10); c.stroke(); break;
      case "dash": c.lineWidth = 3.5; arrow(c, -12, 0, 18, 0, 9); c.beginPath(); c.moveTo(-22, -9); c.lineTo(-8, -9); c.moveTo(-24, 9); c.lineTo(-10, 9); c.stroke(); break;
      case "plunge": c.lineWidth = 4; arrow(c, 0, -18, 0, 14, 10); c.beginPath(); c.ellipse(0, 20, 16, 4, 0, 0, 7); c.stroke(); break;
    }
  }, 56);
}
