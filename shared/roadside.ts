import { giveItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import { maxHp } from './rules.ts';
import type { SaveData } from './save.ts';
import { pay, stock } from './stock.ts';
import { gainRep } from './village.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 荒野巧遇：趕路時偶爾遇到的選擇事件 */
export interface RoadState { /** 上次遇到的遊戲時間 */ at: number; /** 最近遇過的，不會馬上重複 */ last: string[] }
export interface Result { text: string; give?: [ItemId, number][]; /** 生命上限的比例，正數回復、負數受傷 */ hp?: number; food?: number; water?: number; xp?: number; rep?: number; merit?: number; min?: number; /** 抵達後出現的敵人 */ foes?: EnemyType[] }
export interface Choice { label: string; need?: [ItemId, number]; /** 每種結果的權重 */ outs: [number, Result][] }
export interface Meet { id: string; icon: string; name: string; text: string; lv?: number; opts: Choice[] }
export const ROAD = { chance: 0.25, gap: 6 * 60, keep: 5 };
const sure = (r: Result): [number, Result][] => [[1, r]];
export const MEETS: Meet[] = [
  { id: 'hurt', icon: '🤕', name: '受傷的旅人', text: '路邊有人靠著樹坐著，褲管都是血。對方看見你，慢慢把手舉起來。', opts: [
    { label: '用繃帶替對方包紮', need: ['bandage', 2], outs: [[7, { text: '「我是河谷村的人，回去會提起你的。」對方把身上的東西塞給你。', give: [['token', 8]], rep: 8, xp: 40 }], [3, { text: '對方是退休的木匠，臨走前教了你一個省料的接榫法。', give: [['blueprint', 1]], rep: 5, xp: 40 }]] },
    { label: '留下一罐水，繼續趕路', need: ['water', 1], outs: sure({ text: '走了很遠，還聽得到對方在身後道謝。', rep: 3, xp: 15 }) },
    { label: '搜對方的背包', outs: [[1, { text: '背包裡有幾樣能用的東西。你沒有回頭。', give: [['canned', 2], ['cloth', 3]], rep: -6 }], [1, { text: '「就知道會上鉤。」樹後面的人站了起來。', foes: ['raider', 'raider'] }]] } ] },
  { id: 'box', icon: '📦', name: '可疑的箱子', text: '一個完好的補給箱端端正正擺在路中央，連灰塵都沒有。', opts: [
    { label: '直接打開', outs: [[5, { text: '只是運氣好。箱子裡塞滿了補給。', give: [['parts', 2], ['ammo_9mm', 12], ['canned', 2]], xp: 20 }], [4, { text: '箱蓋連著引線，爆炸把你掀翻在地。', hp: -0.25, give: [['scrap', 6]] }]] },
    { label: '用繩子從遠處拉開', need: ['rope', 1], outs: [[6, { text: '轟的一聲，陷阱炸了，裡面的東西大多還能用。', give: [['parts', 2], ['gunpowder', 5]], xp: 30 }], [4, { text: '沒有陷阱。你有點不好意思，但東西是真的。', give: [['parts', 2], ['medkit', 1]], xp: 20 }]] },
    { label: '繞過去', outs: sure({ text: '你繞了一大圈。有些好奇心不值得滿足。', min: 15, xp: 10 }) } ] },
  { id: 'dog', icon: '🐕', name: '跟著你的狗', text: '一隻瘦狗跟了你半公里，你停牠也停，你走牠也走。', opts: [
    { label: '分一塊肉給牠', need: ['cooked_meat', 1], outs: [[6, { text: '牠吃完就跑，過一會兒叼著一個皮袋回來，放在你腳邊。', give: [['token', 6], ['leather', 3]], xp: 20 }], [4, { text: '牠把你帶到一處沒被翻過的車廂。', give: [['tape', 3], ['parts', 1], ['soda', 2]], xp: 20 }]] },
    { label: '大聲趕走牠', outs: sure({ text: '牠退了幾步，坐在路中間看著你走遠。' }) } ] },
  { id: 'fog', icon: '🌫️', name: '起霧的岔路', text: '霧來得很快。左邊的路有腳印，右邊的路什麼都沒有。', opts: [
    { label: '跟著腳印走', outs: [[5, { text: '腳印通往一處撤離者的營地，人早就走了，東西還在。', give: [['cloth', 6], ['canned', 3]], xp: 20 }], [5, { text: '腳印在霧裡轉了個圈。留下腳印的東西就在你後面。', foes: ['runner', 'runner', 'walker'] }]] },
    { label: '走沒有腳印的那條', outs: [[7, { text: '路很長，也很安靜。霧散的時候，你撿到幾株草藥。', give: [['mushroom', 4]], min: 30, xp: 15 }], [3, { text: '你踩空滑下一段陡坡。', hp: -0.12, min: 20 }]] } ] },
  { id: 'radio', icon: '📻', name: '還在響的收音機', text: '廢車裡的收音機還有電，反覆播著一組座標。', lv: 5, opts: [
    { label: '照座標去看看', outs: [[5, { text: '座標是一處埋好的儲備點，標記的人沒有回來拿。', give: [['ammo_rifle', 8], ['medkit', 1]], min: 40, xp: 40 }], [4, { text: '那是掠奪者的誘餌。', min: 40, foes: ['raider', 'gunner'] }]] },
    { label: '拆下電池與零件', outs: sure({ text: '收音機安靜了。你把還能用的零件收進背包。', give: [['parts', 2], ['scrap', 4]] }) } ] },
  { id: 'kid', icon: '🧒', name: '賣石頭的孩子', text: '一個小孩坐在箱子上，面前擺著五顆石頭：「一顆五塊，會發光的。」', opts: [
    { label: '買一顆（5 代幣）', need: ['token', 5], outs: [[2, { text: '你擦掉泥土，石頭真的會發光。', give: [['topaz1', 1]], xp: 20, rep: 2 }], [5, { text: '就是普通的石頭。小孩笑得很開心，你也是。', give: [['stone', 1]], rep: 5, xp: 15 }], [3, { text: '石頭裡夾著銀色的紋路。', give: [['silver_ore', 5]], xp: 20, rep: 2 }]] },
    { label: '送小孩一罐食物', need: ['canned', 1], outs: sure({ text: '「那石頭都給你！」對方抱著罐頭跑回村子的方向。', give: [['stone', 5]], rep: 7, xp: 20 }) },
    { label: '搖搖頭走開', outs: sure({ text: '「下次買喔！」聲音跟了你很久。' }) } ] },
  { id: 'cart', icon: '🛒', name: '拋錨的馬車', text: '商隊的馬車斷了一根軸，車夫滿頭大汗：「天黑前走不了，貨就完了。」', lv: 3, opts: [
    { label: '出材料幫忙修好', need: ['plank', 6], outs: sure({ text: '「救命恩人！」車夫硬是搬了一箱貨給你。', give: [['token', 12], ['nails', 15], ['cloth', 5]], rep: 8, xp: 45, min: 30 }) },
    { label: '留下來守到援兵抵達', outs: [[6, { text: '一夜無事。車隊的人分了你一頓熱食。', food: 35, water: 30, give: [['token', 8]], rep: 6, xp: 40, min: 120 }], [4, { text: '夜裡來了不速之客，你打退牠們，也受了點傷。', hp: -0.18, give: [['token', 16]], rep: 10, xp: 70, min: 120 }]] },
    { label: '祝對方好運', outs: sure({ text: '車夫嘆了口氣，開始卸貨。' }) } ] },
  { id: 'spring', icon: '⛲', name: '林間的泉水', text: '石縫裡湧出清水，旁邊擺著一只缺角的杯子。', opts: [
    { label: '喝一口', outs: [[7, { text: '水很甜，疲憊好像也被沖掉了。', hp: 0.3, water: 40 }], [3, { text: '喝下去才看見上游躺著什麼。你吐了一路。', hp: -0.1, water: -15 }]] },
    { label: '把空瓶裝滿', need: ['empty_bottle', 3], outs: sure({ text: '你仔細濾過才裝瓶。', give: [['water', 3]], min: 10 }) } ] },
  { id: 'team', icon: '🐺', name: '灰狼隊的賭注', text: '布蘭靠在路牌上：「聽說你接了不少委託。比腕力，輸的請喝酒。」', lv: 6, opts: [
    { label: '比就比（押 10 代幣）', need: ['token', 10], outs: [[5, { text: '桌子裂了，你贏了。布蘭大笑著付錢。', give: [['token', 22]], merit: 3, xp: 30 }], [5, { text: '你的手背碰到桌面。「下次記得多吃點肉！」', xp: 20 }]] },
    { label: '交換情報', outs: sure({ text: '你們各自標了幾個危險的地點，算是扯平。', merit: 2, xp: 25, min: 10 }) } ] },
  { id: 'grave', icon: '🪦', name: '無名的墳', text: '三座新墳，其中一座還沒有墓碑。旁邊插著一把鏟子。', opts: [
    { label: '用木板做一塊墓碑', need: ['plank', 2], outs: [[6, { text: '你不知道名字，只刻了日期。起身時，在土裡看見一枚徽章。', give: [['token', 10]], rep: 4, xp: 40 }], [4, { text: '風停了一下。你覺得肩膀輕了些。', hp: 0.25, xp: 40 }]] },
    { label: '挖開看看', outs: [[3, { text: '陪葬的東西不多，但很值錢。', give: [['silver_bar', 2], ['token', 8]], rep: -8 }], [7, { text: '埋得不夠深的，不一定死了。', rep: -4, foes: ['walker', 'walker', 'walker', 'runner'] }]] },
    { label: '默哀片刻', outs: sure({ text: '你把鏟子扶正，繼續上路。', xp: 15, min: 5 }) } ] },
  { id: 'smoke', icon: '🔥', name: '遠處的炊煙', text: '山坳裡升起一道筆直的炊煙，聞得到肉香。', opts: [
    { label: '走過去打招呼', outs: [[6, { text: '一對老夫婦留你吃了頓飯，不肯收錢。', food: 45, water: 25, xp: 20, min: 40 }], [2, { text: '「剛好缺人手！」你幫忙劈柴，帶走了一包燻肉。', give: [['jerky', 4]], min: 60, xp: 25 }], [3, { text: '爐子旁沒有人，肉也不是你想的那種肉。', foes: ['raider', 'raider'] }]] },
    { label: '繞開，不冒險', outs: sure({ text: '你遠遠看著那道煙，直到它消失。', xp: 8 }) } ] },
  { id: 'curse', icon: '🎲', name: '戴面具的賭徒', text: '「三個杯子，一顆骰子。猜中，我的東西是你的。」面具後面的聲音分不出男女。', lv: 8, opts: [
    { label: '押上 15 代幣', need: ['token', 15], outs: [[4, { text: '骰子就在你指的杯子底下。面具歪了一下，像是在笑。', give: [['curio', 1], ['token', 15]], xp: 30 }], [6, { text: '杯子是空的。「再會。」你一眨眼，桌子和人都不見了。', xp: 15 }]] },
    { label: '掀翻桌子', outs: [[1, { text: '三個杯子底下都是空的。賭徒留下錢袋逃了。', give: [['token', 14]], xp: 25 }], [1, { text: '「沒有風度。」一陣劇痛從手腕竄上來。', hp: -0.22 }]] },
    { label: '不賭', outs: sure({ text: '「聰明人總是走得比較無聊。」' }) } ] },
];
const CALM: ZoneId[] = ['home', 'village', 'maze', 'realm', 'abyss', 'pit'];
/** 趕路時是否遇到事件；目的地不能打鬥時，不抽會引來敵人的 */
export function rollMeet(s: SaveData, z: ZoneId, roll = Math.random): Meet | null {
  const r = s.road; if (r && s.time - r.at < ROAD.gap) return null;
  if (s.player.level < 2 || roll() >= ROAD.chance) return null;
  const pool = MEETS.filter((m) => s.player.level >= (m.lv ?? 1) && !r?.last.includes(m.id) && !(CALM.includes(z) && m.opts.some((o) => o.outs.some(([, x]) => x.foes))));
  if (!pool.length) return null;
  const m = pool[Math.floor(roll() * pool.length)];
  s.road = { at: Math.round(s.time), last: [...(r?.last ?? []), m.id].slice(-ROAD.keep) }; return m;
}
export const canPick = (s: SaveData, c: Choice) => !c.need || stock(s, c.need[0]) >= c.need[1];
/** 做出選擇並結算；物品放不下時由 drop 接手，經驗與敵人由呼叫端處理 */
export function resolveMeet(s: SaveData, c: Choice, drop: (id: string, n: number) => void, roll = Math.random): Result | string {
  if (!canPick(s, c)) return '東西不夠';
  if (c.need) pay(s, { [c.need[0]]: c.need[1] });
  let x = roll() * c.outs.reduce((a, [w]) => a + w, 0), out = c.outs[c.outs.length - 1][1]; for (const [w, r] of c.outs) if ((x -= w) < 0) { out = r; break; }
  for (const [id, n] of out.give ?? []) { const left = giveItem(s, id, n); if (left) drop(id, left); }
  const p = s.player; if (out.hp) p.hp = Math.max(1, Math.min(maxHp(s), p.hp + maxHp(s) * out.hp));
  if (out.food) p.food = Math.max(p.food, Math.min(100, p.food + out.food)); if (out.water) p.water = Math.max(0, out.water > 0 ? Math.max(p.water, Math.min(100, p.water + out.water)) : p.water + out.water);
  if (out.rep) { gainRep(s, out.rep); s.village.rep = Math.max(0, s.village.rep); } if (out.merit) s.adv.merit = (s.adv.merit ?? 0) + out.merit; if (out.min) s.time += out.min;
  s.codex.tally.road = (s.codex.tally.road ?? 0) + 1; return out;
}
export const validRoad = (x: unknown) => { const r = x as RoadState; return typeof r === 'object' && r !== null && Number.isFinite(r.at) && r.at >= 0 && Array.isArray(r.last) && r.last.length <= ROAD.keep && r.last.every((id) => MEETS.some((m) => m.id === id)); };
