import type { ItemId } from './items.ts';
import { item } from './items.ts';
import { giveItem } from './inventory.ts';
import { rollGem } from './gem.ts';
import { armorVal, FORGE_DMG } from './forge.ts';
import { questDay } from './quests.ts';
import type { QuestEvent } from './quests.ts';
import { GRADE_IDS } from './realm.ts';
import type { RealmGrade } from './realm.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot, stock } from './stock.ts';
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
export interface Job { id: string; rank: number; kind: JobKind; name: string; text: string; goals: Goal[]; items: [ItemId, number][]; /** 升級考核 */ exam?: true }
export interface JobState { id: string; prog: number[] }
export interface Adv { rank: number; /** 升等後完成的同級以上委託 */ pts: number; done: number[]; credit: number; day: number; board: string[]; list: JobState[] }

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
export const ALL_JOBS: Job[] = [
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
/** 各等級委託的代幣與經驗；機密委託多四成 */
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
/** 輪迴：保留證件與信用，進行中的委託歸零 */
export const keepAdv = (a: Adv): Adv => ({ ...a, done: [...a.done], day: 0, board: [], list: [] });

export const bestWeapon = (s: SaveData) => Math.max(0, ...[...s.inv, ...s.equip].map((x) => { const w = x && item(x.id).weapon; return w ? w.dmg * (1 + (x.u ?? 0) * FORGE_DMG) * (w.ammo && w.ammo !== 'arrow' ? 3 : 1) : 0; }));
export const armorSum = (s: SaveData) => s.equip.reduce((a, x) => a + (x ? armorVal(x) : 0), 0);
export const hasMate = (s: SaveData) => (!!s.pet && s.pet.mode === 'follow' && s.pet.food > 0 && s.time >= s.pet.downUntil) || s.crew.some((w) => w.out && !w.trip);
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
export interface Prize { gross: number; fee: number; token: number; xp: number; items: [ItemId, number][] }
export function prizeOf(a: Adv, j: Job): Prize {
  const p = PAY[j.rank], m = j.kind === 'secret' ? 1.4 : 1, gross = j.exam ? 0 : Math.round(p.token * m), fee = Math.round(gross * feeOf(a));
  const curio = j.exam || j.rank < 2 ? 0 : j.rank < 4 ? 1 : j.rank < 6 ? 2 : 3;
  return { gross, fee, token: gross - fee, xp: Math.round(p.xp * m), items: j.exam ? GIFTS[j.rank + 1] : [...j.items, ...(curio ? [['curio', curio] as [ItemId, number]] : [])] };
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
  const add = (rank: number, n: number) => { const pool = ALL_JOBS.filter((j) => j.rank === rank && !j.exam && !have.has(j.id) && !out.includes(j.id)); while (n-- > 0 && pool.length) out.push(pool.splice(Math.floor(R() * pool.length), 1)[0].id); };
  add(r, r === 6 || r === 0 ? 5 : 4); if (r < 6) add(r + 1, 1); if (r) add(r - 1, 1); if (out.length < BOARD && r) add(r - 1, BOARD - out.length);
  a.board = out;
}
/** 每天 06:00 換告示板；已接下的委託完全不受影響。有更換時回傳 true */
export function refreshBoard(s: SaveData): boolean {
  const day = questDay(s.time); if (s.adv.day === day) return false;
  s.adv.day = day; draw(s, day); return true;
}
/** 不能接這件委託的原因 */
export function jobLock(s: SaveData, id: string): string | null {
  const a = s.adv, j = jobOf(id);
  if (a.list.length >= limitOf(a)) return a.credit < CREDIT.low ? '信用過低，一次只能接 1 件' : `同時最多接 ${limitOf(a)} 件`;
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
export const quitCost = (j: Job) => (j.exam ? 0 : Math.ceil(PAY[j.rank].token * QUIT_FEE));
const credit = (a: Adv, n: number) => { a.credit = Math.max(0, Math.min(CREDIT.max, a.credit + n)); };
/** 放棄委託：付違約金並扣信用；付不出來就多扣信用。考核可以無償重來 */
export function quitJob(s: SaveData, k: number): { paid: number; credit: number } | string {
  const a = s.adv, st = a.list[k]; if (!st) return '沒有這件委託';
  const j = jobOf(st.id), cost = quitCost(j), was = a.credit; a.list.splice(k, 1);
  if (j.exam) return { paid: 0, credit: 0 };
  const broke = stock(s, 'token') < cost; if (!broke) pay(s, { token: cost });
  credit(a, CREDIT.quit + (broke ? CREDIT.broke : 0)); return { paid: broke ? 0 : cost, credit: a.credit - was };
}
/** 交件；經驗由呼叫端給予 */
export function finishJob(s: SaveData, k: number): { job: Job; prize: Prize; up?: number } | string {
  const a = s.adv, st = a.list[k]; if (!st || !jobReady(s, st)) return '委託尚未完成';
  const job = jobOf(st.id), prize = prizeOf(a, job), undo = snapshot(s), cost: Record<string, number> = {};
  for (const g of job.goals) if (g.k === 'bring') cost[g.id] = g.n;
  if (Object.keys(cost).length) pay(s, cost);
  for (const [id, n] of [['token', prize.token] as [ItemId, number], ...prize.items]) if (n && giveItem(s, id, n)) { undo(); return '背包已滿'; }
  a.list.splice(a.list.indexOf(st), 1);
  if (job.exam) { a.rank = job.rank + 1; a.pts = 0; credit(a, CREDIT.over); draw(s, questDay(s.time)); return { job, prize, up: a.rank }; }
  a.done[job.rank]++; s.quests.total++; if (job.rank >= a.rank) a.pts++;
  credit(a, job.rank > a.rank ? CREDIT.over : CREDIT.done); return { job, prize };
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
export const ODDS = [[0, 0], [0, 0], [0.27, 0.03], [0.33, 0.05], [0.39, 0.09], [0.44, 0.14], [0.48, 0.22]];
export function appraise(s: SaveData, r: () => number = Math.random): { id: ItemId; n: number; grade: number } | string {
  const a = s.adv; if (a.rank < JUDGE.rank) return `${RANKS[JUDGE.rank]} 級冒險者才有鑑定權`;
  if (stock(s, 'curio') < 1) return '沒有未鑑定遺物'; if (stock(s, 'token') < JUDGE.fee) return '代幣不足';
  const x = r(), [rare, epic] = ODDS[a.rank], grade = x < epic ? 2 : x < epic + rare ? 1 : 0, [k, m] = LOTS[grade][Math.floor(r() * LOTS[grade].length)];
  const id = k === 'gem' ? rollGem(m, r) : k, n = k === 'gem' ? 1 : m, undo = snapshot(s); pay(s, { curio: 1, token: JUDGE.fee });
  if (giveItem(s, id, n)) { undo(); return '背包已滿'; }
  return { id, n, grade };
}

export function validAdv(x: unknown): boolean {
  const a = x as Adv, int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (typeof a !== 'object' || a === null || !int(a.rank, 0, 6) || !int(a.pts, 0, 1e6) || !int(a.credit, 0, CREDIT.max) || !int(a.day, 0, 1e7)) return false;
  if (!Array.isArray(a.done) || a.done.length !== 7 || !a.done.every((n) => int(n, 0, 1e6))) return false;
  if (!Array.isArray(a.board) || a.board.length > BOARD || !a.board.every((id) => BY.has(id) && !jobOf(id).exam) || !Array.isArray(a.list) || a.list.length > 7) return false;
  return new Set(a.list.map((q) => q?.id)).size === a.list.length && a.list.every((q) => typeof q === 'object' && q !== null && BY.has(q.id) && Array.isArray(q.prog) && q.prog.length === jobOf(q.id).goals.length && q.prog.every((n, i) => int(n, 0, jobOf(q.id).goals[i].n)));
}
