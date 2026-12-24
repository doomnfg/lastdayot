import { expect, test } from 'vitest';
import { GENE_STATS, GENE_TIERS, GENES, geneLock, geneUsed, geneValue, useGene } from '../shared/gene.ts';
import { addItem, count } from '../shared/inventory.ts';
import { nextLoop } from '../shared/loop.ts';
import { recipeById } from '../shared/recipes.ts';
import { enterRealm, openRealm, winRealm } from '../shared/realmmap.ts';
import type { RealmGrade } from '../shared/realm.ts';
import { maxHp, maxStamina, useItem } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { bonus } from '../shared/skills.ts';
import { LOOT } from '../shared/zones.ts';

const make = () => { const s = newSave(); s.inv.fill(null); return s; };
test('四種能力都真的提升，存檔合法，輪迴保留', () => {
  const s = make(), hp = maxHp(s), st = maxStamina(s), at = s.player.hp; addItem(s.inv, 'gene1', 4);
  for (const k of GENE_STATS) expect(useGene(s, 1, k)).toEqual({});
  expect([maxHp(s) - hp, maxStamina(s) - st, s.player.hp - at]).toEqual([4, 3, 4]);
  expect(bonus(s, 'melee')).toBeCloseTo(0.01); expect(bonus(s, 'ranged')).toBeCloseTo(0.01); expect(bonus(s, 'swift')).toBeCloseTo(0.005); expect(bonus(s, 'harvest')).toBe(0);
  expect(count(s.inv, 'gene1')).toBe(0); expect(useGene(s, 1, 'power')).toMatch('背包'); expect(validateSave(s)).toBeNull();
  const d = nextLoop(s); expect(d.gene).toEqual(s.gene); expect(d.player.hp).toBe(maxHp(d)); expect(validateSave(d)).toBeNull();
});
test('每一階有終身上限，超過不會消耗；挑戰中不能用', () => {
  const s = make();
  for (const t of [1, 2, 3] as const) { const { id, max } = GENE_TIERS[t]; addItem(s.inv, id, max + 1); for (let i = 0; i < max; i++) expect(typeof useGene(s, t, GENE_STATS[i % 4], () => 1)).toBe('object'); expect(useGene(s, t, 'swift')).toMatch('最多'); expect(count(s.inv, id)).toBe(1); expect(geneUsed(s, t)).toBe(max); }
  expect(validateSave(s)).toBeNull(); const w = make(); w.week = 1; expect(geneLock(w, 1)).toMatch('挑戰');
  const top = (k: keyof typeof GENES) => GENES[k].gain.reduce((a, g, i) => a + g * GENE_TIERS[(i + 1) as 1 | 2 | 3].max, 0); expect(top('vitality')).toBe(140); expect(top('power')).toBeCloseTo(0.36); expect(top('swift')).toBeCloseTo(0.18);
});
test('直接使用不會白白消耗；高級才會天賦突變，只會變好', () => {
  const s = make(); addItem(s.inv, 'gene3', 4); addItem(s.inv, 'gene2', 1); expect(useItem(s, 0)).toMatch('不能使用'); expect(count(s.inv, 'gene3')).toBe(4);
  s.talent.has = { id: 'warlord', g: 'A' }; expect(useGene(s, 2, 'power', () => 0)).toEqual({}); expect(useGene(s, 3, 'power', () => 0.9)).toEqual({}); expect(useGene(s, 3, 'power', () => 0)).toEqual({ up: { id: 'warlord', g: 'S' } });
  s.talent.has = { id: 'warlord', g: 'SSS' }; expect(useGene(s, 3, 'power', () => 0)).toEqual({}); delete s.talent.has; expect(useGene(s, 3, 'power', () => 0)).toEqual({}); expect(geneValue(s, 'power')).toBeCloseTo(0.18);
});
test('輪迴後加成保留、瓶數重新計算，可以一直累加', () => {
  let s = make();
  for (let n = 1; n <= 3; n++) {
    addItem(s.inv, 'gene1', 9); for (let i = 0; i < 8; i++) expect(typeof useGene(s, 1, 'vitality')).toBe('object');
    expect(useGene(s, 1, 'vitality')).toMatch('每次輪迴最多 8 瓶'); expect(geneUsed(s, 1)).toBe(8); expect(geneValue(s, 'vitality')).toBe(32 * n); expect(validateSave(s)).toBeNull();
    s = nextLoop(s); expect(geneUsed(s, 1)).toBe(0); expect(geneValue(s, 'vitality')).toBe(32 * n); expect(s.player.hp).toBe(maxHp(s)); expect(validateSave(s)).toBeNull(); s.inv.fill(null);
  }
  const bad = (f: (d: typeof s) => void) => { const d = structuredClone(s); f(d); return validateSave(d); };
  expect(bad((d) => { d.genePast = [25, 0, 0]; })).toBe('gene 錯誤'); expect(bad((d) => { d.genePast = [0, 0, 0]; })).toBe('gene 錯誤'); expect(bad((d) => { delete d.genePast; })).toBe('gene 錯誤'); expect(bad((d) => { delete d.gene; })).toBe('gene 錯誤');
  expect(nextLoop(make()).genePast).toBeUndefined();
});
test('跑速最多加到 100%，到頂後不能選也不消耗；其他能力不限', () => {
  const s = make(); s.loop = 9; s.gene = { swift: [72, 50, 6] }; s.genePast = [72, 50, 6]; expect(validateSave(s)).toBeNull(); addItem(s.inv, 'gene3', 2); expect(geneValue(s, 'swift')).toBeCloseTo(0.98);
  expect(typeof useGene(s, 3, 'swift', () => 1)).toBe('object'); expect(bonus(s, 'swift')).toBeCloseTo(1); expect(useGene(s, 3, 'swift')).toMatch('上限'); expect(count(s.inv, 'gene3')).toBe(1); expect(typeof useGene(s, 3, 'power', () => 1)).toBe('object');
  s.gene = { swift: [72, 54, 36] }; expect(geneValue(s, 'swift')).toBe(1);
});
test('竄改的資料會被擋下', () => {
  for (const g of [{ power: [9, 0, 0] }, { power: [4, 0, 0], swift: [5, 0, 0] }, { power: [1, 0] }, { luck: [1, 0, 0] }, { power: [0.5, 0, 0] }, { power: [-1, 0, 0] }, [], 3]) { const s = make(); s.gene = g as never; expect(validateSave(s), JSON.stringify(g)).toBe('gene 錯誤'); }
});
test('取得管道：箱子、調製與高等級異世界首領', () => {
  for (const b of ['pharma', 'specimen', 'modcase'] as const) expect(LOOT[b].table.some((x) => x[0] === 'gene1'), b).toBe(true);
  expect(recipeById.get('workbench:gene2')!.cost).toMatchObject({ gene1: 2, rift_shard: 2 }); expect(recipeById.get('workbench:gene3')!.cost).toMatchObject({ gene2: 2, rift_shard: 4 });
  const got = (g: RealmGrade) => { const s = make(); s.player.level = 20; openRealm(s, () => 0.5, g); s.player.zone = s.realm!.now!.z; enterRealm(s); return winRealm(s)!.items.filter(([id]) => id.startsWith('gene')); };
  expect((['D', 'C', 'B', 'A', 'S'] as const).map(got)).toEqual([[], [], [['gene1', 1]], [['gene2', 1]], [['gene3', 1]]]);
});
