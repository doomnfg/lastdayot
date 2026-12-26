import { closeTo } from './bond.ts';
import { eventNow, EVENTS } from './happen.ts';
import { hordeTonight, tickPet } from './events.ts';
import { hotFish } from './fisher.ts';
import { item } from './items.ts';
import { hourOf, maxHp } from './rules.ts';
import type { SaveData } from './save.ts';
import { canPay, pay } from './stock.ts';
import { buysOf, priceOf, villageDay } from './village.ts';
import { forecast, WEATHERS } from './weather.ts';
import { ZONES } from './zones.ts';

/** 河谷旅店：在村莊過夜，睡到清晨 6 點 */
export const INN_PRICE = 6;
export const innPrice = (s: SaveData) => priceOf(s, INN_PRICE * (closeTo(s, 'inn') ? 0.5 : 1), 'inn');
export const tooEarly = (s: SaveData) => { const h = hourOf(s.time); return h > 6 && h < 18; };
/** 睡到清晨 6 點；避難所的床與旅店共用時間、食物與寵物的計算 */
export function sleepOver(s: SaveData, heal: number, warm: number) {
  const min = (30 - hourOf(s.time)) % 24 * 60, p = s.player;
  s.time += min; tickPet(s, min);
  p.food = Math.max(5, p.food - min * 0.018); p.water = Math.max(5, p.water - min * 0.022);
  p.hp = Math.min(maxHp(s), p.hp + heal); p.warm = warm;
}
/** 現在不能投宿的原因 */
export const innLock = (s: SaveData) => (tooEarly(s) ? '18:00 之後才能投宿' : canPay(s, { token: innPrice(s) }) ? null : '金幣不足');
/** 屍潮只會在避難所發生，住旅店時會順延到下次在家過夜 */
export const innSkips = (s: SaveData) => hordeTonight(s);
export function stayInn(s: SaveData): string | null {
  const err = innLock(s);
  if (err) return err;
  pay(s, { token: innPrice(s) });
  sleepOver(s, Infinity, 100);
  return null;
}
/** 旅店老闆今天聽來的消息，全部依實際狀態產生 */
export function rumor(s: SaveData): string {
  const day = villageDay(s), hot = item(hotFish(day)), next = forecast(s.time)[0], ev = eventNow(s), buy = buysOf(day).reduce((a, b) => (b[2] / b[1] > a[2] / a[1] ? b : a));
  const list = [
    `漁販今天缺${hot.name}，收購價特別高。`,
    `雜貨店今天收${item(buy[0]).name}，${buy[1]} 個換 ${buy[2]} 枚金幣。`,
    '跑船的說，燈籠魚入夜後才肯靠近漁港，晚上去比較釣得到。',
    '貨輪上的大傢伙會潛到船底，再從人的腳下冒出來。看到影子就快跑。',
    ...(next ? [`老人家的膝蓋說，等一下天氣會變成${WEATHERS[next.w].name}。`] : []),
    ...(ev ? [`聽說${ZONES[ev.z].name.replace(' 1F', '')}那邊出事了：${EVENTS[ev.k].name}。`] : []),
  ];
  return list[day % list.length];
}
