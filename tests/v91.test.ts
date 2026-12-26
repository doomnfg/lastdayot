import { describe, expect, it } from 'vitest';
import * as B from '../shared/bosschest.ts';
import * as E from '../shared/elders.ts';
import * as G from '../shared/garage.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { chooseJob, JOBS4, MYSTERY_IDS } from '../shared/job.ts';
import * as T from '../shared/jobtree.ts';
import { nextLoop } from '../shared/loop.ts';
import { MODS } from '../shared/mods.ts';
import { outfitOf } from '../shared/look.ts';
import * as P from '../shared/perks.ts';
import * as Q from '../shared/preset.ts';
import { REALM_IDS, REALMS } from '../shared/realm.ts';
import * as R from '../shared/rooms.ts';
import { installMod } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { extra, skillPoints } from '../shared/skills.ts';
import { SPOILS, spoilItems } from '../shared/spoils.ts';
import { BRANCHES } from '../shared/branch.ts';
import { isBoss } from '../shared/zones.ts';

const DAY = 1440;
const hero = (): SaveData => { const s = newSave(); s.player.level = 40; s.time = 20 * DAY + 720; s.realm = { next: 9e6, jobs: ['immortal'], clear: {} }; s.job = 'immortal'; s.mastery = { swords: { n: 120, p: 3, c: 0 }, array: { n: 120, p: 0, c: 0 } }; return s; };
const finish = (s: SaveData, w: (typeof REALM_IDS)[number]) => { const t = E.elderTask(s, w)!; expect(E.takeElder(s, w)).toBeNull(); if (t.bring) for (const [id, n] of Object.entries(t.bring)) addItem(s.inv, id as never, n!); else for (let i = 0; i < 99; i++) { if (t.kill) E.elderKill(s, t.kill[0], false); if (t.boss) E.elderKill(s, 'boss', true); if (t.cast) E.elderCast(s); } return E.doneElder(s, w); };

describe('前輩再訪', () => {
  it('四個世界的資料完整，教的就是該職業與進階的技能', () => {
    for (const w of REALM_IDS) {
      const d = E.ELDERS[w], j = REALMS[w].job, own = [...JOBS4[j].powers, ...Object.values(BRANCHES).filter((b) => b.job === j).map((b) => b.power)];
      expect(MYSTERY_IDS).toContain(j); expect(d.teach.every((id) => own.includes(id) && T.TWISTS2[id])).toBe(true); expect(new Set(d.teach).size).toBe(3); expect(d.tasks).toHaveLength(4);
      for (const id of d.teach) { expect(T.TWISTS2[id]![1]).not.toBe(T.TWISTS[id][1]); expect(T.twistText(id, 30, true)).not.toMatch(/undefined|NaN/); }
    }
    expect(Object.keys(T.TWISTS2)).toHaveLength(12);
  });
  it('沒解鎖不來訪；接下後一直等、進度保留；做完隔天才有下一件', () => {
    const s = hero(); s.realm!.jobs = []; expect(E.elderToday(s)).toBeNull(); s.realm!.jobs = ['immortal']; expect(E.elderToday(s)).toBe('xian');
    expect(E.elderKill(s, 'runner', false)).toEqual([]); E.takeElder(s, 'xian'); E.elderKill(s, 'runner', false); E.elderKill(s, 'walker', false); expect(s.elder!.xian).toEqual({ n: 0, on: 1, prog: 1 });
    s.time += 30 * DAY; expect(E.elderToday(s)).toBe('xian'); expect(s.elder!.xian!.prog).toBe(1); expect(E.doneElder(s, 'xian')).toMatch('還沒'); expect(validateSave(s)).toBeNull();
    for (let i = 0; i < 40; i++) E.elderKill(s, 'runner', false); expect(s.elder!.xian!.prog).toBe(20); expect(E.doneElder(s, 'xian')).toBe(0); expect(E.elderToday(s)).toBeNull(); s.time += DAY; expect(E.elderToday(s)).toBe('xian');
  });
  it('依序學會變招並可切換，最後得到信物，輪迴後保留', () => {
    const s = hero(); s.mastery!.swords!.f = 1; expect(T.swapTwist(s, 'swords', 2)).toMatch('前輩'); finish(s, 'xian'); const used = T.treeUsed(s);
    expect(T.swapTwist(s, 'swords', 2)).toBeNull(); expect(T.twistOf(s, 'swords')[0]).toBe('引劍聚敵'); expect(T.treeUsed(s)).toBe(used); expect(T.nodeRank(s, 'f', 'swords')).toBe(1); expect(validateSave(s)).toBeNull();
    expect(T.swapTwist(s, 'array', 2)).toMatch('先投入'); Q.savePreset(s, 0); T.swapTwist(s, 'swords', 1); expect(validateSave(s)).toBeNull(); Q.usePreset(s, 0); expect(s.mastery!.swords!.f).toBe(2);
    const was = extra(s, 'swift'); for (let i = 1; i < 4; i++) { s.time += DAY; expect(finish(s, 'xian')).toBe(i); } expect(extra(s, 'swift') - was).toBeCloseTo(0.03); expect(E.elderTask(s, 'xian')).toBeNull(); s.time += DAY; expect(E.elderToday(s)).toBeNull();
    s.after = { x: 1 } as never; const d = nextLoop(s); expect(d.elder).toEqual({ xian: { n: 4 } }); expect(validateSave(d)).toBeNull();
    addItem(s.inv, 'token', 500); expect(chooseJob(s, 'warrior')).toBeNull(); expect(s.mastery!.swords!.f).toBeUndefined();
  });
  it('擋下沒學會的變招與亂填的紀錄', () => {
    const bad = (f: (s: SaveData) => void) => { const s = hero(); f(s); return validateSave(s); };
    expect(bad((s) => { s.mastery!.swords!.f = 2; })).toBe('熟練度錯誤');
    for (const e of [{ xian: { n: 5 } }, { xian: { n: 0, on: 1, prog: 99 } }, { moon: { n: 1 } }, { xian: { n: 4, on: 1 } }, []]) expect(bad((s) => { s.elder = e as never; })).toBe('傳承紀錄錯誤');
    expect(bad((s) => { s.look = { dye: {}, robe: 'xian' }; })).toBe('傳承紀錄錯誤');
  });
});

