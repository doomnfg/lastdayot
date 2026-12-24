import { describe, expect, it } from 'vitest';
import { newSave, validateSave } from '../shared/save.ts';
import { adviseLv, HARSH, hasTier, PRIZES, tierLocked, tierLv, tierOf, TIERS, TOP_SPEED, toughen, UNDER, underLv } from '../shared/tier.ts';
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
it('危險度愈高敵人愈強；低於建議等級更難；簡單只看等級，迷宮、異世界、劇情首領與動物不受影響', () => {
  const s = newSave(), none = { hp: 1, dmg: 1, fast: 1, cd: 1 }; s.player.level = 30;
  for (const k of ['foe', 'boss'] as const) for (let d = 3; d <= 5; d++) { expect(HARSH[d][k].hp).toBeGreaterThan(HARSH[d - 1][k].hp); expect(HARSH[d][k].dmg).toBeGreaterThan(HARSH[d - 1][k].dmg); expect(HARSH[d][k].cd).toBeLessThan(HARSH[d - 1][k].cd); }
  for (const z of Object.keys(ZONES) as ZoneId[]) for (const t of Object.keys(ZONES[z].enemies) as (keyof typeof ENEMIES)[]) { const q = toughen(s, z, t); expect(ENEMIES[t].speed * q.fast, `${z} ${t}`).toBeLessThanOrEqual(Math.max(TOP_SPEED, ENEMIES[t].speed) + 1e-9); expect(q.hp).toBeGreaterThanOrEqual(1); }
  expect(toughen(s, 'gas', 'walker').hp).toBe(2.1); expect(toughen(s, 'base_b2', 'soldier').hp).toBe(2.5); expect(toughen(s, 'forest', 'walker')).toEqual(none);
  for (const [z, t, id] of [['maze', 'runner', ''], ['realm', 'runner', ''], ['village', 'walker', ''], ['cave', 'boss', 'plotboss'], ['quarry', 'boar', '']] as const) { s.player.level = 1; expect(toughen(s, z, t, id)).toEqual(none); }
  expect(underLv(1, 'hospital')).toBeCloseTo(0.24); expect(underLv(5, 'hospital')).toBe(0); expect(underLv(1, 'base')).toBe(UNDER.max); expect(toughen(s, 'hospital', 'walker').hp).toBeCloseTo(1.7 * 1.24);
  enterZone(s, 'base').tier = 0; expect(toughen(s, 'base_b2', 'soldier')).toEqual({ ...none, hp: 1.6, dmg: 1.6 });
  for (const z of Object.keys(ZONES) as ZoneId[]) expect(adviseLv(z)).toBeGreaterThanOrEqual(ZONES[z].lv ?? 1);
});
