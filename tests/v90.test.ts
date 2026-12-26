import { describe, expect, it } from 'vitest';
import { BRANCHES, chooseBranch } from '../shared/branch.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { chooseJob, JOBS4, POWERS } from '../shared/job.ts';
import { newPlot } from '../shared/plot.ts';
import type { JobId, PowerId } from '../shared/job.ts';
import * as T from '../shared/jobtree.ts';
import { nextLoop } from '../shared/loop.ts';
import { isFirearm } from '../shared/mods.ts';
import * as P from '../shared/perks.ts';
import * as Q from '../shared/preset.ts';
import { DESKS, quick, RECIPES, recipeById, BUILDS } from '../shared/recipes.ts';
import { enterRealm, lateSecret, openRealm, winRealm } from '../shared/realmmap.ts';
import { craft, placeBuild } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { bonus, learn, skillPoints, SKILL_IDS, SKILLS } from '../shared/skills.ts';
import { item } from '../shared/items.ts';

const hero = (job: JobId = 'warrior', n = 120) => { const s = newSave(); s.player.level = 60; if (JOBS4[job]) { if (['immortal', 'warlord', 'necro', 'dragoon'].includes(job)) s.realm = { next: 0, jobs: [job as never], clear: {} }; if (job === 'mage') s.plot = newPlot('rift'); chooseJob(s, job); } s.mastery = Object.fromEntries(JOBS4[job].powers.map((id) => [id, { n, p: 0, c: 0 }])); return s; };

describe('獨立的工作台', () => {
  it('寶石、槍械與彈藥各在自己的檯面製作，配方編號不變', () => {
    expect(BUILDS.gem_bench.lv).toBe(20); expect(BUILDS.gun_bench.lv).toBe(10);
    for (const r of RECIPES.filter((r) => r.at === 'gem_bench')) expect(r.out).toMatch(/^(ruby|sapphire|emerald|topaz|amethyst)[23]$/); expect(RECIPES.filter((r) => r.at === 'gem_bench')).toHaveLength(10);
    for (const r of RECIPES) if (r.at === 'workbench' || r.at === 'hand') { expect(isFirearm(r.out), r.out).toBe(false); expect(['ammo_9mm', 'shell', 'ammo_rifle', 'scrap_shot', 'energy_cell', 'grenade', 'dynamite', 'gunpowder']).not.toContain(r.out); }
    for (const id of ['pistol', 'grenade', 'dynamite', 'gunpowder', 'shell', 'silencer']) expect(recipeById.get(`workbench:${id}`)!.at).toBe('gun_bench');
    expect(recipeById.get('workbench:bow')!.at).toBe('workbench'); expect(recipeById.get('hand:molotov')!.at).toBe('hand'); for (const d of DESKS) expect(RECIPES.some((r) => r.at === d && quick(r))).toBe(true);
  });
  it('等級不足不能建造', () => {
    for (const t of ['gun_bench', 'gem_bench'] as const) { const s = newSave(); s.player.level = BUILDS[t].lv - 1; for (const [id, n] of Object.entries(BUILDS[t].cost)) addItem(s.inv, id, n!); expect(placeBuild(s, t, 0, 0, 0)).toMatch('等級'); s.player.level++; expect(typeof placeBuild(s, t, 0, 0, 0)).toBe('object'); expect(validateSave(s)).toBeNull(); }
  });
});

