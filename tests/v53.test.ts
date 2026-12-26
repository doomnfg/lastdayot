import { describe, expect, it } from 'vitest';
import { cropRate, CROPS } from '../shared/crops.ts';
import * as EV from '../shared/events.ts';
import { exposed, runQuake, sheltered, tickExtreme } from '../shared/extreme.ts';
import { addItem, count } from '../shared/inventory.ts';
import { isItem, item } from '../shared/items.ts';
import type { ItemDef } from '../shared/items.ts';
import * as L from '../shared/lab.ts';
import { checkLot, goodsOf, payout, priceRange, sellable, takePlain, worth } from '../shared/market.ts';
import { eatMeal, mealBonus, MEALS, mealWorth } from '../shared/meal.ts';
import { wearPet } from '../shared/petgear.ts';
import { recipeById } from '../shared/recipes.ts';
import { claimRush, endlessOf, RUSH_BOSSES, rushBoss, rushPower, rushSave, rushSupply } from '../shared/rush.ts';
import { bonus } from '../shared/skills.ts';
import { rushRule } from '../shared/weekly.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { ZoneState } from '../shared/save.ts';
import { extremeOf, nextExtreme, quakeIn, weatherAt } from '../shared/weather.ts';
import { generate } from '../shared/worldgen.ts';
import { ENEMIES } from '../shared/zones.ts';

