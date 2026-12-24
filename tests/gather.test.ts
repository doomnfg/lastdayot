import { expect, it } from 'vitest';
import { GATHER, GATHER_IDS, gatherText, toggleGather, wants } from '../shared/gather.ts';
import { maxStamina } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { NODES } from '../shared/zones.ts';
import type { NodeType } from '../shared/zones.ts';

it('每種可自動採集的資源點都剛好屬於一種素材', () => {
  for (const t of Object.keys(NODES) as NodeType[]) expect(GATHER_IDS.filter((k) => (GATHER[k].nodes as NodeType[]).includes(t)), t).toHaveLength(t === 'rubble' ? 0 : 1);
});
it('勾選、取消與全選；存檔會驗證', () => {
  const s = newSave(); expect(wants(undefined, 'tree')).toBe(true); s.gather = toggleGather(undefined, 'iron'); expect(s.gather).toEqual(['iron']); expect(wants(s.gather, 'tree')).toBe(false); expect(wants(s.gather, 'iron')).toBe(true);
  s.gather = toggleGather(s.gather, 'wood'); expect(wants(s.gather, 'branch')).toBe(true); expect(gatherText(s.gather)).toBe('鐵礦、木材'); expect(validateSave(s)).toBeNull();
  expect(toggleGather(['iron'], 'iron')).toBeUndefined(); expect(toggleGather(GATHER_IDS.slice(1), 'wood')).toBeUndefined();
  (s as { gather: unknown }).gather = ['gold']; expect(validateSave(s)).toMatch('自動採集');
});
it('體能鍛鍊提高體力上限', () => { const s = newSave(); expect(maxStamina(s)).toBe(100); s.skills.vigor = 5; expect(maxStamina(s)).toBe(150); s.skills.vigor = 10; expect(maxStamina(s)).toBe(180); });
