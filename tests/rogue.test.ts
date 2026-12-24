import { describe, expect, it } from 'vitest';
import { isItem } from '../shared/items.ts';
import * as R from '../shared/rogue.ts';
import type { Fx, RogueState, SkillId } from '../shared/rogue.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { ENEMIES } from '../shared/zones.ts';

const start = (id: SkillId = 'knife', seed = 7) => { const s = R.newRogue('normal', seed); R.choose(s, R.STARTERS.indexOf(id as (typeof R.STARTERS)[number])); return s; };
/** 推進幾秒，升級時選第一個；god 為不會受傷 */
const run = (s: RogueState, sec: number, god = false, walk = 1) => { const fx: Fx[] = []; for (let t = 0; t < sec && !s.over; t += 0.05) { if (god) s.hp = R.rMaxHp(s); while (s.choice) R.choose(s, 0); fx.push(...R.stepRogue(s, 0.05, { x: Math.sin(s.t * 0.4) * walk, z: Math.cos(s.t * 0.4) * walk })); } return fx; };

describe('噩夢試煉', () => {
  it('開場選一種基本攻擊技，選好前時間不動', () => {
    const s = R.newRogue('normal', 1); expect(s.choice).toHaveLength(6); expect(s.choice!.every((c) => c.k === 'skill' && c.lv === 1 && c.id !== 'frost')).toBe(true);
    R.stepRogue(s, 0.05, { x: 1, z: 0 }); expect([s.t, s.x]).toEqual([0, 0]); expect(R.reroll(s)).toBe(false); expect(R.choose(s, 9)).toBe(false);
    expect(R.choose(s, 0)).toBe(true); expect(s.skills).toEqual({ knife: 1 }); expect(s.choice).toBeNull();
  });
  it('每種攻擊技都會自動打倒敵人', () => { for (const id of R.STARTERS) { const s = start(id); run(s, 30, true, 0); expect(s.kills, id).toBeGreaterThan(5); } });
  it('每升一級給一次三選一；一次升多級會依序選完', () => {
    const s = start(); s.gems.push({ id: 999, x: 0, z: 0, xp: R.needXp(1) + R.needXp(2) + R.needXp(3), pull: true });
    const fx = R.stepRogue(s, 0.05, { x: 0, z: 0 }); expect(fx.some((e) => e.k === 'level')).toBe(true); expect(s.lv).toBe(4);
    for (let i = 0; i < 3; i++) { expect(s.choice).toHaveLength(3); expect(new Set(s.choice!.map((c) => (c.k === 'rest' ? c.k : c.id))).size).toBe(3); expect(R.choose(s, 0)).toBe(true); }
    expect(s.choice).toBeNull();
  });
  it('選項不超過上限、最多四種攻擊技，全滿後給補給；重抽有次數', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = start('fire', seed); let n = 0; s.pend = 400; s.choice = R.draw(s);
      expect(R.reroll(s) && R.reroll(s)).toBe(true); expect(R.reroll(s)).toBe(false);
      while (s.choice && s.choice[0].k !== 'rest' && n++ < 200) R.choose(s, Math.floor(s.roll() * s.choice.length));
      expect(Object.keys(s.skills)).toHaveLength(R.R_SLOTS); expect(Object.values(s.skills).every((v) => v === R.R_MAX)).toBe(true); expect(R.PERK_IDS.every((k) => s.perks[k] === R.PERKS[k].max)).toBe(true); expect(s.choice).toEqual([{ k: 'rest' }]);
    }
  });
  it('每一級強化都有說明，而且確實變強', () => {
    const p = { perks: {} };
    for (const id of R.SKILL_IDS) for (let lv = 1; lv <= R.R_MAX; lv++) {
      expect(R.skillText(id, lv), id).toBeTruthy(); if (lv === 1) continue;
      const power = (x: ReturnType<typeof R.skillStats>) => x.dmg * x.n * x.area * (1 + x.pierce) / x.cd; expect(power(R.skillStats(p, id, lv)), `${id}${lv}`).toBeGreaterThan(power(R.skillStats(p, id, lv - 1)));
    }
  });
  it('閃避期間不會受傷，有冷卻；不會跑出場地', () => {
    const s = start(); s.foes.push({ id: 500, t: 'walker', x: 0, z: 0.5, hp: 1e9, max: 1e9, dmg: 10, speed: 0, r: 0.5, xp: 1, boss: false, shoot: false, hit: 0, fire: 0, axe: 0, slow: 0, act: '', until: 0, dir: 0, n: 0 }); s.safe = 0;
    R.stepRogue(s, 0.05, { x: 1, z: 0, dash: true }); expect(s.hp).toBe(100); expect(s.dashCd).toBeGreaterThan(2);
    for (let i = 0; i < 300; i++) { s.hp = 100; if (s.choice) R.choose(s, 0); R.stepRogue(s, 0.05, { x: 1, z: 0, dash: true }); } expect(Math.hypot(s.x, s.z)).toBeLessThanOrEqual(R.R_ARENA);
  });
  it('四隻首領依時間出場，全部倒下就通關；數量有上限', () => {
    const s = start('bolt'), seen: string[] = []; let most = 0;
    for (let i = 0; i < 9200 && !s.over; i++) { s.hp = R.rMaxHp(s); while (s.choice) R.choose(s, 0); for (const f of s.foes) if (f.boss && s.t > 425) f.hp = 0; for (const e of R.stepRogue(s, 0.05, { x: 0, z: 0 })) if (e.k === 'boss') seen.push(e.t); most = Math.max(most, s.foes.length); }
    expect(seen).toEqual(R.R_BOSSES); expect(s.over).toBe('won'); expect(R.gradeRogue(s)).toBe('S'); expect(most).toBeLessThanOrEqual(R.R_CAP + 4); expect(s.gems.length).toBeLessThanOrEqual(121);
  });
  it('站著不動會輸；沒打倒首領就沒有獎勵', () => { const s = start(); for (let i = 0; i < 6000 && !s.over; i++) { if (s.choice) R.choose(s, 2); R.stepRogue(s, 0.05, { x: 0, z: 0 }); } expect(s.over).toBe('lost'); expect(R.claimRogue(newSave(), 'normal', 'F')).toContain('首領'); });
  it('敵人與獎勵都存在；難度愈高獎勵愈好，每天每難度領一次', () => {
    for (const t of [...R.HORDE.map((k) => k.t), ...R.R_BOSSES]) expect(ENEMIES[t], t).toBeTruthy();
    for (const d of R.R_DIFF_IDS) for (const r of Object.values(R.R_REWARDS[d])) for (const [id, n] of r.items) expect(isItem(id) && n > 0, id).toBe(true);
    expect(R.R_REWARDS.hell.S.items[0][1]).toBeGreaterThan(R.R_REWARDS.hard.S.items[0][1]);
    const s = newSave(); expect(validateSave(s)).toBeNull(); expect(R.recordRogue(s, 'hard', 500)).toBe(true); expect(R.recordRogue(s, 'hard', 400)).toBe(false);
    expect(typeof R.claimRogue(s, 'hard', 'B')).toBe('object'); expect(R.claimRogue(s, 'hard', 'S')).toContain('今天'); expect(typeof R.claimRogue(s, 'hell', 'S')).toBe('object'); expect(validateSave(s)).toBeNull();
    s.time += 1440; expect(typeof R.claimRogue(s, 'hard', 'C')).toBe('object'); s.rogue = { best: { nope: 1 }, day: {} } as never; expect(validateSave(s)).toContain('噩夢');
  });
});
