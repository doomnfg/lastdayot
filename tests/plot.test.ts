import { expect, test } from 'vitest';
import * as P from '../shared/plot.ts';
import { addItem } from '../shared/inventory.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { generate } from '../shared/worldgen.ts';
import { ZONES } from '../shared/zones.ts';
import type { ZoneId } from '../shared/zones.ts';

/** 依選擇走完整條主線，回傳結局 */
function play(s: SaveData, id: P.PlotId, picks: Record<string, string>) {
  expect(P.startPlot(s, id)).toBeNull();
  for (let k = 0; k < 20; k++) {
    const c = P.chapterOf(s)!; expect(P.advancePlot(s)).toBe('本章的目標還沒完成');
    c.goals.forEach((g, i) => { if (g.k === 'bring') for (const [it, n] of Object.entries(g.cost)) expect(addItem(s.inv, it, n!)).toBe(0); if (g.k === 'find') P.findClue(s, { i } as P.Clue); if (g.k === 'boss') P.beatBoss(s, { i }); if (g.k === 'kill') for (let n = 0; n < g.n + 2; n++) P.plotKill(s, g.t); });
    expect(validateSave(s)).toBeNull();
    if (c.pick) expect(P.advancePlot(s)).toBe('請先做出選擇');
    const r = P.advancePlot(s, c.pick && picks[c.pick.key]); if (typeof r === 'string') return r;
    expect(validateSave(s)).toBeNull(); s.inv.fill(null);
    if (r.end) return r;
  }
  throw new Error('沒有結局');
}
const combos = (id: P.PlotId) => P.PLOTS[id].chapters.reduce<Record<string, string>[]>((all, c) => (c.pick ? all.flatMap((a) => c.pick!.options.map((o) => ({ ...a, [c.pick!.key]: o.id }))) : all), [{}]);
const rich = () => { const s = newSave(); s.inv.fill(null); s.village.rep = 60; s.builds.push(...[1, 2].map((i) => ({ id: s.nextId++, t: 'bed' as const, x: i, z: 1, dir: 0 as const, tier: 0 as const, hp: 10 }))); return s; };

test('每條主線各有 2 到 4 種結局，而且每種都走得到', () => {
  expect(P.PLOT_IDS).toHaveLength(5);
  for (const id of P.PLOT_IDS) {
    const d = P.PLOTS[id], seen = new Set<string>(); expect(d.endings.length).toBeGreaterThanOrEqual(2); expect(d.endings.filter((e) => !e.secret).length).toBeLessThanOrEqual(4); expect(d.endings.filter((e) => e.secret)).toHaveLength(1);
    for (const c of combos(id)) { const r = play(rich(), id, c); if (typeof r === 'string') expect(r).toMatch(/^條件不足/); else seen.add(r.end!.id); }
    expect([...seen].sort()).toEqual(d.endings.filter((e) => !e.secret).map((e) => e.id).sort());
  }
});
test('條件不足的選項不能選；首次結局才有大獎，重玩可累積結局', () => {
  expect(play(rich(), 'raven', { boy: 'kill', ally: 'alone', final: 'forgive' })).toBe('條件不足：先前放走了小武');
  const poor = rich(); poor.village.rep = 0; expect(play(poor, 'raven', { boy: 'spare', ally: 'village', final: 'forgive' })).toMatch(/聲望/);
  const s = rich(), go = { boy: 'spare', ally: 'alone', final: 'forgive' };
  expect(play(s, 'raven', go)).toMatchObject({ first: true, token: 100 }); expect(play(s, 'raven', go)).toMatchObject({ first: false }); expect(s.ends).toEqual(['raven:home']);
  play(s, 'raven', { ...go, final: 'rule' }); expect(s.ends).toEqual(['raven:home', 'raven:crown']);
  P.startPlot(s, 'cure'); expect(P.startPlot(s, 'signal')).toBe('目前的主線還沒結束');
});
test('線索在每張地圖都放得下，要擊倒的敵人找得到', () => {
  const zones = (Object.keys(ZONES) as ZoneId[]).filter((z) => z !== 'maze'), live = new Set<string>();
  for (const z of zones) for (let i = 1; i <= 5; i++) generate(z, i).enemies.forEach((e) => live.add(e.t));
  for (const id of P.PLOT_IDS) P.PLOTS[id].chapters.forEach((c, ch) => { for (const g of c.goals) {
    if (g.k === 'kill') expect(live.has(g.t), `${id} ${g.t}`).toBe(true);
    if (g.k === 'boss') for (let i = 1; i <= 40; i++) { const s = newSave(); s.plot = { id, ch, prog: c.goals.map(() => 0), picks: {} }; const b = P.bossIn(s, g.z, generate(g.z, i)); expect(b, `${id} ${g.z} ${i}`).toBeTruthy(); expect(b!.t).toBe(g.t); }
    if (g.k === 'find') for (let i = 1; i <= 40; i++) { const s = newSave(); s.plot = { id, ch, prog: c.goals.map(() => 0), picks: {} }; const k = P.clueIn(s, g.z, generate(g.z, i)); expect(k, `${id} ${g.z} ${i}`).toBeTruthy(); expect(k!.foes).toHaveLength(g.foes?.length ?? 0); P.findClue(s, k!); expect(P.clueIn(s, g.z, generate(g.z, i))).toBeNull(); }
  } });
});
test('壞資料會被擋下', () => {
  const s = newSave(); s.plot = P.newPlot('cure'); expect(validateSave(s)).toBeNull();
  s.plot.ch = 9; expect(validateSave(s)).toBe('主線錯誤'); s.plot = { ...P.newPlot('cure'), picks: { final: 'x' } }; expect(validateSave(s)).toBe('主線錯誤'); s.plot = undefined; s.ends = ['cure:x']; expect(validateSave(s)).toBe('結局錯誤');
});
