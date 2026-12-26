import { describe, expect, it } from 'vitest';
import * as A from '../shared/adventure.ts';
import { BRANCHES, rageOf } from '../shared/branch.ts';
import { chainHit, chainMul, CHAINS, isFin, newChain } from '../shared/chain.ts';
import { ACHS } from '../shared/codex.ts';
import { ELITE_IDS, eliteOf } from '../shared/elite.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { isItem, item } from '../shared/items.ts';
import { worth } from '../shared/market.ts';
import { buyMerit, meritLeft, WARES, wearCape } from '../shared/merit.ts';
import { hire, hireCost, hired, mercOf, rollWeek, snatch, standings, TEAMS, WEEK } from '../shared/rivals.ts';
import { MEETS, resolveMeet, ROAD, rollMeet, validRoad } from '../shared/roadside.ts';
import { sagaPerk } from '../shared/saga.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { archers } from '../shared/siege.ts';
import { bonus } from '../shared/skills.ts';
import { alike, canGear, collect, dropLot, gearsFor, gearWorth, pace, putGear, putLot, settle, stallSlots } from '../shared/stall.ts';
import { tickUrgent, URGENT, urgentFoes, urgentNow, URGENTS, winUrgent } from '../shared/urgent.ts';
import { priceOf } from '../shared/village.ts';
import { ENEMIES } from '../shared/zones.ts';

const hero = (rank = 6, lv = 50) => { const s = newSave(); s.player.level = lv; s.adv.rank = rank; s.adv.credit = 100; return s; };
const ok = (s: SaveData) => expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
const fill = (s: SaveData, id: string) => { const st = s.adv.list.find((x) => x.id === id)!; A.jobOf(id).goals.forEach((g, i) => { if (g.k === 'bring') addItem(s.inv, g.id, g.n, 99); else st.prog[i] = g.n; }); return s.adv.list.indexOf(st); };

