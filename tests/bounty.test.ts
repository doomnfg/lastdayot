import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import * as B from '../shared/bounty.ts';
import { ACHS } from '../shared/codex.ts';
import { foePower } from '../shared/difficulty.ts';
import { putChest } from '../shared/bosschest.ts';
import { rareArms } from '../shared/guns.ts';
import { newStack } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { GUARD_CAP } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { titleText } from '../shared/title.ts';
import { toughen } from '../shared/tier.ts';
import { generate } from '../shared/worldgen.ts';
import { ENEMIES, isBoss, MAP_IDS } from '../shared/zones.ts';

const LVS = [1, 8, 25, 60], hero = (lv: number, day = 3) => { const s = newSave(); s.time = day * 1440 + 720; s.player.level = lv; B.refreshBounty(s); return s; };
test('加入四、五星後，前三張的抽取結果和改版前完全相同', () => {
  const low: B.Bounty[][] = []; for (let d = 0; d < 400; d++) for (const lv of LVS) low.push(B.bountiesOf(d, lv).slice(0, 3));
  expect(createHash('sha1').update(JSON.stringify(low)).digest('hex').slice(0, 16)).toBe('a1d03c413a8f153d'); // 由 0.95.0 的程式算出
});
test('四、五星：地點不重複、可以重複前往，特性組合合理，五星有稱號與新特性', () => {
  const seen = new Set<string>();
  for (let d = 0; d < 300; d++) for (const lv of LVS) {
    const l = B.bountiesOf(d, lv); expect(new Set(l.map((b) => b.z)).size).toBe(5); expect(new Set(l.map((b) => b.name)).size).toBe(5);
    for (const b of l.slice(3)) {
      expect(MAP_IDS).toContain(b.z); expect(['maze', 'realm', 'abyss', 'island', 'festhall']).not.toContain(b.z); expect(isBoss(b.t)).toBe(false);
      const t = b.traits; seen.add(`${b.stars}${[...t].sort()}`); expect(new Set(t).size).toBe(b.stars - 1); expect(t).toContain('pack');
      expect(t.includes('iron') && t.includes('leech')).toBe(false); expect(['swift', 'rage', 'might'].every((x) => t.includes(x as B.TraitId))).toBe(false);
    }
    expect(l[3].wake).toBeUndefined(); expect(l[4].epithet).toBeTruthy(); expect(B.WAKES[l[4].wake!].move.dmg).toBeLessThan(1.2);
  }
  expect(seen.size).toBeGreaterThan(10);
});
test('四、五星的傷害：同等級滿血不會被一擊打倒，後期減傷 80% 仍有威脅', () => {
  for (const lv of [25, 40, 60, 99]) for (let d = 0; d < 120; d++) for (const b of B.bountiesOf(d, lv).slice(3)) {
    if (lv < B.STARS[b.stars - 1].lv) continue;
    const s = hero(lv), base = ENEMIES[b.t].dmg, hp = 100 + (lv - 1) * 3, pow = b.dmg * toughen(s, b.z, b.t).dmg * foePower(s).dmg, hit = B.capHit(lv, base, pow, b.stars as 4 | 5) * base;
    expect(hit * 1.2 * 1.15).toBeLessThan(hp); // 夜晚再加招式倍率
    expect(hit * (1 - GUARD_CAP)).toBeGreaterThan(hp * 0.06); // 減傷到頂，十多下就會倒
  }
});
test('等級不足時看得到但接不了；開放後可以接，位置不在上鎖的房間', () => {
  const s = hero(24); expect(s.bounty!.list).toHaveLength(5); expect(B.starLock(s, B.bountyOf(s.bounty!.list[3]))).toBe('等級 25 開放'); expect(B.takeBounty(s, 3)).toBe('等級 25 開放'); expect(s.bounty!.list[3].on).toBe(false);
  s.player.level = 25; expect(B.takeBounty(s, 3)).toBeNull(); expect(B.takeBounty(s, 4)).toBe('等級 40 開放'); s.player.level = 40; expect(B.takeBounty(s, 4)).toBeNull(); expect(validateSave(s)).toBeNull();
  for (let d = 0; d < 40; d++) { const t = hero(45, d), b = B.bountyOf(t.bounty!.list[4]), w = generate(b.z, d * 7 + 1), p = B.bountySpot(t, 4, w); expect(p.x || p.z).toBeTruthy(); for (const l of w.locks ?? []) expect(p.x > l.room[0] && p.x < l.room[2] && p.z > l.room[1] && p.z < l.room[3]).toBe(false); }
});
test('舊存檔只有三張：仍然有效，當天補上兩張，已接下的不變', () => {
  const s = hero(30); s.bounty!.list.length = 3; B.takeBounty(s, 1); const was = structuredClone(s.bounty!.list); expect(validateSave(s)).toBeNull();
  expect(B.refreshBounty(s)).toBe(false); expect(s.bounty!.list.slice(0, 3)).toEqual(was); expect(s.bounty!.list).toHaveLength(5); expect(validateSave(s)).toBeNull();
  s.bounty!.list.length = 3; s.time += 1440; expect(B.refreshBounty(s)).toBe(true); expect(s.bounty!.list).toHaveLength(5); expect(s.bounty!.list[1]).toEqual(was[1]); expect(validateSave(s)).toBeNull();
  s.bounty!.list.length = 4; expect(validateSave(s)).toBe('賞金錯誤');
});
test('結案次數、成就、寶箱與徽章商店', () => {
  const s = hero(45); for (const i of [0, 3, 4]) { B.takeBounty(s, i); B.beatBounty(s, i); } expect(s.bounty).toMatchObject({ total: 3, hi: 2, top: 1 }); expect(validateSave(s)).toBeNull();
  s.time += 1440; B.refreshBounty(s); expect(s.bounty).toMatchObject({ total: 3, hi: 2, top: 1 });
  for (const id of ['bounty3', 'bounty4']) { expect(ACHS.find((a) => a.id === id)?.title).toBeTruthy(); expect(titleText(id)).toBeTruthy(); }
  const l = B.bountiesOf(3, 45); expect(l.map((b) => b.reward)).toEqual([{ badge: 2, token: 12 }, { badge: 4, token: 24 }, { badge: 7, token: 45 }, { badge: 12, token: 80 }, { badge: 20, token: 150 }]);
  expect(rareArms().every((id) => !item(id).weapon!.ammo || id === 'bow')).toBe(true); // 五星的稀有裝備不會是槍
  const c = putChest(s, 'mutant', [newStack('token', 150)], 1, 1)!; c.star = 5; expect(validateSave(s)).toBeNull(); (c as { star: number }).star = 3; expect(validateSave(s)).toBeTruthy();
  expect(B.BADGE_SHOP.slice(0, 5).map((o) => [o.id, o.cost])).toEqual([['blueprint', 3], ['skill_book', 6], ['rift_shard', 6], ['gene1', 8], ['hunter_blade', 40]]);
  expect(B.BADGE_SHOP.some((o) => o.id === 'star_scroll')).toBe(false); expect(B.BADGE_SHOP.find((o) => o.id === 'gene2')?.cost).toBe(20);
});
