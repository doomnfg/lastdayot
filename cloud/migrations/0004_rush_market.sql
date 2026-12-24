-- 首領連戰與玩家市集；資料表內容與 shared/weekly.ts、shared/market.ts 相同
CREATE TABLE IF NOT EXISTS rush (
  week INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  depth INTEGER NOT NULL, seconds INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (week, player_id)
);
CREATE TABLE IF NOT EXISTS market (
  id INTEGER PRIMARY KEY AUTOINCREMENT, run TEXT NOT NULL UNIQUE,
  seller INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item TEXT NOT NULL, n INTEGER NOT NULL, price INTEGER NOT NULL, at INTEGER NOT NULL, day INTEGER NOT NULL,
  buyer INTEGER, bought TEXT, bday INTEGER, claimed TEXT
);
CREATE INDEX IF NOT EXISTS market_seller ON market(seller, day);
CREATE INDEX IF NOT EXISTS market_buyer ON market(buyer, bday);
