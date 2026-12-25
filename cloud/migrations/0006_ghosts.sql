-- 每週挑戰的幽靈紀錄；資料表內容與 shared/ghost.ts 相同
CREATE TABLE IF NOT EXISTS ghosts (
  week INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  depth INTEGER NOT NULL, seconds INTEGER NOT NULL, data TEXT NOT NULL,
  PRIMARY KEY (week, player_id)
);
