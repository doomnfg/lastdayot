import { describe, expect, it } from 'vitest';
import { Nav } from '../client/src/nav.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { BOUND, hallColliders } from '../shared/townmap.ts';
import * as S from '../shared/siege.ts';
import { generate } from '../shared/worldgen.ts';
import { ZONES } from '../shared/zones.ts';

const visit = (story = 2) => { const s = newSave(); s.inv.fill(null); s.player.zone = 'village'; s.time = 1440 * 3 + 600; s.village.story = story; return s; };
const ok = (s: ReturnType<typeof newSave>) => expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();

describe('村莊防衛戰', () => {
  it('每波與每個難度都越來越多，最後一波才有巨屍', () => {
    S.SIEGE.forEach((d, i) => {
      const w = Array.from({ length: d.waves }, (_, k) => S.siegeWave(i, k));
      for (let k = 1; k < w.length; k++) expect(w[k].length).toBeGreaterThan(w[k - 1].length);
      expect(w.map((x) => x.filter((t) => t === 'brute').length)).toEqual(w.map((_, k) => (k === d.waves - 1 ? i : 0)));
      if (i) { expect(w[0].length).toBeGreaterThan(S.siegeWave(i - 1, 0).length); expect(w.at(-1)!.at(-1)).toBe('brute'); }
    });
  });
  it('大門破後，從門外走得到每一棟房屋', () => {
    const w = generate('village', 1), cs = [...w.walls, ...hallColliders(2)].map((r) => ({ ...r, tall: true }));
    for (const h of w.houses!) { const n = new Nav(ZONES.village.half, cs); n.update(h.x, h.z + h.d / 2 + 1); expect(n.near(0, BOUND.s + 5.5, 1)).toBeGreaterThan(0); }
  });
  it('要先完成村長任務並依序解鎖難度，每天只能打一場', () => {
    expect(S.startSiege(visit(1), 0)).toMatch('清出道路');
    const s = visit(); expect(S.startSiege(s, 1)).toMatch('普通'); expect(S.startSiege(s, 0)).toBeNull(); expect(S.startSiege(s, 0)).toMatch('今天'); ok(s);
    S.claimSiege(s, 0, 'C'); s.time += 1440; expect(S.startSiege(s, 2)).toMatch('困難'); expect(S.startSiege(s, 1)).toBeNull(); ok(s);
  });
  it('準備防禦會扣材料，有次數上限，隔天失效', () => {
    const s = visit(); expect(S.prepare(s, 'gate')).toBe('材料不足'); addItem(s.inv, 'plank', 10); addItem(s.inv, 'nails', 15); addItem(s.inv, 'token', 30);
    expect(S.prepare(s, 'gate')).toBeNull(); expect(count(s.inv, 'plank')).toBe(0); expect(S.prepare(s, 'gate')).toMatch('已經');
    expect([S.prepare(s, 'bow'), S.prepare(s, 'bow')]).toEqual([null, null]); expect(S.prepare(s, 'bow')).toMatch('已經'); expect(count(s.inv, 'token')).toBe(14); ok(s);
    s.time += 1440; expect(S.prepared(s, 'bow')).toBe(0);
  });
  it('評分越高獎勵越多；首次獎勵只給一次，最佳評分不會倒退', () => {
    expect([1, 0.9, 0.8, 0.5, 0.2].map(S.siegeGrade)).toEqual(['S', 'S', 'A', 'B', 'C']);
    const s = visit(), a = S.claimSiege(s, 0, 'S'); expect(a.first).toBe(true); expect(count(s.inv, 'skill_book')).toBe(1); expect(s.village.rep).toBe(a.rep);
    const b = S.claimSiege(s, 0, 'C'); expect(b.first).toBe(false); expect(b.rep).toBeLessThan(a.rep); expect(S.siegeBest(s, 0)).toBe('S'); expect(count(s.inv, 'skill_book')).toBe(1); ok(s);
  });
  it('背包滿時獎勵不會遺失', () => {
    const s = visit(); s.inv.forEach((_, i) => { s.inv[i] = newStack('stone', 20); }); const r = S.claimSiege(s, 1, 'A');
    expect(r.left.map((x) => [x!.id, x!.n])).toEqual(r.items);
  });
});
