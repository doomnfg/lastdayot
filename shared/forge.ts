import { affix } from './affix.ts';
import { enchantName } from './enchant.ts';
import { item } from './items.ts';

/** 裝備強化：等級記在物品的 u 欄位 */
export const FORGE_MAX = 5;
/** 鐵匠、小村鐵匠鋪與其他一般來源的上限；+4、+5 只能用異界強化卷軸，見 ascend.ts */
export const SMITH_MAX = 3, SMITH_END = '鐵匠的手藝到 +3 為止，再往上需要神秘的異界強化卷軸';
/** 強化等級的名稱顏色 */
export const starCls = (u?: number) => ((u ?? 0) > SMITH_MAX ? `star${u}` : '');
export const FORGE_DMG = 0.12, FORGE_ARMOR = 0.2, FORGE_BLOCK = 0.03;
/** 背包強化的上限與每級增加的格數；做法見 bagup.ts */
export const BAG_MAX = 5, BAG_STEP = 5;
export const isBag = (id: string) => item(id).equip === 'bag';
/** 武器、護甲與盾牌可在鐵匠鋪強化；工具與背包不行 */
export const canUpgrade = (id: string) => { const d = item(id); return d.cat === '武器' || !!d.armor || !!d.block; };
export const validForge = (id: string, u: unknown) => u === undefined || (Number.isInteger(u) && (u as number) >= 1 && (u as number) <= (isBag(id) ? BAG_MAX : FORGE_MAX) && (isBag(id) || canUpgrade(id)));

type Gear = { id: string; u?: number; a?: string[]; e?: string };
export const armorVal = (st: Gear) => Math.round((item(st.id).armor ?? 0) * (1 + (st.u ?? 0) * FORGE_ARMOR) * 10) / 10;
export const blockVal = (st: Gear) => (item(st.id).block ?? 0) + (item(st.id).block ? (st.u ?? 0) * FORGE_BLOCK : 0);
export const gearName = (st: Gear) => `${st.a ? `${st.a.map((x) => affix(x).name).join('')}・` : ''}${item(st.id).name}${st.u ? ` +${st.u}` : ''}${st.e ? `〔${enchantName(st.e)}〕` : ''}`;
