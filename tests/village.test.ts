import { describe, expect, it } from 'vitest';
import { Nav } from '../client/src/nav.ts';
import { resolve } from '../client/src/physics.ts';
import { runCrew } from '../shared/crew.ts';
import { TOKEN_GOODS } from '../shared/events.ts';
import { armorVal, blockVal, canUpgrade } from '../shared/forge.ts';
import { addItem, count, moveSlot, newStack, sortSlots } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { weaponOf } from '../shared/mods.ts';
import { armorOf, guardOf, maxHp } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { HALLS, hallColliders, hallOpen, inHall, keeperAt } from '../shared/townmap.ts';
import * as V from '../shared/village.ts';
import { boxGone, enterZone, generate, openBox, salvage } from '../shared/worldgen.ts';
import { ENEMIES, ZONE_IDS, ZONES } from '../shared/zones.ts';

const visit = (token = 200, rep = 0) => { const s = newSave(); s.inv.fill(null); s.player.zone = 'village'; s.time = 1440 * 3 + 600; s.village.rep = rep; if (token) addItem(s.inv, 'token', token); return s; };
const tokens = (s: SaveData) => count(s.inv, 'token');
const ok = (s: SaveData) => expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();

describe('河谷村', () => {
  it('沒有敵人，每位村民都走得到', () => {
    const w = generate('village', 1), half = ZONES.village.half; expect(w.enemies).toHaveLength(0); expect(w.houses!.map((h) => h.id).sort()).toEqual([...V.SHOP_IDS].sort());
    for (const k of [0, 1, 2] as const) {
      const cs = [...w.walls, ...hallColliders(k)].map((r) => ({ ...r, tall: true })), nav = new Nav(half, cs); nav.update(0, 39);
      for (const h of HALLS) if (hallOpen(h.id, k)) for (let i = 0; i < 3; i++) { if (i && h.id !== 'guild') continue; const p = keeperAt(h.id, i); const q = resolve(cs, p.x, p.z + 1.75, 0.45); expect(Math.hypot(q.x - p.x, q.z - p.z), `${h.id}${i} 站得近`).toBeLessThan(2.6); expect(inHall(h, q.x, q.z, 0), `${h.id}${i} 在室內`).toBe(true); expect(nav.near(q.x, q.z, 1), `${k} ${h.id}${i}`).toBeGreaterThanOrEqual(0); }
    }
  });
  it('營業時間：晚上只剩村長、診所，酒館開到凌晨兩點', () => {
    const at = (h: number) => V.SHOP_IDS.filter((k) => V.shopOpen(k, h * 60));
    expect(at(8)).toEqual(['chief', 'store', 'smith', 'clinic']); expect(at(12)).toHaveLength(5); expect(at(22)).toEqual(['chief', 'clinic', 'tavern']); expect(at(1)).toContain('tavern'); expect(at(3)).toEqual(['chief', 'clinic']);
  });
  it('貨單每天固定、會換貨，且沒有買低賣高的漏洞', () => {
    expect(V.offersOf('store', 5)).toEqual(V.offersOf('store', 5)); expect(V.offersOf('store', 5)).not.toEqual(V.offersOf('store', 6));
    const cheap = (id: string) => Math.min(...[...V.STORE.flatMap((t) => t.goods), ...V.offersOf('clinic', 1).map((o) => [o.id, o.n, o.price] as const)].filter((g) => g[0] === id).map((g) => Math.ceil(g[2] * 0.8) / g[1]), ...TOKEN_GOODS.filter((g) => g[0] === id).map((g) => g[2] / g[1]));
    for (const [id, n, t] of V.BUYS) expect(t / n).toBeLessThan(cheap(id));
    for (let d = 1; d < 60; d++) { expect(V.offersOf('store', d)).toHaveLength(14); expect(new Set(V.buysOf(d).map((x) => x[0])).size).toBe(8); expect(new Set(V.donationsOf(d).map((x) => x[0])).size).toBe(3); }
  });
  it('買賣會扣款與限量，打烊、錢不夠、背包滿都不會吃掉東西', () => {
    const s = visit(), o = V.offersOf('store', V.villageDay(s))[0]; expect(o.rank).toBe(0);
    for (let i = 0; i < o.stock; i++) expect(V.buy(s, 'store', 0)).toBeNull();
    expect(V.buy(s, 'store', 0)).toBe('今天賣完了'); expect(count(s.inv, o.id)).toBe(o.n * o.stock); expect(tokens(s)).toBe(200 - o.price * o.stock);
    expect(V.buy(s, 'store', 11)).toMatch('聲望'); ok(s);
    s.time += 1440; expect(V.usedToday(s, 'buy:store:0')).toBe(0);
    s.time += 660; expect(V.buy(s, 'store', 1)).toBe('已經打烊了'); s.time -= 660;
    const poor = visit(1); expect(V.buy(poor, 'store', 0)).toBe('代幣不足'); expect(tokens(poor)).toBe(1);
    const full = visit(0); full.inv.forEach((_, i) => { full.inv[i] = newStack('machete'); }); full.inv[0] = newStack('token', 90); expect(V.buy(full, 'store', 0)).toBe('背包已滿'); expect(tokens(full)).toBe(90);
    const b = visit(0), [id, n, t] = V.buysOf(V.villageDay(b))[0]; addItem(b.inv, id, n * 3);
    expect([V.sell(b, 0), V.sell(b, 0), V.sell(b, 0)]).toEqual([null, null, '今天收夠了']); expect(tokens(b)).toBe(t * 2); expect(count(b.inv, id)).toBe(n); ok(b);
  });
  it('聲望有折扣，捐贈每天各一次', () => {
    const s = visit(0); expect(V.priceOf(s, 50)).toBe(50); s.village.rep = 380; expect(V.repRank(s)).toBe(4); expect(V.priceOf(s, 50)).toBe(40);
    s.village.rep = 39; const [id, n, rep] = V.donationsOf(V.villageDay(s))[0]; expect(V.donate(s, 0).err).toMatch('不足'); addItem(s.inv, id, n * 2);
    expect(V.donate(s, 0)).toEqual({ rep, up: '熟面孔' }); expect(V.donate(s, 0).err).toBeTruthy(); expect(count(s.inv, id)).toBe(n); ok(s);
  });
  it('診所補滿生命，費用依傷勢；完成劇情後減半', () => {
    const s = visit(20); s.player.hp = 20; expect(V.healPrice(s)).toBe(8); s.village.story = 5; expect(V.healPrice(s)).toBe(4);
    expect(V.heal(s)).toBeNull(); expect(s.player.hp).toBe(maxHp(s)); expect(tokens(s)).toBe(16); expect(V.heal(s)).toBe('你很健康');
  });
  it('強化必定成功、越來越貴，並依任務與聲望開放', () => {
    const s = visit(150); addItem(s.inv, 'iron_bar', 19); addItem(s.inv, 'parts', 7); const gun = newStack('pistol'); s.inv[10] = gun;
    expect(V.forge(s, gun)).toMatch('打鐵爐'); s.village.story = 1; expect(V.forge(s, gun)).toBeNull(); expect(gun.u).toBe(1);
    expect(V.forge(s, gun)).toMatch('朋友'); s.village.rep = 220; expect(V.forge(s, gun)).toBeNull(); expect(V.forge(s, gun)).toBeNull(); expect(V.forge(s, gun)).toBe('鐵匠的手藝到 +3 為止，再往上需要神秘的異界強化卷軸');
    expect([tokens(s), count(s.inv, 'iron_bar'), count(s.inv, 'parts')]).toEqual([30, 0, 0]); expect(weaponOf(gun)!.dmg).toBeCloseTo(item('pistol').weapon!.dmg * 1.36);
    ok(s); expect(moveSlot(s, null, { c: 'inv', i: 10 }, { c: 'equip', i: 5 })).toBeNull(); expect(s.equip[5]!.u).toBe(3); s.inv[2] = { ...newStack('pistol'), u: 2 }; sortSlots(s.inv); expect(s.inv[0]!.u).toBe(2); ok(s);
    s.inv[0]!.u = 6; expect(validateSave(s)).toBe('inv 錯誤'); s.inv[0] = { ...newStack('hatchet'), u: 1 }; expect(validateSave(s)).toBe('inv 錯誤');
    expect(['hatchet', 'small_bag', 'torch', 'wood'].some(canUpgrade)).toBe(false); expect(V.forge(visit(), newStack('hatchet'))).toBe('這件物品不能強化');
  });
  it('防具強化有感，全套滿級可突破減傷上限', () => {
    const set = (u?: number) => ['helmet', 'plate_vest', 'boots', null, 'combat_gloves', null, null].map((id) => (id ? { ...newStack(id), ...(u ? { u } : {}) } : null));
    expect(armorOf(set())).toBe(50); expect(guardOf(set())).toBe(0.6); expect(guardOf(set(3))).toBeCloseTo(0.72); expect(armorVal({ id: 'helmet', u: 1 })).toBe(14.4); expect(blockVal({ id: 'iron_shield', u: 3 })).toBeCloseTo(0.49); expect(blockVal({ id: 'helmet', u: 3 })).toBe(0);
  });
  it('鐵匠修理補滿耐久並保留強化與配件', () => {
    const s = visit(20), st = { ...newStack('rifle'), d: 45, u: 1, m: ['scope'] }; expect(V.repairPrice(st)).toBe(4); expect(V.smithRepair(s, st)).toBeNull(); expect(st).toEqual({ id: 'rifle', n: 1, d: 90, u: 1, m: ['scope'] }); expect(tokens(s)).toBe(16); expect(V.repairPrice(newStack('wood'))).toBe(0);
  });
  it('村長任務可以一路完成到最後，聲望足以走到夥伴', () => {
    const s = visit(0);
    for (const q of V.STORY) {
      s.inv.fill(null); expect(V.storyOf(s)).toBe(q);
      if (q.kill) { expect(V.storyKill(s, q.kill[0])).toBe(false); expect(Math.max(...ZONE_IDS.map((z) => ZONES[z].enemies[q.kill![0]] ?? 0))).toBeGreaterThan(0); }
      expect(V.acceptStory(s)).toBeNull(); expect(V.acceptStory(s)).toBeTruthy(); expect(V.claimStory(s)).toBe('任務尚未完成'); expect(V.storyText(s, q)).toMatch(/\d\/\d/);
      if (q.kill) { expect(V.storyKill(s, 'deer')).toBe(false); for (let i = 0; i < q.kill[1]; i++) expect(V.storyKill(s, q.kill[0])).toBe(true); expect(ENEMIES[q.kill[0]]).toBeTruthy(); } else for (const [id, n] of Object.entries(q.bring!)) addItem(s.inv, id, n);
      const out = V.claimStory(s); expect(typeof out).toBe('object'); expect(tokens(s)).toBe(q.token); if (q.item) expect(count(s.inv, q.item[0])).toBe(q.item[1]); ok(s);
    }
    expect(V.storyOf(s)).toBeUndefined(); expect(V.repRank(s)).toBe(3); expect(V.storyReady(s)).toBe(false);
  });
  it('酒館情報：藏匿箱出現在野外，開過後保留到區域重生', () => {
    for (let k = 0; k < 40; k++) {
      const s = visit(); s.nextId = k + 3; expect(V.buyTip(s, k % 3 / 3)).toBeNull(); expect(V.buyTip(s)).toMatch('先去');
      const { z, id } = s.village.tip!, st = enterZone(s, z, k * 977 + 1), w = generate(z, st.seed), b = V.tipBox(s, z, st, w)!;
      expect(b).toBeTruthy(); expect(V.tipBox(s, z, st, w)).toEqual(b); expect(V.tipBox(s, 'home', st, w)).toBeNull();
      const cs = w.walls.map((r) => ({ ...r, tall: true })), nav = new Nav(ZONES[z].half, cs); nav.update(0, ZONES[z].half - 5); expect(nav.near(b.x, b.z, 1.5)).toBeGreaterThanOrEqual(0);
      const loot = openBox(st, b); expect(loot.some(Boolean)).toBe(true); s.village.tip!.open = true; expect(V.tipBox(s, z, st, w)).toEqual(b); ok(s);
      loot.fill(null); expect(Array.isArray(salvage(st, b))).toBe(true); expect(boxGone(st, `tip${id}`)).toBe(true);
      s.time += 1441; expect(V.tipBox(s, z, enterZone(s, z, 5), generate(z, 5))).toBeNull(); expect(V.buyTip(s)).toBeNull();
    }
  });
  it('酒館情報：屍潮方向只對下一次有效', () => {
    const s = visit(); expect(V.buyIntel(s, 0.6)).toBeNull(); expect(V.intelNow(s)!.side).toBe(2); expect(V.buyIntel(s)).toBe('已經打聽過了'); expect(V.hordeWaves(s)).toHaveLength(3); s.horde.next += 4; expect(V.intelNow(s)).toBeUndefined(); ok(s);
  });
  it('雇用專長幫手：需要聲望與床位，專長工作產出加倍', () => {
    const s = visit(); expect(V.hire(s)).toMatch('聲望'); s.village.rep = 40; expect(V.hire(s)).toMatch('床'); expect(tokens(s)).toBe(200);
    for (let i = 0; i < 2; i++) s.builds.push({ id: s.nextId++, t: 'bed', x: i, z: 0, dir: 0, tier: 0, hp: 10 });
    const h = V.hireling(s)!; expect(V.hire(s)).toBeNull(); expect(s.crew[0]).toMatchObject({ who: h.who, sp: h.sp, job: h.sp }); expect(V.hire(s)).toBe('今天沒有人找工作'); expect(tokens(s)).toBe(200 - V.priceOf(s, 40)); ok(s);
    s.builds.push({ id: 99, t: 'chest', x: 5, z: 5, dir: 0, tier: 0, hp: 10, box: Array(20).fill(null) }); const box = s.builds.at(-1)!.box!;
    const got = (sp?: 'gather') => { box.fill(null); s.time = 1440 * 5 + 700; s.crew = [{ id: 1, who: 1, job: 'gather', food: 100, last: s.time - 60, ...(sp ? { sp } : {}) }]; runCrew(s, () => 0); return count(box, 'wood'); };
    const base = got(); expect(base).toBeGreaterThan(0); expect(got('gather')).toBe(base * 2); s.village.used = {}; expect(new Set(Array.from({ length: 40 }, (_, d) => { s.time = d * 1440 + 700; return V.hireling(s)!.sp; })).size).toBe(3);
  });
  it('沒有村莊欄位的舊存檔可以升級', () => {
    const s = newSave() as Partial<SaveData>; delete s.village; expect(validateSave(s)).toBeNull(); upgradeSave(s as SaveData); expect(s.village).toEqual(V.newVillage());
    s.village!.story = 99; expect(validateSave(s)).toBe('village 錯誤');
  });
});
