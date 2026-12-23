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
it('短時間內連點同一方向才會奔跑，WASD 與方向鍵視為同一方向', () => {
  const tap = (...t: [string, number][]) => { const k = new Keys(); for (const [c, at] of t) { k.press(c, at); k.settle(); k.release(c); } return k; };
  expect(tap(['KeyW', 1000], ['KeyW', 1200]).run).toBe(true); expect(tap(['KeyW', 1000], ['ArrowUp', 1200]).run).toBe(true);
  expect(tap(['KeyW', 1000]).run).toBe(false); expect(tap(['KeyW', 1000], ['KeyW', 1400]).run).toBe(false);
  expect(tap(['KeyW', 1000], ['KeyD', 1100], ['KeyW', 1200]).run).toBe(false); expect(tap(['KeyE', 1000], ['KeyE', 1100]).run).toBe(false);
  const k = tap(['KeyW', 1000], ['KeyW', 1200]); k.clear(); expect(k.run).toBe(false); k.press('KeyW', 1250); expect(k.run).toBe(false);
});
