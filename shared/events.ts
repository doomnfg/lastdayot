import { hasEnd } from './after.ts';
import { addItem, giveItem, count, payCost } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { dayOf, hourOf } from './rules.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot } from './stock.ts';
import { hunted, REALM_IDS, REALMS } from './realm.ts';
import type { RealmId } from './realm.ts';
import { bonus } from './skills.ts';
import { petKnows, PX, validPetSkills } from './petskill.ts';
import type { PetSkill } from './petskill.ts';
import { EVO, EVO_LV, EVOS } from './petevo.ts';
import { irand, rng } from './worldgen.ts';
import type { EnemyType, ZoneId } from './zones.ts';

// ---------- 寵物 ----------
export type PetKind = 'dog' | 'cat' | 'hawk' | 'bear' | 'griffin' | 'drake' | 'drone';
export type PetGear = 'pet_vest' | 'pet_plate';
export interface Pet {
  hp: number; food: number; level: number; xp: number;
  /** follow：跟隨玩家；home：留守避難所 */
  mode: 'follow' | 'home';
  /** 重傷休養到這個遊戲時間 */
  downUntil: number;
  pack: Slot[];
  /** 種類；沒有記錄時為狗 */
  kind?: PetKind;
  gear?: PetGear;
  /** 學會的技能，見 petskill.ts */
  sk?: PetSkill[];
  /** 已經進化，見 petevo.ts */
  evo?: true;
}
type Feed = [ItemId, number, number];
export interface PetDef {
  name: string; icon: string; /** 還沒馴服時的稱呼 */ wild: string; zone: ZoneId; /** 在地圖上的位置；狗在水塘邊 */ at: { x: number; z: number }; need: number; lv: number;
  /** 吃的東西：[物品, 飽足, 回血] */ foods: Feed[]; eats: string; hp: number; dmg: number; speed: number; trait: string; /** 只能從偷來的蛋孵出，不會在野外遇到 */ egg?: true; /** 不靠蛋取得時的來源 */ from?: string;
}
const MEAT: Feed[] = [['raw_meat', 30, 15], ['cooked_meat', 45, 30], ['jerky', 35, 20], ['canned', 35, 20]];
const FISH: Feed[] = [['raw_fish', 30, 15], ['mackerel', 30, 15], ['squid', 30, 15], ['cooked_fish', 45, 30]];
export const PETS: Record<PetKind, PetDef> = {
  dog: { name: '來福', icon: '🐕', wild: '流浪狗', zone: 'forest', at: { x: 0, z: 0 }, need: 3, lv: 1, foods: MEAT, eats: '肉或罐頭', hp: 1, dmg: 1, speed: 5.6, trait: '均衡可靠，擅長看家與撲咬' },
  cat: { name: '阿咪', icon: '🐈', wild: '流浪貓', zone: 'mall', at: { x: -7, z: 16 }, need: 3, lv: 8, foods: FISH, eats: '魚或魷魚', hp: 0.7, dmg: 0.6, speed: 6, trait: '開新箱子時，有機率叼來一件稀有物資' },
  hawk: { name: '小灰', icon: '🦅', wild: '受傷的老鷹', zone: 'gas', at: { x: -20, z: 12 }, need: 3, lv: 10, foods: [...MEAT.slice(0, 3), ...FISH.slice(0, 2)], eats: '肉或生魚', hp: 0.6, dmg: 0.9, speed: 8, trait: '偵查：小地圖顯示所有敵人，飛行不受障礙阻擋' },
  bear: { name: '大福', icon: '🐻', wild: '落單的小熊', zone: 'quarry', at: { x: 18, z: 18 }, need: 5, lv: 14, foods: [...FISH, ...MEAT.slice(0, 2), ['berries', 8, 3]], eats: '魚、肉或莓果', hp: 2.6, dmg: 1.4, speed: 4.9, trait: '坦克：生命很高，會把附近敵人的注意力引到自己身上' },
  griffin: { name: '疾風', icon: '🪽', wild: '獅鷲', zone: 'savanna', at: { x: 0, z: 0 }, need: 1, lv: 12, foods: [...MEAT, ...FISH], eats: '肉或魚', hp: 1.5, dmg: 1.5, speed: 8, trait: '順風：跟在身邊時移動速度 +12%，飛行不受障礙阻擋', egg: true },
  drake: { name: '小焰', icon: '🐲', wild: '幼龍', zone: 'quarry', at: { x: 0, z: 0 }, need: 1, lv: 16, foods: [...MEAT, ['charcoal', 25, 10]], eats: '肉或木炭', hp: 2, dmg: 1.8, speed: 5.6, trait: '龍息：攻擊會點燃敵人，持續造成傷害', egg: true },
  drone: { name: '阿嗶', icon: '🛸', wild: '離線的無人機', zone: 'forest', at: { x: 0, z: 0 }, need: 1, lv: 1, foods: [['energy_cell', 25, 12], ['scrap', 15, 8], ['parts', 45, 30]], eats: '能源電池、廢鐵或零件', hp: 0.8, dmg: 0.9, speed: 7, trait: '電擊：攻擊會讓敵人短暫麻痺，飛行不受障礙阻擋', egg: true, from: '科技世界「機械黎明」第 1 章' },
};
/** 獅鷲的順風與幼龍的燃燒 */
export const RARE_PET = { swift: 0.12, burn: 0.35, burnSec: 3, zap: 0.35 };
export const KENNEL = 6;
/** 孵出新寵物：第一隻直接跟著你，其他先在避難所休息 */
export function adopt(s: SaveData, k: PetKind): boolean {
  if (ownsPet(s, k)) return false;
  const p: Pet = { level: 1, xp: 0, hp: 1, food: 80, mode: 'follow', downUntil: 0, pack: Array(PET_PACK).fill(null), ...(k === 'dog' ? {} : { kind: k }) };
  p.hp = petMaxHp(p);
  if (s.pet) (s.kennel ??= []).push(p); else s.pet = p;
  return true;
}
export const PET_KINDS = Object.keys(PETS) as PetKind[];
export const isPet = (x: unknown): x is PetKind => typeof x === 'string' && Object.hasOwn(PETS, x);
/** 進化後換成新的名字與圖示 */
const GROWN: Partial<Record<PetKind, PetDef>> = {};
export const petDef = (p: Pick<Pet, 'kind' | 'evo'>): PetDef => { const k = p.kind ?? 'dog'; return p.evo ? GROWN[k] ??= { ...PETS[k], name: EVOS[k].name, icon: EVOS[k].icon } : PETS[k]; };
export const PET_GEAR: Record<PetGear, { cut: number }> = { pet_vest: { cut: 0.25 }, pet_plate: { cut: 0.45 } };
export const isGear = (x: unknown): x is PetGear => typeof x === 'string' && Object.hasOwn(PET_GEAR, x);
export const PET_NAME = PETS.dog.name;
export const PET_PACK = 6;
export const TAME_NEED = PETS.dog.need;
export const petMaxHp = (p: Pick<Pet, 'level' | 'kind' | 'sk' | 'evo'>) => Math.round((70 + p.level * 10) * petDef(p).hp * (p.evo ? EVO.hp : 1) * (petKnows(p, 'tough') ? 1 + PX.tough : 1));
export const petDamage = (s: SaveData) => Math.round((6 + (s.pet?.level ?? 0) * 2) * (s.pet ? petDef(s.pet).dmg : 1) * (s.pet?.evo ? EVO.dmg : 1) * (1 + bonus(s, 'beast') + (petKnows(s.pet, 'fierce') ? PX.fierce : 0)));
export const petXpNeed = (p: Pet) => 40 * p.level;
export const PET_MAX_LEVEL = 10;
/** 跟在身邊、沒有休養也沒有餓壞的寵物是不是這一種 */
export const petWith = (s: SaveData, k: PetKind) => !!s.pet && (s.pet.kind ?? 'dog') === k && s.pet.mode === 'follow' && s.pet.food > 0 && s.time >= s.pet.downUntil;
/** 跟在身邊、能行動而且學會這項技能 */
export const petHelps = (s: SaveData, k: PetSkill) => !!s.pet && petWith(s, s.pet.kind ?? 'dog') && petKnows(s.pet, k);
/** 所有養過的寵物，正在使用的排最前面 */
export const allPets = (s: SaveData): Pet[] => [...(s.pet ? [s.pet] : []), ...(s.kennel ?? [])];
export const ownsPet = (s: SaveData, k: PetKind) => allPets(s).some((p) => (p.kind ?? 'dog') === k);
export const tamed = (s: SaveData, k: PetKind) => (k === 'dog' ? s.tame : s.tames?.[k] ?? 0);
/** 這張地圖上還沒馴服的動物 */
export const strayAt = (s: SaveData, z: ZoneId) => PET_KINDS.find((k) => !PETS[k].egg && PETS[k].zone === z && !ownsPet(s, k)) ?? null;

