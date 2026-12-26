import { BADGE_SHOP, bountyBase, bountyOf, buyBadge, DIRS, RARE_HI, SPOILS_HI, STARS, starLock, takeBounty, TRAITS } from '../../shared/bounty.ts';
import { item } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { ZONES } from '../../shared/zones.ts';

/** 公會的懸賞榜 */
export function bountyPanel(s: SaveData): string {
  const have = stock(s, 'hunter_badge');
  const rows = (s.bounty?.list ?? []).map((q, i) => {
    const b = bountyOf(q), st = STARS[b.stars - 1], why = q.on ? null : starLock(s, b), hi = b.stars > 3 ? SPOILS_HI[b.stars as 4 | 5] : [];
    return `<div class="recipe wanted s${b.stars} ${q.done || why ? 'locked' : ''}" style="--s:${st.color}"><div class="ic">${q.done ? '✅' : why ? '🔒' : b.stars > 4 ? '👑' : '☠️'}</div><div>${b.name}<span class="stars" title="懸賞 ${b.stars} 星">${'★'.repeat(b.stars)}</span> <em class="stname">${st.name}</em>${b.epithet ? `<small class="epi">「${b.epithet}」</small>` : ''}
      <small>${bountyBase(b)}・最後出現在${ZONES[b.z].name.replace(' 1F', '')}的${DIRS[b.dir]}</small><small class="traits">${b.traits.map((t) => `<span title="${TRAITS[t].text}">${TRAITS[t].icon} ${TRAITS[t].name}<i>${TRAITS[t].text}</i></span>`).join('')}${b.wake ? '<span>❓ 半血後<i>得到新的特性，叫來手下</i></span>' : ''}</small>
      <small>獎勵：${item('hunter_badge').icon} 獵人徽章×${b.reward.badge}・🪙×${b.reward.token}${hi.map(([id, n]) => `・${item(id).icon} ${item(id).name}×${n}`).join('')}${b.stars > 4 ? `・${RARE_HI * 100}% 稀有裝備` : ''}・大量經驗${hi.length ? '（寶箱）' : ''}</small></div><button data-act="wanted" data-v="${i}" ${q.on || why ? 'disabled' : 'class="main"'}>${q.done ? '已結案' : q.on ? '追捕中' : why ?? '接下'}</button></div>`;
  }).join('');
  const shop = BADGE_SHOP.map((o, i) => `<div class="recipe"><div class="ic">${item(o.id).icon}</div><div>${item(o.id).name}${o.n > 1 ? ` ×${o.n}` : ''}<small><span class="${have < o.cost ? 'no' : ''}">獵人徽章 ${have}/${o.cost}</span></small><small>${item(o.id).desc ?? ''}</small></div><button data-act="badgebuy" data-v="${i}" ${have < o.cost ? 'disabled' : ''}>兌換</button></div>`).join('');
  return `<p class="note">每天 6:00 換新懸賞，已接下的會保留到打倒為止。接下後前往該地圖，靠近時小地圖會標出位置。一到三星的獎勵當場發放，四、五星會落下寶箱。已結案 ${s.bounty?.total ?? 0} 件。</p><div class="scroll">${rows}<h3>徽章兌換</h3>${shop}</div>`;
}
export function bountyAct(s: SaveData, act: string, v: string): { err?: string; msg: string } | null {
  if (act === 'wanted') { const err = takeBounty(s, Number(v)); return { err: err ?? undefined, msg: err ? '' : `接下懸賞：${bountyOf(s.bounty!.list[Number(v)]).name}` }; }
  if (act === 'badgebuy') { const err = buyBadge(s, Number(v)); return { err: err ?? undefined, msg: '兌換完成！' }; }
  return null;
}
