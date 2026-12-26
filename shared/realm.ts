import type { ItemId } from './items.ts';
import type { MysteryId } from './job.ts';
import type { Bag, SaveData, ZoneState } from './save.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 異世界：野外隨機出現的傳送門。這個檔案只放資料與狀態，地圖產生與獎勵在 realmmap.ts */
export type RealmGrade = 'D' | 'C' | 'B' | 'A' | 'S';
export interface GradeDef {
  color: string; hue: string; /** 建議等級 */ lv: number; /** 入口開放的遊戲小時 */ hours: number; /** 分房間時的房間數 */ rooms: number;
  /** 一般敵人與首領的生命、傷害倍率 */ hp: number; boss: number; dmg: number; /** 寶箱沿用的關卡難度 */ tier: number;
  /** 最高級的威壓：一般敵人與首領的移速、攻擊間隔倍率，首領招式冷卻倍率，與玩家減傷上限 */ press?: { foe: { fast: number; cd: number }; lord: { fast: number; cd: number }; move: number; guard: number };
}
export const REALM_GRADES: Record<RealmGrade, GradeDef> = {
  D: { color: '#b4bac0', hue: '灰', lv: 3, hours: 12, rooms: 3, hp: 1, boss: 1, dmg: 0.9, tier: 1 },
  C: { color: '#5fd07a', hue: '綠', lv: 6, hours: 10, rooms: 3, hp: 1.35, boss: 1.7, dmg: 1.1, tier: 1 },
  B: { color: '#4f9bff', hue: '藍', lv: 10, hours: 8, rooms: 4, hp: 1.9, boss: 2.9, dmg: 1.35, tier: 2 },
  A: { color: '#b56bff', hue: '紫', lv: 15, hours: 6, rooms: 5, hp: 2.7, boss: 4.4, dmg: 1.65, tier: 2 },
  S: { color: '#ffc93a', hue: '金', lv: 20, hours: 5, rooms: 6, hp: 6, boss: 15, dmg: 3, tier: 3, press: { foe: { fast: 1.25, cd: 0.75 }, lord: { fast: 1.25, cd: 0.75 }, move: 0.6, guard: 0.65 } },
};
export const GRADE_IDS = Object.keys(REALM_GRADES) as RealmGrade[];
export const gradeRank = (g: RealmGrade) => GRADE_IDS.indexOf(g);

