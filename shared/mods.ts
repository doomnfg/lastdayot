import { affix } from './affix.ts';
import { FORGE_DMG } from './forge.ts';
import { gemOn } from './gem.ts';
import { item } from './items.ts';
import type { ItemDef, ItemId } from './items.ts';

/** 武器配件；同時也是物品編號 */
export type ModId = 'scope' | 'silencer' | 'ext_mag' | 'whetstone';
type Weapon = NonNullable<ItemDef['weapon']>;
export interface ModDef { short: string; desc: string; fits: (id: string) => boolean; apply: (w: Weapon) => Weapon }
const isGun = (id: string) => { const a = item(id).weapon?.ammo; return !!a && a !== 'arrow'; };
/** 在槍械工作台改造的武器；弓、法杖與近戰武器在工作台 */
export const isFirearm = (id: string) => isGun(id) && item(id).weapon!.ammo !== 'mana_crystal';
export const MODS: Record<ModId, ModDef> = {
  scope: { short: '瞄準鏡', desc: '射程 +25%、傷害 +10%、散射減半', fits: (id) => !!item(id).weapon?.ammo, apply: (w) => ({ ...w, range: w.range * 1.25, dmg: w.dmg * 1.1, spread: (w.spread ?? 0) / 2 }) },
  silencer: { short: '消音器', desc: '槍聲傳播距離 −65%', fits: isGun, apply: (w) => ({ ...w, noise: (w.noise ?? 0) * 0.35 }) },
  ext_mag: { short: '擴充彈匣', desc: '射擊間隔 −20%', fits: isGun, apply: (w) => ({ ...w, cd: w.cd * 0.8 }) },
  whetstone: { short: '磨刀石', desc: '近戰傷害 +25%', fits: (id) => item(id).cat === '武器' && !item(id).weapon?.ammo, apply: (w) => ({ ...w, dmg: w.dmg * 1.25 }) },
};
export const MOD_IDS = Object.keys(MODS) as (ModId & ItemId)[];
export const modsFor = (id: string) => MOD_IDS.filter((m) => MODS[m].fits(id));
/** 套用詞綴、配件與強化後的武器數值 */
export const weaponOf = (st: { id: string; m?: string[]; u?: number; a?: string[]; g?: string[] }): Weapon | undefined => {
  const base = item(st.id).weapon, w = base && st.u ? { ...base, dmg: base.dmg * (1 + st.u * FORGE_DMG) } : base;
  const out = w && (st.a ?? []).reduce((x, k) => affix(k).apply?.(x) ?? x, (st.m ?? []).reduce((a, m) => MODS[m as ModId].apply(a), w));
  return out && st.g ? { ...out, dmg: out.dmg * (1 + gemOn(st, 'dmg')), cd: out.cd * (1 - gemOn(st, 'haste')) } : out;
};
export const validMods = (id: string, m: unknown) => m === undefined
  || (Array.isArray(m) && m.length > 0 && new Set(m).size === m.length && m.every((x) => typeof x === 'string' && Object.hasOwn(MODS, x) && MODS[x as ModId].fits(id)));
