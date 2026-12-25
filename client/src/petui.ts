import type { Pet } from '../../shared/events.ts';
import { item } from '../../shared/items.ts';
import { EVO, EVO_LV, EVOS } from '../../shared/petevo.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { nextPoint, PET_SKILL_IDS, PET_SKILLS, petFree, petKnows, RESET_COST } from '../../shared/petskill.ts';

/** 進化條件或已學會的大招 */
export function petEvo(s: SaveData, p: Pet): string {
  const d = EVOS[p.kind ?? 'dog'];
  if (p.evo) return `<h3>${d.icon} ${d.form}</h3><p class="note">大招「${d.move}」：${d.text}。每 ${d.cd} 秒自動施放一次。</p>`;
  const ok = p.level >= EVO_LV, need = Object.entries(d.cost).map(([id, n]) => { const own = stock(s, id); return `<span class="${own < n! ? 'no' : ''}">${item(id).icon} ${item(id).name} ${own}/${n}</span>`; }).join('・');
  return `<h3>進化</h3><div class="recipe ${ok ? '' : 'locked'}"><div class="ic">${d.icon}</div><div>${d.form}<small>生命與攻擊 ×${EVO.hp}，外觀改變，學會大招「${d.move}」：${d.text}</small><small>${need}</small></div><button data-act="petevo" ${ok && Object.entries(d.cost).every(([id, n]) => stock(s, id) >= n!) ? '' : 'disabled'}>${ok ? '進化' : `等級 ${EVO_LV}`}</button></div>`;
}
/** 寵物技能：放在馱袋下面 */
export function petSkills(p: Pet): string {
  const free = petFree(p), next = nextPoint(p.level);
  return `<h3>技能${free ? `<span class="bench">${free} 點可用</span>` : ''}</h3><p class="note">等級 2、5、8 各得一點${next ? `，下一點在等級 ${next}` : ''}。</p><div class="petskills">${PET_SKILL_IDS.map((k) => { const d = PET_SKILLS[k], on = petKnows(p, k); return `<button data-act="petlearn" data-v="${k}" class="${on ? 'on' : ''}" ${on || !free ? 'disabled' : ''}><b>${d.icon} ${d.name}${on ? ' ✓' : ''}</b><small>${d.text}</small></button>`; }).join('')}</div>${p.sk?.length ? `<button data-act="petreset">重新分配（🪙 ${RESET_COST}）</button>` : ''}`;
}
