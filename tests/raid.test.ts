import { expect, it } from 'vitest';
import { codeKey, GIFTS, parseCode } from '../shared/code.ts';
import { isItem } from '../shared/items.ts';
import { nextLoop } from '../shared/loop.ts';
import { MOVES, usable } from '../shared/moves.ts';
import { ARENA, arenaWorld, bossOf, claimRaid, hpFor, RAID_HP, RAID_HP_OLD, raidHitOf, RAID_KIN, RAID_MOVES, RAID_RANKS, RAID_SINCE, raidStage, RAID_TIERS, RAID_WIN, raidDay, raidSave, raidStatus, WORLD_BOSSES } from '../shared/raid.ts';
import type { RaidRow } from '../shared/raid.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { ruleOf } from '../shared/weekly.ts';

const row = (week: number, id: number, dmg: number, day = 0, tries = 1): RaidRow => ({ week, id, name: `p${id}`, dmg, tries, day });
it('依週次輪替，每隻都有招式；台灣時間換日', () => {
  expect(new Set(WORLD_BOSSES.map((_, i) => bossOf(100 + i))).size).toBe(WORLD_BOSSES.length); for (const b of WORLD_BOSSES) expect(MOVES[b.t]?.length, b.name).toBeGreaterThan(0);
  expect(raidDay(Date.UTC(2026, 11, 23, 16))).toBe(raidDay(Date.UTC(2026, 11, 23, 15, 59)) + 1);
});
it('獎勵不重複領取，輪迴後仍記得；跨週補領上週', () => {
  const s = newSave(), a = raidStatus([row(10, 1, 6000), row(10, 2, 90_000)], 1, 10, 0); expect(a).toMatchObject({ hp: RAID_HP_OLD, total: 96_000, me: { rank: 2, left: 2 }, last: { rank: 0, won: false } });
  expect(claimRaid(s, a, false).why).toHaveLength(2); expect(s.raid).toBeUndefined(); const g = claimRaid(s, a); expect(new Map(g.items).get('token')).toBe(20 + 40 + 80); expect(claimRaid(s, a).items).toEqual([]); expect(validateSave(s)).toBeNull();
  const n = nextLoop(s), b = raidStatus([row(10, 1, 6000), row(10, 2, 90_000)], 1, 11, 9); expect(b.hp).toBe(hpFor(96_000, 11)); expect(claimRaid(n, b).why).toEqual(['上週第 2 名']); expect(claimRaid(n, b).why).toEqual([]);
  const late = newSave(); expect(claimRaid(late, b).why).toEqual(['上週第 2 名', '上週首領已擊敗']);
  for (const l of [...RAID_TIERS.map((t) => t.items), RAID_WIN, ...RAID_RANKS.map((r) => r.items)]) for (const [id, c] of l) { expect(isItem(id), id).toBe(true); expect(c).toBeGreaterThan(0); }
});
it('分身不影響本人、不能存檔，也不套用每週規則', () => {
  const s = newSave(); s.player.level = 20; const before = JSON.stringify(s), d = raidSave(s, 10); d.inv[0] = null; d.player.hp = 1; expect(JSON.stringify(s)).toBe(before); expect(validateSave(d)).not.toBeNull(); expect(ruleOf(d)).toBeUndefined();
});
it('競技場四周封閉，起點與首領位置沒有障礙', () => {
  for (let w = 0; w < 12; w++) { const a = arenaWorld(w), hit = (x: number, z: number) => a.walls.some((r) => Math.abs(r.x - x) <= r.w / 2 && Math.abs(r.z - z) <= r.d / 2);
    for (let i = 0; i < 360; i++) expect(hit(Math.sin(i) * (ARENA + 3), Math.cos(i) * (ARENA + 3)), `${w}:${i}`).toBe(true);
    for (const p of [a.start!, a.enemies[0]]) for (let i = 0; i < 8; i++) expect(hit(p.x + Math.sin(i), p.z + Math.cos(i))).toBe(false); }
});
it('管理頁的密語內容會檢查', () => {
  GIFTS[codeKey('內建測試')] = { name: '測試', items: [['wood', 1]] };
  const ok = { text: '新年快樂', name: '紅包', items: [['token', 10]], expires: null }; expect(parseCode(ok, 0)).toMatchObject({ name: '紅包' });
  for (const bad of [{ text: '！' }, { text: '內建測試' }, { name: '' }, { items: [] }, { items: [['wood', 0]] }, { items: [['wood', 1.5]] }, { items: [['machete', 11]] }, { items: [['wood', 1], ['wood', 2]] }, { items: 'x' }, { expires: 5 }, { expires: undefined }]) expect(typeof parseCode({ ...ok, ...bad }, 10), JSON.stringify(bad)).toBe('string');
});
it('新生命從指定週次開始，之前已擊敗的結果不變', () => {
  const w = RAID_SINCE, old = [row(w - 1, 1, 57_490), row(w - 1, 2, 2510)];
  expect(raidStatus(old, 1, w - 1, 0)).toMatchObject({ hp: RAID_HP_OLD, total: 60_000 }); expect(raidStatus(old, 1, w, 9)).toMatchObject({ hp: RAID_HP, total: 0, last: { won: true, rank: 1 } });
  expect(raidStatus([...old, row(w, 1, 300_000)], 1, w + 1, 9).last.won).toBe(false); expect(hpFor(2_000_000)).toBe(1_600_000);
});
it('每分鐘狂暴一次，傷害隨等級提高，每隻首領都有同伴與追加招式', () => {
  expect([0, 59, 60, 119, 120, 180].map(raidStage)).toEqual([0, 0, 1, 1, 2, 2]); expect(raidHitOf(20)).toBeGreaterThan(raidHitOf(5) * 1.3); expect(raidHitOf(90)).toBe(raidHitOf(40));
  for (const b of WORLD_BOSSES) { expect(RAID_KIN[b.t], b.name).toBeDefined(); expect(usable(b.t, 12, 0.4, true, true, -1, RAID_MOVES).length).toBeGreaterThanOrEqual(3); expect(usable(b.t, 12, 1, true, true, -1, RAID_MOVES).some((m) => m.rage)).toBe(false); }
});
