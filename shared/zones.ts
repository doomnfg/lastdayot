import { TREES } from './orchard.ts';
import type { ItemId } from './items.ts';
import type { SiteId } from './sites.ts';

export type ZoneId = 'home' | 'forest' | 'quarry' | 'gas' | 'hospital' | 'hospital_2f' | 'cave' | 'village' | 'base' | 'base_b1' | 'base_b2' | 'maze' | 'realm' | 'pit' | 'island' | 'mine' | 'mine_b2' | 'mine_b3' | 'abyss' | 'savanna' | SiteId;
export type EnemyType = 'frostbit' | 'icefang' | 'snowbeast' | 'overlord' | 'miner' | 'foreman' | 'walker' | 'runner' | 'bloater' | 'brute' | 'nurse' | 'crawler' | 'boss' | 'screamer' | 'stalker' | 'breaker' | 'soldier' | 'titan' | 'rat' | 'butcher' | 'mannequin' | 'clown' | 'inmate' | 'warden' | 'raider' | 'gunner' | 'raidlord' | 'zero' | 'siren' | 'raven' | 'eden' | 'mora' | 'krampus' | 'chrono' | 'nian' | 'drowned' | 'moonhare' | 'jack' | 'deer' | 'boar' | 'rabbit' | 'sika' | 'wolf' | 'leopard' | 'hippo'
  | 'jiangshi' | 'swordling' | 'talisman' | 'terracotta' | 'archer' | 'cavalry' | 'skeleton' | 'ghoul' | 'wraith' | 'frostling' | 'cinder' | 'golem' | 'fallen' | 'wargod' | 'lich' | 'pyro' | 'cryo'
  | 'wendigo' | 'finner' | 'crab' | 'jelly' | 'kraken' | 'pirate' | 'captain' | 'jester' | 'mirror' | 'ringmaster' | 'mutant' | 'chimera' | 'listener' | 'conductor' | 'roc' | 'wyrm' | 'bloodlord';
/** 人類：拿武器的掠奪者 */
export const isHuman = (t: EnemyType) => t === 'raider' || t === 'gunner' || t === 'raidlord' || t === 'raven';
/** 看到人就跑的獵物 */
export const isTimid = (t: EnemyType) => t === 'deer' || t === 'sika' || t === 'rabbit';
/** 猛獸：發現玩家就會主動攻擊，同伴與自動採集會把牠們當成敵人 */
export const isBeast = (t: EnemyType) => t === 'wolf' || t === 'leopard' || t === 'hippo';
/** 溫馴的動物：不主動獵殺玩家 */
export const isMeek = (t: EnemyType) => isTimid(t) || t === 'boar';
/** 所有動物，含猛獸；不受喪屍騷動影響，也不算喪屍 */
export const isAnimal = (t: EnemyType) => isMeek(t) || isBeast(t);
export type FruitTree = 'apple_tree' | 'orange_tree' | 'peach_tree' | 'pear_tree' | 'cherry_tree' | 'mango_tree' | 'banana_tree' | 'coconut_tree';
export type NodeType = FruitTree | /** 摘完果子的果樹 */ 'bare' | 'rubble' | 'tree' | 'rock' | 'iron' | 'copper' | 'silver' | 'titan' | 'meteor' | 'bush' | 'grass' | 'branch' | 'pebble' | 'mushroom';
export type BoxType = 'fueldrum' | 'cellar' | 'vault' | 'minecart' | 'crate' | 'cabinet' | 'car' | 'military' | 'medcab' | 'pharma' | 'sickbed' | 'skillchest' | 'stash' | 'armory' | 'safe' | 'vending' | 'luggage' | 'jewel' | 'rack' | 'evidence' | 'airdrop' | 'warchest' | 'relicbox' | 'icebox' | 'seachest' | 'wreckbox' | 'prizebox' | 'giftbox' | 'specimen' | 'labsafe' | 'gunrack' | 'modcase' | 'hiderack';

