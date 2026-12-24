import { describe, expect, it } from 'vitest';
import { nextLoop } from '../shared/loop.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { abandon, accept, awaken, has, progress, ready, rise, UNIQUE_IDS, UNIQUES } from '../shared/unique.ts';

describe('獨特技能', () => {
  it('要先接下試煉，接下後的進度才算；一次一個', () => {
    const s = newSave(); expect(accept(s, 'frenzy')).toMatch('等級'); s.player.level = 20; s.stats.kills = 500;
    expect(awaken(s)).toBeNull(); expect(accept(s, 'frenzy')).toBeNull(); expect(progress(s, 'frenzy')).toEqual([0]); expect(accept(s, 'gale')).toMatch('一次');
    s.stats.kills += 79; expect(ready(s)).toBe(false); expect(awaken(s)).toBeNull(); s.stats.kills += 5; expect(progress(s, 'frenzy')).toEqual([80]);
    expect(validateSave(s)).toBeNull(); expect(awaken(s)).toBe('frenzy'); expect(has(s, 'frenzy')).toBe(true); expect(accept(s, 'frenzy')).toMatch('已經'); expect(accept(s, 'mirage')).toBeNull();
    abandon(s); expect(s.uniq!.on).toBeUndefined(); expect(has(s, 'frenzy')).toBe(true); expect(validateSave(s)).toBeNull();
  });
  it('每個試煉都能從零完成', () => {
    for (const id of UNIQUE_IDS) {
      const s = newSave(); s.player.level = 30; expect(accept(s, id)).toBeNull(); expect(ready(s), id).toBe(false);
      s.stats.kills += 200; s.books += 9; s.quests.total += 9; s.stats.crafted.raw_fish = 30; s.stats.visited.forest = 40; s.codex.tally.backstab = 30;
      for (const t of ['runner', 'brute', 'breaker', 'boss', 'butcher', 'titan'] as const) s.codex.kills[t] = 30;
      expect(ready(s), id).toBe(true); expect(awaken(s)).toBe(id); expect(UNIQUES[id].text).toBeTruthy();
    }
  });
  it('不死鳥每個遊戲日一次；輪迴後保留；錯誤資料會被擋下', () => {
    const s = newSave(); expect(rise(s)).toBe(false); s.uniq = { got: ['phoenix'] }; expect(rise(s)).toBe(true); expect(rise(s)).toBe(false); s.time += 1440; expect(rise(s)).toBe(true); expect(validateSave(s)).toBeNull();
    const n = nextLoop(s); expect(has(n, 'phoenix')).toBe(true); expect(rise(n)).toBe(true); expect(validateSave(n)).toBeNull();
    for (const bad of [{ got: ['nope'] }, { got: ['gale', 'gale'] }, { got: [], on: { id: 'gale', from: [1] } }, { got: 1 }, null]) { s.uniq = bad as never; expect(validateSave(s)).toMatch('獨特'); }
  });
});
