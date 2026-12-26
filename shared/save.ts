import { validBeds } from './beds.ts';
import type { ItemId } from './items.ts';
import { validLearned } from './learn.ts';
import { validGops, validGuild } from './guild.ts';
import type { GuildMark, GuildOp } from './guild.ts';
import { validModes, validSouvenir } from './modes.ts';
import type { ModeId, ModeLog } from './modes.ts';
import { validEscort } from './escort.ts';
import type { EscortRun } from './escort.ts';
import { validAuto } from './line.ts';
import { validStable } from './mount.ts';
import type { Stable } from './mount.ts';
import { validBounty } from './bounty.ts';
import type { Bounties } from './bounty.ts';
import { validCross } from './crosstrade.ts';
import type { CrossLog } from './crosstrade.ts';
import { validSecrets } from './secret.ts';
import { POKER_MAX } from './poker.ts';
import { validPen } from './ranch.ts';
import type { Beast } from './ranch.ts';
import { validRail } from './shaft.ts';
import type { Rail } from './shaft.ts';
import { validSummon } from './summon.ts';
import type { SummonLog } from './summon.ts';
import { validPlans } from './plans.ts';
import type { Plan } from './plans.ts';
import { validPosts } from './homes.ts';
import type { Post } from './homes.ts';
import { validTag } from './tags.ts';
import type { BoxTag } from './tags.ts';
import { validGather } from './gather.ts';
import type { GatherId } from './gather.ts';
import { addStack, BASE_SLOTS, bagMul, capacity, HOTBAR, newStack, validSlot } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { isNook, stores } from './stock.ts';
import { validTier } from './tier.ts';
import { EQUIP_LENS, EQUIP_ORDER, item, RIGHT } from './items.ts';
import { BUILDS, recipeById } from './recipes.ts';
import type { BuildType } from './recipes.ts';
import { validYard } from './yard.ts';
import { validFights } from './fights.ts';
import { validWho } from './shelf.ts';
import type { Figure } from './shelf.ts';
import type { FightNote } from './fights.ts';
import type { Brew, Tree } from './yard.ts';
import { validAlts, validArms } from './armsman.ts';
import { validWeak } from './weak.ts';
import { validCharm } from './charms.ts';
import { validAcad } from './tomes.ts';
import type { Academy } from './tomes.ts';
import type { CharmState } from './charms.ts';
import { validTrail } from './trail.ts';
import type { TrailId } from './trail.ts';
import { validBuzz, validTalk } from './chat.ts';
import type { Buzz, BuzzKind } from './chat.ts';
import { validMood } from './mood.ts';
import type { ArmKind } from './armsman.ts';
import { validCrewLv } from './crewlv.ts';
import { validCamp } from './camp.ts';
import { ENEMIES, ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';
import { validKennel, validPet } from './events.ts';
import { validHatch } from './nest.ts';
import type { Hatch } from './nest.ts';
import type { Horde, Pet, PetKind } from './events.ts';
import { validFollow, validKit } from './follow.ts';
import type { Follow, Kit } from './follow.ts';
import { validDep } from './put.ts';
import type { Deposits } from './put.ts';
import { validSign } from './sign.ts';
import { CELLAR_END } from './cellar.ts';
import { validPower } from './power.ts';
import { validWar } from './war.ts';
import type { War } from './war.ts';
import type { Sign } from './sign.ts';
import { keepQuests } from './quests.ts';
import type { Quests } from './quests.ts';
import { advFrom, newAdv, validAdv } from './adventure.ts';
import type { Adv } from './adventure.ts';
import type { Worker } from './crew.ts';
import { isBeast, validRoster } from './beast.ts';
import { validGear } from './crewgear.ts';
import type { TdRecord } from './td.ts';
import { validGene } from './gene.ts';
import type { GeneState } from './gene.ts';
import { newTalent, validTalent } from './talent.ts';
import type { TalentState } from './talent.ts';
import { isJob, POWERS } from './job.ts';
import type { JobId } from './job.ts';
import { validEvent } from './happen.ts';
import { validStall } from './stall.ts';
import type { Stall } from './stall.ts';
import { validRoad } from './roadside.ts';
import type { RoadState } from './roadside.ts';
import { validEnds, validPlot } from './plot.ts';
import type { PlotId, PlotState } from './plot.ts';
import { validFest } from './festival.ts';
import type { FestState } from './festival.ts';
import { validWeekly } from './weekly.ts';
import { validRaid } from './raid.ts';
import { validRush } from './rush.ts';
import { validDeals } from './market.ts';
import { validRogue } from './rogue.ts';
import { validUnique } from './unique.ts';
import type { UniqueState } from './unique.ts';
import type { RogueRecord } from './rogue.ts';
import type { Deal } from './market.ts';
import type { RaidGot } from './raid.ts';
import { validLook } from './look.ts';
import { validPaint } from './paint.ts';
import type { LookState } from './look.ts';
import { upgradeAfter, validAfter } from './after.ts';
import type { After } from './after.ts';
import { validBond } from './bond.ts';
import type { Bond, BondId } from './bond.ts';
import type { Happening } from './happen.ts';
import { BRANCHES, isBranch } from './branch.ts';
import type { BranchId } from './branch.ts';
import { validMastery } from './mastery.ts';
import { tidyTree, validTree } from './jobtree.ts';
import type { JobTree } from './jobtree.ts';
import { ULT2, ultCost, validUlts } from './perks.ts';
import type { Ults } from './perks.ts';
import { type ElderLog, type Proof, validElder } from './elders.ts';
import { type MentorLog, validMentor } from './mentor.ts';
import { type RoomId, validRooms } from './rooms.ts';
import { validPresets } from './preset.ts';
import type { Preset } from './preset.ts';
import { validOrder } from './orders.ts';
import { validShades, validSquad } from './shadow.ts';
import type { Mastery } from './mastery.ts';
import type { PowerId } from './job.ts';
import { isDifficulty } from './difficulty.ts';
import type { Difficulty } from './difficulty.ts';
import { validHamlet } from './hamlet.ts';
import { GATE_EVERY, newMaze } from './maze.ts';
import type { Maze } from './maze.ts';
import { validRun } from './boon.ts';
import { validRealm } from './realmmap.ts';
import { isMystery } from './job.ts';
import { REALMS } from './realm.ts';
import type { RealmId, RealmLog } from './realm.ts';
import { ALMS_MAX, validBless } from './bless.ts';
import { isShop, maxLv, newVillage, STORY, validLedger, validWan } from './village.ts';
import type { Village } from './village.ts';
import { validDream } from './dream.ts';
import { validMuts } from './mutate.ts';
import type { MutCount } from './mutate.ts';
import { validMeal } from './meal.ts';
import type { MealState } from './meal.ts';
import { isCrop } from './crops.ts';
import { validWounds } from './wounds.ts';
import type { WoundId } from './wounds.ts';
import { validTrip } from './trips.ts';
import { validAlly } from './ally.ts';
import type { Ally } from './ally.ts';
import { validSnow } from './snow.ts';
import type { Snow } from './snow.ts';
import { validBoat } from './boat.ts';
import type { Boat } from './boat.ts';
import { validPit } from './pit.ts';
import type { PitState } from './pit.ts';
import { validSets } from './loadout.ts';
import type { Loadout } from './loadout.ts';
import { isSkill, SKILLS } from './skills.ts';
import { newCodex, validCodex } from './codex.ts';
import type { Codex } from './codex.ts';

export const SAVE_VERSION = 1;
export const SAVE_SLOTS = 3;

export interface Building {
  id: number; t: BuildType; x: number; z: number;
  /** 牆與門所在的格邊：0 = 北側、1 = 西側 */
  dir: 0 | 1;
  /** 0 木造、1 石造、2 鐵造（牆與門） */
  tier: 0 | 1 | 2; hp: number; open?: boolean;
  /** 家具朝向，單位為 90 度 */
  rot?: number;
  /** 配色，COLORS 的索引；沒有就是原色 */
  c?: number;
  /** 床的專屬主人：0 為玩家，其他為同伴的 id；沒有就是公用床，見 beds.ts */
  by?: number;
  box?: Slot[];
  /** 儲物箱的名稱與要收的種類 */
  tag?: BoxTag;
  /** 儲物箱已升級的次數 */
  lv?: number;
  job?: { r: string; left: number; start: number; out: number; /** 等著採收的變種果實 */ mut?: MutCount };
  /** 集雨器裡已裝滿的水瓶；等待裝水的空瓶記在 job.left，桶裡的水記在 job.out */
  full?: number;
  /** 畜欄：動物、飼料與上次繁殖的時間 */
  herd?: Beast[]; feed?: number; bred?: number;
  /** 農作機器人與畜欄上次執行的遊戲時間 */
  last?: number;
  /** 農作機器人要種的作物；沒有就是胡蘿蔔 */
  crop?: string;
  /** 發電機剩餘的燃料（遊戲分鐘）；day 為全天運轉，見 power.ts */
  fuel?: number; day?: boolean;
  /** 熔爐與組裝機自動製作的配方，見 line.ts */
  auto?: string;
  /** 種下的果樹、釀酒桶、剩餘的肥料次數，以及是否在灑水器與蜂箱範圍內，見 yard.ts */
  tree?: Tree; brew?: Brew; rich?: number; wet?: true; bees?: true;
  /** 溫室保溫到什麼時候（遊戲分鐘）；warm 為菜圃受到的保溫 */ heat?: number; warm?: number;
  /** 收藏架上的首領雕像 */ who?: Figure[];
  /** 孵化箱裡的蛋，見 nest.ts */
  egg?: Hatch;
}
export interface ZoneState { seed: number; resetAt: number; gone: string[]; killed: string[]; loot: Record<string, Slot[]>; /** 關卡難易度 */ tier?: number; /** 野外營火，見 shared/camp.ts */ camp?: Building }
export interface Bag { id: number; zone: ZoneId; x: number; z: number; items: Slot[]; corpse: boolean; /** 獎勵寶箱：1 還沒打開，2 已打開 */ prize?: 1 | 2; /** 首領寶箱：由哪隻首領掉落 */ from?: EnemyType; /** 寶箱品質：銅、銀、金、彩 */ q?: 0 | 1 | 2 | 3; /** 四、五星懸賞的寶箱 */ star?: 4 | 5; /** 在迷宮時的樓層，或異世界的房間 */ d?: number }
export interface SaveData {
  /** 賞金獵人名單 */ bounty?: Bounties;
  /** 萬界交易的今日紀錄 */ cross?: CrossLog;
  /** 找到過地窖的地圖 */ secrets?: ZoneId[];
  version: number;
  /** 分次放入中的材料，見 put.ts */ dep?: Deposits;
  /** 追蹤中的缺料與出門清單，見 follow.ts */ follow?: Follow[]; kit?: Kit;
  /** 七日簽到與回歸禮 */ sign?: Sign;
  /** 已領過獎勵的新手目標 */ got?: number[];
  /** 最近一次屍潮的戰報，見 war.ts */ war?: War;
  /** 警報器已經預告過的屍潮日 */ siren?: number; /** 預告的方向 */ from?: [number, number];
  /** 遊戲開始後經過的遊戲分鐘 */
  time: number;
  nextId: number;
  player: { zone: ZoneId; x: number; z: number; hp: number; food: number; water: number; xp: number; level: number; /** 體溫 0–100；沒有記錄時為 100 */ warm?: number };
  inv: Slot[]; equip: Slot[];
  builds: Building[];
  zones: Partial<Record<ZoneId, ZoneState>>;
  /** 酒館牌桌上的籌碼；離桌時換回金幣 */ poker?: number;
  bags: Bag[];
  goal: number;
  skills: Record<string, number>;
  /** 已閱讀的技能書，每本 1 技能點 */
  books: number;
  pet?: Pet;
  /** 已餵食流浪狗的次數 */
  tame: number;
  /** 其他動物的餵食次數 */
  tames?: Partial<Record<PetKind, number>>;
  /** 在避難所休息的其他寵物 */
  kennel?: Pet[];
  horde: Horde;
  /** 同伴會提起的近況，見 chat.ts */
  buzz?: Partial<Record<BuzzKind, Buzz>>;
  quests: Quests;
  /** 冒險者公會的證件、告示板與進行中的委託 */
  adv: Adv;
  /** 住在避難所的倖存者 */
  crew: Worker[];
  /** 防衛戰的最高分與領獎日 */
  td: TdRecord;
  /** 圖鑑與成就 */
  codex: Codex;
  /** 最近幾場首領戰的統計 */ fights?: FightNote[];
  /** 難度；沒有記錄時為普通 */
  diff?: Difficulty;
  /** 職業；尚未選擇時沒有 */
  job?: JobId;
  /** 隨機事件 */
  event?: Happening;
  /** 村莊的攤位 */
  stall?: Stall;
  /** 上次荒野巧遇的時間與最近遇過的事件 */
  road?: RoadState;
  /** 主線劇情；舊存檔尚未選擇時沒有 */
  plot?: PlotState;
  /** 達成過的結局，格式為「主線:結局」 */
  ends?: string[];
  /** 各主線結局的後續影響 */
  after?: Partial<Record<PlotId, After>>;
  /** 節慶活動進度 */
  fest?: FestState;
  /** 輪迴次數 */
  loop?: number;
  /** 每週挑戰已領取的獎勵階段 */
  weekly?: { week: number; tier: number };
  /** 正在進行的每週挑戰；只存在於臨時角色，不會寫入存檔 */
  week?: number;
  /** 已兌換過的密語 */
  codes?: number[];
  /** 世界首領的分身挑戰；只存在於臨時角色 */
  arena?: true;
  /** 礦車軌道 */
  rail?: Rail;
  /** 召喚祭壇的紀錄 */
  summon?: SummonLog;
  /** 已學會的武器與防具設計圖，見 learn.ts */
  learned?: ItemId[];
  /** 建築藍圖 */
  plans?: Plan[];
  /** 送出或領取中的禮物 */
  posts?: Post[];
  /** 不開放別人參觀避難所 */
  hide?: true;
  /** 參觀中的避難所；只存在於臨時角色 */
  visit?: { id: number; name: string };
  /** 首領連戰；只存在於臨時角色 */
  rush?: true;
  /** 獨特技能與進行中的試煉 */
  uniq?: UniqueState;
  /** 噩夢試煉的最佳分數與領獎日 */
  rogue?: RogueRecord;
  /** 市集進行中的交易；物品或金幣已經扣下 */
  deals?: Deal[];
  /** 首領連戰本週已領取的獎勵階段 */
  rushed?: { week: number; tier: number };
  /** 守住火種與末日列車的成績 */
  modes?: ModeLog;
  /** 正在進行的模式；只存在於臨時角色 */
  mode?: ModeId;
  /** 公會與未完成的公會操作 */
  guild?: GuildMark;
  gops?: GuildOp[];
  /** 進行中的護送任務 */
  escort?: EscortRun;
  /** 世界首領獎勵的領取記錄 */
  raid?: RaidGot;
  /** 自動採集只採這些素材；沒有就是全部 */
  gather?: GatherId[];
  /** 新手引導進行到第幾步；沒有或完成後不存在 */
  guide?: number;
  /** 地下競技場戰績 */
  pit?: PitState;
  /** 裝備預設組 */
  sets?: (Loadout | null)[];
  /** 旅店的夢帶來的增益 */
  dream?: { id: number; until: number };
  /** 上次檢查地震的時間 */
  quake?: number;
  /** 料理的限時加成 */
  meal?: MealState;
  /** 傷勢與自然痊癒的時間 */
  wounds?: Partial<Record<WoundId, number>>;
  /** 漁船與航程 */
  boat?: Boat;
  /** 下一次屍潮來幫忙的朋友分身 */
  ally?: Ally;
  /** 雪嶺營地 */
  snow?: Snow;
  /** 染色與外觀 */
  look?: LookState;
  /** 與 NPC 的好感 */
  bond?: Partial<Record<BondId, Bond>>;
  /** 職業進階的分支 */
  branch?: BranchId;
  /** 暗影君王的影子軍團 */
  shades?: EnemyType[];
  /** 召喚物的指令，見 shared/orders.ts；省略為護衛 */ order?: number;
  /** 出戰的影子將軍（首領）；沒挑選過時省略 */
  squad?: EnemyType[];
  /** 各職業技能的熟練度 */
  /** 神秘職業前輩交代的事與試煉 */
  elder?: Partial<Record<RealmId, ElderLog>>;
  /** 前輩指點的次數與還沒選的指點 */
  mentor?: MentorLog;
  /** 正在進行的傳承試煉 */
  proof?: Proof;
  mastery?: Partial<Record<PowerId, Mastery>>;
  /** 職業技能樹的本領與奧義，見 jobtree.ts */
  jtree?: JobTree;
  /** 四個分支的終極技能，見 perks.ts */
  ults?: Ults;
  /** 避難所已達成的家具套組 */ rooms?: RoomId[];
  /** 第二組終極技能 */ ults2?: Ults;
  /** 配點存檔 */
  presets?: (Preset | null)[];
  /** 各類武器的命中次數，見 armsman.ts */
  arms?: Partial<Record<ArmKind, number>>;
  /** 改用第二招的武器類別 */
  alts?: ArmKind[];
  /** 特殊護身符的保底次數與發動紀錄，見 charms.ts */
  charm?: CharmState;
  /** 書院：古籍、進修與考試紀錄 */
  acad?: Academy;
  /** 各種敵人的弱點命中次數，見 weak.ts */
  weak?: Partial<Record<EnemyType, number>>;
  /** 各地圖找到的探索筆記，見 trail.ts */
  trail?: Partial<Record<TrailId, number[]>>;
  /** 上次打倒血月首領是哪一晚 */
  lordDay?: number;
  /** 角色天賦 */
  talent: TalentState;
  /** 異世界傳送門與神秘職業 */
  realm?: RealmLog;
  /** 基因優化液的永久加成 */
  /** 生產線上次執行的遊戲時間 */
  lineAt?: number;
  /** 坐騎 */
  stable?: Stable;
  gene?: GeneState;
  /** 前幾次輪迴喝過的初、中、高級瓶數，不計入這次的上限 */
  genePast?: [number, number, number];
  /** 無盡地下迷宮的進度 */
  maze: Maze;
  /** 河谷村的聲望、任務與今日交易 */
  village: Village;
  trade: { day: number; used: number[]; total: number };
  stats: { kills: number; deaths: number; crafted: Record<string, number>; built: Record<string, number>; visited: Record<string, number> };
}

export function newSave(): SaveData {
  const inv: Slot[] = Array(BASE_SLOTS).fill(null);
  inv[0] = newStack('water', 2); inv[1] = newStack('canned', 2); inv[2] = newStack('bandage', 2);
  return {
    version: SAVE_VERSION, time: 8 * 60, nextId: 1,
    player: { zone: 'home', x: 0, z: 3, hp: 100, food: 85, water: 80, xp: 0, level: 1 },
    inv, equip: EQUIP_ORDER.map(() => null), builds: [], zones: {}, bags: [], goal: 0, got: [],
    skills: {}, books: 0, tame: 0, horde: { next: 4, n: 0, wave: 0, left: 0, side: 0 }, quests: { day: 0, total: 0, list: [] }, adv: newAdv(), crew: [], td: { best: {}, day: {} }, village: newVillage(), codex: newCodex(), maze: newMaze(), talent: newTalent(), trade: { day: 0, used: [], total: 0 },
    stats: { kills: 0, deaths: 0, crafted: {}, built: {}, visited: { home: 1 } },
  };
}

/** 補上舊存檔缺少的欄位；進行中的玩家至少有兩天準備第一次屍潮 */
/** v0.9.2 以前機器人有 12 格；驗證時仍接受，讀取時再縮小 */
const OLD_ROBOT = 12;
export function upgradeSave(d: SaveData): SaveData {
  const base = newSave();
  if (d.equip.length < EQUIP_ORDER.length) {
    const old = d.equip.length <= RIGHT; // 還沒有左右手欄位的版本
    while (d.equip.length < EQUIP_ORDER.length) d.equip.push(null);
    // 舊版武器直接從快捷欄使用，改為拿到右手
    const bar = old ? d.inv.slice(0, HOTBAR) : [];
    let i = bar.findIndex((x) => x && item(x.id).cat === '武器');
    if (i < 0) i = bar.findIndex((x) => x && item(x.id).weapon);
    if (i >= 0) { d.equip[RIGHT] = d.inv[i]; d.inv[i] = null; }
  }
  while (d.inv.length < capacity(d)) d.inv.push(null);
  d.skills ??= {};
  tidyTree(d);
  d.books ??= 0;
  d.tame ??= 0;
  d.trade ??= base.trade;
  d.quests ??= base.quests;
  keepQuests(d.quests); d.adv ??= advFrom(d.quests.total);
  d.crew ??= [];
  d.td ??= base.td;
  d.village ??= base.village;
  d.codex ??= newCodex(d);
  d.maze ??= newMaze();
  d.talent ??= newTalent();
  upgradeAfter(d);
  for (const b of d.builds) {
    if (isNook(b.t)) b.box ??= Array(BUILDS[b.t].slots!).fill(null); // 舊版的工作台與熔爐沒有儲存格
    const cap = BUILDS.robot.slots!;
    if (b.t !== 'robot' || !b.box || b.box.length <= cap) continue;
    // 種子優先留在機器人身上，其餘放進儲物箱，再放不下就放在旁邊地上，不會遺失
    const all = b.box.filter((x) => x !== null).sort((x, y) => Number(y.id === 'seeds') - Number(x.id === 'seeds')), keep: Slot[] = Array(cap).fill(null), out: Slot[] = [];
    for (const st of all) {
      let n = addStack(keep, st);
      for (const x of stores(d)) { if (!n) break; n = addStack(x.slots, { ...st, n }, x.mul); }
      if (n) out.push({ ...st, n });
    }
    b.box = keep;
    if (out.length) d.bags.push({ id: d.nextId++, zone: 'home', x: b.x * 2 + 1, z: b.z * 2 + 2.6, items: out, corpse: false });
  }
  d.horde ??= { ...base.horde, next: Math.max(base.horde.next, Math.floor(d.time / 1440) + 3) };
  return d;
}

/** v0.46.0 小、中、大背包各加 5 格；舊存檔的背包少 5 格，讀取時補上 */
const bagFits = (d: SaveData) => { const cap = capacity(d), worn = d.equip[3], bag = worn?.id; return d.inv.length === cap || (bag === 'dimension_bag' && !worn!.u && d.inv.length === 45) || (!worn?.u && d.inv.length === cap - 5 && !!bag && ['small_bag', 'large_bag', 'huge_bag'].includes(bag)); };
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, lo = -Infinity, hi = Infinity) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const slots = (x: unknown, max: number, mul = 1) => Array.isArray(x) && x.length <= max && x.every((s) => validSlot(s, mul));
const counts = (x: unknown) => obj(x) && Object.values(x).every((n) => num(n, 0));
const strings = (x: unknown) => Array.isArray(x) && x.length < 2000 && x.every((s) => typeof s === 'string');
const zone = (x: unknown) => typeof x === 'string' && Object.hasOwn(ZONES, x);

