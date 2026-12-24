import type { SaveData, ZoneState } from './save.ts';
import { hash, openSpot, rng } from './worldgen.ts';
import type { World } from './worldgen.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 隱藏地點：殘牆擋住預設視角，轉動視角或走到後面才看得到。地窖有物資，密道連通兩端 */
export const SECRET_ZONES: ZoneId[] = ['forest', 'quarry', 'savanna', 'gas', 'hospital'];
export interface Tunnel { x: number; z: number; to: number }
export const CELLAR = 'cellar0';
/** 走密道要花的遊戲分鐘 */
export const TUNNEL_MIN = 4;
/** 每張地圖第一次找到地窖的獎勵 */
export const FIRST_FIND = 15;
/** 打開地窖時裡面躲著東西的機率 */
export const AMBUSH = 0.35;
const LURK: Partial<Record<ZoneId, EnemyType>> = { forest: 'runner', quarry: 'crawler', savanna: 'rat', gas: 'crawler', hospital: 'nurse' };

/** 在產生好的地圖上加入隱藏地點；不影響原有的資源、箱子與敵人 */
export function hideAway(w: World, zone: ZoneId, seed: number) {
  if (!SECRET_ZONES.includes(zone)) return;
  const spots: { x: number; z: number }[] = [], far = (a: { x: number; z: number }, b: { x: number; z: number }, d: number) => Math.hypot(a.x - b.x, a.z - b.z) > d;
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 12; k++) {
      const p = openSpot(zone, w, hash(`secret${i}:${k}:${seed}`), 3);
      if (!p || !w.enemies.every((e) => far(e, p, 4)) || !spots.every((q) => far(q, p, i === 2 ? 26 : 14))) continue;
      spots.push(p);
      // 南、東兩面擋住：正面與 45 度的視角都看不到後面
      w.walls.push({ x: p.x, z: p.z + 1.25, w: 3.8, d: 0.4, hid: true }, { x: p.x + 1.7, z: p.z - 0.15, w: 0.4, d: 2.4, hid: true });
      break;
    }
    if (spots.length <= i) break;
  }
  if (spots[0]) w.boxes.push({ id: CELLAR, t: 'cellar', x: spots[0].x, z: spots[0].z + 0.1, rot: 0 });
  if (spots.length === 2) w.walls.splice(-2); // 只有一端的密道沒有意義，連牆一起拿掉
  if (spots.length > 2) w.tunnels = [{ x: spots[1].x, z: spots[1].z, to: 1 }, { x: spots[2].x, z: spots[2].z, to: 0 }];
}
const KEY = 'secret:';
export const spotted = (st: ZoneState, id: string) => st.gone.includes(KEY + id);
export function spot(st: ZoneState, id: string): boolean { if (spotted(st, id)) return false; st.gone.push(KEY + id); return true; }
/** 地窖裡躲著的敵人；沒有時為空 */
export function lurkers(z: ZoneId, seed: number): EnemyType[] {
  const R = rng(seed ^ hash('lurk')), t = LURK[z];
  return t && R() < AMBUSH ? Array.from({ length: 2 + Math.floor(R() * 2) }, () => t) : [];
}
/** 第一次在這張地圖找到地窖時回傳代幣數 */
export function firstFind(s: SaveData, z: ZoneId): number {
  if (s.secrets?.includes(z)) return 0;
  (s.secrets ??= []).push(z);
  return FIRST_FIND;
}
export const validSecrets = (x: unknown) => Array.isArray(x) && x.length <= SECRET_ZONES.length && new Set(x).size === x.length && x.every((z) => SECRET_ZONES.includes(z));
