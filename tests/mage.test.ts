import { describe, expect, it } from 'vitest';
import { artOf, branchesOf, chooseBranch } from '../shared/branch.ts';
import { count } from '../shared/inventory.ts';
import { chooseJob, jobLock, MAGE, POWERS } from '../shared/job.ts';
import { growNode, KEYS, ROOTS, TWISTS } from '../shared/jobtree.ts';
import { nextLoop } from '../shared/loop.ts';
import { outfitOf } from '../shared/look.ts';
import { coolOf } from '../shared/mastery.ts';
import { newPlot } from '../shared/plot.ts';
import type { PlotId } from '../shared/plot.ts';
import { newSave, validateSave } from '../shared/save.ts';

const save = (plot?: PlotId) => { const s = newSave(); s.player.level = 30; if (plot) s.plot = newPlot(plot); return s; };
describe('魔法術士', () => {
  it('只有魔法世界主線能選；已經是的不受世界影響', () => {
    for (const p of [undefined, 'cure', 'eden'] as const) { const s = save(p); expect(jobLock(s, 'mage')).toContain('限定'); expect(chooseJob(s, 'mage')).toContain('限定'); expect(s.job).toBeUndefined(); expect(chooseJob(s, 'warrior')).toBeNull(); }
    const s = save('rift'); s.player.level = 2; expect(chooseJob(s, 'mage')).toContain('等級'); s.player.level = 30; expect(chooseJob(s, 'mage')).toBeNull(); expect(s.job).toBe('mage');
    expect(count(s.inv, 'mana_crystal')).toBe(MAGE.gift); expect(count(s.inv, 'star_staff')).toBe(0);
    expect(nextLoop(s).job).toBeUndefined(); s.plot = newPlot('cure'); expect(s.job).toBe('mage'); expect(validateSave({ ...save('cure'), job: 'mage' })).toBeNull();
  });
  it('兩個進階、變招、本領與奧義齊全；時空法師冷卻 −10%', () => {
    const s = save('rift'); chooseJob(s, 'mage'); expect(branchesOf('mage')).toEqual(['elementalist', 'chrono']); expect(ROOTS.mage.unit).toBe(0.04); expect(KEYS.mage.text).toContain('60%');
    for (const id of ['orbs', 'nova', 'meteor', 'stasis'] as const) { expect(POWERS[id].text(10)).toBeTruthy(); expect(TWISTS[id]).toHaveLength(2); }
    s.mastery = { orbs: { n: 120, p: 0, c: 0 } }; expect(growNode(s, 'r')).toBeNull(); expect(artOf(s, 'orbs')).toBeCloseTo(0.04);
    s.player.level = 14; expect(chooseBranch(s, 'chrono')).toContain('15'); s.player.level = 15; const was = coolOf(s, 'orbs'); expect(chooseBranch(s, 'chrono')).toBeNull(); expect(coolOf(s, 'orbs')).toBeCloseTo(was * 0.9);
    s.inv[5] = { id: 'token', n: 200 }; expect(chooseBranch(s, 'elementalist')).toBeNull(); expect(artOf(s, 'meteor')).toBeCloseTo(0.12); expect(validateSave(s)).toBeNull();
  });
  it('法師長袍可以收起，披風優先', () => {
    const s = save('rift'); chooseJob(s, 'mage'); expect(outfitOf(s).robe).toBe('mage'); s.look = { dye: {}, plain: true }; expect(outfitOf(s).robe).toBeUndefined(); expect(validateSave(s)).toBeNull();
    s.look = { dye: {}, cape: 1 }; expect(outfitOf(s)).toMatchObject({ cape: 1 }); expect(outfitOf(s).robe).toBeUndefined();
  });
});
