import * as F from '../shared/fishing.ts';
import { BUILDS, recipeById } from '../shared/recipes.ts';
import { describe, expect, it } from 'vitest';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { chooseJob, JOBS4, MYSTERY_IDS } from '../shared/job.ts';
import { bagHere } from '../shared/maze.ts';
import * as R from '../shared/realm.ts';
import * as M from '../shared/realmmap.ts';
import { die, guardAll, maxHp } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { rng, CAVE_CELL, generate, enterZone } from '../shared/worldgen.ts';
import type { World } from '../shared/worldgen.ts';
import { ENEMIES, ZONES } from '../shared/zones.ts';

const make = (g: R.RealmGrade = 'B', o: Partial<R.Realm> = {}): SaveData => {
  const s = newSave(); s.player.level = 20; M.openRealm(s, rng(5), g); Object.assign(s.realm!.now!, o); return s;
};
const inside = (g: R.RealmGrade = 'B', o: Partial<R.Realm> = {}) => { const s = make(g, o); s.player.zone = s.realm!.now!.z; expect(M.enterRealm(s)).toBeNull(); return s; };
/** 從起點走得到的格子 */
const reach = (w: World) => {
  const half = ZONES.realm.half, N = half * 2 / CAVE_CELL, key = (x: number, z: number) => [Math.floor((x + half) / CAVE_CELL), Math.floor((z + half) / CAVE_CELL)] as const;
  const wall = (c: number, r: number) => w.walls.some((q) => { const x = (c + 0.5) * CAVE_CELL - half, z = (r + 0.5) * CAVE_CELL - half; return Math.abs(x - q.x) < q.w / 2 && Math.abs(z - q.z) < q.d / 2; });
  const seen = new Set<string>(), todo = [key(w.start!.x, w.start!.z)];
  for (const [c, r] of todo) { if (c < 0 || r < 0 || c >= N || r >= N || seen.has(`${c},${r}`) || wall(c, r)) continue; seen.add(`${c},${r}`); todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]); }
  return (p: { x: number; z: number }) => seen.has(key(p.x, p.z).join(','));
};

describe('傳送門', () => {
  it('等級 3 之後才出現，等級越高越容易開出高級', () => {
    const s = newSave(); s.player.level = 2; expect(M.tickRealm(s, 1)).toEqual([]); s.time = s.realm!.next + 1; expect(M.tickRealm(s, 1)).toEqual([]);
    s.player.level = 3; expect(M.tickRealm(s, 1, rng(1)).map((x) => x.k)).toEqual(['open']); expect(validateSave(s)).toBeNull();
    const roll = (lv: number) => { const r = rng(9); return new Set(Array.from({ length: 300 }, () => M.rollGrade(lv, r))); };
    expect([...roll(3)].sort()).toEqual(['C', 'D']); expect(roll(20).size).toBe(5); expect(roll(12).has('S')).toBe(false);
  });
  it('兩種地形、四個世界都會出現；B 級以上才有隱藏任務', () => {
    const r = rng(3), all = Array.from({ length: 400 }, () => { const s = newSave(); s.player.level = 20; return M.openRealm(s, r)!; });
    expect(new Set(all.map((x) => x.w)).size).toBe(4); expect(all.some((x) => x.rooms === 1) && all.some((x) => x.rooms > 1)).toBe(true);
    for (const x of all) { expect(!!x.secret).toBe(R.gradeRank(x.g) >= 2); expect([1, R.REALM_GRADES[x.g].rooms]).toContain(x.rooms); }
    expect(new Set(all.map((x) => x.secret)).size).toBe(3);
  });
  it('快關閉時提醒一次；人在裡面不倒數；關閉後遺物消失', () => {
    const s = make('S'), now = s.realm!.now!; s.realm!.next = 1e9; s.time = now.until - 30; expect(M.tickRealm(s, 1).map((x) => x.k)).toEqual(['soon']); expect(M.tickRealm(s, 1)).toEqual([]);
    s.player.zone = now.z; M.enterRealm(s); for (let i = 0; i < 90; i++) { s.time++; expect(M.tickRealm(s, 1)).toEqual([]); }
    expect(now.until - s.time).toBe(30); addItem(s.inv, 'wood', 5); die(s);
    expect(s.bags[0]).toMatchObject({ zone: 'realm', d: 1, corpse: true }); expect(s.player.zone).toBe('home'); expect(validateSave(s)).toBeNull();
    s.time = now.until; expect(M.tickRealm(s, 1).map((x) => x.k)).toEqual(['lost']); expect(s.bags).toHaveLength(0); expect(s.realm!.now).toBeUndefined(); expect(s.realm!.next).toBeGreaterThan(s.time); expect(M.enterRealm(s)).toMatch('關閉');
  });
  it('關閉前能回去撿遺物，掉落物只在原本的房間', () => {
    const s = inside('B', { rooms: 4 }), now = s.realm!.now!; now.d = 3; addItem(s.inv, 'wood', 5); die(s); expect(now.d).toBe(1);
    s.player.zone = now.z; M.enterRealm(s); expect(bagHere(s, s.bags[0])).toBe(false); now.d = 3; expect(bagHere(s, s.bags[0])).toBe(true);
  });
  it('打倒首領前不能離開，離開後傳送門消失', () => {
    const s = inside(); expect(M.leaveRealm(s)).toMatch('首領'); M.winRealm(s, rng(1)); expect(M.leaveRealm(s)).toBeNull(); expect(s.realm!.now).toBeUndefined(); expect(s.player.zone).not.toBe('realm'); expect(validateSave(s)).toBeNull();
  });
  it('傳送門的位置固定且不會卡在地圖外', () => {
    const r = rng(8);
    for (let i = 0; i < 60; i++) { const s = newSave(); s.player.level = 20; const n = M.openRealm(s, r)!, w = () => generate(n.z, enterZone(s, n.z).seed), p = M.portalSpot(n, w()); expect(M.portalSpot(n, w())).toEqual(p); expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThan(ZONES[n.z].half); }
  });
});

