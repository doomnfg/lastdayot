import { expect, it } from 'vitest';
import * as E from '../shared/elders.ts';
import { JOBS4 } from '../shared/job.ts';
import { nextLoop } from '../shared/loop.ts';
import { masteryOf } from '../shared/mastery.ts';
import * as M from '../shared/mentor.ts';
import { CAPES } from '../shared/merit.ts';
import { REALM_IDS, REALMS } from '../shared/realm.ts';
import { lateSecret, openRealm, winRealm } from '../shared/realmmap.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';

const DAY = 1440, r = () => 0.3;
const hero = (lv = 40): SaveData => { const s = newSave(); s.player.level = lv; s.time = 20 * DAY + 600; s.realm = { next: 9e6, jobs: REALM_IDS.map((w) => REALMS[w].job), clear: {} }; return s; };
const ok = (s: SaveData) => expect(validateSave(s)).toBeNull();

it('已有傳承再完成隱藏任務：技能書、金幣隨等級，並記下一次指點；首次解鎖不變', () => {
  for (const w of REALM_IDS) {
    const s = hero(); openRealm(s, r, 'S', w); s.realm!.now!.secret = 'spare'; const p = winRealm(s, r)!;
    expect(p.job).toBeUndefined(); expect(p.again).toMatchObject({ w, n: 30, count: 1, pick: true }); expect(p.items).toContainEqual(['skill_book', 2]); expect(p.items).toContainEqual(['token', 120]); expect(M.owed(s)).toEqual([[w, 30]]); ok(s);
    expect(winRealm(s, r)).toBeNull(); expect(lateSecret(s, r)).toBeNull(); expect(M.owed(s)).toHaveLength(1);
    const f = hero(); f.realm!.jobs = []; openRealm(f, r, 'S', w); f.realm!.now!.secret = 'spare'; const q = winRealm(f, r)!; expect(q.job).toBe(REALMS[w].job); expect(q.again).toBeUndefined(); expect(f.mentor).toBeUndefined();
  }
});
it('每位前輩每天指點一次，其他前輩分開計算；超過仍有技能書與金幣', () => {
  const s = hero(); expect(M.teach(s, 'dead', 'S', r).n).toBe(30); const b = M.teach(s, 'dead', 'S', r); expect(b).toMatchObject({ n: 0, count: 1 }); expect(b.pick).toBeUndefined(); expect(b.items).toHaveLength(2);
  expect(M.teach(s, 'war', 'A', r).n).toBe(20); s.time += DAY; expect(M.teach(s, 'dead', 'B', r)).toMatchObject({ n: 12, count: 2 }); expect(M.owed(s)).toHaveLength(3); ok(s);
});
it('選技能：預覽與結果一致、只能選前輩的技能、領過就沒有', () => {
  const s = hero(); M.teach(s, 'dead', 'S', r); expect(M.lessonOf(s, 'dead', 30).list).toEqual(E.ELDERS.dead.teach);
  expect(M.learnLesson(s, 'dash').err).toBeTruthy(); expect(M.learnLesson(s, null).err).toBeTruthy(); expect(M.owed(s)).toHaveLength(1);
  const k = M.peek(s, 'bones', 30), g = M.learnLesson(s, 'bones').gain!; expect(k).toMatchObject({ from: 0, to: 30, lv: 0, next: 2, up: 2 }); expect(g).toEqual({ add: 30, lv: 2, up: 2 }); expect(masteryOf(s, 'bones').n).toBe(30);
  expect(s.mentor!.owe).toBeUndefined(); expect(M.learnLesson(s, 'bones').err).toBeTruthy(); ok(s);
});
it('滿級的不能選；整個職業滿級改教目前職業；全部滿級給寶石與結晶', () => {
  const s = hero(), max = (ids: string[]) => { for (const id of ids) (s.mastery ??= {})[id as never] = { n: 120, p: 0, c: 0 } as never; };
  max(['bones']); expect(M.lessonOf(s, 'dead', 30).list).toEqual(['siphon', 'arise']); max(['siphon', 'arise']); s.job = 'warrior'; expect(M.lessonOf(s, 'dead', 30)).toEqual({ list: JOBS4.warrior.powers, n: 20, other: true });
  M.oweLesson(s, 'dead', 30, r); max(JOBS4.warrior.powers); expect(M.learnLesson(s, null, r).items).toEqual([['sapphire2', 2], ['rift_shard', 5]]); expect(M.owed(s)).toEqual([]);
  const p = M.teach(s, 'dead', 'S', r); expect(p.pick).toBeUndefined(); expect(p.items).toContainEqual(['rift_shard', 5]); ok(s);
});
it('第 3、7、15 次各給一次獎勵，披風要滿 15 次才能穿，輪迴後保留次數', () => {
  const s = hero(), got: [number, string][] = []; for (let i = 1; i <= 16; i++) { s.time += DAY; const p = M.teach(s, 'ember', 'S', r); if (p.mark) got.push([i, p.items.slice(2).map((x) => x[0]).join()]); if (i === 14) expect(M.wearMentorCape(s, 'ember')).toBe(false); }
  expect(got).toEqual([[3, 'sapphire3'], [7, 'gene3'], [15, '']]); expect(CAPES[M.mentorCape('ember')][0]).toBe('冰火披風');
  s.look = { dye: {} }; expect(M.wearMentorCape(s, 'ember')).toBe(true); expect(s.look.cape).toBe(6); ok(s); expect(M.wearMentorCape(s, 'xian')).toBe(false);
  s.after = { x: 1 } as never; const d = nextLoop(s); expect(M.mentorN(d, 'ember')).toBe(16); expect(M.owed(d)).toHaveLength(16); expect(d.mentor!.day).toBeUndefined(); expect(validateSave(d)).toBeNull();
  delete s.after; s.mentor!.n!.ember = 14; expect(validateSave(s)).toBe('前輩指點紀錄錯誤');
});
it('存檔檢查：不合理的指點會被擋下，舊存檔不追補', () => {
  for (const m of [[], { n: { moon: 1 } }, { owe: [] }, { owe: [['dead', 99]] }, { owe: [['dead', 0]] }, { day: { dead: -1 } }]) { const s = hero(); s.mentor = m as never; expect(validateSave(s)).toBe('前輩指點紀錄錯誤'); }
  const old = hero(); old.elder = { dead: { n: 4 } }; ok(old); expect(M.owed(old)).toEqual([]); expect(M.VISIT).toHaveLength(E.ELDERS.dead.tasks.length);
});
