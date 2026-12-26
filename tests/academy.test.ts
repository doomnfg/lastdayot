import { describe, expect, it } from 'vitest';
import { ACAD, armClass, armGain, beginExam, bookMax, claimCourse, courseReady, crewClass, donateTome, drill, endExam, EXAM, examLock, examPicks, feeOf, gradeOf, markOf, openJobs, pointLeft, pointMax, readBook, supports, takeCourse, termOf } from '../shared/academy.ts';
import { ARM_STEPS } from '../shared/armsman.ts';
import { crewNeed } from '../shared/crewlv.ts';
import { EXAM_ID, inert, isDummy } from '../shared/dummy.ts';
import { errands } from '../shared/errands.ts';
import { addItem, count } from '../shared/inventory.ts';
import { ITEMS } from '../shared/items.ts';
import { POWERS } from '../shared/job.ts';
import type { PowerId } from '../shared/job.ts';
import { treeLeft, treePool, validTree } from '../shared/jobtree.ts';
import { nextLoop } from '../shared/loop.ts';
import { gainMastery, masteryOf, practice, rankOf, STEPS } from '../shared/mastery.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { given, keepAcad, rollTome, TOME_IDS, TOME_PITY, tomeOf, TOMES, tomeSum, validAcad } from '../shared/tomes.ts';
import { copyMax, lesson, lessonXp } from '../shared/town.ts';
import { ENEMIES, ZONES } from '../shared/zones.ts';

const town = (tier: 0 | 1 | 2 = 1): SaveData => { const s = newSave(); s.village.on = true; s.village.tier = tier; s.village.fund = [0, 10, 30][tier]; s.player.level = 20; s.player.zone = 'village'; s.job = 'warrior'; addItem(s.inv, 'token', 900); return s; };
const power = (id: string) => Object.hasOwn(POWERS, id);

describe('熟練度的共同函式', () => {
  it('施放一次加 1，不會超過上限；一次加很多也會給足級數', () => {
    const s = town(); expect(practice(s, 'dash')).toBe(0); expect(masteryOf(s, 'dash').n).toBe(1);
    for (let i = 0; i < 4; i++) practice(s, 'dash'); expect(rankOf(masteryOf(s, 'dash'))).toBe(1);
    expect(gainMastery(s, 'dash', 25)).toEqual({ add: 25, lv: 2, up: 1 }); expect(gainMastery(s, 'dash', 999)).toMatchObject({ add: 90, lv: 5, up: 3 }); expect(gainMastery(s, 'dash', 5)).toEqual({ add: 0, lv: 5, up: 0 });
    expect(masteryOf(s, 'dash').n).toBe(STEPS.at(-1));
  });
  it('增加的點數和職業樹一致，存檔合法', () => {
    const s = town(); drill(s, 'dash'); expect(treePool(s)).toBe(1); expect(treeLeft(s)).toBe(1); expect(validTree(s)).toBeTruthy(); expect(validateSave(s)).toBeNull();
  });
  it('古籍加成累積零頭，20 次施放剛好多 1', () => {
    const s = town(); s.acad = { give: ['tome_zero'] }; for (let i = 0; i < 20; i++) practice(s, 'dash'); expect(masteryOf(s, 'dash').n).toBe(21); expect(validateSave(s)).toBeNull();
  });
});

describe('課程', () => {
  it('鎮有 3 點、城有 4 點，用完要等明天', () => {
    const s = town(1); expect(pointMax(s)).toBe(3); expect(pointMax(town(2))).toBe(4);
    for (let i = 0; i < 3; i++) expect(drill(s, 'dash').err).toBeUndefined(); expect(masteryOf(s, 'dash').n).toBe(18); expect(pointLeft(s)).toBe(0); expect(drill(s, 'dash').err).toBe('今天的學習點用完了');
    s.time += 1440; expect(pointLeft(s)).toBe(3);
  });
  it('村莊階段、金幣不足、別人的技能與精通都不扣點', () => {
    expect(drill(town(0), 'dash').err).toBe('還沒開張'); const s = town(); expect(drill(s, 'trap').err).toBeTruthy();
    s.mastery = { dash: { n: 120, p: 0, c: 0 } }; expect(drill(s, 'dash').err).toBe('已精通'); s.inv.fill(null); expect(drill(s, 'roar').err).toBe('金幣不足'); expect(pointLeft(s)).toBe(3);
  });
  it('武器講座給目前這一級的一成，滿級停止', () => {
    const s = town(); expect(armGain(s, 'slash')).toBe(4); s.arms = { slash: 900 }; expect(armGain(s, 'slash')).toBe(110);
    s.arms = { slash: 1990 }; expect(armClass(s, 'slash')).toMatchObject({ add: 10, lv: 5 }); expect(s.arms.slash).toBe(ARM_STEPS.at(-1)); expect(armClass(s, 'slash').err).toBe('已精通'); expect(armClass(s, 'nope').err).toBeTruthy();
  });
  it('同伴課堂給經驗，滿級停止', () => {
    const s = town(); s.crew = [{ id: 1, who: 0, xp: 0 } as SaveData['crew'][number]]; expect(crewClass(s, 1).add).toBe(10); expect(s.crew[0].xp).toBe(10);
    s.crew[0].xp = crewNeed(10); expect(crewClass(s, 1).err).toBe('已精通'); expect(crewClass(s, 9).err).toBeTruthy();
  });
  it('講課與抄錄不扣學習點', () => { const s = town(); expect(lesson(s).err).toBeUndefined(); expect(pointLeft(s)).toBe(3); });
});