export interface ZoneDef {
  name: string; danger: number; desc: string; half: number;
  map: [number, number];
  travel: { minutes: number; food: number; water: number };
  ground: [string, string];
  nodes: Partial<Record<NodeType, number>>;
  boxes: Partial<Record<BoxType, number>>;
  enemies: Partial<Record<EnemyType, number>>;
  pond?: boolean; layout?: 'station' | 'hospital' | 'ward' | 'cave' | 'village' | 'base' | 'bunker' | 'lab' | 'maze' | 'realm' | 'pit' | 'island' | SiteId;
  /** 地下樓層：只能從這個區域搭電梯進出，不列在世界地圖 */ up?: ZoneId;
  /** 有 up 但位於戶外：受天氣影響，只能搭船進出 */ isle?: boolean;
  /** 需要的玩家等級 */ lv?: number;
  /** 不見天日，也不受天氣影響 */ dark?: boolean;
  /** 只在節慶活動期間出現在世界地圖 */ fest?: true;
}
export const ZONES: Record<ZoneId, ZoneDef> = {
  home: {
    name: '避難所', danger: 0, desc: '你的家。白天安全，入夜後會有喪屍遊蕩。', half: 30, map: [50, 62],
    travel: { minutes: 40, food: 3, water: 4 }, ground: ['#5f7042', '#6d7d4b'],
    nodes: { tree: 22, rock: 5, bush: 5, grass: 16, branch: 14, pebble: 14 }, boxes: { crate: 2 }, enemies: {},
  },
  forest: {
    name: '松樹林', danger: 1, desc: '木材、纖維、莓果與果樹，有鹿和山豬可獵。水塘可以取水。', half: 40, map: [14, 38],
    travel: { minutes: 50, food: 4, water: 5 }, ground: ['#4c6138', '#5a7040'],
    nodes: { tree: 75, rock: 8, bush: 12, grass: 26, branch: 14, pebble: 10 }, boxes: { crate: 5 },
    enemies: { walker: 9, runner: 1, deer: 5, boar: 3 }, pond: true,
  },
  savanna: {
    name: '猛獸草原', danger: 3, desc: '開闊的草原，沒有喪屍，全是動物。花鹿、兔子與山豬是生皮和肉的好來源；狼群、花豹與河馬會主動攻擊。獵人留下的晾皮架上有現成的皮革。', half: 44, map: [87, 88],
    travel: { minutes: 80, food: 6, water: 8 }, ground: ['#8f8246', '#a39457'],
    nodes: { tree: 20, rock: 9, bush: 9, grass: 48, branch: 10, pebble: 8 }, boxes: { hiderack: 4, crate: 3 },
    enemies: { rabbit: 8, sika: 7, boar: 5, wolf: 8, leopard: 3, hippo: 2 }, pond: true,
  },
  quarry: {
    name: '採石場', danger: 2, desc: '石材與鐵礦的主要來源，奔跑者在此出沒。', half: 40, map: [70, 28],
    travel: { minutes: 70, food: 5, water: 7 }, ground: ['#7d7462', '#8b8270'],
    nodes: { tree: 10, rock: 34, iron: 26, grass: 8, pebble: 16 }, boxes: { crate: 5, cabinet: 3 },
    enemies: { walker: 9, runner: 5, bloater: 2, boar: 2, screamer: 1 },
  },
  gas: {
    name: '廢棄加油站', danger: 4, desc: '武器、零件與物資。巨屍守在這裡，請做好準備。', half: 38, map: [87, 72],
    travel: { minutes: 90, food: 7, water: 9 }, ground: ['#625f58', '#6e6a62'],
    nodes: { tree: 12, grass: 10, pebble: 8, bush: 3 }, boxes: { crate: 4, cabinet: 6, car: 7, military: 2, fueldrum: 4 },
    enemies: { walker: 10, runner: 6, bloater: 4, brute: 1, breaker: 1, screamer: 1 }, layout: 'station',
  },
  hospital: {
    name: '廢棄醫院', danger: 3, desc: '藥櫃與病床裡有大量醫療物資。感染護理師動作很快，東北側庫房藏著技能書寶箱。走廊盡頭的樓梯通往 2F，那裡更危險，藥品也更好。', half: 38, map: [14, 84],
    travel: { minutes: 80, food: 6, water: 8 }, ground: ['#5d6552', '#68705c'],
    nodes: { tree: 14, grass: 10, pebble: 6, bush: 3 }, boxes: { medcab: 10, sickbed: 8, cabinet: 3, car: 3, skillchest: 1 },
    enemies: { walker: 8, nurse: 6, runner: 2, bloater: 3, stalker: 2, screamer: 1 }, layout: 'hospital',
  },
  hospital_2f: {
    name: '廢棄醫院 2F', danger: 4, desc: '病房、手術室與藥局。管制藥櫃裡有急救包與腎上腺素。', half: 32, map: [14, 84], up: 'hospital',
    travel: { minutes: 1, food: 0, water: 0 }, ground: ['#2b302f', '#313736'],
    nodes: {}, boxes: { pharma: 6, medcab: 8, sickbed: 13, cabinet: 4 },
    enemies: { nurse: 10, walker: 6, bloater: 3, stalker: 4, screamer: 1, breaker: 1 }, layout: 'ward',
  },
  cave: {
    name: '怪物洞穴', danger: 5, desc: '終年昏暗的岩洞，通道每天不同。最深處有巨怪看守技能書寶箱，請帶足彈藥與藥品。', half: 30, map: [49, 14],
    travel: { minutes: 100, food: 8, water: 10 }, ground: ['#37333a', '#403b42'],
    nodes: { iron: 16, rock: 7, mushroom: 14, pebble: 6 }, boxes: { crate: 5, military: 3, skillchest: 1 },
    enemies: { crawler: 11, walker: 6, runner: 4, bloater: 3, boss: 1, stalker: 3 }, layout: 'cave',
  },
  mine: {
    name: '廢棄礦坑 B1', danger: 3, desc: '鐵礦與銅礦的大礦場，坑道每次都不一樣。最深處有豎井通往 B2 與 B3，愈深的金屬愈稀有，也需要更好的鎬子。', half: 30, map: [32, 44], lv: 4,
    travel: { minutes: 80, food: 6, water: 8 }, ground: ['#4a4036', '#554a3e'],
    nodes: { iron: 17, copper: 17, rock: 6, pebble: 5 }, boxes: { minecart: 4, crate: 3, military: 1 },
    enemies: { miner: 9, crawler: 5, rat: 5, walker: 3 }, layout: 'cave',
  },
  mine_b2: {
    name: '廢棄礦坑 B2', danger: 4, desc: '銀礦與鈦礦。銀礦要用鐵鎬，鈦礦要用精鐵鎬。', half: 30, map: [32, 44], up: 'mine',
    travel: { minutes: 3, food: 0, water: 0 }, ground: ['#39404a', '#434b57'],
    nodes: { silver: 15, titan: 7, copper: 7, iron: 7, mushroom: 5 }, boxes: { minecart: 5, military: 2, medcab: 1 },
    enemies: { miner: 11, crawler: 6, bloater: 3, stalker: 3, breaker: 1 }, layout: 'cave',
  },
  mine_b3: {
    name: '廢棄礦坑 B3', danger: 5, desc: '鈦礦與隕鐵，隕鐵只有鈦鎬挖得動。鑽頭督工守著隕石落下的地方。', half: 30, map: [32, 44], up: 'mine',
    travel: { minutes: 3, food: 0, water: 0 }, ground: ['#3c2a2a', '#4a3230'],
    nodes: { meteor: 8, titan: 12, silver: 8, mushroom: 6 }, boxes: { minecart: 4, military: 3, skillchest: 1, medcab: 1 },
    enemies: { miner: 13, crawler: 7, bloater: 3, stalker: 3, screamer: 1, breaker: 2, foreman: 1 }, layout: 'cave',
  },
  village: {
    name: '河谷村', danger: 0, desc: '有圍牆保護的安全村莊，平時不能動武。有雜貨店、鐵匠、診所、酒館與村長的任務，也能協助村民打防衛戰。', half: 44, map: [49, 38], lv: 3,
    travel: { minutes: 60, food: 4, water: 5 }, ground: ['#66743f', '#748049'],
    nodes: {}, boxes: {}, enemies: {}, layout: 'village',
  },
  base: {
    name: '軍事基地 1F', danger: 5, desc: '淪陷的軍營，共有 1F、B1、B2 三層，以電梯上下。電梯在主樓最深處；B1 的指揮官保險箱有前往 B2 的門禁卡。', half: 36, map: [87, 43],
    travel: { minutes: 110, food: 9, water: 11 }, ground: ['#5b5d49', '#676953'],
    nodes: { tree: 14, grass: 10, pebble: 8, bush: 3 }, boxes: { cabinet: 5, military: 3, medcab: 2, car: 3, crate: 4 },
    enemies: { soldier: 8, walker: 7, runner: 3, breaker: 1, screamer: 1 }, layout: 'base',
  },
  base_b1: {
    name: '軍事基地 B1', danger: 5, desc: '兵營、醫務室與軍械庫。', half: 32, map: [87, 43], up: 'base',
    travel: { minutes: 2, food: 0, water: 0 }, ground: ['#4a4d4c', '#505453'],
    nodes: {}, boxes: { cabinet: 5, medcab: 4, armory: 2, military: 4, crate: 4, safe: 1 },
    enemies: { soldier: 11, runner: 4, bloater: 2, stalker: 3, screamer: 1 }, layout: 'bunker',
  },
  base_b2: {
    name: '軍事基地 B2', danger: 5, desc: '地下實驗室，零號實驗體被關在最深處。東側的特種軍械庫要再刷一張門禁卡，裡面有稀有武器與改造零件。', half: 32, map: [87, 43], up: 'base',
    travel: { minutes: 2, food: 0, water: 0 }, ground: ['#434a50', '#495259'],
    nodes: {}, boxes: { cabinet: 4, medcab: 5, armory: 2, military: 4, skillchest: 1, gunrack: 2, modcase: 1 },
    enemies: { soldier: 8, crawler: 5, stalker: 4, breaker: 2, titan: 1 }, layout: 'lab',
  },
  subway: {
    name: '廢棄地鐵站', danger: 4, desc: '漆黑的月台擠滿變種鼠。機房深處是隧道屠夫的地盤。販賣機與遺失行李裡有物資，也能找到不占手的頭燈。', half: 32, map: [30, 61], lv: 8, dark: true,
    travel: { minutes: 80, food: 6, water: 8 }, ground: ['#4a4844', '#524f4a'],
    nodes: {}, boxes: { vending: 5, luggage: 4, cabinet: 3, crate: 4, military: 4, medcab: 1, skillchest: 1 },
    enemies: { rat: 15, walker: 8, runner: 4, bloater: 2, stalker: 3, screamer: 1, butcher: 1 }, layout: 'subway',
  },
  tunnel: {
    name: '地鐵隧道', danger: 5, desc: '從廢棄地鐵站的隧道口走進去。伸手不見五指，一定要帶光源。盲聽者看不見你，卻聽得到每一個腳步；聲響太大會引來一整群。仍在自動行駛的列車會定時通過，聽到汽笛就離開軌道。', half: 34, map: [30, 61], up: 'subway', lv: 13, dark: true,
    travel: { minutes: 5, food: 0, water: 0 }, ground: ['#33322f', '#3a3835'],
    nodes: {}, boxes: { luggage: 4, crate: 5, cabinet: 3, medcab: 2, military: 5, armory: 1, skillchest: 1 },
    enemies: { listener: 11, rat: 9, walker: 4, crawler: 4, runner: 2, stalker: 2, conductor: 1 }, layout: 'tunnel',
  },
  mall: {
    name: '購物中心', danger: 4, desc: '櫥窗裡的假人不全是假的。北端舞台上有小丑等著觀眾。珠寶櫃與服飾架有代幣和名牌跑鞋。', half: 38, map: [70, 88], lv: 10,
    travel: { minutes: 95, food: 7, water: 9 }, ground: ['#5f6455', '#6a6f5e'],
    nodes: { tree: 10, grass: 8, pebble: 6 }, boxes: { jewel: 4, rack: 4, vending: 4, crate: 4, cabinet: 3, medcab: 3, military: 2, car: 4, skillchest: 1 },
    enemies: { mannequin: 10, walker: 9, runner: 5, bloater: 3, stalker: 1, screamer: 1, clown: 1 }, layout: 'mall',
  },
  prison: {
    name: '州立監獄', danger: 5, desc: '囚犯喪屍成群時會暴動，愈多愈快。典獄長守著最深處的辦公室。證物室與軍械室有鎮暴盾和防彈背心。', half: 36, map: [87, 13], lv: 12,
    travel: { minutes: 110, food: 9, water: 11 }, ground: ['#66614f', '#716b58'],
    nodes: { grass: 6, pebble: 5 }, boxes: { evidence: 5, armory: 3, military: 2, cabinet: 4, crate: 3, medcab: 2, car: 2, skillchest: 1 },
    enemies: { inmate: 15, walker: 5, soldier: 3, breaker: 2, runner: 2, stalker: 2, screamer: 1, warden: 1 }, layout: 'prison',
  },
  snowcamp: {
    name: '雪嶺營地', danger: 4, desc: '終年下雪的山嶺。圍牆裡的倖存者靠一座暖爐撐著，需要燃料與物資。冰洞深處有東西在吼叫。穿暖一點再來。', half: 40, map: [51, 88], lv: 9,
    travel: { minutes: 100, food: 9, water: 7 }, ground: ['#cfdbe2', '#e2ebf0'],
    nodes: { tree: 34, rock: 9, iron: 5, branch: 8, pebble: 4 }, boxes: { crate: 7, cabinet: 6, medcab: 2, military: 3, skillchest: 1 },
    enemies: { frostbit: 15, icefang: 8, bloater: 2, stalker: 2, screamer: 1, snowbeast: 1 }, layout: 'snowcamp',
  },
  pit: {
    name: '地下競技場', danger: 1, desc: '河谷村地底的非法擂台。可以押注看比賽，也可以自己下場。', half: 20, map: [50, 62], up: 'village',
    travel: { minutes: 2, food: 0, water: 0 }, ground: ['#4a4038', '#54483e'], nodes: {}, boxes: {}, enemies: {}, layout: 'pit',
  },
  harbor: {
    name: '廢棄漁港', danger: 4, desc: '帶釣竿來，海裡有黑鮪魚、燈籠魚和傳說中的腔棘魚。鐵甲蟹正面很硬，要繞到背後。貨輪甲板最深處盤踞著深海巨妖，船長寶箱裡有魚叉與深海釣竿。', half: 38, map: [31, 27], lv: 11,
    travel: { minutes: 95, food: 7, water: 9 }, ground: ['#7d7560', '#888069'],
    nodes: { grass: 6, pebble: 6, tree: 4 }, boxes: { icebox: 6, seachest: 2, crate: 4, cabinet: 3, military: 2, medcab: 1, vending: 1, car: 2, skillchest: 1 },
    enemies: { finner: 11, crab: 4, jelly: 5, walker: 6, runner: 2, bloater: 1, stalker: 1, screamer: 1, kraken: 1 }, layout: 'harbor',
  },
  funpark: {
    name: '廢棄遊樂園', danger: 5, desc: '摩天輪早就停了，音樂卻還在響。鬼屋與鏡子迷宮裡藏著獎品箱，迷宮每次來都不一樣，鏡中人會從背後出現。馬戲場的團長每換一張面具就換一種打法，獎品裡有大力士木槌。', half: 38, map: [68, 9], lv: 12,
    travel: { minutes: 100, food: 8, water: 10 }, ground: ['#6a6a4c', '#757556'],
    nodes: { grass: 8, pebble: 5, tree: 5 }, boxes: { skillchest: 1, prizebox: 6, medcab: 1, cabinet: 2, crate: 4, military: 1, vending: 2 },
    enemies: { jester: 10, mirror: 5, walker: 7, runner: 3, bloater: 2, mannequin: 3, screamer: 1, ringmaster: 1 }, layout: 'funpark',
  },
  institute: {
    name: '研究所', danger: 5, desc: '感染的源頭，燈還亮著。三道門分別要門禁卡、配電盤與密碼：主管保險櫃裡有卡，三張紙條各寫一碼。變異喪屍受重傷後會突變，核心裡關著原型體・奇美拉。標本櫃裡有防護衣。', half: 34, map: [33, 80], lv: 15, dark: true,
    travel: { minutes: 110, food: 9, water: 11 }, ground: ['#33393b', '#3a4143'],
    nodes: {}, boxes: { labsafe: 1, specimen: 8, cabinet: 3, vending: 2, crate: 2, medcab: 3, pharma: 3, military: 4, armory: 2, skillchest: 2 },
    enemies: { mutant: 10, walker: 6, nurse: 5, soldier: 5, bloater: 3, stalker: 3, chimera: 1 }, layout: 'institute',
  },
  // 名稱、敵人與首領依節慶更換，見 shared/hall.ts；這裡列的是聖誕節
  festhall: {
    name: '節慶會場', danger: 4, desc: '節慶期間才開放。輸送帶會把人往壓床推，找齊三個零件才能打開機關門。裡面有兩隻首領與一屋子的禮物箱。', half: 34, map: [69, 58], lv: 8, dark: true, fest: true,
    travel: { minutes: 80, food: 6, water: 8 }, ground: ['#4a4a48', '#545450'],
    nodes: {}, boxes: { giftbox: 10, crate: 4, cabinet: 1, medcab: 4, military: 3, vending: 3, skillchest: 1, pharma: 1 },
    enemies: { walker: 8, runner: 4, frostling: 5, bloater: 2, krampus: 1, wendigo: 1 }, layout: 'festhall',
  },
  island: {
    name: '外海孤島', danger: 5, desc: '沉船擱淺在岸邊，船員還守著牠們的寶藏。小心別待太久，海上的暴風雨說來就來。', half: 36, map: [18, 18], up: 'harbor', isle: true,
    travel: { minutes: 60, food: 5, water: 6 }, ground: ['#cdb98a', '#d8c799'],
    nodes: { rock: 5, bush: 6, branch: 8, pebble: 6, grass: 8 }, boxes: { wreckbox: 3, skillchest: 1, military: 1, seachest: 1, crate: 4 },
    enemies: { pirate: 9, finner: 5, crab: 3, captain: 1 }, layout: 'island',
  },
  // 內容依樓層產生，見 shared/maze.ts
  maze: {
    name: '無盡地下迷宮', danger: 5, desc: '沒有盡頭的迷宮，愈往下敵人愈強、物資愈多。每 3 層有一座傳送門，可以直接回家，下次也能從那裡出發。第 15 層是安全的小村。', half: 30, map: [14, 13], lv: 5,
    travel: { minutes: 90, food: 7, water: 9 }, ground: ['#3a3634', '#45403c'],
    nodes: {}, boxes: {}, enemies: {}, layout: 'maze',
  },
  // 召喚祭壇通往的祭場，見 shared/summon.ts
  abyss: {
    name: '終焉祭場', danger: 5, desc: '用首領印記打開的祭場，終焉之主在中央等著。', half: 30, map: [50, 62], up: 'home',
    travel: { minutes: 0, food: 0, water: 0 }, ground: ['#33282e', '#3d3036'],
    nodes: {}, boxes: {}, enemies: {}, layout: 'maze',
  },
  // 傳送門另一側；內容依等級與世界產生，見 shared/realmmap.ts。up 讓它不列在世界地圖
  realm: {
    name: '異世界', danger: 5, desc: '傳送門另一側的世界。打倒首領後，出口才會出現。', half: 30, map: [50, 62], up: 'home',
    travel: { minutes: 0, food: 0, water: 0 }, ground: ['#3a3634', '#45403c'],
    nodes: {}, boxes: {}, enemies: {}, layout: 'realm',
  },
};
export const ZONE_IDS = Object.keys(ZONES) as ZoneId[];
/** 世界地圖上的區域，不含地下樓層 */
export const MAP_IDS = ZONE_IDS.filter((z) => !ZONES[z].up && !ZONES[z].fest);