const petFoodIn = (s: SaveData, k: PetKind) => PETS[k].foods.find(([id]) => count(s.inv, id) > 0);
/** 餵食野外的動物；回傳錯誤，或 null 表示成功（餵夠次數就會加入） */
export function feedStray(s: SaveData, k: PetKind = 'dog'): string | null {
  const d = PETS[k];
  if (ownsPet(s, k)) return `你已經有${d.name}了`;
  if (s.player.level < d.lv) return `${d.wild}還不信任你（需要等級 ${d.lv}）`;
  const f = petFoodIn(s, k);
  if (!f) return `需要${d.eats}`;
  payCost(s.inv, { [f[0]]: 1 });
  const n = tamed(s, k) + 1;
  if (k === 'dog') s.tame = n; else s.tames = { ...s.tames, [k]: n };
  if (n >= d.need) {
    const p: Pet = { hp: 1, food: 80, level: 1, xp: 0, mode: 'follow', downUntil: 0, pack: Array(PET_PACK).fill(null), ...(k === 'dog' ? {} : { kind: k }) };
    p.hp = petMaxHp(p);
    if (s.pet) (s.kennel ??= []).push(p); else s.pet = p;
  }
  return null;
}
/** 換另一隻寵物出來；換下的回避難所休息 */
export function switchPet(s: SaveData, k: PetKind): string | null {
  const i = (s.kennel ?? []).findIndex((p) => (p.kind ?? 'dog') === k);
  if (i < 0) return '沒有這隻寵物';
  const next = s.kennel!.splice(i, 1)[0];
  if (s.pet) s.kennel!.push(s.pet);
  next.mode = 'follow'; s.pet = next;
  return null;
}
/** 穿上寵物護甲，換下的放回背包 */
export function dressPet(s: SaveData, g: PetGear): string | null {
  const p = s.pet;
  if (!p) return '沒有寵物';
  if (p.gear === g) return '已經穿著了';
  if (!count(s.inv, g)) return `背包裡沒有${item(g).name}`;
  payCost(s.inv, { [g]: 1 });
  const old = p.gear; p.gear = g;
  if (old && giveItem(s, old)) { p.gear = old; giveItem(s, g); return '背包已滿'; }
  return null;
}
export function feedPet(s: SaveData): string | null {
  const p = s.pet;
  if (!p) return '沒有寵物';
  const d = petDef(p);
  if (p.food >= 95 && p.hp >= petMaxHp(p)) return `${d.name}吃飽了`;
  const f = petFoodIn(s, p.kind ?? 'dog');
  if (!f) return `需要${d.eats}`;
  payCost(s.inv, { [f[0]]: 1 });
  p.food = Math.min(100, p.food + f[1]); p.hp = Math.min(petMaxHp(p), p.hp + f[2]);
  return null;
}
export function tickPet(s: SaveData, min: number) {
  // 在家休息的不會餓，慢慢養傷
  for (const q of s.kennel ?? []) q.hp = Math.min(petMaxHp(q), q.hp + min * 0.1);
  const p = s.pet;
  if (!p) return;
  p.food = Math.max(0, p.food - min * 100 / 2880);
  if (p.food > 0) p.hp = Math.min(petMaxHp(p), p.hp + min * 0.06);
}
/** 護甲減少後的傷害 */
export const petGuard = (p: Pet, dmg: number) => Math.max(1, Math.round(dmg * (1 - (p.gear ? PET_GEAR[p.gear].cut : 0))));
/** 受傷；倒下時回傳 true，之後回避難所休養 */
export function hurtPet(s: SaveData, dmg: number): boolean {
  const p = s.pet;
  if (!p) return false;
  p.hp -= dmg;
  if (p.hp > 0) return false;
  p.hp = petMaxHp(p) * 0.5; p.downUntil = s.time + 480;
  return true;
}
export function petXp(p: Pet, n: number): boolean {
  if (p.level >= PET_MAX_LEVEL) return false;
  p.xp += n;
  if (p.xp < petXpNeed(p)) return false;
  p.xp -= petXpNeed(p); p.level++; p.hp = petMaxHp(p);
  return true;
}
/** 貓叼來稀有物資的機率與內容 */
export const catChance = (s: SaveData) => (petWith(s, 'cat') ? 0.1 + 0.015 * s.pet!.level : 0);
const TREATS: [ItemId, number, number, number][] = [['token', 6, 3, 8], ['parts', 5, 1, 2], ['blueprint', 3, 1, 1], ['medkit', 4, 1, 1], ['adrenaline', 2, 1, 1], ['skill_book', 1, 1, 1], ['ruby1', 1, 1, 1], ['sapphire1', 1, 1, 1], ['emerald1', 1, 1, 1]];
export function catTreat(R: () => number): [ItemId, number] {
  let k = R() * TREATS.reduce((a, x) => a + x[1], 0);
  const [id, , lo, hi] = TREATS.find((x) => (k -= x[1]) < 0) ?? TREATS[0];
  return [id, irand(R, lo, hi)];
}
const whole = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
export const validPet = (x: unknown, slots: (v: unknown) => boolean): boolean => {
  const t = x as Pet;
  return typeof t === 'object' && t !== null && whole(t.hp, 0, 1000) && whole(t.food, 0, 100) && whole(t.level, 1, 99) && whole(t.xp, 0, 1e9) && whole(t.downUntil, 0, 1e12)
    && (t.mode === 'follow' || t.mode === 'home') && slots(t.pack) && (t.kind === undefined || isPet(t.kind)) && (t.gear === undefined || isGear(t.gear)) && validPetSkills(t) && (t.evo === undefined || (t.evo === true && t.level >= EVO_LV));
};
export const validKennel = (k: unknown, tames: unknown, pet: unknown, slots: (v: unknown) => boolean): boolean => {
  if (tames !== undefined && !(typeof tames === 'object' && tames !== null && Object.entries(tames).every(([a, n]) => isPet(a) && Number.isInteger(n) && whole(n, 0, 99)))) return false;
  if (k === undefined) return true;
  if (!Array.isArray(k) || k.length > KENNEL || !k.every((p) => validPet(p, slots))) return false;
  const kinds = [...(pet ? [pet as Pet] : []), ...(k as Pet[])].map((p) => p.kind ?? 'dog');
  return new Set(kinds).size === kinds.length;
};

