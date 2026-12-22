import { describe, expect, it } from 'vitest';
import { count, newStack } from '../shared/inventory.ts';
import { isItem } from '../shared/items.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import * as T from '../shared/td.ts';

/** 自動玩家：在覆蓋路線最多的格子蓋塔，錢夠就升級；mix 為蓋塔順序 */
export function play(diff: T.Diff, mix: T.TowerType[], opt: { early?: boolean; max?: number } = {}) {
  const s = T.newTd(diff), path = [...T.pathCells(diff)].map((c) => c.split(',').map(Number)), end = T.pathLength(diff);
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
});