/** 礦坑各層，由上往下 */
export const MINE: ZoneId[] = ['mine', 'mine_b2', 'mine_b3'];

export interface NodeDef { name: string; hp: number; tool?: 'axe' | 'pick'; /** 工具的最低採集力 */ need?: number; r: number; solid: boolean; xp: number; drops: [ItemId, number, number, number?][] }
/** drops: [物品, 最少, 最多, 機率]；有工具需求的每次敲擊都掉落 */
export const NODES: Record<NodeType, NodeDef> = {
  tree: { name: '松樹', hp: 5, tool: 'axe', r: 0.45, solid: true, xp: 2, drops: [['wood', 1, 2]] },
  rock: { name: '岩石', hp: 5, tool: 'pick', r: 0.95, solid: true, xp: 2, drops: [['stone', 1, 2]] },
  iron: { name: '鐵礦脈', hp: 4, tool: 'pick', r: 0.95, solid: true, xp: 3, drops: [['iron_ore', 1, 2], ['stone', 1, 1, 0.4]] },
  copper: { name: '銅礦脈', hp: 4, tool: 'pick', r: 0.95, solid: true, xp: 3, drops: [['copper_ore', 1, 2], ['stone', 1, 1, 0.3]] },
  silver: { name: '銀礦脈', hp: 6, tool: 'pick', need: 2, r: 0.95, solid: true, xp: 5, drops: [['silver_ore', 1, 1]] },
  titan: { name: '鈦礦脈', hp: 9, tool: 'pick', need: 3, r: 0.95, solid: true, xp: 7, drops: [['titan_ore', 1, 1]] },
  meteor: { name: '隕鐵礦脈', hp: 12, tool: 'pick', need: 4, r: 0.95, solid: true, xp: 12, drops: [['meteor_ore', 1, 1]] },
  rubble: { name: '落石堆', hp: 8, tool: 'pick', r: 1, solid: true, xp: 2, drops: [['stone', 1, 2]] },
  bush: { name: '莓果叢', hp: 1, r: 0.6, solid: false, xp: 2, drops: [['berries', 2, 4], ['seeds', 1, 1, 0.45]] },
  grass: { name: '長草', hp: 1, r: 0.4, solid: false, xp: 1, drops: [['fiber', 2, 4], ['seeds', 1, 1, 0.1]] },
  branch: { name: '樹枝', hp: 1, r: 0.4, solid: false, xp: 1, drops: [['wood', 1, 2]] },
  mushroom: { name: '發光蘑菇', hp: 1, r: 0.35, solid: false, xp: 2, drops: [['mushroom', 1, 3]] },
  ...TREES,
  bare: { name: '摘完的果樹', hp: 4, tool: 'axe', r: 0.45, solid: true, xp: 2, drops: [['wood', 1, 2]] },
  pebble: { name: '碎石', hp: 1, r: 0.3, solid: false, xp: 1, drops: [['stone', 1, 2]] },
};

/** 採集需要的工具名稱 */
export const toolText = (d: NodeDef) => (d.tool === 'axe' ? '斧頭' : d.need === 4 ? '鈦鎬' : d.need ? `${d.need === 3 ? '精鐵鎬' : '鐵鎬'}以上的鎬子` : '鎬子');

