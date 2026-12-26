import { bondBonus, closeTo } from '../../shared/bond.ts';
import * as A from '../../shared/adventure.ts';
import type { BondId } from '../../shared/bond.ts';
import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { questHint, questName, questOf, questProg, questReady } from '../../shared/quests.ts';
import type { SaveData } from '../../shared/save.ts';
import { CAPES, meritLeft, meritLock, owns, WARES } from '../../shared/merit.ts';
import { daysLeft, hireCost, hired, PLACE, standings, TEAMS } from '../../shared/rivals.ts';
import { stock } from '../../shared/stock.ts';
import { urgentNow, URGENTS } from '../../shared/urgent.ts';
import { ZONES } from '../../shared/zones.ts';
import { cardText } from '../../shared/title.ts';

/** 冒險者公會的分頁；懸賞與交情沿用原本的面板 */
export type GuildTab = 'saga' | 'team' | 'shop' | 'board' | 'mine' | 'card' | 'want' | 'judge' | 'bond';
/** 在公會裡、可以直接聊天的人 */
export const TAB_HOST: Partial<Record<GuildTab, BondId>> = { board: 'giver', card: 'master', judge: 'judge' };
export const guildTabs = (s: SaveData, on: GuildTab, hearts: string): string => {
  const ready = s.adv.list.filter((x) => A.jobReady(s, x)).length + s.quests.list.filter((q) => questReady(s, q)).length, tab = (k: GuildTab, t: string) => `<button data-act="advtab" data-v="${k}" class="${on === k ? 'on' : ''}">${t}</button>`;
  return `<div class="tabs advtabs">${tab('board', '📋 告示板')}${tab('mine', `🗂️ 進行中 ${s.adv.list.length + s.quests.list.length}${ready ? ' ❗' : ''}`)}${tab('saga', `📖 劇情${A.SAGAS.some((_, i) => { const w = A.sagaLock(s, i); return !w || w === '先決定立場'; }) ? ' ❗' : ''}`)}${tab('team', '👥 隊伍')}${tab('shop', '🎖️ 商店')}${tab('card', `🪪 證件${A.examLock(s) === null ? ' ❗' : ''}`)}${tab('want', '☠️ 懸賞')}${tab('judge', '🔍 鑑定')}${tab('bond', `交情 ${hearts}`)}</div>`;
};
export const badge = (r: number) => `<b class="rk" style="--r:${A.RANK_COLOR[r]}">${A.RANKS[r]}</b>`;
const lots = (l: [ItemId, number][]) => l.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('・');
const goals = (s: SaveData, st: A.JobState | null, id: string) => { const j = A.jobOf(id), p = st ? A.progOf(s, st) : null; return j.goals.map((g, i) => `<small class="${p && p[i] >= g.n ? 'okk' : ''}">${p && p[i] >= g.n ? '✓' : '▫'} ${A.goalName(g)} ${p ? `${p[i]}/${g.n}` : `×${g.n}`}${A.goalHint(g) ? `<i class="hint">（${A.goalHint(g)}）</i>` : ''}</small>`).join(''); };
const paid = (s: SaveData, j: A.Job) => { const p = A.prizeOf(s.adv, j, bondBonus(s, 'guild')); return `<small>${j.exam ? '升級賀禮：' : `酬勞：🪙×${p.token}${p.fee ? `（原 ${p.gross}，公會抽成 ${p.fee}）` : ''}・`}經驗 ${p.xp}・🎖️${p.merit}${p.items.length ? `・${lots(p.items)}` : ''}</small>`; };

