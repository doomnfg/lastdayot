import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { COLORS } from '../shared/look.ts';
import { canPaint, paint, PAINT } from '../shared/paint.ts';
import { BUILDS } from '../shared/recipes.ts';
import type { BuildType } from '../shared/recipes.ts';
import { moveBuild } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';
const make = (t: BuildType): Building => ({ id: 1, t, x: 0, z: 0, dir: 0, tier: 0, hp: 50 });
test('所有家具都能換色，也能恢復原色', () => {
  for (const t of Object.keys(BUILDS) as BuildType[]) if (BUILDS[t].group === '家具') expect(canPaint(t), t).toBe(true);
  const s = newSave(), b = make('bed'); s.builds.push(b);
  for (let i = 0; i < COLORS.length; i++) { expect(paint(b, i)).toBeNull(); expect(validateSave(s)).toBeNull(); }
  expect(paint(b, 99)).toMatch('沒有'); expect(b.c).toBe(COLORS.length - 1);
  paint(b, null); expect('c' in b).toBe(false);
  for (const c of [99, -1, 1.5, '1', null]) { (b as { c?: unknown }).c = c; expect(validateSave(s)).toBe('建築配色錯誤'); }
});
test('不能換色的設施會拒絕', () => {
  const s = newSave(), b = make('campfire'); s.builds.push(b);
  expect(paint(b, 1)).toMatch('營火不能'); expect(b.c).toBeUndefined();
  b.c = 1; expect(validateSave(s)).toBe('建築配色錯誤');
});
test('配色對應的原色都存在於模型裡', () => {
  const src = readFileSync('client/src/models.ts', 'utf8'), body = src.slice(src.indexOf('function buildParts'), src.indexOf('export const buildGeo'));
  const shared = body.slice(0, body.indexOf('switch'));
  for (const [t, m] of Object.entries(PAINT)) {
    const from = body.indexOf(`case '${t}'`), end = body.indexOf('\n    case ', from + 5), part = shared + body.slice(from, end < 0 ? undefined : end);
    for (const c of Object.keys(m)) expect(part, `${t} ${c}`).toContain(c);
  }
});
test('移動：保留內容與配色，不能疊放、不能搬地板，牆仍須緊鄰地板', () => {
  const s = newSave(), at = (t: BuildType, x: number, z: number, o: Partial<Building> = {}): Building => { const b = { ...make(t), id: s.nextId++, x, z, ...o }; s.builds.push(b); return b; };
  s.player.level = 1; const floor = at('floor', 0, 0), box = at('chest', 0, 0, { c: 3, rot: 1, lv: 1, box: Array.from({ length: 30 }, (_, i) => (i ? null : { id: 'wood', n: 90 })) }), bed = at('bed', 2, 2), wall = at('wall', 0, 0), door = at('door', 0, 1, { open: true });
  const was = structuredClone(box); expect(moveBuild(s, box, 2, 2, 0)).toBe('這裡已有建築'); expect(box).toEqual(was);
  expect(moveBuild(s, box, 5, 5, 0, 2)).toBeNull(); expect(box).toEqual({ ...was, x: 5, z: 5, rot: 2 });
  expect(moveBuild(s, bed, 2, 2, 0, 3)).toBeNull(); expect(bed.rot).toBe(3); // 原地旋轉，等級不足也能搬
  expect(moveBuild(s, wall, 6, 6, 0)).toBe('必須緊鄰地板'); expect(moveBuild(s, wall, 0, 1, 0)).toBe('這裡已有建築'); expect(moveBuild(s, wall, 0, 0, 1)).toBeNull(); expect(wall).toMatchObject({ x: 0, z: 0, dir: 1 });
  expect(moveBuild(s, door, 0, 0, 0)).toBeNull(); expect(door.open).toBe(false);
  expect(moveBuild(s, floor, 9, 9, 0)).toMatch('地板不能移動'); expect(moveBuild(s, bed, 999, 0, 0)).toMatch('超出'); expect(s.builds).toHaveLength(5); expect(validateSave(s)).toBeNull();
});
