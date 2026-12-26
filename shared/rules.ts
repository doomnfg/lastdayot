import { below, cellarLock } from './cellar.ts';
import type { ZoneId } from './zones.ts';
import { clearPut, payRest } from './put.ts';
import { titleBonus } from './title.ts';
import { curable, cure, noRegen, tickWounds } from './wounds.ts';
import { ruleOf } from './weekly.ts';
import { mutateOf, MUT_IDS, MUTS } from './mutate.ts';
import type { MutCount } from './mutate.ts';
import { eatMeal, mealWorth, sideWorth } from './meal.ts';
import { addItem, bagMul, capacity, giveItem, count, newStack, offhand, payCost, quickMove, roomFor, swapBag, wear } from './inventory.ts';
import type { Cost } from './recipes.ts';
import type { Slot } from './inventory.ts';
import { endHorde } from './events.ts';
import type { ItemId } from './items.ts';
import { BELT, CLOAK, EQUIP_ORDER, HANDS, item, LEFT, LEGS } from './items.ts';
import { BUILDS, recipeById } from './recipes.ts';
import type { BuildType, Recipe } from './recipes.ts';
import type { Building, SaveData } from './save.ts';
import { armorVal, blockVal, canUpgrade } from './forge.ts';
import { setBonus } from './sets.ts';
import { enchantSum, gemSum } from './gem.ts';
import { hasUlt, UV } from './perks.ts';
import { endRun } from './boon.ts';
import { difficultyOf } from './difficulty.ts';
import { finishAt, HOT_FOOD, paceOf, seasonOf, warmOf, workDone } from './weather.ts';
import { fallRealm } from './realm.ts';
import { planHint, planKnown } from './learn.ts';
import { reap, RICH, WET } from './farm.ts';
import { bonus, extra } from './skills.ts';
import { benches, canPay, isNook, pay, putStores, snapshot, sources, stock } from './stock.ts';
import { carryBag, wornBag } from './bagup.ts';
import { modRival, MODS } from './mods.ts';
import { STAMINA } from './fight.ts';
import type { ModId } from './mods.ts';
import type { Pace } from './weather.ts';
export { storageMul } from './stock.ts';

export const DAY = 1440;
/** 每真實秒經過的遊戲分鐘：一天約 12 分鐘 */
export const MINUTES_PER_SEC = 2;
export const CELL = 2;
export const BUILD_LIMIT = 11;
const FOOD_PER_MIN = 100 / 3000, WATER_PER_MIN = 100 / 2200;