function board(s: SaveData): string {
  const a = s.adv, rows = a.board.map((id) => { const j = A.jobOf(id), why = A.jobLock(s, id); return `<div class="recipe jobrow ${why ? 'shut' : ''}">${badge(j.rank)}<div><b>${j.name}</b> <span class="kind">${A.KINDS[j.kind].icon} ${A.KINDS[j.kind].name}</span><small class="jsay">「${j.text}」</small>${goals(s, null, id)}${paid(s, j)}${why ? `<small class="no">🔒 ${why}</small>` : ''}</div><button data-act="jobtake" data-v="${id}" ${why ? 'disabled' : 'class="main"'}>接下</button></div>`; }).join('');
  const took = (a.taken ?? []).filter((x) => x.id).map((x) => `<div class="recipe jobrow shut">${badge(A.jobOf(x.id).rank)}<div><b><s>${A.jobOf(x.id).name}</s></b><small>${TEAMS[x.team].icon} 被「${TEAMS[x.team].name}」接走了</small></div></div>`).join('');
  const u = urgentNow(s), hot = u ? `<div class="job hot"><b>${URGENTS[u.k].icon} 緊急委託：${URGENTS[u.k].name}</b><small>${URGENTS[u.k].call}</small><small>地點 ${ZONES[u.z].name.replace(' 1F', '')}・剩 ${Math.max(0, Math.floor((u.until - s.time) / 60))} 小時・到現場守住 3 波就完成，酬勞加倍，失敗不扣信用</small></div>` : '';
  const why = A.swapLock(s), swap = closeTo(s, 'master') ? `<p class="note swaprow"><button data-act="advswap" ${why ? 'disabled' : ''}>🔄 請公會長換一批委託${why ? `（${why}）` : '（今天 1 次）'}</button></p>` : '';
  return `${hot}<p class="note">小葉：「歡迎光臨！${s.adv.list.some((x) => A.jobReady(s, x)) ? '有委託可以交件了，辛苦你啦～' : '今天想接哪一件呢？我幫你蓋章！'}」</p><p class="note">每天 6:00 換新的委託，<b>已接下的不會消失，也沒有期限</b>。其他隊伍中午與傍晚會各接走一件。進行中 ${A.busy(a)}/${A.limitOf(a)} 件。放棄要付違約金並扣信用，量力而為。</p>${swap}${a.credit < A.CREDIT.low ? '<p class="note bad">⚠ 信用過低，列入觀察名單：一次只能接 1 件，抽成加倍。完成委託可恢復。</p>' : ''}<div class="scroll">${rows + took || '<p>今天的委託都被接走了，明天 6:00 再來。</p>'}</div>`;
}
function mine(s: SaveData, here: boolean, ask: string): string {
  const rows = s.adv.list.map((st, i) => { const j = A.jobOf(st.id), ok = A.jobReady(s, st), cost = A.quitCost(j); return `<div class="recipe jobrow">${badge(j.rank)}<div><b>${j.name}</b> <span class="kind">${j.exam ? '🏅 升級考核' : j.saga ? `📖 ${A.SAGAS[j.saga[0]].name} ${j.saga[1] + 1}/3` : `${A.KINDS[j.kind].icon} ${A.KINDS[j.kind].name}`}</span>${goals(s, st, st.id)}${paid(s, j)}</div>${here ? `<span class="two"><button data-act="jobdone" data-v="${i}" class="${ok ? 'main' : ''}" ${ok ? '' : 'disabled'}>${ok ? '交件' : '進行中'}</button><button data-act="jobquit" data-v="${st.id}">${ask === st.id ? (j.exam || j.saga ? '確定放棄' : `付 🪙${cost} 放棄`) : '放棄'}</button></span>` : ok ? '<span class="okk">可交件</span>' : ''}</div>`; }).join('');
  const old = s.quests.list.map((q, i) => { const d = questOf(q), w = d.reward, ok = questReady(s, q); return `<div class="recipe"><div class="ic">📜</div><div>${questName(d)} ${questProg(s, q)}/${d.n}<small>${questHint(d)}</small><small>改版前接下的任務・獎勵：🪙×${w.token}・${lots([[w.id, w.n]])}・經驗 ${w.xp}</small></div>${here ? `<button class="${ok ? 'main' : ''}" data-act="qclaim" data-v="${i}" ${ok ? '' : 'disabled'}>${ok ? '領獎' : '進行中'}</button>` : ''}</div>`; }).join('');
  return `<p class="note">${here ? '達成後在這裡交件。要交付的物資以背包加避難所箱子合計，交件時扣除。' : '達成後回河谷村的冒險者公會交件。'}</p><div class="scroll">${rows}${old || ''}${rows || old ? '' : '<p>目前沒有進行中的委託。</p>'}</div>`;
}
/** 冒險者之證：等級、信用、紀錄與升級條件 */
export function cardHtml(s: SaveData, name: string, here: boolean, top = ''): string {
  const a = s.adv, r = a.rank, next = r < 6, why = A.examLock(s), miss = next ? A.gateMiss(s, r + 1) : [], total = a.done.reduce((x, y) => x + y, 0), need = next ? A.NEED[r] : 1, esc = name.replace(/[&<>"]/g, '');
  const perks = A.RANKS.map((k, i) => (i ? `<div class="recipe ${i > r ? 'locked' : ''}">${badge(i)}<div>${cardText(i)}<small>同時接 ${A.LIMIT[i]} 件・抽成 ${Math.round(A.FEE[i] * 100)}%${i === A.JUDGE.rank ? '・取得素材鑑定權' : ''}</small><small>賀禮：${lots(A.GIFTS[i])}</small></div>${i <= r ? '<span class="okk">✓</span>' : ''}</div>` : '')).join('');
  return `<div class="advcard" style="--r:${A.RANK_COLOR[r]}"><div class="seal">${A.RANKS[r]}</div><div class="who"><small>河谷村冒險者公會・冒險者之證</small><b>${esc || '冒險者'}</b><span>等級 ${s.player.level}・累計完成 ${total} 件・🎖️ 功勳 ${a.merit ?? 0}</span><div class="bar" style="--c:${a.credit < A.CREDIT.low ? '#d2463c' : '#5fae4a'}"><i style="width:${a.credit}%"></i><span>信用 ${a.credit}/100${a.credit >= A.CREDIT.trust ? '・可越級接高一級' : a.credit < A.CREDIT.low ? '・觀察名單' : ''}</span></div><p>${A.RANKS.map((k, i) => `<em style="--r:${A.RANK_COLOR[i]}">${k} ${a.done[i]}</em>`).join('')}</p></div></div>
    <div class="scroll advinfo">${top}${next ? `<div class="job"><b>升上 ${A.RANKS[r + 1]} 級</b><div class="bar" style="--c:var(--accent)"><i style="width:${Math.min(100, a.pts / need * 100)}%"></i><span>${A.RANKS[r]} 級以上委託 ${Math.min(a.pts, need)}/${need}</span></div><small>公會長的考核「${A.jobOf(`x${r}`).name.slice(3)}」：${A.jobOf(`x${r}`).goals.map((g) => `${A.goalName(g)} ×${g.n}`).join('、')}</small>${miss.length ? `<small>接 ${A.RANKS[r + 1]} 級委託還需要：<span class="no">${miss.join('、')}</span></small>` : ''}${here ? `<div class="row"><button class="main" data-act="jobexam" ${why ? 'disabled' : ''}>${why ?? '向公會長報名考核'}</button></div>` : `<small>${why ?? '可以向公會長報名考核了！'}</small>`}</div>` : '<div class="job"><b>最高等級</b><small>公會長：「能教你的都教了。剩下的，換你教別人。」</small></div>'}<h3>各等級資格（永久累加）</h3>${perks}</div>`;
}
function judge(s: SaveData): string {
  const a = s.adv, n = stock(s, 'curio'), coin = stock(s, 'token'), [rare, epic] = A.oddsOf(s), fee = A.judgeFee(s), shut = a.rank < A.JUDGE.rank, pc = (v: number) => `${Math.round(v * 100)}%`;
  return `<p class="note">鑑定師溫硯推了推眼鏡：「東西不會說謊，說謊的是賣東西的人。」</p><div class="job upbox"><div>${item('curio').icon} 未鑑定遺物 <b>${n}</b><small>${fee ? `鑑定費 🪙${fee}（持有 ${coin}）` : '溫硯不收你的錢'}・背包與避難所箱子合計</small>${shut ? `<small class="no">🔒 ${A.RANKS[A.JUDGE.rank]} 級冒險者才有鑑定權</small>` : `<small>尋常 ${pc(1 - rare - epic)}・珍稀 ${pc(rare)}・傳世 ${pc(epic)}（證件等級越高越好）</small>`}</div><button data-act="appraise" ${shut || !n || coin < fee ? 'disabled' : 'class="main"'}>鑑定</button></div><p class="note">來源：D 級以上的委託與升級賀禮。可能開出寶石、圖紙碎片、技能書、異界結晶、稀有金屬與基因優化液。</p>`;
}
function sagas(s: SaveData): string {
  const rows = A.SAGAS.map((g, i) => {
    const q = A.sagaAt(s.adv, i), why = A.sagaLock(s, i), end = q.step >= 3 ? g.sides[q.side!] : null, id = A.sagaNext(s.adv, i), dots = `<span class="dots">${[0, 1, 2].map((k) => `<i class="${k < q.step ? 'on' : ''}"></i>`).join('')}</span>`;
    const pick = why === '先決定立場' ? `<p class="ask">${g.ask}</p><div class="sides">${g.sides.map((x, k) => `<button data-act="sagaside" data-v="${i}:${k}" style="--c:${x.color}"><b>${x.name}</b><small>結局影響：${x.gain}</small></button>`).join('')}</div><small class="no">選了就不能改</small>` : '';
    const now = id && !end && why !== '先決定立場' ? `${q.side !== undefined ? `<p>${g.sides[q.side].say}</p>` : ''}<b>第 ${q.step + 1} 段：${A.jobOf(id).name}</b><small class="jsay">「${A.jobOf(id).text}」</small>${goals(s, s.adv.list.find((x) => x.id === id) ?? null, id)}${paid(s, A.jobOf(id))}<button data-act="sagatake" data-v="${i}" ${why ? 'disabled' : 'class="main"'}>${why ?? '接下這一段'}</button>` : '';
    return `<div class="job saga"><b>${g.icon} ${g.name} ${badge(g.rank)}${dots}</b><small>${g.who}</small>${q.step === 0 ? `<p>${g.intro}</p>` : ''}${end ? `<p>${end.end}</p><small class="okk">✓ ${end.name}・${end.gain}</small>` : pick || now}</div>`;
  }).join('');
  return `<p class="note">不公開的連鎖委託，每條三段。第三段之前要選邊站，結局會長期影響村莊。不佔同時接案數，放棄可以重來。</p><div class="scroll">${rows}</div>`;
}
function teams(s: SaveData): string {
  const a = s.adv, now = hired(s), cost = hireCost(s), coin = stock(s, 'token'), seats = standings(s);
  const table = seats.map((x, i) => `<div class="rseat ${x.me ? 'me' : ''}"><b>${i + 1}</b><span>${x.icon} ${x.name}</span><em>${x.pts} 分</em><small>🎖️${PLACE[i]}</small></div>`).join('');
  const rows = TEAMS.map((t, i) => { const on = now === t; return `<div class="recipe jobrow"><div class="ic">${t.icon}</div><div><b style="color:${t.color}">${t.name}・${t.lead}</b><small>${t.text}</small><small class="jsay">${t.lines[(Math.floor(s.time / 1440) + i) % 2]}</small></div>${on ? `<span class="okk">同行中<br><small>剩 ${Math.max(1, Math.ceil((a.hire!.until - s.time) / 60))} 小時</small></span>` : `<button data-act="teamhire" data-v="${i}" ${now || coin < cost ? 'disabled' : 'class="main"'}>雇用 🪙${cost}</button>`}</div>`; }).join('');
  return `<div class="scroll"><h3>本週排名<small>剩 ${daysLeft(s)} 天結算</small></h3><div class="rseats">${table}</div><small class="note">完成委託得到積分，等級越高越多。週末依名次發功勳${a.last ? `；上週第 ${a.last.place} 名，得到 🎖️${a.last.merit}` : '，至少完成一件才有'}。</small><h3>雇用同行<small>持有 🪙${coin}</small></h3><p class="note">對方會陪你出門戰鬥 24 小時（遊戲時間），彈藥自備，裝備與等級跟著你的證件成長。避難所、村莊、異世界與挑戰裡不會同行；倒下就提早結束。</p>${rows}</div>`;
}
function shop(s: SaveData): string {
  const a = s.adv, rows = WARES.map((w, i) => { const d = w.id ? item(w.id) : null, why = meritLock(s, i), mine = w.own && owns(s, w.own), cape = w.own?.startsWith('cape') ? Number(w.own.slice(4)) : -1, worn = cape >= 0 && s.look?.cape === cape;
    return `<div class="recipe ${a.rank < w.rank ? 'locked' : ''}"><div class="ic">${cape >= 0 ? `<i class="capeic" style="--a:${CAPES[cape][1]};--b:${CAPES[cape][2]}"></i>` : d?.icon ?? w.icon}</div><div><b>${d ? `${d.name} ×${w.n}` : w.name}</b>${w.text ? `<small>${w.text}</small>` : ''}${w.day ? `<small>今天還能換 ${meritLeft(s, i)} 次</small>` : ''}</div>${mine ? (cape >= 0 ? `<button data-act="capewear" data-v="${cape}" class="${worn ? '' : 'main'}">${worn ? '脫下' : '穿上'}</button>` : '<span class="okk">✓ 已擁有</span>') : `<button data-act="meritbuy" data-v="${i}" ${why ? 'disabled' : 'class="main"'}>${why === '功勳不足' || !why ? `🎖️ ${w.cost}` : why}</button>`}</div>`; }).join('');
  return `<div class="job upbox"><div>🎖️ 功勳 <b>${a.merit ?? 0}</b><small>完成委託、考核、連鎖劇情、緊急委託與每週排名都會得到</small></div></div><div class="scroll">${rows}</div>`;
}
export function guildPanel(s: SaveData, tab: GuildTab, name: string, ask: string): string { return tab === 'mine' ? mine(s, true, ask) : tab === 'card' ? cardHtml(s, name, true) : tab === 'judge' ? judge(s) : tab === 'saga' ? sagas(s) : tab === 'team' ? teams(s) : tab === 'shop' ? shop(s) : board(s); }
/** 在外面隨時查看的證件與進度 */
export const cardPage = (s: SaveData, name: string) => cardHtml(s, name, false, `<h3>進行中的委託</h3>${mine(s, false, '').replace('<div class="scroll">', '<div>')}`);
