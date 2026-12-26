import { CHARM_IDS, charmOf, CHARMS, SOLD } from '../shared/charms.ts';
import { TOME_IDS } from '../shared/tomes.ts';
import { EGG_IDS } from '../shared/nest.ts';
import { BADGE_SHOP } from '../shared/bounty.ts';
import { PILL } from '../shared/crosstrade.ts';
import { HERD, HERD_IDS } from '../shared/ranch.ts';
import { REALM_IDS, REALMS } from '../shared/realm.ts';
import { GEM_IDS } from '../shared/gem.ts';
import { FEST_IDS, FESTS } from '../shared/festival.ts';
import { describe, expect, it } from 'vitest';
import * as EV from '../shared/events.ts';
import { blocked, resolve } from '../client/src/physics.ts';
import { addItem, count, moveSlot, newStack } from '../shared/inventory.ts';
import { ITEMS } from '../shared/items.ts';
import { CATCH, REALM_FISH, SEA_CATCH } from '../shared/fishing.ts';
import { BUILDS, RECIPES, recipeById } from '../shared/recipes.ts';
import type { CraftOrder as R_Order } from '../shared/rules.ts';
import { addOrder, craftRoom, advanceJob, buildAt, canBuild, collectJob, craft, demolish, die, gainXp, healSlot, hurtPlayer, maxHp as R_maxHp, placeBuild, repair, startJob, tickNeeds, useItem } from '../shared/rules.ts';
import type { Building } from '../shared/save.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { MUT_IDS, MUTS } from '../shared/mutate.ts';
import { ORCHARD } from '../shared/orchard.ts';
import { bonus, effect, learn, missing, skillPoints, SKILL_IDS, SKILLS } from '../shared/skills.ts';
import { enterZone, generate, openBox, rollLoot } from '../shared/worldgen.ts';
import { ENEMIES, LOOT, NODES, ZONE_IDS, ZONES } from '../shared/zones.ts';

const rich = (level = 9) => {
  const s = newSave(); s.player.level = level; s.inv.fill(null);
  return s;
};

describe('內容完整性', () => {
  it('配方、掉落引用的物品都存在', () => {
    const ids = [
      ...RECIPES.flatMap((r) => [r.out, ...Object.keys(r.cost)]), ...Object.values(BUILDS).flatMap((b) => [...Object.keys(b.cost), ...Object.keys(b.upgrade ?? {})]),
      ...Object.values(LOOT).flatMap((l) => l.table.map((x) => x[0])), ...Object.values(NODES).flatMap((n) => n.drops.map((x) => x[0])),
      ...Object.values(ENEMIES).flatMap((e) => e.drops.map((x) => x[0])),
    ];
    for (const id of ids) expect(ITEMS).toHaveProperty(id);
    expect(recipeById.size).toBe(RECIPES.length);
  });
  it('所有物品都能從零取得，不會卡關', () => {
    const got = new Set<string>(['star_scroll', 'boss_horn', 'boss_wing', 'boss_blade', 'empty_bottle', 'dirty_water', 'serum', 'home_scroll', 'rift_shard', 'curio', 'guild_seal', ...REALM_FISH, ...REALM_IDS.map((w) => REALMS[w].gear), ...GEM_IDS, 'hunter_badge', ...BADGE_SHOP.map((o) => o.id), ...Object.values(PILL), ...FEST_IDS.flatMap((id) => [FESTS[id].coin, FESTS[id].food, FESTS[id].hat])]); // 血清在「黎明」結局後由診所販售
    [...CATCH, ...SEA_CATCH].forEach((c) => got.add(c[0])); // 釣竿只需原木與繩索
    const has = (c: object) => Object.keys(c).every((k) => got.has(k));
    CHARM_IDS.filter((id) => charmOf(CHARMS[id].boss!) === id || SOLD.includes(id)).forEach((x) => got.add(x)); // 首領寶箱與拍賣會，見 charms.test.ts
    TOME_IDS.forEach((x) => got.add(x)); // 古籍，來源見 academy.test.ts
    EGG_IDS.forEach((x) => got.add(x)); // 巢穴偷來的蛋
    for (const k of MUT_IDS) got.add(MUTS[k].out); // 作物突變
    for (const k of HERD_IDS) if (HERD[k].out) got.add(HERD[k].out!); // 野外引誘回來的動物
    ENEMIES.bloodlord.drops.forEach((d) => got.add(d[0])); // 血月首領
    ['honey', 'juice', 'wine1', 'wine2', 'wine3'].forEach((x) => got.add(x)); // 蜂箱與釀酒桶
    for (let pass = 0; pass < 20; pass++) {
      for (const z of ZONE_IDS) {
        for (const t of [...Object.keys(ZONES[z].nodes), ...(ORCHARD[z] ?? []).map(([k]) => k)] as (keyof typeof NODES)[]) {
          const tool = NODES[t].tool;
          if (!tool || got.has(tool === 'axe' ? 'hatchet' : 'pickaxe')) NODES[t].drops.forEach((d) => got.add(d[0]));
        }
        for (const e of Object.keys(ZONES[z].enemies) as (keyof typeof ENEMIES)[]) ENEMIES[e].drops.forEach((d) => got.add(d[0]));
        for (const b of Object.keys(ZONES[z].boxes) as (keyof typeof LOOT)[]) { LOOT[b].table.forEach((d) => got.add(d[0])); if (LOOT[b].always) got.add(LOOT[b].always); }
      }
      for (const r of RECIPES) if (has(r.cost) && (r.at === 'hand' || has(BUILDS[r.at].cost))) got.add(r.out);
    }
    expect(Object.keys(ITEMS).filter((i) => !got.has(i))).toEqual([]);
  });
});

