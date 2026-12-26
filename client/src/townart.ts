import { DOOR, FURN, hallWalls, THICK } from '../../shared/townmap.ts';
import type { FurnKind, Hall, HallId, Tier } from '../../shared/townmap.ts';
import { box, cyl, geo, ico } from './models.ts';
import type { Part, V3 } from './models.ts';
import { WAN_WALL } from './wanart.ts';

/** 河谷村、鎮、城的建築模型。外殼與剖面共用同一份室內，人走進去時只顯示剖面 */
const STYLE: Record<HallId, { name: string; icon: string; color: string; roof: string; wall: string; trim: string; big?: true }> = {
  chief: { name: '村公所', icon: '🏛️', color: '#ffe07a', roof: '#8f4a35', wall: '#d9cba6', trim: '#6b4a2f', big: true }, inn: { name: '旅店', icon: '🛏️', color: '#8fc4ff', roof: '#3f6a8a', wall: '#d8cba8', trim: '#6b4a2f', big: true },
  casino: { name: '賭場', icon: '🎰', color: '#ff9ec4', roof: '#4a2444', wall: '#7a4468', trim: '#e0b84a' }, guild: { name: '冒險者公會', icon: '⚔️', color: '#ffd76a', roof: '#7a3230', wall: '#c8a270', trim: '#4f3520', big: true },
  store: { name: '雜貨店', icon: '🛒', color: '#8fe08a', roof: '#4f7a45', wall: '#cdb98e', trim: '#5f4a34' }, clinic: { name: '診所', icon: '🏥', color: '#ff9d9d', roof: '#b8554c', wall: '#e4e2d8', trim: '#8a8f94' },
  smith: { name: '鐵匠鋪', icon: '⚒️', color: '#ffab6b', roof: '#4d5258', wall: '#a89a86', trim: '#4a3a2c' }, tavern: { name: '酒館', icon: '🍺', color: '#d5a8ff', roof: '#6a4a78', wall: '#c9a878', trim: '#5a3c24' },
  bakery: { name: '烘焙坊', icon: '🥐', color: '#ffc88a', roof: '#c07a3a', wall: '#ecdcb8', trim: '#8a5a30' }, library: { name: '書院', icon: '📚', color: '#a8d8c0', roof: '#3f6a5a', wall: '#d8d0ba', trim: '#5a4630' },
  bank: { name: '銀行', icon: '🏦', color: '#ffe9a0', roof: '#5a6068', wall: '#d0cdc4', trim: '#c9a24a', big: true }, temple: { name: '神殿', icon: '⛪', color: '#e8e0ff', roof: '#5f7a9a', wall: '#ece8de', trim: '#c9b26a', big: true },
  auction: { name: '友克鑫拍賣會', icon: '🔨', color: '#ff9f7a', roof: '#6a1f2c', wall: '#d8c8a8', trim: '#c9a24a', big: true },
};
export const HALL_STYLE = STYLE;
const shade = (c: string, k: number) => { const n = parseInt(c.slice(1), 16), f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k))); return `#${((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0')}`; };
/** 固定的假亂數，讓磚石深淺自然又每次相同 */
const noise = (i: number) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;
const lamp = (x: number, y: number, z: number): Part[] => [box(0.2, 0.28, 0.2, [x, y, z], '#ffcf6a'), box(0.27, 0.06, 0.27, [x, y + 0.17, z], '#33302c'), box(0.24, 0.05, 0.24, [x, y - 0.16, z], '#33302c')];
/** 招牌上的圖案，正面朝 +z，中心在原點 */
const SIGN: Record<HallId, Part[]> = {
  chief: [box(0.62, 0.42, 0.06, [0, 0, 0], '#e0b84a'), box(0.42, 0.06, 0.08, [0, 0.08, 0.01], '#8f4a35'), box(0.42, 0.06, 0.08, [0, -0.06, 0.01], '#8f4a35')],
  inn: [cyl(0.25, 0.25, 0.05, [-0.05, 0, 0], '#ffe9a0', 14, [Math.PI / 2, 0, 0]), cyl(0.21, 0.21, 0.07, [0.07, 0.06, 0.01], '#2b3a56', 14, [Math.PI / 2, 0, 0])],
  casino: [box(0.36, 0.36, 0.06, [0, 0, 0], '#e0484f', [0, 0, Math.PI / 4])],
  guild: [box(0.5, 0.46, 0.05, [0, 0.03, 0], '#c8ccd0'), ...[-1, 1].map((k) => box(0.08, 0.8, 0.06, [0, 0, 0.04], '#f0f2f4', [0, 0, k * 0.75])), ...[-1, 1].map((k) => box(0.26, 0.07, 0.08, [k * 0.19, -0.2, 0.05], '#e0b84a', [0, 0, -k * 0.75]))],
  store: [box(0.34, 0.34, 0.1, [-0.2, 0, 0], '#9a6d3c'), box(0.26, 0.26, 0.1, [0.2, -0.04, 0], '#c9803c')], clinic: [box(0.5, 0.16, 0.08, [0, 0, 0], '#d23c36'), box(0.16, 0.5, 0.08, [0, 0, 0.01], '#d23c36')],
  smith: [box(0.62, 0.15, 0.1, [0, 0.1, 0], '#2f353a'), box(0.26, 0.24, 0.1, [0, -0.08, 0], '#2f353a'), box(0.44, 0.08, 0.1, [0, -0.22, 0], '#2f353a')], tavern: [box(0.32, 0.38, 0.1, [-0.05, 0, 0], '#e0a83a'), box(0.36, 0.12, 0.12, [-0.05, 0.22, 0], '#f4f0e0'), box(0.08, 0.26, 0.08, [0.18, 0, 0], '#b8842a')],
  bakery: [cyl(0.17, 0.17, 0.08, [-0.15, 0, 0], '#d8964a', 10, [Math.PI / 2, 0, 0]), cyl(0.17, 0.17, 0.08, [0.15, 0, 0], '#d8964a', 10, [Math.PI / 2, 0, 0]), box(0.5, 0.07, 0.1, [0, 0.02, 0.02], '#f0c080')], library: [-1, 1].map((k) => box(0.32, 0.4, 0.05, [k * 0.16, 0, 0.02], '#f4f0e0', [0, k * 0.35, 0])),
  auction: [cyl(0.13, 0.13, 0.4, [-0.06, 0.08, 0.02], '#9a5a30', 10, [0, 0, 1.1]), box(0.08, 0.5, 0.07, [0.14, -0.08, 0.02], '#c98a4a', [0, 0, -0.5]), box(0.5, 0.08, 0.1, [0, -0.28, 0.02], '#e0b84a')],
  bank: [cyl(0.25, 0.25, 0.06, [0, 0, 0], '#e8bc3a', 16, [Math.PI / 2, 0, 0]), box(0.08, 0.28, 0.08, [0, 0, 0.02], '#9a6d1c')], temple: [cyl(0.15, 0.15, 0.06, [0, 0, 0], '#ffe9a0', 12, [Math.PI / 2, 0, 0]), ...[0, 1, 2, 3].map((i) => box(0.05, 0.6, 0.04, [0, 0, -0.01], '#e8c860', [0, 0, i * Math.PI / 4]))],
};
/** 窗戶：正面朝 +z；side 為 ±1 時裝在東西側牆 */
function windowAt(x: number, y: number, z: number, side: number, trim: string, shut: string, fancy: boolean): Part[] {
  const at = (a: number, b: number, out: number): V3 => (side ? [x + side * out, y + b, z + a] : [x + a, y + b, z + out]), b = (w: number, h: number, t: number, p: V3, c: string) => (side ? box(t, h, w, p, c) : box(w, h, t, p, c));
  return [b(0.98, 1.06, 0.06, at(0, 0, 0.02), trim), b(0.8, 0.88, 0.07, at(0, 0, 0.03), '#ffdf8a'), b(0.05, 0.88, 0.09, at(0, 0, 0.03), trim), b(0.8, 0.05, 0.09, at(0, 0.05, 0.03), trim), b(1.16, 0.09, 0.2, at(0, -0.56, 0.08), shade(trim, 1.3)),
    ...(fancy ? [b(1.16, 0.12, 0.16, at(0, 0.6, 0.07), '#e8e2d2'), b(0.24, 0.2, 0.18, at(0, 0.66, 0.08), '#d8d0bc')] : [-1, 1].map((k) => b(0.24, 0.94, 0.05, at(k * 0.63, 0, 0.05), shut)))];
}
export const floorsOf = (id: HallId, tier: Tier) => 1 + (tier > 0 || (STYLE[id].big && id !== 'bank' && id !== 'temple') ? 1 : 0) + (tier > 1 && STYLE[id].big ? 1 : 0);
const wallTop = (id: HallId, tier: Tier) => 2.5 + (floorsOf(id, tier) - 1) * 1.7;
/** 外殼：依城鎮等級換成木造、石木混合、石造；店鋪投資再加上雨棚、花台與老虎窗 */
export const shellGeo = (h: Hall, lv: number, tier: Tier) => geo(`town:${h.id}:${lv}:${tier}`, () => {
  const { roof, wall, trim } = STYLE[h.id], w = h.w, d = h.d, z = d / 2, H = wallTop(h.id, tier), fl = floorsOf(h.id, tier), out: Part[] = [], stone = tier > 1 ? '#c4beb0' : '#928c82', body = tier > 1 ? shade(wall, 1.06) : wall;
  out.push(box(w, H, d, [0, H / 2, 0], body), box(w + 0.24, 0.4, d + 0.24, [0, 0.2, 0], shade(stone, 0.8)));
  // 牆面
  if (!tier) { for (let y = 0.7; y < H; y += 0.42) out.push(box(w + 0.12, 0.1, d + 0.12, [0, y, 0], shade(wall, 0.84))); }
  else {
    // 一樓的石塊，四面都鋪
    const rows = tier > 1 ? 8 : 5, rh = (tier > 1 ? H : 2.35) / rows;
    for (const [len, sx] of [[w, 0], [d, 1]] as const) for (const k of [-1, 1]) { const n = Math.round(len / (tier > 1 ? 1.25 : 0.85)), bw = len / n; for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const a = -len / 2 + (i + 0.5) * bw + (r % 2 ? bw * 0.22 : 0), v = noise(r * 31 + i * 7 + k * 3 + sx * 11 + w); if (v < 0.24 || Math.abs(a) > len / 2 - bw * 0.45) continue; const c = shade(tier > 1 ? body : stone, 0.88 + v * 0.22), y = 0.42 + (r + 0.45) * rh; if (y > H - 0.2) continue; out.push(sx ? box(0.06, rh * 0.84, bw * 0.92, [k * (w / 2 + 0.01), y, a], c) : box(bw * 0.92, rh * 0.84, 0.06, [a, y, k * (z + 0.01)], c)); } }
  }
  // 樓層的橫樑與木架、石造的壁柱與簷口
  for (let f = 1; f <= fl; f++) { const y = f === fl ? H - 0.08 : 2.5 + (f - 1) * 1.7; out.push(box(w + 0.2, 0.18, d + 0.2, [0, y, 0], tier > 1 ? '#e8e2d2' : trim)); }
  for (const kx of [-1, 1]) for (const kz of [-1, 1]) out.push(box(0.3, H, 0.3, [kx * (w / 2 - 0.05), H / 2, kz * (z - 0.05)], tier > 1 ? '#dcd6c6' : trim));
  if (tier === 1) for (let f = 1; f < fl; f++) { const y = 2.5 + (f - 1) * 1.7 + 0.85, n = Math.round(w / 1.9); for (let i = 1; i < n; i++) for (const k of [-1, 1]) out.push(box(0.13, 1.7, 0.08, [-w / 2 + (i * w) / n, y, k * (z + 0.03)], trim)); for (const kx of [-1, 1]) for (const k of [-1, 1]) out.push(box(0.12, 1.95, 0.07, [kx * (w / 2 - w / n / 2), y, k * (z + 0.03)], trim, [0, 0, kx * 0.62])); }
  if (tier > 1) { for (const k of [-1, 1]) { out.push(cyl(0.2, 0.23, H - 0.5, [k * (DOOR / 2 + 0.35), H / 2, z + 0.24], '#f0ebdd', 12), box(0.56, 0.2, 0.56, [k * (DOOR / 2 + 0.35), H - 0.2, z + 0.24], '#e0b84a'), box(0.56, 0.3, 0.56, [k * (DOOR / 2 + 0.35), 0.2, z + 0.24], '#d8d0bc')); } for (let x = -w / 2 + 0.2; x < w / 2; x += 0.42) out.push(box(0.18, 0.14, 0.2, [x, H + 0.08, z + 0.1], '#d8d0bc')); }
  // 門：打開的門扇與門內的暗處
  out.push(box(DOOR - 0.5, 1.95, 0.1, [0, 0.98, z + 0.02], '#1c1512'), box(DOOR, 0.2, 0.24, [0, 2.05, z + 0.05], trim), ...[-1, 1].flatMap((k) => [box(0.2, 2.05, 0.24, [k * (DOOR / 2 - 0.12), 1.02, z + 0.05], trim), box(0.08, 1.85, 0.78, [k * (DOOR / 2 - 0.2), 0.95, z + 0.45], shade(trim, 1.25)), box(0.1, 0.1, 0.1, [k * (DOOR / 2 - 0.26), 0.95, z + 0.72], '#e0b84a')]), box(DOOR + 0.5, 0.1, 1.1, [0, 0.05, z + 0.55], shade(stone, 1.05)), box(DOOR - 0.4, 0.05, 1.7, [0, 0.12, z + 0.7], shade(roof, 0.95)));
  // 窗
  const side = (w - DOOR) / 2, per = Math.max(1, Math.floor(side / 2.1)), dz = Math.max(1, Math.floor(d / 3));
  for (let f = 0; f < fl; f++) { const y = f ? 2.5 + (f - 1) * 1.7 + 0.9 : 1.35; for (const k of [-1, 1]) { for (let i = 0; i < per; i++) out.push(...windowAt(k * (DOOR / 2 + (i + 0.55) * (side / per)), y, z, 0, trim, shade(roof, 1.1), tier > 1)); for (let i = 0; i < dz; i++) out.push(...windowAt(k * w / 2, y, -d / 2 + ((i + 0.5) * d) / dz, k, trim, shade(roof, 1.1), tier > 1)); } if (f) out.push(...windowAt(0, y, z, 0, trim, shade(roof, 1.1), tier > 1)); }
  // 屋頂：一排排的瓦片
  const rh = d * 0.3, len = Math.hypot(rh, z + 0.45), a = Math.atan2(rh, z + 0.45), n = 7;
  for (const k of [-1, 1]) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = H + rh * (1 - t) + 0.12 - i * 0.012, zz = k * (z + 0.45) * t; for (let j = 0; j < 4; j++) { const ww = (w + 0.9) / 4; out.push(box(ww - 0.02, 0.13, len / n + 0.12, [-(w + 0.9) / 2 + (j + 0.5) * ww, y, zz], shade(roof, 0.86 + noise(i * 5 + j * 3 + k) * 0.3), [k * a, 0, 0])); } }
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; out.push(box(w, rh / 6 + 0.02, d * (1 - t), [0, H + rh * t, 0], tier === 1 ? shade(wall, 0.96) : body)); }
  out.push(box(w + 1, 0.2, 0.34, [0, H + rh + 0.16, 0], lv > 1 || tier > 1 ? '#e0b84a' : shade(roof, 0.7)), ...[-1, 1].flatMap((kx) => [-1, 1].map((k) => box(0.12, 0.2, len + 0.1, [kx * (w / 2 + 0.42), H + rh / 2 + 0.14, k * (z + 0.45) / 2], trim, [k * a, 0, 0]))));
  // 招牌、門燈
  out.push(box(1.5, 0.86, 0.12, [0, 2.72, z + 0.42], '#3a2c20'), box(1.38, 0.74, 0.13, [0, 2.72, z + 0.43], shade(trim, 0.8)), ...SIGN[h.id].map((p) => ({ ...p, at: [p.at[0], p.at[1] + 2.72, p.at[2] + z + 0.54] as V3 })), ...[-1, 1].flatMap((k) => lamp(k * (DOOR / 2 + 0.3), 1.8, z + (tier > 1 ? 0.55 : 0.2))));
  // 投資後的裝飾
  if (lv || tier) { const x0 = DOOR / 2 + 0.55 * (side / per); for (const k of [-1, 1]) out.push(box(1.2, 0.24, 0.32, [k * x0, 0.66, z + 0.26], '#6b4526'), ...[-0.42, -0.14, 0.14, 0.42].map((x, i) => ico(0.15, [k * x0 + x, 0.86, z + 0.28], ['#e06a5a', '#f0c050', '#e88ab0', '#f4f0e0'][i]))); }
  if (lv) out.push(...[-2, -1, 0, 1, 2].map((i) => box(0.6, 0.07, 1.25, [i * 0.6, 2.24, z + 0.75], i % 2 ? '#f0e6cc' : roof, [0.24, 0, 0])), ...[-1, 1].map((k) => cyl(0.05, 0.05, 2.1, [k * 1.4, 1.05, z + 1.3], trim, 6)));
  if (lv > 1 || tier > 1) for (const k of [-1, 1]) { const x = k * w * 0.27, y = H + rh * 0.42; out.push(box(1.2, 1, 1.5, [x, y, z * 0.55], body), ...windowAt(x, y + 0.02, z * 0.55 + 0.75, 0, trim, roof, true), ...[-1, 1].map((q) => box(0.95, 0.1, 1.8, [x + q * 0.38, y + 0.72, z * 0.55 + 0.05], shade(roof, 1.1), [0, 0, -q * 0.62]))); }
  // 煙囪與各店特色
  if (h.id !== 'temple' && h.id !== 'bank') { const big = h.id === 'smith' || h.id === 'bakery' ? 1.05 : 0.65, x = -w / 2 + 1.3; out.push(box(big, 1.8, big, [x, H + rh * 0.75, -z * 0.35], '#8a6a5a'), box(big + 0.16, 0.18, big + 0.16, [x, H + rh * 0.75 + 0.95, -z * 0.35], '#6a5248')); }
  if (h.id === 'guild') out.push(...[-1, 1].flatMap((k) => [box(0.95, 2.1, 0.06, [k * 4.1, H - 1.3, z + 0.2], '#2f5f8a'), box(0.95, 0.12, 0.08, [k * 4.1, H - 0.28, z + 0.2], '#e0b84a'), box(0.4, 0.4, 0.05, [k * 4.1, H - 1.15, z + 0.25], '#e0b84a', [0, 0, Math.PI / 4])]));
  if (h.id === 'chief') out.push(cyl(0.05, 0.05, 2.4, [w / 2 - 1.2, H + rh + 1, 0], '#d8d8d0', 6), box(1.2, 0.7, 0.05, [w / 2 - 0.58, H + rh + 1.8, 0], '#e0b84a'), box(1.2, 0.2, 0.06, [w / 2 - 0.58, H + rh + 1.8, 0], '#8f4a35'));
  if (h.id === 'casino') out.push(...Array.from({ length: 14 }, (_, i) => ico(0.1, [-w / 2 + 0.6 + (i * (w - 1.2)) / 13, H + 0.1, z + 0.5], i % 2 ? '#ff6fa8' : '#ffe07a')));
  if (h.id === 'temple' || (tier > 1 && (h.id === 'chief' || h.id === 'guild'))) { const y = H + rh, r = h.id === 'temple' ? 0.95 : 0.8; out.push(box(r * 2, 1.7, r * 2, [0, y + 0.7, 0], shade(body, 1.02)), box(r * 2 + 0.24, 0.16, r * 2 + 0.24, [0, y + 1.55, 0], '#e0b84a'), cyl(0.02, r * 1.4, 1.9, [0, y + 2.55, 0], roof, 4, [0, Math.PI / 4, 0]), ico(0.14, [0, y + 3.6, 0], '#ffe07a'), ...(h.id === 'temple' ? [box(0.5, 0.8, 0.06, [0, y + 0.8, r + 0.02], '#8fc4ff')] : [cyl(0.5, 0.5, 0.06, [0, y + 0.85, r + 0.03], '#f4f0e0', 16, [Math.PI / 2, 0, 0]), box(0.05, 0.34, 0.03, [0, y + 0.98, r + 0.08], '#2a2420'), box(0.26, 0.05, 0.03, [0.1, y + 0.85, r + 0.08], '#2a2420')])); }
  return out;
});
/** 剖面：只留矮牆，看得到室內 */
export const cutGeo = (h: Hall, tier: Tier, wan = false) => geo(`cut:${h.id}:${tier}:${wan}`, () => hallWalls(h).flatMap((r) => { const x = r.x - h.x, z = r.z - h.z, c = wan ? WAN_WALL.wall : tier ? '#928c82' : shade(STYLE[h.id].wall, 0.9), low = z > h.d / 2 - THICK ? 0.45 : 1.15; return [box(r.w, low, r.d, [x, low / 2, z], c), box(r.w + 0.08, 0.1, r.d + 0.08, [x, low + 0.04, z], wan ? WAN_WALL.top : woodOf(h.id))]; }));

