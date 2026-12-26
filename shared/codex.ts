import { owns } from './merit.ts';
import { SAGA_STEPS } from './saga.ts';
import { trailSum } from './trail.ts';
import { CHARM_IDS, charmsGot } from './charms.ts';
import { given, TOME_IDS } from './tomes.ts';
import { campLv } from './snow.ts';
import { FIGHTERS } from './fighters.ts';
import { POND_FISH, pondKinds, REALM_FISH, realmKinds, seaKinds } from './fishing.ts';
import { PLOT_IDS, secretOf } from './plot.ts';
import type { PlotId } from './plot.ts';
import { PLOT_WORLD } from './world.ts';
import { FEST_BOSSES } from './festival.ts';
import { LEGEND_ITEMS } from './legend.ts';
import { giveItem } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { isItem, ITEMS } from './items.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { GRADES } from './talent.ts';
import { modeBest } from './modes.ts';
import { clears } from './realm.ts';
import { setCount, SETS } from './sets.ts';
import { BOND_IDS, FAMILY, heartsOf } from './bond.ts';
import { RECIPES } from './recipes.ts';
import { ENEMIES, MAP_IDS, isAnimal, isBoss, isHuman } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 事件次數；沒有其他存檔欄位可推算的成就用 */
export const TALLY = ['backstab', 'silence', 'raid', 'jackpot', 'rare', 'fullset', 'power', 'event', 'trip', 'dig', 'lure', 'evade', 'limb', 'den', 'rogue', 'egg', 'escort', 'flame', 'express', 'cart', 'guild', 'elite', 'road'] as const;
export type Tally = (typeof TALLY)[number];
/** kills：各種敵人擊倒數；items：見過的物品；got：已領獎的成就 */
export interface Codex { kills: Partial<Record<EnemyType, number>>; items: string[]; tally: Partial<Record<Tally, number>>; got: string[]; title?: string; /** 已領到第幾級的成就等級獎勵 */ lv?: number; /** 各首領從滿血打到倒下的最快秒數 */ best?: Partial<Record<EnemyType, number>>; /** 套用 30 級以上首領規則之後的最快秒數 */ best2?: Partial<Record<EnemyType, number>> }

const holdings = (s: SaveData): Slot[] => [...s.inv, ...s.equip, ...s.builds.flatMap((b) => b.box ?? []), ...s.bags.flatMap((b) => b.items), ...(s.pet?.pack ?? []), ...(s.kennel ?? []).flatMap((p) => p.pack)];
/** 舊存檔依現有物品與製作紀錄補上圖鑑 */
export const newCodex = (s?: SaveData): Codex => ({ kills: {}, tally: {}, got: [], items: s ? [...new Set([...holdings(s).flatMap((x) => (x ? [x.id] : [])), ...Object.keys(s.stats.crafted).filter(isItem)])] : [] });
export const count1 = (s: SaveData, k: Tally, n = 1) => { s.codex.tally[k] = (s.codex.tally[k] ?? 0) + n; };
/** 記錄身上的新物品、稀有武器與整套裝備 */
export function discover(s: SaveData) {
  const c = s.codex;
  for (const x of [...s.inv, ...s.equip]) {
    if (!x) continue;
    if (!c.items.includes(x.id)) c.items.push(x.id);
    if (x.a && !c.tally.rare) c.tally.rare = 1;
  }
  if (!c.tally.fullset && Object.values(SETS).some((d) => setCount(s.equip, d) >= 4)) c.tally.fullset = 1;
}

// ---------- 敵人研究 ----------
export const STUDY_BONUS = 0.1;
/** 擊倒幾隻完成研究 */
export const STUDY: Record<EnemyType, number> = { bloodlord: 2, frostbit: 40, icefang: 25, snowbeast: 2, overlord: 2, miner: 35, foreman: 2, wendigo: 1, walker: 60, runner: 40, bloater: 20, brute: 3, nurse: 25, crawler: 40, boss: 2, screamer: 10, stalker: 10, breaker: 8, soldier: 30, titan: 2, rat: 50, butcher: 2, mannequin: 20, clown: 2, inmate: 35, warden: 2, raider: 15, gunner: 12, raidlord: 3, zero: 1, siren: 1, raven: 1, eden: 1, mora: 1, krampus: 3, chrono: 3, nian: 3, drowned: 3, moonhare: 3, jack: 3, deer: 15, boar: 10, rabbit: 20, sika: 15, wolf: 25, leopard: 8, hippo: 5,
  jiangshi: 20, swordling: 20, talisman: 20, fallen: 2, terracotta: 20, archer: 20, cavalry: 10, wargod: 2, skeleton: 25, ghoul: 20, wraith: 20, lich: 2, frostling: 20, cinder: 20, golem: 10, pyro: 2, cryo: 2, finner: 30, crab: 10, jelly: 15, kraken: 2, pirate: 25, captain: 2, jester: 30, mirror: 15, ringmaster: 2, mutant: 30, chimera: 2, listener: 30, conductor: 2, roc: 1, wyrm: 1 };