describe('作物與料理', () => {
  it('每種作物都有配方；當季長得較快', () => {
    for (const id of Object.keys(CROPS)) expect(recipeById.get(id), id).toBeTruthy();
    expect(cropRate('garden:corn', 1, 1)).toBeGreaterThan(cropRate('garden:corn', 0, 1));
  });
  it('料理加成只留一種，時間到就消失', () => {
    const s = newSave();
    for (const id of Object.keys(MEALS)) expect(isItem(id), id).toBe(true);
    eatMeal(s, 'tomato_stew'); expect(mealBonus(s, 'melee')).toBe(0.15); expect(mealWorth(s, 'tomato_stew')).toBe(false); expect(validateSave(s)).toBeNull();
    eatMeal(s, 'herb_steak'); expect(mealBonus(s, 'melee')).toBe(0); expect(mealBonus(s, 'ranged')).toBe(0.15);
    s.time += MEALS.herb_steak.min; expect(mealBonus(s, 'ranged')).toBe(0);
  });
});
describe('極端天氣', () => {
  /** 找出第一次出現的某種極端天氣 */
  const first = (k: string) => { for (let i = 1; i < 400; i++) { const e = extremeOf(i); if (e?.k === k) return e; } throw new Error(k); };
  it('四種都會出現，預報與實際一致', () => {
    for (const k of ['acid', 'sand', 'freeze'] as const) { const e = first(k); expect(weatherAt(e.at)).toBe(k); expect(nextExtreme(e.at - 1)).toEqual(e); }
    let n = 0; for (let d = 0; d < 6000; d++) n += Number(quakeIn(d * 1440, (d + 1) * 1440) !== null); expect(6000 / n).toBeGreaterThan(40); expect(6000 / n).toBeLessThan(70);
    const q = first('quake'); expect(quakeIn(q.at - 1, q.at)).toBe(q.at); expect(quakeIn(q.at, q.at + 10)).toBeNull();
  });
  it('酸雨在戶外扣血但不致死，室內與防毒面具不受影響', () => {
    const s = newSave(), p = s.player; s.time = first('acid').at; p.zone = 'gas'; p.hp = 50;
    expect(exposed(s, false)).toBe('acid'); expect(exposed(s, true)).toBeNull(); expect(sheltered('gas', 0, -12)).toBe(true); expect(sheltered('gas', 0, 10)).toBe(false);
    tickExtreme(s, 60, false); expect(p.hp).toBeLessThan(50); tickExtreme(s, 9999, false); expect(p.hp).toBe(10);
    s.equip[0] = { id: 'gas_mask', n: 1, d: 10 }; expect(exposed(s, false)).toBeNull();
  });
  it('地震不會震垮建築，同一次只發生一回', () => {
    const s = newSave(), at = first('quake').at; s.quake = at - 5; s.time = at + 5;
    const r = runQuake(s, () => 0.5); expect(r?.ore).toBeGreaterThan(0); expect(s.builds.every((b) => b.hp >= 1)).toBe(true); expect(runQuake(s)).toBeNull(); expect(validateSave(s)).toBeNull();
  });
});
describe('寵物', () => {
  it('馴服第二隻會進避難所，可以替換並穿護甲', () => {
    const s = newSave(); s.player.level = 20; addItem(s.inv, 'raw_meat', 9); addItem(s.inv, 'raw_fish', 9); addItem(s.inv, 'pet_vest', 1);
    for (let i = 0; i < 3; i++) expect(EV.feedStray(s, 'dog')).toBeNull();
    for (let i = 0; i < 3; i++) expect(EV.feedStray(s, 'cat')).toBeNull();
    expect(s.pet!.kind ?? 'dog').toBe('dog'); expect(EV.switchPet(s, 'cat')).toBeNull(); expect(s.pet!.kind).toBe('cat'); expect(s.kennel).toHaveLength(1);
    expect(wearPet(s, 'pet_vest')).toBeNull(); expect(EV.petGuard(s.pet!, 100)).toBe(75); expect(validateSave(s)).toBeNull();
  });
  it('等級不足時不會跟來', () => { const s = newSave(); addItem(s.inv, 'raw_fish', 5); expect(EV.feedStray(s, 'bear')).toContain('等級'); expect(count(s.inv, 'raw_fish')).toBe(5); });
});
describe('首領連戰', () => {
  it('首領逐隻變強；獎勵每階一次；挑戰存檔不能寫回', () => {
    for (const t of RUSH_BOSSES) expect(ENEMIES[t], t).toBeTruthy();
    expect(rushPower(8).hp).toBeGreaterThan(rushPower(0).hp);
    const s = newSave(); expect(claimRush(s, 5, 0)).toEqual([]); expect(claimRush(s, 5, 3).length).toBeGreaterThan(0); expect(claimRush(s, 5, 3)).toEqual([]); expect(claimRush(s, 5, 9).length).toBeGreaterThan(0); expect(validateSave(s)).toBeNull();
    expect(validateSave(rushSave(5))).not.toBeNull();
  });
  it('無限挑戰：從第 10 隻起不論輪到誰都逐隻變強；額外獎勵只給一次', () => {
    const real = (i: number) => { const b = ENEMIES[rushBoss(i)], q = rushPower(i); return { hp: b.hp * q.hp, dmg: b.dmg * q.dmg, fast: q.fast, cd: q.cd }; };
    expect([endlessOf(8), endlessOf(9), rushBoss(9), rushBoss(17)]).toEqual([0, 1, RUSH_BOSSES[0], RUSH_BOSSES[8]]);
    for (let i = 9; i < 60; i++) { const a = real(i - 1), b = real(i); expect(b.hp, `${i}`).toBeGreaterThan(a.hp); expect(b.dmg, `${i}`).toBeGreaterThan(a.dmg); expect(b.fast).toBeGreaterThanOrEqual(a.fast); expect(b.cd).toBeLessThanOrEqual(a.cd); }
    const s = newSave(); expect(claimRush(s, 5, 9).length).toBeGreaterThan(0); expect(claimRush(s, 5, 11)).toEqual([]); expect(claimRush(s, 5, 18).length).toBeGreaterThan(0); expect(claimRush(s, 5, 40)).toEqual([]); expect(validateSave(s)).toBeNull();
  });
  it('無限挑戰的整備：修好裝備、補回壞掉的武器與用掉的彈藥，重複整備不會愈補愈多', () => {
    for (let week = 0; week < 6; week++) {
      const s = rushSave(week), tally = () => { const m: Record<string, number> = {}; for (const x of [...s.inv, ...s.equip]) if (x && (item(x.id).dur || ['ammo_9mm', 'shell', 'arrow'].includes(x.id))) m[x.id] = (m[x.id] ?? 0) + x.n; return m; }, before = tally();
      s.equip[5] = null; for (const x of s.inv) if (x && item(x.id).dur) x.d = 1; for (const x of s.inv) if (x && ['ammo_9mm', 'shell', 'arrow'].includes(x.id)) x.n = 3; s.inv = s.inv.map((x) => (x?.id === 'medkit' ? null : x));
      for (let k = 0; k < 3; k++) { rushSupply(s, week); expect(tally(), `${week}`).toEqual(before); expect(count(s.inv, 'medkit')).toBe(2); }
      for (const x of s.inv) if (x && item(x.id).dur) expect(x.d).toBeGreaterThanOrEqual(item(x.id).dur!);
    }
  });
  it('每種規則的武器與彈藥都足以打完九隻，並留一半以上的餘裕', () => {
    for (let week = 0; week < 6; week++) {
      const s = rushSave(week), r = rushRule(week), all = [...s.inv, ...s.equip], arms = all.flatMap((x) => (x && item(x.id).weapon ? [item(x.id)] : []));
      const hit = (d: ItemDef) => d.weapon!.dmg * (d.weapon!.pellets ?? 1) * (1 + bonus(s, d.weapon!.ammo ? 'ranged' : 'melee')) * (r.mine ?? 1);
      const need = RUSH_BOSSES.reduce((a, t, i) => a + ENEMIES[t].hp * rushPower(i).hp * (r.hp ?? 1), 0), best = Math.max(...arms.map((d) => hit(d) * d.dur!));
      const have = arms.reduce((a, d) => a + hit(d) * Math.min(d.dur!, d.weapon!.ammo ? count(all, d.weapon!.ammo) : Infinity), 0);
      // 近戰不受彈藥限制，維修包才算進來
      const fix = r.ban === 'melee' ? 0 : best * 0.6 * count(all, 'repair_kit');
      expect((have + fix) / need, r.name).toBeGreaterThan(1.5);
    }
  });
});
describe('研究所與遊樂園', () => {
  const st = (seed: number): ZoneState => ({ seed, gone: [], loot: {}, at: 0 }) as unknown as ZoneState;
  it('三道門各有開法，錯誤答案打不開，密碼可由紙條拼出', () => {
    const s = newSave(), z = st(77);
    expect(L.unlock(s, z, 'card')).toContain('門禁卡'); addItem(s.inv, 'lab_card', 1); expect(L.unlock(s, z, 'card')).toBeNull(); expect(count(s.inv, 'lab_card')).toBe(0);
    const code = [0, 1, 2].map((i) => Number(/\d/.exec(L.noteText(77, i))![0])); expect(L.unlock(s, z, 'code', [0, 0, 0])).toBe('密碼錯誤'); expect(L.unlock(s, z, 'code', code)).toBeNull();
    expect(L.unlock(s, z, 'power', L.powerStart(77))).not.toBeNull(); expect(L.unlock(s, z, 'power', Array(9).fill(true))).toBeNull(); expect(L.opened(z, 'power')).toBe(true);
  });
  it('配電盤題目一定有解，而且不會一開始就全亮', () => {
    for (let seed = 1; seed < 300; seed++) {
      const b = L.powerStart(seed); expect(b.every(Boolean), `${seed}`).toBe(false);
      let ok = false; for (let m = 0; m < 512 && !ok; m++) { let x = b; for (let i = 0; i < 9; i++) if (m >> i & 1) x = L.press(x, i); ok = x.every(Boolean); }
      expect(ok, `${seed}`).toBe(true);
    }
  });
  it('研究所有三道門與三張紙條，遊樂園有團長', () => {
    for (let seed = 0; seed < 30; seed++) { const w = generate('institute', seed); expect(w.locks).toHaveLength(3); expect(w.notes).toHaveLength(3); expect(generate('funpark', seed).enemies.some((e) => e.t === 'ringmaster')).toBe(true); }
  });
});
describe('玩家市集規則', () => {
  it('價格範圍合理；貨幣與異世界武器不能交易', () => {
    for (const id of ['token', 'red_envelope', 'azure_sword', 'nope']) expect(worth(id), id).toBe(0);
    const [lo, hi] = priceRange('iron_bar', 20); expect(checkLot('iron_bar', 20, lo)).toBeNull(); expect(checkLot('iron_bar', 20, hi)).toBeNull(); expect(checkLot('iron_bar', 20, hi + 1)).toContain('價格'); expect(checkLot('iron_bar', 20, lo - 1)).toContain('價格'); expect(checkLot('iron_bar', 51, 60)).toContain('最多');
    expect(payout(100)).toBe(95); expect(payout(1)).toBe(1);
  });
  it('只能掛出全新、沒上鎖的物品', () => {
    const s = newSave(); s.inv.fill(null); addItem(s.inv, 'iron_bar', 30); s.inv[5] = { id: 'iron_bar', n: 10, k: 1 }; s.inv[6] = { id: 'machete', n: 1, d: 3 };
    expect(sellable(s, 'iron_bar')).toBe(30); expect(goodsOf(s).some(([id]) => id === 'machete')).toBe(false); expect(takePlain(s, 'iron_bar', 31)).toBe(false); expect(takePlain(s, 'iron_bar', 30)).toBe(true); expect(count(s.inv, 'iron_bar')).toBe(10);
  });
  it('進行中的交易會隨存檔保留，格式錯誤則拒絕', () => {
    const s = newSave(); s.deals = [{ op: 'post', run: 'a'.repeat(24), item: 'wood', n: 5, price: 999 }]; expect(validateSave(s)).toBeNull(); s.deals = [{ op: 'take', run: 'x', id: 1 }]; expect(validateSave(s)).toContain('市集');
  });
});
