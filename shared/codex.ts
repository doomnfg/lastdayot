import { campLv } from './snow.ts';
import { FIGHTERS } from './fighters.ts';
import { POND_FISH, pondKinds, REALM_FISH, realmKinds, seaKinds } from './fishing.ts';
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
import { clears } from './realm.ts';
import { setCount, SETS } from './sets.ts';
import { ENEMIES, MAP_IDS, isAnimal, isHuman } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 事件次數；沒有其他存檔欄位可推算的成就用 */
export const TALLY = ['backstab', 'silence', 'raid', 'jackpot', 'rare', 'fullset', 'power', 'event', 'trip', 'dig', 'lure'] as const;
export type Tally = (typeof TALLY)[number];
/** kills：各種敵人擊倒數；items：見過的物品；got：已領獎的成就 */
export interface Codex { kills: Partial<Record<EnemyType, number>>; items: string[]; tally: Partial<Record<Tally, number>>; got: string[]; title?: string }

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
export const STUDY: Record<EnemyType, number> = { frostbit: 40, icefang: 25, snowbeast: 2, overlord: 2, miner: 35, foreman: 2, wendigo: 1, walker: 60, runner: 40, bloater: 20, brute: 3, nurse: 25, crawler: 40, boss: 2, screamer: 10, stalker: 10, breaker: 8, soldier: 30, titan: 2, rat: 50, butcher: 2, mannequin: 20, clown: 2, inmate: 35, warden: 2, raider: 15, gunner: 12, raidlord: 3, zero: 1, siren: 1, raven: 1, eden: 1, mora: 1, krampus: 3, chrono: 3, nian: 3, drowned: 3, moonhare: 3, jack: 3, deer: 15, boar: 10, rabbit: 20, sika: 15, wolf: 25, leopard: 8, hippo: 5,
  jiangshi: 20, swordling: 20, talisman: 20, fallen: 2, terracotta: 20, archer: 20, cavalry: 10, wargod: 2, skeleton: 25, ghoul: 20, wraith: 20, lich: 2, frostling: 20, cinder: 20, golem: 10, pyro: 2, cryo: 2, finner: 30, crab: 10, jelly: 15, kraken: 2, pirate: 25, captain: 2, jester: 30, mirror: 15, ringmaster: 2, mutant: 30, chimera: 2 };
