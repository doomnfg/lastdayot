import { describe, expect, it } from 'vitest';
import * as B from '../shared/boat.ts';
import { CREW_NAMES } from '../shared/crew.ts';
import type { Worker } from '../shared/crew.ts';
import { runCrew } from '../shared/crew.ts';
import { item } from '../shared/items.ts';
import { canAffix } from '../shared/affix.ts';
import { count, giveItem } from '../shared/inventory.ts';
import { die, maxHp, tickNeeds, useItem } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { TOSS_IDS } from '../shared/toss.ts';
import { heal, healPrice } from '../shared/village.ts';
import * as T from '../shared/trips.ts';
import * as W from '../shared/wounds.ts';
import { arrival, generate, seaGap } from '../shared/worldgen.ts';
import { outdoor } from '../shared/weather.ts';

const save = () => { const s = newSave(); s.time = 1440 * 5; s.player.level = 14; return s; };
const worker = (o: Partial<Worker> = {}): Worker => ({ id: 1, who: 0, job: 'rest', food: 100, last: 1440 * 5, ...o }) as Worker;

describe('投擲武器', () => {
  it('不是手持武器，也不會帶詞綴', () => {
    for (const id of TOSS_IDS) { expect(item(id).weapon).toBeUndefined(); expect(item(id).stack).toBe(99); expect(canAffix(id)).toBe(false); }
    expect(canAffix('cutlass')).toBe(true);
  });
});

describe('傷勢', () => {
  it('對應的醫療品能治療，生命全滿時也能使用', () => {
    for (const k of W.WOUND_IDS) {
      const s = save(); s.inv.fill(null); s.player.hp = maxHp(s); s.wounds = { [k]: s.time + 100 };
      expect(W.cureSlot(s, k)).toBe(-1); giveItem(s, W.WOUNDS[k].cure, 1);
      expect(W.cureSlot(s, k)).toBe(0); expect(validateSave(s)).toBeNull(); useItem(s, 0);
      expect(W.has(s, k)).toBe(false); expect(count(s.inv, W.WOUNDS[k].cure)).toBe(0);
    }
  });
  it('流血扣到 5 點為止，時間到自然痊癒；倒下時清除', () => {
    const s = save(); s.wounds = { bleed: s.time + 1e6 }; s.player.hp = 50; s.player.food = s.player.water = 90;
    tickNeeds(s, 10); expect(s.player.hp).toBeLessThan(50);
    for (let i = 0; i < 300; i++) { s.player.food = s.player.water = 90; tickNeeds(s, 5); }
    expect(s.player.hp).toBeGreaterThan(0); expect(s.player.hp).toBeLessThanOrEqual(W.FLOOR + 0.01);
    s.wounds = { frac: s.time + 3 }; s.time += 5; tickNeeds(s, 5); expect(s.wounds).toBeUndefined();
    s.wounds = { poison: s.time + 500 }; die(s); expect(s.wounds).toBeUndefined();
  });
  it('防護降低機率、已受同一種傷不重複、新手期不會骨折', () => {
    const s = save(); expect(W.inflict(s, ['bleed', 0.1], 0, 0.09)).toBe('bleed'); expect(W.inflict(s, ['bleed', 1], 0, 0)).toBeNull();
    expect(W.inflict(s, ['frac', 0.1], 0.8, 0.09)).toBeNull(); s.player.level = 1; expect(W.inflict(s, ['frac', 1], 0, 0)).toBeNull();
  });
  it('診所一次治好全部傷勢並加價', () => {
    const s = save(); s.inv.fill(null); s.player.hp = maxHp(s); expect(healPrice(s)).toBe(0); s.wounds = { frac: s.time + 100, poison: s.time + 100 };
    expect(healPrice(s)).toBeGreaterThan(0); giveItem(s, 'token', 100); expect(heal(s)).toBeNull(); expect(W.woundsOf(s)).toEqual([]);
  });
});

