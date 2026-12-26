import { BAR } from '../shared/yard.ts';
import { PILL } from '../shared/crosstrade.ts';
import { describe, expect, it, test } from 'vitest';
import { CROPS } from '../shared/crops.ts';
import { rng } from '../shared/worldgen.ts';
import { FEST_IDS, FESTS, syncFest } from '../shared/festival.ts';
import * as Q from '../shared/festquest.ts';
import { BELTS, beltAt, HALLS, inPress } from '../shared/hall.ts';
import * as H from '../shared/happen.ts';
import { catchFish, POND_FISH, SEA_FISH, rareMul } from '../shared/fishing.ts';
import { addItem, count } from '../shared/inventory.ts';
import { isItem } from '../shared/items.ts';
import { readNote, unlock, trapped } from '../shared/lab.ts';
import { MEALS } from '../shared/meal.ts';
import { LORD_MOVES } from '../shared/lord.ts';
import { MOVES } from '../shared/moves.ts';
import { MOVE_LOOK } from '../shared/movelook.ts';
import { PHASES } from '../shared/phase.ts';
import { RAID_MOVES } from '../shared/raid.ts';
import { RECIPES } from '../shared/recipes.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { WAKES } from '../shared/bounty.ts';
import { enterZone, generate } from '../shared/worldgen.ts';
import { ENEMIES, isBoss, MAP_IDS } from '../shared/zones.ts';

