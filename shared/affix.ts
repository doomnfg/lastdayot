import { item } from './items.ts';
import type { ItemDef } from './items.ts';

type Weapon = NonNullable<ItemDef['weapon']>;
export interface AffixDef { name: string; desc: string; /** 只適用於用彈藥的武器 */ ammo?: boolean; apply?: (w: Weapon) => Weapon }
/** 詞綴數值；說明文字與戰鬥計算共用 */
export const FX = { leech: 0.08, crit: 0.15, burn: 0.4, burnT: 4, slow: 0.45, slowT: 3, knock: 1.3, sturdy: 0.4, thrift: 0.25, greed: 0.5 };
const pct = (n: number) => `${Math.round(n * 100)}%`;
export const AFFIXES = {
  leech: { name: '吸血', desc: `造成傷害的 ${pct(FX.leech)} 轉為生命` },
  knock: { name: '擊退', desc: '命中時把敵人推開（首領除外）' },
  crit: { name: '致命', desc: `${pct(FX.crit)} 機率造成兩倍傷害` },
  burn: { name: '燃燒', desc: `命中後 ${FX.burnT} 秒內再造成 ${pct(FX.burn)} 傷害` },
  slow: { name: '致殘', desc: `命中後敵人減速 ${pct(FX.slow)}，持續 ${FX.slowT} 秒` },
  sharp: { name: '鋒銳', desc: '傷害 +20%', apply: (w) => ({ ...w, dmg: w.dmg * 1.2 }) },
  swift: { name: '迅捷', desc: '攻擊間隔 −15%', apply: (w) => ({ ...w, cd: w.cd * 0.85 }) },
  sturdy: { name: '耐用', desc: `${pct(FX.sturdy)} 機率不損耗耐久` },
  greed: { name: '貪婪', desc: `擊倒敵人時 ${pct(FX.greed)} 機率多掉 1 枚代幣` },
  thrift: { name: '省彈', desc: `${pct(FX.thrift)} 機率不消耗彈藥`, ammo: true },
} satisfies Record<string, AffixDef>;
export type AffixId = keyof typeof AFFIXES;
export const AFFIX_IDS = Object.keys(AFFIXES) as AffixId[];
export const affix = (id: string): AffixDef => AFFIXES[id as AffixId];
export const AFFIX_MAX = 2;

export const canAffix = (id: string) => item(id).cat === '武器';
const fits = (id: string, a: AffixId) => canAffix(id) && (!affix(a).ammo || !!item(id).weapon!.ammo);
/** 抽出不重複的詞綴；n 省略時多半 1 個、偶爾 2 個 */
export function rollAffix(id: string, r: () => number = Math.random, n = r() < 0.25 ? 2 : 1): AffixId[] {
  const pool = AFFIX_IDS.filter((a) => fits(id, a)), out: AffixId[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}
export const validAffix = (id: string, a: unknown) => a === undefined
  || (Array.isArray(a) && a.length > 0 && a.length <= AFFIX_MAX && new Set(a).size === a.length && a.every((x) => typeof x === 'string' && Object.hasOwn(AFFIXES, x) && fits(id, x as AffixId)));
