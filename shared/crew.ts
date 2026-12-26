import { buildHp, damaged, fixCost, hourOf } from './rules.ts';
import { recipeById } from './recipes.ts';
import type { Cost } from './recipes.ts';
import type { Building, SaveData, ZoneState } from './save.ts';
import { pay, payStores, putStores, stores } from './stock.ts';
import { count } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { irand, rng } from './worldgen.ts';
import type { ZoneId } from './zones.ts';
import { finishTrip } from './trips.ts';
import type { Slot, Stack } from './inventory.ts';
import type { PerkId } from './crewlv.ts';
import type { Talk } from './chat.ts';
import { moodCount, moodHour } from './mood.ts';
import { beastOf, BREW, BREW_KEEP, FORAGE, isBeast, kinOf } from './beast.ts';

export const JOBS = {
  guard: { name: '守衛', icon: '🏹', desc: '在避難所巡邏並迎擊喪屍，可以配發武器與防具' },
  gather: { name: '採集', icon: '🪓', desc: '白天採集原木、石塊、纖維與莓果' },
  cook: { name: '烹飪', icon: '🍳', desc: '白天用營火或廚房烤肉、烤魚、煮沸髒水' },
  mend: { name: '修繕', icon: '🔨', desc: '日夜用箱子裡的材料修補受損的建築，屍潮中也會補牆' },
  rest: { name: '休息', icon: '💤', desc: '不工作，食量減半' },
} as const;
export type Job = keyof typeof JOBS;
/** who：姓名編號；last：上次結算的遊戲時間 */
export interface Worker { /** 配發的裝備，格子與玩家的裝備欄相同，見 crewgear.ts */ gear?: Slot[]; id: number; who: number; job: Job; food: number; last: number; /** 專長：做這份工作時效果加倍（守衛為傷害 +50%） */ sp?: Exclude<Job, 'rest' | 'mend'>; /** 打倒敵人的經驗與選過的專長，見 crewlv.ts */ xp?: number; perk?: PerkId[]; /** 跟著你出門 */ out?: true; /** 心情、住了幾小時、聽完幾段故事、開始時的擊倒數與上次請客的日子，見 mood.ts */ mood?: number; hours?: number; tale?: number; seek?: number; treat?: number; /** 派遣中：地點、回來的時間與決定結果的種子 */ trip?: { i: number; to: number; seed: number }; /** 受傷休養到何時 */ hurt?: number; /** 帶回來還沒收下的物資 */ bring?: Stack[]; /** 異界獸人仍受契約約束，見 beast.ts */ pact?: true; /** 最近說過的話，見 chat.ts */ talk?: Talk; /** 全員改守衛之前的工作 */ was?: Job }
/** 一般倖存者的人數上限；異界獸人另計，見 beast.ts */
export const CREW_MAX = 4;
export const humans = (s: Pick<SaveData, 'crew'>) => s.crew.filter((w) => !isBeast(w)).length;
export const crewName = (who: number) => beastOf(who)?.name ?? CREW_NAMES[who];
export const CREW_NAMES = ['阿哲', '小雨', '老周', '美玲', '建宏', '怡君', '阿土', '淑芬', '志明', '雅婷', '大頭', '小安'];
export const RECRUIT_COST: Cost = { bandage: 2, water: 1 };
const DONE = 'npc:crew', ZONES_WITH: ZoneId[] = ['forest', 'quarry', 'gas', 'hospital', 'subway', 'mall', 'prison'];
export const GUARD_DMG = 14, GUARD_RANGE = 10;

