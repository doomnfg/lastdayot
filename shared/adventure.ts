import { bondBonus, closeTo, HEART_OFF, heartsOf } from './bond.ts';
import { usedToday, useToday } from './village.ts';
import type { ItemId } from './items.ts';
import { item } from './items.ts';
import { giveItem } from './inventory.ts';
import { rollGem } from './gem.ts';
import { armorVal, FORGE_DMG } from './forge.ts';
import { questDay } from './quests.ts';
import type { QuestEvent } from './quests.ts';
import { GRADE_IDS } from './realm.ts';
import type { RealmGrade } from './realm.ts';
import { jobPts, rollWeek, hired } from './rivals.ts';
import { SAGA_STEPS, sagaPerk, validSaga } from './saga.ts';
import type { SagaPerk, SagaState } from './saga.ts';
import { validOwn } from './merit.ts';
import { validUrgent } from './urgent.ts';
import type { Urgent } from './urgent.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot, stock } from './stock.ts';
import { rollTome, TOME_PITY } from './tomes.ts';
import { foeName } from './world.ts';
import { rng } from './worldgen.ts';
import { ZONE_IDS, ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/**
 * 冒險者公會：在河谷村接委託、交件、升等。
 * 委託內容是固定的表格，存檔只記代號與進度；接下的委託放在 list，每日換單只動 board。
 */
export const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'] as const;
export const RANK_COLOR = ['#a9a39a', '#8fc47a', '#5fb8d8', '#6f8ff0', '#b77af0', '#f0a03a', '#ff5a5a'];
export type JobKind = 'hunt' | 'supply' | 'explore' | 'secret';
export const KINDS: Record<JobKind, { icon: string; name: string }> = { hunt: { icon: '⚔️', name: '討伐' }, supply: { icon: '📦', name: '採集・護送' }, explore: { icon: '🧭', name: '探索・調查' }, secret: { icon: '🔏', name: '特殊・機密' } };
export type Goal = { n: number } & (
  | { k: 'bring'; id: ItemId } | { k: 'kill'; t: EnemyType[]; what?: string } | { k: 'search'; z: ZoneId } | { k: 'mail'; z: ZoneId } | { k: 'escort' }
  | { k: 'maze'; d: number } | { k: 'realm'; g: RealmGrade } | { k: 'horde' } | { k: 'siege' } | { k: 'bounty' });
export interface Job { id: string; rank: number; kind: JobKind; name: string; text: string; goals: Goal[]; items: [ItemId, number][]; /** 升級考核 */ exam?: true; /** 連鎖劇情的第幾條、第幾段 */ saga?: [number, number] }
export interface JobState { id: string; prog: number[] }
export interface Adv { rank: number; /** 升等後完成的同級以上委託 */ pts: number; done: number[]; credit: number; day: number; board: string[]; list: JobState[];
  /** 功勳與在公會商店換到的東西 */ merit?: number; own?: string[]; /** 連鎖劇情的進度 */ saga?: SagaState[]; /** 今天被其他隊伍接走的委託 */ taken?: { id: string; team: number }[];
  /** 本週積分（r 為週初的證件等級）與上週名次 */ week?: { n: number; r: number; pts: number }; last?: { place: number; merit: number }; /** 雇來同行的隊伍 */ hire?: { team: number; until: number }; /** 緊急委託 */ urgent?: Urgent }

const kill = (n: number, ...t: EnemyType[]): Goal => ({ k: 'kill', t, n }), big = (n: number, what: string, ...t: EnemyType[]): Goal => ({ k: 'kill', t, n, what });
const bring = (id: ItemId, n: number): Goal => ({ k: 'bring', id, n }), search = (z: ZoneId, n: number): Goal => ({ k: 'search', z, n }), mail = (z: ZoneId): Goal => ({ k: 'mail', z, n: 1 });
const maze = (d: number, n: number): Goal => ({ k: 'maze', d, n }), realm = (g: RealmGrade, n = 1): Goal => ({ k: 'realm', g, n }), escort = (n: number): Goal => ({ k: 'escort', n });
type Row = [kind: JobKind, name: string, text: string, goals: Goal[], items: [ItemId, number][]];
const LORDS: EnemyType[] = ['boss', 'titan', 'butcher', 'clown', 'foreman', 'warden', 'kraken', 'ringmaster', 'chimera', 'conductor', 'snowbeast', 'captain'];
const JOBS: Row[][] = [
  [ // F
    ['hunt', '清出一條路', '樹林步道又被遊蕩者占了，採莓果的人不敢去。', [kill(8, 'walker')], [['bandage', 3]]],
    ['hunt', '餐桌上的鹿肉', '酒館的鍋子空了三天，先獵幾頭鹿吧。', [kill(3, 'deer', 'sika')], [['water', 3]]],
    ['hunt', '菜園的不速之客', '野兔和山豬把菜苗啃光了。', [kill(4, 'rabbit', 'boar')], [['seeds', 5]]],
    ['supply', '柴火過冬', '村公所的柴房見底，任何木頭都收。', [bring('wood', 30)], [['nails', 12]]],
    ['supply', '補牆石料', '北面的圍牆缺了一角。', [bring('stone', 30)], [['tape', 2]]],
    ['supply', '繃帶籌備', '診所每天都在洗舊繃帶，布料越多越好。', [bring('cloth', 8), bring('fiber', 15)], [['bandage', 4]]],
    ['explore', '林間家書', '有戶人家躲在松樹林不肯搬，家人託你送信。', [mail('forest')], [['canned', 3]]],
    ['explore', '採石場的工具', '撤離時丟下的工具箱，能找多少是多少。', [search('quarry', 5)], [['scrap', 8]]],
    ['explore', '失物招領', '有人把背包掉在樹林裡，翻翻附近的箱子。', [search('forest', 4)], [['arrow', 12]]],
  ],
  [ // E
    ['hunt', '夜裡的腳步聲', '跑得快的那種又出現了，巡邏隊追不上。', [kill(6, 'runner')], [['ammo_9mm', 15]]],
    ['hunt', '會爆的那種', '別讓腫脹者靠近水源。', [kill(3, 'bloater')], [['painkiller', 2]]],
    ['hunt', '狼群', '草原邊的牧人一晚少了五隻羊。', [kill(6, 'wolf')], [['leather', 4]]],
    ['supply', '獵裝訂單', '裁縫要趕一批外套，獸皮不能有洞。', [bring('hide', 8)], [['leather', 4]]],
    ['supply', '木工行的急件', '屋頂漏水的季節，木板永遠不夠。', [bring('plank', 20), bring('nails', 20)], [['tape', 4]]],
    ['supply', '巡邏隊的便當', '三天份的熟食，肉要烤透。', [bring('cooked_meat', 10)], [['medkit', 1]]],
    ['explore', '採石場的回信', '石匠說只要信送到，酬勞好談。', [mail('quarry')], [['iron_bar', 5]]],
    ['explore', '獵人小屋', '草原上的獵人小屋斷了聯絡，去看看留下什麼。', [search('savanna', 5)], [['jerky', 4]]],
    ['explore', '加油站盤點', '確認加油站還剩多少物資，順便帶點回來。', [search('gas', 6)], [['gunpowder', 6]]],
  ],
  [ // D
    ['hunt', '護士長的點名', '醫院走廊還有人在巡房，只是已經不是活人。', [kill(10, 'nurse')], [['medkit', 2]]],
    ['hunt', '礦坑除蟲', '礦道口每天爬出更多爬行者。', [kill(10, 'crawler', 'rat')], [['iron_bar', 8]]],
    ['hunt', '拆牆的傢伙', '破牆者只要一隻就能讓整面木牆報銷。', [big(2, '破牆者或巨屍', 'breaker', 'brute')], [['ammo_rifle', 10]]],
    ['supply', '返鄉路', '有一家人要回老家，路上需要人看著。', [escort(1)], [['canned', 6]]],
    ['supply', '鐵匠的大單', '馬卡斯接了一筆大單，鐵錠缺口很大。', [bring('iron_bar', 20)], [['repair_kit', 2]]],
    ['supply', '診所備藥', '酒精與草藥，一樣都不能少。', [bring('alcohol', 5), bring('bandage', 8)], [['adrenaline', 1]]],
    ['explore', '失蹤的醫師', '最後一次聯絡是在醫院二樓。', [search('hospital_2f', 8)], [['medkit', 2]]],
    ['explore', '病房來信', '醫院裡還有人撐著，把藥單和信一起帶去。', [mail('hospital')], [['painkiller', 3]]],
    ['explore', '迷宮初勘', '公會想知道地下迷宮的前幾層變成什麼樣子。', [maze(2, 3)], [['home_scroll', 1]]],
  ],
  [ // C
    ['hunt', '洞穴之主', '洞穴深處有東西在呼吸，聲音連村口都聽得到。', [kill(1, 'boss')], [['parts', 6]]],
    ['hunt', '軍靴聲', '基地的士兵還照著生前的路線巡邏。', [kill(14, 'soldier')], [['ammo_rifle', 20]]],
    ['hunt', '假人會動', '購物中心的櫥窗每天都換了姿勢。', [kill(10, 'mannequin')], [['cloth', 15]]],
    ['supply', '雙程護送', '兩批人、兩段路，不能只顧一邊。', [escort(2)], [['medkit', 3]]],
    ['supply', '發電機零件', '村裡的發電機快撐不住了。', [bring('parts', 12), bring('copper_bar', 6)], [['blueprint', 1]]],
    ['explore', '地鐵失聯', '拾荒隊進了地鐵站就沒再出來，找找他們的補給。', [search('subway', 10), kill(8, 'rat')], [['headlamp', 1]]],
    ['explore', '迷宮測繪', '畫出第 6 層以下的路線圖。', [maze(6, 4)], [['home_scroll', 2]]],
    ['explore', '門後的世界', '關掉一座異世界傳送門，等級不限。', [realm('D')], [['rift_shard', 1]]],
    ['secret', '沉默的貨單', '村長不願說是誰的委託：軍火庫的帳要對上，知情的士兵不能留。', [search('base', 8), kill(6, 'soldier')], [['blueprint', 2]]],
  ],
  [ // B
    ['hunt', '典獄長', '監獄的廣播還在點名，讓它停下來。', [kill(1, 'warden')], [['blueprint', 2]]],
    ['hunt', '隧道屠夫', '月台上的血跡每天都是新的。', [kill(1, 'butcher')], [['skill_book', 1]]],
    ['hunt', '礦脈爭奪', '鑽頭督工占住了最好的礦脈。', [kill(1, 'foreman'), kill(8, 'miner')], [['silver_bar', 6]]],
    ['supply', '鈦合金補給', '前線要鈦，越快越好。', [bring('titan_bar', 6)], [['blueprint', 3]]],
    ['supply', '商隊季', '這個月有三支隊伍要過，一支都不能少。', [escort(3)], [['adrenaline', 3]]],
    ['explore', '漁港燈塔', '燈塔半夜會亮，但那裡早就沒有電。', [search('harbor', 12), kill(8, 'finner')], [['parts', 10]]],
    ['explore', '迷宮中層', '第 12 層以下從來沒有完整的紀錄。', [maze(12, 5)], [['gene1', 1]]],
    ['explore', '異界考察', '至少通關一座 C 級以上的傳送門，把見聞帶回來。', [realm('C')], [['rift_shard', 2]]],
    ['secret', '跨聚落交涉', '兩個聚落為了物資翻臉。送上信與禮物，再幫忙守一次村子。', [mail('prison'), bring('medkit', 4), { k: 'siege', n: 1 }], [['skill_book', 1]]],
    ['secret', '地下懸賞', '有人匿名出錢，要三個有名號的目標消失。', [{ k: 'bounty', n: 3 }], [['hunter_badge', 5]]],
  ],
  [ // A
    ['hunt', '深海巨影', '出海的船沒有一艘回來。', [kill(1, 'kraken')], [['blueprint', 4]]],
    ['hunt', '零號實驗體', '軍事基地最底層的門從裡面被打開了。', [kill(1, 'titan'), kill(12, 'soldier')], [['gene1', 1]]],
    ['hunt', '末班車', '隧道裡有列車進站，但鐵軌早就斷了。', [kill(1, 'conductor'), kill(10, 'listener')], [['skill_book', 2]]],
    ['supply', '重裝車隊', '載著全村過冬物資的車隊，四趟都要到。', [escort(4)], [['rift_shard', 3]]],
    ['supply', '戰備金庫', '議會要求囤一批貴重金屬。', [bring('silver_bar', 12), bring('titan_bar', 10)], [['meteor_bar', 2]]],
    ['explore', '研究所檔案', '找出疫情初期的紀錄，別驚動裡面的東西。', [search('institute', 15), kill(10, 'mutant')], [['gene2', 1]]],
    ['explore', '迷宮深層', '第 20 層以下，公會只收得到遺物。', [maze(20, 6)], [['adrenaline', 4]]],
    ['explore', '高階異界', '通關一座 B 級以上的傳送門。', [realm('B')], [['rift_shard', 3]]],
    ['secret', '議會密令', '消息指出屍潮有人引導。守住兩波，再從研究所帶回證據。', [{ k: 'horde', n: 2 }, search('institute', 8)], [['blueprint', 5]]],
    ['secret', '沒有名字的委託', '信封裡只有一張名單。', [{ k: 'bounty', n: 5 }, kill(6, 'raider', 'gunner')], [['hunter_badge', 10]]],
  ],
  [ // S
    ['hunt', '首領肅清', '公會長親自圈出五個名字。', [big(5, '各地首領', ...LORDS)], [['gene2', 1]]],
    ['hunt', '原型體', '研究所的奇美拉不只一隻，確認牠真的死了兩次。', [kill(2, 'chimera')], [['gene3', 1]]],
    ['hunt', '魔潮', '這次不是一波，是三波。', [{ k: 'horde', n: 3 }, kill(120, 'walker', 'runner', 'bloater', 'brute')], [['meteor_bar', 3]]],
    ['supply', '隕鐵計畫', '馬卡斯想打一把能留給後人的刀。', [bring('meteor_bar', 4), bring('titan_bar', 15)], [['gene2', 1]]],
    ['supply', '議會車隊', '議員本人在車上，路線不公開。', [escort(5), kill(10, 'raider', 'gunner')], [['skill_book', 4]]],
    ['explore', '深淵測繪', '第 30 層以下，走過的人屈指可數。', [maze(30, 6)], [['gene3', 1]]],
    ['explore', '關上兩扇門', '兩座 A 級以上的傳送門，一座都不能留。', [realm('A', 2)], [['rift_shard', 5]]],
    ['secret', '異界主的使者', '通關 S 級傳送門，把對方的回答帶回來。', [realm('S')], [['meteor_bar', 4]]],
    ['secret', '最後的防線', '村子、避難所、名單上的人，全部都要顧到。', [{ k: 'siege', n: 2 }, { k: 'horde', n: 2 }, { k: 'bounty', n: 4 }], [['gene3', 1]]],
  ],
];
const EXAMS: [name: string, text: string, goals: Goal[]][] = [
  ['考核：入門', '證明你能照顧自己，也能照顧別人。', [kill(10, 'walker'), bring('bandage', 3)]],
  ['考核：獨行', '一個人進採石場，再一個人回來。', [search('quarry', 6), kill(8, 'runner')]],
  ['考核：膽識', '破牆者或巨屍，挑兩隻打倒。', [big(2, '破牆者或巨屍', 'breaker', 'brute'), search('gas', 10)]],
  ['考核：深入', '打倒洞穴之主，再走進迷宮第 5 層以下。', [kill(1, 'boss'), maze(5, 3)]],
  ['考核：獨當一面', '兩個地區首領，以及一座 C 級以上的傳送門。', [big(2, '各地首領', ...LORDS), realm('C')]],
  ['考核：傳說', '三個首領、迷宮第 15 層以下、一座 B 級以上的傳送門。', [big(3, '各地首領', ...LORDS), maze(15, 4), realm('B')]],
];
/** 連鎖劇情：三段機密委託，第三段之前要選邊站，結局長期影響村莊 */
type Part = [name: string, text: string, goals: Goal[], items: [ItemId, number][]];
export interface SagaSide { name: string; say: string; job: Part; end: string; perk: SagaPerk; gain: string; color: string }
export interface Saga { name: string; icon: string; rank: number; who: string; intro: string; steps: [Part, Part]; ask: string; sides: [SagaSide, SagaSide] }
export const SAGAS: Saga[] = [
  { name: '溫硯的舊帳', icon: '🔍', rank: 2, who: '鑑定師溫硯', intro: '溫硯把門關上，壓低聲音：「有人拿著我十年前開的鑑定書來找我。問題是，那張是假的。」',
    steps: [['假的鑑定書', '先把流到外面的贗品找回來，最後一批在醫院被當成捐贈品收走。', [search('hospital', 6), bring('cloth', 6)], [['medkit', 2]]], ['買家的名字', '贗品的買家躲在加油站一帶，身邊養著一群東西。', [search('gas', 8), big(2, '破牆者或巨屍', 'breaker', 'brute')], [['blueprint', 2]]]],
    ask: '買家當年因為那張假鑑定書賠上全部家當。溫硯說，那是為了替女兒換藥。證據在你手上。',
    sides: [
      { name: '替溫硯保密', say: '「我欠你的，不只一張鑑定書。」', job: ['燒掉的帳本', '把剩下的帳本一起處理掉，再湊一份補償送回去。', [bring('parts', 8), bring('medkit', 2), kill(8, 'runner')], [['curio', 2]]], end: '帳本在爐子裡燒了一夜。溫硯沒有道謝，只是從此不再向你收錢。', perk: 'judge', gain: '鑑定不再收費', color: '#7a5fb0' },
      { name: '公開真相', say: '「也好。說謊久了，連自己都會看走眼。」', job: ['重新鑑定', '把村裡所有舊鑑定重做一遍，需要樣本，也需要有人維持秩序。', [search('forest', 6), search('quarry', 6), kill(10, 'walker')], [['curio', 2]]], end: '溫硯在公會門口站了一整天，向每個人道歉。那之後，沒有一件東西能騙過那雙眼睛。', perk: 'truth', gain: '鑑定出珍稀與傳世的機率提高', color: '#d8c27a' },
    ] },
  { name: '議會密令', icon: '📜', rank: 3, who: '蒙面的信使', intro: '信使遞來蓋著議會印的信：「河谷村裡有人把巡邏路線賣給掠奪者。查清楚，不要聲張。」',
    steps: [['消失的巡邏隊', '第三巡邏隊上週沒回來，最後的訊號在採石場。', [search('quarry', 8), kill(12, 'walker', 'runner')], [['ammo_rifle', 15]]], ['交易地點', '線索指向軍事基地，去看看是誰在那裡接頭。', [search('base', 8), kill(8, 'soldier')], [['blueprint', 2]]]],
    ask: '賣消息的是雜貨商的弟弟。他說掠奪者抓了他的孩子。議會要名單，村民還不知道。',
    sides: [
      { name: '把名單交給議會', say: '「議會不會忘記你的配合。」', job: ['押送', '人犯與證物要平安送出河谷，路上不會太平。', [escort(1), bring('ammo_rifle', 20)], [['skill_book', 1]]], end: '人被帶走了。隔天早上，兩名議會衛兵站上村子的圍牆，說會一直留下來。', perk: 'guards', gain: '村莊防衛戰多 2 名弓手', color: '#3a5f8a' },
      { name: '告訴村民，去救孩子', say: '「我以為會被趕出去……謝謝你們。」', job: ['商場裡的孩子', '掠奪者把孩子關在廢棄購物中心，村民替你湊了藥品。', [search('mall', 8), kill(10, 'mannequin')], [['skill_book', 1]]], end: '孩子騎在你肩上回村。雜貨商把店門打開，說以後誰來都算便宜一點。', perk: 'shops', gain: '村莊商店價格再 −6%', color: '#5f9a4a' },
    ] },
  { name: '消失的第七小隊', icon: '🕯️', rank: 5, who: '公會長', intro: '公會長把七塊名牌排在桌上：「我當年帶的隊。六塊是我撿回來的，第七塊昨天自己出現在門口。」',
    steps: [['第七塊名牌', '順著名牌上的泥土找，那是地下迷宮深處才有的顏色。', [maze(15, 5), search('subway', 8)], [['rift_shard', 2]]], ['還在執行的命令', '研究所裡有人用小隊的暗號敲牆。', [search('institute', 10), kill(10, 'mutant')], [['gene1', 1]]]],
    ask: '第七人還活著，也不算活著。他守在門後，不讓裡面的東西出來，已經守了九年。',
    sides: [
      { name: '接替他，讓他休息', say: '「……終於等到換班了。」', job: ['換班', '清掉門後的東西，他才能真正離開。', [kill(1, 'chimera'), kill(8, 'mutant')], [['gene2', 1]]], end: '他走出研究所，在陽光下坐了很久。公會的老隊伍聽說這件事，都說跟你出門不談價錢。', perk: 'mates', gain: '雇用冒險者隊伍半價', color: '#c8a04a' },
      { name: '留下補給，讓他守完', say: '「告訴隊長，第七小隊沒有逃。」', job: ['最後的補給', '他需要能再撐九年的東西。', [bring('titan_bar', 8), bring('medkit', 6), realm('C')], [['gene2', 1]]], end: '門關上了。公會長把第七塊名牌掛在大廳正中央，下面刻著：仍在執勤。', perk: 'honor', gain: '所有委託的金幣酬勞 +10%', color: '#b0483a' },
    ] },
];
/** 第三段依立場分成 a、b */
export const sagaJob = (i: number, step: number, side?: 0 | 1) => `s${i}_${step}${step === SAGA_STEPS - 1 ? (side ? 'b' : 'a') : ''}`;
const sagaJobs = (): Job[] => SAGAS.flatMap((g, i) => [...g.steps, g.sides[0].job, g.sides[1].job].map(([name, text, goals, items], k): Job => { const step = Math.min(k, SAGA_STEPS - 1); return { id: sagaJob(i, step, k === 3 ? 1 : 0), rank: g.rank, kind: 'secret', name, text, goals, items, saga: [i, step] }; }));
export const ALL_JOBS: Job[] = [
  ...sagaJobs(),
  ...JOBS.flatMap((l, rank) => l.map(([kind, name, text, goals, items], i): Job => ({ id: `${RANKS[rank]}${i}`, rank, kind, name, text, goals, items }))),
  ...EXAMS.map(([name, text, goals], rank): Job => ({ id: `x${rank}`, rank, kind: 'secret', name, text, goals, items: [], exam: true })),
];
const BY = new Map(ALL_JOBS.map((j) => [j.id, j]));
export const jobOf = (id: string): Job => BY.get(id)!;

/** 接該等級委託的門檻：weapon 為單發傷害，槍械以 3 倍計算；mate：要帶夥伴 */
export const GATE: { lv: number; armor: number; weapon: number; mate?: true }[] = [
  { lv: 1, armor: 0, weapon: 0 }, { lv: 3, armor: 0, weapon: 0 }, { lv: 6, armor: 20, weapon: 20 }, { lv: 10, armor: 38, weapon: 24 }, { lv: 15, armor: 52, weapon: 34 }, { lv: 21, armor: 64, weapon: 42, mate: true }, { lv: 28, armor: 80, weapon: 50, mate: true },
];
/** 升到下一級需要完成幾件同級以上的委託 */
export const NEED = [3, 4, 5, 6, 7, 8];
/** 各等級委託的金幣與經驗；機密委託多四成 */
export const PAY = [{ token: 8, xp: 45 }, { token: 14, xp: 100 }, { token: 24, xp: 210 }, { token: 42, xp: 400 }, { token: 68, xp: 700 }, { token: 105, xp: 1150 }, { token: 160, xp: 1900 }];
/** 依證件等級的公會抽成與同時可接件數 */
export const FEE = [0.2, 0.18, 0.16, 0.14, 0.12, 0.09, 0.05], LIMIT = [3, 3, 4, 4, 5, 5, 6];
export const CREDIT = { start: 60, max: 100, done: 3, over: 5, quit: -12, broke: -8, /** 可越級接高一級 */ trust: 80, /** 觀察名單 */ low: 30 };
/** 放棄委託的違約金比例 */
export const QUIT_FEE = 0.3;
/** 升到該等級時的賀禮 */
export const GIFTS: [ItemId, number][][] = [
  [], [['token', 20], ['medkit', 2]], [['token', 40], ['blueprint', 2], ['curio', 1]], [['token', 70], ['skill_book', 1], ['curio', 2]], [['token', 110], ['rift_shard', 3], ['curio', 3]], [['token', 170], ['gene2', 1], ['curio', 4]], [['token', 260], ['gene3', 1], ['curio', 6]],
];
const EMPTY = () => RANKS.map(() => 0);
export const newAdv = (): Adv => ({ rank: 0, pts: 0, done: EMPTY(), credit: CREDIT.start, day: 0, board: [], list: [] });
/** 舊存檔依先前完成的每日任務給起始等級 */
export const advFrom = (total: number): Adv => ({ ...newAdv(), rank: total >= 60 ? 2 : total >= 20 ? 1 : 0 });
/** 輪迴：保留證件、信用、功勳、商店換到的東西與連鎖劇情，進行中的委託歸零 */
export const keepAdv = ({ taken: _t, week: _w, last: _l, hire: _h, urgent: _u, ...a }: Adv): Adv => ({ ...a, done: [...a.done], day: 0, board: [], list: [] });

export const bestWeapon = (s: SaveData) => Math.max(0, ...[...s.inv, ...s.equip].map((x) => { const w = x && item(x.id).weapon; return w ? w.dmg * (1 + (x.u ?? 0) * FORGE_DMG) * (w.ammo && w.ammo !== 'arrow' ? 3 : 1) : 0; }));
export const armorSum = (s: SaveData) => s.equip.reduce((a, x) => a + (x ? armorVal(x) : 0), 0);
export const hasMate = (s: SaveData) => (!!s.pet && s.pet.mode === 'follow' && s.pet.food > 0 && s.time >= s.pet.downUntil) || s.crew.some((w) => w.out && !w.trip) || !!hired(s);
/** 還沒達到的裝備與等級條件 */
export function gateMiss(s: SaveData, rank: number): string[] {
  const g = GATE[rank], out: string[] = [];
  if (s.player.level < g.lv) out.push(`等級 ${g.lv}`);
  if (armorSum(s) < g.armor) out.push(`穿戴防禦 ${g.armor}（目前 ${Math.floor(armorSum(s))}）`);
  if (bestWeapon(s) < g.weapon) out.push(`攜帶武器傷害 ${g.weapon}（目前 ${Math.floor(bestWeapon(s))}）`);
  if (g.mate && !hasMate(s)) out.push('寵物或夥伴同行');
  return out;
}
export const feeOf = (a: Adv) => FEE[a.rank] * (a.credit < CREDIT.low ? 2 : 1);
export const limitOf = (a: Adv) => (a.credit < CREDIT.low ? 1 : LIMIT[a.rank]);
/** 一般委託佔用的件數；考核與連鎖劇情不算 */
export const busy = (a: Adv) => a.list.filter((x) => { const j = jobOf(x.id); return !j.exam && !j.saga; }).length;
/** 完成後得到的功勳 */
export const meritOf = (j: Job) => (j.exam ? 10 * (j.rank + 1) : Math.round((j.rank + 1) * (j.saga ? 5 : j.kind === 'secret' ? 3 : 2)));
export interface Prize { merit: number; gross: number; fee: number; token: number; xp: number; items: [ItemId, number][] }
/** more：公會長信物的加成 */
export function prizeOf(a: Adv, j: Job, more = 0): Prize {
  const p = PAY[j.rank], m = j.kind === 'secret' ? 1.4 : 1, gross = j.exam ? 0 : Math.round(p.token * m * (sagaPerk({ adv: a }, 'honor') ? 1.1 : 1)), fee = Math.round(gross * feeOf(a));
  const curio = j.exam || j.rank < 2 ? 0 : j.rank < 4 ? 1 : j.rank < 6 ? 2 : 3;
  return { merit: Math.round(meritOf(j) * (1 + more)), gross, fee, token: gross - fee, xp: Math.round(p.xp * m * (1 + more)), items: j.exam ? GIFTS[j.rank + 1] : [...j.items, ...(curio ? [['curio', curio] as [ItemId, number]] : [])] };
}

const place = (z: ZoneId) => ZONES[z].name.replace(' 1F', '');
export function goalName(g: Goal): string {
  switch (g.k) {
    case 'bring': return `交付${item(g.id).name}`;
    case 'kill': return `打倒${g.what ?? g.t.map((t) => foeName(t)).join('或')}`;
    case 'search': return `在${place(g.z)}搜刮箱子`;
    case 'mail': return `送信到${place(g.z)}`;
    case 'escort': return '完成護送';
    case 'maze': return `在迷宮往下走到第 ${g.d} 層或更深`;
    case 'realm': return `通關 ${g.g} 級${g.g === 'S' ? '' : '以上'}傳送門`;
    case 'horde': return '在避難所守住屍潮';
    case 'siege': return '守住河谷村';
    case 'bounty': return '完成懸賞';
  }
}
export function goalHint(g: Goal): string {
  if (g.k === 'escort') return '在村公所接護送';
  if (g.k === 'siege') return '向村長發起防衛戰，或村莊遇襲時支援';
  if (g.k !== 'kill') return '';
  const z = ZONE_IDS.filter((id) => g.t.some((t) => ZONES[id].enemies[t])).map(place);
  return z.length ? `出沒：${[...new Set(z)].slice(0, 4).join('、')}${z.length > 4 ? '等' : ''}` : g.t.includes('raider') ? '出沒：護送途中與隨機事件' : '';
}
export const progOf = (s: SaveData, st: JobState) => jobOf(st.id).goals.map((g, i) => Math.min(g.n, g.k === 'bring' ? stock(s, g.id) : st.prog[i]));
export const jobReady = (s: SaveData, st: JobState) => { const p = progOf(s, st); return jobOf(st.id).goals.every((g, i) => p[i] >= g.n); };

const BOARD = 6;
/** 告示板用的等級：不會超過目前角色等級能接的 */
const seat = (s: SaveData) => { let r = s.adv.rank; while (r > 0 && GATE[r].lv > s.player.level) r--; return r; };
function draw(s: SaveData, day: number) {
  const a = s.adv, R = rng(day * 7919 + a.rank * 131 + a.done.reduce((x, y) => x + y, 0) * 17 + 3), r = seat(s), have = new Set(a.list.map((x) => x.id)), out: string[] = [];
  const add = (rank: number, n: number) => { const pool = ALL_JOBS.filter((j) => j.rank === rank && !j.exam && !j.saga && !have.has(j.id) && !out.includes(j.id)); while (n-- > 0 && pool.length) out.push(pool.splice(Math.floor(R() * pool.length), 1)[0].id); };
  add(r, r === 6 || r === 0 ? 5 : 4); if (r < 6) add(r + 1, 1); if (r) add(r - 1, 1); if (out.length < BOARD && r) add(r - 1, BOARD - out.length);
  a.board = out;
}
/** 每天 06:00 換告示板；已接下的委託完全不受影響。有更換時回傳 true */
export function refreshBoard(s: SaveData): boolean {
  const day = questDay(s.time); if (s.adv.day === day) return false;
  s.adv.day = day; delete s.adv.taken; draw(s, day); rollWeek(s.adv, day); return true;
}
/** 公會長三顆心：每天可以整面換一次，已接下的不受影響 */
export const swapLock = (s: SaveData): string | null => (!closeTo(s, 'master') ? '公會長三顆心後開放' : usedToday(s, 'advswap') ? '今天換過了' : null);
export function swapBoard(s: SaveData): string | null { const why = swapLock(s); if (why) return why; const was = s.adv.board.join(); for (let k = 1; k < 6 && (k === 1 || s.adv.board.join() === was); k++) draw(s, s.adv.day + 100003 * k); useToday(s, 'advswap'); return null; }
/** 不能接這件委託的原因 */
export function jobLock(s: SaveData, id: string): string | null {
  const a = s.adv, j = jobOf(id);
  if (busy(a) >= limitOf(a)) return a.credit < CREDIT.low ? '信用過低，一次只能接 1 件' : `同時最多接 ${limitOf(a)} 件`;
  if (j.rank > a.rank + 1) return `需要 ${RANKS[j.rank - 1]} 級以上的冒險者之證`;
  if (j.rank > a.rank && a.credit < CREDIT.trust) return `越級承接需要信用 ${CREDIT.trust}`;
  const miss = gateMiss(s, j.rank); return miss.length ? `需要${miss.join('、')}` : null;
}
const start = (id: string): JobState => ({ id, prog: jobOf(id).goals.map(() => 0) });
export function takeJob(s: SaveData, id: string): string | null {
  const a = s.adv; if (!a.board.includes(id)) return '這件委託已經不在告示板上';
  const why = jobLock(s, id); if (why) return why;
  a.board = a.board.filter((x) => x !== id); a.list.push(start(id)); return null;
}
/** 升級考核的狀態；null 表示可以報名 */
export function examLock(s: SaveData): string | null {
  const a = s.adv; if (a.rank >= 6) return '已經是最高等級';
  if (a.list.some((x) => jobOf(x.id).exam)) return '考核進行中';
  if (a.pts < NEED[a.rank]) return `還要完成 ${NEED[a.rank] - a.pts} 件 ${RANKS[a.rank]} 級以上的委託`;
  if (s.player.level < GATE[a.rank + 1].lv) return `需要等級 ${GATE[a.rank + 1].lv}`;
  return null;
}
/** 考核不佔用一般委託的件數 */
export function takeExam(s: SaveData): string | null { const why = examLock(s); if (why) return why; s.adv.list.unshift(start(`x${s.adv.rank}`)); return null; }
// ---------- 連鎖劇情 ----------
export const sagaAt = (a: Adv, i: number): SagaState => a.saga?.[i] ?? { step: 0 };
/** 目前要接的那一段；要先選立場或已完成時為 null */
export function sagaNext(a: Adv, i: number): string | null { const q = sagaAt(a, i); return q.step >= SAGA_STEPS || (q.step === SAGA_STEPS - 1 && q.side === undefined) ? null : sagaJob(i, q.step, q.side); }
export function sagaLock(s: SaveData, i: number): string | null {
  const a = s.adv, g = SAGAS[i], id = g && sagaNext(a, i); if (!g) return '沒有這段劇情';
  if (a.rank < g.rank) return `${RANKS[g.rank]} 級開放`;
  if (!id) return sagaAt(a, i).step >= SAGA_STEPS ? '已完成' : '先決定立場';
  return a.list.some((x) => x.id === id) ? '進行中' : null;
}
export function takeSaga(s: SaveData, i: number): string | null { const why = sagaLock(s, i); if (why) return why; s.adv.list.unshift(start(sagaNext(s.adv, i)!)); return null; }
/** 選邊站；選了就不能改 */
export function pickSide(s: SaveData, i: number, side: 0 | 1): string | null {
  const a = s.adv, q = sagaAt(a, i); if (!SAGAS[i] || q.step !== SAGA_STEPS - 1 || q.side !== undefined) return '現在不能選擇';
  a.saga = SAGAS.map((_, k) => ({ ...sagaAt(a, k) })); a.saga[i].side = side; return null;
}
export const quitCost = (j: Job) => (j.exam || j.saga ? 0 : Math.ceil(PAY[j.rank].token * QUIT_FEE));
const credit = (a: Adv, n: number) => { a.credit = Math.max(0, Math.min(CREDIT.max, a.credit + n)); };
/** 放棄委託：付違約金並扣信用；付不出來就多扣信用。考核與連鎖劇情可以無償重來 */
export function quitJob(s: SaveData, k: number): { paid: number; credit: number } | string {
  const a = s.adv, st = a.list[k]; if (!st) return '沒有這件委託';
  const j = jobOf(st.id), cost = quitCost(j), was = a.credit; a.list.splice(k, 1);
  if (j.exam || j.saga) return { paid: 0, credit: 0 };
  const broke = stock(s, 'token') < cost; if (!broke) pay(s, { token: cost });
  credit(a, CREDIT.quit + (broke ? CREDIT.broke : 0)); return { paid: broke ? 0 : cost, credit: a.credit - was };
}
/** 交件；經驗由呼叫端給予 */
export function finishJob(s: SaveData, k: number): { job: Job; prize: Prize; up?: number; /** 連鎖劇情的結局 */ end?: SagaSide } | string {
  const a = s.adv, st = a.list[k]; if (!st || !jobReady(s, st)) return '委託尚未完成';
  const job = jobOf(st.id), prize = prizeOf(a, job, bondBonus(s, 'guild')), undo = snapshot(s), cost: Record<string, number> = {};
  for (const g of job.goals) if (g.k === 'bring') cost[g.id] = g.n;
  if (Object.keys(cost).length) pay(s, cost);
  for (const [id, n] of [['token', prize.token] as [ItemId, number], ...prize.items]) if (n && giveItem(s, id, n)) { undo(); return '背包已滿'; }
  a.list.splice(a.list.indexOf(st), 1); a.merit = (a.merit ?? 0) + prize.merit; if (a.week) a.week.pts += jobPts(job.rank);
  if (job.exam) { a.rank = job.rank + 1; a.pts = 0; credit(a, CREDIT.over); draw(s, questDay(s.time)); return { job, prize, up: a.rank }; }
  a.done[job.rank]++; s.quests.total++; if (job.rank >= a.rank) a.pts++;
  credit(a, job.rank > a.rank ? CREDIT.over : CREDIT.done);
  if (job.saga) { const [i, k] = job.saga; a.saga = SAGAS.map((_, n) => ({ ...sagaAt(a, n) })); a.saga[i].step = k + 1; if (k + 1 >= SAGA_STEPS) return { job, prize, end: SAGAS[i].sides[a.saga[i].side ?? 0] }; }
  return { job, prize };
}
export type JobEvent = QuestEvent | { k: 'escort' } | { k: 'maze'; d: number } | { k: 'realm'; g: RealmGrade } | { k: 'horde' } | { k: 'siege' } | { k: 'bounty' };
function hits(g: Goal, e: JobEvent): boolean {
  if (g.k !== e.k) return false;
  if (g.k === 'kill') return g.t.includes((e as { t: EnemyType }).t);
  if (g.k === 'search' || g.k === 'mail') return g.z === (e as { z?: ZoneId }).z;
  if (g.k === 'maze') return (e as { d: number }).d >= g.d;
  if (g.k === 'realm') return GRADE_IDS.indexOf((e as { g: RealmGrade }).g) >= GRADE_IDS.indexOf(g.g);
  return true;
}
/** 推進已接下的委託；回傳有進展的項目 */
export function jobEvent(s: SaveData, e: JobEvent): { name: string; text: string; full: boolean }[] {
  return s.adv.list.flatMap((st) => { const j = jobOf(st.id); return j.goals.flatMap((g, i) => {
    if (!hits(g, e) || st.prog[i] >= g.n) return [];
    st.prog[i]++; return [{ name: j.name, text: `${goalName(g)} ${st.prog[i]}/${g.n}`, full: jobReady(s, st) }];
  }); });
}
/** 這個地區還有信沒送到 */
export const letterTo = (s: SaveData, z: ZoneId) => s.adv.list.some((st) => jobOf(st.id).goals.some((g, i) => g.k === 'mail' && g.z === z && st.prog[i] < 1));

// ---------- 鑑定 ----------
export const JUDGE = { rank: 2, fee: 8 };
type Lot = [ItemId | 'gem', number];
const LOTS: Lot[][] = [
  [['gem', 5], ['parts', 5], ['blueprint', 1], ['medkit', 2], ['silver_bar', 3]],
  [['gem', 16], ['skill_book', 1], ['rift_shard', 2], ['gene1', 1], ['blueprint', 3], ['titan_bar', 4]],
  [['gem', 34], ['gene2', 1], ['gene3', 1], ['meteor_bar', 3], ['skill_book', 3], ['rift_shard', 5]],
];
export const GRADE = ['尋常', '珍稀', '傳世'];
/** 依證件等級的珍稀與傳世機率 */
const RAW = [[0, 0], [0, 0], [0.27, 0.03], [0.33, 0.05], [0.39, 0.09], [0.44, 0.14], [0.48, 0.22]];
/** 連鎖劇情「公開真相」後，珍稀與傳世更常見；「替溫硯保密」後不收鑑定費 */
export const oddsOf = (s: SaveData): [number, number] => { const [r, e] = RAW[s.adv.rank], k = sagaPerk(s, 'truth') ? 1.25 : 1; return [r * k, e * k]; };
export const judgeFee = (s: SaveData) => (sagaPerk(s, 'judge') ? 0 : Math.ceil(JUDGE.fee * (closeTo(s, 'judge') ? 0.5 : 1) * (1 - heartsOf(s, 'judge') * HEART_OFF)));
export function appraise(s: SaveData, r: () => number = Math.random): { id: ItemId; n: number; grade: number } | string {
  const a = s.adv; if (a.rank < JUDGE.rank) return `${RANKS[JUDGE.rank]} 級冒險者才有鑑定權`;
  if (stock(s, 'curio') < 1) return '沒有未鑑定遺物'; if (stock(s, 'token') < judgeFee(s)) return '金幣不足';
  const x = r(), [rare, epic] = oddsOf(s), grade = x < epic ? 2 : x < epic + rare ? 1 : 0, [k, m] = LOTS[grade][Math.floor(r() * LOTS[grade].length)];
  const undo = snapshot(s), book = rollTome(s, { curio: true }, (t) => stock(s, t) > 0, r), id = book ?? (k === 'gem' ? rollGem(m, r) : k), n = book || k === 'gem' ? 1 : m; pay(s, judgeFee(s) ? { curio: 1, token: judgeFee(s) } : { curio: 1 });
  if (giveItem(s, id, n)) { undo(); if (book) (s.acad!.miss ??= {})[book] = TOME_PITY.curio - 1; return '背包已滿'; }
  return { id, n, grade: book ? 2 : grade };
}

export function validAdv(x: unknown): boolean {
  const a = x as Adv, int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (typeof a !== 'object' || a === null || !int(a.rank, 0, 6) || !int(a.pts, 0, 1e6) || !int(a.credit, 0, CREDIT.max) || !int(a.day, 0, 1e7)) return false;
  if (!Array.isArray(a.done) || a.done.length !== 7 || !a.done.every((n) => int(n, 0, 1e6))) return false;
  if (!Array.isArray(a.board) || a.board.length > BOARD || !a.board.every((id) => BY.has(id) && !jobOf(id).exam && !jobOf(id).saga) || !Array.isArray(a.list) || a.list.length > 12) return false;
  if (!(a.merit === undefined || int(a.merit, 0, 1e7)) || !validOwn(a.own) || !validSaga(a.saga, SAGAS.length) || !validUrgent(a.urgent)) return false;
  if (a.taken !== undefined && !(Array.isArray(a.taken) && a.taken.length <= 4 && a.taken.every((t) => t && (t.id === '' || BY.has(t.id)) && int(t.team, 0, 3)))) return false;
  if (a.week !== undefined && !(int(a.week?.n, 0, 1e6) && int(a.week.r, 0, 6) && int(a.week.pts, 0, 1e7))) return false;
  if (a.last !== undefined && !(int(a.last?.place, 1, 9) && int(a.last.merit, 0, 999))) return false;
  if (a.hire !== undefined && !(int(a.hire?.team, 0, 3) && int(a.hire.until, 0, 1e10))) return false;
  return new Set(a.list.map((q) => q?.id)).size === a.list.length && a.list.every((q) => typeof q === 'object' && q !== null && BY.has(q.id) && Array.isArray(q.prog) && q.prog.length === jobOf(q.id).goals.length && q.prog.every((n, i) => int(n, 0, jobOf(q.id).goals[i].n)));
}