describe('背包', () => {
  it('堆疊、溢出與移除', () => {
    const inv = Array(2).fill(null);
    expect(addItem(inv, 'wood', 105)).toBe(5);
    expect(count(inv, 'wood')).toBe(100);
  });
  it('裝上背包擴充格數，放不下時不能卸下', () => {
    const s = rich();
    s.inv[0] = newStack('small_bag');
    expect(moveSlot(s, null, { c: 'inv', i: 0 }, { c: 'equip', i: 3 })).toBeNull();
    expect(s.inv).toHaveLength(25);
    for (let i = 0; i < 20; i++) s.inv[i] = newStack('wood', 20);
    const box = Array(3).fill(null);
    expect(moveSlot(s, box, { c: 'equip', i: 3 }, { c: 'box', i: 0 })).toMatch('背包太滿');
    expect(s.equip[3]?.id).toBe('small_bag');
    s.inv.fill(null); s.inv[19] = newStack('stone', 7);
    expect(moveSlot(s, box, { c: 'equip', i: 3 }, { c: 'box', i: 0 })).toBeNull();
    expect(s.inv).toHaveLength(15);
    expect(count(s.inv, 'stone')).toBe(7);
  });
  it('背包卸到即將消失的格子時，物品不會遺失', () => {
    const s = rich();
    s.inv[0] = newStack('small_bag');
    moveSlot(s, null, { c: 'inv', i: 0 }, { c: 'equip', i: 3 });
    expect(moveSlot(s, null, { c: 'equip', i: 3 }, { c: 'inv', i: 18 })).toBeNull();
    expect(count(s.inv, 'small_bag')).toBe(1);
    expect(validateSave(s)).toBeNull();
  });
  it('拒絕錯誤的裝備部位，拆分不增減數量', () => {
    const s = rich(); s.inv[0] = newStack('wood', 10);
    expect(moveSlot(s, null, { c: 'inv', i: 0 }, { c: 'equip', i: 0 })).toBeTruthy();
    expect(moveSlot(s, null, { c: 'inv', i: 0 }, { c: 'inv', i: 5 }, 4)).toBeNull();
    expect([s.inv[0]?.n, s.inv[5]?.n]).toEqual([6, 4]);
  });
});

