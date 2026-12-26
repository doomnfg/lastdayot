import type { BuildType } from './recipes.ts';
import type { Building, SaveData } from './save.ts';

/** 地下室：和避難所同一張地圖，格子放在地圖外很遠的位置，屍潮走不到 */
export const CELLAR_X = 60;
/** 每級的邊長（格） */
export const CELLAR_SIZE = [4, 6, 8];
export const below = (x: number) => x >= CELLAR_X - 5;
/** 世界座標是否在地下室 */
export const underground = (x: number) => below(x / 2);
export const hatchOf = (s: Pick<SaveData, 'builds'>): Building | undefined => s.builds.find((b) => b.t === 'cellar');
export const cellarSize = (s: Pick<SaveData, 'builds'>) => { const b = hatchOf(s); return b ? CELLAR_SIZE[b.lv ?? 0] : 0; };
/** 樓梯下來的位置（世界座標）；擴建時不變 */
export const LADDER = { x: CELLAR_X * 2 + 1, z: 1 };
/** 需要陽光、雨水或室外視野的設施 */
const OUTDOOR: BuildType[] = ['garden', 'rain', 'robot', 'turret', 'spikes', 'fence', 'spotlight', 'siren', 'generator', 'cellar', 'pen', 'beacon', 'altar', 'grove', 'sprinkler', 'hive', 'greenhouse', 'garage'];
/** 地下室的格子能不能蓋；null 為可以 */
export function cellarLock(s: SaveData, t: BuildType, x: number, z: number, edge: 0 | 1, dir: 0 | 1): string | null {
  const n = cellarSize(s), cx = x - CELLAR_X;
  if (cx >= CELLAR_SIZE[CELLAR_SIZE.length - 1] + 1) return '超出可建造範圍';
  if (!n) return '還沒有地下室';
  if (t === 'floor') return '地下室本來就有地板';
  if (OUTDOOR.includes(t)) return '這個設施要蓋在地面上';
  if (cx < 0 || z < 0 || cx >= n || z >= n || (edge && (dir ? cx < 1 : z < 1))) return '超出地下室的範圍';
  if (!edge && !cx && !z) return '樓梯口要留空';
  return null;
}
/** 地下室最右側的世界座標 */
export const CELLAR_END = (CELLAR_X + CELLAR_SIZE[2]) * 2;
