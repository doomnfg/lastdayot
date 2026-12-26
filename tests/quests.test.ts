import { expect, it } from 'vitest';
import * as A from '../shared/adventure.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { isItem } from '../shared/items.ts';
import { nextLoop } from '../shared/loop.ts';
import { claimQuest, questDay, questEvent, questOf, questsOf } from '../shared/quests.ts';
import { placeBuild } from '../shared/rules.ts';
import type { Building } from '../shared/save.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { CARD_PERKS, cardText, titleBonus } from '../shared/title.ts';
import { generate } from '../shared/worldgen.ts';
import { ENEMIES, ZONE_IDS, ZONES } from '../shared/zones.ts';
import { ESCORT } from '../shared/escort.ts';

const ok = (s: SaveData) => expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
/** 等級與裝備都足夠的角色 */
const hero = (rank = 0) => { const s = newSave(); s.player.level = 40; s.inv.fill(null); s.inv[0] = newStack('meteor_sword'); ([['meteor_helmet', 0], ['meteor_vest', 1], ['meteor_boots', 2], ['meteor_gloves', 4]] as const).forEach(([id, i]) => { s.equip[i] = { ...newStack(id), u: 3 }; }); s.adv.rank = rank; s.time = 1440 * 3 + 600; s.pet = { level: 1, xp: 0, hp: 30, food: 80, mode: 'follow', downUntil: 0, pack: Array(5).fill(null) } as unknown as SaveData['pet']; A.refreshBoard(s); return s; };
const fill = (s: SaveData, k: number) => { const st = s.adv.list[k]; s.inv.fill(null, 1); A.jobOf(st.id).goals.forEach((g, i) => { if (g.k === 'bring') addItem(s.inv, g.id, g.n); else st.prog[i] = g.n; }); };