export interface EnemyDef { name: string; hp: number; dmg: number; speed: number; sight: number; range: number; cd: number; scale: number; xp: number; drops: [ItemId, number, number, number][]; /** 對牆、門與房屋的傷害倍率 */ smash?: number; /** 掉落稀有武器的機率 */ rare?: number; /** big：不易擊退；boss：首領 */ tier?: 'big' | 'boss' }
export const ENEMIES: Record<EnemyType, EnemyDef> = {
  walker: { name: '遊蕩者', hp: 45, dmg: 9, speed: 1.7, sight: 8, range: 1.3, cd: 1.3, scale: 1, xp: 8, drops: [['token', 1, 1, 0.3], ['cloth', 1, 2, 0.5], ['fiber', 1, 2, 0.3], ['empty_bottle', 1, 1, 0.12]] },
  runner: { name: '奔跑者', hp: 38, dmg: 8, speed: 4.1, sight: 11, range: 1.3, cd: 0.9, scale: 0.95, xp: 13, drops: [['token', 1, 2, 0.35], ['cloth', 1, 2, 0.5], ['tape', 1, 1, 0.2], ['soda', 1, 1, 0.12]] },
  bloater: { name: '嘔吐者', hp: 80, dmg: 12, speed: 1.4, sight: 12, range: 8, cd: 2.4, scale: 1.2, xp: 20, drops: [['token', 1, 3, 0.5], ['cloth', 1, 3, 0.7], ['gunpowder', 1, 2, 0.35], ['scrap', 1, 2, 0.4]] },
  brute: { name: '巨屍', hp: 320, dmg: 28, speed: 2.3, sight: 11, range: 2, cd: 1.8, scale: 1.65, xp: 90, drops: [['blueprint', 1, 1, 0.35], ['token', 8, 12, 1], ['parts', 3, 5, 1], ['medkit', 1, 1, 0.6], ['ammo_9mm', 8, 16, 0.8], ['leather', 1, 3, 0.6]], rare: 0.35, tier: 'big' },
  nurse: { name: '感染護理師', hp: 55, dmg: 11, speed: 3.3, sight: 10, range: 1.3, cd: 1, scale: 1, xp: 16, drops: [['token', 1, 2, 0.35], ['bandage', 1, 2, 0.4], ['painkiller', 1, 1, 0.25], ['alcohol', 1, 1, 0.25], ['medic_cap', 1, 1, 0.03], ['medic_coat', 1, 1, 0.03], ['medic_gloves', 1, 1, 0.03], ['medic_shoes', 1, 1, 0.03], ['medic_belt', 1, 1, 0.03], ['medic_pants', 1, 1, 0.03]] },
  crawler: { name: '洞穴爬行者', hp: 30, dmg: 9, speed: 3.8, sight: 9, range: 1.2, cd: 0.8, scale: 0.85, xp: 12, drops: [['token', 1, 2, 0.25], ['hide', 1, 1, 0.3], ['gunpowder', 1, 1, 0.2], ['iron_ore', 1, 2, 0.25]] },
  boss: { name: '洞穴巨怪', hp: 800, dmg: 34, speed: 2.6, sight: 13, range: 2.4, cd: 1.9, scale: 2.1, xp: 260, drops: [['mark_might', 1, 1, 1], ['blueprint', 2, 3, 1], ['token', 20, 30, 1], ['parts', 5, 8, 1], ['iron_bar', 6, 10, 1], ['silver_bar', 2, 4, 1], ['adrenaline', 1, 2, 1], ['leather', 3, 5, 1]], rare: 1, tier: 'boss' },
  screamer: { name: '尖叫者', hp: 50, dmg: 7, speed: 2.4, sight: 12, range: 1.3, cd: 1.2, scale: 1, xp: 22, drops: [['token', 1, 3, 0.6], ['cloth', 1, 2, 0.5], ['painkiller', 1, 1, 0.3], ['tape', 1, 2, 0.4]], rare: 0.05 },
  stalker: { name: '潛伏者', hp: 60, dmg: 13, speed: 3.1, sight: 11, range: 1.3, cd: 1.1, scale: 1, xp: 26, drops: [['token', 2, 4, 0.6], ['leather', 1, 2, 0.4], ['bandage', 1, 2, 0.3], ['parts', 1, 1, 0.25]], rare: 0.1 },
  breaker: { name: '破牆者', hp: 170, dmg: 16, speed: 1.9, sight: 11, range: 1.6, cd: 1.7, scale: 1.35, xp: 45, drops: [['token', 3, 6, 1], ['scrap', 3, 6, 0.8], ['iron_bar', 1, 3, 0.5], ['parts', 1, 2, 0.5]], smash: 3, rare: 0.15, tier: 'big' },
  soldier: { name: '感染士兵', hp: 85, dmg: 13, speed: 2.7, sight: 11, range: 1.4, cd: 1.1, scale: 1.05, xp: 24, drops: [['token', 1, 3, 0.45], ['ammo_9mm', 3, 8, 0.35], ['ammo_rifle', 2, 4, 0.15], ['gunpowder', 1, 2, 0.2], ['bandage', 1, 1, 0.2], ['helmet', 1, 1, 0.03]], rare: 0.03 },
  titan: { name: '零號實驗體', hp: 1700, dmg: 30, speed: 2.5, sight: 13, range: 2.4, cd: 1.8, scale: 2.1, xp: 360, drops: [['mark_might', 1, 1, 1], ['blueprint', 3, 4, 1], ['token', 25, 40, 1], ['parts', 6, 10, 1], ['titan_bar', 2, 4, 1], ['adrenaline', 1, 3, 1], ['skill_book', 1, 1, 1], ['dimension_bag', 1, 1, 0.05]], smash: 3, rare: 1, tier: 'boss' },
  rat: { name: '變種鼠', hp: 24, dmg: 7, speed: 4.6, sight: 10, range: 1.1, cd: 0.7, scale: 0.9, xp: 9, drops: [['token', 1, 1, 0.2], ['hide', 1, 1, 0.35], ['raw_meat', 1, 1, 0.25]] },
  butcher: { name: '隧道屠夫', hp: 1150, dmg: 32, speed: 2.8, sight: 13, range: 2.3, cd: 1.6, scale: 1.8, xp: 290, drops: [['mark_might', 1, 1, 1], ['blueprint', 2, 3, 1], ['token', 22, 34, 1], ['parts', 5, 8, 1], ['iron_bar', 6, 10, 1], ['medkit', 1, 2, 1], ['headlamp', 1, 1, 0.5]], smash: 2, rare: 1, tier: 'boss' },
  mannequin: { name: '假人', hp: 65, dmg: 14, speed: 3.6, sight: 3.6, range: 1.4, cd: 1, scale: 1, xp: 26, drops: [['token', 1, 4, 0.5], ['cloth', 1, 3, 0.6], ['tape', 1, 2, 0.3]], rare: 0.04 },
  clown: { name: '小丑', hp: 1050, dmg: 26, speed: 3.1, sight: 14, range: 1.9, cd: 1.3, scale: 1.55, xp: 300, drops: [['mark_mask', 1, 1, 1], ['blueprint', 2, 3, 1], ['token', 35, 55, 1], ['gunpowder', 6, 10, 1], ['parts', 5, 8, 1], ['adrenaline', 1, 2, 1], ['sneakers', 1, 1, 0.5]], rare: 1, tier: 'boss' },
  miner: { name: '感染礦工', hp: 82, dmg: 14, speed: 2.5, sight: 9, range: 1.5, cd: 1.15, scale: 1.05, xp: 23, drops: [['token', 1, 3, 0.45], ['copper_ore', 1, 3, 0.35], ['charcoal', 1, 2, 0.3], ['gunpowder', 1, 2, 0.2]], rare: 0.03 },
  overlord: { name: '終焉之主', hp: 2900, dmg: 40, speed: 2.9, sight: 40, range: 2.7, cd: 1.5, scale: 2.05, xp: 520, drops: [['token', 20, 30, 1], ['blueprint', 3, 4, 1], ['medkit', 1, 2, 1]], smash: 3, rare: 1, tier: 'boss' },
  foreman: { name: '鑽頭督工', hp: 1550, dmg: 34, speed: 2.7, sight: 13, range: 2.5, cd: 1.6, scale: 1.85, xp: 380, drops: [['mark_iron', 1, 1, 1], ['blueprint', 3, 4, 1], ['token', 28, 42, 1], ['parts', 6, 9, 1], ['meteor_ore', 5, 8, 1], ['titan_bar', 3, 5, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5]], smash: 3, rare: 1, tier: 'boss' },
  inmate: { name: '囚犯喪屍', hp: 78, dmg: 13, speed: 2.8, sight: 10, range: 1.3, cd: 1, scale: 1.05, xp: 22, drops: [['token', 1, 3, 0.45], ['cloth', 1, 2, 0.4], ['scrap', 1, 3, 0.35], ['tape', 1, 1, 0.2]], rare: 0.03 },
  warden: { name: '典獄長', hp: 1450, dmg: 33, speed: 2.6, sight: 13, range: 2.3, cd: 1.7, scale: 1.8, xp: 340, drops: [['mark_iron', 1, 1, 1], ['blueprint', 3, 4, 1], ['token', 25, 38, 1], ['parts', 6, 9, 1], ['ammo_rifle', 12, 18, 1], ['adrenaline', 1, 2, 1], ['skill_book', 1, 1, 0.5], ['swat_vest', 1, 1, 0.5]], smash: 3, rare: 1, tier: 'boss' },
  raider: { name: '掠奪者', hp: 80, dmg: 13, speed: 3.4, sight: 12, range: 1.7, cd: 0.95, scale: 1, xp: 26, drops: [['token', 2, 6, 0.8], ['canned', 1, 1, 0.3], ['bandage', 1, 2, 0.35], ['cloth', 1, 2, 0.3]], rare: 0.05 },
  gunner: { name: '掠奪者槍手', hp: 65, dmg: 14, speed: 2.8, sight: 14, range: 10, cd: 1.9, scale: 1, xp: 32, drops: [['token', 2, 6, 0.8], ['ammo_9mm', 6, 14, 0.8], ['gunpowder', 1, 2, 0.3], ['water', 1, 1, 0.3]], rare: 0.08 },
  raidlord: { name: '掠奪者頭目', hp: 380, dmg: 24, speed: 3, sight: 14, range: 2, cd: 1.3, scale: 1.3, xp: 120, drops: [['token', 12, 20, 1], ['blueprint', 1, 1, 0.6], ['parts', 3, 5, 1], ['ammo_rifle', 4, 8, 0.6], ['medkit', 1, 1, 0.7]], rare: 0.5, tier: 'big' },
  zero: { name: '零號', hp: 2100, dmg: 31, speed: 2.7, sight: 15, range: 2.4, cd: 1.7, scale: 2.2, xp: 520, drops: [['blueprint', 4, 5, 1], ['token', 40, 60, 1], ['parts', 6, 10, 1], ['adrenaline', 2, 3, 1], ['skill_book', 1, 1, 1]], smash: 3, rare: 1, tier: 'boss' },
  siren: { name: '回聲', hp: 1500, dmg: 27, speed: 2.9, sight: 16, range: 2, cd: 1.5, scale: 1.8, xp: 460, drops: [['blueprint', 4, 5, 1], ['token', 40, 60, 1], ['parts', 6, 10, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 1]], smash: 2, rare: 1, tier: 'boss' },
  raven: { name: '渡鴉', hp: 1350, dmg: 26, speed: 3.6, sight: 16, range: 1.8, cd: 1.1, scale: 1.12, xp: 480, drops: [['blueprint', 4, 5, 1], ['token', 40, 60, 1], ['ammo_rifle', 10, 18, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 1]], rare: 1, tier: 'boss' },
  eden: { name: '主腦・伊甸', hp: 2100, dmg: 30, speed: 2.6, sight: 16, range: 2.5, cd: 1.7, scale: 2.1, xp: 520, drops: [['blueprint', 4, 5, 1], ['token', 40, 60, 1], ['parts', 8, 12, 1], ['energy_cell', 30, 50, 1], ['skill_book', 1, 1, 1]], smash: 3, rare: 1, tier: 'boss' },
  mora: { name: '巫王・摩拉', hp: 1500, dmg: 26, speed: 3, sight: 16, range: 2, cd: 1.5, scale: 1.7, xp: 480, drops: [['blueprint', 4, 5, 1], ['token', 40, 60, 1], ['medkit', 2, 3, 1], ['mana_crystal', 30, 50, 1], ['skill_book', 1, 1, 1]], rare: 1, tier: 'boss' },
  krampus: { name: '暴走聖誕老人', hp: 950, dmg: 20, speed: 2.7, sight: 13, range: 2.2, cd: 1.6, scale: 1.8, xp: 260, drops: [['token', 18, 28, 1], ['parts', 2, 4, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5]], rare: 0.5, tier: 'boss' },
  wendigo: { name: '溫迪哥', hp: 1300, dmg: 26, speed: 3.2, sight: 14, range: 2.4, cd: 1.4, scale: 1.75, xp: 340, drops: [['mark_gene', 1, 1, 1], ['token', 26, 40, 1], ['parts', 5, 8, 1], ['hide', 4, 8, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5]], rare: 0.8, tier: 'boss' },
  chrono: { name: '倒數魔', hp: 800, dmg: 18, speed: 3, sight: 13, range: 1.8, cd: 1.4, scale: 1.5, xp: 260, drops: [['token', 18, 28, 1], ['parts', 2, 4, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5]], rare: 0.5, tier: 'boss' },
  nian: { name: '年獸', hp: 1050, dmg: 22, speed: 3, sight: 13, range: 2.4, cd: 1.7, scale: 1.9, xp: 260, drops: [['token', 18, 28, 1], ['parts', 2, 4, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5]], rare: 0.5, tier: 'boss' },
  drowned: { name: '江底水鬼', hp: 850, dmg: 19, speed: 2.8, sight: 13, range: 2, cd: 1.5, scale: 1.6, xp: 260, drops: [['token', 18, 28, 1], ['parts', 2, 4, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5]], rare: 0.5, tier: 'boss' },
  moonhare: { name: '狂月兔', hp: 780, dmg: 18, speed: 3.5, sight: 13, range: 1.9, cd: 1.3, scale: 1.5, xp: 260, drops: [['token', 18, 28, 1], ['parts', 2, 4, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5]], rare: 0.5, tier: 'boss' },
  jack: { name: '南瓜王', hp: 900, dmg: 20, speed: 2.8, sight: 13, range: 2.1, cd: 1.5, scale: 1.8, xp: 260, drops: [['token', 18, 28, 1], ['parts', 2, 4, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5]], rare: 0.5, tier: 'boss' },
  jiangshi: { name: '殭屍', hp: 70, dmg: 11, speed: 2, sight: 9, range: 1.4, cd: 1.2, scale: 1.05, xp: 16, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]] },
  swordling: { name: '入魔劍修', hp: 48, dmg: 10, speed: 3.9, sight: 12, range: 1.7, cd: 0.9, scale: 1, xp: 18, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]], rare: 0.03 },
  talisman: { name: '符修', hp: 40, dmg: 10, speed: 2.4, sight: 13, range: 9, cd: 2.2, scale: 1, xp: 18, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]], rare: 0.03 },
  terracotta: { name: '兵俑', hp: 80, dmg: 12, speed: 2.2, sight: 10, range: 1.5, cd: 1.2, scale: 1.08, xp: 18, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]] },
  archer: { name: '亡國弓手', hp: 42, dmg: 10, speed: 2.5, sight: 14, range: 11, cd: 2.1, scale: 1, xp: 18, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]], rare: 0.03 },
  cavalry: { name: '鐵騎', hp: 150, dmg: 15, speed: 2.4, sight: 12, range: 1.7, cd: 1.5, scale: 1.35, xp: 40, drops: [['token', 3, 6, 0.8], ['iron_bar', 1, 3, 0.5], ['medkit', 1, 1, 0.1]], smash: 2, rare: 0.1, tier: 'big' },
  skeleton: { name: '骷髏兵', hp: 45, dmg: 9, speed: 2.6, sight: 10, range: 1.4, cd: 1, scale: 1, xp: 14, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]] },
  ghoul: { name: '食屍鬼', hp: 55, dmg: 10, speed: 4.1, sight: 11, range: 1.3, cd: 0.9, scale: 0.95, xp: 18, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]] },
  wraith: { name: '怨魂', hp: 40, dmg: 11, speed: 2.6, sight: 13, range: 8, cd: 2.2, scale: 1, xp: 20, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]], rare: 0.03 },
  frostbit: { name: '凍屍', hp: 105, dmg: 15, speed: 1.8, sight: 9, range: 1.4, cd: 1.3, scale: 1.05, xp: 20, drops: [['frost_core', 1, 1, 0.3], ['token', 1, 2, 0.35], ['cloth', 1, 2, 0.4]] },
  icefang: { name: '冰爪獵手', hp: 66, dmg: 13, speed: 4.2, sight: 12, range: 1.4, cd: 0.9, scale: 0.95, xp: 24, drops: [['frost_core', 1, 1, 0.35], ['token', 1, 3, 0.4], ['hide', 1, 2, 0.3]] },
  snowbeast: { name: '雪嶺巨獸', hp: 1150, dmg: 28, speed: 2.8, sight: 13, range: 2.4, cd: 1.6, scale: 1.8, xp: 320, drops: [['mark_might', 1, 1, 1], ['frost_core', 8, 12, 1], ['blueprint', 2, 3, 1], ['token', 24, 36, 1], ['hide', 5, 8, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5]], smash: 2.8, rare: 0.9, tier: 'boss' },
  frostling: { name: '霜裔戰士', hp: 72, dmg: 11, speed: 2.5, sight: 10, range: 1.5, cd: 1.1, scale: 1.05, xp: 18, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]] },
  cinder: { name: '燼裔獵手', hp: 46, dmg: 10, speed: 4, sight: 12, range: 1.4, cd: 0.9, scale: 0.95, xp: 18, drops: [['token', 1, 3, 0.4], ['cloth', 1, 2, 0.3], ['bandage', 1, 1, 0.12]], rare: 0.03 },
  golem: { name: '玄冰石像', hp: 170, dmg: 16, speed: 1.9, sight: 10, range: 1.8, cd: 1.6, scale: 1.45, xp: 42, drops: [['token', 3, 6, 0.8], ['iron_bar', 1, 3, 0.5], ['medkit', 1, 1, 0.1]], smash: 3, rare: 0.1, tier: 'big' },
  fallen: { name: '墮仙劍尊', hp: 560, dmg: 20, speed: 3.2, sight: 17, range: 2.1, cd: 1.2, scale: 1.35, xp: 240, drops: [['token', 10, 16, 1], ['medkit', 1, 2, 1], ['parts', 2, 4, 1]], rare: 0.5, tier: 'boss' },
  wargod: { name: '不死戰神', hp: 680, dmg: 24, speed: 2.7, sight: 17, range: 2.5, cd: 1.6, scale: 1.9, xp: 240, drops: [['token', 10, 16, 1], ['medkit', 1, 2, 1], ['parts', 2, 4, 1]], smash: 3, rare: 0.5, tier: 'boss' },
  lich: { name: '巫妖王', hp: 540, dmg: 19, speed: 2.4, sight: 17, range: 2, cd: 1.4, scale: 1.6, xp: 240, drops: [['token', 10, 16, 1], ['medkit', 1, 2, 1], ['parts', 2, 4, 1]], rare: 0.5, tier: 'boss' },
  pyro: { name: '炎龍', hp: 360, dmg: 19, speed: 2.8, sight: 18, range: 2.8, cd: 1.7, scale: 1.35, xp: 130, drops: [['token', 10, 16, 1], ['medkit', 1, 2, 1], ['parts', 2, 4, 1]], smash: 3, rare: 0.3, tier: 'boss' },
  cryo: { name: '霜龍', hp: 360, dmg: 18, speed: 2.5, sight: 18, range: 2.8, cd: 1.7, scale: 1.35, xp: 130, drops: [['token', 10, 16, 1], ['medkit', 1, 2, 1], ['parts', 2, 4, 1]], smash: 3, rare: 0.3, tier: 'boss' },
  finner: { name: '魚人', hp: 72, dmg: 13, speed: 3.4, sight: 11, range: 1.4, cd: 1, scale: 1.02, xp: 24, drops: [['token', 1, 3, 0.45], ['mackerel', 1, 2, 0.35], ['bait', 1, 2, 0.25], ['rope', 1, 2, 0.25], ['hide', 1, 1, 0.2]], rare: 0.03 },
  crab: { name: '鐵甲蟹', hp: 210, dmg: 19, speed: 1.9, sight: 9, range: 1.7, cd: 1.5, scale: 1.3, xp: 48, drops: [['token', 3, 6, 1], ['iron_bar', 1, 3, 0.6], ['scrap', 2, 4, 0.6], ['parts', 1, 2, 0.5]], smash: 2, rare: 0.12, tier: 'big' },
  jelly: { name: '毒水母', hp: 46, dmg: 12, speed: 1.8, sight: 13, range: 8.5, cd: 2.3, scale: 1, xp: 24, drops: [['token', 1, 3, 0.5], ['bait', 1, 3, 0.4], ['painkiller', 1, 1, 0.2], ['gunpowder', 1, 2, 0.2]] },
  pirate: { name: '溺斃的海盜', hp: 88, dmg: 15, speed: 3, sight: 11, range: 1.7, cd: 1, scale: 1.03, xp: 28, drops: [['token', 1, 4, 0.5], ['cloth', 1, 3, 0.35], ['rope', 1, 2, 0.3], ['gunpowder', 1, 2, 0.2]], rare: 0.03 },
  captain: { name: '幽靈船長', hp: 1450, dmg: 32, speed: 3.1, sight: 13, range: 2.2, cd: 1.3, scale: 1.55, xp: 350, drops: [['mark_tide', 1, 1, 1], ['treasure_map', 1, 1, 1], ['token', 30, 45, 1], ['blueprint', 2, 3, 1], ['parts', 5, 8, 1], ['cutlass', 1, 1, 0.2]], tier: 'boss' },
  kraken: { name: '深海巨妖', hp: 1350, dmg: 31, speed: 2.7, sight: 13, range: 2.4, cd: 1.6, scale: 1.9, xp: 330, drops: [['mark_tide', 1, 1, 1], ['blueprint', 3, 4, 1], ['token', 28, 42, 1], ['parts', 6, 9, 1], ['tuna', 1, 2, 1], ['adrenaline', 1, 2, 1], ['skill_book', 1, 1, 0.5], ['harpoon', 1, 1, 0.5]], smash: 2, rare: 1, tier: 'boss' },
  jester: { name: '跳跳丑', hp: 66, dmg: 14, speed: 4, sight: 12, range: 1.4, cd: 0.9, scale: 0.96, xp: 27, drops: [['token', 1, 4, 0.5], ['cloth', 1, 3, 0.4], ['soda', 1, 1, 0.15], ['gunpowder', 1, 2, 0.2]], rare: 0.03 },
  mirror: { name: '鏡中人', hp: 92, dmg: 17, speed: 3.2, sight: 8, range: 1.6, cd: 1, scale: 1, xp: 34, drops: [['token', 2, 5, 0.7], ['parts', 1, 2, 0.3], ['medkit', 1, 1, 0.08]], rare: 0.05 },
  ringmaster: { name: '面具團長', hp: 1500, dmg: 33, speed: 3, sight: 13, range: 2.3, cd: 1.4, scale: 1.6, xp: 370, drops: [['mark_mask', 1, 1, 1], ['blueprint', 3, 4, 1], ['token', 32, 46, 1], ['parts', 6, 9, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.5], ['mallet', 1, 1, 0.5]], smash: 2, rare: 1, tier: 'boss' },
  mutant: { name: '變異喪屍', hp: 105, dmg: 16, speed: 2.5, sight: 11, range: 1.6, cd: 1.1, scale: 1.05, xp: 36, drops: [['token', 2, 5, 0.6], ['scrap', 1, 3, 0.4], ['painkiller', 1, 1, 0.2], ['parts', 1, 1, 0.25]], rare: 0.05 },
  chimera: { name: '原型體・奇美拉', hp: 1750, dmg: 36, speed: 2.9, sight: 14, range: 2.6, cd: 1.5, scale: 1.9, xp: 420, drops: [['mark_gene', 1, 1, 1], ['blueprint', 3, 5, 1], ['token', 36, 52, 1], ['parts', 7, 10, 1], ['medkit', 2, 3, 1], ['adrenaline', 1, 2, 1], ['skill_book', 1, 1, 0.6], ['hazmat', 1, 1, 0.5]], smash: 2.5, rare: 1, tier: 'boss' },
  listener: { name: '盲聽者', hp: 118, dmg: 19, speed: 3.9, sight: 3.5, range: 1.6, cd: 1, scale: 1.05, xp: 38, drops: [['token', 2, 5, 0.6], ['cloth', 1, 2, 0.4], ['parts', 1, 1, 0.25], ['painkiller', 1, 1, 0.15]], rare: 0.05 },
  conductor: { name: '末班車長', hp: 1700, dmg: 35, speed: 3, sight: 11, range: 2.4, cd: 1.5, scale: 1.75, xp: 400, drops: [['mark_iron', 1, 1, 1], ['blueprint', 3, 5, 1], ['token', 34, 50, 1], ['parts', 6, 10, 1], ['medkit', 2, 3, 1], ['skill_book', 1, 1, 0.6], ['flashlight', 1, 1, 1]], smash: 2, rare: 1, tier: 'boss' },
  bloodlord: { name: '緋紅領主', hp: 1350, dmg: 28, speed: 3.2, sight: 40, range: 2.3, cd: 1.3, scale: 1.7, xp: 480, drops: [['blood_crystal', 6, 9, 1], ['token', 40, 60, 1], ['blueprint', 2, 4, 1], ['medkit', 1, 2, 1], ['skill_book', 1, 1, 0.6]], smash: 2.8, rare: 0.9, tier: 'boss' },
  roc: { name: '巨鷹王', hp: 2600, dmg: 30, speed: 4.7, sight: 14, range: 2.8, cd: 1.5, scale: 2.7, xp: 420, drops: [['raw_meat', 6, 10, 1], ['hide', 8, 14, 1], ['token', 30, 44, 1], ['topaz2', 1, 1, 0.5], ['skill_book', 1, 1, 0.5]], smash: 2, rare: 0.6, tier: 'boss' },
  wyrm: { name: '岩龍', hp: 3200, dmg: 36, speed: 4.5, sight: 14, range: 3, cd: 1.6, scale: 1.7, xp: 520, drops: [['raw_meat', 6, 10, 1], ['titan_ore', 3, 6, 1], ['token', 36, 52, 1], ['ruby2', 1, 1, 0.5], ['skill_book', 1, 1, 0.5]], smash: 3, rare: 0.6, tier: 'boss' },
  boar: { name: '山豬', hp: 70, dmg: 14, speed: 4.5, sight: 5, range: 1.4, cd: 1.3, scale: 1, xp: 14, drops: [['raw_meat', 3, 5, 1], ['hide', 1, 3, 1]] },
  rabbit: { name: '兔子', hp: 12, dmg: 0, speed: 5.4, sight: 8, range: 0, cd: 1, scale: 1, xp: 5, drops: [['raw_meat', 1, 1, 1], ['hide', 1, 1, 0.8]] },
  sika: { name: '花鹿', hp: 40, dmg: 0, speed: 5.1, sight: 10, range: 0, cd: 1, scale: 1, xp: 11, drops: [['raw_meat', 2, 4, 1], ['hide', 2, 3, 1], ['leather', 1, 1, 0.25]] },
  wolf: { name: '狼', hp: 50, dmg: 10, speed: 4.5, sight: 12, range: 1.4, cd: 1, scale: 1, xp: 18, drops: [['hide', 1, 3, 1], ['raw_meat', 1, 2, 0.8], ['leather', 1, 1, 0.35]] },
  leopard: { name: '花豹', hp: 95, dmg: 15, speed: 4.7, sight: 13, range: 1.5, cd: 0.95, scale: 1.05, xp: 40, drops: [['hide', 2, 4, 1], ['leather', 1, 3, 0.8], ['raw_meat', 2, 3, 1]] },
  hippo: { name: '河馬', hp: 420, dmg: 26, speed: 3, sight: 7, range: 2.3, cd: 1.7, scale: 1.2, xp: 95, drops: [['hide', 6, 9, 1], ['leather', 3, 5, 1], ['raw_meat', 5, 8, 1]], tier: 'big' },
  deer: { name: '鹿', hp: 30, dmg: 0, speed: 5, sight: 9, range: 0, cd: 1, scale: 1, xp: 8, drops: [['raw_meat', 2, 3, 1], ['hide', 1, 2, 1]] },
};

