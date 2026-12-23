CREATE TABLE players (
  id INTEGER PRIMARY KEY,
  -- Google 帳號的識別碼；不保存 email 與姓名
  sub TEXT NOT NULL UNIQUE,
  name TEXT COLLATE NOCASE UNIQUE,
  created_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  -- 只存權杖的雜湊值，資料庫外洩也無法冒用登入
  hash TEXT PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX session_player ON sessions(player_id);
CREATE TABLE saves (
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL, rev INTEGER NOT NULL, writer TEXT NOT NULL, updated_at INTEGER NOT NULL,
  -- 每 10 分鐘的存檔次數，用來限流
  win INTEGER NOT NULL DEFAULT 0, hits INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  PRIMARY KEY (player_id, slot)
);
CREATE TABLE save_backups (
  id INTEGER PRIMARY KEY AUTOINCREMENT, player_id INTEGER NOT NULL, slot INTEGER NOT NULL,
  created_at INTEGER NOT NULL, data TEXT NOT NULL,
  FOREIGN KEY (player_id, slot) REFERENCES saves(player_id, slot) ON DELETE CASCADE
);
CREATE INDEX backup_idx ON save_backups(player_id, slot, id);
CREATE TABLE weekly (
  week INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  depth INTEGER NOT NULL, seconds INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (week, player_id)
);
