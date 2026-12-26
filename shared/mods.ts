import { affix } from './affix.ts';
import { FORGE_DMG } from './forge.ts';
import { gemOn } from './gem.ts';
import { item } from './items.ts';
import type { ItemDef, ItemId } from './items.ts';

/** 武器配件；同時也是物品編號 */
export type ModId = 'scope' | 'silencer' | 'ext_mag' | 'whetstone' | 'long_barrel' | 'short_barrel' | 'heavy_stock' | 'light_stock' | 'ap_rounds' | 'fire_rounds' | 'shock_rounds';
/** 同一個部位只能裝一個；沒有部位的配件互不影響 */
export type ModSlot = '槍管' | '槍托' | '彈種';
/** 穿甲對大型敵人的加成、電擊的機率與秒數 */
export const ROUND = { ap: 0.15, shock: 0.18, stun: 0.6 };
type Weapon = NonNullable<ItemDef['weapon']>;
export interface ModDef { slot?: ModSlot; /** 命中時帶有的效果 */ mark?: string; short: string; desc: string; fits: (id: string) => boolean; apply: (w: Weapon) => Weapon }
const near = (n: number) => Math.round(n * 1000) / 1000;
const isGun = (id: string) => { const a = item(id).weapon?.ammo; return !!a && a !== 'arrow'; };
/** 在槍械工作台改造的武器；弓、法杖與近戰武器在工作台 */
export const isFirearm = (id: string) => isGun(id) && item(id).weapon!.ammo !== 'mana_crystal';
export const MODS: Record<ModId, ModDef> = {
  scope: { short: '瞄準鏡', desc: '射程 +25%、傷害 +10%、散射減半', fits: (id) => !!item(id).weapon?.ammo, apply: (w) => ({ ...w, range: w.range * 1.25, dmg: w.dmg * 1.1, spread: (w.spread ?? 0) / 2 }) },
  silencer: { short: '消音器', desc: '槍聲傳播距離 −65%', fits: isGun, apply: (w) => ({ ...w, noise: (w.noise ?? 0) * 0.35 }) },
  ext_mag: { short: '擴充彈匣', desc: '射擊間隔 −20%', fits: isGun, apply: (w) => ({ ...w, cd: w.cd * 0.8 }) },
  whetstone: { short: '磨刀石', desc: '近戰傷害 +25%', fits: (id) => item(id).cat === '武器' && !item(id).weapon?.ammo, apply: (w) => ({ ...w, dmg: w.dmg * 1.25 }) },
  long_barrel: { slot: '槍管', short: '長槍管', desc: '射程 +20%、傷害 +8%，適合拉開距離', fits: isFirearm, apply: (w) => ({ ...w, range: near(w.range * 1.2), dmg: w.dmg * 1.08 }) },
  short_barrel: { slot: '槍管', short: '短槍管', desc: '傷害 +20%、射程 −25%，適合貼近開火', fits: isFirearm, apply: (w) => ({ ...w, range: near(w.range * 0.75), dmg: w.dmg * 1.2 }) },
  heavy_stock: { slot: '槍托', short: '重型槍托', desc: '散射 −60%、傷害 +6%、射擊間隔 +6%', fits: isFirearm, apply: (w) => ({ ...w, spread: (w.spread ?? 0) * 0.4, dmg: w.dmg * 1.06, cd: w.cd * 1.06 }) },
  light_stock: { slot: '槍托', short: '輕量槍托', desc: '射擊間隔 −12%、射程 −5%', fits: isFirearm, apply: (w) => ({ ...w, cd: w.cd * 0.88, range: near(w.range * 0.95) }) },
  ap_rounds: { slot: '彈種', mark: 'ap', short: '穿甲彈', desc: `子彈貫穿敵人，對大型敵人與首領傷害 +${ROUND.ap * 100}%`, fits: isFirearm, apply: (w) => w },
  fire_rounds: { slot: '彈種', mark: 'burn', short: '燃燒彈', desc: '命中後持續燃燒，視為火焰屬性', fits: isFirearm, apply: (w) => w },
  shock_rounds: { slot: '彈種', mark: 'shock', short: '電擊彈', desc: `${Math.round(ROUND.shock * 100)}% 機率讓敵人暈眩 ${ROUND.stun} 秒，視為雷電屬性`, fits: isFirearm, apply: (w) => w },
};
/** 武器上的配件命中時帶有的效果 */
export const modMarks = (st: { m?: string[] } | null | undefined) => (st?.m ?? []).flatMap((m) => MODS[m as ModId]?.mark ?? []);
/** 同部位已經裝著的配件 */
export const modRival = (st: { m?: string[] }, mod: ModId) => (MODS[mod].slot ? (st.m ?? []).find((m) => m !== mod && MODS[m as ModId].slot === MODS[mod].slot) as ModId | undefined : undefined);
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
