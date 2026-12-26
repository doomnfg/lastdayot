import { readdirSync, readFileSync } from 'node:fs';
import * as W from '../shared/weather.ts';
import { describe, expect, it } from 'vitest';
import { beastOn, charmLot, headline, lotsOf, offersFor, openLot, runeDay, valueOf, winLot } from '../shared/auction.ts';
import { chestFrom, gradeOf } from '../shared/bosschest.ts';
import { CHARM_IDS, CHARM_ODDS, CHARMS, charmDesc, charmOf, charmsGot, CV, featherRise, goldUp, isCharm, keepCharm, PITY, rollCharm, SOLD, validCharm } from '../shared/charms.ts';
import { parseCode } from '../shared/code.ts';
import { ACHS, discover } from '../shared/codex.ts';
import { canUpgrade } from '../shared/forge.ts';
import { ICONS } from '../shared/icons.ts';
import { newStack } from '../shared/inventory.ts';
import { AMULET, item, ITEMS } from '../shared/items.ts';
import { nextLoop } from '../shared/loop.ts';
import { worth } from '../shared/market.ts';
import { RECIPES } from '../shared/recipes.ts';
import { precious, yields } from '../shared/recycle.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { SETS, setBonus, setCount } from '../shared/sets.ts';
import { TITLES } from '../shared/title.ts';
import { villageDay } from '../shared/village.ts';
import { isBoss } from '../shared/zones.ts';

const DAYS = Array.from({ length: 480 }, (_, i) => i + 1);

describe('定義與來源', () => {
  it('首領 6 種各對應不同首領，拍賣會 4 種定價 420～600', () => {
    const boss = CHARM_IDS.filter((id) => CHARMS[id].boss); expect(boss).toHaveLength(6); expect(SOLD).toHaveLength(4);
    expect(new Set(boss.map((id) => CHARMS[id].boss)).size).toBe(6); for (const id of boss) { expect(isBoss(CHARMS[id].boss!)).toBe(true); expect(charmOf(CHARMS[id].boss!)).toBe(id); }
    for (const id of SOLD) { expect(CHARMS[id].price).toBeGreaterThanOrEqual(420); expect(CHARMS[id].price).toBeLessThanOrEqual(600); expect(valueOf(newStack(id))).toBe(CHARMS[id].price); }
    expect(isCharm('fang_charm')).toBe(false); expect(isCharm('toString')).toBe(false);
  });
  it('每種都有名稱、圖示與寫明效果、冷卻、來源的說明；沒有耐久、不能強化、單格一個', () => {
    for (const id of CHARM_IDS) {
      const d = ITEMS[id]; expect(d, id).toMatchObject({ name: CHARMS[id].name, equip: 'amulet', stack: 1 }); expect(d.dur).toBeUndefined(); expect(d.charm).toBeUndefined(); expect(id in ICONS).toBe(true); expect(d.icon).toContain('<svg');
      expect(charmDesc(id)).toContain('來源：'); if (CHARMS[id].cd) expect(charmDesc(id)).toContain(`冷卻 ${CHARMS[id].cd} 秒`);
    }
    expect(new Set(CHARM_IDS.map((id) => item(id).icon)).size).toBe(10);
    for (const id of CHARM_IDS) expect(canUpgrade(id)).toBe(false);
  });
  it('沒有其他取得管道：其他規則檔都沒有提到這些代號，也不能製作、出售、委託或用密語送', () => {
    const own = ['auction.ts', 'charms.ts', 'icons.ts', 'items.ts'];
    for (const dir of ['shared', 'server', 'cloud']) for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts') && !(dir === 'shared' && own.includes(x)))) { const t = readFileSync(`${dir}/${f}`, 'utf8'); for (const id of CHARM_IDS) expect(t.includes(id), `${dir}/${f} ${id}`).toBe(false); }
    const s = newSave(); s.village.tier = 2;
    CHARM_IDS.forEach((id, i) => { s.inv[i] = newStack(id); expect(RECIPES.some((r) => r.out === id || id in r.cost), id).toBe(false); expect(worth(id), id).toBeFalsy(); });
    expect(offersFor(s).filter((o) => isCharm(o.st.id))).toEqual([]);
    for (const id of CHARM_IDS) expect(parseCode({ text: '測試用字串', name: '測試', items: [[id, 1]], expires: null }, 0), id).toContain('只能從');
  });
  it('不算套裝件數，也不會多出固定加成', () => {
    const s = newSave(), k = Object.values(SETS)[0]; s.equip[AMULET] = newStack('twin_charm'); expect(setCount(s.equip, k)).toBe(0);
    const plain = newSave(); expect(setBonus(s.equip)).toEqual(setBonus(plain.equip));
  });
});

