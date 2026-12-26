import { describe, expect, it } from 'vitest';
import { beastLock, beastOf } from '../shared/beast.ts';
import { bedOf, bedOwner, bedText, giveBed, leaveBed, makeRoom, ME, ownBed } from '../shared/beds.ts';
import { recruit } from '../shared/crew.ts';
import { addItem } from '../shared/inventory.ts';
import { comfort, MOOD, moodHour, moodWhy } from '../shared/mood.ts';
import { demolish, moveBuild } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building, SaveData } from '../shared/save.ts';

/** n 張床；who 為同伴的編號，100 起是獸人 */
const home = (n: number, ...who: number[]) => {
  const s = newSave(); s.nextId = 900; s.builds = Array.from({ length: n }, (_, i) => ({ id: 10 + i, t: 'bed', x: i * 2, z: 3, dir: 0, tier: 0, hp: 100 }) as Building);
  s.crew = who.map((x) => ({ id: 100 + x, who: x, job: 'gather', food: 80, last: s.time })); return s;
};
const got = (s: SaveData) => s.crew.map((w) => bedOf(s, w)), bed = (s: SaveData, i: number) => s.builds[i];
describe('床位', () => {
  it('公用床先留給玩家，再依倖存者、獸人的入隊順序', () => {
    expect(got(home(0, 100, 0))).toEqual([null, null]); expect(got(home(2, 100, 0))).toEqual([null, 'share']); expect(got(home(3, 101, 100, 0))).toEqual(['share', null, 'share']);
    expect(got(home(10, 0, 1, 2, 3, 100, 101, 102, 103, 104)).every(Boolean)).toBe(true); expect(got(home(9, 0, 1, 2, 3, 100, 101, 102, 103, 104)).at(-1)).toBeNull();
    const s = home(2, 0, 100); giveBed(s, bed(s, 0), ME); expect(got(s)).toEqual(['share', null]);
  });
  it('一人一張：指定、交換、改給別人與改回公用床', () => {
    const s = home(3, 0, 100); expect(giveBed(s, bed(s, 0), 200)).toContain('指定給貓女'); expect(bedOwner(s, bed(s, 0))).toBe('貓女・米菈'); expect(bedOf(s, s.crew[1])).toBe('own'); expect(bedText(s, s.crew[1])).toContain('1 號');
    giveBed(s, bed(s, 1), 100); expect(giveBed(s, bed(s, 0), 100)).toContain('交換'); expect([bed(s, 0).by, bed(s, 1).by]).toEqual([100, 200]);
    expect(giveBed(s, bed(s, 2), 200)).toContain('2 號床改成公用床'); expect(bed(s, 1).by).toBeUndefined(); expect(giveBed(s, bed(s, 2), ME)).toContain('改睡公用床'); expect(ownBed(s, 200)).toBeNull();
    const one = home(1, 100); giveBed(one, bed(one, 0), 200); expect(giveBed(one, bed(one, 0), ME)).toContain('暫時沒有床');
    expect(validateSave(s)).toBeNull(); giveBed(s, bed(s, 2), null); expect(bed(s, 2).by).toBeUndefined();
  });
  it('搬床跟著走；拆除與離隊時清除', () => {
    const s = home(3, 0, 100); giveBed(s, bed(s, 0), 200); giveBed(s, bed(s, 1), 100); expect(moveBuild(s, bed(s, 0), 8, 8, 0)).toBeNull(); expect(ownBed(s, 200)).toMatchObject({ x: 8, z: 8 });
    expect(demolish(s, bed(s, 0))).toBeNull(); expect(ownBed(s, 200)).toBeNull(); leaveBed(s, 100); s.crew.shift(); expect(s.builds.some((b) => b.by !== undefined)).toBe(false); expect(validateSave(s)).toBeNull();
  });
  it('獸人有床時心情目標 +10，沒床不受懲罰；契約仍受上限；舒適度不算獸人', () => {
    const s = home(2, 0, 100), w = s.crew[1], why = () => moodWhy(s, w, []).reduce((a, [, n]) => a + n, 0), was = why(); expect(comfort(s)).toBe(10); expect(moodWhy(s, w, []).some(([t]) => t.includes('有自己的床'))).toBe(false);
    giveBed(s, bed(s, 1), 200); expect(why()).toBe(was + MOOD.bed); expect(moodWhy(s, w, []).some(([t]) => t === '有自己的床')).toBe(true); expect(comfort(s)).toBe(10);
    w.pact = true; w.mood = 60; w.tale = undefined; for (let i = 0; i < 9; i++) moodHour(s, w, []); expect(w.mood).toBeLessThanOrEqual(60);
    const e = home(0); expect(beastLock(e, 0)).toBeNull(); expect(beastOf(100)).toBeTruthy();
  });
  it('招募只看總床數；倖存者沒床時，最晚入隊的獸人讓床', () => {
    const s = home(3, 0, 100, 101); giveBed(s, bed(s, 0), 200); giveBed(s, bed(s, 1), 201); addItem(s.inv, 'bandage', 2); addItem(s.inv, 'water', 1);
    expect(recruit(s, 5, { gone: [] } as never)).toBeNull(); const text = makeRoom(s)!; expect(text).toContain('露娜'); expect(text).toContain('米菈'); expect(s.crew.filter((w) => w.who < 100).map((w) => bedOf(s, w))).toEqual(['share', 'share']);
    expect(makeRoom(s)).toBeNull(); const r = home(3, 0, 100); giveBed(r, bed(r, 0), 200); expect(makeRoom(r)).toBeNull(); expect(ownBed(r, 200)).toBeTruthy(); expect(validateSave(s)).toBeNull();
  });
  it('存檔驗證：不是床、不存在的人、重複指定', () => {
    const t = (f: (s: SaveData) => void) => { const s = home(2, 0); f(s); return validateSave(s); }; expect(t(() => {})).toBeNull(); expect(t((s) => { bed(s, 0).by = 0; bed(s, 1).by = 100; })).toBeNull();
    for (const f of [(s: SaveData) => { bed(s, 0).by = 999; }, (s: SaveData) => { bed(s, 0).by = 100; bed(s, 1).by = 100; }, (s: SaveData) => { bed(s, 0).by = 'x' as never; }, (s: SaveData) => { bed(s, 0).t = 'table'; bed(s, 0).by = 0; }]) expect(t(f)).toBe('床位錯誤');
  });
});
