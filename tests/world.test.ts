import { describe, expect, it } from 'vitest';
import { Nav } from '../client/src/nav.ts';
import { resolve } from '../client/src/physics.ts';
import type { Collider } from '../client/src/physics.ts';
import * as EV from '../shared/events.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { runRobots } from '../shared/robot.ts';
import { recipeById } from '../shared/recipes.ts';
import { demolish, placeBuild, startJob, useItem } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { learn, skillPoints } from '../shared/skills.ts';
import { ITEMS } from '../shared/items.ts';
import { worth } from '../shared/market.ts';
import { PAY } from '../shared/peddler.ts';
import { MACHINES, spin } from '../shared/slots.ts';
import { STAIR_SIZE, STAIRS, arrival, b2Open, BOX_SIZE, callLift, DECOR_SIZE, enterZone, generate, LIFT_FLOORS, rollLoot } from '../shared/worldgen.ts';
import { outdoor } from '../shared/weather.ts';
import { LOOT, MAP_IDS, NODES, ZONES } from '../shared/zones.ts';

const colliders = (w: ReturnType<typeof generate>): Collider[] => [
  ...w.walls.map((r) => ({ ...r, tall: true })),
  ...w.nodes.filter((n) => NODES[n.t].solid).map((n) => ({ x: n.x, z: n.z, r: NODES[n.t].r * n.s, tall: true })),
  ...w.boxes.map((b) => { const [bw, bd] = BOX_SIZE[b.t], t = Math.abs(Math.sin(b.rot)) > 0.5; return { x: b.x, z: b.z, w: t ? bd : bw, d: t ? bw : bd, tall: false }; }),
  ...(w.sea ?? []).map((r) => ({ ...r, tall: false })),
  ...(w.lift ? [{ ...w.lift, tall: true }] : []),
  ...(w.stairs ?? []).filter((q) => q.k === 'up').map((q) => ({ x: q.x, z: q.z, ...STAIR_SIZE, tall: true })),
  ...(w.lift || w.lair || w.stairs ? [...w.decor.flatMap((d) => { const q = DECOR_SIZE[d.t]; return q ? [{ x: d.x, z: d.z, w: q[0], d: q[1], tall: false }] : []; })] : []),
];

describe('有隔間的區域', () => {
  it.each(['hospital', 'hospital_2f', 'cave', 'mine', 'mine_b2', 'mine_b3', 'base', 'base_b1', 'base_b2', 'subway', 'tunnel', 'mall', 'prison', 'harbor', 'funpark', 'institute', 'festhall', 'island', 'snowcamp'] as const)('%s 的每個箱子與敵人都走得到，敵人能靠尋路走到入口', (zone) => {
    for (let seed = 1; seed <= 25; seed++) {
      const w = generate(zone, seed), cs = colliders(w), half = ZONES[zone].half, nav = new Nav(half, cs), start = arrival(zone);
      expect(w.boxes.filter((b) => b.t === 'skillchest')).toHaveLength(ZONES[zone].boxes.skillchest ?? 0);
      expect(w.boxes.filter((b) => b.t !== 'cellar')).toHaveLength(Object.values(ZONES[zone].boxes).reduce((a, b) => a + b, 0));
      nav.update(start.x, start.z);
      for (const t of [...w.boxes, ...w.enemies, ...w.nodes]) {
        // 目標旁 1.6 單位內有可達的格子
        const near = [0, 1, 2, 3, 4, 5, 6, 7].some((i) => nav.dir(t.x + Math.sin(i * 0.785) * 1.2, t.z + Math.cos(i * 0.785) * 1.2) !== null);
        expect(near, `${zone} ${seed} ${t.id}`).toBe(true);
      }
      if (seed > 4) continue;
      const e = { ...w.enemies.at(-1)! };
      for (let i = 0; i < 4000 && Math.hypot(e.x - start.x, e.z - start.z) > 1.5; i++) {
        const a = nav.dir(e.x, e.z)!, q = resolve(cs, e.x + Math.sin(a) * 0.09, e.z + Math.cos(a) * 0.09, 0.4);
        e.x = q.x; e.z = q.z;
      }
      expect(Math.hypot(e.x - start.x, e.z - start.z), `${zone} ${seed}`).toBeLessThan(1.6);
    }
  });
  it('技能書寶箱必有一本書；藥櫃只開出醫療物資、醫護服與代幣', () => {
    for (let i = 0; i < 50; i++) {
      expect(count(rollLoot('skillchest', i), 'skill_book')).toBe(1);
      for (const s of rollLoot('medcab', i)) if (s) expect(['醫療', '材料', '貨幣', '防具']).toContain(item(s.id).cat);
    }
  });
});

