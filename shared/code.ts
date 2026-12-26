import { isItem, item } from './items.ts';
import type { ItemId } from './items.ts';
import { AUCTION_ONLY } from './ascend.ts';
import { isCharm } from './charms.ts';
import type { SaveData } from './save.ts';
import { hash } from './worldgen.ts';

export interface Gift { name: string; items: [ItemId, number][] }
/**
 * 密語：輸入後直接領取物品，每份存檔每組限領一次。
 * 只存雜湊值，公開的原始碼裡看不到密語。新增一組時，用下列指令取得數字：
 *   node -e "import('./shared/code.ts').then(m=>console.log(m.codeKey('你的密語')))"
 */
export const GIFTS: Record<number, Gift> = {
  3565101981: { name: '求生包', items: [['canned', 10], ['water', 10], ['bandage', 10], ['wood', 20]] },
  3712576307: { name: '金幣', items: [['token', 200]] },
  3983192492: { name: '技能書', items: [['skill_book', 3]] },
  3772195263: { name: '工匠包', items: [['parts', 10], ['iron_bar', 20], ['repair_kit', 3]] },
  3816746606: { name: '彈藥包', items: [['ammo_9mm', 99], ['ammo_rifle', 99], ['shell', 60]] },
  1524982629: { name: '醫療包', items: [['medkit', 5], ['adrenaline', 3]] },
  1334869558: { name: '藍圖', items: [['blueprint', 5]] },
  4185008252: { name: '異次元背包', items: [['dimension_bag', 1]] },
  915517663: { name: '末日大禮包', items: [['tactical_bag', 1], ['token', 500], ['skill_book', 5], ['blueprint', 5]] },
};
/** 忽略大小寫、全形半形、空白與標點 */
export const cleanCode = (t: string) => t.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const codeKey = (t: string) => hash(`ld:${cleanCode(t)}`);
/** 兌換前的檢查；沒有問題時回傳 null */
export function codeLock(s: SaveData, text: string): string | null {
  if (s.week !== undefined) return '挑戰中不能使用密語';
  if (!cleanCode(text)) return '請輸入密語';
  return s.codes?.includes(codeKey(text)) ? '這份存檔已經用過這組密語' : null;
}
export const WRONG = '沒有反應……密語不對，或已經過期';
/** 兌換密語；成功時記錄並回傳獎勵，失敗時回傳原因。more 為站方自訂的密語 */
export function redeem(s: SaveData, text: string, gifts: Record<number, Gift> = GIFTS, more?: Gift): Gift | string {
  const err = codeLock(s, text), k = codeKey(text);
  if (err) return err;
  const g = Object.hasOwn(gifts, k) ? gifts[k] : more;
  if (!g) return WRONG;
  (s.codes ??= []).push(k);
  return g;
}

/** 管理頁新增的密語，存在資料庫；expires 為失效時間，null 代表不會過期 */
export interface CodeRow { key: number; text: string; name: string; items: [ItemId, number][]; expires: number | null }
export const CODE_MAX = 200, CODE_ITEMS = 8;
/** 檢查並整理管理頁送來的內容；有問題時回傳原因 */
export function parseCode(x: Record<string, unknown>, now: number): CodeRow | string {
  const text = typeof x.text === 'string' ? x.text.normalize('NFKC').trim() : '', name = typeof x.name === 'string' ? x.name.normalize('NFKC').trim() : '', key = codeKey(text);
  if (cleanCode(text).length < 2 || text.length > 40) return '密語需為 2 到 40 個字';
  if (Object.hasOwn(GIFTS, key)) return '這是內建的密語，請換一組';
  if (!name || name.length > 20) return '獎勵名稱需為 1 到 20 個字';
  if (!Array.isArray(x.items) || !x.items.length || x.items.length > CODE_ITEMS) return `獎勵需為 1 到 ${CODE_ITEMS} 種物品`;
  const items: [ItemId, number][] = [];
  for (const it of x.items as unknown[]) {
    const [id, n] = Array.isArray(it) ? it : [];
    if (!isItem(id) || !Number.isInteger(n) || n < 1 || n > (item(id).stack === 1 ? 10 : 9999)) return '物品或數量錯誤；不能堆疊的物品最多 10 個';
    if (isCharm(id)) return `${item(id).name}只能從首領或拍賣會取得`;
    if (AUCTION_ONLY.has(id)) return `${item(id).name}只能從拍賣會取得`;
    if (items.some(([o]) => o === id)) return '同一種物品請只列一次';
    items.push([id, n]);
  }
  if (x.expires !== null && !(typeof x.expires === 'number' && Number.isFinite(x.expires) && x.expires > now)) return '到期日必須在今天之後';
  return { key, text, name, items, expires: x.expires as number | null };
}
/** 本機與線上資料庫共用；內容與 cloud/migrations/0003_codes_raid.sql 相同 */
export const CODE_TABLE = `CREATE TABLE IF NOT EXISTS codes (
  key INTEGER PRIMARY KEY, text TEXT NOT NULL, name TEXT NOT NULL, items TEXT NOT NULL, expires INTEGER, created_at INTEGER NOT NULL
)`;
export const CODE_LIST = 'SELECT key, text, name, items, expires FROM codes ORDER BY created_at DESC';
export const CODE_FIND = 'SELECT key, text, name, items, expires FROM codes WHERE key = ? AND (expires IS NULL OR expires > ?)';
export const CODE_ADD = `INSERT INTO codes (key, text, name, items, expires, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT count(*) FROM codes) < ${CODE_MAX} ON CONFLICT (key) DO NOTHING`;
export const codeRow = (r: { key: number; text: string; name: string; items: string; expires: number | null }): CodeRow => ({ key: r.key, text: r.text, name: r.name, items: JSON.parse(r.items), expires: r.expires });
