import { expect, it } from 'vitest';
import { codeOf, Keys } from '../client/src/keys.ts';

it('兩格畫面之間的短按仍會被處理一次', () => {
  const k = new Keys(); k.press('KeyE'); k.release('KeyE'); expect(k.has('KeyE')).toBe(true); k.settle(); expect(k.has('KeyE')).toBe(false);
});
it('按住時持續有效，放開後立刻停止；連按兩下以最後狀態為準', () => {
  const k = new Keys(); k.press('KeyW'); k.settle(); k.settle(); expect(k.has('KeyW')).toBe(true); k.release('KeyW'); expect(k.has('KeyW')).toBe(false);
  k.press('KeyE'); k.release('KeyE'); k.press('KeyE'); k.settle(); expect(k.has('KeyE')).toBe(true);
  k.clear(); expect(k.size).toBe(0);
});
it('輸入法沒有提供按鍵位置時，由字元或注音推算', () => {
  expect(codeOf({ code: 'KeyW', key: 'Process', keyCode: 229 })).toBe('KeyW');
  for (const [key, want] of [['w', 'KeyW'], ['A', 'KeyA'], ['ㄊ', 'KeyW'], ['ㄇ', 'KeyA'], ['ㄋ', 'KeyS'], ['ㄎ', 'KeyD'], ['3', 'Digit3'], [' ', 'Space'], ['ArrowUp', 'ArrowUp']]) expect(codeOf({ code: '', key }), key).toBe(want);
  expect(codeOf({ code: '', key: 'Process', keyCode: 87 })).toBe('KeyW'); expect(codeOf({ code: '', key: 'Process', keyCode: 229 })).toBe('');
});