describe('生存與製作', () => {
  it('飢渴歸零後會扣血', () => {
    const s = newSave();
    tickNeeds(s, 5000);
    expect([s.player.food, s.player.water]).toEqual([0, 0]);
    expect(s.player.hp).toBe(0);
  });
  it('滿血不浪費醫療品，喝水退回空瓶', () => {
    const s = newSave();
    expect(useItem(s, 2)).toBeTruthy();
    expect(useItem(s, 0)).toBeNull();
    expect(count(s.inv, 'empty_bottle')).toBe(1);
  });
  it('材料不足或背包已滿時不扣材料', () => {
    const s = rich(); const r = recipeById.get('hand:hatchet')!;
    expect(craft(s, r)).toBe('材料不足');
    s.inv.fill(newStack('scrap', 20)); s.inv = s.inv.map((x) => ({ ...x! }));
    s.inv[0] = newStack('wood', 4); s.inv[1] = newStack('stone', 4);
    expect(craft(s, r)).toBe('背包已滿');
    expect([count(s.inv, 'wood'), count(s.inv, 'stone')]).toEqual([4, 4]);
  });
  it('護甲減傷並磨損，維修不超過上限', () => {
    const s = rich(); s.equip[1] = newStack('plate_vest'); addItem(s.inv, 'repair_kit', 1);
    expect(hurtPlayer(s, 30)).toBeLessThan(30);
    expect(s.equip[1]!.d).toBe(199);
    expect(repair(s, s.equip, 1)).toBeNull();
    expect(s.equip[1]!.d).toBe(200);
  });
  it('熔爐離線期間照常運作', () => {
    const s = rich(); addItem(s.inv, 'stone', 20); addItem(s.inv, 'wood', 20); addItem(s.inv, 'iron_ore', 6);
    const f = placeBuild(s, 'furnace', 0, 0, 0) as Building;
    expect(startJob(s, f, recipeById.get('furnace:iron_bar')!, 3)).toBeNull();
    s.time += 30; advanceJob(f, s.time);
    expect(f.job).toMatchObject({ left: 2, out: 1 });
    s.time += 5000;
    expect(collectJob(s, f)).toEqual({ id: 'iron_bar', n: 3 });
    expect(f.job).toBeUndefined();
  });
  it('營火一次可排 30 瓶水，離開後照樣煮完', () => {
    const s = rich(); addItem(s.inv, 'stone', 5); addItem(s.inv, 'wood', 4);
    const f = placeBuild(s, 'campfire', 0, 0, 0) as Building, r = recipeById.get('campfire:water')!;
    s.inv.fill(null); addItem(s.inv, 'dirty_water', 40); addItem(s.inv, 'wood', 40);
    expect(startJob(s, f, r, 18)).toBeNull(); expect(startJob(s, f, r, 12)).toBeNull(); expect(startJob(s, f, r)).toMatch('最多排隊 30');
    expect([count(s.inv, 'dirty_water'), count(s.inv, 'wood')]).toEqual([10, 10]); expect(validateSave(s)).toBeNull();
    s.time += 15 * 30; expect(collectJob(s, f)).toEqual({ id: 'water', n: 30 }); expect(f.job).toBeUndefined();
  });
  it('升級會連續處理多級', () => {
    const s = newSave();
    expect(gainXp(s, 500)).toBeGreaterThan(1);
  });
});

describe('建造', () => {
  it('牆需緊鄰地板，且不可重疊；有牆時不能拆地板', () => {
    const s = rich(); addItem(s.inv, 'wood', 60);
    expect(placeBuild(s, 'wall', 0, 0, 0)).toBe('必須緊鄰地板');
    const f = placeBuild(s, 'floor', 0, 0, 0) as Building;
    const w = placeBuild(s, 'wall', 0, 1, 0) as Building;
    expect(typeof w).toBe('object');
    expect(canBuild(s, 'door', 0, 1, 0)).toBe('這裡已有建築');
    expect(demolish(s, f)).toMatch('請先拆除');
    expect(demolish(s, w)).toBeNull();
    expect(demolish(s, f)).toBeNull();
    expect(buildAt(s, 'floor', 0, 0, 0)).toBeUndefined();
  });
  it('有東西的儲物箱不能拆', () => {
    const s = rich(); addItem(s.inv, 'wood', 12);
    const c = placeBuild(s, 'chest', 0, 0, 0) as Building;
    c.box![0] = newStack('scrap');
    expect(demolish(s, c)).toMatch('清空');
  });
});