describe('廢棄醫院 2F', () => {
  it('只從 1F 的樓梯進出，敵人都在樓內且不會貼著樓梯，藥品比 1F 好', () => {
    expect(MAP_IDS).not.toContain('hospital_2f'); expect(generate('hospital', 3).stairs).toMatchObject([{ k: 'up' }]); expect(generate('hospital_2f', 3).stairs).toMatchObject([{ k: 'down' }]);
    for (let i = 1; i < 40; i++) {
      const w = generate('hospital_2f', i); expect(w.enemies).toHaveLength(Object.values(ZONES.hospital_2f.enemies).reduce((a, b) => a + b, 0));
      for (const e of w.enemies) { expect(Math.abs(e.x) < 21 && e.z > -28 && e.z < 12, `${i} ${e.id}`).toBe(true); expect(Math.hypot(e.x - STAIRS.x, e.z - STAIRS.z)).toBeGreaterThan(12); }
      for (const e of generate('hospital', i).enemies) expect(Math.hypot(e.x - STAIRS.x, e.z - STAIRS.z)).toBeGreaterThan(3.4);
    }
    const kits = (t: 'medcab' | 'pharma') => Array.from({ length: 200 }, (_, i) => count(rollLoot(t, i), 'medkit')).reduce((a, b) => a + b, 0); expect(kits('pharma')).toBeGreaterThan(kits('medcab') * 2);
    const s = newSave(); s.player.zone = 'hospital_2f'; enterZone(s, 'hospital_2f', 4); expect(validateSave(s)).toBeNull();
  });
});

describe('賭場與牌桌的存檔', () => {
  it('賭場不擋路，桌上籌碼通過驗證且有上限', () => {
    const w = generate('village', 1), c = w.casino!; for (const h of w.houses!) expect(Math.abs(h.x - c.x) >= (h.w + c.w) / 2 || Math.abs(h.z - c.z) >= (h.d + c.d) / 2 + 1.5, h.id).toBe(true);
    const s = newSave(); s.poker = 120; expect(validateSave(s)).toBeNull(); s.poker = 801; expect(validateSave(s)).toBe('poker 錯誤'); s.poker = 1.5; expect(validateSave(s)).toBe('poker 錯誤');
  });
});

describe('軍事基地', () => {
  it('只有 1F 在世界地圖上，三層都有電梯', () => {
    expect(MAP_IDS).toContain('base'); expect(MAP_IDS).not.toContain('base_b1'); expect(MAP_IDS).not.toContain('base_b2');
    for (const z of LIFT_FLOORS) for (let i = 1; i < 30; i++) {
      const w = generate(z, i); expect(w.lift).toBeTruthy();
      for (const e of w.enemies) expect(Math.hypot(e.x - arrival(z).x, e.z - arrival(z).z)).toBeGreaterThan(z === 'base_b2' && e.t === 'titan' ? 30 : 14);
    }
  });
  it('保險箱必有門禁卡；刷卡後 B2 開放到 B1 重生為止', () => {
    for (let i = 0; i < 50; i++) expect(count(rollLoot('safe', i), 'keycard')).toBe(1);
    const s = newSave(); expect(callLift(s, 'base_b1')).toBe('這裡沒有電梯');
    s.player.zone = 'base'; expect(callLift(s, 'base')).toBe('已經在這一層'); expect(callLift(s, 'base_b1')).toBeNull(); expect(callLift(s, 'base_b2')).toMatch('門禁卡');
    s.player.zone = 'base_b1'; enterZone(s, 'base_b1', 5); addItem(s.inv, 'keycard', 2);
    expect(callLift(s, 'base_b2')).toBeNull(); expect(count(s.inv, 'keycard')).toBe(1); expect(b2Open(s)).toBe(true);
    expect(callLift(s, 'base_b2')).toBeNull(); expect(count(s.inv, 'keycard')).toBe(1); expect(validateSave(s)).toBeNull();
    s.time += 1441; expect(b2Open(s)).toBe(false); s.player.zone = 'base_b2'; expect(callLift(s, 'base')).toBeNull();
  });
});