describe('地圖', () => {
  it('每個房間都走得到所有東西，首領只在最後一間', () => {
    for (let seed = 1; seed <= 60; seed++) for (const g of R.GRADE_IDS) for (const rooms of [1, R.REALM_GRADES[g].rooms]) for (const secret of ['spare', 'relic'] as const) {
      const now = { ...make(g).realm!.now!, seed: seed * 7919, rooms, w: R.REALM_IDS[seed % 4], secret: R.gradeRank(g) >= 2 ? secret : undefined }; let relics = 0, altars = 0, mercy = 0;
      for (let d = 1; d <= rooms; d++) {
        const w = M.realmWorld({ ...now, d }), ok = reach(w), lords = w.enemies.filter((e) => e.id.startsWith('lord')), tag = `${g} ${rooms} ${seed} ${d}`;
        for (const o of [...w.enemies, ...w.stairs!, ...w.rites!, ...(w.exit ? [w.exit] : [])]) expect(ok(o), `${tag} ${JSON.stringify(o)}`).toBe(true);
        expect(lords.length).toBe(d === rooms ? R.REALMS[now.w].bosses.length : 0); expect(new Set(w.enemies.map((e) => e.id)).size).toBe(w.enemies.length);
        expect(w.stairs!.some((x) => x.k === 'down')).toBe(d < rooms); expect(w.stairs!.some((x) => x.k === 'portal')).toBe(false); expect(w.boxes.length).toBeGreaterThan(0);
        relics += w.rites!.filter((x) => x.k === 'relic').length; altars += w.rites!.filter((x) => x.k === 'altar').length; mercy += w.enemies.filter((e) => e.id === 'mercy').length;
      }
      expect(altars).toBe(1); expect(relics).toBe(now.secret === 'relic' ? 3 : 0); expect(mercy).toBe(now.secret === 'spare' ? 1 : 0);
    }
  });
  it('用過祭壇、撿走遺物、打贏首領後，其他東西的位置不變', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const now: R.Realm = { ...make('A').realm!.now!, seed, rooms: 1, secret: 'relic', relics: [] }, a = M.realmWorld(now), b = M.realmWorld({ ...now, altar: true, relics: [0, 2], won: true });
      expect(b.boxes).toEqual(a.boxes); expect(b.enemies).toEqual(a.enemies); expect(b.rites!.map((x) => x.k)).toEqual(['stele', 'relic']); expect(b.rites![1]).toEqual(a.rites!.find((x) => x.k === 'relic' && x.i === 1)); expect(b.stairs!.at(-1)!.k).toBe('portal');
    }
  });
});