const GOODS = ['#c8553a', '#e0a83a', '#5f9ac8', '#7ac07a', '#c87a9a', '#e8dcc0', '#8a6ac0'];
/** 一排架子上的東西；w 為寬 */
function shelf(w: number, tall: number, fill: (x: number, y: number, i: number) => Part[], c = '#6b4a2f'): Part[] {
  const rows = 3, out: Part[] = [box(w, tall, 0.08, [0, tall / 2, -0.18], shade(c, 0.75)), ...[-1, 1].map((k) => box(0.08, tall, 0.45, [k * (w / 2 - 0.04), tall / 2, 0], c))];
  for (let r = 0; r < rows; r++) { const y = 0.15 + (r * (tall - 0.2)) / rows; out.push(box(w, 0.07, 0.45, [0, y, 0], c)); const n = Math.max(2, Math.round(w / 0.42)); for (let i = 0; i < n; i++) out.push(...fill(-w / 2 + ((i + 0.5) * w) / n, y + 0.04, r * 13 + i)); }
  return out;
}
/** 室內木作的顏色；鑲金邊的建築改用深色木料，避免整張櫃台發亮 */
const woodOf = (id: HallId) => ({ casino: '#5a2f3a', auction: '#5a2a24', bank: '#5a4632', temple: '#7a6a58', clinic: '#8a8f94' } as Partial<Record<HallId, string>>)[id] ?? STYLE[id].trim;
function furn(k: FurnKind, w: number, d: number, id: HallId): Part[] {
  const wood = woodOf(id), tall = 1.75;
  if (k === 'counter' || k === 'desk') {
    const top = shade(wood, 1.6), base: Part[] = [box(w - 0.1, 0.9, d - 0.14, [0, 0.45, 0], shade(wood, 1.15)), box(w, 0.1, d, [0, 0.95, 0], top), ...Array.from({ length: Math.round(w / 0.8) }, (_, i, a = Math.round(w / 0.8)) => box((w / a) * 0.76, 0.6, 0.04, [-w / 2 + ((i + 0.5) * w) / a, 0.46, d / 2 - 0.05], shade(wood, 1.4)))];
    const paper = (x: number) => [box(0.36, 0.03, 0.46, [x, 1.02, 0.02], '#f4f0e0', [0, 0.2, 0]), box(0.22, 0.02, 0.03, [x, 1.04, -0.04], '#8a7a6a', [0, 0.2, 0])];
    const bell = [cyl(0.03, 0.12, 0.1, [0.6, 1.05, 0.12], '#e8bc3a', 10), ico(0.03, [0.6, 1.12, 0.12], '#fff0b0')];
    if (id === 'guild' && k === 'counter') return [...base, ...paper(-0.7), ...paper(-1.3), ...bell, box(0.5, 0.2, 0.4, [1.6, 1.1, 0], '#8a3a34'), cyl(0.09, 0.07, 0.2, [-1.95, 1.1, 0.08], '#f0c8d8', 9), ...[0, 1, 2, 3].map((i) => ico(0.08, [-1.95 + Math.sin(i * 1.7) * 0.08, 1.28, 0.08 + Math.cos(i * 1.7) * 0.08], ['#ff9ec4', '#ffe07a', '#ffffff', '#ff7a9a'][i])), box(0.07, 0.7, 0.05, [0, 0.45, d / 2 - 0.02], '#e0b84a', [0, 0, 0.75]), box(0.07, 0.7, 0.05, [0, 0.45, d / 2 - 0.02], '#e0b84a', [0, 0, -0.75])];
    if (id === 'bakery') return [...base, box(w * 0.8, 0.05, 0.5, [0, 1.03, 0], '#f4f0e0'), ...Array.from({ length: 6 }, (_, i) => ico(0.14, [-w * 0.32 + i * w * 0.128, 1.12, 0.02], i % 2 ? '#d8964a' : '#e8b468', 0.7))];
    if (id === 'bank') return [...base, ...Array.from({ length: Math.round(w / 0.3) }, (_, i) => cyl(0.025, 0.025, 0.85, [-w / 2 + 0.15 + i * 0.3, 1.42, 0.1], '#e0b84a', 5)), box(w, 0.08, 0.1, [0, 1.86, 0.1], '#c9a24a'), ...[0, 1, 2].map((i) => cyl(0.11, 0.11, 0.08 + i * 0.05, [-0.5 + i * 0.28, 1.05 + i * 0.025, -0.16], '#e8bc3a', 10))];
    if (id === 'tavern') return [...base, ...[0, 1, 2, 3].map((i) => cyl(0.09, 0.09, 0.22, [-1.6 + i * 0.9, 1.11, 0.1], i % 2 ? '#e0a83a' : '#c8d8dc', 8)), ...[-1.6, -0.5, 0.6, 1.7].flatMap((x) => [cyl(0.2, 0.2, 0.08, [x, 0.6, 0.85], '#a5462e', 10), cyl(0.05, 0.08, 0.56, [x, 0.28, 0.85], '#4a3a2c', 6)])];
    if (id === 'clinic') return [...base, box(0.4, 0.26, 0.3, [-0.7, 1.13, 0], '#f4f6f2'), box(0.18, 0.05, 0.32, [-0.7, 1.15, 0], '#d23c36'), ...[0, 1, 2].map((i) => cyl(0.06, 0.06, 0.2, [0.3 + i * 0.2, 1.1, 0], GOODS[i + 2], 7))];
    return [...base, ...paper(-0.6), ...bell, ...(id === 'store' ? [cyl(0.22, 0.18, 0.18, [1.2, 1.09, 0], '#a9793f', 9), ...[0, 1, 2].map((i) => ico(0.09, [1.14 + i * 0.07, 1.2, (i % 2) * 0.08], '#d2553a'))] : [])];
  }
  if (k === 'shelf') return shelf(w > d ? w : d, tall, (x, y, i) => { const v = noise(i + w), c = GOODS[Math.floor(v * 7)]; return id === 'tavern' || id === 'casino' ? [cyl(0.07, 0.08, 0.34, [x, y + 0.17, 0.05], shade(c, 0.85), 7), cyl(0.03, 0.04, 0.12, [x, y + 0.4, 0.05], shade(c, 0.7), 6)] : id === 'bakery' ? [ico(0.15, [x, y + 0.1, 0.05], v > 0.5 ? '#d8964a' : '#c07a3a', 0.75)] : id === 'guild' ? [v > 0.5 ? box(0.26, 0.3, 0.26, [x, y + 0.15, 0.03], '#e8dcc0') : cyl(0.05, 0.05, 0.36, [x, y + 0.18, 0.05], '#e0c890', 6)] : [box(0.2 + v * 0.1, 0.18 + v * 0.16, 0.24, [x, y + 0.12, 0.04], c)]; }).map((p) => (w > d ? p : { ...p, at: [-p.at[2], p.at[1], p.at[0]] as V3, rot: [0, -Math.PI / 2, 0] as V3 }));
  if (k === 'cabinet') return shelf(w, tall, (x, y, i) => [cyl(0.08, 0.08, 0.24, [x, y + 0.13, 0.05], GOODS[(i * 3) % 7], 8), box(0.1, 0.06, 0.02, [x, y + 0.13, 0.14], '#f4f6f2')], '#cfd8dc');
  if (k === 'books') { const L = w > d ? w : d; return shelf(L, 2, (x, y, i) => [0, 1, 2].map((j) => box(0.11, 0.38 + noise(i * 3 + j) * 0.12, 0.28, [x - 0.13 + j * 0.13, y + 0.22, 0.02], ['#8a3a34', '#2f5f8a', '#3f6a5a', '#c9a24a', '#6a4a78'][Math.floor(noise(i * 5 + j) * 5)]))).map((p) => (w > d ? p : { ...p, at: [-p.at[2], p.at[1], p.at[0]] as V3, rot: [0, -Math.PI / 2, 0] as V3 })); }
  if (k === 'table') return [box(w, 0.1, d, [0, 0.78, 0], shade(wood, 1.7)), ...[-1, 1].flatMap((x) => [box(0.12, 0.74, d * 0.7, [x * (w / 2 - 0.3), 0.37, 0], shade(wood, 1.2))]), ...[-1, 1].flatMap((q) => [box(w * 0.9, 0.08, 0.3, [0, 0.45, q * (d / 2 + 0.3)], shade(wood, 1.45)), ...[-1, 1].map((x) => box(0.08, 0.42, 0.24, [x * w * 0.36, 0.21, q * (d / 2 + 0.3)], wood))]), cyl(0.1, 0.09, 0.2, [-0.4, 0.93, 0.1], '#e0a83a', 8), cyl(0.2, 0.2, 0.04, [0.35, 0.85, 0], '#f0ead8', 12), ico(0.09, [0.35, 0.92, 0], '#c07a3a', 0.8), cyl(0.05, 0.06, 0.16, [0, 0.91, -0.2], '#f4f0e0', 7), ico(0.05, [0, 1.03, -0.2], '#ffcf6a')];
  if (k === 'cards') return [cyl(0.95, 0.95, 0.1, [0, 0.8, 0], '#2f7a4a', 18), cyl(1.02, 1.02, 0.08, [0, 0.76, 0], '#6b3a20', 18), cyl(0.16, 0.3, 0.74, [0, 0.37, 0], '#3a2438', 8), ...[0, 1, 2, 3].flatMap((i) => { const a = i * 1.57 + 0.4; return [box(0.16, 0.02, 0.24, [Math.sin(a) * 0.55, 0.87, Math.cos(a) * 0.55], '#f8f4ea', [0, a, 0]), cyl(0.07, 0.07, 0.1, [Math.sin(a + 0.4) * 0.6, 0.9, Math.cos(a + 0.4) * 0.6], ['#e0484f', '#3f7fc4', '#e8bc3a', '#f4f0e0'][i], 10)]; }), ...[-1, 1].flatMap((x) => [cyl(0.24, 0.24, 0.08, [x * 1.25, 0.52, 0], '#a8323e', 10), cyl(0.05, 0.12, 0.5, [x * 1.25, 0.25, 0], '#3a2438', 6)])];
  if (k === 'bed') return [box(w, 0.4, d, [0, 0.24, 0], shade(wood, 1.2)), box(w - 0.1, 0.18, d - 0.1, [0, 0.5, 0], '#f0ead8'), box(w - 0.06, 0.12, d * 0.6, [0, 0.58, d * 0.18], id === 'clinic' ? '#9fd0d8' : '#a5462e'), box(w * 0.72, 0.16, 0.42, [0, 0.66, -d / 2 + 0.36], '#ffffff'), box(w, 0.9, 0.1, [0, 0.45, -d / 2], wood)];
  if (k === 'forge') return [box(w, 0.9, d, [0, 0.45, 0], '#6f6a62'), box(w - 0.4, 0.12, d - 0.5, [0, 0.92, 0.08], '#ff7a2a'), ...[0, 1, 2, 3, 4].map((i) => ico(0.14, [-0.5 + i * 0.25, 1, (i % 2) * 0.2], i % 2 ? '#ffcf4a' : '#d8401a')), box(w, 0.6, 0.4, [0, 1.6, -d / 2 + 0.25], '#5a554e'), box(0.8, 1.2, 0.5, [0, 1.9, -d / 2 + 0.25], '#5a554e')];
  if (k === 'anvil') return [cyl(0.3, 0.34, 0.5, [0, 0.25, 0], '#6b4a2f', 9), box(0.34, 0.16, 0.3, [0, 0.58, 0], '#2f353a'), box(0.9, 0.18, 0.34, [0, 0.74, 0], '#4a5258'), cyl(0.02, 0.14, 0.34, [0.58, 0.75, 0], '#4a5258', 7, [0, 0, -Math.PI / 2])];
  if (k === 'oven') return [box(w, 1.1, d, [0, 0.55, 0], '#a5604a'), cyl(w * 0.5, w * 0.52, 0.5, [0, 1.3, 0], '#b87058', 12), box(0.7, 0.5, 0.08, [0, 0.62, d / 2 + 0.01], '#2a1814'), box(0.56, 0.26, 0.09, [0, 0.52, d / 2 + 0.02], '#ff9a3a')];
  if (k === 'safe') return [box(w, 1.5, d, [0, 0.75, 0], '#5a6470'), box(w - 0.2, 1.3, 0.08, [0, 0.75, d / 2 + 0.02], '#7a8692'), cyl(0.2, 0.2, 0.1, [0.2, 0.8, d / 2 + 0.08], '#e0b84a', 12, [Math.PI / 2, 0, 0]), box(0.5, 0.06, 0.06, [0.2, 0.8, d / 2 + 0.14], '#c9a24a')];
  if (k === 'altar') return [box(w, 0.8, d, [0, 0.4, 0], '#e8e2d2'), box(w + 0.2, 0.12, d + 0.2, [0, 0.86, 0], '#f8f4ea'), box(0.7, 0.03, d + 0.24, [0, 0.93, 0], '#8a6ac0'), cyl(0.2, 0.1, 0.22, [0, 1.05, 0], '#e0b84a', 10), ico(0.16, [0, 1.3, 0], '#bfe4ff'), ...[-1, 1].flatMap((q) => [cyl(0.06, 0.06, 0.34, [q * (w / 2 - 0.25), 1.08, 0], '#f8f4e4', 7), ico(0.07, [q * (w / 2 - 0.25), 1.32, 0], '#ffcf6a')])];
  if (k === 'pew') return [box(w, 0.1, d, [0, 0.45, 0], '#a27847'), box(w, 0.8, 0.09, [0, 0.5, d / 2], '#8a6038'), ...[-1, 1].map((q) => box(0.1, 0.45, d, [q * (w / 2 - 0.08), 0.22, 0], '#6b4a2f'))];
  if (k === 'board') return [box(0.1, 1.5, d, [0, 1.15, 0], '#6b4a2f'), box(0.06, 1.3, d - 0.2, [0.05, 1.15, 0], '#b98a52'), ...Array.from({ length: 11 }, (_, i) => box(0.03, 0.34, 0.28, [0.1, 1.55 - Math.floor(i / 4) * 0.42, -d / 2 + 0.45 + (i % 4) * 0.68], ['#f8f4e4', '#f0dca0', '#f4c8c0'][i % 3], [noise(i) * 0.3 - 0.15, 0, 0]))];
  if (k === 'rack') return [box(0.12, 1.4, d, [0, 0.7, 0], shade(wood, 1.2)), ...[0, 1, 2, 3].map((i) => box(0.06, 1.2, 0.09, [-0.12, 0.85, -d / 2 + 0.4 + i * ((d - 0.8) / 3)], ['#c8d0d8', '#a87b48', '#d8dde0', '#8a949c'][i], [0, 0, 0.08])), ...[0, 1, 2, 3].map((i) => box(0.1, 0.08, 0.3, [-0.12, 0.5, -d / 2 + 0.4 + i * ((d - 0.8) / 3)], '#e0b84a'))];
  return [cyl(0.42, 0.42, 0.9, [0, 0.45, 0], '#8a5f33', 12), ...[0.18, 0.72].map((y) => cyl(0.44, 0.44, 0.07, [0, y, 0], '#4a4d50', 12)), cyl(0.36, 0.36, 0.04, [0, 0.9, 0], '#a87b48', 12)];
}
/** 室內：地板、地毯與陳設 */
export const roomGeo = (h: Hall, tier: Tier) => geo(`room:${h.id}:${tier}`, () => {
  const w = h.w - 0.2, d = h.d - 0.2, tile = tier > 1 || h.id === 'clinic' || h.id === 'bank' || h.id === 'temple', n = tile ? Math.round(w) : Math.round(d / 0.4), base = tile ? '#cfc8b8' : '#9a744a';
  const floor = tile ? Array.from({ length: n * Math.round(d) }, (_, i) => box(w / n, 0.06, d / Math.round(d), [-w / 2 + ((i % n) + 0.5) * (w / n), 0.05, -d / 2 + (Math.floor(i / n) + 0.5) * (d / Math.round(d))], (i + Math.floor(i / n)) % 2 ? base : shade(base, 0.86))) : Array.from({ length: n }, (_, i) => box(w, 0.06, d / n, [0, 0.05, -d / 2 + ((i + 0.5) * d) / n], shade(base, 0.88 + noise(i + w) * 0.2)));
  const rug = STYLE[h.id].roof;
  return [box(w, 0.04, d, [0, 0.03, 0], shade(base, 0.6)), ...floor, box(2.2, 0.03, d - 3.4, [0, 0.095, 1.5], shade(rug, 1.05)), box(1.9, 0.03, d - 3.7, [0, 0.1, 1.5], shade(rug, 1.3)), ...FURN[h.id].flatMap((q) => furn(q.k, q.w, q.d, h.id).map((p) => ({ ...p, at: [p.at[0] + q.x, p.at[1], p.at[2] + q.z] as V3 })))];
});

