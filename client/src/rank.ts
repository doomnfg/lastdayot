import { BOARD_IDS, BOARDS } from '../../shared/rank.ts';
import type { BoardId, RankLine, Ranks } from '../../shared/rank.ts';
import { bossOf } from '../../shared/raid.ts';
import { weekOf } from '../../shared/weekly.ts';
import { ranks } from './net.ts';
import { clockText } from './weekly.ts';

type Tab = BoardId | 'weekly' | 'rush' | 'raid';
const TABS: [Tab, string, string][] = [...BOARD_IDS.map((id): [Tab, string, string] => [id, BOARDS[id].icon, BOARDS[id].name]), ['weekly', '⏱️', '每週挑戰'], ['rush', '👹', '首領連戰'], ['raid', '🐲', '世界首領']];
const EVERY = 60_000;
let tab: Tab = 'score', last: Ranks | null = null;
const lines = (r: Ranks): RankLine[] => (tab === 'raid' ? r.raid.rows.map((x) => ({ name: x.name, v: x.dmg, sub: '' })) : tab === 'weekly' || tab === 'rush' ? (r[tab] ?? []).map((x) => ({ name: x.name, v: x.depth, sub: clockText(x.seconds) })) : r.boards[tab]);

const raidNote = () => { const b = bossOf(weekOf(Date.now())), left = last ? Math.max(0, last.raid.hp - last.raid.total) : -1; return `本週首領：${b.icon} ${b.name}${left < 0 ? '' : left ? `，剩餘生命 ${left.toLocaleString()} / ${last!.raid.hp.toLocaleString()}` : '，已被擊敗'}`; };

/** 排行榜；放在畫面上時每分鐘更新，離開畫面後停止。暱稱由玩家輸入，一律以純文字放入 */
export function rankBox(): HTMLElement {
  const el = document.createElement('section'); el.className = 'card rankbox';
  el.innerHTML = `<h2>🏅 排行榜 <small></small></h2><div class="tabs">${TABS.map(([id, icon, name]) => `<button type="button" data-rk="${id}">${icon} ${name}</button>`).join('')}</div><ol></ol><p class="note"></p>`;
  const time = el.querySelector('small')!, ol = el.querySelector('ol')!, note = el.querySelector('.note')!;
  const draw = (err = '') => {
    el.querySelectorAll<HTMLElement>('[data-rk]').forEach((b) => b.classList.toggle('on', b.dataset.rk === tab));
    ol.replaceChildren(); note.textContent = err || (tab === 'raid' ? raidNote() : tab === 'rush' ? '本週連續打倒的首領數量，同數量比時間' : tab === 'weekly' ? '本週迷宮挑戰的最深樓層，同層比時間' : BOARDS[tab].note);
    if (!last) { if (!err) ol.textContent = '讀取中…'; return; }
    time.textContent = `${new Date(last.at).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })} 更新`;
    const unit = tab === 'raid' ? '傷害' : tab === 'rush' ? '隻' : tab === 'weekly' ? '層' : BOARDS[tab].unit, list = lines(last);
    list.forEach((x, i) => {
      const li = document.createElement('li'), put = (tag: string, text: string) => { const s = document.createElement(tag); s.textContent = text; li.append(s); };
      put('i', ['🥇', '🥈', '🥉'][i] ?? `${i + 1}`); put('b', x.name); put('small', x.sub); put('em', `${x.v.toLocaleString()} ${unit}`); ol.append(li);
    });
    if (!list.length) ol.textContent = '還沒有人上榜，搶下第一名吧。';
  };
  const load = async () => { try { last = await ranks(); draw(); } catch { draw('暫時無法讀取排行榜，稍後會自動重試。'); } };
  el.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-rk]'); if (b) { tab = b.dataset.rk as Tab; draw(); } });
  const timer = setInterval(() => { if (!el.isConnected) clearInterval(timer); else if (!document.hidden) void load(); }, EVERY);
  draw(); void load();
  return el;
}
/** 把排行榜放在登入卡片旁；窄畫面時排在下方 */
export function besideRanks(m: HTMLElement) {
  const box = document.createElement('div'); box.className = 'duo';
  box.append(...m.childNodes, rankBox()); m.append(box);
}
