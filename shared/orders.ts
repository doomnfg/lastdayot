/** 召喚物（影子、骷髏、兵魂）的行動指令、站位與換位；純計算，畫面在 client/src/legion.ts */
export interface OrderDef { name: string; icon: string; text: string; /** 從哪裡起算找敵人的半徑 */ r: number; /** 離中心多遠就拉回來 */ leash: number }
export const ORDERS: OrderDef[] = [
  { name: '護衛', icon: '🛡️', text: '散開在身邊，只打靠近你的敵人', r: 7, leash: 14 },
  { name: '出擊', icon: '⚔️', text: '主動出擊，分頭攻擊 16 公尺內的敵人', r: 16, leash: 20 },
  { name: '集火', icon: '🎯', text: '全部攻擊你鎖定的敵人；沒有鎖定時打最近的首領或菁英', r: 18, leash: 22 },
  { name: '駐守', icon: '🚩', text: '守在指定的位置，不跟著你走', r: 8, leash: 24 },
];
export const HOLD = 3;
export const validOrder = (x: unknown) => x === undefined || (Number.isInteger(x) && (x as number) > 0 && (x as number) < ORDERS.length);
export type Role = 'lord' | 'melee' | 'far' | 'fly';
export interface P2 { x: number; z: number }

/** 每個召喚物相對於玩家的位置：f 為前方、r 為右方。將軍在前、士兵在兩側、遠程在後，飛行的繞圈（t 為經過秒數） */
export function formation(roles: Role[], t = 0): { f: number; r: number }[] {
  const n: Record<Role, number> = { lord: 0, melee: 0, far: 0, fly: 0 }, all = { ...n }; for (const k of roles) all[k]++;
  return roles.map((k) => {
    const i = n[k]++, mid = i - (all[k] - 1) / 2;
    if (k === 'lord') return { f: 4.6 - Math.abs(mid) * 0.7, r: mid * 3 };
    if (k === 'far') return { f: -4.6 + Math.abs(mid) * 0.3, r: mid * 2.4 };
    if (k === 'fly') { const a = t * 0.7 + i * 6.283 / all[k]; return { f: Math.cos(a) * 5, r: Math.sin(a) * 5 }; }
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2); return { f: 1.4 - row * 2.2, r: side * (4.4 + (row % 2) * 1.2) };
  });
}
export const place = (c: P2, yaw: number, o: { f: number; r: number }): P2 => ({ x: c.x + Math.sin(yaw) * o.f + Math.cos(yaw) * o.r, z: c.z + Math.cos(yaw) * o.f - Math.sin(yaw) * o.r });

/** 分頭攻擊：每多一個同伴已經選了同一隻，就當作遠 7 公尺。回傳每個單位的目標序號，沒有就是 -1 */
export function spread(units: P2[], foes: (P2 & { big?: boolean })[], reach = 99): number[] {
  const out = units.map(() => -1), taken = foes.map(() => 0);
  const order = units.map((_, i) => i).sort((a, b) => Math.min(...foes.map((e) => far(units[a], e))) - Math.min(...foes.map((e) => far(units[b], e))));
  for (const i of order) {
    let best = Infinity;
    foes.forEach((e, k) => { const d = far(units[i], e); if (d > reach) return; const c = d + taken[k] * (e.big ? 3 : 7); if (c < best) { best = c; out[i] = k; } });
    if (out[i] >= 0) taken[out[i]]++;
  }
  return out;
}
const far = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z);
/** 互相推開：太近的兩個各退一半。回傳每個單位的位移 */
export function apart(units: (P2 & { size: number })[]): P2[] {
  const out = units.map(() => ({ x: 0, z: 0 }));
  units.forEach((a, i) => units.forEach((b, j) => {
    if (j <= i) return; const need = 0.65 * (a.size + b.size), d = far(a, b); if (d >= need) return;
    const ang = d > 0.01 ? Math.atan2(a.x - b.x, a.z - b.z) : i * 2.4, k = (need - d) / 2;
    out[i].x += Math.sin(ang) * k; out[i].z += Math.cos(ang) * k; out[j].x -= Math.sin(ang) * k; out[j].z -= Math.cos(ang) * k;
  }));
  return out;
}

/** 影子換位 */
export const SWAP = { /** 冷卻秒數 */ cd: 4, /** 至少要離這麼遠 */ min: 3, /** 落地震擊的半徑、傷害（占召喚一擊的比例）與減速秒數 */ r: 2.8, dmg: 0.5, slow: 1.5, /** 留在原地的影子嘲諷的半徑與秒數；首領減半 */ pull: 6, taunt: 2, /** 無敵秒數 */ safe: 0.4, /** 長按多久改為重新召喚 */ hold: 0.45 };
/** 換到哪一個：有鎖定時選離目標最近的，否則選最接近指向角度 a 的。太近的不算；沒有候選時回傳 -1 */
export function pickSwap(p: P2, shades: P2[], a: number, lock?: P2 | null): number {
  let best = Infinity, at = -1;
  shades.forEach((s, i) => {
    const d = far(p, s); if (d < SWAP.min) return;
    let turn = Math.abs(Math.atan2(s.x - p.x, s.z - p.z) - a) % 6.2832; if (turn > 3.1416) turn = 6.2832 - turn;
    const c = lock ? far(s, lock) : turn + d * 0.01; if (c < best) { best = c; at = i; }
  });
  return at;
}