/** 圍牆：木樁、石牆、城牆 */
export const townWall = (w: number, d: number, tier: Tier) => geo(`tw:${w}:${d}:${tier}`, () => {
  const L = Math.max(w, d), along = w > d, H = tier > 1 ? 2.7 : 2, T = tier > 1 ? 1 : 0.7, c = tier > 1 ? '#b0aa9c' : '#8a857b', at = (a: number, y: number, t = 0): V3 => (along ? [a, y, t] : [t, y, a]), b = (a: number, h: number, t: number, p: V3, col: string) => (along ? box(a, h, t, p, col) : box(t, h, a, p, col));
  const out = [b(L, H, T, at(0, H / 2), c), b(L + 0.02, 0.35, T + 0.2, at(0, 0.17), shade(c, 0.75)), b(L + 0.02, 0.14, T + 0.16, at(0, H), shade(c, 1.12))];
  for (const k of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < L / 1.3; i++) { const v = noise(i * 3 + r * 17 + L + k); if (v > 0.45) out.push(b(1.05, H * 0.24, 0.06, at(-L / 2 + 0.6 + i * 1.3 + (r % 2) * 0.35, 0.65 + r * H * 0.27, k * T / 2), shade(c, 0.86 + v * 0.26))); }
  for (let i = 0; i < L / 1.4 - 0.4; i++) out.push(b(0.8, tier > 1 ? 0.55 : 0.32, T, at(-L / 2 + 0.7 + i * 1.4, H + (tier > 1 ? 0.34 : 0.22)), shade(c, 0.96 + noise(i) * 0.12)));
  if (tier > 1) for (let i = 0; i < L / 7; i++) out.push(b(0.9, H + 0.1, T + 0.5, at(-L / 2 + 3.4 + i * 7, H / 2), shade(c, 0.92)));
  return out;
});
/** 大門兩側的崗哨與城角的塔樓 */
export const towerGeo = (tier: Tier, gate: boolean) => geo(`tower:${tier}:${gate}`, () => {
  if (!tier) return [...[-1, 1].flatMap((x) => [-1, 1].map((z) => cyl(0.1, 0.12, 3.2, [x * 0.7, 1.6, z * 0.7], '#6b4a2f', 6))), box(1.9, 0.14, 1.9, [0, 2.4, 0], '#8a6236'), ...[-1, 1].flatMap((k) => [box(1.9, 0.5, 0.08, [0, 2.7, k * 0.9], '#7a5733'), box(0.08, 0.5, 1.9, [k * 0.9, 2.7, 0], '#7a5733')]), cyl(0.05, 1.6, 1, [0, 3.7, 0], '#8f4a35', 4, [0, Math.PI / 4, 0]), ...lamp(0, 2.1, 1)];
  const r = tier > 1 ? 1.5 : 1.15, H = tier > 1 ? 5 : 3.6, c = tier > 1 ? '#b8b2a4' : '#928c82';
  return [cyl(r, r + 0.18, H, [0, H / 2, 0], c, 12), ...Array.from({ length: 26 }, (_, i) => { const a = noise(i) * 6.28; return box(0.5, 0.28, 0.12, [Math.sin(a) * r, 0.4 + noise(i + 40) * (H - 0.9), Math.cos(a) * r], shade(c, 0.84 + noise(i + 9) * 0.28), [0, a, 0]); }), cyl(r + 0.28, r + 0.1, 0.4, [0, H, 0], shade(c, 1.1), 12), ...Array.from({ length: 8 }, (_, i) => box(0.42, 0.42, 0.24, [Math.sin(i * 0.785) * (r + 0.14), H + 0.4, Math.cos(i * 0.785) * (r + 0.14)], c, [0, i * 0.785, 0])),
    cyl(0.03, r + 0.05, tier > 1 ? 2.1 : 1.5, [0, H + (tier > 1 ? 1.25 : 0.95), 0], tier > 1 ? '#3f5f8a' : '#7a3230', 12), ...(tier > 1 ? [cyl(0.04, 0.04, 1.1, [0, H + 2.7, 0], '#d8d8d0', 5), box(0.7, 0.42, 0.04, [0.36, H + 3, 0], '#e0b84a')] : []), box(0.34, 0.8, 0.1, [0, H * 0.62, r + 0.06], '#ffdf8a'), ...(gate ? [box(0.8, 1.9, 0.06, [0, H * 0.45, r + 0.24], '#2f5f8a'), box(0.36, 0.36, 0.05, [0, H * 0.48, r + 0.28], '#e0b84a', [0, 0, Math.PI / 4])] : [])];
});
/** 廣場中央：鎮是噴水池，城是立著雕像的大噴泉 */
export const plazaGeo = (tier: Tier) => geo(`plaza:${tier}`, () => { const r = tier > 1 ? 2.7 : 2.1; return [cyl(r + 0.2, r + 0.3, 0.3, [0, 0.15, 0], '#a8a294', 20), cyl(r, r, 0.6, [0, 0.36, 0], '#c4beb0', 20), cyl(r - 0.28, r - 0.28, 0.06, [0, 0.66, 0], '#6fc0e0', 20), cyl(0.35, 0.5, 1.4, [0, 0.9, 0], '#d8d2c4', 10), cyl(1, 0.4, 0.3, [0, 1.6, 0], '#c4beb0', 14), cyl(0.86, 0.86, 0.05, [0, 1.76, 0], '#8fd4f0', 14), ...Array.from({ length: 8 }, (_, i) => cyl(0.03, 0.06, 1, [Math.sin(i * 0.785) * 0.98, 1.15, Math.cos(i * 0.785) * 0.98], '#bfe8f8', 5)),
  ...(tier > 1 ? [box(0.7, 0.5, 0.7, [0, 2, 0], '#d8d2c4'), cyl(0.26, 0.34, 1.1, [0, 2.8, 0], '#e0b84a', 9), ico(0.24, [0, 3.55, 0], '#e8c860'), box(0.9, 0.16, 0.2, [0, 3.1, 0], '#e0b84a'), box(0.09, 1.6, 0.05, [0.5, 3.6, 0.1], '#f4e0a0', [0, 0, -0.25]), box(0.5, 0.6, 0.1, [-0.45, 2.8, 0.22], '#c9a24a')] : [cyl(0.1, 0.16, 0.5, [0, 1.95, 0], '#d8d2c4', 8), ico(0.16, [0, 2.3, 0], '#8fd4f0')])]; });
