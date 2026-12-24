import { describe, expect, it } from 'vitest';
import { newStack } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { worth } from '../shared/market.ts';
import { RECIPES } from '../shared/recipes.ts';
import { guardOf } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { setBonus } from '../shared/sets.ts';
import { enterZone, generate, mineTo, SHAFT } from '../shared/worldgen.ts';
import { outdoor } from '../shared/weather.ts';
import { MAP_IDS, MINE, NODES, toolText, ZONES } from '../shared/zones.ts';

describe('廢棄礦坑', () => {
  it('只有 B1 在世界地圖上，豎井逐層相連', () => {
    expect(MAP_IDS).toContain('mine'); expect(MAP_IDS).not.toContain('mine_b2'); expect(MAP_IDS).not.toContain('mine_b3');
    expect([mineTo('mine', 'up'), mineTo('mine', 'down'), mineTo('mine_b2', 'up'), mineTo('mine_b2', 'down'), mineTo('mine_b3', 'up'), mineTo('mine_b3', 'down')]).toEqual([null, 'mine_b2', 'mine', 'mine_b3', 'mine_b2', null]);
    expect(mineTo('hospital', 'up')).toBeNull();
    expect(MINE.map((z) => generate(z, 5).stairs!.map((x) => x.k))).toEqual([['down'], ['up', 'down'], ['up']]);
    expect(generate('cave', 5).stairs).toBeUndefined();
    for (const z of MINE) expect(outdoor(z)).toBe(false);
  });
  it('礦脈數量照設定生成，井口旁沒有礦脈、箱子或敵人擋住', () => {
    for (const z of MINE) for (let i = 1; i <= 40; i++) {
      const w = generate(z, i), want = Object.values(ZONES[z].nodes).reduce((a, b) => a + b, 0);
      expect(w.nodes.length, `${z} ${i}`).toBe(want);
      for (const q of w.stairs!) for (const o of [...w.nodes, ...w.boxes, ...w.enemies]) expect(Math.hypot(o.x - q.x, o.z - q.z), `${z} ${i}`).toBeGreaterThan(2.6);
      expect(new Set([...w.nodes, ...w.boxes, ...w.enemies].map((o) => o.id)).size).toBe(w.nodes.length + w.boxes.length + w.enemies.length);
    }
    expect(SHAFT.up.z).toBeGreaterThan(SHAFT.down.z);
  });
  it('愈深的金屬需要愈好的鎬子，而且每一級鎬子都能用前一級挖得到的材料做出來', () => {
    expect([NODES.iron.need ?? 1, NODES.copper.need ?? 1, NODES.silver.need, NODES.titan.need, NODES.meteor.need]).toEqual([1, 1, 2, 3, 4]);
    expect([toolText(NODES.tree), toolText(NODES.rock), toolText(NODES.silver), toolText(NODES.titan), toolText(NODES.meteor)]).toEqual(['斧頭', '鎬子', '鐵鎬以上的鎬子', '精鐵鎬以上的鎬子', '鈦鎬']);
    const ORES = ['copper', 'silver', 'titan', 'meteor'] as const, needs = (id: string, seen = new Set<string>()): number => {
      const ore = ORES.find((o) => id === `${o}_ore`); if (ore) return NODES[ore].need ?? 1;
      if (seen.has(id)) return 0; seen.add(id);
      const r = RECIPES.find((x) => x.out === id && x.at !== 'garden'); return r ? Math.max(0, ...Object.keys(r.cost).map((k) => needs(k, seen))) : 0;
    };
    for (const [id, pw] of [['iron_pickaxe', 2], ['steel_pickaxe', 3], ['titan_pickaxe', 4]] as const) { expect(item(id).tool).toEqual({ kind: 'pick', power: pw }); expect(needs(id)).toBeLessThan(pw); }
    expect(needs('meteor_vest')).toBe(4);
  });
  it('合金防具放寬減傷上限，套裝加成照件數生效', () => {
    const wear = (k: string) => [newStack(`${k}_helmet`), newStack(`${k}_vest`), newStack(`${k}_boots`), null, newStack(`${k}_gloves`), null, null];
    expect(guardOf(wear('titan'))).toBeCloseTo(0.64); expect(guardOf(wear('meteor'))).toBeCloseTo(0.68);
    expect(setBonus(wear('titan'))).toMatchObject({ speed: 0.05, melee: 0.15, ranged: 0.15 }); expect(setBonus(wear('meteor')).guard).toBeCloseTo(0.18);
    expect(setBonus([newStack('meteor_helmet'), newStack('titan_vest')])).toMatchObject({ guard: 0, melee: 0 });
  });
  it('可以交易、可以存檔', () => {
    for (const id of ['copper_bar', 'silver_bar', 'titan_bar', 'meteor_bar', 'meteor_sword', 'titan_pickaxe']) expect(worth(id)).toBeGreaterThan(0);
    expect(worth('meteor_bar')).toBeGreaterThan(worth('titan_bar')); expect(worth('titan_bar')).toBeGreaterThan(worth('silver_bar'));
    const s = newSave(); s.player.zone = 'mine_b3'; enterZone(s, 'mine_b3', 4); s.equip[1] = newStack('meteor_vest'); s.inv[0] = newStack('titan_pickaxe'); expect(validateSave(s)).toBeNull();
  });
});
