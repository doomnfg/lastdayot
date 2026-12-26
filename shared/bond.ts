import { foeName } from './world.ts';
import { chenHome } from './after.ts';
import { giveItem } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { questDay } from './quests.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { canPay, pay, snapshot, stock } from './stock.ts';
import type { EnemyType } from './zones.ts';

/** 好感度：聊天、送禮與個人委託 */
export type BondId = 'chief' | 'store' | 'smith' | 'clinic' | 'tavern' | 'giver' | 'chen';
export interface Errand { name: string; text: string; bring?: Cost; kill?: [EnemyType, number]; done: string; token: number; item: [ItemId, number] }
export interface BondDef {
  name: string; icon: string; love: ItemId[]; like: ItemId[]; /** 每升一顆心多一句，共 6 句 */ lines: string[]; tasks: [Errand, Errand];
  /** 三顆心開放的每日交易 */ deal: { id: ItemId; n: number; price: number };
  /** 五顆心的信物，永久加成 */ keep: { name: string; stat: string; v: number; text: string };
}
export const BONDS: Record<BondId, BondDef> = {
  chief: { name: '村長・老周', icon: '👴', love: ['stew', 'cooked_fish'], like: ['brick', 'plank', 'canned', 'carrot'],
    lines: ['外地人？進來可以，別惹事。', '你又來了。村裡的孩子開始學你走路的樣子。', '以前我是小學校長，現在也是，只是學生變少了。', '每晚我都點一次名。最怕的不是有人缺席，是我漸漸習慣有人缺席。', '我兒子和你差不多大。他出去找藥，那是第一年冬天。', '如果哪天我不在了，這串鑰匙給你。別急著推辭。'],
    tasks: [{ name: '教室的屋頂', text: '教室漏水，孩子們上課要撐傘。', bring: { plank: 12, nails: 20 }, done: '「今天的課是『晴天』。」老周說，自己笑了很久。', token: 15, item: ['skill_book', 1] },
      { name: '第一年冬天', text: '獵人說，採石場的奔跑者裡，有一隻穿著我兒子的外套。', kill: ['runner', 8], done: '老周把外套洗乾淨，摺好，放在教室最前排的椅子上。', token: 30, item: ['skill_book', 1] }],
    deal: { id: 'blueprint', n: 1, price: 18 }, keep: { name: '校長的哨子', stat: 'xp', v: 0.06, text: '獲得的經驗 +6%' } },
  store: { name: '雜貨商・阿滿', icon: '🧕', love: ['jerky', 'soda'], like: ['cloth', 'tape', 'canned', 'berries'],
    lines: ['看看不用錢，摸了就要買喔。', '老客人啦，今天的繃帶我幫你多留一卷。', '我這人就是愛算帳，算著算著就不怕了。', '你知道嗎，末日前我開的是花店。', '那些花的種子，我一直留著。總會有人想買花的。', '你來的時候我都沒在算帳。這句話你自己想。'],
    tasks: [{ name: '補貨路線', text: '進貨的人被尖叫者嚇得不敢走。幫我清一清吧。', kill: ['screamer', 2], done: '阿滿多塞了一包糖給你：「這個不記帳。」', token: 15, item: ['parts', 4] },
      { name: '花店', text: '我想在店門口種一排花，還缺土和種子。', bring: { seeds: 12, stone: 15, wood: 10 }, done: '第二天，雜貨店門口站了好多人。沒有人買東西，都只是看。', token: 25, item: ['medkit', 3] }],
    deal: { id: 'repair_kit', n: 2, price: 11 }, keep: { name: '一包花種', stat: 'scavenge', v: 0.1, text: '開新箱子時多 10% 機率多一份物資' } },
  smith: { name: '鐵匠・馬卡斯', icon: '🧔', love: ['steel_boots', 'parts'], like: ['iron_bar', 'charcoal', 'scrap', 'cooked_meat'],
    lines: ['……要修什麼？', '你的刀磨壞了。放著，我順手弄。', '話少不是討厭你，是爐子太吵，喊習慣就不想喊了。', '我打過一百多把刀，記得每一把給了誰。回來的只有七把。', '我最會打的其實是搖籃。', '這把鎚子跟了我二十年。你拿著，手感會比較好。'],
    tasks: [{ name: '好鋼', text: '要打一把能用一輩子的東西，得有好料。', bring: { iron_bar: 12, charcoal: 10 }, done: '他打的是一個搖籃，隔天送到了診所隔壁。', token: 15, item: ['whetstone', 1] },
      { name: '沒回來的刀', text: '有把刀插在一隻破牆者背上。那是我弟的。', kill: ['breaker', 3], done: '馬卡斯把刀掛回牆上，第一次主動請你喝了一杯。', token: 30, item: ['blueprint', 3] }],
    deal: { id: 'iron_bar', n: 8, price: 12 }, keep: { name: '馬卡斯的舊鎚', stat: 'melee', v: 0.08, text: '近戰傷害 +8%' } },
  clinic: { name: '醫生・沈安', icon: '👩‍⚕️', love: ['medkit', 'alcohol'], like: ['bandage', 'painkiller', 'mushroom', 'water'],
    lines: ['坐下，手伸出來。別逞強。', '傷口癒合得不錯。你有好好換藥，難得。', '我本來是獸醫。村裡只有你和狗知道這件事。', '救不回來的人，我都記在這本子裡。不是懲罰自己，是怕忘記。', '最近本子好幾天沒翻開了。我想，那是因為你。', '你答應我一件事：每次都要走著回來，不要被抬回來。'],
    tasks: [{ name: '空藥櫃', text: '有三個人發燒，我手上只剩酒精棉。', bring: { painkiller: 5, bandage: 6 }, done: '天亮時燒都退了。沈安靠著牆睡著，手裡還握著聽診器。', token: 12, item: ['adrenaline', 1] },
      { name: '同事', text: '醫院裡那些穿護理師服的……有些是我認識的人。請讓她們休息。', kill: ['nurse', 12], done: '她在本子上寫下十二個名字，然後闔上，沒有哭。', token: 30, item: ['skill_book', 1] }],
    deal: { id: 'adrenaline', n: 1, price: 11 }, keep: { name: '沈安的聽診器', stat: 'heal', v: 0.25, text: '醫療品效果 +25%' } },
  tavern: { name: '酒館老闆・阿紫', icon: '💃', love: ['alcohol', 'cooked_fish'], like: ['berries', 'soda', 'jerky', 'mushroom'],
    lines: ['新面孔。先喝一杯，故事等等再說。', '老位子幫你留著，靠牆、看得到門。', '每個人都說自己以前很厲害。我以前是真的很厲害。', '我唱過兩萬人的場。現在十二個人，我比較不緊張。', '有一首歌一直沒寫完，缺最後一句。', '最後一句寫好了。今晚你別太早走。'],
    tasks: [{ name: '私釀', text: '酒桶見底了，大家的心情也是。', bring: { berries: 15, mushroom: 8 }, done: '那晚酒館的歌聲大到老周來抗議，然後他也留下來唱。', token: 15, item: ['jerky', 6] },
      { name: '安可', text: '有人在購物中心舞台上放我的舊海報，旁邊站滿假人。幫我清場。', kill: ['mannequin', 5], done: '她把海報貼在吧台後面，用口紅在上面寫了日期。', token: 30, item: ['blueprint', 3] }],
    deal: { id: 'jerky', n: 6, price: 8 }, keep: { name: '簽名撥片', stat: 'stomach', v: 0.12, text: '食物與水分消耗 −12%' } },
  giver: { name: '公會接待員・小葉', icon: '📋', love: ['carrot', 'headlamp'], like: ['water', 'canned', 'cloth', 'rope'],
    lines: ['歡迎光臨冒險者公會！我是小葉，今天也請多多指教～', '哇，你又全部接了？不可以太勉強喔，受傷了我會擔心的！', '別看我現在站櫃台，以前我可是送信的，一年跑壞六雙鞋呢！', '有封信我一直沒送出去……地址已經不在了。', '後來我想通啦，信不一定要送到，寫的人寫完就會好多了。', '這、這是我寫給你的！回家再看，不可以現在拆！'],
    tasks: [{ name: '第七雙鞋', text: '嗚，鞋底又開口了……不好意思，可以拜託你嗎？', bring: { leather: 4, rope: 3 }, done: '小葉當場跳了兩下，繞著公會跑了一圈。', token: 15, item: ['repair_kit', 2] },
      { name: '退回的信', text: '郵袋掉在松樹林附近，被遊蕩者圍住了！大家的信都在裡面，拜託拜託！', kill: ['walker', 20], done: '信一封都沒少。小葉坐在地上，一封一封念給你聽。', token: 25, item: ['skill_book', 1] }],
    deal: { id: 'ammo_9mm', n: 25, price: 11 }, keep: { name: '小葉的信', stat: 'swift', v: 0.03, text: '移動速度 +3%' } },
  chen: { name: '阿辰', icon: '🧑', love: ['cooked_fish', 'stew'], like: ['wood', 'nails', 'plank', 'soda'],
    lines: ['……我把北邊那面牆補好了。', '你不用特地來看我。我不會跑。', '晚上會夢到那些車。每次我都在車裡面。', '小武說想學釘椅子，我教他了。他手比我穩。', '你記得媽做的魚湯嗎？我試了好幾次，都太鹹。', '哥……今天的湯，你喝喝看。'],
    tasks: [{ name: '魚湯', text: '想再試一次。這次多準備一點。', bring: { cooked_fish: 6, carrot: 4 }, done: '還是太鹹。你們兩個都喝完了。', token: 10, item: ['medkit', 2] },
      { name: '欠的債', text: '還有一群人打著渡鴉的旗號。這件事，該由我們結束。', kill: ['raider', 6], done: '他把最後一面旗子燒了，灰撒進菜圃裡。', token: 30, item: ['blueprint', 4] }],
    deal: { id: 'nails', n: 30, price: 4 }, keep: { name: '修好的全家福', stat: 'guard', v: 0.05, text: '受到的傷害 −5%' } },
};
export const BOND_IDS = Object.keys(BONDS) as BondId[];
export const isBond = (x: string): x is BondId => Object.hasOwn(BONDS, x);
export const HEARTS = [0, 20, 50, 100, 170, 260];
export const POINTS = { talk: 4, like: 8, love: 14, task: 25 };
/** 接委託需要的心數 */
export const TASK_AT = [1, 3], DEAL_AT = 3;
/** 每顆心的店鋪折扣 */
export const HEART_OFF = 0.03;
/** talk、gift、deal：上次進行的日子；task：完成的委託數 */
export interface Bond { n: number; talk: number; gift: number; deal: number; task: number; on: boolean; prog: number }
const fresh = (): Bond => ({ n: 0, talk: -1, gift: -1, deal: -1, task: 0, on: false, prog: 0 });
export const bondOf = (s: SaveData, id: BondId): Bond => s.bond?.[id] ?? fresh();
const edit = (s: SaveData, id: BondId): Bond => ((s.bond ??= {})[id] ??= fresh());
export const heartsOf = (s: SaveData, id: BondId) => HEARTS.findLastIndex((n) => bondOf(s, id).n >= n);
/** 五顆心信物的永久加成 */
export const bondBonus = (s: SaveData, stat: string) => BOND_IDS.reduce((a, id) => a + (BONDS[id].keep.stat === stat && heartsOf(s, id) >= 5 ? BONDS[id].keep.v : 0), 0);
export const known = (s: SaveData, id: BondId) => id !== 'chen' || chenHome(s);

