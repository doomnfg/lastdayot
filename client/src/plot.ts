import { PLOT_WORLD, WORLD_IDS, WORLDS } from '../../shared/world.ts';
import { item } from '../../shared/items.ts';
import { partsRow } from './parts.ts';
import { putIn } from '../../shared/put.ts';
import { bringKey, chapterOf, goalText, plotReady, PLOT_IDS, PLOTS, remembers, startPlot } from '../../shared/plot.ts';
import type { PlotId, PlotStep } from '../../shared/plot.ts';
import { FATE } from '../../shared/echo.ts';
import type { SaveData } from '../../shared/save.ts';
import { KEPT, LOOP, loopLock, loopOf, LOST } from '../../shared/loop.ts';
import { AFTER } from '../../shared/after.ts';
import { sfx } from './audio.ts';
import { $, modal } from './ui.ts';
import type { UI } from './ui.ts';

/** 主線卡片；新遊戲與遊戲中共用 */
export const plotCards = (now: PlotId | null, s?: SaveData) => `<div class="worlds plotcards">${WORLD_IDS.map((w) => { const d = WORLDS[w]; return `<section class="${w}"><h3 style="color:${d.color}">${d.icon} ${d.name}</h3><p>${d.desc}</p><ul>${d.rules.map((x) => `<li>${x}</li>`).join('')}</ul><div>${PLOT_IDS.filter((id) => PLOT_WORLD[id] === w).map((id) => { const p = PLOTS[id]; return `<button data-plot="${id}" class="${id === now ? 'on' : ''}"><b>${p.icon} ${p.name}</b><i class="tag">${p.tag}</i><small>${p.desc}</small><small>${p.chapters.length} 章・${p.endings.filter((e) => !e.secret).length} 種結局${s?.loop ? '＋1 種隱藏結局' : ''}</small>${s && remembers(s, id) ? '<small class="fate">♾️ 你記得這條路：劇情不同，可以改變命運</small>' : ''}</button>`; }).join('')}</div></section>`; }).join('')}</div>`;
export function pickPlot(m: HTMLElement, set: (id: PlotId) => void) {
  m.querySelectorAll<HTMLElement>('[data-plot]').forEach((b) => { b.onclick = () => { m.querySelectorAll('[data-plot]').forEach((o) => o.classList.toggle('on', o === b)); set(b.dataset.plot as PlotId); }; });
}
const endings = (id: PlotId, got: string[]) => `<div class="ends">${PLOTS[id].endings.map((e) => (got.includes(`${id}:${e.id}`) ? `<div><b>${e.icon} ${e.name}</b><small>已達成</small></div>` : `<div class="off ${e.secret ? 'fate' : ''}"><b>${e.secret ? '♾️ 隱藏結局' : '❔ 未達成'}</b><small>${e.secret ? '輪迴後重走這條主線：' : ''}${e.hint}</small></div>`)).join('')}</div>`;
/** 結局對世界的影響 */
const after = (p: PlotId, e: string) => `<p class="after">🌍 世界的改變：${AFTER[`${p}:${e}`].text}</p>`;
const prize = (r: PlotStep) => `<p>獲得金幣 ×${r.token}、${r.items.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}、經驗 ${r.xp}</p>`;