describe('進修', () => {
  it('跟著遊戲時間走，一次一門，完成才能領', () => {
    const s = town(); expect(takeCourse(s, 'topic', 'dash')).toBeNull(); expect(takeCourse(s, 'audit', 'trap')).toBe('一次只能修一門課'); expect(claimCourse(s).err).toBeTruthy(); expect(validateSave(s)).toBeNull();
    s.time += 1439; expect(courseReady(s)).toBe(false); s.time += 1; expect(courseReady(s)).toBe(true); expect(errands(s).some((e) => e.name.startsWith('進修') && e.z.includes('village'))).toBe(true);
    expect(claimCourse(s)).toMatchObject({ id: 'dash', gain: { add: 25, lv: 2 } }); expect(s.acad?.on).toBeUndefined(); expect(claimCourse(s).err).toBeTruthy();
  });
  it('旁聽只開放已解鎖的職業，轉職後用得上', () => {
    const s = town(); expect(openJobs(s)).toEqual(['hunter', 'medic', 'engineer']); expect(takeCourse(s, 'audit', 'orbs')).toBe('這個職業還沒有解鎖'); expect(takeCourse(s, 'audit', 'swords')).toBe('這個職業還沒有解鎖'); expect(takeCourse(s, 'audit', 'dash')).toBeTruthy();
    expect(takeCourse(s, 'audit', 'trap')).toBeNull(); s.time += 2880; claimCourse(s); expect(treePool(s)).toBe(0); s.job = 'hunter'; expect(treePool(s)).toBe(2);
  });
  it('技能書每天最多 3 本', () => {
    const s = town(); expect(readBook(s, 'dash').err).toBe('沒有技能書'); addItem(s.inv, 'skill_book', 5); for (let i = 0; i < 3; i++) expect(readBook(s, 'dash').gain!.add).toBe(10); expect(readBook(s, 'dash').err).toBeTruthy(); expect(count(s.inv, 'skill_book')).toBe(2);
  });
});

