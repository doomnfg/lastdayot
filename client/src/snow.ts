import { item } from '../../shared/items.ts';
import { count } from '../../shared/inventory.ts';
import type { SaveData } from '../../shared/save.ts';
import * as N from '../../shared/snow.ts';

const hours = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} 小時${m % 60 >= 1 ? ` ${Math.floor(m % 60)} 分` : ''}` : `${Math.ceil(m)} 分`);
const list = (l: [string, number][]) => l.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('、');
/** 雪嶺營地的面板：供暖、捐獻與營地等級 */
export function snowPanel(s: SaveData): string {
  const w = N.snowOf(s), left = N.heatLeft(s), fed = N.dutyFed(s), lv = N.campLv(s), up = N.CAMP[lv + 1], aid = N.aidLock(s);
  const fuel = Object.entries(N.FUEL).map(([id, m]) => { const n = count(s.inv, id); return `<div class="recipe ${n ? '' : 'locked'}"><div class="ic">${item(id).icon}</div><div>${item(id).name}<small>每個燒 ${m} 分鐘・身上 ${n}</small></div><span class="two"><button data-act="fuel" data-v="${id}:10" ${n ? '' : 'disabled'}>放 10</button><button data-act="fuel" data-v="${id}:999" ${n ? '' : 'disabled'}>全放</button></span></div>`; }).join('');
  const gifts = N.GIFTS.map(([id, p]) => { const n = count(s.inv, id); return `<div class="recipe ${n ? '' : 'locked'}"><div class="ic">${item(id).icon}</div><div>${item(id).name}<small>每個 ${p} 分・身上 ${n}</small></div><span class="two"><button data-act="gift" data-v="${id}:10" ${n ? '' : 'disabled'}>捐 10</button><button data-act="gift" data-v="${id}:999" ${n ? '' : 'disabled'}>全捐</button></span></div>`; }).join('');
  return `<h2>雪嶺營地 ${lv} 級・${N.CAMP[lv].name}</h2><p class="note">「火一滅，外面那些東西就會走進來。」隊長林嵐說。</p>
    <div class="job"><b class="${left ? '' : 'no'}">${left ? `🔥 暖爐還能燒 ${hours(left)}` : '🧊 暖爐熄了'}</b><div class="bar" style="--c:#ff8a3a"><i style="width:${left / N.HEAT_MAX * 100}%"></i></div><small>燒著時，${N.HEAT_R} 公尺內會回暖。最多存 3 天份。</small></div>
    <div class="job upbox"><div>今天的供暖任務<small class="${fed >= N.DUTY.min ? '' : 'no'}">添加 ${hours(Math.min(fed, N.DUTY.min))} / ${hours(N.DUTY.min)}</small><small>獎勵：${list([['token', N.DUTY.token], ['frost_core', N.DUTY.frost]])}、積分 +${N.DUTY.pts}</small></div><button class="main" data-act="duty" ${!N.dutyPaid(s) && fed >= N.DUTY.min ? '' : 'disabled'}>${N.dutyPaid(s) ? '已領取' : '領取'}</button></div>
    <div class="job upbox"><div>營地補給<small>${list(N.AID.map(([id, n]) => [id, n * (lv >= 4 ? 2 : 1)]))}</small></div><button data-act="aid" ${aid ? 'disabled' : ''}>${aid ?? '領取'}</button></div>
    <div class="scroll"><h3>添加燃料</h3>${fuel}<h3>捐獻物資（只算帶在身上的）</h3>
    <div class="job">捐獻積分 <b>${w.pts}${up ? ` / ${up.need}` : ''}</b><div class="bar" style="--c:var(--accent)"><i style="width:${up ? (w.pts - N.CAMP[lv].need) / (up.need - N.CAMP[lv].need) * 100 : 100}%"></i></div></div>${gifts}
    <h3>營地等級</h3>${N.CAMP.slice(1).map((c, i) => `<div class="recipe ${lv > i ? '' : 'locked'}"><div class="ic">${lv > i ? '⛺' : '🔒'}</div><div>${i + 1} 級・${c.name}<small>${c.perk}</small><small>${c.need} 分・${list(c.items)}</small></div>${lv > i ? `<button data-act="campgift" ${w.got === i ? '' : 'disabled'}>${w.got > i ? '已領取' : '領取'}</button>` : ''}</div>`).join('')}</div>`;
}
/** 處理營地的按鈕；不是營地的動作回傳 null */
export function snowAct(s: SaveData, act: string, v: string): { err?: string; msg: string } | null {
  const [id, n] = v.split(':'), done = (r: string | null, msg: string) => ({ err: r ?? undefined, msg });
  if (act === 'fuel') { const r = N.addFuel(s, id, Number(n)); return typeof r === 'string' ? done(r, '') : done(null, `添了 ${r} 個${item(id).name}`); }
  if (act === 'gift') { const lv = N.campLv(s), r = N.donate(s, id, Number(n)); return typeof r === 'string' ? done(r, '') : done(null, N.campLv(s) > lv ? `營地升到 ${N.campLv(s)} 級：${N.CAMP[N.campLv(s)].name}！` : `捐獻積分 +${r}`); }
  if (act === 'duty') return done(N.claimDuty(s), '供暖任務完成！');
  if (act === 'aid') return done(N.claimAid(s), '領到營地補給');
  if (act === 'campgift') return done(N.claimCamp(s), '領到營地升級獎勵');
  return null;
}
