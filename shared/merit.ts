import { RANKS } from './adventure.ts';
import { giveItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { snapshot } from './stock.ts';
import { usedToday, useToday } from './village.ts';

/** 公會商店：用功勳換限定外觀、稱號與家具，以及每日限量的補給 */
export type Own = 'cape0' | 'cape1' | 'cape2' | 'title0' | 'title1' | 'title2';
export interface Ware { icon: string; name: string; text: string; cost: number; /** 需要的證件等級 */ rank: number; own?: Own; id?: ItemId; n?: number; /** 每天可換的次數 */ day?: number }
/** 披風的底色與鑲邊；前三件由公會兌換，中間四件是神秘職業前輩的贈禮（mentor.ts），最後一件是守住火種的紀念（modes.ts） */
export const CAPES: [string, string, string][] = [['公會披風', '#2f5f8a', '#e0b84a'], ['緋紅披風', '#8a2430', '#f0d9b0'], ['星夜披風', '#241f45', '#9fd8ff'], ['青鋒披風', '#d8ece6', '#3f9a86'], ['破陣披風', '#6e1f16', '#e0b84a'], ['引魂披風', '#2c2348', '#6affb0'], ['冰火披風', '#b8432a', '#9fd8ff'], ['守火者披風', '#7a2a14', '#ffb84a']];
export const WARES: Ware[] = [
  { icon: '🧣', name: '公會披風', text: '限定外觀，藍底金邊', cost: 30, rank: 1, own: 'cape0' },
  { icon: '🧣', name: '緋紅披風', text: '限定外觀，紅底米邊', cost: 80, rank: 3, own: 'cape1' },
  { icon: '🧣', name: '星夜披風', text: '限定外觀，夜空底星光邊', cost: 200, rank: 5, own: 'cape2' },
  { icon: '🎖️', name: '稱號「公會之友」', text: '到圖鑑的成就頁配戴', cost: 40, rank: 1, own: 'title0' },
  { icon: '🎖️', name: '稱號「開路先鋒」', text: '到圖鑑的成就頁配戴', cost: 120, rank: 3, own: 'title1' },
  { icon: '🎖️', name: '稱號「公會之光」', text: '到圖鑑的成就頁配戴', cost: 260, rank: 5, own: 'title2' },
  { icon: '', name: '', text: '建造「公會旗幟」與「冒險者紋章」的材料', cost: 25, rank: 2, id: 'guild_seal', n: 1, day: 2 },
  { icon: '', name: '', text: '', cost: 4, rank: 0, id: 'home_scroll', n: 1, day: 3 },
  { icon: '', name: '', text: '', cost: 6, rank: 0, id: 'medkit', n: 2, day: 2 },
  { icon: '', name: '', text: '', cost: 8, rank: 1, id: 'blueprint', n: 1, day: 2 },
  { icon: '', name: '', text: '拿給鑑定師打開', cost: 12, rank: 2, id: 'curio', n: 1, day: 2 },
  { icon: '', name: '', text: '', cost: 24, rank: 3, id: 'skill_book', n: 1, day: 1 },
  { icon: '', name: '', text: '', cost: 30, rank: 4, id: 'gene1', n: 1, day: 1 },
];
export const owns = (s: SaveData, k: string) => !!s.adv?.own?.includes(k);
export const meritLeft = (s: SaveData, i: number) => { const w = WARES[i]; return w.own ? (owns(s, w.own) ? 0 : 1) : w.day! - usedToday(s, `merit:${i}`); };
export function meritLock(s: SaveData, i: number): string | null {
  const w = WARES[i], a = s.adv; if (!w) return '沒有這項商品';
  if (a.rank < w.rank) return `${RANKS[w.rank]} 級開放`;
  if (meritLeft(s, i) <= 0) return w.own ? '已經擁有' : '今天換完了';
  return (a.merit ?? 0) < w.cost ? '功勳不足' : null;
}
export function buyMerit(s: SaveData, i: number): string | null {
  const why = meritLock(s, i); if (why) return why;
  const w = WARES[i], a = s.adv;
  if (w.own) (a.own ??= []).push(w.own); else { const back = snapshot(s); if (giveItem(s, w.id!, w.n!)) { back(); return '背包已滿'; } useToday(s, `merit:${i}`); }
  a.merit! -= w.cost; if (w.own?.startsWith('cape')) wearCape(s, Number(w.own.slice(4))); return null;
}
/** 穿上或脫下披風；再選一次同一件就脫下 */
export function wearCape(s: SaveData, k: number): boolean {
  if (!owns(s, `cape${k}`)) return false;
  const l = (s.look ??= { dye: {} }); if (l.cape === k) { delete l.cape; return false; } l.cape = k; return true;
}
const ALL = WARES.flatMap((w) => (w.own ? [w.own as string] : []));
export const validOwn = (x: unknown) => x === undefined || (Array.isArray(x) && new Set(x).size === x.length && x.every((k) => ALL.includes(k)));