describe('職業技能樹', () => {
  it('點數共用；變招與奧義要先投入足夠點數；每個職業都有完整的樹', () => {
    for (const job of Object.keys(JOBS4) as JobId[]) {
      const s = hero(job), [a, b] = JOBS4[job].powers; expect(T.treeLeft(s)).toBe(10); expect(T.growNode(s, 'f', a)).toMatch('3 點'); expect(T.growNode(s, 'k')).toMatch('8 點'); expect(T.growNode(s, 'b')).toMatch('進階');
      for (let i = 0; i < 5; i++) expect(T.growNode(s, 'p', a)).toBeNull(); expect(T.growNode(s, 'p', a)).toMatch('上限'); expect(T.growNode(s, 'f', a)).toBeNull(); expect(T.hasTwist(s, a)).toBe(true); expect(T.hasTwist(s, b)).toBe(false);
      const stat = T.ROOTS[job].stat, was = T.treeBonus(s, stat); expect(T.growNode(s, 'r')).toBeNull(); expect(T.treeBonus(s, stat)).toBeGreaterThan(was); expect(T.growNode(s, 'c', b)).toBeNull(); expect(T.growNode(s, 'k')).toBeNull(); expect(T.hasKey(s, job)).toBe(true);
      expect(T.treeLeft(s)).toBe(1); expect(validateSave(s), job).toBeNull();
    }
    for (const id of Object.keys(POWERS) as PowerId[]) expect(T.twistText(id, 30).length).toBeGreaterThan(5);
  });
  it('轉職與改選進階會清空分配、保留熟練度；重置收代幣', () => {
    const s = hero(); addItem(s.inv, 'token', 400); T.growNode(s, 'p', 'dash'); T.growNode(s, 'r'); expect(chooseBranch(s, 'berserker')).toBeNull(); expect(T.treeUsed(s)).toBe(2);
    const base = BRANCHES.berserker.unit; expect(bonus(s, 'melee')).toBeCloseTo(base + 0.04); T.growNode(s, 'b'); expect(bonus(s, 'melee')).toBeCloseTo(base * 1.25 + 0.04);
    chooseBranch(s, 'guardian'); expect(T.treeUsed(s)).toBe(0); T.growNode(s, 'c', 'roar'); const own = count(s.inv, 'token'); expect(T.resetTree(s)).toBeNull(); expect(count(s.inv, 'token')).toBe(own - T.TREE.cost); expect(T.resetTree(s)).toMatch('沒有');
    T.growNode(s, 'p', 'dash'); chooseJob(s, 'hunter'); expect(s.mastery!.dash).toEqual({ n: 120, p: 0, c: 0 }); expect(s.jtree).toBeUndefined(); expect(validateSave(s)).toBeNull();
  });
  it('舊存檔：其他職業的強化讀取時退回；超出點數的資料被擋下', () => {
    const s = hero(); s.mastery!.trap = { n: 15, p: 2, c: 0 }; expect(validateSave(s)).toBeNull(); const d = upgradeSave(structuredClone(s)); expect(d.mastery!.trap).toEqual({ n: 15, p: 0, c: 0 });
    for (const bad of [{ jtree: { r: 4 } }, { jtree: { b: 1 } }, { jtree: { k: 1 } }, { mastery: { dash: { n: 15, p: 3, c: 0 } } }, { mastery: { dash: { n: 120, p: 2, c: 0, f: 1 } } }, { mastery: { dash: { n: 120, p: 0, c: 0, f: 2 } } }, { mastery: { dash: { n: 120, p: 6, c: 0 }, roar: { n: 120, p: 0, c: 0 } } }]) expect(validateSave({ ...structuredClone(hero()), ...bad }), JSON.stringify(bad)).toBe('熟練度錯誤');
  });
});

describe('終極技能、組合技與滿級效果', () => {
  it('分支投入 12 點後花 3 點二選一，之後免費改選', () => {
    const s = newSave(); s.player.level = 30; for (let i = 0; i < 10; i++) learn(s, 'melee'); expect(P.pickUlt(s, '戰鬥', 0, skillPoints(s))).toMatch('12 點'); learn(s, 'heavy'); learn(s, 'heavy'); const n = skillPoints(s);
    expect(P.pickUlt(s, '戰鬥', 0, 2)).toMatch('3 技能點'); expect(P.pickUlt(s, '戰鬥', 0, n)).toBeNull(); expect(skillPoints(s)).toBe(n - 3); expect(P.pickUlt(s, '戰鬥', 1, 0)).toBeNull(); expect(skillPoints(s)).toBe(n - 3); expect(P.hasUlt(s, '戰鬥', 1)).toBe(true); expect(validateSave(s)).toBeNull();
    s.player.level = 15; expect(validateSave(s)).toBe('技能點數錯誤'); s.player.level = 30; s.ults = { 採集: 0 }; expect(validateSave(s)).toBe('終極技能錯誤'); s.ults = { 戰鬥: 2 as never }; expect(validateSave(s)).toBe('終極技能錯誤');
  });
  it('尋寶直覺加在開箱與搜身；大師之手多做一份', () => {
    const s = newSave(); s.skills = { harvest: 10, care: 2 }; s.ults = { 採集: 1 }; expect(bonus(s, 'scavenge')).toBeCloseTo(0.25); expect(bonus(s, 'fortune')).toBeCloseTo(0.1);
    const c = newSave(), r = recipeById.get('hand:rope')!; c.inv.fill(null); addItem(c.inv, 'fiber', 9); expect(craft(c, r, 1, 0)).toBeNull(); expect(count(c.inv, 'rope')).toBe(1); c.skills = { hands: 5, thrift: 7 }; c.ults = { 製作: 0 };
    expect(craft(c, r, 1, 0)).toBeNull(); expect(count(c.inv, 'rope')).toBe(3); expect(c.stats.crafted.rope).toBe(3); expect(craft(c, r, 1, 0.9)).toBeNull(); expect(count(c.inv, 'rope')).toBe(4);
  });
  it('組合技的條件都達得到，兩邊都滿足才生效', () => {
    for (const id of P.COMBO_IDS) { const s = newSave(), need = Object.entries(P.COMBOS[id].need) as [keyof typeof SKILLS, number][]; expect(need).toHaveLength(2); for (const [k, n] of need) expect(n).toBeLessThanOrEqual(SKILLS[k].max); s.skills = { [need[0][0]]: need[0][1] }; expect(P.hasCombo(s, id)).toBe(false); s.skills[need[1][0]] = need[1][1]; expect(P.hasCombo(s, id)).toBe(true); }
    for (const id of SKILL_IDS) if (P.PEAKS[id]) expect(P.PEAKS[id]![0]).toBeLessThanOrEqual(SKILLS[id].max);
  });
});