export const TIPS: Record<EnemyType, string> = {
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
export interface Ach { id: string; group: '戰鬥' | '生存' | '收藏' | '村莊'; icon: string; name: string; desc: string; n: number; val: (s: SaveData) => number; token: number; item?: [ItemId, number]; /** 領獎後可配戴的稱號 */ title?: string }
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const ZOMBIES = (Object.keys(ENEMIES) as EnemyType[]).filter((t) => !isAnimal(t) && !isHuman(t));
export const ACHS: Ach[] = [
  { id: 'kill1', group: '戰鬥', icon: '🧟', name: '初試身手', desc: '擊倒 50 隻喪屍', n: 50, val: (s) => s.stats.kills, token: 10 },
  { id: 'kill2', group: '戰鬥', icon: '⚔️', name: '清道夫', desc: '擊倒 300 隻喪屍', n: 300, val: (s) => s.stats.kills, token: 25, item: ['medkit', 2], title: '清道夫' },
  { id: 'kill3', group: '戰鬥', icon: '💀', name: '末日行者', desc: '擊倒 1000 隻喪屍', n: 1000, val: (s) => s.stats.kills, token: 60, item: ['skill_book', 2], title: '末日行者' },
  { id: 'stab', group: '戰鬥', icon: '🗡️', name: '無聲無息', desc: '背刺 20 次', n: 20, val: (s) => s.codex.tally.backstab ?? 0, token: 15, title: '暗影' },
  { id: 'silence', group: '戰鬥', icon: '🤫', name: '請安靜', desc: '打斷尖叫者 5 次', n: 5, val: (s) => s.codex.tally.silence ?? 0, token: 15, item: ['ammo_9mm', 30] },
  { id: 'brute', group: '戰鬥', icon: '👊', name: '以小搏大', desc: '擊倒 3 隻巨屍', n: 3, val: (s) => killsOf(s, 'brute'), token: 20, item: ['parts', 5] },
  { id: 'boss', group: '戰鬥', icon: '👹', name: '洞穴征服者', desc: '擊倒洞穴巨怪', n: 1, val: (s) => killsOf(s, 'boss'), token: 30, item: ['skill_book', 1], title: '洞穴征服者' },
  { id: 'titan', group: '戰鬥', icon: '☣️', name: '零號終結者', desc: '擊倒軍事基地 B2 的零號實驗體', n: 1, val: (s) => killsOf(s, 'titan'), token: 40, item: ['skill_book', 1], title: '零號終結者' },
  { id: 'butcher', group: '戰鬥', icon: '🔪', name: '末班車', desc: '擊倒地鐵站的隧道屠夫', n: 1, val: (s) => killsOf(s, 'butcher'), token: 30, item: ['skill_book', 1], title: '夜行列車長' },
  { id: 'clown', group: '戰鬥', icon: '🤡', name: '散場', desc: '擊倒購物中心的小丑', n: 1, val: (s) => killsOf(s, 'clown'), token: 30, item: ['skill_book', 1], title: '最後的觀眾' },
  { id: 'summon', group: '戰鬥', icon: '🕯️', name: '終焉挑戰者', desc: '在召喚祭壇打倒終焉之主', n: 1, val: (s) => s.summon?.n ?? 0, token: 50, item: ['skill_book', 1], title: '弒神者' },
  { id: 'summon3', group: '戰鬥', icon: '🌋', name: '終焉的終焉', desc: '打倒「終焉」階段的終焉之主', n: 3, val: (s) => s.summon?.best ?? 0, token: 120, item: ['skill_book', 3], title: '破曉之人' },
  { id: 'ranch', group: '生存', icon: '🐮', name: '牧場主人', desc: '把雞、山羊、綿羊與豬都帶回畜欄', n: 4, val: (s) => ['hen', 'goat', 'sheep', 'pig'].filter((k) => s.stats.built[`herd_${k}`]).length, token: 40, title: '牧場主人' },
  { id: 'snowbeast', group: '戰鬥', icon: '🏔️', name: '雪崩之後', desc: '擊倒雪嶺營地冰洞裡的雪嶺巨獸', n: 1, val: (s) => killsOf(s, 'snowbeast'), token: 35, item: ['skill_book', 1], title: '踏雪者' },
  { id: 'snowcamp', group: '生存', icon: '🔥', name: '雪中送炭', desc: '把雪嶺營地升到 5 級', n: 5, val: (s) => campLv(s), token: 60, item: ['skill_book', 2], title: '雪嶺守望者' },
  { id: 'foreman', group: '戰鬥', icon: '⛏️', name: '停工通知', desc: '擊倒廢棄礦坑 B3 的鑽頭督工', n: 1, val: (s) => killsOf(s, 'foreman'), token: 40, item: ['skill_book', 1], title: '新任礦主' },
  { id: 'meteor', group: '生存', icon: '☄️', name: '天外之火', desc: '用熔爐煉出 15 個隕鐵錠', n: 15, val: (s) => s.stats.crafted.meteor_bar ?? 0, token: 40, item: ['blueprint', 3], title: '鍛星者' },
  { id: 'warden', group: '戰鬥', icon: '🔒', name: '越獄', desc: '擊倒監獄的典獄長', n: 1, val: (s) => killsOf(s, 'warden'), token: 35, item: ['skill_book', 1], title: '越獄者' },
  { id: 'kraken', group: '戰鬥', icon: '🐙', name: '風平浪靜', desc: '擊倒漁港貨輪上的深海巨妖', n: 1, val: (s) => killsOf(s, 'kraken'), token: 35, item: ['skill_book', 1], title: '獵海人' },
  { id: 'captain', group: '戰鬥', icon: '🏴‍☠️', name: '新任船長', desc: '擊倒外海孤島的幽靈船長', n: 1, val: (s) => killsOf(s, 'captain'), token: 40, item: ['skill_book', 1], title: '新任船長' },
  { id: 'ringmaster', group: '戰鬥', icon: '🎪', name: '謝幕', desc: '擊倒遊樂園的面具團長', n: 1, val: (s) => killsOf(s, 'ringmaster'), token: 40, item: ['skill_book', 1], title: '新任團長' },
  { id: 'chimera', group: '戰鬥', icon: '🧪', name: '感染的源頭', desc: '擊倒研究所核心的奇美拉', n: 1, val: (s) => killsOf(s, 'chimera'), token: 45, item: ['skill_book', 1], title: '終結源頭的人' },
  { id: 'lure', group: '戰鬥', icon: '⏰', name: '調虎離山', desc: '用誘餌鬧鐘引開 30 隻敵人', n: 30, val: (s) => s.codex.tally.lure ?? 0, token: 20, item: ['decoy', 5] },
  { id: 'pit1', group: '戰鬥', icon: '🥊', name: '擂台新人', desc: '在地下競技場擊敗 3 位選手', n: 3, val: (s) => s.pit?.best ?? 0, token: 12 },
  { id: 'pit2', group: '戰鬥', icon: '👑', name: '地下拳王', desc: '擊敗衛冕者無名，成為競技場冠軍', n: FIGHTERS.length, val: (s) => s.pit?.best ?? 0, token: 60, item: ['skill_book', 1], title: '地下拳王' },
  { id: 'fate', group: '戰鬥', icon: '🎭', name: '宿命對決', desc: '擊敗三條主線的首領', n: 3, val: (s) => (['zero', 'siren', 'raven'] as const).filter((t) => killsOf(s, t)).length, token: 80, item: ['skill_book', 2], title: '終結宿命' },
  { id: 'study', group: '戰鬥', icon: '🔬', name: '喪屍學者', desc: '完成 6 種喪屍的研究', n: 6, val: (s) => ZOMBIES.filter((t) => studied(s, t)).length, token: 30, item: ['skill_book', 1], title: '喪屍學者' },
  { id: 'event1', group: '生存', icon: '📻', name: '隨時待命', desc: '完成 3 次隨機事件', n: 3, val: (s) => s.codex.tally.event ?? 0, token: 20, item: ['medkit', 2] },
  { id: 'event2', group: '生存', icon: '🚁', name: '應變專家', desc: '完成 15 次隨機事件', n: 15, val: (s) => s.codex.tally.event ?? 0, token: 50, item: ['skill_book', 1], title: '應變專家' },
  { id: 'lv10', group: '生存', icon: '⭐', name: '老練', desc: '達到等級 10', n: 10, val: (s) => s.player.level, token: 20 },
  { id: 'lv20', group: '生存', icon: '🌟', name: '傳奇', desc: '達到等級 20', n: 20, val: (s) => s.player.level, token: 50, item: ['skill_book', 1], title: '傳奇' },
  { id: 'horde1', group: '生存', icon: '🌊', name: '屍潮倖存者', desc: '守住 3 次屍潮', n: 3, val: (s) => s.horde.n, token: 20, item: ['shell', 12] },
  { id: 'horde2', group: '生存', icon: '🏰', name: '銅牆鐵壁', desc: '守住 10 次屍潮', n: 10, val: (s) => s.horde.n, token: 50, item: ['skill_book', 1], title: '銅牆鐵壁' },
  { id: 'crew', group: '生存', icon: '🏠', name: '新的家園', desc: '避難所同時住 3 位倖存者', n: 3, val: (s) => s.crew.length, token: 20 },
  { id: 'trip', group: '生存', icon: '🎒', name: '調度有方', desc: '派遣倖存者搜刮 10 次', n: 10, val: (s) => s.codex.tally.trip ?? 0, token: 25, item: ['medkit', 3], title: '調度官' },
  { id: 'dig', group: '收藏', icon: '💰', name: '藏寶圖的盡頭', desc: '在孤島挖出 3 次寶藏', n: 3, val: (s) => s.codex.tally.dig ?? 0, token: 40, item: ['skill_book', 1], title: '尋寶人' },
  { id: 'build', group: '生存', icon: '🔨', name: '建築師', desc: '建造 100 個建築或家具', n: 100, val: (s) => sum(s.stats.built), token: 20, item: ['iron_bar', 10], title: '建築師' },
  { id: 'fish', group: '生存', icon: '🎣', name: '釣魚達人', desc: '釣到 30 條魚', n: 30, val: (s) => s.stats.crafted.raw_fish ?? 0, token: 15, title: '釣魚達人' },
  { id: 'sea', group: '生存', icon: '🌊', name: '討海人', desc: '在漁港釣到 6 種海魚', n: 6, val: seaKinds, token: 50, item: ['skill_book', 1], title: '討海人' },
  { id: 'pond', group: '生存', icon: '🎣', name: '池塘之主', desc: '在水塘釣到全部 6 種淡水魚', n: POND_FISH.length, val: pondKinds, token: 30, item: ['bait', 10] },
  { id: 'realmfish', group: '生存', icon: '🐠', name: '界外釣客', desc: '釣到異世界魚池的全部 5 種魚', n: REALM_FISH.length, val: realmKinds, token: 80, item: ['rift_shard', 2], title: '界外釣客' },
  { id: 'travel', group: '生存', icon: '🗺️', name: '踏遍四方', desc: '造訪所有地區', n: MAP_IDS.length, val: (s) => MAP_IDS.filter((z) => s.stats.visited[z]).length, token: 20 },
  { id: 'maze1', group: '生存', icon: '🌀', name: '迷宮探索者', desc: '抵達無盡地下迷宮第 9 層', n: 9, val: (s) => s.maze.best, token: 25, item: ['skill_book', 1], title: '迷宮探索者' },
  { id: 'maze2', group: '生存', icon: '🕳️', name: '深淵行者', desc: '抵達無盡地下迷宮第 30 層', n: 30, val: (s) => s.maze.best, token: 80, item: ['skill_book', 2], title: '深淵行者' },
  { id: 'winter', group: '生存', icon: '❄️', name: '寒冬倖存者', desc: '撐過第一個冬天', n: 28, val: (s) => Math.floor(s.time / 1440), token: 40, item: ['skill_book', 1], title: '寒冬倖存者' },
  { id: 'power', group: '戰鬥', icon: '💫', name: '技巧大師', desc: '使用職業技能 100 次', n: 100, val: (s) => s.codex.tally.power ?? 0, token: 25, item: ['skill_book', 1], title: '技巧大師' },
  { id: 'talent', group: '生存', icon: '✨', name: '天選之人', desc: '擁有 S 級以上的天賦', n: 1, val: (s) => Number([s.talent.has, s.talent.alt, ...(s.talent.bag ?? [])].some((t) => t && GRADES.indexOf(t.g) >= 3)), token: 20, title: '天選之人' },
  { id: 'loop', group: '生存', icon: '♾️', name: '輪迴者', desc: '開始第一次輪迴', n: 1, val: (s) => s.loop ?? 0, token: 60, item: ['skill_book', 1], title: '輪迴者' },
  { id: 'weekly', group: '生存', icon: '🏆', name: '挑戰者', desc: '在每週挑戰抵達第 9 層', n: 3, val: (s) => s.weekly?.tier ?? 0, token: 40, item: ['skill_book', 1], title: '挑戰者' },
  { id: 'worlds', group: '收藏', icon: '🌍', name: '三個世界', desc: '在末日、科技、魔法世界各達成一種結局', n: 3, val: (s) => new Set((s.ends ?? []).map((k) => PLOT_WORLD[k.split(':')[0] as PlotId])).size, token: 150, item: ['skill_book', 4], title: '越界者' },
  { id: 'fest1', group: '生存', icon: '🎉', name: '應景', desc: '擊敗任一節慶首領', n: 1, val: (s) => FEST_BOSSES.filter((t) => killsOf(s, t)).length, token: 30, item: ['skill_book', 1] },
  { id: 'fest2', group: '收藏', icon: '🎊', name: '四季同歡', desc: '擊敗全部 6 種節慶首領', n: 6, val: (s) => FEST_BOSSES.filter((t) => killsOf(s, t)).length, token: 150, item: ['skill_book', 5], title: '節慶之王' },
  { id: 'realm1', group: '戰鬥', icon: '🌀', name: '異界旅人', desc: '通關 1 次異世界傳送門', n: 1, val: clears, token: 25, item: ['skill_book', 1] },
  { id: 'realm2', group: '戰鬥', icon: '👑', name: '萬界行者', desc: '通關 S 級異世界傳送門', n: 1, val: (s) => s.realm?.clear.S ?? 0, token: 100, item: ['skill_book', 3], title: '萬界行者' },
  { id: 'realmjob', group: '收藏', icon: '📿', name: '轉生', desc: '解鎖一個神秘職業', n: 1, val: (s) => s.realm?.jobs.length ?? 0, token: 40, item: ['skill_book', 1], title: '轉生者' },
  { id: 'item1', group: '收藏', icon: '📦', name: '收藏家', desc: '圖鑑登錄 40 種物品', n: 40, val: (s) => s.codex.items.length, token: 15 },
  { id: 'item2', group: '收藏', icon: '🏺', name: '博物館長', desc: '圖鑑登錄 80 種物品', n: 80, val: (s) => s.codex.items.length, token: 40, item: ['skill_book', 1], title: '博物館長' },
  { id: 'rare', group: '收藏', icon: '💠', name: '稀世珍品', desc: '取得一把有詞綴的武器', n: 1, val: (s) => s.codex.tally.rare ?? 0, token: 10, item: ['repair_kit', 1] },
  { id: 'legend', group: '收藏', icon: '🌟', name: '神兵在手', desc: '製作一把傳說武器', n: 1, val: (s) => LEGEND_ITEMS.reduce((a, id) => a + (s.stats.crafted[id] ?? 0), 0), token: 40, item: ['skill_book', 1], title: '傳說工匠' },
  { id: 'set', group: '收藏', icon: '🥋', name: '整裝待發', desc: '穿齊任一套裝 4 件', n: 1, val: (s) => s.codex.tally.fullset ?? 0, token: 15 },
  { id: 'jackpot', group: '收藏', icon: '🎰', name: '手氣正旺', desc: '拉霸機開出大獎', n: 1, val: (s) => s.codex.tally.jackpot ?? 0, token: 10, title: '幸運兒' },
  { id: 'quest', group: '村莊', icon: '📜', name: '使命必達', desc: '完成 20 個每日任務', n: 20, val: (s) => s.quests.total, token: 25, item: ['parts', 5] },
  { id: 'story', group: '村莊', icon: '🏘️', name: '村莊之友', desc: '完成村長的 8 個任務', n: 8, val: (s) => s.village.story, token: 40, item: ['skill_book', 1], title: '村莊之友' },
  { id: 'raid', group: '村莊', icon: '🚨', name: '馳援', desc: '支援遇襲的村莊 3 次', n: 3, val: (s) => s.codex.tally.raid ?? 0, token: 25, title: '援軍' },
  { id: 'siege', group: '村莊', icon: '🛡️', name: '滴水不漏', desc: '在任一難度的村莊防衛戰拿到 S', n: 1, val: (s) => Number(!!s.village.best?.includes(4)), token: 25, item: ['adrenaline', 2], title: '守護者' },
  { id: 'invest', group: '村莊', icon: '🏦', name: '大股東', desc: '村莊投資累計 5 次', n: 5, val: (s) => sum(s.village.lv ?? {}), token: 25, title: '大股東' },
];
export const ITEM_TOTAL = Object.keys(ITEMS).length;
export const achDone = (s: SaveData, a: Ach) => a.val(s) >= a.n;
export const achReady = (s: SaveData) => ACHS.filter((a) => !s.codex.got.includes(a.id) && achDone(s, a));
export function claimAch(s: SaveData, id: string): Ach | string {
  const a = ACHS.find((x) => x.id === id);
  if (!a || !achReady(s).includes(a)) return '尚未達成';
  const keep = structuredClone(s.inv);
  if (giveItem(s, 'token', a.token) || (a.item && giveItem(s, ...a.item))) { s.inv.splice(0, s.inv.length, ...keep); return '背包已滿'; }
  s.codex.got.push(id);
  return a;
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
  return typeof c === 'object' && c !== null && map(c.kills, Object.keys(ENEMIES)) && map(c.tally, TALLY) && list(c.items, isItem) && list(c.got, ach) && (c.title === undefined || c.got.includes(c.title));
}