export const isBoss = (t: EnemyType) => ENEMIES[t].tier === 'boss';
/** 體型大或首領級：不易擊退、暈眩減半，不會被直接處決 */
export const isBig = (t: EnemyType) => !!ENEMIES[t].tier;
export interface LootTable { name: string; rolls: [number, number]; table: [ItemId, number, number, number][]; /** 必定出現 */ always?: ItemId; /** 必定出現的數量，預設 1 */ sure?: number }
/** table: [物品, 權重, 最少, 最多] */
export const LOOT: Record<BoxType, LootTable> = {
  cellar: { name: '地窖', rolls: [5, 6], always: 'token', table: [['token', 9, 8, 18], ['canned', 8, 3, 6], ['medkit', 6, 1, 2], ['parts', 7, 2, 5], ['ammo_9mm', 6, 10, 20], ['iron_bar', 7, 4, 9], ['blueprint', 4, 1, 2], ['skill_book', 3, 1, 1], ['home_scroll', 3, 1, 1], ['whetstone', 3, 1, 1], ['gene1', 1, 1, 1]] },
  // B2 軍械庫：武器架每個必有一把好武器，配件箱只放改造零件
  gunrack: { name: '特種武器架', rolls: [1, 1], table: [['rifle', 8, 1, 1], ['smg', 8, 1, 1], ['shotgun', 7, 1, 1], ['silver_blade', 5, 1, 1], ['titan_sword', 4, 1, 1], ['meteor_sword', 1, 1, 1], ['meteor_bow', 1, 1, 1], ['dragon_shotgun', 1, 1, 1], ['frost_smg', 1, 1, 1], ['judge_rifle', 1, 1, 1]] },
  hiderack: { name: '晾皮架', rolls: [2, 3], always: 'leather', table: [['leather', 9, 2, 4], ['hide', 10, 3, 6], ['rope', 6, 2, 4], ['jerky', 5, 1, 3], ['whetstone', 2, 1, 1], ['leather_cap', 1, 1, 1], ['leather_vest', 1, 1, 1], ['leather_gloves', 1, 1, 1], ['boots', 1, 1, 1], ['leather_belt', 1, 1, 1], ['leather_pants', 1, 1, 1], ['hide_cloak', 1, 1, 1]] },
  modcase: { name: '改造零件箱', rolls: [3, 4], table: [['scope', 8, 1, 1], ['silencer', 8, 1, 1], ['ext_mag', 8, 1, 1], ['whetstone', 8, 1, 1], ['parts', 7, 3, 6], ['blueprint', 4, 1, 2], ['titan_bar', 3, 1, 3], ['gene1', 7, 1, 1]] },
  vault: { name: '礦工寶庫', rolls: [4, 5], always: 'token', table: [['token', 10, 12, 26], ['silver_bar', 8, 2, 5], ['titan_bar', 6, 1, 3], ['meteor_ore', 4, 1, 4], ['dynamite', 8, 2, 4], ['skill_book', 3, 1, 1], ['blueprint', 4, 1, 2], ['topaz2', 2, 1, 1], ['ruby2', 2, 1, 1], ['sapphire2', 2, 1, 1]] },
  minecart: { name: '礦車', rolls: [3, 4], table: [['iron_ore', 9, 3, 7], ['copper_ore', 10, 3, 7], ['silver_ore', 5, 1, 3], ['charcoal', 7, 2, 5], ['gunpowder', 6, 2, 4], ['token', 6, 3, 8], ['parts', 5, 1, 3], ['grenade', 3, 1, 2], ['iron_bar', 4, 1, 3], ['topaz1', 1, 1, 1], ['ruby1', 1, 1, 1]] },
  crate: { name: '木箱', rolls: [2, 4], table: [['molotov', 2, 1, 1], ['token', 6, 1, 4], ['cloth', 10, 1, 3], ['rope', 8, 1, 3], ['canned', 8, 1, 2], ['water', 8, 1, 2], ['scrap', 9, 1, 3], ['tape', 5, 1, 2], ['bandage', 6, 1, 2], ['seeds', 5, 1, 2], ['empty_bottle', 5, 1, 2], ['nails', 5, 3, 8]] },
  cabinet: { name: '置物櫃', rolls: [2, 4], table: [['token', 6, 2, 5], ['canned', 9, 1, 2], ['soda', 9, 1, 2], ['cloth', 7, 2, 4], ['tape', 7, 1, 2], ['scrap', 8, 2, 4], ['bandage', 7, 1, 2], ['parts', 4, 1, 2], ['gunpowder', 4, 1, 3], ['medkit', 2, 1, 1]] },
  fueldrum: { name: '油桶', rolls: [1, 1], always: 'gasoline', table: [['gasoline', 10, 1, 3], ['scrap', 5, 1, 3], ['cloth', 3, 1, 2]] },
  car: { name: '廢棄車輛', rolls: [2, 3], table: [['gasoline', 5, 1, 1], ['token', 4, 1, 4], ['scrap', 14, 2, 5], ['parts', 6, 1, 2], ['tape', 7, 1, 2], ['soda', 6, 1, 2], ['cloth', 5, 1, 3], ['nails', 5, 4, 10]] },
  medcab: { name: '藥櫃', rolls: [2, 3], table: [['splint', 7, 1, 2], ['antidote', 6, 1, 2], ['token', 3, 1, 3], ['bandage', 12, 1, 3], ['alcohol', 10, 1, 2], ['painkiller', 9, 1, 2], ['medkit', 5, 1, 1], ['adrenaline', 2, 1, 1], ['medic_cap', 1, 1, 1], ['medic_coat', 1, 1, 1], ['medic_gloves', 1, 1, 1], ['medic_shoes', 1, 1, 1], ['medic_belt', 1, 1, 1], ['medic_pants', 1, 1, 1]] },
  pharma: { name: '管制藥櫃', rolls: [3, 4], table: [['antidote', 6, 1, 3], ['splint', 5, 1, 3], ['token', 5, 3, 7], ['medkit', 10, 1, 2], ['adrenaline', 6, 1, 2], ['painkiller', 8, 1, 3], ['alcohol', 6, 2, 3], ['bandage', 5, 2, 4], ['medic_cap', 2, 1, 1], ['medic_coat', 2, 1, 1], ['medic_gloves', 2, 1, 1], ['medic_shoes', 2, 1, 1], ['medic_belt', 2, 1, 1], ['medic_pants', 2, 1, 1], ['gene1', 1, 1, 1]] },
  sickbed: { name: '病床', rolls: [1, 2], table: [['splint', 4, 1, 1], ['cloth', 11, 2, 4], ['bandage', 9, 1, 2], ['painkiller', 5, 1, 1], ['water', 5, 1, 1], ['alcohol', 3, 1, 1]] },
  skillchest: { name: '技能書寶箱', rolls: [2, 3], always: 'skill_book', table: [['token', 9, 8, 15], ['parts', 8, 2, 4], ['medkit', 5, 1, 1], ['adrenaline', 4, 1, 1], ['ammo_9mm', 7, 10, 20], ['ammo_rifle', 5, 5, 10], ['shell', 5, 4, 8]] },
  stash: { name: '藏匿箱', rolls: [4, 5], table: [['token', 9, 6, 12], ['parts', 9, 2, 4], ['iron_bar', 8, 4, 8], ['medkit', 7, 1, 2], ['ammo_9mm', 8, 12, 24], ['ammo_rifle', 5, 5, 10], ['whetstone', 3, 1, 1], ['scope', 2, 1, 1], ['silencer', 2, 1, 1], ['ext_mag', 2, 1, 1], ['skill_book', 2, 1, 1], ['machete', 4, 1, 1], ['pistol', 3, 1, 1], ['bow', 2, 1, 1], ['rifle', 1, 1, 1]] },
  armory: { name: '武器櫃', rolls: [2, 3], table: [['grenade', 5, 2, 4], ['ammo_9mm', 9, 12, 24], ['ammo_rifle', 8, 6, 12], ['shell', 7, 6, 12], ['pistol', 4, 1, 1], ['shotgun', 3, 1, 1], ['smg', 3, 1, 1], ['rifle', 2, 1, 1], ['machete', 2, 1, 1], ['scope', 2, 1, 1], ['silencer', 2, 1, 1], ['ext_mag', 2, 1, 1], ['tactical_bag', 1, 1, 1]] },
  safe: { name: '指揮官保險箱', rolls: [2, 3], always: 'keycard', sure: 2, table: [['token', 9, 10, 20], ['parts', 7, 3, 5], ['medkit', 5, 1, 2], ['adrenaline', 4, 1, 1], ['whetstone', 4, 1, 1], ['ammo_rifle', 5, 6, 12]] },
  vending: { name: '販賣機', rolls: [2, 3], table: [['soda', 12, 1, 3], ['water', 10, 1, 3], ['canned', 6, 1, 2], ['token', 9, 3, 8], ['empty_bottle', 3, 1, 3]] },
  luggage: { name: '遺失行李', rolls: [2, 4], table: [['decoy', 4, 1, 1], ['cloth', 9, 2, 5], ['token', 7, 3, 9], ['bandage', 6, 1, 2], ['tape', 6, 1, 3], ['soda', 5, 1, 2], ['parts', 4, 1, 2], ['painkiller', 4, 1, 2], ['headlamp', 3, 1, 1], ['large_bag', 1, 1, 1]] },
  jewel: { name: '珠寶櫃', rolls: [1, 2], always: 'token', table: [['token', 12, 12, 26], ['parts', 5, 2, 3], ['iron_bar', 4, 2, 4], ['whetstone', 1, 1, 1]] },
  rack: { name: '服飾架', rolls: [1, 3], table: [['cloth', 12, 3, 7], ['leather', 7, 1, 4], ['sneakers', 3, 1, 1], ['fur_cap', 2, 1, 1], ['fur_coat', 2, 1, 1], ['cloth_cloak', 2, 1, 1], ['leather_belt', 2, 1, 1], ['leather_pants', 2, 1, 1], ['boots', 2, 1, 1], ['combat_gloves', 1, 1, 1]] },
  evidence: { name: '證物箱', rolls: [2, 4], table: [['molotov', 5, 1, 3], ['grenade', 3, 1, 2], ['token', 8, 5, 14], ['ammo_9mm', 9, 10, 22], ['shell', 6, 4, 9], ['gunpowder', 6, 2, 5], ['parts', 7, 2, 4], ['adrenaline', 3, 1, 1], ['pistol', 4, 1, 1], ['shotgun', 2, 1, 1], ['silencer', 2, 1, 1], ['ext_mag', 2, 1, 1], ['riot_shield', 3, 1, 1], ['swat_vest', 1, 1, 1]] },
  airdrop: { name: '空投補給', rolls: [5, 7], table: [['ammo_9mm', 10, 15, 30], ['ammo_rifle', 7, 8, 15], ['shell', 7, 8, 15], ['medkit', 9, 1, 2], ['adrenaline', 5, 1, 2], ['parts', 9, 3, 6], ['canned', 6, 2, 4], ['blueprint', 5, 1, 2], ['smg', 2, 1, 1], ['rifle', 2, 1, 1], ['shotgun', 2, 1, 1], ['scope', 2, 1, 1], ['ext_mag', 2, 1, 1], ['skill_book', 2, 1, 1], ['tactical_bag', 1, 1, 1]] },
  warchest: { name: '掠奪者物資箱', rolls: [4, 6], always: 'token', table: [['molotov', 5, 2, 4], ['grenade', 4, 1, 3], ['token', 12, 10, 22], ['ammo_9mm', 9, 12, 24], ['shell', 6, 6, 12], ['iron_bar', 7, 4, 8], ['parts', 7, 2, 5], ['medkit', 6, 1, 1], ['gunpowder', 6, 3, 6], ['blueprint', 4, 1, 1], ['pistol', 4, 1, 1], ['shotgun', 2, 1, 1], ['machete', 3, 1, 1], ['whetstone', 2, 1, 1], ['silencer', 2, 1, 1]] },
  relicbox: { name: '異界寶箱', rolls: [3, 4], always: 'token', table: [['token', 10, 8, 18], ['medkit', 8, 1, 1], ['parts', 7, 2, 4], ['iron_bar', 6, 3, 6], ['ammo_9mm', 6, 10, 20], ['ammo_rifle', 5, 5, 10], ['shell', 5, 5, 10], ['adrenaline', 4, 1, 1], ['blueprint', 4, 1, 1], ['skill_book', 2, 1, 1], ['whetstone', 2, 1, 1]] },
  icebox: { name: '漁獲冷藏箱', rolls: [2, 3], table: [['mackerel', 11, 1, 3], ['squid', 8, 1, 2], ['grouper', 5, 1, 2], ['tuna', 1, 1, 1], ['bait', 6, 2, 4], ['token', 5, 2, 6], ['water', 4, 1, 2], ['rope', 4, 1, 3]] },
  seachest: { name: '船長寶箱', rolls: [3, 4], always: 'token', table: [['treasure_map', 2, 1, 1], ['token', 10, 12, 24], ['parts', 7, 2, 5], ['iron_bar', 6, 3, 6], ['medkit', 5, 1, 2], ['ammo_rifle', 5, 5, 10], ['shell', 5, 5, 10], ['blueprint', 4, 1, 1], ['whetstone', 2, 1, 1], ['harpoon', 4, 1, 1], ['deep_rod', 3, 1, 1]] },
  prizebox: { name: '獎品箱', rolls: [3, 4], always: 'token', table: [['token', 10, 10, 22], ['mallet', 3, 1, 1], ['grenade', 4, 1, 3], ['decoy', 5, 1, 2], ['soda', 6, 1, 3], ['cloth', 5, 2, 5], ['parts', 6, 2, 4], ['shell', 5, 5, 10], ['blueprint', 3, 1, 1], ['medkit', 4, 1, 1], ['skill_book', 1, 1, 1]] },
  giftbox: { name: '節慶禮物箱', rolls: [3, 4], always: 'token', table: [['token', 10, 6, 14], ['medkit', 5, 1, 1], ['parts', 6, 2, 4], ['soda', 6, 1, 3], ['bread', 5, 1, 2], ['ammo_9mm', 6, 8, 16], ['shell', 5, 4, 8], ['iron_bar', 5, 2, 5], ['decoy', 4, 1, 2], ['blueprint', 3, 1, 1], ['seeds', 5, 3, 6], ['skill_book', 1, 1, 1]] },
  specimen: { name: '標本櫃', rolls: [3, 4], table: [['painkiller', 8, 1, 3], ['medkit', 7, 1, 1], ['adrenaline', 4, 1, 1], ['alcohol', 7, 2, 4], ['token', 7, 5, 12], ['parts', 6, 2, 4], ['gas_mask', 2, 1, 1], ['hazmat', 2, 1, 1], ['blueprint', 3, 1, 1], ['ammo_rifle', 4, 4, 9], ['gene1', 2, 1, 1]] },
  labsafe: { name: '主管保險櫃', rolls: [2, 3], always: 'lab_card', table: [['token', 9, 12, 22], ['parts', 7, 3, 5], ['medkit', 5, 1, 2], ['blueprint', 4, 1, 1], ['whetstone', 3, 1, 1]] },
  wreckbox: { name: '沉船寶箱', rolls: [3, 5], always: 'token', table: [['token', 10, 10, 22], ['treasure_map', 3, 1, 1], ['cutlass', 1, 1, 1], ['grenade', 5, 1, 3], ['blueprint', 3, 1, 1], ['iron_bar', 6, 3, 7], ['parts', 6, 2, 4], ['medkit', 5, 1, 2], ['alcohol', 6, 2, 4], ['shell', 5, 5, 10], ['whetstone', 2, 1, 1]] },
  military: { name: '軍用箱', rolls: [3, 5], table: [['grenade', 4, 1, 3], ['decoy', 2, 1, 2], ['token', 6, 4, 9], ['ammo_9mm', 12, 8, 18], ['shell', 6, 4, 8], ['parts', 9, 2, 4], ['medkit', 6, 1, 1], ['gunpowder', 7, 2, 4], ['ammo_rifle', 4, 3, 7], ['pistol', 3, 1, 1], ['smg', 1, 1, 1], ['shotgun', 1, 1, 1], ['rifle', 1, 1, 1], ['machete', 2, 1, 1], ['helmet', 2, 1, 1], ['iron_bar', 7, 2, 5]] },
};

