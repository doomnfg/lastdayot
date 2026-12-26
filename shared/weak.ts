import { ARM_KINDS } from './armsman.ts';
import type { ArmKind } from './armsman.ts';
import { enchantOn } from './enchant.ts';
import type { SaveData } from './save.ts';
import { ENEMIES } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 敵人的弱點：怕某類武器與某種屬性。打中幾次後記進圖鑑，之後會顯示在血條與圖鑑 */
export type Element = 'flame' | 'frost' | 'thunder' | 'holy';
export const WEAK = { arm: 0.25, elem: 0.2, learn: 5 };
export const ELEMENTS: Record<Element, { name: string; icon: string }> = { flame: { name: '火焰', icon: '🔥' }, frost: { name: '寒冰', icon: '❄️' }, thunder: { name: '雷電', icon: '⚡' }, holy: { name: '聖光', icon: '✨' } };
const LIST: Record<ArmKind, string> = {
  thrust: 'runner wolf icefang rat ghoul boar leopard swordling cinder finner jester moonhare roc',
  cleave: 'walker frostling inmate mutant clown jack krampus chimera kraken bloodlord mora wendigo hippo',
  crush: 'skeleton terracotta golem crab mannequin mirror snowbeast frostbit titan warden lich eden ringmaster wyrm wargod boss',
  slash: 'nurse jiangshi crawler stalker pirate talisman raven drowned siren zero butcher',
  fist: 'chrono rabbit',
  bow: 'bloater jelly wraith archer screamer deer sika nian captain pyro cryo listener',
  gun: 'brute breaker soldier raider gunner raidlord cavalry miner foreman conductor overlord fallen',
};
const ELEMS: Record<Element, string> = {
  flame: 'walker runner bloater frostbit icefang snowbeast frostling cryo golem mutant chimera mannequin wendigo crawler rat krampus boss jack',
  frost: 'cinder pyro overlord brute butcher raider gunner raidlord raven inmate warden wyrm nian leopard wolf boar hippo roc deer sika rabbit',
  thunder: 'finner crab jelly kraken pirate captain drowned soldier titan eden zero miner foreman conductor cavalry listener ringmaster breaker mirror chrono archer terracotta wargod',
  holy: 'skeleton ghoul wraith lich jiangshi nurse screamer stalker siren mora fallen swordling talisman bloodlord clown jester moonhare',
};
const find = <K extends string>(o: Record<K, string>, t: string) => (Object.keys(o) as K[]).find((k) => o[k].split(' ').includes(t));
const MAP = Object.fromEntries((Object.keys(ENEMIES) as EnemyType[]).map((t) => [t, { arm: find(LIST, t), elem: find(ELEMS, t) }])) as Record<EnemyType, { arm: ArmKind; elem: Element }>;
export const weakOf = (t: EnemyType) => MAP[t];
/** 武器詞綴、傳說效果與附魔帶有的屬性 */
export function elementOf(me: readonly string[]): Element | null {
  const tag = me.find((x) => x.startsWith('e:'))?.slice(2);
  for (const k of Object.keys(ELEMENTS) as Element[]) if (enchantOn(tag, k)) return k;
  return me.includes('shock') ? 'thunder' : me.includes('burn') || me.includes('inferno') ? 'flame' : me.includes('slow') || me.includes('frost') ? 'frost' : null;
}
export const weakHits = (s: SaveData, t: EnemyType) => s.weak?.[t] ?? 0;
export const weakKnown = (s: SaveData, t: EnemyType) => weakHits(s, t) >= WEAK.learn;
/** 這一擊打中哪些弱點 */
export const weakHit = (t: EnemyType, arm: ArmKind, me: readonly string[]) => { const w = weakOf(t), a = w.arm === arm, e = elementOf(me) === w.elem; return { mul: 1 + (a ? WEAK.arm : 0) + (e ? WEAK.elem : 0), arm: a, elem: e }; };
/** 記下一次弱點命中；剛好摸清楚時回傳 true */
export function learnWeak(s: SaveData, t: EnemyType): boolean {
  const n = weakHits(s, t); if (n >= WEAK.learn) return false;
  (s.weak ??= {})[t] = n + 1; return n + 1 === WEAK.learn;
}
export const weakIcons = (t: EnemyType) => `${ARM_KINDS[weakOf(t).arm].icon}${ELEMENTS[weakOf(t).elem].icon}`;
export const weakText = (t: EnemyType) => `怕${ARM_KINDS[weakOf(t).arm].name}（+${WEAK.arm * 100}%）與${ELEMENTS[weakOf(t).elem].name}（+${WEAK.elem * 100}%）`;
export const validWeak = (x: unknown) => x === undefined || (typeof x === 'object' && x !== null && Object.entries(x).every(([t, n]) => Object.hasOwn(ENEMIES, t) && Number.isInteger(n) && n >= 1 && n <= WEAK.learn));
