import { clock, dayOf } from '../../shared/rules.ts';
import { REPORT } from '../../shared/social.ts';
import type { ReportRow } from '../../shared/social.ts';
import { ZONES } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { newRun, social } from './net.ts';
import { touch } from './touch.ts';
import { modal } from './ui.ts';

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** 附上的狀況；送出前會完整顯示給玩家看 */
const infoOf = (g: Game, version: string) => {
  const p = g.s.player, near = g.enemies.filter((e) => Math.hypot(e.x - g.p.x, e.z - g.p.z) < 12).length;
  return [version.split('（')[0], `${ZONES[p.zone].name}${p.zone === 'maze' ? ` 第 ${g.s.maze.d} 層` : ''}（${p.x.toFixed(1)}, ${p.z.toFixed(1)}）`, `第 ${dayOf(g.s.time)} 天 ${clock(g.s.time)}`, `等級 ${p.level}`, `附近敵人 ${near}`, `${touch.on ? '觸控' : '鍵盤滑鼠'} ${innerWidth}×${innerHeight}`].join('・');
};
/** 玩家回報問題 */
export function reportPage(g: Game, player: number, version: string, close: () => void) {
  const info = infoOf(g, version), run = newRun();
  const m = modal(`<div class="card report"><h2>🐞 回報問題</h2><p>發生了什麼事？在哪裡、做什麼動作時遇到的？</p><textarea maxlength="${REPORT.len}" rows="5" aria-label="問題說明" placeholder="例如：屍潮時喪屍直接出現在我家裡"></textarea><small class="count"></small><p class="note">會一起送出：<span class="info"></span>，以及你的暱稱。</p><p class="err" role="alert"></p><div class="row"><button class="main" id="rpok" disabled>送出</button><button id="rpno">返回</button></div></div>`);
  const t = m.querySelector('textarea')!, ok = m.querySelector<HTMLButtonElement>('#rpok')!, out = m.querySelector<HTMLElement>('.err')!, live = () => ok.isConnected;
  m.querySelector('.info')!.textContent = info;
  t.oninput = () => { ok.disabled = !t.value.trim(); m.querySelector('.count')!.textContent = `${t.value.length}/${REPORT.len}`; };
  m.querySelector<HTMLElement>('#rpno')!.onclick = close;
  ok.onclick = async () => {
    ok.disabled = true; out.textContent = '';
    try { await social.report(player, run, t.value, info); sfx.quest(); if (live()) { close(); } g.ui.toast('已送出，謝謝你的回報！', 'good'); } catch (e) { if (live()) { out.textContent = why(e); ok.disabled = false; } }
  };
  t.focus();
}
/** 管理者查看回報 */
export async function reportsPage(back: () => void) {
  const m = modal('<div class="card wide reports"><h2>📮 玩家回報</h2><div class="mbody">讀取中…</div><p class="err" role="alert"></p><div class="row"><button class="main" id="rsno">返回</button></div></div>', 'title');
  const box = m.querySelector<HTMLElement>('.mbody')!, fail = (e: unknown) => { m.querySelector('.err')!.textContent = why(e); };
  m.querySelector<HTMLElement>('#rsno')!.onclick = back;
  const draw = (rows: ReportRow[]) => {
    if (!box.isConnected) return;
    box.replaceChildren(...rows.map((r) => {
      const d = document.createElement('div'), h = document.createElement('b'), t = document.createElement('p'), i = document.createElement('small'), b = document.createElement('button');
      d.className = r.done ? 'done' : ''; h.textContent = `${r.name}・${new Date(r.at).toLocaleString('zh-TW')}`; t.textContent = r.text; i.textContent = r.info; b.textContent = r.done ? '改回未處理' : '標示已處理';
      b.onclick = async () => { b.disabled = true; try { draw(await social.mark(r.id, r.done ? 0 : 1)); } catch (e) { b.disabled = false; fail(e); } };
      d.append(h, t, i, b); return d;
    }));
    if (!rows.length) box.textContent = '還沒有人回報問題。';
  };
  try { draw(await social.reports()); } catch (e) { box.textContent = ''; fail(e); }
}
