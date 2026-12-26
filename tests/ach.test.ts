import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as L from '../shared/bosslog.ts';
import * as C from '../shared/codex.ts';
import { count } from '../shared/inventory.ts';
import { nextLoop } from '../shared/loop.ts';
import * as R from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { SECRET_ZONES } from '../shared/secret.ts';
import { RANK_PERKS, rankText, titleBonus } from '../shared/title.ts';
import { buildApp } from '../server/app.ts';
import { openStore } from '../server/db.ts';

/** 改版前的成就代號與門檻；不能消失或變難，玩家才不會失去紀錄 */
const OLD: Record<string, number> = {kill1: 50, kill2: 300, kill3: 1000, stab: 20, silence: 5, brute: 3, boss: 1, titan: 1, butcher: 1, clown: 1, summon: 1, summon3: 3, ranch: 4, snowbeast: 1, snowcamp: 5, foreman: 1, meteor: 15, warden: 1, kraken: 1, captain: 1, ringmaster: 1, chimera: 1, lure: 30, pit1: 3, fate: 3, study: 6, event1: 3, event2: 15, lv10: 10, lv20: 20, horde1: 3, horde2: 10, crew: 3, trip: 10, dig: 3, build: 100, fish: 30, sea: 6, maze1: 9, maze2: 30, winter: 28, power: 100, talent: 1, loop: 1, weekly: 3, worlds: 3, fest1: 1, fest2: 6, realm1: 1, realm2: 1, realmjob: 1, item1: 40, item2: 80, rare: 1, legend: 1, set: 1, jackpot: 1, quest: 20, story: 8, raid: 3, siege: 1, invest: 5};
const REST = ['pit2', 'pond', 'realmfish', 'travel'];
const sample = (o: Partial<L.BossRow> = {}): L.BossRow => ({ p: 1, run: Math.random().toString(16).slice(2).padEnd(16, '0').slice(0, 16), v: '0.69.0', at: 1000, t: 'boss', win: true, mode: 'world', sub: '普通', diff: '普通', lv: 12, loop: 0, hp: 150, guard: 30, job: 'warrior', wp: 'spear', up: 1, atk: 40, dps: 50, aid: 10, bhp: 2000, bdmg: 34, from: 100, sec: 40, taken: 90, left: 60, rest: 0, ...o });

