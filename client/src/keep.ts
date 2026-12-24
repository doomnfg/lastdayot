import { validateSave } from '../../shared/save.ts';
import type { SaveData } from '../../shared/save.ts';

/** 存在這台裝置上的存檔。每次存檔都先寫這裡，上傳成功後另外記下是哪一次，沒有上傳的就是離線進度 */
export interface Keep {
  rev: number; writer: string; /** 之前幾次離線遊玩的寫入者，用來認出是自己上傳的 */ olds: string[];
  id: string; /** 開始累積未上傳進度的時間、最後寫入的時間 */ since: number; at: number;
  data: SaveData; dirty: boolean;
}
interface Sent { id: string; rev: number }
export interface Me { id: number; name: string; google: boolean }

const key = (p: number, s: number) => `lastdawn:pending:${p}:${s}`, sentKey = (p: number, s: number) => `lastdawn:sent:${p}:${s}`, ME = 'lastdawn:me';
const parse = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };

export function readKeep(p: number, s: number): Keep | null {
  const k = parse<Keep>(key(p, s)), sent = parse<Sent>(sentKey(p, s));
  if (!k || typeof k !== 'object' || validateSave(k.data) !== null) return null;
  const dirty = !k.id || sent?.id !== k.id;
  return { ...k, olds: k.olds ?? [], dirty, rev: dirty ? k.rev : sent!.rev };
}
/** json 為已序列化的存檔，避免重複轉換；空間不足時回傳 false */
export function writeKeep(p: number, s: number, k: Omit<Keep, 'data' | 'dirty'>, json: string): boolean {
  try { localStorage.setItem(key(p, s), `${JSON.stringify(k).slice(0, -1)},"data":${json}}`); return true; } catch { return false; }
}
export function markSent(p: number, s: number, id: string, rev: number) { try { localStorage.setItem(sentKey(p, s), JSON.stringify({ id, rev })); } catch { /* 下次會再上傳一次 */ } }
export function dropKeep(p: number, s: number) { localStorage.removeItem(key(p, s)); localStorage.removeItem(sentKey(p, s)); }

export const readMe = () => { const m = parse<Me>(ME); return m && Number.isInteger(m.id) && typeof m.name === 'string' ? m : null; };
export const writeMe = (m: Me | null) => { try { if (m) localStorage.setItem(ME, JSON.stringify(m)); else localStorage.removeItem(ME); } catch { /* 只影響離線開啟 */ } };
/** 未上傳的進度累積不到這麼久（毫秒）就不打擾玩家，直接採用 Server 的版本 */
export const BRIEF = 60_000;
export const brief = (k: Keep) => k.at - k.since < BRIEF;