describe('技能書', () => {
  it('閱讀後增加技能點，存檔驗證認得', () => {
    const s = newSave(); s.inv[3] = newStack('skill_book', 2);
    expect(useItem(s, 3)).toBeNull(); expect(skillPoints(s)).toBe(1); expect(s.inv[3]!.n).toBe(1);
    expect(learn(s, 'melee')).toBeNull(); expect(validateSave(s)).toBeNull();
    s.books = 0; expect(validateSave(s)).toBe('技能點數錯誤');
  });
});

describe('農作機器人', () => {
  const farm = () => {
    const s = newSave(); s.player.level = 9; s.inv.fill(null); s.inv[0] = newStack('farm_robot'); addItem(s.inv, 'wood', 40); addItem(s.inv, 'fiber', 20);
    const g = [placeBuild(s, 'garden', 2, 0, 0), placeBuild(s, 'garden', 9, 9, 0)], b = placeBuild(s, 'robot', 0, 0, 0);
    if (typeof b === 'string' || typeof g[0] === 'string' || typeof g[1] === 'string') throw new Error('放置失敗');
    return { s, b, near: g[0], far: g[1] };
  };
  it('只照顧範圍內菜圃，補算離家期間，種子用完就停', () => {
    const { s, b, near, far } = farm(); addItem(b.box!, 'seeds', 3);
    runRobots(s, () => 0.9); expect(near.job).toBeDefined(); expect(far.job).toBeUndefined();
    s.time += 240 * 10; runRobots(s, () => 0.9);
    expect(count(b.box!, 'carrot')).toBe(9); expect(count(b.box!, 'seeds')).toBe(0); expect(near.job).toBeUndefined();
    expect(validateSave(s)).toBeNull();
  });
  it('放置前就成熟的作物不會倒回過去連續收成；儲物格滿了會停', () => {
    const { s, b, near } = farm(); near.job = { r: 'garden:carrot', left: 0, start: 0, out: 1 }; s.time = 9000; addItem(b.box!, 'seeds', 5);
    runRobots(s, () => 0.9); expect(count(b.box!, 'carrot')).toBe(3); expect(near.job).toMatchObject({ start: 9000, out: 0 });
    b.box!.fill(newStack('stone', 50)); s.time += 500; runRobots(s, () => 0); expect(near.job!.out).toBe(1);
  });
  it('作物先放進儲物箱，滿了才留在身上，有空位時補放', () => {
    const { s, b, near } = farm(); addItem(s.inv, 'wood', 20); const chest = placeBuild(s, 'chest', 5, 5, 0); if (typeof chest === 'string') throw new Error(chest);
    expect(b.box).toHaveLength(5); const ripe = () => { near.job = { r: 'garden:carrot', left: 0, start: 0, out: 2 }; };
    ripe(); runRobots(s, () => 0.9); expect([count(chest.box!, 'carrot'), count(b.box!, 'carrot')]).toEqual([6, 0]); expect(near.job).toBeUndefined();
    chest.box!.fill(newStack('stone', 50)); ripe(); runRobots(s, () => 0.9); expect(count(b.box!, 'carrot')).toBe(6);
    chest.box![0] = null; runRobots(s, () => 0.9); expect([count(chest.box!, 'carrot'), count(b.box!, 'carrot')]).toEqual([6, 0]);
    chest.box!.fill(newStack('stone', 50)); b.box!.fill(newStack('stone', 50)); b.box![0] = newStack('carrot', 46); ripe(); runRobots(s, () => 0); expect(near.job).toMatchObject({ out: 1 }); expect(count(b.box!, 'carrot')).toBe(49); expect(validateSave(s)).toBeNull();
  });
  it('先用身上的種子，用完才從儲物箱拿，都沒有就停', () => {
    const { s, b, near } = farm(); addItem(s.inv, 'wood', 20); const chest = placeBuild(s, 'chest', 5, 5, 0); if (typeof chest === 'string') throw new Error(chest);
    addItem(b.box!, 'seeds', 1); addItem(chest.box!, 'seeds', 2); const seeds = () => [count(b.box!, 'seeds'), count(chest.box!, 'seeds')];
    runRobots(s, () => 0.9); expect(seeds()).toEqual([0, 2]);
    s.time += 241; runRobots(s, () => 0.9); expect(seeds()).toEqual([0, 1]);
    s.time += 240 * 10; runRobots(s, () => 0.9); expect(seeds()).toEqual([0, 0]); expect(near.job).toBeUndefined(); expect(count(chest.box!, 'carrot')).toBe(9); expect(validateSave(s)).toBeNull();
  });
  it('舊存檔的 12 格縮成 5 格，物品一件不少', () => {
    const { s, b } = farm(); addItem(s.inv, 'wood', 20); const chest = placeBuild(s, 'chest', 5, 5, 0); if (typeof chest === 'string') throw new Error(chest);
    b.box = Array.from({ length: 12 }, (_, i) => newStack(i % 2 ? 'seeds' : 'carrot', 50)); chest.box!.fill(newStack('stone', 50)); chest.box![3] = null;
    expect(validateSave(s)).toBeNull(); upgradeSave(s); expect(b.box).toHaveLength(5); expect(count(b.box!, 'seeds')).toBe(250);
    const bag = s.bags.at(-1)!; for (const id of ['seeds', 'carrot']) expect(count(b.box!, id) + count(chest.box!, id) + count(bag.items, id)).toBe(300);
    expect(validateSave(s)).toBeNull(); const n = s.bags.length; upgradeSave(s); expect(s.bags).toHaveLength(n);
  });
  it('不會清掉玩家排隊的種子，種完後才接手播種', () => {
    const { s, b, near } = farm(); addItem(s.inv, 'seeds', 12); const r = recipeById.get('garden:carrot')!;
    expect(startJob(s, near, r, 5)).toBeNull(); expect(startJob(s, near, r, 5)).toBeNull(); expect(startJob(s, near, r)).toMatch('最多排隊'); expect(count(s.inv, 'seeds')).toBe(2); expect(validateSave(s)).toBeNull();
    s.time += 240 * 3; runRobots(s, () => 0.9); expect(count(b.box!, 'carrot')).toBe(9); expect(near.job).toMatchObject({ left: 7, out: 0 });
    s.time += 240 * 20; runRobots(s, () => 0.9); expect(count(b.box!, 'carrot')).toBe(30); expect(near.job).toBeUndefined();
  });
  it('一定會結束，且拆除退回機器人', () => {
    const { s, b } = farm(); addItem(b.box!, 'seeds', 20); runRobots(s, () => 0); s.time += 1440 * 60; runRobots(s, () => 0);
    expect(count(b.box!, 'carrot')).toBeGreaterThan(50); expect(validateSave(s)).toBeNull();
    b.box!.fill(null); expect(demolish(s, b)).toBeNull(); expect(count(s.inv, 'farm_robot')).toBe(1);
  });
});

