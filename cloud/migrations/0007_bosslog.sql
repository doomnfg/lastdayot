-- 首領戰紀錄，供強度分析；資料表內容與 shared/bosslog.ts 相同
CREATE TABLE IF NOT EXISTS bosslog (
  id INTEGER PRIMARY KEY AUTOINCREMENT, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  run TEXT NOT NULL UNIQUE, data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bosslog_player ON bosslog(player_id, id);
