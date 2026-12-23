import { item } from '../../shared/items.ts';
import { chapterOf, goalText, plotReady, PLOT_IDS, PLOTS, startPlot } from '../../shared/plot.ts';
import type { PlotId, PlotStep } from '../../shared/plot.ts';
import { AFTER } from '../../shared/after.ts';
import { sfx } from './audio.ts';
import { $, modal } from './ui.ts';
import type { UI } from './ui.ts';

/** 主線卡片；新遊戲與遊戲中共用 */
export const plotCards = (now: PlotId | null) => `<div class="diffcards plotcards">${PLOT_IDS.map((id) => { const d = PLOTS[id]; return `<button data-plot="${id}" class="${id === now ? 'on' : ''}"><b>${d.icon} ${d.name}</b><i class="tag">${d.tag}</i><small>${d.desc}</small><small>${d.chapters.length} 章・${d.endings.length} 種結局</small></button>`; }).join('')}</div>`;
export function pickPlot(m: HTMLElement, set: (id: PlotId) => void) {
  m.querySelectorAll<HTMLElement>('[data-plot]').forEach((b) => { b.onclick = () => { m.querySelectorAll('[data-plot]').forEach((o) => o.classList.toggle('on', o === b)); set(b.dataset.plot as PlotId); }; });
}
const endings = (id: PlotId, got: string[]) => `<div class="ends">${PLOTS[id].endings.map((e) => (got.includes(`${id}:${e.id}`) ? `<div><b>${e.icon} ${e.name}</b><small>已達成</small></div>` : `<div class="off"><b>❔ 未達成</b><small>${e.hint}</small></div>`)).join('')}</div>`;
/** 結局對世界的影響 */
const after = (p: PlotId, e: string) => `<p class="after">🌍 世界的改變：${AFTER[`${p}:${e}`].text}</p>`;
const prize = (r: PlotStep) => `<p>獲得代幣 ×${r.token}、${r.items.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}、經驗 ${r.xp}</p>`;

export function plotPanel(ui: UI, found?: string) {
  const g = ui.g, s = g.s, close = () => ui.closePlot();
  /** 選擇或重選主線 */
  const choose = () => {
    let id: PlotId | null = null;
    const got = s.ends ?? [];
    const m = modal(`<div class="card wide"><h2>選擇主線劇情</h2>${plotCards(null)}${got.length ? `<p>已達成 ${got.length} 種結局：${got.map((k) => { const [a, b] = k.split(':'); return PLOTS[a as PlotId].endings.find((e) => e.id === b)!.name; }).join('、')}</p>` : ''}<div class="row"><button class="main" id="plgo" disabled>開始這條主線</button><button id="plx">關閉</button></div></div>`);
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
    modal(`<div class="card wide ending"><div class="big">${e.icon}</div><h2>結局：${e.name}</h2><p class="story">${r.outro}\n\n${e.text}</p>${after(s.plot!.id, e.id)}${r.first ? '<p>首次達成這個結局！</p>' : ''}${prize(r)}<div class="row"><button class="main" id="plok">繼續生存</button></div></div>`);
    $('plok').onclick = close;
  };
  const chapter = (err = '') => {
    const p = s.plot!, d = PLOTS[p.id], c = chapterOf(s);
    if (!c) {
      const e = d.endings.find((x) => x.id === p.end)!;
      modal(`<div class="card wide"><h2>${d.icon} ${d.name}</h2><h3>${e.icon} 結局：${e.name}</h3><p class="story">${e.text}</p>${after(p.id, e.id)}${endings(p.id, s.ends ?? [])}<div class="row"><button class="main" id="plnew">選擇新的主線</button><button id="plx">關閉</button></div></div>`);
      $('plnew').onclick = choose; $('plx').onclick = close;
      return;
    }
    const ready = plotReady(s);
    const m = modal(`<div class="card wide"><h2>${d.icon} ${d.name}</h2><h3>第 ${p.ch + 1}／${d.chapters.length} 章　${c.name}</h3>${found ? `<p class="story found">${found}</p>` : `<p class="story">${c.intro}</p>`}<ul class="plotgoals">${c.goals.map((x, i) => { const t = goalText(s, x, i); return `<li class="${t.ok ? 'ok' : ''}">${t.ok ? '✓' : '○'} ${t.text}</li>`; }).join('')}</ul>${!ready ? '' : c.pick
      ? `<p class="story">${c.outro}</p><h3>${c.pick.ask}</h3><div class="picks">${c.pick.options.map((o) => { const lack = o.need && !o.need.ok(s, p.picks); return `<button data-pick="${o.id}" ${lack ? 'disabled' : ''}><b>${o.label}</b><small>${o.text}</small>${o.need ? `<small class="${lack ? 'lack' : ''}">需要：${o.need.text}</small>` : ''}</button>`; }).join('')}</div><p>選擇後無法更改。</p>` : ''}
      <p class="err" role="alert">${err}</p><div class="row">${ready && !c.pick ? '<button class="main" id="plgo">推進劇情</button>' : ''}<button id="plx" class="${ready ? '' : 'main'}">關閉</button></div></div>`);
    const go = (x?: string) => { const r = g.plotNext(x); found = undefined; if (typeof r === 'string') { sfx.error(); chapter(r); } else done(r); };
    m.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => { b.onclick = () => go(b.dataset.pick); });
    if (ready && !c.pick) $('plgo').onclick = () => go();
    $('plx').onclick = close;
  };
  if (s.plot) chapter(); else choose();
}
