import { expect, test } from 'vitest';
import { AFTER, chenHome } from '../shared/after.ts';
import { known } from '../shared/bond.ts';
import { ACHS } from '../shared/codex.ts';
import { ECHOES } from '../shared/echo.ts';
import { addItem } from '../shared/inventory.ts';
import { nextLoop } from '../shared/loop.ts';
import * as P from '../shared/plot.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { TITLES } from '../shared/title.ts';

const second = (...ends: string[]) => { const s = newSave(); s.inv.fill(null); s.loop = 1; s.ends = ends; s.village.rep = 60; s.builds.push(...[1, 2].map((i) => ({ id: s.nextId++, t: 'bed' as const, x: i, z: 1, dir: 0 as const, tier: 0 as const, hp: 10 }))); return s; };
/** 走完整條主線；picks 沒有的抉擇用第一個能選的 */
function play(s: SaveData, id: P.PlotId, picks: Record<string, string>) {
  expect(P.startPlot(s, id)).toBeNull(); const said: string[] = [];
  for (let k = 0; k < 20; k++) {
    const c = P.chapterOf(s)!; said.push(c.intro, c.outro, ...c.goals.flatMap((g) => ('got' in g ? [g.got] : [])), ...(c.pick?.options.map((o) => o.label + o.text) ?? []));
    c.goals.forEach((g, i) => { if (g.k === 'bring') for (const [it, n] of Object.entries(g.cost)) addItem(s.inv, it, n!); if (g.k === 'find') P.findClue(s, { i } as P.Clue); if (g.k === 'boss') P.beatBoss(s, { i }); if (g.k === 'kill') for (let n = 0; n < g.n; n++) P.plotKill(s, g.t); });
    const r = P.advancePlot(s, c.pick && picks[c.pick.key]); if (typeof r === 'string') return { err: r, said };
    expect(validateSave(s)).toBeNull(); s.inv.fill(null); if (r.end) return { r, said };
  }
  throw new Error('沒有結局');
}
const combos = (id: P.PlotId) => {
  const e = ECHOES[id]; let all: Record<string, string>[] = [{ echo: 'change' }, { echo: 'stay' }];
  for (const c of P.PLOTS[id].chapters) if (c.pick) all = all.flatMap((a) => [...c.pick!.options.map((o) => o.id), ...(c.pick!.key === 'final' && a.echo === 'change' ? ['fate', ...Object.values(e.turn).flatMap((t) => t.pick?.options.map((o) => o.id) ?? [])] : [])].map((v) => ({ ...a, [c.pick!.key]: v })));
  return all;
};
const plain = (id: P.PlotId) => P.PLOTS[id].endings.filter((e) => !e.secret).map((e) => `${id}:${e.id}`);

test('輪迴過又達成過結局才會記得；第一次走的主線維持原樣', () => {
  for (const id of P.PLOT_IDS) {
    const base = P.PLOTS[id].chapters[0], a = newSave(); a.ends = plain(id); a.plot = P.newPlot(id); expect(P.chapterOf(a)).toBe(base);
    const other = second(P.PLOT_IDS.filter((x) => x !== id).flatMap(plain)[0]); other.plot = P.newPlot(id); expect(P.chapterOf(other)).toBe(base);
    const s = second(plain(id)[0]); s.plot = P.newPlot(id); expect(P.chapterOf(s)!.intro).not.toBe(base.intro); expect(P.chapterOf(s)!.goals).toHaveLength(base.goals.length);
  }
});
test('每條主線：所有原結局與隱藏結局都走得到，沒改變命運就到不了隱藏結局', () => {
  for (const id of P.PLOT_IDS) {
    const d = P.PLOTS[id], seen = new Set<string>(), secret = P.secretOf(id).id;
    for (const c of combos(id)) { const { r, err } = play(second(...plain(id)), id, c); if (err) { expect(err).toMatch(/^條件不足|^請先做出選擇/); continue; } seen.add(r!.end!.id); if (r!.end!.id === secret) { expect(c.echo).toBe('change'); expect(r).toMatchObject({ first: true, token: 100 }); expect(r!.items.some(([x]) => x === 'gene2')).toBe(true); } }
    expect([...seen].sort(), id).toEqual(d.endings.map((e) => e.id).sort());
  }
});
test('選了改變命運，最後一章一定還有不需條件的選項，不會卡住', () => {
  for (const id of P.PLOT_IDS) { const s = second(plain(id)[0]), last = P.PLOTS[id].chapters.length - 1; s.plot = { ...P.newPlot(id), ch: last, prog: P.PLOTS[id].chapters[last].goals.map(() => 0), picks: { echo: 'change' } }; const o = P.chapterOf(s)!.pick!.options; expect(o.some((x) => x.id === 'fate' && x.need)).toBe(true); expect(o.some((x) => !x.need), id).toBe(true); expect(validateSave(s)).toBeNull(); }
});
test('每個結局都有對應的回憶，回憶會出現在劇情裡；文字沒有漏字', () => {
  for (const id of P.PLOT_IDS) {
    const e = ECHOES[id]; expect(Object.keys(e.mem).sort()).toEqual(P.PLOTS[id].endings.map((x) => x.id).sort()); expect(e.lines).toHaveLength(P.PLOTS[id].chapters.length); expect(P.PLOTS[id].chapters[e.ch].pick).toBeUndefined();
    for (const [end, m] of Object.entries(e.mem)) { const { said } = play(second(`${id}:${end}`), id, Object.fromEntries(P.PLOTS[id].chapters.flatMap((c) => (c.pick ? [[c.pick.key, c.pick.options.at(-1)!.id]] : [])).concat([['echo', 'stay']]))); expect(said.some((x) => x.includes(m.text)), `${id}:${end}`).toBe(true); expect(said.join('')).not.toMatch(/undefined|null|NaN/); }
    for (const end of Object.keys(e.bridge ?? {})) expect(P.PLOTS[id].endings.some((x) => x.id === end)).toBe(true);
  }
});
test('隱藏結局有世界影響、成就與稱號；阿辰會回家；輪迴後保留結局', () => {
  for (const id of P.PLOT_IDS) expect(AFTER[`${id}:${P.secretOf(id).id}`]).toBeTruthy();
  const s = second('raven:home'); expect(play(s, 'raven', { echo: 'change', boy: 'spare', ally: 'alone', final: 'fate' }).r!.end!.id).toBe('unmasked'); expect(chenHome(s)).toBe(true); expect(known(s, 'chen')).toBe(true);
  expect(ACHS.find((a) => a.id === 'echo1')!.val(s)).toBe(1); expect(TITLES.echo5).toBeTruthy(); const d = nextLoop(s); expect(d.ends).toContain('raven:unmasked'); expect(validateSave(d)).toBeNull();
  expect(play(second('raven:home'), 'raven', { echo: 'change', boy: 'kill', ally: 'alone', final: 'fate' }).err).toBe('條件不足：先前放走了小武');
});
test('壞資料仍會被擋下', () => { const s = second('cure:dawn'); s.plot = { ...P.newPlot('cure'), picks: { echo: 'x' } }; expect(validateSave(s)).toBe('主線錯誤'); s.plot = { ...P.newPlot('cure'), picks: { share: 'fate' } }; expect(validateSave(s)).toBe('主線錯誤'); });