const tw = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d, 4), XMAS = tw(2026, 12, 24);
describe('節慶會場', () => {
  it('每個節慶都有兩隻有招式的首領、完整對白與拿得到的物資', () => {
    for (const id of FEST_IDS) {
      const h = HALLS[id]; expect(isBoss(h.last), id).toBe(true); expect(h.last).not.toBe(FESTS[id].boss); expect(h.last === 'clown' || MOVES[h.last]!.length > 0, id).toBe(true); // 小丑用自己的炸彈招式 expect(h.quest.say).toHaveLength(Q.STEPS.length);
      for (const [x] of h.quest.bring) expect(isItem(x)).toBe(true);
      for (let seed = 1; seed < 40; seed++) {
        const w = generate('festhall', seed, id); expect(w.fest).toBe(id); expect(w.enemies.slice(0, 2).map((e) => [e.id, e.t])).toEqual([['hallboss1', FESTS[id].boss], ['hallboss2', h.last]]);
        expect(w.enemies.length, `${id} ${seed}`).toBeGreaterThanOrEqual(Object.values(h.foes).reduce((a, n) => a + n, 0) - 1);
        for (const e of w.enemies.slice(2)) { expect(e.z).toBeGreaterThan(-4.6); expect(beltAt(w.belts, e.x, e.z)).toBeUndefined(); expect(ENEMIES[e.t].tier).not.toBe('boss'); }
        expect(w.notes).toHaveLength(3); for (const n of w.notes!) expect(w.boxes.every((b) => Math.hypot(b.x - n.x, b.z - n.z) > 1.5)).toBe(true);
      }
    }
    expect(MAP_IDS).not.toContain('festhall');
  });
  it('輸送帶盡頭才是壓床，方向交錯', () => { for (const b of BELTS) { expect(inPress(b, b.x + b.dir * (b.w / 2 - 1))).toBe(true); expect(inPress(b, b.x - b.dir * (b.w / 2 - 1))).toBe(false); expect(inPress(b, 0)).toBe(false); } expect(BELTS.map((b) => b.dir)).toEqual([1, -1, 1]); });
  it('任務線從接受到領獎；門要三個零件，第二道門打不開', () => {
    const s = newSave(); syncFest(s, XMAS); s.inv.fill(null); expect(Q.questNow(s)).toBeNull(); expect(Q.startQuest(s)).toBeNull(); expect(Q.startQuest(s)).toMatch('接下');
    for (let i = 0; i < 14; i++) Q.questKill(s, 'walker'); Q.questKill(s, 'deer'); expect(Q.questTick(s)).toBeNull(); Q.questKill(s, 'walker'); expect(Q.questTick(s)).toMatch('聖誕使者');
    expect(Q.questHand(s)).toMatch('還沒'); for (const [id, n] of HALLS.xmas.quest.bring) addItem(s.inv, id, n); expect(Q.questNow(s)!.ok).toBe(true); expect(Q.questHand(s)).toEqual([['candy_cane', 15]]); expect(count(s.inv, 'cloth')).toBe(0); expect(validateSave(s)).toBeNull();
    expect(Q.questNow(s)!.text).toBe('前往聖誕工廠'); s.player.zone = 'festhall'; const st = enterZone(s, 'festhall', 5), w = generate('festhall', 5); expect(Q.questTick(s)).toMatch('齒輪');
    expect(trapped(w, st, 0, -10)).toBe(true); expect(unlock(s, st, 'gears')).toMatch('3 個'); expect(unlock(s, st, 'final')).toMatch('首領'); [0, 1, 2].forEach((i) => readNote(st, i)); expect(Q.questTick(s)).toBeNull(); expect(unlock(s, st, 'gears')).toBeNull(); expect(Q.questTick(s)).toMatch('最深處');
    st.killed.push('hallboss2'); expect(Q.questTick(s)).toMatch('聖誕使者'); expect(Q.questHand(s)).toContainEqual(['skill_book', 1]); expect(Q.questDone(s)).toBe(true); expect(Q.questNow(s)).toBeNull(); expect(Q.questHand(s)).toMatch('沒有'); expect(Q.questTick(s)).toBeNull(); expect(validateSave(s)).toBeNull();
    s.fest!.q!.i = 9; expect(validateSave(s)).toBe('節慶活動錯誤');
  });
  it('換節慶時重置會場與任務線，遺物送回避難所', () => {
    const s = newSave(); expect(Q.rollFest(s, XMAS)).toEqual({ began: true, shut: false }); Q.startQuest(s); enterZone(s, 'festhall', 5); s.bags.push({ id: 9, zone: 'festhall', x: 1, z: 1, items: [], corpse: true });
    expect(Q.rollFest(s, XMAS)).toEqual({ began: false, shut: false }); expect(s.zones.festhall).toBeTruthy();
    expect(Q.rollFest(s, tw(2026, 12, 29))).toEqual({ began: true, shut: true }); expect(s.zones.festhall).toBeUndefined(); expect(s.bags[0].zone).toBe('home'); expect(s.fest!.q).toBeUndefined(); expect(Q.zoneName(s, 'festhall')).toBe('煙火工廠');
    expect(Q.rollFest(s, tw(2027, 1, 7))).toEqual({ began: false, shut: true }); expect(Q.hallOpen(s)).toBe(false); expect(Q.rollFest(s, tw(2027, 1, 7)).shut).toBe(false); expect(validateSave(s)).toBeNull();
  });
});
test('救援：倖存者失血有時限，生命愈多謝禮愈好，失敗不算完成', () => {
  let hp = 100, t = 0; while (hp > 0) { hp -= H.siegeDrain(5, 5) * 0.1; t += 0.1; } expect(t).toBeGreaterThan(50); expect(t).toBeLessThan(62); expect(H.siegeDrain(0, 5)).toBe(0); expect(H.siegeDrain(1, 5)).toBeLessThan(H.siegeDrain(5, 5));
  const s = newSave(), token = (n: number) => H.rescueReward(s, 0, n).items[0][1]; expect(token(90)).toBeGreaterThan(token(50)); expect(token(50)).toBeGreaterThan(token(10));
  s.event = { day: 1, id: 1, k: 'rescue', z: 'forest', until: 10, killed: [], done: false, hp: 55.5 }; expect(validateSave(s)).toBeNull(); H.loseEvent(s); expect(H.endEvent(s)).toBe(false); expect(s.codex.tally.event ?? 0).toBe(0); s.event.hp = 200; expect(validateSave(s)).toBe('事件錯誤');
});
test('新魚種都釣得到，季節與夜晚影響機率；作物與料理都有用途', () => {
  const R = rng(3), got = { pond: new Map<string, number>(), sea: new Map<string, number>() };
  for (let i = 0; i < 20000; i++) { const a = catchFish(R(), R()).id, b = catchFish(R(), R(), { sea: true }).id; got.pond.set(a, (got.pond.get(a) ?? 0) + 1); got.sea.set(b, (got.sea.get(b) ?? 0) + 1); }
  for (const f of POND_FISH) { expect(got.pond.get(f), f).toBeGreaterThan(20); expect(got.sea.has(f)).toBe(false); } for (const f of SEA_FISH) expect(got.sea.get(f), f).toBeGreaterThan(20);
  expect(rareMul('trout', { season: 3 })).toBe(3); expect(rareMul('trout', { season: 1 })).toBe(1); expect(rareMul('saury', { season: 2 })).toBe(4); expect(rareMul('catfish', { night: true })).toBe(3); expect(rareMul('eel', { bait: true, night: true })).toBe(8);
  const used = new Set(RECIPES.flatMap((r) => Object.keys(r.cost))), made = new Set<string>([...RECIPES.map((r) => r.out), ...BAR.map(([id]) => id)]); // 飲料由釀酒桶製作
  for (const id of [...POND_FISH, 'saury', 'octopus', 'lobster', 'puffer', ...Object.keys(CROPS).map((k) => k.slice(7))]) expect(used.has(id), id).toBe(true);
  for (const id of Object.keys(MEALS)) expect(made.has(id) || Object.values(PILL).includes(id as never), id).toBe(true); // 丹藥只能向萬界行商換
});
test('每個首領招式都有對應的畫面風格', () => {
  const names = [...Object.values(MOVES).flat(), ...RAID_MOVES, ...Object.values(LORD_MOVES).flat(), ...Object.values(PHASES).map((p) => p.move), ...Object.values(WAKES).map((w) => w.move)].map((m) => m.name); for (const n of names) expect(MOVE_LOOK[n], n).toBeDefined();
  expect(Object.keys(MOVE_LOOK).filter((n) => !names.includes(n))).toEqual([]);
});