describe('首領掉落', () => {
  it('機率依品質 4／7／11／16%；沒有對應的首領不掉', () => {
    expect(CHARM_ODDS).toEqual([0.04, 0.07, 0.11, 0.16]);
    CHARM_ODDS.forEach((p, q) => { expect(rollCharm(newSave(), 'kraken', q, () => p - 0.001)).toBe('gill_charm'); expect(rollCharm(newSave(), 'kraken', q, () => p)).toBeNull(); });
    expect(rollCharm(newSave(), 'titan', 3, () => 0)).toBeNull();
  });
  it('連續 9 次沒掉，第 10 次必得並重新計算；各首領分開算，存檔有效', () => {
    const s = newSave(); expect(PITY).toBe(10);
    for (let i = 1; i < 10; i++) { expect(rollCharm(s, 'warden', 0, () => 0.99)).toBeNull(); expect(s.charm!.miss!.warden).toBe(i); expect(validateSave(s)).toBeNull(); }
    expect(rollCharm(s, 'foreman', 0, () => 0.99)).toBeNull(); expect(rollCharm(s, 'warden', 0, () => 0.99)).toBe('lock_charm'); expect(s.charm!.miss).toEqual({ foreman: 1 });
  });
  it('挑戰模式不給寶箱，也就不會掉；聖甲蟲讓品質分數 +1', () => {
    const s = newSave(); s.week = 3; expect(chestFrom(s, 'kraken')).toBe(false);
    const all = [0, 1, 2, 3].flatMap((parts) => [10, 60, 200, 999].flatMap((sec) => [0, 5, 50].map((hurts) => ({ sec, hurts, parts, full: true }))));
    let up = 0; for (const x of all) { const a = gradeOf(x), b = gradeOf(x, CV.scarab.score); expect(b - a).toBeGreaterThanOrEqual(0); expect(b - a).toBeLessThanOrEqual(1); up += b - a; } expect(up).toBeGreaterThan(0);
  });
});

describe('拍賣會', () => {
  it('每 6 天一次，不和獸人、卷軸同一天；四種都會出現', () => {
    const l = DAYS.filter((d) => charmLot(d)); expect(l.length).toBeGreaterThanOrEqual(76); expect(l.length).toBeLessThanOrEqual(81);
    for (const d of l) { expect(beastOn(d)).toBeNull(); expect(runeDay(d)).toBe(-1); expect(headline(d)).toContain(CHARMS[charmLot(d)!.id].name); }
    for (let i = 0; i + 6 <= l.length; i += 6) expect(new Set(l.slice(i, i + 7).map((d) => charmLot(d)!.id)).size).toBe(4);
  });
  it('只取代一件普通拍品，其他拍品與日子都和以前一樣', () => {
    for (const d of DAYS) { const c = charmLot(d), lots = lotsOf(d), at = lots.flatMap((x, i) => (isCharm(x.id) ? [i] : [])); expect(at).toEqual(c ? [c.at] : []); if (c) expect(c.at).toBeLessThan(3); }
  });
  it('標得到，也能通過存檔驗證', () => {
    const day = DAYS.find((d) => charmLot(d))!, s = newSave(); s.time = day * 1440 + 660; while (villageDay(s) !== day) s.time += (day - villageDay(s)) * 1440; s.village.tier = 2; s.village.fund = 30; s.inv.fill(null); s.inv[0] = { id: 'token', n: 999 };
    const c = charmLot(day)!, o = openLot(s, c.at); if ('err' in o) throw new Error(o.err); expect(o.st!.id).toBe(c.id); expect(winLot(s, o.st!, 600)).toBeNull(); expect(s.inv.some((x) => x?.id === c.id)).toBe(true); expect(validateSave(s)).toBeNull();
  });
});

