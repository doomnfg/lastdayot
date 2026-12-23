import { hordeTonight, tickPet } from './events.ts';
import { hourOf, maxHp } from './rules.ts';
import type { SaveData } from './save.ts';
import { canPay, pay } from './stock.ts';
import { priceOf } from './village.ts';

/** 河谷旅店：在村莊過夜，睡到清晨 6 點 */
export const INN_PRICE = 6;
export const innPrice = (s: SaveData) => priceOf(s, INN_PRICE);
export const tooEarly = (s: SaveData) => { const h = hourOf(s.time); return h > 6 && h < 18; };
/** 睡到清晨 6 點；避難所的床與旅店共用時間、食物與寵物的計算 */
export function sleepOver(s: SaveData, heal: number, warm: number) {
  const min = (30 - hourOf(s.time)) % 24 * 60, p = s.player;
  s.time += min; tickPet(s, min);
  p.food = Math.max(5, p.food - min * 0.018); p.water = Math.max(5, p.water - min * 0.022);
  p.hp = Math.min(maxHp(s), p.hp + heal); p.warm = warm;
}
/** 現在不能投宿的原因 */
export const innLock = (s: SaveData) => (tooEarly(s) ? '18:00 之後才能投宿' : canPay(s, { token: innPrice(s) }) ? null : '代幣不足');
/** 屍潮只會在避難所發生，住旅店時會順延到下次在家過夜 */
export const innSkips = (s: SaveData) => hordeTonight(s);
export function stayInn(s: SaveData): string | null {
  const err = innLock(s);
  if (err) return err;
  pay(s, { token: innPrice(s) });
  sleepOver(s, Infinity, 100);
  return null;
}