// ---------- 屍潮 ----------
export interface Horde { next: number; n: number; wave: number; left: number; side: number; /** 這次來的是異世界軍團 */ w?: RealmId }
/** 避難所夜間敵人的出現點：沿著地圖外圈，永遠在可建造範圍之外，也不會就在玩家身旁 */
export function edgeSpot(half: number, x: number, z: number, roll: () => number = Math.random): { x: number; z: number } {
  const r = half - 2.5; let best = { x: r, z: r }, far = -1;
  for (let i = 0; i < 8; i++) {
    const a = (roll() * 2 - 1) * r, q = [{ x: a, z: -r }, { x: r, z: a }, { x: a, z: r }, { x: -r, z: a }][Math.floor(roll() * 4) % 4], d = Math.hypot(q.x - x, q.z - z);
    if (d >= 14) return q;
    if (d > far) { best = q; far = d; }
  }
  return best;
}
export const HORDE_EVERY = 4;
export const HORDE_WAVES = 3;
export const SIDES = ['北', '東', '南', '西'];
/** 屍潮日 21:00 起，玩家在避難所時開始；不在家就順延到下次在家過夜 */
export function hordeDue(s: SaveData): boolean {
  const h = hourOf(s.time), d = dayOf(s.time);
  return (h >= 21 && d >= s.horde.next) || (h < 4 && d > s.horde.next);
}
/** 今晚屍潮將至（用來阻止睡過頭） */
export const hordeTonight = (s: SaveData) => s.horde.wave > 0 || hordeDue(s) || (hourOf(s.time) >= 17 && dayOf(s.time) >= s.horde.next);
export const hordeSize = (n: number, wave: number) => Math.min(24, 2 + n * 2 + wave * 3);
/** 屍潮強度：等級 10、20、30、40 各升一級。count 數量、hp 生命、dmg 傷害、fast 移速倍率，cd 攻擊間隔倍率，lead 最後一波壓陣的巨屍數 */
export interface HordeRank { lv: number; name: string; count: number; hp: number; dmg: number; fast: number; cd: number; lead: number }
export const HORDE_RANKS: HordeRank[] = [
  { lv: 1, name: '', count: 1, hp: 1, dmg: 1, fast: 1, cd: 1, lead: 0 },
  { lv: 10, name: '強度 1', count: 1.25, hp: 1.1, dmg: 1.1, fast: 1, cd: 1, lead: 1 },
  { lv: 20, name: '強度 2', count: 1.5, hp: 1.25, dmg: 1.2, fast: 1.05, cd: 0.95, lead: 2 },
  { lv: 30, name: '強度 3', count: 1.75, hp: 1.4, dmg: 1.3, fast: 1.1, cd: 0.9, lead: 3 },
  { lv: 40, name: '強度 4', count: 2, hp: 1.6, dmg: 1.4, fast: 1.15, cd: 0.85, lead: 4 },
];
export const hordeRank = (s: SaveData) => HORDE_RANKS.reduce((a, r, i) => (s.player.level >= r.lv ? i : a), 0);
/** 場上同時最多幾隻，其餘排隊補上，避免畫面卡頓 */
export const HORDE_LIVE = 28;
/** 這份存檔的實際數量；「灰燼」結局後減少四分之一 */
export const hordeOf = (s: SaveData, wave: number) => Math.round(hordeSize(s.horde.n, wave) * HORDE_RANKS[hordeRank(s)].count * (hasEnd(s, 'cure:ash') ? 0.75 : 1));
export function hordeType(n: number, wave: number, r: number): EnemyType {
  if (n >= 2 && r < 0.12 + Math.min(15, n) * 0.01) return 'bloater';
  // 尖叫者、破牆者、潛伏者依序在後面幾次屍潮加入
  if (n >= 1 && r >= 0.3 && r < 0.36) return 'screamer';
  if (n >= 2 && r >= 0.36 && r < 0.43) return 'breaker';
  if (n >= 3 && r >= 0.43 && r < 0.5) return 'stalker';
  if (r > 0.8 - Math.min(0.35, n * 0.06 + wave * 0.04)) return 'runner';
  return 'walker';
}
/** 異界主發現你之後，屍潮變成異世界軍團的機率；得知後的第一次必定是 */
export const INVADE = 0.5;
export function startHorde(s: SaveData, side: number, r: () => number = Math.random) {
  Object.assign(s.horde, { wave: 1, left: hordeOf(s, 1), side }); delete s.horde.w;
  if (!hunted(s) || (s.realm!.hunt === 2 && r() >= INVADE)) return;
  s.realm!.hunt = 2; s.horde.w = REALM_IDS[Math.floor(r() * REALM_IDS.length)];
}
/** 下一隻要出場的敵人；alive 為場上數量。最後一波的最後幾隻是壓陣的巨屍或異世界首領 */
export function hordeFoe(s: SaveData, alive: number, r: number): EnemyType {
  const h = s.horde, w = h.w && REALMS[h.w], rest = h.wave >= HORDE_WAVES ? h.left - alive : Infinity;
  if (!w) return rest <= HORDE_RANKS[hordeRank(s)].lead ? 'brute' : hordeType(h.n, h.wave, r);
  if (rest >= 1 && rest <= w.bosses.length) return w.bosses[rest - 1];
  let k = r * w.foes.reduce((a, f) => a + f[1], 0);
  return (w.foes.find((f) => (k -= f[1]) < 0) ?? w.foes[0])[0];
}
/** 結束屍潮；守住時回傳獎勵 */
export function endHorde(s: SaveData, won: boolean, seed = Math.random() * 1e9): Slot[] | null {
  const h = s.horde, n = h.n, w = h.w; delete h.w;
  // 凌晨結束仍算前一天的屍潮
  Object.assign(h, { wave: 0, left: 0, next: dayOf(Math.max(0, s.time - 360)) + HORDE_EVERY });
  if (!won) return null;
  h.n++;
  // 放不下就加格子，獎品不會因為寶箱滿了而消失
  const box: Slot[] = Array(12).fill(null), R = rng(seed);
  const add = (id: ItemId, lo: number, hi: number) => { let n = irand(R, lo, hi); while ((n = addItem(box, id, n)) > 0) box.push(null, null, null, null); };
  add('iron_bar', 3, 5 + n); add('parts', 1, 2 + n); add('bandage', 2, 4); add('gunpowder', 2, 4); add('tape', 1, 3); add('canned', 2, 4); add('token', 5, 10 + n);
  if (n >= 1) { add('medkit', 1, 2); add('ammo_9mm', 10, 20); }
  if (n >= 2) add('shell', 6, 12);
  if (n >= 3 && R() < 0.5) add('shotgun', 1, 1);
  const k = hordeRank(s);
  if (w) add('rift_shard', 2 + k, 3 + k); // 異世界軍團：強度每升一級多一顆
  if (k) { add('token', k * 10, k * 15); add('repair_kit', 1, k); add('blueprint', 1, k); }
  return box;
}