/** 驗證存檔結構；合法回傳 null，否則回傳錯誤位置 */
export function validateSave(d: unknown): string | null {
  if (!obj(d)) return '存檔不是物件';
  if (d.version !== SAVE_VERSION) return `不支援的存檔版本 ${String(d.version)}`;
  if (!num(d.time, 0) || !num(d.nextId, 1) || !num(d.goal, 0)) return '時間或流水號錯誤';
  const p = d.player;
  if (!obj(p) || !zone(p.zone) || !num(p.x, -100, p.zone === 'home' ? CELLAR_END : 100) || !num(p.z, -100, 100) || !num(p.hp, 0, 1000)
    || !num(p.food, 0, 300) || !num(p.water, 0, 300) || !num(p.xp, 0) || !num(p.level, 1, 999) || (p.warm !== undefined && !num(p.warm, 0, 100))) return 'player 錯誤';
  // 4 格與 7 格為舊版存檔
  if (!slots(d.equip, EQUIP_ORDER.length) || !EQUIP_LENS.includes((d.equip as Slot[]).length)) return 'equip 錯誤';
  if (!slots(d.inv, 200, bagMul(d as unknown as SaveData)) || !bagFits(d as unknown as SaveData)) return 'inv 錯誤';
  if (!Array.isArray(d.builds) || d.builds.length > 3000) return 'builds 錯誤';
  for (const b of d.builds) {
    if (!obj(b) || typeof b.t !== 'string' || !Object.hasOwn(BUILDS, b.t) || !Number.isInteger(b.id) || !Number.isInteger(b.x) || !Number.isInteger(b.z)
      || (b.dir !== 0 && b.dir !== 1) || (b.tier !== 0 && b.tier !== 1 && !(b.tier === 2 && BUILDS[b.t as BuildType].steel)) || !num(b.hp, 0)) return 'builds 內容錯誤';
    if (b.rot !== undefined && !(Number.isInteger(b.rot) && num(b.rot, 0, 3))) return '家具朝向錯誤';
    if (!validPaint(b.t as BuildType, b.c)) return '建築配色錯誤';
    const def = BUILDS[b.t as BuildType];
    if (b.lv !== undefined && !(Number.isInteger(b.lv) && num(b.lv, 0, def.storage?.length ?? 0))) return '儲物箱等級錯誤';
    const up = b.lv ? def.storage![(b.lv as number) - 1] : undefined;
    if (b.box !== undefined && !slots(b.box, b.t === 'robot' ? OLD_ROBOT : up?.slots ?? def.slots ?? 0, def.endless ? Infinity : up?.mul)) return '儲物箱內容錯誤';
    if (b.full !== undefined && !((b.t === 'rain' || b.t === 'hive') && Number.isInteger(b.full) && num(b.full, 0, 100))) return '集雨器內容錯誤';
    if (b.last !== undefined && !num(b.last, 0)) return '機器人時間錯誤';
    if (!validTag(b as { t: unknown })) return '儲物箱標籤錯誤';
    if (!validPen(b as { t: unknown })) return '畜欄內容錯誤';
    if (!validPower(b as { t: unknown })) return '發電機內容錯誤';
    if (b.crop !== undefined && !(b.t === 'robot' && isCrop(b.crop))) return '機器人作物錯誤';
    if (!validAuto(b as { t: unknown })) return '自動製作設定錯誤';
    if (!validYard(b as { t: unknown })) return '果園內容錯誤';
    if (!validWho(b as { t: unknown })) return '收藏架內容錯誤';
    if ((b.heat !== undefined && !(b.t === 'greenhouse' && num(b.heat, 0))) || (b.warm !== undefined && !(b.t === 'garden' && num(b.warm, 0)))) return '溫室內容錯誤';
    if (!validHatch(b as { t: unknown })) return '孵化箱內容錯誤';
    if (b.job !== undefined) {
      const j = b.job;
      if (!obj(j) || typeof j.r !== 'string' || !(recipeById.has(j.r) || j.r === 'rain') || !num(j.left, 0) || !num(j.start, 0) || !num(j.out, 0) || !validMuts(j.mut)) return '設施工作錯誤';
    }
  }
  if (!Array.isArray(d.bags) || d.bags.length > 500) return 'bags 錯誤';
  const okBag = (b: unknown) => !(!obj(b) || !num(b.id) || !zone(b.zone) || !num(b.x) || !num(b.z) || !slots(b.items, 200, Infinity) || (b.d !== undefined && !num(b.d, 1, 9999)) || (b.prize !== undefined && b.prize !== 1 && b.prize !== 2) || (b.star !== undefined && b.star !== 4 && b.star !== 5) || (b.q !== undefined && !(Number.isInteger(b.q) && num(b.q, 0, 3))) || (b.from !== undefined && !Object.hasOwn(ENEMIES, b.from as string)));
  if (!d.bags.every(okBag)) return 'bags 內容錯誤';
  if (!obj(d.zones)) return 'zones 錯誤';
  const area = (z: unknown) => obj(z) && num(z.seed) && num(z.resetAt) && strings(z.gone) && strings(z.killed) && obj(z.loot) && Object.values(z.loot).every((s) => slots(s, 40)) && validTier(z.tier);
  for (const [k, z] of Object.entries(d.zones)) if (!zone(k) || !area(z) || !validCamp(k, (z as { camp?: unknown }).camp)) return 'zones 內容錯誤';
  // 以下為後來新增的欄位，舊存檔可以沒有
  if (d.books !== undefined && !(Number.isInteger(d.books) && num(d.books, 0, 9999))) return 'books 錯誤';
  if (d.skills !== undefined) {
    if (!obj(d.skills)) return 'skills 錯誤';
    if (!validUlts(d.ults, d.skills) || !validUlts(d.ults2, d.skills, ULT2.need)) return '終極技能錯誤';
    let used = ultCost(d.ults as Ults | undefined, d.ults2 as Ults | undefined);
    for (const [k, n] of Object.entries(d.skills)) {
      if (!isSkill(k) || !Number.isInteger(n) || !num(n, 0, SKILLS[k].max)) return '技能等級錯誤';
      used += n as number;
    }
    if (used > (p.level as number) - 1 + ((d.books as number | undefined) ?? 0)) return '技能點數錯誤';
  }
  if (d.tame !== undefined && !num(d.tame, 0)) return 'tame 錯誤';
  if (d.pet !== undefined) {
    if (!validPet(d.pet, (x) => slots(x, 12))) return 'pet 錯誤';
  }
  if (!validKennel(d.kennel, d.tames, d.pet, (x) => slots(x, 12))) return '寵物資料錯誤';
  if (d.horde !== undefined) {
    const h = d.horde;
    if (!obj(h) || !num(h.next, 0) || !num(h.n, 0) || !num(h.wave, 0, 10) || !num(h.left, 0, 100) || !num(h.side, 0, 3) || (h.w !== undefined && !(typeof h.w === 'string' && Object.hasOwn(REALMS, h.w)))) return 'horde 錯誤';
  }
  if (d.trade !== undefined) {
    const t = d.trade;
    if (!obj(t) || !num(t.day, 0) || !num(t.total, 0) || !Array.isArray(t.used) || t.used.length > 20 || !t.used.every((n) => num(n, 0))) return 'trade 錯誤';
  }
  if (d.td !== undefined && !(obj(d.td) && [d.td.best, d.td.day].every((x, i) => obj(x) && Object.entries(x).every(([k, n]) => ['easy', 'normal', 'hard'].includes(k) && Number.isInteger(n) && num(n, 0, i ? 1e7 : 100))))) return 'td 錯誤';
  if (d.crew !== undefined && !(Array.isArray(d.crew) && validRoster(d.crew) && d.crew.every((w) => obj(w) && Number.isInteger(w.id) && Number.isInteger(w.who) && (num(w.who, 0, 11) || isBeast(w as { who: number }))
    && ['guard', 'gather', 'cook', 'mend', 'rest'].includes(w.job as string) && (w.sp === undefined || ['guard', 'gather', 'cook'].includes(w.sp as string)) && num(w.food, 0, 100) && num(w.last, 0) && validGear(w.gear, (x) => validSlot(x, 1)) && validCrewLv(w) && validTalk(w.talk) && (w.was === undefined || ['guard', 'gather', 'cook', 'mend', 'rest'].includes(w.was as string)) && validMood(w) && validTrip(w, (x) => validSlot(x, 1))))) return 'crew 錯誤';
  if ((d.crew as { out?: true }[] | undefined ?? []).filter((w) => w.out).length > 2) return 'crew 錯誤';
  if (d.quests !== undefined) {
    const q = d.quests, whole = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && num(x, lo, hi);
    if (!obj(q) || !whole(q.day, 0, 1e7) || !whole(q.total, 0, 1e7) || !Array.isArray(q.list) || q.list.length > 6
      || !q.list.every((x) => obj(x) && whole(x.day, 1, 1e7) && whole(x.lv, 1, 999) && whole(x.i, 0, 2) && whole(x.prog, 0, 1000) && typeof x.on === 'boolean' && typeof x.done === 'boolean')) return 'quests 錯誤';
  }
  if (d.adv !== undefined && !validAdv(d.adv)) return 'adv 錯誤';
  if (d.poker !== undefined && !(Number.isInteger(d.poker) && num(d.poker, 0, POKER_MAX))) return 'poker 錯誤';
  if (d.village !== undefined) {
    const v = d.village, int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && num(x, lo, hi);
    if (!obj(v) || !int(v.rep, 0, 1e7) || !int(v.day, 0, 1e7) || !obj(v.used) || Object.keys(v.used).length > 120 || !Object.values(v.used).every((n) => int(n, 0, 99))
      || !int(v.story, 0, STORY.length) || typeof v.on !== 'boolean' || !int(v.prog, 0, 1000)
      || (v.best !== undefined && !(Array.isArray(v.best) && v.best.length === 3 && v.best.every((n) => int(n, 0, 4))))
      || (v.lv !== undefined && !(obj(v.lv) && Object.entries(v.lv).every(([k, n]) => isShop(k) && int(n, 0, maxLv(k)))))
      || (v.wan !== undefined && !validWan(v.wan))
      || (v.depot !== undefined && !int(v.depot, 0, 1e9)) || (v.fund !== undefined && !int(v.fund, 0, 99)) || (v.tier !== undefined && !int(v.tier, 0, 2))
      || (v.bank !== undefined && !(obj(v.bank) && int(v.bank.n, 1, 6000) && int(v.bank.at, 0, 1e9))) || (v.bless !== undefined && !validBless(v.bless)) || (v.alms !== undefined && !int(v.alms, 0, ALMS_MAX)) || (v.auc !== undefined && !validLedger(v.auc))
      || (v.tip !== undefined && !(obj(v.tip) && zone(v.tip.z) && int(v.tip.id, 0, 1e9) && typeof v.tip.open === 'boolean'))
      || (v.intel !== undefined && !(obj(v.intel) && int(v.intel.next, 0, 1e7) && int(v.intel.side, 0, 3)))) return 'village 錯誤';
  }
  if (d.sets !== undefined && !validSets(d.sets)) return '裝備預設組錯誤';
  if (d.pit !== undefined && !validPit(d.pit)) return '競技場紀錄錯誤';
  if (d.dream !== undefined && !validDream(d.dream)) return '夢境錯誤';
  if (d.quake !== undefined && !num(d.quake, 0)) return '地震紀錄錯誤';
  if (d.meal !== undefined && !validMeal(d.meal)) return '料理效果錯誤';
  if (d.wounds !== undefined && !validWounds(d.wounds)) return '傷勢錯誤';
  if (d.boat !== undefined && !validBoat(d.boat, (x) => validSlot(x, 1))) return '漁船錯誤';
  if (d.ally !== undefined && !validAlly(d.ally)) return '合作防守錯誤';
  if (d.snow !== undefined && !validSnow(d.snow)) return '雪嶺營地錯誤';
  if (d.codex !== undefined && !validCodex(d.codex)) return 'codex 錯誤';
  if (!validFights(d.fights)) return '戰鬥統計錯誤';
  if (d.stall !== undefined && !validStall(d.stall)) return '攤位錯誤';
  if (d.road !== undefined && !validRoad(d.road)) return '巧遇錯誤';
  if (d.event !== undefined && !validEvent(d.event)) return '事件錯誤';
  if (d.plot !== undefined && !validPlot(d.plot)) return '主線錯誤';
  if (d.ends !== undefined && !validEnds(d.ends)) return '結局錯誤';
  if (d.after !== undefined && !validAfter(d.after)) return '結局影響錯誤';
  if (d.fest !== undefined && !validFest(d.fest)) return '節慶活動錯誤';
  if (d.week !== undefined) return '挑戰角色不能存檔';
  if (d.loop !== undefined && (!num(d.loop, 0, 10) || !Number.isInteger(d.loop))) return '輪迴錯誤';
  if (d.weekly !== undefined && !validWeekly(d.weekly)) return '每週挑戰錯誤';
  if (d.codes !== undefined && !(Array.isArray(d.codes) && d.codes.length <= 500 && d.codes.every((n) => Number.isInteger(n)))) return '密語錯誤';
  if (d.rail !== undefined && !validRail(d.rail)) return '礦車軌道錯誤';
  if (!validLearned(d.learned)) return '設計圖錯誤';
  if (d.summon !== undefined && !validSummon(d.summon)) return '召喚紀錄錯誤';
  if (d.plans !== undefined && !validPlans(d.plans)) return '藍圖錯誤';
  if (d.posts !== undefined && !validPosts(d.posts)) return '禮物紀錄錯誤';
  if (d.hide !== undefined && d.hide !== true) return '參觀設定錯誤';
  if (p.zone === 'abyss' && (d.summon as SummonLog | undefined)?.now === undefined && !d.proof) return '祭場錯誤';
  if (d.modes !== undefined && !validModes(d.modes)) return '模式紀錄錯誤';
  if (!validSouvenir(d as unknown as SaveData)) return '紀念外觀錯誤';
  if (d.guild !== undefined && !validGuild(d.guild)) return '公會資料錯誤';
  if (d.gops !== undefined && !validGops(d.gops)) return '公會操作錯誤';
  if (d.escort !== undefined && !validEscort(d.escort)) return '護送任務錯誤';
  if (d.mode !== undefined || d.arena !== undefined || d.rush !== undefined || d.visit !== undefined) return '挑戰角色不能存檔';
  if (d.uniq !== undefined && !validUnique(d.uniq)) return '獨特技能資料錯誤';
  if (d.rogue !== undefined && !validRogue(d.rogue)) return '噩夢試煉紀錄錯誤';
  if (d.deals !== undefined && !validDeals(d.deals)) return '市集交易錯誤';
  if (d.rushed !== undefined && !validRush(d.rushed)) return '首領連戰錯誤';
  if (d.raid !== undefined && !validRaid(d.raid)) return '世界首領記錄錯誤';
  if (d.gather !== undefined && !validGather(d.gather)) return '自動採集設定錯誤';
  if (d.dep !== undefined && !validDep(d.dep)) return '分次放入紀錄錯誤';
  if (d.follow !== undefined && !validFollow(d.follow)) return '缺料追蹤錯誤';
  if (d.kit !== undefined && !validKit(d.kit)) return '出門清單錯誤';
  if (d.sign !== undefined && !validSign(d.sign)) return '簽到紀錄錯誤';
  if (d.war !== undefined && !validWar(d.war)) return '屍潮戰報錯誤';
  if ((d.siren !== undefined && !num(d.siren, 0)) || (d.from !== undefined && !(Array.isArray(d.from) && d.from.length === 2 && num(d.from[0], 0) && num(d.from[1], 0, 3)))) return '警報器紀錄錯誤';
  if (d.got !== undefined && !(Array.isArray(d.got) && d.got.length <= 60 && new Set(d.got).size === d.got.length && d.got.every((n) => Number.isInteger(n) && num(n, 0, 99)))) return '目標獎勵紀錄錯誤';
  if (d.guide !== undefined && !(Number.isInteger(d.guide) && num(d.guide, 0, 30))) return '新手引導錯誤';
  if (d.look !== undefined && !validLook(d.look)) return '外觀錯誤';
  if (d.bond !== undefined && !validBond(d.bond)) return '好感錯誤';
  if (d.diff !== undefined && !isDifficulty(d.diff)) return '難度錯誤';
  if (d.job !== undefined && !isJob(d.job)) return 'job 錯誤';
  if (d.realm !== undefined && !validRealm(d.realm, (z) => area(z) && validCamp('realm', (z as { camp?: unknown }).camp), (l) => Array.isArray(l) && l.length <= 500 && l.every(okBag))) return '異世界錯誤';
  if (p.zone === 'realm' && !(d.realm as RealmLog | undefined)?.now) return '異世界錯誤';
  if (isMystery(d.job) && !(d.realm as RealmLog | undefined)?.jobs.includes(d.job)) return 'job 錯誤';
  if (!validElder(d as unknown as SaveData)) return '傳承紀錄錯誤';
  if (!validMentor(d as unknown as SaveData)) return '前輩指點紀錄錯誤';
  if (d.mastery !== undefined && !validMastery(d.mastery)) return '熟練度錯誤';
  if (!validOrder(d.order)) return '召喚物指令錯誤';
  if (!validShades(d.shades) || !validSquad(d.squad)) return '影子軍團錯誤';
  if (!validArms(d.arms) || !validAlts(d.alts)) return '武器熟練度錯誤';
  if (!validWeak(d.weak)) return '弱點紀錄錯誤';
  if (!validCharm(d.charm)) return '護身符紀錄錯誤';
  if (!validAcad(d.acad, (id) => Object.hasOwn(POWERS, id))) return '書院紀錄錯誤';
  if (!validTrail(d.trail)) return '探索筆記錯誤';
  if (d.lordDay !== undefined && !(Number.isInteger(d.lordDay) && num(d.lordDay, 0))) return '血月紀錄錯誤';
  if (d.branch !== undefined && (!isBranch(d.branch) || BRANCHES[d.branch].job !== d.job)) return '職業進階錯誤';
  if (!validTree(d as never)) return '熟練度錯誤';
  if (!validPresets(d.presets)) return '配點存檔錯誤';
  if (d.talent !== undefined && !validTalent(d.talent)) return 'talent 錯誤';
  if (d.lineAt !== undefined && !num(d.lineAt, 0)) return '生產線時間錯誤';
  if (!validRooms(d.rooms)) return '家具套組錯誤';
  if (!validBeds(d as unknown as SaveData)) return '床位錯誤';
  if (!validBuzz(d.buzz)) return '近況錯誤';
  if (d.stable !== undefined && !validStable(d.stable, (x, n) => slots(x, n))) return '坐騎錯誤';
  if (d.bounty !== undefined && !validBounty(d.bounty)) return '賞金錯誤';
  if (d.cross !== undefined && !validCross(d.cross)) return '萬界交易錯誤';
  if (d.secrets !== undefined && !validSecrets(d.secrets)) return '隱藏地點錯誤';
  if (!validGene(d.gene, d.genePast, Number(d.loop ?? 0))) return 'gene 錯誤';
  if (d.maze !== undefined) {
    const m = d.maze, int = (x: unknown, lo: number) => Number.isInteger(x) && num(x, lo, 9999);
    if (!obj(m) || !int(m.d, 1) || !int(m.best, 0) || !int(m.gate, 0) || (m.gate as number) % GATE_EVERY || (m.gate as number) > (m.best as number) || !num(m.resetAt, 0)
      || !obj(m.floors) || Object.keys(m.floors).length > 60 || !Object.entries(m.floors).every(([k, z]) => /^[1-9]\d{0,3}$/.test(k) && area(z)) || (m.grudge !== undefined && !num(m.grudge)) || (m.run !== undefined && !validRun(m.run))) return 'maze 錯誤';
    if (!validHamlet(m.town, (x, n) => slots(x, n))) return '小村錯誤';
  }
  const s = d.stats;
  if (!obj(s) || !num(s.kills, 0) || !num(s.deaths, 0) || !counts(s.crafted) || !counts(s.built) || !counts(s.visited)) return 'stats 錯誤';
  return null;
}