export const TIPS: Record<EnemyType, string> = {
  bloodlord: '血月之夜在野外才會出現。血月斬走直線，血雨落在腳下；生命過半後會化為血霧繞到你身後，聽到聲音就翻滾。',
  frostbit: '被抓到會失溫。穿暖一點，或把牠引到燒著的暖爐附近再打。', icefang: '先繞圈再撲上來。背靠牆，等牠撲空立刻反擊。', snowbeast: '冰錐會落在腳下，看到圓圈就離開；撞過來時往旁邊翻滾。生命過半後會吐寒氣，別站在正面。',
  overlord: '裂空斬與審判之刃都朝正面，保持側移；生命低於一半後會瞬移到你身後，並連放三圈脈衝，用翻滾穿過去。',
  miner: '十字鎬揮得比一般喪屍遠，等他揮空再上前。', foreman: '鑽地突進會直線衝過來，往旁邊翻滾；腳下出現紅圈是落石。打斷手臂後就不能再用鑽頭橫掃。',
  walker: '動作慢，背後潛行可以一擊解決。', runner: '速度比你快，別想逃，先引到門口再打。', bloater: '遠遠吐酸液，貼近打或躲到牆後。', brute: '攻擊前會舉手，看準時機後退。',
  nurse: '成群出沒，走廊裡一次引一隻。', crawler: '血少但很快，連射武器最有效。', boss: '生命剩三分之二與三分之一時會召喚爬行者。',
  screamer: '停下來吸氣時打中牠就能中斷尖叫，否則會引來同伴。', stalker: '離你遠時幾乎看不見，留意地上的影子；第一擊特別痛。', breaker: '低頭蓄力後會直線衝撞，往旁邊閃，撞牆會暈眩。對牆與大門的破壞力很強。',
  soldier: '戴著鋼盔，比一般喪屍耐打，常掉彈藥。', titan: '會低頭衝撞，引牠撞上柱子就能趁暈眩時輸出。',
  rat: '成群撲上來，退到門口或用霰彈槍一次清掉。', butcher: '會提刀直衝，引他撞上柱子；血量下降時會召來鼠群。', mannequin: '站著不動時與真的假人一模一樣，也不會出現在小地圖上。走近前先用遠程或背刺試探。', clown: '地上出現紅圈就快離開，炸彈馬上會落下；血少時丟得更多。',
  inmate: '附近有同伴一起追擊時會愈跑愈快，分批引開再打。', warden: '會衝撞，也會吹哨召來囚犯，帶足彈藥並善用柱子。',
  finner: '成群從岸邊撲上來，退到舷梯或倉庫門口，一次面對一隻。', crab: '甲殼擋下正面一半的傷害，繞到背後或趁牠暈眩時打。', jelly: '在遠處噴毒液，躲到貨櫃後面再靠近，血很少。', kraken: '潛入船底後會從你腳下浮出，看到圓圈就離開；打斷手臂就不能橫掃。半血後連放兩道巨浪，各翻一次。',
  pirate: '成群守在沉船邊，用誘餌鬧鐘引開再逐一背刺最省力。', captain: '拔刀衝刺走直線，火砲齊射落在你周圍，看到圓圈就離開；半血後會喚起兩圈巨浪，各翻一次。',
  jester: '跳得快又愛成群，在鬼屋的轉角一次引一隻。', mirror: '長得和你一樣。受重傷時會打破鏡子，從你背後再出現，馬上轉身。', ringmaster: '笑臉丟東西，怒臉衝過來但比較怕痛，哭臉會換位置而且很耐打。看準怒臉時全力輸出。',
  listener: '眼睛早就瞎了，只靠聲音找人。潛行從旁邊繞過去；開槍會讓整條隧道的同類一起趕來。', conductor: '「列車衝撞」走直線，往旁邊閃；提燈橫掃前先繞到側面。把他引到軌道上，讓末班車替你出力。',
  roc: '守著草原西北角的巢。睡著時潛行可以靠近；抱走蛋之後不要回頭打，直接跑到地圖邊緣。', wyrm: '守著採石場東北角的巢。噴火打前方扇形，貼著岩石繞路能拖慢牠；離開地圖就安全了。',
  mutant: '生命低於一半就會變異：回血、變大也變快。用高傷害武器一口氣打倒最安全。', chimera: '酸液噴吐打前方扇形，繞到側面；半血後放出兩圈脈衝，各翻一次。穿防護衣就不會中毒。',
  raider: '動作快又會成群包夾，退到轉角逐一解決。', gunner: '會在遠處開槍，躲到樹或牆後面再繞近；身上常有彈藥。', raidlord: '耐打的老大，先清掉周圍的手下。',
  eden: '科技世界的主線首領。雷射走直線，看到標示就橫移；半血後連放兩圈電磁脈衝，各翻一次。', mora: '魔法世界的主線首領。影步會落在你腳下，看到圓圈馬上離開；打斷手臂就不能再放星屑。',
  wendigo: '聖誕工廠最深處的首領。撲擊前會壓低身體，貼著牆引誘牠再閃開；半血後會放出寒風，分兩圈翻滾通過。',
  krampus: '聖誕節限定，在松樹林出沒。雪橇衝撞走直線，往旁邊閃；打斷腿就衝不了。', chrono: '新年限定。倒數時會連放三圈光環，數著節奏逐一翻過去。', nian: '農曆新年限定。衝撞前會低頭，繞到側面打腿；半血後會震天吼。',
  drowned: '端午節限定。潛水後會從你腳下浮出，看到地上的圓圈就離開。', moonhare: '中秋節限定。跳躍前會標出落點；動作很快，用遠程武器較輕鬆。', jack: '萬聖節限定。南瓜炸彈一次落下好幾顆，往空隙走；打斷手臂就不會放蝙蝠。',
  zero: '地上出現紅色範圍就翻滾離開；打斷手臂後不會再砸地。半血後的光環要迎著翻過去。', siren: '尖嘯只打前方，繞到側面；回聲會連放兩圈，看準時機各翻一次。', raven: '掠襲前會標出直線，往旁邊閃；打斷腿就不能再衝，打斷手臂就不能擲飛羽。',
  jiangshi: '只會直線跳過來，繞著牠打就好。', swordling: '動作快、血少，看準他出手的瞬間翻滾再反擊。', talisman: '在遠處丟符，優先處理，或躲到岩塊後面逼他靠近。', fallen: '縮地會落在你腳下，看到圓圈就離開；打斷手臂就不能再放飛劍。', terracotta: '耐打但慢，弓手不在時再處理。', archer: '箭可以被岩塊擋住，繞近後很脆弱。', cavalry: '低頭後直線衝撞，引牠撞上岩塊就會暈眩。', wargod: '衝陣走直線，橫掃打前方；半血後戰鼓連響兩次，各翻一次。', skeleton: '單隻不強，退到轉角讓牠們排成一列。', ghoul: '跑得比你快，用霰彈槍或範圍技能一次清掉。', wraith: '會在遠處丟出怨火，躲到墓碑後面再靠近。', lich: '生命剩三分之二與三分之一時會召喚骷髏，先清小怪再打他。', frostling: '出手不快，邊退邊打就能無傷。', cinder: '成群撲上來，先往狹窄處退。', golem: '衝撞力道很大，但轉身慢，繞到背後打。', pyro: '火焰吐息打前方扇形，貼到側面最安全。兩條龍都打倒才算贏。', cryo: '寒冰吐息走直線，橫移就能躲開；半血後會放霜環。先集中打倒其中一條。',
  deer: '聽到聲音就跑，潛行靠近或用弓。', boar: '受傷會反擊，先瞄準再出手。',
  rabbit: '跑得最快，一箭就倒。潛行靠近，或等牠停下來再射。', sika: '耳朵很靈，潛行從背後接近；生皮比一般的鹿多。', wolf: '成群行動，驚動一隻就會全部撲上來。退到岩石旁邊，別讓牠們包圍。',
  leopard: '偷襲的第一擊特別痛。壓低身體後會直線撲過來，往旁邊翻滾再反擊。', hippo: '守在水塘邊，靠太近就會衝撞。皮厚血多，引牠撞上樹或岩石就會暈眩。',
};
export const killsOf = (s: SaveData, t: EnemyType) => s.codex.kills[t] ?? 0;
export const studied = (s: SaveData, t: EnemyType) => killsOf(s, t) >= STUDY[t];
/** 記錄擊倒；剛好完成研究時回傳 true */
export function codexKill(s: SaveData, t: EnemyType): boolean {
  s.codex.kills[t] = killsOf(s, t) + 1;
  return s.codex.kills[t] === STUDY[t];
}

