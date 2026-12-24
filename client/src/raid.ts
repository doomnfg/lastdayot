import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { bossOf, claimRaid, RAID_RANKS, RAID_SEC, RAID_TIERS, RAID_TRIES, RAID_WIN, raidTier } from '../../shared/raid.ts';
import type { RaidStatus } from '../../shared/raid.ts';
import type { SaveData } from '../../shared/save.ts';
import { weekEnd } from '../../shared/weekly.ts';
import { modal } from './ui.ts';

const list = (l: [ItemId, number][]) => `<span>${l.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('・')}</span>`;
const num = (n: number) => n.toLocaleString();
/** 傷害排行；暱稱由其他玩家輸入，一律以純文字放入 */
function table(st: RaidStatus): HTMLElement {
  const t = document.createElement('table'); t.className = 'ranks';
  t.innerHTML = '<tr><th>名次</th><th>玩家</th><th>累積傷害</th></tr>';
  const add = (rank: number, name: string, dmg: number) => { const r = t.insertRow(); if (rank === st.me.rank) r.className = 'me'; for (const x of [`${rank}`, name, num(dmg)]) r.insertCell().textContent = x; };
  st.rows.forEach((r, i) => add(i + 1, r.name, r.dmg));
  if (st.me.rank > st.rows.length) add(st.me.rank, '你', st.me.dmg);
  if (!st.rows.length) { const c = t.insertRow().insertCell(); c.colSpan = 3; c.textContent = '本週還沒有人出手，搶下第一擊吧。'; }
  return t;
}
/** 首領生命條 */
export const raidBar = (hp: number, total: number) => { const left = Math.max(0, hp - total); return `<div class="raidhp"><i style="width:${left / hp * 100}%"></i><span>${left ? `剩餘 ${num(left)} / ${num(hp)}` : '已擊敗！'}</span></div>`; };

export function raidPanel(s: SaveData, st: RaidStatus, lock: string | null, act: { start: () => void; claim: () => void; close: () => void }, note = '') {
  const b = bossOf(st.week), got = raidTier(s, st.week), can = claimRaid(s, st, false), over = st.me.left < 1 ? '今天的次數已用完，明天 00:00 恢復' : lock;
  const m = modal(`<div class="card wide weekly raid"><h2>${b.icon} 世界首領・${b.name}</h2>${raidBar(st.hp, st.total)}
    <p>生命由所有玩家共同扣除，${new Date(weekEnd(st.week)).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} 換下一隻。每場 ${RAID_SEC / 60} 分鐘，每天 ${RAID_TRIES} 場，今天還有 ${st.me.left} 場。用你現在的等級、技能與裝備出戰，不會消耗物資，倒下也不會掉落物品。首領的傷害隨你的等級提高，每過一分鐘會狂暴並呼喚同伴。</p>
    <p class="tip">💡 ${b.tip}</p>
    ${can.why.length ? `<div class="rule"><b>可以領獎</b>${can.why.join('、')}<br>${list(can.items)}<button class="main" id="rdget">領取</button></div>` : ''}<p class="ok">${note}</p>
    <div class="cols"><div><h3>本週傷害</h3><div class="board"></div></div><div><h3>累積傷害獎勵（你：${num(st.me.dmg)}）</h3>${RAID_TIERS.map((t, i) => `<p class="tier ${i < got ? 'got' : ''}"><b>${i < got ? '✓' : ''} ${num(t.dmg)}</b>${list(t.items)}</p>`).join('')}
    <p class="tier"><b>擊敗首領</b>所有參與者：${list(RAID_WIN)}</p></div></div>
    <details><summary>名次獎勵（下週領取）</summary>${RAID_RANKS.map((r) => `<p class="tier"><b>${r.name}</b>${list(r.items)}</p>`).join('')}</details>
    <p class="err">${over ?? ''}</p><div class="row"><button class="main" id="rdgo" ${over ? 'disabled' : ''}>${st.total >= st.hp ? '繼續挑戰（累積傷害排名）' : '開始挑戰'}</button><button id="rdno">關閉</button></div></div>`);
  m.querySelector('.board')!.append(table(st));
  m.querySelector<HTMLElement>('#rdgo')!.onclick = act.start; m.querySelector<HTMLElement>('#rdno')!.onclick = act.close;
  const c = m.querySelector<HTMLElement>('#rdget'); if (c) c.onclick = act.claim;
}
export function raidResult(dmg: number, st: RaidStatus | null, err: string, retry: () => void, back: () => void) {
  const m = modal(`<div class="card wide weekly raid"><h2>挑戰結束</h2><p class="total">造成 ${num(dmg)} 傷害</p>${st ? `${raidBar(st.hp, st.total)}<p>本週累積 ${num(st.me.dmg)}，目前第 ${st.me.rank} 名；今天還有 ${st.me.left} 場。</p>` : ''}<div class="board"></div><p class="err" role="alert"></p><div class="row">${err ? '<button class="main" id="rdre">重新送出傷害</button>' : ''}<button id="rdok" class="${err ? '' : 'main'}">${err ? '放棄並返回' : '返回'}</button></div></div>`);
  if (st) m.querySelector('.board')!.append(table(st));
  m.querySelector('.err')!.textContent = err;
  const re = m.querySelector<HTMLElement>('#rdre'); if (re) re.onclick = retry;
  m.querySelector<HTMLElement>('#rdok')!.onclick = back;
}