export type RealmId = 'xian' | 'war' | 'dead' | 'ember';
/** 隱藏任務：spare 不殺某個敵人、relic 找齊三件遺物 */
export type SecretId = 'spare' | 'relic';
export interface RealmDef {
  name: string; icon: string; color: string; desc: string; foes: [EnemyType, number][]; bosses: EnemyType[]; boss: string;
  job: MysteryId; gear: ItemId; relic: string; /** 不該殺的敵人 */ mercy: EnemyType; mercyName: string; clue: Record<SecretId, string>;
}
export const REALMS: Record<RealmId, RealmDef> = {
  xian: {
    name: '修仙界', icon: '⛰️', color: '#8fe0c8', desc: '雲海上的破敗山門。飛昇失敗的修士，如今只剩執念在揮劍。', foes: [['jiangshi', 5], ['swordling', 4], ['talisman', 3]], bosses: ['fallen'], boss: '墮仙劍尊',
    job: 'immortal', gear: 'azure_sword', relic: '斷劍', mercy: 'swordling', mercyName: '迷途的小師弟',
    clue: { spare: '「師尊入魔那夜，最小的弟子仍守在山門前。他早已認不得人，但他的劍從未染血。後來者啊，留他一命，他會記得回家的路。」', relic: '「三位師兄折劍於此，不肯隨師尊墮落。把斷劍一一尋回，再去見他，他或許會想起自己是誰。」' },
  },
  war: {
    name: '古代戰場', icon: '🏯', color: '#e0a86a', desc: '黃沙下的戰鼓還沒停。打輸的與打贏的，都不知道仗已經結束了。', foes: [['terracotta', 5], ['archer', 3], ['cavalry', 2]], bosses: ['wargod'], boss: '不死戰神',
    job: 'warlord', gear: 'army_halberd', relic: '虎符殘片', mercy: 'terracotta', mercyName: '放下軍旗的老兵',
    clue: { spare: '「軍中有一老卒，奉命死守，卻把軍旗插在地上，說他只想回鄉。若你見到他舉著空手衝來，那不是殺意，是舊令難違。」', relic: '「虎符碎作三片，散在陣中。三片合一，將軍才肯承認這場仗打完了。」' },
  },
  dead: {
    name: '亡靈世界', icon: '💀', color: '#9d8ce0', desc: '沒有白天的墓原。巫妖王把每一個死者的名字都寫進同一本冊子。', foes: [['skeleton', 6], ['ghoul', 4], ['wraith', 3]], bosses: ['lich'], boss: '巫妖王',
    job: 'necro', gear: 'soul_scythe', relic: '引魂燈', mercy: 'wraith', mercyName: '找不到墓的亡魂',
    clue: { spare: '「有個孩子的名字沒有寫進冊子裡，所以巫妖王管不住他。他只會跟著活人走，用唯一會的方式打招呼。別滅了他。」', relic: '「引魂燈共有三盞，亮著，亡者就記得路。燈滅之後，這裡再也沒有人離開過。把它們帶到王座前。」' },
  },
  ember: {
    name: '冰與火', icon: '🌋', color: '#ff9a5a', desc: '一半是冰川，一半是火海。雙龍各守一邊，從不讓對方越界。', foes: [['frostling', 5], ['cinder', 5], ['golem', 2]], bosses: ['pyro', 'cryo'], boss: '冰火雙龍',
    job: 'dragoon', gear: 'dragon_lance', relic: '龍鱗', mercy: 'cinder', mercyName: '還沒長角的龍裔',
    clue: { spare: '「雙龍為了爭奪一個孩子而開戰，最後誰也沒贏。那孩子身上同時有冰與火，見人就咬，只因為牠很怕。」', relic: '「冰與火交界處落下三枚龍鱗，那是牠們還是同伴時換給彼此的。握著鱗片的人，龍會聽他說話。」' },
  },
};
export const REALM_IDS = Object.keys(REALMS) as RealmId[];
export const realmFor = (t: EnemyType) => REALM_IDS.find((w) => REALMS[w].bosses.includes(t) || REALMS[w].foes.some((f) => f[0] === t));
export const realmOfJob = (j: MysteryId) => REALM_IDS.find((w) => REALMS[w].job === j)!;

/** 命運：非常好或非常壞；機會：小而穩定。只在這趟異世界有效 */
export interface LuckDef { name: string; icon: string; kind: 'fate' | 'chance'; good: boolean; text: string; stats: Record<string, number> }
export const LUCKS = {
  might: { name: '天命加身', icon: '⚡', kind: 'fate', good: true, text: '近戰、弓與槍械傷害 +60%', stats: { melee: 0.6, ranged: 0.6 } },
  golden: { name: '不壞金身', icon: '🛡️', kind: 'fate', good: true, text: '受到的傷害 −40%，生命上限 +40', stats: { guard: 0.4, vitality: 40 } },
  fortune: { name: '鴻運當頭', icon: '🌠', kind: 'fate', good: true, text: '打倒首領的代幣與寶石加倍，移動速度 +10%', stats: { swift: 0.1 } },
  demon: { name: '心魔纏身', icon: '🌑', kind: 'fate', good: false, text: '近戰、弓與槍械傷害 −35%', stats: { melee: -0.35, ranged: -0.35 } },
  brittle: { name: '護體破碎', icon: '💔', kind: 'fate', good: false, text: '受到的傷害 +50%', stats: { guard: -0.5 } },
  wither: { name: '氣血衰敗', icon: '🥀', kind: 'fate', good: false, text: '生命上限 −40，移動速度 −10%', stats: { vitality: -40, swift: -0.1 } },
  edge: { name: '磨刀', icon: '🗡️', kind: 'chance', good: true, text: '近戰、弓與槍械傷害 +12%', stats: { melee: 0.12, ranged: 0.12 } },
  ward: { name: '護符', icon: '📿', kind: 'chance', good: true, text: '受到的傷害 −10%', stats: { guard: 0.1 } },
  spring: { name: '靈泉', icon: '💧', kind: 'chance', good: true, text: '生命上限 +20，並立即補滿生命', stats: { vitality: 20 } },
  breeze: { name: '順風', icon: '🍃', kind: 'chance', good: true, text: '移動速度 +8%，開新箱子時 +30% 機率多一份物資', stats: { swift: 0.08, scavenge: 0.3 } },
} satisfies Record<string, LuckDef>;
export type LuckId = keyof typeof LUCKS;
export const LUCK_IDS = Object.keys(LUCKS) as LuckId[];