describe('連鎖劇情', () => {
  it('三段依序解鎖，選邊後走不同的第三段，影響永久生效且不佔件數', () => {
    A.SAGAS.forEach((g, i) => ([0, 1] as const).forEach((side) => {
      const s = hero(); A.refreshBoard(s); const guards = archers(s), price = priceOf(s, 40);
      expect(A.pickSide(s, i, side)).toBeTruthy(); const busy = A.busy(s.adv);
      for (let k = 0; k < 3; k++) {
        if (k === 2) { expect(A.sagaLock(s, i)).toBe('先決定立場'); expect(A.takeSaga(s, i)).toBeTruthy(); expect(A.pickSide(s, i, side)).toBeNull(); expect(A.pickSide(s, i, side ? 0 : 1)).toBeTruthy(); }
        expect(A.takeSaga(s, i)).toBeNull(); expect(A.sagaLock(s, i)).toBe('進行中'); expect(A.busy(s.adv)).toBe(busy); ok(s);
        const id = A.sagaJob(i, k, side); expect(A.quitJob(s, s.adv.list.findIndex((x) => x.id === id))).toEqual({ paid: 0, credit: 0 }); A.takeSaga(s, i);
        s.inv.fill(null); const was = s.adv.merit ?? 0, out = A.finishJob(s, fill(s, id)); if (typeof out === 'string') throw new Error(out); expect(s.adv.merit).toBe(was + out.prize.merit); expect(out.end).toBe(k === 2 ? g.sides[side] : undefined); ok(s);
      }
      expect(A.sagaLock(s, i)).toBe('已完成'); expect(sagaPerk(s, g.sides[side].perk)).toBe(true); expect(sagaPerk(s, g.sides[side ? 0 : 1].perk)).toBe(false);
      if (i === 1) { if (side) expect(priceOf(s, 40)).toBeLessThan(price); else expect(archers(s)).toBe(guards + 2); }
      if (i === 0) { addItem(s.inv, 'curio', 1); if (side) expect(A.oddsOf(s)[1]).toBeGreaterThan(A.oddsOf(hero())[1]); else expect(typeof A.appraise(s)).toBe('object'); }
      expect(A.keepAdv(s.adv).saga).toEqual(s.adv.saga);
    }));
    const low = hero(0, 5); expect(A.takeSaga(low, 0)).toBe('D 級開放');
  });
  it('劇情委託不會出現在告示板', () => { for (let d = 1; d < 60; d++) { const s = hero(); s.time = d * 1440 + 500; A.refreshBoard(s); expect(s.adv.board.some((id) => A.jobOf(id).saga)).toBe(false); } });
});
describe('冒險者隊伍', () => {
  it('中午與傍晚各接走一件，已接下的不受影響', () => {
    const s = hero(2); s.time = 10 * 1440 + 8 * 60; A.refreshBoard(s); const n = s.adv.board.length, mine = s.adv.board.find((id) => !A.jobLock(s, id))!; expect(A.takeJob(s, mine)).toBeNull();
    expect(snatch(s)).toHaveLength(0); s.time = 10 * 1440 + 13 * 60; const x = snatch(s); expect(x).toHaveLength(1); expect(s.adv.board).not.toContain(x[0].id); expect(snatch(s)).toHaveLength(0); s.time = 10 * 1440 + 19 * 60; snatch(s); expect(s.adv.board.length).toBeGreaterThanOrEqual(Math.min(3, n - 1)); expect(s.adv.list.some((q) => q.id === mine)).toBe(true); ok(s);
  });
  it('每週結算排名；沒完成委託沒有功勳', () => {
    const s = hero(3); rollWeek(s.adv, 14); s.adv.week!.pts = 99999; expect(standings(s)[0].me).toBe(true); rollWeek(s.adv, 14 + WEEK); expect(s.adv.last).toEqual({ place: 1, merit: 40 }); expect(s.adv.merit).toBe(40); rollWeek(s.adv, 14 + WEEK * 2); expect(s.adv.last).toBeUndefined(); expect(s.adv.merit).toBe(40); ok(s);
  });
  it('雇用收代幣、一天到期，各等級的裝備都有效', () => {
    for (let r = 0; r < 7; r++) TEAMS.forEach((_, i) => { const s = hero(r); expect(hire(s, i)).toBe('代幣不足'); addItem(s.inv, 'token', 200); const c = hireCost(s); expect(hire(s, i)).toBeNull(); expect(count(s.inv, 'token')).toBe(200 - c); expect(hire(s, i)).toBeTruthy(); const w = mercOf(s)!; expect(w.id).toBeLessThan(0); for (const g of w.gear!) if (g) expect(isItem(g.id)).toBe(true); ok(s); s.time += 1441; expect(hired(s)).toBeNull(); expect(mercOf(s)).toBeNull(); });
  });
});
describe('公會商店', () => {
  it('外觀與稱號只能換一次，補給每天限量，背包滿時不扣功勳也不留半套', () => {
    const s = hero(); s.adv.merit = 2000;
    WARES.forEach((w, i) => { const n = meritLeft(s, i); for (let k = 0; k < n; k++) expect(buyMerit(s, i)).toBeNull(); expect(buyMerit(s, i)).toBe(w.own ? '已經擁有' : '今天換完了'); if (w.id) expect(item(w.id)).toBeTruthy(); }); ok(s);
    expect(s.look!.cape).toBe(2); expect(wearCape(s, 2)).toBe(false); expect(s.look!.cape).toBeUndefined(); for (const k of ['gt1', 'gt2', 'gt3']) expect(ACHS.find((a) => a.id === k)!.val(s)).toBe(1);
    const f = hero(); f.adv.merit = 100; f.inv.fill(newStack('machete')); const i = WARES.findIndex((w) => w.id === 'medkit'), max = item('medkit').stack; f.inv[0] = { ...newStack('medkit'), n: max - 1 }; expect(buyMerit(f, i)).toBe('背包已滿'); expect(f.inv[0]!.n).toBe(max - 1); expect(f.adv.merit).toBe(100);
  });
});
describe('緊急委託', () => {
  it('隔幾天才出現、限時 12 小時、三波、酬勞加倍、過期不扣信用', () => {
    const s = hero(4); s.time = 20 * 1440 + 10 * 60; expect(tickUrgent(s, () => 0.4)).toBe('start'); const u = urgentNow(s)!; expect(u.until - s.time).toBe(720); ok(s); expect(tickUrgent(s, () => 0)).toBeNull();
    for (let w = 0; w < URGENT.waves; w++) for (const t of urgentFoes(u, w)) expect(ENEMIES[t]).toBeTruthy(); expect(urgentFoes(u, 2)[0]).toBe(URGENTS[u.k].boss);
    const c = structuredClone(s); c.time = u.until; expect(tickUrgent(c)).toBe('end'); expect(c.adv.credit).toBe(s.adv.credit); expect(urgentNow(c)).toBeUndefined(); ok(c); c.time += 1440 - 120; expect(tickUrgent(c, () => 0)).toBeNull(); c.time += 1440 * 3 - 8 * 60; expect(tickUrgent(c, () => 0)).toBe('start');
    const p = winUrgent(s)!; expect(p.token).toBe(A.PAY[4].token * 2); expect(s.adv.merit).toBe(p.merit); expect(winUrgent(s)).toBeNull(); ok(s);
  });
});
describe('菁英怪', () => {
  it('低等級不出現，機率隨難度提高，結果固定', () => {
    const n = (lv: number, tier: number) => Array.from({ length: 6000 }, (_, i) => eliteOf(i, 'walker1', lv, tier)); expect(n(3, 1).every((x) => !x.length)).toBe(true);
    const a = n(20, 1), b = n(20, 3), rate = (x: typeof a) => x.filter((e) => e.length).length / x.length; expect(rate(a)).toBeGreaterThan(0.05); expect(rate(b)).toBeGreaterThan(rate(a)); expect(new Set(a.flat()).size).toBe(ELITE_IDS.length); expect(b.some((e) => e.length === 2 && e[0] !== e[1])).toBe(true); expect(eliteOf(7, 'x', 20, 2)).toEqual(eliteOf(7, 'x', 20, 2));
  });
});
describe('武器連段', () => {
  it('連續命中進到終結技，間隔太久或換武器重來，遠程要打同一個目標', () => {
    const c = newChain(); expect([0, 1, 2, 3].map((t) => chainHit(c, 'slash', t))).toEqual([1, 2, 3, 1]); expect(chainHit(c, 'slash', 9)).toBe(1); expect(chainHit(c, 'crush', 9.5)).toBe(1); expect(isFin('gun', 7)).toBe(false);
    expect([chainHit(c, 'bow', 10, 'a'), chainHit(c, 'bow', 11, 'a'), chainHit(c, 'bow', 12, 'b')]).toEqual([1, 2, 1]); for (const k of Object.keys(CHAINS) as (keyof typeof CHAINS)[]) expect(chainMul(k, CHAINS[k].n)).toBeGreaterThan(1.2);
  });
  it('進階職業：狂戰士怒火、暗殺者背刺', () => { const s = hero(); s.job = 'warrior'; s.branch = 'berserker'; expect(rageOf(s, 1)).toBe(0); expect(rageOf(s, 0.3)).toBeCloseTo(0.5); expect(rageOf(s, 0.1)).toBeCloseTo(0.5); s.job = 'hunter'; s.branch = 'assassin'; expect(bonus(s, 'assassin')).toBeCloseTo(BRANCHES.assassin.unit); expect(rageOf(s, 0.1)).toBe(0); ok(s); });
});
describe('荒野巧遇', () => {
  it('每個選項的結果都能結算，一定有不需要東西的選項', () => {
    expect(new Set(MEETS.map((m) => m.id)).size).toBe(MEETS.length);
    for (const m of MEETS) { expect(m.opts.some((o) => !o.need)).toBe(true); for (const o of m.opts) for (let k = 0; k < o.outs.length; k++) { const s = hero(); s.inv.fill(null); const total = o.outs.reduce((a, [w]) => a + w, 0), at = o.outs.slice(0, k).reduce((a, [w]) => a + w, 0) + 0.01; if (o.need) { expect(typeof resolveMeet(s, o, () => {})).toBe('string'); addItem(s.inv, o.need[0], o.need[1]); } const r = resolveMeet(s, o, () => {}, () => at / total); expect(r).toBe(o.outs[k][1]); for (const [id] of o.outs[k][1].give ?? []) expect(isItem(id)).toBe(true); expect(s.player.hp).toBeGreaterThan(0); ok(s); } }
  });
  it('有間隔、不馬上重複，安全區不抽會引來敵人的', () => {
    const s = hero(); s.time = 5000; const m = rollMeet(s, 'forest', () => 0)!; expect(m).toBeTruthy(); expect(rollMeet(s, 'forest', () => 0)).toBeNull(); s.time += ROAD.gap; expect(rollMeet(s, 'forest', () => 0)!.id).not.toBe(m.id); expect(validRoad(s.road)).toBe(true); ok(s);
    for (let i = 0; i < 40; i++) { const t = hero(), x = rollMeet(t, 'village', () => i / 200); if (x) expect(x.opts.some((o) => o.outs.some(([, r]) => r.foes))).toBe(false); }
  });
});
describe('村莊擺攤', () => {
  it('依真實時間賣掉，貴的賣得慢，最多補算一天，可收回', () => {
    const s = hero(), T = 1.7e12; addItem(s.inv, 'cloth', 150); expect(putLot(s, 'cloth', 50, 1, T)).toBeNull(); expect(count(s.inv, 'cloth')).toBe(100); expect(pace({ id: 'cloth', p: 2 })).toBeLessThan(pace({ id: 'cloth', p: 1 })); ok(s);
    expect(putLot(s, 'machete', 1, 1, T)).toBeTruthy(); expect(putLot(s, 'cloth', 500, 1, T)).toBeTruthy(); while (s.stall!.lots.length < stallSlots(s)) expect(putLot(s, 'cloth', 1, 3, T)).toBeNull(); expect(putLot(s, 'cloth', 1, 1, T)).toBe('攤位滿了');
    settle(s, T + 36e5); const sold = s.stall!.sold; expect(sold).toBeGreaterThan(0); expect(settle(s, T)).toBe(0); settle(s, T + 1e13); expect(s.stall!.lots.every((l) => l.n > 0)).toBe(true); ok(s);
    const c = s.stall!.cash = 5.4; expect(collect(s, s.stall!.at)).toBe(5); expect(s.stall!.cash).toBeCloseTo(c - 5); expect(collect(s, s.stall!.at)).toBeTruthy();
    s.stall!.lots = [{ id: 'cloth', n: 7, p: 1, acc: 0 }]; const had = count(s.inv, 'cloth'); expect(dropLot(s, 0, s.stall!.at)).toBeNull(); expect(count(s.inv, 'cloth')).toBe(had + 7); expect(worth('cloth')).toBeGreaterThan(0);
  });
  it('攤位可以賣裝備：價格看耐久與強化，收回時保留原樣，鎖定與限定裝備不能賣', () => {
    const s = newSave(), T = 1.8e12; s.player.zone = 'village'; s.inv.fill(null);
    s.inv[0] = { ...newStack('rifle'), u: 3 }; s.inv[1] = newStack('rifle'); s.inv[2] = { ...newStack('rifle'), d: 1 }; s.inv[3] = { ...newStack('rifle'), k: 1 }; s.inv[4] = newStack('azure_sword');
    expect(gearWorth(s.inv[0]!)).toBeGreaterThan(gearWorth(s.inv[1]!)); expect(gearWorth(s.inv[2]!)).toBeLessThan(gearWorth(s.inv[1]!) * 0.4); expect(canGear('azure_sword')).toBe(false);
    expect(gearsFor(s).map((x) => x.key)).toEqual(['0:0', '0:1', '0:2']); expect(alike(s, '0:0')).toHaveLength(1); expect(alike(s, '0:1')).toHaveLength(2);
    expect(putGear(s, ['0:3'], 1, T)).toBeTruthy(); expect(putGear(s, ['0:1', '0:1'], 1, T)).toBeTruthy();
    expect(putGear(s, ['0:0'], 1, T)).toBeNull(); expect(s.inv[0]).toBeNull(); expect(dropLot(s, 0, T)).toBeNull(); expect(s.inv[0]?.u).toBe(3); ok(s);
    expect(putGear(s, ['0:1', '0:2'], 1, T)).toBeNull(); ok(s); const a = gearWorth(newStack('rifle')); settle(s, T + 20 * 36e5); expect(s.stall!.sold).toBe(1); expect(s.stall!.cash).toBeCloseTo(a); ok(s);
    settle(s, T + 60 * 36e5); expect(s.stall!.sold).toBe(2); expect(s.stall!.lots).toHaveLength(0); ok(s);
  });
});