describe('派遣', () => {
  it('出發扣飽足，時間到帶回物資並可收下；結果由種子決定', () => {
    const run = () => { const s = save(), w = worker({ sp: 'gather' }); s.crew = [w]; s.stats.visited.gas = 1; expect(T.dispatch(s, w, 2, 99)).toBeNull(); expect(w.food).toBe(82); expect(validateSave(s)).toBeNull(); s.time += 359; runCrew(s); expect(w.trip).toBeDefined(); s.time += 2; expect(runCrew(s)).toBe(true); return { s, w }; };
    const { s, w } = run(); expect(w.trip).toBeUndefined(); expect(w.bring!.length).toBeGreaterThan(1); expect(run().w.bring).toEqual(w.bring); expect(validateSave(s)).toBeNull();
    expect(w.last).toBeLessThanOrEqual(s.time); const n = w.bring![0], had = count(s.inv, n.id); expect(T.takeBring(s, w)).toBe(0); expect(count(s.inv, n.id)).toBeGreaterThan(had); expect(w.bring).toBeUndefined();
  });
  it('沒去過、太餓、受傷都不能出發；急救包可以治療', () => {
    const s = save(), w = worker(); s.crew = [w]; s.inv.fill(null); s.stats.visited = {}; expect(T.tripLock(s, w, 3)).toContain('去過'); s.stats.visited.hospital = 1; w.food = 10; expect(T.tripLock(s, w, 3)).toContain('飽足'); w.food = 100;
    w.hurt = s.time + 60; expect(T.tripLock(s, w, 3)).toContain('休養'); expect(T.healWorker(s, w)).not.toBeNull(); giveItem(s, 'medkit', 1); expect(T.healWorker(s, w)).toBeNull(); expect(T.tripLock(s, w, 3)).toBeNull();
  });
  it('受傷率接近設定值，守衛減半', () => {
    const rate = (sp?: 'guard') => { let n = 0; for (let i = 0; i < 1500; i++) { const s = save(), w = worker({ sp }); s.stats.visited.base = 1; T.dispatch(s, w, 5, i * 7919 + 13); T.finishTrip(s, w); if (w.hurt) n++; } return n / 1500; };
    expect(rate()).toBeGreaterThan(0.25); expect(rate()).toBeLessThan(0.35); expect(rate('guard')).toBeLessThan(0.2); expect(CREW_NAMES.length).toBeGreaterThan(0);
  });
});

describe('出海', () => {
  const ready = () => { const s = save(); s.boat = { fix: [...B.PART_IDS], hull: 100, n: 0 }; return s; };
  it('三個零件都修好才能出海', () => {
    const s = save(); s.inv.fill(null); s.player.level = 14; expect(B.setSail(s, 'out')).toContain('修好');
    for (const k of B.PART_IDS) { expect(B.fixPart(s, k)).toBeTypeOf('string'); const c = Object.entries(B.PARTS[k].cost); giveItem(s, c[0][0], 2); expect(B.fixPart(s, k)).toEqual({ n: 2, done: false }); expect(B.partPut(s, k, c[0][0])).toBe(2); expect(validateSave(s)).toBeNull();
      for (const [id, n] of c) giveItem(s, id, n!); expect(B.fixPart(s, k, c[1][0])).toEqual({ n: c[1][1], done: false }); expect(B.fixPart(s, k)).toMatchObject({ done: true }); expect(B.partPut(s, k, c[0][0])).toBe(c[0][1]); expect(s.dep).toBeUndefined(); }
    expect(B.seaworthy(s)).toBe(true); expect(validateSave(s)).toBeNull(); s.boat!.hull = 10; expect(B.setSail(s, 'out')).toContain('耐久');
  });
  it('走完整趟：每個事件的兩種選擇都不會壞掉，存檔隨時有效', () => {
    const seen = new Set<string>(); let land = 0, sunk = 0;
    for (let i = 0; i < 1200; i++) {
      const s = ready(); giveItem(s, 'rope', 9); giveItem(s, 'bait', 9); s.boat!.hull = i % 3 ? 100 : 30;
      expect(B.setSail(s, i % 2 ? 'out' : 'back')).toBeNull(); const way = s.boat!.trip!.way;
      for (let k = 0; ; k++) {
        const ev = s.boat!.trip!.ev[0], c = (i + k) % 2; seen.add(`${ev}${c}`); expect(validateSave(s)).toBeNull();
        const r = B.choose(s, c); if (typeof r === 'string') throw Error(r); if (r.fate === 'next') continue;
        expect(s.boat!.trip).toBeUndefined(); expect(validateSave(s)).toBeNull(); expect(s.player.hp).toBeGreaterThan(0);
        if (r.fate === 'land') { land++; expect(s.boat!.storm !== undefined).toBe(way === 'out'); } else { sunk++; expect(r.got).toEqual([]); }
        break;
      }
    }
    expect(seen.size).toBe(14); expect(land).toBeGreaterThan(750); expect(sunk).toBeGreaterThan(5);
  });
  it('頂著暴風雨返航必定遇到風暴', () => { const s = ready(); s.boat!.storm = s.time - 10; expect(B.stormOn(s)).toBe(true); B.setSail(s, 'back'); expect(s.boat!.trip!.ev[0]).toBe('storm'); });
  it('孤島是戶外地圖，敵人、箱子與資源都在陸地上', () => {
    expect(outdoor('island')).toBe(true);
    for (let seed = 1; seed <= 40; seed++) { const w = generate('island', seed); for (const o of [...w.enemies, ...w.boxes, ...w.nodes, arrival('island')]) expect(seaGap(w, o.x, o.z), `${seed}`).toBeGreaterThan(0); expect(w.enemies.filter((e) => e.t === 'captain')).toHaveLength(1); expect(w.boxes.filter((b) => b.t === 'wreckbox')).toHaveLength(3); }
  });
  it('壞掉的漁船資料會被拒絕', () => { for (const b of [{ fix: ['x'], hull: 5, n: 0 }, { fix: [], hull: 101, n: 0 }, { fix: [], hull: 5, n: 0, trip: { way: 'out', ev: [], got: [] } }]) { const s = save(); s.boat = b as never; expect(validateSave(s)).not.toBeNull(); } });
});
