import { expect, it } from 'vitest';
import { MOVABLE, parsePad } from '../client/src/pad.ts';
import { newSave, validateSave } from '../shared/save.ts';

it('觸控設定損壞時回到預設；自訂位置限制在畫面範圍', () => {
  for (const raw of [null, '{', '5', '{"size":9,"text":"x","pos":{"p":{"#stick":[3,0]}}}']) expect(parsePad(raw)).toEqual({ left: false, size: 1, text: 1, buzz: true, pos: { p: {}, l: {} } });
  expect(parsePad(JSON.stringify({ left: true, size: 1.2, text: 1.3, buzz: false, pos: { l: { [MOVABLE[0]]: [0.1, -0.2], other: [0, 0] } } }))).toEqual({ left: true, size: 1.2, text: 1.3, buzz: false, pos: { p: {}, l: { [MOVABLE[0]]: [0.1, -0.2] } } });
});
it('新手引導進度可存檔；壞值被拒絕', () => { const s = newSave(); s.guide = 3; expect(validateSave(s)).toBeNull(); s.guide = 1.5; expect(validateSave(s)).not.toBeNull(); });