describe('祭壇、隱藏任務與神秘職業', () => {
  it('命運好壞都有，機會一定是好的；只能選一次，離開後失效', () => {
    const seen = new Set<string>(), r = rng(4);
    for (let i = 0; i < 200; i++) { const s = inside(); seen.add(M.takeLuck(s, i % 2 ? 'fate' : 'chance', r)!); expect(M.takeLuck(s, 'fate', r)).toBeNull(); expect(validateSave(s)).toBeNull(); expect(s.player.hp).toBeLessThanOrEqual(maxHp(s)); }
    expect(seen.size).toBe(R.LUCK_IDS.length);
    const s = inside(), hp = maxHp(s), g = guardAll(s); s.realm!.now!.luck = 'wither'; expect(maxHp(s)).toBe(hp - 40); s.realm!.now!.luck = 'brittle'; expect(guardAll(s)).toBeLessThan(g);
    s.player.zone = 'forest'; expect(R.realmBonus(s, 'guard')).toBe(0); s.player.zone = 'realm'; die(s); expect(s.realm!.now!.luck).toBeUndefined();
  });
  it('獎勵依等級提高，專屬裝備只出現在 A 與 S 級，每座只發一次', () => {
    const r = rng(6), avg = R.GRADE_IDS.map((g) => { let t = 0; for (let i = 0; i < 60; i++) { const s = inside(g), p = M.winRealm(s, r)!; t += p.items[0][1]; if (R.gradeRank(g) < 3) expect(p.gear).toBeUndefined(); if (g === 'S') expect(p.gear).toBe(R.REALMS[s.realm!.now!.w].gear); expect(M.winRealm(s, r)).toBeNull(); expect(s.realm!.clear[g]).toBe(1); } return t; });
    for (let i = 1; i < avg.length; i++) expect(avg[i]).toBeGreaterThan(avg[i - 1]);
    for (const w of R.REALM_IDS) expect(item(R.REALMS[w].gear).weapon!.legend).toBeTruthy();
  });
  it('達成隱藏任務才解鎖；殺了不該殺的或遺物不齊就沒有', () => {
    const run = (o: Partial<R.Realm>) => { const s = inside('B', { slain: undefined, relics: [], ...o }); return M.winRealm(s, rng(2))!.job; };
    expect(run({ secret: 'spare' })).toBeTruthy(); expect(run({ secret: 'spare', slain: true })).toBeUndefined(); expect(run({ secret: 'relic', relics: [0, 1] })).toBeUndefined(); expect(run({ secret: 'relic', relics: [2, 0, 1] })).toBeTruthy();
    const s = inside('B', { secret: 'spare' }); M.winRealm(s, rng(2)); delete s.realm!.now!.won; const again = M.winRealm(s, rng(2))!; expect(again.job).toBeUndefined(); expect(again.again).toMatchObject({ n: 12, pick: true });
  });
  it('神秘職業未解鎖不能選；當場轉職免費，之後照一般費用；取代原職業並保留熟練度', () => {
    const s = newSave(); s.player.level = 20; for (const id of MYSTERY_IDS) expect(chooseJob(s, id)).toMatch('隱藏任務');
    s.job = 'necro'; expect(validateSave(s)).toBe('job 錯誤'); delete s.job;
    chooseJob(s, 'warrior'); s.mastery = { dash: { n: 40, p: 1, c: 0 } }; s.realm = { next: 0, jobs: ['necro'], clear: {} };
    expect(chooseJob(s, 'necro')).toMatch('金幣'); expect(chooseJob(s, 'necro', true)).toBeNull(); expect(s.job).toBe('necro'); expect(s.mastery.dash).toEqual({ n: 40, p: 0, c: 0 }); expect(validateSave(s)).toBeNull();
    s.inv[0] = { ...newStack('token'), n: 900 }; expect(chooseJob(s, 'warrior', true)).toBeNull(); expect(count(s.inv, 'token')).toBeLessThan(900);
    expect(new Set(R.REALM_IDS.map((w) => R.REALMS[w].job)).size).toBe(4); for (const id of MYSTERY_IDS) expect(JOBS4[id].powers).toHaveLength(2);
  });
});

