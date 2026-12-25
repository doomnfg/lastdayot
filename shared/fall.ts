import type { SaveData } from './save.ts';
import { item, LEFT } from './items.ts';
import { cureSlot, WOUNDS, woundsOf } from './wounds.ts';
import { guardAll, healSlot, isNight, maxHp } from './rules.ts';
import { warmOf } from './weather.ts';
import { isBoss, ZONES } from './zones.ts';
import type { EnemyType } from './zones.ts';
import { adviseLv, hasTier, NORMAL, rootOf, tierOf } from './tier.ts';

/** 死亡回顧：最後受到的傷害、原因與改善建議 */
export interface Hit { who: string; dmg: number; /** 發生時的真實秒數 */ at: number; foe?: EnemyType; far?: boolean }
export interface Fall { cause: string; hits: { who: string; dmg: number; ago: number }[]; /** 最後十秒總傷害 */ burst: number; tips: string[] }
export const KEEP = 12, SHOW = 6;
export function reviewFall(s: SaveData, hits: Hit[], now: number): Fall {
  const p = s.player, last = hits.at(-1), recent = hits.filter((h) => now - h.at < 10), burst = recent.reduce((a, h) => a + h.dmg, 0), tips: string[] = [], z = ZONES[p.zone];
  const slow = p.food <= 0 && p.water <= 0 ? '飢餓與脫水' : p.food <= 0 ? '飢餓' : p.water <= 0 ? '脫水' : warmOf(s) <= 0 ? '失溫' : '';
  const cause = last && now - last.at < 4 ? last.who : slow || last?.who || '傷勢過重';
  if (slow) tips.push(slow === '失溫' ? '體溫歸零會一直扣血。穿保暖衣物、帶火把，冷了就找火源。' : `${slow}會一直扣血。出門前先吃飽喝足，並多帶兩份食物和水。`);
  const heal = healSlot(s); if (heal >= 0) tips.push(`背包裡還有${item(s.inv[heal]!.id).name}沒用到，生命剩一半時就先補血。`);
  const w = woundsOf(s).find((k) => cureSlot(s, k) >= 0); if (w) tips.push(`倒下時正在${WOUNDS[w].name}，背包裡其實有藥可以治療。`);
  const max = Math.max(0, ...recent.map((h) => h.dmg));
  if (max >= maxHp(s) * 0.4) tips.push('有一擊就扣掉四成以上的生命。看到對方蓄力或地上出現紅圈時，往旁邊翻滾。');
  if (new Set(recent.map((h) => h.who)).size >= 3 || recent.length >= 6) tips.push('同時被很多敵人圍攻。退到門口或窄路，一次只面對一兩隻。');
  if (recent.some((h) => h.far)) tips.push('有敵人從遠處攻擊。先躲到牆或岩石後面，再繞過去打。');
  if (hasTier(rootOf(p.zone)) && tierOf(s, p.zone) > NORMAL) tips.push('這裡目前是較高的難度，可以等重生後改選普通或簡單。');
  if (p.zone !== 'home' && p.zone !== 'maze' && p.level < adviseLv(p.zone)) tips.push(`${z.name}建議等級 ${adviseLv(p.zone)} 以上，現在是 ${p.level} 級。`);
  if (guardAll(s) < 0.15 * z.danger) tips.push(`目前防護只有 ${Math.round(guardAll(s) * 100)}%。換上更好的防具，或請鐵匠強化。`);
  if (!s.equip[LEFT]) tips.push('左手是空的，可以帶盾牌擋下部分攻擊。');
  if (last?.foe && isBoss(last.foe)) tips.push('打首領前先吃一份料理，效果會持續好幾個小時。');
  if (isNight(s.time) && !z.dark) tips.push('夜晚敵人的傷害多 20%，白天來會輕鬆一點。');
  return { cause, burst, hits: hits.slice(-SHOW).reverse().map((h) => ({ who: h.who, dmg: h.dmg, ago: Math.max(0, now - h.at) })), tips: tips.slice(0, 3) };
}
