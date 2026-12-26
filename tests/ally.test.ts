import { expect, it } from 'vitest';
import { heroOf, heroPower, validAlly } from '../shared/ally.ts';
import { homeView, NOTES, parsePost, THANK_NOTE, validPosts } from '../shared/homes.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { EQUIP_ORDER, RIGHT } from '../shared/items.ts';
import * as M from '../shared/maze.ts';
import * as P from '../shared/peddler.ts';
import { newSave, validateSave } from '../shared/save.ts';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
it('分身只複製外觀、等級與裝備種類；內容壞掉也不會出錯', () => {
  const s = newSave(); s.equip[EQUIP_ORDER.indexOf('head')] = newStack('helmet'); s.equip[RIGHT] = newStack('rifle'); s.look = { dye: {}, face: {}, saved: [null] };
  const v = homeView({ id: 3, name: '小華', builds: 1, level: 22, time: 1, likes: 0, liked: 0, gifted: 0, data: '[]', equip: JSON.stringify(s.equip), look: JSON.stringify(s.look) });
  expect(v.hero!.hand).toBe('rifle'); expect(v.hero!.wear[0]).toBe('helmet'); expect(v.hero!.look).not.toHaveProperty('saved'); expect(heroPower(v.hero!).shoot).toBe(true);
  const me = newSave(); me.ally = { id: 3, name: v.name, hero: v.hero! }; expect(validateSave(clone(me))).toBeNull();
  me.ally.hero.wear[0] = 'nope'; expect(validateSave(clone(me))).toBe('合作防守錯誤');
  const bad = heroOf(NaN, 'x', { dye: 5 }); expect(bad).toEqual({ level: 1, wear: Array(9).fill(null), hand: null }); expect(validAlly({ id: 1, name: 'a', hero: { ...bad, wear: Array(5).fill(null) } }), '舊資料只有五項').toBe(true); expect(validAlly({ id: 1, name: 'a', hero: bad })).toBe(true); expect(heroPower(heroOf(200, [], null)).dmg).toBeLessThanOrEqual(75);
  const p = { op: 'gift', run: 'abcdefabcdefabcdef12', host: 3, item: 'medkit', n: 2, note: THANK_NOTE, at: 5 }; expect(parsePost(p)).toMatchObject({ note: NOTES.length - 1 }); expect(validPosts([p])).toBe(true);
});
it('怪物廣場約 5%：沒有隔間、怪物很多、出發點附近安全；第 1 層與傳送門樓層不會出現', () => {
  let n = 0, all = 0;
  for (let seed = 1; seed <= 1500; seed++) for (const d of [2, 5, 14]) { all++; if (!M.swarmAt(seed, d)) continue; n++; if (n > 40) continue;
    const w = M.mazeWorld(seed, d); expect(w.walls.every((q) => Math.abs(q.x) > 0 || Math.abs(q.z) > 20)).toBe(true); expect(w.walls.filter((q) => Math.abs(q.x) < 20 && Math.abs(q.z) < 20 && q.w < 30)).toEqual([]);
    expect(w.enemies).toHaveLength(Math.min(60, 34 + d)); for (const e of w.enemies) expect(Math.hypot(e.x - w.start!.x, e.z - w.start!.z)).toBeGreaterThan(10); expect(w.shop).toBeUndefined(); }
  expect(n / all).toBeGreaterThan(0.04); expect(n / all).toBeLessThan(0.06);
  for (let seed = 1; seed < 400; seed++) for (const d of [1, 3, 6]) { expect(M.swarmAt(seed, d)).toBe(false); expect(M.shopAt(seed, d)).toBe(false); }
});
it('迷宮商人：買、賣、現金上限，偷竊後記恨三天', () => {
  let n = 0; for (let i = 0; i < 4000; i++) if (M.shopAt(i, 4)) { n++; if (n < 30) { const w = M.mazeWorld(i, 4); expect(w.shop).toBeTruthy(); expect(w.enemies.every((e) => Math.hypot(e.x - w.shop!.x, e.z - w.shop!.z) > 7)).toBe(true); } }
  expect(n / 4000).toBeGreaterThan(0.09); expect(n / 4000).toBeLessThan(0.14);
  const s = newSave(); s.player.zone = 'maze'; M.gotoFloor(s, 9); const st = M.mazeFloor(s); s.inv.fill(null);
  const wares = P.waresOf(st.seed, 9); expect(wares).toHaveLength(6); expect(wares[0].id).toBe('home_scroll');
  expect(P.buyWare(s, st, 0)).toBe('身上的代幣不足'); addItem(s.inv, 'token', 100); const cash = P.cashOf(st, 9); expect(P.buyWare(s, st, 0)).toBeNull(); expect(P.cashOf(st, 9)).toBe(cash + 12); expect(count(s.inv, 'token')).toBe(88); expect(P.buyWare(s, st, 0)).toBe('已經賣完了');
  s.inv[5] = { ...newStack('medkit'), n: 5 }; expect(P.sellSlot(s, st, 5)).toBe(16); expect(count(s.inv, 'medkit')).toBe(0); expect(count(s.inv, 'token')).toBe(104); s.inv[5] = { ...newStack('skill_book'), n: 40 }; expect(P.sellSlot(s, st, 5)).toMatch('只剩'); expect(P.canSell(s, s.inv.findIndex((x) => x?.id === 'token'))).toBe(0);
  // 任何貨買進再賣回都不會賺錢
  for (let q = 0; q < 200; q++) for (const w of P.waresOf(q, 30)) expect(P.offerFor(w.id, w.n), w.id).toBeLessThan(w.price);
  expect(Array.isArray(P.robShop(s, st))).toBe(true); expect(P.angry(s)).toBe(true); expect(P.robShop(s, st)).toBeTypeOf('string'); expect(P.wareCost(s, wares[1])).toBe(wares[1].price * 2); expect(P.buyWare(s, st, 1)).toBe('已經賣完了');
  expect(validateSave(clone(s))).toBeNull(); s.time += P.GRUDGE; expect(P.angry(s)).toBe(false);
});