describe('藏書閣', () => {
  it('12 本都有來源與圖示，不屬於材料', () => {
    expect(TOME_IDS).toHaveLength(12);
    for (const id of TOME_IDS) { const f = tomeOf(id).from; expect(ITEMS[id].cat).toBe('書籍'); expect(ITEMS[id].icon).toContain('<svg'); expect(ITEMS[id].use).toBeUndefined(); if (f.k === 'zone') for (const z of f.z) expect(Object.keys(ZONES[z].boxes).length).toBeGreaterThan(0); if (f.k === 'boss') expect(ENEMIES[f.t].tier).toBe('boss'); }
    expect(new Set(TOME_IDS.map((id) => ITEMS[id].icon)).size).toBe(12);
  });
  it('連續沒找到會保底，已有或已捐的不再出現', () => {
    const s = town(), no = () => false; for (let i = 1; i < TOME_PITY.zone; i++) expect(rollTome(s, { zone: 'forest' }, no, () => 0.99)).toBeNull(); expect(validateSave(s)).toBeNull(); expect(rollTome(s, { zone: 'forest' }, no, () => 0.99)).toBe('tome_forest');
    expect(rollTome(s, { zone: 'forest' }, () => true, () => 0)).toBeNull(); s.acad!.give = ['tome_forest']; expect(rollTome(s, { zone: 'forest' }, no, () => 0)).toBeNull();
    expect(rollTome(s, { maze: 3 }, no, () => 0)).toBe('tome_dark'); expect(rollTome(s, { maze: 12 }, (id) => id === 'tome_dark', () => 0)).toBe('tome_deep'); expect(rollTome(s, { boss: 'conductor' }, no, () => 0)).toBe('tome_rail'); expect(rollTome(s, { curio: true }, no, () => 0)).toBe('tome_noname'); expect(rollTome(s, { zone: 'gas' }, no, () => 0)).toBeNull();
    s.week = 1; expect(rollTome(s, { curio: true }, no, () => 0)).toBeNull();
  });
  it('捐贈後永久加成', () => {
    const s = town(), xp = lessonXp(s), fee = feeOf(s, 30); expect(donateTome(s, 'tome_forest')).toBeTruthy();
    for (const id of TOME_IDS) { addItem(s.inv, id, 1); expect(donateTome(s, id)).toBeNull(); expect(count(s.inv, id)).toBe(0); } expect(donateTome(s, 'tome_forest')).toBe('書院已經收藏這本書'); expect(donateTome(s, 'wood')).toBeTruthy();
    expect(lessonXp(s)).toBeGreaterThan(xp); expect(feeOf(s, 30)).toBeLessThan(fee); expect(pointMax(s)).toBe(4); expect(bookMax(s)).toBe(4); expect(copyMax(s)).toBe(3); expect(termOf(s, 'topic')).toBe(1224); expect(tomeSum(s, 'mastery')).toBe(10); expect(gainMastery(s, 'dash', 10).add).toBe(11); expect(validateSave(s)).toBeNull();
  });
  it('輪迴後保留捐贈，進行中的課程清除', () => {
    const s = town(); s.acad = { give: ['tome_snow'], ace: true, miss: { tome_zero: 3 }, frac: 40 }; takeCourse(s, 'topic', 'dash'); const d = nextLoop(s); expect(d.acad).toEqual({ give: ['tome_snow'], ace: true }); expect(given(d)).toEqual(['tome_snow']); expect(validateSave(d)).toBeNull(); expect(keepAcad(undefined)).toBeUndefined();
  });
  it('格式不對的紀錄會被拒絕，舊存檔沒有紀錄也合法', () => {
    expect(validAcad(undefined, power)).toBe(true); expect(validAcad({ give: [] }, power)).toBe(true);
    for (const x of [null, [], {}, { give: ['wood'] }, { give: ['tome_snow', 'tome_snow'] }, { give: [], frac: 100 }, { give: [], ace: false }, { give: [], miss: { tome_snow: 25 } }, { give: [], on: { k: 'topic', id: 'nope', from: 0, until: 1 } }, { give: [], on: { k: 'topic', id: 'dash', from: 5, until: 1 } }, { give: [], on: { k: 'x', id: 'dash', from: 0, until: 1 } }]) expect(validAcad(x, power)).toBe(false);
  });
  it('名稱不重複', () => expect(new Set(TOME_IDS.map((id) => TOMES[id].name)).size).toBe(12));
});

describe('考場', () => {
  it('每天一次，成績對應熟練度，首次 S 另給技能書', () => {
    const s = town(), p = { k: 'power', id: 'dash' as PowerId } as const; expect(beginExam(s, p)).toBeNull(); expect(examLock(s)).toBeTruthy(); expect(beginExam(s, p)).toBeTruthy();
    const m = markOf('power'); expect(gradeOf('power', 0)).toBeNull(); expect(gradeOf('power', m.B)).toBe('B'); expect(endExam(s, p, m.S)).toMatchObject({ grade: 'S', first: true, gain: { add: EXAM.prize.S } }); expect(s.acad?.ace).toBe(true); expect(validateSave(s)).toBeNull();
    s.time += 1440; expect(beginExam(s, p)).toBeNull(); expect(endExam(s, p, m.S).first).toBe(false); expect(endExam(s, p, 0)).toEqual({ grade: null });
  });
  it('沒有職業或全部精通時改考武器', () => {
    const s = town(); expect(examPicks(s).map((p) => p.id)).toEqual(['dash', 'roar']); expect(beginExam(s, { k: 'arm', id: 'slash' })).toBe('不能考這一項'); s.mastery = { dash: { n: 120, p: 0, c: 0 }, roar: { n: 120, p: 0, c: 0 } }; expect(examPicks(s)[0].k).toBe('arm');
    delete s.job; expect(examPicks(s)).toHaveLength(7); expect(beginExam(s, { k: 'arm', id: 'slash' })).toBeNull(); expect(endExam(s, { k: 'arm', id: 'slash' }, markOf('arm').S)).toMatchObject({ grade: 'S', add: 8 });
  });
  it('靶子算木樁，但技能會瞄準它', () => { expect(isDummy(EXAM_ID)).toBe(true); expect(inert(EXAM_ID)).toBe(false); expect(inert('dummy:3')).toBe(true); expect(supports('roar')).toBe(true); expect(supports('dash')).toBe(false); });
  it('完全不進書院也能練滿', () => { const s = town(0); for (let i = 0; i < 120; i++) practice(s, 'dash'); expect(rankOf(masteryOf(s, 'dash'))).toBe(5); expect(ACAD.points).toBe(3); });
});
