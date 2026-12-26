import { killsOf } from './codex.ts';
import type { SaveData } from './save.ts';
import { ENEMIES, isAnimal, isBoss } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 暗影君王的影子兵：打倒的敵人有機率變成影子，留在存檔裡；召喚時由最強的先出戰 */
export const SHADE = { max: 10, /** 士兵、精銳的抽取機率 */ odds: [0.35, 0.6], /** 士兵、精銳、將軍的傷害倍率 */ dmg: [1, 1.25, 1.5] };
export const SHADE_RANK = ['士兵', '精銳', '將軍'];
/** 0 士兵、1 精銳（大型敵人）、2 將軍（首領） */
export const shadeRank = (t: EnemyType) => { const k = ENEMIES[t].tier; return k === 'boss' ? 2 : k === 'big' ? 1 : 0; };
export const shadesOf = (s: SaveData): EnemyType[] => s.shades ?? [];
/** 依階級與生命由強到弱 */
export const ranked = (l: readonly EnemyType[]) => [...l].sort((a, b) => shadeRank(b) - shadeRank(a) || ENEMIES[b].hp - ENEMIES[a].hp);
/** 打倒一般敵人時抽取影子；滿了只會換掉更弱的。成功時回傳 true。首領另外收服，見 LORDS */
export function extract(s: SaveData, t: EnemyType, r = Math.random()): boolean {
  if (s.branch !== 'monarch' || isAnimal(t) || isBoss(t) || r >= SHADE.odds[shadeRank(t)]) return false;
  const l = (s.shades ??= []); if (l.length < SHADE.max) { l.push(t); return true; }
  const weak = ranked(l).at(-1)!; if (shadeRank(weak) >= shadeRank(t) && ENEMIES[weak].hp >= ENEMIES[t].hp) return false;
  l[l.indexOf(weak)] = t; return true;
}

/** 影子將軍：每一種首領都能收服。以圖鑑的擊倒次數為準，進階前打倒過的也算，輪迴後保留 */
export const LORDS = (Object.keys(ENEMIES) as EnemyType[]).filter(isBoss);
export const SQUAD = { max: 3, /** 各星級需要的擊倒次數 */ stars: [1, 3, 6, 10, 15], /** 每多一星的傷害 */ up: 0.1, /** 每幾次出手震擊一次、半徑與倍率 */ every: 3, r: 2.8, slam: 1, /** 招牌技的間隔秒數與倍率 */ art: 7, power: 3 };
export const starOf = (s: SaveData, t: EnemyType) => SQUAD.stars.filter((n) => killsOf(s, t) >= n).length;
export const lordsOf = (s: SaveData) => LORDS.filter((t) => killsOf(s, t) > 0);
export const lordDmg = (s: SaveData, t: EnemyType) => SHADE.dmg[2] * (1 + SQUAD.up * (starOf(s, t) - 1));
/** 出戰的將軍；沒有挑選過就派最強的 */
export const squadOf = (s: SaveData): EnemyType[] => (s.squad ? s.squad.filter((t) => killsOf(s, t) > 0) : ranked(lordsOf(s)).slice(0, SQUAD.max));
/** 換上或換下一名將軍；回傳錯誤訊息或 null */
export function pickLord(s: SaveData, t: EnemyType): string | null {
  if (s.branch !== 'monarch') return '只有暗影君王能指揮影子';
  if (!isBoss(t) || !killsOf(s, t)) return '還沒有收服這名首領';
  const l = squadOf(s);
  if (l.includes(t)) { s.squad = l.filter((x) => x !== t); return null; }
  if (l.length >= SQUAD.max) return `最多 ${SQUAD.max} 名將軍出戰，先換下一名`;
  s.squad = [...l, t]; return null;
}
/** 這次召喚的陣容：將軍先上，剩下的名額由影子兵補滿 */
export const armyOf = (s: SaveData, n: number): EnemyType[] => [...squadOf(s), ...ranked(shadesOf(s))].slice(0, n);

const types = (x: unknown, max: number, ok: (t: EnemyType) => boolean) => x === undefined || (Array.isArray(x) && x.length <= max && x.every((t) => typeof t === 'string' && Object.hasOwn(ENEMIES, t) && ok(t as EnemyType)));
export const validShades = (x: unknown) => types(x, SHADE.max, (t) => !isAnimal(t) && !isBoss(t));
export const validSquad = (x: unknown) => types(x, SQUAD.max, isBoss) && (x === undefined || new Set(x as string[]).size === (x as string[]).length);
