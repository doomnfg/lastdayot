import { canEnchant, ENCHANT_MAX, enchantName, ENCHANTS, enchantsFor, enchantText, splitEnchant } from '../../shared/enchant.ts';
import type { EnchantId } from '../../shared/enchant.ts';
import * as E from '../../shared/enchanter.ts';
import { armorVal, blockVal, canUpgrade, gearName, SMITH_MAX, starCls } from '../../shared/forge.ts';
import { drill, HOLES } from '../../shared/gem.ts';
import { item } from '../../shared/items.ts';
import { weaponOf } from '../../shared/mods.ts';
import type { Cost } from '../../shared/recipes.ts';
import { maxHp } from '../../shared/rules.ts';
import type { SaveData } from '../../shared/save.ts';
import { canPay, stock } from '../../shared/stock.ts';
import { forge, forgeCost, forgeLock, repRank, RANKS } from '../../shared/village.ts';
import { gearAt } from './village.ts';

/** 面板上選取的裝備，格式與鐵匠相同（equip:3、inv:7） */
const pick = { v: '' };
const line = (icon: string, name: string, notes: string[], act: string, v: string, label: string, on: boolean, dim = false) => `<div class="recipe ${dim ? 'locked' : ''}"><div class="ic">${icon}</div><div>${name}${notes.map((n) => `<small>${n}</small>`).join('')}</div><button data-act="${act}" data-v="${v}" ${on ? '' : 'disabled'}>${label}</button></div>`;

export function enchanterPanel(s: SaveData, cost: (c: Cost) => string): string {
  const head = `<h2>附魔師・${E.ENCHANTER.name}</h2><p class="note">「馬卡斯跟我是老交情，他打的東西，我來替它添點靈氣。」</p><p class="note">🪙 ${stock(s, 'token')}・${RANKS[repRank(s)].name}・待到 ${E.ENCHANTER.close}:00</p>`;
  if (!E.enchanterHere(s)) return `${head}<p class="note bad">薇拉已經離開村莊了。</p>`;
  const list = ([['equip', s.equip], ['inv', s.inv]] as const).flatMap(([c, a]) => a.flatMap((st, i) => (st && canEnchant(st.id) ? [{ st, v: `${c}:${i}`, on: c === 'equip' }] : [])));
  if (!list.length) return `${head}<p>你身上沒有武器、防具或盾牌。帶在身上再來找我。</p>`;
  if (!list.some((x) => x.v === pick.v)) pick.v = list[0].v;
  const chips = list.map(({ st, v, on }) => `<button data-act="enpick" data-v="${v}" class="${v === pick.v ? 'on' : ''}" title="${gearName(st)}">${item(st.id).icon}${on ? '<i>裝備中</i>' : ''}</button>`).join('');
  const st = gearAt(s, pick.v)!, now = splitEnchant(st.e), lv = st.u ?? 0, h = st.h ?? 0, r = (n: number) => Math.round(n * 10) / 10;
  const up = { ...st, u: lv + 1 }, lock = forgeLock(s, st), fc = lv < SMITH_MAX ? forgeCost(s, lv) : null;
  const gain = weaponOf(st) ? `傷害 ${r(weaponOf(st)!.dmg)} → ${r(weaponOf(up)!.dmg)}` : item(st.id).armor ? `防護 ${armorVal(st)} → ${armorVal(up)}` : `擋下機率 ${Math.round(blockVal(st) * 100)}% → ${Math.round(blockVal(up) * 100)}%`;
  const magic = enchantsFor(st.id).map((k) => {
    const d = ENCHANTS[k], to = E.nextEnchant(st, k), why = E.enchantLock(s, st, k), c = E.enchantCost(s, st, k), mine = now?.k === k;
    return line(d.icon, `${enchantName(to ?? st.e!)}${mine ? '<span class="bench">目前</span>' : ''}`, [enchantText(to ?? st.e!), why ?? cost(c)], 'enchant', k, why && !to ? '已滿級' : mine ? '升級' : now ? '更換' : '附魔', !why && canPay(s, c), !!why);
  }).join('');
  const next = HOLES[h];
  return `${head}<div class="enpick">${chips}</div><div class="job enjob"><b class="${starCls(st.u)}">${gearName(st)}</b><small>附魔：${st.e ? `${enchantName(st.e)}，${enchantText(st.e)}` : '無'}</small></div><div class="scroll"><h3>附魔</h3><p class="note">每件裝備一種附魔，最高 ${ENCHANT_MAX} 級，必定成功。更換種類時保留等級。</p>${magic}<h3>強化</h3>${canUpgrade(st.id) ? line('🔨', lv < SMITH_MAX ? `強化到 +${lv + 1}` : `已強化到 +${lv}`, fc ? [gain, lock ?? cost(fc)] : lock ? [lock] : [], 'enforge', '', fc ? '強化' : '到頂了', !!fc && !lock && canPay(s, fc), !!lock) : ''}<h3>打洞</h3>${line('💠', next ? `打第 ${h + 1} 個寶石孔` : '寶石孔已打滿', [`目前 ${h}/${HOLES.length} 孔，已鑲 ${st.g?.length ?? 0} 顆；寶石在寶石加工台鑲入`, ...(next ? [cost(next)] : [])], 'enhole', '', next ? '打洞' : '已打滿', !!next && canPay(s, next), !next)}</div>`;
}
/** 處理附魔師的按鈕；不是附魔師的動作回傳 null */
export function enchanterAct(s: SaveData, act: string, v: string): { err?: string; msg: string } | null {
  if (act === 'enpick') { pick.v = v; return { msg: '' }; }
  if (act !== 'enchant' && act !== 'enforge' && act !== 'enhole') return null;
  const st = gearAt(s, pick.v);
  if (!st) return { err: '這件裝備已經不在身上', msg: '' };
  const err = act === 'enchant' ? E.enchant(s, st, v as EnchantId) : !E.enchanterHere(s) ? '薇拉已經離開村莊了' : act === 'enforge' ? forge(s, st, true) : drill(s, st);
  s.player.hp = Math.min(s.player.hp, maxHp(s));
  return { err: err ?? undefined, msg: act === 'enchant' ? `附魔完成：${gearName(st)}` : act === 'enforge' ? `強化成功：${gearName(st)}` : `${item(st.id).name}打好第 ${st.h} 個孔` };
}
