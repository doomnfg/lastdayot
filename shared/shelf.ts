import { killsOf } from './codex.ts';
import type { Building, SaveData } from './save.ts';
import { ENEMIES, isBoss } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 首領收藏架：擊倒過的首領可以做成小雕像擺上去，擊倒愈多次質地愈好 */
export type Figure = [t: EnemyType, rank: number];
export const SHELF = { size: 3, at: [1, 3, 10], name: ['青銅', '白銀', '黃金'], color: ['#b0744a', '#ccd6de', '#ffce4a'] };
export const BOSSES = (Object.keys(ENEMIES) as EnemyType[]).filter(isBoss);
/** 雕像等級：0 還沒打倒過，1 到 3 為青銅、白銀、黃金 */
export const figureRank = (s: SaveData, t: EnemyType) => SHELF.at.filter((n) => killsOf(s, t) >= n).length;
/** 擺上或拿下；同一隻可以擺在不同的架子上 */
export function toggleFigure(s: SaveData, b: Building, t: EnemyType): string | null {
  if (b.t !== 'boss_shelf' || !isBoss(t)) return '不能擺在這裡';
  const list = b.who ?? [], at = list.findIndex((x) => x[0] === t);
  if (at >= 0) { b.who = list.filter((_, i) => i !== at); if (!b.who.length) delete b.who; return null; }
  if (!figureRank(s, t)) return '還沒打倒過這個首領';
  if (list.length >= SHELF.size) return `最多擺 ${SHELF.size} 座，先拿下一座`;
  b.who = [...list, [t, figureRank(s, t)]]; return null;
}
/** 擊倒數增加後，架上的雕像跟著換材質；有變動時回傳 true */
export function polish(s: SaveData, b: Building): boolean {
  let up = false;
  for (const f of b.who ?? []) { const r = figureRank(s, f[0]); if (r > f[1]) { f[1] = r; up = true; } }
  return up;
}
export const validWho = (b: { t: unknown; who?: unknown }) => b.who === undefined || b.t === 'boss_shelf' && Array.isArray(b.who) && b.who.length > 0 && b.who.length <= SHELF.size && new Set(b.who.map((x) => (x as unknown[])?.[0])).size === b.who.length
  && b.who.every((x) => Array.isArray(x) && x.length === 2 && typeof x[0] === 'string' && Object.hasOwn(ENEMIES, x[0]) && isBoss(x[0] as EnemyType) && [1, 2, 3].includes(x[1] as number));
/** 參觀時公開的雕像 */
export type Figures = [build: number, list: Figure[]];
export const figuresOf = (all: Building[]): Figures[] => all.flatMap((b, i): Figures[] => (b.who && validWho(b) ? [[i, b.who]] : []));
export function putFigures(all: Building[], list: Figures[] | undefined) { for (const [i, who] of list ?? []) if (all[i] && validWho({ t: all[i].t, who })) all[i].who = who; }
