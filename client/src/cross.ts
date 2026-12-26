import { affix } from '../../shared/affix.ts';
import { crossCost, crossLeft, crossText, crossTrade, dealsOf } from '../../shared/crosstrade.ts';
import { item } from '../../shared/items.ts';
import { REALMS } from '../../shared/realm.ts';
import type { Cost } from '../../shared/recipes.ts';
import type { SaveData } from '../../shared/save.ts';
import { canPay } from '../../shared/stock.ts';
import { mealHours, MEALS } from '../../shared/meal.ts';
import { setOf } from '../../shared/sets.ts';
import type { CrossDeal } from '../../shared/crosstrade.ts';
import { villageDay } from '../../shared/village.ts';

/** 裝備的數值與特色 */
function gearText(d: CrossDeal): string {
  const g = item(d.get), w = g.weapon, set = setOf(d.get);
  if (w) return [`傷害 ${w.dmg}・射程 ${w.range}・間隔 ${w.cd} 秒`, ...(d.a ?? []).map((x) => `${affix(x).name}：${affix(x).desc}`)].join('・');
  return g.armor ? `護甲 ${g.armor}${set ? `・${set.name}的一件` : ''}` : '';
}
const HEADS: Record<CrossDeal['kind'], string> = { swap: '今天的客人', arm: '武器', wear: '防具' };
export function crossPanel(s: SaveData, cost: (c: Cost) => string): string {
  const rows = dealsOf(villageDay(s)).map((d, i, all) => {
    const head = d.kind !== all[i - 1]?.kind ? `<h3 class="crosshead">${HEADS[d.kind]}</h3>` : '', stat = gearText(d);
    const left = crossLeft(s, i), c = crossCost(s, d), ok = left > 0 && canPay(s, c), g = item(d.get);
    return `${head}<div class="recipe crossdeal ${left ? '' : 'locked'}" style="--c:${REALMS[d.w].color}"><div class="ic">${g.icon}</div><div><b>${REALMS[d.w].name}的客人</b>${d.why}<small>換 ${crossText(d)}${MEALS[d.get] ? `（${MEALS[d.get].text}，持續 ${mealHours(s, d.get)} 小時）` : ''}</small>${stat ? `<small>${stat}</small>` : ''}<small>${cost(c)}・剩 ${left} 次</small></div><button data-act="cross" data-v="${i}" ${ok ? 'class="main"' : 'disabled'}>${left ? '交換' : '換完'}</button></div>`;
  }).join('');
  return `<p class="note">「你眼中的破銅爛鐵，在別的世界可是寶貝。」客人與要的東西每天 6:00 更換。材料以背包計算；租了村莊倉庫時連避難所的箱櫃一起算。</p><div class="scroll">${rows}</div>`;
}
export function crossAct(s: SaveData, act: string, v: string): { err?: string; msg: string } | null {
  if (act !== 'cross') return null;
  const d = dealsOf(villageDay(s))[Number(v)], err = crossTrade(s, Number(v));
  return { err: err ?? undefined, msg: d ? `換到${crossText(d)}！` : '' };
}
