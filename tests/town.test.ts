import { describe, expect, it } from 'vitest';
import { TIERS, townName, townTier, wealth } from '../shared/growth.ts';
import { addItem, count } from '../shared/inventory.ts';
import { MEALS } from '../shared/meal.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { extra } from '../shared/skills.ts';
import { stallSlots } from '../shared/stall.ts';
import { archers } from '../shared/siege.ts';
import * as T from '../shared/town.ts';
import { BOUND, HALLS, PLAZA, SPOTS, STREETS } from '../shared/townmap.ts';
import { villageDay } from '../shared/village.ts';

const visit = (fund = 0, token = 0) => { const s = newSave(); s.inv.fill(null); s.player.zone = 'village'; s.time = 1440 * 3 + 600; s.village.fund = fund; if (token) addItem(s.inv, 'token', token); return s; };
const ok = (s: SaveData) => expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
describe('村、鎮、城', () => {
  it('建築彼此留有通道、不壓到街道與廣場，也不超出圍牆', () => {
    HALLS.forEach((a, i) => {
      expect(Math.abs(a.x) + a.w / 2).toBeLessThan(BOUND.x - 0.4); expect(a.z - a.d / 2).toBeGreaterThan(BOUND.n + 0.4); expect(a.z + a.d / 2).toBeLessThan(BOUND.s - 1);
      for (const b of HALLS.slice(i + 1)) expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + 1 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2 + 2, `${a.id} ${b.id}`).toBe(true);
      for (const [x, z, w, d] of STREETS) expect(Math.abs(a.x - x) >= (a.w + w) / 2 || Math.abs(a.z - z) >= (a.d + d) / 2, `${a.id} 街道 ${x},${z}`).toBe(true);
      expect(Math.hypot(Math.max(0, Math.abs(a.x - PLAZA.x) - a.w / 2), Math.max(0, Math.abs(a.z - PLAZA.z) - a.d / 2))).toBeGreaterThan(PLAZA.r - 1);
      for (const [k, p] of Object.entries(SPOTS)) expect(Math.abs(p.x - a.x) > a.w / 2 + 0.6 || Math.abs(p.z - a.z) > a.d / 2 + 0.6, `${k} ${a.id}`).toBe(true);
    });
  });
  it('繁榮度由店鋪投資與基金累積，依門檻升格並換頭銜', () => {
    const s = visit(); expect([townTier(s), townName(s), TIERS[townTier(s)].head]).toEqual([0, '河谷村', '村長']);
    s.village.lv = { store: 1, smith: 2 }; expect(wealth(s)).toBe(40); s.village.fund = 6; expect([townTier(s), TIERS[townTier(s)].head]).toEqual([1, '鎮長']);
    expect(T.tierUp(s)).toBe(1); expect(T.tierUp(s)).toBeNull(); s.village.fund = 26; expect(TIERS[townTier(s)].head).toBe('城主'); expect(T.tierUp(s)).toBe(2); ok(s);
  });
  it('基金要付材料、換聲望，建成河谷城後停止', () => {
    const s = visit(); expect(T.fund(s).err).toBe('材料不足'); for (const [id, n] of Object.entries(T.fundCost(s))) addItem(s.inv, id as 'plank', n!); const rep = s.village.rep;
    expect(T.fund(s).err).toBeUndefined(); expect(s.village.fund).toBe(1); expect(s.village.rep).toBe(rep + T.FUND_REP); expect(s.inv.every((x) => !x)).toBe(true); ok(s);
    s.village.fund = 30; expect(T.fund(s).err).toMatch('完成');
  });
  it('升格增加攤位格數與弓手', () => { const a = visit(), b = visit(30); expect(stallSlots(b)).toBe(stallSlots(a) + 2); expect(archers(b)).toBe(archers(a) + 2); });
  it('烘焙坊：料理每天固定、限量，試吃一天一次', () => {
    const s = visit(10, 9999), day = villageDay(s); expect(T.bakeOf(day)).toEqual(T.bakeOf(day)); for (let d = 0; d < 40; d++) for (const id of T.bakeOf(d)) expect(MEALS[id]).toBeTruthy();
    expect(T.bakeBuy(visit(0, 999), 0)).toBe('還沒開張'); for (let i = 0; i < T.BAKE.stock; i++) expect(T.bakeBuy(s, 0)).toBeNull(); expect(T.bakeBuy(s, 0)).toBe('今天賣完了');
    expect(T.bakeFree(s)).toBeNull(); expect(T.bakeFree(s)).toMatch('今天'); ok(s);
  });
  it('書院：一天一堂課、兩份圖紙碎片', () => {
    const s = visit(10, 500), xp = s.player.xp; expect(T.lesson(s).xp).toBeGreaterThan(0); expect(s.player.xp !== xp || s.player.level > 1).toBe(true); expect(T.lesson(s).err).toMatch('明天');
    expect([T.copyShard(s), T.copyShard(s)]).toEqual([null, null]); expect(T.copyShard(s)).toMatch('抄完'); expect(count(s.inv, 'blueprint')).toBe(2); ok(s);
  });
  it('銀行：利息有上限，頻繁進出不會多拿', () => {
    const s = visit(30, 999); expect(T.deposit(visit(10, 50), 10)).toBe('還沒開張'); expect(T.deposit(s, 500)).toBeNull(); expect(T.bankNow(s).n).toBe(500); ok(s);
    s.time += 1440; expect(T.bankNow(s).n).toBe(505); s.time += 1440 * 60; const n = T.bankNow(s).n; expect(n).toBeLessThanOrEqual(500 + T.BANK.day * T.BANK.days); expect(T.bankOut(s, n + 1)).toBeTruthy(); expect(T.bankOut(s, n)).toBeNull(); expect(T.bankNow(s).n).toBe(0); ok(s);
    const r = visit(30, 999); T.deposit(r, 500); for (let i = 0; i < 48; i++) { r.time += 30; T.bankOut(r, 1); T.deposit(r, 1); } expect(T.bankNow(r).n).toBeLessThanOrEqual(505);
  });
  it('神殿：一次一種祝福，24 小時後消失', () => {
    const s = visit(30), key = T.BLESS[0]; expect(T.bless(visit(10), 0)).toBeTruthy(); const was = extra(s, 'guard' as never); expect(T.bless(s, 0)).toBeNull(); expect(T.blessNow(s)?.name).toBe(key.name); expect(extra(s, 'guard' as never)).toBeGreaterThanOrEqual(was); expect(T.bless(s, 1)).toBeTruthy(); ok(s); s.time += 1441; expect(T.blessNow(s)).toBeFalsy();
  });
});
