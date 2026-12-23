import { expect, it } from 'vitest';
import { codeKey, GIFTS, redeem } from '../shared/code.ts';
import { item, isItem } from '../shared/items.ts';
import { nextLoop } from '../shared/loop.ts';
import { newSave, validateSave } from '../shared/save.ts';

const G = { [codeKey('Open Sesame')]: { name: '測試', items: [['wood', 3]] as ['wood', number][] } };
it('密語忽略大小寫、全形與空白；每份存檔限領一次，輪迴後也不能重領', () => {
  const s = newSave(); expect(redeem(s, ' ＯＰＥＮ　sesame! ', G)).toMatchObject({ name: '測試' }); expect(validateSave(s)).toBeNull();
  expect(redeem(s, 'open sesame', G)).toMatch('已經用過'); expect(redeem(nextLoop(s), 'open sesame', G)).toMatch('已經用過'); expect(typeof redeem(newSave(), 'open sesame', G)).toBe('object');
});
it('錯誤、空白與每週挑戰中不發放', () => {
  const s = newSave(); expect(redeem(s, '錯的', G)).toMatch('不對'); expect(redeem(s, ' ', G)).toMatch('請輸入'); s.week = 1; expect(redeem(s, 'open sesame', G)).toMatch('每週挑戰'); expect(s.codes).toBeUndefined();
});
it('每組密語的獎勵都是有效物品', () => { for (const g of Object.values(GIFTS)) for (const [id, n] of g.items) { expect(isItem(id), id).toBe(true); expect(item(id).name).toBeTruthy(); expect(n).toBeGreaterThan(0); } });