export function plotPanel(ui: UI, found?: string) {
  const g = ui.g, s = g.s, close = () => ui.closePlot();
  /** 選擇或重選主線 */
  const choose = () => {
    let id: PlotId | null = null;
    const got = s.ends ?? [];
    const m = modal(`<div class="card wide"><h2>選擇主線與世界</h2><p>主線決定你身處的世界，並隨章節逐漸改變。</p>${plotCards(null, s)}${s.loop && got.length ? '<p class="fate">♾️ 輪迴過的你，會隱約記得達成過結局的主線。重走時，開場、線索與對話都會不同，中途還能改變命運。</p>' : ''}${got.length ? `<p>已達成 ${got.length} 種結局：${got.map((k) => { const [a, b] = k.split(':'); return PLOTS[a as PlotId].endings.find((e) => e.id === b)!.name; }).join('、')}</p>` : ''}<div class="row"><button class="main" id="plgo" disabled>開始這條主線</button><button id="plx">關閉</button></div></div>`);
    pickPlot(m, (x) => { id = x; ($('plgo') as HTMLButtonElement).disabled = false; });
    $('plgo').onclick = () => { if (id && !startPlot(s, id)) { sfx.level(); g.plotStarted(); chapter(); } };
    $('plx').onclick = close;
  };
  const done = (r: PlotStep) => {
    const e = r.end;
    if (!e) {
      modal(`<div class="card wide"><h2>章節完成</h2><p class="story">${r.outro}</p>${prize(r)}<div class="row"><button class="main" id="plok">下一章</button></div></div>`);
      $('plok').onclick = () => chapter();
      return;
    }
    modal(`<div class="card wide ending"><div class="big">${e.icon}</div><h2>${e.secret ? '隱藏結局' : '結局'}：${e.name}</h2><p class="story">${r.outro}\n\n${e.text}</p>${after(s.plot!.id, e.id)}${r.first ? '<p>首次達成這個結局！</p>' : ''}${prize(r)}<div class="row"><button class="main" id="plok">繼續生存</button></div></div>`);
    $('plok').onclick = close;
  };
  /** 輪迴前說明保留與失去的內容，按下確認才會開始 */
  const loop = () => {
    const n = loopOf(s) + 1, pc = (v: number) => `+${Math.round(v * n * 100)}%`;
    const m = modal(`<div class="card wide"><h2>♾️ 開始輪迴 ${n}？</h2><p>同一個存檔會回到第 1 天重新開始，並可重新選擇主線。</p>
      <ul><li><b>保留：</b>${KEPT}</li><li class="bad"><b>失去：</b>${LOST}</li><li><b>世界變難：</b>敵人生命 ${pc(LOOP.hp)}、傷害 ${pc(LOOP.dmg)}</li><li><b>獎勵變好：</b>經驗 ${pc(LOOP.xp)}、稀有武器機率 ${pc(LOOP.rare)}、喪屍 ${Math.round(LOOP.token * n * 100)}% 機率多掉 1 金幣</li><li><b>永久加成：</b>遠近傷害 +${6 * n}%、生命上限 +${12 * n}、採集雙倍 +${6 * n}%、箱子多一份物資 +${10 * n}%</li><li><b>劇情改變：</b>重走達成過結局的主線時，你會記得上一輪，並有機會改變命運，走到隱藏結局</li></ul>
      <p>開始前會先替目前進度建立備份，可在標題的存檔選單還原；但備份只留最近 5 份，繼續玩約 25 分鐘後就會被覆蓋。</p><p class="err" role="alert"></p><div class="row"><button class="danger" id="lpgo">確定，開始輪迴</button><button class="main" id="lpno">再想想</button></div></div>`);
    $('lpno').onclick = () => chapter();
    $('lpgo').onclick = async () => {
      m.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      try { await ui.onLoop(); } catch (e) { loop(); document.querySelector('#modal .err')!.textContent = e instanceof Error ? e.message : String(e); }
    };
  };
  const chapter = (err = '') => {
    const p = s.plot!, d = PLOTS[p.id], c = chapterOf(s);
    if (!c) {
      const e = d.endings.find((x) => x.id === p.end)!;
      modal(`<div class="card wide"><h2>${d.icon} ${d.name}</h2><h3>${e.icon} 結局：${e.name}</h3><p class="story">${e.text}</p>${after(p.id, e.id)}${endings(p.id, s.ends ?? [])}<div class="row"><button class="main" id="plnew">選擇新的主線</button><button id="plloop" title="${loopLock(s) ?? ''}" ${loopLock(s) ? 'disabled' : ''}>♾️ 開始輪迴 ${loopOf(s) + 1}</button><button id="plx">關閉</button></div></div>`);
      $('plloop').onclick = loop; $('plnew').onclick = choose; $('plx').onclick = close;
      return;
    }
    const ready = plotReady(s);
    const m = modal(`<div class="card wide"><h2>${d.icon} ${d.name}</h2><h3>第 ${p.ch + 1}／${d.chapters.length} 章　${c.name}</h3>${remembers(s, p.id) ? '<p class="fate">♾️ 似曾相識</p>' : ''}${found ? `<p class="story found">${found}</p>` : `<p class="story">${c.intro}</p>`}${ready ? '' : c.goals.map((x, i) => (x.k === 'bring' ? partsRow(s, bringKey(s, i), x.cost) : '')).join('')}<ul class="plotgoals">${c.goals.map((x, i) => { const t = goalText(s, x, i); return `<li class="${t.ok ? 'ok' : ''}">${t.ok ? '✓' : '○'} ${t.text}</li>`; }).join('')}</ul>${!ready ? '' : c.pick
      ? `<p class="story">${c.outro}</p><h3>${c.pick.ask}</h3><div class="picks">${c.pick.options.map((o) => { const lack = o.need && !o.need.ok(s, p.picks); return `<button data-pick="${o.id}" class="${o.id === FATE || o.id === 'change' ? 'fate' : ''}" ${lack ? 'disabled' : ''}><b>${o.label}</b><small>${o.text}</small>${o.need ? `<small class="${lack ? 'lack' : ''}">需要：${o.need.text}</small>` : ''}</button>`; }).join('')}</div><p>選擇後無法更改。</p>` : ''}
      <p class="err" role="alert">${err}</p><div class="row">${ready && !c.pick ? '<button class="main" id="plgo">推進劇情</button>' : ''}<button id="plx" class="${ready ? '' : 'main'}">關閉</button></div></div>`);
    m.querySelectorAll<HTMLElement>('[data-put]').forEach((b) => { b.onclick = () => {
      const i = c.goals.findIndex((x, k) => x.k === 'bring' && bringKey(s, k) === b.dataset.put), t = c.goals[i];
      if (t?.k !== 'bring') return;
      if (putIn(s, b.dataset.put!, t.cost, b.dataset.part)) { sfx.build(); ui.dirty(); ui.save(); } else sfx.error();
      chapter();
    }; });
    const go = (x?: string) => { const r = g.plotNext(x); found = undefined; if (typeof r === 'string') { sfx.error(); chapter(r); } else done(r); };
    m.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => { b.onclick = () => go(b.dataset.pick); });
    if (ready && !c.pick) $('plgo').onclick = () => go();
    $('plx').onclick = close;
  };
  if (s.plot) chapter(); else choose();
}
