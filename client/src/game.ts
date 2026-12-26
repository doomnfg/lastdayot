import { bulky } from './bulk.ts';
import { Basement } from './cellar.ts';
import { Grid } from './power.ts';
import { openWar, recordHit } from '../../shared/war.ts';
import { below } from '../../shared/cellar.ts';
import { bossPlan } from '../../shared/learn.ts';
import { allyBonus, allyThanks } from '../../shared/ally.ts';
import { THANK_NOTE } from '../../shared/homes.ts';
import { newRun } from './net.ts';
import { Allies } from './ally.ts';
import { HAMLET_NAME, hamletWorld, isHamlet } from '../../shared/hamlet.ts';
import { HamletRun } from './hamlet.ts';
import { swarmAt } from '../../shared/maze.ts';
import { snowTree, acacia, bareGeo, homeTree } from './models.ts';
import { afterPick, isFruitTree, pickedId } from '../../shared/orchard.ts';
import { KEEPER, stolen } from '../../shared/peddler.ts';
import * as SN from '../../shared/snow.ts';
import { KEEP, reviewFall } from '../../shared/fall.ts';
import type { Fall, Hit } from '../../shared/fall.ts';
import { MUT_IDS, MUTS } from '../../shared/mutate.ts';
import { tell } from '../../shared/chat.ts';
import { depthOf, DROP, ECHO, foeName, nowWorld, setWorld, worldOf, WORLDS } from '../../shared/world.ts';
import * as THREE from 'three';
import { addItem, bagMul, giveItem, addStack, count, moveSlot, newStack, offhand, removeItem, slotOf, splitStacks, wear } from '../../shared/inventory.ts';
import type { Slot, Stack } from '../../shared/inventory.ts';
import * as EV from '../../shared/events.ts';
import { WARD_BELOW } from '../../shared/petgear.ts';
import { artName, limbShare } from '../../shared/limb.ts';
import { EQUIP_ORDER, item, LEFT, RIGHT, isRod } from '../../shared/items.ts';
import type { ItemDef } from '../../shared/items.ts';
import { BUILDS, RECIPES } from '../../shared/recipes.ts';
import type { BuildType, Recipe } from '../../shared/recipes.ts';
import * as R from '../../shared/rules.ts';
import type { Bag, Building, SaveData, ZoneState } from '../../shared/save.ts';
import { runRobots } from '../../shared/robot.ts';
import { runYard } from '../../shared/yard.ts';
import { BLOOD, bloodNow } from '../../shared/blood.ts';
import { ARM, ARM_KINDS, armAlt, armDmg, armHit, armKind, armMove, armName } from '../../shared/armsman.ts';
import type { ArmKind } from '../../shared/armsman.ts';
import { LORD, lordDone, lordPower, lordReady } from '../../shared/blood.ts';
import { CRIMSON, PARRY, parryWindow, shieldOf } from '../../shared/parry.ts';
import { learnWeak, weakHit, weakText } from '../../shared/weak.ts';
import { Combo } from './squad.ts';
import { TrailRun } from './trail.ts';
import { hasPerk, trainCrew } from '../../shared/crewlv.ts';
import type { Worker } from '../../shared/crew.ts';
import { Mates } from './buddy.ts';
import { KinRun } from './kin.ts';
import { crewName, recruit, RECRUIT_COST, stranded } from '../../shared/crew.ts';
import { BITE_WINDOW, biteDelay, catchFish, isFish, logFish, RARE_FISH, REALM_CASTS } from '../../shared/fishing.ts';
import { gearName } from '../../shared/forge.ts';
import { buzz } from './pad.ts';
import { modMarks, ROUND, weaponOf } from '../../shared/mods.ts';
import { claimTd, TD_TRAVEL } from '../../shared/td.ts';
import { claimRogue } from '../../shared/rogue.ts';
import type { RGrade, RogueDiff } from '../../shared/rogue.ts';
import type { Diff, Grade, MapId } from '../../shared/td.ts';
import { bonus } from '../../shared/skills.ts';
import { Keys } from './keys.ts';
import { touch } from './touch.ts';
import { Defense } from './crew.ts';
import type { CrewUnit } from './crew.ts';
import { cageGate } from './models.ts';
import { endDuel, FIGHTERS, placeBet, startDuel, takeDue } from '../../shared/pit.ts';
import type { Duel } from '../../shared/pit.ts';
import { RING_MID, Show } from './pit.ts';
import { depotBoxes } from '../../shared/depot.ts';
import { benches, pay, rented, stock } from '../../shared/stock.ts';
import { claimQuest, mailHere, questDay, questEvent, questName, questOf, questReady } from '../../shared/quests.ts';
import * as ADV from '../../shared/adventure.ts';
import { item as advItem } from '../../shared/items.ts';
import type { GuildTab } from './adventure.ts';
import { MACHINES } from '../../shared/slots.ts';
import { Exit } from './exit.ts';
import { STAIRS, STAIR_SIZE, arrival, b2Open, BOX_SIZE, boxGone, callLift, DECOR_SIZE, enterZone, generate, hash, irand, LIFT, mineTo, openBox, openSpot, PIT_DOOR, PIT_GATE, PIT_STAIR, RING, SHAFT, rollLoot, rollPrize, salvage, seaAt, seaGap } from '../../shared/worldgen.ts';
import type { Decor, Stair, GBox, GNode, World } from '../../shared/worldgen.ts';
import { campOf, canCamp, pitchCamp, strikeCamp } from '../../shared/camp.ts';
import { spoilItems, spoilOf } from '../../shared/spoils.ts';
import type { Quality } from '../../shared/bosschest.ts';
import { CharmRun } from './charmrun.ts';
import { rollCharm } from '../../shared/charms.ts';
import { rollTome } from '../../shared/tomes.ts';
import type { TomeSrc } from '../../shared/tomes.ts';
import { courseReady } from '../../shared/academy.ts';
import { ExamRun } from './exam.ts';
import { chestBonus, chestFrom, extraChest, putChest, QUALITY, sendChests, stow } from '../../shared/bosschest.ts';
import { ENEMIES, isAnimal, isMeek, isTimid, isBoss, isHuman, LOOT, NODES, SALVAGE, toolText, ZONES } from '../../shared/zones.ts';
import type { EnemyType, ZoneId } from '../../shared/zones.ts';
import { gainRep, intelNow, isShop, isWan, SHOP_IDS, shopName, shopOpen, SHOPS, shopWho, storyKill, storyOf, storyReady, storyText, tipBox } from '../../shared/village.ts';
import type { ShopId } from '../../shared/village.ts';
import { claimRaid, claimSiege, raidNow, SIEGE, startSiege } from '../../shared/siege.ts';
import { bagHere, givePrize, gotoFloor, mazeFloor, mazePower, mazeWorld, THEMES, isGate } from '../../shared/maze.ts';
import { tagTitle } from '../../shared/tags.ts';
import { gatesOpen, hunted, inRealm, REALM_GRADES, REALMS } from '../../shared/realm.ts';
import type { RealmGrade, RealmId } from '../../shared/realm.ts';
import { enterRealm, focusGate, leaveRealm, portalSpot, prizeText, realmRoom, realmWorld, takeLuck, tickRealm, useCompass, lateSecret, winRealm } from '../../shared/realmmap.ts';
import type { RealmPrize, Rite } from '../../shared/realmmap.ts';
import type { LuckId } from '../../shared/realm.ts';
import { endEvent, eventKill, eventNow, EVENTS, eventScene, rescueReward, tickEvent, eventFoes, loseEvent, SIEGE_NEAR, siegeDrain } from '../../shared/happen.ts';
import type { Scene } from '../../shared/happen.ts';
import { advancePlot, beatBoss, bossIn, clueIn, PLOTS, findClue, plotKill, plotReady } from '../../shared/plot.ts';
import { chenFix, chenHome, dueGifts, hasEnd } from '../../shared/after.ts';
import { hallOf, questKill, questNow, questTick, rollFest, zoneName } from '../../shared/festquest.ts';
import { LAST_HP, PRESS } from '../../shared/hall.ts';
import { Belts } from './belts.ts';
import { elderKill } from '../../shared/elders.ts';
import { ElderRun, proofWorld } from './elders.ts';
import { bondBonus, bondKill, bondOf, errandReady, errandText, isBond } from '../../shared/bond.ts';
import type { BondId } from '../../shared/bond.ts';
import { BOSS_ZONE, bossReady, dayKey, DROP as FEST_DROP, FEST_IDS, festOf, FESTS, giftReady } from '../../shared/festival.ts';
import { Fireworks } from './festival.ts';
import { dome, digGeo, festGeo, mercyRing, riftGeo, riteGeo, stairGeo } from './models.ts';
import { LOOP } from '../../shared/loop.ts';
import { ruleOf, trialWorld } from '../../shared/weekly.ts';
import { arenaWorld, bossOf, RAID_HP, RAID_KIN, RAID_SEC, RAID_STAGES, raidHitOf, raidStage } from '../../shared/raid.ts';
import { outfitOf } from '../../shared/look.ts';
import type { Scene as Sound } from './music.ts';
import type { BossSpot, Clue } from '../../shared/plot.ts';
import { LX } from '../../shared/legend.ts';
import { enchantColor, enchantOn, EX } from '../../shared/enchant.ts';
import { beatBounty, bountyIn, bountyIndex, bountyOf, bountySpot, capHit, DIRS, RARE_HI, refreshBounty, SPOILS_HI, STARS, TRAITS, WAKES } from '../../shared/bounty.ts';
import type { WakeId } from '../../shared/bounty.ts';
import { crossLeft, DEALS, TRADER } from '../../shared/crosstrade.ts';
import { CELLAR, firstFind, lurkers, spot, spotted, TUNNEL_MIN } from '../../shared/secret.ts';
import type { Tunnel } from '../../shared/secret.ts';
import { isShow } from '../../shared/showcase.ts';
import { PX } from '../../shared/petskill.ts';
import { showItems } from './showfx.ts';
import { LORD_KIN, LORD_STAGES, LORD_WILL, lordStage } from '../../shared/lord.ts';
import { hallOpen, keeperAt } from '../../shared/townmap.ts';
import { townTier } from '../../shared/growth.ts';
import { freeLeft } from '../../shared/town.ts';
import { headName, KEEPERS, LOT_OF, LOT_TITLE, roomOf, TownRun } from './town.ts';
import { ENCHANTER, enchanterHere } from '../../shared/enchanter.ts';
import { FX, rollAffix } from '../../shared/affix.ts';
import { BossLog } from './bosslog.ts';
import { following, toggleFollow } from '../../shared/follow.ts';
import { achReady, codexKill, count1, discover, studied, STUDY_BONUS } from '../../shared/codex.ts';
import { setBonus } from '../../shared/sets.ts';
import { enchantSum, gemChance, gemSum, rollGem } from '../../shared/gem.ts';
import { blessFx } from './temple.ts';
import { fuse } from '../../shared/fuse.ts';
import type { FuseTo } from '../../shared/fuse.ts';
import { blessNow, guardian, gustOf, ORACLE, oracle, RARE_ORE } from '../../shared/bless.ts';
import { usedToday, useToday } from '../../shared/village.ts';
import type { LotId } from '../../shared/townmap.ts';
import * as F from '../../shared/fight.ts';
import type { Part as Limb, Wounds } from '../../shared/fight.ts';
import { Moves } from './moves.ts';
import { ScrollFx } from './scrollfx.ts';
import { footstep, heard, sfx } from './audio.ts';
import type { Ground } from './audio.ts';
import { GATE, gateSide, inVillage, Siege } from './siege.ts';
import type { Part } from './siege.ts';
import * as W from '../../shared/weather.ts';
import * as X from '../../shared/extreme.ts';
import * as LB from '../../shared/lab.ts';
import { endlessOf, RUSH_BOSSES, RUSH_HEAL, RUSH_REST, rushBoss, rushPower, rushSupply, rushWorld } from '../../shared/rush.ts';
import { hasTier, NORMAL, tierLocked, tierLv, tierOf, TIERS, TOP_SPEED, toughen } from '../../shared/tier.ts';
import { titleBonus } from '../../shared/title.ts';
import { PHASES, TURN } from '../../shared/phase.ts';
import { polish } from '../../shared/shelf.ts';
import { showFigures } from './bossdex.ts';
import { difficultyOf, foePower } from '../../shared/difficulty.ts';
import { grown, refill, soak } from '../../shared/bossgrow.ts';
import { CHAIN, chainHit, chainMul, CHAINS, isFin, newChain } from '../../shared/chain.ts';
import { snatch, TEAMS } from '../../shared/rivals.ts';
import { rollMeet } from '../../shared/roadside.ts';
import type { Meet, Result } from '../../shared/roadside.ts';
import { tickUrgent, URGENTS } from '../../shared/urgent.ts';
import { Merc } from './buddy.ts';
import { StallRun } from './stall.ts';
import { UrgentRun } from './urgent.ts';
import { rageOf, TRAIT } from '../../shared/branch.ts';
import { EliteRun } from './elite.ts';
import { CLEAVE, CRUSH_STUN, HEAVY, LUNGE, lined, lungeAim, stanceOf, THRUST } from '../../shared/stance.ts';
import type { Stance } from '../../shared/stance.ts';
import { Powers } from './powers.ts';
import { bedsIn, makeRoom } from '../../shared/beds.ts';
import { bedTag } from './beds.ts';
import { BASTION, MAGE, ROAR } from '../../shared/job.ts';
import { treeBonus } from '../../shared/jobtree.ts';
import { gunZone, rareArms } from '../../shared/guns.ts';
import { extraOf, powerMul } from '../../shared/mastery.ts';
import { atPeak, hasUlt, PV, UV } from '../../shared/perks.ts';
import { Perks } from './perks.ts';
import { boon, endRun, reachGate, startRun, useRevive } from '../../shared/boon.ts';
import * as INN from '../../shared/inn.ts';
import { canPaint, paint, reachOf } from '../../shared/paint.ts';
import type { Reach } from '../../shared/paint.ts';
import { contact, outline, showOutline } from './art.ts';
import { EXECUTE_AT } from '../../shared/skills.ts';
import { has as knows, ready as uniqueReady, rise, U, UNIQUES } from '../../shared/unique.ts';
import { doorWants } from '../../shared/door.ts';
import { Actor, bagGeo, CRAFT, boxMesh, buildGeo, cropGeo, mesh, lockGeo, nodeGeo, noteGeo, partGeo, projGeo, slotGeo, clueGeo, markGeo, bobGeo, nameTag, gateGeo, tentGeo } from './models.ts';
import { Drones } from './drone.ts';
import { Shaft } from './shaft.ts';
import { Ranch } from './ranch.ts';
import type { Wild } from './ranch.ts';
import { HERD, runRanch } from '../../shared/ranch.ts';
import { railUp, STATION } from '../../shared/shaft.ts';
import { abyssWorld, beginSummon, leaveSummon, SUMMON, winSummon } from '../../shared/summon.ts';
import { Nav } from './nav.ts';
import { Auto } from './auto.ts';
import { blocked, resolve } from './physics.ts';
import type { Collider } from './physics.ts';
import { PetUnit } from './pet.ts';
import { inert, isDummy, isExam } from '../../shared/dummy.ts';
import { denBox } from '../../shared/den.ts';
import { Dummies } from './dummy.ts';
import type { Extra, Spot } from './extra.ts';
import { Tube } from './tube.ts';
import { NestRun } from './nest.ts';
import { Convoy } from './escort.ts';
import { guildXp } from '../../shared/guild.ts';
import { FlameRun } from './flame.ts';
import { ExpressRun } from './express.ts';
import { CartRun } from './cart.ts';
import { MODES, modeWorld } from '../../shared/modes.ts';
import type { Race } from './race.ts';
import { Lines } from './lines.ts';
import { makeTitle, runLines } from '../../shared/line.ts';
import { Riding } from './mount.ts';
import { RIDE } from '../../shared/mount.ts';
import { CAR_IDS, carOf } from '../../shared/garage.ts';
import { ROOMS, roomsOf } from '../../shared/rooms.ts';
import { carMesh } from './cars.ts';
import { EVO, evoOf } from '../../shared/petevo.ts';
import { DenFight } from './den.ts';
import { isToss, Toss } from './toss.ts';
import { FRAC_SPEED, has as hurtBy, inflict, oddsOf, WOUNDS } from '../../shared/wounds.ts';
import type { WoundId } from '../../shared/wounds.ts';
import { boatOf, choose, dig, setSail, STORM_MIN, stormLeft, stormOn } from '../../shared/boat.ts';
import type { Fate } from '../../shared/boat.ts';
import type { View } from './view.ts';

type Mode = 'idle' | 'chase' | 'flee' | 'windup' | 'charge';
export interface Enemy {
  /** S 級異世界首領的狂暴階段 */ rage?: number; /** 懸賞目標的名號與打中你時回復的生命比例 */ title?: string; leech?: number; /** 四、五星懸賞：不易擊退 */ bulk?: true; /** 30 級以上首領：每秒最多扣掉的生命比例（0 為不限制）、目前還能扣多少、累積被抵擋的傷害與提示間隔 */ cap: number; room: number; stop: number; stopT: number; /** 五星懸賞半血後的新特性 */ wake?: WakeId; /** 已播過登場字幕 */ shown?: true;
  id: string; t: EnemyType; x: number; z: number; hp: number; dir: number; mode: Mode; timer: number; cd: number;
  tx: number; tz: number; stuck: number; side: number; sideT: number; lost: number; /** 生命上限與傷害倍率；迷宮深處會提高 */ max: number; pow: number; actor: Actor; bar: THREE.Group;
  /** 特殊動作：蓄力中的招式、招式冷卻與已尖叫次數；seen 為潛伏者的可見程度 */
  skill: '' | 'scream' | 'charge' | 'bomb' | 'move'; moveCd: number; /** 攻擊間隔倍率 */ quick: number; skillCd: number; screams: number; seen: number; struck: boolean;
  /** 詞綴造成的狀態：剩餘秒數；burnD 為每次燃燒傷害 */
  burn: number; burnD: number; slow: number; stun: number;
  /** 手腳的傷勢 */
  hurt: Wounds;
  /** 團長目前的面具、變異喪屍與鏡中人是否已變化；maskT 為下次換面具的秒數，fast 為速度倍率 */
  form: number; maskT: number; fast: number; /** 第二階段：1 剛變身、還沒用過招牌技，2 用過了 */ phase?: 1 | 2;
  /** 受到血月強化 */ blood?: boolean; /** 被完美格擋彈開，露出破綻的剩餘秒數 */ open?: number;
}
/** 會低頭衝撞的敵人 */
const CHARGERS: EnemyType[] = ['breaker', 'titan', 'butcher', 'warden', 'foreman', 'crab', 'cavalry', 'golem', 'overlord', 'hippo', 'leopard'];
/** 遠距離攻擊的異世界敵人：投射物外型、速度與飛行秒數 */
const CASTERS: Partial<Record<EnemyType, [string, number, number]>> = { talisman: ['paper', 11, 1], archer: ['arrow', 17, 0.8], wraith: ['wisp', 9, 1.1], jelly: ['spit', 8.5, 1.2] };
/** 異世界敵人手上的武器 */
const ARMS: Partial<Record<EnemyType, string>> = { miner: 'iron_pickaxe', foreman: 'drill', swordling: 'iron_sword', fallen: 'azure_sword', terracotta: 'iron_spear', archer: 'bow', wargod: 'army_halberd', skeleton: 'iron_sword', lich: 'soul_scythe', frostling: 'battle_axe' };
/** 首領在血量剩 2/3 與 1/3 時召喚的同伴 */
const KIN: Partial<Record<EnemyType, [EnemyType, number]>> = { overlord: ['cinder', 4], boss: ['crawler', 3], foreman: ['miner', 3], butcher: ['rat', 5], warden: ['inmate', 3], kraken: ['finner', 3], zero: ['soldier', 2], siren: ['walker', 4], raven: ['raider', 2], eden: ['soldier', 2], ringmaster: ['jester', 3], chimera: ['mutant', 2], mora: ['crawler', 4], fallen: ['swordling', 2], wargod: ['terracotta', 3], lich: ['skeleton', 4], bloodlord: ['ghoul', 3] };
interface Shot { /** 玩家親手射出 */ own?: boolean; /** 射出這一發的技能名稱 */ src: string | null; /** 射出的守衛或夥伴 */ who?: Worker; x: number; z: number; vx: number; vz: number; life: number; dmg: number; mine: boolean; sneak: boolean; me?: string[]; /** 瞄準的部位 */ part?: Limb; /** 貫穿彈已打中的敵人 */ pierce?: Set<Enemy>; /** 武器大師第二招：命中時波及周圍 */ boom?: ArmKind; /** 命中玩家時可能造成的傷勢 */ wound?: readonly [WoundId, number]; /** 射出的敵人 */ by?: Enemy; /** 守衛的武器詞綴與附魔 */ aid?: string[]; mesh: THREE.Mesh }
export type Target =
  | { k: 'spot'; o: Spot } | { k: 'tunnel'; o: Tunnel } | { k: 'station' } | { k: 'wild'; o: Wild }
  | { k: 'mount' } | { k: 'gate' } | { k: 'sgate' } | { k: 'rite'; o: Rite } | { k: 'lock'; o: LB.Lock } | { k: 'note'; o: LB.Note }
  | { k: 'node'; o: GNode } | { k: 'box'; o: GBox } | { k: 'bag'; o: Bag } | { k: 'build'; o: Building } | { k: 'pond'; /** 海面：最近的水邊位置 */ sea?: { x: number; z: number } } | { k: 'lift' } | { k: 'stair'; o: Stair } | { k: 'stray' } | { k: 'trader' } | { k: 'slot'; i: number } | { k: 'npc'; o: Npc } | { k: 'crew'; o: CrewUnit } | { k: 'clue'; o: Clue } | { k: 'bench'; o: Decor } | { k: 'boat' } | { k: 'dig' };
/** 公會人員、等著收信的人，或受困待救的倖存者 */
/** 頭上與小地圖的名稱、顏色 */
export const NPC_TAG: Record<Npc['k'], [string, string]> = {
  ...(Object.fromEntries(SHOP_IDS.map((k) => [k, [SHOPS[k].who, SHOPS[k].color]])) as Record<ShopId, [string, string]>),
  giver: ['接待員・小葉', '#ffe07a'], master: ['公會長', '#ffb46a'], judge: ['鑑定師', '#c9b8ff'], ranger: ['隊長林嵐', '#9fe0ff'], peddler: ['迷宮商人', '#ffd76a'], enchanter: ['附魔師薇拉', '#c9a0ff'], cross: ['萬界行商・墨白', '#8ff0e0'], chen: ['阿辰', '#9fd8b8'], dealer: ['賭場荷官', '#ff9ec4'], inn: ['旅店老闆', '#8fc4ff'], fisher: ['漁販', '#7fd8f0'], depot: ['倉庫管理員', '#d8c48a'], baker: ['烘焙師阿麥', '#ffc88a'], scholar: ['學者伊蓮', '#a8d8c0'], banker: ['銀行家白朗', '#ffe9a0'], priest: ['祭司露西亞', '#e8e0ff'], auctioneer: ['拍賣官賽蓮', '#ff9f7a'], pit: ['競技場主持人', '#ff9a8a'], host: ['節慶使者', '#ffb0c0'], tenant: ['收信人', '#7cc8ff'], captive: ['求救者', '#d58bff'], survivor: ['受困的倖存者', '#ff9a48'] };
const MARK_Y = 2.8;
/** 公所隨城鎮等級改名 */
const HEAD_HALL = ['村公所', '鎮公所', '城主府'];
export interface Npc { k: 'cross' | 'peddler' | 'ranger' | 'enchanter' | 'dealer' | 'inn' | 'fisher' | 'depot' | 'pit' | 'baker' | 'scholar' | 'banker' | 'priest' | 'auctioneer' | 'chen' | 'host' | 'giver' | 'master' | 'judge' | 'tenant' | 'captive' | 'survivor' | ShopId; who: number; x: number; z: number; actor: Actor; mark: THREE.Mesh }
export type BuildTool = BuildType | 'upgrade' | 'demolish' | 'paint' | 'move';
/** 點選既有建築的工具，不是放置新的 */
const onBuilt = (t: BuildTool): t is 'upgrade' | 'demolish' | 'paint' | 'move' => t === 'upgrade' || t === 'demolish' || t === 'paint' || t === 'move';
/** 開啟中的容器或設施 */
export type Panel = { title: string; slots?: Slot[]; build?: Building; bag?: Bag; pet?: boolean; mount?: boolean; trader?: boolean; bond?: BondId; fest?: boolean; slot?: number; /** 同伴頁一開始停在誰 */ who?: number; casino?: boolean; inn?: boolean; /** 雪嶺營地 */ snow?: boolean; /** 迷宮商人 */ peddler?: boolean; /** 萬界交易 */ cross?: boolean; /** 我的攤位 */ stall?: boolean; /** 升格後開張的店 */ lot?: LotId; /** 漁販 */ fisher?: boolean; /** 附魔師 */ enchanter?: boolean; /** 漁船 */ boat?: boolean; /** 村莊倉庫；slots 與 build 為目前選的箱櫃 */ depot?: boolean; /** 地下競技場 */ pit?: boolean; /** 村莊的公共工作台 */ bench?: boolean; /** 酒館的牌桌分頁 */ poker?: boolean; quest?: boolean; shop?: ShopId; crew?: boolean; box?: GBox; /** 只顯示文字的面板 */ html?: string; x: number; z: number };

export interface Hooks { openLesson(at?: number): void;
  /** 畫面淡出後執行，再淡入 */
  fade(text: string, ms: number, go: () => void): void;
  dialog(html: string, acts: Record<string, () => void>, must?: boolean): void; closeMap(): void; freeze(): void;
  openGene(t: 1 | 2 | 3): void;
  openRune(): void;
  openPlot(found?: string): void;
  toast(msg: string, kind?: 'info' | 'bad' | 'good'): void;
  float(text: string, x: number, z: number, cls: string): void;
  dirty(): void;
  openPanel(p: Panel): void;
  openWar(): void;
  closePanel(): void;
  openMap(leaving: boolean): void;
  openStation(): void; openLift(): void; openLock(id: LB.LockId): void;
  openStair(k: 'up' | 'down' | 'portal'): void;
  onPosts(): void;
  openBoon(): void;
  openVoyage(): void;
  openPick(title: string, text: string, cards: { icon: string; name: string; text: string; note: string; color: string }[], pick: (i: number) => void, back?: boolean): void;
  openGate(): void;
  openHunt(): boolean;
  openMeet(m: Meet): boolean;
  /** 冒險者公會目前的分頁 */
  guildTab: GuildTab;
  bondWho: BondId | null;
  openRite(o: Rite): void;
  openWin(p: RealmPrize): void;
  /** 畫面中央的登場字幕 */
  banner(top: string, name: string, sub: string, color: string): void;
  /** 被攻擊而受傷 */
  hit(from?: string): void;
  died(): void;
  save(): void;
}
const FIST: NonNullable<ItemDef['weapon']> = { dmg: 6, range: 1.6, cd: 0.6 };
const REACH = 1.5;
/** 可以取暖的設施 */
const FIRES: BuildType[] = ['campfire', 'furnace', 'kitchen'];
const pleaFg = new THREE.MeshBasicMaterial({ color: '#5fc878', depthTest: false, transparent: true });
const barGeo = new THREE.PlaneGeometry(1, 0.12), barBg = new THREE.MeshBasicMaterial({ color: '#1a1a1a', depthTest: false, transparent: true }), barStop = new THREE.MeshBasicMaterial({ color: '#4f8fe0', depthTest: false, transparent: true }), barFg = new THREE.MeshBasicMaterial({ color: '#d2463c', depthTest: false, transparent: true });
const ghostOk = new THREE.MeshBasicMaterial({ color: '#6fe08a', transparent: true, opacity: 0.55 }), ghostBad: THREE.Material = new THREE.MeshBasicMaterial({ color: '#e0584a', transparent: true, opacity: 0.5 });

/** 信標的光柱；等級愈高愈亮 */
const beamGeo = new THREE.CylinderGeometry(0.34, 0.34, 26, 10, 1, true).translate(0, 15, 0), beamMat = ['#8fd8ff', '#8ea2ff', '#ffb070'].map((color, i) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2 + i * 0.06, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
const chestBeam = new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0.11, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
const gradeBeam = QUALITY.map((q) => { const m = chestBeam.clone(); m.color.set(q.color); m.opacity = 0.15; return m; }), RAINBOW = ['#ff7ab8', '#7ae0ff', '#ffe27a'].map((c) => { const m = chestBeam.clone(); m.color.set(c); m.opacity = 0.16; return m; });
const beamOf = (lv: number) => new THREE.Mesh(beamGeo, beamMat[lv] ?? beamMat[0]);

export class Game {
  s: SaveData;
  view: View;
  ui: Hooks;
  keys = new Keys();
  mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  paused = false;
  sneak = false;
  buildTool: BuildTool | null = null;
  /** 放置家具時的朝向，按 R 旋轉 */
  buildRot = 0;
  /** 建造與配色工具選的顏色；null 為原色 */
  buildColor: number | null = null;
  /** 移動工具已拿起、等著選新位置的建築 */
  moving: Building | null = null;
  /** 正在指定主人的床；小地圖會標出來 */
  bedMark: Building | null = null;
  /** 製作排程，第一筆正在製作；t 為目前這份剩餘秒數 */
  orders: R.CraftOrder[] = [];
  craftT = 0;
  target: Target | null = null;
  panel: Panel | null = null;
  world!: World;
  enemies: Enemy[] = [];
  zone!: ZoneState;
  readonly actor = new Actor('player');
  face = 0;
  private cd = 0;
  private gatherCd = 0;
  /** 體力、翻滾與驚險閃避後的反擊時間 */
  stamina = F.STAMINA as number;
  /** 嗜血狂戰與疾風步剩餘秒數 */
  private rage = 0; private gale = 0;
  perks = new Perks(this);
  charms = new CharmRun(this);
  /** 目前的傷害是不是玩家親手造成；同伴、寵物、召喚物、持續傷害與護身符都不算 */
  owning = false;
  act(run: () => void) { const was = this.owning; this.owning = true; try { run(); } finally { this.owning = was; } }
  /** 這次擊倒是武器直接造成的 */
  private direct = false;
  /** 已提示過達成的試煉 */
  private trialTold = '';
  /** 奔跑中；gap 為放開方向鍵後經過的秒數 */
  running = false;
  private runGap = 0;
  rollMove: { x: number; z: number; t: number; lucky: boolean } | null = null;
  private rest = 0;
  counter = 0;
  /** 下一擊是完美閃避後的反擊 */
  private keen = false;
  /** 瞄準部位，按 H 切換 */
  part: Limb = 'body';
  private aimT = 0;
  private needT = 0;
  private burnT = 0;
  private saveT = 0;
  private spawnT = 8;
  private spikeT = 0;
  private edgeLock = false;
  private eLatch = false;
  cs: Collider[] = [];
  pet: PetUnit | null = null;
  /** 商人或流浪狗，每區最多一位；machines 為旅行商人的拉霸機 */
  npcs: Npc[] = [];
  defense = new Defense();
  allies = new Allies();
  auto = new Auto(this);
  powers = new Powers(this);
  toss = new Toss(this);
  moves = new Moves(this);
  private warp = new ScrollFx(this);
  shaft = new Shaft(this);
  ranch = new Ranch(this);
  /** 剛才是在召喚祭場倒下 */
  fell = false;
  /** 這一格有沒有在移動；走動才會嚇到野生動物 */
  moving2 = false;
  nextSeq() { return this.spawnSeq++; }
  gain(n: number) { this.xp(n); }
  /** 附近沒有被障礙擋住的位置 */
  clearAt(x: number, z: number): { x: number; z: number } | null { const lim = this.def.half - 3, a = Math.max(-lim, Math.min(lim, x)), b = Math.max(-lim, Math.min(lim, z)); let q = resolve(this.cs, a, b, 0.5); for (let i = 0; i < 3 && q.hit; i++) q = resolve(this.cs, q.x, q.z, 0.5); return q.hit ? null : q; }
  /** 進行中的村莊防衛戰 */
  siege: Siege | null = null;
  /** 釣魚中：t 為距離咬鉤的秒數，負值代表正在咬鉤 */
  private fish: { t: number; bob: THREE.Mesh; bait: boolean } | null = null;
  visitor: { k: 'stray' | 'trader' | 'gambler'; /** 野外動物的種類 */ pet?: EV.PetKind; x: number; z: number; actor: Actor; machines: { x: number; z: number; o: THREE.Object3D }[] } | null = null;
  /** 有隔間的區域才需要尋路 */
  nav: Nav | null = null;
  private navT = 0;
  private lampT = 0;
  private robotT = 0;
  private drones!: Drones;
  private lines!: Lines;
  private hordeWait = 3;
  private nodeHp = new Map<string, number>();
  objs = new Map<string, THREE.Object3D>();
  shots: Shot[] = [];
  private ghost = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(buildGeo('floor'), ghostOk);
  private spawnSeq = 0;

  constructor(s: SaveData, view: View, ui: Hooks) {
    this.s = s; this.view = view; this.ui = ui;
    this.ghost.visible = false; this.ghost.renderOrder = 2;
    this.load();
  }
  get p() { return this.s.player; }
  get def() { return ZONES[this.p.zone]; }
  get handItem(): Stack | null { return this.s.equip[RIGHT]; }

  // ---------- 區域 ----------
  /** 依主線切換世界觀；回傳是否換了世界 */
  syncWorld(): boolean {
    const w = worldOf(this.s), was = nowWorld();
    setWorld(w); this.view.setTone(w, depthOf(this.s, this.s.plot ? PLOTS[this.s.plot.id].chapters.length : 1));
    return w !== was;
  }
  load() {
    this.syncWorld(); this.shaft.leave(); this.ranch.clear(); this.heirDue = this.p.zone === 'realm';
    this.auto.stop(); this.toss.clear(); this.powers.clear(); this.moves.clear(); this.fireworks.clear(); this.rollMove = null; this.festBoss = null;
    const z = this.p.zone;
    if (z !== 'maze') endRun(this.s);
    this.haul = null; this.falls = [];
    const sent = this.s.visit ? 0 : sendChests(this.s); if (sent) this.ui.toast('沒打開的首領寶箱已送回避難所', 'good');
    this.zone = z === 'maze' ? mazeFloor(this.s) : z === 'realm' ? realmRoom(this.s) : enterZone(this.s, z);
    if (z === 'home' && !this.s.visit) { runYard(this.s); runRobots(this.s); runRanch(this.s); runLines(this.s); } // 補算離家期間的收成
    this.world = this.s.mode ? modeWorld(this.s.mode, this.s.week!) : this.s.rush ? rushWorld(this.s.week!) : this.s.arena ? arenaWorld(this.s.week!) : z === 'maze' ? (isHamlet(this.s) ? hamletWorld() : mazeWorld(this.zone.seed, this.s.maze.d)) : z === 'realm' ? realmWorld(this.s.realm!.now!) : z === 'abyss' ? (this.s.proof ? proofWorld(this.zone.seed, this.s.proof.w) : abyssWorld(this.zone.seed)) : generate(z, this.zone.seed, this.s.fest?.id);
    const rule = ruleOf(this.s); if (rule) trialWorld(this.world, rule);
    for (const e of this.enemies) e.actor.dispose();
    this.pet?.actor.dispose(); this.pet = null;
    this.visitor?.actor.dispose(); this.visitor = null; this.nav = null;
    for (const n of this.npcs) n.actor.dispose();
    for (const u of this.defense.units) u.dispose();
    this.allies.clear();
    this.siege?.dispose(); this.siege = null;
    this.show?.dispose(); this.show = null; this.duel = null; this.duelOver = null; this.payDue();
    this.npcs = []; this.defense = new Defense(); this.fish = null;
    this.hordeWait = 3;
    this.enemies = []; this.shots = []; this.objs.clear(); this.nodeHp.clear();
    this.panel = null; this.buildTool = null; this.target = null; this.orders = []; this.lock = null; this.charge = 0;
    this.view.season = W.outdoor(z) ? W.seasonIn(z, this.s.time) : 0;
    if (z === 'village') { this.world.tier = townTier(this.s); if (this.world.tier) this.world.decor = this.world.decor.filter((d) => d.t !== 'well'); }
    this.view.buildZone(z, this.world);
    this.belts = this.world.belts ? new Belts(this.view.world, this.world) : null;
    this.view.world.add(this.actor.root, this.ghost);
    this.keys.yaw = this.view.yaw; outline(this.actor.root); showOutline(this.actor.root, this.view.art);
    this.scene = null;
    this.drones = new Drones(this.view.world); this.lines = new Lines(this.view.world);
    const gone = new Set(this.zone.gone), tip = tipBox(this.s, z, this.zone, this.world);
    if (tip) this.world.boxes.push(tip);
    this.stage();
    this.world.boxes = this.world.boxes.filter((b) => !boxGone(this.zone, b.id));
    this.world.nodes = afterPick(this.world.nodes, gone).filter((n) => !(z === 'home' && this.s.builds.some((b) => this.nearBuild(b, n.x, n.z, 0.5))));
    for (const n of this.world.nodes) this.put(`n${n.id}`, mesh(n.t === 'bare' ? bareGeo(n.id) : n.t === 'tree' && z === 'snowcamp' ? snowTree() : n.t === 'tree' && z === 'savanna' ? acacia() : nodeGeo(n.t)), n.x, n.z, n.rot, n.s);
    for (const b of this.world.boxes) this.drawBox(b);
    if (z === 'home') for (const b of this.s.builds) this.drawBuild(b);
    const fire = campOf(this.s); if (fire) this.drawBuild(fire);
    this.den.load(); this.mount.load(); this.howl = 0; for (const x of this.extras) x.load();
    const killed = new Set(this.zone.killed);
    for (const e of this.world.enemies) if (!killed.has(e.id) && this.hallReady(e.id)) { this.spawn(e.t, e.x, e.z, e.id); this.elites.mark(this.enemies.at(-1)!); }
    this.rebuild();
    const sc = this.scene as Scene | null;
    if (sc) { for (const e of sc.foes) { const q = resolve(this.cs, e.x, e.z, 0.5); this.spawn(e.t, q.x, q.z, e.id); } const ev = eventNow(this.s); this.powers.smoke(ev ? sc : null, ev?.k === 'camp' ? '#4a4440' : ev?.k === 'rescue' ? '#ff9a48' : '#ff4a3a'); if (ev) this.ui.toast(`${EVENTS[ev.k].name}：${EVENTS[ev.k].here}`, 'good'); }
    this.syncClue(); this.syncGate(); this.syncBounty();
    if (this.world.boxes.some((b) => b.id === CELLAR) && !spotted(this.zone, CELLAR)) this.ui.toast('這附近有殘牆擋住視線，轉動視角找找看，也許藏著什麼');
    for (const o of this.world.rites ?? []) this.drawRite(o);
    for (const l of this.world.locks ?? []) if (!LB.opened(this.zone, l.id)) this.put(`lock${l.id}`, mesh(lockGeo(l.w, l.d, LB.LOCKS[l.id].color)), l.x, l.z);
    for (const n of this.world.notes ?? []) if (!LB.noted(this.zone, n.i)) this.put(`note${n.i}`, mesh(z === 'festhall' ? partGeo(FESTS[this.world.fest!].color) : noteGeo()), n.x, n.z);
    if (LB.trapped(this.world, this.zone, this.p.x, this.p.z)) Object.assign(this.p, arrival(z)); // 重生後門又鎖上，不能把人關在裡面
    const start = this.world.start, stuck = (o: { x: number; z: number }) => !!blocked(this.cs, o.x, o.z, o.x + 0.01, o.z);
    if (start && stuck(this.p)) Object.assign(this.p, start); // 迷宮重新排列後，原位置可能變成岩壁
    for (const b of this.s.bags) if (bagHere(this.s, b)) { if (start && stuck(b)) Object.assign(b, { x: start.x, z: start.z + 1.2 }); this.drawBag(b); }
    const q = resolve(this.cs, this.p.x, this.p.z, 0.4);
    this.p.x = q.x; this.p.z = q.z;
    this.edgeLock = true;
    this.ranch.load(); this.shaft.ready();
    this.syncVisitors(true); this.chest = null; this.syncChest(); this.stormWas = stormOn(this.s);
    this.view.follow(this.p.x, this.p.z, 0, true);
    this.ui.dirty();
  }
  /** 每週挑戰：進行秒數、抵達最深樓層時的秒數與結束時的處理 */
  trial = { sec: 0, at: 0, end: () => {} };
  /** 每週挑戰的幽靈競速 */
  race: Race | null = null;
  /** 世界首領：把場上的首領設成目前剩餘的共同生命 */
  raidBoss: Enemy | null = null;
  /** 這一場造成的傷害 */
  raidHit = { from: 0, dmg: 0 };
  startRaid(hp: number, left: number) {
    const e = this.enemies.find((x) => x.id === 'arena')!;
    // 已擊敗後的加場只累積名次，換上完整的新生命，才不會一下就結束
    e.max = left > 0 ? hp : Math.max(hp, RAID_HP); e.hp = left > 0 ? left : e.max; e.mode = 'chase'; this.raidBoss = e; this.raidHit = { from: e.hp, dmg: 0 }; this.raidStage = -1; this.raidRage(e, 0);
  }
  /** 世界首領目前的狂暴階段 */
  raidStage = 0;
  private raidRage(e: Enemy, n: number) {
    if (n === this.raidStage) return;
    this.raidStage = n; const q = RAID_STAGES[n];
    e.pow = raidHitOf(this.p.level) / ENEMIES[e.t].dmg * q.dmg * foePower(this.s, true).dmg; e.fast = q.fast;
    if (!n) return;
    e.moveCd = Math.min(e.moveCd, 1); this.powers.wave('#ff3a2a', 3, e.x, e.z);
    const [kin, count] = RAID_KIN[e.t]; this.callKin(e, kin, count, `${bossOf(this.s.week!).name}狂暴了！攻擊更快更痛，${foeName(kin)}從暗處湧出`);
  }
  /** 首領連戰：目前第幾隻、已打倒的數量與下一隻登場前的秒數 */
  rush: { i: number; wait: number } | null = null;
  startRush() { this.rush = { i: 0, wait: 3 }; this.trial.at = 0; }
  /** 打倒第九隻後由玩家決定結算或繼續；main.ts 接上選擇畫面 */
  rushClear: () => void = () => this.trial.end();
  /** 選擇繼續無限挑戰 */
  rushOn() { this.rushRest(); this.paused = false; this.ui.toast('無限挑戰開始！首領會一隻比一隻強', 'bad'); }
  private rushRest() {
    const r = this.rush!; this.p.hp = Math.min(R.maxHp(this.s), this.p.hp + R.maxHp(this.s) * RUSH_HEAL); r.wait = RUSH_REST;
    if (endlessOf(r.i)) { rushSupply(this.s, this.s.week!); this.ui.dirty(); }
  }
  private rushTick(dt: number) {
    const r = this.rush!;
    if (r.wait <= 0 || (r.wait -= dt) > 0) return;
    const t = rushBoss(r.i), q = rushPower(r.i), n = endlessOf(r.i); this.spawnFoe(t, 0, this.p.z > 0 ? -9 : 9, `rush${r.i}`);
    const e = this.enemies.at(-1)!; e.fast *= q.fast; e.quick *= q.cd;
    sfx.roar(); this.view.shake = 1; this.ui.toast(`${n ? `無限挑戰・` : ''}第 ${r.i + 1} 隻：${foeName(t)}`, 'bad');
  }
  private rushDown(e: Enemy) {
    for (const o of [...this.enemies]) this.removeEnemy(o);
    const r = this.rush!; r.i++; this.trial.at = this.trial.sec; sfx.victory(); this.moves.clear();
    if (r.i === RUSH_BOSSES.length) { this.keys.clear(); this.paused = true; this.ui.closePanel(); this.rushClear(); return; }
    this.rushRest(); this.ui.toast(`打倒${foeName(e.t)}！${RUSH_REST} 秒後下一隻登場${endlessOf(r.i) ? '，裝備與彈藥已補滿' : ''}`, 'good');
  }
  /** 不再使用時釋放角色模型 */
  leave() { for (const e of this.enemies) e.actor.dispose(); this.enemies = []; this.actor.dispose(); this.pet?.actor.dispose(); }
  /** 目前畫著溫室玻璃罩的菜圃 */
  private domes = new Set<number>();
  get place() { return this.s.mode ? MODES[this.s.mode].name : this.s.rush ? '首領連戰' : this.s.arena ? '世界首領競技場' : inRealm(this.s) ? this.realmName() : this.s.proof ? `${REALMS[this.s.proof.w].name}・試煉場` : this.p.zone === 'maze' ? `${this.def.name}・第 ${this.s.maze.d} 層（${this.world.hamlet ? HAMLET_NAME : swarmAt(this.zone.seed, this.s.maze.d) ? '怪物廣場' : THEMES[this.world.theme ?? 0]}）` : zoneName(this.s, this.p.zone) + (tierOf(this.s, this.p.zone) === NORMAL ? '' : `・${this.tier().name}`); }
  /** tier：關卡難易度；區域還沒重生時沿用原本的選擇 */
  travel(z: ZoneId, floor = 1, tier = NORMAL) {
    const t = ZONES[z].travel, safe = hasEnd(this.s, 'raven:debt') || hasEnd(this.s, 'raven:unmasked') ? 0.5 : 1;
    this.p.food = Math.max(0, this.p.food - t.food * safe); this.p.water = Math.max(0, this.p.water - t.water * safe);
    W.travelCold(this.s, t.minutes);
    this.s.time += t.minutes; EV.tickPet(this.s, t.minutes);
    Object.assign(this.p, { zone: z }, arrival(z));
    if (hasTier(z) && tierLocked(this.s, z) === null) enterZone(this.s, z).tier = this.p.level >= tierLv(z, tier) ? tier : NORMAL;
    if (z === 'maze') return this.enterFloor(floor, 'up', true);
    this.s.stats.visited[z] = (this.s.stats.visited[z] ?? 0) + 1;
    this.load(); this.goals(); this.ui.save();
    this.ui.toast(`抵達${zoneName(this.s, z)}`); this.festQuest();
    this.meet = this.s.week === undefined && !this.s.visit && !this.s.horde.wave ? rollMeet(this.s, z) : null; this.meetT = 0.8;
  }
  /** 等著顯示的荒野巧遇 */
  private meet: Meet | null = null;
  private meetT = 0;
  /** 巧遇的結果：經驗與引來的敵人 */
  met(r: Result) {
    if (r.xp) this.xp(r.xp);
    r.foes?.forEach((t, i) => { const a = i * 6.28 / r.foes!.length + 0.7, q = resolve(this.cs, this.p.x + Math.sin(a) * 6, this.p.z + Math.cos(a) * 6, 0.5), ok = !blocked(this.cs, this.p.x, this.p.z, q.x, q.z), at = ok ? q : resolve(this.cs, this.p.x + Math.sin(a) * 2.5, this.p.z + Math.cos(a) * 2.5, 0.5); this.spawnFoe(t, at.x, at.z, `night${this.spawnSeq++}`); });
    this.syncNpc(); this.goals(); this.ui.dirty();
  }
  /** 進入迷宮某一層，站在指定的樓梯或傳送門旁 */
  enterFloor(d: number, beside: Stair['k'], fresh = false) {
    if (fresh) startRun(this.s);
    const deep = this.s.maze.best, prize = gotoFloor(this.s, d);
    if (this.s.maze.best > deep) this.trial.at = this.trial.sec;
    if (beside === 'up' && !fresh && this.s.week === undefined) this.quest({ k: 'maze', d: this.s.maze.d });
    if (isGate(this.s.maze.d) || ruleOf(this.s)?.boons) reachGate(this.s, this.s.maze.d, beside !== 'portal');
    if (fresh) this.s.stats.visited.maze = (this.s.stats.visited.maze ?? 0) + 1;
    this.load();
    const st = this.world.stairs!, at = st.find((x) => x.k === beside) ?? st[0], q = resolve(this.cs, at.x, at.z + 0.9, 0.4);
    this.p.x = q.x; this.p.z = q.z; this.view.follow(q.x, q.z, 0, true);
    this.ui.toast(this.place);
    if (fresh) this.hamlet.depart();
    if (this.world.hamlet) this.ui.toast('這裡是安全區，不會受到攻擊。可以用金幣與素材重建設施', 'good');
    else if (swarmAt(this.zone.seed, this.s.maze.d)) { sfx.boss(); this.view.shake = 0.8; this.ui.toast('怪物廣場！這一層沒有隔間，怪物擠滿整個空間', 'bad'); }
    else if (this.world.den && !this.den.cleared) this.ui.toast('這一層瀰漫著不祥的氣息，某個大房間裡擺著寶箱……', 'bad');
    if (prize) {
      sfx.quest(); this.ui.toast(`第 ${this.s.maze.d} 層的傳送門已啟動！獎勵：金幣 ×${prize.token}、${prize.items.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}`, 'good');
      for (const [id, n] of givePrize(this.s, prize)) this.dropItem({ ...newStack(id), n });
    }
    this.goals(); this.ui.dirty(); this.ui.save();
  }
  /** 用樓梯換層；回傳 false 表示已在第 1 層，要離開迷宮 */
  climb(k: 'up' | 'down'): boolean {
    const d = this.s.maze.d;
    if (k === 'up' && d === 1) return false;
    this.s.time += 1; this.enterFloor(d + (k === 'up' ? -1 : 1), k === 'up' ? 'down' : 'up');
    return true;
  }
  /** 傳送門直接回避難所，不消耗食物與水分 */
  portalHome() {
    this.s.time += 5; Object.assign(this.p, { zone: 'home' }, arrival('home'));
    this.s.stats.visited.home = (this.s.stats.visited.home ?? 0) + 1;
    this.load(); this.goals(); this.ui.save(); this.ui.toast('回到避難所');
  }
  // ---------- 異世界 ----------
  private realmName() { const n = this.s.realm!.now!; return `${REALMS[n.w].name}・${n.g} 級${n.rooms > 1 ? `・第 ${n.d}/${n.rooms} 房` : ''}`; }
  /** 這張地圖上的傳送門位置 */
  gate: { x: number; z: number } | null = null;
  /** 依目前狀態顯示或收掉傳送門 */
  private syncGate() {
    focusGate(this.s);
    const now = this.s.week === undefined ? this.s.realm?.now : undefined;
    this.drop('gate'); this.gate = null;
    if (!now || now.z !== this.p.zone) return;
    const at = this.gate = portalSpot(now, generate(now.z, this.zone.seed)), o = new THREE.Group(), tag = nameTag(`${now.g} 級傳送門`, REALM_GRADES[now.g].color);
    tag.position.y = 3.9; o.add(mesh(riftGeo(REALM_GRADES[now.g].color)), tag); this.put('gate', o, at.x, at.z);
  }
  private checkRealm(min: number) {
    const news = tickRealm(this.s, min); if (!news.length) return;
    for (const { k: r, gate: now } of news) {
      const where = ZONES[now.z].name.replace(' 1F', ''), d = REALM_GRADES[now.g];
      if (r === 'open') { sfx.portal(); this.ui.toast(`${d.hue}色的 ${now.g} 級異世界傳送門出現在${where}！${d.hours} 小時後關閉`, 'good'); }
      else if (r === 'soon') this.ui.toast(`${where}的 ${now.g} 級傳送門將在 1 小時內關閉`, 'bad');
      else this.ui.toast(r === 'lost' ? `傳送門關閉了，留在${REALMS[now.w].name}的遺物再也拿不回來` : `${where}的異世界傳送門關閉了`, r === 'lost' ? 'bad' : 'info');
    }
    this.syncGate(); this.ui.save();
  }
  /** 用界門羅盤打開指定的傳送門 */
  openGate(g: RealmGrade, w?: RealmId): string | null {
    const err = useCompass(this.s, g, w), now = gatesOpen(this.s).sort((a, b) => b.id - a.id)[0]; // 編號最大的就是剛打開的
    if (err || !now) return err;
    const d = REALM_GRADES[g]; sfx.portal(); this.powers.wave(d.color, 7, this.p.x, this.p.z);
    this.ui.toast(`${d.hue}色的 ${g} 級傳送門（${REALMS[now.w].name}）出現在${ZONES[now.z].name.replace(' 1F', '')}！${d.hours} 小時後關閉`, 'good'); this.ui.save(); return null;
  }
  /** 走進傳送門；回傳原因表示不能進入 */
  enterGate(): string | null {
    const err = enterRealm(this.s);
    if (err) return err;
    this.toRoom('up'); this.goals(); return null;
  }
  /** 載入目前房間，站在指定通道旁 */
  private toRoom(beside: 'up' | 'down') {
    Object.assign(this.p, this.world.start ?? { x: 0, z: 0 }); this.load();
    const st = this.world.stairs!.find((x) => x.k === beside), at = st ? { x: st.x, z: st.z + (beside === 'up' ? -1.6 : 1.8) } : this.world.start!, q = resolve(this.cs, at.x, at.z, 0.4);
    this.p.x = q.x; this.p.z = q.z; this.view.follow(q.x, q.z, 0, true); this.ui.toast(this.place); this.ui.dirty(); this.ui.save();
  }
  /** 這個房間還沒打倒的敵人；不該殺的那位不列入 */
  get roomLeft() { return this.enemies.filter((e) => !inert(e.id)).length; }
  /** 前往相鄰房間；回傳原因表示不能走 */
  stepRoom(k: 'up' | 'down'): string | null {
    const now = this.s.realm!.now!;
    if (k === 'down' && this.roomLeft) return `通道被封住了，還有 ${this.roomLeft} 個敵人`;
    now.d += k === 'up' ? -1 : 1; this.toRoom(k === 'up' ? 'down' : 'up'); return null;
  }
  /** 打倒首領後離開 */
  exitRealm() {
    const name = REALMS[this.s.realm!.now!.w].name;
    if (!this.s.realm!.now!.won) return;
    if (sendChests(this.s, true)) this.ui.toast('沒打開的首領寶箱已送回避難所', 'good');
    if (leaveRealm(this.s)) return;
    this.load(); this.goals(); this.ui.save(); this.ui.toast(`離開${name}，傳送門在身後消失`, 'good');
  }
  private drawRite(o: Rite) { this.put(`rite${o.k}${o.i}`, mesh(riteGeo(o.k, REALMS[this.s.realm!.now!.w].color)), o.x, o.z); }
  /** 拾取遺物 */
  private takeRelic(o: Rite) {
    const now = this.s.realm!.now!, d = REALMS[now.w];
    if (now.relics.includes(o.i)) return;
    now.relics.push(o.i); this.world.rites = this.world.rites!.filter((x) => x !== o); this.drop(`rite${o.k}${o.i}`); this.target = null;
    sfx.rare(); this.powers.wave(d.color, 2.5, o.x, o.z); this.ui.toast(`拾起${d.relic}（${now.relics.length}/3）${now.relics.length < 3 ? '' : now.won ? '。三件都找齊了！' : `。三件都找齊了，去打倒${d.boss}就能完成隱藏任務`}`, 'good');
    this.lateHeir(); this.ui.save();
  }
  /** 首領倒下後才達成隱藏任務：補上獎勵與傳承場景；進入地圖時也檢查一次 */
  private lateHeir() {
    this.heirDue = false; const p = lateSecret(this.s); if (!p) return;
    for (const [id, n] of p.items) this.give(id, n);
    this.checkCodex(); this.goals(); this.keys.clear(); this.ui.save(); this.ui.openWin(p);
  }
  private heirDue = false;
  /** 祭壇：命運或機會；回傳抽到的效果 */
  pray(kind: 'fate' | 'chance'): LuckId | null {
    const id = takeLuck(this.s, kind);
    if (!id) return null;
    this.world.rites = this.world.rites!.filter((x) => x.k !== 'altar'); this.drop('ritealtar0'); this.target = null; this.rebuild(); this.ui.dirty(); this.ui.save();
    return id;
  }
  /** 首領全部倒下：發獎勵、開出口 */
  private realmWon() {
    const p = winRealm(this.s);
    if (!p) return;
    this.quest({ k: 'realm', g: this.s.realm!.now!.g });
    for (const [id, n] of p.items) this.give(id, n);
    for (let i = 0; i < p.rare; i++) this.giveRare(p.affix);
    if (p.gear) this.giveRare(2, p.gear);
    const at = this.world.exit!; this.world.stairs!.push({ k: 'portal', ...at }); this.put('exit', mesh(stairGeo('portal')), at.x, at.z);
    sfx.portal(); this.powers.wave('#c4b5ff', 6, at.x, at.z); this.ui.toast(`出口出現了！通關獎勵在寶箱裡：${prizeText(p)}`, 'good');
    if (p.plans.length) this.ui.toast(`學會設計圖：${p.plans.map((id) => item(id).name).join('、')}`, 'good');
    this.keys.clear(); this.checkCodex(); this.goals(); this.ui.save(); if (p.job || p.again || p.plans.length) this.ui.openWin(p);
  }
  /** 搭電梯到同一座基地的其他樓層；回傳原因表示不能搭 */
  ride(z: ZoneId): string | null {
    const locked = z === 'base_b2' && !b2Open(this.s), err = callLift(this.s, z);
    if (err) return err;
    Object.assign(this.p, { zone: z }, arrival(z), { z: LIFT.z + 2.8 });
    this.s.time += ZONES.base_b1.travel.minutes;
    this.s.stats.visited[z] = (this.s.stats.visited[z] ?? 0) + 1;
    this.load(); this.goals(); this.ui.save();
    this.ui.toast(locked ? '門禁卡已授權，B2 開放' : `抵達${ZONES[z].name}`, locked ? 'good' : 'info');
    return null;
  }
  /** 礦坑的豎井：往上一層或往下一層，站在對應的井口旁 */
  takeShaft(k: Stair['k']) {
    const z = mineTo(this.p.zone, k);
    if (!z) return;
    Object.assign(this.p, { zone: z }, k === 'down' ? { x: 0, z: SHAFT.up.z - 2.4 } : { x: 0, z: SHAFT.down.z + 2.6 });
    this.s.time += ZONES.mine_b2.travel.minutes;
    this.s.stats.visited[z] = (this.s.stats.visited[z] ?? 0) + 1;
    this.load(); this.goals(); this.ui.save();
    this.ui.toast(`抵達${ZONES[z].name}`);
  }
  /** 礦車：往返已修好車站的樓層 */
  railTo(z: ZoneId) {
    if (!railUp(this.s, z)) return;
    Object.assign(this.p, { zone: z, x: 0.4, z: STATION.z - 1.6 }); this.s.time += 1;
    this.s.stats.visited[z] = (this.s.stats.visited[z] ?? 0) + 1;
    this.load(); this.goals(); this.ui.save(); this.ui.toast(`抵達${ZONES[z].name}`);
  }
  // ---------- 召喚祭場 ----------
  /** 獻上印記，進入祭場；回傳原因表示不能開始 */
  enterAbyss(lv: number): string | null {
    const err = beginSummon(this.s, lv);
    if (err) return err;
    this.ui.closePanel(); Object.assign(this.p, { zone: 'abyss', x: 0, z: 11 }); this.load();
    const e = this.enemies.find((x) => x.t === 'overlord'); if (e) e.mode = 'chase';
    sfx.boss(); sfx.roar(); this.view.shake = 1; this.ui.toast(`${foeName('overlord')}・${SUMMON[lv].name}降臨`, 'bad'); this.ui.save();
    return null;
  }
  /** 離開祭場回避難所；首領還在時印記不會退回 */
  exitAbyss() { if (sendChests(this.s, true)) this.ui.toast('沒打開的首領寶箱已送回避難所', 'good'); leaveSummon(this.s); Object.assign(this.p, { zone: 'home' }, arrival('home')); this.load(); this.goals(); this.ui.save(); this.ui.toast('回到避難所'); }
  /** 醫院的樓梯：1F 與 2F 互通 */
  takeStairs() {
    const from = this.p.zone, z: ZoneId = from === 'hospital' ? 'hospital_2f' : from === 'village' ? 'pit' : from === 'pit' ? 'village' : 'hospital', at = z === 'pit' ? PIT_STAIR : z === 'village' ? PIT_DOOR : STAIRS;
    Object.assign(this.p, { zone: z, x: at.x, z: at.z + 2.4 });
    this.s.time += ZONES[z === 'pit' || z === 'village' ? 'pit' : 'hospital_2f'].travel.minutes;
    this.s.stats.visited[z] = (this.s.stats.visited[z] ?? 0) + 1;
    this.load(); this.goals(); this.ui.save();
    this.ui.toast(`抵達${ZONES[z].name}`);
  }
  // ---------- 出海 ----------
  /** 出航或返航；途中的事件由對話框處理 */
  sail(way: 'out' | 'back') {
    const err = setSail(this.s, way);
    if (err) { sfx.error(); this.ui.toast(err, 'bad'); return; }
    this.ui.closePanel(); sfx.horn(); this.ui.save();
  }
  /** 選擇一個處理方式；回傳 null 表示還有下一個事件 */
  steer(i: number): string | Exclude<Fate, 'next'> | null {
    const way = this.s.boat?.trip?.way, out = choose(this.s, i);
    if (typeof out === 'string') return out;
    this.goals();
    if (out.fate === 'next') { this.ui.save(); return null; }
    const z: ZoneId = out.fate === 'land' && way === 'out' ? 'island' : 'harbor', at = z === 'island' ? { x: 0, z: 31 } : { x: -17.5, z: 19 };
    this.s.time += 1; Object.assign(this.p, { zone: z }, at);
    this.s.stats.visited[z] = (this.s.stats.visited[z] ?? 0) + 1;
    this.load(); this.goals();
    for (const st of out.got) this.give(st.id, st.n);
    this.ui.save(); this.ui.toast(out.fate === 'sunk' ? '船沉了，你被浪沖回漁港' : `抵達${ZONES[z].name}`, out.fate === 'sunk' ? 'bad' : 'info');
    return out.fate;
  }
  /** 有藏寶圖時，本次孤島的埋藏地點 */
  chest: { x: number; z: number } | null = null;
  private digN = 0;
  private syncChest() {
    const on = this.p.zone === 'island' && count(this.s.inv, 'treasure_map') > 0 && !this.zone.gone.includes('chest');
    if (on === !!this.chest) return;
    if (!on) { this.chest = null; this.drop('chest'); return; }
    this.chest = openSpot('island', this.world, this.zone.seed + 71, 1.2);
    if (!this.chest) return;
    this.digN = 0; this.put('chest', mesh(digGeo()), this.chest.x, this.chest.z); this.ui.toast('藏寶圖上的位置就在這座島，小地圖標了「寶藏」', 'good');
  }
  /** 按住 E 挖掘；挖開時海盜會現身 */
  private digUp() {
    if (this.gatherCd > 0 || !this.chest) return;
    this.gatherCd = 0.6; this.actor.attack(); sfx.mine(); this.noise(6);
    const { x, z } = this.chest;
    if (++this.digN < 5) { this.ui.float(`${this.digN * 20}%`, x, z, 'gain'); return; }
    if (!removeItem(this.s.inv, 'treasure_map', 1)) return;
    this.zone.gone.push('chest'); count1(this.s, 'dig'); this.chest = null; this.drop('chest'); sfx.secret(); this.powers.wave('#ffd23a', 4, x, z);
    for (const st of dig()) { const left = addStack(this.s.inv, st, bagMul(this.s)); if (left) this.dropItem({ ...st, n: left }); this.ui.float(`+${st.n} ${item(st.id).name}`, x, z, 'gain'); }
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.6, q = resolve(this.cs, x + Math.sin(a) * 4, z + Math.cos(a) * 4, 0.5); this.spawnFoe('pirate', q.x, q.z, `night${this.s.nextId++}`); }
    this.ui.toast('挖到寶藏了！海盜從沙裡爬了出來', 'good'); this.goals(); this.ui.dirty(); this.ui.save();
  }
  private boltT = 2;
  private stormWas = false;
  /** 孤島：藏寶地點與暴風雨 */
  private sea(dt: number) {
    const on = stormOn(this.s), p = this.p;
    if (on !== this.stormWas) { this.stormWas = on; if (on) { sfx.thunder(); this.ui.toast('暴風雨來了！留意地上的紅圈，閃電會打下來', 'bad'); } else if (this.s.boat?.storm && this.s.time > this.s.boat.storm) this.ui.toast('暴風雨過去了', 'good'); }
    if (!on || (this.boltT -= dt) > 0) return;
    this.boltT = 1.6 + Math.random() * 1.4;
    const a = Math.random() * 6.28, r = Math.random() * 3.2, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
    this.powers.lightning(x, z, 16 + p.level);
  }
  /** 距離暴風雨還有幾分鐘；沒有時為 null */
  get storm(): { on: boolean; left: number } | null {
    const b = this.s.boat;
    if (this.p.zone !== 'island' || !b?.storm || this.s.time >= b.storm + STORM_MIN) return null;
    return stormOn(this.s) ? { on: true, left: b.storm + STORM_MIN - this.s.time } : { on: false, left: stormLeft(this.s) };
  }
  /** 事件地點；煙霧與小地圖圓圈以此為準 */
  scene: Scene | null = null;
  /** 佈置事件的箱子、敵人與煙霧 */
  private stage() {
    this.shaft.stage();
    const sc = this.scene = eventScene(this.s, this.p.zone, this.world), e = eventNow(this.s);
    if (sc?.box) this.world.boxes.push(sc.box);
    if (sc && e?.k === 'camp') { this.put('evtent0', mesh(tentGeo()), sc.x - 3, sc.z - 2.2, 0.5); this.put('evtent1', mesh(tentGeo()), sc.x + 3, sc.z - 2.2, -0.5); }
  }
  /** 本章在這張地圖上的線索 */
  clue: Clue | null = null;
  private syncClue() {
    this.drop('clue'); this.drop('cluemark');
    this.syncBoss();
    const c = this.clue = clueIn(this.s, this.p.zone, this.world);
    if (!c) return;
    this.put('clue', mesh(clueGeo()), c.x, c.z, 0.4);
    const mark = mesh(markGeo()); this.put('cluemark', mark, c.x, c.z); mark.position.y = 1.1;
    for (const e of c.foes) if (!this.zone.killed.includes(e.id) && !this.enemies.some((o) => o.id === e.id)) { const q = resolve(this.cs, e.x, e.z, 0.5); this.spawn(e.t, q.x, q.z, e.id); }
  }
  /** 本章的主線首領：取代原本盤據這裡的首領 */
  boss: { e: Enemy; spot: BossSpot } | null = null;
  private syncBoss() {
    const b = bossIn(this.s, this.p.zone, this.world);
    if (!b) { this.boss = null; return; }
    if (this.boss && this.enemies.includes(this.boss.e)) return;
    for (const e of [...this.enemies]) if (isBoss(e.t)) this.removeEnemy(e);
    this.spawn(b.t, b.x, b.z, 'plotboss'); this.boss = { e: this.enemies.at(-1)!, spot: b };
    for (const e of b.foes) if (!this.zone.killed.includes(e.id)) { const q = resolve(this.cs, e.x, e.z, 0.5); this.spawn(e.t, q.x, q.z, e.id); }
    this.ui.toast(`${foeName(b.t)}就在這裡。小地圖上標出了位置`, 'bad');
  }
  private get clueGuarded() { return this.enemies.some((e) => e.id.startsWith('plot')); }
  private inspect(c: Clue) {
    if (this.clueGuarded) { sfx.error(); this.ui.toast('先清掉看守的敵人', 'bad'); return; }
    findClue(this.s, c); this.syncClue(); this.target = null; this.keys.clear();
    sfx.quest(); this.xp(30); this.ui.dirty(); this.ui.save(); this.ui.openPlot(c.got);
  }
  /** 完成主線章節並發放獎勵；回傳原因表示不能推進 */
  plotNext(choice?: string) {
    const r = advancePlot(this.s, choice);
    if (typeof r === 'string') return r;
    this.give('token', r.token); for (const [id, n] of r.items) this.give(id, n);
    if (r.pet && EV.adopt(this.s, r.pet)) { this.ui.toast(`${EV.PETS[r.pet].icon} ${EV.PETS[r.pet].name}加入了！${EV.PETS[r.pet].trait}`, 'good'); this.syncVisitors(); }
    this.syncWorld(); sfx.quest(); this.xp(r.xp); this.syncClue(); this.goals(); this.ui.save();
    return r;
  }
  /** 選好主線後，馬上放出這張地圖上的線索 */
  plotStarted() {
    if (this.syncWorld()) {
      const d = WORLDS[worldOf(this.s)];
      if (!this.s.horde.wave && !this.siege) this.load(); // 戰鬥中不重排場景，下次換區時才完全改變
      this.ui.toast(`${d.icon} 世界改變了：${d.name}`, 'good');
    }
    this.syncClue(); this.ui.dirty(); this.ui.save(); }
  /** 附魔武器的光暈顏色 */
  glowOf(st: Stack | null) { return enchantColor(st?.e); }
  private dressed = '';
  /** 裝備或染色改變時更新外觀 */
  dress() {
    const s = this.s, key = `${s.equip.map((e, i) => (i === RIGHT || i === LEFT ? 0 : e?.id))}|${s.look?.cape}|${s.look?.hat}|${s.look?.bare}|${JSON.stringify(s.look?.dye)}|${JSON.stringify(s.look?.face)}|${s.look?.robe}|${s.job === 'mage' && !s.look?.plain}`;
    if (key !== this.dressed) { this.dressed = key; this.actor.dress(outfitOf(s)); }
  }
  /** 目前的場景，供配樂與環境音使用 */
  sound(): Sound {
    const s = this.s;
    return { zone: this.p.zone, dark: this.view.dark, night: R.isNight(s.time), horde: s.horde.wave > 0 || !!this.siege,
      boss: this.enemies.some((e) => e.mode === 'chase' && isBoss(e.t) && Math.hypot(e.x - this.p.x, e.z - this.p.z) < 26),
      rain: this.weather === 'rain' || this.weather === 'acid', snow: this.weather === 'snow' || this.weather === 'freeze' || this.weather === 'sand', world: worldOf(s) };
  }
  /** 結局後續：送到避難所的物資與阿辰的修補 */
  private aftermath() {
    if (this.p.zone !== 'home') return;
    if (chenFix(this.s)) for (const b of this.s.builds) this.drawBuild(b);
    for (const g of dueGifts(this.s)) {
      const q = resolve(this.cs, this.p.x + 1.2, this.p.z + 1.2, 0.5), bag: Bag = { id: this.s.nextId++, zone: 'home', x: q.x, z: q.z, items: g.items.map(([id, n]) => ({ ...newStack(id), n })), corpse: false };
      this.s.bags.push(bag); this.drawBag(bag); if (g.rep) gainRep(this.s, g.rep);
      sfx.craft(); this.ui.toast(`${g.from}送來一袋物資，就在身旁。${g.note}`, 'good'); this.ui.save();
    }
  }
  /** 完成隨機事件 */
  private finishEvent(text: string) {
    if (!endEvent(this.s)) return;
    sfx.victory(); this.ui.toast(text, 'good'); this.xp(40 + this.p.level * 6); this.powers.smoke(null); this.goals(); this.ui.save();
  }
  private checkEvent() {
    const hot = tickUrgent(this.s), u = this.s.adv.urgent; if (hot && u) { const d = URGENTS[u.k]; if (hot === 'start') { sfx.horn(); this.ui.toast(`緊急委託！${d.call}地點：${ZONES[u.z].name.replace(' 1F', '')}，12 小時內有效，酬勞加倍`, 'bad'); this.ui.save(); } else this.ui.toast(`緊急委託「${d.name}」已由其他隊伍處理，不影響信用`); }
    const r = tickEvent(this.s), e = this.s.event;
    if (!r || !e) return;
    const d = EVENTS[e.k];
    if (r === 'start') { sfx.horn(); this.ui.toast(`${d.start}地點：${ZONES[e.z].name.replace(' 1F', '')}，12 小時內有效`, 'good'); this.ui.save(); }
    else this.ui.toast(d.end);
  }
  /** 救出受困的倖存者 */
  private saveSurvivor(n: Npc) {
    if (this.enemies.some((e) => e.id.startsWith('event'))) { sfx.error(); this.ui.toast('先清掉周圍的喪屍', 'bad'); return; }
    if (!eventNow(this.s)) return;
    const { items, joined } = rescueReward(this.s, n.who, eventNow(this.s)!.hp);
    for (const [id, k] of items) this.give(id, k, n.x, n.z);
    n.actor.dispose(); this.npcs.splice(this.npcs.indexOf(n), 1); this.target = null;
    this.finishEvent(joined ? `${crewName(n.who)}得救了，決定加入你的避難所` : `${crewName(n.who)}得救了，留下謝禮後離開`); if (joined) this.roomed();
  }
  /** 偷了東西：店主翻臉，變成很強的敵人 */
  rob(left: { id: string; n: number }[]) {
    const i = this.npcs.findIndex((n) => n.k === 'peddler'); if (i >= 0) this.npcs.splice(i, 1)[0].actor.dispose();
    for (const x of left) this.dropItem({ ...newStack(x.id), n: x.n });
    this.target = null; this.ui.closePanel(); this.keeper(); sfx.boss(); this.view.shake = 1; this.ui.toast('店主翻臉了！快逃到下一層，或打倒對方', 'bad'); this.ui.save();
  }
  private keeper() {
    const at = this.world.shop ?? this.world.start!, q = resolve(this.cs, at.x, at.z, 0.6);
    this.spawn('raidlord', q.x, q.z, KEEPER); const e = this.enemies.at(-1)!; e.hp = e.max *= 4; e.pow *= 1.5; e.fast *= 1.25; e.mode = 'chase';
  }
  // ---------- 賞金獵人 ----------
  private syncBounty() {
    for (const i of bountyIn(this.s, this.p.zone)) {
      const b = bountyOf(this.s.bounty!.list[i]), id = `bounty${i}`;
      if (this.enemies.some((e) => e.id === id)) continue;
      const p = bountySpot(this.s, i, this.world);
      this.spawn(b.t, p.x, p.z, id);
      const e = this.enemies.at(-1)!, tag = nameTag(`${'★'.repeat(b.stars)} ${b.name.split('・')[1]}`, STARS[b.stars - 1].color);
      const big = [1.23, 1.31, 1.39, 1.55, 1.95][b.stars - 1]; e.actor.root.scale.multiplyScalar(big); if (b.stars > 3) tag.scale.multiplyScalar(1.39 / big); // 名牌不跟著體型放大
      e.actor.root.add(tag, mercyRing(STARS[b.stars - 1].color));
      if (b.stars > 3) { const k = b.stars as 4 | 5; e.bulk = true; e.pow = capHit(this.p.level, ENEMIES[e.t].dmg, e.pow, k); if (k === 5) { e.wake = b.wake; e.actor.rise(STARS[4].color); } } e.title = `${'★'.repeat(b.stars)} ${b.name}`;
      for (const t of b.traits) { e.fast *= TRAITS[t].fast ?? 1; e.quick *= TRAITS[t].cd ?? 1; if (t === 'leech') e.leech = b.stars > 3 ? 0.006 : 0.04; }
      if (b.traits.includes('pack')) for (let k = 0; k < 4; k++) { const kin = `bountyk${i}_${k}`; if (this.zone.killed.includes(kin)) continue; const q = resolve(this.cs, p.x + Math.sin(k * 1.57) * 2.4, p.z + Math.cos(k * 1.57) * 2.4, 0.5); this.spawn(b.t, q.x, q.z, kin); }
      this.ui.toast(`懸賞目標「${b.name}」就在這張地圖的${DIRS[b.dir]}`, 'bad');
    }
  }
  private bountyDown(i: number, e: Enemy) {
    const b = beatBounty(this.s, i);
    if (!b) return;
    this.quest({ k: 'bounty' });
    if (b.stars > 3) {
      for (const [id, n] of SPOILS_HI[b.stars as 4 | 5]) this.give(id, n); let rare = false;
      if (b.stars === 5 && Math.random() < RARE_HI) { rare = true; this.giveRare(2); } // 不帶敵人種類，只會是冷兵器與弓
      if (rare) { sfx.secret(); this.ui.toast('寶箱裡閃著光：有一件稀有裝備！', 'good'); }
    }
    this.give('hunter_badge', b.reward.badge, e.x, e.z); this.give('token', b.reward.token, e.x, e.z);
    sfx.quest(); this.powers.wave('#ffb03a', 4, e.x, e.z); this.ui.toast(`懸賞結案：${b.name}！獵人徽章 ×${b.reward.badge}、金幣 ×${b.reward.token}${b.stars > 3 ? '，獎勵裝在落下的寶箱裡' : ''}`, 'good'); this.ui.save();
  }
  // ---------- 隱藏地點 ----------
  private secretTick() {
    const w = this.world, near = (o: { x: number; z: number }) => Math.hypot(o.x - this.p.x, o.z - this.p.z) < 2.6;
    const c = w.boxes.find((b) => b.id === CELLAR);
    if (c && near(c) && spot(this.zone, CELLAR)) {
      const n = firstFind(this.s, this.p.zone); sfx.secret(); this.powers.wave('#ffd27a', 2.4, c.x, c.z);
      this.ui.toast(`找到隱藏的地窖！${n ? `第一次在這裡發現，獲得 ${n} 枚金幣` : ''}`, 'good'); if (n) this.give('token', n, c.x, c.z); this.ui.save();
    }
    w.tunnels?.forEach((t, i) => { if (near(t) && spot(this.zone, `t${i}`)) { sfx.pick(); this.ui.toast('發現一條密道，不知道通往哪裡', 'good'); this.ui.save(); } });
  }
  private crawl(t: Tunnel) {
    const to = this.world.tunnels![t.to], q = resolve(this.cs, to.x - 1.3, to.z, 0.4);
    this.keys.clear(); this.lock = null; this.target = null; this.p.x = q.x; this.p.z = q.z; this.s.time += TUNNEL_MIN;
    for (const e of this.enemies) if (e.mode === 'chase' && Math.hypot(e.x - q.x, e.z - q.z) > 12) e.mode = 'idle';
    if (this.pet) { this.pet.x = q.x + 0.6; this.pet.z = q.z; }
    spot(this.zone, `t${t.to}`); sfx.secret(); this.view.follow(q.x, q.z, 0, true); this.ui.toast('你從密道的另一頭爬了出來'); this.ui.dirty(); this.ui.save();
  }
  private syncNpc() {
    const s = this.s, z = this.p.zone;
    if (refreshBounty(s)) { for (const e of [...this.enemies]) { const i = bountyIndex(e.id); if (i >= 0 && !s.bounty!.list[i].on) this.removeEnemy(e); } }
    if (ADV.refreshBoard(s) && z === 'village') { this.ui.toast('冒險者公會換上了新的委託', 'good'); this.ui.dirty(); }
    if (s.week === undefined && !s.visit) for (const x of snatch(s)) if (z === 'village') { this.ui.toast(`${TEAMS[x.team].name}接走了委託「${ADV.jobOf(x.id).name}」`); this.ui.dirty(); }
    const has = (k: Npc['k']) => this.npcs.find((n) => n.k === k), h = this.def.half, side = this.zone.seed % 2 ? 1 : -1;
    const add = (want: Npc['k'], x: number, z: number, r: number, who = 0) => {
      const at = resolve(this.cs, x, z, r), actor = new Actor(want === 'store' && isWan(s) ? 'wankeep' : want === 'captive' || want === 'survivor' ? `crew${who % 4}` as 'crew0' : want), mark = mesh(markGeo());
      actor.root.position.set(at.x, 0, at.z); mark.position.y = MARK_Y;
      const [name0, color] = NPC_TAG[want], name = want === 'chief' ? headName(s) : want === 'store' ? shopWho(s, 'store') : name0;
      actor.root.add(mark, nameTag(want === 'captive' || want === 'survivor' ? crewName(who) : name, color));
      this.view.world.add(actor.root);
      this.npcs.push({ k: want, who, x: at.x, z: at.z, actor, mark });
    };
    if (z === 'home') { if (!has('chen') && chenHome(s)) add('chen', 3.5, 21, 0.6); this.syncFest(); if (!has('host') && festOf(s)) add('host', -6.5, 18, 0.6); }
    else if (z === 'village') { for (const [k, id, i] of KEEPERS) if (!has(k) && hallOpen(id, this.town.tier)) { const at = keeperAt(id, i); add(k, at.x, at.z, 0.45); } for (const d of this.world.decor) if (d.t === 'stall' && !has('fisher')) add('fisher', d.x, d.z + 1.3, 0.5); else if (d.t === 'depot' && !has('depot')) add('depot', d.x, d.z + 1.4, 0.5);
      if (!has('cross')) add('cross', TRADER.x, TRADER.z, 0.5);
      const v = has('enchanter'), here = enchanterHere(s);
      if (here && !v) { add('enchanter', ENCHANTER.x, ENCHANTER.z, 0.5); this.ui.toast('馬卡斯的老朋友薇拉來到村裡，就在鐵匠鋪前面！可以附魔、強化與打洞', 'good'); }
      else if (!here && v) { v.actor.dispose(); this.npcs.splice(this.npcs.indexOf(v), 1); this.target = null; if (this.panel?.enchanter) this.ui.closePanel(); this.ui.toast('附魔師薇拉離開了村莊'); }
    }
    else {
      if (z === 'pit' && !has('pit')) add('pit', 2, 8, 0.5);
      if (z === 'maze' && this.world.shop && this.s.week === undefined && !stolen(this.zone) && !has('peddler')) { add('peddler', this.world.shop.x, this.world.shop.z, 0.5); this.ui.toast('這一層有迷宮商人！位置在小地圖上', 'good'); }
      if (z === 'maze' && stolen(this.zone) && !this.zone.killed.includes(KEEPER) && !this.enemies.some((e) => e.id === KEEPER)) this.keeper();
      if (z === 'snowcamp' && !has('ranger')) add('ranger', 2.4, 19.6, 0.6);
      if (z === 'harbor' && !has('fisher')) add('fisher', 5, h - 4, 0.6);
      if (this.letter() && !has('tenant')) { add('tenant', side * (h - 7), -h * 0.3, 0.8); this.ui.toast('收信的倖存者在地圖上的藍點', 'good'); }
      const who = s.week === undefined ? stranded(s, z, this.zone) : null;
      if (who !== null && !has('captive')) { add('captive', -side * (h - 7), -h * 0.45, 0.8, who); this.ui.toast('有人在求救！位置是地圖上的紫點', 'good'); }
    }
    if (z !== 'home') this.syncFest();
    if (this.scene?.who !== undefined && eventNow(s) && !has('survivor')) add('survivor', this.scene.x, this.scene.z, 0.6, this.scene.who);
    for (const n of this.npcs) n.mark.visible = isBond(n.k) && errandReady(s, n.k) ? true : n.k === 'dealer' || n.k === 'inn' || n.k === 'fisher' || n.k === 'depot' || n.k === 'pit' || n.k === 'peddler' ? false : n.k === 'baker' ? freeLeft(s) > 0 : n.k === 'scholar' ? (!usedToday(s, 'lesson') || courseReady(s)) : n.k === 'banker' || n.k === 'auctioneer' ? false : n.k === 'priest' ? !blessNow(s) : n.k === 'enchanter' ? true : n.k === 'cross' ? Array.from({ length: DEALS }, (_, i) => crossLeft(s, i)).every((k) => k > 0) : n.k === 'ranger' ? !SN.heated(s) || SN.campPay(s) || !SN.dutyPaid(s) : n.k === 'host' ? giftReady(s, Date.now()) : n.k === 'chen' ? bondOf(s, 'chen').talk < questDay(s.time) : n.k === 'survivor' ? true : n.k === 'giver' ? s.adv.list.some((x) => ADV.jobReady(s, x)) || s.quests.list.some((q) => questReady(s, q)) || s.adv.board.some((id) => !ADV.jobLock(s, id)) : n.k === 'master' ? ADV.examLock(s) === null : n.k === 'judge' ? s.adv.rank >= ADV.JUDGE.rank && stock(s, 'curio') > 0 : isShop(n.k) ? n.k === 'chief' && !!storyOf(s) && (!s.village.on || storyReady(s)) : n.k === 'captive' || this.letter();
  }
  // ---------- 節慶會場 ----------
  private belts: Belts | null = null;
  /** 首領在門打開後才現身 */
  private hallReady(id: string) { return id === 'hallboss1' ? LB.opened(this.zone, 'gears') : id === 'hallboss2' ? LB.opened(this.zone, 'final') : true; }
  private hallBoss(i: 1 | 2) {
    const e = this.world.enemies.find((x) => x.id === `hallboss${i}`)!;
    this.spawn(e.t, e.x, e.z, e.id); sfx.boss(); this.view.shake = 0.5; this.ui.toast(`${foeName(e.t)}出現了！`, 'bad');
  }
  private festQuest() { const t = questTick(this.s); if (t) { sfx.goal(); this.ui.toast(`${questNow(this.s)!.title}：${t}`, 'good'); this.ui.dirty(); this.ui.save(); } }
  // ---------- 救援倖存者 ----------
  private plea: { n: Npc; bar: THREE.Group } | null = null;
  /** 被包圍的倖存者會持續失血，清光喪屍才會停 */
  private pleaTick(dt: number) {
    const e = eventNow(this.s), n = e?.k === 'rescue' && e.z === this.p.zone ? this.npcs.find((x) => x.k === 'survivor') : undefined;
    if (!e || !n) { this.plea = null; return; }
    const left = this.enemies.filter((x) => x.id.startsWith('event')).length;
    if (e.hp === undefined) {
      if (!e.killed.length && Math.hypot(n.x - this.p.x, n.z - this.p.z) > SIEGE_NEAR) return;
      e.hp = 100; sfx.warn(); this.ui.toast(`${crewName(n.who)}被包圍了！在對方倒下前清掉喪屍`, 'bad');
    }
    if (this.plea?.n !== n) {
      const bar = new THREE.Group(), bg = new THREE.Mesh(barGeo, barBg), fg = new THREE.Mesh(barGeo, pleaFg);
      bg.renderOrder = 5; fg.renderOrder = 6; bar.add(bg, fg); bar.position.y = 2.15; bar.rotation.x = -0.9; bar.scale.setScalar(1.3); n.actor.root.add(bar); this.plea = { n, bar };
    }
    const was = e.hp; e.hp = Math.max(0, e.hp - siegeDrain(left, eventFoes('rescue', this.p.level).length) * dt);
    this.plea.bar.quaternion.copy(n.actor.root.quaternion).invert().multiply(this.view.camera.quaternion);
    const f = Math.max(0.001, e.hp / 100), fg = this.plea.bar.children[1]; fg.scale.x = f; fg.position.x = (f - 1) / 2;
    if (was > 30 && e.hp <= 30) { sfx.error(); this.ui.toast(`${crewName(n.who)}快撐不住了！`, 'bad'); }
    if (e.hp > 0) return;
    loseEvent(this.s); this.plea = null; n.actor.dispose(); this.npcs.splice(this.npcs.indexOf(n), 1); this.target = null;
    this.powers.smoke(null); sfx.error(); this.ui.toast(`${crewName(n.who)}沒能撐到最後……`, 'bad'); this.ui.save();
  }
  /** 今天的節慶首領 */
  festBoss: Enemy | null = null;
  private fireworks = new Fireworks();
  /** 依現實日期開始或結束節慶活動，並佈置避難所與首領 */
  private syncFest() {
    const s = this.s, z = this.p.zone;
    if (s.week !== undefined) return;
    const turn = rollFest(s, Date.now());
    if (turn.shut && z === 'festhall') { this.ui.toast('節慶活動結束，會場關閉了'); this.portalHome(); return; }
    if (turn.began) { const d = festOf(s)!; sfx.fanfare(); this.ui.toast(`${d.icon} ${d.name}活動開始！回避難所找節慶使者領禮物`, 'good'); this.ui.save(); }
    const d = festOf(s);
    if (z === 'home') {
      if (d && !this.objs.has(`fest${s.fest!.id}`)) this.put(`fest${s.fest!.id}`, mesh(festGeo(s.fest!.id)), -10.5, 22, s.fest!.id === 'dragon' ? 1.2 : 0);
      if (!d) { for (const id of FEST_IDS) this.drop(`fest${id}`); const n = this.npcs.find((x) => x.k === 'host'); if (n) { n.actor.dispose(); this.npcs.splice(this.npcs.indexOf(n), 1); this.target = null; if (this.panel?.fest) this.ui.closePanel(); } }
    }
    if (this.festBoss && !this.enemies.includes(this.festBoss)) this.festBoss = null;
    if (d && z === BOSS_ZONE && !this.festBoss && bossReady(s, Date.now())) {
      const at = openSpot(z, this.world, hash(`fest${dayKey(Date.now())}`), 3) ?? { x: 0, z: 0 };
      this.spawn(d.boss, at.x, at.z, 'festboss'); this.festBoss = this.enemies.at(-1)!;
      this.ui.toast(`${d.bossName}在這附近出沒，小地圖上標出了位置`, 'bad');
    }
  }
  /** 新的倖存者沒有床時，獸人讓出專屬床 */
  roomed() { const text = makeRoom(this.s); if (!text) return; if (this.p.zone === 'home') for (const b of bedsIn(this.s)) this.drawBuild(b); this.ui.toast(text); this.ui.save(); }
  private rescue(n: Npc) {
    const err = recruit(this.s, n.who, this.zone);
    if (err) { sfx.error(); this.ui.toast(err, 'bad'); return; }
    n.actor.dispose(); this.npcs.splice(this.npcs.indexOf(n), 1); this.target = null;
    sfx.goal(); this.ui.toast(`${crewName(n.who)}先回避難所了，回去後可以安排工作`, 'good'); this.roomed();
    this.xp(40); this.goals(); this.ui.save();
  }
  /** 拋竿；咬鉤時再按一次收竿 */
  private cast() {
    const t = this.target, sea = t?.k === 'pond' ? t.sea : undefined, w = sea ?? this.world.pond!, p = this.p, f = this.fish;
    const gate = inRealm(this.s) ? this.s.realm!.now! : undefined;
    if (!f) {
      if (this.cd > 0) return;
      if (gate && (gate.fished ?? 0) >= REALM_CASTS) { this.cd = 0.4; this.ui.toast('池面恢復平靜，這裡已經釣不到東西了'); return; }
      const a = Math.atan2(w.x - p.x, w.z - p.z), bob = mesh(bobGeo());
      this.face = a; bob.position.set(p.x + Math.sin(a) * 3.2, 0.1, p.z + Math.cos(a) * 3.2);
      this.view.world.add(bob); const bait = count(this.s.inv, 'bait') > 0;
      if (bait) { removeItem(this.s.inv, 'bait', 1); this.ui.dirty(); }
      this.fish = { t: biteDelay(undefined, bait), bob, bait };
      this.actor.attack(); sfx.splash();
      return;
    }
    if (f.t > 0) return this.endFish('太早收竿，魚嚇跑了');
    const c = catchFish(undefined, undefined, { sea: !!sea, realm: gate?.w, night: R.isNight(this.s.time), bait: f.bait, deep: this.handItem?.id === 'deep_rod', season: W.seasonAt(this.s.time) });
    if (isFish(c.id) && Math.random() < titleBonus(this.s, 'fish')) c.n++;
    if (gate) gate.fished = (gate.fished ?? 0) + 1;
    this.endFish(); this.give(c.id, c.n); sfx.splash(); this.actor.attack();
    const rare = RARE_FISH.includes(c.id);
    if (logFish(this.s, c.id, c.n)) { this.ui.toast(`第一次釣到${item(c.id).name}！`, 'good'); sfx.fanfare(); } else if (rare) { this.ui.toast(`釣到稀有的${item(c.id).name}！`, 'good'); sfx.rare(); }
    this.wearHand(); this.xp(rare ? 40 : gate ? 20 : sea ? 9 : 6); this.goals(); this.ui.dirty();
  }
  private endFish(msg = '') {
    this.fish?.bob.removeFromParent(); this.fish = null; this.cd = 0.4;
    if (msg) this.ui.toast(msg);
  }
  private updateFish(dt: number, moving: boolean) {
    const f = this.fish;
    if (!f) return;
    if (moving || this.target?.k !== 'pond' || !isRod(this.handItem?.id) || this.panel) return this.endFish();
    const was = f.t;
    f.t -= dt;
    if (was > 0 && f.t <= 0) { sfx.bite(); this.ui.float('！', f.bob.position.x, f.bob.position.z, 'crit'); }
    f.bob.position.y = f.t > 0 ? 0.1 + Math.sin(performance.now() / 400) * 0.03 : -0.06 + Math.sin(performance.now() / 45) * 0.05;
    if (f.t < -BITE_WINDOW) this.endFish('魚跑掉了');
  }
  /** 推進任務並提示進度 */
  quest(e: ADV.JobEvent) {
    for (const r of ADV.jobEvent(this.s, e)) { if (r.full) sfx.goal(); this.ui.toast(r.full ? `委託「${r.name}」達成，回冒險者公會交件` : `${r.name}：${r.text}`, r.full ? 'good' : 'info'); this.ui.dirty(); }
    if (e.k === 'kill' || e.k === 'mail' || e.k === 'search') for (const q of questEvent(this.s, e)) {
      const d = questOf(q), full = q.prog >= d.n;
      if (full) sfx.goal();
      this.ui.toast(full ? `任務達成：${questName(d)}，到冒險者公會領獎` : `${questName(d)} ${q.prog}/${d.n}`, full ? 'good' : 'info');
      this.ui.dirty();
    }
  }
  /** 前往防衛戰的路程消耗；回傳原因表示不能出發 */
  tdTravel(): string | null {
    if (this.s.horde.wave) return '屍潮包圍了避難所，無法離開';
    const t = TD_TRAVEL;
    this.p.food = Math.max(0, this.p.food - t.food); this.p.water = Math.max(0, this.p.water - t.water);
    this.s.time += t.minutes; EV.tickPet(this.s, t.minutes);
    this.keys.clear(); this.ui.save();
    return null;
  }
  /** 領取防衛戰獎勵，放不下的留在腳邊 */
  tdClaim(diff: Diff, grade: Grade, map: MapId) { return this.trialPrize(claimTd(this.s, diff, grade, map)); }
  rogueClaim(diff: RogueDiff, grade: RGrade) { return this.trialPrize(claimRogue(this.s, diff, grade)); }
  /** 特殊關卡的獎勵已放進背包，放不下的留在腳邊 */
  private trialPrize(out: { reward: { xp: number }; left: Slot[] } | string): string | null {
    if (typeof out === 'string') return out;
    if (out.left.length) {
      const bag: Bag = { id: this.s.nextId++, zone: this.p.zone, x: this.p.x, z: this.p.z, items: out.left, corpse: false };
      this.s.bags.push(bag); this.drawBag(bag); this.ui.toast('背包放不下，其餘獎勵在腳邊的袋子裡');
    }
    sfx.quest(); this.xp(out.reward.xp); this.goals(); this.ui.save();
    return null;
  }
  /** 這張地圖有信要送：公會委託或改版前接下的任務 */
  letter() { const old = mailHere(this.s, this.p.zone); return ADV.letterTo(this.s, this.p.zone) || (!!old && !old.prog); }
  /** 向公會交件 */
  finishJob(k: number) {
    const r = ADV.finishJob(this.s, k);
    if (typeof r === 'string') { sfx.error(); this.ui.toast(r, 'bad'); return; }
    const got = [...(r.prize.token ? [`金幣 ×${r.prize.token}`] : []), ...r.prize.items.map(([id, n]) => `${advItem(id).name} ×${n}`), `經驗 +${r.prize.xp}`].join('、');
    if (r.up) { sfx.fanfare(); this.powers.wave(ADV.RANK_COLOR[r.up], 5, this.p.x, this.p.z); this.p.hp = Math.min(this.p.hp, R.maxHp(this.s)); this.ui.toast(`恭喜升上 ${ADV.RANKS[r.up]} 級冒險者！賀禮：${got}`, 'good'); }
    else { sfx.quest(); this.ui.toast(`${r.job.saga ? '連鎖劇情' : '委託'}「${r.job.name}」結案：${got}、功勳 +${r.prize.merit}`, 'good'); }
    if (r.end) { sfx.fanfare(); this.powers.wave(r.end.color, 6); this.ui.toast(r.end.end, 'good'); this.ui.toast(`長期影響：${r.end.gain}`, 'good'); }
    this.xp(r.prize.xp); this.syncNpc(); this.goals(); this.checkCodex(); this.ui.dirty(); this.ui.save();
  }
  claim(k: number) {
    const d = claimQuest(this.s, k);
    if (typeof d === 'string') { sfx.error(); this.ui.toast(d, 'bad'); return; }
    sfx.quest(); this.ui.toast(`完成任務：金幣 ×${d.reward.token}、${item(d.reward.id).name} ×${d.reward.n}、經驗 +${d.reward.xp}`, 'good');
    this.xp(d.reward.xp); this.syncNpc(); this.goals(); this.ui.save();
  }
  /** 依存檔與時間，讓寵物、流浪狗、商人出現或離開 */
  syncVisitors(quiet = false) {
    if (this.s.visit) return;
    this.syncNpc();
    const s = this.s, pet = s.pet, home = this.p.zone === 'home';
    const show = !!pet && s.time >= pet.downUntil && (home || pet.mode === 'follow') && !this.duel;
    if (show && !this.pet) this.pet = new PetUnit(this, pet!.mode === 'home' ? 1.5 : this.p.x + 1, pet!.mode === 'home' ? 4.5 : this.p.z + 0.6);
    else if (!show && this.pet) { this.pet.actor.dispose(); this.pet = null; if (this.panel?.pet) this.ui.closePanel(); }

    const want = home && EV.traderHere(s.time) ? 'trader' : home && EV.gamblerHere(s.time) ? 'gambler' : EV.strayAt(s, this.p.zone) && s.week === undefined ? 'stray' : null, wild = EV.strayAt(s, this.p.zone);
    if (this.visitor && this.visitor.k !== want) {
      if (this.visitor.k !== 'stray') this.ui.toast(`${this.visitor.k === 'trader' ? '行動' : '旅行'}商人離開了`);
      if (this.panel?.trader || this.panel?.slot !== undefined) this.ui.closePanel();
      this.visitor.actor.dispose(); for (const m of this.visitor.machines) m.o.removeFromParent();
      this.visitor = null; this.rebuild();
    }
    if (want && !this.visitor) {
      const w = this.world.pond, den = wild && EV.PETS[wild].at, at = want === 'stray' ? w ? resolve(this.cs, w.x + w.r + 2, w.z, 0.5) : resolve(this.cs, den!.x, den!.z, 0.7) : want === 'gambler' ? this.stall() : resolve(this.cs, 4, 25, 0.8);
      const actor = new Actor(want === 'stray' && wild !== 'dog' ? wild! : want);
      actor.root.position.set(at.x, 0, at.z);
      this.view.world.add(actor.root);
      this.visitor = { k: want, ...(want === 'stray' ? { pet: wild! } : {}), x: at.x, z: at.z, actor, machines: [] };
      if (want === 'gambler') {
        MACHINES.forEach((_, i) => {
          const o = mesh(slotGeo(i)), x = at.x + 1.7 + i * 1.5;
          o.position.set(x, 0, at.z); this.view.world.add(o);
          this.visitor!.machines.push({ x, z: at.z, o });
        });
        this.rebuild();
        if (!quiet) sfx.craft();
        this.ui.toast(`旅行商人與拉霸機來到避難所${at.z > 15 ? '南' : at.z < -15 ? '北' : at.x > 0 ? '東' : '西'}側，19:00 離開`, 'good');
      }
      if (want === 'trader') { if (!quiet) sfx.craft(); this.ui.toast('行動商人在避難所南側，18:00 離開', 'good'); }
    }
  }
  /** 在避難所外圍找一塊放得下商人與三台機器的空地 */
  private stall(): { x: number; z: number } {
    let best = { x: -9, z: 25 }, score = -1;
    for (const [x, z] of [[-9, 25], [8, 25], [-15, 25], [14, 25], [-9, -25], [6, -25], [-27, 14], [-27, -4], [23, 14], [23, -4]]) {
      const room = Math.min(...this.cs.map((c) => Math.hypot(Math.max(0, Math.abs(c.x - x - 2.3) - 3.2), c.z - z) - (c.r ?? 0.8)), 2.5);
      if (room > score) { score = room; best = { x, z }; }
    }
    return best;
  }
  petPanel() {
    const p = this.s.pet, name = p ? EV.petDef(p).name : '';
    if (p && (this.pet || (this.p.zone === 'home' && this.s.kennel?.length))) this.ui.openPanel({ title: name, slots: p.pack, pet: true, x: this.p.x, z: this.p.z });
    else if (this.s.pet && this.s.time < this.s.pet.downUntil) this.ui.toast(`${name}還要休養約 ${Math.ceil((this.s.pet.downUntil - this.s.time) / 60)} 小時`, 'bad');
    else if (this.s.stable?.have.length || this.s.stable?.cars) this.ui.openPanel({ title: '坐騎', mount: true, x: this.p.x, z: this.p.z });
    else this.ui.toast(this.s.pet ? `${name}留守在避難所` : '你還沒有寵物。松樹林的水塘邊有隻流浪狗');
  }
  put(key: string, o: THREE.Object3D, x: number, z: number, rot = 0, s = 1) {
    this.objs.get(key)?.removeFromParent();
    o.position.set(x, 0, z); o.rotation.y = rot; o.scale.setScalar(s);
    this.objs.set(key, o);
    this.view.world.add(o);
  }
  drop(key: string) { this.objs.get(key)?.removeFromParent(); this.objs.delete(key); }
  /** 開過的容器記錄在區域存檔中，重新載入後仍維持開啟外觀 */
  drawBox(b: GBox) { this.put(`x${b.id}`, boxMesh(b.t, this.boxState(b) !== 'closed'), b.x, b.z, b.rot); }
  boxState(b: GBox): 'closed' | 'opened' | 'empty' {
    const loot = this.zone.loot[b.id];
    return !loot ? 'closed' : loot.some(Boolean) ? 'opened' : 'empty';
  }
  private drawBag(b: Bag) {
    if (b.zone === 'maze') b.d ??= this.s.maze.d; if (b.zone === 'realm') b.d ??= this.s.realm!.now!.d;
    if (!b.prize) return this.put(`g${b.id}`, mesh(bagGeo(b.corpse)), b.x, b.z);
    const o = new THREE.Group(); o.add(boxMesh('seachest', b.prize === 2));
    if (b.prize === 1) { const g = b.q === undefined ? null : QUALITY[b.q], t = nameTag(this.chestName(b), b.star ? STARS[b.star - 1].color : g?.color ?? '#ffd76a'); t.position.y = 2.2; o.add(t);
      if (g) { const h = mercyRing(g.color); h.scale.setScalar(1.35); o.add(h); (b.q === 3 ? RAINBOW : [gradeBeam[b.q!]]).forEach((m, i) => { const l = new THREE.Mesh(beamGeo, m), a = i * 2.094; l.scale.set(0.5, 0.45, 0.5); if (b.q === 3) l.position.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3); o.add(l); }); }
      else if (b.from) { const l = new THREE.Mesh(beamGeo, chestBeam); l.scale.set(0.5, 0.45, 0.5); o.add(l); } }
    this.put(`g${b.id}`, o, b.x, b.z); }
  private chestName(b: Bag) { return b.star ? `${'★'.repeat(b.star)} ${STARS[b.star - 1].name}的寶箱` : b.from ? `${foeName(b.from)}的${b.q === undefined ? '' : QUALITY[b.q].name}寶箱` : '屍潮寶箱'; }
  /** 正在收集首領掉落時的暫存；平常為 null */
  private haul: Slot[] | null = null;
  /** 正從空中落下的首領寶箱 */
  private falls: { o: THREE.Object3D; b: Bag; t: number }[] = [];
  private dropChest(e: Enemy, items: Slot[], grade?: Quality, star = 0) {
    const q = resolve(this.cs, e.x, e.z, 0.6), b = putChest(this.s, e.t, items, q.x, q.z, grade);
    if (!b) return; if (star > 3) b.star = star as 4 | 5;
    this.drawBag(b);
    const o = this.objs.get(`g${b.id}`)!; o.visible = false; this.falls.push({ o, b, t: -0.6 });
  }
  /** 加速落下，落地後才能打開 */
  private fallTick(dt: number) {
    for (const f of [...this.falls]) {
      const was = f.t; f.t += dt;
      if (was < 0 && f.t >= 0) this.powers.wave('#ffd76a', 1.6, f.b.x, f.b.z);
      f.o.visible = f.t >= 0;
      const k = Math.min(1, Math.max(0, f.t / 0.75)); f.o.position.y = 15 * (1 - k * k); f.o.rotation.y = (1 - k) * 5;
      if (k < 1) continue;
      this.falls.splice(this.falls.indexOf(f), 1); f.o.position.y = 0; f.o.rotation.y = 0;
      sfx.thud(); this.view.shake = Math.max(this.view.shake, 0.6); this.powers.wave('#ffe9b0', 3.2, f.b.x, f.b.z);
    }
  }
  drawBuild(b: Building) {
    const o = mesh(buildGeo(b.t, b.tier, b.lv, b.c), CRAFT), kind = BUILDS[b.t].kind;
    if (b.t === 'beacon') o.add(beamOf(b.lv ?? 0));
    const label = b.tag && tagTitle(b);
    const mine = b.t === 'bed' && bedTag(this, b); if (mine) o.add(mine);
    const makes = makeTitle(b);
    if (makes) { const t = nameTag(makes, '#8fe6ff'); t.scale.set(2.5, 0.625, 1); t.position.y = b.t === 'furnace' ? 2.45 : 1.85; o.add(t); }
    if (label) { const t = nameTag(label, '#ffe2a8'); t.scale.set(2.3, 0.575, 1); t.position.y = b.t === 'chest' ? 1.35 : 2.15; o.add(t); }
    if (this.view.art && b.t !== 'floor' && b.t !== 'rug') o.add(kind === 'edge' ? contact(3, 1.5, 1) : b.t === 'chair' || b.t === 'lamp' ? contact(1.4, 1.4) : contact(2.5, 2.2));
    if (kind === 'edge') this.put(`d${b.id}`, o, b.x * 2, b.z * 2, this.doorAngle(b), b.dir ? 1.004 : 1); // 轉角的柱子略為錯開，避免兩面重疊閃爍
    else {
      this.put(`d${b.id}`, o, b.x * 2 + 1, b.z * 2 + 1, -(b.rot ?? 0) * Math.PI / 2);
      if (b.t === 'garage' && !this.s.visit) { const k = CAR_IDS.find((x) => x === this.s.stable?.sel) ?? CAR_IDS.find((x) => carOf(this.s, x)); if (k && carOf(this.s, k)) { const c = carMesh(k, carOf(this.s, k)!.kit).root; c.scale.setScalar(k === 'moto' ? 0.86 : 0.7); c.position.set(0, 0.07, 0.1); o.add(c); } }
      if (isShow(b.t)) showItems(b.t, b.box, o);
      if (b.t === 'boss_shelf') { polish(this.s, b); showFigures(b.who, o); }
      if (b.t === 'garden') { const on = (b.warm ?? 0) > this.s.time; if (on) { o.add(dome()); this.domes.add(b.id); } else this.domes.delete(b.id); }
      if (b.tree) { const c = mesh(homeTree(b.tree.k, b.tree.out > 0)); c.position.y = 0.1; c.scale.setScalar(b.tree.young ? 0.45 : 0.85); o.add(c); }
      if (b.t === 'garden' && b.job) { const c = mesh(cropGeo(b.job.out > 0, b.job.r)); o.add(c); if (b.job.mut) { const k = MUT_IDS.find((m) => b.job!.mut![m])!, halo = mercyRing(MUTS[k].color); halo.scale.setScalar(1.25); o.add(halo); const t = nameTag(`${MUTS[k].icon} ${MUTS[k].name}`, MUTS[k].color); t.scale.set(2, 0.5, 1); t.position.y = 1.7; o.add(t); } }
    }
  }
  /** 開門方向：往玩家的反方向轉，讀檔時一律用預設方向 */
  private doorSide = new Map<number, number>();
  private doorAngle(b: Building) { return (b.dir ? -Math.PI / 2 : 0) + (b.open ? 1.45 * (this.doorSide.get(b.id) ?? 1) : 0); }
  private swings: { o: THREE.Object3D; to: number }[] = [];
  private swingDoors(dt: number) {
    this.swings = this.swings.filter((s) => {
      const d = s.to - s.o.rotation.y, step = dt * 7;
      s.o.rotation.y = Math.abs(d) <= step ? s.to : s.o.rotation.y + Math.sign(d) * step;
      return Math.abs(d) > step;
    });
  }
  private toggleDoor(b: Building) {
    const from = this.doorAngle(b);
    b.open = !b.open;
    // 正轉時門往 -z（橫門）或 +x（直門）開
    if (b.open) this.doorSide.set(b.id, b.dir ? (this.p.x > b.x * 2 ? -1 : 1) : (this.p.z < b.z * 2 ? -1 : 1));
    sfx.door(); this.drawBuild(b); this.rebuild();
    const o = this.objs.get(`d${b.id}`)!;
    o.rotation.y = from; this.swings.push({ o, to: this.doorAngle(b) });
  }
  /** 這裡能不能架營火；挑戰、防衛戰與參觀中不行 */
  get campable() { const s = this.s; return canCamp(this.p.zone) && s.week === undefined && !s.rush && !s.arena && !s.visit && !this.siege; }
  /** 在身前的空地架起營火 */
  pitch() {
    const bad = (t: string) => { sfx.error(); this.ui.toast(t, 'bad'); };
    if (!this.campable) return bad('這裡不能生火');
    const roofed = (x: number, z: number) => !inRealm(this.s) && X.sheltered(this.p.zone, x, z);
    if (roofed(this.p.x, this.p.z)) return bad('室內不能生火，到外面的空地再架');
    const w = this.world, { x: px, z: pz } = this.p, lim = this.def.half - 2;
    const free = (x: number, z: number) => {
      const q = resolve(this.cs, x, z, 0.75), far = (o: { x: number; z: number }, d: number) => Math.hypot(o.x - x, o.z - z) > d;
      return Math.abs(x) < lim && Math.abs(z) < lim && Math.hypot(q.x - x, q.z - z) < 0.01 && !blocked(this.cs, px, pz, x, z, false) && w.nodes.every((o) => far(o, 1)) && w.boxes.every((o) => far(o, 1.5)) && this.enemies.every((o) => far(o, 1.2)) && this.npcs.every((o) => far(o, 1.3)) && !roofed(x, z)
        && [...(w.stairs ?? []), ...(w.rites ?? []), ...(w.exit ? [w.exit] : [])].every((o) => far(o, 2.2)) && (!w.pond || far(w.pond, w.pond.r + 0.9));
    };
    for (let i = 0; i < 24; i++) {
      const a = this.face + (i % 2 ? 1 : -1) * Math.ceil((i % 12) / 2) * 0.52, r = i < 12 ? 1.6 : 2.2, x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r;
      if (!free(x, z)) continue;
      const b = pitchCamp(this.s, x, z);
      if (typeof b === 'string') return bad(b);
      if (this.auto.on) this.auto.stop('自動採集已關閉');
      this.drawBuild(b); this.rebuild(); sfx.build(); this.xp(4); this.ui.toast('營火架好了，按互動就能烤肉、烤魚和煮水', 'good'); this.ui.dirty(); this.ui.save(); return;
    }
    bad('附近沒有空地，換個地方再架');
  }
  /** 收起營火 */
  unpitch() {
    const b = campOf(this.s), err = strikeCamp(this.s);
    if (err || !b) { sfx.error(); this.ui.toast(err ?? '', 'bad'); return; }
    this.ui.closePanel(); this.drop(`d${b.id}`); this.target = null; this.rebuild(); sfx.break(); this.ui.save();
  }
  private stride = { x: 0, z: 0 };
  /** 走近門自動打開，離開後自動關上 */
  private autoDoors() {
    if (this.p.zone !== 'home') return;
    const go = this.moving2 ? this.stride : null, friends = [...this.pet ? [this.pet] : [], ...this.defense.units, ...this.allies.unit ? [this.allies.unit] : []];
    let foes: Enemy[] | null = null;
    for (const b of this.s.builds) if (b.t === 'door') {
      foes ??= this.enemies.filter((e) => !isMeek(e.t) && !inert(e.id));
      if (doorWants(b, this.p, go, friends, foes, !!b.open && this.doorBusy(b)) !== !!b.open) this.toggleDoor(b);
    }
  }
  private nearBuild(b: Building, x: number, z: number, m: number) {
    if (BUILDS[b.t].kind === 'edge') {
      const cx = b.x * 2 + (b.dir ? 0 : 1), cz = b.z * 2 + (b.dir ? 1 : 0);
      return Math.abs(x - cx) < (b.dir ? 0.2 : 1) + m && Math.abs(z - cz) < (b.dir ? 1 : 0.2) + m;
    }
    return Math.abs(x - b.x * 2 - 1) < 1 + m && Math.abs(z - b.z * 2 - 1) < 1 + m;
  }
  private colliderOf(b: Building): Collider | null {
    const def = BUILDS[b.t];
    if (!def.solid || b.open) return null;
    if (def.kind === 'edge') return { x: b.x * 2 + (b.dir ? 0 : 1), z: b.z * 2 + (b.dir ? 1 : 0), w: b.dir ? 0.3 : 2, d: b.dir ? 2 : 0.3, tall: true, build: b };
    const size: Partial<Record<BuildType, [number, number]>> = { pen: [1.96, 1.96], beacon: [1.5, 1.5], altar: [1.6, 1.6], compass: [1.5, 1.5], guild_banner: [0.9, 0.5], guild_crest: [1.2, 0.9], sword_shrine: [1.3, 1.3], war_drum: [1.4, 1], soul_lamp: [0.8, 0.8], dragon_egg: [1.5, 1.2], workbench: [1.7, 0.95], gun_bench: [1.8, 0.95], gem_bench: [1.6, 0.95], garage: [1.9, 1.9], bookcase: [1.74, 0.55], desk: [1.56, 0.86], ward_bed: [1.05, 1.85], medshelf: [1.44, 0.55], weaponrack: [1.7, 0.5], sandbag: [1, 0.7], winerack: [1.66, 0.55], toolwall: [1.86, 0.45], incubator: [1.4, 1.1], assembler: [1.7, 1.5], boss_shelf: [1.9, 0.9], greenhouse: [1.1, 0.9], dummy: [0.9, 0.9], chest: [1.3, 0.85], bed: [1.05, 1.8], turret: [1.2, 1.2], recycler: [1.4, 1], robot: [1.2, 1.2], furnace: [1.35, 1.2], campfire: [1, 1], rain: [1.1, 1.1], kitchen: [1.85, 0.85], cabinet: [1.6, 0.65], rift: [1.7, 0.7], stand: [1, 0.8], trophy: [1.9, 0.5], table: [1.6, 1.1], chair: [0.6, 0.6], lamp: [0.4, 0.4] };
    let [w, d] = size[b.t] ?? [1.5, 1.5];
    if ((b.rot ?? 0) % 2) [w, d] = [d, w];
    return { x: b.x * 2 + 1, z: b.z * 2 + 1, w, d, tall: false, build: b };
  }
  /** 家具套組：在自己家重新計算，達成或失效時提示 */
  private furnishRooms() {
    if (this.p.zone !== 'home' || this.s.visit) return;
    const now = roomsOf(this.s.builds), was = this.s.rooms ?? [];
    for (const id of now) if (!was.includes(id)) { sfx.fanfare(); this.ui.toast(`${ROOMS[id].icon} 「${ROOMS[id].name}」完成！${ROOMS[id].text}`, 'good'); }
    for (const id of was) if (!now.includes(id)) this.ui.toast(`${ROOMS[id].icon} 「${ROOMS[id].name}」不完整了，加成失效`, 'bad');
    if (now.length) this.s.rooms = now; else delete this.s.rooms;
  }
  /** 地形或建築改變後重建碰撞與燈光 */
  rebuild() {
    this.cs = [];
    const w = this.world;
    for (const n of w.nodes) if (NODES[n.t].solid) this.cs.push({ x: n.x, z: n.z, r: NODES[n.t].r * n.s, tall: true });
    for (const b of w.boxes) {
      const [bw, bd] = BOX_SIZE[b.t], turn = Math.abs(Math.sin(b.rot)) > 0.5;
      this.cs.push({ x: b.x, z: b.z, w: turn ? bd : bw, d: turn ? bw : bd, tall: false });
    }
    for (const r of w.walls) this.cs.push({ ...r, tall: true });
    for (const p of w.decor) {
      const q = DECOR_SIZE[p.t];
      if (p.t === 'well') this.cs.push({ x: p.x, z: p.z, r: 1.3, tall: false });
      else if (q) this.cs.push({ x: p.x, z: p.z, w: q[0], d: q[1], tall: ['tank', 'train', 'tower', 'cargo', 'cargoz', 'bridge', 'crane', 'carousel', 'coaster', 'booth'].includes(p.t) });
    }
    this.cs.push(...this.shaft.colliders, ...this.den.colliders, ...this.extras.flatMap((x) => x.colliders ?? []));
    if (w.lift) this.cs.push({ ...w.lift, tall: true });
    for (const l of w.locks ?? []) if (!LB.opened(this.zone, l.id)) this.cs.push({ x: l.x, z: l.z, w: l.w, d: l.d, tall: true });
    for (const o of w.rites ?? []) if (o.k !== 'relic') this.cs.push({ x: o.x, z: o.z, r: 0.75, tall: false });
    if (this.p.zone !== 'maze' && this.p.zone !== 'realm') for (const q of w.stairs ?? []) if (q.k === 'up') this.cs.push({ x: q.x, z: q.z, ...STAIR_SIZE, tall: true });
    if (this.show || this.duel) this.cs.push({ ...PIT_GATE, tall: false });
    if (this.siege && this.siege.gate.hp > 0) this.cs.push({ ...GATE, tall: false });
    for (const m of this.visitor?.machines ?? []) this.cs.push({ x: m.x, z: m.z, w: 0.95, d: 0.75, tall: false });
    for (const p of w.pumps) this.cs.push({ x: p.x, z: p.z, w: 1.6, d: 1.1, tall: false });
    if (w.pond) this.cs.push({ ...w.pond, tall: false });
    for (const r of w.sea ?? []) this.cs.push({ ...r, tall: false });
    if (this.p.zone === 'home') for (const b of this.s.builds) {
      const c = this.colliderOf(b);
      if (c) this.cs.push(c);
    }
    this.furnishRooms();
    const fire = campOf(this.s); if (fire) this.cs.push(this.colliderOf(fire)!);
    const lay = this.def.layout;
    this.nav = lay === 'village' || lay === 'hospital' || lay === 'ward' || lay === 'cave' || lay === 'maze' || lay === 'realm' || lay === 'island' || w.lift || w.lair || this.siege ? new Nav(this.def.half, this.cs) : null; this.navT = 0;
    this.siege?.renav(this.cs);
    this.dummies.sync(this.p.zone === 'home' && !this.s.visit);
    this.updateLamps();
  }
  /** 燈光數量固定，只點亮離玩家最近的幾盞 */
  private updateLamps() {
    if (this.cart.on) return; // 坑道的燈跟著車廂後退，由礦車自己控制
    if (this.p.zone !== 'home') {
      const far = (d: { x: number; z: number }) => Math.hypot(d.x - this.p.x, d.z - this.p.z);
      const fire = campOf(this.s), decor: { t: string; x: number; z: number }[] = fire ? [...this.world.decor, { t: 'fire', x: fire.x * 2 + 1, z: fire.z * 2 + 1 }] : this.world.decor;
      const near = decor.filter((d) => d.t === 'fire' || d.t === 'torch' || d.t === 'light' || (d.t === 'heater' && SN.heated(this.s))).sort((a, b) => far(a) - far(b));
      this.view.lamps.forEach((l, i) => { const d = near[i]; l.intensity = d?.t === 'heater' ? 30 : d?.t === 'fire' ? 22 : d && (this.view.dark || R.isNight(this.s.time)) ? 18 : 0; if (d) l.position.set(d.x, 1.9, d.z); });
      return;
    }
    const power: Partial<Record<BuildType, number>> = { beacon: 20, altar: 10, compass: 10, soul_lamp: 14, guild_crest: 9, sword_shrine: 7, dragon_egg: 9, campfire: 22, furnace: 9, kitchen: 7, lamp: 16, spotlight: 14 };
    const far = (b: Building) => Math.hypot(b.x * 2 + 1 - this.p.x, b.z * 2 + 1 - this.p.z);
    const lit = this.s.builds.filter((b) => power[b.t] && below(b.x) === this.cellar.below).sort((a, b) => far(a) - far(b));
    this.view.lamps.forEach((l, i) => {
      const b = lit[i];
      l.intensity = b ? power[b.t]! : 0;
      if (!b) return;
      const front = b.t === 'furnace' || b.t === 'kitchen' ? 0.9 : 0, a = (b.rot ?? 0) * Math.PI / 2;
      l.position.set(b.x * 2 + 1 - Math.sin(a) * front, b.t === 'lamp' ? 1.9 : 1.3, b.z * 2 + 1 + Math.cos(a) * front);
    });
  }

  // ---------- 物品 ----------
  /** 正在發擊倒敵人的掉落；點金聖甲蟲只加這一段 */
  private golden = false;
  give(id: string, n: number, x = this.p.x, z = this.p.z) {
    if (this.golden) n = this.charms.gold(id, n);
    if (this.haul) { if (n > 0) stow(this.haul, { ...newStack(id), n }); return; }
    const left = giveItem(this.s, id, n);
    if (n - left) { if (id === 'token') sfx.coin(); else sfx.loot(); }
    if (n - left) this.ui.float(`+${n - left} ${item(id).name}`, x, z, 'gain');
    if (left) { this.dropItem({ ...newStack(id), n: left }); this.ui.toast('背包已滿，物品掉在地上', 'bad'); }
    this.ui.dirty();
  }
  /** 獲得一把有詞綴的武器 */
  giveRare(n?: number, id: string = rareArms()[irand(Math.random, 0, 5)]) {
    const st = { ...newStack(id), a: rollAffix(id, Math.random, n) };
    if (this.haul) { stow(this.haul, st); return; }
    sfx.rare(); this.ui.toast(`獲得稀有武器：${gearName(st)}`, 'good');
    if (addStack(this.s.inv, st, bagMul(this.s))) { this.dropItem(st); this.ui.toast('背包已滿，物品掉在地上', 'bad'); }
    discover(this.s); this.ui.dirty();
  }
  dropItem(st: Stack) {
    let bag = this.s.bags.find((b) => bagHere(this.s, b) && !b.corpse && !b.prize && Math.hypot(b.x - this.p.x, b.z - this.p.z) < 2 && b.items.includes(null));
    if (!bag) {
      bag = { id: this.s.nextId++, zone: this.p.zone, x: this.p.x, z: this.p.z, items: Array(10).fill(null), corpse: false };
      this.s.bags.push(bag);
      this.drawBag(bag);
    }
    const left = addStack(bag.items, st, Infinity);
    if (left) this.dropItem({ ...st, n: left });
  }
  /** 關閉或搬空袋子後移除 */
  cleanBags() {
    this.s.bags = this.s.bags.filter((b) => {
      if (b.items.some(Boolean)) return true;
      this.drop(`g${b.id}`);
      if (this.panel?.bag === b) this.ui.closePanel();
      return false;
    });
  }
  /** 一鍵合成：經驗與目標和逐一製作相同 */
  fuseGems(to: FuseTo) {
    const r = fuse(this.s, to); if (r.err) { sfx.error(); this.ui.toast(r.err, 'bad'); return r; }
    const art = bonus(this.s, 'artisan'); for (const x of r.made) { if (art) this.xp(art); this.xp(3 + x.lv * 2); }
    for (const x of new Set(r.made)) if (following(this.s, item(x.out).name)) toggleFollow(this.s, item(x.out).name, x.cost);
    this.goals(); this.ui.dirty(); this.ui.save(); return r;
  }
  /** 神殿：祈求祝福或捐香油錢後的光與鐘聲 */
  blessed(pray: boolean) {
    this.town.adorn(); const b = blessNow(this.s); if (pray && b) blessFx(this, b.color, b.lv); else sfx.chime(0);
  }
  /** 跑速加成合計；疾風祝福最多補到 +100% */
  private pace(others: number) { return others + gustOf(this.s, others); }
  private xp(n: number) {
    const up = R.gainXp(this.s, n * (1 + guildXp(this.s)));
    if (up) { sfx.level(); this.ui.toast(`升級！目前等級 ${this.p.level}，獲得 1 技能點（按 K）`, 'good'); this.ui.save(); }
  }
  /** 已提示過的成就；進入遊戲時已達成的不再逐一跳通知 */
  private told: Set<string> | null = null;
  checkCodex() {
    if (this.s.week !== undefined) return;
    discover(this.s);
    const ready = achReady(this.s), told = this.told;
    if (told) for (const a of ready) if (!told.has(a.id)) { sfx.quest(); this.ui.toast(`成就達成：${a.name}，按 J 領獎`, 'good'); }
    this.told = new Set(ready.map((a) => a.id));
  }
  goals() {
    const haul = this.haul; this.haul = null; // 目標獎勵照常直接給
    const done = R.advanceGoal(this.s);
    if (done.length) sfx.goal();
    for (const i of done) { const { text, gift } = R.GOALS[i]; for (const [id, n] of gift) this.give(id, n); this.ui.toast(`🎯 目標完成：${text}。獲得${gift.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}`, 'good'); }
    this.haul = haul; this.ui.dirty();
  }
  craftTime(r: Recipe) { return r.time * (1 - bonus(this.s, 'hands')); }
  startCraft(r: Recipe, n = 1) {
    const idle = !this.orders.length;
    if (!R.addOrder(this.s, this.orders, r, n)) { sfx.error(); this.ui.toast(R.orderSize(this.orders) >= R.CRAFT_MAX ? `最多排 ${R.CRAFT_MAX} 份` : '材料不足', 'bad'); return; }
    if (idle) this.craftT = this.craftTime(r);
    if (following(this.s, item(r.out).name)) toggleFollow(this.s, item(r.out).name, r.cost); // 已經開始做了
    this.ui.dirty();
  }
  cancelCraft() { this.orders = []; this.ui.dirty(); }
  /** 攻擊或受傷時，目前這份從頭開始，排程保留 */
  private interruptCraft() { if (this.orders.length) this.craftT = this.craftTime(this.orders[0].r); }
  private updateCraft(dt: number) {
    const o = this.orders[0];
    if (!o || (this.craftT -= dt) > 0) return;
    const held = () => benches(this.s).reduce((a, x) => a + count(x, o.r.out), 0), before = held(), made = this.s.stats.crafted[o.r.out] ?? 0;
    const err = R.craft(this.s, o.r), n = (this.s.stats.crafted[o.r.out] ?? 0) - made;
    if (err) {
      sfx.error(); this.ui.toast(err === '背包已滿' ? `${this.p.zone === 'home' && benches(this.s).length ? '背包和工作台都滿了' : '背包已滿'}，製作排程已停止` : `${item(o.r.out).name}：${err}`, 'bad');
      if (err === '背包已滿') this.orders = []; else this.orders.shift();
    } else {
      this.autoEquip(o.r.out); sfx.craft(); if (bonus(this.s, 'artisan')) this.xp(bonus(this.s, 'artisan')); this.ui.toast(`${n > o.r.n ? '大師之手！' : ''}完成：${item(o.r.out).name} ×${n}${held() > before ? '（背包已滿，放在工作台）' : ''}`, 'good'); this.xp(3 + o.r.lv * 2);
      if (--o.n <= 0) this.orders.shift();
    }
    this.interruptCraft(); this.goals(); this.ui.dirty(); if (!err) this.ui.save();
  }
  /** code：按住的按鍵，投擲武器在放開時丟出 */
  pressSlot(i: number, code = 'click') {
    const st = this.s.inv[i];
    if (st && isToss(st.id)) {
      if (touch.on) { this.toss.pick(st.id); this.ui.toast(`已選用${item(st.id).name}：按住投擲鈕拖曳瞄準，點一下自動瞄準`); } else this.toss.begin(code, st.id);
      return;
    }
    if (st && item(st.id).use) return this.consume(i);
    // 武器與裝備和對應部位交換；按空格則把右手的東西收回該格
    const to = st ? slotOf(st.id) : this.handItem ? 'right' : undefined;
    if (!to) return;
    const slot = { c: 'equip' as const, i: EQUIP_ORDER.indexOf(to) }, here = { c: 'inv' as const, i };
    const err = st ? moveSlot(this.s, null, here, slot) : moveSlot(this.s, null, slot, here);
    if (err) { sfx.error(); this.ui.toast(err, 'bad'); } else sfx.pick();
    this.ui.dirty();
  }
  /** 剛做好的裝備，對應部位空著就直接穿上 */
  private autoEquip(id: string) {
    const to = slotOf(id), k = to ? EQUIP_ORDER.indexOf(to) : -1, i = this.s.inv.findLastIndex((x) => x?.id === id);
    if (k < 0 || i < 0 || this.s.equip[k]) return;
    if (!moveSlot(this.s, null, { c: 'inv', i }, { c: 'equip', i: k })) this.ui.toast(`已裝備${item(id).name}`);
  }
  private campT = 1;
  /** 正在讀回家捲軸：剩餘秒數與起點 */
  homing: { t: number; x: number; z: number } | null = null;
  /** 現在不能傳送回家的原因 */
  private homeLock(): string | null { return this.extraLock ?? (this.p.zone === 'home' ? '你已經在避難所了' : this.stayLock()); }
  private stayLock(): string | null {
    const s = this.s;
    return this.extraLock ? this.extraLock : s.week !== undefined ? '挑戰中不能使用' : s.rush || s.arena || s.visit ? '這裡不能使用' : inRealm(s) ? '異世界的力量干擾了捲軸，打倒首領才能離開' : this.p.zone === 'abyss' ? '祭場的力量干擾了捲軸' : this.siege ? '防衛戰中不能離開' : this.duel || this.show ? '比賽結束後才能離開' : null;
  }
  /** 從上方活動列直接出發；限制比照走到地圖邊緣，回傳不能出發的原因 */
  setOut(to: ZoneId): string | null {
    const z = ZONES[to].up ?? to, s = this.s, lv = ZONES[z].lv ?? 1;
    const why = z === this.p.zone || z === this.def.up ? '你已經在這張地圖了' : this.p.level < lv ? `需要等級 ${lv} 才能前往` : s.mode ? '挑戰中不能離開' : s.horde.wave ? '屍潮包圍了避難所，無法離開' : this.stayLock()
      ?? (this.p.zone === 'maze' ? '從第 1 層的梯子或傳送門離開迷宮後才能出發' : this.def.up || this.cellar.below ? '回到地面後才能出發'
        : this.enemies.some((e) => ['chase', 'windup', 'charge'].includes(e.mode) && Math.hypot(e.x - this.p.x, e.z - this.p.z) < 16) ? '有敵人在追你，擺脫後才能出發' : null);
    if (why) return why;
    if (this.auto.on) this.auto.stop('自動採集已關閉');
    if (this.homing) this.stopScroll();
    this.buildTool = null; this.keys.clear(); this.ui.closePanel(); this.travel(z);
    return null;
  }
  private readScroll() {
    const err = this.homeLock();
    if (err) { sfx.error(); this.ui.toast(err, 'bad'); return; }
    if (this.homing) return;
    if (this.auto.on) this.auto.stop('自動採集已關閉');
    this.homing = { t: 3, x: this.p.x, z: this.p.z }; this.ui.closePanel(); this.warp.start(); this.powers.wave('#a88cff', 2.2); this.ui.toast('展開回家捲軸，3 秒內別動…');
  }
  private stopScroll() { if (this.homing) { this.homing = null; this.warp.stop(); this.ui.toast('傳送中斷，捲軸還在', 'bad'); } }
  private tickScroll(dt: number) {
    const h = this.homing; if (!h) return;
    if (Math.hypot(this.p.x - h.x, this.p.z - h.z) > 0.5 || this.homeLock()) return this.stopScroll();
    const was = Math.ceil(h.t); h.t -= dt;
    if (Math.ceil(h.t) < was && h.t > 0) { this.warp.pulse(3 - Math.ceil(h.t)); this.ui.float(String(Math.ceil(h.t)), this.p.x, this.p.z, 'gain'); }
    if (h.t <= 0.45 && h.t + dt > 0.45) sfx.warp();
    if (h.t > 0) return;
    this.homing = null;
    if (!removeItem(this.s.inv, 'home_scroll', 1)) return this.warp.stop();
    this.ui.closePanel(); this.portalHome(); this.warp.arrive();
  }
  consume(i: number) {
    if (item(this.s.inv[i]?.id ?? 'wood').use?.home) return this.readScroll();
    if (item(this.s.inv[i]?.id ?? 'wood').use?.rune) return this.ui.openRune();
    const gene = item(this.s.inv[i]?.id ?? 'wood').use?.gene; if (gene) return this.ui.openGene(gene);
    const cure = item(this.s.inv[i]?.id ?? 'wood').cat === '醫療', pts = item(this.s.inv[i]?.id ?? 'wood').use?.points, err = R.useItem(this.s, i);
    if (!err && cure) this.perks.medicine();
    if (err) { sfx.error(); this.ui.toast(err, 'bad'); }
    else if (pts) { sfx.magic(); this.ui.toast(`獲得 ${pts} 技能點，按 K 分配`, 'good'); this.goals(); this.ui.save(); }
    else { sfx.eat(); this.ui.dirty(); if (this.p.hp <= 0) this.kill(); }
  }

  // ---------- 戰鬥 ----------
  /** 加入一隻已在進攻的敵人 */
  spawnFoe(t: EnemyType, x: number, z: number, id: string) { this.spawn(t, x, z, id); this.enemies.at(-1)!.mode = 'chase'; }
  // ---------- 村莊防衛戰 ----------
  /** 投資後立即換上新外觀 */
  redrawHouse(id: ShopId) { this.town.redraw(id); }
  private raidDay = 0;
  /** 村莊遇襲：開始時通知，人在村莊就直接參戰，過期則由村民自行擊退 */
  private checkRaid() {
    const r = raidNow(this.s);
    if (r && this.p.zone === 'village' && !this.siege) { this.raidDay = 0; useToday(this.s, 'raid'); return this.beginSiege(r.diff, true); }
    if (r && this.raidDay !== r.day) { this.raidDay = r.day; sfx.warn(); this.ui.toast('河谷村遇襲！限時趕去支援可獲得額外聲望', 'bad'); }
    else if (!r && this.raidDay) { this.raidDay = 0; this.ui.toast('河谷村的村民自行擊退了襲擊'); }
  }
  // ---------- 地下競技場 ----------
  /** 觀戰中的比賽與自己的對戰；都不寫入存檔 */
  show: Show | null = null;
  duel: Duel | null = null;
  /** 對戰分出勝負，留到這一幀的更新階段結算 */
  private duelOver: boolean | null = null;
  private payDue(): number {
    const n = takeDue(this.s);
    if (n) this.give('token', n);
    return n;
  }
  private inRing() { const m = 0.6; return this.p.x > RING.x0 - m && this.p.x < RING.x1 + m && this.p.z > RING.z0 - m && this.p.z < RING.z1 + m; }
  bet(side: 0 | 1, chip: number) {
    if (this.show || this.duel || this.p.zone !== 'pit') return;
    const t = placeBet(this.s, side, chip);
    if (typeof t === 'string') { sfx.error(); this.ui.toast(t, 'bad'); return; }
    this.ui.closePanel(); this.ui.save();
    if (this.inRing()) { this.p.x = 0; this.p.z = RING.z1 + 2; }
    this.show = new Show(this, t); this.put('cage', mesh(cageGate()), PIT_GATE.x, PIT_GATE.z); this.rebuild();
    sfx.horn(); this.ui.toast(`${this.show.names[0]} 對 ${this.show.names[1]}，比賽開始！`);
  }
  private finishShow() {
    const w = this.show!, t = w.t;
    w.dispose(); this.show = null; this.drop('cage'); this.rebuild();
    this.payDue();
    if (t.back) sfx.level(); else sfx.error();
    this.ui.toast(`${w.names[t.win]}獲勝！${t.back ? `贏得 ${t.back} 金幣` : `沒押中，損失 ${t.bet} 金幣`}`, t.back ? 'good' : 'bad');
    this.ui.dirty(); this.ui.save();
    const n = this.npcs.find((o) => o.k === 'pit');
    if (n && !this.panel && Math.hypot(n.x - this.p.x, n.z - this.p.z) < 3.5) this.ui.openPanel({ title: '地下競技場', pit: true, x: n.x, z: n.z });
  }
  fight(i: number, chip: number) {
    if (this.show || this.duel || this.p.zone !== 'pit') return;
    const d = startDuel(this.s, i, chip);
    if (typeof d === 'string') { sfx.error(); this.ui.toast(d, 'bad'); return; }
    this.duel = d; this.auto.stop(); this.target = null; this.keys.clear();
    this.ui.closePanel(); this.ui.save(); this.syncVisitors(true);
    Object.assign(this.p, { x: 0, z: RING.z1 - 1.7 }); this.face = Math.PI;
    this.put('cage', mesh(cageGate()), PIT_GATE.x, PIT_GATE.z); this.rebuild();
    const f = FIGHTERS[i];
    this.spawnFoe(f.body, 0, RING.z0 + 8, 'pit');
    const e = this.enemies.at(-1)!; e.actor.hold(f.arm); e.dir = 0; e.stun = 2.5; e.seen = 1;
    sfx.horn(); this.ui.toast(`${f.title}・${f.name}：${f.say}`, 'bad');
  }
  private finishDuel(won: boolean) {
    const d = this.duel!, f = FIGHTERS[d.i], r = endDuel(this.s, d, won);
    this.duel = null; this.shots = this.shots.filter((x) => { x.mesh.removeFromParent(); return false; }); this.moves.clear();
    for (const e of [...this.enemies]) this.removeEnemy(e);
    this.drop('cage'); this.rebuild();
    if (won) {
      sfx.fanfare(); this.view.shake = 0.6; this.xp(r.xp); this.give('token', r.token);
      if (r.item) this.give(r.item[0], r.item[1]);
    } else { sfx.error(); this.p.hp = Math.round(R.maxHp(this.s) * 0.4); this.rollMove = null; }
    this.p.x = 0; this.p.z = RING.z1 + 2; this.keys.clear(); this.syncVisitors(true); this.goals(); this.ui.dirty(); this.ui.save();
    const html = won
      ? `<div class="result"><b>勝利</b><p>你擊敗了${f.title}・${f.name}！${r.first && d.i === FIGHTERS.length - 1 ? '全場起立，新的冠軍誕生了。' : ''}</p><p>🪙 金幣 ×${r.token}${r.item ? `・${item(r.item[0]).icon} ${item(r.item[0]).name} ×${r.item[1]}` : ''}</p><p>經驗 +${r.xp}${r.first ? '・含首勝獎勵' : ''}</p></div>`
      : `<div class="result"><b class="bad">落敗</b><p>${f.name}把你打倒在地，場邊的人替你簡單包紮。物品沒有掉落${d.bet ? `，押注的 ${d.bet} 金幣沒收` : ''}。</p></div>`;
    this.ui.openPanel({ title: '對戰結果', html, x: this.p.x, z: this.p.z });
  }
  startSiege(diff: number) {
    if (this.p.zone !== 'village' || this.siege) return;
    const err = startSiege(this.s, diff);
    if (err) { sfx.error(); this.ui.toast(err, 'bad'); return; }
    this.beginSiege(diff, false);
  }
  private beginSiege(diff: number, raid: boolean) {
    this.ui.closePanel(); this.target = null;
    this.siege = new Siege(this, diff, raid);
    this.put('gate', mesh(gateGeo()), GATE.x, GATE.z);
    for (const n of this.npcs) n.actor.root.visible = false;
    this.rebuild();
    if (!inVillage(this.p.x, this.p.z)) this.passGate(true); // 從村外趕來支援時，大門關上前先放進來
    sfx.horn(); this.view.shake = 0.6;
    this.ui.toast(raid ? '你趕上了！協助村民擊退 3 波屍群，南側大門即將遇襲' : '村民躲進屋裡了！屍群會從南側大門進攻', 'bad'); this.ui.save();
  }
  /** 穿過防衛戰的大門；門只為玩家開一下，喪屍不會跟進來 */
  private passGate(inside: boolean) {
    const at = gateSide(inside), q = resolve(this.cs, at.x, at.z, 0.4); this.p.x = q.x; this.p.z = q.z; this.target = null; sfx.build();
    if (this.pet) { this.pet.x = q.x + 0.8; this.pet.z = q.z; }
  }
  siegeFall(p: Part) {
    if (p.id === 'gate') { this.drop('gate'); this.rebuild(); }
    else this.view.houses.get(p.id)!.scale.y = 0.35;
    this.ui.toast(p.id === 'gate' ? '大門被攻破了！屍群湧進村莊' : `${p.name}被攻陷了！`, 'bad');
  }
  endSiege(won: boolean) {
    const g = this.siege!;
    for (const e of [...this.enemies]) this.removeEnemy(e);
    g.dispose(); this.siege = null;
    this.drop('gate');
    for (const o of this.view.houses.values()) o.scale.y = 1;
    for (const n of this.npcs) n.actor.root.visible = true;
    this.rebuild();
    const q = resolve(this.cs, this.p.x, this.p.z, 0.4), d = SIEGE[g.diff]; // 可能站在剛出現的村民旁
    this.p.x = q.x; this.p.z = q.z;
    let html = `<div class="result"><b class="bad">失守</b><p>村公所被攻陷，村民從地窖撤離。房屋會修好${g.raid ? '，聲望不受影響' : '，明天 6:00 後可以再試'}。</p><p class="note">可以先加固大門、加派弓手，並優先清除靠近村公所的喪屍。</p></div>`;
    if (won) {
      this.quest({ k: 'siege' });
      const pct = Math.round(g.health * 100), grade = g.grade, r = (g.raid ? claimRaid : claimSiege)(this.s, g.diff, grade);
      if (r.left.length) {
        const bag: Bag = { id: this.s.nextId++, zone: this.p.zone, x: this.p.x, z: this.p.z, items: r.left, corpse: false };
        this.s.bags.push(bag); this.drawBag(bag); this.ui.toast('背包放不下，其餘獎勵在腳邊的袋子裡');
      }
      sfx.quest(); this.xp(r.xp);
      if (r.up) this.ui.toast(`村民把你當成「${r.up}」了！`, 'good');
      html = `<div class="result"><b>${grade}</b><p>${g.raid ? '擊退了襲擊' : `守住了「${d.name}」防衛戰`}，房屋保住 ${pct}%。</p><p>${r.items.map(([id, n]) => `${item(id).icon} ${item(id).name} ×${n}`).join('・')}</p><p>聲望 +${r.rep}・經驗 +${r.xp}${r.first ? '・含首次守住獎勵' : ''}</p></div>`;
    } else sfx.error();
    this.syncVisitors(); this.goals(); this.ui.save();
    this.ui.openPanel({ title: g.raid ? '支援結果' : '防衛戰結果', html, x: this.p.x, z: this.p.z });
  }
  /** 敵人強度：難度與等級成長；迷宮依樓層，村莊防衛戰依關卡 */
  /** 這個敵人適用的關卡難度；主線與節慶首領不受影響 */
  private tier(id = '') { return TIERS[id === 'plotboss' || id === 'festboss' ? NORMAL : tierOf(this.s, this.p.zone)]; }
  private power(id: string) {
    const T = this.tier(id);
    const maze = this.p.zone === 'maze', now = inRealm(this.s) ? this.s.realm!.now! : null, gd = now && REALM_GRADES[now.g], d = foePower(this.s, (maze && !this.s.arena) || !!now || id.startsWith('siege')), m = maze ? mazePower(this.s.maze.d) : gd ? { hp: id.startsWith('lord') ? gd.boss : gd.hp * (id === 'mercy' ? 3 : 1), dmg: gd.dmg * (id === 'mercy' ? 0.4 : 1) } : { hp: 1, dmg: 1 };
    const r = ruleOf(this.s), bl = id === LORD.id ? lordPower(this.p.level) : { hp: 1, dmg: 1 };
    if (this.s.mode) return this[this.s.mode].power(id);
    if (id === 'pit' && this.duel) { const f = FIGHTERS[this.duel.i], b = ENEMIES[f.body]; return { hp: f.hp / b.hp, dmg: f.dmg / b.dmg }; }
    if (id.startsWith('heir')) return this.elder.power(id);
    if (this.p.zone === 'abyss') { const q = id === 'overlord0' ? SUMMON[this.s.summon?.now ?? 0] : { hp: 1, dmg: 1 }, h = foePower(this.s, true); return { hp: q.hp * h.hp, dmg: q.dmg * h.dmg }; }
    if (this.s.rush) { const q = id.startsWith('rush') ? rushPower(Number(id.slice(4))) : { hp: 1, dmg: 1 }; return { hp: q.hp * (r?.hp ?? 1), dmg: q.dmg * (r?.dmg ?? 1) }; }
    const bi = bountyIndex(id), bt = bi >= 0 ? bountyOf(this.s.bounty!.list[bi]) : { hp: 1, dmg: 1 };
    return { hp: T.hp * d.hp * m.hp * (r?.hp ?? 1) * WORLDS[worldOf(this.s)].foe.hp * bt.hp * bl.hp, dmg: T.dmg * d.dmg * m.dmg * (r?.dmg ?? 1) * WORLDS[worldOf(this.s)].foe.dmg * bt.dmg * bl.dmg };
  }
  /** 鎖定的敵人；攻擊、技能與面向都會朝著牠 */
  lock: Enemy | null = null;
  private ring: THREE.Mesh | null = null;
  private canLock(e: Enemy, r = 16) { return e.hp > 0 && e.seen >= 0.3 && e.id !== 'mercy' && (!isDummy(e.id) || isExam(e.id) || r < 9) && Math.hypot(e.x - this.p.x, e.z - this.p.z) < r; }
  /** 可鎖定的下一隻：滑鼠附近優先，其次是離玩家最近的 */
  lockable(cursor = false, r = 14): Enemy | null {
    const m = cursor && !touch.on ? this.view.pick(this.mouse.x, this.mouse.y, 0.6) : null, near = (e: Enemy, q: { x: number; z: number }) => Math.hypot(e.x - q.x, e.z - q.z);
    const list = this.enemies.filter((e) => this.canLock(e, r)), at = m && list.filter((e) => near(e, m) < 2.5).sort((a, b) => near(a, m) - near(b, m))[0];
    return at ?? list.filter((e) => !isTimid(e.t) || list.every((o) => isTimid(o.t))).sort((a, b) => near(a, this.p) - near(b, this.p))[0] ?? null;
  }
  toggleLock() {
    if (this.lock) { this.lock = null; sfx.pick(); return; }
    this.lock = this.lockable(true);
    if (this.lock) sfx.pick(); else this.ui.toast('附近沒有可以鎖定的敵人');
  }
  /** 游標指著的敵人；用來下集火指令 */
  pointed(): Enemy | null { const m = this.view.pick(this.mouse.x, this.mouse.y, 0.9); return this.enemies.filter((e) => this.canLock(e, 18) && !isDummy(e.id) && Math.hypot(e.x - m.x, e.z - m.z) < 2.2).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0] ?? null; }
  /** 目標倒下時自動換下一隻正在追你的，走遠就解除 */
  private lockTick() {
    const e = this.lock;
    if (e && (!this.enemies.includes(e) || e.hp <= 0)) this.lock = this.enemies.filter((o) => this.canLock(o, 9) && o.mode !== 'idle' && !isTimid(o.t)).sort((a, b) => Math.hypot(a.x - this.p.x, a.z - this.p.z) - Math.hypot(b.x - this.p.x, b.z - this.p.z))[0] ?? null;
    else if (e && !this.canLock(e, 20)) this.lock = null;
    const on = this.lock;
    if (!on) { if (this.ring) this.ring.visible = false; return; }
    this.ring ??= new THREE.Mesh(new THREE.RingGeometry(0.78, 0.94, 4, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb03a', transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide }));
    if (this.ring.parent !== this.view.world) { this.ring.renderOrder = 4; this.view.world.add(this.ring); }
    this.ring.visible = true; this.ring.position.set(on.x, 0.12, on.z); this.ring.rotation.y = performance.now() / 700; this.ring.scale.setScalar(ENEMIES[on.t].scale + Math.sin(performance.now() / 160) * 0.05);
    if (!this.rollMove && !this.running && this.gatherCd <= 0) this.face = Math.atan2(on.x - this.p.x, on.z - this.p.z);
  }
  /** 往鎖定目標的方向；不在射程內時沒有目標 */
  private lockAim(range: number): [number, number, Enemy | null] | null {
    const e = this.lock;
    if (!e) return null;
    const d = Math.hypot(e.x - this.p.x, e.z - this.p.z) || 1;
    return [(e.x - this.p.x) / d, (e.z - this.p.z) / d, d <= range + 0.5 ? e : null];
  }
  private spawn(t: EnemyType, x: number, z: number, id: string) {
    const def = ENEMIES[t], pw = this.power(id), up = toughen(this.s, this.p.zone, t, id), big = grown(this.s, this.p.zone, id, t), max = Math.round((id === 'hallboss2' ? Math.max(LAST_HP, def.hp) : def.hp) * pw.hp * up.hp * big.hp), actor = new Actor(t), bar = new THREE.Group();
    actor.root.scale.setScalar(def.scale);
    const bg = new THREE.Mesh(barGeo, barBg), fg = new THREE.Mesh(barGeo, barFg);
    bg.renderOrder = 5; fg.renderOrder = 6; bar.add(bg, fg); bar.visible = false;
    bar.rotation.x = -0.9;
    this.view.world.add(actor.root, bar);
    if (t === 'stalker') actor.fade(0.1);
    if (t === 'ringmaster') actor.mask(0);
    if (id === 'mercy') { actor.root.scale.setScalar(def.scale * 0.8); actor.root.add(mercyRing()); if (inRealm(this.s)) { const name = REALMS[this.s.realm!.now!.w].mercyName, tag = nameTag(name, '#fff6d8'); tag.position.y = 2.7; actor.root.add(tag); this.ui.toast(`「${name}」腳下有白光圈，似乎沒有敵意。鎖定、鍵盤攻擊與夥伴會略過這個角色，不必打倒也能前進`); } }
    if (ARMS[t] && id !== 'mercy') actor.hold(ARMS[t]!);
    if (isHuman(t)) actor.hold(t === 'raider' || t === 'raven' ? 'machete' : t === 'gunner' ? 'smg' : 'club');
    this.enemies.push({ form: 0, maskT: 0, fast: up.fast, quick: up.cd, skill: '', moveCd: 2, skillCd: 0, screams: 0, seen: t === 'stalker' || t === 'mannequin' ? 0 : 1, struck: false, burn: 0, burnD: 0, slow: 0, stun: 0, hurt: F.newWounds(), id, t, x, z, hp: max, max, pow: pw.dmg * up.dmg * big.dmg, cap: big.cap, room: max * big.cap, stop: 0, stopT: 0, dir: Math.random() * 6, mode: 'idle', timer: Math.random() * 4, cd: 0, tx: x, tz: z, stuck: 0, side: 1, sideT: 0, lost: 0, actor, bar });
    const p = this.press, lord = id.startsWith('lord');
    if (p && id !== 'mercy') { const e = this.enemies.at(-1)!, k = lord ? p.lord : p.foe; e.fast = lord ? k.fast : Math.max(1, Math.min(def.speed * k.fast, TOP_SPEED) / def.speed); e.quick = k.cd; if (lord) e.rage = 0; }
  }
  private aim(range: number): [number, number, Enemy | null] {
    const on = this.lockAim(range); if (on) return on;
    const m = this.view.pick(this.mouse.x, this.mouse.y, 0.9);
    let dx = m.x - this.p.x, dz = m.z - this.p.z;
    const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    let best: Enemy | null = null, score = 0.86;
    for (const e of this.enemies) {
      if (e.seen < 0.3 && e.t !== 'mannequin') continue; // 假人要自己識破，游標對準才打得到
      const ex = e.x - this.p.x, ez = e.z - this.p.z, d = Math.hypot(ex, ez);
      const dot = (ex * dx + ez * dz) / (d || 1);
      const near = d < 1.3 ? 0.4 : 0; // 貼身時放寬瞄準
      if (d <= range + 0.5 && dot + near > score) { best = e; score = dot + near; }
    }
    if (best) { const d = Math.hypot(best.x - this.p.x, best.z - this.p.z) || 1; dx = (best.x - this.p.x) / d; dz = (best.z - this.p.z) / d; }
    return [dx, dz, best];
  }
  /** 鍵盤瞄準：優先鎖定射程內最近的敵人，沒有就朝面向攻擊 */
  private aimNear(range: number): [number, number, Enemy | null] {
    const on = this.lockAim(range); if (on) return on;
    let best: Enemy | null = null, bd = range + 0.3;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.p.x, e.z - this.p.z);
      if (isDummy(e.id) && best && !isDummy(best.id)) continue; // 有真正的敵人時不瞄準木樁
      if (e.id !== 'mercy' && e.seen >= 0.3 && d < (best && isDummy(best.id) && !isDummy(e.id) ? range + 0.3 : bd) && !blocked(this.cs, this.p.x, this.p.z, e.x, e.z)) { best = e; bd = d; }
    }
    if (!best) return [Math.sin(this.face), Math.cos(this.face), null];
    const d = bd || 1;
    return [(best.x - this.p.x) / d, (best.z - this.p.z) / d, best];
  }
  /** 不能動武的地方，或本週規則禁用手上的武器 */
  private barred(): boolean {
    const no = (cd: number, t: string, bad = false) => { this.cd = cd; if (bad) sfx.error(); this.ui.toast(t, bad ? 'bad' : 'info'); return true; };
    const test = this.exam.bar(); if (test) return no(1, test);
    if (test === undefined && this.p.zone === 'village' && !this.siege) return no(1, '村莊裡不能動武');
    if (this.p.zone === 'pit' && !this.duel) return no(1, '想動手就報名下場，場外不能打架');
    const ban = ruleOf(this.s)?.ban, st = this.handItem;
    if (ban && ban === ((st && weaponOf(st))?.ammo ? 'ranged' : 'melee')) return no(0.8, ban === 'ranged' ? '本週規則：只能用近戰武器' : '本週規則：只能用弓與槍械', true);
    return false;
  }
  /** 近戰武器每一擊的傷害 */
  private meleeDmg(w: NonNullable<ItemDef['weapon']>) { return (w.dmg + (this.s.branch === 'monk' && this.arm === 'fist' ? TRAIT.fist * this.p.level : 0)) * (this.bloodOn && this.handItem?.id === 'crimson_blade' ? 1 + CRIMSON.night : 1) * (1 + bonus(this.s, 'melee') + rageOf(this.s, this.p.hp / R.maxHp(this.s)) + armDmg(this.s, this.arm) + setBonus(this.s.equip).melee + (this.powers.roar > 0 ? ROAR.melee * powerMul(this.s, 'roar') : 0) + this.perks.meleeUp); }
  /** 武器詞綴、傳說效果與附魔 */
  private marks(st: Stack | null, w: NonNullable<ItemDef['weapon']>) { return [...(st?.a ?? []), ...(w.legend ? [w.legend] : []), ...(st?.e ? [`e:${st.e}`] : []), ...modMarks(st)]; }
  /** 武器連段：連續命中累積，最後一段是終結技 */
  private chain = newChain();
  private get beat() { return this.s.time / R.MINUTES_PER_SEC; }
  /** 畫面上的連段提示；中斷後不顯示 */
  get chainNow() { const c = this.chain, d = CHAINS[c.k as ArmKind]; return d && c.n > 0 && this.beat - c.at <= CHAIN.gap && this.arm === c.k ? { n: c.n, of: d.n, name: d.name } : null; }
  /** 終結技波及其他敵人 */
  private finisher(arm: ArmKind, foe: Enemy, range: number, dmg: number, dx: number, dz: number) {
    const p = this.p, d = CHAINS[arm], far = (e: Enemy, q: { x: number; z: number }) => Math.hypot(e.x - q.x, e.z - q.z), rest = this.enemies.filter((e) => e !== foe && e.hp > 0 && !blocked(this.cs, p.x, p.z, e.x, e.z));
    this.ui.float(`${d.name}！`, p.x, p.z, 'crit'); sfx.heavy(); this.view.shake = Math.max(this.view.shake, 0.35);
    let hit: Enemy[] = [];
    if (arm === 'thrust') { const len = range + d.r!; hit = lined(rest, p.x, p.z, dx, dz, len, 0.95); foe.slow = Math.max(foe.slow, 2.5); this.moves.fx.line(p.x, p.z, p.x + dx * len, p.z + dz * len, 'sword'); }
    else if (arm === 'slash') { const r = d.r!; hit = rest.filter((e) => far(e, p) < r && ((e.x - p.x) * dx + (e.z - p.z) * dz) / (far(e, p) || 1) > 0.66); this.powers.sector(Math.atan2(dx, dz), 0.8, r, '#dff2ff', 0.28); }
    else if (arm === 'cleave') { const r = range + d.r!; hit = rest.filter((e) => far(e, p) < r); this.powers.wave('#ffe2b0', r); }
    else if (arm === 'crush') { hit = rest.filter((e) => far(e, foe) < d.r!); this.powers.wave('#ffb060', d.r!, foe.x, foe.z); }
    if (arm === 'crush' || arm === 'fist') for (const e of [foe, ...hit]) e.stun = Math.max(e.stun, bulky(e) ? 0.5 : 1);
    for (const e of hit) { if (arm === 'thrust') e.slow = Math.max(e.slow, 2.5); this.damage(e, dmg * d.side!, false, false, arm === 'cleave' ? ['knock'] : []); }
  }
  /** 蓄力秒數；0 為沒有蓄力，負數表示要先放開按鍵 */
  charge = 0;
  get canHeavy() { const st = this.handItem; return !(st && weaponOf(st))?.ammo; }
  private heavyTick(dt: number) {
    const on = this.keys.has('KeyU') && !this.buildTool && !this.toss.aim && !this.rollMove && this.p.hp > 0;
    if (!on) { const c = this.charge; this.charge = 0; if (c >= HEAVY.sec) this.heavy(); else if (c > 0) this.attack(true); return; }
    if (this.charge < 0 || this.cd > 0) return;
    if (!this.charge) {
      const no = (t: string) => { this.charge = -1; sfx.error(); this.ui.toast(t, 'bad'); };
      if (!this.canHeavy) return no('蓄力重擊要用近戰武器');
      if (this.stamina < HEAVY.cost) return no('體力不足，無法蓄力重擊');
      if (this.barred()) { this.charge = -1; return; }
      this.interruptCraft();
    }
    const was = this.charge; this.charge += dt; this.aimT = 0.2; if (!this.lock) this.face = Math.atan2(...this.toward());
    if (was < HEAVY.sec && this.charge >= HEAVY.sec) { sfx.charged(); this.powers.wave('#ffd27a', 1.1, this.p.x, this.p.z); this.ui.float('蓄滿！', this.p.x, this.p.z, 'gain'); }
  }
  private toward(): [number, number] { const st = this.handItem, w = (st && weaponOf(st)) || FIST, [x, z] = this.aimNear(w.range + lungeAim(stanceOf(st?.id, w))); return [x, z]; }
  /** 前衝時身體由起點滑到落點；位置本身立刻生效 */
  private slide = { x: 0, z: 0, t: 0 };
  /** 往前衝 len，遇到牆或大型敵人就停下，回傳起點 */
  private lunge(dx: number, dz: number, len: number) {
    const p = this.p, from = { x: p.x, z: p.z }, lim = Math.max(this.exam.on ? 1e4 : this.def.half - 1.8, Math.abs(p.x), Math.abs(p.z));
    for (let d = 0; d < len - 0.01; d += 0.2) { const k = Math.min(0.2, len - d), q = resolve(this.cs, p.x + dx * k, p.z + dz * k, 0.36); p.x = Math.max(-lim, Math.min(lim, q.x)); p.z = Math.max(-lim, Math.min(lim, q.z)); }
    this.slide = { x: from.x - p.x, z: from.z - p.z, t: 1 };
    return from;
  }
  /** 放開蓄滿的重擊；不同武器的招式不同 */
  private heavy() {
    const st = this.handItem, w = (st && weaponOf(st)) || FIST, me = this.marks(st, w), dmg = this.meleeDmg(w) * HEAVY.mul, kind = stanceOf(st?.id, w), p = this.p, [dx, dz] = this.aimNear(w.range + lungeAim(kind)), clear = (e: Enemy) => !blocked(this.cs, p.x, p.z, e.x, e.z);
    this.face = Math.atan2(dx, dz); this.cd = Math.max(HEAVY.cd, w.cd) * (1 - R.gripOf(this.s.equip)); this.stamina = Math.max(0, this.stamina - HEAVY.cost); this.rest = F.REST; this.aimT = 0.35;
    this.actor.attack(); sfx.heavy(); sfx.thud(); this.view.shake = Math.max(this.view.shake, 0.5);
    let hit: Enemy[] = [];
    if (kind !== 'slash') { // 先跨步再出手；停在正前方敵人的攻擊距離內
      const near = lined(this.enemies, p.x, p.z, dx, dz, LUNGE[kind] + w.range, 1).find(clear);
      this.lunge(dx, dz, near ? Math.max(0, Math.min(LUNGE[kind], Math.hypot(near.x - p.x, near.z - p.z) - w.range * 0.7)) : LUNGE[kind]);
    }
    if (kind === 'thrust') { const len = w.range * HEAVY.reach; hit = lined(this.enemies, p.x, p.z, dx, dz, len + 0.3, 0.95).filter(clear); this.moves.fx.line(p.x, p.z, p.x + dx * len, p.z + dz * len, 'sword'); }
    else if (kind === 'cleave' || kind === 'crush') { const r = kind === 'crush' ? Math.max(HEAVY.wave, w.range) : w.range + 0.5; hit = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) <= r + 0.3 && clear(e)); this.powers.wave(kind === 'crush' ? '#ffb060' : '#ffe2b0', r, p.x, p.z); }
    else if (kind === 'slash') {
      hit = lined(this.enemies, p.x, p.z, dx, dz, LUNGE.slash + w.range * 0.6, 1).filter(clear);
      const go = Math.min(LUNGE.slash, ...hit.filter((e) => bulky(e)).map((e) => Math.max(0, Math.hypot(e.x - p.x, e.z - p.z) - 1.2)));
      const from = this.lunge(dx, dz, go);
      this.moves.fx.line(from.x, from.z, p.x + dx, p.z + dz, 'sword');
    } else { const f = this.aimNear(w.range)[2]; if (f && clear(f)) hit = [f]; }
    hit.forEach((e, i) => {
      if (e.hp <= 0) return;
      if (kind === 'crush') e.stun = Math.max(e.stun, HEAVY.stun * (bulky(e) ? 0.5 : 1));
      this.damage(e, dmg * (i && kind !== 'thrust' ? HEAVY.sweep : 1), false, false, i ? [] : me, i ? undefined : this.part);
    });
    if (hit.length) this.wearHand();
    this.charms.heavy(hit[0], dmg);
    this.encore(kind, hit, dmg); { const a = ARM_KINDS[kind]; for (const x of this.encores) x.name ??= artName(armAlt(this.s, kind) ? a.alt : a.move); }
    this.noise(6); this.powers.reveal(true); this.ui.dirty();
  }
  /** 手上武器的類別，用來計算武器大師的熟練度 */
  get arm() { const st = this.handItem; return armKind(st?.id, (st && weaponOf(st)) || FIST); }
  private volley = 0;
  private encores: { t: number; run: () => void; name?: string }[] = [];
  private encoreTick(dt: number) { for (const x of [...this.encores]) if ((x.t -= dt) <= 0) { this.encores.splice(this.encores.indexOf(x), 1); if (this.p.hp > 0) { const was = this.src; this.src = x.name ?? null; x.run(); this.src = was; } } }
  /** 武器大師的專屬招式：重擊之後的追擊 */
  private encore(kind: Stance, hit: Enemy[], dmg: number) {
    const k = armMove(this.s, kind); if (!k) return; if (armAlt(this.s, kind)) return this.encoreAlt(kind, hit, dmg);
    const w = (this.handItem && weaponOf(this.handItem)) || FIST, p = this.p, alive = (e: Enemy) => e.hp > 0 && this.enemies.includes(e);
    const around = (r: number) => this.enemies.filter((e) => e.hp > 0 && !isMeek(e.t) && Math.hypot(e.x - p.x, e.z - p.z) <= r && !blocked(this.cs, p.x, p.z, e.x, e.z));
    const say = () => { this.actor.attack(); this.ui.float(`${ARM_KINDS[kind].move}！`, p.x, p.z, 'gain'); }, strike = (l: Enemy[], mul: number, me: string[] = []) => { for (const e of l) if (alive(e)) this.damage(e, dmg * mul * k, false, false, me); };
    if (kind === 'thrust') this.encores.push({ t: 0.3, run: () => { say(); sfx.poke(); for (const e of hit) if (alive(e)) this.moves.fx.line(p.x, p.z, e.x, e.z, 'sword'); strike(hit, 0.7, ['slow']); } });
    else if (kind === 'slash') this.encores.push({ t: 0.32, run: () => { say(); sfx.slash(); for (const e of hit) if (alive(e)) this.moves.fx.line(p.x, p.z, e.x, e.z, 'sword'); strike(hit, 0.8); } });
    else if (kind === 'cleave') this.encores.push({ t: 0.35, run: () => { say(); sfx.heft(); this.powers.wave('#ffd0a0', w.range + 1); strike(around(w.range + 1), 0.6, ['knock']); } });
    else if (kind === 'crush') this.encores.push({ t: 0.45, run: () => { const r = Math.max(HEAVY.wave, w.range) + 1.2; say(); sfx.quake(); this.view.shake = Math.max(this.view.shake, 0.6); this.powers.wave('#ff9a48', r); const l = around(r); for (const e of l) e.stun = Math.max(e.stun, bulky(e) ? 0.4 : 0.8); strike(l, 0.5); } });
    else for (const t of [0.22, 0.44]) this.encores.push({ t, run: () => { say(); sfx.swing(); strike(hit, 0.6); } });
  }
  /** 居合：接下來幾秒內下一次普通攻擊的加成 */
  private iai = 0;
  /** 滿級後改用的第二招 */
  private encoreAlt(kind: Stance, hit: Enemy[], dmg: number) {
    const w = (this.handItem && weaponOf(this.handItem)) || FIST, p = this.p, ok = (e: Enemy) => e.hp > 0 && this.enemies.includes(e) && !isMeek(e.t) && !blocked(this.cs, p.x, p.z, e.x, e.z);
    const near = (r: number) => this.enemies.filter((e) => ok(e) && Math.hypot(e.x - p.x, e.z - p.z) <= r), say = () => { this.actor.attack(); this.ui.float(`${ARM_KINDS[kind].alt}！`, p.x, p.z, 'gain'); };
    const strike = (l: Enemy[], mul: number, me: string[] = []) => { for (const e of l) this.damage(e, dmg * mul, false, false, me); };
    if (kind === 'slash') { this.iai = 3; sfx.charged(); this.powers.wave('#cfe8ff', 1.3); this.ui.float('居合・納刀', p.x, p.z, 'gain'); }
    else if (kind === 'thrust') this.encores.push({ t: 0.32, run: () => { const len = 9, dx = Math.sin(this.face), dz = Math.cos(this.face); say(); sfx.poke(); this.view.shake = Math.max(this.view.shake, 0.4); this.moves.fx.line(p.x, p.z, p.x + dx * len, p.z + dz * len, 'laser'); strike(lined(this.enemies, p.x, p.z, dx, dz, len, 1).filter(ok), 0.75); } });
    else if (kind === 'cleave') this.encores.push({ t: 0.36, run: () => { const e = near(w.range + 3).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (!e) return; const d = Math.hypot(e.x - p.x, e.z - p.z) || 1; this.face = Math.atan2(e.x - p.x, e.z - p.z); this.lunge((e.x - p.x) / d, (e.z - p.z) / d, Math.max(0, d - w.range * 0.7)); say(); sfx.heft(); this.moves.fx.burst(e.x, e.z, 1.4, 'blood'); strike([e], 0.8 + 1.2 * (1 - e.hp / e.max)); } });
    else if (kind === 'crush') this.encores.push({ t: 0.4, run: () => {
      const r = 6, l = near(r); say(); sfx.quake(); this.view.shake = Math.max(this.view.shake, 0.6); this.powers.wave('#b48aff', r);
      for (const e of l) { if (!bulky(e)) { const d = Math.hypot(e.x - p.x, e.z - p.z), go = Math.max(0, d - 1.6) / (d || 1), q = resolve(this.cs, e.x + (p.x - e.x) * go, e.z + (p.z - e.z) * go, 0.4); e.x = q.x; e.z = q.z; } e.stun = Math.max(e.stun, bulky(e) ? 0.3 : 0.7); }
      strike(l, 0.55);
    } });
    else this.encores.push({ t: 0.3, run: () => { const e = hit.find(ok) ?? near(w.range + 0.6)[0]; if (!e) return; say(); sfx.heavy(); this.powers.wave('#ffe2b0', 1.2, e.x, e.z); e.stun = Math.max(e.stun, bulky(e) ? 0.6 : 1.2); strike([e], 1.8); } });
  }
  /** 落星與爆裂彈：命中後波及周圍 */
  private burstShot(e: Enemy, dmg: number, kind: ArmKind) {
    const gun = kind === 'gun', r = gun ? 2.6 : 3.2;
    if (gun) { sfx.boom(); this.view.shake = Math.max(this.view.shake, 0.4); this.powers.wave('#ffb060', r, e.x, e.z); this.moves.fx.burst(e.x, e.z, r, 'cannon'); } else { sfx.bow(); for (let i = 0; i < 4; i++) this.moves.fx.land(e.x + Math.sin(i * 1.7) * r * 0.6, e.z + Math.cos(i * 1.7) * r * 0.6, 0.8, 'star'); this.powers.wave('#ffe08a', r, e.x, e.z); }
    for (const o of this.enemies.filter((x) => x.hp > 0 && !isMeek(x.t) && Math.hypot(x.x - e.x, x.z - e.z) <= r)) this.damage(o, dmg * (o === e ? 0.4 : gun ? 0.75 : 0.85), false, false, []);
  }
  // ---------- 舉盾 ----------
  /** 舉盾後經過的秒數；-1 為沒有舉盾 */
  guardT = -1; private guardCd = 0;
  get canGuard() { return !!shieldOf(this.s.equip); }
  /** 舉起盾牌：剛舉起的瞬間可以完美格擋 */
  guard() {
    if (this.p.hp <= 0 || this.guardT >= 0 || this.guardCd > 0 || this.rollMove || this.buildTool || this.paused) return;
    const no = (t: string) => { sfx.error(); this.ui.toast(t, 'bad'); };
    if (!this.canGuard) return no('左手要拿盾牌才能舉盾格擋');
    if (this.stamina < PARRY.cost) return no('體力不足，無法舉盾');
    this.mount.off(); this.stamina -= PARRY.cost; this.rest = F.REST; this.guardT = 0; this.sneak = false; this.interruptCraft(); sfx.swing();
  }
  private guardTick(dt: number) {
    this.guardCd -= dt; this.iai = Math.max(0, this.iai - dt);
    if (this.guardT >= 0 && (this.guardT += dt) > PARRY.hold) { this.guardT = -1; this.guardCd = PARRY.cd; }
    for (const e of this.enemies) if (e.open && (e.open -= dt) <= 0) e.open = 0;
  }
  /** 完美格擋：彈開攻擊，近身的敵人露出破綻 */
  private parry(from?: Enemy) {
    const p = this.p; this.guardT = -1; this.guardCd = 0; this.stamina = Math.min(R.maxStamina(this.s), this.stamina + PARRY.back); this.counter = F.PERFECT.sec;
    sfx.block(); sfx.crit(); buzz(20); this.view.shake = Math.max(this.view.shake, 0.4); this.powers.wave('#fff2c0', 1.8, p.x, p.z); this.moves.fx.spark(p.x + Math.sin(this.face) * 0.6, p.z + Math.cos(this.face) * 0.6, '#ffe9a0', 14); this.ui.float('完美格擋！', p.x, p.z, 'crit');
    if (shieldOf(this.s.equip)?.id === 'crimson_shield') p.hp = Math.min(R.maxHp(this.s), p.hp + R.maxHp(this.s) * CRIMSON.heal);
    if (from && from.hp > 0) { this.face = Math.atan2(from.x - p.x, from.z - p.z); from.stun = Math.max(from.stun, bulky(from) ? PARRY.big : PARRY.stun); from.open = PARRY.open; if (from.mode === 'charge' || from.mode === 'windup') { from.mode = 'chase'; from.skill = ''; } this.ui.float('露出破綻', from.x, from.z, 'gain'); }
    this.ui.dirty();
  }
  attack(keyboard = false) {
    if (this.cd > 0 || this.rollMove || this.barred()) return;
    const st = this.handItem, w = (st && weaponOf(st)) || FIST, me = this.marks(st, w), set = setBonus(this.s.equip);
    const [dx, dz, foe] = keyboard ? this.aimNear(w.range) : this.aim(w.range);
    this.face = Math.atan2(dx, dz);
    this.cd = w.cd * this.kin.quick * (1 - R.gripOf(this.s.equip)) * (this.s.branch === 'monk' && this.arm === 'fist' ? 1 - TRAIT.haste : 1);
    this.interruptCraft();
    const sneak = this.sneak || this.powers.hidden > 0;
    if (w.ammo) {
      if (!this.exam.on && !count(this.s.inv, w.ammo)) { sfx.error(); this.ui.toast(`沒有${item(w.ammo).name}`, 'bad'); return; }
      const i = this.s.inv.findLastIndex((x) => x?.id === w.ammo);
      const saved = Math.random() < bonus(this.s, 'salvo') || (w.legend === 'arcane' && this.s.job === 'mage' && Math.random() < MAGE.save), staff = w.legend === 'arcane' ? 1 + treeBonus(this.s, 'mage') : 1, up = this.perks.shotUp(saved);
      if (!(me.includes('thrift') && Math.random() < FX.thrift) && !saved && !this.exam.on && --this.s.inv[i]!.n <= 0) this.s.inv[i] = null;
      this.aimT = 0.5;
      const arm = this.arm, move = armMove(this.s, arm), turn = move ? ++this.volley : 0, alt = armAlt(this.s, arm), blow = alt && turn > 0 && turn % (arm === 'gun' ? ARM.gun : ARM.bow) === 0, pierce = !alt && arm === 'gun' && turn > 0 && turn % ARM.gun === 0, fan = !alt && arm === 'bow' && turn > 0 && turn % ARM.bow === 0;
      const n = w.pellets ?? 1, arrow = w.ammo === 'arrow', magic = w.legend === 'arcane', v = arrow || magic ? 24 : 42;
      for (let k = 0; k < n; k++) {
        const a = this.face + (n > 1 ? (k / (n - 1) - 0.5) * 0.42 : (Math.random() - 0.5) * (w.spread ?? 0));
        this.shoot(this.p.x + Math.sin(a) * 0.5, this.p.z + Math.cos(a) * 0.5, a, v, w.range / v, w.dmg * staff * (pierce ? 1 + ARM.dmg * 10 + move / 2 : 1) * (1 + bonus(this.s, 'ranged') + set.ranged + armDmg(this.s, arm) + up), true, arrow ? 'arrow' : w.legend === 'plasma' ? 'plasma' : w.legend === 'arcane' ? 'star' : 'bullet', sneak, me).part = this.part;
        if (blow && !k) this.shots.at(-1)!.boom = arm;
        if (pierce || me.includes('ap') || w.legend === 'judge' || w.legend === 'arcane') this.shots.at(-1)!.pierce = new Set();
      }
      if (fan) for (const d of [-0.16, 0.16]) this.shoot(this.p.x + Math.sin(this.face + d) * 0.5, this.p.z + Math.cos(this.face + d) * 0.5, this.face + d, v, w.range / v, w.dmg * move * (1 + bonus(this.s, 'ranged') + set.ranged + armDmg(this.s, arm) + up), true, 'arrow', false, []);
      if (pierce || fan || blow) this.ui.float(`${armName(this.s, arm)}！`, this.p.x, this.p.z, 'gain');
      if (arrow) sfx.bow(); else if (magic || w.legend === 'plasma') sfx.zap(); else { if (n > 1) sfx.shotgun(); else if (w.cd < 0.2) sfx.smg(); else if (w.dmg > 60) sfx.rifle(); else sfx.shot(); this.view.shake = n > 1 || w.dmg > 60 ? 0.9 : w.cd < 0.2 ? 0.2 : 0.4; }
      this.noise(w.noise ?? 0);
      this.wearHand();
    } else {
      this.actor.attack();
      this.swish(stanceOf(st?.id, w));
      if (foe && Math.hypot(foe.x - this.p.x, foe.z - this.p.z) <= w.range + 0.3 && !blocked(this.cs, this.p.x, this.p.z, foe.x, foe.z)) {
        const dmg = this.meleeDmg(w), kind = stanceOf(st?.id, w), arm = this.arm, step = chainHit(this.chain, arm, this.beat), fin = isFin(arm, step); this.actor.attack(step);
        const behind = kind === 'thrust' ? lined(this.enemies.filter((e) => e !== foe), this.p.x, this.p.z, dx, dz, w.range + 1.2, THRUST.half).filter((e) => !blocked(this.cs, this.p.x, this.p.z, e.x, e.z)).slice(0, THRUST.n) : [];
        if (kind === 'crush' && Math.random() < CRUSH_STUN.p) { foe.stun = Math.max(foe.stun, CRUSH_STUN.sec * (bulky(foe) ? 0.5 : 1)); this.ui.float('暈眩', foe.x, foe.z, 'gain'); }
        const draw = kind === 'slash' && this.iai > 0; if (draw) { this.iai = 0; this.ui.float('居合！', this.p.x, this.p.z, 'crit'); sfx.slash(); this.moves.fx.line(this.p.x, this.p.z, foe.x, foe.z, 'sword'); }
        this.damage(foe, dmg * chainMul(arm, step) * (draw ? 2.6 : 1), sneak, false, fin && (arm === 'fist' || arm === 'cleave') ? [...me, 'knock'] : me, this.part);
        if (fin) this.finisher(arm, foe, w.range, dmg, dx, dz);
        for (const e of behind) this.damage(e, dmg * THRUST.dmg, false, false, []);
        if (w.legend === 'reap') this.sweep(foe, w.range + 0.4, dmg, me); else if (kind === 'cleave' && !fin) this.sweep(foe, w.range + 0.3, dmg * CLEAVE.dmg, [], CLEAVE.n);
        if (!isDummy(foe.id)) this.wearHand();
      }
    }
    this.powers.reveal(!!foe || !!w.ammo);
    this.ui.dirty();
  }
  private swish(k: string) { if (k === 'slash') sfx.slash(); else if (k === 'crush' || k === 'cleave') sfx.heft(); else if (k === 'thrust') sfx.poke(); else sfx.swing(); }
  private wearHand() {
    if (this.exam.on) return;
    if (Math.random() < bonus(this.s, 'care')) return;
    const st = this.handItem;
    if (st?.a?.includes('sturdy') && Math.random() < FX.sturdy) return;
    if (st && wear(this.s.equip, RIGHT)) { sfx.break(); this.ui.toast(`${item(st.id).name}損壞了`, 'bad'); }
  }
  private treadT = 0; private beepT = 0;
  /** 腳步聲與生命偏低的提示音 */
  private tread(dt: number, speed: number) {
    if (this.p.hp > 0 && this.p.hp < R.maxHp(this.s) * 0.25 && this.s.week === undefined && (this.beepT -= dt) <= 0) { this.beepT = 1.1; sfx.beep(); }
    if (speed < 1 || this.mount.def || this.rollMove) { this.treadT = 0.12; return; }
    if ((this.treadT -= dt) > 0) return;
    this.treadT = this.sneak ? 0.55 : Math.max(0.2, 1.5 / speed);
    if (!this.sneak) footstep(this.ground());
  }
  private ground(): Ground {
    const z = this.p.zone;
    if (z === 'home') return R.buildAt(this.s, 'floor', Math.floor(this.p.x / 2), Math.floor(this.p.z / 2), 0) ? 'wood' : W.seasonOf(this.s.time).cold ? 'snow' : 'soft';
    if (z === 'snowcamp') return 'snow';
    return z === 'forest' || z === 'savanna' || z === 'village' || z === 'quarry' ? 'soft' : 'stone';
  }
  /** 驚動敵人 */
  wake(e: Enemy) { this.alert(e); }
  /** 移動中朝移動方向，站著時朝面向 */
  heading(): { x: number; z: number } {
    const [mx, mz] = this.keys.move(), l = Math.hypot(mx, mz);
    if (l) { this.face = Math.atan2(mx, mz); return { x: mx / l, z: mz / l }; }
    return { x: Math.sin(this.face), z: Math.cos(this.face) };
  }
  /** 射程內有敵人時瞄準最近的，否則朝游標；觸控沒有游標，改朝面向 */
  aimAngle(range: number): number {
    const [nx, nz, foe] = this.aimNear(range), [mx, mz] = foe || touch.on ? [nx, nz] : this.aim(range);
    this.aimT = 0.5; this.face = Math.atan2(mx, mz);
    return this.face;
  }
  /** 手持火把或戴著頭燈 */
  get lit() { return this.s.equip.some((e) => e && item(e.id).light); }
  /** 施放地點：射程內最近的敵人，否則為游標處；觸控時改為面向前方 */
  aimSpot(range: number): { x: number; z: number } {
    const foe = this.aimNear(range)[2] ?? this.lock, m = foe ?? (touch.on ? { x: this.p.x + Math.sin(this.face) * range * 0.6, z: this.p.z + Math.cos(this.face) * range * 0.6 } : this.view.pick(this.mouse.x, this.mouse.y)), dx = m.x - this.p.x, dz = m.z - this.p.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, range / d);
    this.face = Math.atan2(dx, dz);
    return { x: this.p.x + dx * k, z: this.p.z + dz * k };
  }
  /** 瞄準投擲時身體轉向落點 */
  aimTo(a: number) { this.aimT = Math.max(this.aimT, 0.2); this.face = a; }
  get rolling() { return !!this.rollMove; }
  /** 出手會中斷製作 */
  hush() { this.interruptCraft(); this.aimT = 0.4; }
  /** 範圍傷害；不會穿過高牆 */
  blast(x: number, z: number, r: number, dmg: number, me: string[] = []) {
    for (const e of [...this.enemies]) if (Math.hypot(e.x - x, e.z - z) < r && !blocked(this.cs, x, z, e.x, e.z)) this.damage(e, dmg, false, false, me);
  }
  /** 換車或裝套件後更新車庫裡的樣子 */
  garage() { const b = this.s.builds.find((x) => x.t === 'garage'); if (b && this.p.zone === 'home') this.drawBuild(b); }
  /** 開車撞上敵人 */
  bump(e: Enemy, dmg: number) {
    if (isDummy(e.id)) return;
    this.view.shake = Math.max(this.view.shake, 0.45); sfx.thud(); this.moves.fx.spark(e.x, e.z, '#ffd9a0', 8);
    const was = this.src; this.src = '車輛撞擊'; this.damage(e, dmg, false, false, ['knock']); this.src = was;
  }
  noise(r: number) {
    for (const x of this.extras) r = x.noise?.(r) ?? r;
    for (const e of this.enemies) if (Math.hypot(e.x - this.p.x, e.z - this.p.z) < r) this.alert(e);
  }
  private alert(e: Enemy) {
    if (e.mode === 'chase' || e.mode === 'windup' || e.mode === 'charge' || e.mode === 'flee') return;
    e.mode = isTimid(e.t) ? 'flee' : 'chase';
    e.timer = 4; e.lost = 0;
    if (e.t === 'mannequin') { e.seen = 1; this.ui.float('！', e.x, e.z, 'crit'); }
    heard(e.x - this.p.x, e.z - this.p.z, () => { if (e.t === 'wolf') sfx.howl(); else if (e.t === 'boar' || e.t === 'hippo' || e.t === 'leopard') sfx.snort(); else if (isBoss(e.t)) sfx.boss(); else if (!isTimid(e.t) && e.t !== 'stalker' && !isHuman(e.t)) sfx.groan(); });
    if (e.t === 'wolf') { for (const o of this.enemies) if (o.t === 'wolf' && Math.hypot(o.x - e.x, o.z - e.z) < 10) this.alert(o); } // 狼群一起行動
  }
  /** 正在行動的敵人，用來記錄投射物是誰射的 */
  private acting?: Enemy;
  /** 最後受到的傷害，倒下時回顧 */
  private hits: Hit[] = [];
  fallen: Fall | null = null;
  shoot(x: number, z: number, a: number, v: number, life: number, dmg: number, mine: boolean, kind: string, sneak = this.sneak, me?: string[]): Shot {
    if (mine && kind !== 'arrow') this.shaft.spark(x, z); // 槍火會點燃瓦斯
    const m = mesh(projGeo(kind)); m.position.set(x, 1.1, z); m.rotation.y = a;
    this.view.world.add(m);
    const b: Shot = { x, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, life, dmg, mine, sneak, me, mesh: m, by: mine ? undefined : this.acting, src: this.src, own: mine && this.owning };
    this.shots.push(b); return b;
  }
  /** 收割：同一刀掃過面前的其他敵人 */
  private sweep(first: Enemy, range: number, dmg: number, me: string[], most = 99) {
    const fx = Math.sin(this.face), fz = Math.cos(this.face);
    for (const e of [...this.enemies]) {
      const dx = e.x - this.p.x, dz = e.z - this.p.z, d = Math.hypot(dx, dz) || 1;
      if (e !== first && d <= range && (dx * fx + dz * fz) / d > 0.2 && most > 0 && !blocked(this.cs, this.p.x, this.p.z, e.x, e.z)) { most--; this.damage(e, dmg, false, false, me); }
    }
  }
  /** 傳說武器命中時的連帶效果；連帶傷害不會再觸發效果 */
  private legendHit(e: Enemy, real: number, me: string[]) {
    const near = (r: number) => this.enemies.filter((o) => o !== e && o.hp > 0 && !isMeek(o.t) && Math.hypot(o.x - e.x, o.z - e.z) < r).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z));
    if (me.includes('chain')) {
      let from: { x: number; z: number } = e;
      for (const o of near(LX.chain.r).slice(0, LX.chain.n)) { this.powers.bolt(from.x, from.z, o.x, o.z); from = { x: o.x, z: o.z }; this.damage(o, real * LX.chain.dmg, false, false, []); }
    }
    if (me.includes('quake')) {
      this.powers.wave('#ff9a48', LX.quake.r, e.x, e.z); this.view.shake = Math.max(this.view.shake, 0.5); e.stun = Math.max(e.stun, LX.quake.stun);
      for (const o of near(LX.quake.r)) { o.stun = Math.max(o.stun, LX.quake.stun); this.damage(o, real * LX.quake.dmg, false, false, []); }
    }
    if (me.includes('inferno')) for (const o of [e, ...near(LX.inferno.r)]) { o.burn = LX.inferno.sec; o.burnD = Math.max(o.burnD, real * LX.inferno.dmg / LX.inferno.sec); }
    if (me.includes('plasma')) { this.powers.wave('#7fe6ff', LX.plasma.r, e.x, e.z); for (const o of near(LX.plasma.r)) this.damage(o, real * LX.plasma.dmg, false, false, []); }
    if (me.includes('arcane')) { e.slow = FX.slowT; this.p.hp = Math.min(R.maxHp(this.s), this.p.hp + real * LX.arcane.heal); }
    if (me.includes('frost')) { e.slow = FX.slowT; if (Math.random() < LX.frost.p) { e.stun = Math.max(e.stun, LX.frost.sec * (bulky(e) ? 0.5 : 1)); this.ui.float('凍結', e.x, e.z, 'gain'); } }
  }
  /** 武器附魔的命中效果；附帶傷害不會再觸發效果 */
  /** 守衛的攻擊：詞綴與附魔會生效，但不吃玩家的技能，也不替玩家吸血 */
  aidHit(e: Enemy, dmg: number, marks: string[], who?: Worker) {
    if (e.hp <= 0) return;
    if (who) this.joint.hit(e, 'mate');
    if (who && bulky(e) && hasPerk(who, 'hunter')) dmg *= 1.4;
    if (who) dmg *= this.kin.edge(who, e);
    const tag = marks.find((x) => x.startsWith('e:'))?.slice(2), crit = marks.includes('crit') && Math.random() < FX.crit, real = dmg * (crit ? 2 : 1) * (tag && !isAnimal(e.t) && !isHuman(e.t) ? 1 + enchantOn(tag, 'holy') : 1);
    if (marks.includes('burn')) { e.burn = FX.burnT; e.burnD = Math.max(e.burnD, real * FX.burn / FX.burnT); }
    if (marks.includes('slow')) e.slow = FX.slowT;
    if (tag) this.enchantHit(e, real, tag);
    this.src = who ? '夥伴' : '守衛與砲塔'; this.damage(e, real, false); this.src = null;
    if (who && e.hp <= 0) { this.trained(who, e); this.kin.fell(who, e); }
  }
  /** 守衛或同行夥伴打倒敵人 */
  private trained(w: Worker, e: Enemy) {
    if (w.id < 0) return; // 雇來的冒險者不會成長
    const lv = trainCrew(w, ENEMIES[e.t].xp); if (!lv) return;
    sfx.level(); this.ui.toast(`${crewName(w.who)}升到等級 ${lv}！${lv === 4 || lv === 8 ? '可以選擇一項專長' : ''}`, 'good'); this.ui.dirty();
  }
  /** 頭上的血條 */
  lifeBar(color: string): THREE.Group {
    const b = new THREE.Group(), bg = new THREE.Mesh(barGeo, barBg), fg = new THREE.Mesh(barGeo, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }));
    bg.renderOrder = 10; fg.renderOrder = 11; b.add(bg, fg); b.visible = false; this.view.world.add(b); return b;
  }
  private enchantHit(e: Enemy, real: number, tag: string) {
    const near = (r: number) => this.enemies.filter((o) => o !== e && o.hp > 0 && !isMeek(o.t) && Math.hypot(o.x - e.x, o.z - e.z) < r).sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z));
    const fx = this.moves.fx, color = enchantColor(tag), cold = enchantOn(tag, 'frost'), arcs = enchantOn(tag, 'thunder');
    this.powers.wave(color, 0.9, e.x, e.z); fx.spark(e.x, e.z, color, 7);
    if (Math.random() < enchantOn(tag, 'flame')) {
      fx.burst(e.x, e.z, EX.flame.r, 'fire'); this.ui.float('烈焰！', e.x, e.z, 'gain');
      for (const o of [e, ...near(EX.flame.r)]) { o.burn = FX.burnT; o.burnD = Math.max(o.burnD, real * EX.flame.dmg / 2 / FX.burnT); if (o !== e) this.damage(o, real * EX.flame.dmg, false, false, []); }
    }
    if (cold) { e.slow = FX.slowT; if (Math.random() < cold) { e.stun = Math.max(e.stun, EX.frost.sec * (bulky(e) ? 0.5 : 1)); fx.burst(e.x, e.z, 1.1, 'ice'); this.ui.float('凍結', e.x, e.z, 'gain'); } }
    if (arcs && Math.random() < EX.thunder.p) {
      let from: { x: number; z: number } = e;
      for (const o of near(EX.thunder.r).slice(0, arcs)) { this.powers.bolt(from.x, from.z, o.x, o.z, color); fx.arc(from.x, from.z, o.x, o.z, color); from = { x: o.x, z: o.z }; this.damage(o, real * EX.thunder.dmg, false, false, []); }
    }
  }
  /** me：玩家親手造成的傷害才有，內容為武器詞綴與傳說效果 */
  /** 配戴中稱號對這個敵人的傷害倍率 */
  private titleHit(e: Enemy) { const b = (k: string) => titleBonus(this.s, k); return 1 + (isAnimal(e.t) || isHuman(e.t) ? 0 : b('slayer')) + (bulky(e) ? b('elite') + gemSum(this.s.equip, 'elite') : 0) + (isBoss(e.t) ? bondBonus(this.s, 'boss') : 0) + (this.p.zone === 'maze' ? b('maze') : 0); }
  damage(e: Enemy, dmg: number, sneaky: boolean, byPet = false, me?: string[], part?: Limb, ranged = false) {
    if (e.hp <= 0 || (e.id === 'mercy' && !part)) return; // 卸下武器的人只有瞄準才打得到，技能與波及不會誤傷
    const plain = part ? dmg : 0;
    if (part && me && ranged && !byPet) {
      const arm = this.arm, step = chainHit(this.chain, arm, this.beat, e.id); dmg *= chainMul(arm, step);
      if (isFin(arm, step)) { this.ui.float(`${CHAINS[arm].name}！`, e.x, e.z, 'crit'); if (arm === 'bow') e.slow = Math.max(e.slow, 2.5); }
      if (this.s.branch === 'sniper' && Math.hypot(e.x - this.p.x, e.z - this.p.z) >= TRAIT.far) dmg *= 1 + TRAIT.long;
    }
    dmg *= this.elites.take(e);
    if (e.id.startsWith('heir')) dmg *= this.elder.take(byPet ? null : this.src);
    const magic = me?.find((x) => x.startsWith('e:'))?.slice(2);
    if (magic && !isAnimal(e.t) && !isHuman(e.t)) dmg *= 1 + enchantOn(magic, 'holy');
    // 鐵甲蟹正面的甲殼擋下一半傷害
    const shell = e.t === 'crab' && !!me && !sneaky && e.stun <= 0 && Math.sin(e.dir) * (this.p.x - e.x) + Math.cos(e.dir) * (this.p.z - e.z) > 0.35 * Math.hypot(this.p.x - e.x, this.p.z - e.z);
    if (shell) dmg *= 0.5;
    let head = false;
    if (part) {
      const h = F.aimPart(part, e.hurt, ranged, Math.random());
      dmg *= h.mul; head = h.crit;
      if (this.counter > 0) { dmg *= 1 + (this.keen ? F.KEEN.dmg : F.PERFECT.dmg); this.ui.float(this.keen ? '完美反擊！' : '反擊！', e.x, e.z, this.keen ? 'crit' : 'gain'); this.counter = 0; this.keen = false; }
    }
    const stab = sneaky && e.mode === 'idle' && !isDummy(e.id), crit = !!me && Math.random() < (me.includes('crit') ? FX.crit : 0) + boon(this.s, 'deadly') + gemSum(this.s.equip, 'crit');
    if (e.t === 'ringmaster') dmg *= LB.MASKS[e.form].take;
    if (!byPet && isBoss(e.t) && oracle(this.s, 'melee')) dmg *= 1 + ORACLE.boss;
    if (me) {
      if (part && !ranged && !stab && Math.random() < bonus(this.s, 'heavy')) { dmg *= 2; this.ui.float('重擊！', this.p.x, this.p.z, 'gain'); if (atPeak(this.s, 'heavy')) this.perks.shock(e); }
      dmg *= this.perks.prey(e) * this.perks.deal(e);
      if (me.includes('ap') && bulky(e)) dmg *= 1 + ROUND.ap;
      if (e.hp < e.max * EXECUTE_AT) dmg *= 1 + bonus(this.s, 'execute');
      if (this.rage > 0) dmg *= 1 + U.frenzy;
      if (this.howl > 0) dmg *= 1 + EVO.howl;
      dmg *= 1 + (this.mount.def?.dmg ?? 0);
      if (bulky(e) && knows(this.s, 'giant')) dmg *= 1 + U.giant;
    }
    if (e.open) dmg *= 1 + PARRY.dmg;
    const charm = part && me ? this.charms.swing(e) : null; if (charm) dmg *= charm.mul;
    if (byPet) dmg *= this.perks.pet;
    if (byPet) this.joint.hit(e, 'pet'); else if (part && me) this.joint.hit(e, 'me');
    const wk = part && me && !isDummy(e.id) ? weakHit(e.t, this.arm, this.charms.weak(e, charm?.elem) ? [charm!.tag!] : me) : null;
    if (wk?.elem && this.s.branch === 'elementalist') dmg *= 1 + MAGE.weak;
    if (wk && wk.mul > 1) { dmg *= wk.mul; if (learnWeak(this.s, e.t)) { sfx.secret(); this.ui.toast(`摸清${foeName(e.t)}的弱點：${weakText(e.t)}`, 'good'); } }
    if (part && me && !isDummy(e.id)) { const lv = armHit(this.s, this.arm, (wk?.arm ? 2 : 1) + (Math.random() < (wk?.arm ? 2 : 1) * bondBonus(this.s, 'study') ? 1 : 0)); if (lv) { const a = ARM_KINDS[this.arm]; sfx.level(); this.ui.toast(`${a.icon} ${a.name}熟練 ${lv} 級：傷害 +${Math.round(armDmg(this.s, this.arm) * 100)}%${lv === ARM.move ? `，學會「${a.move}」` : lv === ARM.top ? `，「${a.move}」威力提升，也可以在技能頁改用「${a.alt}」` : ''}`, 'good'); } }
    let real = Math.round(dmg * (stab ? 3 * (1 + (me ? titleBonus(this.s, 'stab') + bonus(this.s, 'assassin') : 0)) : 0.9 + Math.random() * 0.2) * (crit ? 2 : 1) * (me && studied(this.s, e.t) ? 1 + STUDY_BONUS : 1) * (1 + SN.huntBonus(this.s, e.t)) * (me?.includes('judge') && bulky(e) ? 1 + LX.judge.elite : 1) * (me ? this.titleHit(e) : 1) * (ruleOf(this.s)?.mine ?? 1));
    if (part && me) this.perks.landed(e, real, ranged, stab, isDummy(e.id));
    if (charm) this.charms.landed(e, real, charm.elem);
    if (isExam(e.id)) return this.exam.hit(e, real, crit || head, !!me && !!part, byPet);
    if (isDummy(e.id)) return this.hitDummy(e, real, crit || head, me, magic);
    real = this.soak(e, real);
    if (me && Math.random() < boon(this.s, 'flame')) { e.burn = FX.burnT; e.burnD = Math.max(e.burnD, real * FX.burn / FX.burnT); }
    if (me && Math.random() < boon(this.s, 'frost')) e.slow = FX.slowT;
    if (stab && me) count1(this.s, 'backstab');
    const drink = me ? (me.includes('leech') ? FX.leech : 0) + gemSum(this.s.equip, 'leech') : 0;
    if (drink && this.p.hp > 0) this.p.hp = Math.min(R.maxHp(this.s), this.p.hp + real * drink);
    if (me?.includes('burn')) { e.burn = FX.burnT; e.burnD = Math.max(e.burnD, real * FX.burn / FX.burnT); }
    if (me?.includes('slow')) e.slow = FX.slowT;
    e.seen = 1;
    if (e.skill === 'scream' && e.mode === 'windup') { e.skill = ''; e.mode = 'chase'; e.skillCd = 6; this.ui.float('尖叫被打斷', e.x, e.z, 'gain'); if (me) count1(this.s, 'silence'); }
    if (me?.includes('reap') && this.p.hp > 0) this.p.hp = Math.min(R.maxHp(this.s), this.p.hp + real * LX.reap.heal);
    if (me?.includes('shock') && Math.random() < ROUND.shock) { e.stun = Math.max(e.stun, ROUND.stun * (bulky(e) ? 0.5 : 1)); this.moves.fx.burst(e.x, e.z, 0.8, 'shock'); this.ui.float('電擊', e.x, e.z, 'gain'); }
    if (me?.length) this.legendHit(e, real, me);
    if (magic) this.enchantHit(e, real, magic);
    const was = e.hp;
    this.blog.hit(e, real, was, plain, byPet ? '寵物' : part && me ? this.handItem ? item(this.handItem.id).name : '徒手' : this.src ?? (me ? '附魔與詞綴' : '其他')); if (part && me && !ranged) this.elites.prick(e, real);
    e.hp -= real; if (me?.includes('judge') && !bulky(e) && e.hp > 0 && e.hp < e.max * LX.judge.below) { e.hp = 0; this.ui.float('審判', e.x, e.z, 'crit'); } e.actor.hit(); heard(e.x - this.p.x, e.z - this.p.z, () => { if (stab || crit || head) sfx.crit(); else if (real > e.max * 0.3 || bulky(e)) sfx.thud(); else sfx.hit(); });
    // 技能只累積部位的傷勢，傷害不變。首領的致命一擊也先結算部位，再倒下
    const share = part || byPet ? 1 : limbShare(this.src), aim = part ?? (share && !byPet && !isMeek(e.t) ? this.part : undefined);
    if (aim && (e.hp > 0 || isBoss(e.t)) && F.woundPart(aim, e.hurt, real * share * (me || !part ? this.perks.limb : 1), e.max, bulky(e), isBoss(e.t))) this.cripple(e, aim);
    if (!part && aim === 'body' && share && isBoss(e.t) && !this.aimTip) this.tipAim();
    if (real) this.ui.float(stab ? `背刺 ${real}` : head ? `爆頭 ${real}` : crit ? `致命 ${real}` : shell ? `甲殼 ${real}` : e.open ? `破綻 ${real}` : wk && wk.mul > 1 ? `弱點 ${real}` : `${real}`, e.x, e.z, stab || crit || head || e.open || (wk && wk.mul > 1) ? 'crit' : 'dmg');
    if (e.hp > 0) {
      this.alert(e); this.change(e);
      if (KIN[e.t] && e.rage === undefined && e.id !== 'pit' && e.id !== 'arena') this.summon(e, was, ...KIN[e.t]!);
      if (me?.includes('knock') && !isBoss(e.t)) {
        const d = Math.hypot(e.x - this.p.x, e.z - this.p.z) || 1, k = FX.knock * (bulky(e) ? 0.5 : 1), q = resolve(this.cs, e.x + (e.x - this.p.x) / d * k, e.z + (e.z - this.p.z) / d * k, 0.4);
        e.x = q.x; e.z = q.z;
      } else if (!bulky(e) && !byPet) { const d = Math.hypot(e.x - this.p.x, e.z - this.p.z) || 1; e.x += (e.x - this.p.x) / d * 0.25; e.z += (e.z - this.p.z) / d * 0.25; }
      for (const o of this.enemies) if (o !== e && !isAnimal(o.t) && !isAnimal(e.t) && Math.hypot(o.x - e.x, o.z - e.z) < 5) this.alert(o);
      return;
    }
    const soul = enchantOn(magic, 'soul');
    if (soul && this.p.hp > 0) { this.p.hp = Math.min(R.maxHp(this.s), this.p.hp + soul); this.moves.fx.arc(e.x, e.z, this.p.x, this.p.z, enchantColor(magic), true); }
    if (part && me && was < e.max * EXECUTE_AT) this.perks.fear(e);
    this.direct = !!part && !!me;
    this.defeat(e, byPet, me);
  }
  /** 打練習木樁：附魔與詞綴照常觸發，但不吸血、不計入成就 */
  private hitDummy(e: Enemy, real: number, crit: boolean, me?: string[], magic?: string) {
    if (me?.includes('burn')) { e.burn = FX.burnT; e.burnD = Math.max(e.burnD, real * FX.burn / FX.burnT); }
    const hp = this.p.hp;
    if (me?.length) this.legendHit(e, real, me);
    if (magic) this.enchantHit(e, real, magic);
    this.p.hp = Math.min(this.p.hp, hp); this.dummies.hit(e, real);
    this.ui.float(crit ? `致命 ${real}` : `${real}`, e.x, e.z, crit ? 'crit' : 'dmg');
  }
  drawn(key: string) { return this.objs.get(key); }
  mount = new Riding(this);
  /** 狼王月嚎的攻擊加成剩餘秒數 */
  howl = 0;
  /** 寵物進化時的光環 */
  showEvo() { const e = evoOf(this.s.pet), u = this.pet; if (e && u) { this.powers.wave(e.color, 5, u.x, u.z); this.view.shake = 0.5; } }
  blog = new BossLog(this);
  /** 首領每秒能扣的生命有上限；超過的部分被抵擋 */
  private soak(e: Enemy, dmg: number) { const r = soak(e, dmg); e.stop += r.blocked; return r.real; }
  private soakTold = false;
  /** 額度隨時間補回；被抵擋的傷害每秒提示一次，血條外框變成藍色 */
  private soakTick(dt: number) {
    for (const e of this.enemies) if (e.cap) {
      refill(e, dt); e.stopT = Math.max(0, e.stopT - dt);
      if (e.stop && !e.stopT) {
        this.ui.float(`🛡️ 抵擋 ${Math.round(e.stop)}`, e.x, e.z, 'soak'); this.powers.wave('#7ab8ff', 1.2 * ENEMIES[e.t].scale, e.x, e.z); e.stop = 0; e.stopT = 1; (e.bar.children[0] as THREE.Mesh).material = barStop;
        if (!this.soakTold) { this.soakTold = true; this.ui.toast(`${foeName(e.t)}擋下了部分傷害：30 級以上的首領，每秒最多損失 ${Math.round(e.cap * 100)}% 生命`); }
      } else if (!e.stopT) (e.bar.children[0] as THREE.Mesh).material = barBg;
    }
  }
  /** 這次傷害的來源名稱，戰鬥統計用；null 表示依命中方式判斷 */
  src: string | null = null;
  dummies = new Dummies(this);
  den = new DenFight(this);
  tube = new Tube(this);
  nest = new NestRun(this);
  /** 各玩法的現場邏輯，見 extra.ts */
  convoy = new Convoy(this);
  flame = new FlameRun(this);
  express = new ExpressRun(this);
  cart = new CartRun(this);
  cellar = new Basement(this);
  grid = new Grid(this);
  readonly exit = new Exit(this);
  readonly mates = new Mates(this);
  readonly kin = new KinRun(this);
  readonly merc = new Merc(this);
  readonly joint = new Combo(this);
  readonly elites = new EliteRun(this);
  town = new TownRun(this);
  elder = new ElderRun(this);
  hamlet = new HamletRun(this);
  exam = new ExamRun(this);
  extras: Extra[] = [this.elder, this.hamlet, this.exit, this.tube, this.nest, this.convoy, this.flame, this.express, this.cart, this.cellar, this.grid, this.kin, ...this.mates.list, this.joint, new TrailRun(this), this.elites, this.merc, new UrgentRun(this), new StallRun(this), this.town, this.exam];
  private courseT = 0; private courseTold = false;
  /** 找到書院想要的古籍；放進 box，沒有位置就掉在腳邊 */
  private findTome(q: TomeSrc, box: Slot[]) { const id = rollTome(this.s, q, (t) => stock(this.s, t) > 0); if (!id) return; stow(box, newStack(id)); sfx.secret(); this.ui.toast(`找到古籍${item(id).name}！帶回書院的藏書閣捐贈`, 'good'); }
  /** 修繕缺料只提醒一次 */
  fixTold = false;
  get extraHud() { return this.extras.map((x) => x.hud ?? '').find(Boolean) ?? ''; }
  get extraMarks() { return this.extras.flatMap((x) => x.marks ?? []); }
  get extraLock() { return this.extras.map((x) => x.lock).find(Boolean) ?? null; }
  /** 走到相連的區域，不經過世界地圖 */
  walkTo(z: ZoneId, at: { x: number; z: number }) {
    this.keys.clear(); Object.assign(this.p, { zone: z, ...at }); this.s.time += 5; this.s.stats.visited[z] = (this.s.stats.visited[z] ?? 0) + 1;
    this.load(); this.goals(); this.ui.save(); this.ui.toast(`抵達${zoneName(this.s, z)}`);
  }
  /** 被列車撞上 */
  trainHit(k: number) { sfx.break(); this.ui.float('被列車撞上！', this.p.x, this.p.z, 'crit'); this.hurt(R.maxHp(this.s) * k); }
  /** 直接移除，不算擊倒 */
  vanish(e: Enemy) { this.removeEnemy(e); }
  /** 變異喪屍突變、鏡中人換到背後；各只發生一次 */
  private change(e: Enemy) {
    if (e.form || e.hp >= e.max * LB.MUTATE.below) return;
    if (e.t === 'mutant') {
      const m = LB.MUTATE; e.form = 1; e.hp = Math.min(e.max, e.hp + e.max * m.heal); e.pow *= m.dmg; e.fast *= m.speed; e.actor.root.scale.setScalar(ENEMIES.mutant.scale * m.scale);
      this.powers.wave('#b8ff4a', 2, e.x, e.z); sfx.roar(); this.ui.float('變異！', e.x, e.z, 'crit');
    } else if (e.t === 'mirror') {
      e.form = 1; this.powers.wave('#dff6ff', 1.8, e.x, e.z); sfx.break();
      const q = resolve(this.cs, this.p.x - Math.sin(this.face) * 1.7, this.p.z - Math.cos(this.face) * 1.7, 0.45);
      if (!blocked(this.cs, this.p.x, this.p.z, q.x, q.z)) { e.x = q.x; e.z = q.z; }
      e.mode = 'chase'; e.skill = ''; e.cd = 0.8; this.ui.float('在你身後', e.x, e.z, 'crit');
    }
  }
  /** 五星懸賞第一次發現你：登場字幕 */
  private legendIn(e: Enemy) {
    e.shown = true; const b = bountyOf(this.s.bounty!.list[bountyIndex(e.id)]);
    sfx.boss(); sfx.roar(); this.view.shake = 1; this.powers.wave(STARS[4].color, 6, e.x, e.z);
    this.ui.banner(`${'★'.repeat(5)} 傳說獵物`, b.name, b.epithet!, STARS[4].color);
  }
  /** 五星懸賞半血：得到新的特性並叫來手下 */
  private wakeUp(e: Enemy) {
    const w = WAKES[e.wake!];
    e.phase = 1; e.pow = capHit(this.p.level, ENEMIES[e.t].dmg, e.pow * TURN.dmg, 5); e.fast *= TURN.fast; e.stun = 0; e.slow = 0; e.mode = 'windup'; e.skill = ''; e.timer = TURN.sec; e.moveCd = 0;
    e.actor.root.scale.multiplyScalar(TURN.size); e.actor.rise(w.color);
    this.powers.wave(w.color, 6, e.x, e.z); this.powers.wave('#ffffff', 3, e.x, e.z); this.moves.fx.burst(e.x, e.z, 3.4, w.look); sfx.evolve(); sfx.roar(); this.view.shake = 1;
    this.ui.float('第二階段！', e.x, e.z, 'crit'); this.ui.toast(`${e.title!.split('・')[1]}得到新的特性「${w.name}」：${w.text}`, 'bad');
    this.callKin(e, e.t, 3, `${e.title!.split('・')[1]}叫來了新的手下！`);
  }
  /** 首領生命剩一半：變身，吼一聲後先放招牌技；世界首領與競技場選手不會變身 */
  private turn(e: Enemy) {
    if (e.wake) return this.wakeUp(e);
    const ph = PHASES[e.t]; if (!ph || !isBoss(e.t) || e === this.raidBoss || e.id === 'pit' || e.id === 'arena') return;
    e.phase = 1; e.pow *= TURN.dmg; e.fast *= TURN.fast; e.stun = 0; e.slow = 0; e.mode = 'windup'; e.skill = ''; e.timer = TURN.sec; e.moveCd = 0;
    e.actor.root.scale.multiplyScalar(TURN.size); e.actor.rise(ph.color);
    this.powers.wave(ph.color, 6, e.x, e.z); this.powers.wave('#ffffff', 3, e.x, e.z); this.moves.fx.burst(e.x, e.z, 3.4, ph.look); sfx.evolve(); sfx.roar(); this.view.shake = 1;
    this.ui.float('第二階段！', e.x, e.z, 'crit'); this.ui.toast(`${foeName(e.t)}${ph.say}`, 'bad');
  }
  /** 完美閃避後的慢動作剩餘秒數；敵人與招式變慢，自己不受影響 */
  slowmo = 0;
  /** 團長定時換面具，換了就換一套招式 */
  private maskTick(e: Enemy, dt: number) {
    e.maskT += dt;
    if (e.maskT < LB.maskEvery(e.hp / e.max) || e.skill) return;
    e.maskT = 0; e.form = (e.form + 1) % LB.MASKS.length; const m = LB.MASKS[e.form];
    e.actor.mask(e.form); e.moveCd = Math.min(e.moveCd, 1); this.powers.wave(m.color, 2.4, e.x, e.z); sfx.groan(); this.ui.float(`${m.icon} ${m.name}`, e.x, e.z, 'crit'); this.ui.toast(m.say, 'bad');
  }
  /** 第一次瞄準身體對首領用技能時提醒一次；每台裝置只提醒一次 */
  private aimTip = (() => { try { return localStorage.getItem('lastdawn:aimtip') === '1'; } catch { return false; } })();
  private tipAim() {
    this.aimTip = true; try { localStorage.setItem('lastdawn:aimtip', '1'); } catch { /* 無法儲存時只在這次有效 */ }
    this.ui.toast(touch.on ? '點左下角的「◎ 瞄準」換部位，技能也能打壞首領的部位' : '按 H 瞄準部位，技能也能打壞首領的部位', 'good');
  }
  /** 手臂或腿被打斷 */
  private cripple(e: Enemy, part: Limb) {
    const arm = part === 'arm', sp = isBoss(e.t) ? spoilOf(e.t, part) : null; count1(this.s, 'limb');
    e.actor.maim(part as 'arm'); sfx.crack(); this.powers.wave('#d2463c', 1.4, e.x, e.z);
    e.stun = Math.max(e.stun, bulky(e) ? 0.8 : 1.2);
    if (sp) { e.stun = Math.max(e.stun, 1.6); this.view.shake = Math.max(this.view.shake, 0.7); this.moves.fx.burst(e.x, e.z, 1.6, 'steel'); this.moves.fx.spark(e.x, e.z, '#ffe2a0', 16); this.powers.wave('#ffe2a0', 2.6, e.x, e.z); this.ui.float(`打壞${sp[0]}！`, e.x, e.z, 'crit'); this.ui.toast(`打壞了${foeName(e.t)}的${sp[0]}${part === 'leg' ? '，牠跑不快了' : '，牠少了一招'}！${chestFrom(this.s, e.t) ? `寶箱會多出${item(sp[1]).name}` : ''}`, 'good'); }
    if (part === 'leg' && (e.mode === 'charge' || e.skill === 'charge')) { e.mode = 'chase'; e.skill = ''; }
    if (!sp) this.ui.float(arm ? '斷臂！' : '斷腿！', e.x, e.z, 'crit');
  }
  /** 往移動方向翻滾，期間不會受傷 */
  dodge() {
    if (hurtBy(this.s, 'frac')) { sfx.error(); this.ui.toast('骨折了，不能翻滾。用夾板治療', 'bad'); return; }
    if (ruleOf(this.s)?.noRoll) { sfx.error(); this.ui.toast('本週規則：不能翻滾', 'bad'); return; }
    if (this.rollMove || this.powers.dashing || this.p.hp <= 0) return;
    const cost = F.ROLL_COST * (1 - bonus(this.s, 'runner')) * this.perks.light;
    if (this.stamina < cost) { sfx.error(); this.ui.toast('體力不足', 'bad'); return; }
    this.mount.off();
    const d = this.heading();
    this.stamina -= cost; this.rest = F.REST; this.sneak = false; this.aimT = 0;
    this.rollMove = { ...d, t: F.ROLL_SEC, lucky: false }; sfx.roll(); this.interruptCraft(); this.perks.roll();
    if (this.fish) this.endFish();
  }
  /** 連點方向鍵後開始奔跑，持續消耗體力；停下、攻擊、潛行或體力耗盡時結束 */
  private updateRun(dt: number, moving: boolean) {
    const k = this.keys, stop = () => { this.running = k.run = false; };
    if (this.mount.def) { stop(); return; }
    if (!k.run) { this.running = false; return; }
    if (!this.running) {
      if (hurtBy(this.s, 'frac')) { stop(); sfx.error(); this.ui.toast('骨折了，不能奔跑。用夾板治療', 'bad'); return; }
      if (this.stamina < F.RUN.min) { stop(); sfx.error(); this.ui.toast('體力不足，無法奔跑', 'bad'); return; }
      this.running = true; this.runGap = 0; this.sneak = false;
    }
    this.runGap = moving ? 0 : this.runGap + dt;
    if (this.sneak || this.auto.on || this.runGap > F.RUN.gap || k.has('Mouse') || k.has('Space') || k.has('KeyU')) { stop(); return; }
    if (!moving || this.rollMove || this.powers.dashing) return;
    this.stamina = Math.max(0, this.stamina - F.RUN.cost * (1 - bonus(this.s, 'runner')) * (oracle(this.s, 'gust') ? 1 - ORACLE.run : 1) * dt); this.rest = F.REST;
    if (!this.stamina) { stop(); this.ui.toast('體力耗盡，改為步行'); }
  }
  private updateRoll(dt: number) {
    const r = this.rollMove, p = this.p;
    this.counter = Math.max(0, this.counter - dt);
    if (!r) {
      if ((this.rest -= dt) <= 0) this.stamina = Math.min(R.maxStamina(this.s), this.stamina + F.STAMINA_REGEN * this.charms.breath * (hurtBy(this.s, 'poison') ? 0.5 : 1) * dt);
      return;
    }
    // 停在地圖邊緣前，避免誤開世界地圖；分小步才不會穿牆
    const lim = Math.max(this.exam.on ? 1e4 : this.def.half - 1.8, Math.abs(p.x), Math.abs(p.z));
    for (let go = Math.min(r.t, dt) * F.ROLL_SPEED; go > 0; go -= 0.2) {
      const step = Math.min(0.2, go), q = resolve(this.cs, p.x + r.x * step, p.z + r.z * step, 0.36);
      p.x = Math.max(-lim, Math.min(lim, q.x)); p.z = Math.max(-lim, Math.min(lim, q.z));
    }
    if ((r.t -= dt) <= 0) this.rollMove = null;
  }
  /** 首領的掉落先收進 haul，結束後變成寶箱；連帶倒下的小怪照常直接給 */
  private defeat(e: Enemy, byPet: boolean, me?: string[]) {
    if (e.id.startsWith('heir')) { this.elder.down(e); this.removeEnemy(e); if (!byPet) this.perks.kill(this.direct); this.direct = false; return; } // 幻影不給掉落與經驗
    let grade: Quality | undefined; const own = this.owning && !byPet;
    const was = this.haul, zone = this.p.zone, hunt = bountyIndex(e.id), star = hunt >= 0 && this.s.bounty?.list[hunt] ? bountyOf(this.s.bounty.list[hunt]).stars : 0, box: Slot[] | null = (chestFrom(this.s, e.t) && e.id !== 'pit') || star > 3 ? [] : null;
    this.haul = box; this.blog.last = null;
    try { this.felled(e, byPet, me); if (box && star < 4) { const g = this.blog.last as { e: Enemy; q: Quality } | null; grade = g?.e === e ? g.q : undefined; for (const [id, n] of [...spoilItems(e.t, e.hurt, this.p.level), ...chestBonus(grade ?? 0, this.p.level), ...extraChest(this.s)]) this.give(id, id === 'token' && own ? this.charms.gold(id, n) : n); const c = rollCharm(this.s, e.t, grade ?? 0); if (c) { stow(box, newStack(c)); sfx.secret(); this.ui.toast(`寶箱透出異樣的光芒：${item(c).name}！`, 'good'); } this.findTome({ boss: e.t }, box); } } finally { this.haul = was; }
    if (!box?.length) return;
    if (this.p.zone === zone) this.dropChest(e, box, grade, star); else for (const st of box) if (st && addStack(this.s.inv, st, bagMul(this.s))) this.dropItem(st);
    this.ui.save();
  }
  private felled(e: Enemy, byPet: boolean, me?: string[]) {
    this.blog.won(e); for (const x of this.extras) x.down?.(e);
    if (e.id === 'arena') { this.raidHit.dmg = this.raidHit.from; e.mode = 'idle'; this.paused = true; this.ui.closePanel(); this.trial.end(); return; }
    if (this.rush && e.id.startsWith('rush')) { this.rushDown(e); return; }
    if (e.id === 'pit') { this.duelOver = true; return; }
    const def = ENEMIES[e.t], T = this.tier(e.id), own = this.owning && !byPet;
    if (isBoss(e.t)) tell(this.s, 'boss', { name: foeName(e.t) });
    this.removeEnemy(e);
    if (e.id.startsWith('horde')) { this.s.horde.left--; if (this.s.war) this.s.war.kills++; }
    else if (e.id.startsWith('event')) eventKill(this.s, e.id);
    else if (!e.id.startsWith('night') && !e.id.startsWith('siege') && e.id !== 'plotboss' && e.id !== 'festboss' && e.id !== LORD.id && bountyIndex(e.id) < 0) this.zone.killed.push(e.id);
    if (bountyIndex(e.id) >= 0) this.bountyDown(bountyIndex(e.id), e);
    if (byPet && EV.petXp(this.s.pet!, def.xp)) { sfx.level(); this.ui.toast(`${EV.petDef(this.s.pet!).name}升到等級 ${this.s.pet!.level}！`, 'good'); }
    if (!isAnimal(e.t) && !isHuman(e.t)) this.s.stats.kills++;
    this.quest({ k: 'kill', t: e.t }); questKill(this.s, e.t);
    if (storyKill(this.s, e.t)) { const full = storyReady(this.s); this.ui.toast(full ? `${headName(this.s)}的任務達成，回${zoneName(this.s, 'village')}回報` : storyText(this.s, storyOf(this.s)!), full ? 'good' : 'info'); if (full) sfx.quest(); }
    this.elder.note(elderKill(this.s, e.t, isBoss(e.t)));
    for (const id of bondKill(this.s, e.t)) { const full = errandReady(this.s, id); this.ui.toast(full ? '委託達成，回去找對方吧' : errandText(this.s, id), full ? 'good' : 'info'); }
    if (plotKill(this.s, e.t) && plotReady(this.s)) { sfx.quest(); this.ui.toast('主線目標完成，按 L 推進劇情', 'good'); }
    if (isBoss(e.t)) { sfx.victory(); this.ui.toast(`${foeName(e.t)}倒下了！`, 'good'); }
    if (isBoss(e.t)) this.powers.claim(e);
    if (codexKill(this.s, e.t)) { sfx.level(); this.ui.toast(`完成${foeName(e.t)}的研究：你對牠的傷害 +${STUDY_BONUS * 100}%`, 'good'); }
    this.golden = own;
    if (def.rare && Math.random() < def.rare * difficultyOf(this.s).rare * T.rare) this.giveRare(isBoss(e.t) ? 2 : undefined, rareArms(e.bulk ? undefined : e.t)[irand(Math.random, 0, 5)]);
    if (!byPet && !isAnimal(e.t)) {
      if (me) this.powers.prowl();
      this.perks.kill(this.direct); this.direct = false; if (own) this.charms.kill(e);
      if (e.id !== 'mercy') this.powers.reap(e);
      if (knows(this.s, 'frenzy')) this.rage = U.frenzySec;
      if (knows(this.s, 'gale')) this.gale = U.galeSec;
      if (me && !isHuman(e.t) && Math.random() < bonus(this.s, 'fortune')) this.give('token', 1, e.x, e.z);
    }
    if (me && this.p.hp > 0) this.p.hp = Math.min(R.maxHp(this.s), this.p.hp + boon(this.s, 'drain') + (ruleOf(this.s)?.leech ?? 0));
    if (this.s.loop && !isAnimal(e.t) && Math.random() < LOOP.token * this.s.loop) this.give('token', 1, e.x, e.z);
    if (me && Math.random() < boon(this.s, 'greed') + (isAnimal(e.t) ? 0 : titleBonus(this.s, 'token') + gemSum(this.s.equip, 'luck'))) this.give('token', 1, e.x, e.z);
    const deep = this.p.zone === 'maze' ? this.s.maze.d : 0;
    if (Math.random() < gemChance(deep, e.id.startsWith('guard'), isBoss(e.t))) { const id = rollGem(deep || 8); this.give(id, 1, e.x, e.z); if (!this.haul) this.ui.toast(`掉落${item(id).name}！在寶石加工台可以鑲到裝備上`, 'good'); }
    if (me?.includes('greed') && Math.random() < FX.greed) this.give('token', 1, e.x, e.z);
    if (e.blood && Math.random() < BLOOD.token) this.give('token', irand(Math.random, 1, 2), e.x, e.z);
    for (let i = e.blood ? BLOOD.drop : 1; i > 0; i--) for (const [id, lo, hi, p] of def.drops) if (Math.random() < p * T.drop) { let n = irand(Math.random, lo, hi); if (id === 'token' && own) { const more = n * bondBonus(this.s, 'coin'); n += Math.floor(more + Math.random()); } this.give(id, n, e.x, e.z); }
    if (isBoss(e.t) && Math.random() < T.prize * 2) { const [id, n] = rollPrize(Math.random); this.give(id, n, e.x, e.z); }
    this.golden = false;
    this.xp(Math.round(def.xp * T.xp * (e.blood ? BLOOD.xp / BLOOD.hp : 1) * Math.max(1, e.max / (def.hp * T.hp)))); this.goals();
    const plan = bossPlan(this.s, e.t, Math.random);
    if (plan) { sfx.secret(); this.ui.toast(`學會設計圖：${item(plan).name}，可以在${BUILDS[RECIPES.find((r) => r.out === plan)!.at as BuildType].name}製作`, 'good'); this.ui.save(); }
    this.echo(e);
    if (inRealm(this.s)) this.realmKill(e);
    if (e.id === 'overlord0') this.overlordDown(e);
    if (e.id === LORD.id) { lordDone(this.s); this.moves.clear(); this.ui.toast('緋紅領主倒下，今晚的血月不會再有首領', 'good'); this.ui.save(); }
    const fest = festOf(this.s);
    if (e.id === 'festboss' && fest) { this.s.fest!.boss = dayKey(Date.now()); this.festBoss = null; this.moves.clear(); this.give(fest.coin, FEST_DROP.boss, e.x, e.z); this.ui.toast('今天的節慶首領已擊敗，明天會再出現', 'good'); this.ui.save(); }
    else if (fest && !isAnimal(e.t) && !isHuman(e.t) && Math.random() < FEST_DROP.p) this.give(fest.coin, irand(Math.random, 1, 2), e.x, e.z);
    if (e.id === 'hallboss1') { this.zone.gone.push('lock:final'); this.openedLock('final'); }
    if (e.id === 'hallboss2') { if (fest) this.give(fest.coin, FEST_DROP.hall, e.x, e.z); this.ui.toast(`${this.place}恢復平靜了，禮物箱都是你的`, 'good'); this.ui.save(); }
    this.festQuest();
    if (this.boss?.e === e) {
      const got = this.boss.spot.got; beatBoss(this.s, this.boss.spot); this.boss = null;
      this.moves.clear(); this.keys.clear(); this.ui.save(); this.ui.openPlot(got);
    }
  }
  private overlordDown(e: Enemy) {
    const r = winSummon(this.s);
    if (!r) return;
    for (const o of [...this.enemies]) this.removeEnemy(o);
    this.moves.clear(); this.powers.wave('#ffd23a', 8, e.x, e.z);
    for (const [id, n] of r.items) this.give(id, n);
    this.giveRare(r.affix); this.ui.toast(`通過「${r.name}」！從祭場南側的傳送門回家`, 'good'); this.checkCodex(); this.goals(); this.ui.save();
  }
  private realmKill(e: Enemy) {
    const now = this.s.realm!.now!;
    if (e.id === 'mercy') { now.slain = true; this.ui.toast('風裡傳來一聲很輕的嘆息', 'bad'); }
    if (e.id.startsWith('lord') && !this.enemies.some((o) => o.id.startsWith('lord'))) this.realmWon();
    else if (now.d < now.rooms && e.id !== 'mercy' && !this.roomLeft) { sfx.secret(); this.ui.toast('通往下一個房間的通道開啟了', 'good'); }
  }
  /** 科技與魔法世界：擊倒敵人的掉落與餘波 */
  private echo(e: Enemy) {
    const w = worldOf(this.s), d = WORLDS[w];
    if (w === 'doom' || isAnimal(e.t) || isHuman(e.t)) return;
    if (d.drop && Math.random() < DROP.p) this.give(d.drop, irand(Math.random, DROP.min, DROP.max), e.x, e.z);
    if (w === 'tech' && Math.random() < ECHO.tech.p) {
      this.powers.wave('#7fe6ff', ECHO.tech.r, e.x, e.z); this.ui.float('過載！', e.x, e.z, 'crit');
      for (const o of [...this.enemies]) if (o.hp > 0 && !isAnimal(o.t) && Math.hypot(o.x - e.x, o.z - e.z) < ECHO.tech.r) this.damage(o, e.max * ECHO.tech.dmg * (bulky(e) ? 0.3 : 1), false, false, []);
    } else if (w === 'magic' && this.p.hp > 0 && Math.random() < ECHO.magic.p) { this.p.hp = Math.min(R.maxHp(this.s), this.p.hp + ECHO.magic.hp); this.ui.float(`靈魂 +${ECHO.magic.hp}`, this.p.x, this.p.z, 'gain'); }
  }
  /** 最高級異世界的威壓；其他地方為 undefined */
  get press() { return inRealm(this.s) ? REALM_GRADES[this.s.realm!.now!.g].press : undefined; }
  /** S 級首領依剩餘生命狂暴：更快、更痛、叫來手下 */
  private lordRage(e: Enemy) {
    const p = this.press!, twins = REALMS[this.s.realm!.now!.w].bosses.length > 1, n = lordStage(e.hp / e.max, twins && !this.enemies.some((o) => o !== e && o.id.startsWith('lord'))), was = e.rage ?? 0;
    if (n <= was) return;
    const a = LORD_STAGES[was], q = LORD_STAGES[n]; e.rage = n; e.pow *= q.dmg / a.dmg; e.fast = p.lord.fast * q.fast; e.quick = p.lord.cd * q.cd; e.moveCd = Math.min(e.moveCd, 1);
    this.powers.wave('#ff3a2a', 3.5, e.x, e.z);
    const [kin, k] = LORD_KIN[e.t]!; this.callKin(e, kin, k, `${foeName(e.t)}狂暴了！攻擊更快更痛，${foeName(kin)}前來助陣`);
  }
  private summon(e: Enemy, was: number, kin: EnemyType, n: number) {
    const max = e.max;
    if (![2 / 3, 1 / 3].some((k) => was > max * k && e.hp <= max * k)) return;
    this.callKin(e, kin, n, `${foeName(e.t)}咆哮，${foeName(kin)}從暗處湧出！`);
  }
  /** 召喚的落點：與召喚者在牆的同一側，四周都被擋住就在牠身旁 */
  private beside(e: Enemy, a: number, r: number): { x: number; z: number } {
    for (let i = 0; i < 8; i++) {
      const b = a + i * 0.785, q = resolve(this.cs, e.x + Math.sin(b) * r, e.z + Math.cos(b) * r, 0.4);
      if (!blocked(this.cs, e.x, e.z, q.x, q.z)) return q;
    }
    return { x: e.x + Math.sin(a) * 0.1, z: e.z + Math.cos(a) * 0.1 };
  }
  private callKin(e: Enemy, kin: EnemyType, n: number, say: string) {
    sfx.roar(); this.view.shake = 1; this.ui.toast(say, 'bad');
    for (let i = 0; i < n; i++) {
      const q = this.beside(e, i * 6.28 / n + Math.random(), 3.5);
      this.spawn(kin, q.x, q.z, `night${this.spawnSeq++}`);
      this.enemies.at(-1)!.mode = 'chase';
    }
  }
  removeEnemy(e: Enemy) {
    e.actor.dispose(); e.bar.removeFromParent();
    this.enemies.splice(this.enemies.indexOf(e), 1);
  }
  /** 首領招式命中玩家 */
  /** 傷害來源的名稱；競技場顯示選手名字 */
  private whose(e?: Enemy) { return e && (e.id === 'pit' && this.duel ? FIGHTERS[this.duel.i].name : foeName(e.t)); }
  strike(dmg: number, from: Enemy) { this.hurt(dmg, from); }
  /** from：近身攻擊的敵人，用來反彈傷害 */
  /** 躲在地下室，敵人碰不到 */
  private hidden = false;
  private hurt(dmg: number, from?: Enemy, wound = from && oddsOf(from.t), by?: Enemy) {
    if (this.hidden || this.powers.legion.safe > 0) return;
    if (this.p.hp <= 0) return;
    if (this.rollMove) {
      if (this.rollMove.lucky) return;
      this.rollMove.lucky = true; count1(this.s, 'evade'); this.counter = F.PERFECT.sec; this.stamina = Math.min(R.maxStamina(this.s), this.stamina + F.PERFECT.back); this.perks.evaded();
      this.keen = F.ROLL_SEC - this.rollMove.t <= F.KEEN.early;
      if (this.keen) { this.slowmo = F.KEEN.sec; this.counter = F.KEEN.hold; sfx.dodge(); sfx.magic(); this.powers.wave('#9fe8ff', 3.2); this.powers.wave('#ffffff', 1.8); this.ui.float('完美閃避！', this.p.x, this.p.z, 'crit'); document.body.classList.add('slowmo'); }
      else { sfx.dodge(); this.ui.float('驚險閃避！', this.p.x, this.p.z, 'gain'); }
      if (knows(this.s, 'mirage')) for (const e of this.enemies) if (Math.hypot(e.x - this.p.x, e.z - this.p.z) < U.mirageR) e.stun = Math.max(e.stun, U.mirageSec);
      return;
    }
    if (from && Math.random() < enchantSum(this.s.equip, 'phantom')) { sfx.dodge(); this.powers.wave('#c8c8e8', 1.2); this.ui.float('幻影閃避', this.p.x, this.p.z, 'gain'); return; }
    const up = this.guardT >= 0 && (from ?? by) ? this.guardT : -1;
    if (up >= 0 && up <= parryWindow(this.s.equip)) return this.parry(from);
    if (this.perks.block()) return;
    const ward = this.pet ? EV.petWard(this.s, this.p.hp < R.maxHp(this.s) * WARD_BELOW) : 0, shield = this.s.equip[LEFT]?.id, real = R.hurtPlayer(this.s, dmg * (1 - ward) * (up >= 0 ? 1 - PARRY.cut : 1) * (EV.petHelps(this.s, 'shield') ? 1 - PX.shield : 1) * (R.isNight(this.s.time) ? 1.2 : 1) * (from?.blood ? BLOOD.dmg : 1) * (this.powers.roar > 0 ? 1 - ROAR.guard : 1) * (this.powers.bastion > 0 ? 1 - BASTION.guard : 1) * (1 - this.powers.ward) * this.kin.guard * this.perks.take * this.mount.guard * (knows(this.s, 'laststand') && this.p.hp < R.maxHp(this.s) * U.below ? 1 - U.guard : 1), undefined, this.press?.guard);
    if (!real) {
      sfx.block(); this.ui.hit(this.whose(from)); this.ui.float('格擋', this.p.x, this.p.z, 'gain'); this.ui.dirty();
      if (shield && !this.s.equip[LEFT]) { sfx.break(); this.ui.toast(`${item(shield).name}損壞了`, 'bad'); }
      return;
    }
    if (ward) this.pet!.share(real * ward / (1 - ward));
    this.stopScroll(); this.perks.hurt(); this.charms.hurt(from);
    if (from) { const c = SN.chillOf(from.t, W.warmth(this.s.equip)) * W.chillCut(this.s.equip); if (c) this.p.warm = Math.max(0, W.warmOf(this.s) - c); }
    this.actor.hit(); this.ui.hit(this.whose(from)); sfx.hurt(); buzz(35); this.view.shake = Math.max(this.view.shake, 0.6);
    this.blog.hurt(real); { const w = from ?? by; this.hits.push({ who: (w && this.whose(w)) ?? '爆炸或陷阱', dmg: real, at: performance.now() / 1000, foe: w?.t, far: !!by }); if (this.hits.length > KEEP) this.hits.shift(); }
    this.ui.float(`-${real}`, this.p.x, this.p.z, 'hurt');
    for (const x of this.extras) x.hurt?.(from ?? by);
    if (from?.leech) from.hp = Math.min(from.max, from.hp + from.max * from.leech);
    this.interruptCraft();
    if (real >= R.maxHp(this.s) * RIDE.fall) this.mount.jolt();
    const got = wound && !this.duel && !this.s.arena && this.p.hp > 0 ? inflict(this.s, wound, R.guardAll(this.s)) : null;
    if (got) { const d = WOUNDS[got]; this.ui.float(`${d.icon} ${d.name}`, this.p.x, this.p.z, 'hurt'); this.ui.toast(`${d.icon} ${d.name}了：${d.text}。用${item(d.cure).name}治療`, 'bad'); }
    this.ui.dirty();
    if (from && this.powers.bastion > 0) this.damage(from, dmg * (BASTION.reflect + extraOf(this.s, 'bastion')), false, false, []);
    const spike = from ? enchantSum(this.s.equip, 'thorns') : 0;
    if (from && spike) { this.powers.wave('#8fd86a', 1, from.x, from.z); this.damage(from, Math.max(1, real * spike), false); }
    if (from && boon(this.s, 'thorns')) this.damage(from, real * boon(this.s, 'thorns'), false);
    if (this.p.hp <= 0) this.kill();
  }
  private kill() {
    if (this.duel) { this.duelOver ??= false; return; }
    if (this.s.proof) { if (!this.paused) this.elder.fall(); return; }
    if (this.paused || this.powers.revive() || this.perks.deathless()) return;
    if (!this.s.arena && rise(this.s)) {
      this.p.hp = Math.round(R.maxHp(this.s) * U.rise); sfx.revive(); this.view.shake = 1; this.ui.toast('🔥 不死鳥之心：你從灰燼中重新站起！', 'good');
      for (const e of this.enemies) if (Math.hypot(e.x - this.p.x, e.z - this.p.z) < 6) e.stun = 3;
      this.ui.save(); return;
    }
    if (!this.s.arena && this.charms.rise()) return;
    if (!this.s.arena && guardian(this.s)) {
      sfx.revive(); this.view.shake = 1; this.powers.wave('#9fd0ff', 5); this.ui.toast('👼 神諭守護：致命的一擊只留下 1 點生命，快退開！', 'good');
      for (const e of this.enemies) if (Math.hypot(e.x - this.p.x, e.z - this.p.z) < 6) e.stun = Math.max(e.stun, 2.5);
      this.ui.save(); return;
    }
    if (useRevive(this.s, R.maxHp(this.s))) {
      sfx.revive(); this.view.shake = 1; this.ui.toast('不屈的祝福讓你重新站了起來！', 'good');
      for (const e of this.enemies) if (Math.hypot(e.x - this.p.x, e.z - this.p.z) < 6) e.stun = 3;
      this.ui.save(); return;
    }
    this.blog.lost();
    this.paused = true; this.shaft.abort();
    this.ui.closePanel();
    if (this.s.week !== undefined) { this.trial.end(); return; }
    this.fallen = reviewFall(this.s, this.hits, performance.now() / 1000); this.hits = [];
    this.fell = this.p.zone === 'abyss'; R.die(this.s);
    this.ui.save(); // 立即存檔，重新整理也不能逃避死亡
    sfx.death(); this.ui.died();
  }
  respawn() { this.load(); this.paused = false; this.ui.save(); }

  // ---------- 敵人 ----------
  /** 玩法指定的攻擊目標 */
  private lure(e: Enemy, foe: { x: number; z: number }) { for (const x of this.extras) { const q = x.goal?.(e, foe); if (q) return q; } return null; }
  private updateEnemy(e: Enemy, dt: number) {
    if (isDummy(e.id)) return this.dummies.tick(e, dt);
    if (this.extras.some((x) => x.holds?.(e))) return;
    const base = ENEMIES[e.t], dmgMul = e.pow * (e.hurt.noArm ? F.BROKEN.arm : 1), def = dmgMul === 1 && e.quick === 1 ? base : { ...base, dmg: Math.round(base.dmg * dmgMul), cd: base.cd * e.quick }, own = this.pet, tank = this.p.zone === 'home' && !this.s.visit && !isMeek(e.t) ? this.defense.tank(this, e.x, e.z) : null,
      pet = tank && (!own || Math.hypot(tank.x - e.x, tank.z - e.z) < Math.hypot(own.x - e.x, own.z - e.z)) ? tank : own;
    if (e.burn > 0) {
      const was = Math.ceil(e.burn);
      e.burn -= dt;
      if (Math.ceil(e.burn) < was) { // 每秒燒一次
        const n = this.soak(e, Math.max(1, Math.round(e.burnD)));
        this.blog.hit(e, n, e.hp, 0, '燃燒'); e.hp -= n; if (n) this.ui.float(`🔥${n}`, e.x, e.z, 'dmg');
        if (e.burn <= 0) e.burnD = 0;
        if (e.hp <= 0) return this.defeat(e, false, []);
      }
    }
    if (e.rage !== undefined) this.lordRage(e); else if (!e.phase && e.hp <= e.max * TURN.at) this.turn(e);
    if (e.wake && !e.shown && e.mode !== 'idle' && e.mode !== 'flee') this.legendIn(e);
    e.slow -= dt; e.stun -= e === this.raidBoss ? dt * 2 : e.rage !== undefined ? dt * LORD_WILL : dt; e.skillCd -= dt; e.moveCd -= dt;
    // 已在戰鬥中的敵人會轉而攻擊更靠近的寵物
    const onPet = !!pet && e.mode !== 'idle' && e.mode !== 'flee' && !(pet.fly && base.range < 3) && Math.hypot(pet.x - e.x, pet.z - e.z) < Math.hypot(this.p.x - e.x, this.p.z - e.z) * (pet === own && this.s.pet?.kind === 'bear' ? 1.8 : 0.7);
    const goal = this.siege?.goal(e, onPet ? pet : this.p) ?? this.lure(e, onPet ? pet : this.p), range = goal ? Math.min(def.range, 1.5) : def.range;
    const p = goal ?? (onPet ? pet : this.p), dx = p.x - e.x, dz = p.z - e.z, dist = Math.hypot(dx, dz) || 0.01;
    const lostYou = this.powers.hidden > 0 && !onPet && !this.siege;
    if (lostYou && (e.mode === 'chase' || e.mode === 'windup')) { e.mode = 'idle'; e.skill = ''; e.timer = 2; e.tx = e.x; e.tz = e.z; }
    e.cd -= dt; e.timer -= dt; e.sideT -= dt;
    let speed = 0, dir = e.dir;
    const bell = e.stun > 0 || e.mode === 'charge' || (e.mode === 'windup' && e.skill) ? null : this.toss.lure(e) ?? this.powers.legion.lure(e);
    if (bell) { // 被鬧鐘引開：走過去圍著它打，鈴停後回到警戒
      const bx = bell.x - e.x, bz = bell.z - e.z, d = Math.hypot(bx, bz);
      e.mode = this.powers.legion.lure(e) ? 'chase' : 'idle'; e.skill = ''; e.timer = 1.5; e.lost = 0; [e.tx, e.tz] = [e.x, e.z];
      dir = Math.atan2(bx, bz);
      if (d > 1.3) speed = def.speed; else if (e.cd <= 0) { e.cd = def.cd; e.actor.attack(); }
    }
    else if (e.stun > 0) { if (e.skill === 'move') { e.skill = ''; e.mode = 'chase'; } /* 暈眩中不行動 */ }
    else if (e.mode === 'idle') {
      // 動物靠聲音警覺，潛行時幾乎要貼近才會發現
      let see = def.sight * (this.sneak ? (isMeek(e.t) ? 0.22 : 0.42) * (1 - bonus(this.s, 'stealth')) * (1 - setBonus(this.s.equip).stealth) * (1 - R.veilOf(this.s.equip)) : 1) * (R.isNight(this.s.time) ? 1.15 : 1) * W.WEATHERS[this.weather].sight;
      if ((Math.sin(e.dir) * dx + Math.cos(e.dir) * dz) / dist < 0.1) see *= 0.5; // 背後不易察覺
      if (!lostYou && dist < see && !blocked(this.cs, e.x, e.z, p.x, p.z)) this.alert(e);
      else if (e.timer <= 0) {
        e.timer = 3 + Math.random() * 5;
        const home = e.id.startsWith('night') ? 0.55 : 1, a = Math.random() * 6.28;
        e.tx = e.x * home + Math.sin(a) * 5; e.tz = e.z * home + Math.cos(a) * 5;
      }
      const wx = e.tx - e.x, wz = e.tz - e.z;
      if (e.mode === 'idle' && e.t !== 'mannequin' && Math.hypot(wx, wz) > 0.6) { dir = Math.atan2(wx, wz); speed = Math.min(1, def.speed * 0.45); }
    } else if (e.mode === 'flee') {
      dir = Math.atan2(-dx, -dz) + e.side * 0.3; speed = def.speed;
      if (e.timer <= 0) { if (dist < def.sight) e.timer = 2; else { e.mode = 'idle'; e.tx = e.x; e.tz = e.z; } }
    } else if (e.mode === 'charge') {
      speed = 9; this.moves.fx.dust(e.x, e.z, dt);
      const [hx, hz] = onPet ? [pet.x, pet.z] : [this.p.x, this.p.z];
      if (Math.hypot(hx - e.x, hz - e.z) < 1.4) { if (onPet) pet.hurt(def.dmg * 1.5, e); else this.hurt(def.dmg * 1.5, e); e.timer = 0; if (this.paused) return; }
      if (e.timer <= 0) { e.mode = 'chase'; e.cd = 1; e.skillCd = 6; speed = 0; }
    } else if (e.mode === 'windup' && e.skill) {
      if (e.skill === 'charge') dir = Math.atan2(dx, dz);
      if (e.timer <= 0) {
        if (e.skill === 'charge') { e.mode = 'charge'; e.timer = 0.9; e.dir = dir; sfx.roar(); }
        else if (e.skill === 'bomb') this.bombs(e, def.dmg);
        else if (e.skill === 'move') { e.mode = 'chase'; e.cd = 0.6; }
        else this.scream(e);
        e.skill = '';
      }
    } else if (e.mode === 'windup') {
      dir = Math.atan2(dx, dz);
      if (e.timer <= 0) {
        e.mode = 'chase'; e.cd = def.cd; e.actor.attack();
        if (goal) { if (dist < range + 0.45) { const n = def.dmg * (def.smash ?? 1); if ('part' in goal) this.siege!.hit(goal.part, n, p.x, p.z); else goal.hit(n); } }
        else if (e.t === 'gunner') { this.shoot(e.x + Math.sin(dir) * 0.6, e.z + Math.cos(dir) * 0.6, dir + (Math.random() - 0.5) * 0.12, 20, 0.7, def.dmg, false, 'bullet').wound = ['bleed', 0.1]; heard(e.x - p.x, e.z - p.z, sfx.shot); }
        else if (CASTERS[e.t]) { const [k, v, life] = CASTERS[e.t]!; this.shoot(e.x + Math.sin(dir) * 0.6, e.z + Math.cos(dir) * 0.6, dir + (Math.random() - 0.5) * 0.1, v, life, def.dmg, false, k).wound = oddsOf(e.t); if (k === 'arrow') sfx.bow(); else sfx.swing(); }
        else if (e.t === 'bloater') this.shoot(e.x, e.z, dir, 9, 1.2, def.dmg, false, 'spit').wound = oddsOf(e.t);
        else if (dist < def.range + 0.45 && !blocked(this.cs, e.x, e.z, p.x, p.z)) { const n = (e.t === 'stalker' || e.t === 'mannequin' || e.t === 'leopard') && !e.struck ? def.dmg * 1.8 : def.dmg; e.struck = true; if (onPet) pet.hurt(Math.round(n), e); else this.hurt(n, e); }
      }
    } else {
      const wall = !goal && !!blocked(this.cs, e.x, e.z, p.x, p.z);
      dir = Math.atan2(dx, dz);
      if (goal) { if (dist > range) dir = goal.dir ?? dir; }
      else if (wall && !onPet) dir = this.nav?.dir(e.x, e.z) ?? dir;
      e.lost = dist > def.sight * 1.9 && !e.id.startsWith('horde') && !this.siege && !goal && !this.s.mode && !this.s.proof ? e.lost + dt : 0;
      if (e.lost > 3) { e.mode = 'idle'; e.timer = 1; e.tx = e.x; e.tz = e.z; }
      if (e.t === 'ringmaster') this.maskTick(e, dt);
      if (!goal && !wall && !onPet && this.moves.start(e, dist)) dir = e.dir;
      else if (!goal && !wall && CHARGERS.includes(e.t) && !e.hurt.noLeg && e.skillCd <= 0 && dist > 3 && dist < 9) { e.mode = 'windup'; e.skill = 'charge'; e.timer = 0.75; this.ui.float(e.t === 'leopard' ? '撲擊！' : '衝撞！', e.x, e.z, 'crit'); sfx.snort(); }
      else if (e.t === 'clown' && !e.hurt.noArm && !wall && e.skillCd <= 0 && dist > 2.5 && dist < 12) { e.mode = 'windup'; e.skill = 'bomb'; e.timer = 0.6; this.ui.float('嘻嘻嘻！', e.x, e.z, 'crit'); sfx.groan(); }
      else if (e.t === 'screamer' && e.skillCd <= 0 && e.screams < 2 && dist < 12 && (goal || !wall)) { e.mode = 'windup'; e.skill = 'scream'; e.timer = 1.5; this.ui.float('吸氣…', e.x, e.z, 'crit'); }
      else if (dist < range && !wall) { if (e.cd <= 0) { e.mode = 'windup'; e.timer = isBoss(e.t) ? 0.65 : e.t === 'brute' ? 0.55 : 0.32; } }
      else speed = def.speed * (e.t === 'inmate' ? 1 + 0.12 * Math.min(3, this.enemies.filter((o) => o !== e && o.t === 'inmate' && o.mode !== 'idle' && Math.hypot(o.x - e.x, o.z - e.z) < 7).length) : 1);
    }
    if (e.hp <= 0) return; // 被反彈的傷害擊倒
    if (speed) {
      const rush = e.mode === 'charge', a = dir + (e.sideT > 0 && !rush ? e.side * 1.3 : 0), want = speed * e.fast * (e.slow > 0 ? 1 - FX.slow : 1) * (e.hurt.noLeg ? F.BROKEN.leg : 1) * dt;
      const q = resolve(this.cs, e.x + Math.sin(a) * want, e.z + Math.cos(a) * want, 0.4 * Math.min(1.3, def.scale));
      const moved = Math.hypot(q.x - e.x, q.z - e.z), lim = this.def.half - 1;
      e.x = Math.max(-lim, Math.min(lim, q.x)); e.z = Math.max(-lim, Math.min(lim, q.z));
      if (rush && moved < want * 0.45) { // 撞上障礙：重創建築並暈眩
        if (q.hit?.build) this.hitBuild(q.hit.build, def.dmg * (def.smash ?? 1) * 1.5);
        e.mode = 'chase'; e.stun = 2; e.skillCd = 6; sfx.break(); this.view.shake = Math.max(this.view.shake, 0.5); this.ui.float('暈眩', e.x, e.z, 'gain');
      } else if (moved < want * 0.45) {
        e.stuck += dt;
        if (e.mode === 'chase' && q.hit?.build && e.cd <= 0 && e.stuck > 0.4) { e.cd = def.cd; e.actor.attack(); this.hitBuild(q.hit.build, def.dmg * (def.smash ?? 1)); }
        else if (e.stuck > 0.35 && e.sideT <= 0 && !q.hit?.build) { e.side = Math.random() < 0.5 ? -1 : 1; e.sideT = 0.7; e.stuck = 0; if (e.mode === 'idle') { e.tx = e.x; e.tz = e.z; } }
      } else e.stuck = 0;
      dir = a;
    }
    for (const o of this.enemies) {
      if (o === e) continue;
      const ox = e.x - o.x, oz = e.z - o.z, d2 = ox * ox + oz * oz;
      if (d2 < 0.72 && d2 > 0) { const d = Math.sqrt(d2), k = (0.85 - d) * 0.5; e.x += ox / d * k; e.z += oz / d * k; }
    }
    let turn = (dir - e.dir) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
    e.dir += turn * Math.min(1, dt * 9);
    e.actor.root.position.set(e.x, 0, e.z); e.actor.root.rotation.y = e.dir;
    if (e.t !== 'mannequin' || e.mode !== 'idle') e.actor.update(dt, speed, { chase: (e.mode === 'chase' || e.mode === 'windup') && e.stun <= 0, sneak: e.mode === 'charge' || e.skill === 'charge' });
    if (e.t === 'stalker') {
      const near = Math.hypot(this.p.x - e.x, this.p.z - e.z) < 4.5 || e.mode === 'windup';
      e.seen = near ? Math.min(1, e.seen + dt * 3) : Math.max(0, e.seen - dt * 0.5);
      e.actor.fade(0.1 + e.seen * 0.9);
    }
    e.bar.visible = e.seen > 0.3 && (e.hp < e.max || e.mode !== 'idle' && e.mode !== 'flee');
    e.bar.position.set(e.x, 2.25 * def.scale, e.z); e.bar.quaternion.copy(this.view.camera.quaternion);
    const f = Math.max(0.001, e.hp / e.max); e.bar.children[1].scale.x = f; e.bar.children[1].position.x = (f - 1) / 2;
  }
  /** 小丑：在目標周圍丟出會延遲爆炸的炸彈，血量少於一半時更多 */
  private bombs(e: Enemy, dmg: number) {
    const n = e.hp < e.max / 2 ? 5 : 3, a = Math.random() * 6.28;
    e.mode = 'chase'; e.skillCd = 4.5; e.actor.attack(); sfx.swing();
    for (let i = 0; i < n; i++) { const r = i ? 2.8 : 0; this.powers.bomb(this.p.x + Math.sin(a + i * 6.28 / (n - 1)) * r, this.p.z + Math.cos(a + i * 6.28 / (n - 1)) * r, dmg, 1.1 + i * 0.12); }
  }
  /** 敵人的爆炸波及玩家 */
  blastMe(x: number, z: number, r: number, dmg: number) { if (Math.hypot(this.p.x - x, this.p.z - z) < r && !blocked(this.cs, x, z, this.p.x, this.p.z)) this.hurt(dmg); }
  /** 尖叫：驚動四周的喪屍，並引來兩隻遊蕩者 */
  private scream(e: Enemy) {
    e.mode = 'chase'; e.screams++; e.skillCd = 12;
    sfx.scream(); this.powers.cry(e.x, e.z, 1.75 * ENEMIES[e.t].scale, 13); this.view.shake = Math.max(this.view.shake, 0.5);
    this.ui.toast('尖叫者引來了更多喪屍！', 'bad');
    for (const o of this.enemies) if (!isAnimal(o.t) && Math.hypot(o.x - e.x, o.z - e.z) < 22) this.alert(o);
    if (this.enemies.length > 45) return;
    for (let i = 0; i < 2; i++) {
      const q = this.beside(e, Math.random() * 6.28, this.siege ? 1.2 : 5);
      this.spawnFoe('walker', q.x, q.z, `${this.siege ? 'siege' : 'night'}s${this.spawnSeq++}`);
    }
  }
  private hitBuild(b: Building, dmg: number) {
    b.hp -= dmg; recordHit(this.s, b, dmg); heard(b.x * 2 + 1 - this.p.x, b.z * 2 + 1 - this.p.z, sfx.chop);
    this.ui.float(`-${dmg}`, b.x * 2 + 1, b.z * 2 + 1, 'hurt');
    if (b.hp <= 0) this.wreck(b);
  }
  private wreck(b: Building) {
    this.s.builds.splice(this.s.builds.indexOf(b), 1);
    this.drop(`d${b.id}`);
    if (this.panel?.build === b) this.ui.closePanel();
    const inside = b.t === 'rain' ? R.rainItems(b) : b.box ?? [];
    if (inside.some(Boolean)) { // 箱子與集雨器被毀時內容物掉在原地
      const bag: Bag = { id: this.s.nextId++, zone: 'home', x: b.x * 2 + 1, z: b.z * 2 + 1, items: BUILDS[b.t].endless ? inside.filter(Boolean) : splitStacks(inside), corpse: false };
      this.s.bags.push(bag); this.drawBag(bag);
    }
    sfx.break(); this.ui.toast(`${BUILDS[b.t].name}被摧毀了！`, 'bad');
    this.rebuild(); this.ui.save();
  }
  /** 血月：把場上的敵人變強；天亮就恢復。首領與動物不受影響 */
  private bloodT = 0; private bloodOn = false;
  /** 血月首領 */
  get bloodLord() { return this.enemies.find((e) => e.id === LORD.id) ?? null; }
  private lordT = 0;
  private lordTick() {
    const e = this.bloodLord;
    if (e) { if (!this.bloodOn) { this.powers.wave('#d8283e', 3, e.x, e.z); this.moves.clear(); this.removeEnemy(e); this.ui.toast('血月落下，緋紅領主化為血霧離開了', 'info'); } return; }
    if (!lordReady(this.s)) { this.lordT = 0; return; }
    if ((this.lordT += 0.4) < LORD.wait) return;
    this.lordT = 0; const p = this.p, l = Array.from({ length: 10 }, (_, k) => openSpot(p.zone, this.world, hash(`lord${Math.floor(this.s.time)}:${k}`), 2)).filter((q) => q !== null), dist = (q: { x: number; z: number }) => Math.hypot(q.x - p.x, q.z - p.z);
    const at = l.filter((q) => dist(q) > 11).sort((a, b) => dist(a) - dist(b))[0]; if (!at) return;
    this.spawnFoe('bloodlord', at.x, at.z, LORD.id); sfx.boss(); sfx.roar(); this.view.shake = 1; this.powers.wave('#ff2a4a', 5, at.x, at.z); this.moves.fx.burst(at.x, at.z, 3, 'blood'); this.ui.toast(`${foeName('bloodlord')}循著血月而來！小地圖已標出位置`, 'bad');
  }
  private bloodTick(dt: number) {
    if ((this.bloodT -= dt) > 0) return; this.bloodT = 0.4;
    const on = bloodNow(this.s); this.view.blood = on;
    if (on !== this.bloodOn) { this.bloodOn = on; document.body.classList.toggle('blood', on); if (on) { sfx.horn(); this.view.shake = Math.max(this.view.shake, 0.6); this.ui.toast('血月升起！敵人變強，掉落加倍', 'bad'); } else this.ui.toast('血月落下了', 'good'); }
    this.lordTick();
    for (const e of this.enemies) {
      if (!!e.blood === on || isBoss(e.t) || isAnimal(e.t) || isHuman(e.t) || isDummy(e.id) || e.id.startsWith('horde')) continue;
      e.blood = on; const k = on ? BLOOD.hp : 1 / BLOOD.hp; e.max *= k; e.hp *= k; e.fast *= on ? BLOOD.fast : 1 / BLOOD.fast;
    }
  }
  private nightLife(dt: number) {
    this.spikeT -= dt;
    if (this.spikeT <= 0) {
      this.spikeT = 0.8;
      this.updateLamps();
      for (const b of this.s.builds.filter((x) => x.t === 'spikes')) for (const e of [...this.enemies]) {
        if (!isAnimal(e.t) && this.nearBuild(b, e.x, e.z, 0) && b.hp > 0) { this.damage(e, 12, false); b.hp -= 3; if (b.hp <= 0) this.wreck(b); }
      }
    }
    this.updateHorde(dt);
    if (!R.isNight(this.s.time) || this.s.horde.wave) return;
    this.spawnT -= dt;
    const cap = Math.min(2 + Math.floor(R.dayOf(this.s.time) / 2), 7) * (this.bloodOn ? BLOOD.cap : 1);
    if (this.spawnT > 0 || this.enemies.length >= cap) return;
    this.spawnT = (14 + Math.random() * 12) * (this.bloodOn ? BLOOD.pace : 1);
    const day = R.dayOf(this.s.time), at = EV.edgeSpot(this.def.half, this.p.x, this.p.z), q = resolve(this.cs, at.x, at.z, 0.5);
    const t: EnemyType = day >= 6 && Math.random() < 0.12 ? 'bloater' : day >= 3 && Math.random() < 0.3 ? 'runner' : 'walker';
    this.spawn(t, q.x, q.z, `night${this.spawnSeq++}`);
  }

  /** 下一次屍潮的方向；酒館打聽到的優先，預告過就不再改變 */
  hordeSide(): number {
    const s = this.s, seen = intelNow(s)?.side; if (seen !== undefined) return seen;
    if (s.from?.[0] !== s.horde.next) s.from = [s.horde.next, Math.floor(Math.random() * 4)];
    return s.from[1];
  }
  /** 幾分鐘內會有屍潮 */
  hordeSoon(min: number) { const s = this.s; return EV.hordeDue({ ...s, time: s.time + min }); }
  /** 三波屍潮由同一側湧入；剩餘數量存在存檔，重新載入不能略過 */
  private updateHorde(dt: number) {
    const h = this.s.horde, hour = R.hourOf(this.s.time);
    if (!h.wave) {
      if (hunted(this.s) && !this.s.realm!.hunt && this.ui.openHunt()) { this.s.realm!.hunt = 1; this.ui.save(); return; }
      if (!EV.hordeDue(this.s)) return;
      EV.startHorde(this.s, this.hordeSide()); openWar(this.s); delete this.s.from; this.fixTold = false;
      this.hordeWait = 6; this.buildTool = null;
      sfx.horn(); this.view.shake = 1;
      { const k = EV.HORDE_RANKS[EV.hordeRank(this.s)].name, w = h.w && REALMS[h.w]; if (w) this.powers.wave(w.color, 9, this.p.x, this.p.z); this.ui.toast(`${w ? `異界主的報復！${w.name}的軍團` : '屍潮'}來襲${k ? `（${k}）` : ''}！牠們從${EV.SIDES[h.side]}側湧來`, 'bad'); } this.ui.save();
      return;
    }
    const dawn = hour >= 6 && hour < 20;
    if (h.left <= 0 || dawn) {
      if (h.wave >= EV.HORDE_WAVES || dawn) return this.finishHorde();
      h.wave++; h.left = EV.hordeOf(this.s, h.wave); this.hordeWait = 10; this.allies.unit?.wake();
      sfx.warn(); this.ui.toast(`第 ${h.wave} 波即將到來，趁現在修補${h.w && h.wave >= EV.HORDE_WAVES ? `。${REALMS[h.w].boss}親自來了！` : h.wave >= EV.HORDE_WAVES && EV.hordeRank(this.s) ? '。這一波有巨屍壓陣！' : ''}`, 'bad'); this.ui.save();
      return;
    }
    if ((this.hordeWait -= dt) > 0) return;
    const alive = this.enemies.filter((e) => e.id.startsWith('horde')).length, k = EV.HORDE_RANKS[EV.hordeRank(this.s)];
    if (alive >= Math.min(h.left, EV.HORDE_LIVE)) return;
    this.hordeWait = 0.7 / k.count;
    const a = (Math.random() - 0.5) * 36, r = this.def.half - 2;
    const [x, z] = [[a, -r], [r, a], [a, r], [-r, a]][h.side];
    this.spawn(EV.hordeFoe(this.s, alive, Math.random()), x, z, `horde${this.spawnSeq++}`);
    const e = this.enemies.at(-1)!; e.mode = 'chase'; e.hp = e.max = Math.round(e.max * k.hp); e.pow *= k.dmg; e.fast *= k.fast; e.quick *= k.cd;
  }
  private finishHorde() {
    this.quest({ k: 'horde' });
    for (const e of [...this.enemies]) if (e.id.startsWith('horde')) this.removeEnemy(e);
    if (this.s.war) this.s.war.end = true;
    const a = this.s.ally, n = this.s.horde.n, foe = this.s.horde.w, items = EV.endHorde(this.s, true)!, q = resolve(this.cs, this.p.x + 1, this.p.z + 1, 0.5);
    if (a) {
      delete this.s.ally; for (const [id, k] of allyBonus(n)) addStack(items, { ...newStack(id), n: k });
      const [id, k] = allyThanks(n), posts = this.s.posts ??= [];
      if (posts.length < 20) posts.push({ op: 'gift', run: newRun(), host: a.id, item: id, n: k, note: THANK_NOTE, at: Date.now() });
      this.ui.toast(`和${a.name}一起守住了！對方會收到謝禮`, 'good'); this.ui.onPosts();
    }
    const bag: Bag = { id: this.s.nextId++, zone: 'home', x: q.x, z: q.z, items, corpse: false, prize: 1 };
    this.s.bags.push(bag); this.drawBag(bag);
    sfx.victory(); this.ui.toast(`你${foe ? `擊退了${REALMS[foe].name}的軍團` : '守住了屍潮'}！獎勵寶箱就在身旁，小地圖上會閃爍標示`, 'good');
    tell(this.s, 'horde'); this.xp(50 + this.s.horde.n * 25); this.goals(); this.ui.save();
    if (this.s.war) this.ui.openWar();
  }

  // ---------- 互動 ----------
  private findTarget(): Target | null {
    let best: Target | null = null, bd = REACH;
    const { x, z } = this.p;
    const test = (d: number, t: Target, first = 0) => { if (d < REACH && d - first < bd) { bd = d - first; best = t; } };
    if (this.s.visit) { for (const o of this.cellar.spots) test(Math.hypot(o.x - x, o.z - z) - o.r, { k: 'spot', o }, 1); return best; }
    for (const o of this.extras.flatMap((e) => e.spots ?? [])) test(Math.hypot(o.x - x, o.z - z) - o.r, { k: 'spot', o }, 1);
    for (const o of this.world.tunnels ?? []) test(Math.hypot(o.x - x, o.z - z) - 0.8, { k: 'tunnel', o }, 1);
    for (const w of this.ranch.wild) test(Math.hypot(w.x - x, w.z - z) - 0.9, { k: 'wild', o: w }, 1);
    if (this.shaft.marks.length) test(Math.hypot(STATION.x - x, STATION.z - z) - 0.7, { k: 'station' }, 1);
    for (const n of this.world.nodes) {
      const d = NODES[n.t];
      // 缺工具的目標排在後面，避免搶走旁邊可撿的東西
      test(Math.hypot(n.x - x, n.z - z) - d.r + (d.tool && !this.toolFor(d.tool, d.need) ? 0.9 : 0), { k: 'node', o: n });
    }
    for (const b of this.world.boxes) {
      const [w, d] = BOX_SIZE[b.t], turn = Math.abs(Math.sin(b.rot)) > 0.5, hw = (turn ? d : w) / 2, hd = (turn ? w : d) / 2;
      test(Math.hypot(Math.max(0, Math.abs(b.x - x) - hw), Math.max(0, Math.abs(b.z - z) - hd)) - 0.1, { k: 'box', o: b });
    }
    for (const b of this.s.bags) if (bagHere(this.s, b) && !this.falls.some((f) => f.b === b)) test(Math.hypot(b.x - x, b.z - z) - 0.5, { k: 'bag', o: b }, 2); // 掉落物優先於家具
    if (this.p.zone === 'home') for (const b of this.s.builds) {
      if (b.t === 'floor' || BUILDS[b.t].kind === 'edge' || b.t === 'spikes' || b.t === 'belt' || b.t === 'cellar' || BUILDS[b.t].decor) continue; // 門會自動開關
      test(Math.hypot(b.x * 2 + 1 - x, b.z * 2 + 1 - z) - 0.8, { k: 'build', o: b });
    }
    const fire = campOf(this.s); if (fire) test(Math.hypot(fire.x * 2 + 1 - x, fire.z * 2 + 1 - z) - 0.8, { k: 'build', o: fire });
    const cl = this.clue;
    if (cl) test(Math.hypot(cl.x - x, cl.z - z) - 0.6, { k: 'clue', o: cl }, 1);
    // 防衛戰時大門擋著，靠近可以請村民放行
    if (this.siege && this.siege.gate.hp > 0) test(Math.hypot(Math.max(0, Math.abs(x - GATE.x) - GATE.w / 2), z - GATE.z) - 0.8, { k: 'sgate' }, 1);
    const gt = this.gate;
    if (gt) test(Math.hypot(gt.x - x, gt.z - z) - 1.2, { k: 'gate' }, 1);
    for (const o of this.world.rites ?? []) test(Math.hypot(o.x - x, o.z - z) - 0.9, { k: 'rite', o }, 1);
    const v = this.visitor;
    if (v) test(Math.hypot(v.x - x, v.z - z) - 0.7, v.k === 'stray' ? { k: 'stray' } : { k: 'trader' }, 1);
    if (!this.siege) for (const n of this.npcs) { const r = roomOf(n.k); if (!r || this.p.zone !== 'village' || r === this.town.room) test(Math.hypot(n.x - x, n.z - z) - 0.7, { k: 'npc', o: n }, 1); }
    for (const u of this.defense.units) test(Math.hypot(u.x - x, u.z - z) - 0.5, { k: 'crew', o: u });
    v?.machines.forEach((m, i) => test(Math.hypot(m.x - x, m.z - z) - 0.7, { k: 'slot', i }, 1));
    if (!this.siege && !this.duel && !this.show) for (const o of this.world.stairs ?? []) test(Math.hypot(o.x - x, o.z - z) - 1.3, { k: 'stair', o }, 1);
    if (this.p.zone === 'village' && !this.siege) for (const o of this.world.decor) if (o.t === 'bench') test(Math.hypot(o.x - x, o.z - z) - 0.8, { k: 'bench', o });
    for (const o of this.world.decor) if (o.t === 'skiff') test(Math.hypot(o.x - x, o.z - z) - 1.9, { k: 'boat' }, 1);
    if (this.chest) test(Math.hypot(this.chest.x - x, this.chest.z - z) - 0.4, { k: 'dig' }, 1);
    for (const l of this.world.locks ?? []) if (!LB.opened(this.zone, l.id)) test(Math.hypot(Math.max(0, Math.abs(l.x - x) - l.w / 2), Math.max(0, Math.abs(l.z - z) - l.d / 2)), { k: 'lock', o: l }, 1);
    for (const n of this.world.notes ?? []) if (!LB.noted(this.zone, n.i)) test(Math.hypot(n.x - x, n.z - z) - 0.5, { k: 'note', o: n }, 1);
    const lift = this.world.lift;
    if (lift) test(Math.hypot(lift.x - x, lift.z + lift.d / 2 + 0.3 - z) - 1.2, { k: 'lift' }, 1);
    const md = this.mount.wild;
    if (md) test(Math.hypot(md.x - x, md.z - z) - 1, { k: 'mount' }, 1);
    const w = this.world.pond;
    if (w) test(Math.hypot(w.x - x, w.z - z) - w.r - 0.2, { k: 'pond' });
    if (this.world.sea) { const gap = seaGap(this.world, x, z); if (gap < 1.4) test(gap + 0.4, { k: 'pond', sea: seaAt(this.world, x, z) }); }
    return best;
  }
  prompt(): string {
    const t = this.target;
    if (!t) return '';
    if (t.k === 'box' && denBox(t.o.id) && !this.den.cleared) return '被鎖鏈纏住的寶箱：清光怪物才能打開';
    if (t.k === 'build' && t.o.t === 'dummy') return 'E 查看傷害紀錄';
    if (t.k === 'spot') return t.o.hint;
    if (t.k === 'tunnel') return 'E 鑽進密道';
    if (t.k === 'mount') return this.mount.hint();
    if (t.k === 'station') return railUp(this.s, this.p.zone) ? 'E 搭乘礦車' : 'E 查看損壞的車站';
    if (t.k === 'wild') return `E 餵食野生${HERD[t.o.k].name}（作物或種子，${t.o.fed}/${HERD[t.o.k].need}）`;
    if (t.k === 'node' && t.o.id === 'trapped') return this.toolFor('pick') ? '按住 E 挖開落石救人' : '落石堆：需要鎬子';
    if (t.k === 'node') {
      const d = NODES[t.o.t];
      if (d.tool && !this.toolFor(d.tool, d.need)) return `${d.name}：需要${toolText(d)}`;
      return `${d.tool ? '按住' : ''} E 採集${d.name}`;
    }
    if (t.k === 'box' && this.boxState(t.o) === 'empty') return `按住 E 拆解空${LOOT[t.o.t].name}（${SALVAGE[t.o.t].map((x) => item(x[0]).name).join('、')}）`;
    if (t.k === 'box') return `E 搜刮${LOOT[t.o.t].name}${this.boxState(t.o) === 'opened' ? '（已開啟）' : ''}`;
    if (t.k === 'bag') return t.o.prize ? `E ${t.o.prize === 1 ? '打開' : '查看'}${this.chestName(t.o)}` : t.o.corpse ? 'E 取回遺物' : 'E 查看地上的物品';
    if (t.k === 'stray') { const k = this.visitor!.pet!, d = EV.PETS[k]; return `E 餵食${d.wild}（${d.eats}，${EV.tamed(this.s, k)}/${d.need}）`; }
    if (t.k === 'trader') return `E 與${this.visitor?.k === 'gambler' ? '旅行' : '行動'}商人交易`;
    if (t.k === 'slot') return `E 玩${MACHINES[t.i].name}（每次 ${MACHINES[t.i].bet} 金幣）`;
    if (t.k === 'crew') return `E 與${crewName(t.o.w.who)}交談`;
    if (t.k === 'npc' && t.o.k === 'survivor') return this.enemies.some((e) => e.id.startsWith('event')) ? '先清掉周圍的喪屍' : `E 救出${crewName(t.o.who)}`;
    if (t.k === 'npc' && t.o.k === 'captive') return `E 救援${crewName(t.o.who)}（${costText(RECRUIT_COST)}）`;
    if (t.k === 'npc' && isShop(t.o.k)) return `E 與${t.o.k === 'chief' ? headName(this.s) : shopWho(this.s, t.o.k)}交談${shopOpen(t.o.k, this.s.time) ? '' : '（已打烊）'}`;
    if (t.k === 'npc' && t.o.k === 'host') return `E ${festOf(this.s)?.name ?? '節慶'}活動`;
    if (t.k === 'npc' && LOT_OF[t.o.k]) return `E 與${NPC_TAG[t.o.k][0]}交談`;
    if (t.k === 'npc' && t.o.k === 'dealer') return 'E 開始賭局';
    if (t.k === 'npc' && t.o.k === 'inn') return 'E 投宿';
    if (t.k === 'npc' && t.o.k === 'fisher') return 'E 與漁販交易';
    if (t.k === 'npc' && t.o.k === 'peddler') return 'E 看看迷宮商人的貨';
    if (t.k === 'npc' && t.o.k === 'ranger') return SN.heated(this.s) ? 'E 供暖與捐獻' : 'E 暖爐熄了！添加燃料';
    if (t.k === 'npc' && t.o.k === 'enchanter') return 'E 附魔、強化與打洞';
    if (t.k === 'npc' && t.o.k === 'cross') return 'E 萬界交易';
    if (t.k === 'npc' && t.o.k === 'pit') return this.show ? 'E 直接看結果' : 'E 下注或報名單挑';
    if (t.k === 'npc' && t.o.k === 'depot') return 'E 使用村莊倉庫';
    if (t.k === 'bench') return 'E 使用公共工作台';
    if (t.k === 'npc' && t.o.k === 'chen') return 'E 與阿辰聊聊';
    if (t.k === 'npc') return t.o.k === 'giver' ? 'E 冒險者公會：接委託與交件' : t.o.k === 'master' ? 'E 公會長：冒險者之證與升級考核' : t.o.k === 'judge' ? 'E 鑑定師：鑑定遺物' : this.letter() ? 'E 把信交給倖存者' : '倖存者已收到信';
    if (t.k === 'clue') return this.clueGuarded ? '先清掉看守的敵人' : `E 調查${t.o.name}`;
    if (t.k === 'sgate') return inVillage(this.p.x, this.p.z) ? 'E 開門出村迎戰' : 'E 開門進村';
    if (t.k === 'gate') return `E 查看 ${this.s.realm!.now!.g} 級傳送門`;
    if (t.k === 'rite') return t.o.k === 'altar' ? 'E 向祭壇祈求' : t.o.k === 'stele' ? 'E 閱讀石碑' : `E 拾起${REALMS[this.s.realm!.now!.w].relic}`;
    if (t.k === 'stair' && this.p.zone === 'realm') return t.o.k === 'portal' ? 'E 離開異世界' : t.o.k === 'up' ? 'E 回上一個房間' : this.roomLeft ? `通道被封住：還有 ${this.roomLeft} 個敵人` : 'E 前往下一個房間';
    if (t.k === 'stair' && this.p.zone === 'abyss') return this.s.proof ? 'E 離開試煉' : 'E 離開祭場';
    if (t.k === 'stair' && this.p.zone === 'village') return 'E 進入地下競技場';
    if (t.k === 'stair' && this.p.zone === 'pit') return `E 回到${zoneName(this.s, 'village')}`;
    const shaft = t.k === 'stair' ? mineTo(this.p.zone, t.o.k) : null;
    if (t.k === 'stair' && shaft) return `E ${t.o.k === 'up' ? '爬上' : '下到'}${ZONES[shaft].name}`;
    if (t.k === 'stair' && this.p.zone !== 'maze') return t.o.k === 'up' ? 'E 上樓到 2F' : 'E 下樓回 1F';
    if (t.k === 'stair') return t.o.k === 'portal' ? 'E 使用傳送門' : t.o.k === 'down' ? `E 往下到第 ${this.s.maze.d + 1} 層` : this.s.maze.d === 1 ? 'E 離開迷宮' : `E 往上到第 ${this.s.maze.d - 1} 層`;
    if (t.k === 'boat') return this.p.zone === 'island' ? 'E 上船返航' : boatOf(this.s).fix.length < 3 ? 'E 修理漁船' : 'E 使用漁船';
    if (t.k === 'dig') return '按住 E 挖掘寶藏';
    if (t.k === 'note') return this.p.zone === 'festhall' ? `E 撿起${hallOf(this.s).part}` : 'E 查看紙條';
    if (t.k === 'lock') return LB.inRoom(t.o, this.p.x, this.p.z) ? 'E 從內側開門' : `E ${{ card: count(this.s.inv, 'lab_card') ? '刷門禁卡開啟' : '需要研究所門禁卡：', arms: count(this.s.inv, 'keycard') ? '刷門禁卡開啟' : '需要門禁卡（B1 指揮官保險箱）：', code: '輸入密碼開啟', power: '檢查配電盤：', gears: `裝上${hallOf(this.s).part}：`, final: '門從另一側鎖著：' }[t.o.id]}${LB.LOCKS[t.o.id].name}`;
    if (t.k === 'lift') return 'E 搭電梯（1F／B1／B2）';
    if (t.k === 'pond' && this.fish) return this.fish.t > 0 ? '等待魚咬鉤…' : '快按 E 收竿！';
    if (t.k === 'pond' && t.sea) return isRod(this.handItem?.id) ? `E 拋竿海釣${count(this.s.inv, 'bait') ? `（魚餌 ${count(this.s.inv, 'bait')}）` : ''}` : '拿釣竿可以海釣';
    if (t.k === 'pond') {
      const left = inRealm(this.s) ? `（還能釣 ${REALM_CASTS - (this.s.realm!.now!.fished ?? 0)} 次）` : '', n = count(this.s.inv, 'empty_bottle'), fill = n ? `裝髒水（空瓶 ${n} 個）` : '裝髒水（需空瓶）';
      return isRod(this.handItem?.id) ? `E 拋竿釣魚${count(this.s.inv, 'bait') ? `（魚餌 ${count(this.s.inv, 'bait')}）` : ''}${left}・; ${fill}` : `E ${fill}・拿釣竿可釣魚${left}`;
    }
    if (t.o.t === 'bed') return 'E 睡覺';
    return `E 使用${BUILDS[t.o.t].name}`;
  }
  /** 右手與背包中最好的工具；同級時優先用手上的。need 為最低採集力 */
  toolFor(kind: 'axe' | 'pick', need = 1): { arr: Slot[]; i: number; st: Stack } | null {
    let best: { arr: Slot[]; i: number; st: Stack } | null = null, pw = need - 1;
    for (const arr of [this.s.equip, this.s.inv]) arr.forEach((st, i) => { const t = st && item(st.id).tool; if (st && t?.kind === kind && t.power > pw) { best = { arr, i, st }; pw = t.power; } });
    return best;
  }
  private interact() {
    const t = this.target;
    if (!t) return;
    if (t.k === 'node') { if (t.o.t !== 'bare' || !this.eLatch) this.gather(t.o); return; }
    if (t.k === 'dig') return this.digUp();
    if (this.eLatch) return; // 非採集動作每次按鍵只觸發一次
    if (t.k === 'box' && this.boxState(t.o) === 'empty') return this.pryBox(t.o);
    this.eLatch = true;
    if (t.k === 'mount') return this.mount.feed();
    if (t.k === 'spot') return t.o.use();
    if (t.k === 'tunnel') return this.crawl(t.o);
    if (t.k === 'station') { this.keys.clear(); return this.ui.openStation(); }
    if (t.k === 'wild') return this.ranch.feed(t.o);
    if (t.k === 'box' && denBox(t.o.id) && !this.den.cleared) { sfx.error(); this.ui.toast('寶箱被鎖鏈纏住，要先清光怪物屋的怪物', 'bad'); return; }
    if (t.k === 'box') {
      const fresh = this.boxState(t.o) === 'closed', slots = openBox(this.zone, t.o, inRealm(this.s) ? REALM_GRADES[this.s.realm!.now!.g].tier : tierOf(this.s, this.p.zone), this.p.zone === 'maze', gunZone(this.p.zone));
      if (fresh && Math.random() < bonus(this.s, 'scavenge')) {
        const extra = rollLoot(t.o.t, Math.floor(Math.random() * 2 ** 31), false, tierOf(this.s, this.p.zone), gunZone(this.p.zone)).find(Boolean);
        if (extra) addStack(slots, extra);
      }
      if (fresh) { this.findTome(this.p.zone === 'maze' ? { maze: this.s.maze.d } : { zone: this.p.zone }, slots); this.perks.opened(); }
      if (fresh && knows(this.s, 'greedeye') && Math.random() < U.eye) this.give('token', U.eyeN);
      if (fresh && Math.random() < EV.catChance(this.s)) { const [id, n] = EV.catTreat(Math.random); this.give(id, n); sfx.pick(); this.ui.toast(`🐈 阿咪叼來了 ${item(id).name} ×${n}`, 'good'); }
      if (t.o.t === 'stash' && this.s.village.tip) this.s.village.tip.open = true;
      if (t.o.id === this.scene?.box?.id) this.finishEvent(t.o.t === 'airdrop' ? '搶到空投補給！' : '搶下掠奪者的物資！');
      if (fresh && t.o.id === CELLAR) for (const [i, k] of lurkers(this.p.zone, this.zone.seed).entries()) { const q = resolve(this.cs, t.o.x - 1.6 - i * 0.9, t.o.z - 1.5, 0.5); this.spawnFoe(k, q.x, q.z, `cellar_${i}`); if (!i) { sfx.warn(); this.ui.toast('地窖裡有東西衝了出來！', 'bad'); } }
      if (fresh) { this.drawBox(t.o); sfx.chest(); this.quest({ k: 'search', z: this.p.zone }); this.ui.save(); }
      this.ui.openPanel({ title: LOOT[t.o.t].name, slots, box: t.o, x: t.o.x, z: t.o.z });
    }
    else if (t.k === 'bag') {
      if (t.o.prize === 1) { t.o.prize = 2; this.drawBag(t.o); sfx.rare(); this.powers.wave('#ffd76a', 3, t.o.x, t.o.z); this.ui.save(); }
      this.ui.openPanel({ title: t.o.prize ? this.chestName(t.o) : t.o.corpse ? '遺物' : '地上的物品', slots: t.o.items, bag: t.o, x: t.o.x, z: t.o.z });
    }
    else if (t.k === 'trader') this.ui.openPanel({ title: this.visitor!.k === 'gambler' ? '旅行商人' : '行動商人', trader: true, x: this.visitor!.x, z: this.visitor!.z });
    else if (t.k === 'slot') { const m = this.visitor!.machines[t.i]; this.ui.openPanel({ title: MACHINES[t.i].name, slot: t.i, x: m.x, z: m.z }); }
    else if (t.k === 'npc') {
      if (t.o.k === 'giver' || t.o.k === 'master' || t.o.k === 'judge') { this.ui.bondWho = null; this.ui.guildTab = ({ giver: this.s.adv.list.some((x) => ADV.jobReady(this.s, x)) || this.s.quests.list.some((q) => questReady(this.s, q)) ? 'mine' : 'board', master: 'card', judge: 'judge' } as Record<string, GuildTab>)[t.o.k]; this.ui.openPanel({ title: '冒險者公會', quest: true, x: t.o.x, z: t.o.z }); }
      else if (t.o.k === 'host') this.ui.openPanel({ title: `${festOf(this.s)?.icon ?? ''} ${festOf(this.s)?.name ?? '節慶'}活動`, fest: true, x: t.o.x, z: t.o.z });
      else if (LOT_OF[t.o.k]) { const lot = LOT_OF[t.o.k]!; this.ui.openPanel({ title: LOT_TITLE[lot], lot, x: t.o.x, z: t.o.z }); }
      else if (t.o.k === 'dealer') this.ui.openPanel({ title: '河谷賭場', casino: true, x: t.o.x, z: t.o.z });
      else if (t.o.k === 'inn') this.ui.openPanel({ title: '河谷旅店', inn: true, x: t.o.x, z: t.o.z });
      else if (t.o.k === 'enchanter') this.ui.openPanel({ title: '附魔師', enchanter: true, x: t.o.x, z: t.o.z });
      else if (t.o.k === 'cross') this.ui.openPanel({ title: '萬界交易', cross: true, x: t.o.x, z: t.o.z });
      else if (t.o.k === 'peddler') this.ui.openPanel({ title: '迷宮商人', peddler: true, x: t.o.x, z: t.o.z });
      else if (t.o.k === 'ranger') this.ui.openPanel({ title: '雪嶺營地', snow: true, x: t.o.x, z: t.o.z });
      else if (t.o.k === 'fisher') this.ui.openPanel({ title: '漁販', fisher: true, x: t.o.x, z: t.o.z });
      else if (t.o.k === 'pit') { if (this.show) this.show.skip(); else this.ui.openPanel({ title: '地下競技場', pit: true, x: t.o.x, z: t.o.z }); }
      else if (t.o.k === 'depot') { const b = rented(this.s) ? depotBoxes(this.s)[0] : undefined; this.ui.openPanel({ title: '村莊倉庫', depot: true, build: b, slots: b?.box, x: t.o.x, z: t.o.z }); }
      else if (t.o.k === 'chen') this.ui.openPanel({ title: '阿辰', bond: 'chen', x: t.o.x, z: t.o.z });
      else if (isShop(t.o.k)) this.ui.openPanel({ title: t.o.k === 'chief' ? HEAD_HALL[townTier(this.s)] : shopName(this.s, t.o.k), shop: t.o.k, x: t.o.x, z: t.o.z });
      else if (t.o.k === 'captive') this.rescue(t.o);
      else if (t.o.k === 'survivor') this.saveSurvivor(t.o);
      else { this.quest({ k: 'mail', z: this.p.zone }); this.syncNpc(); this.ui.save(); }
    }
    else if (t.k === 'stray') {
      const k = this.visitor!.pet!, d = EV.PETS[k], spare = !!this.s.pet, err = EV.feedStray(this.s, k);
      if (err) { sfx.error(); this.ui.toast(err, 'bad'); return; }
      sfx.eat();
      if (EV.ownsPet(this.s, k)) { sfx.bark(); this.syncVisitors(); this.goals(); this.ui.toast(spare ? `${d.name}加入了你！牠先回避難所等你，在家按 F 可以換牠出門` : `${d.name}加入了你！按 F 查看牠`, 'good'); this.ui.save(); }
      else this.ui.toast(`${d.wild}吃得很開心（${EV.tamed(this.s, k)}/${d.need}）`);
      this.ui.dirty(); this.ui.save();
    }
    else if (t.k === 'bench') this.ui.openPanel({ title: '公共工作台', bench: true, x: t.o.x, z: t.o.z });
    else if (t.k === 'boat') this.ui.openPanel({ title: '漁船', boat: true, x: this.p.x, z: this.p.z });
    else if (t.k === 'clue') this.inspect(t.o);
    else if (t.k === 'sgate') this.passGate(!inVillage(this.p.x, this.p.z));
    else if (t.k === 'gate') { this.keys.clear(); this.ui.openGate(); }
    else if (t.k === 'rite') { this.keys.clear(); if (t.o.k === 'relic') this.takeRelic(t.o); else this.ui.openRite(t.o); }
    else if (t.k === 'stair') { this.keys.clear(); this.ui.openStair(t.o.k); }
    else if (t.k === 'lift') { this.keys.clear(); this.ui.openLift(); }
    else if (t.k === 'note' && this.p.zone === 'festhall') { LB.readNote(this.zone, t.o.i); this.drop(`note${t.o.i}`); sfx.pick(); const n = [0, 1, 2].filter((i) => LB.noted(this.zone, i)).length; this.ui.toast(`找到${hallOf(this.s).part}（${n}/3）${n === 3 ? '，可以打開機關門了' : ''}`, 'good'); this.ui.save(); }
    else if (t.k === 'note') { LB.readNote(this.zone, t.o.i); this.drop(`note${t.o.i}`); sfx.pick(); this.ui.toast(`${LB.noteText(this.zone.seed, t.o.i)}（第 ${t.o.i + 1} 碼已記下）`, 'good'); this.ui.save(); }
    else if (t.k === 'lock') { if (LB.inRoom(t.o, this.p.x, this.p.z)) { this.zone.gone.push(`lock:${t.o.id}`); this.openedLock(t.o.id); } else if (t.o.id !== 'code' && t.o.id !== 'power') { const err = this.tryLock(t.o.id); if (err) { sfx.error(); this.ui.toast(err, 'bad'); } } else { this.keys.clear(); this.ui.openLock(t.o.id); } }
    else if (t.k === 'crew') this.ui.openPanel({ title: '同伴', crew: true, who: t.o.w.id, x: t.o.x, z: t.o.z });
    else if (t.k === 'pond' && isRod(this.handItem?.id)) this.cast();
    else if (t.k === 'pond') this.fillBottles();
    else {
      const b = t.o;
      if (b.t === 'bed') this.sleep();
      else this.ui.openPanel({ title: BUILDS[b.t].name, slots: b.box, build: b, x: b.x * 2 + 1, z: b.z * 2 + 1 });
    }
  }
  /** 研究所的門：成功回傳 null */
  tryLock(id: LB.LockId, answer?: number[] | boolean[]): string | null { const err = LB.unlock(this.s, this.zone, id, answer); if (!err) this.openedLock(id); return err; }
  private openedLock(id: LB.LockId) { this.drop(`lock${id}`); this.rebuild(); sfx.unlock(); this.ui.toast(`${LB.LOCKS[id].name}打開了`, 'good'); if (id === 'gears') this.hallBoss(1); if (id === 'final') this.hallBoss(2); if (id === 'gears') this.festQuest(); this.ui.dirty(); this.ui.save(); }
  /** 在水塘邊把身上的空瓶全部裝滿髒水；拿著釣竿時按 ; */
  fillBottles() {
    if (this.target?.k !== 'pond' || this.paused) return;
    if (this.target.sea) { this.ui.toast('海水太鹹，煮沸也不能喝'); return; }
    const n = count(this.s.inv, 'empty_bottle');
    if (!n) { sfx.error(); this.ui.toast('需要空瓶', 'bad'); return; }
    if (this.fish) this.endFish();
    removeItem(this.s.inv, 'empty_bottle', n);
    sfx.splash(); this.give('dirty_water', n);
    this.ui.toast(`裝了 ${n} 瓶髒水，用營火煮沸後才能安心喝`, 'good'); this.ui.save();
  }
  /** 按住 E 敲三下拆掉空箱 */
  private pryBox(b: GBox) {
    if (this.gatherCd > 0) return;
    this.gatherCd = 0.5 * (1 - R.gripOf(this.s.equip));
    this.face = Math.atan2(b.x - this.p.x, b.z - this.p.z);
    this.actor.attack(); sfx.chop(); this.noise(5);
    const key = `x${b.id}`, left = (this.nodeHp.get(key) ?? 3) - 1;
    this.nodeHp.set(key, left);
    if (left <= 0) this.dismantle(b);
  }
  dismantle(b: GBox) {
    const out = salvage(this.zone, b);
    if (typeof out === 'string') { sfx.error(); this.ui.toast(out, 'bad'); return; }
    if (this.panel?.box === b) this.ui.closePanel();
    this.world.boxes.splice(this.world.boxes.indexOf(b), 1);
    this.drop(`x${b.id}`); this.target = null;
    this.eLatch = true; // 拆完要放開按鍵，才不會順手開啟旁邊的東西
    for (const x of out) this.give(x.id, x.n, b.x, b.z);
    sfx.break(); this.xp(3); this.rebuild(); this.ui.save();
  }
  private doorBusy(b: Building) {
    return [this.p, ...this.enemies, ...this.defense.units, ...this.pet ? [this.pet] : []].some((o) => this.nearBuild(b, o.x, o.z, 0.38));
  }
  gather(n: GNode) {
    if (this.gatherCd > 0) return;
    const def = NODES[n.t];
    this.face = Math.atan2(n.x - this.p.x, n.z - this.p.z);
    let power = 1;
    if (def.tool) {
      const tool = this.toolFor(def.tool, def.need);
      if (!tool) { this.gatherCd = 1; sfx.error(); this.ui.toast(`需要${toolText(def)}${def.need ? '' : '（可徒手製作）'}`, 'bad'); return; }
      const { id } = tool.st, name = item(id).name;
      power = item(id).tool!.power;
      this.actor.hold(id);
      this.aimT = 0;
      if (Math.random() >= bonus(this.s, 'care') && wear(tool.arr, tool.i)) { sfx.break(); this.ui.toast(`${name}損壞了`, 'bad'); }
      if (def.tool === 'axe') sfx.chop(); else sfx.mine();
      this.noise(5);
    } else sfx.pick();
    this.gatherCd = (def.tool ? 0.55 : 0.3) * (1 - R.gripOf(this.s.equip)) / (1 + bonus(this.s, 'deft'));
    this.actor.attack();
    let left = (this.nodeHp.get(n.id) ?? def.hp) - power, hits = 1;
    // 一擊到底：剩下的份數一次採完
    if (left > 0 && hasUlt(this.s, '採集', 0) && Math.random() < UV.fell) { hits += Math.ceil(left / power); left = 0; this.ui.float('一擊到底！', n.x, n.z, 'crit'); this.powers.wave('#a9d18e', 1.8, n.x, n.z); }
    this.nodeHp.set(n.id, left);
    const twice = atPeak(this.s, 'harvest') && Math.random() < PV.triple ? 3 : Math.random() < bonus(this.s, 'harvest') + W.seasonOf(this.s.time).harvest ? 2 : 1;
    for (; hits > 0; hits--) for (const [id, lo, hi, p] of def.drops) if (p === undefined || Math.random() < p) this.give(id, (irand(Math.random, lo, hi) + (def.tool && power > 1 ? 1 : 0)) * twice + (RARE_ORE.has(id) && oracle(this.s, 'harvest') && Math.random() < ORACLE.rare ? 1 : 0), n.x, n.z);
    this.xp(def.xp);
    const o = this.objs.get(`n${n.id}`);
    if (o) o.rotation.z = (Math.random() - 0.5) * 0.12;
    if (left <= 0) {
      if (def.tool && knows(this.s, 'salvager') && Math.random() < U.salvage) this.give('parts', 1, n.x, n.z);
      this.dugOut(n); this.perks.mined();
    }
    this.ui.dirty();
  }
  private dugOut(n: GNode) {
    this.zone.gone.push(n.id);
    this.world.nodes.splice(this.world.nodes.indexOf(n), 1);
    this.drop(`n${n.id}`);
    if (isFruitTree(n.t)) { // 果子摘完，樹還在；放開按鍵再按才會開始砍
      const left: GNode = { ...n, id: pickedId(n.id), t: 'bare' };
      this.world.nodes.push(left); this.put(`n${left.id}`, mesh(bareGeo(left.id)), n.x, n.z, n.rot, n.s); this.eLatch = true;
    }
    this.rebuild(); this.shaft.mined(n);
  }
  /** 寵物撿起不需要工具的素材，放進馱袋；放不下的掉在地上 */
  /** 同行的夥伴撿素材；keep 回傳放不下的數量，會落到你身上 */
  matePick(n: GNode, keep: (id: string, n: number) => number) {
    const def = NODES[n.t];
    for (let i = this.nodeHp.get(n.id) ?? def.hp; i > 0; i--) for (const [id, lo, hi, p] of def.drops) if (p === undefined || Math.random() < p) { const k = irand(Math.random, lo, hi), left = keep(id, k); if (k - left) this.ui.float(`+${k - left} ${item(id).name}`, n.x, n.z, 'gain'); if (left) this.give(id, left, n.x, n.z); }
    sfx.pick(); this.dugOut(n);
  }
  petPick(n: GNode) {
    const def = NODES[n.t], pack = this.s.pet!.pack;
    for (let i = this.nodeHp.get(n.id) ?? def.hp; i > 0; i--) for (const [id, lo, hi, p] of def.drops) if (p === undefined || Math.random() < p) {
      const k = irand(Math.random, lo, hi), left = addItem(pack, id, k); if (k - left) this.ui.float(`+${k - left} ${item(id).name}`, n.x, n.z, 'gain'); if (left) this.give(id, left, n.x, n.z);
    }
    sfx.pick(); this.dugOut(n); if (this.panel?.pet) this.ui.dirty();
  }
  /** 炸藥：一次炸開範圍內的礦脈，不需要對應的鎬子 */
  shatter(x: number, z: number, r: number): number {
    const list = this.world.nodes.filter((n) => NODES[n.t].tool === 'pick' && Math.hypot(n.x - x, n.z - z) < r + NODES[n.t].r);
    for (const n of list) {
      const def = NODES[n.t], hits = Math.ceil((this.nodeHp.get(n.id) ?? def.hp) / 2);
      for (const [id, lo, hi, p] of def.drops) { let k = 0; for (let i = 0; i < hits; i++) if (p === undefined || Math.random() < p) k += irand(Math.random, lo, hi) + 1; if (k) this.give(id, k, n.x, n.z); }
      this.xp(def.xp * hits); this.dugOut(n);
    }
    this.ui.dirty(); return list.length;
  }
  /** 目前位置的天氣；室內與地下為晴 */
  get weather(): W.Weather { return this.s.mode ? this.extras.map((x) => x.sky).find(Boolean) ?? W.weatherIn(this.p.zone, this.s.time) : this.p.zone === 'island' && stormOn(this.s) ? 'rain' : W.weatherIn(this.p.zone, this.s.time); }
  private sky: { w: W.Weather; season: number; cold: boolean } | null = null;
  /** 每分鐘更新體溫，並提示天氣與季節變化 */
  private climate(min: number) {
    const s = this.s, p = this.p, home = p.zone === 'home';
    const roof = this.indoors;
    W.tickWarm(s, min, {
      fire: this.byHeater || this.byCamp || home && s.builds.some((b) => FIRES.includes(b.t) && Math.hypot(b.x * 2 + 1 - p.x, b.z * 2 + 1 - p.z) < 4.5),
      roof, torch: this.lit,
    });
    const had = s.equip.slice(0, 3); X.tickExtreme(s, min, roof);
    if (had.some((e, i) => e && !s.equip[i])) this.ui.toast('有一件防具在惡劣天氣中損壞了', 'bad');
    if (s.week === undefined) { const q = X.runQuake(s); if (q) this.quake(q); }
    const now = { w: W.weatherIn(p.zone === 'snowcamp' ? 'snowcamp' : 'home', s.time), season: W.seasonAt(s.time), cold: W.warmOf(s) < W.CHILLY }, was = this.sky;
    this.sky = now;
    if (now.cold && !was?.cold) this.ui.toast('你快凍僵了！靠近火源、穿暖一點或吃熱食', 'bad');
    if (this.auto.on && W.warmOf(s) < 15) this.auto.stop('太冷了，自動採集已停止', 'bad');
    if (!was) return;
    if (now.season !== was.season) {
      const d = W.SEASONS[now.season];
      this.ui.toast(`${d.icon} ${d.name}季來臨：${d.text}`, d.cold ? 'bad' : 'good');
      if (W.outdoor(p.zone)) this.view.paintGround(W.seasonIn(p.zone, s.time));
    }
    if (now.w !== was.w && W.outdoor(p.zone)) { const d = W.WEATHERS[now.w]; if (d.grow !== undefined) sfx.weather(); this.ui.toast(now.w === 'clear' ? '天氣放晴了' : `${d.icon} 天氣轉為${d.name}：${d.text}`, d.grow !== undefined ? 'bad' : 'info'); }
    const n = X.warning(s);
    if (n && !n.on && !s.mode && this.warned !== n.at) { this.warned = n.at; const d = W.EXTREMES[n.k]; this.ui.toast(`${d.icon} 氣象預警：${Math.max(1, Math.round((n.at - s.time) / 60))} 小時後有${d.name}。${n.text}`, 'bad'); }
  }
  /** 已經預警過的極端天氣 */
  private warned = -1;
  /** 頭上有屋頂：避難所鋪了地板的地方，或其他地圖的建築裡 */
  /** 站在燒著的暖爐旁 */
  get byCamp() { const b = campOf(this.s); return !!b && Math.hypot(b.x * 2 + 1 - this.p.x, b.z * 2 + 1 - this.p.z) < 4.5; }
  get byHeater() { return this.p.zone === 'snowcamp' && SN.heated(this.s) && Math.hypot(this.p.x - SN.HEATER.x, this.p.z - SN.HEATER.z) < SN.HEAT_R; }
  get indoors() { const p = this.p; return p.zone === 'home' ? this.s.builds.some((b) => b.t === 'floor' && this.nearBuild(b, p.x, p.z, 0)) : X.sheltered(p.zone, p.x, p.z); }
  /** 地震：搖晃、敵人站不穩，避難所的建築受損並露出礦石 */
  private quake(q: X.Quake) {
    const now = this.s.time - q.at < 60;
    if (now) { this.view.shake = 2.5; sfx.roar(); sfx.boom(); for (const e of this.enemies) if (!isBoss(e.t)) e.stun = Math.max(e.stun, 2); }
    if (this.p.zone === 'home') { for (const b of this.s.builds) this.drawBuild(b); const g = this.s.bags.at(-1); if (g) this.drawBag(g); }
    this.ui.toast(`🫨 ${now ? '地震！' : '稍早發生了地震。'}${q.hurt ? `避難所有 ${q.hurt} 處受損，記得修理。` : ''}避難所南側的裂縫露出了礦石`, 'bad'); this.ui.dirty(); this.ui.save();
  }
  private sleep() {
    if (INN.tooEarly(this.s)) return this.ui.toast('18:00 之後才能睡覺', 'bad');
    if (EV.hordeTonight(this.s)) return this.ui.toast('今晚有屍潮，不能睡！', 'bad');
    if (this.enemies.some((e) => e.mode !== 'idle' && !isMeek(e.t))) return this.ui.toast('附近有敵人，無法入睡', 'bad');
    INN.sleepOver(this.s, 45, Math.max(W.warmOf(this.s), this.s.builds.some((b) => FIRES.includes(b.t)) ? 100 : 50));
    for (const e of [...this.enemies]) if (e.id.startsWith('night')) this.removeEnemy(e);
    this.ui.toast('你睡到了清晨 6 點', 'good'); this.ui.dirty(); this.ui.save();
  }

  // ---------- 建造 ----------
  /** 目前選的是可以旋轉的家具 */
  get canTurn() { const t = this.buildTool === 'move' ? this.moving?.t ?? null : this.buildTool; return !!t && !onBuilt(t) && BUILDS[t].kind === 'furniture'; }
  private buildSpot(t: BuildTool): { x: number; z: number; dir: 0 | 1 } {
    const m = this.view.pick(this.mouse.x, this.mouse.y), x = Math.floor(m.x / 2), z = Math.floor(m.z / 2);
    if (onBuilt(t) || BUILDS[t].kind !== 'edge') return { x, z, dir: 0 };
    const fx = m.x / 2 - x, fz = m.z / 2 - z;
    const c: [number, number, number, 0 | 1][] = [[fz, x, z, 0], [1 - fz, x, z + 1, 0], [fx, x, z, 1], [1 - fx, x + 1, z, 1]];
    const [, ex, ez, dir] = c.sort((a, b) => a[0] - b[0])[0];
    return { x: ex, z: ez, dir };
  }
  /** 滑鼠下的既有建築：牆門優先，其次家具，最後地板 */
  hovered(): Building | null {
    const m = this.view.pick(this.mouse.x, this.mouse.y), rank = { edge: 0, furniture: 1, floor: 2 };
    return this.s.builds.filter((b) => this.nearBuild(b, m.x, m.z, BUILDS[b.t].kind === 'edge' ? 0.2 : 0))
      .sort((a, b) => rank[BUILDS[a.t].kind] - rank[BUILDS[b.t].kind])[0] ?? null;
  }
  /** 這個位置被樹石、箱子或人擋住 */
  siteBlocked(t: BuildType, x: number, z: number, dir: 0 | 1): string | null {
    const b: Building = { id: -1, t, x, z, dir, tier: 0, hp: 1 };
    if (this.world.nodes.some((n) => this.nearBuild(b, n.x, n.z, NODES[n.t].r * 0.7)) || this.world.boxes.some((n) => this.nearBuild(b, n.x, n.z, 0.5))) return '請先清除障礙物';
    if (BUILDS[t].solid && [this.p, ...this.enemies].some((o) => this.nearBuild(b, o.x, o.z, BUILDS[t].kind === 'edge' ? 0.3 : 0.05))) return '有人站在這裡';
    return null;
  }
  private placeError(t: BuildType, x: number, z: number, dir: 0 | 1, self?: Building): string | null {
    const err = R.canBuild(this.s, t, x, z, dir, self) ?? this.siteBlocked(t, x, z, dir);
    if (err) return err;
    const cx = x * 2 + 1, cz = z * 2 + 1;
    if (Math.hypot(cx - this.p.x, cz - this.p.z) > 12) return '太遠了';
    return null;
  }
  private updateGhost() {
    const t = this.buildTool, m = this.moving;
    if (m && (t !== 'move' || !this.s.builds.includes(m))) this.moving = null;
    this.ghost.visible = !!t;
    if (!t) return;
    if (this.moving) {
      const b = this.moving, { x, z, dir } = this.buildSpot(b.t);
      this.poseGhost(b.t, x, z, dir, this.buildRot);
      this.ghost.material = this.placeError(b.t, x, z, dir, b) ? ghostBad : ghostOk;
      return;
    }
    if (onBuilt(t)) {
      const b = this.hovered();
      this.ghost.visible = !!b;
      if (!b) return;
      this.poseGhost(b.t, b.x, b.z, b.dir, b.rot);
      if (t === 'paint' && canPaint(b.t)) { // 直接預覽換色後的樣子；開著的門跟著目前角度
        this.ghost.geometry = buildGeo(b.t, b.tier, b.lv, this.buildColor ?? undefined); this.ghost.material = CRAFT;
        if (BUILDS[b.t].kind === 'edge') this.ghost.rotation.y = this.doorAngle(b);
        return;
      }
      this.ghost.material = t === 'upgrade' || (t === 'move' && BUILDS[b.t].kind !== 'floor') ? ghostOk : ghostBad;
      return;
    }
    const { x, z, dir } = this.buildSpot(t);
    this.poseGhost(t, x, z, dir, this.buildRot);
    this.ghost.material = this.placeError(t, x, z, dir) ? ghostBad : ghostOk;
  }
  private poseGhost(t: BuildType, x: number, z: number, dir: 0 | 1, rot = 0) {
    const edge = BUILDS[t].kind === 'edge';
    this.ghost.geometry = buildGeo(t);
    this.ghost.position.set(x * 2 + (edge ? 0 : 1), 0.03, z * 2 + (edge ? 0 : 1));
    this.ghost.rotation.y = edge ? (dir ? -Math.PI / 2 : 0) : BUILDS[t].kind === 'furniture' ? -rot * Math.PI / 2 : 0;
    this.ghost.scale.setScalar(1.02);
  }
  /** 只列出不夠的材料：持有／需要 */
  private lacking(c: Partial<Record<string, number>>) {
    return `材料不足：${Object.entries(c).filter(([id, n]) => stock(this.s, id) < n!).map(([id, n]) => `${item(id).name} ${stock(this.s, id)}/${n}`).join('、')}`;
  }
  /** 配色工具的範圍 */
  reach: Reach = 'one';
  /** 站在牆或家具裡時移到旁邊的空地 */
  unstick() { const q = resolve(this.cs, this.p.x, this.p.z, 0.4); this.p.x = q.x; this.p.z = q.z; }
  /** 一次修好所有受損建築 */
  repairAll() {
    const { fixed, left } = R.repairAll(this.s);
    if (!fixed.length) { sfx.error(); this.ui.toast(left ? '材料不足，木造需要原木、石造需要石塊、鐵造需要鐵錠' : '沒有受損的建築', left ? 'bad' : 'info'); return; }
    for (const b of fixed) this.drawBuild(b);
    sfx.build(); this.ui.toast(`修好 ${fixed.length} 處${left ? `，材料不足，還有 ${left} 處沒修` : ''}`, left ? 'info' : 'good');
    this.ui.dirty(); this.ui.save();
  }
  buildClick() {
    const t = this.buildTool;
    if (!t) return;
    const fail = (m: string) => { sfx.error(); this.ui.toast(m, 'bad'); };
    if (this.moving) {
      const b = this.moving, { x, z, dir } = this.buildSpot(b.t), err = this.placeError(b.t, x, z, dir, b) ?? R.moveBuild(this.s, b, x, z, dir, this.buildRot);
      if (err) return fail(err);
      this.moving = null; this.drawBuild(b); sfx.build(); this.rebuild(); this.ui.dirty(); this.ui.save();
      return;
    }
    if (onBuilt(t)) {
      const b = this.hovered();
      if (!b) return;
      if (t === 'move') {
        if (BUILDS[b.t].kind === 'floor') return fail('地板不能移動，請拆除後重鋪');
        this.moving = b; this.buildRot = b.rot ?? 0; sfx.pick(); this.ui.dirty();
        return;
      }
      if (t === 'paint') {
        const list = reachOf(this.s.builds, b, this.reach);
        let n = 0, err: string | null = null;
        for (const x of list) { const e = paint(x, this.buildColor); if (e) err ??= e; else { this.drawBuild(x); n++; } }
        if (!n) return fail(err ?? '沒有可以上色的東西');
        if (this.reach !== 'one') this.ui.toast(`${BUILDS[b.t].name}換色 ×${n}`, 'good');
        sfx.build(); this.ui.save();
        return;
      }
      if (t === 'demolish') {
        const err = R.demolish(this.s, b);
        if (err) return fail(err);
        this.drop(`d${b.id}`); sfx.break();
      } else {
        if (b.hp < R.buildHp(b)) {
          const [id, n] = Object.entries(R.fixCost(b))[0];
          if (!pay(this.s, R.fixCost(b))) return fail(`修補需要 ${n} 個${item(id).name}`);
          b.hp = R.buildHp(b); this.ui.toast('已修補', 'good');
        } else {
          const store = R.nextStorage(b), cost = store?.cost ?? R.nextTier(b)?.cost, err = store ? R.upgradeStorage(this.s, b) : R.upgradeBuild(this.s, b);
          if (err) return fail(err === '材料不足' ? this.lacking(cost!) : err);
          this.ui.toast(store ? `${BUILDS[b.t].name}升級完成` : `已升級為${R.TIER_NAME[b.tier]}${b.t === 'door' ? '門' : b.t === 'wall' ? '牆' : '造'}`, 'good');
        }
        this.drawBuild(b); sfx.build();
      }
    } else {
      const { x, z, dir } = this.buildSpot(t), err = this.placeError(t, x, z, dir);
      if (err) return fail(err);
      const b = R.placeBuild(this.s, t, x, z, dir, this.buildRot);
      if (typeof b === 'string') return fail(b === '材料不足' ? this.lacking(R.buildCost(this.s, t)) : b);
      if (this.buildColor !== null && canPaint(t)) paint(b, this.buildColor);
      this.drawBuild(b); sfx.build(); this.xp(4); this.ui.dirty();
    }
    this.rebuild(); this.goals(); this.ui.save();
  }
  jobChanged(b: Building) { this.drawBuild(b); this.goals(); this.ui.save(); }

  // ---------- 主迴圈 ----------
  update(dt: number) {
    if (this.paused) return; // 暫停時保留最後一格畫面，不耗效能
    if (this.s.boat?.trip) { this.keys.clear(); this.toss.cancel(); this.ui.openVoyage(); return; }
    if (this.heirDue) { this.lateHeir(); if (this.paused) return; }
    if (this.s.maze.run?.offer) { this.keys.clear(); this.ui.openBoon(); return; }
    const p = this.p, min = dt * R.MINUTES_PER_SEC;
    if (this.s.week !== undefined) this.trial.sec += dt;
    if (this.rush) this.rushTick(dt);
    if (this.raidBoss) {
      const e = this.raidBoss; this.raidHit.dmg = Math.max(0, Math.round(this.raidHit.from - e.hp)); e.lost = 0; if (e.mode === 'idle' && this.powers.hidden <= 0) e.mode = 'chase'; this.raidRage(e, raidStage(this.trial.sec));
      if (this.trial.sec >= RAID_SEC) { this.paused = true; this.ui.closePanel(); this.trial.end(); return; }
    }
    this.s.time += min; this.cd -= dt; this.gatherCd -= dt; this.aimT -= dt;
    if (this.p.zone === 'snowcamp' && (this.campT -= dt) <= 0) { this.campT = 1; if (SN.campLv(this.s) >= SN.CAMP_TOP && SN.heated(this.s)) for (const e of [...this.enemies]) if (SN.FROZEN.includes(e.t) && Math.hypot(e.x - SN.HEATER.x, e.z - SN.HEATER.z) < 24) this.damage(e, 8, false); }
    if (this.homing) { const z = this.p.zone; this.tickScroll(dt); if (z !== this.p.zone) return; }
    this.needT += min;
    if (this.meet && (this.meetT -= dt) <= 0 && !this.panel && p.hp > 0 && this.ui.openMeet(this.meet)) { this.meet = null; return; }
    if (this.needT > 1) { R.tickNeeds(this.s, this.needT); EV.tickPet(this.s, this.needT); this.climate(this.needT); this.syncVisitors(); this.syncChest(); if (this.s.week === undefined && !this.s.visit) { this.checkRaid(); this.checkEvent(); this.checkRealm(this.needT); } this.checkCodex(); this.aftermath(); this.needT = 0; if (p.hp <= 0) { this.kill(); return; } }

    const k = this.keys;
    let [mx, mz] = k.move();
    // 手動操作優先：移動、攻擊、互動或建造都會關閉自動採集
    if (this.auto.on) {
      if (mx || mz || k.has('Mouse') || k.has('Space') || k.has('KeyU') || k.has('KeyE') || this.buildTool) this.auto.stop('自動採集已關閉');
      else [mx, mz] = this.auto.step(dt);
    }
    let speed = 0;
    this.updateRoll(dt);
    this.updateRun(dt, !!(mx || mz));
    if (this.powers.dashing || this.rollMove) mx = mz = 0;
    this.moving2 = !!(mx || mz); this.stride = { x: mx, z: mz }; this.keys.yaw = this.view.yaw; // 遊戲中可切換視角
    if (mx || mz) {
      const ride = this.mount.def; if (ride) this.sneak = false;
      speed = this.charms.pace(this.extras.reduce((a, x) => a * (x.pace ?? 1), 1)) * (this.charge > 0 ? HEAVY.walk : 1) * (this.guardT >= 0 ? PARRY.walk : 1) * (this.sneak ? 2.1 * this.perks.sneak : this.running ? 4.6 * F.RUN.speed : 4.6) * (ride ? this.auto.on ? 1.3 : ride.speed : 1) * (1 + (ride ? RIDE.bonus : 1) * this.pace(bonus(this.s, 'swift') + (EV.petWith(this.s, 'griffin') ? EV.RARE_PET.swift : 0) + (this.gale > 0 ? U.gale : 0) + this.perks.speed + setBonus(this.s.equip).speed + gemSum(this.s.equip, 'speed') + enchantSum(this.s.equip, 'fleet') + (this.s.equip[2] ? item(this.s.equip[2].id).speed ?? 0 : 0))) * W.WEATHERS[this.weather].speed * (W.warmOf(this.s) < W.CHILLY ? 0.85 : 1) * (hurtBy(this.s, 'frac') ? FRAC_SPEED : 1);
      const l = Math.hypot(mx, mz);
      const q = resolve(this.cs, p.x + mx / l * speed * dt, p.z + mz / l * speed * dt, 0.36);
      const lim = this.cellar.below || this.exam.on ? 1e4 : this.auto.on ? Math.max(this.auto.limit, Math.abs(p.x), Math.abs(p.z)) : this.def.half - 0.6;
      p.x = Math.max(-lim, Math.min(lim, q.x)); p.z = Math.max(-lim, Math.min(lim, q.z));
      if (this.aimT <= 0 && this.cd < 0.3) this.face = Math.atan2(mx, mz);
    }
    if (this.belts?.update(dt, p, this.enemies, (o, dx) => { const q = resolve(this.cs, o.x + dx, o.z, 0.36); o.x = q.x; o.z = q.z; }) && p.hp > 0) { this.view.shake = 0.6; sfx.break(); this.ui.float('壓床！', p.x, p.z, 'crit'); this.hurt(R.maxHp(this.s) * PRESS.hurt); if (this.paused) return; }
    this.pleaTick(dt); this.shaft.update(dt); if (this.paused) return;
    if ((this.courseT -= dt) <= 0) { this.courseT = 2; const ok = courseReady(this.s); if (ok && !this.courseTold) { sfx.quest(); this.ui.toast('🎓 書院的進修課程完成了，可以回去領取成果', 'good'); this.goals(); } this.courseTold = ok; }
    this.ranch.update(dt); this.den.update(dt); this.blog.update(dt); this.soakTick(dt); const at0 = p.zone; for (const x of this.extras) { x.update?.(dt, speed); if (this.paused || p.zone !== at0) return; }
    const edge = !this.cellar.below && !this.exam.on && this.exit.atEdge;
    if (edge && !this.edgeLock && this.s.horde.wave) { this.edgeLock = true; this.ui.toast('屍潮包圍了避難所，無法離開', 'bad'); }
    else if (edge && !this.edgeLock && this.siege) { this.edgeLock = true; this.ui.toast('防衛戰進行中，不能離開村莊', 'bad'); }
    else if (edge && !this.edgeLock && this.s.mode) { this.edgeLock = true; this.ui.toast('挑戰中不能離開；要結束請按 Esc', 'bad'); }
    else if (edge && !this.edgeLock && !this.def.up) { this.edgeLock = true; this.keys.clear(); this.ui.openMap(true); }
    else if (!edge) this.edgeLock = false;

    this.target = this.buildTool ? null : this.findTarget();
    this.updateFish(dt, !!speed);
    const e = k.has('KeyE');
    if (!e || k.hit('KeyE')) this.eLatch = false;
    if (e && !this.buildTool) this.interact();
    if (this.gatherCd <= 0) this.actor.hold(this.homing ? '' : this.handItem?.id ?? '', enchantColor(this.handItem?.e));
    const off = offhand(this.s.equip);
    this.actor.holdLeft(off?.id ?? ''); this.dress();
    this.view.lantern = this.lit; this.view.aimBeam(p.x, p.z, off?.id === 'flashlight' ? this.actor.root.rotation.y : null);
    if (off?.id === 'torch' && (this.view.dark || R.isNight(this.s.time)) && (this.burnT += min) > 6) {
      this.burnT = 0; this.ui.dirty();
      if (wear(this.s.equip, LEFT)) this.ui.toast('火把燒完了', 'bad');
    }
    this.guardTick(dt); this.lockTick(); this.act(() => { this.heavyTick(dt); this.encoreTick(dt); }); this.bloodTick(dt); this.secretTick();
    if (!this.buildTool && !this.toss.aim && this.charge <= 0) { this.act(() => { if (k.has('Mouse')) this.attack(); else if (k.has('Space')) this.attack(true); }); }
    k.settle();
    this.autoDoors(); this.swingDoors(dt); this.fallTick(dt);

    this.updateCraft(dt);
    if (this.panel && !this.panel.pet && Math.hypot(this.panel.x - p.x, this.panel.z - p.z) > 4) this.ui.closePanel();
    if (p.zone === 'home' && !this.s.visit) {
      this.nightLife(dt);
      for (const b of this.s.builds) if (b.job) { const was = b.job.out + (b.full ?? 0) * 100; R.advanceJob(b, this.s.time); const moved = R.stowJob(this.s, b); if (moved) this.goals(); if (moved || b.job.out + (b.full ?? 0) * 100 !== was) { if (b.t === 'garden') this.drawBuild(b); if (this.panel?.build === b) this.ui.dirty(); } }
    }
    const fire = campOf(this.s); if (fire?.job) { const was = fire.job.out; R.advanceJob(fire, this.s.time); if (fire.job.out !== was) { if (this.panel?.build === fire) this.ui.dirty(); if (!fire.job.left) { sfx.craft(); this.ui.toast('營火上的東西煮好了', 'good'); } } }
    if (p.zone === 'home' && this.s.visit) { if ((this.lampT -= dt) <= 0) { this.lampT = 0.8; this.updateLamps(); } }
    else if (p.zone === 'home') {
      if ((this.robotT -= dt) <= 0) { this.robotT = 0.5; for (const b of runRanch(this.s)) if (this.panel?.build === b) this.ui.dirty(); for (const g of runYard(this.s)) { this.drawBuild(g); if (this.panel?.build === g) this.ui.dirty(); } for (const g of this.s.builds) if (g.t === 'garden' && (g.warm ?? 0) > this.s.time !== this.domes.has(g.id)) this.drawBuild(g); for (const g of runRobots(this.s)) { this.drawBuild(g); this.ui.dirty(); }
        const run = runLines(this.s); for (const x of run.parcels) this.lines.send(x); if (this.panel?.build && run.changed.has(this.panel.build)) this.ui.dirty(); }
      this.lines.update(this.s, dt, p.x, p.z);
      this.drones.update(this.s, dt);
      this.defense.update(this, dt); this.allies.update(this, dt);
    } else if ((this.lampT -= dt) <= 0) { this.lampT = 0.5; this.updateLamps(); }
    this.siege?.update(dt);
    if (this.show?.update(dt)) this.finishShow();
    if (this.duelOver !== null) { const won = this.duelOver; this.duelOver = null; if (this.duel) this.finishDuel(won); }
    this.powers.update(dt);
    this.toss.update(dt);
    if (this.paused) return;
    if (p.zone === 'island') this.sea(dt);
    if (this.nav && (this.navT -= dt) <= 0) { this.navT = 0.3; this.nav.update(p.x, p.z); }
    // 完美閃避的慢動作：敵人、招式與敵方投射物變慢
    const lag = this.slowmo > 0 ? dt * F.KEEN.slow : dt; if (this.slowmo > 0 && (this.slowmo -= dt) <= 0) document.body.classList.remove('slowmo');
    // 人在地下室時，屍潮以樓梯口為目標，但傷不到人
    const hide = this.cellar.below ? { x: p.x, z: p.z } : null, up = this.cellar.hatch;
    if (hide && up) { Object.assign(p, up); this.hidden = true; }
    for (const en of [...this.enemies]) { this.acting = en; this.updateEnemy(en, lag); if (this.paused) break; } this.acting = undefined;
    if (hide) { Object.assign(p, hide); this.hidden = false; }
    if (this.paused) return;
    this.moves.update(lag);
    this.fireworks.update(this.view.world, p.zone === 'home' && R.isNight(this.s.time) && !this.s.horde.wave && (festOf(this.s) === FESTS.newyear || festOf(this.s) === FESTS.lunar), p.x, p.z, dt);
    if (this.paused) return;
    this.rage = Math.max(0, this.rage - dt); this.gale = Math.max(0, this.gale - dt); this.howl = Math.max(0, this.howl - dt);
    const on = this.s.uniq?.on?.id; if (on && this.trialTold !== on && uniqueReady(this.s)) { this.trialTold = on; sfx.quest(); this.ui.toast(`「${UNIQUES[on].name}」的試煉完成，到技能頁（K）領悟`, 'good'); }
    this.updateShots(dt);
    if (this.paused) return;
    this.pet?.update(dt); this.race?.update(dt);
    this.visitor?.actor.update(dt, 0);
    for (const n of this.npcs) { n.actor.update(dt, 0); n.mark.position.y = MARK_Y + Math.sin(performance.now() / 300) * 0.08; }

    const ride = this.mount.update(dt, speed), seat = Math.max(ride, ...this.extras.map((x) => x.stand ?? 0));
    const sl = this.slide, glide = sl.t * sl.t; if (sl.t > 0) sl.t = Math.max(0, sl.t - dt / 0.18);
    this.actor.root.position.set(p.x + sl.x * glide, seat, p.z + sl.z * glide);
    let turn = (this.face - this.actor.root.rotation.y) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
    this.actor.root.rotation.y += turn * Math.min(1, dt * 16);
    this.tread(dt, speed);
    this.actor.tumble(this.rollMove ? 1 - this.rollMove.t / F.ROLL_SEC : 0);
    this.actor.update(dt, speed, { sneak: this.sneak || !!this.rollMove, aim: this.aimT > 0, chase: !!this.homing, guard: this.guardT >= 0 });
    if (ride) this.actor.sit(); else this.actor.stand();
    this.warp.update(dt, this.homing?.t ?? null);
    this.view.torch.position.set(p.x, 2.6, p.z + 0.5);
    this.updateGhost();
    if (this.show) this.view.follow(RING_MID.x, RING_MID.z + 2, dt * 0.4); else this.view.follow(p.x, p.z, dt);
    this.view.setWeather(this.cellar.below ? 'clear' : this.weather, dt);
    this.view.setTime(this.s.time);
    this.view.render();
    if ((this.saveT += dt) > 30) { this.saveT = 0; this.ui.save(); }
  }
  private updateShots(dt: number) {
    for (const b of [...this.shots]) {
      const step = b.mine || this.slowmo <= 0 ? dt : dt * F.KEEN.slow, nx = b.x + b.vx * step, nz = b.z + b.vz * step;
      let end = (b.life -= step) <= 0;
      // 以線段判定，避免高速子彈穿過目標
      const near = (x: number, z: number, r: number) => {
        const dx = nx - b.x, dz = nz - b.z, t = Math.max(0, Math.min(1, ((x - b.x) * dx + (z - b.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(b.x + dx * t - x, b.z + dz * t - z) < r ? t : -1;
      };
      if (blocked(this.cs, b.x, b.z, nx, nz, false)) end = true;
      else if (b.mine) {
        const hit = this.enemies.filter((e) => !b.pierce?.has(e)).map((e) => ({ e, t: near(e.x, e.z, 0.6 * ENEMIES[e.t].scale) })).filter((h) => h.t >= 0).sort((a, c) => a.t - c.t)[0];
        if (hit) { if (b.aid) this.aidHit(hit.e, b.dmg, b.aid, b.who); else { this.src = b.src; const go = () => { this.damage(hit.e, b.dmg, b.sneak, false, b.me, b.part, true); if (b.boom) this.burstShot(hit.e, b.dmg, b.boom); }; if (b.own) this.act(go); else go(); this.src = null; } if (b.pierce) b.pierce.add(hit.e); else end = true; }
      } else if (near(this.p.x, this.p.z, 0.5) >= 0) { this.hurt(b.dmg, undefined, b.wound, b.by); end = true; if (this.paused) return; }
      else { const u = this.p.zone === 'home' ? this.defense.units.find((c) => c.rest <= 0 && near(c.x, c.z, 0.5) >= 0) : null; if (u) { u.hurt(b.dmg); end = true; } }
      b.x = nx; b.z = nz; b.mesh.position.set(nx, 1.1, nz);
      if (end) { b.mesh.removeFromParent(); this.shots.splice(this.shots.indexOf(b), 1); }
    }
  }
}
export const costText = (c: Partial<Record<string, number>>) => Object.entries(c).map(([id, n]) => `${item(id).name}×${n}`).join('、');