describe('家具', () => {
  it('廚房能煮出成品，喝完湯退回空瓶', () => {
    const s = rich(); addItem(s.inv, 'stone', 12); addItem(s.inv, 'wood', 11);
    addItem(s.inv, 'raw_meat', 1); addItem(s.inv, 'carrot', 2); addItem(s.inv, 'water', 1);
    const k = placeBuild(s, 'kitchen', 0, 0, 0, 1) as Building;
    expect(startJob(s, k, recipeById.get('kitchen:stew')!)).toBeNull();
    s.time += 35;
    expect(collectJob(s, k)).toEqual({ id: 'stew', n: 1 });
    s.player.food = 10;
    expect(useItem(s, s.inv.findIndex((x) => x?.id === 'stew'))).toBeNull();
    expect(count(s.inv, 'empty_bottle')).toBe(1);
  });
  it('每種建築都能放置、旋轉並通過存檔驗證', () => {
    const s = rich(20); s.builds = [];
    Object.entries(BUILDS).forEach(([t, d], i) => {
      if (d.kind === 'edge') return;
      for (const [id, n] of Object.entries(d.cost)) addItem(s.inv, id, n);
      const b = placeBuild(s, t as Building['t'], (i % 19) - 9, Math.floor(i / 19) * 3, 0, 3) as Building;
      expect(b.t).toBe(t);
      expect(b.box?.length).toBe(d.slots);
      s.inv.fill(null);
    });
    expect(validateSave(s)).toBeNull();
    s.builds[1].rot = 7;
    expect(validateSave(s)).toMatch('朝向');
  });
});

describe('技能', () => {
  it('升級給點、不可超支或超過上限，效果實際生效', () => {
    const s = rich(1); expect(learn(s, 'melee')).toMatch('不足');
    s.player.level = 13; const hp = R_maxHp(s);
    for (let i = 0; i < 5; i++) expect(learn(s, 'vitality')).toBeNull();
    expect(R_maxHp(s) - hp).toBe(60);
    for (let i = 0; i < 5; i++) expect(learn(s, 'vitality')).toBeNull();
    expect(learn(s, 'vitality')).toBe('已達最高級');
    expect(R_maxHp(s) - hp).toBe(100);
    expect(learn(s, 'thrift')).toBeNull(); expect(learn(s, 'stomach')).toBeNull(); expect(skillPoints(s)).toBe(0);
    addItem(s.inv, 'fiber', 3);
    expect(craft(s, recipeById.get('hand:rope')!, 0)).toBeNull(); expect(count(s.inv, 'fiber')).toBe(3);
    expect(craft(s, recipeById.get('hand:rope')!, 0.99)).toBeNull(); expect(count(s.inv, 'fiber')).toBe(0);
    expect(validateSave(s)).toBeNull();
    s.player.level = 3; expect(validateSave(s)).toBe('技能點數錯誤');
  });
  it('任何技能滿級都不會讓數值失控', () => {
    const s = rich(99); for (const id of SKILL_IDS) { s.skills[id] = SKILLS[id].max; expect(SKILLS[id].desc(1)).not.toMatch('NaN'); }
    for (const id of ['stomach', 'hands', 'stealth', 'care', 'thrift', 'runner', 'salvo'] as const) expect(bonus(s, id)).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(validateSave({ ...s, books: 999 })).toBeNull();
  });
  it('上限為 5 與 10 級，原本等級的效果不變，每一級都變強', () => {
    for (const id of SKILL_IDS) for (let r = 1; r <= SKILLS[id].max; r++) expect(effect(id, r), id).toBeGreaterThan(effect(id, r - 1));
    expect([SKILLS.melee.max, SKILLS.swift.max, effect('melee', 5), effect('swift', 3)]).toEqual([10, 5, 0.5, 0.12]); expect(effect('scavenge', 5)).toBeCloseTo(1);
  });
  it('進階技能要先滿足前置技能；前置關係不會循環', () => {
    const s = rich(1); s.player.level = 40; expect(learn(s, 'execute')).toMatch('近戰專精 8 級、重擊 3 級');
    for (let i = 0; i < 4; i++) learn(s, 'melee'); expect(learn(s, 'heavy')).toMatch('近戰專精 5 級'); learn(s, 'melee'); expect(missing(s, 'heavy')).toEqual([]);
    for (let i = 0; i < 3; i++) { expect(learn(s, 'heavy')).toBeNull(); learn(s, 'melee'); } expect(learn(s, 'execute')).toBeNull(); expect(validateSave(s)).toBeNull();
    const depth = (id: string, seen: string[] = []): number => { expect(seen).not.toContain(id); const n = SKILLS[id as 'melee'].need; return n ? 1 + Math.max(...Object.keys(n).map((k) => depth(k, [...seen, id]))) : 0; };
    for (const id of SKILL_IDS) { expect(depth(id)).toBeLessThan(4); for (const [k, n] of Object.entries(SKILLS[id].need ?? {})) { expect(n).toBeLessThanOrEqual(SKILLS[k as 'melee'].max); expect(SKILLS[k as 'melee'].group).toBe(SKILLS[id].group); } }
  });
});

