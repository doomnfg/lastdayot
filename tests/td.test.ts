import { describe, expect, it } from 'vitest';
import { count, newStack } from '../shared/inventory.ts';
import { isItem } from '../shared/items.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import * as T from '../shared/td.ts';

/** 自動玩家：在覆蓋路線最多的格子蓋塔，錢夠就升級；mix 為蓋塔順序 */
export function play(diff: T.Diff, mix: T.TowerType[], opt: { early?: boolean; max?: number; map?: T.MapId } = {}) {
  const s = T.newTd(diff, opt.map), path = [...T.pathCells(diff, opt.map)].map((c) => c.split(',').map(Number)), end = T.pathLength(diff, opt.map);
  const spots: { x: number; z: number; v: number }[] = [];
  for (let x = 0; x < T.COLS; x++) for (let z = 0; z < T.ROWS; z++) if (T.canPlace(s, x, z)) spots.push({ x, z, v: path.filter((p) => Math.hypot(p[0] - x, p[1] - z) <= 2.5).length });
  spots.sort((a, b) => b.v - a.v);
  let k = 0;
  const spend = () => {
    for (;;) {
      const t = mix[k % mix.length], up = s.towers.filter((w) => w.lv < 3).sort((a, b) => T.upgradeCost(a) - T.upgradeCost(b))[0];
      if (s.towers.length < (opt.max ?? 99) && (s.towers.length < 5 || !up || k % 2)) { const q = spots.find((p) => T.canPlace(s, p.x, p.z)); if (!q || typeof T.placeTower(s, t, q.x, q.z) === 'string') return; k++; }
      else { if (!up || T.upgradeTower(s, up)) return; k++; }
    }
  };
  spend(); T.startWave(s);
  for (let i = 0; i < 60000 && !s.over; i++) { T.stepTd(s, 1 / 20); if (i % 10 === 0) { spend(); if (opt.early && !s.foes.length && T.canStart(s)) T.startWave(s); } }
  expect(s.over).not.toBeNull(); expect(end).toBeGreaterThan(20);
  return { s, score: T.scoreTd(s) };
}
const MIX: T.TowerType[] = ['bolt', 'gun', 'glue', 'mortar', 'gun', 'bolt'];
describe('防衛戰', () => {
  it('路線連續且終點在場內，塔不能蓋在路上或重疊', () => {
    for (const d of T.DIFF_IDS) {
      const cells = [...T.pathCells(d)].map((c) => c.split(',').map(Number));
      cells.slice(1).forEach((c, i) => expect(Math.abs(c[0] - cells[i][0]) + Math.abs(c[1] - cells[i][1])).toBe(1));
      const s = T.newTd(d); expect(T.canPlace(s, cells[5][0], cells[5][1])).toBe(false); expect(T.canPlace(s, -1, 0)).toBe(false); expect(T.canPlace(s, 16, 0)).toBe(false);
      expect(typeof T.placeTower(s, 'bolt', 0, 0)).toBe('object'); expect(T.placeTower(s, 'bolt', 0, 0)).toBe('這裡不能蓋塔'); expect(cells.at(-1)![0]).toBeLessThan(T.COLS);
    }
  });
  it('什麼都不做一定失敗且沒有獎勵', () => {
    for (const d of T.DIFF_IDS) { const { s, score } = play(d, ['bolt'], { max: 0 }); expect(s.over).toBe('lost'); expect(score.grade).toBe('F'); }
  });
  it('難度有區別：合理布塔能過關，單一便宜塔在困難會失敗', () => {
    const r = Object.fromEntries(T.DIFF_IDS.map((d) => [d, play(d, MIX)])), weak = play('hard', ['bolt'], { max: 8 }), few = play('normal', ['bolt'], { max: 5 }), early = play('easy', MIX, { early: true });
    console.log(JSON.stringify({ ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [v.s.over, v.s.hp, v.s.wave, v.score.total, v.score.grade, v.s.towers.length, Math.round(v.s.clock)]])), weak: [weak.s.wave, weak.score.grade], few: [few.s.wave, few.score.grade], early: early.score }));
    expect(r.easy.s.over).toBe('won'); expect(r.normal.s.over).toBe('won'); expect(weak.s.over).toBe('lost'); expect(few.s.over).toBe('lost'); expect(early.score.speed).toBe(10);
  });
  it('升級、出售與減速', () => {
    const s = T.newTd('easy'), w = T.placeTower(s, 'glue', 3, 2) as T.Tower; s.gold = 1000;
    expect(T.upgradeTower(s, w)).toBeNull(); expect(T.upgradeTower(s, w)).toBeNull(); expect(T.upgradeTower(s, w)).toBe('已是最高等級'); expect(T.towerStats('glue', 3).slow).toBeLessThan(0.8);
    const g = s.gold; T.sellTower(s, w); expect(s.gold - g).toBeLessThan(w.spent); expect(s.towers).toHaveLength(0);
  });
  it('獎勵隨難度與評分遞增，每種難度每天領一次，背包滿時不遺失', () => {
    expect(['F', 'C', 'B', 'A', 'S']).toEqual([10, 40, 70, 90, 100].map(T.gradeOf));
    for (const d of T.DIFF_IDS) { const t = (['C', 'B', 'A', 'S'] as const).map((g) => T.TD_REWARDS[d][g]); t.forEach((r, i) => { r.items.forEach(([id]) => expect(isItem(id)).toBe(true)); if (i) { expect(r.xp).toBeGreaterThan(t[i - 1].xp); expect(r.items[0][1]).toBeGreaterThan(t[i - 1].items[0][1]); } }); }
    const s = newSave(); s.inv.forEach((_, i) => { s.inv[i] = newStack('machete'); });
    const out = T.claimTd(s, 'hard', 'S'); if (typeof out === 'string') throw new Error(out);
    expect(out.left).toHaveLength(5); expect(count(out.left, 'skill_book')).toBe(1); expect(T.claimTd(s, 'hard', 'S')).toMatch('今天'); expect(typeof T.claimTd(s, 'easy', 'C')).toBe('object'); expect(T.claimTd(s, 'normal', 'F')).toMatch('未達標');
    s.time += 1440; expect(typeof T.claimTd(s, 'hard', 'B')).toBe('object'); expect(T.recordTd(s, 'hard', 88)).toBe(true); expect(T.recordTd(s, 'hard', 60)).toBe(false); expect(validateSave(s)).toBeNull();
    const old = newSave() as Partial<ReturnType<typeof newSave>>; delete old.td; expect(validateSave(old)).toBeNull(); upgradeSave(old as ReturnType<typeof newSave>); expect(old.td).toEqual({ best: {}, day: {} });
  });
  it('每張地圖：路線相連且終點相同，障礙與加成格不在路上，合理布塔能過普通', () => {
    for (const m of T.MAP_IDS) {
      const d = T.MAPS[m], cells = T.pathCells('normal', m), ways = T.pathsOf('normal', m), ends = ways.map((w) => w.at(-1)!.join());
      expect(new Set(ends).size).toBe(1);
      for (const w of ways) w.slice(1).forEach((p, i) => expect(p[0] === w[i][0] || p[1] === w[i][1]).toBe(true));
      for (const [x, z] of d.block ?? []) { expect(cells.has(`${x},${z}`), `${m} ${x},${z}`).toBe(false); expect(T.canPlace(T.newTd('normal', m), x, z)).toBe(false); }
      for (const [x, z] of d.boost?.cells ?? []) expect(T.canPlace(T.newTd('normal', m), x, z), `${m} ${x},${z}`).toBe(true);
      for (const [x, z] of d.pace?.cells ?? []) expect(cells.has(`${x},${z}`), `${m} ${x},${z}`).toBe(true);
      if (m !== 'meadow') { expect(play('easy', MIX, { map: m }).s.over, m).toBe('won'); expect(play('easy', ['bolt'], { map: m, max: 0 }).s.over).toBe('lost'); }
    }
  });
  it('特殊地形：高台射程、地熱傷害、冰面與泥濘改變速度，多入口輪流出現', () => {
    expect(T.statsAt('desert', { t: 'bolt', lv: 1, x: 4, z: 3 }).range).toBeCloseTo(3.8); expect(T.statsAt('volcano', { t: 'bolt', lv: 1, x: 3, z: 3 }).dmg).toBeCloseTo(16.9); expect(T.statsAt('meadow', { t: 'bolt', lv: 1, x: 3, z: 3 }).dmg).toBe(13);
    expect(T.paceAt('snow', 3, 4)).toBeGreaterThan(1); expect(T.paceAt('swamp', 5, 4)).toBeLessThan(1); expect(T.paceAt('swamp', 0, 2)).toBe(1);
    const s = T.newTd('easy', 'ruins'); T.startWave(s); expect(new Set(s.queue.map((q) => q.p)).size).toBe(2);
  });
  it('推薦地圖每天輪替，代幣多一半', () => {
    expect(new Set([1, 2, 3, 4, 5, 6].map(T.featuredMap)).size).toBe(6);
    const s = newSave(), out = T.claimTd(s, 'normal', 'S', T.featuredMap(1)); if (typeof out === 'string') throw new Error(out); expect(out.reward.items[0]).toEqual(['token', 38]);
  });
});