describe('配點存檔', () => {
  it('存兩套互相切換，職業樹一起換；點數不足或職業不同時的處理', () => {
    const s = hero(); s.skills = { melee: 10, heavy: 3 }; s.ults = { 戰鬥: 0 }; for (let i = 0; i < 4; i++) T.growNode(s, 'p', 'dash'); Q.savePreset(s, 0, '  打<b>首領  '); expect(s.presets![0]!.name).toBe('打b首領'); expect(Q.isPreset(s, 0)).toBe(true);
    s.skills = { harvest: 10 }; delete s.ults; T.clearTree(s); T.growNode(s, 'c', 'roar'); expect(Q.savePreset(s, 1)).toBeNull(); expect(s.presets![1]!.name).toBe('採集'); expect(validateSave(s)).toBeNull();
    expect(Q.usePreset(s, 0)).toEqual({ note: '' }); expect(s.skills).toEqual({ melee: 10, heavy: 3 }); expect(s.ults).toEqual({ 戰鬥: 0 }); expect(s.mastery!.dash!.p).toBe(4); expect(s.mastery!.roar!.c).toBe(0); expect(Q.isPreset(s, 0)).toBe(true); expect(Q.isPreset(s, 1)).toBe(false); expect(validateSave(s)).toBeNull();
    expect(Q.usePreset(s, 2)).toMatch('還沒有'); s.player.level = 5; expect(Q.usePreset(s, 0)).toMatch('不足'); s.player.level = 60; addItem(s.inv, 'token', 90); chooseJob(s, 'medic'); expect(Q.usePreset(s, 0)).toMatchObject({ note: expect.stringMatching('不同') }); expect(validateSave(s)).toBeNull();
    expect(Q.namePreset(s, 0, '九個字的名稱會被截斷')).toBeNull(); expect(s.presets![0]!.name).toHaveLength(8); expect(Q.namePreset(s, 2, 'x')).toMatch('還沒有'); expect(nextLoop(s).presets).toEqual(s.presets);
  });
  it('壞資料會被擋下，不會讓檢查當掉', () => {
    const ok = { name: '甲', skills: {} };
    for (const bad of [[], [ok], [ok, null, { name: '', skills: {} }], [ok, null, { name: '<i>', skills: {} }], [ok, null, { name: '乙', skills: { foo: 1 } }], [ok, null, { name: '乙', skills: {}, job: 'x', m: {} }], [ok, null, { name: '乙', skills: {}, job: 'warrior', branch: 'sniper' }], [ok, null, { name: '乙', skills: {}, m: { dash: null } }], [ok, null, { name: '乙', skills: {}, jtree: { k: 1 } }], 'x']) expect(validateSave({ ...newSave(), presets: bad }), JSON.stringify(bad)).toBe('配點存檔錯誤');
    expect(validateSave({ ...newSave(), presets: [ok, null, null] })).toBeNull();
  });
});

it('先打倒首領、之後才找齊遺物，也會完成隱藏任務', () => {
  const s = newSave(); s.player.level = 20; openRealm(s, () => 0.6, 'B'); s.player.zone = s.realm!.now!.z; enterRealm(s); const now = s.realm!.now!; now.secret = 'relic'; now.relics = [0, 1]; delete now.slain;
  expect(lateSecret(s)).toBeNull(); expect(winRealm(s)!.job).toBeUndefined(); expect(lateSecret(s)).toBeNull(); now.relics.push(2); const p = lateSecret(s)!; expect(p.job).toBeTruthy(); expect(s.realm!.jobs).toContain(p.job); expect(lateSecret(s)).toBeNull(); expect(validateSave(s)).toBeNull(); expect(newStack('token')).toBeTruthy(); expect(item('token').name).toBeTruthy();
});