describe('寵物', () => {
  it('餵三次馴服，重傷會休養而非死亡，太餓只降到零', () => {
    const s = rich(); expect(EV.feedStray(s)).toBe('需要肉或罐頭');
    addItem(s.inv, 'raw_meat', 4);
    for (let i = 0; i < 3; i++) expect(EV.feedStray(s)).toBeNull();
    expect(s.pet).toBeDefined(); expect(count(s.inv, 'raw_meat')).toBe(1);
    expect(EV.hurtPet(s, 999)).toBe(true);
    expect(s.pet!.hp).toBeGreaterThan(0); expect(s.pet!.downUntil).toBe(s.time + 480);
    EV.tickPet(s, 99999); expect(s.pet!.food).toBe(0);
    expect(validateSave(s)).toBeNull();
    while (s.pet!.level < EV.PET_MAX_LEVEL) EV.petXp(s.pet!, 50);
    expect(EV.petXp(s.pet!, 9999)).toBe(false);
  });
});
describe('屍潮', () => {
  const at = (day: number, h: number) => { const s = newSave(); s.time = (day - 1) * 1440 + h * 60; return s; };
  it('在屍潮日 21:00 觸發，前一晚的凌晨不會誤觸', () => {
    expect(EV.hordeDue(at(4, 2))).toBe(false); expect(EV.hordeDue(at(4, 20))).toBe(false);
    expect(EV.hordeDue(at(4, 21))).toBe(true); expect(EV.hordeDue(at(5, 2))).toBe(true);
    expect(EV.hordeDue(at(5, 12))).toBe(false); expect(EV.hordeDue(at(7, 22))).toBe(true);
    expect(EV.hordeTonight(at(4, 18))).toBe(true); expect(EV.hordeTonight(at(3, 18))).toBe(false);
  });
  it('守住得獎勵並排下一次；死亡則失敗', () => {
    const s = at(5, 1); EV.startHorde(s, 2);
    expect(EV.endHorde(s, true, 1)!.some(Boolean)).toBe(true);
    expect(s.horde).toMatchObject({ n: 1, wave: 0, next: 8 });
    const f = at(4, 22); EV.startHorde(f, 0); die(f);
    expect(f.horde).toMatchObject({ n: 0, wave: 0, next: 8 });
    expect(EV.hordeSize(99, 3)).toBe(24);
  });
  it('通關異世界超過 6 次後，屍潮隨機變成異世界軍團，由首領壓陣', () => {
    const s = at(5, 1), go = (n: number, hunt: 1 | 2 | undefined, r: number) => { s.realm = { next: 1e9, jobs: [], clear: { D: n - 1, S: 1 }, hunt }; EV.startHorde(s, 0, () => r); return s.horde.w; };
    expect(go(6, undefined, 0)).toBeUndefined(); expect(go(7, 1, 0.99)).toBe('ember'); expect(s.realm!.hunt).toBe(2); expect(go(7, 2, 0.6)).toBeUndefined();
    for (const [r, w] of [[0, 'xian'], [0.3, 'war']] as const) expect(go(9, 2, r)).toBe(w);
    for (const w of REALM_IDS) {
      s.horde.w = w; s.horde.wave = 1; const d = REALMS[w], kinds = new Set(Array.from({ length: 200 }, (_, i) => EV.hordeFoe(s, 0, i / 200))); expect([...kinds].sort()).toEqual(d.foes.map((f) => f[0]).sort());
      s.horde.wave = 3; s.horde.left = 9; const seen = Array.from({ length: 9 }, (_, i) => EV.hordeFoe(s, i, 0.5)); expect(seen.filter((t) => d.bosses.includes(t)).sort()).toEqual([...d.bosses].sort()); expect(validateSave(s)).toBeNull();
    }
    for (const [lv, lo] of [[9, 2], [10, 3], [20, 4], [30, 5], [40, 6]] as const) {
      const got = new Set(Array.from({ length: 40 }, (_, i) => { s.player.level = lv; s.horde.w = 'dead'; return EV.endHorde(s, true, i * 7919)!.find((x) => x?.id === 'rift_shard')!.n; })); expect([...got].sort()).toEqual([lo, lo + 1]);
    }
    expect(EV.endHorde(s, true, 1)!.some((x) => x?.id === 'rift_shard')).toBe(false);
    for (const n of [3, 60]) for (let i = 0; i < 40; i++) { s.horde.n = n; s.horde.w = 'war'; const ids = EV.endHorde(s, true, i * 7919)!.map((x) => x?.id); for (const id of ['blueprint', 'repair_kit', 'rift_shard', 'token', 'shell']) expect(ids).toContain(id); } expect(s.horde.w).toBeUndefined(); s.horde.w = 'toString' as never; expect(validateSave(s)).toBe('horde 錯誤');
  });
  it('等級 10、20、30、40 各增強一次，每一項都不會變弱', () => {
    const s = newSave(), total = (lv: number) => { s.player.level = lv; return [1, 2, 3].reduce((a, w) => a + EV.hordeOf(s, w), 0); };
    expect([1, 9, 10, 19, 20, 30, 40, 99].map((lv) => { s.player.level = lv; return EV.hordeRank(s); })).toEqual([0, 0, 1, 1, 2, 3, 4, 4]);
    s.horde.n = 10; expect([1, 10, 20, 30, 40].map(total)).toEqual([72, 90, 108, 126, 144]);
    EV.HORDE_RANKS.slice(1).forEach((r, i) => { const o = EV.HORDE_RANKS[i]; expect(r.hp > o.hp && r.dmg > o.dmg && r.fast >= o.fast && r.cd <= o.cd && r.lead > o.lead).toBe(true); });
    s.time = 4 * 1440 + 60; EV.startHorde(s, 0); expect(s.horde.left).toBe(48); expect(validateSave(s)).toBeNull();
    const n = (lv: number) => { const o = at(5, 1); o.player.level = lv; EV.startHorde(o, 0); return EV.endHorde(o, true, 1)!; }; expect(n(40).some((x) => x?.id === 'blueprint')).toBe(true); expect(n(9).some((x) => x?.id === 'blueprint')).toBe(false);
    expect(new Set(Array.from({ length: 1000 }, (_, i) => EV.hordeType(200, 3, i / 1000))).size).toBe(6);
  });
});
describe('行動商人', () => {
  it('貨單每天固定，開價不虧本，舊存檔也能升級', () => {
    const worth = new Map(EV.WANTS.map(([id, v]) => [id, v] as const));
    for (let d = 2; d < 60; d += 3) {
      const list = EV.tradeOffers(d);
      expect(list).toEqual(EV.tradeOffers(d)); expect(list).toHaveLength(6);
      for (const o of list) {
        expect(o.giveN * worth.get(o.give)!).toBeGreaterThan(o.getN * (worth.get(o.get) ?? 0));
        expect(ITEMS).toHaveProperty(o.get);
      }
    }
    const old = newSave() as Partial<ReturnType<typeof newSave>>; delete old.horde; delete old.trade; delete old.tame; old.time = 1440 * 9;
    expect(validateSave(old)).toBeNull();
    expect(upgradeSave(old as ReturnType<typeof newSave>).horde.next).toBe(12);
  });
  it('交換扣物資、限制次數，離開後不能交易', () => {
    const s = rich(); s.time = 1440 + 600;
    const o = EV.tradeOffers(2)[0];
    expect(EV.doTrade(s, 0)).toMatch('不足');
    for (let i = 0; i < o.stock; i++) { s.inv.fill(null); addItem(s.inv, o.give, o.giveN); expect(EV.doTrade(s, 0)).toBeNull(); expect(count(s.inv, o.get)).toBe(o.getN); }
    expect(EV.doTrade(s, 0)).toBe('已換完');
    s.time = 1440 + 18.5 * 60; expect(EV.doTrade(s, 1)).toMatch('離開');
    expect(validateSave(s)).toBeNull();
  });
});

