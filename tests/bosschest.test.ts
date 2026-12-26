import { expect, test } from 'vitest';
import { chestFrom, putChest, sendChests, stow } from '../shared/bosschest.ts';
import { newStack, type Slot } from '../shared/inventory.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { ENEMIES, isBoss, type EnemyType } from '../shared/zones.ts';

test('只有首領的掉落裝進寶箱，臨時挑戰不適用', () => {
  const s = newSave();
  for (const t of Object.keys(ENEMIES) as EnemyType[]) expect(chestFrom(s, t)).toBe(isBoss(t));
  s.week = 3; expect(chestFrom(s, 'titan')).toBe(false);
});
test('寶箱裝得下所有掉落並通過存檔驗證；空的不放', () => {
  const s = newSave(), box: Slot[] = [];
  stow(box, { ...newStack('token'), n: 500 }); stow(box, { ...newStack('token'), n: 700 }); stow(box, newStack('machete')); stow(box, newStack('machete'));
  expect(box.reduce((a, x) => a + (x?.id === 'token' ? x.n : 0), 0)).toBe(1200); expect(box.filter((x) => x?.id === 'machete')).toHaveLength(2);
  expect(putChest(s, 'titan', [], 0, 0)).toBeNull();
  expect(putChest(s, 'titan', box, 2, 3)).toMatchObject({ prize: 1, from: 'titan', zone: 'home', x: 2, z: 3 }); expect(validateSave(s)).toBeNull();
  (s.bags[0] as { from: string }).from = 'nobody'; expect(validateSave(s)).toBe('bags 內容錯誤');
});
test('離開回不去的地圖時寶箱送回避難所，一般地圖留在原地', () => {
  const s = newSave(), put = (zone: 'abyss' | 'forest' | 'maze') => { s.player.zone = zone; return putChest(s, 'boss', [newStack('token')], 1, 1)!; };
  s.maze.d = 5; const f = put('forest'), m = put('maze'), a = put('abyss');
  expect(sendChests(s)).toBe(1); expect(m).toMatchObject({ zone: 'home', from: 'boss' }); expect(m.d).toBeUndefined(); expect(a.zone).toBe('abyss');
  expect(sendChests(s, true)).toBe(1); expect(a.zone).toBe('home'); expect(f.zone).toBe('forest'); s.player.zone = 'home'; expect(validateSave(s)).toBeNull();
});