describe('傳承試煉', () => {
  it('只有該職業能開始；離開後還原位置與狀態，通過得到外觀', () => {
    const s = hero(); s.job = 'warrior'; s.mastery = {}; expect(E.beginProof(s, 'xian')).toMatch('劍仙'); s.job = 'immortal'; expect(E.beginProof(s, 'war')).toMatch('還沒有');
    Object.assign(s.player, { zone: 'forest', x: 5, z: -7, hp: 33 }); expect(E.beginProof(s, 'xian')).toBeNull(); Object.assign(s.player, { zone: 'abyss', x: 0, z: 11, hp: 100, food: 3 }); expect(validateSave(s)).toBeNull();
    const w = E.proofWaves('xian'); expect(w.map((x) => x.length)).toEqual([6, 8, 1]); expect(E.proofWaves('ember')[2]).toEqual(['pyro', 'cryo']);
    E.endProof(s, false); expect(s.player).toMatchObject({ zone: 'forest', x: 5, z: -7, hp: 33 }); expect(s.proof).toBeUndefined(); expect(E.wearRobe(s, 'xian')).toBe(false); expect(validateSave(s)).toBeNull();
    E.beginProof(s, 'xian'); s.player.zone = 'abyss'; E.endProof(s, true); expect(s.look!.robe).toBe('xian'); expect(outfitOf(s).robe).toBe('xian'); E.wearRobe(s, 'xian'); expect(outfitOf(s).robe).toBeUndefined(); expect(validateSave(s)).toBeNull();
  });
  it('異世界要先打倒首領；入口關閉時送回避難所', () => {
    const s = hero(); s.player.zone = 'realm'; s.realm!.now = { won: false } as never; expect(E.proofLock(s, 'xian')).toMatch('首領'); s.realm!.now = { won: true } as never; expect(E.beginProof(s, 'xian')).toBeNull(); delete s.realm!.now; E.endProof(s, false); expect(s.player.zone).toBe('home');
  });
  it('沒有試煉紀錄就不能待在祭場', () => { const s = hero(); s.player.zone = 'abyss'; expect(validateSave(s)).toBe('祭場錯誤'); s.proof = { w: 'xian', zone: 'abyss', x: 0, z: 0, hp: 9, food: 9, water: 9 }; expect(validateSave(s)).toBe('傳承紀錄錯誤'); });
});