it('委託內容完整：四種類型、物品與怪物都存在、難度逐級提高', () => {
  expect(new Set(A.ALL_JOBS.map((j) => j.id)).size).toBe(A.ALL_JOBS.length); expect(A.ALL_JOBS.filter((j) => j.exam)).toHaveLength(6);
  for (let r = 0; r < 7; r++) { const l = A.ALL_JOBS.filter((j) => j.rank === r && !j.exam); expect(l.length).toBeGreaterThanOrEqual(9); for (const k of ['hunt', 'supply', 'explore', ...(r > 2 ? ['secret'] : [])]) expect(l.some((j) => j.kind === k), `${r}${k}`).toBe(true); }
  for (const j of A.ALL_JOBS) {
    for (const [id, n] of [...j.items, ...A.GIFTS.flat()]) { expect(isItem(id), `${j.id} ${id}`).toBe(true); expect(['keycard', 'lab_card']).not.toContain(id); expect(n).toBeGreaterThan(0); }
    for (const g of j.goals) {
      expect(A.goalName(g)).not.toMatch('undefined');
      if (g.k === 'bring') expect(isItem(g.id), g.id).toBe(true);
      if (g.k === 'kill') { for (const t of g.t) expect(ENEMIES[t], t).toBeTruthy(); expect(ZONE_IDS.some((z) => g.t.some((t) => ZONES[z].enemies[t])) || g.t.includes('raider')).toBe(true); }
      if (g.k === 'search') expect(generate(g.z, 1).boxes.length, `${j.id} ${g.z}`).toBeGreaterThanOrEqual(Math.min(g.n, 5));
      // 目標地區與玩法在該等級都已開放
      if (g.k === 'search' || g.k === 'mail') expect(ZONES[g.z].lv ?? 1, j.id).toBeLessThanOrEqual(A.GATE[j.rank].lv);
      if (g.k === 'escort') expect(ESCORT.lv).toBeLessThanOrEqual(A.GATE[j.rank].lv);
    }
  }
  for (let r = 1; r < 7; r++) { expect(A.PAY[r].token).toBeGreaterThan(A.PAY[r - 1].token); expect(A.PAY[r].xp).toBeGreaterThan(A.PAY[r - 1].xp); expect(A.FEE[r]).toBeLessThan(A.FEE[r - 1]); expect(A.GATE[r].lv).toBeGreaterThan(A.GATE[r - 1].lv); expect(cardText(r)).toMatch(/\d/); }
  expect(CARD_PERKS).toHaveLength(7);
});
it('每天 06:00 換告示板，已接下的委託與進度不受影響', () => {
  const s = hero(1), id = s.adv.board.find((x) => A.jobOf(x).rank === 1)!; expect(s.adv.board).toHaveLength(6); expect(A.refreshBoard(s)).toBe(false);
  expect(questDay(1440 + 300)).toBe(1); expect(questDay(1440 + 360)).toBe(2);
  expect(A.takeJob(s, id)).toBeNull(); expect(s.adv.board).not.toContain(id); s.adv.list[0].prog[0] = 1; const keep = JSON.stringify(s.adv.list);
  for (let d = 0; d < 30; d++) { s.time += 1440; expect(A.refreshBoard(s)).toBe(true); expect(JSON.stringify(s.adv.list)).toBe(keep); expect(s.adv.board).not.toContain(id); expect(new Set(s.adv.board).size).toBe(s.adv.board.length); ok(s); }
});
it('門檻：等級、防禦、武器、夥伴、件數與越級', () => {
  const s = newSave(); s.player.level = 1; s.time = 700; A.refreshBoard(s); expect(s.adv.board.filter((x) => A.jobOf(x).rank === 0).length).toBe(5);
  const up = s.adv.board.find((x) => A.jobOf(x).rank === 1)!; expect(A.jobLock(s, up)).toMatch('信用 80'); s.adv.credit = 80; expect(A.jobLock(s, up)).toMatch('等級 3'); s.player.level = 3; expect(A.jobLock(s, up)).toBeNull();
  expect(A.jobLock(s, 'D0')).toMatch('需要 E 級'); s.adv.rank = 5; s.player.level = 21; expect(A.gateMiss(s, 5).join()).toMatch(/防禦.*武器.*同行/);
  const h = hero(5); expect(A.gateMiss(h, 6)).toEqual([]); h.pet!.food = 0; expect(A.gateMiss(h, 6)).toEqual(['寵物或夥伴同行']);
  const f = hero(0); for (let i = 0; i < 3; i++) expect(A.takeJob(f, f.adv.board[0])).toBeNull(); expect(A.takeJob(f, f.adv.board[0])).toMatch('最多接 3'); ok(f);
  f.adv.credit = 10; expect(A.limitOf(f.adv)).toBe(1); expect(A.feeOf(f.adv)).toBeCloseTo(0.4);
});
it('進度只計算接下後的目標；交件發酬勞、抽成、加信用', () => {
  const s = hero(0); s.adv.board = ['F0']; A.jobEvent(s, { k: 'kill', t: 'walker' }); A.takeJob(s, 'F0'); expect(s.adv.list[0].prog).toEqual([0]);
  A.jobEvent(s, { k: 'kill', t: 'runner' }); expect(s.adv.list[0].prog).toEqual([0]); expect(A.finishJob(s, 0)).toMatch('尚未');
  for (let i = 0; i < 12; i++) A.jobEvent(s, { k: 'kill', t: 'walker' }); expect(s.adv.list[0].prog).toEqual([8]);
  const r = A.finishJob(s, 0); if (typeof r === 'string') throw new Error(r); expect(r.prize).toMatchObject({ gross: 8, fee: 2, token: 6 }); expect(count(s.inv, 'token')).toBe(6); expect(s.quests.total).toBe(1); expect(s.adv).toMatchObject({ pts: 1, credit: 63, list: [] }); ok(s);
});
it('各類目標都能推進，且條件不符時不算', () => {
  const s = hero(6), put = (...id: string[]) => { s.adv.list = id.map((x) => ({ id: x, prog: A.jobOf(x).goals.map(() => 0) })); }, job = (name: string) => A.ALL_JOBS.find((j) => j.name === name)!.id, prog = () => s.adv.list.map((x) => x.prog.join()).join('|');
  put(job('林間家書')); expect(A.letterTo(s, 'forest')).toBe(true); A.jobEvent(s, { k: 'mail', z: 'cave' }); expect(prog()).toBe('0'); A.jobEvent(s, { k: 'mail', z: 'forest' }); expect(prog()).toBe('1'); expect(A.letterTo(s, 'forest')).toBe(false);
  put(job('加油站盤點')); A.jobEvent(s, { k: 'search', z: 'mall' }); expect(prog()).toBe('0'); A.jobEvent(s, { k: 'search', z: 'gas' }); expect(prog()).toBe('1');
  put(job('迷宮測繪')); A.jobEvent(s, { k: 'maze', d: 5 }); expect(prog()).toBe('0'); A.jobEvent(s, { k: 'maze', d: 9 }); expect(prog()).toBe('1');
  put(job('異界考察')); A.jobEvent(s, { k: 'realm', g: 'D' }); expect(prog()).toBe('0'); A.jobEvent(s, { k: 'realm', g: 'S' }); expect(prog()).toBe('1');
  put(job('最後的防線'), job('返鄉路')); for (const k of ['siege', 'horde', 'bounty', 'escort'] as const) A.jobEvent(s, { k }); expect(prog()).toBe('1,1,1|1'); ok(s);
});
it('交付類可用箱中庫存；背包滿時不扣物品', () => {
  const s = hero(0); s.adv.board = ['F3']; A.takeJob(s, 'F3'); addItem(s.inv, 'wood', 12); const b = placeBuild(s, 'chest', 0, 0, 0) as Building; s.inv.fill(null); addItem(b.box!, 'wood', 30); expect(A.jobReady(s, s.adv.list[0])).toBe(true);
  s.inv.forEach((_, i) => { s.inv[i] = newStack('machete'); }); expect(A.finishJob(s, 0)).toBe('背包已滿'); expect(count(b.box!, 'wood')).toBe(30); expect(s.adv.list).toHaveLength(1);
  s.inv.fill(null); expect(typeof A.finishJob(s, 0)).toBe('object'); expect(count(b.box!, 'wood')).toBe(0);
});
it('放棄要付違約金並扣信用，付不出來扣更多', () => {
  const s = hero(3); s.adv.board = ['C0', 'C1']; A.takeJob(s, 'C0'); A.takeJob(s, 'C1'); addItem(s.inv, 'token', 13); expect(A.quitJob(s, 0)).toEqual({ paid: 13, credit: -12 }); expect(count(s.inv, 'token')).toBe(0); expect(A.quitJob(s, 0)).toEqual({ paid: 0, credit: -20 }); expect(s.adv.credit).toBe(28); expect(typeof A.quitJob(s, 0)).toBe('string'); ok(s);
});
it('從 F 一路升到 S：要先完成同級委託再通過考核', () => {
  const s = hero(0);
  for (let r = 0; r < 6; r++) {
    expect(A.takeExam(s)).toMatch('還要完成'); if (r) { s.adv.list = [{ id: `${A.RANKS[r - 1]}0`, prog: A.jobOf(`${A.RANKS[r - 1]}0`).goals.map(() => 0) }]; fill(s, 0); A.finishJob(s, 0); expect(s.adv.pts).toBe(0); }
    for (let i = 0; i < A.NEED[r]; i++) { let id = s.adv.board.find((x) => A.jobOf(x).rank === r); if (!id) { s.time += 1440; A.refreshBoard(s); id = s.adv.board.find((x) => A.jobOf(x).rank === r)!; } expect(A.takeJob(s, id)).toBeNull(); fill(s, 0); expect(typeof A.finishJob(s, 0)).toBe('object'); s.inv.fill(null, 1); }
    expect(A.takeExam(s)).toBeNull(); expect(A.examLock(s)).toBe('考核進行中'); expect(A.quitJob(s, 0)).toEqual({ paid: 0, credit: 0 }); A.takeExam(s); fill(s, 0);
    const out = A.finishJob(s, 0); expect(out).toMatchObject({ up: r + 1 }); expect(s.adv).toMatchObject({ rank: r + 1, pts: 0 }); ok(s); s.inv.fill(null, 1);
  }
  expect(A.examLock(s)).toMatch('最高'); expect(titleBonus(s, 'vitality')).toBe(15); expect(titleBonus(s, 'elite')).toBeCloseTo(0.08);
});
it('鑑定：D 級起可用，機率隨證件提高', () => {
  const s = hero(1); addItem(s.inv, 'curio', 40); addItem(s.inv, 'token', 900); expect(A.appraise(s)).toMatch('D 級'); s.adv.rank = 2; const r = A.appraise(s, () => 0); expect(r).toMatchObject({ grade: 2 }); expect(count(s.inv, 'curio')).toBe(39); expect(count(s.inv, 'token')).toBe(892); expect(A.appraise(s, () => 0.99)).toMatchObject({ grade: 0 }); ok(s);
  s.inv.forEach((x, i) => { if (!x) s.inv[i] = newStack('machete'); }); const had = count(s.inv, 'curio'); s.inv.forEach((x, i) => { if (x && x.id !== 'curio' && x.id !== 'token') s.inv[i] = newStack('machete'); }); expect(A.appraise(s, () => 0)).toBe('背包已滿'); expect(count(s.inv, 'curio')).toBe(had);
  for (let i = 3; i < 7; i++) { s.adv.rank = i; const now = A.oddsOf(s)[1]; s.adv.rank = i - 1; expect(now).toBeGreaterThan(A.oddsOf(s)[1]); }
});
it('舊存檔：已接的每日任務保留到領獎，沒接的收回；證件依過去紀錄起跳', () => {
  const s = newSave(); s.player.level = 6; const i = questsOf(3, 6).findIndex((q) => q.k === 'kill'), q = { day: 3, lv: 6, i, prog: 1, on: true, done: false }; s.quests = { day: 3, total: 25, list: [{ ...q, i: (i + 1) % 3, on: false }, q, { ...q, i: (i + 2) % 3, done: true }] };
  delete (s as Partial<SaveData>).adv; expect(validateSave(s)).toBeNull(); upgradeSave(s); expect(s.quests.list).toEqual([q]); expect(s.adv.rank).toBe(1); expect(A.advFrom(0).rank).toBe(0); expect(A.advFrom(60).rank).toBe(2);
  const d = questOf(q); if (d.k !== 'kill') throw new Error(); s.time += 1440 * 9; A.refreshBoard(s); for (let n = 0; n < 30; n++) questEvent(s, { k: 'kill', t: d.t }); s.inv.fill(null); expect(typeof claimQuest(s, 0)).toBe('object'); expect(s.quests.list).toEqual([]); expect(s.quests.total).toBe(26); ok(s);
  const o = newSave() as Partial<SaveData>; delete o.quests; delete o.adv; upgradeSave(o as SaveData); expect(o.quests!.list).toEqual([]); ok(o as SaveData);
});
it('輪迴保留證件與信用，進行中的委託歸零；壞資料會被擋下', () => {
  const s = hero(4); A.takeJob(s, s.adv.board[0]); s.adv.credit = 90; s.adv.done[3] = 7; s.after = {}; const n = nextLoop(s); expect(n.adv).toMatchObject({ rank: 4, credit: 90, list: [], board: [] }); expect(n.adv.done[3]).toBe(7); A.refreshBoard(n); expect(n.adv.board.every((x) => A.jobOf(x).rank <= 1)).toBe(true); ok(n);
  for (const f of [(a: A.Adv) => { a.rank = 7; }, (a: A.Adv) => { a.credit = 101; }, (a: A.Adv) => { a.board = ['x0']; }, (a: A.Adv) => { a.list = [{ id: 'zz', prog: [0] }]; }, (a: A.Adv) => { a.list = [{ id: 'F0', prog: [9] }]; }, (a: A.Adv) => { a.list = [{ id: 'F0', prog: [0] }, { id: 'F0', prog: [0] }]; }]) { const x = newSave(); f(x.adv); expect(validateSave(x)).toBe('adv 錯誤'); }
});
