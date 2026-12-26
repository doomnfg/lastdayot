import { describe, expect, it } from 'vitest';
import { AUCTION, consign, consignLeft, lotDone, lotsOf, newShow, nextBid, offersFor, openLot, quitters, rivalBid, valueOf, winLot, YOU, youBid } from '../shared/auction.ts';
import { errands, hauntsOf } from '../shared/errands.ts';
import { newStack } from '../shared/inventory.ts';
import { isItem } from '../shared/items.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { stock } from '../shared/stock.ts';
import { ZONES } from '../shared/zones.ts';
import { rng } from '../shared/worldgen.ts';

const city = () => { const s = newSave(); s.time = 4 * 1440 + 660; s.village.tier = 2; s.village.fund = 30; s.inv.fill(null); s.inv[0] = { id: 'token', n: 999 }; return s; };
describe('友克鑫拍賣會', () => {
  it('每天五件拍品固定、都有估價，存進背包後存檔有效', () => {
    for (let d = 0; d < 400; d++) {
      const a = lotsOf(d); expect(a).toEqual(lotsOf(d)); expect(a).toHaveLength(AUCTION.lots); expect(new Set(a.slice(0, 3).map((x) => x.id)).size).toBe(3);
      for (const x of a) { expect(isItem(x.id), x.id).toBe(true); expect(valueOf(x), x.id).toBeGreaterThan(5); }
      const s = city(); a.forEach((x, i) => { s.inv[i + 1] = x; }); expect(validateSave(s)).toBeNull();
    }
  });
  it('喊價一定會結束，價格只升不降，不超過底線', () => {
    for (let k = 0; k < 300; k++) {
      const R = rng(k), x = newShow(100, 0.5, R); let last = x.price, i: number | null, n = 0;
      while ((i = rivalBid(x, R)) !== null) { expect(x.price).toBeGreaterThanOrEqual(last); expect(x.price).toBeLessThanOrEqual(x.rivals[i].cap); last = x.price; quitters(x); expect(++n).toBeLessThan(200); }
    }
  });
  it('得標才付款，每件每天一次；城以下不能進場', () => {
    const s = city(), o = openLot(s, 0); if ('err' in o) throw new Error(o.err);
    const p = nextBid(o.show); expect(youBid(o.show)).toBe(p); expect(o.show.lead).toBe(YOU); expect(stock(s, 'token')).toBe(999);
    expect(winLot(s, o.st!, p)).toBeNull(); expect(stock(s, 'token')).toBe(999 - p); expect(s.inv).toContainEqual(o.st); expect(lotDone(s, 0)).toBe(true); expect(openLot(s, 0)).toHaveProperty('err'); expect(validateSave(s)).toBeNull();
    expect(winLot(s, o.st!, 99999)).toBe('金幣不足');
    const v = city(); v.village.tier = 1; v.village.fund = 0; expect(openLot(v, 0)).toHaveProperty('err');
  });
  it('委託：成交扣物品並付款，流標退回，名額兩次；鎖定的不列出', () => {
    let sold = 0, back = 0;
    for (let k = 0; k < 120; k++) {
      const s = city(); s.inv[1] = newStack('rifle'); s.inv[2] = { ...newStack('machete'), k: 1 }; expect(offersFor(s).map((x) => x.st.id)).toEqual(['rifle']);
      const r = consign(s, offersFor(s)[0].key, k % 2 ? 1.25 : 0.5, rng(k)); if ('err' in r) throw new Error(r.err);
      if (r.price) { sold++; expect(s.inv[1]?.id === 'rifle').toBe(false); expect(stock(s, 'token')).toBe(999 + r.price - r.fee); } else { back++; expect(s.inv[1]?.id).toBe('rifle'); expect(stock(s, 'token')).toBe(999); }
      expect(consignLeft(s)).toBe(1); expect(validateSave(s)).toBeNull();
    }
    expect(sold).toBeGreaterThan(60); expect(back).toBeGreaterThan(2);
  });
});
describe('世界地圖的任務地點', () => {
  it('洞穴巨怪在怪物洞穴，送信、搜刮與交件各有地點', () => {
    expect(hauntsOf(['boss'], 42)).toEqual(['cave']); expect(hauntsOf(['foreman'], 42)).toEqual(['mine']); expect(hauntsOf(['walker'], 1).length).toBeLessThanOrEqual(3);
    for (const z of hauntsOf(['walker', 'runner'], 1)) expect(ZONES[z].lv ?? 1).toBe(1);
    const s = city(); s.village.story = 7; s.village.on = true; expect(errands(s)[0]).toMatchObject({ name: '洞穴裡的惡夢', z: ['cave'] });
    s.village.prog = 1; expect(errands(s)[0]).toMatchObject({ z: ['village'], ok: true });
  });
  it('每一種委託都能算出地點或說明', async () => {
    const { ALL_JOBS } = await import('../shared/adventure.ts');
    for (const j of ALL_JOBS) { const s = city(); s.player.level = 50; s.adv.list = [{ id: j.id, prog: j.goals.map(() => 0) }]; const [e] = errands(s); expect(e.z.length > 0 || !!e.note, j.id).toBe(true); for (const z of e.z) expect(ZONES[z].up ?? '', j.id).toBe(''); }
  });
});