// ---------- 成就 ----------
export const ACH_GROUPS = ['戰鬥', '首領', '探索', '基地', '成長', '收藏', '村莊', '挑戰'] as const;
export type AchGroup = (typeof ACH_GROUPS)[number];
/** 難度：決定點數、金幣與基本獎品 */
export type AchTier = 'b' | 's' | 'g' | 'p';
export const ACH_TIER: Record<AchTier, { name: string; icon: string; pts: number; token: number; item?: [ItemId, number] }> = {
  b: { name: '銅', icon: '🥉', pts: 5, token: 25 }, s: { name: '銀', icon: '🥈', pts: 10, token: 60, item: ['skill_book', 1] },
  g: { name: '金', icon: '🥇', pts: 25, token: 150, item: ['skill_book', 2] }, p: { name: '白金', icon: '🏆', pts: 50, token: 400, item: ['skill_book', 4] },
};
export interface Ach { id: string; group: AchGroup; tier: AchTier; /** 同一系列由淺到深，畫面只顯示目前這一階 */ line?: string; icon: string; name: string; desc: string; n: number; val: (s: SaveData) => number; token: number; items: [ItemId, number][]; /** 領獎後可配戴的稱號 */ title?: string; /** 隱藏成就：達成前不顯示內容 */ hide?: true }
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const ZOMBIES = (Object.keys(ENEMIES) as EnemyType[]).filter((t) => !isAnimal(t) && !isHuman(t));
const BOSSES = (Object.keys(ENEMIES) as EnemyType[]).filter(isBoss);
const tally = (k: Tally) => (s: SaveData) => s.codex.tally[k] ?? 0;
const slain = (...t: EnemyType[]) => (s: SaveData) => t.filter((k) => killsOf(s, k)).length;
const DISHES = [...new Set(RECIPES.filter((r) => r.at === 'kitchen').map((r) => r.out))];
const pets = (s: SaveData) => [...(s.pet ? [s.pet] : []), ...(s.kennel ?? [])];
const fated = (s: SaveData) => PLOT_IDS.filter((id) => s.ends?.includes(`${id}:${secretOf(id).id}`)).length;
const made = (s: SaveData, id: string) => s.stats.crafted[id] ?? 0;
type More = { line?: string; title?: string; item?: [ItemId, number]; hide?: true };
const A = (id: string, group: AchGroup, tier: AchTier, icon: string, name: string, desc: string, n: number, val: Ach['val'], m: More = {}): Ach => {
  const t = ACH_TIER[tier], items = [...(t.item ? [t.item] : []), ...(m.item ? [m.item] : [])];
  return { id, group, tier, icon, name, desc, n, val, token: t.token, items, ...(m.line ? { line: m.line } : {}), ...(m.title ? { title: m.title } : {}), ...(m.hide ? { hide: true } : {}) };
};
const kills = (s: SaveData) => s.stats.kills;
/** 只打倒一次就完成的首領：難度依地圖危險度 */
const B = (id: string, tier: AchTier, icon: string, name: string, desc: string, t: EnemyType, title: string, prize: [ItemId, number]) => A(id, '首領', tier, icon, name, desc, 1, (s) => killsOf(s, t), { title, item: prize });
/** 舊有成就的代號與門檻不可更動，玩家才不會失去已完成的紀錄 */
export const ACHS: Ach[] = [
  A('kill1', '戰鬥', 'b', '🧟', '初試身手', '擊倒 50 隻喪屍', 50, kills, { line: 'kill', item: ['bandage', 5] }),
  A('kill2', '戰鬥', 's', '⚔️', '清道夫', '擊倒 300 隻喪屍', 300, kills, { line: 'kill', item: ['medkit', 3], title: '清道夫' }),
  A('kill3', '戰鬥', 'g', '💀', '末日行者', '擊倒 1000 隻喪屍', 1000, kills, { line: 'kill', item: ['whetstone', 3], title: '末日行者' }),
  A('kill4', '戰鬥', 'g', '☠️', '屍山血海', '擊倒 3000 隻喪屍', 3000, kills, { line: 'kill', item: ['rift_shard', 2], title: '屍山行者' }),
  A('kill5', '戰鬥', 'p', '🌑', '末日終結者', '擊倒 10000 隻喪屍', 10000, kills, { line: 'kill', item: ['gene3', 1], title: '末日終結者' }),
  A('stab', '戰鬥', 's', '🗡️', '無聲無息', '背刺 20 次', 20, tally('backstab'), { line: 'stab', title: '暗影' }),
  A('stab2', '戰鬥', 'g', '🌘', '影子獵手', '背刺 100 次', 100, tally('backstab'), { line: 'stab', item: ['amethyst2', 1], title: '影子獵手' }),
  A('evade', '戰鬥', 's', '🌀', '毫釐之間', '驚險閃避 30 次', 30, tally('evade'), { line: 'evade', item: ['adrenaline', 2], title: '疾影' }),
  A('evade2', '戰鬥', 'g', '🍃', '風中殘影', '驚險閃避 200 次', 200, tally('evade'), { line: 'evade', item: ['topaz2', 1], title: '風中殘影' }),
  A('limb', '戰鬥', 's', '🦴', '拆解專家', '打斷敵人的手或腿 30 次', 30, tally('limb'), { line: 'limb', item: ['whetstone', 2] }),
  A('limb2', '戰鬥', 'g', '⚙️', '解剖學家', '打斷敵人的手或腿 200 次', 200, tally('limb'), { line: 'limb', item: ['ruby2', 1], title: '解剖學家' }),
  A('silence', '戰鬥', 'b', '🤫', '請安靜', '打斷尖叫者 5 次', 5, tally('silence'), { item: ['ammo_9mm', 40] }),
  A('brute', '戰鬥', 'b', '👊', '以小搏大', '擊倒 3 隻巨屍', 3, (s) => killsOf(s, 'brute'), { item: ['parts', 8] }),
  A('lure', '戰鬥', 'b', '⏰', '調虎離山', '用誘餌鬧鐘引開 30 隻敵人', 30, tally('lure'), { item: ['decoy', 8] }),
  A('power', '戰鬥', 's', '💫', '技巧大師', '使用職業技能 100 次', 100, tally('power'), { line: 'power', title: '技巧大師' }),
  A('power2', '戰鬥', 'g', '🌠', '奧義', '使用職業技能 500 次', 500, tally('power'), { line: 'power', item: ['pill_spirit', 2], title: '宗師' }),
  A('study', '戰鬥', 's', '🔬', '喪屍學者', '完成 6 種喪屍的研究', 6, (s) => ZOMBIES.filter((t) => studied(s, t)).length, { line: 'study', title: '喪屍學者' }),
  A('study2', '戰鬥', 'g', '🧠', '末日博士', '完成 25 種喪屍的研究', 25, (s) => ZOMBIES.filter((t) => studied(s, t)).length, { line: 'study', item: ['gene2', 1], title: '末日博士' }),

  B('boss', 's', '👹', '洞穴征服者', '擊倒洞穴巨怪', 'boss', '洞穴征服者', ['iron_bar', 10]), B('titan', 'g', '☣️', '零號終結者', '擊倒軍事基地 B2 的零號實驗體', 'titan', '零號終結者', ['gene1', 1]),
  B('butcher', 's', '🔪', '末班車', '擊倒地鐵站的隧道屠夫', 'butcher', '夜行列車長', ['whetstone', 2]), B('clown', 's', '🤡', '散場', '擊倒購物中心的小丑', 'clown', '最後的觀眾', ['repair_kit', 2]),
  B('warden', 's', '🔒', '越獄', '擊倒監獄的典獄長', 'warden', '越獄者', ['ammo_rifle', 40]), B('foreman', 'g', '⛏️', '停工通知', '擊倒廢棄礦坑 B3 的鑽頭督工', 'foreman', '新任礦主', ['titan_bar', 4]),
  B('snowbeast', 's', '🏔️', '雪崩之後', '擊倒雪嶺營地冰洞裡的雪嶺巨獸', 'snowbeast', '踏雪者', ['frost_core', 2]), B('kraken', 's', '🐙', '風平浪靜', '擊倒漁港貨輪上的深海巨妖', 'kraken', '獵海人', ['bait', 10]),
  B('captain', 'g', '🏴‍☠️', '新任船長', '擊倒外海孤島的幽靈船長', 'captain', '新任船長', ['treasure_map', 1]), B('ringmaster', 'g', '🎪', '謝幕', '擊倒遊樂園的面具團長', 'ringmaster', '新任團長', ['amethyst2', 1]),
  B('bloodlord', 'g', '🩸', '月落', '在血月之夜擊倒緋紅領主', 'bloodlord', '獵月人', ['blood_crystal', 3]),
  B('chimera', 'g', '🧪', '感染的源頭', '擊倒研究所核心的奇美拉', 'chimera', '終結源頭的人', ['gene1', 1]),
  A('hunter1', '首領', 's', '🎯', '首領獵人', '擊倒 5 種不同的首領', 5, slain(...BOSSES), { line: 'hunter', item: ['pill_power', 1] }),
  A('hunter2', '首領', 'g', '🏹', '巨獸剋星', '擊倒 12 種不同的首領', 12, slain(...BOSSES), { line: 'hunter', item: ['gene2', 1], title: '巨獸剋星' }),
  A('hunter3', '首領', 'p', '👑', '百獸之王', '擊倒 20 種不同的首領', 20, slain(...BOSSES), { line: 'hunter', item: ['ruby3', 1], title: '百獸之王' }),
  A('fate', '首領', 'g', '🎭', '宿命對決', '擊敗三條主線的首領', 3, slain('zero', 'siren', 'raven'), { item: ['gene2', 1], title: '終結宿命' }),
  A('summon', '首領', 'g', '🕯️', '終焉挑戰者', '在召喚祭壇打倒終焉之主', 1, (s) => s.summon?.n ?? 0, { line: 'summon', item: ['rift_shard', 3], title: '弒神者' }),
  A('summon3', '首領', 'p', '🌋', '終焉的終焉', '打倒「終焉」階段的終焉之主', 3, (s) => s.summon?.best ?? 0, { line: 'summon', item: ['gene3', 1], title: '破曉之人' }),

  A('travel', '探索', 'g', '🗺️', '踏遍四方', '造訪所有地區', MAP_IDS.length, (s) => MAP_IDS.filter((z) => s.stats.visited[z]).length, { item: ['home_scroll', 5], title: '旅人' }),
  A('secret', '探索', 's', '🕵️', '不為人知的角落', '找到 5 處隱藏地點', 5, (s) => s.secrets?.length ?? 0, { item: ['sapphire2', 1], title: '秘境行者' }),
  A('elite1', '戰鬥', 's', '💠', '菁英獵人', '打倒 15 隻菁英怪', 15, tally('elite'), { line: 'elite', item: ['blueprint', 3], title: '菁英獵人' }),
  A('elite2', '戰鬥', 'g', '🔱', '天敵', '打倒 80 隻菁英怪', 80, tally('elite'), { line: 'elite', item: ['ruby2', 1], title: '天敵' }),
  A('road', '探索', 's', '🛤️', '旅途故事', '遇過 20 次荒野巧遇', 20, tally('road'), { item: ['skill_book', 1], title: '說書人' }),
  A('event1', '探索', 'b', '📻', '隨時待命', '完成 3 次隨機事件', 3, tally('event'), { line: 'event', item: ['medkit', 2] }),
  A('event2', '探索', 's', '🚁', '應變專家', '完成 15 次隨機事件', 15, tally('event'), { line: 'event', title: '應變專家' }),
  A('event3', '探索', 'g', '📡', '末日救星', '完成 40 次隨機事件', 40, tally('event'), { line: 'event', item: ['pill_soul', 1], title: '末日救星' }),
  A('maze1', '探索', 's', '🌀', '迷宮探索者', '抵達無盡地下迷宮第 9 層', 9, (s) => s.maze.best, { line: 'maze', title: '迷宮探索者' }),
  A('maze2', '探索', 'g', '🕳️', '深淵行者', '抵達無盡地下迷宮第 30 層', 30, (s) => s.maze.best, { line: 'maze', item: ['rift_shard', 2], title: '深淵行者' }),
  A('maze3', '探索', 'p', '🌌', '無底之人', '抵達無盡地下迷宮第 60 層', 60, (s) => s.maze.best, { line: 'maze', item: ['gene3', 1], title: '無底之人' }),
  A('den', '探索', 's', '🕸️', '甕中之鱉', '清光 3 間怪物屋', 3, tally('den'), { line: 'den', item: ['pill_guard', 1] }),
  A('den2', '探索', 'g', '🔥', '來者不拒', '清光 20 間怪物屋', 20, tally('den'), { line: 'den', item: ['emerald2', 1], title: '破陣者' }),
  A('realm1', '探索', 's', '🌀', '異界旅人', '通關 1 次異世界傳送門', 1, clears, { line: 'realm', item: ['rift_shard', 1] }),
  A('realm3', '探索', 'g', '🪐', '萬界常客', '通關 15 次異世界傳送門', 15, clears, { line: 'realm', item: ['gene2', 1], title: '萬界常客' }),
  A('realm2', '探索', 'p', '👑', '萬界行者', '通關 S 級異世界傳送門', 1, (s) => s.realm?.clear.S ?? 0, { item: ['gene3', 1], title: '萬界行者' }),
  A('dig', '探索', 's', '💰', '藏寶圖的盡頭', '在孤島挖出 3 次寶藏', 3, tally('dig'), { item: ['treasure_map', 1], title: '尋寶人' }),

  A('build', '基地', 's', '🔨', '建築師', '建造 100 個建築或家具', 100, (s) => sum(s.stats.built), { line: 'build', item: ['iron_bar', 15], title: '建築師' }),
  A('build2', '基地', 'g', '🏯', '城主', '建造 500 個建築或家具', 500, (s) => sum(s.stats.built), { line: 'build', item: ['titan_bar', 5], title: '城主' }),
  A('line', '基地', 's', '🏭', '流水線', '建造 10 條輸送帶與 1 台自動組裝機', 11, (s) => Math.min(10, s.stats.built.belt ?? 0) + Math.min(1, s.stats.built.assembler ?? 0), { item: ['parts', 15], title: '廠長' }),
  A('horde1', '基地', 'b', '🌊', '屍潮倖存者', '守住 3 次屍潮', 3, (s) => s.horde.n, { line: 'horde', item: ['shell', 20] }),
  A('horde2', '基地', 's', '🏰', '銅牆鐵壁', '守住 10 次屍潮', 10, (s) => s.horde.n, { line: 'horde', item: ['brick', 30], title: '銅牆鐵壁' }),
  A('horde3', '基地', 'g', '🛡️', '不落之城', '守住 25 次屍潮', 25, (s) => s.horde.n, { line: 'horde', item: ['pill_guard', 2], title: '不落之城' }),
  A('kin5', '基地', 's', '🌕', '跨越裂縫的約定', '五位異界獸人同時住在避難所', 5, (s) => s.crew.filter((w) => w.who >= 100).length, { item: ['skill_book', 3] }),
  A('crew', '基地', 'b', '🏠', '新的家園', '避難所同時住 3 位倖存者', 3, (s) => s.crew.length, { item: ['canned', 5] }),
  A('trip', '基地', 's', '🎒', '調度有方', '派遣倖存者搜刮 10 次', 10, tally('trip'), { line: 'trip', item: ['medkit', 3], title: '調度官' }),
  A('trip2', '基地', 'g', '🧭', '指揮官', '派遣倖存者搜刮 40 次', 40, tally('trip'), { line: 'trip', item: ['blueprint', 5], title: '指揮官' }),
  A('ranch', '基地', 's', '🐮', '牧場主人', '把雞、山羊、綿羊與豬都帶回畜欄', 4, (s) => ['hen', 'goat', 'sheep', 'pig'].filter((k) => s.stats.built[`herd_${k}`]).length, { item: ['wool', 10], title: '牧場主人' }),
  A('cook', '基地', 's', '🍲', '末日大廚', '做過 15 種廚房料理', 15, (s) => DISHES.filter((id) => made(s, id)).length, { item: ['adrenaline', 2], title: '末日大廚' }),
  A('fish', '基地', 'b', '🎣', '釣魚達人', '釣到 30 條魚', 30, (s) => made(s, 'raw_fish'), { item: ['bait', 5], title: '釣魚達人' }),
  A('trail', '探索', 's', '📒', '讀懂這片土地', '找到 20 處探索筆記與隱藏地點', 20, (s) => trailSum(s), { line: 'trail', item: ['treasure_map', 1] }),
  A('trail2', '探索', 'g', '🧭', '踏遍廢土', '找到 50 處探索筆記與隱藏地點', 50, (s) => trailSum(s), { line: 'trail', item: ['gene2', 1], title: '廢土旅人' }),
  A('snowcamp', '基地', 'g', '🔥', '雪中送炭', '把雪嶺營地升到 5 級', 5, (s) => campLv(s), { item: ['frost_core', 3], title: '雪嶺守望者' }),

  A('lv10', '成長', 'b', '⭐', '老練', '達到等級 10', 10, (s) => s.player.level, { line: 'lv', item: ['skill_book', 1] }),
  A('lv20', '成長', 's', '🌟', '傳奇', '達到等級 20', 20, (s) => s.player.level, { line: 'lv', item: ['gene1', 1], title: '傳奇' }),
  A('lv30', '成長', 'g', '💫', '超越極限', '達到等級 30', 30, (s) => s.player.level, { line: 'lv', item: ['gene2', 1], title: '超越極限' }),
  A('winter', '成長', 's', '❄️', '寒冬倖存者', '撐過第一個冬天', 28, (s) => Math.floor(s.time / 1440), { line: 'days', item: ['charcoal', 20], title: '寒冬倖存者' }),
  A('days2', '成長', 'g', '📆', '百日求生', '同一輪存活 100 天', 100, (s) => Math.floor(s.time / 1440), { line: 'days', item: ['pill_soul', 1], title: '百日倖存者' }),
  A('uniq', '成長', 'g', '📖', '融會貫通', '領悟 4 種獨特技能', 4, (s) => s.uniq?.got.length ?? 0, { line: 'uniq', item: ['gene1', 1], title: '求道者' }),
  A('uniq2', '成長', 'p', '☯️', '集大成者', '領悟全部 8 種獨特技能', 8, (s) => s.uniq?.got.length ?? 0, { line: 'uniq', item: ['gene3', 1], title: '集大成者' }),
  A('talent', '成長', 's', '✨', '天選之人', '擁有 S 級以上的天賦', 1, (s) => Number([s.talent.has, s.talent.alt, ...(s.talent.bag ?? [])].some((t) => t && GRADES.indexOf(t.g) >= 3)), { title: '天選之人' }),
  A('realmjob', '成長', 'g', '📿', '轉生', '解鎖一個神秘職業', 1, (s) => s.realm?.jobs.length ?? 0, { item: ['pill_spirit', 2], title: '轉生者' }),
  A('mentor_xian', '成長', 'g', '⛰️', '劍心通明', '接受劍尊・清虛的指點 15 次', 15, (s) => s.mentor?.n?.xian ?? 0, { title: '清虛傳人' }),
  A('mentor_war', '成長', 'g', '🏯', '帳下首將', '接受大將軍・破陣的指點 15 次', 15, (s) => s.mentor?.n?.war ?? 0, { title: '破陣先鋒' }),
  A('mentor_dead', '成長', 'g', '🕯️', '執燈的人', '接受巫妖王・無名的指點 15 次', 15, (s) => s.mentor?.n?.dead ?? 0, { title: '無名的執筆人' }),
  A('mentor_ember', '成長', 'g', '🌋', '雙龍之友', '接受炎龍與霜龍的指點 15 次', 15, (s) => s.mentor?.n?.ember ?? 0, { title: '雙龍盟友' }),
  A('gene', '成長', 's', '🧬', '基因躍進', '喝下 5 瓶基因優化液', 5, (s) => Object.values(s.gene ?? {}).reduce((a, v) => a + sum(v as unknown as Record<string, number>), 0), { item: ['gene1', 1], title: '新人類' }),
  A('pet', '成長', 'b', '🐾', '多了個伴', '馴服 1 隻寵物', 1, (s) => pets(s).length, { line: 'pet', item: ['jerky', 5] }),
  A('pet2', '成長', 'g', '🐻', '動物之友', '收服全部 4 種寵物', 4, (s) => pets(s).length, { line: 'pet', item: ['pet_plate', 1], title: '動物之友' }),
  A('evo', '成長', 'g', '🐺', '破繭', '讓一隻寵物進化', 1, (s) => pets(s).filter((p) => p.evo).length, { item: ['rift_shard', 2], title: '馴獸宗師' }),
  A('ride', '成長', 's', '🐎', '人馬合一', '馴服 2 種坐騎', 2, (s) => s.stable?.have.length ?? 0, { item: ['carrot', 10], title: '馭風者' }),
  A('loop', '成長', 'g', '♾️', '輪迴者', '開始第一次輪迴', 1, (s) => s.loop ?? 0, { line: 'loop', item: ['gene1', 2], title: '輪迴者' }),
  A('loop2', '成長', 'p', '🕰️', '超脫', '開始第 5 次輪迴', 5, (s) => s.loop ?? 0, { line: 'loop', item: ['gene3', 1], title: '超脫者' }),

  A('item1', '收藏', 'b', '📦', '收藏家', '圖鑑登錄 40 種物品', 40, (s) => s.codex.items.length, { line: 'item' }),
  A('item2', '收藏', 's', '🏺', '博物館長', '圖鑑登錄 80 種物品', 80, (s) => s.codex.items.length, { line: 'item', title: '博物館長' }),
  A('item3', '收藏', 'g', '🏛️', '文明保存者', '圖鑑登錄 160 種物品', 160, (s) => s.codex.items.length, { line: 'item', item: ['topaz2', 1], title: '文明保存者' }),
  A('item4', '收藏', 'p', '🌐', '萬物之書', '圖鑑登錄 250 種物品', 250, (s) => s.codex.items.length, { line: 'item', item: ['topaz3', 1], title: '萬物之書' }),
  A('rare', '收藏', 'b', '💠', '稀世珍品', '取得一把有詞綴的武器', 1, tally('rare'), { item: ['repair_kit', 2] }),
  A('set', '收藏', 'b', '🥋', '整裝待發', '穿齊任一套裝 4 件', 1, tally('fullset'), { item: ['repair_kit', 1] }),
  A('legend', '收藏', 'g', '🌟', '神兵在手', '製作一把傳說武器', 1, (s) => LEGEND_ITEMS.reduce((a, id) => a + made(s, id), 0), { item: ['whetstone', 5], title: '傳說工匠' }),
  A('meteor', '收藏', 'g', '☄️', '天外之火', '用熔爐煉出 15 個隕鐵錠', 15, (s) => made(s, 'meteor_bar'), { item: ['blueprint', 5], title: '鍛星者' }),
  A('pond', '收藏', 'b', '🐟', '池塘之主', '在水塘釣到全部 6 種淡水魚', POND_FISH.length, pondKinds, { line: 'fishes', item: ['bait', 15] }),
  A('sea', '收藏', 's', '🌊', '討海人', '在漁港釣到 6 種海魚', 6, seaKinds, { line: 'fishes', title: '討海人' }),
  A('charm1', '收藏', 's', '📿', '護符收藏家', '收集 3 種首領或拍賣會限定的護身符', 3, (s) => charmsGot(s).length, { line: 'charm', item: ['rift_shard', 3] }),
  A('charm2', '收藏', 'p', '🪬', '萬靈護佑', '收齊全部 10 種限定護身符', CHARM_IDS.length, (s) => charmsGot(s).length, { line: 'charm', item: ['rift_shard', 10], title: '萬靈護佑' }),
  A('tome1', '收藏', 's', '📚', '惜字如金', '捐贈 4 本古籍給書院', 4, (s) => given(s).length, { line: 'tome', item: ['skill_book', 2] }),
  A('tome2', '收藏', 'p', '🏯', '萬卷樓', '集滿藏書閣的全部 12 本古籍', TOME_IDS.length, (s) => given(s).length, { line: 'tome', item: ['skill_book', 6], title: '萬卷樓主' }),
  A('realmfish', '收藏', 'g', '🐠', '界外釣客', '釣到異世界魚池的全部 5 種魚', REALM_FISH.length, realmKinds, { line: 'fishes', item: ['rift_shard', 3], title: '界外釣客' }),
  A('echo1', '成長', 'g', '🦋', '改變命運', '在二週目達成任一隱藏結局', 1, fated, { line: 'echo', item: ['gene2', 1], title: '逆命者' }),
  A('echo5', '成長', 'p', '✨', '每一條路的盡頭', '達成五條主線的隱藏結局', 5, fated, { line: 'echo', item: ['gene3', 2], title: '改寫命運的人' }),
  A('worlds', '收藏', 'p', '🌍', '三個世界', '在末日、科技、魔法世界各達成一種結局', 3, (s) => new Set((s.ends ?? []).map((k) => PLOT_WORLD[k.split(':')[0] as PlotId])).size, { item: ['gene3', 1], title: '越界者' }),
  A('fest1', '收藏', 's', '🎉', '應景', '擊敗任一節慶首領', 1, slain(...FEST_BOSSES), { line: 'fest' }),
  A('fest2', '收藏', 'p', '🎊', '四季同歡', '擊敗全部 6 種節慶首領', 6, slain(...FEST_BOSSES), { line: 'fest', item: ['gene3', 1], title: '節慶之王' }),

  A('quest', '村莊', 'b', '📜', '使命必達', '完成 20 件公會委託', 20, (s) => s.quests.total, { line: 'quest', item: ['parts', 8] }),
  A('quest2', '村莊', 's', '🗞️', '金牌冒險者', '完成 60 件公會委託', 60, (s) => s.quests.total, { line: 'quest', item: ['blueprint', 3], title: '金牌冒險者' }),
  A('gt1', '村莊', 'b', '🎖️', '公會之友', '在公會商店兌換稱號「公會之友」', 1, (s) => Number(owns(s, 'title0')), { title: '公會之友' }),
  A('gt2', '村莊', 's', '🏵️', '開路先鋒', '在公會商店兌換稱號「開路先鋒」', 1, (s) => Number(owns(s, 'title1')), { title: '開路先鋒' }),
  A('gt3', '村莊', 'g', '☀️', '公會之光', '在公會商店兌換稱號「公會之光」', 1, (s) => Number(owns(s, 'title2')), { title: '公會之光' }),
  A('saga', '村莊', 'g', '🗝️', '幕後的人', '完成 3 條公會連鎖劇情', 3, (s) => (s.adv?.saga ?? []).filter((q) => q.step >= SAGA_STEPS).length, { item: ['gene2', 1], title: '知情者' }),
  A('stall', '村莊', 's', '🧺', '擺攤高手', '在攤位賣出 300 件物品', 300, (s) => s.stall?.sold ?? 0, { item: ['topaz1', 1], title: '擺攤高手' }),
  A('story', '村莊', 's', '🏘️', '村莊之友', '完成村長的 8 個任務', 8, (s) => s.village.story, { title: '村莊之友' }),
  A('raid', '村莊', 's', '🚨', '馳援', '支援遇襲的村莊 3 次', 3, tally('raid'), { line: 'raid', title: '援軍' }),
  A('raid2', '村莊', 'g', '🐴', '河谷守護神', '支援遇襲的村莊 12 次', 12, tally('raid'), { line: 'raid', item: ['pill_guard', 2], title: '河谷守護神' }),
  A('siege', '村莊', 's', '🛡️', '滴水不漏', '在任一難度的村莊防衛戰拿到 S', 1, (s) => Number(!!s.village.best?.includes(4)), { item: ['adrenaline', 3], title: '守護者' }),
  A('invest', '村莊', 's', '🏦', '大股東', '村莊投資累計 5 次', 5, (s) => sum(s.village.lv ?? {}), { title: '大股東' }),
  A('heart', '村莊', 'g', '💞', '生死之交', '與任一位村民達到五顆心', 1, (s) => BOND_IDS.filter((id) => heartsOf(s, id) >= 5).length, { item: ['sapphire2', 1], title: '知心人' }),
  A('bounty', '村莊', 's', '📌', '賞金新手', '完成 5 張懸賞', 5, (s) => s.bounty?.total ?? 0, { line: 'bounty', item: ['hunter_badge', 5] }),
  A('bounty2', '村莊', 'g', '🤠', '賞金之王', '完成 30 張懸賞', 30, (s) => s.bounty?.total ?? 0, { line: 'bounty', item: ['hunter_badge', 15], title: '賞金之王' }),
  A('bounty3', '村莊', 'g', '💢', '通緝終結者', '打倒 10 隻四星以上的懸賞目標', 10, (s) => s.bounty?.hi ?? 0, { item: ['hunter_badge', 12], title: '通緝終結者' }),
  A('bounty4', '村莊', 'p', '🏹', '傳說獵人', '打倒 1 隻五星懸賞「傳說獵物」', 1, (s) => s.bounty?.top ?? 0, { item: ['gene2', 1], title: '傳說獵人' }),
  A('family', '村莊', 'p', '🏡', '全村的家人', '與每一位村民都達到五顆心', 15, (s) => FAMILY.filter((id) => heartsOf(s, id) >= 5).length, { item: ['gene3', 1], title: '全村的家人' }),
  A('wan', '村莊', 'g', '🏯', '萬寶閣貴客', '在萬寶閣累積消費 2500 金幣，拿到金卡', 2500, (s) => s.village.wan?.spent ?? 0, { title: '萬寶閣貴客' }),
  A('aucvip', '村莊', 'g', '💠', '鑽石會員', '友克鑫拍賣會的累計成交額達到 20000 金幣', 20000, (s) => (s.village.auc?.sold ?? 0) + (s.village.auc?.bought ?? 0), { title: '鑽石會員' }),
  A('alms1', '村莊', 'b', '🕯️', '點燈的人', '神殿的香油錢累計 500 金幣', 500, (s) => s.village.alms ?? 0, { line: 'alms', title: '點燈的人' }),
  A('alms2', '村莊', 's', '⛪', '虔誠信眾', '神殿的香油錢累計 2000 金幣', 2000, (s) => s.village.alms ?? 0, { line: 'alms', title: '虔誠信眾' }),
  A('alms3', '村莊', 'g', '👼', '神殿守護者', '神殿的香油錢累計 6000 金幣', 6000, (s) => s.village.alms ?? 0, { line: 'alms', title: '神殿守護者' }),
  A('cross', '村莊', 's', '🧳', '以物換物', '和行商墨白交易 10 次', 10, (s) => s.cross?.total ?? 0, { item: ['pill_power', 1], title: '跨界商人' }),

  A('pit1', '挑戰', 'b', '🥊', '擂台新人', '在地下競技場擊敗 3 位選手', 3, (s) => s.pit?.best ?? 0, { line: 'pit', item: ['painkiller', 3] }),
  A('pit2', '挑戰', 'g', '👑', '地下拳王', '擊敗衛冕者無名，成為競技場冠軍', FIGHTERS.length, (s) => s.pit?.best ?? 0, { line: 'pit', item: ['pill_power', 2], title: '地下拳王' }),
  A('weekly', '挑戰', 'g', '🏆', '挑戰者', '在每週挑戰抵達第 9 層', 3, (s) => s.weekly?.tier ?? 0, { item: ['rift_shard', 1], title: '挑戰者' }),
  A('td', '挑戰', 's', '🗼', '防線工程師', '在防衛戰的三種難度都留下成績', 3, (s) => Object.values(s.td.best).filter((n) => (n ?? 0) > 0).length, { item: ['ammo_rifle', 40], title: '防線工程師' }),
  A('rogue', '挑戰', 's', '😈', '噩夢初醒', '通關 1 次噩夢試煉', 1, tally('rogue'), { line: 'rogue', item: ['adrenaline', 2] }),
  A('rogue2', '挑戰', 'g', '🌙', '夢魘獵手', '通關 10 次噩夢試煉', 10, tally('rogue'), { line: 'rogue', item: ['gene1', 2], title: '夢魘獵手' }),

  A('egg', '收藏', 's', '🥚', '虎口拔牙', '從巢穴帶回 1 顆蛋', 1, tally('egg'), { line: 'egg', item: ['decoy', 3] }),
  A('egg2', '收藏', 'g', '🪺', '巢穴常客', '從巢穴帶回 8 顆蛋', 8, tally('egg'), { line: 'egg', item: ['topaz2', 1] }),
  A('escort', '村莊', 's', '🧡', '一路平安', '完成 3 次護送', 3, tally('escort'), { line: 'escort', item: ['medkit', 3] }),
  A('escort2', '村莊', 'g', '🚚', '金牌鏢師', '完成 20 次護送', 20, tally('escort'), { line: 'escort', item: ['pill_guard', 1] }),
  A('guild', '村莊', 's', '🏰', '眾志成城', '領取 3 次公會任務獎勵', 3, tally('guild'), { item: ['blueprint', 4] }),
  A('flame', '挑戰', 's', '🔥', '薪火相傳', '在守住火種累計撐過 10 夜', 10, tally('flame'), { line: 'flame', item: ['adrenaline', 2] }),
  A('flame2', '挑戰', 'g', '🌄', '長夜將盡', '在守住火種累計撐過 60 夜', 60, tally('flame'), { line: 'flame', item: ['gene1', 1] }),
  A('express', '挑戰', 's', '🚂', '準點發車', '在末日列車累計抵達 10 站', 10, tally('express'), { line: 'express', item: ['ammo_rifle', 40] }),
  A('cart', '挑戰', 's', '🛤️', '礦坑飆車手', '在礦車追逐累計跑完 15 段', 15, tally('cart'), { line: 'cart', item: ['silver_bar', 8] }),
  A('express2', '挑戰', 'g', '🎩', '終點站見', '在末日列車累計抵達 60 站', 60, tally('express'), { line: 'express', item: ['gene1', 1] }),
  A('flame3', '挑戰', 'p', '🧣', '最後的守火者', '在守住火種單次撐過 30 夜', 30, (s) => modeBest(s, 'flame'), { line: 'flame', title: '守火者' }),
  A('cart2', '挑戰', 'p', '⛑️', '地底疾風', '在礦車追逐單次跑完 18 段', 18, (s) => modeBest(s, 'cart'), { line: 'cart', title: '地底疾風' }),
  A('express3', '挑戰', 'p', '🎫', '開往世界盡頭', '在末日列車贏得遠荒決戰', 10, (s) => modeBest(s, 'express'), { line: 'express', title: '末班車的主人' }),
  A('jackpot', '挑戰', 'b', '🎰', '手氣正旺', '拉霸機開出大獎', 1, tally('jackpot'), { title: '幸運兒' }),
  A('fall', '挑戰', 'b', '🩹', '跌倒專家', '累計倒下 10 次', 10, (s) => s.stats.deaths, { item: ['medkit', 5], title: '打不死的', hide: true }),
  A('alive', '挑戰', 'g', '🍀', '毫髮無傷', '一次都沒有倒下，達到等級 15', 15, (s) => (s.stats.deaths ? 0 : s.player.level), { item: ['gene1', 1], title: '不倒翁', hide: true }),
];

