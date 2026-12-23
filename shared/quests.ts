import { foeName } from './world.ts';
import { giveItem } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { dayOf } from './rules.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot, stock } from './stock.ts';
import { irand, rng } from './worldgen.ts';
import { ZONE_IDS, ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

export type Quest = { n: number; diff: number; reward: { xp: number; token: number; id: ItemId; n: number } } & (
  | { k: 'collect'; id: ItemId } | { k: 'kill'; t: EnemyType } | { k: 'mail'; z: ZoneId } | { k: 'search' });
/** 內容由 day、lv、i 決定，存檔只記進度；on：已接下 */
export interface QuestState { day: number; lv: number; i: number; prog: number; on: boolean; done: boolean }
export interface Quests { day: number; total: number; list: QuestState[] }
export const QUESTS_PER_DAY = 3;
/** 含先前完成但尚未領獎的任務 */
export const QUESTS_MAX = 6;

// [目標, 最少, 最多, 最低等級, 難度 1–5]
const COLLECT: [ItemId, number, number, number, number][] = [
  ['wood', 20, 30, 1, 1], ['stone', 20, 30, 1, 1], ['fiber', 15, 25, 1, 1], ['berries', 10, 15, 1, 1], ['cloth', 6, 10, 1, 2],
  ['hide', 4, 6, 2, 2], ['cooked_meat', 5, 8, 2, 2], ['bandage', 4, 6, 2, 2], ['plank', 12, 18, 3, 2], ['scrap', 12, 18, 3, 2],
  ['iron_bar', 8, 12, 4, 3], ['leather', 5, 7, 5, 3], ['jerky', 5, 8, 5, 3], ['alcohol', 3, 5, 5, 3], ['parts', 4, 6, 7, 4], ['mushroom', 8, 12, 8, 4],
];
const KILL: [EnemyType, number, number, number, number][] = [
  ['walker', 5, 8, 1, 1], ['deer', 2, 3, 1, 1], ['boar', 2, 2, 2, 2], ['runner', 3, 5, 3, 2], ['bloater', 2, 2, 4, 3],
  ['nurse', 4, 6, 5, 3], ['brute', 1, 1, 7, 4], ['crawler', 6, 8, 8, 4], ['boss', 1, 1, 10, 5],
];
const MAIL: [ZoneId, number, number][] = [['forest', 1, 1], ['quarry', 2, 2], ['hospital', 4, 3], ['gas', 5, 3]];
const PRIZES: [ItemId, number][][] = [
  [['canned', 2], ['water', 2], ['bandage', 2]],
  [['tape', 3], ['nails', 15], ['medkit', 1], ['seeds', 5]],
  [['iron_bar', 4], ['ammo_9mm', 15], ['painkiller', 2], ['gunpowder', 4]],
  [['parts', 4], ['medkit', 2], ['adrenaline', 1], ['ammo_rifle', 8]],
  [['skill_book', 1]],
];

/** 某天的任務；同一天與等級固定，重新載入不會改變 */
export function questsOf(day: number, lv: number): Quest[] {
  const R = rng(day * 3571 + lv * 101 + 7), pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const reward = (diff: number) => { const [id, n] = pick(PRIZES[diff - 1]); return { xp: 20 + diff * 15 + lv * 4, token: 2 + diff * 2, id, n }; };
  const c = pick(COLLECT.filter((x) => x[3] <= lv)), k = pick(KILL.filter((x) => x[3] <= lv)), m = pick(MAIL.filter((x) => x[1] <= lv));
  return [
    { k: 'collect', id: c[0], n: irand(R, c[1], c[2]), diff: c[4], reward: reward(c[4]) },
    { k: 'kill', t: k[0], n: irand(R, k[1], k[2]), diff: k[4], reward: reward(k[4]) },
    R() < 0.65 ? { k: 'mail', z: m[0], n: 1, diff: m[2], reward: reward(m[2]) } : { k: 'search', n: irand(R, 4, 7), diff: 2, reward: reward(2) },
  ];
}
export const questOf = (q: QuestState): Quest => questsOf(q.day, q.lv)[q.i];
export const questName = (q: Quest) => q.k === 'collect' ? `收集${item(q.id).name}` : q.k === 'kill' ? `獵殺${foeName(q.t)}` : q.k === 'mail' ? `送信到${ZONES[q.z].name}` : '搜刮箱子';
export const questHint = (q: Quest) => q.k === 'collect' ? '帶來或放在避難所的箱子裡，領獎時扣除。'
  : q.k === 'kill' ? `出沒地點：${ZONE_IDS.filter((z) => ZONES[z].enemies[q.t]).map((z) => ZONES[z].name).join('、')}。`
    : q.k === 'mail' ? '把信交給當地的倖存者，再回來領獎。' : '打開還沒搜過的箱子、櫃子或車輛。';
export const questProg = (s: SaveData, q: QuestState) => { const d = questOf(q); return Math.min(d.n, d.k === 'collect' ? stock(s, d.id) : q.prog); };
export const questReady = (s: SaveData, q: QuestState) => q.on && !q.done && questProg(s, q) >= questOf(q).n;

/** 每天 06:00 換新任務 */
export const questDay = (t: number) => dayOf(Math.max(0, t - 360));
/** 換上今天的任務；已達成但沒領獎的保留。有更換時回傳 true */
export function refreshQuests(s: SaveData): boolean {
  const day = questDay(s.time), qs = s.quests;
  if (qs.day === day) return false;
  const keep = qs.list.filter((q) => q.on && !q.done && questOf(q).k !== 'collect' && q.prog >= questOf(q).n).slice(-(QUESTS_MAX - QUESTS_PER_DAY));
  qs.day = day;
  qs.list = [...keep, ...Array.from({ length: QUESTS_PER_DAY }, (_, i) => ({ day, lv: s.player.level, i, prog: 0, on: false, done: false }))];
  return true;
}
export function acceptQuest(s: SaveData, k: number): string | null {
  const q = s.quests.list[k];
  if (!q || q.on) return '無法接下這個任務';
  q.on = true;
  return null;
}
export type QuestEvent = { k: 'kill'; t: EnemyType } | { k: 'mail'; z: ZoneId } | { k: 'search' };
/** 推進已接下的任務；回傳有進展的任務 */
export function questEvent(s: SaveData, e: QuestEvent): QuestState[] {
  return s.quests.list.filter((q) => {
    const d = questOf(q);
    const hit = q.on && !q.done && q.prog < d.n && d.k === e.k && (d.k !== 'kill' || d.t === (e as { t: EnemyType }).t) && (d.k !== 'mail' || d.z === (e as { z: ZoneId }).z);
    if (hit) q.prog++;
    return hit;
  });
}
/** 交付並領獎；經驗由呼叫端給予，才能處理升級 */
export function claimQuest(s: SaveData, k: number): Quest | string {
  const q = s.quests.list[k];
  if (!q || !questReady(s, q)) return '任務尚未完成';
  const d = questOf(q), undo = snapshot(s);
  if (d.k === 'collect') pay(s, { [d.id]: d.n });
  if (giveItem(s, 'token', d.reward.token) || giveItem(s, d.reward.id, d.reward.n)) { undo(); return '背包已滿'; }
  q.done = true; s.quests.total++;
  return d;
}
/** 這個區域是否有等著收信的人 */
export const mailHere = (s: SaveData, z: ZoneId) => s.quests.list.find((q) => { const d = questOf(q); return q.on && !q.done && d.k === 'mail' && d.z === z; });