describe('代幣與拉霸機', () => {
  it('扣代幣、依機率給獎，代幣不足不能玩', () => {
    const s = newSave(); expect(spin(s, 0)).toMatch('需要');
    addItem(s.inv, 'token', 40);
    expect(spin(s, 2, 0, 0)).toEqual({ kind: 'legend', id: 'blood_blade', n: 1 }); expect(count(s.inv, 'token')).toBe(30);
    addItem(s.inv, 'token', 10); expect(spin(s, 2, 0.1)).toMatchObject({ kind: 'jackpot' }); expect(spin(s, 2, 0.3)).toMatchObject({ kind: 'rare' }); expect(spin(s, 2, 0.6)).toMatchObject({ kind: 'back', n: 20 }); expect(spin(s, 2, 0.99)).toMatchObject({ kind: 'none' });
  });
  it('小獎退回的代幣平均低於投入，不能無限玩', () => {
    for (const m of MACHINES) {
      const tiers = Object.keys(m.odds) as (keyof typeof m.odds)[], sell = tiers.reduce((a, k) => { const w = m.pool[k].reduce((x, p) => x + p[2], 0); return a + m.odds[k] * m.pool[k].reduce((x, [id, n, q]) => x + worth(id) * PAY * n * q / w, 0); }, m.back * m.tokens);
      expect(sell, m.name).toBeLessThan(m.bet); expect(tiers.reduce((a, k) => a + m.odds[k], m.back)).toBeLessThan(1); expect(m.odds.legend).toBeLessThan(m.odds.jackpot); expect(m.odds.jackpot).toBeLessThan(m.odds.rare);
      for (const k of tiers) for (const [id, n] of m.pool[k]) { expect(ITEMS).toHaveProperty(id); expect(n).toBeLessThanOrEqual(ITEMS[id].stack); }
    }
  });
  it('兩種商人不同天來；旅行商人收代幣，賣出再買回不會賺', () => {
    for (let d = 1; d < 90; d++) expect(EV.traderDay(d) && EV.gamblerDay(d)).toBe(false);
    for (let d = 3; d < 90; d += 3) {
      const o = EV.tradeOffers(d); expect(o).toHaveLength(7); expect(o.slice(0, 5).every((x) => x.give === 'token')).toBe(true); expect(o.slice(5).every((x) => x.get === 'token')).toBe(true);
    }
    const s = newSave(); s.time = 2 * 1440 + 600; const o = EV.tradeOffers(3)[0]; addItem(s.inv, 'token', o.giveN);
    expect(EV.doTrade(s, 0)).toBeNull(); expect(count(s.inv, 'token')).toBe(0); expect(count(s.inv, o.get)).toBe(o.getN);
  });
});

