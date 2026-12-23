-- 世界首領、自訂密語與管理者；資料表內容與 shared/raid.ts、shared/code.ts 相同
CREATE TABLE IF NOT EXISTS raid (
  week INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  dmg INTEGER NOT NULL, tries INTEGER NOT NULL, day INTEGER NOT NULL, run TEXT NOT NULL,
  PRIMARY KEY (week, player_id)
);
CREATE TABLE IF NOT EXISTS codes (
  key INTEGER PRIMARY KEY, text TEXT NOT NULL, name TEXT NOT NULL, items TEXT NOT NULL, expires INTEGER, created_at INTEGER NOT NULL
);
-- 管理者由站方直接在資料庫設定
ALTER TABLE players ADD COLUMN admin INTEGER NOT NULL DEFAULT 0;
