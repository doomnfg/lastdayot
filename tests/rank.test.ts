import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { buildApp } from '../server/app.ts';
import { openStore } from '../server/db.ts';
import { RANK_FILL, RANK_TABLE, rankings, scoreOf, TOP } from '../shared/rank.ts';
import type { RankRow } from '../shared/rank.ts';
import { newSave } from '../shared/save.ts';

const row = (player: number, over: Partial<RankRow> = {}): RankRow => ({ player, name: `p${player}`, time: 480, level: 1, kills: 0, maze: 0, ach: 0, loop: 0, diff: null, ...over });
it('綜合分數依各項加權，難度愈高分數愈高', () => {
  expect(scoreOf(row(1, { time: 1440 * 9, level: 10, kills: 100, maze: 5, ach: 4, loop: 1 }))).toBe(200 + 500 + 200 + 200 + 120 + 1000);
  const at = (diff: string) => scoreOf(row(1, { level: 10, diff })); expect(at('easy')).toBeLessThan(at('normal')); expect(at('normal')).toBeLessThan(at('hard'));
});
it('每位玩家只列最好的一份存檔，只取前十名，0 分不上榜', () => {
  const b = rankings([row(1, { kills: 5, level: 3 }), row(1, { kills: 9 }), row(2, { kills: 7 }), row(3)]);
  expect(b.kills.map((x) => [x.name, x.v])).toEqual([['p1', 9], ['p2', 7]]); expect(b.level[0]).toMatchObject({ name: 'p1', v: 3 }); expect(b.maze).toEqual([]);
  expect(rankings(Array.from({ length: 30 }, (_, i) => row(i + 1, { level: i + 1 }))).level.map((x) => x.v)).toEqual(Array.from({ length: TOP }, (_, i) => 30 - i));
});
it('本機：不必選玩家就能讀取；存檔、還原與刪除後立即反映', async () => {
  const store = openStore(':memory:'), app = buildApp(store), W = 'writer-aaaa', s = newSave(), p = store.login('小明').id;
  const top = async () => (await app.inject('/api/ranks')).json().boards.level.map((x: { name: string; v: number }) => [x.name, x.v]);
  expect(await top()).toEqual([]);
  store.create(p, 1, W, s); expect(await top()).toEqual([['小明', 1]]);
  s.player.level = 8; s.codex.got = []; store.put(p, 1, 1, W, s); expect(await top()).toEqual([['小明', 8]]);
  store.restore(p, 1, store.backups(p, 1)[0].id, W); expect(await top()).toEqual([['小明', 1]]);
  store.score(p, 0, 3, 9); expect(store.ranks(0).weekly).toEqual([{ name: '小明', depth: 3, seconds: 9 }]);
  store.remove(p, 1); expect(await top()).toEqual([]);
  await app.close(); store.close();
});
it('線上資料庫的更新檔與程式一致，並補上既有存檔', () => {
  const sql = readFileSync('cloud/migrations/0002_ranks.sql', 'utf8').replaceAll('\r\n', '\n'); expect(sql).toContain(RANK_TABLE); expect(sql).toContain(RANK_FILL);
  const db = new DatabaseSync(':memory:'); db.exec(readFileSync('cloud/migrations/0001_init.sql', 'utf8'));
  const old = { ...newSave(), codex: undefined, maze: undefined }; db.exec("INSERT INTO players VALUES (1,'g','a',0)"); db.prepare('INSERT INTO saves (player_id, slot, rev, writer, updated_at, data) VALUES (1,1,1,?,0,?)').run('w', JSON.stringify(old));
  db.exec(sql); expect({ ...db.prepare('SELECT * FROM ranks').get() }).toEqual({ player_id: 1, slot: 1, time: 480, level: 1, kills: 0, maze: 0, ach: 0, loop: 0, diff: null }); db.close();
});
