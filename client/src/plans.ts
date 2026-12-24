import { item } from '../../shared/items.ts';
import { COLORS } from '../../shared/look.ts';
import { capture, cleanPlanName, decode, encode, lackOf, PLAN_MAX, PLAN_NAME, planCost, planType, rebuild } from '../../shared/plans.ts';
import type { PlanItem } from '../../shared/plans.ts';
import { BUILDS } from '../../shared/recipes.ts';
import { stock } from '../../shared/stock.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { modal } from './ui.ts';

const el = (tag: string, cls: string, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
/** 格局縮圖 */
export function planMap(list: PlanItem[]): string {
  const xs = list.map((p) => p[1]), zs = list.map((p) => p[2]), x0 = Math.min(...xs) - 0.6, z0 = Math.min(...zs) - 0.6, w = Math.max(...xs) - x0 + 1.8, h = Math.max(...zs) - z0 + 1.8, n = Math.max(w, h);
  const draw = (p: PlanItem) => {
    const [, x, z, dir, tier, , c] = p, d = BUILDS[planType(p)], tint = COLORS[c]?.[1];
    if (d.kind === 'floor') return `<rect x="${x}" y="${z}" width="1" height="1" fill="${tint ?? (tier ? '#77736b' : '#7d5f3c')}"/>`;
    if (d.kind === 'edge') return `<rect x="${dir ? x - 0.09 : x}" y="${dir ? z : z - 0.09}" width="${dir ? 0.18 : 1}" height="${dir ? 1 : 0.18}" fill="${planType(p) === 'door' ? '#e0b84a' : tint ?? ['#c08d54', '#c9c4b8', '#5d84a6'][tier]}"/>`;
    return `<rect x="${x + 0.2}" y="${z + 0.2}" width=".6" height=".6" rx=".12" fill="${tint ?? '#e9dcc0'}"/>`;
  };
  const rank = { floor: 0, furniture: 1, edge: 2 };
  return `<svg class="planmap" viewBox="${x0 - (n - w) / 2} ${z0 - (n - h) / 2} ${n} ${n}">${[...list].sort((a, b) => rank[BUILDS[planType(a)].kind] - rank[BUILDS[planType(b)].kind]).map(draw).join('')}</svg>`;
}
/** 加入一張藍圖；已滿時回傳原因 */
export function addPlan(g: Game, name: string, list: PlanItem[]): string | null {
  if (!list.length) return '還沒有任何建築';
  if ((g.s.plans?.length ?? 0) >= PLAN_MAX) return `最多保存 ${PLAN_MAX} 張藍圖，請先刪除一張`;
  (g.s.plans ??= []).push({ name: cleanPlanName(name) || `藍圖 ${(g.s.plans?.length ?? 0) + 1}`, list }); return null;
}
async function copy(text: string): Promise<boolean> { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

export function plansPage(g: Game, close: () => void) {
  let sure = -1, share = -1, name = '';
  const m = modal(`<div class="card wide plans"><h2>📐 建築藍圖</h2><p class="note">保存目前避難所的格局，拆掉或被打壞後可以一鍵補齊；不含箱子內容與升級。</p><div class="pbody"></div><p class="err" role="alert"></p><div class="row"><button class="main" id="plno">關閉</button></div></div>`);
  const box = m.querySelector<HTMLElement>('.pbody')!, out = m.querySelector<HTMLElement>('.err')!;
  const say = (t: string, good = false) => { out.textContent = t; out.classList.toggle('good', good); if (good) sfx.craft(); else if (t) sfx.error(); };
  const btn = (p: HTMLElement, text: string, go: () => void, off = false, cls = '') => { const b = el('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.disabled = off; b.onclick = go; p.append(b); return b; };
  const input = (hint: string, max: number) => { const q = document.createElement('input'); q.placeholder = hint; q.maxLength = max; q.autocomplete = 'off'; q.setAttribute('aria-label', hint); return q; };
  const draw = () => {
    box.replaceChildren();
    const home = g.p.zone === 'home', save = el('div', 'planform'), q = input(`藍圖名稱（${PLAN_NAME} 字內）`, PLAN_NAME); q.value = name; q.oninput = () => { name = q.value; };
    save.append(q); btn(save, '保存目前格局', () => { const e = addPlan(g, name, capture(g.s.builds)); if (e) return say(e); name = ''; g.ui.save(); draw(); say('已保存', true); }, !home);
    box.append(save);
    const list = el('div', 'planlist');
    (g.s.plans ?? []).forEach((p, i) => {
      const row = el('div', 'plan'), info = el('div', 'info'), acts = el('div', 'acts'), pic = el('div', 'pic'), lack = home ? lackOf(g.s, p.list) : [], cost = home ? planCost(g.s, p.list) : {};
      pic.innerHTML = planMap(p.list); info.append(el('b', '', p.name), el('small', '', `${p.list.length} 件${home ? lack.length ? `・缺 ${lack.length} 件` : '・已全部蓋好' : ''}`));
      if (lack.length) { const c = el('small', ''); c.innerHTML = Object.entries(cost).map(([id, n]) => { const h = stock(g.s, id); return `<span class="${h < n ? 'no' : ''}">${item(id).name} ${h}/${n}</span>`; }).join('・'); info.append(c); }
      btn(acts, '重建', () => {
        const r = rebuild(g.s, p.list, (t, x, z, d) => !!g.siteBlocked(t, x, z, d));
        for (const b of r.made) g.drawBuild(b);
        if (r.made.length) { g.rebuild(); g.goals(); g.ui.dirty(); g.ui.save(); }
        draw(); say(r.made.length ? `蓋好 ${r.made.length} 件${r.left ? `，還缺 ${r.left} 件：${r.why}` : ''}` : r.why || '沒有需要補的部分', !!r.made.length);
      }, !home || !lack.length, 'main');
      btn(acts, '分享', () => { share = share === i ? -1 : i; draw(); if (share === i) void copy(encode(p.list)).then((ok) => say(ok ? '代碼已複製，貼給朋友就能匯入' : '請長按或全選下方代碼複製', true)); });
      btn(acts, sure === i ? '確定刪除？' : '刪除', () => { if (sure !== i) { sure = i; draw(); return; } sure = share = -1; g.s.plans!.splice(i, 1); if (!g.s.plans!.length) delete g.s.plans; g.ui.save(); draw(); say(''); }, false, 'danger');
      row.append(pic, info, acts); list.append(row);
      if (share === i) { const t = document.createElement('textarea'); t.readOnly = true; t.value = encode(p.list); t.rows = 3; t.setAttribute('aria-label', '分享代碼'); t.onfocus = () => t.select(); list.append(t); }
    });
    if (!g.s.plans?.length) list.append(el('p', 'note', '還沒有藍圖。'));
    box.append(list);
    const load = el('div', 'planform'), code = input('貼上朋友的藍圖代碼', 9000);
    load.append(code); btn(load, '匯入', () => { const r = decode(code.value); if (typeof r === 'string') return say(r); const e = addPlan(g, name || '朋友的藍圖', r); if (e) return say(e); g.ui.save(); draw(); say(`匯入成功，共 ${r.length} 件`, true); });
    box.append(load);
    if (!home) box.append(el('p', 'note', '回到避難所才能保存與重建。'));
  };
  m.querySelector<HTMLElement>('#plno')!.onclick = close; draw();
}