describe('世界', () => {
  it('同種子結果相同，各區都有足夠資源與正確敵人', () => {
    for (const z of ZONE_IDS) {
      for (const seed of [1, 42, 999]) {
        const w = generate(z, seed);
        expect(generate(z, seed)).toEqual(w);
        const want = Object.values(ZONES[z].nodes).reduce((a, b) => a + b, 0);
        expect(w.nodes.length).toBeGreaterThanOrEqual(want * 0.9);
        expect(w.enemies.filter((e) => e.id !== 'nestguard')).toHaveLength(Object.values(ZONES[z].enemies).reduce((a, b) => a + b, 0));
        expect(new Set([...w.nodes, ...w.boxes].map((n) => n.id)).size).toBe(w.nodes.length + w.boxes.length);
      }
    }
    expect(rollLoot('car', 5)).toEqual(rollLoot('car', 5));
  });
  it('時間到才重生；避難所箱子只給一次', () => {
    const s = newSave(), a = enterZone(s, 'forest', 1);
    a.gone.push('tree0');
    expect(enterZone(s, 'forest', 2)).toBe(a);
    const h = enterZone(s, 'home', 3); openBox(h, generate('home', 3).boxes[0]);
    s.time += 1441;
    expect(enterZone(s, 'forest', 2)).toMatchObject({ seed: 2, gone: [] });
    expect(enterZone(s, 'home', 9)).toMatchObject({ seed: 3, loot: h.loot });
  });
  it('死亡後物品留在原地，存檔仍合法', () => {
    const s = newSave(); enterZone(s, 'quarry', 1);
    Object.assign(s.player, { zone: 'quarry', x: 5, z: 6, hp: 0 }); s.equip[3] = newStack('small_bag'); s.inv.push(...Array(10).fill(null));
    die(s);
    expect(s.bags[0]).toMatchObject({ zone: 'quarry', x: 5, z: 6, corpse: true });
    expect(s.bags[0].items).toHaveLength(4);
    expect(s.player.zone).toBe('home');
    expect(validateSave(s)).toBeNull();
  });
});