// ---------- 行動商人 ----------
export interface Offer { give: ItemId; giveN: number; get: ItemId; getN: number; stock: number }
const TRADER_EVERY = 3;
export const traderDay = (d: number) => d % TRADER_EVERY === 2;
export const traderHere = (t: number) => { const h = hourOf(t); return traderDay(dayOf(t)) && h >= 9 && h < 18; };
/** 旅行商人：帶著拉霸機，只收代幣 */
export const gamblerDay = (d: number) => d % TRADER_EVERY === 0;
export const gamblerHere = (t: number) => { const h = hourOf(t); return gamblerDay(dayOf(t)) && h >= 9 && h < 19; };
export const gamblerIn = (t: number) => { let k = hourOf(t) >= 19 ? 1 : 0; while (!gamblerDay(dayOf(t) + k)) k++; return k; };
/** 旅行商人的稀有貨：[物品, 數量, 代幣, 最早出現日] */
export const TOKEN_GOODS: [ItemId, number, number, number][] = [
  ['skill_book', 1, 45, 1], ['adrenaline', 1, 14, 1], ['medkit', 2, 16, 1], ['parts', 3, 15, 1], ['large_bag', 1, 38, 1], ['ammo_9mm', 25, 14, 3],
  ['ammo_rifle', 10, 18, 6], ['pistol', 1, 45, 3], ['farm_robot', 1, 60, 6], ['shotgun', 1, 70, 6], ['smg', 1, 75, 6], ['plate_vest', 1, 65, 6], ['rifle', 1, 90, 9],
];
/** 收購物資付代幣：[物品, 數量, 代幣] */
const TOKEN_BUYS: [ItemId, number, number][] = [['iron_bar', 6, 5], ['leather', 5, 5], ['stew', 3, 5], ['jerky', 6, 5], ['hide', 6, 4], ['mushroom', 10, 5], ['cooked_meat', 6, 4], ['carrot', 15, 5]];
/** 距離下次來訪的天數；0 表示今天會來或正在 */
export const traderIn = (t: number) => { let k = hourOf(t) >= 18 ? 1 : 0; while (!traderDay(dayOf(t) + k)) k++; return k; };
/** 商人想收的物品：[物品, 單價, 最早出現日]；前期只收容易取得的 */
export const WANTS: [ItemId, number, number?][] = [
  ['wood', 1], ['stone', 1], ['fiber', 1], ['berries', 1.5], ['cloth', 3], ['rope', 3], ['hide', 5], ['leather', 9, 5], ['carrot', 3],
  ['cooked_meat', 6], ['jerky', 7, 5], ['stew', 14, 8], ['iron_ore', 4, 5], ['iron_bar', 9, 5], ['scrap', 4], ['charcoal', 2.5, 5], ['brick', 2.5], ['plank', 2.5],
];
/** 商人的貨：[物品, 數量, 總價, 最早出現日] */
export const GOODS: [ItemId, number, number, number][] = [
  ['seeds', 5, 14, 1], ['water', 4, 20, 1], ['bandage', 3, 20, 1], ['tape', 3, 22, 1], ['nails', 20, 22, 1], ['canned', 4, 24, 1], ['arrow', 20, 20, 1],
  ['small_bag', 1, 34, 1], ['repair_kit', 1, 28, 1], ['iron_bar', 4, 42, 1], ['medkit', 1, 40, 4], ['parts', 2, 44, 4], ['gunpowder', 5, 34, 4],
  ['ammo_9mm', 20, 48, 4], ['machete', 1, 80, 4], ['large_bag', 1, 100, 7], ['huge_bag', 1, 220, 10], ['shell', 12, 56, 7], ['helmet', 1, 90, 7], ['pistol', 1, 150, 7], ['plate_vest', 1, 170, 10],
  ['scrap_shot', 16, 14, 1], ['painkiller', 3, 36, 4], ['ammo_rifle', 8, 52, 7], ['smg', 1, 190, 10], ['rifle', 1, 230, 13],
];
function tokenOffers(day: number): Offer[] {
  const R = rng(day * 6151 + 29), out: Offer[] = [], goods = TOKEN_GOODS.filter((g) => g[3] <= day), buys = [...TOKEN_BUYS];
  while (out.length < 5) {
    const [get, getN, price] = goods.splice(Math.floor(R() * goods.length), 1)[0];
    out.push({ give: 'token', giveN: price, get, getN, stock: price > 30 ? 1 : irand(R, 1, 3) });
  }
  while (out.length < 7) {
    const [give, giveN, n] = buys.splice(Math.floor(R() * buys.length), 1)[0];
    out.push({ give, giveN, get: 'token', getN: n, stock: 2 });
  }
  return out;
}
/** 同一天的貨單固定，重新載入不會改變 */
export function tradeOffers(day: number): Offer[] {
  if (gamblerDay(day)) return tokenOffers(day);
  const R = rng(day * 7919 + 13), out: Offer[] = [], pool = GOODS.filter((g) => g[3] <= day);
  while (out.length < 6 && pool.length) {
    const [get, getN, price] = pool.splice(Math.floor(R() * pool.length), 1)[0];
    const wants = WANTS.filter((w) => (w[2] ?? 0) <= day).map(([id, v]) => ({ id, n: Math.ceil(price * 1.1 / v) })).filter((w) => w.id !== get && w.n >= 2 && w.n <= 40);
    const w = wants[Math.floor(R() * wants.length)];
    out.push({ give: w.id, giveN: w.n, get, getN, stock: price > 60 ? 1 : irand(R, 1, 3) });
  }
  return out;
}
export const tradeUsed = (s: SaveData, i: number) => (s.trade.day === dayOf(s.time) ? s.trade.used[i] ?? 0 : 0);
/** 與商人交易；付出的物品以背包加避難所的箱櫃合計，優先使用背包 */
export function doTrade(s: SaveData, i: number): string | null {
  if (!traderHere(s.time) && !gamblerHere(s.time)) return '商人已經離開了';
  const day = dayOf(s.time), o = tradeOffers(day)[i];
  if (!o) return '沒有這筆交易';
  if (tradeUsed(s, i) >= o.stock) return '已換完';
  const undo = snapshot(s);
  if (!pay(s, { [o.give]: o.giveN })) return `${item(o.give).name}不足`;
  if (giveItem(s, o.get, o.getN)) { undo(); return '背包已滿'; }
  if (s.trade.day !== day) Object.assign(s.trade, { day, used: [] });
  while (s.trade.used.length <= i) s.trade.used.push(0);
  s.trade.used[i]++; s.trade.total++;
  return null;
}
