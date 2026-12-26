import * as A from '../../shared/adventure.ts';
import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { questHint, questName, questOf, questProg, questReady } from '../../shared/quests.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { cardText } from '../../shared/title.ts';

/** 冒險者公會的分頁；懸賞與交情沿用原本的面板 */
export type GuildTab = 'board' | 'mine' | 'card' | 'want' | 'judge' | 'bond';
export const guildTabs = (s: SaveData, on: GuildTab, hearts: string): string => {
  const ready = s.adv.list.filter((x) => A.jobReady(s, x)).length + s.quests.list.filter((q) => questReady(s, q)).length, tab = (k: GuildTab, t: string) => `<button data-act="advtab" data-v="${k}" class="${on === k ? 'on' : ''}">${t}</button>`;
  return `<div class="tabs advtabs">${tab('board', '📋 告示板')}${tab('mine', `🗂️ 進行中 ${s.adv.list.length + s.quests.list.length}${ready ? ' ❗' : ''}`)}${tab('card', `🪪 證件${A.examLock(s) === null ? ' ❗' : ''}`)}${tab('want', '☠️ 懸賞')}${tab('judge', '🔍 鑑定')}${tab('bond', `交情 ${hearts}`)}</div>`;
};
export const badge = (r: number) => `<b class="rk" style="--r:${A.RANK_COLOR[r]}">${A.RANKS[r]}</b>`;
const lots = (l: [ItemId, number][]) => l.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('・');
const goals = (s: SaveData, st: A.JobState | null, id: string) => { const j = A.jobOf(id), p = st ? A.progOf(s, st) : null; return j.goals.map((g, i) => `<small class="${p && p[i] >= g.n ? 'okk' : ''}">${p && p[i] >= g.n ? '✓' : '▫'} ${A.goalName(g)} ${p ? `${p[i]}/${g.n}` : `×${g.n}`}${A.goalHint(g) ? `<i class="hint">（${A.goalHint(g)}）</i>` : ''}</small>`).join(''); };
const paid = (s: SaveData, j: A.Job) => { const p = A.prizeOf(s.adv, j); return `<small>${j.exam ? '升級賀禮：' : `酬勞：🪙×${p.token}${p.fee ? `（原 ${p.gross}，公會抽成 ${p.fee}）` : ''}・`}經驗 ${p.xp}${p.items.length ? `・${lots(p.items)}` : ''}</small>`; };