describe('存檔檢查', () => {
  it('擋掉不合理的內容', () => {
    const bad = (f: (s: SaveData) => void) => { const s = make('B', { rooms: 4 }); f(s); return validateSave(s); };
    expect(bad(() => {})).toBeNull();
    for (const f of [(n: R.Realm) => { n.d = 9; }, (n: R.Realm) => { n.rooms = 3; }, (n: R.Realm) => { n.w = 'x' as R.RealmId; }, (n: R.Realm) => { n.z = 'home'; }, (n: R.Realm) => { n.relics = [1, 1]; }, (n: R.Realm) => { n.luck = 'toString' as R.LuckId; }, (n: R.Realm) => { n.floors = { 7: {} as never }; }]) expect(bad((s) => f(s.realm!.now!))).toBe('異世界錯誤');
    expect(bad((s) => { s.player.zone = 'realm'; delete s.realm!.now; })).toBe('異世界錯誤'); expect(bad((s) => { s.realm!.jobs = ['warrior' as never]; })).toBe('異世界錯誤');
    expect(validateSave(newSave())).toBeNull();
  });
  it('所有異世界敵人都屬於某個世界', () => { for (const w of R.REALM_IDS) for (const t of [...R.REALMS[w].bosses, R.REALMS[w].mercy, ...R.REALMS[w].foes.map((f) => f[0])]) { expect(ENEMIES[t]).toBeTruthy(); expect(R.realmFor(t)).toBe(w); } });
  it('每一級的首領都會給異界結晶，愈高級愈多；異次元系列用它製作', () => {
    const n = R.GRADE_IDS.map((g) => M.winRealm(inside(g), rng(1))!.items.find((x) => x[0] === 'rift_shard')![1]); expect(n).toEqual([1, 2, 3, 4, 6]);
    for (const c of [recipeById.get('workbench:dimension_bag')!.cost, BUILDS.rift.cost]) { expect(c.rift_shard).toBeGreaterThan(0); expect(c.keycard).toBeUndefined(); }
  });
});