export const lampGeo = (tier: Tier) => geo(`tlamp:${tier}`, () => { const m = tier > 1 ? '#2f3640' : '#4a3a2c'; return [cyl(0.14, 0.2, 0.3, [0, 0.15, 0], m, 8), cyl(0.05, 0.07, 2.5, [0, 1.4, 0], m, 7), ...(tier > 1 ? [-1, 1] : [0]).flatMap((k) => [...lamp(k * 0.42, 2.45, 0), ...(k ? [box(0.45, 0.05, 0.05, [k * 0.22, 2.66, 0], m)] : [])]), ...(tier > 1 ? [ico(0.09, [0, 2.75, 0], '#e0b84a')] : [])]; });
export const planterGeo = () => geo('planter', () => [box(1.5, 0.42, 0.6, [0, 0.21, 0], '#a8a294'), box(1.36, 0.06, 0.46, [0, 0.43, 0], '#5a4030'), ...Array.from({ length: 9 }, (_, i) => ico(0.15, [-0.58 + i * 0.145, 0.58 + noise(i) * 0.08, (i % 2 ? 1 : -1) * 0.1], ['#4f8a45', '#e06a5a', '#f0c050', '#e88ab0', '#5a9a4a'][i % 5]))]);
export const seatGeo = () => geo('seat', () => [box(1.7, 0.08, 0.5, [0, 0.46, 0], '#a27847'), box(1.7, 0.4, 0.07, [0, 0.75, -0.24], '#a27847', [-0.15, 0, 0]), ...[-1, 1].map((k) => box(0.1, 0.46, 0.46, [k * 0.7, 0.23, 0], '#4a4d50'))]);
export const fieldGeo = () => geo('field', () => [box(9, 0.08, 6, [0, 0.05, 0], '#5a4230'), ...Array.from({ length: 5 }, (_, r) => box(8.6, 0.14, 0.6, [0, 0.12, -2.4 + r * 1.2], '#6b5038')), ...Array.from({ length: 60 }, (_, i) => ico(0.2 + noise(i) * 0.1, [-4 + (i % 12) * 0.72, 0.32, -2.4 + Math.floor(i / 12) * 1.2], ['#4f8a45', '#6aa04a', '#c8a03a'][Math.floor(i / 12) % 3], 1.1)), ...[-1, 1].flatMap((k) => [box(9.4, 0.08, 0.08, [0, 0.55, k * 3.2], '#8a6236'), ...Array.from({ length: 7 }, (_, i) => box(0.1, 0.7, 0.1, [-4.6 + i * 1.53, 0.35, k * 3.2], '#7a5733'))])]);
/** 還沒開放的建地 */
export const lotGeo = (w: number, d: number) => geo(`lot:${w}:${d}`, () => [box(w - 0.6, 0.06, d - 0.6, [0, 0.04, 0], '#7a6848'), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => cyl(0.07, 0.09, 0.9, [x * (w / 2 - 0.3), 0.45, z * (d / 2 - 0.3)], '#8a6236', 6))), ...[-1, 1].flatMap((k) => [box(w - 0.6, 0.04, 0.04, [0, 0.7, k * (d / 2 - 0.3)], '#e8d8a0'), box(0.04, 0.04, d - 0.6, [k * (w / 2 - 0.3), 0.7, 0], '#e8d8a0')]), box(1.8, 0.24, 1.2, [-1.6, 0.18, -0.8], '#a87b48'), box(1.8, 0.24, 1.2, [-1.5, 0.42, -0.8], '#b98a52', [0, 0.12, 0]), ...[0, 1, 2, 3, 4].map((i) => box(0.6, 0.28, 0.36, [1.2 + (i % 3) * 0.64 - (i > 2 ? -0.3 : 0), 0.2 + (i > 2 ? 0.29 : 0), -0.6], '#a5988a')), cyl(0.05, 0.05, 1.5, [0, 0.75, d / 2 - 0.2], '#6b4a2f', 5), box(1.5, 0.7, 0.08, [0, 1.45, d / 2 - 0.2], '#c9a878')]);
