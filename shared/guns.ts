import { item } from './items.ts';
import type { ItemId } from './items.ts';
import type { BoxType, EnemyType, ZoneId } from './zones.ts';

/** 槍械只在合理的地方出現：軍事基地與監獄；其他地圖的箱子與稀有掉落改給近戰武器和弓 */
const GUN_ZONES: ZoneId[] = ['base', 'base_b1', 'base_b2', 'prison'];
export const gunZone = (z: ZoneId) => GUN_ZONES.includes(z);
export const isGun = (id: string) => { const a = item(id).weapon?.ammo; return !!a && a !== 'arrow' && a !== 'mana_crystal'; };
/** 本來就是軍方或掠奪者物資的箱子，在哪裡都可能有槍 */
const SUPPLY: BoxType[] = ['airdrop', 'warchest', 'stash'];
/** 特種武器架要兩張門禁卡才進得去，維持必有一把好武器 */
export const GUNS = { /** 可能有槍的箱子裡，槍械占比是原本的幾倍 */ share: 0.5, /** 沒有槍的地圖，原本槍械的份額有多少換成冷兵器 */ cold: 0.4 };
const COLD: [ItemId, number][] = [['machete', 4], ['bow', 4], ['iron_spear', 3], ['battle_axe', 2], ['iron_sword', 2]];
type Row = [ItemId, number, number, number];
/** 依地點與難度調整掉落表；難度只放大其他稀有物資，不放大槍械 */
export function armTable(t: BoxType, table: Row[], flat: number, guns: boolean): Row[] {
  const wt = (w: number) => w ** flat;
  if (t === 'gunrack' || !table.some(([id]) => isGun(id))) return table.map(([id, w, lo, hi]) => [id, wt(w), lo, hi]);
  const rest = table.filter(([id]) => !isGun(id)), arms = table.filter(([id]) => isGun(id)), sum = (l: Row[]) => l.reduce((a, x) => a + x[1], 0);
  const out: Row[] = rest.map(([id, w, lo, hi]) => [id, wt(w), lo, hi]), scale = sum(out) / sum(rest);
  if (guns || SUPPLY.includes(t)) return [...out, ...arms.map(([id, w, lo, hi]): Row => [id, w * scale * GUNS.share, lo, hi])];
  const all = COLD.reduce((a, x) => a + x[1], 0);
  return [...out, ...COLD.map(([id, w]): Row => [id, w / all * sum(arms) * scale * GUNS.cold, 1, 1])];
}
/** 會用槍的人形敵人；只有這些敵人的稀有掉落可能是槍，怪物與野獸只掉冷兵器 */
const ARMED: EnemyType[] = ['soldier', 'gunner', 'raider', 'raidlord', 'raven', 'warden'];
export const armed = (t?: EnemyType) => !!t && ARMED.includes(t);
/** 稀有武器的種類；t 為掉落的敵人，沒有就是關卡獎勵 */
export const rareArms = (t?: EnemyType): ItemId[] => (armed(t) ? ['machete', 'bow', 'pistol', 'shotgun', 'smg', 'rifle'] : ['machete', 'bow', 'iron_spear', 'battle_axe', 'iron_sword', 'iron_hammer']);
