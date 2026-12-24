import type { WorldId } from './world.ts';
import type { ItemId } from './items.ts';

export type Cost = Partial<Record<ItemId, number>>;
export type Station = 'hand' | 'workbench' | 'furnace' | 'campfire' | 'garden' | 'kitchen';
export interface Recipe {
  id: string;
  out: ItemId;
  n: number;
  cost: Cost;
  at: Station;
  lv: number;
  /** hand / workbench 為真實秒數；其他設施為遊戲分鐘 */
  time: number;
  /** 只在該世界觀開放 */
  world?: WorldId;
}
const r = (at: Station, lv: number, out: ItemId, n: number, time: number, cost: Cost): Recipe =>
  ({ id: `${at}:${out}`, at, lv, out, n, time, cost });

export const RECIPES: Recipe[] = [
  r('hand', 1, 'hatchet', 1, 1.5, { wood: 3, stone: 3 }),
  r('hand', 1, 'pickaxe', 1, 1.5, { wood: 3, stone: 3 }),
  r('hand', 1, 'spear', 1, 1.5, { wood: 5, stone: 1 }),
  r('hand', 1, 'rope', 1, 1, { fiber: 3 }),
  r('hand', 1, 'cloth', 1, 1, { fiber: 4 }),
  r('hand', 1, 'bandage', 1, 1.2, { cloth: 2 }),
  r('hand', 1, 'splint', 1, 1.5, { wood: 2, cloth: 1, rope: 1 }),
  r('hand', 1, 'antidote', 1, 1.5, { berries: 5, charcoal: 1, water: 1 }),
  r('hand', 1, 'herb_salve', 1, 1.5, { herb: 3, cloth: 1 }),
  { id: 'hand:herb_antidote', at: 'hand', lv: 1, out: 'antidote', n: 1, time: 1.5, cost: { herb: 2, water: 1 } },
  r('hand', 3, 'molotov', 1, 1.2, { empty_bottle: 1, alcohol: 1, cloth: 1 }),
  r('hand', 1, 'sandals', 1, 1.5, { fiber: 6, rope: 1 }),
  r('hand', 1, 'torch', 1, 1.2, { wood: 2, cloth: 1 }),
  r('hand', 1, 'cloth_gloves', 1, 1.5, { cloth: 2, fiber: 3 }),
  r('hand', 2, 'cloth_cap', 1, 1.5, { cloth: 3 }),
  r('hand', 2, 'cloth_shirt', 1, 2, { cloth: 5, rope: 1 }),
  r('hand', 2, 'small_bag', 1, 2, { cloth: 5, rope: 3 }),
  r('hand', 2, 'arrow', 6, 1.5, { wood: 2, stone: 1, fiber: 2 }),
  r('hand', 1, 'fishing_rod', 1, 2, { wood: 4, rope: 2 }),
  r('hand', 1, 'bait', 3, 1, { raw_meat: 1 }),
  r('workbench', 1, 'plank', 1, 0.8, { wood: 2 }),
  r('workbench', 2, 'brick', 1, 0.8, { stone: 2 }),
  r('workbench', 2, 'leather', 1, 1.5, { hide: 1, charcoal: 1 }),
  r('workbench', 2, 'bow', 1, 2.5, { plank: 4, rope: 3 }),
  r('workbench', 2, 'wood_shield', 1, 2.5, { plank: 5, rope: 2 }),
  r('workbench', 5, 'pet_vest', 1, 3, { leather: 6, rope: 3 }),
  r('workbench', 11, 'pet_plate', 1, 4, { iron_bar: 10, leather: 5, parts: 3 }),
  r('workbench', 3, 'gas_mask', 1, 3, { cloth: 4, charcoal: 6, tape: 2, scrap: 3 }),
  r('workbench', 2, 'fur_cap', 1, 2.5, { hide: 2, cloth: 2 }),
  r('workbench', 3, 'fur_coat', 1, 3, { hide: 6, cloth: 4, rope: 2 }),
  r('workbench', 3, 'nails', 10, 1.5, { iron_bar: 1 }),
  r('workbench', 3, 'nail_bat', 1, 2.5, { plank: 4, nails: 10 }),
  r('workbench', 3, 'repair_kit', 1, 2, { scrap: 3, tape: 1, cloth: 1 }),
  r('workbench', 3, 'pipe_pistol', 1, 3, { scrap: 6, wood: 3, tape: 1 }),
  r('workbench', 3, 'scrap_shot', 8, 1.5, { scrap: 1, charcoal: 1 }),
  r('workbench', 4, 'iron_hatchet', 1, 2.5, { iron_bar: 4, plank: 2 }),
  r('workbench', 4, 'iron_pickaxe', 1, 2.5, { iron_bar: 4, plank: 2 }),
  r('workbench', 4, 'iron_spear', 1, 2.5, { iron_bar: 3, plank: 3, rope: 1 }),
  r('workbench', 5, 'iron_rod', 1, 2.5, { iron_bar: 3, rope: 4 }),
  r('workbench', 6, 'iron_sword', 1, 3, { iron_bar: 9, leather: 2 }),
  r('workbench', 7, 'iron_hammer', 1, 3.5, { iron_bar: 14, plank: 4, leather: 2 }),
  r('workbench', 8, 'battle_axe', 1, 3.5, { iron_bar: 12, plank: 4, leather: 3 }),
  r('workbench', 9, 'steel_hatchet', 1, 4, { iron_hatchet: 1, iron_bar: 10, charcoal: 8, leather: 1 }),
  r('workbench', 9, 'steel_pickaxe', 1, 4, { iron_pickaxe: 1, iron_bar: 10, charcoal: 8, leather: 1 }),
  r('workbench', 4, 'leather_vest', 1, 3, { leather: 5, rope: 2 }),
  r('workbench', 4, 'boots', 1, 2.5, { leather: 3, rope: 2 }),
  r('workbench', 4, 'leather_cap', 1, 2.5, { leather: 2, rope: 1 }),
  r('workbench', 7, 'steel_boots', 1, 3, { leather: 3, iron_bar: 5 }),
  r('workbench', 4, 'leather_gloves', 1, 2.5, { leather: 3, rope: 1 }),
  r('workbench', 5, 'machete', 1, 3, { iron_bar: 6, leather: 1, tape: 1 }),
  r('workbench', 5, 'large_bag', 1, 3, { leather: 6, cloth: 6, rope: 4 }),
  r('workbench', 8, 'huge_bag', 1, 4, { leather: 12, cloth: 10, rope: 8, iron_bar: 4 }),
  r('workbench', 12, 'tactical_bag', 1, 5, { leather: 20, cloth: 16, rope: 10, iron_bar: 8, parts: 6 }),
  r('workbench', 15, 'dimension_bag', 1, 8, { tactical_bag: 1, token: 200, keycard: 2, parts: 20, iron_bar: 20 }),
  r('workbench', 5, 'medkit', 1, 2.5, { bandage: 3, cloth: 2, tape: 1 }),
  { id: 'workbench:medkit2', at: 'workbench', lv: 3, out: 'medkit', n: 1, time: 2.5, cost: { alcohol: 1, bandage: 2 } },
  r('workbench', 5, 'farm_robot', 1, 5, { parts: 4, iron_bar: 6, scrap: 6, tape: 2 }),
  r('workbench', 3, 'whetstone', 1, 2, { stone: 10, leather: 1 }),
  r('workbench', 5, 'scope', 1, 3, { iron_bar: 3, parts: 2, empty_bottle: 1 }),
  r('workbench', 6, 'silencer', 1, 3, { iron_bar: 4, parts: 1, cloth: 3 }),
  r('workbench', 6, 'ext_mag', 1, 3, { scrap: 6, parts: 2, tape: 1 }),
  r('workbench', 7, 'ruby2', 1, 2, { ruby1: 3, token: 10 }),
  r('workbench', 10, 'ruby3', 1, 2, { ruby2: 3, token: 40 }),
  r('workbench', 7, 'sapphire2', 1, 2, { sapphire1: 3, token: 10 }),
  r('workbench', 10, 'sapphire3', 1, 2, { sapphire2: 3, token: 40 }),
  r('workbench', 7, 'emerald2', 1, 2, { emerald1: 3, token: 10 }),
  r('workbench', 10, 'emerald3', 1, 2, { emerald2: 3, token: 40 }),
  r('workbench', 7, 'topaz2', 1, 2, { topaz1: 3, token: 10 }),
  r('workbench', 10, 'topaz3', 1, 2, { topaz2: 3, token: 40 }),
  r('workbench', 7, 'amethyst2', 1, 2, { amethyst1: 3, token: 10 }),
  r('workbench', 10, 'amethyst3', 1, 2, { amethyst2: 3, token: 40 }),
  r('workbench', 5, 'gunpowder', 2, 1.5, { charcoal: 2, stone: 2 }),
  r('workbench', 4, 'decoy', 2, 1.5, { scrap: 2, parts: 1, tape: 1 }),
  r('workbench', 6, 'grenade', 2, 2, { iron_bar: 1, gunpowder: 3, scrap: 1 }),
  r('workbench', 6, 'helmet', 1, 3, { iron_bar: 5, leather: 2 }),
  r('workbench', 6, 'ammo_9mm', 8, 2, { iron_bar: 1, gunpowder: 1 }),
  r('workbench', 6, 'pistol', 1, 4, { parts: 5, iron_bar: 6, tape: 2 }),
  r('workbench', 6, 'iron_shield', 1, 3, { iron_bar: 7, plank: 2, leather: 2 }),
  r('workbench', 7, 'combat_gloves', 1, 3, { leather: 4, iron_bar: 3, cloth: 2 }),
  r('workbench', 7, 'plate_vest', 1, 4, { iron_bar: 10, leather: 4 }),
  r('workbench', 7, 'shell', 5, 2, { iron_bar: 1, gunpowder: 2, cloth: 1 }),
  r('workbench', 7, 'smg', 1, 4, { parts: 8, iron_bar: 8, tape: 3 }),
  r('workbench', 8, 'ammo_rifle', 5, 2, { iron_bar: 1, gunpowder: 2 }),
  r('workbench', 9, 'rifle', 1, 4, { parts: 10, iron_bar: 12, plank: 4 }),
  // 世界觀專屬
  { ...r('workbench', 3, 'energy_cell', 10, 2, { scrap: 2, charcoal: 1 }), world: 'tech' },
  { ...r('workbench', 6, 'plasma_rifle', 1, 6, { energy_cell: 30, parts: 8, iron_bar: 8, tape: 2 }), world: 'tech' },
  { ...r('workbench', 3, 'mana_crystal', 10, 2, { stone: 3, fiber: 4 }), world: 'magic' },
  { ...r('workbench', 6, 'star_staff', 1, 6, { mana_crystal: 30, plank: 8, leather: 3, iron_bar: 4 }), world: 'magic' },
  // 傳說武器
  r('workbench', 12, 'storm_bow', 1, 8, { blueprint: 8, bow: 1, parts: 10, iron_bar: 10, rope: 6 }),
  r('workbench', 12, 'blood_blade', 1, 8, { blueprint: 8, machete: 1, iron_bar: 15, leather: 8, medkit: 3 }),
  r('workbench', 13, 'quake_hammer', 1, 8, { blueprint: 10, iron_bar: 20, stone: 40, leather: 6 }),
  r('workbench', 14, 'dragon_shotgun', 1, 8, { blueprint: 12, shotgun: 1, parts: 14, gunpowder: 20 }),
  r('workbench', 14, 'frost_smg', 1, 8, { blueprint: 12, smg: 1, parts: 16, alcohol: 8 }),
  r('workbench', 15, 'judge_rifle', 1, 8, { blueprint: 15, rifle: 1, parts: 20, iron_bar: 20 }),
  r('workbench', 8, 'shotgun', 1, 4, { parts: 9, iron_bar: 10, plank: 4 }),
  r('campfire', 1, 'cooked_meat', 1, 20, { raw_meat: 1, wood: 1 }),
  r('campfire', 1, 'cooked_fish', 1, 20, { raw_fish: 1, wood: 1 }),
  { id: 'campfire:mackerel', at: 'campfire', lv: 1, out: 'cooked_fish', n: 1, time: 20, cost: { mackerel: 1, wood: 1 } },
  r('campfire', 1, 'grilled_squid', 1, 20, { squid: 1, wood: 1 }),
  r('campfire', 1, 'water', 1, 15, { dirty_water: 1, wood: 1 }),
  r('campfire', 1, 'grilled_corn', 1, 20, { corn: 2, wood: 1 }),
  r('campfire', 1, 'baked_potato', 1, 20, { potato: 2, wood: 1 }),
  r('kitchen', 1, 'grilled_corn', 2, 20, { corn: 3, wood: 1 }),
  r('kitchen', 1, 'baked_potato', 2, 20, { potato: 3, wood: 1 }),
  r('kitchen', 2, 'herb_tea', 1, 20, { herb: 2, water: 1, wood: 1 }),
  r('kitchen', 2, 'corn_soup', 1, 30, { corn: 3, potato: 1, water: 1, wood: 1 }),
  r('kitchen', 3, 'tomato_stew', 1, 35, { raw_meat: 1, tomato: 3, water: 1, wood: 1 }),
  r('kitchen', 3, 'herb_steak', 1, 30, { raw_meat: 2, herb: 1, potato: 1, wood: 1 }),
  r('kitchen', 6, 'farm_feast', 1, 60, { raw_meat: 2, corn: 2, tomato: 2, potato: 2, carrot: 2, herb: 1, water: 1, wood: 2 }),
  r('kitchen', 1, 'cooked_meat', 2, 20, { raw_meat: 2, wood: 1 }),
  r('kitchen', 1, 'cooked_fish', 2, 20, { raw_fish: 2, wood: 1 }),
  { id: 'kitchen:mackerel', at: 'kitchen', lv: 1, out: 'cooked_fish', n: 2, time: 20, cost: { mackerel: 2, wood: 1 } },
  r('kitchen', 1, 'grilled_squid', 2, 20, { squid: 2, wood: 1 }),
  r('kitchen', 1, 'water', 2, 15, { dirty_water: 2, wood: 1 }),
  r('kitchen', 2, 'veggie_soup', 1, 25, { carrot: 3, water: 1, wood: 1 }),
  r('kitchen', 2, 'stew', 1, 35, { raw_meat: 1, carrot: 2, water: 1, wood: 1 }),
  r('kitchen', 2, 'seafood_soup', 1, 35, { squid: 1, mackerel: 1, water: 1, wood: 1 }),
  r('kitchen', 2, 'steamed_grouper', 1, 30, { grouper: 1, water: 1, wood: 1 }),
  r('kitchen', 3, 'sashimi', 1, 20, { tuna: 1, carrot: 1 }),
  { id: 'kitchen:crucian', at: 'kitchen', lv: 1, out: 'cooked_fish', n: 2, time: 20, cost: { crucian: 2, wood: 1 } },
  r('kitchen', 1, 'bread', 2, 25, { wheat: 3, wood: 1 }),
  r('kitchen', 1, 'grilled_saury', 2, 20, { saury: 2, wood: 1 }),
  r('kitchen', 2, 'onigiri', 2, 20, { rice: 2, wood: 1 }),
  r('kitchen', 2, 'kimchi', 2, 30, { cabbage: 3, chili: 1 }),
  r('kitchen', 2, 'pumpkin_soup', 1, 30, { pumpkin: 1, water: 1, wood: 1 }),
  r('kitchen', 2, 'braised_crucian', 1, 25, { crucian: 2, chili: 1, wood: 1 }),
  r('kitchen', 2, 'sweet_carp', 1, 30, { carp: 1, tomato: 2, wood: 1 }),
  r('kitchen', 3, 'smoked_trout', 2, 40, { trout: 2, charcoal: 1 }),
  r('kitchen', 3, 'shrimp_rice', 1, 25, { river_shrimp: 3, rice: 2, wood: 1 }),
  r('kitchen', 3, 'takoyaki', 2, 25, { octopus: 1, wheat: 2, wood: 1 }),
  r('kitchen', 3, 'strawberry_jam', 1, 30, { strawberry: 4, empty_bottle: 1, wood: 1 }),
  r('kitchen', 4, 'catfish_pot', 1, 35, { catfish: 1, chili: 2, cabbage: 1, water: 1, wood: 1 }),
  r('kitchen', 4, 'hotpot', 1, 40, { raw_meat: 2, cabbage: 2, chili: 2, water: 1, wood: 1 }),
  r('kitchen', 5, 'eel_rice', 1, 35, { eel: 1, rice: 3, charcoal: 1 }),
  r('kitchen', 5, 'puffer_pot', 1, 40, { puffer: 1, cabbage: 2, water: 1, wood: 1 }),
  r('kitchen', 6, 'lobster_feast', 1, 45, { lobster: 1, herb: 1, potato: 2, wood: 1 }),
  r('kitchen', 3, 'jerky', 2, 40, { raw_meat: 2, charcoal: 1 }),
  r('furnace', 1, 'charcoal', 1, 15, { wood: 2 }),
  r('furnace', 2, 'iron_bar', 1, 25, { iron_ore: 2, wood: 1 }),
  { id: 'furnace:scrap', at: 'furnace', lv: 2, out: 'iron_bar', n: 1, time: 25, cost: { scrap: 2, wood: 1 } },
  r('garden', 1, 'carrot', 3, 240, { seeds: 1 }),
  r('garden', 1, 'corn', 4, 300, { seeds: 1 }),
  r('garden', 1, 'tomato', 4, 270, { seeds: 1 }),
  r('garden', 1, 'potato', 4, 300, { seeds: 1 }),
  r('garden', 1, 'wheat', 5, 300, { seeds: 1 }),
  r('garden', 2, 'cabbage', 3, 270, { seeds: 1 }),
  r('garden', 2, 'herb', 2, 240, { seeds: 1 }),
  r('garden', 3, 'rice', 5, 330, { seeds: 1 }),
  r('garden', 3, 'chili', 4, 270, { seeds: 1 }),
  r('garden', 4, 'strawberry', 5, 270, { seeds: 1 }),
  r('garden', 4, 'pumpkin', 2, 360, { seeds: 1 }),
];
export const recipeById = new Map(RECIPES.map((x) => [x.id, x]));

