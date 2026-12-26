import { expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
vi.mock('../client/src/ui.ts', () => ({ $: () => null, modal: () => null }));
const { CHAPTERS, findEntries } = await import('../client/src/manual.ts');
it('每一章都有插圖與內容，文字沒有缺漏的數值', () => {
  expect(new Set(CHAPTERS.map((c) => c.id)).size).toBe(CHAPTERS.length);
  for (const c of CHAPTERS) { expect(existsSync(`client/public/guide/${c.id}.jpg`), c.id).toBe(true); expect(c.items.length).toBeGreaterThan(3); expect(JSON.stringify(c)).not.toMatch(/undefined|NaN|null/); }
});
it('可以搜尋名稱、說明與地點', () => {
  for (const q of ['睡覺', '強化', '背包', '釣魚', '金幣', '馬卡斯', '流血', '寵物']) expect(findEntries(q).length, q).toBeGreaterThan(0);
  expect(findEntries('  ')).toEqual([]); expect(findEntries('不存在的東西')).toEqual([]);
});
