import { bondBonus } from './bond.ts';
import type { PlotId } from './plot.ts';
import type { SaveData } from './save.ts';

/** 旅店的夢：住宿時有機率做夢，醒來後得到一天的增益 */
export interface Dream { name: string; icon: string; text: string; stat: string; v: number; effect: string; /** 只有這條主線會夢到 */ plot?: PlotId }
export const DREAM_CHANCE = 0.6, DREAM_TIME = 1440;
export const DREAMS: Dream[] = [
  { name: '會飛的早晨', icon: '🕊️', text: '你張開手，風就把你帶走了。底下的城市還亮著燈，沒有人在逃跑。', stat: 'swift', v: 0.08, effect: '移動速度 +8%' },
  { name: '祖父的靶場', icon: '🎯', text: '他站在你身後，把你的手肘抬高半寸。「別急，等它自己走進準星。」', stat: 'ranged', v: 0.12, effect: '弓與槍械傷害 +12%' },
  { name: '沒打完的那一架', icon: '🥊', text: '校門口，放學的鐘聲。這一次你沒有退後。', stat: 'melee', v: 0.12, effect: '近戰傷害 +12%' },
  { name: '外婆的廚房', icon: '🍚', text: '電鍋跳起來的聲音，桌上有五雙筷子。你吃到再也吃不下。', stat: 'stomach', v: 0.2, effect: '食物與水分消耗 −20%' },
  { name: '圖書館的雨天', icon: '📖', text: '你在書架間醒來，每一本書都記得上次讀到哪一頁。', stat: 'xp', v: 0.2, effect: '獲得的經驗 +20%' },
  { name: '失物招領處', icon: '🔑', text: '櫃檯後的人把你弄丟過的東西一樣一樣擺出來，還多給了一把鑰匙。', stat: 'scavenge', v: 0.2, effect: '開新箱子時多 20% 機率多一份物資' },
  { name: '果園', icon: '🍎', text: '樹枝低得碰得到肩膀，不管怎麼摘，籃子都還有空位。', stat: 'harvest', v: 0.2, effect: '採集時多 20% 機率獲得雙倍資源' },
  { name: '溫泉', icon: '♨️', text: '霧氣裡有人在輕聲哼歌。你身上的傷口一個一個不見了。', stat: 'regen', v: 1, effect: '自然恢復速度加倍' },
  { name: '名單', icon: '🧪', text: '實驗室的燈一盞一盞熄滅，牆上的名單只剩最後一行是空白的。你拿起筆，卻想不起自己的名字。', stat: 'regen', v: 1, effect: '自然恢復速度加倍', plot: 'cure' },
  { name: '雜訊', icon: '📻', text: '收音機裡全是雜訊。你聽了一整夜，天快亮時才發現，那是很多人同時在說「我在這裡」。', stat: 'xp', v: 0.25, effect: '獲得的經驗 +25%', plot: 'signal' },
  { name: '兩個孩子', icon: '🐦', text: '兩個孩子坐在屋頂上分一顆蘋果，大的那個把比較大的一半遞出去。你醒來時，手還伸著。', stat: 'melee', v: 0.15, effect: '近戰傷害 +15%', plot: 'raven' },
  { name: '點名', icon: '🤖', text: '一個溫柔的聲音在點名。唸到你的時候，它停了很久，然後說：「不，這個還醒著。」', stat: 'ranged', v: 0.15, effect: '弓與槍械傷害 +15%', plot: 'eden' },
  { name: '門後', icon: '🔮', text: '夜空有一道縫，縫裡有人往這邊看。他看起來跟你一樣想家。', stat: 'scavenge', v: 0.25, effect: '開新箱子時多 25% 機率多一份物資', plot: 'rift' },
];
/** 目前的夢；過了一天就忘了 */
export const dreamOf = (s: SaveData): Dream | null => (s.dream && s.time < s.dream.until ? DREAMS[s.dream.id] ?? null : null);
export const dreamBonus = (s: SaveData, stat: string) => { const d = dreamOf(s); return d?.stat === stat ? d.v : 0; };
/** 夢的加成持續幾分鐘 */
export const dreamMin = (s: SaveData) => Math.round(DREAM_TIME * (1 + bondBonus(s, 'dream')));
/** 入睡後決定有沒有做夢，不會連續夢到同一個；回傳夢境 */
export function sleepDream(s: SaveData, roll = Math.random): Dream | null {
  if (roll() >= DREAM_CHANCE) return null;
  const last = s.dream?.id, ids = DREAMS.map((_, i) => i).filter((i) => i !== last && (!DREAMS[i].plot || DREAMS[i].plot === s.plot?.id));
  const id = ids[Math.floor(roll() * ids.length)];
  s.dream = { id, until: Math.round(s.time) + dreamMin(s) };
  return DREAMS[id];
}
export const validDream = (d: unknown) => { const x = d as { id?: unknown; until?: unknown } | null; return typeof x === 'object' && !!x && Number.isInteger(x.id) && !!DREAMS[x.id as number] && Number.isFinite(x.until) && (x.until as number) >= 0 && (x.until as number) < 1e9; };