/** 這個區域是否有受困的倖存者；回傳姓名編號 */
export function stranded(s: SaveData, z: ZoneId, st: ZoneState): number | null {
  if (!ZONES_WITH.includes(z) || humans(s) >= CREW_MAX || st.gone.includes(DONE)) return null;
  const R = rng(st.seed + 977);
  if (R() > 0.45) return null;
  const free = CREW_NAMES.map((_, i) => i).filter((i) => !s.crew.some((w) => w.who === i));
  return free[Math.floor(R() * free.length)];
}
export function recruit(s: SaveData, who: number, st: ZoneState): string | null {
  if (humans(s) >= CREW_MAX) return `避難所最多住 ${CREW_MAX} 位倖存者`;
  if (s.builds.filter((b) => b.t === 'bed').length < humans(s) + 2) return '避難所的床不夠：你與每位倖存者各需要一張';
  if (!pay(s, RECRUIT_COST)) return '需要繃帶 ×2 與乾淨的水 ×1';
  st.gone.push(DONE);
  s.crew.push({ id: s.nextId++, who, job: 'gather', food: 70, last: s.time });
  return null;
}
/** 倖存者會自己拿的食物，由上而下優先 */
export const CREW_FOOD: ItemId[] = ['cooked_meat', 'cooked_fish', 'jerky', 'canned', 'bread', 'onigiri', 'corn', 'tomato', 'cabbage', 'carrot', 'strawberry', 'banana', 'mango', 'apple', 'peach', 'orange', 'pear', 'coconut', 'cherry', 'berries'];
const COOK = ['campfire:cooked_meat', 'campfire:cooked_fish', 'campfire:water'].map((id) => recipeById.get(id)!);
const GATHER: [ItemId, number, number, number][] = [['wood', 45, 1, 3], ['stone', 25, 1, 2], ['fiber', 20, 1, 3], ['berries', 10, 1, 2]];
/** 離家時每小時修補的數量；在家時修一處的秒數 */
export const MEND = { hour: 3, sec: 3.5 };
/** 用箱子裡的材料修好損壞最嚴重、材料也夠的一處 */
export function mendWorst(s: SaveData, b?: Building): Building | null {
  const t = (b ? [b] : damaged(s)).find((x) => payStores(s, fixCost(x)));
  if (t) t.hp = buildHp(t);
  return t ?? null;
}
export const hasFire = (s: SaveData) => s.builds.some((b) => b.t === 'campfire' || b.t === 'kitchen');

function cookHour(s: SaveData, w: Worker, roll: () => number) {
  for (let k = moodCount(w.sp === 'cook' ? 4 : 2, w, roll); k > 0; k--) {
    const c = COOK.find((x) => payStores(s, x.cost));
    if (!c || putStores(s, c.out, c.n)) break;
  }
}
const inStores = (s: SaveData, id: string) => stores(s).reduce((a, x) => a + count(x.slots, id), 0);
/** 緋月做藥：材料會留一些給玩家，夠用就停手 */
export function brew(s: SaveData): ItemId | null {
  for (const [out, cost, enough] of BREW) if (inStores(s, out) < enough && Object.entries(cost).every(([id, n]) => inStores(s, id) >= n + (id === 'cloth' ? BREW_KEEP : 0)) && payStores(s, cost as Cost)) { putStores(s, out, 1); return out; }
  return null;
}
/** 一次最多帶幾位出門 */
export const OUT_MAX = 2;
/** 帶出門或取消；已滿時說明原因，不會自動換人 */
export function toggleOut(s: Pick<SaveData, 'crew'>, w: Worker): string | null {
  if (w.out) { delete w.out; return null; }
  if (s.crew.filter((x) => x.out).length >= OUT_MAX) return `一次最多帶 ${OUT_MAX} 位出門，要先取消一位`;
  w.out = true; return null;
}
/** 每小時結算一次，離家期間會補算；有變動時回傳 true */
export function runCrew(s: SaveData, roll = Math.random): boolean {
  let moved = false;
  for (const w of s.crew) {
    if (w.trip) { if (s.time < w.trip.to) continue; finishTrip(s, w); moved = true; }
    if (w.hurt !== undefined && w.hurt <= s.time) { delete w.hurt; moved = true; }
    while (w.last + 60 <= s.time) {
      w.last += 60; moved = true;
      const job = (w.hurt ?? 0) > w.last || (w.out && s.player.zone !== 'home') ? 'rest' : w.job;
      w.food = Math.max(0, w.food - (job === 'rest' ? 1 : 2));
      while (w.food < 60) {
        const f = CREW_FOOD.find((id) => stores(s).some((x) => count(x.slots, id)));
        if (!f) break;
        payStores(s, { [f]: 1 });
        w.food = Math.min(100, w.food + item(f).use!.food!);
      }
      moodHour(s, w, CREW_FOOD);
      const h = hourOf(w.last);
      // 在家時由現場的倖存者一處一處修，見 client/src/crew.ts
      if (job === 'mend' && w.food > 0 && s.player.zone !== 'home') for (let k = moodCount(MEND.hour, w, roll); k > 0; k--) if (!mendWorst(s)) break;
      if (job === 'mend' || w.food <= 0 || h < 7 || h >= 19) continue;
      if (job === 'gather') {
        let r = roll() * 100;
        const list = FORAGE[kinOf(w)!] ?? GATHER, g = list.find((x) => (r -= x[1]) < 0) ?? list[0];
        putStores(s, g[0], moodCount(irand(roll, g[2], g[3]) * (w.sp === 'gather' ? 2 : 1), w, roll));
      } else if (job === 'cook' && kinOf(w) === 'fox') { brew(s); if (hasFire(s)) cookHour(s, w, roll);
      } else if (job === 'cook' && hasFire(s)) {
        cookHour(s, w, roll);
      }
    }
  }
  return moved;
}
