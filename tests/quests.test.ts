import { expect, it } from 'vitest';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { acceptQuest, claimQuest, questDay, questEvent, questName, questOf, questReady, questsOf, refreshQuests } from '../shared/quests.ts';
import type { Quest } from '../shared/quests.ts';
import { placeBuild } from '../shared/rules.ts';
import type { Building } from '../shared/save.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { ZONE_IDS, ZONES } from '../shared/zones.ts';

const find = (f: (q: Quest) => boolean, lv = 6) => { for (let day = 1; day < 500; day++) { const i = questsOf(day, lv).findIndex(f); if (i >= 0) return { day, lv, i, prog: 0, on: false, done: false }; } throw new Error('找不到任務'); };
const with1 = (f: (q: Quest) => boolean) => { const s = newSave(), q = find(f); s.player.level = 6; s.inv.fill(null); s.quests = { day: q.day, total: 0, list: [q] }; return { s, q, d: questOf(q) }; };

it('任何日期與等級的任務都固定且能完成', () => {
  const kinds = new Set<string>();
  for (let lv = 1; lv <= 15; lv++) for (let day = 1; day <= 60; day++) {
    const list = questsOf(day, lv); expect(list).toHaveLength(3); expect(questsOf(day, lv)).toEqual(list);
    for (const q of list) {
      kinds.add(q.k); expect(q.n).toBeGreaterThan(0); expect(questName(q)).not.toMatch('undefined'); expect(q.reward.n).toBeGreaterThan(0);
      // 單一區域重生一次的數量就足夠
      if (q.k === 'kill') expect(Math.max(...ZONE_IDS.map((z) => ZONES[z].enemies[q.t] ?? 0))).toBeGreaterThanOrEqual(q.n);
    }
  }
  expect([...kinds].sort()).toEqual(['collect', 'kill', 'mail', 'search']);
});
it('每天 06:00 換新；達成未領的保留，其餘換掉', () => {
  const s = newSave(); expect(refreshQuests(s)).toBe(true); expect(refreshQuests(s)).toBe(false); expect(s.quests.list).toHaveLength(3);
  expect(questDay(1440 + 300)).toBe(1); expect(questDay(1440 + 360)).toBe(2);
  const q = s.quests.list[1]; acceptQuest(s, 1); q.prog = questOf(q).n; acceptQuest(s, 0);
  s.time = 1440 + 400; refreshQuests(s); expect(s.quests.list).toHaveLength(4); expect(s.quests.list[0]).toBe(q); expect(validateSave(s)).toBeNull();
  for (let d = 2; d < 12; d++) { s.time += 1440; s.quests.list.forEach((x) => { x.on = true; x.prog = 99; }); refreshQuests(s); expect(s.quests.list.length).toBeLessThanOrEqual(6); expect(validateSave(s)).toBeNull(); }
});
it('獵殺只計算接下後的指定怪物，且只能領一次獎', () => {
  const { s, q, d } = with1((x) => x.k === 'kill'); if (d.k !== 'kill') throw new Error();
  questEvent(s, { k: 'kill', t: d.t }); expect(q.prog).toBe(0);
  expect(acceptQuest(s, 0)).toBeNull(); expect(acceptQuest(s, 0)).toBeTruthy();
  questEvent(s, { k: 'kill', t: d.t === 'deer' ? 'boar' : 'deer' }); expect(q.prog).toBe(0);
  for (let i = 0; i < d.n + 3; i++) questEvent(s, { k: 'kill', t: d.t });
  expect(q.prog).toBe(d.n); expect(typeof claimQuest(s, 0)).toBe('object'); expect(claimQuest(s, 0)).toBe('任務尚未完成');
  expect(count(s.inv, 'token')).toBe(d.reward.token); expect(s.quests.total).toBe(1); expect(validateSave(s)).toBeNull();
});
it('收集可用箱中庫存交付；背包已滿時不扣物品', () => {
  const { s, q, d } = with1((x) => x.k === 'collect'); if (d.k !== 'collect') throw new Error();
  addItem(s.inv, 'wood', 12); const b = placeBuild(s, 'chest', 0, 0, 0) as Building; s.inv.fill(null); addItem(b.box!, d.id, d.n);
  acceptQuest(s, 0); expect(questReady(s, q)).toBe(true);
  s.inv.forEach((_, i) => { s.inv[i] = newStack('machete'); }); expect(claimQuest(s, 0)).toBe('背包已滿'); expect(count(b.box!, d.id)).toBe(d.n); expect(q.done).toBe(false);
  s.inv.fill(null); claimQuest(s, 0); expect(count(b.box!, d.id)).toBe(0); expect(q.done).toBe(true);
});
it('送信要到指定地區', () => {
  const { s, q, d } = with1((x) => x.k === 'mail'); if (d.k !== 'mail') throw new Error();
  acceptQuest(s, 0); questEvent(s, { k: 'mail', z: 'cave' }); expect(q.prog).toBe(0); questEvent(s, { k: 'mail', z: d.z }); expect(questReady(s, q)).toBe(true);
});
it('沒有任務欄位的舊存檔可以升級', () => {
  const s = newSave() as Partial<ReturnType<typeof newSave>>; delete s.quests; expect(validateSave(s)).toBeNull(); upgradeSave(s as ReturnType<typeof newSave>); expect(s.quests!.list).toEqual([]);
});
