import { expect, it } from 'vitest';
import { Keys } from '../client/src/keys.ts';

it('兩格畫面之間的短按仍會被處理一次', () => {
  const k = new Keys(); k.press('KeyE'); k.release('KeyE'); expect(k.has('KeyE')).toBe(true); k.settle(); expect(k.has('KeyE')).toBe(false);
});
it('按住時持續有效，放開後立刻停止；連按兩下以最後狀態為準', () => {
  const k = new Keys(); k.press('KeyW'); k.settle(); k.settle(); expect(k.has('KeyW')).toBe(true); k.release('KeyW'); expect(k.has('KeyW')).toBe(false);
  k.press('KeyE'); k.release('KeyE'); k.press('KeyE'); k.settle(); expect(k.has('KeyE')).toBe(true);
  k.clear(); expect(k.size).toBe(0);
});