describe('效果規則與存檔', () => {
  it('不死鳥之羽每個遊戲日一次，沒戴著不發動', () => {
    const s = newSave(); expect(featherRise(s, null)).toBe(false); expect(featherRise(s, 'ice_charm')).toBe(false); expect(s.charm).toBeUndefined();
    expect(featherRise(s, 'phoenix_charm')).toBe(true); expect(featherRise(s, 'phoenix_charm')).toBe(false); s.time += 1440; expect(featherRise(s, 'phoenix_charm')).toBe(true); expect(validateSave(s)).toBeNull();
  });
  it('金幣加成長期平均 +30%，不會變少', () => {
    let k = 0; const R = () => (k = (k + 0.137) % 1); let sum = 0; for (let i = 0; i < 1000; i++) { const n = goldUp(1, R); expect(n).toBeGreaterThanOrEqual(1); sum += n; } expect(sum / 1000).toBeCloseTo(1.3, 1); expect(goldUp(10, () => 0.99)).toBe(13);
  });
  it('分解得到異界結晶，而且會先確認', () => {
    for (const id of CHARM_IDS) { expect(yields(newStack(id))).toEqual([['rift_shard', CHARMS[id].scrap]]); expect(precious(newStack(id))).toBe(true); }
  });
  it('舊存檔沒有紀錄也有效；錯誤的內容會被擋下；戴著可以存檔', () => {
    const s = newSave(); expect(s.charm).toBeUndefined(); expect(validateSave(s)).toBeNull();
    for (const x of [1, [], { miss: { titan: 1 } }, { miss: { kraken: 10 } }, { miss: { kraken: 1.5 } }, { rose: -1 }, { other: 1 }, null]) expect(validCharm(x), JSON.stringify(x)).toBe(false);
    s.charm = { miss: { kraken: 99 } }; expect(validateSave(s)).toBe('護身符紀錄錯誤'); delete s.charm;
    for (const id of CHARM_IDS) { s.equip[AMULET] = newStack(id); expect(validateSave(s), id).toBeNull(); }
  });
  it('輪迴後保底次數留著、不死鳥的日期重算', () => {
    expect(keepCharm({ miss: { kraken: 4 }, rose: 30 })).toEqual({ miss: { kraken: 4 } }); expect(keepCharm({ rose: 3 })).toBeUndefined(); expect(keepCharm(undefined)).toBeUndefined();
    expect(readFileSync('shared/loop.ts', 'utf8')).toContain('keepCharm(old.charm)'); expect(typeof nextLoop).toBe('function');
  });
  it('收藏登錄在圖鑑，收齊 10 種完成成就與稱號', () => {
    const s = newSave(), a = ACHS.find((x) => x.id === 'charm2')!; CHARM_IDS.forEach((id) => { s.equip[AMULET] = newStack(id); discover(s); });
    expect(charmsGot(s)).toHaveLength(10); expect(a.val(s)).toBe(a.n); expect(a.title).toBe('萬靈護佑'); expect(TITLES.charm2).toBeTruthy();
  });
  it('護符造成的傷害不帶歸屬，也不經過會再觸發的路徑', () => {
    const t = readFileSync('client/src/charmrun.ts', 'utf8'); expect(t.match(/g\.damage\(/g)).toHaveLength(1); expect(t).toContain('g.damage(e, dmg, false)'); expect(t).toContain('g.owning = false');
  });
});

describe('火焰護符', () => {
  const off = { fire: false, roof: false, torch: false };
  const cold = () => { const s = newSave(); s.player.zone = 'forest'; s.time = Array.from({ length: 4000 }, (_, i) => i * W.BLOCK + 1).find((t) => W.weatherAt(t) === 'freeze')!; return s; };
  it('保暖 60：單獨戴著在寒流中仍會慢慢失溫，但比沒戴慢', () => {
    const s = cold(), bare = W.warmRate(s, off); s.equip[AMULET] = newStack('flame_charm'); expect(W.warmth(s.equip)).toBe(60); const r = W.warmRate(s, off); expect(r).toBeLessThan(0); expect(r / bare).toBeCloseTo(0.25);
  });
  it('保暖達 80 時寒流也不失溫，趕路也一樣；換成別的護身符就有下限', () => {
    const s = cold(); s.equip[1] = newStack('leather_vest'); s.equip[AMULET] = newStack('flame_charm'); expect(W.warmth(s.equip)).toBeGreaterThanOrEqual(W.WARM_FULL); expect(W.warmRate(s, off)).toBeCloseTo(0);
    s.player.warm = 90; W.travelCold(s, 600); W.tickWarm(s, 600, off); expect(s.player.warm).toBeCloseTo(90);
    s.equip[1] = newStack('polar_coat'); s.equip[0] = newStack('polar_hood'); s.equip[AMULET] = newStack('hawk_charm'); expect(W.warmth(s.equip)).toBeGreaterThanOrEqual(W.WARM_FULL); expect(W.warmRate(s, off)).toBeLessThan(0);
  });
  it('冰系攻擊帶走的體溫減半；可以製作，不算限定收藏，也不能強化', () => {
    const s = newSave(); expect(W.chillCut(s.equip)).toBe(1); s.equip[AMULET] = newStack('flame_charm'); expect(W.chillCut(s.equip)).toBe(0.5); expect(validateSave(s)).toBeNull();
    expect(RECIPES.find((r) => r.out === 'flame_charm')).toMatchObject({ at: 'workbench', lv: 7, cost: { ruby1: 1, charcoal: 10, copper_bar: 2, leather: 1 } });
    discover(s); expect(charmsGot(s)).toHaveLength(0); expect(isCharm('flame_charm')).toBe(false); expect(canUpgrade('flame_charm')).toBe(false);
  });
});