export const hourOf = (t: number) => (t % DAY) / 60;
export const dayOf = (t: number) => Math.floor(t / DAY) + 1;
export const isNight = (t: number) => { const h = hourOf(t); return h >= 20 || h < 5.5; };
export const clock = (t: number) => {
  const m = Math.floor(t % DAY);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** 體力上限 */
export const maxStamina = (s: SaveData) => STAMINA + bonus(s, 'vigor') + (s.equip[BELT] ? item(s.equip[BELT].id).vigor ?? 0 : 0);
/** 披風縮短潛行時被發現的距離 */
export const veilOf = (equip: Slot[]) => (equip[CLOAK] ? item(equip[CLOAK].id).veil ?? 0 : 0);
/** 食物與水分上限 */
export const maxFood = (s: SaveData) => 100 + bonus(s, 'appetite');
export const maxHp = (s: SaveData) => 100 + (s.player.level - 1) * 3 + bonus(s, 'vitality') + gemSum(s.equip, 'hp') + enchantSum(s.equip, 'vigor');
export const xpNeed = (level: number) => Math.round(45 * level ** 1.45);
/** 裝備、套裝、天賦與祝福合計的減傷比例；最多 80%，避免後期幾乎不受傷 */
export const GUARD_CAP = 0.8;
export const guardAll = (s: SaveData) => Math.min(GUARD_CAP, 1 - (1 - guardOf(s.equip)) * (1 - setBonus(s.equip).guard) * (1 - extra(s, 'guard')) * (1 - Math.min(0.5, gemSum(s.equip, 'guard'))) * (1 - enchantSum(s.equip, 'ward')));
/** 增加經驗，回傳升了幾級 */
export function gainXp(s: SaveData, n: number): number {
  const p = s.player;
  p.xp += Math.round(n * (1 + extra(s, 'xp')) * difficultyOf(s).xp);
  let up = 0;
  while (p.xp >= xpNeed(p.level)) { p.xp -= xpNeed(p.level); p.level++; up++; }
  if (up) p.hp = Math.min(maxHp(s), p.hp + 25 * up);
  return up;
}

const clamp = (v: number, hi = 100) => Math.max(0, Math.min(hi, v));
/** 推進生存數值（遊戲分鐘） */
export function tickNeeds(s: SaveData, min: number) {
  const p = s.player;
  const eat = min * (1 - bonus(s, 'stomach')) * (1 - setBonus(s.equip).needs) * difficultyOf(s).needs;
  const top = maxFood(s);
  p.food = clamp(p.food - eat * FOOD_PER_MIN, top);
  p.water = clamp(p.water - eat * WATER_PER_MIN * seasonOf(s.time).thirst, top);
  const hungry = (p.food <= 0 ? 1 : 0) + (p.water <= 0 ? 1 : 0);
  if (hungry) p.hp = clamp(p.hp - hungry * min * 0.35, maxHp(s));
  else if (p.food > 40 && p.water > 40 && !noRegen(s)) p.hp = clamp(p.hp + min * 0.12 * (1 + setBonus(s.equip).regen + extra(s, 'regen') + bonus(s, 'mend') + gemSum(s.equip, 'regen')), maxHp(s));
  tickWounds(s, min);
}

/** 使用後實際恢復的生命；醫療品受套裝加成 */
export const healOf = (s: SaveData, id: string) => ruleOf(s)?.noHeal && item(id).cat === '醫療' ? 0 : Math.round((item(id).use?.hp ?? 0) * (item(id).cat === '醫療' ? 1 + setBonus(s.equip).heal + bonus(s, 'medic') + extra(s, 'heal') : 1));
export function useItem(s: SaveData, i: number): string | null {
  if (ruleOf(s)?.noHeal && item(s.inv[i]?.id ?? 'wood').cat === '醫療') return '本週規則：醫療品無效';
  const st = s.inv[i];
  const u = st && item(st.id).use;
  if (!st || !u || u.home || u.gene) return '這個物品不能使用';
  const p = s.player, mhp = maxHp(s), top = maxFood(s);
  const wounds = curable(s, st.id), useful = u.points || wounds.length || (u.hp && u.hp > 0 && p.hp < mhp) || (u.food && p.food < top - 1) || (u.water && p.water < top - 1) || (HOT_FOOD[st.id] && warmOf(s) < 90) || mealWorth(s, st.id) || sideWorth(s, st.id);
  if (!useful) return '現在不需要';
  if (u.hp && u.hp < 0 && p.hp + u.hp <= 0) return '你太虛弱了，這會要你的命';
  p.food = clamp(p.food + (u.food ?? 0), top); p.water = clamp(p.water + (u.water ?? 0), top); p.hp = clamp(p.hp + healOf(s, st.id), mhp);
  if (HOT_FOOD[st.id]) p.warm = clamp(warmOf(s) + HOT_FOOD[st.id]);
  eatMeal(s, st.id); cure(s, wounds); s.books += u.points ?? 0;
  if (--st.n <= 0) s.inv[i] = null;
  if (u.returns) giveItem(s, u.returns);
  return null;
}

/** 自動補血要用哪一格：醫療品優先，選不浪費的最大一份，都會超過時選最小的；沒有則回傳 -1 */
export function healSlot(s: SaveData): number {
  const miss = maxHp(s) - s.player.hp;
  let best = -1, score = -Infinity;
  s.inv.forEach((st, i) => {
    const d = st && item(st.id), hp = st ? healOf(s, st.id) : 0;
    if (!d || hp < 8 || miss <= 0) return;
    const v = (d.cat === '醫療' ? 1000 : 0) + (hp <= miss ? hp : -hp);
    if (v > score) { best = i; score = v; }
  });
  return best;
}
export const armorOf = (equip: Slot[]) => equip.reduce((a, e) => a + (e ? armorVal(e) : 0), 0);
/** 護甲減傷比例；一般上限 60%，身上防具每強化一級再放寬 1%，合金防具另有加成 */
export const guardOf = (equip: Slot[]) => Math.min(0.6 + equip.reduce((a, e) => a + (e && item(e.id).armor ? (e.u ?? 0) * 0.01 + (item(e.id).tough ?? 0) : 0), 0), armorOf(equip) / 75);
/** 手套帶來的攻擊與採集加速 */
export const gripOf = (equip: Slot[]) => (equip[HANDS] ? item(equip[HANDS].id).grip ?? 0 : 0);
/** 套用盾牌與護甲並磨損，回傳實際傷害；0 代表被盾牌擋下。cap 為這次的減傷上限 */
export function hurtPlayer(s: SaveData, dmg: number, roll = Math.random(), cap = 1): number {
  const off = offhand(s.equip);
  if (off && roll < blockVal(off)) { wear(s.equip, LEFT); return 0; }
  const real = Math.max(1, Math.round(dmg * (1 - Math.min(cap, guardAll(s)))));
  s.player.hp = Math.max(0, s.player.hp - real);
  for (const i of [0, 1, 2, HANDS, BELT, CLOAK, LEGS]) wear(s.equip, i);
  return real;
}

export function repair(s: SaveData, arr: Slot[], i: number): string | null {
  const st = arr[i];
  const max = st && item(st.id).dur;
  if (!st || !max || st.d === undefined) return '無法維修';
  if (st.d >= max) return '耐久已滿';
  if (!pay(s, { repair_kit: 1 })) return '需要維修包';
  st.d = Math.min(max, st.d + Math.ceil(max * 0.6));
  return null;
}

/** 加裝武器配件，消耗一個配件；每種各一個 */
export function installMod(s: SaveData, st: Slot | undefined, mod: ModId): string | null {
  if (!st || !MODS[mod].fits(st.id)) return '這件武器不能加裝';
  if (st.m?.includes(mod)) return '已經加裝了';
  const old = modRival(st, mod), undo = snapshot(s), was = st.m;
  if (!pay(s, { [mod]: 1 })) return `沒有${MODS[mod].short}`;
  if (old && giveItem(s, old, 1)) { undo(); st.m = was; return '背包已滿，拆下的配件放不下'; }
  st.m = [...(st.m ?? []).filter((x) => x !== old), mod];
  return null;
}
export function removeMod(s: SaveData, st: Slot | undefined, mod: ModId): string | null {
  if (!st?.m?.includes(mod)) return '沒有加裝這個配件';
  if (giveItem(s, mod, 1)) return '背包已滿';
  st.m = st.m.filter((x) => x !== mod);
  if (!st.m.length) delete st.m;
  return null;
}

/** 完成手作／工作台製作；在避難所時，背包放不下的成品放進工作台 */
/** twin：大師之手多做一份的擲骰 */
/** 「火藥行家」會多做的東西 */
export const POWDER: readonly string[] = ['arrow', 'ammo_9mm', 'ammo_rifle', 'shell', 'energy_cell', 'grenade', 'molotov', 'dynamite'];
export function craft(s: SaveData, r: Recipe, roll = Math.random(), twin = Math.random(), fine = Math.random()): string | null {
  if (s.player.level < r.lv) return `需要等級 ${r.lv}`;
  if (!planKnown(s, r.out)) return `需要設計圖（${planHint(r.out)}掉落）`;
  // 沒有多的背包時，直接拿身上穿的來改，做好後換上新背包
  const old = Object.keys(r.cost).find((id) => wornBag(s, id) && !stock(s, id));
  if (old && item(r.out).equip === 'bag') {
    const { [old as keyof Cost]: _, ...rest } = r.cost, u = s.equip[3]!.u;
    if (!canPay(s, rest)) return '材料不足';
    const undo = snapshot(s); if (roll >= bonus(s, 'thrift')) pay(s, rest);
    if (!swapBag(s, u ? { ...newStack(r.out), u } : newStack(r.out))) { undo(); return '背包太滿，請先清出空間'; }
    s.stats.crafted[r.out] = (s.stats.crafted[r.out] ?? 0) + r.n;
    return null;
  }
  if (!canPay(s, r.cost)) return '材料不足';
  const undo = snapshot(s), carry = carryBag(s, r.cost);
  if (roll >= bonus(s, 'thrift')) pay(s, r.cost);
  const u = carry(), had = new Set(sources(s).flat());
  let left = giveItem(s, r.out, r.n);
  if (left && s.player.zone === 'home') for (const box of benches(s)) left = left && addItem(box, r.out, left);
  if (left) { undo(); return '背包已滿'; }
  let made = r.n;
  if (hasUlt(s, '製作', 2) && fine < UV.fine && canUpgrade(r.out)) { const st = sources(s).flat().find((x) => x?.id === r.out && !had.has(x) && !x.u); if (st) st.u = 1; }
  if (hasUlt(s, '製作', 3) && POWDER.includes(r.out)) { const more = Math.ceil(r.n * UV.powder); made += more - giveItem(s, r.out, more); }
  if (hasUlt(s, '製作', 0) && twin < UV.twin) { let more = giveItem(s, r.out, r.n); if (more && s.player.zone === 'home') for (const box of benches(s)) more = more && addItem(box, r.out, more); made += r.n - more; }
  if (u) { const st = sources(s).flat().find((x) => x?.id === r.out && !x.u); if (st) st.u = u; } // 舊背包的強化等級帶到新背包
  s.stats.crafted[r.out] = (s.stats.crafted[r.out] ?? 0) + made;
  return null;
}

// ---- 手作與工作台的排程 ----
export interface CraftOrder { r: Recipe; n: number }
/** 排程最多的份數 */
export const CRAFT_MAX = 20;
export const orderSize = (q: CraftOrder[]) => q.reduce((a, o) => a + o.n, 0);
/** 還能再排幾份：扣掉排程中要用的材料，並算入排程先做好的成品 */
export function craftRoom(s: SaveData, q: CraftOrder[], r: Recipe): number {
  if (s.player.level < r.lv || !planKnown(s, r.out)) return 0;
  let n = CRAFT_MAX - orderSize(q);
  for (const [id, need] of Object.entries(r.cost)) {
    const left = q.reduce((a, o) => a + o.n * ((o.r.out === id ? o.r.n : 0) - ((o.r.cost as Record<string, number>)[id] ?? 0)), stock(s, id) + wornBag(s, id));
    n = Math.min(n, Math.floor(left / need));
  }
  return Math.max(0, n);
}
/** 加入排程；與最後一筆相同時合併。回傳實際加入的份數 */
export function addOrder(s: SaveData, q: CraftOrder[], r: Recipe, n: number): number {
  const k = Math.min(n, craftRoom(s, q, r)), last = q.at(-1);
  if (k <= 0) return 0;
  if (last?.r === r) last.n += k; else q.push({ r, n: k });
  return k;
}

// ---- 設施工作 ----
/** 每座設施最多排隊的份數（含已完成未取出） */
/** 設施一次可排隊的份數；菜圃較少 */
export const jobMax = (t: BuildType) => (t === 'garden' ? 10 : 30);
export const jobSize = (b: Building) => (b.job ? b.job.left + b.job.out : 0);
export const RAIN_TIME = 180, RAIN_CAP = 5;
/** 集雨器一排可放的瓶子數 */
export const RAIN_BOTTLES = 10;
/** 桶裡的水自動裝進排好的空瓶 */
function pour(b: Building) {
  const j = b.job!, n = Math.min(j.out, j.left);
  if (n) { j.out -= n; j.left -= n; b.full = (b.full ?? 0) + n; }
}
/** 放滿一排空瓶；空瓶可來自背包與儲物箱。回傳放入的數量或原因 */
export function loadRain(s: SaveData, b: Building): number | string {
  advanceJob(b, s.time);
  const n = Math.min(RAIN_BOTTLES - b.job!.left - (b.full ?? 0), stock(s, 'empty_bottle'));
  if (n <= 0) return stock(s, 'empty_bottle') ? '已經放滿了' : '需要空瓶';
  pay(s, { empty_bottle: n });
  b.job!.left += n;
  pour(b);
  return n;
}
/** 取回還沒裝水的空瓶 */
export function unloadRain(s: SaveData, b: Building): number | string {
  advanceJob(b, s.time);
  const j = b.job!, n = j.left - giveItem(s, 'empty_bottle', j.left);
  j.left -= n;
  return n || (j.left ? '背包已滿' : '沒有空瓶');
}
/** 集雨器裡的瓶子，被毀時掉在地上 */
export const rainItems = (b: Building): Slot[] => {
  const out: Slot[] = Array(4).fill(null);
  if (b.job?.left) addItem(out, 'empty_bottle', b.job.left);
  if (b.full) addItem(out, 'water', b.full);
  return out;
};
/** 自動組裝機比手工慢：每份所需分鐘為工作台秒數的倍數 */
export const ASSEMBLE = 12;
/** 一份需要的遊戲分鐘 */
export const jobTime = (b: Pick<Building, 't'>, id: string) => recipeById.get(id)!.time * (b.t === 'assembler' ? ASSEMBLE : 1);
export function advanceJob(b: Building, now: number) {
  if (b.t === 'rain') {
    b.job ??= { r: 'rain', left: 0, start: now, out: 0 };
    pour(b);
    const k = progress(b.job, RAIN_CAP - b.job.out + b.job.left, RAIN_TIME, 'rain', now);
    if (k > 0) { b.job.out += k; pour(b); }
    if (b.job.out >= RAIN_CAP) b.job.start = now;
    return;
  }
  const j = b.job;
  if (!j?.left) return;
  const k = progress(j, j.left, cropTime(b, j.r), paceOf(b.t, j.r, b.warm), now, b.t === 'garden' ? (a, z) => { const m = mutateOf(a, z, b.id); if (m) { j.mut ??= {}; j.mut[m] = (j.mut[m] ?? 0) + 1; } } : undefined);
  j.left -= k; j.out += k;
  if (b.rich && k) { b.rich = Math.max(0, b.rich - k); if (!b.rich) delete b.rich; }
}
/** 第 k 份需要的時間；菜圃會因為灑水器與肥料變快 */
const cropTime = (b: Building, id: string) => (k: number) => jobTime(b, id) * (b.t === 'garden' ? (b.wet ? WET : 1) * (k < (b.rich ?? 0) ? RICH : 1) : 1);
/** 完成了幾份（最多 max），並把起點移到最後一份完成的時間；集雨器與菜圃的速度隨天氣、季節改變 */
function progress(j: { start: number }, max: number, time: number | ((k: number) => number), pace: Pace, now: number, each?: (start: number, end: number) => void): number {
  let k = 0;
  while (k < max) { const end = finishAt(j.start, typeof time === 'number' ? time : time(k), pace); if (end > now) break; each?.(j.start, end); j.start = end; k++; }
  return k;
}
/** 目前這份的進度（0–1），以及這份與全部還要幾分鐘 */
export function jobProgress(b: Building, now: number): { f: number; next: number; all: number } {
  const j = b.job!, at = j.r === 'rain' ? () => RAIN_TIME : cropTime(b, j.r), len = at(0), pace = paceOf(b.t, j.r, b.warm);
  let end = j.start;
  for (let i = 0; i < j.left; i++) end = finishAt(end, at(i), pace);
  return { f: Math.max(0, Math.min(1, workDone(j.start, now, pace) / len)), next: finishAt(j.start, len, pace) - now, all: end - now };
}
/** 熔爐做好的成品自動移到自己的儲存格，格子放不下的留在爐裡；回傳移動的數量 */
export function stowJob(s: SaveData, b: Building): number {
  const j = b.job;
  if ((b.t !== 'furnace' && b.t !== 'assembler') || !b.box || !j?.out) return 0;
  const r = recipeById.get(j.r)!, k = Math.min(j.out, Math.floor(roomFor(b.box, r.out) / r.n)), n = k * r.n;
  if (!k) return 0;
  addItem(b.box, r.out, n); j.out -= k;
  s.stats.crafted[r.out] = (s.stats.crafted[r.out] ?? 0) + n;
  if (!j.left && !j.out) delete b.job;
  return n;
}
export function startJob(s: SaveData, b: Building, r: Recipe, n = 1): string | null {
  if (r.at !== b.t) return '設施不符';
  if (s.player.level < r.lv) return `需要等級 ${r.lv}`;
  advanceJob(b, s.time); stowJob(s, b);
  if (b.job && b.job.r !== r.id) return '請先完成並取出目前的工作';
  if (jobSize(b) + n > jobMax(b.t)) return `最多排隊 ${jobMax(b.t)} 份，請先取出成品`;
  if (!pay(s, r.cost, n)) return '材料不足';
  if (!b.job) b.job = { r: r.id, left: n, start: s.time, out: 0 };
  else { if (!b.job.left) b.job.start = s.time; b.job.left += n; }
  return null;
}
/** 記錄採收的變種果實 */
export function tookMuts(s: SaveData, mut: MutCount) { for (const k of MUT_IDS) if (mut[k]) s.stats.crafted[MUTS[k].out] = (s.stats.crafted[MUTS[k].out] ?? 0) + mut[k]!; }
/** 取出成品；菜圃另外算留下的種子與多收的作物，背包放不下時放進儲物箱 */
export function collectJob(s: SaveData, b: Building, roll = Math.random): { id: string; n: number; mut?: MutCount; seeds?: number; twin?: number } | string {
  advanceJob(b, s.time);
  const j = b.job;
  if (b.t === 'rain') {
    // 桶裡還有水時，順手用帶著的空瓶裝
    const k = Math.min(j!.out, count(s.inv, 'empty_bottle'));
    if (k) { payCost(s.inv, { empty_bottle: k }); j!.out -= k; b.full = (b.full ?? 0) + k; }
    if (!b.full) return j!.out ? '需要空瓶' : '還沒有收集到水';
    const n = b.full - giveItem(s, 'water', b.full);
    b.full -= n;
    return n ? { id: 'water', n } : '背包已滿';
  }
  // 熔爐的成品可能已移到儲存格，一起取出
  const at = j && (b.t === 'furnace' || b.t === 'assembler') ? b.box?.findIndex((x) => x?.id === recipeById.get(j.r)!.out) ?? -1 : -1;
  if (!j || (!j.out && at < 0)) return '還沒有成品';
  const r = recipeById.get(j.r)!, mut = j.mut;
  let n = 0, done = 0;
  if (mut) { // 變種果實先放，放不下就先不收成
    const backup = structuredClone(s.inv);
    if (MUT_IDS.some((k) => mut[k] && giveItem(s, MUTS[k].out, mut[k]!))) { s.inv = backup; return '背包已滿'; }
    delete j.mut; tookMuts(s, mut);
  }
  while (j.out) {
    const backup = structuredClone(s.inv);
    if (giveItem(s, r.out, r.n)) { s.inv = backup; break; }
    j.out--; n += r.n; done++;
  }
  const more = b.t === 'garden' ? reap(s, done, roll, !!b.bees) : { seeds: 0, twin: 0 }, put = (id: string, k: number) => (k ? k - putStores(s, id, giveItem(s, id, k)) : 0);
  const seeds = put('seeds', more.seeds), twin = put(r.out, more.twin * r.n);
  n += twin;
  if (n) s.stats.crafted[r.out] = (s.stats.crafted[r.out] ?? 0) + n;
  if (at >= 0) { const had = count(b.box!, r.out); quickMove(b.box!, at, s.inv, bagMul(s)); n += had - count(b.box!, r.out); }
  if (!n && !mut) return '背包已滿';
  if (!j.left && !j.out) delete b.job;
  return { id: r.out, n, ...(mut ? { mut } : {}), ...(seeds ? { seeds } : {}), ...(twin ? { twin } : {}) };
}

// ---- 建築 ----
const TIER_HP = [1, 3, 6];
export const buildHp = (b: Pick<Building, 't' | 'tier'>) => BUILDS[b.t].hp * TIER_HP[b.tier];
/** 各級名稱、耐久倍率與升為鐵造的等級 */
export const TIER_NAME = ['木', '石', '鐵'], STEEL_LV = 12;
const same = (a: Building, t: BuildType, x: number, z: number, dir: 0 | 1) => {
  const k = BUILDS[t].kind;
  return BUILDS[a.t].kind === k && a.x === x && a.z === z && (k !== 'edge' || a.dir === dir);
};
export const buildAt = (s: SaveData, t: BuildType, x: number, z: number, dir: 0 | 1) => s.builds.find((b) => same(b, t, x, z, dir));
/** self：移動既有建築時傳入本身，不受等級限制，也不算占住原位 */
export function canBuild(s: SaveData, t: BuildType, x: number, z: number, dir: 0 | 1, self?: Building): string | null {
  const def = BUILDS[t];
  const edge = def.kind === 'edge' ? 1 : 0, deep = below(x);
  if (deep) { const lock = cellarLock(s, t, x, z, edge, dir); if (lock) return lock; }
  else if (x < -BUILD_LIMIT || z < -BUILD_LIMIT || x >= BUILD_LIMIT + edge || z >= BUILD_LIMIT + edge) return '超出可建造範圍';
  if (!self && s.player.level < def.lv) return `需要等級 ${def.lv}`;
  if (def.one && !self && s.builds.some((b) => b.t === t)) return `避難所只能有一座${def.name}`;
  const there = buildAt(s, t, x, z, dir);
  if (there && there !== self) return '這裡已有建築';
  if (edge && !deep) {
    const [ox, oz] = dir === 0 ? [x, z - 1] : [x - 1, z];
    if (!buildAt(s, 'floor', x, z, 0) && !buildAt(s, 'floor', ox, oz, 0)) return '必須緊鄰地板';
  }
  return null;
}
/** 建造材料；稱號「建築師」可減少，每種至少 1 個 */
export const buildCost = (s: SaveData, t: BuildType): Cost => { const off = titleBonus(s, 'build'); return off ? Object.fromEntries(Object.entries(BUILDS[t].cost).map(([id, n]) => [id, Math.max(1, Math.round(n * (1 - off)))])) : BUILDS[t].cost; };
export function placeBuild(s: SaveData, t: BuildType, x: number, z: number, dir: 0 | 1, rot = 0): Building | string {
  const err = canBuild(s, t, x, z, dir);
  if (err) return err;
  if (!pay(s, buildCost(s, t))) return '材料不足';
  const b: Building = { id: s.nextId++, t, x, z, dir, tier: 0, hp: 0 };
  b.hp = buildHp(b);
  if (rot && BUILDS[t].kind === 'furniture') b.rot = rot;
  if (BUILDS[t].slots) b.box = Array(BUILDS[t].slots).fill(null);
  if (t === 'rain') b.job = { r: 'rain', left: 0, start: s.time, out: 0 };
  s.builds.push(b);
  s.stats.built[t] = (s.stats.built[t] ?? 0) + 1;
  return b;
}
/** 移動既有的牆、門、家具與設施；免費，內容、進度、等級與配色都保留 */
export function moveBuild(s: SaveData, b: Building, x: number, z: number, dir: 0 | 1, rot = 0): string | null {
  const kind = BUILDS[b.t].kind;
  if (kind === 'floor') return '地板不能移動，請拆除後重鋪';
  const err = canBuild(s, b.t, x, z, dir, b);
  if (err) return err;
  Object.assign(b, { x, z, dir });
  if (b.open) b.open = false;
  if (kind === 'furniture') { if (rot) b.rot = rot; else delete b.rot; }
  return null;
}
/** 建築的下一級；沒有時為 null */
export function nextTier(b: Pick<Building, 't' | 'tier'>): { tier: 1 | 2; cost: Cost; lv: number } | null {
  const d = BUILDS[b.t], cost = [d.upgrade, d.steel][b.tier];
  return cost ? { tier: b.tier ? 2 : 1, cost, lv: b.tier ? STEEL_LV : 1 } : null;
}
export function upgradeBuild(s: SaveData, b: Building): string | null {
  const next = nextTier(b);
  if (!next) return b.tier ? '已是最高等級' : '無法升級';
  if (s.player.level < next.lv) return `升級為${TIER_NAME[next.tier]}造需要等級 ${next.lv}`;
  if (!pay(s, next.cost)) return '材料不足';
  b.tier = next.tier; b.hp = buildHp(b);
  return null;
}
/** 修補一處的材料：木造用原木、石造用石塊、鐵造用鐵錠 */
export const fixCost = (b: Building): Cost => (b.tier === 2 ? { iron_bar: 1 } : { [b.tier ? 'stone' : 'wood']: 2 });
/** 受損的建築，損壞最嚴重的優先；list 為指定範圍 */
export const damaged = (s: SaveData, list = s.builds) => list.filter((b) => b.hp < buildHp(b)).sort((a, b) => a.hp / buildHp(a) - b.hp / buildHp(b));
/** 一次修好所有受損建築；材料不夠時先修最嚴重的 */
export function repairAll(s: SaveData): { fixed: Building[]; left: number } {
  const all = damaged(s), fixed: Building[] = [];
  for (const b of all) if (pay(s, fixCost(b))) { b.hp = buildHp(b); fixed.push(b); }
  return { fixed, left: all.length - fixed.length };
}
/** 下一級的內容；不能再升級時沒有 */
export const nextStorage = (b: Building) => BUILDS[b.t].storage?.[b.lv ?? 0];
/** 升級儲物箱；箱內物品原地保留 */
export function upgradeStorage(s: SaveData, b: Building): string | null {
  const next = nextStorage(b);
  if (!next) return BUILDS[b.t].storage ? '已是最高等級' : '無法升級';
  if (s.player.level < next.lv) return `需要等級 ${next.lv}`;
  if (!payRest(s, `box:${b.id}`, next.cost)) return '材料不足';
  b.lv = (b.lv ?? 0) + 1;
  while (b.box && b.box.length < next.slots) b.box.push(null);
  return null;
}
/** 拆除並退回一半材料；箱子或設施有內容時拒絕 */
export function demolish(s: SaveData, b: Building): string | null {
  if (b.herd?.length) return '畜欄裡還有動物';
  if (b.t === 'cellar' && s.builds.some((o) => below(o.x))) return '請先清空地下室';
  if (b.egg) return '孵化箱裡還有蛋';
  if (b.tree) return '請先移走果樹';
  if (b.brew) return '請先取出桶子裡的酒';
  if (b.t === 'hive' && b.full) return '請先取出蜂蜜';
  if (b.box?.some(Boolean)) return isNook(b.t) ? `請先清空${BUILDS[b.t].name}的儲存格` : `請先清空${b.t === 'recycler' || b.t === 'pen' ? BUILDS[b.t].name : '儲物箱'}`;
  if (b.t !== 'rain' && b.job) return '請先取出成品';
  if (b.t === 'rain' && (b.full || b.job?.left)) return '請先取出集雨器裡的瓶子';
  if (b.t === 'floor') {
    const need = s.builds.some((w) => {
      if (BUILDS[w.t].kind !== 'edge') return false;
      const sides = w.dir === 0 ? [[w.x, w.z], [w.x, w.z - 1]] : [[w.x, w.z], [w.x - 1, w.z]];
      return sides.some(([x, z]) => x === b.x && z === b.z) && !sides.some(([x, z]) => (x !== b.x || z !== b.z) && buildAt(s, 'floor', x, z, 0));
    });
    if (need) return '請先拆除相連的牆或門';
  }
  s.builds.splice(s.builds.indexOf(b), 1);
  for (const [id, n] of Object.entries(clearPut(s, `box:${b.id}`))) giveItem(s, id, n);
  for (const [id, n] of Object.entries(BUILDS[b.t].cost)) giveItem(s, id, BUILDS[b.t].fullRefund ? n : Math.floor(n / 2));
  for (const up of BUILDS[b.t].storage?.slice(0, b.lv ?? 0) ?? []) for (const [id, n] of Object.entries(up.cost)) giveItem(s, id, Math.floor(n / 2));
  return null;
}

/** 死亡：物品留在原地，於避難所重生 */
export function die(s: SaveData) {
  const d = difficultyOf(s), items = [...(d.keep ? [] : s.equip), ...s.inv].filter((x) => x !== null);
  const p = s.player;
  const fell = p.zone === 'abyss'; if (fell) { delete s.summon?.now; delete s.zones.abyss; } // 祭場隨召喚結束而消失，遺物掉在避難所
  if (items.length) s.bags.push({ id: s.nextId++, ...(fell ? { zone: 'home' as const, x: 2, z: 24 } : { zone: p.zone, x: p.x, z: p.z }), items, corpse: true, ...(p.zone === 'maze' ? { d: s.maze.d } : p.zone === 'realm' ? { d: s.realm!.now!.d } : {}) });
  if (!d.keep) s.equip = EQUIP_ORDER.map(() => null);
  s.inv = Array(capacity(s)).fill(null);
  p.xp = Math.round(p.xp * (1 - d.lose));
  if (s.horde.wave) endHorde(s, false);
  s.stats.deaths++;
  delete s.wounds; if (s.boat) { delete s.boat.trip; delete s.boat.storm; }
  endRun(s); fallRealm(s);
  Object.assign(p, { zone: 'home', x: 0, z: 3, hp: Math.round(maxHp(s) * 0.7), food: Math.max(p.food, 55), water: Math.max(p.water, 55) });
}

// ---- 新手目標 ----
/** 三個階段；gift 為完成獎勵，z 為要去的地圖 */
export interface GoalDef { text: string; done: (s: SaveData) => boolean; gift: [ItemId, number][]; z?: ZoneId }
export const GOAL_PARTS: [string, number][] = [['落腳', 0], ['站穩', 7], ['遠征', 16]];
const g = (text: string, gift: [ItemId, number][], done: GoalDef['done'], z?: ZoneId): GoalDef => ({ text, gift, done, ...(z ? { z } : {}) });
export const GOALS: GoalDef[] = [
  g('撿拾地上的樹枝與碎石，製作石斧（Tab）', [['fiber', 6]], (s) => !!s.stats.crafted.hatchet),
  g('製作石鎬', [['stone', 6], ['canned', 1]], (s) => !!s.stats.crafted.pickaxe),
  g('製作木矛防身', [['bandage', 2], ['token', 5]], (s) => !!s.stats.crafted.spear),
  g('砍樹並建造工作台（B）', [['wood', 15]], (s) => !!s.stats.built.workbench),
  g('建造營火與儲物箱', [['raw_meat', 3], ['empty_bottle', 2]], (s) => !!s.stats.built.campfire && !!s.stats.built.chest),
  g('鋪 2 格地板，圍上 3 面牆與一扇門', [['wood', 20], ['nails', 10]], (s) => (s.stats.built.floor ?? 0) >= 2 && (s.stats.built.wall ?? 0) >= 3 && !!s.stats.built.door),
  g('走到地圖邊緣，前往松樹林', [['token', 10], ['water', 2]], (s) => !!s.stats.visited.forest, 'forest'),
  g('擊倒 3 隻喪屍', [['token', 10], ['bandage', 2]], (s) => s.stats.kills >= 3, 'forest'),
  g('建造熔爐', [['charcoal', 6]], (s) => !!s.stats.built.furnace),
  g('前往採石場，煉出 3 個鐵錠', [['iron_bar', 3]], (s) => (s.stats.crafted.iron_bar ?? 0) >= 3 || stock(s, 'iron_bar') >= 10, 'quarry'),
  g('製作獵弓或釘棒', [['arrow', 20], ['tape', 2]], (s) => !!s.stats.crafted.bow || !!s.stats.crafted.nail_bat),
  g('前往廢棄加油站搜刮物資', [['parts', 2], ['token', 15]], (s) => !!s.stats.visited.gas, 'gas'),
  g('在松樹林水塘邊餵食流浪狗 3 次', [['raw_meat', 5]], (s) => !!s.pet, 'forest'),
  g('與行動商人完成一次交易', [['token', 15]], (s) => s.trade.total > 0),
  g('在避難所守住一次屍潮', [['repair_kit', 1], ['medkit', 1], ['token', 20]], (s) => s.horde.n > 0),
  g('製作手槍', [['ammo_9mm', 25]], (s) => !!s.stats.crafted.pistol),
  g('前往廢棄醫院搜刮醫療物資', [['medkit', 2]], (s) => !!s.stats.visited.hospital, 'hospital'),
  g('找到技能書寶箱並閱讀技能書', [['token', 25]], (s) => s.books > 0),
  g('製作並放置農作機器人', [['seeds', 10]], (s) => !!s.stats.built.robot),
  g('探索怪物洞穴', [['parts', 4]], (s) => !!s.stats.visited.cave, 'cave'),
  g('在河谷村的冒險者公會完成一件委託', [['token', 25]], (s) => s.quests.total > 0, 'village'),
  g('製作釣竿，在松樹林水塘釣到魚', [['token', 20]], (s) => !!s.stats.crafted.raw_fish, 'forest'),
  g('從外地救回一位倖存者', [['canned', 8]], (s) => s.crew.some((w) => w.who < 100)),
  g('前往河谷村，完成村長的第一個任務', [['token', 30]], (s) => s.village.story > 0, 'village'),
  g('在河谷村守住一次防衛戰', [['medkit', 2], ['token', 40]], (s) => !!s.village.best?.some(Boolean), 'village'),
  g('在軍事基地找到門禁卡，搭電梯抵達 B2', [['ammo_rifle', 30], ['blueprint', 2]], (s) => !!s.stats.visited.base_b2, 'base'),
  g('在無盡地下迷宮啟動第 3 層的傳送門', [['home_scroll', 1], ['token', 40]], (s) => s.maze.gate >= 3, 'maze'),
  g('等級 3 後選擇一個職業（G）', [['skill_book', 1]], (s) => !!s.job),
];
/** 後面已經完成這麼多項時，視為跳過，不再擋住目前的目標 */
const PASSED = 3;
/** 目前該做的目標；全部完成時為 GOALS.length */
export function goalNow(s: SaveData): number {
  const ok = GOALS.map((x) => x.done(s)); let first = -1, after = ok.filter(Boolean).length;
  for (let i = 0; i < ok.length; i++) {
    if (ok[i]) { after--; continue; }
    if (first < 0) first = i;
    if (after < PASSED) return i;
  }
  return first < 0 ? GOALS.length : first;
}
/** 更新目標；回傳這次新完成的項目，每項只算一次。挑戰用的臨時角色不計 */
export function advanceGoal(s: SaveData): number[] {
  if (s.goal > GOALS.length) return [];
  const old = s.got ??= GOALS.flatMap((x, i) => (i < s.goal || x.done(s) ? [i] : [])), fresh = GOALS.flatMap((x, i) => (!old.includes(i) && x.done(s) ? [i] : []));
  old.push(...fresh);
  s.goal = goalNow(s);
  return fresh;
}
