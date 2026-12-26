import { townName } from './growth.ts';
import { festOf, syncFest } from './festival.ts';
import { HALLS } from './hall.ts';
import { giveItem } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { noted, opened } from './lab.ts';
import type { SaveData, ZoneState } from './save.ts';
import { canPay, pay, snapshot, stock } from './stock.ts';
import { isAnimal, isHuman, ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

export type Lot = [ItemId, number];
/** 節慶任務線的步驟；各節慶共用，對白與物資見 hall.ts */
export const STEPS = ['kill', 'bring', 'go', 'door', 'boss', 'back'] as const;
export const KILLS = 15, PARTS = 3;
export const hallOf = (s: SaveData) => HALLS[s.fest?.id ?? 'xmas'];
/** 地區名稱；節慶會場依當時的節慶命名 */
export const zoneName = (s: SaveData, z: ZoneId) => (z === 'festhall' ? hallOf(s).name : z === 'village' ? townName(s) : ZONES[z].name);
/** 節慶會場只在活動期間開放 */
export const hallOpen = (s: SaveData) => !!festOf(s);

/** 活動更換或結束時重置會場，留在裡面的東西送回避難所 */
export function rollFest(s: SaveData, ms: number): { began: boolean; shut: boolean } {
  const was = s.fest?.on ? s.fest.from : 0, began = syncFest(s, ms), shut = !!was && (!s.fest?.on || s.fest.from !== was);
  if (shut || began) {
    delete s.zones.festhall;
    s.bags.filter((b) => b.zone === 'festhall').forEach((b, i) => Object.assign(b, { zone: 'home', x: -8 + (i % 6) * 1.2, z: 24 }));
  }
  return { began, shut };
}

export interface QuestNow { title: string; say: string; text: string; n: number; max: number; /** 可以找使者交付或領獎 */ hand: boolean; ok: boolean }
const gears = (st?: ZoneState) => (st ? [0, 1, 2].filter((i) => noted(st, i)).length : 0);
export const questDone = (s: SaveData) => (s.fest?.q?.i ?? 0) >= STEPS.length;
/** 目前進行到的步驟；還沒接、已完成或沒有活動時回傳 null */
export function questNow(s: SaveData): QuestNow | null {
  const q = s.fest?.q, d = festOf(s);
  if (!q || !d || q.i >= STEPS.length) return null;
  const h = hallOf(s), st = s.zones.festhall, base = { title: h.quest.title, say: h.quest.say[q.i], hand: false };
  const make = (text: string, n: number, max: number, hand = false): QuestNow => ({ ...base, text, n: Math.min(n, max), max, hand, ok: n >= max });
  switch (STEPS[q.i]) {
    case 'kill': return make('擊倒喪屍', q.n, KILLS);
    case 'bring': return make(`交給${d.host}：${h.quest.bring.map(([id, n]) => `${item(id).name} ${Math.min(n, stock(s, id))}/${n}`).join('、')}`, h.quest.bring.filter(([id, n]) => stock(s, id) >= n).length, h.quest.bring.length, true);
    case 'go': return make(`前往${h.name}`, 0, 1);
    case 'door': return make(gears(st) >= PARTS ? '打開大廳的機關門' : `在${h.name}找齊${h.part}`, gears(st), PARTS);
    case 'boss': return make(`打倒${h.name}最深處的首領`, 0, 1);
    default: return make(`回避難所找${d.host}`, 1, 1, true);
  }
}
export function startQuest(s: SaveData): string | null {
  if (!festOf(s)) return '活動已經結束';
  if (s.fest!.q) return '已經接下任務了';
  s.fest!.q = { i: 0, n: 0 };
  return null;
}
export function questKill(s: SaveData, t: EnemyType) { const q = s.fest?.on ? s.fest.q : undefined; if (q && STEPS[q.i] === 'kill' && !isAnimal(t) && !isHuman(t)) q.n++; }
/** 檢查不需要回報的步驟；有進展時回傳下一步的說明 */
export function questTick(s: SaveData): string | null {
  const q = s.fest?.on ? s.fest.q : undefined, from = q?.i, st = s.zones.festhall;
  if (!q) return null;
  for (;;) {
    const k = STEPS[q.i];
    if ((k === 'kill' && q.n >= KILLS) || (k === 'go' && s.player.zone === 'festhall') || (k === 'door' && st && opened(st, 'gears')) || (k === 'boss' && st?.killed.includes('hallboss2'))) { q.i++; q.n = 0; } else break;
  }
  return q.i === from ? null : questNow(s)!.text;
}
export const PRIZE: Lot[] = [['token', 60], ['skill_book', 1], ['blueprint', 2], ['medkit', 2]];
export const PRIZE_COIN = 60;
/** 向使者交物資或領獎；成功時回傳拿到的東西 */
export function questHand(s: SaveData): Lot[] | string {
  const q = s.fest?.q, d = festOf(s), now = questNow(s);
  if (!q || !d || !now?.hand) return '現在沒有要交付的東西';
  const undo = snapshot(s), last = STEPS[q.i] === 'back', cost = Object.fromEntries(hallOf(s).quest.bring), got: Lot[] = last ? [[d.coin, PRIZE_COIN], ...PRIZE] : [[d.coin, 15]];
  if (!last) { if (!canPay(s, cost)) return '物資還沒準備齊'; pay(s, cost); }
  for (const [id, n] of got) if (giveItem(s, id, n)) { undo(); return '背包已滿'; }
  q.i++; q.n = 0;
  return got;
}