/** 正在開放的傳送門與裡面的進度 */
export interface Realm {
  id: number; g: RealmGrade; w: RealmId; /** 出現的地圖 */ z: ZoneId; seed: number; /** 入口關閉的時間；人在裡面時會往後延 */ until: number;
  /** 1 為一張地圖直達首領 */ rooms: number; /** 目前的房間 */ d: number; floors: Record<string, ZoneState>;
  entered?: true; won?: true; /** 祭壇用過了 */ altar?: true; luck?: LuckId;
  /** 魚池已經釣了幾次 */ fished?: number;
  secret?: SecretId; relics: number[]; /** 不該殺的敵人已經倒下 */ slain?: true; /** 已提醒快要關閉 */ warned?: true; /** 隱藏任務的獎勵已經給過 */ paid?: true;
  /** 不是目前這座時，留在裡面的物品先收在這裡 */ bags?: Bag[];
}
export interface RealmLog { /** 下一座傳送門最早出現的時間 */ next: number; /** 目前這座：人在裡面，或人在它所在的地圖 */ now?: Realm; /** 其他同時開著的傳送門 */ more?: Realm[]; /** 已解鎖的神秘職業 */ jobs: MysteryId[]; clear: Partial<Record<RealmGrade, number>>; /** 異界主的報復：1 已得知，2 已經來襲過 */ hunt?: 1 | 2 }
export const REALM_LV = 3;
/** 舊存檔沒有這個欄位；第一座約 3 小時後出現 */
export const realmLog = (s: SaveData): RealmLog => (s.realm ??= { next: s.time + 180, jobs: [], clear: {} });
/** 同時最多開幾座傳送門 */
export const GATES = 3;
/** 所有開著的傳送門，目前這座在最前面 */
export const gatesOpen = (s: SaveData): Realm[] => [...(s.realm?.now ? [s.realm.now] : []), ...(s.realm?.more ?? [])];
/** 還有沒撿的遺物留在這座傳送門裡 */
export const gateCorpse = (s: SaveData, g: Realm) => (g === s.realm?.now ? s.bags.some((b) => b.zone === 'realm' && b.corpse) : !!g.bags?.some((b) => b.corpse));
export const inRealm = (s: SaveData) => s.player.zone === 'realm';
export const unlocked = (s: SaveData, j: MysteryId) => !!s.realm?.jobs.includes(j);
/** 命運或機會的加成；只有人在異世界時有效 */
export function realmBonus(s: SaveData, stat: string): number {
  const id = s.player.zone === 'realm' ? s.realm?.now?.luck : undefined;
  return id ? (LUCKS[id] as LuckDef).stats[stat] ?? 0 : 0;
}
/** 隱藏任務是否達成；打倒首領時結算 */
export const secretDone = (r: Realm) => r.secret === 'spare' ? !r.slain : r.secret === 'relic' ? r.relics.length >= 3 : false;
export const clears = (s: SaveData) => Object.values(s.realm?.clear ?? {}).reduce((a, b) => a + b, 0);
/** 通關超過這個次數，異界主就會發現入侵失敗的源頭在你這裡 */
export const HUNT_AFTER = 6;
export const hunted = (s: SaveData) => clears(s) > HUNT_AFTER;
/** 倒下時效果消失，祭壇不會重置 */
export const fallRealm = (s: SaveData) => { const now = s.realm?.now; if (now) { delete now.luck; now.d = 1; } };