/** 拆解空箱得到的材料：[物品, 最少, 最多] */
export const SALVAGE: Record<BoxType, [ItemId, number, number][]> = {
  cellar: [['plank', 3, 5], ['nails', 3, 6]],
  gunrack: [['iron_bar', 3, 5], ['parts', 1, 2]],
  hiderack: [['wood', 3, 5], ['rope', 1, 2]],
  modcase: [['scrap', 3, 6], ['parts', 1, 2]],
  vault: [['iron_bar', 2, 4], ['plank', 2, 4]],
  minecart: [['scrap', 4, 7], ['iron_bar', 1, 2]],
  crate: [['wood', 2, 4], ['nails', 2, 5]],
  cabinet: [['scrap', 2, 4], ['nails', 2, 4]],
  fueldrum: [['scrap', 4, 7]],
  car: [['scrap', 5, 9], ['parts', 1, 2]],
  military: [['scrap', 3, 5], ['iron_bar', 1, 2]],
  stash: [['plank', 2, 4], ['nails', 4, 8]],
  medcab: [['scrap', 2, 3], ['nails', 1, 3]],
  pharma: [['scrap', 3, 5], ['nails', 2, 4]],
  sickbed: [['scrap', 2, 4], ['cloth', 2, 4]],
  armory: [['scrap', 4, 6], ['iron_bar', 1, 3]],
  safe: [['iron_bar', 3, 5], ['parts', 1, 2]],
  vending: [['scrap', 4, 7], ['parts', 1, 2]],
  luggage: [['cloth', 1, 3], ['leather', 1, 1]],
  jewel: [['plank', 1, 3], ['scrap', 2, 3]],
  rack: [['scrap', 1, 3], ['cloth', 1, 3]],
  evidence: [['scrap', 3, 5], ['nails', 2, 5]],
  airdrop: [['plank', 3, 5], ['cloth', 4, 8], ['rope', 2, 4]],
  warchest: [['scrap', 3, 5], ['iron_bar', 1, 2]],
  relicbox: [['plank', 2, 4], ['iron_bar', 1, 3]],
  icebox: [['scrap', 2, 4], ['cloth', 1, 2]],
  prizebox: [['plank', 2, 4], ['cloth', 1, 3]],
  giftbox: [['plank', 1, 3], ['cloth', 2, 4]],
  specimen: [['scrap', 3, 5], ['nails', 2, 4]],
  labsafe: [['iron_bar', 3, 5], ['parts', 1, 2]],
  wreckbox: [['plank', 3, 6], ['nails', 4, 8]],
  seachest: [['plank', 2, 4], ['iron_bar', 1, 3]],
  skillchest: [['plank', 2, 4], ['iron_bar', 1, 3]],
};