function board(s: SaveData): string {
  const a = s.adv, rows = a.board.map((id) => { const j = A.jobOf(id), why = A.jobLock(s, id); return `<div class="recipe jobrow ${why ? 'shut' : ''}">${badge(j.rank)}<div><b>${j.name}</b> <span class="kind">${A.KINDS[j.kind].icon} ${A.KINDS[j.kind].name}</span><small class="jsay">「${j.text}」</small>${goals(s, null, id)}${paid(s, j)}${why ? `<small class="no">🔒 ${why}</small>` : ''}</div><button data-act="jobtake" data-v="${id}" ${why ? 'disabled' : 'class="main"'}>接下</button></div>`; }).join('');
  return `<p class="note">每天 6:00 換新的委託，<b>已接下的不會消失，也沒有期限</b>。進行中 ${a.list.filter((x) => !A.jobOf(x.id).exam).length}/${A.limitOf(a)} 件。放棄要付違約金並扣信用，量力而為。</p>${a.credit < A.CREDIT.low ? '<p class="note bad">⚠ 信用過低，列入觀察名單：一次只能接 1 件，抽成加倍。完成委託可恢復。</p>' : ''}<div class="scroll">${rows || '<p>今天的委託都被接走了，明天 6:00 再來。</p>'}</div>`;
}
function mine(s: SaveData, here: boolean, ask: string): string {
  const rows = s.adv.list.map((st, i) => { const j = A.jobOf(st.id), ok = A.jobReady(s, st), cost = A.quitCost(j); return `<div class="recipe jobrow">${badge(j.rank)}<div><b>${j.name}</b> <span class="kind">${j.exam ? '🏅 升級考核' : `${A.KINDS[j.kind].icon} ${A.KINDS[j.kind].name}`}</span>${goals(s, st, st.id)}${paid(s, j)}</div>${here ? `<span class="two"><button data-act="jobdone" data-v="${i}" class="${ok ? 'main' : ''}" ${ok ? '' : 'disabled'}>${ok ? '交件' : '進行中'}</button><button data-act="jobquit" data-v="${st.id}">${ask === st.id ? (j.exam ? '確定放棄' : `付 🪙${cost} 放棄`) : '放棄'}</button></span>` : ok ? '<span class="okk">可交件</span>' : ''}</div>`; }).join('');
  const old = s.quests.list.map((q, i) => { const d = questOf(q), w = d.reward, ok = questReady(s, q); return `<div class="recipe"><div class="ic">📜</div><div>${questName(d)} ${questProg(s, q)}/${d.n}<small>${questHint(d)}</small><small>改版前接下的任務・獎勵：🪙×${w.token}・${lots([[w.id, w.n]])}・經驗 ${w.xp}</small></div>${here ? `<button class="${ok ? 'main' : ''}" data-act="qclaim" data-v="${i}" ${ok ? '' : 'disabled'}>${ok ? '領獎' : '進行中'}</button>` : ''}</div>`; }).join('');
  return `<p class="note">${here ? '達成後在這裡交件。要交付的物資以背包加避難所箱子合計，交件時扣除。' : '達成後回河谷村的冒險者公會交件。'}</p><div class="scroll">${rows}${old || ''}${rows || old ? '' : '<p>目前沒有進行中的委託。</p>'}</div>`;
}
/** 冒險者之證：等級、信用、紀錄與升級條件 */
export function cardHtml(s: SaveData, name: string, here: boolean, top = ''): string {
  const a = s.adv, r = a.rank, next = r < 6, why = A.examLock(s), miss = next ? A.gateMiss(s, r + 1) : [], total = a.done.reduce((x, y) => x + y, 0), need = next ? A.NEED[r] : 1, esc = name.replace(/[&<>"]/g, '');
  const perks = A.RANKS.map((k, i) => (i ? `<div class="recipe ${i > r ? 'locked' : ''}">${badge(i)}<div>${cardText(i)}<small>同時接 ${A.LIMIT[i]} 件・抽成 ${Math.round(A.FEE[i] * 100)}%${i === A.JUDGE.rank ? '・取得素材鑑定權' : ''}</small><small>賀禮：${lots(A.GIFTS[i])}</small></div>${i <= r ? '<span class="okk">✓</span>' : ''}</div>` : '')).join('');
  return `<div class="advcard" style="--r:${A.RANK_COLOR[r]}"><div class="seal">${A.RANKS[r]}</div><div class="who"><small>河谷村冒險者公會・冒險者之證</small><b>${esc || '冒險者'}</b><span>等級 ${s.player.level}・累計完成 ${total} 件</span><div class="bar" style="--c:${a.credit < A.CREDIT.low ? '#d2463c' : '#5fae4a'}"><i style="width:${a.credit}%"></i><span>信用 ${a.credit}/100${a.credit >= A.CREDIT.trust ? '・可越級接高一級' : a.credit < A.CREDIT.low ? '・觀察名單' : ''}</span></div><p>${A.RANKS.map((k, i) => `<em style="--r:${A.RANK_COLOR[i]}">${k} ${a.done[i]}</em>`).join('')}</p></div></div>
    <div class="scroll advinfo">${top}${next ? `<div class="job"><b>升上 ${A.RANKS[r + 1]} 級</b><div class="bar" style="--c:var(--accent)"><i style="width:${Math.min(100, a.pts / need * 100)}%"></i><span>${A.RANKS[r]} 級以上委託 ${Math.min(a.pts, need)}/${need}</span></div><small>公會長的考核「${A.jobOf(`x${r}`).name.slice(3)}」：${A.jobOf(`x${r}`).goals.map((g) => `${A.goalName(g)} ×${g.n}`).join('、')}</small>${miss.length ? `<small>接 ${A.RANKS[r + 1]} 級委託還需要：<span class="no">${miss.join('、')}</span></small>` : ''}${here ? `<div class="row"><button class="main" data-act="jobexam" ${why ? 'disabled' : ''}>${why ?? '向公會長報名考核'}</button></div>` : `<small>${why ?? '可以向公會長報名考核了！'}</small>`}</div>` : '<div class="job"><b>最高等級</b><small>公會長：「能教你的都教了。剩下的，換你教別人。」</small></div>'}<h3>各等級資格（永久累加）</h3>${perks}</div>`;
}
function judge(s: SaveData): string {
  const a = s.adv, n = stock(s, 'curio'), coin = stock(s, 'token'), [rare, epic] = A.ODDS[a.rank], shut = a.rank < A.JUDGE.rank, pc = (v: number) => `${Math.round(v * 100)}%`;
  return `<p class="note">「東西不會說謊，說謊的是賣東西的人。」鑑定師溫硯推了推眼鏡。</p><div class="job upbox"><div>${item('curio').icon} 未鑑定遺物 <b>${n}</b><small>鑑定費 🪙${A.JUDGE.fee}（持有 ${coin}）・背包與避難所箱子合計</small>${shut ? `<small class="no">🔒 ${A.RANKS[A.JUDGE.rank]} 級冒險者才有鑑定權</small>` : `<small>尋常 ${pc(1 - rare - epic)}・珍稀 ${pc(rare)}・傳世 ${pc(epic)}（證件等級越高越好）</small>`}</div><button data-act="appraise" ${shut || !n || coin < A.JUDGE.fee ? 'disabled' : 'class="main"'}>鑑定</button></div><p class="note">來源：D 級以上的委託與升級賀禮。可能開出寶石、圖紙碎片、技能書、異界結晶、稀有金屬與基因優化液。</p>`;
}
export function guildPanel(s: SaveData, tab: GuildTab, name: string, ask: string): string { return tab === 'mine' ? mine(s, true, ask) : tab === 'card' ? cardHtml(s, name, true) : tab === 'judge' ? judge(s) : board(s); }
/** 在外面隨時查看的證件與進度 */
export const cardPage = (s: SaveData, name: string) => cardHtml(s, name, false, `<h3>進行中的委託</h3>${mine(s, false, '').replace('<div class="scroll">', '<div>')}`);
