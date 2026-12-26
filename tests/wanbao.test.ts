import { expect, test } from 'vitest';
import { valueOf } from '../shared/auction.ts';
import { isCharm } from '../shared/charms.ts';
import { townTier, wealth } from '../shared/growth.ts';
import { newStack, type Stack } from '../shared/inventory.ts';
import { item, type ItemId } from '../shared/items.ts';
import { needPlan } from '../shared/learn.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { count } from '../shared/inventory.ts';
import * as V from '../shared/village.ts';
import * as W from '../shared/wanbao.ts';

const at = (s: ReturnType<typeof newSave>, day: number) => { s.time = 1440 * day + 600; };
const city = (wan = true) => { const s = newSave(); at(s, 7); s.village.rep = 5000; s.village.tier = 2; s.village.fund = 30; s.village.lv = { chief: 2, store: wan ? 3 : 2, smith: 2, clinic: 2, tavern: 2 }; if (wan) s.village.wan = { spent: 0 }; s.equip[3] = newStack('large_bag'); s.inv = Array(25).fill(null); for (let i = 0; i < 12; i++) s.inv[i] = { ...newStack('token'), n: 999 }; return s; };
const tokens = (s: ReturnType<typeof newSave>) => count(s.inv, 'token');

test('改建條件：河谷城、雜貨店等級 3；其他店維持兩次', () => {
  const s = city(false); for (const [id, n] of Object.entries(V.WAN_COST.cost)) if (id !== 'token') s.inv[s.inv.indexOf(null)] = { ...newStack(id as ItemId), n: n! };
  s.village.fund = 0; expect(V.invest(s, 'store').err).toMatch('升格'); s.village.fund = 30; expect(V.invest(s, 'smith').err).toBe('已達最高等級');
  const was = wealth(s), t = tokens(s); expect(V.invest(s, 'store').rep).toBe(V.WAN_COST.rep); expect(t - tokens(s)).toBe(300); expect(V.isWan(s)).toBe(true); expect(V.shopName(s, 'store')).toBe('萬寶閣'); expect(wealth(s)).toBe(was + 30); expect(townTier(s)).toBe(2);
  expect(V.invest(s, 'store').err).toBe('已達最高等級'); expect(validateSave(s)).toBeNull(); s.village.lv!.smith = 3 as never; expect(validateSave(s)).toBe('village 錯誤');
});
test('舊存檔可讀，萬寶閣紀錄會檢查', () => {
  const s = city(false); expect(validateSave(s)).toBeNull(); expect(V.vipOf(s)).toBe(0); expect(W.buyRare(s, 0)).toMatch('萬寶閣');
  for (const bad of [null, { spent: -1 }, { spent: 1.5 }, { spent: 0, gift: 'x' }, { spent: 0, hold: { k: 0, price: 10, paid: 20 } }]) { s.village.wan = bad as never; expect(validateSave(s), JSON.stringify(bad)).toBe('village 錯誤'); }
});
test('日常貨品保留原順序，每樣多一份', () => { for (let d = 1; d < 40; d++) { const a = V.offersOf('store', d, 2), b = V.offersOf('store', d, 3); expect(b.slice(0, a.length)).toEqual(a.map((o) => ({ ...o, stock: o.stock + 1 }))); } });
test('珍寶櫃與鎮店之寶：同一天相同、不賣限定品、不低於估價 1.2 倍', () => {
  const s = city(), ban = (x: Stack) => { expect(isCharm(x.id), x.id).toBe(false); expect(needPlan(x.id), x.id).toBe(false); expect(['star_scroll', 'keycard'].includes(x.id), x.id).toBe(false); expect(valueOf(x), x.id).toBeGreaterThan(0); expect(W.tagPrice(s, x)).toBeGreaterThan(valueOf(x) * 1.2); };
  s.bond = { ...s.bond, store: { ...(s.bond?.store ?? {}), p: 9999 } } as never; s.village.wan!.spent = 9999;
  for (let d = 0; d < 200; d++) { const l = W.rareOf(d); expect(l).toEqual(W.rareOf(d)); expect(l).toHaveLength(6); expect(new Set(l.map((x) => x.id)).size).toBe(6); l.forEach(ban); const gun = l.filter((x) => item(x.id).weapon?.ammo && item(x.id).weapon!.ammo !== 'arrow' && item(x.id).cat === '武器').map((x) => x.id); expect(gun.every((id) => id === 'rifle'), gun.join()).toBe(true); }
  W.GRANDS.forEach((_, k) => ban(W.grandOf(k)));
});
test('珍寶櫃每件一天一份，背包滿了不扣錢', () => {
  const s = city(), p = W.tagPrice(s, W.rareOf(7)[0]), t = tokens(s); expect(W.buyRare(s, 0)).toBeNull(); expect(t - tokens(s)).toBe(p); expect(s.village.wan!.spent).toBe(p); expect(W.buyRare(s, 0)).toMatch('買過');
  const f = city(); f.inv = f.inv.map((x) => x ?? { ...newStack('wood'), n: 50 }); const w = tokens(f); expect(W.buyRare(f, 5)).toBe('背包已滿'); expect(tokens(f)).toBe(w); expect(f.village.wan!.spent).toBe(0); at(f, 7); f.time += 720; expect(W.buyRare(f, 0)).toBe('已經打烊了');
});
test('買進再賣回一定虧錢，日常貨品也是', () => {
  const s = city(); s.village.wan!.spent = 9999;
  for (let d = 0; d < 120; d++) { for (const x of W.rareOf(d)) if (W.wanted(x)) expect(W.salePrice(x) * x.n, x.id).toBeLessThan(W.tagPrice(s, x)); for (const lv of [0, 3]) for (const o of V.offersOf('store', d, lv)) if (W.wanted(newStack(o.id))) expect(W.salePrice(newStack(o.id)) * o.n, o.id).toBeLessThan(Math.floor(o.price * 0.6)); for (const o of V.offersOf('clinic', d, 2)) if (W.wanted(newStack(o.id))) expect(W.salePrice(newStack(o.id)) * o.n, o.id).toBeLessThan(Math.floor(o.price * 0.6)); }
});
test('高價收購：只收指定種類，每天有上限', () => {
  const s = city(); s.inv[20] = newStack('machete'); s.inv[21] = { ...newStack('ruby1'), n: 3 }; s.inv[22] = { ...newStack('machete'), k: 1 } as never; s.inv[23] = { ...newStack('wood'), n: 9 }; const l = W.salesFor(s); expect(l.map((x) => x.st.id).sort()).toEqual(['machete', 'ruby1']);
  const r = l.find((x) => x.st.id === 'ruby1')!, t = tokens(s); expect(W.sellWan(s, r.key, 'machete')).toMatch('找不到'); expect(W.sellWan(s, r.key, 'ruby1')).toBeNull(); expect(tokens(s) - t).toBe(r.price); expect(count(s.inv, 'ruby1')).toBe(2);
  for (let i = 1; i < W.WAN.sells; i++) V.useToday(s, 'wansell'); expect(W.sellWan(s, r.key, 'ruby1')).toBe('今天收夠了');
});
test('訂金：保留到下一期，過期只能全數退回', () => {
  const s = city(), k = W.weekOf(s), t = tokens(s), price = W.tagPrice(s, W.grandOf(k)); expect(W.reserve(s)).toBeNull(); const h = W.holdOf(s)!; expect(h).toEqual({ k, price, paid: Math.ceil(price * 0.2) }); expect(t - tokens(s)).toBe(h.paid); expect(validateSave(s)).toBeNull(); expect(W.buyGrand(s)).toMatch('訂金');
  at(s, 7 * (k + 1) + 1); expect(W.holdLate(s)).toBe(false); expect(W.collectHold(s)).toBeNull(); expect(t - tokens(s)).toBe(price); expect(count(s.inv, W.grandOf(k).id)).toBe(1); expect(W.holdOf(s)).toBeUndefined(); expect(s.village.wan!.spent).toBe(price); expect(W.grandLock(s)).toBeNull();
  const o = city(), t0 = tokens(o); W.reserve(o); at(o, 7 * (W.weekOf(o) + 2) + 1); expect(W.collectHold(o)).toMatch('期限'); expect(W.dropHold(o)).toBeNull(); expect(tokens(o)).toBe(t0); expect(o.village.wan!.spent).toBe(0);
});
test('貴客卡：門檻、折扣上限與金卡贈禮', () => {
  const s = city(), base = V.priceOf(s, 1000, 'store'); expect(W.takeGift(s)).toMatch('金卡'); for (const [spent, k] of [[299, 0], [300, 1], [1000, 2], [2500, 3]]) { s.village.wan!.spent = spent; expect(V.vipOf(s)).toBe(k); } expect(V.priceOf(s, 1000, 'store')).toBeLessThan(base); expect(V.priceOf(s, 1000, 'clinic')).toBe(V.priceOf(city(), 1000, 'clinic'));
  expect(W.takeGift(s)).toBeNull(); expect(W.takeGift(s)).toMatch('領過'); at(s, 15); expect(W.takeGift(s)).toBeNull(); expect(validateSave(s)).toBeNull();
});
