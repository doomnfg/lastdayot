-- 登入頁排行榜；內容與 shared/rank.ts 相同，並補上既有存檔
CREATE TABLE IF NOT EXISTS ranks (
  player_id INTEGER NOT NULL, slot INTEGER NOT NULL,
  time REAL NOT NULL, level INTEGER NOT NULL, kills INTEGER NOT NULL, maze INTEGER NOT NULL, ach INTEGER NOT NULL, loop INTEGER NOT NULL, diff TEXT,
  PRIMARY KEY (player_id, slot),
  FOREIGN KEY (player_id, slot) REFERENCES saves(player_id, slot) ON DELETE CASCADE
);
INSERT OR REPLACE INTO ranks (player_id, slot, time, level, kills, maze, ach, loop, diff)
SELECT player_id, slot, json_extract(data, '$.time'), json_extract(data, '$.player.level'), json_extract(data, '$.stats.kills'),
  coalesce(json_extract(data, '$.maze.best'), 0), coalesce(json_array_length(data, '$.codex.got'), 0), coalesce(json_extract(data, '$.loop'), 0), json_extract(data, '$.diff')
FROM saves;
