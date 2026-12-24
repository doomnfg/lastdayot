import { expect, test } from 'vitest';
import { capture, decode, encode, lackOf, planCost, rebuild } from '../shared/plans.ts';
import { BUILDS } from '../shared/recipes.ts';
import type { BuildType } from '../shared/recipes.ts';
import { addItem, count } from '../shared/inventory.ts';
import { buildHp, fixCost, nextTier, repairAll, STEEL_LV, upgradeBuild } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';

const setup = (t: BuildType, tier: 0 | 1 | 2 = 0) => {
  const s = newSave(); s.player.level = STEEL_LV; s.inv.fill(null);
  const b: Building = { id: s.nextId++, t, x: 0, z: 0, dir: 0, tier, hp: 0 }; b.hp = buildHp(b); s.builds.push(b); return { s, b };
};
const give = (s: ReturnType<typeof newSave>, c: object) => { for (const [id, n] of Object.entries(c)) addItem(s.inv, id as 'wood', n as number); };

test('牆與門可升到鐵造，材料扣對、耐久 1／3／6 倍', () => {
  for (const t of ['wall', 'door'] as const) {
    const { s, b } = setup(t), base = BUILDS[t].hp;
    expect(upgradeBuild(s, b)).toBe('材料不足'); give(s, BUILDS[t].upgrade!); expect(upgradeBuild(s, b)).toBeNull(); expect([b.tier, b.hp]).toEqual([1, base * 3]);
    give(s, BUILDS[t].steel!); s.player.level = STEEL_LV - 1; expect(upgradeBuild(s, b)).toMatch('需要等級 12'); expect(b.tier).toBe(1);
    s.player.level = STEEL_LV; expect(upgradeBuild(s, b)).toBeNull(); expect([b.tier, b.hp, s.inv.every((x) => !x)]).toEqual([2, base * 6, true]);
    expect(upgradeBuild(s, b)).toBe('已是最高等級'); expect(nextTier(b)).toBeNull(); expect(validateSave(s)).toBeNull();
  }
});
test('地板只有兩級，其他設施不能升級；存檔會拒絕不存在的等級', () => {
  const { s, b } = setup('floor'); give(s, { brick: 9 }); expect(upgradeBuild(s, b)).toBeNull(); expect(upgradeBuild(s, b)).toBe('已是最高等級');
  b.tier = 2; expect(validateSave(s)).toBe('builds 內容錯誤'); expect(upgradeBuild(s, setup('bed').b)).toBe('無法升級');
});
test('鐵造用鐵錠修補', () => {
  const { s, b } = setup('wall', 2); b.hp = 10; expect(fixCost(b)).toEqual({ iron_bar: 1 }); expect(repairAll(s).left).toBe(1); give(s, { iron_bar: 1 }); expect(repairAll(s).fixed).toEqual([b]); expect(b.hp).toBe(720);
});
test('藍圖記得鐵造：代碼來回不變，重建時一路升到第三級', () => {
  const { s, b } = setup('floor'); s.builds.push({ ...b, id: s.nextId++, t: 'wall', tier: 2, c: 3 }, { ...b, id: s.nextId++, t: 'door', dir: 1, tier: 2 });
  const list = capture(s.builds); expect(decode(encode(list))).toEqual(list); s.builds.splice(1);
  const cost = planCost(s, list); expect(cost).toEqual({ wood: 12, brick: 9, iron_bar: 10, scrap: 3, parts: 1 });
  give(s, cost); expect(rebuild(s, list).left).toBe(0); expect(s.builds.map((x) => x.tier)).toEqual([0, 2, 2]); expect(s.inv.every((x) => !x)).toBe(true); expect(lackOf(s, list)).toEqual([]);
  s.builds[1].tier = 1; expect(planCost(s, list)).toEqual({ iron_bar: 4, scrap: 3 }); give(s, { iron_bar: 4 }); expect(rebuild(s, list)).toMatchObject({ left: 1, why: '材料不足' }); expect(count(s.inv, 'iron_bar')).toBe(4);
});
