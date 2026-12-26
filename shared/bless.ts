import type { SaveData } from './save.ts';
import { closeTo, HEART_OFF, heartsOf } from './bond.ts';
import { townTier } from './growth.ts';
import { pay } from './stock.ts';

/** 神殿祝福：先選種類再選等級，一次一種，持續 24 小時（遊戲時間）。微光免費，其餘的錢算進香油錢 */
export const LEVELS = [{ name: '微光', icon: '✨', price: 0 }, { name: '燭火', icon: '🕯️', price: 60 }, { name: '聖光', icon: '🌟', price: 200 }, { name: '神諭', icon: '👼', price: 600 }] as const;
/** 神諭才有的特別效果 */
export const ORACLE = { /** 職業熟練度多得的百分比 */ study: 20, /** 稀有素材多一份 */ rare: 0.15, boss: 0.08, run: 0.2, score: 1 };
/** 神諭豐饒會多給的稀有素材 */
export const RARE_ORE = new Set(['silver_ore', 'titan_ore', 'meteor_ore']);
const pct = (v: number) => `${Math.round(v * 100)}%`;
export interface BlessKind { name: string; icon: string; stats: string[]; /** 四級的數值；0 代表這一級沒有 */ v: [number, number, number, number]; color: string; say: (v: number) => string; top: string }
export const BLESS: BlessKind[] = [
  { name: '守護', icon: '🛡️', stats: ['guard'], v: [0.08, 0.12, 0.16, 0.2], color: '#9fd0ff', say: (v) => `受到的傷害 −${pct(v)}`, top: '期間內一次致命傷會保留 1 點生命' },
  { name: '啟迪', icon: '📖', stats: ['xp'], v: [0.12, 0.2, 0.3, 0.45], color: '#c9b8ff', say: (v) => `獲得的經驗 +${pct(v)}`, top: `職業熟練度多得 ${ORACLE.study}%` },
  { name: '豐饒', icon: '🌾', stats: ['harvest'], v: [0.12, 0.2, 0.3, 0.45], color: '#b8e07a', say: (v) => `採集時多 ${pct(v)} 機率獲得雙倍資源`, top: `採到銀礦、鈦礦、隕鐵時 ${pct(ORACLE.rare)} 機率多一份` },
  { name: '戰意', icon: '⚔️', stats: ['melee', 'ranged'], v: [0, 0.06, 0.1, 0.15], color: '#ff9a7a', say: (v) => `近戰與遠程傷害 +${pct(v)}`, top: `對首領傷害再 +${pct(ORACLE.boss)}` },
  { name: '疾風', icon: '🍃', stats: ['gust'], v: [0, 0.05, 0.08, 0.12], color: '#8ff0d0', say: (v) => `移動速度 +${pct(v)}`, top: `奔跑消耗的體力 −${pct(ORACLE.run)}` },
  { name: '幸運', icon: '🍀', stats: ['fortune'], v: [0, 0.08, 0.14, 0.22], color: '#ffd76a', say: (v) => `首領寶箱 ${pct(v)} 機率多一份物資`, top: `首領寶箱的品質分數 +${ORACLE.score}` },
];
export const BLESS_MIN = 1440;
/** 祭司三顆心：多 6 小時 */
export const blessMin = (s: SaveData) => BLESS_MIN + (closeTo(s, 'priest') ? 360 : 0);
export const blessText = (k: number, lv: number) => BLESS[k].say(BLESS[k].v[lv]) + (lv === 3 ? `；${BLESS[k].top}` : '');
export interface Blessed { k: number; lv: number; until: number; name: string; icon: string; color: string; grade: string; text: string }
export function blessNow(s: SaveData): Blessed | null {
  const b = s.village.bless, d = b && BLESS[b.k]; if (!b || !d || s.time >= b.until) return null; const lv = b.lv ?? 0;
  return { k: b.k, lv, until: b.until, name: d.name, icon: d.icon, color: d.color, grade: LEVELS[lv].name, text: blessText(b.k, lv) };
}
export const blessBonus = (s: SaveData, stat: string) => { const b = s.village.bless; return b && s.time < b.until && BLESS[b.k]?.stats.includes(stat) ? BLESS[b.k].v[b.lv ?? 0] : 0; };
/** 神諭的特別效果是否生效 */
export const oracle = (s: SaveData, stat: string) => s.village.bless?.lv === 3 && blessBonus(s, stat) > 0;
/** 疾風祝福實際加的跑速：其他加成合計到 +100% 後就不再增加 */
export const gustOf = (s: SaveData, others: number) => Math.min(blessBonus(s, 'gust'), Math.max(0, 1 - others));
/** 神諭守護：擋下一次致命傷 */
export function guardian(s: SaveData): boolean {
  if (!oracle(s, 'guard') || s.village.bless!.used) return false;
  s.village.bless!.used = true; s.player.hp = 1; return true;
}
// ---------- 價格 ----------
/** 祭司好感：每顆心便宜 3% */
const cost = (s: SaveData, lv: number) => Math.round(LEVELS[lv].price * (1 - heartsOf(s, 'priest') * HEART_OFF));
/** 同一種升級只付差額，其餘付全額 */
export function blessPrice(s: SaveData, k: number, lv: number): number { const b = blessNow(s); return cost(s, lv) - (b && b.k === k && lv > b.lv ? cost(s, b.lv) : 0); }
/** 不能祈求的原因；可以時為 null */
export function blessLock(s: SaveData, k: number, lv: number): string | null {
  if (townTier(s) < 2) return '還沒開張'; if (!BLESS[k] || !LEVELS[lv]) return '沒有這種祝福'; if (!BLESS[k].v[lv]) return `${BLESS[k].name}從${LEVELS[1].name}開始`;
  const b = blessNow(s); return b && b.k === k && lv <= b.lv ? (lv === b.lv ? '生效中' : '已有更高的等級') : null;
}
export const blessSwap = (s: SaveData, k: number) => { const b = blessNow(s); return !!b && b.k !== k; };
/** sure：確認換掉身上另一種祝福。升級同一種時，結束的時間不變 */
export function bless(s: SaveData, k: number, lv = 0, sure = false): string | null {
  const why = blessLock(s, k, lv); if (why) return why; const now = blessNow(s); if (now && now.k !== k && !sure) return `身上的${now.name}祝福會消失，請再確認一次`;
  const price = blessPrice(s, k, lv); if (price && !pay(s, { token: price })) return '金幣不足';
  s.village.bless = { k, until: now && now.k === k ? now.until : Math.round(s.time) + blessMin(s), ...(lv ? { lv } : {}) }; if (price) addAlms(s, price); return null;
}
// ---------- 香油錢 ----------
/** 累計捐獻的里程碑：神殿的陳設變華麗，並解鎖稱號 */
export const ALMS = [{ n: 500, name: '彩繪玻璃', text: '牆上裝起彩繪玻璃' }, { n: 2000, name: '金色燭台', text: '走道兩側點起金色燭台' }, { n: 6000, name: '聖像', text: '祭壇後方立起聖像' }];
export const ALMS_MAX = 1e7;
export const GIVES = [20, 100, 500];
export const almsOf = (s: SaveData) => s.village.alms ?? 0;
export const almsLv = (s: SaveData) => ALMS.filter((x) => almsOf(s) >= x.n).length;
function addAlms(s: SaveData, n: number) { s.village.alms = Math.min(ALMS_MAX, almsOf(s) + n); }
export function donate(s: SaveData, n: number): string | null {
  if (townTier(s) < 2) return '還沒開張'; if (!GIVES.includes(n)) return '沒有這個選項'; if (!pay(s, { token: n })) return '金幣不足'; addAlms(s, n); return null;
}
export function validBless(x: unknown): boolean {
  const b = x as { k: number; until: number; lv?: number; used?: unknown } | null, int = (n: unknown, lo: number, hi: number) => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
  return typeof b === 'object' && b !== null && int(b.k, 0, BLESS.length - 1) && int(b.until, 0, 1e9) && (b.lv === undefined || int(b.lv, 1, LEVELS.length - 1)) && BLESS[b.k].v[b.lv ?? 0] > 0 && (b.used === undefined || b.used === true);
}