describe('成就重新規劃', () => {
  it('舊成就全部保留，門檻沒有變', () => {
    const by = new Map(C.ACHS.map((a) => [a.id, a]));
    for (const [id, n] of Object.entries(OLD)) expect(by.get(id)?.n, id).toBe(n);
    for (const id of REST) expect(by.has(id), id).toBe(true);
    expect(by.get('secret')!.n).toBe(SECRET_ZONES.length);
  });
  it('同系列依難度遞增，獎勵不含門禁卡', () => {
    for (const line of new Set(C.ACHS.flatMap((a) => a.line ?? []))) { const l = C.ACHS.filter((a) => a.line === line); expect(l.length, line).toBeGreaterThan(1); for (let i = 1; i < l.length; i++) expect('bsgp'.indexOf(l[i].tier), line).toBeGreaterThanOrEqual('bsgp'.indexOf(l[i - 1].tier)); }
    for (const [id] of [...C.ACHS, ...C.ACH_RANKS].flatMap((a) => a.items)) expect(['keycard', 'lab_card']).not.toContain(id);
  });
  it('點數升級：依序領取、加成累加、不能超領', () => {
    const s = newSave(); expect(C.claimRank(s)).toBe('點數還不夠'); expect(C.ACH_RANKS.length).toBe(RANK_PERKS.length); C.ACH_RANKS.forEach((_, i) => expect(rankText(i)).toMatch(/\d/));
    s.codex.got = ['kill1', 'kill2', 'kill3']; expect(C.achPts(s)).toBe(40); const hp = R.maxHp(s), coin = count(s.inv, 'token');
    expect(C.prizeCount(s)).toBe(1); expect(C.claimRank(s)).toBe(C.ACH_RANKS[0]); expect(count(s.inv, 'token') - coin).toBe(50); expect(R.maxHp(s) - hp).toBe(5); expect(C.claimRank(s)).toBe('點數還不夠'); expect(validateSave(s)).toBeNull();
    s.codex.title = 'kill2'; expect(titleBonus(s, 'slayer')).toBeCloseTo(0.08); s.codex.lv = 10; expect(titleBonus(s, 'slayer')).toBeCloseTo(0.11); expect(C.ACH_TOTAL).toBeGreaterThan(C.ACH_RANKS.at(-1)!.need);
    for (const bad of [0, 11, 1.5]) { s.codex.lv = bad; expect(validateSave(s)).toBe('codex 錯誤'); }
    s.codex.lv = 1; s.after = {}; expect(nextLoop(s).codex.lv).toBe(1);
  });
  it('全部領取：背包滿時保留剩下的', () => {
    const s = newSave(); s.stats.kills = 1000; s.player.level = 10; const r = C.claimAll(s); expect(r.got.length).toBeGreaterThan(3); expect(validateSave(s)).toBeNull();
    const f = newSave(); f.stats.kills = 50; f.inv.fill({ id: 'wood', n: 50 }); expect(C.claimAll(f)).toEqual({ got: [], full: true }); expect(f.codex.got).toEqual([]); expect(f.inv.every((x) => x?.id === 'wood')).toBe(true);
  });
});
describe('首領戰紀錄', () => {
  it('檢查格式', () => {
    expect(L.validRun(sample())).toBe(true);
    for (const o of [{ t: 'walker' }, { lv: 0 }, { atk: 1.5 }, { run: 'x' }, { mode: 'nope' }, { wp: 'a'.repeat(31) }, { guard: 101 }]) expect(L.validRun(sample(o as Partial<L.BossRow>)), JSON.stringify(o)).toBe(false);
    expect(L.isBatch([])).toBe(false); expect(L.isBatch(Array.from({ length: 21 }, () => sample()))).toBe(false); expect(JSON.parse(L.packRun({ ...sample(), extra: 1 } as L.BossRow))).not.toHaveProperty('extra');
  });
  it('分析：中位數、判讀與分級', () => {
    const many = (n: number, o: Partial<L.BossRow>) => Array.from({ length: n }, (_, i) => sample({ p: i, ...o }));
    const one = (rows: L.BossRow[]) => L.analyze(rows)[0];
    expect(one([sample({ lv: 10, atk: 20 }), sample({ lv: 20, atk: 60 }), sample({ lv: 12, atk: 30 })])).toMatchObject({ n: 3, wins: 3, lv: 12, atk: 30, verdict: 'few', tune: 1 });
    expect(one(many(5, { sec: 15, taken: 15 }))).toMatchObject({ verdict: 'weak', tune: 3, players: 5 }); expect(one(many(5, {}))).toMatchObject({ verdict: 'ok', tune: 1 }); expect(one(many(5, { sec: 300 }))).toMatchObject({ verdict: 'hard', tune: 0.5 });
    expect(one([...many(2, {}), ...many(4, { win: false, lv: 6, rest: 50 })])).toMatchObject({ verdict: 'hard', loseLv: 6, loseRest: 50 }); expect(one(many(5, { win: false }))).toMatchObject({ wins: 0, verdict: 'hard' });
    // 接手殘血的首領不計入耗時
    expect(one([...many(5, { sec: 60 }), ...many(5, { sec: 2, from: 10 })]).sec).toBe(60);
    expect(L.analyze([sample(), sample({ sub: '地獄' }), sample({ mode: 'maze' })])).toHaveLength(3); expect(L.byBand([sample({ lv: 5 }), sample({ lv: 40 })]).map((b) => b.name)).toEqual(['1–9 級', '40–59 級']);
    expect(L.pick([sample(), sample({ mode: 'rush', at: 5 })], { since: 10 })).toHaveLength(1); expect(L.toCsv([sample({ sub: '=1+1' })])).toContain("'=1+1");
  });
  it('本機伺服器：重送不重複、超量清舊、格式錯誤拒絕', async () => {
    const store = openStore(':memory:'), app = buildApp(store), id = store.login('首領測試').id, send = (list: unknown, p = id) => app.inject({ method: 'POST', url: `/api/players/${p}/bosslog`, payload: { list } });
    const a = sample(); expect((await send([a])).statusCode).toBe(200); await send([a, sample()]); expect((await send([{ ...a, lv: -1 }])).statusCode).toBe(400); expect((await send([a], 99)).statusCode).toBe(404);
    const all = (await app.inject('/api/admin/bosslog')).json() as L.BossRow[]; expect(all).toHaveLength(2); expect(all[1]).toEqual({ ...a, p: id }); expect(JSON.stringify(all)).not.toContain('首領測試');
    expect((await app.inject({ url: '/api/admin/bosslog', remoteAddress: '192.168.1.5' })).statusCode).toBe(403);
    let i = 0; for (let k = 0; k < 21; k++) store.bossAdd(id, Array.from({ length: 20 }, () => sample({ run: (i++).toString(16).padStart(20, '0') }))); expect(store.bossLog()).toHaveLength(L.LOG.keep); expect(store.bossLog()[0].run).toBe((i - 1).toString(16).padStart(20, '0')); await app.close(); store.close();
  });
  it('資料表與線上版相同', () => { const flat = (t: string) => t.replace(/\s+/g, ' '); const m = flat(readFileSync('cloud/migrations/0007_bosslog.sql', 'utf8')); expect(m).toContain(flat(L.LOG_TABLE)); expect(m).toContain(L.LOG_INDEX); });
});
