import type { ItemId } from './items.ts';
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
  3712576307: { name: '代幣', items: [['token', 200]] },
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
/** 兌換密語；成功時記錄並回傳獎勵，失敗時回傳原因 */
export function redeem(s: SaveData, text: string, gifts = GIFTS): Gift | string {
  if (s.week !== undefined) return '每週挑戰中不能使用密語';
  if (!cleanCode(text)) return '請輸入密語';
  const k = codeKey(text), g = Object.hasOwn(gifts, k) ? gifts[k] : null;
  if (!g) return '沒有反應……密語不對';
  if (s.codes?.includes(k)) return '這份存檔已經用過這組密語';
  (s.codes ??= []).push(k);
  return g;
}
