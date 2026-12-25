import { describe, expect, it } from 'vitest';
import { CELLAR_X, cellarSize } from '../shared/cellar.ts';
import { runCrew } from '../shared/crew.ts';
import { runQuake } from '../shared/extreme.ts';
import { addItem, count } from '../shared/inventory.ts';
import { capture } from '../shared/plans.ts';
import { burn, POWER, powered, refuel } from '../shared/power.ts';
import { BUILDS } from '../shared/recipes.ts';
import type { BuildType } from '../shared/recipes.ts';
import { buildHp, canBuild, demolish, placeBuild } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building, SaveData } from '../shared/save.ts';
import { advice, bySide, openWar, recordHit } from '../shared/war.ts';

const put = (s: SaveData, t: BuildType, x: number, z: number, dir: 0 | 1 = 0): Building => { s.player.level = 30; for (const [id, n] of Object.entries(BUILDS[t].cost)) addItem(s.inv, id, n, 99); const b = placeBuild(s, t, x, z, dir); if (typeof b === 'string') throw new Error(`${t}: ${b}`); return b; };

describe('地下室', () => {
  it('有入口才有房間；只能放室內設施，擴建後變大', () => {
    const s = newSave(); expect(canBuild(s, 'chest', CELLAR_X + 1, 1, 0)).toBe('還沒有地下室');
    const h = put(s, 'cellar', 2, 2); expect(cellarSize(s)).toBe(4); expect(canBuild(s, 'cellar', 4, 4, 0)).toMatch('只能有一座');
    expect(canBuild(s, 'garden', CELLAR_X + 1, 1, 0)).toMatch('地面'); expect(canBuild(s, 'floor', CELLAR_X + 1, 1, 0)).toBeTruthy(); expect(canBuild(s, 'chest', CELLAR_X, 0, 0)).toMatch('樓梯');
    expect(canBuild(s, 'chest', CELLAR_X + 4, 1, 0)).toMatch('範圍'); h.lv = 1; expect(canBuild(s, 'chest', CELLAR_X + 4, 1, 0)).toBeNull();
    const c = put(s, 'chest', CELLAR_X + 2, 2); put(s, 'wall', CELLAR_X + 2, 2, 1); addItem(c.box!, 'wood', 5);
    expect(demolish(s, h)).toBe('請先清空地下室'); expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
    expect(capture(s.builds)).toHaveLength(1);
    Object.assign(s.player, { zone: 'home', x: 135, z: 15 }); expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull(); s.player.zone = 'forest'; expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeTruthy();
  });
  it('地震不影響地下室', () => { const s = newSave(); put(s, 'cellar', 2, 2); const c = put(s, 'chest', CELLAR_X + 2, 2); s.quake = 0; s.time = 60 * 24 * 60; runQuake(s, () => 0.9); expect(c.hp).toBe(buildHp(c)); });
});
describe('電力', () => {
  it('夜間才運轉、先蓋先供電，燒完會停', () => {
    const s = newSave(), g = put(s, 'generator', 0, 0), a = put(s, 'spotlight', 1, 0), b = put(s, 'spotlight', 2, 0), c = put(s, 'spotlight', 3, 0), f = put(s, 'fence', 4, 0);
    addItem(s.inv, 'charcoal', 3, 99); expect(refuel(s, g, 'charcoal', 2)).toBe(2); expect(g.fuel).toBe(120); expect(count(s.inv, 'charcoal')).toBe(1);
    s.time = 12 * 60; expect(powered(s).size).toBe(0); s.time = 22 * 60; expect([...powered(s)]).toEqual([a.id, b.id, c.id]); expect(powered(s).has(f.id)).toBe(false);
    expect(burn(s, 100)).toBe(0); expect(burn(s, 100)).toBe(1); expect(powered(s).size).toBe(0);
    s.time = 12 * 60; g.fuel = 60; g.day = true; expect(powered(s).size).toBe(3); expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
    g.fuel = POWER.tank + 1; expect(validateSave(JSON.parse(JSON.stringify(s)))).toMatch('發電機');
  });
});
describe('修繕與戰報', () => {
  it('離家時修繕的倖存者用箱子材料補牆，缺料就停', () => {
    const s = newSave(), f = put(s, 'floor', 0, 0), w = put(s, 'wall', 0, 0), c = put(s, 'chest', 3, 3); f.hp = 1; w.hp = 1; s.player.zone = 'forest';
    s.crew.push({ id: 900, who: 0, job: 'mend', food: 90, last: 0 }); s.time = 61; runCrew(s); expect(w.hp).toBe(1);
    addItem(c.box!, 'wood', 3); s.time = 121; runCrew(s); expect([f, w].filter((b) => b.hp === buildHp(b))).toHaveLength(1); expect(count(c.box!, 'wood')).toBe(1); expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
  });
  it('只記屍潮期間的損傷，算出受損最重的一側並給建議', () => {
    const s = newSave(); for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) put(s, 'floor', x, z);
    const n = put(s, 'wall', 3, 0), so = put(s, 'wall', 3, 6); recordHit(s, n, 10); expect(s.war).toBeUndefined();
    Object.assign(s.horde, { wave: 1, side: 0 }); openWar(s); n.hp = 0; recordHit(s, n, 200); s.builds.splice(s.builds.indexOf(n), 1); so.hp -= 10; recordHit(s, so, 10);
    expect(bySide(s, s.war!)).toEqual([200, 0, 10, 0]); expect(s.war!.hits[0].lost).toBe(true); const tip = advice(s, s.war!).join(''); expect(tip).toMatch('1 處被打掉'); expect(tip).toMatch('木造'); expect(tip).toMatch('北側');
    expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
  });
});
