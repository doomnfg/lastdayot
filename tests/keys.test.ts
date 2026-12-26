import { expect, it } from 'vitest';
import { codeOf, Keys, touchText } from '../client/src/keys.ts';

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
it('搖桿方向優先於方向鍵，清除後恢復', () => {
  const k = new Keys(); k.press('KeyD'); expect(k.move()).toEqual([1, 0]); k.axis = [0, -1]; expect(k.move()).toEqual([0, -1]); k.clear(); expect(k.move()).toEqual([0, 0]);
});
it('觸控時把按鍵說明換成按鈕名稱', () => {
  for (const [a, b] of [[' E 採集樹枝', '採集樹枝'], ['按住 E 採集樹木', '按住「互動」採集樹木'], ['E 裝髒水（空瓶 2 個）・拿釣竿可釣魚', '裝髒水（空瓶 2 個）・拿釣竿可釣魚'], ['E 拋竿釣魚・; 裝髒水', '拋竿釣魚・點「裝水」裝髒水'], ['按 P 或點一下右鍵舉盾', '點「舉盾」或點一下右鍵舉盾'], ['按 R 轉向', '點「旋轉」轉向'], ['在戶外按 R 騎乘', '在戶外點「坐騎」騎乘'], ['快按 E 收竿！', '快點「互動」收竿！'], ['獲得 1 技能點（按 K）', '獲得 1 技能點'], ['砍樹並建造工作台（B）', '砍樹並建造工作台'], ['關閉（Esc）', '關閉'], ['按 L 推進劇情', '點「主線」推進劇情'], ['獲得 S 級天賦', '獲得 S 級天賦']]) expect(touchText(a), a).toBe(b);
});
