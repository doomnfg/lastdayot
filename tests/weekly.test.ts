import { expect, test } from 'vitest';
import { buildApp } from '../server/app.ts';
import { openStore } from '../server/db.ts';
import { capacity } from '../shared/inventory.ts';
import { mazeFloor, mazeWorld } from '../shared/maze.ts';
import { healSlot, useItem } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import * as W from '../shared/weekly.ts';
const MON = Date.UTC(2026, 11, 20, 16); // 台灣 2026-12-21（一）00:00
test('台灣時間每週一換新，連續 8 週規則不重複', () => {
  const w = W.weekOf(MON); expect(W.weekOf(MON - 1)).toBe(w - 1); expect(W.weekOf(MON + 7 * 864e5 - 1)).toBe(w); expect(W.weekEnd(w)).toBe(MON + 7 * 864e5);
  expect(new Set(Array.from({ length: 8 }, (_, i) => W.weekRule(w + i).name)).size).toBe(8);
});
test('臨時角色依規則配裝，地形對每個人相同，且不能寫入存檔', () => {
  for (let w = 0; w < 8; w++) {
    const s = W.trialSave(w); expect(s.inv).toHaveLength(capacity(s)); expect(s.equip[5]).toBeTruthy(); expect(validateSave(s)).toBe('挑戰角色不能存檔');
    const a = mazeFloor(s, () => 0.1).seed, b = mazeFloor(W.trialSave(w), () => 0.9).seed; expect(a).toBe(b); expect(mazeWorld(a, 1)).toEqual(mazeWorld(b, 1));
    const r = W.weekRule(w), ids = [...s.equip, ...s.inv].map((x) => x?.id); if (r.ban === 'ranged') expect(ids).not.toContain('smg'); if (r.ban === 'melee') expect(ids).not.toContain('machete');
    delete s.week; expect(validateSave(s)).toBeNull();
  }
  const dry = W.trialSave([0, 1, 2, 3, 4, 5, 6, 7].find((w) => W.weekRule(w).noHeal)!); dry.player.hp = 20; dry.inv = dry.inv.map((x) => (x?.id === 'medkit' ? x : null));
  expect(healSlot(dry)).toBe(-1); expect(useItem(dry, dry.inv.findIndex(Boolean))).toMatch('無效');
});
test('屍海規則增加敵人；獎勵每階只領一次', () => {
  const w = mazeWorld(5, 3), n = w.enemies.length; W.trialWorld(w, { name: '', icon: '', text: '', more: 1 }); expect(w.enemies.length).toBe(n * 2 - 1); expect(new Set(w.enemies.map((e) => e.id)).size).toBe(w.enemies.length);
  const s = newSave(); expect(W.claimTiers(s, 9, 2)).toEqual([]); expect(W.claimTiers(s, 9, 7)).toContainEqual(['token', 50]); expect(W.claimTiers(s, 9, 8)).toEqual([]); expect(W.claimTiers(s, 9, 9)).toContainEqual(['token', 40]);
  expect(W.claimTiers(s, 10, 3)).toContainEqual(['token', 20]); expect(validateSave(s)).toBeNull();
});
test('排行榜只留最佳成績，同層比時間，過期的週不收', async () => {
  const store = openStore(':memory:'), app = buildApp(store, undefined, () => MON + 1000), week = W.weekOf(MON);
  const ids = ['甲', '乙', '丙'].map((n) => store.login(n).id), post = (i: number, depth: number, seconds: number, w = week) => app.inject({ method: 'POST', url: `/api/players/${ids[i]}/weekly`, payload: { week: w, depth, seconds } });
  await post(0, 5, 300); await post(0, 3, 10); await post(1, 5, 200); await post(2, 8, 900);
  const b = (await app.inject(`/api/players/${ids[0]}/weekly`)).json(); expect(b.rows.map((r: W.Rank) => r.name)).toEqual(['丙', '乙', '甲']); expect(b.me).toEqual({ name: '甲', depth: 5, seconds: 300, rank: 3 });
  expect((await post(0, 9, 9, week - 1)).statusCode).toBe(200); expect((await post(0, 9, 9, week - 2)).statusCode).toBe(400); expect((await post(0, 0, 9)).statusCode).toBe(400); expect((await app.inject('/api/players/99/weekly')).statusCode).toBe(404);
  const save = newSave(); store.create(ids[0], 1, 'writer-1', save); const put = (rev: number, backup?: boolean) => app.inject({ method: 'PUT', url: `/api/players/${ids[0]}/saves/1`, payload: { rev, writer: 'writer-1', data: save, backup } });
  await put(1); await put(2); expect(store.backups(ids[0], 1)).toHaveLength(1); await put(3, true); expect(store.backups(ids[0], 1)).toHaveLength(2);
  await app.close(); store.close();
});
