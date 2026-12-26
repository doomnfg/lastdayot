import { keepAdv } from './adventure.ts';
import { PLAN_IDS, planKnown } from './learn.ts';
import { addItem, newStack } from './inventory.ts';
import type { Stack } from './inventory.ts';
import { carryGene, geneBonus } from './gene.ts';
import { newSave } from './save.ts';
import type { SaveData } from './save.ts';
import { keepHamlet } from './hamlet.ts';
import { trailBonus } from './trail.ts';
import { keepCharm } from './charms.ts';
import { keepAcad } from './tomes.ts';

/** 輪迴：達成結局後重新開始，世界變難、獎勵變好 */
export const LOOP_MAX = 10;
export const loopOf = (s: SaveData) => s.loop ?? 0;
/** 每次輪迴的敵人與獎勵變化 */
export const LOOP = { hp: 0.35, dmg: 0.2, xp: 0.25, rare: 0.3, token: 0.2 };
/** 每次輪迴的永久加成 */
const GIFT: Record<string, number> = { melee: 0.06, ranged: 0.06, vitality: 12, harvest: 0.06, scavenge: 0.1 };
export const loopBonus = (s: SaveData, stat: string) => (GIFT[stat] ?? 0) * loopOf(s);
/** 這次輪迴達成過任一結局才能再開始 */
export function loopLock(s: SaveData): string | null {
  return loopOf(s) >= LOOP_MAX ? `已達最高輪迴 ${LOOP_MAX}` : Object.keys(s.after ?? {}).length ? null : '達成任一主線結局後才能輪迴';
}
export const KEPT = '已領悟的獨特技能、目前與備用天賦、基因優化的加成、已學會的武器與防具設計圖、已解鎖的神秘職業、前輩教的變招、指點次數與傳承外觀、長局模式的最佳成績與紀念外觀、圖鑑與成就、首領護身符的保底次數、寵物身上穿的裝備（放進新的背包）、達成過的結局、角色外觀、難度、防衛戰與迷宮的最佳紀錄、迷宮小村的設施與店主';
export const LOST = '基因優化液的已用瓶數（可以重新喝）、等級、技能、目前的職業、背包、避難所、寵物、村莊聲望、NPC 好感、天賦庫與結局的影響';
/** 產生下一輪的新存檔；不改動原本的 */
export function nextLoop(s: SaveData): SaveData {
  const d = newSave(), n = loopOf(s) + 1, old = structuredClone(s);
  const { has, alt, miss, total } = old.talent;
  d.loop = n; d.talent = { has, alt, miss, total };
  if (!has) delete d.talent.has;
  if (!alt) delete d.talent.alt;
  Object.assign(d, { codex: old.codex, ends: old.ends, after: {}, goal: old.goal, stats: old.stats });
  if (old.look) d.look = old.look;
  if (old.modes) d.modes = old.modes;
  if (old.elder) d.elder = Object.fromEntries(Object.entries(old.elder).filter(([, l]) => l).map(([w, l]) => [w, { n: l!.n, ...(l!.on ? { on: 1, ...(l!.prog ? { prog: l!.prog } : {}) } : {}), ...(l!.won ? { won: 1 } : {}) }]));
  if (old.mentor) { const { n, owe } = old.mentor; d.mentor = { ...(n ? { n } : {}), ...(owe ? { owe } : {}) }; }
  carryGene(old, d);
  if (old.uniq?.got.length) d.uniq = { got: old.uniq.got };
  if (old.weak) d.weak = old.weak;
  const charm = keepCharm(old.charm); if (charm) d.charm = charm;
  const acad = keepAcad(old.acad); if (acad) d.acad = acad;
  if (old.trail) d.trail = old.trail;
  if (old.codes) d.codes = old.codes;
  if (old.diff) d.diff = old.diff;
  if (old.got) d.got = old.got; else delete d.got;
  if (old.sign) d.sign = old.sign;
  if (old.kit) d.kit = old.kit;
  if (old.presets) d.presets = old.presets;
  if (old.weekly) d.weekly = old.weekly;
  if (old.raid) d.raid = old.raid;
  if (old.fest) d.fest = old.fest;
  if (old.shades) d.shades = old.shades;
  if (old.squad) d.squad = old.squad;
  if (old.realm) d.realm = { next: d.time + 180, jobs: old.realm.jobs, clear: old.realm.clear };
  const plans = PLAN_IDS.filter((id) => planKnown(old, id));
  if (plans.length) d.learned = plans;
  d.td.best = old.td.best; d.maze.best = old.maze.best; if (old.maze.town) d.maze.town = keepHamlet(old.maze.town); d.quests.total = old.quests.total; if (old.adv) d.adv = keepAdv(old.adv); d.trade.total = old.trade.total;
  // 起步物資隨輪迴次數增加
  addItem(d.inv, 'token', 40 * n); addItem(d.inv, 'skill_book', Math.min(5, n)); addItem(d.inv, 'medkit', 2);
  // 寵物留在上一輪，身上穿的裝備帶到新的背包；放不下的裝在家門口的包裹裡
  const over: Stack[] = [];
  for (const p of [old.pet, ...(old.kennel ?? [])]) for (const id of [p?.gear, p?.collar]) if (id && addItem(d.inv, id, 1)) over.push(newStack(id));
  if (over.length) d.bags.push({ id: d.nextId++, zone: 'home', x: d.player.x + 1.5, z: d.player.z, items: over, corpse: false });
  d.player.hp += loopBonus(d, 'vitality') + geneBonus(d, 'vitality') + trailBonus(d, 'vitality');
  return d;
}
