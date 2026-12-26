import { describe, expect, it } from 'vitest';
import { LORD } from '../shared/blood.ts';
import { BOSS_GROW, bossDmg, bossHp, grown, NOT_GROWN, refill, soak } from '../shared/bossgrow.ts';
import { gradeOf } from '../shared/bosschest.ts';
import { JUDGE, newRule, pick } from '../shared/bosslog.ts';
import type { BossRow } from '../shared/bosslog.ts';
import { bountiesOf } from '../shared/bounty.ts';
import { bestOf, lastFight, noteFight } from '../shared/fights.ts';
import type { FightNote } from '../shared/fights.ts';
import { KEEPER } from '../shared/peddler.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';

const hero = (lv: number, tier = 1) => { const s = newSave(); s.player.level = lv; s.player.zone = 'cave'; s.zones.cave = { seed: 1, resetAt: 1e9, gone: [], killed: [], loot: {}, tier }; return s; };
const at = (s: SaveData, id = 'e1', z = s.player.zone) => grown(s, z, id, 'boss');
describe('30 級以上首領', () => {
  it('30 級以下不變；之後平滑成長，90 級後不再增加', () => {
    for (const lv of [1, 20, 30]) for (const t of [0, 1, 2, 3]) expect(at(hero(lv, t))).toEqual(NOT_GROWN);
    expect([30, 60, 90, 120].map((lv) => bossHp(lv))).toEqual([1, 4, 5, 5]); expect(bossHp(31)).toBeLessThan(1.2);
    for (let lv = 30; lv < 120; lv++) { expect(bossHp(lv + 1)).toBeGreaterThanOrEqual(bossHp(lv)); expect(bossHp(lv + 1) - bossHp(lv)).toBeLessThan(0.14); }
    expect(bossDmg(60)).toBeCloseTo(1.4); expect(bossDmg(99)).toBeCloseTo(1.4); expect(bossDmg(45)).toBeCloseTo(1.2);
  });
  it('地獄不加傷害；愈難的關卡，實際生命與傷害仍然愈高', () => {
    expect(at(hero(60, 3)).dmg).toBe(1); const hp = [0.7, 1, 1.6, 2.6].map((m, t) => m * at(hero(60, t)).hp), dmg = [0.6, 1, 1.35, 1.8].map((m, t) => m * at(hero(60, t)).dmg);
    for (let i = 1; i < 4; i++) { expect(hp[i]).toBeGreaterThan(hp[i - 1]); expect(dmg[i]).toBeGreaterThan(dmg[i - 1]); }
  });
  it('已有自己難度規則的不疊加', () => {
    const s = hero(80); expect(at(s).hp).toBeGreaterThan(4); expect(grown(s, 'cave', 'e1', 'walker')).toEqual(NOT_GROWN);
    for (const id of ['siege1', 'horde2', 'night3', 'heirb0', 'pit', 'arena', 'rush4', KEEPER]) expect(at(s, id), id).toEqual(NOT_GROWN);
    for (const z of ['maze', 'home', 'village'] as const) expect(at(s, 'e1', z)).toEqual(NOT_GROWN);
    for (const x of [{ rush: true }, { week: 3 }, { arena: true }, { mode: 'raid' }]) expect(at(Object.assign(hero(80), x) as SaveData)).toEqual(NOT_GROWN);
    expect(at(s, LORD.id)).toEqual({ hp: 1, dmg: 1, cap: 0.08 }); expect(at(s, 'overlord0', 'abyss')).toEqual({ hp: 1, dmg: 1, cap: 0.08 });
    const l = bountiesOf(5, 80); s.bounty = { ...(s.bounty ?? {}), list: l.map((_, i) => ({ day: 5, lv: 80, i })) } as never;
    l.forEach((b, i) => expect(at(s, `bounty${i}`).cap > 0, `${b.stars}`).toBe(b.stars < 4));
    const r = hero(62), gate = (g: string) => { r.player.zone = 'realm'; r.realm = { next: 0, jobs: [], clear: {}, now: { g } } as never; return at(r, 'lord'); };
    expect(gate('S').dmg).toBeCloseTo(1.4); expect(gate('S').hp).toBeCloseTo(bossHp(62, 0.4)); expect(gate('A')).toEqual({ hp: bossHp(62), dmg: 1, cap: 0.08 });
  });
  it('每秒上限：一擊打不倒，至少約 12 秒；所有來源共用額度', () => {
    const run = (cap: number, dt: number) => { const e = { max: 10000, cap, room: 10000 * cap }; let hp = 10000, t = 0; while (hp > 0) { for (let i = 0; i < 3; i++) hp -= soak(e, 9999).real; if (hp <= 0) break; refill(e, dt); t += dt; } return t; };
    for (const dt of [1 / 60, 0.05]) { expect(run(0.08, dt)).toBeGreaterThan(11.3); expect(run(0.08, dt)).toBeLessThan(12.6); expect(run(0.03, dt)).toBeGreaterThan(32); }
    const e = { max: 1000, cap: 0.08, room: 80 }; expect(soak(e, 50)).toEqual({ real: 50, blocked: 0 }); expect(soak(e, 50)).toEqual({ real: 30, blocked: 20 }); refill(e, 60); expect(e.room).toBe(80);
    expect(soak({ max: 1000, cap: 0, room: 0 }, 9999)).toEqual({ real: 9999, blocked: 0 });
    // 低生命首領在高更新率下也扣得到
    const low = { max: 380, cap: BOSS_GROW.cap[3], room: 0 }; let sum = 0; for (let i = 0; i < 60 * 40; i++) { refill(low, 1 / 60); sum += soak(low, 50).real; } expect(sum).toBeGreaterThan(380);
  });
  it('彩寶箱仍拿得到', () => { expect(gradeOf({ sec: 45, hurts: 0, parts: 3, full: true }, 0)).toBe(3); });
  it('新舊紀錄分開', () => {
    const s = newSave(), n = (sec: number, g?: 1): FightNote => ({ t: 'boss', win: true, sec, dmg: 100, hurts: 0, taken: 0, lv: 60, wp: '', src: [], day: 1, full: true, ...(g ? { g } : {}) });
    expect(noteFight(s, n(2))).toBe(true); const a = n(18, 1); expect(noteFight(s, a)).toBe(true); expect([bestOf(s, 'boss'), bestOf(s, 'boss', 1)]).toEqual([2, 18]); expect(lastFight(s, a)).toBeUndefined(); expect(noteFight(s, n(20, 1))).toBe(false); expect(validateSave(s)).toBeNull();
    s.codex.best2 = { boss: -1 }; expect(validateSave(s)).toBeTruthy();
    expect(['0.98.0', '0.99.0', '0.100.0', '1.0.0', '0.9.9'].map(newRule)).toEqual([false, true, true, true, false]);
    const rows = [{ v: '0.98.0' }, { v: '0.99.0' }] as BossRow[]; expect([pick(rows, { rule: 'old' }).length, pick(rows, { rule: 'new' })[0].v, pick(rows, {}).length]).toEqual([1, '0.99.0', 2]); expect(JUDGE.min).toBe(5);
  });
});