export type BuildType = 'floor' | 'wall' | 'door' | 'workbench' | 'campfire' | 'chest' | 'furnace' | 'rain' | 'garden' | 'bed' | 'spikes'
  | 'turret' | 'robot' | 'recycler' | 'kitchen' | 'cabinet' | 'table' | 'chair' | 'lamp' | 'rug';
export interface BuildDef {
  name: string; icon: string; kind: 'floor' | 'edge' | 'furniture';
  group: '結構' | '設施' | '家具';
  /** 儲存格數 */
  slots?: number;
  /** 儲物升級：每級的格數、單格堆疊倍率、材料與等級需求 */
  storage?: { slots: number; mul: number; cost: Cost; lv: number }[];
  /** 純擺設，不能互動 */
  decor?: boolean;
  /** 拆除時退回全部材料（以成品放置的設施） */
  fullRefund?: boolean;
  cost: Cost; lv: number; hp: number; upgrade?: Cost; solid: boolean; desc: string;
}
export const BUILDS: Record<BuildType, BuildDef> = {
  floor: { name: '地板', icon: '🟫', kind: 'floor', group: '結構', cost: { wood: 3 }, lv: 1, hp: 100, upgrade: { brick: 3 }, solid: false, desc: '牆與門必須緊鄰地板。' },
  wall: { name: '牆壁', icon: '🧱', kind: 'edge', group: '結構', cost: { wood: 5 }, lv: 1, hp: 120, upgrade: { brick: 5 }, solid: true, desc: '擋住喪屍，但會被打壞。' },
  door: { name: '門', icon: '🚪', kind: 'edge', group: '結構', cost: { wood: 7 }, lv: 1, hp: 100, upgrade: { brick: 4, iron_bar: 1 }, solid: true, desc: '按 E 開關。' },
  workbench: { name: '工作台', icon: '🛠️', kind: 'furniture', group: '設施', slots: 1, cost: { wood: 10, stone: 4 }, lv: 1, hp: 150, solid: true, desc: '解鎖進階製作。有 1 格儲存空間，背包滿時成品會放在這裡。' },
  campfire: { name: '營火', icon: '🔥', kind: 'furniture', group: '設施', cost: { wood: 4, stone: 5 }, lv: 1, hp: 80, solid: true, desc: '烤肉、煮沸髒水、夜間照明。' },
  chest: { name: '儲物箱', icon: '📦', kind: 'furniture', group: '家具', slots: 20, storage: [
    { slots: 30, mul: 2, cost: { plank: 8, nails: 8 }, lv: 3 },
    { slots: 40, mul: 3, cost: { iron_bar: 6, parts: 2 }, lv: 6 },
  ], cost: { wood: 12 }, lv: 1, hp: 150, solid: true, desc: '20 格儲存空間，可升級。' },
  furnace: { name: '熔爐', icon: '🏭', kind: 'furniture', group: '設施', slots: 1, cost: { stone: 20, wood: 6 }, lv: 2, hp: 200, solid: true, desc: '冶煉鐵錠與木炭。有 1 格儲存空間，成品會自動放進去。' },
  spikes: { name: '尖刺陷阱', icon: '🔺', kind: 'furniture', group: '結構', cost: { wood: 8, rope: 1 }, lv: 2, hp: 60, solid: false, desc: '踩上去的喪屍會受傷。' },
  garden: { name: '菜圃', icon: '🌱', kind: 'furniture', group: '設施', cost: { wood: 8, fiber: 6 }, lv: 2, hp: 80, solid: false, desc: '播下種子，種出胡蘿蔔。' },
  robot: { name: '農作機器人', icon: '🤖', kind: 'furniture', group: '設施', slots: 5, fullRefund: true, cost: { farm_robot: 1 }, lv: 5, hp: 160, solid: true, desc: '自動替 3 格內的菜圃播種與收成，作物放進儲物箱。先在工作台製作。' },
  recycler: { name: '物品分解機', icon: '♻️', kind: 'furniture', group: '設施', slots: 6, cost: { iron_bar: 6, scrap: 8, plank: 4 }, lv: 4, hp: 200, solid: true, desc: '把不要的武器、裝備與製作品拆回材料，最多退回一半。' },
  turret: { name: '自動砲塔', icon: '🔫', kind: 'furniture', group: '設施', slots: 6, cost: { iron_bar: 8, parts: 4, scrap: 8 }, lv: 6, hp: 260, solid: true, desc: '自動射擊附近的喪屍，要放入 9mm 子彈。' },
  bed: { name: '床', icon: '🛏️', kind: 'furniture', group: '家具', cost: { plank: 6, cloth: 5 }, lv: 2, hp: 100, solid: true, desc: '睡過夜晚並恢復體力；每位倖存者也需要一張。' },
  rain: { name: '集雨器', icon: '🛢️', kind: 'furniture', group: '設施', cost: { plank: 8, cloth: 4 }, lv: 3, hp: 100, solid: true, desc: '自動收集乾淨的水，可先放入一排空瓶，裝滿後直接取出。' },
  kitchen: { name: '廚房', icon: '🍳', kind: 'furniture', group: '設施', cost: { stone: 12, wood: 10 }, lv: 1, hp: 180, solid: true, desc: '一次烤兩份肉、煮兩瓶水，還能做燉肉、湯和肉乾。' },
  cabinet: { name: '大櫃子', icon: '🗄️', kind: 'furniture', group: '家具', slots: 30, storage: [
    { slots: 40, mul: 2, cost: { plank: 12, nails: 12 }, lv: 4 },
    { slots: 50, mul: 3, cost: { iron_bar: 9, parts: 3 }, lv: 7 },
  ], cost: { plank: 12, nails: 10 }, lv: 3, hp: 220, solid: true, desc: '30 格儲存空間，可升級。' },
  table: { name: '餐桌', icon: '🍽️', kind: 'furniture', group: '家具', decor: true, cost: { wood: 8 }, lv: 1, hp: 80, solid: true, desc: '擺設。' },
  chair: { name: '椅子', icon: '🪑', kind: 'furniture', group: '家具', decor: true, cost: { wood: 4 }, lv: 1, hp: 50, solid: true, desc: '擺設。' },
  lamp: { name: '立燈', icon: '🏮', kind: 'furniture', group: '家具', decor: true, cost: { wood: 3, cloth: 1, charcoal: 1 }, lv: 1, hp: 40, solid: true, desc: '夜間照明。' },
  rug: { name: '地毯', icon: '🟥', kind: 'furniture', group: '家具', decor: true, cost: { cloth: 4 }, lv: 1, hp: 40, solid: false, desc: '擺設，可以走過。' },
};
