import { expect, test } from 'vitest';
import { PICK_IDS, PICKS, randomFace, SLIDE_IDS, validFace } from '../shared/face.ts';
import { outfitOf } from '../shared/look.ts';
import { nextLoop } from '../shared/loop.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { headParts } from '../client/src/face.ts';
test('長相存檔驗證：舊存檔沒有也合法，超出選項則拒絕', () => {
  const s = newSave(); expect(outfitOf(s).face).toEqual({}); expect(validateSave(s)).toBeNull();
  for (let i = 0; i < 50; i++) { s.look = { dye: {}, face: randomFace() }; expect(validateSave(s)).toBeNull(); }
  expect(nextLoop(s).look).toEqual(s.look);
  for (const bad of [{ hair: 99 }, { hair: -1 }, { hair: 1.5 }, { wide: 11 }, { other: 1 }, { toString: 0 }, [], null, 'x']) expect(validFace(bad), JSON.stringify(bad)).toBe(false);
  s.look = { dye: {}, face: { hair: 99 } }; expect(validateSave(s)).toBe('外觀錯誤');
});
test('每個選項與微調的極端值都能組出正常的頭', () => {
  const check = (f: object, hat = false) => { let n = 0; for (const p of headParts(f, '#4a2f1d', hat)) { const a = p.g.attributes.position.array; n += (p.g.index?.count ?? a.length / 3) / 3; expect(a.every(Number.isFinite), JSON.stringify(f)).toBe(true); expect(p.at.every(Number.isFinite)).toBe(true); } expect(n).toBeLessThan(16000); };
  for (const k of PICK_IDS) for (let i = 0; i < PICKS[k].opts.length; i++) { check({ [k]: i }); check({ [k]: i }, true); }
  for (const k of SLIDE_IDS) for (const v of [0, 10]) for (let shape = 0; shape < 6; shape++) check({ [k]: v, shape });
});