describe('魚池與界門羅盤', () => {
  it('每座異世界都有一池，位置固定、不壓到其他東西，也不擋路', () => {
    let miss = 0, all = 0;
    for (let seed = 1; seed <= 40; seed++) for (const g of R.GRADE_IDS) for (const rooms of [1, R.REALM_GRADES[g].rooms]) {
      const now = { ...make(g).realm!.now!, seed: seed * 6151, rooms, w: R.REALM_IDS[seed % 4] }, d = M.pondRoom(now), w = M.realmWorld({ ...now, d }), p = w.pond; all++;
      for (let k = 1; k <= rooms; k++) if (k !== d) expect(M.realmWorld({ ...now, d: k }).pond).toBeUndefined();
      if (!p) { miss++; continue; }
      expect(M.realmWorld({ ...now, d, altar: true, relics: [0, 1, 2] }).pond).toEqual(p);
      for (const o of [...w.boxes, ...w.stairs!, ...w.rites!, ...w.enemies]) expect(Math.hypot(o.x - p.x, o.z - p.z), JSON.stringify(o)).toBeGreaterThan(p.r + 0.6);
      for (const q of w.walls) expect(Math.abs(q.x - p.x) < q.w / 2 + p.r + 1 && Math.abs(q.z - p.z) < q.d / 2 + p.r + 1).toBe(false);
    }
    expect(miss / all).toBeLessThan(0.05);
  });
  it('各世界的魚只在自己的池子，次數有上限', () => {
    const r = rng(4);
    for (const w of R.REALM_IDS) { const got = new Set(Array.from({ length: 600 }, () => F.catchFish(r(), r(), { realm: w }).id)); expect(got.has(F.REALM_CATCH[w])).toBe(true); expect(got.has('star_koi')).toBe(true); expect(got.has('rift_shard')).toBe(true); for (const x of R.REALM_IDS) if (x !== w) expect(got.has(F.REALM_CATCH[x])).toBe(false); }
    const s = inside(); s.realm!.now!.fished = F.REALM_CASTS; expect(validateSave(s)).toBeNull(); s.realm!.now!.fished = F.REALM_CASTS + 1; expect(validateSave(s)).toBe('異世界錯誤');
    for (const id of F.REALM_FISH) F.logFish(s, id, 1); expect(F.realmKinds(s)).toBe(5);
  });
  it('羅盤：付結晶開指定的傳送門，花費一定比獎勵多', () => {
    const s = newSave(); s.player.level = 12; s.realm = { next: 1e9, jobs: [], clear: {} }; expect(M.compassLock(s, 'B')).toMatch('結晶'); expect(M.compassLock(s, 'S')).toMatch('等級 17'); addItem(s.inv, 'rift_shard', 6);
    expect(M.useCompass(s, 'B', 'dead', rng(2))).toBeNull(); expect(s.realm.now).toMatchObject({ g: 'B', w: 'dead' }); expect(count(s.inv, 'rift_shard')).toBe(0); expect(validateSave(s)).toBeNull(); addItem(s.inv, 'rift_shard', 9); expect(M.useCompass(s, 'D')).toBeNull(); expect(M.useCompass(s, 'D')).toBeNull(); expect(M.compassLock(s, 'D')).toMatch('關閉'); expect(validateSave(s)).toBeNull();
    for (const g of R.GRADE_IDS) expect(M.COMPASS[g]).toBeGreaterThan(M.winRealm(inside(g), rng(1))!.items.find((x) => x[0] === 'rift_shard')![1]);
  });
});
describe('同時三座傳送門', () => {
  const three = () => { const s = newSave(); s.player.level = 20; s.realm = { next: 0, jobs: [], clear: {} }; s.time = 6000; for (let i = 0; i < 3; i++) { expect(M.tickRealm(s, 1).map((x) => x.k)).toEqual(['open']); s.realm.next = 0; } return s; };
  it('最多三座，地圖不重複；開滿就不再出現，關閉後重新計時', () => {
    const s = three(); expect(R.gatesOpen(s)).toHaveLength(3); expect(new Set(R.gatesOpen(s).map((x) => x.z)).size).toBe(3); expect(M.tickRealm(s, 1)).toEqual([]); expect(M.openRealm(s)).toBeNull(); expect(validateSave(s)).toBeNull();
    const g = R.gatesOpen(s); g[1].until = s.time; const news = M.tickRealm(s, 1); expect(news).toHaveLength(1); expect(news[0]).toMatchObject({ k: 'close', gate: { id: g[1].id } }); expect(R.gatesOpen(s)).toEqual([g[0], g[2]]); expect(s.realm!.next).toBeGreaterThan(s.time);
  });
  it('走到哪座門就進哪座；進度與遺物各自保留，只有裡面那座暫停倒數', () => {
    const s = three(), [a, b, c] = R.gatesOpen(s); for (const x of [a, b, c]) x.until = s.time + 500;
    s.player.zone = b.z; expect(M.enterRealm(s)).toBeNull(); expect(s.realm!.now).toBe(b); s.realm!.next = 1e9; M.realmRoom(s).killed.push('x1');
    s.time += 60; expect(M.tickRealm(s, 60)).toEqual([]); expect([a.until - s.time, b.until - s.time]).toEqual([440, 500]);
    addItem(s.inv, 'wood', 5); die(s); expect(R.gateCorpse(s, b)).toBe(true); expect(R.gateCorpse(s, a)).toBe(false);
    s.player.zone = a.z; expect(M.enterRealm(s)).toBeNull(); expect(s.realm!.now).toBe(a); expect(s.bags.some((x) => x.zone === 'realm')).toBe(false); expect(R.gateCorpse(s, b)).toBe(true); expect(validateSave(s)).toBeNull();
    M.winRealm(s, rng(1)); expect(M.leaveRealm(s)).toBeNull(); expect(R.gatesOpen(s)).toHaveLength(2); expect(validateSave(s)).toBeNull();
    s.player.zone = b.z; expect(M.enterRealm(s)).toBeNull(); expect(s.bags.filter((x) => x.zone === 'realm' && x.corpse)).toHaveLength(1); expect(M.realmRoom(s).killed).toEqual(['x1']); expect(validateSave(s)).toBeNull();
    s.player.zone = 'home'; s.time = b.until; const n = M.tickRealm(s, 1); expect(n.find((x) => x.gate === b)!.k).toBe('lost'); expect(s.bags.some((x) => x.zone === 'realm')).toBe(false); expect(validateSave(s)).toBeNull();
  });
  it('存檔檢查：超過三座、地圖重複、物品放錯地方都會擋下', () => {
    const bad = (f: (s: ReturnType<typeof three>) => void) => { const s = structuredClone(three()); f(s); return validateSave(s); };
    expect(bad(() => {})).toBeNull(); expect(bad((s) => { s.realm!.more!.push({ ...s.realm!.more![0], id: 99999, z: 'mall' }); })).toBe('異世界錯誤'); expect(bad((s) => { s.realm!.more![0].z = s.realm!.now!.z; })).toBe('異世界錯誤');
    expect(bad((s) => { s.realm!.more![0].bags = [{ id: 1, zone: 'home', x: 0, z: 0, items: [], corpse: true }]; })).toBe('異世界錯誤');
  });
});
