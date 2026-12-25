import { GUILD, GUILD_LV, newWork, workNow, WORKS, workPrize } from '../../shared/guild.ts';
import type { GuildAct, GuildOp, GuildPage, GuildView } from '../../shared/guild.ts';
import { count1 } from '../../shared/codex.ts';
import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { goodsOf, sellable, takePlain } from '../../shared/market.ts';
import { cleanName } from '../../shared/name.ts';
import { pay, stock } from '../../shared/stock.ts';
import { weekEnd, weekOf } from '../../shared/weekly.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { ApiError, guilds, newRun } from './net.ts';
import { modal } from './ui.ts';

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
const el = (tag: string, cls: string, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const loot = (l: [ItemId, number][]) => l.map(([id, n]) => `${item(id).name} ×${n}`).join('、');

/** 送出一項操作。物品已先從存檔扣下並記在 s.gops；Server 明確拒絕時退回，連不上時保留到下次重送 */
async function settle(g: Game, player: number, d: GuildOp, save: () => void): Promise<string | null> {
  const done = () => { g.s.gops = g.s.gops!.filter((x) => x.run !== d.run); if (!g.s.gops.length) delete g.s.gops; };
  try {
    const r = await guilds.act(player, d);
    done(); if (d.op === 'claim') { count1(g.s, 'guild'); g.checkCodex(); }
    for (const [id, n] of r.gain) g.give(id, n);
    save(); return null;
  } catch (e) {
    if (!(e instanceof ApiError) || ![400, 404, 409].includes(e.status)) return `${why(e)}。操作已記下，重新開啟公會會自動完成。`;
    done();
    if (d.op === 'create') g.give('token', GUILD.cost); else if (d.op === 'put') g.give(d.item, d.n);
    save(); return why(e);
  }
}
/** 更新存檔裡的公會名稱與等級；剛加入時從現在開始計算任務進度 */
function mark(g: Game, v: GuildView | null) {
  if (!v) { delete g.s.guild; return; }
  g.s.guild = { id: v.id, name: v.name, lv: v.lv, sent: g.s.guild?.id === v.id ? g.s.guild.sent : workNow(g.s) };
}
/** 補送未完成的操作，並回報任務進度；進入遊戲與開啟公會時呼叫 */
export async function syncGuild(g: Game, player: number, save: () => void): Promise<string | null> {
  if (g.s.guild) for (const w of newWork(g.s, weekOf(Date.now()))) (g.s.gops ??= []).push({ op: 'work', run: newRun(), ...w });
  if (!g.s.gops?.length) return null;
  if (g.s.gops.length > 20) g.s.gops.splice(20);
  save();
  for (const d of [...g.s.gops]) { const err = await settle(g, player, d, save); if (err && g.s.gops?.includes(d)) return err; }
  return null;
}
type Tab = 'home' | 'store' | 'work' | 'people';
/** 公會頁面；公會名稱、公告與成員暱稱都由玩家輸入，一律以純文字放入 */
export async function guildModal(g: Game, player: number, save: () => void, close: () => void) {
  let tab: Tab = 'home', page: GuildPage | null = null, busy = false, sure = '', pick: { id: ItemId; way: 'put' | 'take' } | null = null;
  const m = modal('<div class="card wide market guild"><h2>🏰 公會<small class="purse"></small></h2><div class="tabs"></div><div class="mbody"></div><p class="err" role="alert"></p><div class="row"><button class="gre">重新整理</button><button class="gno">關閉</button></div></div>');
  const box = m.querySelector<HTMLElement>('.mbody')!, out = m.querySelector<HTMLElement>('.err')!, tabs = m.querySelector<HTMLElement>('.tabs')!, live = () => box.isConnected;
  const say = (t: string, good = false) => { out.textContent = t; out.classList.toggle('good', good); };
  const btn = (text: string, go: () => void, off = false, cls = '') => { const b = el('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.disabled = off || busy; b.onclick = go; return b; };
  const read = async () => { page = await guilds.read(player); mark(g, page.mine); save(); };
  const send = async (d: GuildOp | GuildAct, ok: string) => {
    if (busy) return;
    if ('run' in d && g.s.gops?.length) { say('上一個操作還沒完成，請先按「重新整理」'); return; }
    busy = true; sure = ''; if ('run' in d) { (g.s.gops ??= []).push(d); save(); }
    draw(); say('處理中…');
    let err: string | null = null;
    if ('run' in d) err = await settle(g, player, d, save); else try { await guilds.act(player, d); } catch (e) { err = why(e); }
    try { await read(); } catch { /* 保留舊畫面，下次重新整理 */ }
    busy = false; if (err) sfx.error(); else sfx.craft();
    g.ui.dirty(); if (live()) { draw(); say(err ?? ok, !err); }
  };
  /** 需要再按一次才執行 */
  const twice = (key: string, text: string, ask: string, go: () => void) => btn(sure === key ? ask : text, () => { if (sure === key) go(); else { sure = key; draw(); } }, false, 'danger');
  const none = () => {
    const f = el('div', 'sellform'), name = document.createElement('input'), have = stock(g.s, 'token'), list = el('div', 'lots');
    name.placeholder = '公會名稱（最多 16 字）'; name.maxLength = 16; name.setAttribute('aria-label', '公會名稱');
    f.append(el('b', '', '創立公會'), name, btn(`創立（代幣 ${GUILD.cost}）`, () => {
      const n = cleanName(name.value); if (!n) { say('公會名稱需為 1 到 16 個字'); return; }
      if (!pay(g.s, { token: GUILD.cost })) { say('代幣不足'); return; }
      void send({ op: 'create', run: newRun(), name: n }, `「${n}」成立了！`);
    }, have < GUILD.cost));
    list.append(...page!.list.map((x) => { const row = el('div', 'lot'), info = el('div', 'info'); info.append(el('b', '', x.name), el('small', '', `等級 ${x.lv}・成員 ${x.members}/${GUILD.members}${x.notice ? `・${x.notice}` : ''}`)); row.append(info, btn(x.members >= GUILD.members ? '已滿' : '加入', () => void send({ op: 'join', id: x.id }, `加入「${x.name}」了！`), x.members >= GUILD.members)); return row; }));
    if (!page!.list.length) list.textContent = '還沒有任何公會，成為第一個創立的人吧。';
    box.append(el('p', 'note', `公會成員共用倉庫、一起累積等級與完成每週任務，不必同時在線。公會每一級讓所有成員獲得的經驗 +${GUILD.xp * 100}%。`), f, el('h3', '', '現有公會'), list);
  };
  const home = (v: GuildView) => {
    const next = GUILD_LV[v.lv], bar = el('div', 'bar'), i = document.createElement('i'); bar.style.setProperty('--c', '#b98a3a'); i.style.width = `${next ? (v.xp - GUILD_LV[v.lv - 1]) / (next - GUILD_LV[v.lv - 1]) * 100 : 100}%`; bar.append(i, el('span', '', next ? `公會經驗 ${v.xp} / ${next}` : `公會經驗 ${v.xp}（最高等級）`));
    const job = el('div', 'job'); job.append(el('b', '', `${v.name}・等級 ${v.lv}`), bar, el('p', 'note', `經驗加成 +${Math.round(v.lv * GUILD.xp * 100)}%・倉庫容量 ${v.room}・成員 ${v.members.length}/${GUILD.members}`));
    box.append(job, el('p', 'gnotice', v.notice || (v.lead ? '還沒有公告。' : '會長還沒有留下公告。')));
    if (v.lead) { const f = el('div', 'sellform'), t = document.createElement('input'); t.value = v.notice; t.maxLength = GUILD.notice; t.placeholder = `公告（最多 ${GUILD.notice} 字）`; t.setAttribute('aria-label', '公告'); f.append(t, btn('更新公告', () => void send({ op: 'notice', text: t.value }, '公告更新了'))); box.append(f); }
    box.append(el('h3', '', '最近動態'));
    const said: Record<string, (n: number, x: string) => string> = { put: (n, x) => `放入 ${x} ×${n}`, take: (n, x) => `取出 ${x} ×${-n}`, work: (n, x) => `「${x}」推進 ${n}`, claim: (_, x) => `領取「${x}」獎勵` };
    const log = el('div', 'glog'); for (const l of v.log) { const nm = l.item in WORKS ? WORKS[l.item as keyof typeof WORKS].name : item(l.item).name; log.append(el('p', '', `${new Date(l.at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}　${l.name} ${said[l.op]?.(l.n, nm) ?? ''}`)); }
    if (!v.log.length) log.textContent = '還沒有動態。'; box.append(log);
  };
  const store = (v: GuildView) => {
    box.append(el('p', 'note', `容量 ${v.used} / ${v.room}・今天還能取出 ${v.takes} 次。放入物資可增加公會經驗（每人每天最多 ${GUILD.giveXp}）；磨損、強化或上鎖的物品不能放入。`));
    const cell = (id: ItemId, n: number, way: 'put' | 'take') => { const b = btn('', () => { pick = { id, way }; draw(); }, false, pick?.id === id && pick.way === way ? 'on' : ''), ic = el('i', 'ic'); ic.innerHTML = item(id).icon; b.append(ic, el('span', '', item(id).name), el('small', '', `×${n}`)); return b; };
    if (pick) {
      const { id, way } = pick, have = way === 'put' ? Math.min(sellable(g.s, id), v.room - v.used) : v.items.find(([x]) => x === id)?.[1] ?? 0, most = Math.min(have, GUILD.max);
      if (most < 1) pick = null; else {
        const f = el('div', 'sellform'), n = document.createElement('input'); n.type = 'number'; n.min = '1'; n.max = String(most); n.value = String(Math.min(most, item(id).stack)); n.inputMode = 'numeric'; n.setAttribute('aria-label', '數量');
        f.append(el('b', '', `${way === 'put' ? '放入' : '取出'}${item(id).name}（最多 ${most}）`), n, btn(way === 'put' ? '放入倉庫' : '取出', () => {
          const k = Number(n.value); if (!Number.isInteger(k) || k < 1 || k > most) { say(`數量需在 1 到 ${most} 之間`); return; }
          if (way === 'put' && !takePlain(g.s, id, k)) { say('物品數量不足'); return; }
          g.ui.dirty(); void send({ op: way, run: newRun(), item: id, n: k }, way === 'put' ? '已放進公會倉庫' : '已取出，放不下的會掉在腳邊');
        }, way === 'take' && !v.takes)); box.append(f);
      }
    }
    const a = el('div', 'goods'), b = el('div', 'goods'), mine = goodsOf(g.s);
    a.append(...v.items.map(([id, n]) => cell(id, n, 'take'))); if (!v.items.length) a.textContent = '倉庫是空的。';
    b.append(...mine.map(([id, n]) => cell(id, n, 'put'))); if (!mine.length) b.textContent = '身上沒有可以放入的物品；在避難所時會連同箱櫃一起列出。';
    box.append(el('h3', '', '公會倉庫'), a, el('h3', '', '你的物品'), b);
  };
  const work = (v: GuildView) => {
    const left = Math.max(0, weekEnd(weekOf(Date.now())) - Date.now()); box.append(el('p', 'note', `所有成員一起累積，剩 ${Math.floor(left / 864e5)} 天 ${Math.floor(left / 36e5) % 24} 小時換新。進度在進入遊戲與開啟公會時回報；本週有出力或捐獻的成員都能各領一份獎勵。`));
    for (const w of v.works) {
      const d = WORKS[w.k], job = el('div', 'job'), bar = el('div', 'bar'), i = document.createElement('i'), ok = w.n >= w.need; bar.style.setProperty('--c', ok ? '#5f9a5a' : '#b98a3a'); i.style.width = `${Math.min(100, w.n / w.need * 100)}%`; bar.append(i, el('span', '', `${Math.min(w.n, w.need)} / ${w.need} ${d.unit}`));
      job.append(el('b', '', `${d.icon} ${d.name}`), bar, el('p', 'note', `獎勵：${loot(workPrize(w.k, v.lv))}`), btn(w.got ? '已領取' : ok ? '領取獎勵' : '進行中', () => void send({ op: 'claim', run: newRun(), k: w.k }, '獎勵已放進背包'), w.got || !ok || !v.worked, ok && !w.got ? 'main' : '')); box.append(job);
    }
  };
  const people = (v: GuildView) => {
    const list = el('div', 'lots');
    list.append(...v.members.map((x) => { const row = el('div', x.me ? 'lot sold' : 'lot'), info = el('div', 'info'); info.append(el('b', '', `${x.lead ? '👑 ' : ''}${x.name}`), el('small', '', `本週貢獻 ${x.week}・累計 ${x.total}`)); row.append(info); if (v.lead && !x.me) row.append(twice(`k${x.id}`, '移除', '確定移除？', () => void send({ op: 'kick', id: x.id }, '已移出公會'))); return row; }));
    const last = v.members.length === 1; box.append(list, el('p', 'note', last ? '你是最後一位成員，退出後公會會解散，倉庫裡的物品也會消失。' : v.lead ? '會長退出後，由最早加入的成員接任。' : '退出後仍可再加入，貢獻紀錄會保留。'), twice('leave', '退出公會', last && v.used ? '確定解散並丟棄倉庫物品？' : '確定退出？', () => void send({ op: 'leave' }, '已退出公會')));
  };
  const draw = () => {
    const v = page?.mine; tabs.replaceChildren(...(v ? ([['home', '總覽'], ['store', '倉庫'], ['work', '每週任務'], ['people', '成員']] as [Tab, string][]).map(([k, n]) => btn(k === 'work' && v.works.some((w) => w.n >= w.need && !w.got) && v.worked ? `${n} ●` : n, () => { tab = k; sure = ''; pick = null; say(''); draw(); }, false, tab === k ? 'on' : '')) : []));
    m.querySelector('.purse')!.textContent = `🪙 ${stock(g.s, 'token')}`; box.replaceChildren();
    if (!page) box.textContent = '讀取中…'; else if (!v) none(); else ({ home, store, work, people })[tab](v);
  };
  const load = async () => {
    if (busy) return; busy = true; let note = '';
    try { note = await syncGuild(g, player, save) ?? ''; await read(); } catch (e) { note = `無法讀取公會：${why(e)}`; }
    busy = false; if (live()) { draw(); if (!page) box.textContent = ''; say(note); }
  };
  m.querySelector<HTMLElement>('.gre')!.onclick = () => { say(''); void load(); }; m.querySelector<HTMLElement>('.gno')!.onclick = () => { if (!busy) close(); };
  draw(); await load();
}
