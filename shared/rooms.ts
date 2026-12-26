import type { BuildType } from './recipes.ts';
import { BUILDS } from './recipes.ts';
import type { Building, SaveData } from './save.ts';

/** 家具套組：用牆與門圍起來的房間裡，擺齊指定的家具就有加成。一個房間只算一種，同一種只算一次 */
export type RoomId = 'library' | 'infirmary' | 'armory' | 'dining' | 'workshop' | 'otherworld';
export interface RoomDef { name: string; icon: string; /** 需要的家具：任一種都算、共要幾件 */ need: [types: BuildType[], n: number, label?: string][]; stat: string; more?: string; v: number; text: string }
export const ROOMS: Record<RoomId, RoomDef> = {
  library: { name: '圖書室', icon: '📚', need: [[['bookcase'], 2], [['desk'], 1], [['lamp'], 1]], stat: 'xp', v: 0.08, text: '獲得的經驗 +8%' },
  infirmary: { name: '醫務室', icon: '🏥', need: [[['ward_bed'], 2], [['medshelf'], 1]], stat: 'regen', v: 0.6, text: '吃飽喝足時的生命恢復速度 +60%' },
  armory: { name: '軍械室', icon: '⚔️', need: [[['weaponrack'], 2], [['sandbag'], 1]], stat: 'melee', more: 'ranged', v: 0.05, text: '近戰與遠程傷害 +5%' },
  dining: { name: '餐廳', icon: '🍽️', need: [[['table'], 1], [['chair'], 2], [['winerack'], 1]], stat: 'stomach', v: 0.1, text: '食物與水分消耗 −10%' },
  workshop: { name: '工坊', icon: '🛠️', need: [[['workbench', 'gun_bench', 'gem_bench'], 1, '任一種工作台'], [['toolwall'], 2]], stat: 'hands', v: 0.1, text: '製作速度 +10%' },
  otherworld: { name: '異界廳', icon: '🌀', need: [[['sword_shrine', 'war_drum', 'soul_lamp', 'dragon_egg'], 2, '異世界擺設（任兩件）'], [['rug'], 1]], stat: 'guard', v: 0.04, text: '受到的傷害 −4%' },
};
export const ROOM_IDS = Object.keys(ROOMS) as RoomId[];
export const needName = (n: RoomDef['need'][number]) => n[2] ?? BUILDS[n[0][0]].name;
export interface Area { cells: Set<string>; /** 四周都有牆或門 */ closed: boolean; builds: Building[] }
const key = (x: number, z: number) => `${x},${z}`;
/** 把地板切成房間：牆與門隔開，沒有圍好的不算房間 */
export function areasOf(builds: Building[]): Area[] {
  const floor = new Set<string>(), edge = new Set<string>(), stuff = new Map<string, Building[]>();
  for (const b of builds) {
    if (b.t === 'floor') floor.add(key(b.x, b.z));
    else if (BUILDS[b.t].kind === 'edge') edge.add(`${b.dir}:${key(b.x, b.z)}`);
    else { const k = key(b.x, b.z); stuff.set(k, [...(stuff.get(k) ?? []), b]); }
  }
  const seen = new Set<string>(), out: Area[] = [];
  for (const start of floor) {
    if (seen.has(start)) continue;
    const a: Area = { cells: new Set([start]), closed: true, builds: [] }; seen.add(start);
    for (const c of a.cells) {
      const [x, z] = c.split(',').map(Number); a.builds.push(...(stuff.get(c) ?? []));
      // dir 0 的牆在格子北側，dir 1 在西側
      for (const [nx, nz, wall] of [[x, z - 1, `0:${key(x, z)}`], [x, z + 1, `0:${key(x, z + 1)}`], [x - 1, z, `1:${key(x, z)}`], [x + 1, z, `1:${key(x + 1, z)}`]] as const) {
        if (edge.has(wall)) continue;
        const n = key(nx, nz);
        if (!floor.has(n)) { a.closed = false; continue; }
        if (!seen.has(n)) { seen.add(n); a.cells.add(n); }
      }
    }
    out.push(a);
  }
  return out;
}
const have = (a: Area, need: RoomDef['need'][number]) => a.builds.filter((b) => need[0].includes(b.t)).length;
export const fits = (a: Area, id: RoomId) => ROOMS[id].need.every((n) => have(a, n) >= n[1]);
/** 目前達成的套組；房間符合好幾種時，優先給還沒有的那一種 */
export function roomsOf(builds: Building[]): RoomId[] {
  const areas = areasOf(builds).filter((a) => a.closed).map((a) => ROOM_IDS.filter((id) => fits(a, id))).filter((x) => x.length), used = new Map<RoomId, number>();
  const place = (i: number, tried: Set<RoomId>): boolean => areas[i].some((id) => { if (tried.has(id)) return false; tried.add(id); const at = used.get(id); if (at !== undefined && !place(at, tried)) return false; used.set(id, i); return true; });
  areas.forEach((_, i) => place(i, new Set()));
  return ROOM_IDS.filter((id) => used.has(id));
}
/** 每一項家具在最接近完成的房間裡有幾件，供建造面板顯示 */
export function progressOf(builds: Building[], id: RoomId): { got: number[]; closed: boolean } {
  const need = ROOMS[id].need, score = (a: Area) => need.reduce((n, q) => n + Math.min(q[1], have(a, q)), 0) + (a.closed ? 0.5 : 0);
  const best = areasOf(builds).sort((a, b) => score(b) - score(a))[0];
  return best ? { got: need.map((q) => have(best, q)), closed: best.closed } : { got: need.map(() => 0), closed: false };
}
export const roomBonus = (s: SaveData, stat: string) => (s.rooms ?? []).reduce((a, id) => a + (ROOMS[id].stat === stat || ROOMS[id].more === stat ? ROOMS[id].v : 0), 0);
export const validRooms = (x: unknown): boolean => x === undefined || (Array.isArray(x) && new Set(x).size === x.length && x.every((id) => typeof id === 'string' && Object.hasOwn(ROOMS, id)));