export interface BondStep { text: string; n: number; /** 升到幾顆心 */ up?: number }
function add(s: SaveData, id: BondId, n: number, text: string): BondStep {
  const was = heartsOf(s, id), b = edit(s, id);
  b.n = Math.min(HEARTS[5], b.n + n);
  const now = heartsOf(s, id);
  return { text, n, up: now > was ? now : undefined };
}
export const line = (s: SaveData, id: BondId) => { const h = heartsOf(s, id); return BONDS[id].lines[h && questDay(s.time) % 3 === 0 ? h - 1 : h]; };
export function talk(s: SaveData, id: BondId): BondStep | string {
  if (bondOf(s, id).talk === questDay(s.time)) return '今天已經聊過了';
  const text = line(s, id); edit(s, id).talk = questDay(s.time);
  return add(s, id, POINTS.talk, text);
}
export function gift(s: SaveData, id: BondId, it: string): BondStep | string {
  const d = BONDS[id], love = d.love.includes(it as ItemId);
  if (!love && !d.like.includes(it as ItemId)) return '對方對這個沒有興趣';
  if (bondOf(s, id).gift === questDay(s.time)) return '今天已經送過禮了';
  if (!pay(s, { [it]: 1 })) return `${item(it).name}不足`;
  edit(s, id).gift = questDay(s.time);
  return add(s, id, love ? POINTS.love : POINTS.like, love ? '「這個……你怎麼知道我最喜歡？」' : '「謝謝，我會好好用的。」');
}
export const errandOf = (s: SaveData, id: BondId): Errand | undefined => BONDS[id].tasks[bondOf(s, id).task];
export const errandOpen = (s: SaveData, id: BondId) => heartsOf(s, id) >= (TASK_AT[bondOf(s, id).task] ?? 9);
export const errandReady = (s: SaveData, id: BondId) => { const e = errandOf(s, id), b = bondOf(s, id); return !!e && b.on && (e.kill ? b.prog >= e.kill[1] : canPay(s, e.bring!)); };
export const errandText = (s: SaveData, id: BondId) => { const e = errandOf(s, id)!; return e.kill ? `${foeName(e.kill[0])} ${Math.min(e.kill[1], bondOf(s, id).prog)}/${e.kill[1]}` : Object.entries(e.bring!).map(([k, n]) => `${item(k).name} ${Math.min(n!, stock(s, k))}/${n}`).join('、'); };
export function errandStart(s: SaveData, id: BondId): string | null {
  if (!errandOf(s, id) || bondOf(s, id).on) return '沒有可接的委託';
  if (!errandOpen(s, id)) return '交情還不夠';
  Object.assign(edit(s, id), { on: true, prog: 0 });
  return null;
}
export function errandClaim(s: SaveData, id: BondId): BondStep | string {
  const e = errandOf(s, id);
  if (!e || !errandReady(s, id)) return '委託尚未完成';
  const undo = snapshot(s);
  if (e.bring) pay(s, e.bring);
  if (giveItem(s, 'token', e.token) || giveItem(s, ...e.item)) { undo(); return '背包已滿'; }
  const b = edit(s, id); b.task++; b.on = false; b.prog = 0;
  return add(s, id, POINTS.task, e.done);
}
/** 擊倒敵人時推進；回傳有進展的對象 */
export function bondKill(s: SaveData, t: EnemyType): BondId[] {
  return BOND_IDS.filter((id) => { const b = s.bond?.[id], k = b?.on ? errandOf(s, id)?.kill : undefined; if (!b || !k || k[0] !== t || b.prog >= k[1]) return false; b.prog++; return true; });
}
export function dealBuy(s: SaveData, id: BondId): string | null {
  const d = BONDS[id].deal;
  if (heartsOf(s, id) < DEAL_AT) return '交情還不夠';
  if (bondOf(s, id).deal === questDay(s.time)) return '今天已經買過了';
  const undo = snapshot(s);
  if (!pay(s, { token: d.price })) return '代幣不足';
  if (giveItem(s, d.id, d.n)) { undo(); return '背包已滿'; }
  edit(s, id).deal = questDay(s.time);
  return null;
}
export const validBond = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x) && Object.entries(x).every(([id, b]) => isBond(id) && typeof b === 'object' && b !== null
  && Number.isInteger(b.n) && b.n >= 0 && b.n <= HEARTS[5] && [b.talk, b.gift, b.deal].every((n) => Number.isInteger(n) && n >= -1 && n <= 1e7) && [0, 1, 2].includes(b.task) && typeof b.on === 'boolean' && Number.isInteger(b.prog) && b.prog >= 0 && b.prog <= 999);