describe('終極技能第二組、配點與改裝', () => {
  it('投入 25 點後花 4 點，和第一組並存', () => {
    const s = hero(); s.skills = { melee: 10, heavy: 5, ranged: 9 }; expect(P.pickUlt(s, '戰鬥', 2, 9)).toMatch('25 點'); s.skills.ranged = 10; const n = skillPoints(s);
    expect(P.pickUlt(s, '戰鬥', 0, n)).toBeNull(); expect(P.pickUlt(s, '戰鬥', 3, skillPoints(s))).toBeNull(); expect(skillPoints(s)).toBe(n - 7); expect([P.hasUlt(s, '戰鬥', 0), P.hasUlt(s, '戰鬥', 2), P.hasUlt(s, '戰鬥', 3)]).toEqual([true, false, true]); expect(validateSave(s)).toBeNull();
  });
  it('配點連裝備與快捷列一起換，缺的會說明', () => {
    const s = hero(); s.equip[0] = newStack('helmet'); s.inv[0] = { ...newStack('bandage'), n: 3 }; Q.savePreset(s, 0); s.equip[0] = null; const r = Q.usePreset(s, 0); expect(typeof r === 'object' && r.note).toMatch('鋼盔');
    addItem(s.inv, 'helmet', 1); Q.usePreset(s, 0); expect((s.equip[0] as { id: string } | null)?.id).toBe('helmet'); expect(validateSave(s)).toBeNull();
  });
  it('同部位的零件互換，舊的退回', () => {
    const s = hero(), g = newStack('rifle'); addItem(s.inv, 'long_barrel', 1); addItem(s.inv, 'short_barrel', 1); expect(installMod(s, g, 'long_barrel')).toBeNull(); expect(installMod(s, g, 'short_barrel')).toBeNull(); expect(g.m).toEqual(['short_barrel']); expect(count(s.inv, 'long_barrel')).toBe(1);
    expect(new Set(Object.values(MODS).map((m) => m.slot).filter(Boolean)).size).toBe(3);
  });
});

describe('首領部位、寶箱、載具與家具套組', () => {
  it('評分門檻與素材', () => {
    expect(B.gradeOf({ sec: 40, hurts: 0, parts: 2, full: true })).toBe(3); expect(B.gradeOf({ sec: 999, hurts: 99, parts: 0, full: true })).toBe(0); expect(B.gradeOf({ sec: 1, hurts: 0, parts: 3, full: false })).toBeLessThan(2);
    expect(Object.keys(SPOILS).every((t) => isBoss(t as never))).toBe(true); expect(spoilItems('fallen', { noHead: true, noArm: true, noLeg: false } as never, 25).reduce((a, [, n]) => a + n, 0)).toBe(4);
  });
  it('分次組裝、加油與耗油', () => {
    const s = hero(); s.builds.push({ id: 900, t: 'garage', x: 0, z: 0, dir: 0, tier: 0, hp: 200 } as never); for (const p of G.PART_LIST) for (const [id, n] of Object.entries(G.CARS.moto.parts[p])) addItem(s.inv, id as never, n!);
    for (const p of G.PART_LIST) expect(typeof G.buildCar(s, 'moto', p)).toBe('object'); const c = G.carOf(s, 'moto')!; expect(c).toBeTruthy(); expect(validateSave(s)).toBeNull();
    addItem(s.inv, 'gasoline', 2); c.gas = 1; expect(G.burnGas(s, 'moto', 15)).toBe(true); expect(c.gas).toBeCloseTo(0.5); expect(G.burnGas(s, 'moto', 60)).toBe('can'); expect(c.gas).toBe(G.FUEL.can); removeAll(s); expect(G.burnGas(s, 'moto', 1e4)).toBe(false);
  });
  it('圍起來並擺齊才成立；拆掉一面牆就失效', () => {
    const b: SaveData['builds'] = []; let id = 1; const add = (t: string, x: number, z: number, o = {}) => b.push({ id: id++, t, x, z, dir: 0, tier: 0, hp: 99, ...o } as never);
    for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) add('floor', x, z);
    for (let x = 0; x < 3; x++) { add('wall', x, 0); add(x ? 'wall' : 'door', x, 2); } for (let z = 0; z < 2; z++) { add('wall', 0, z, { dir: 1 }); add('wall', 3, z, { dir: 1 }); }
    add('bookcase', 0, 0); add('bookcase', 1, 0); add('desk', 2, 0); expect(R.roomsOf(b)).toEqual([]); add('lamp', 0, 1); expect(R.roomsOf(b)).toEqual(['library']); b.splice(b.findIndex((x) => x.t === 'wall'), 1); expect(R.roomsOf(b)).toEqual([]);
    const s = hero(), was = extra(s, 'xp'); s.rooms = ['library']; expect(extra(s, 'xp') - was).toBeCloseTo(0.08); expect(validateSave(s)).toBeNull(); s.rooms = ['library', 'library']; expect(validateSave(s)).toBe('家具套組錯誤');
  });
});
const removeAll = (s: SaveData) => { s.inv = s.inv.map((x) => (x?.id === 'gasoline' ? null : x)); };