describe('碰撞', () => {
  const wall = { x: 0, z: 0, w: 4, d: 0.4, tall: true };
  it('推出牆外並偵測視線遮擋', () => {
    expect(resolve([wall], 0, 0.3, 0.4).z).toBeCloseTo(0.6);
    expect(blocked([wall], 0, -2, 0, 2)).toBe(wall);
    expect(blocked([wall], 5, -2, 5, 2)).toBeNull();
    expect(resolve([{ x: 1, z: 1, r: 1, tall: true }], 1, 1, 0.4)).toMatchObject({ z: 2.4 });
  });
});

it('自動補血：醫療品優先且不浪費，不用生食，沒有補品回傳 -1', () => {
  const s = rich(1), max = R_maxHp(s), use = (...ids: string[]) => { s.inv.fill(null); ids.forEach((id, i) => { s.inv[i] = newStack(id); }); const i = healSlot(s); return i < 0 ? null : s.inv[i]!.id; };
  s.player.hp = max - 50;
  expect(use('stew', 'adrenaline', 'bandage', 'medkit', 'painkiller')).toBe('painkiller');
  expect(use('adrenaline', 'medkit', 'stew')).toBe('medkit');
  expect(use('cooked_meat', 'stew', 'raw_meat')).toBe('stew');
  expect(use('raw_meat', 'raw_fish', 'dirty_water', 'berries')).toBeNull();
  s.player.hp = max; expect(use('bandage')).toBeNull();
});

it('製作排程：材料不重複計算，前面的成品可供後面使用，有上限', () => {
  const s = rich(), q: R_Order[] = [], by = (out: string) => RECIPES.find((r) => r.out === out && r.at !== 'furnace')!, rope = by('rope'), sandals = by('sandals');
  addItem(s.inv, 'fiber', 12); // 繩索每條 3，草鞋 6 纖維＋1 繩索
  expect(craftRoom(s, q, sandals)).toBe(0); expect(craftRoom(s, q, rope)).toBe(4);
  expect(addOrder(s, q, rope, 1)).toBe(1); expect(craftRoom(s, q, sandals)).toBe(1); expect(addOrder(s, q, sandals, 5)).toBe(1); expect(craftRoom(s, q, rope)).toBe(1);
  for (const o of q) for (let i = 0; i < o.n; i++) expect(craft(s, o.r)).toBeNull();
  expect(count(s.inv, 'sandals')).toBe(1);
  addItem(s.inv, 'fiber', 200); q.length = 0; expect(addOrder(s, q, rope, 15)).toBe(15); expect(addOrder(s, q, rope, 15)).toBe(5); expect(q).toHaveLength(1); expect(addOrder(s, q, rope, 1)).toBe(0);
});
