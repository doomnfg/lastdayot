import { count, removeItem } from './inventory.ts';
import type { SaveData, ZoneState } from './save.ts';
import { rng } from './worldgen.ts';
import type { World } from './worldgen.ts';

/** 研究所、節慶會場與基地 B2 的上鎖門：研究所有刷卡、密碼與配電盤三種；開過就一直開著，直到該區域重生 */
export type LockId = 'card' | 'code' | 'power' | 'gears' | 'final' | 'arms';
export interface Lock { id: LockId; x: number; z: number; w: number; d: number; /** 門後的範圍 [左, 上, 右, 下] */ room: [number, number, number, number] }
export interface Note { i: number; x: number; z: number }
export const LOCKS: Record<LockId, { name: string; color: string }> = {
  card: { name: '生物實驗室', color: '#4ad0ff' }, code: { name: '核心培養區', color: '#ff6a5a' }, power: { name: '管制品倉庫', color: '#ffd24a' },
  // 節慶會場：找齊零件開第一道，打倒第一隻首領開第二道
  arms: { name: '特種軍械庫', color: '#ff8a5c' },
  gears: { name: '機關門', color: '#ffd24a' }, final: { name: '最深處', color: '#ff6a5a' },
};
export const opened = (st: ZoneState, id: LockId) => st.gone.includes(`lock:${id}`);
export const noted = (st: ZoneState, i: number) => st.gone.includes(`note:${i}`);
/** 三位數密碼，隨研究所重生更換 */
export const labCode = (seed: number): number[] => { const R = rng((seed ^ 0x51ab7) >>> 0); return [0, 0, 0].map(() => 1 + Math.floor(R() * 9)); };
const TEXT = ['「主任又把密碼改了，第一碼是 %，我寫在這裡免得忘記。」', '「培養區第二碼：%。看完請把這張紙燒掉。」', '「他們把自己鎖在裡面了。最後一碼是 %，拜託誰去關掉它。」'];
export const noteText = (seed: number, i: number) => TEXT[i].replace('%', `${labCode(seed)[i]}`);
/** 記下紙條上的數字；已看過回傳 false */
export function readNote(st: ZoneState, i: number): boolean { if (noted(st, i)) return false; st.gone.push(`note:${i}`); return true; }
/** 配電盤：3×3 的燈，按一格會連同上下左右一起切換，全部點亮就通電 */
export function press(b: boolean[], i: number): boolean[] {
  const x = i % 3, y = Math.floor(i / 3);
  return b.map((v, k) => (Math.abs(k % 3 - x) + Math.abs(Math.floor(k / 3) - y) <= 1 ? !v : v));
}
/** 由全亮倒推出題目，一定有解 */
export function powerStart(seed: number): boolean[] {
  const R = rng((seed ^ 0x9e11) >>> 0), at = new Set<number>();
  while (at.size < 4) at.add(Math.floor(R() * 9));
  return [...at].reduce(press, Array<boolean>(9).fill(true));
}
export const inRoom = (l: Lock, x: number, z: number) => x > l.room[0] && x < l.room[2] && z > l.room[1] && z < l.room[3];
/** 被關在還沒打開的房間裡（研究所重生後載入）時回傳 true */
export const trapped = (w: World, st: ZoneState, x: number, z: number) => (w.locks ?? []).some((l) => !opened(st, l.id) && inRoom(l, x, z));
/** 開門；answer 為輸入的密碼或目前的燈號。成功回傳 null */
export function unlock(s: SaveData, st: ZoneState, id: LockId, answer?: number[] | boolean[]): string | null {
  if (opened(st, id)) return null;
  if (id === 'card') { if (!count(s.inv, 'lab_card')) return '需要研究所門禁卡，在東側辦公區的主管保險櫃裡'; removeItem(s.inv, 'lab_card', 1); }
  else if (id === 'arms') { if (!count(s.inv, 'keycard')) return '需要門禁卡，在 B1 指揮官保險箱，每次必有兩張：一張搭電梯，一張開這裡'; removeItem(s.inv, 'keycard', 1); }
  else if (id === 'gears') { const n = [0, 1, 2].filter((i) => !noted(st, i)).length; if (n) return `還缺 ${n} 個零件，在大廳兩側的房間裡`; }
  else if (id === 'final') return '門從另一側鎖住了，先打倒守在這裡的首領';
  else if (id === 'code') { const c = labCode(st.seed); if (answer?.length !== 3 || !c.every((n, i) => n === answer[i])) return '密碼錯誤'; }
  else if (answer?.length !== 9 || !answer.every((v) => v === true)) return '電力還沒接通';
  st.gone.push(`lock:${id}`);
  return null;
}
/** 團長的面具：每換一張就改變招式與受到的傷害 */
export const MASKS = [
  { name: '笑臉', icon: '😄', color: '#ffd23a', take: 1, say: '「各位觀眾，精彩的來了！」' },
  { name: '怒臉', icon: '😡', color: '#e0382c', take: 1.3, say: '「誰准你離席的！」' },
  { name: '哭臉', icon: '😢', color: '#6ab4ff', take: 0.7, say: '「別走……表演還沒結束……」' },
];
/** 換面具的間隔秒數；生命低於一半時加快 */
export const maskEvery = (hp: number) => (hp < 0.5 ? 8 : 12);
/** 變異喪屍：生命低於一半時變異一次 */
export const MUTATE = { below: 0.5, heal: 0.35, dmg: 1.35, speed: 1.4, scale: 1.25 };
