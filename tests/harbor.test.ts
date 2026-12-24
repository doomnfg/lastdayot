import { describe, expect, it, test } from 'vitest';
import * as D from '../shared/depot.ts';
import * as DR from '../shared/dream.ts';
import * as F from '../shared/fisher.ts';
import { biteDelay, catchFish, haulOf, logFish, rareMul, SEA_FISH, seaKinds } from '../shared/fishing.ts';
import { rumor } from '../shared/inn.ts';
import { count, newStack } from '../shared/inventory.ts';
import { validateSave, newSave } from '../shared/save.ts';
import { bonus } from '../shared/skills.ts';
import { pay, pooled, stock } from '../shared/stock.ts';
import { arrival, generate, seaAt, seaGap } from '../shared/worldgen.ts';

const inVillage = (token = 100) => { const s = newSave(); s.player.zone = 'village'; s.inv.fill(null); s.inv[0] = newStack('token', token); return s; };
const chest = (s: ReturnType<typeof newSave>, id: string, n: number) => { const box = Array(20).fill(null); box[0] = newStack(id as 'wood', n); const b = { id: s.nextId++, t: 'chest' as const, x: 0, z: 0, dir: 0 as const, tier: 0 as const, hp: 100, box }; s.builds.push(b); return b; };

describe('漁港', () => {
  it('敵人、箱子與入口都不在海裡，岸邊碰得到水', () => {
    for (let seed = 1; seed < 30; seed++) {
      const w = generate('harbor', seed);
      for (const o of [...w.enemies, ...w.boxes, ...w.nodes, arrival('harbor')]) expect(seaGap(w, o.x, o.z), `${seed} ${'id' in o ? o.id : '入口'}`).toBeGreaterThan(0);
      expect(w.enemies.filter((e) => e.t === 'kraken')).toHaveLength(1);
    }
    const w = generate('harbor', 1), q = seaAt(w, -5, 8); expect(seaGap(w, -5, 8)).toBeLessThan(1.4); expect(seaGap(w, q.x, q.z)).toBe(0); expect(seaGap(generate('forest', 1), 0, 0)).toBe(Infinity);
  });
  it('海釣：魚餌與深海釣竿讓稀有魚加倍，燈籠魚夜裡較多；紀錄每種海魚', () => {
    expect(rareMul('tuna', { bait: true, deep: true })).toBe(4); expect(rareMul('lanternfish', { night: true })).toBe(4); expect(rareMul('mackerel', { bait: true, deep: true })).toBe(1);
    expect(biteDelay(0.5, true)).toBeCloseTo(biteDelay(0.5) * 0.6); expect(haulOf({}).some((x) => x[0] === 'mackerel')).toBe(false);
    for (let i = 0; i < 100; i++) expect(['mackerel', 'squid', 'grouper', 'tuna', 'lanternfish', 'coelacanth', 'saury', 'octopus', 'puffer', 'lobster', 'rope', 'scrap', 'empty_bottle', 'token', 'parts']).toContain(catchFish(i / 100, 0.5, { sea: true }).id);
    const s = newSave(); expect(logFish(s, 'rope', 2)).toBe(false); for (const id of SEA_FISH) { expect(logFish(s, id, 1)).toBe(true); expect(logFish(s, id, 1)).toBe(false); }
    expect(seaKinds(s)).toBe(SEA_FISH.length); expect(s.stats.crafted.raw_fish).toBe(SEA_FISH.length * 2); expect(validateSave(s)).toBeNull();
  });
});
test('漁販：每日限量收購，全部賣出，釣具依聲望販售', () => {
  const s = inVillage(0); s.inv[0] = newStack('mackerel', 20); s.inv[1] = newStack('coelacanth', 2);
  const price = F.fishPrice(s, F.FISH_BUYS[1]), r = F.sellAllFish(s); expect(r.token).toBe(price * 5 + 45); expect(count(s.inv, 'mackerel')).toBe(5); expect(count(s.inv, 'coelacanth')).toBe(1);
  expect(F.sellFish(s, 1)).toMatch('收夠'); expect(F.sellAllFish(s).err).toMatch('沒有'); expect(F.buyTackle(s, 0)).toBeNull(); expect(count(s.inv, 'bait')).toBe(5); expect(F.buyTackle(s, 3)).toMatch('聲望');
  s.time += 1440; expect(F.buysLeft(s, F.FISH_BUYS[1])).toBe(5); expect(validateSave(s)).toBeNull();
});
test('村莊倉庫：租用期間在村莊可用家裡的材料，到期或離開就不行', () => {
  const s = inVillage(); chest(s, 'plank', 30); expect(pooled(s)).toBe(false); expect(stock(s, 'plank')).toBe(0);
  expect(D.rentDepot(s)).toBeNull(); expect(count(s.inv, 'token')).toBe(88); expect(stock(s, 'plank')).toBe(30); expect(pay(s, { plank: 10 })).toBe(true); expect(D.depotBoxes(s)[0].box![0]!.n).toBe(20); expect(validateSave(s)).toBeNull();
  s.player.zone = 'forest'; expect(pooled(s)).toBe(false); s.player.zone = 'village';
  for (let i = 0; i < 3; i++) expect(D.rentDepot(s)).toBeNull(); expect(D.depotLeft(s)).toBeCloseTo(28); expect(D.rentDepot(s)).toMatch('28');
  s.time += 28 * 1440; expect(D.depotLeft(s)).toBe(0); expect(stock(s, 'plank')).toBe(0);
});
test('夢境：增益持續一天，不連續重複，主線限定的夢只在該主線出現', () => {
  const s = newSave(); expect(DR.sleepDream(s, () => 0.99)).toBeNull();
  for (let i = 0; i < 200; i++) { const last = s.dream?.id, r = Math.random, d = DR.sleepDream(s, () => r() * DR.DREAM_CHANCE)!; expect(d.plot === undefined || d.plot === s.plot?.id).toBe(true); expect(s.dream!.id).not.toBe(last); }
  s.dream = { id: 0, until: Math.round(s.time) + 1440 }; const on = bonus(s, 'swift'); expect(validateSave(s)).toBeNull(); s.time += 1441; expect(DR.dreamOf(s)).toBeNull(); expect(on - bonus(s, 'swift')).toBeCloseTo(0.08);
  s.dream = { id: 99, until: 1 }; expect(validateSave(s)).toMatch('夢境'); expect(rumor(newSave()).length).toBeGreaterThan(5);
});
