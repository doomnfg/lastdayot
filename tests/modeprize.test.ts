import { describe, expect, it } from 'vitest';
import { ACHS } from '../shared/codex.ts';
import { ITEMS } from '../shared/items.ts';
import { validLook } from '../shared/look.ts';
import { nextLoop } from '../shared/loop.ts';
import { gainMastery, masteryOf, STEPS } from '../shared/mastery.ts';
import { BANDS, bandOf, claimMode, prizesOf, studyList, studyOwed, takeStudy } from '../shared/modeprize.ts';
import { cartPower, DEPTHS, depthText, EXPRESS, expressPower, flamePower, MODE_IDS, modeGot, SOUVENIR, souvenirWon, topOf, wearSouvenir, wearsSouvenir } from '../shared/modes.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { TITLES } from '../shared/title.ts';

const hero = (lv: number) => { const s = newSave(); s.player.level = lv; s.job = 'warrior'; return s; };
const ok = (s: ReturnType<typeof newSave>) => validateSave(JSON.parse(JSON.stringify(s)));
describe('長局模式的每週獎勵', () => {
  it('等級分四檔，金幣是基準的 1～4 倍', () => {
    expect([1, 19, 20, 39, 40, 59, 60, 68].map(bandOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    for (const id of MODE_IDS) {
      const all = BANDS.map((_, b) => prizesOf(id, b)); expect(all[0].map((t) => t.d)).toEqual(DEPTHS[id]);
      all[0].forEach((t, i) => { expect(t.items[0][0]).toBe('token'); for (let b = 1; b < 4; b++) expect(all[b][i].items[0][1]).toBe(t.items[0][1] * (b + 1)); });
    }
    expect(prizesOf('flame', 3).slice(0, 6).map((t) => t.items[0][1])).toEqual([60, 120, 200, 280, 440, 800]);
  });
  it('物品都存在，沒有異界強化卷軸、門禁卡與武器', () => {
    for (const id of MODE_IDS) for (let b = 0; b < 4; b++) for (const t of prizesOf(id, b)) for (const [k, n] of t.items) {
      expect(ITEMS).toHaveProperty(k); expect(n).toBeGreaterThan(0); expect(ITEMS[k].name).not.toMatch(/強化卷軸|門禁卡/); for (const no of ['equip', 'gun', 'dmg']) expect(ITEMS[k], k).not.toHaveProperty(no);
    }
  });
  it('同一階每週只領一次；先領過的不補差額，升級或改版後也不重領', () => {
    const s = hero(10); claimMode(s, 5, 'flame', 7); s.player.level = 68;
    expect(claimMode(s, 5, 'flame', 7)).toEqual([]); expect(studyOwed(s)).toEqual([]);
    expect(claimMode(s, 5, 'flame', 10).find(([k]) => k === 'token')![1]).toBe(440); expect(studyOwed(s)).toEqual([30]);
    expect(claimMode(s, 6, 'flame', 1).find(([k]) => k === 'token')![1]).toBe(60); expect(modeGot(s, 6, 'flame')).toBe(1); expect(ok(s)).toBeNull();
    // 改版前領滿六階的存檔：只能領新的深層階段
    const old = hero(68); old.modes = { week: 5, got: { flame: 6, express: 6, cart: 6 }, best: { flame: 16, express: 6, cart: 12 } }; expect(ok(old)).toBeNull();
    expect(claimMode(old, 5, 'flame', 16)).toEqual([]); expect(claimMode(old, 5, 'express', 6)).toEqual([]);
    expect(claimMode(old, 5, 'flame', 20).find(([k]) => k === 'token')![1]).toBe(1040); expect(old.modes!.got).toEqual({ flame: 7, express: 6, cart: 6 });
  });
  it('寶石種類隨機，不固定紅寶石', () => {
    const got = new Set<string>(); for (let i = 0; i < 80; i++) for (const [k] of claimMode(hero(68), 5, 'flame', 1)) got.add(k);
    got.delete('token'); expect(got.size).toBe(5); for (const k of got) expect(k).toMatch(/2$/);
  });
  it('熟練度記著等玩家選；選過才移除', () => {
    const s = hero(68); claimMode(s, 5, 'flame', 10); expect(studyOwed(s)).toEqual([15, 30]); expect(ok(s)).toBeNull();
    const id = studyList(s)[0], was = masteryOf(s, id).n; expect(takeStudy(s, null).err).toBeTruthy(); expect(takeStudy(s, 'nope' as never).err).toBeTruthy(); expect(studyOwed(s)).toHaveLength(2);
    expect(takeStudy(s, id).gain!.add).toBe(15); expect(masteryOf(s, id).n).toBe(was + 15); expect(studyOwed(s)).toEqual([30]);
    takeStudy(s, id); expect(s.modes!.owe).toBeUndefined(); expect(takeStudy(s, id).err).toBeTruthy(); expect(ok(s)).toBeNull();
  });
  it('技能都滿級或沒有職業時換成異界結晶', () => {
    const s = hero(68); for (const id of studyList(s)) gainMastery(s, id, STEPS.at(-1)!);
    expect(studyList(s)).toEqual([]); const base = prizesOf('flame', 3).slice(0, 5).flatMap((t) => t.items).filter(([k]) => k === 'rift_shard').reduce((a, [, n]) => a + n, 0);
    expect(claimMode(s, 5, 'flame', 10).find(([k]) => k === 'rift_shard')![1]).toBe(base + 9); expect(studyOwed(s)).toEqual([]);
    const t = newSave(); t.player.level = 68; claimMode(t, 5, 'cart', 8); expect(studyOwed(t)).toEqual([]);
    const u = hero(68); claimMode(u, 5, 'flame', 5); for (const id of studyList(u)) gainMastery(u, id, STEPS.at(-1)!);
    expect(takeStudy(u, null).items).toEqual([['rift_shard', 3]]);
  });
});
describe('深層階段與紀念外觀', () => {
  it('難度一路提升，沒有突然變簡單', () => {
    for (let n = 1; n < 30; n++) { expect(flamePower(n + 1, false).hp).toBeGreaterThan(flamePower(n, false).hp); expect(cartPower(n + 1, false).dmg).toBeGreaterThan(cartPower(n, false).dmg); }
    expect(expressPower(EXPRESS.far + 1, true).hp).toBeGreaterThan(expressPower(EXPRESS.stops + 1, true).hp); expect(topOf('express')).toBe(EXPRESS.far + 1);
    expect([5, 6, 8, 10].map((n) => depthText('express', n))).toEqual(['5 站', '終點獲勝', '遠荒第 2 站', '遠荒決戰獲勝']);
  });
  it('達到最高階才能穿；沒達成的存檔會被擋下', () => {
    for (const id of MODE_IDS) {
      const s = hero(30); expect(wearSouvenir(s, id)).toBe(false); claimMode(s, 5, id, topOf(id)); expect(souvenirWon(s, id)).toBe(true);
      expect(wearSouvenir(s, id)).toBe(true); expect(wearsSouvenir(s, id)).toBe(true); expect(validLook(s.look!)).toBe(true); expect(ok(s)).toBeNull();
      const d = nextLoop(s); expect(wearsSouvenir(d, id)).toBe(true); expect(ok(d)).toBeNull(); expect(claimMode(d, 5, id, topOf(id))).toEqual([]);
      const bad = structuredClone(s); delete bad.modes; expect(ok(bad)).toBeTruthy(); wearSouvenir(s, id); expect(wearsSouvenir(s, id)).toBe(false);
    }
  });
  it('專屬稱號對應最高階，而且沒有戰鬥加成', () => {
    const fight = ['melee', 'ranged', 'guard', 'vitality', 'cool', 'slayer', 'elite', 'regen', 'swift', 'maze'];
    for (const [id, a] of [['flame', 'flame3'], ['express', 'express3'], ['cart', 'cart2']] as const) {
      const d = ACHS.find((x) => x.id === a)!; expect(d.title).toBe(SOUVENIR[id].title); const s = hero(30); expect(d.val(s)).toBeLessThan(d.n); claimMode(s, 5, id, topOf(id)); expect(d.val(s)).toBeGreaterThanOrEqual(d.n);
      for (const k of Object.keys(TITLES[a])) expect(fight).not.toContain(k);
    }
  });
});