// ---------- 成就等級 ----------
export interface AchRank { need: number; name: string; icon: string; token: number; items: [ItemId, number][] }
/** 累積成就點數可以升級；加成在 title.ts 的 RANK_PERKS，不必配戴就有效 */
export const ACH_RANKS: AchRank[] = [
  { need: 30, name: '見習倖存者', icon: '🔰', token: 50, items: [['medkit', 3]] }, { need: 80, name: '拾荒好手', icon: '🎒', token: 80, items: [['blueprint', 3]] },
  { need: 150, name: '荒野行家', icon: '🏕️', token: 120, items: [['skill_book', 2]] }, { need: 250, name: '老練獵手', icon: '🏹', token: 160, items: [['gene1', 1]] },
  { need: 380, name: '避難所棟樑', icon: '🏛️', token: 220, items: [['rift_shard', 2]] }, { need: 540, name: '末日英雄', icon: '🦸', token: 300, items: [['gene2', 1]] },
  { need: 730, name: '不滅傳說', icon: '🌟', token: 400, items: [['ruby3', 1]] }, { need: 950, name: '廢土之王', icon: '👑', token: 550, items: [['gene3', 1]] },
  { need: 1200, name: '文明火種', icon: '🔥', token: 700, items: [['gene3', 1], ['rift_shard', 5]] }, { need: 1450, name: '永恆黎明', icon: '🌅', token: 1000, items: [['gene3', 2]] },
];
const BY_ID = new Map(ACHS.map((a) => [a.id, a]));
/** 已領獎的成就才計入點數 */
export const achPts = (s: SaveData) => s.codex.got.reduce((a, id) => a + ACH_TIER[BY_ID.get(id)!.tier].pts, 0);
export const ACH_TOTAL = ACHS.reduce((a, x) => a + ACH_TIER[x.tier].pts, 0);
/** 下一個可以領的等級獎勵；點數不夠或已領完時為 null */
export const rankReady = (s: SaveData) => { const r = ACH_RANKS[s.codex.lv ?? 0]; return r && achPts(s) >= r.need ? r : null; };
export const ITEM_TOTAL = Object.keys(ITEMS).length;
export const achDone = (s: SaveData, a: Ach) => a.val(s) >= a.n;
export const achReady = (s: SaveData) => ACHS.filter((a) => !s.codex.got.includes(a.id) && achDone(s, a));
/** 放不下任何一項時完全不給，回傳 false */
function award(s: SaveData, token: number, items: [ItemId, number][]): boolean {
  const keep = structuredClone(s.inv);
  if (giveItem(s, 'token', token) || items.some(([id, n]) => giveItem(s, id, n))) { s.inv.splice(0, s.inv.length, ...keep); return false; }
  return true;
}
export function claimAch(s: SaveData, id: string): Ach | string {
  const a = BY_ID.get(id);
  if (!a || !achReady(s).includes(a)) return '尚未達成';
  if (!award(s, a.token, a.items)) return '背包已滿';
  s.codex.got.push(id);
  return a;
}
export function claimRank(s: SaveData): AchRank | string {
  const r = rankReady(s);
  if (!r) return '點數還不夠';
  if (!award(s, r.token, r.items)) return '背包已滿';
  s.codex.lv = (s.codex.lv ?? 0) + 1;
  return r;
}
/** 可領的總數，包含成就等級 */
export const prizeCount = (s: SaveData) => achReady(s).length + Number(!!rankReady(s));
/** 一次領完；背包放不下的留著 */
export function claimAll(s: SaveData): { got: string[]; full: boolean } {
  const got: string[] = []; let full = false;
  for (const a of achReady(s)) { if (typeof claimAch(s, a.id) === 'string') full = true; else got.push(a.name); }
  for (let r = rankReady(s); r; r = rankReady(s)) { if (typeof claimRank(s) === 'string') { full = true; break; } got.push(`成就等級「${r.name}」`); }
  return { got, full };
}
/** 配戴或取下稱號；必須已領獎 */
export function wearTitle(s: SaveData, id: string): string | null {
  if (!ACHS.some((a) => a.id === id && a.title) || !s.codex.got.includes(id)) return '尚未取得這個稱號';
  if (s.codex.title === id) delete s.codex.title; else s.codex.title = id;
  return null;
}
export const titleOf = (s: SaveData) => ACHS.find((a) => a.id === s.codex.title)?.title;
export function validCodex(x: unknown): boolean {
  const c = x as Codex, map = (o: unknown, keys: readonly string[]) => typeof o === 'object' && o !== null && !Array.isArray(o) && Object.entries(o).every(([k, n]) => keys.includes(k) && Number.isInteger(n) && (n as number) >= 0);
  const list = (a: unknown, ok: (s: string) => boolean) => Array.isArray(a) && new Set(a).size === a.length && a.every((v) => typeof v === 'string' && ok(v));
  const ach = (v: string) => ACHS.some((a) => a.id === v);
  return typeof c === 'object' && c !== null && map(c.kills, Object.keys(ENEMIES)) && map(c.tally, TALLY) && (c.best === undefined || map(c.best, Object.keys(ENEMIES))) && (c.best2 === undefined || map(c.best2, Object.keys(ENEMIES))) && list(c.items, isItem) && list(c.got, ach) && (c.title === undefined || c.got.includes(c.title)) && (c.lv === undefined || (Number.isInteger(c.lv) && c.lv >= 1 && c.lv <= ACH_RANKS.length));
}