it('沒有新欄位的舊存檔仍可驗證與升級', () => {
  const old = structuredClone(newSave()) as Partial<ReturnType<typeof newSave>>; delete old.books;
  expect(validateSave(old)).toBeNull(); expect(upgradeSave(old as ReturnType<typeof newSave>).books).toBe(0);
});

it('尋路距離：繞牆比直線遠，封閉處回傳 -1', () => {
  const wall = { x: 0, z: 0, w: 10, d: 1, tall: true }, nav = new Nav(10, [wall]);
  nav.update(0, -3); expect(nav.near(0, 3, 1)).toBeGreaterThan(8); expect(nav.near(0, -5, 1)).toBeLessThan(4);
  const shut = new Nav(10, [{ ...wall, w: 20 }]); shut.update(0, -3); expect(shut.near(0, 5, 1)).toBe(-1);
});

describe('地鐵站、購物中心與監獄', () => {
  it('首領守在最深處，專屬戰利品只從自己的地圖取得', () => {
    for (const [z, boss] of [['subway', 'butcher'], ['mall', 'clown'], ['prison', 'warden'], ['harbor', 'kraken'], ['funpark', 'ringmaster'], ['institute', 'chimera'], ['mine_b3', 'foreman'], ['snowcamp', 'snowbeast']] as const) {
      const w = generate(z, 7), b = w.enemies.filter((e) => e.t === boss); expect(b).toHaveLength(1);
      expect(Math.hypot(b[0].x - arrival(z).x, b[0].z - arrival(z).z)).toBeGreaterThanOrEqual(45); expect(w.boxes.map((x) => x.id).length).toBe(new Set(w.boxes.map((x) => x.id)).size);
      const want = Object.values(ZONES[z].enemies).reduce((a, n) => a + n, 0); expect(w.enemies.length, z).toBeGreaterThanOrEqual(want - 2);
    }
    const from = (id: string) => MAP_IDS.filter((z) => Object.keys(ZONES[z].boxes).some((t) => LOOT[t as 'crate'].table.some((r) => r[0] === id)));
    expect([from('headlamp'), from('sneakers'), from('riot_shield'), from('harpoon')]).toEqual([['subway'], ['mall'], ['prison'], ['harbor']]); expect(outdoor('subway')).toBe(false); expect(outdoor('mall')).toBe(true);
  });
});
