import type { Pet } from '../../shared/events.ts';
import { nextPoint, PET_SKILL_IDS, PET_SKILLS, petFree, petKnows, RESET_COST } from '../../shared/petskill.ts';

/** 寵物技能：放在馱袋下面 */
export function petSkills(p: Pet): string {
  const free = petFree(p), next = nextPoint(p.level);
  return `<h3>技能${free ? `<span class="bench">${free} 點可用</span>` : ''}</h3><p class="note">等級 2、5、8 各得一點${next ? `，下一點在等級 ${next}` : ''}。</p><div class="petskills">${PET_SKILL_IDS.map((k) => { const d = PET_SKILLS[k], on = petKnows(p, k); return `<button data-act="petlearn" data-v="${k}" class="${on ? 'on' : ''}" ${on || !free ? 'disabled' : ''}><b>${d.icon} ${d.name}${on ? ' ✓' : ''}</b><small>${d.text}</small></button>`; }).join('')}</div>${p.sk?.length ? `<button data-act="petreset">重新分配（🪙 ${RESET_COST}）</button>` : ''}`;
}
