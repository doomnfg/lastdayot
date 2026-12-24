import { describe, expect, it } from 'vitest';
import { newSave, validateSave } from '../shared/save.ts';
import { FIVE, hasTier, isFive, PRIZES, tierLocked, tierLv, tierOf, TIERS, toughen } from '../shared/tier.ts';
import { enterZone, openBox, rollLoot } from '../shared/worldgen.ts';
import { ENEMIES, ZONES } from '../shared/zones.ts';
import type { ZoneId } from '../shared/zones.ts';

describe('關卡難易度', () => {
  it('只套用在探索區域；基地地下沿用 1F；每週挑戰固定普通', () => {
    const on = (Object.keys(ZONES) as ZoneId[]).filter(hasTier); for (const z of ['quarry', 'gas', 'hospital', 'cave', 'base'] as const) expect(on).toContain(z);
    for (const z of ['home', 'village', 'forest', 'maze', 'base_b1', 'base_b2'] as const) expect(on).not.toContain(z);
    const s = newSave(); enterZone(s, 'base').tier = 3; expect([tierOf(s, 'base'), tierOf(s, 'base_b2'), tierOf(s, 'home'), tierOf(s, 'gas')]).toEqual([3, 3, 1, 1]);
    s.week = 5; expect(tierOf(s, 'base')).toBe(1);
  });
  it('重生前固定難度，重生後可重選；高難度有等級門檻', () => {
    const s = newSave(); expect(tierLocked(s, 'cave')).toBeNull(); enterZone(s, 'cave').tier = 2; expect(tierLocked(s, 'cave')).toBe(2);
    expect(tierLocked(s, 'cave', 1440)).toBeNull(); s.time += 1441; expect(tierLocked(s, 'cave')).toBeNull(); expect(enterZone(s, 'cave').tier).toBeUndefined();
    for (const z of Object.keys(ZONES) as ZoneId[]) expect(tierLv(z, 3)).toBeGreaterThan(tierLv(z, 2)); expect(tierLv('quarry', 1)).toBe(1);
  });
  it('寶箱：難度愈高，數量與珍貴物資愈多；普通維持原本結果', () => {
    const rich = new Set<string>(PRIZES.map((x) => x[0]).filter((x) => x === 'blueprint' || x === 'skill_book')), avg = TIERS.map((_, t) => { let n = 0, p = 0; for (let i = 0; i < 1500; i++) for (const st of rollLoot('military', i * 7919, true, t)) if (st) { n++; if (rich.has(st.id)) p++; } return [n / 1500, p / 1500]; });
    for (let t = 1; t < 4; t++) expect(avg[t][0]).toBeGreaterThan(avg[t - 1][0]); expect(avg[3][1]).toBeGreaterThan(avg[2][1]); expect(avg[2][1]).toBeGreaterThan(avg[1][1]);
    expect(rollLoot('military', 99)).toEqual(rollLoot('military', 99, true, 1));
  });
  it('存檔保留難度，拒絕錯誤的值', () => {
    const s = newSave(), st = enterZone(s, 'gas'); st.tier = 3; openBox(st, { id: 'b1', t: 'warchest', x: 0, z: 0, rot: 0 } as never, 3); expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
    for (const x of [4, -1, 1.5, '2']) { st.tier = x as number; expect(validateSave(JSON.parse(JSON.stringify(s)))).not.toBeNull(); }
  });
});
it('五星地圖的敵人更耐打、更快、攻擊更頻繁；簡單難度、迷宮、異世界與劇情首領不強化', () => {
  const five = (Object.keys(ZONES) as ZoneId[]).filter(isFive); expect(five.sort()).toEqual(['base', 'base_b1', 'base_b2', 'cave', 'funpark', 'institute', 'island', 'mine_b3', 'prison']);
  const s = newSave(), none = { hp: 1, fast: 1, cd: 1 };
  for (const z of five) for (const t of Object.keys(ZONES[z].enemies) as (keyof typeof ENEMIES)[]) { const q = toughen(s, z, t); expect(q.hp, `${z} ${t}`).toBeGreaterThan(1); expect(q.cd).toBeLessThan(1); expect(q.fast).toBeGreaterThan(1); expect(ENEMIES[t].speed * q.fast).toBeLessThanOrEqual(FIVE.top + 1e-9); }
  expect(toughen(s, 'gas', 'runner')).toEqual(none); expect(toughen(s, 'maze', 'runner')).toEqual(none); expect(toughen(s, 'realm', 'runner')).toEqual(none); expect(toughen(s, 'cave', 'boss', 'plotboss')).toEqual(none);
  enterZone(s, 'base').tier = 0; expect(toughen(s, 'base_b2', 'soldier')).toEqual(none);
});
