import { BEAST_TALES, beastOf, PACT } from './beast.ts';
import { bedOf } from './beds.ts';
import { killsOf } from './codex.ts';
import type { Worker } from './crew.ts';
import { giveItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import { item } from './items.ts';
import { MEALS } from './meal.ts';
import { BUILDS } from './recipes.ts';
import type { SaveData } from './save.ts';
import { dayOf } from './rules.ts';
import { count } from './inventory.ts';
import { payStores, stores } from './stock.ts';
import { foeName } from './world.ts';
import type { EnemyType } from './zones.ts';

/** 倖存者的心情：吃得好、住得好就高，影響工作與戰鬥 */
export const MOOD = { start: 55, step: 2, good: 70, low: 30, work: 0.25, fight: 0.1, treat: 20, bed: 10, friend: 60, varied: 4 };
/** 個人故事：住滿幾小時、心情多高才會說出口 */
export const TALE = [{ hours: 48, mood: 45 }, { hours: 144, mood: 60 }];
export const moodOf = (w: Pick<Worker, 'mood'>) => w.mood ?? MOOD.start;
export const friend = (w: Pick<Worker, 'tale'>) => (w.tale ?? 0) >= TALE.length;
export const moodFace = (n: number) => (n >= MOOD.good ? ['😄', '開心'] : n >= MOOD.low ? ['🙂', '普通'] : ['😞', '低落']) as [string, string];
/** 工作與戰鬥的倍率 */
export const moodWork = (w: Worker) => (moodOf(w) >= MOOD.good ? 1 + MOOD.work : moodOf(w) < MOOD.low ? 1 - MOOD.work : 1) + (friend(w) ? MOOD.work : 0);
export const moodFight = (w: Worker) => (moodOf(w) >= MOOD.good ? 1 + MOOD.fight : moodOf(w) < MOOD.low ? 1 - MOOD.fight : 1) + (friend(w) ? MOOD.fight : 0);
/** 數量乘上倍率，小數部分用機率進位 */
export const moodCount = (n: number, w: Worker, roll: () => number) => { const v = n * moodWork(w), i = Math.floor(v); return i + (v - i > 1e-9 && roll() < v - i ? 1 : 0); };

/** 住家舒適度 0～30：床夠不夠、有幾種不同的擺設 */
export function comfort(s: SaveData): number {
  const beds = s.builds.filter((b) => b.t === 'bed').length, kinds = new Set(s.builds.filter((b) => BUILDS[b.t].decor).map((b) => b.t)).size;
  return (beds > s.crew.filter((w) => !beastOf(w.who)).length ? 10 : 0) + Math.min(20, kinds * 4);
}
/** 影響心情的事項：說明與分數 */
export function moodWhy(s: SaveData, w: Worker, foods: readonly string[]): [string, number][] {
  const kinds = foods.filter((id) => stores(s).some((x) => count(x.slots, id))).length, home = comfort(s), out: [string, number][] = [];
  if (w.food <= 0) out.push(['餓著肚子', -40]); else out.push(kinds >= MOOD.varied ? [`箱子裡有 ${kinds} 種食物可以選`, 25] : kinds ? [`只有 ${kinds} 種食物，湊滿 ${MOOD.varied} 種更好`, 10] : ['箱子裡沒有食物', -10]);
  out.push([home >= 20 ? '家裡很舒適' : '床與擺設再多一些會更舒適', home]);
  const bed = beastOf(w.who) && bedOf(s, w); if (bed) out.push([bed === 'own' ? '有自己的床' : '有公用床可以睡', MOOD.bed]);
  if ((w.hurt ?? 0) > s.time) out.push(['受傷休養中', -15]);
  if (w.tale) out.push(['和你談過心事', w.tale * 8]);
  return out;
}
const BASE = 30;
/** 每過一小時：心情慢慢靠近目前的生活水準 */
export function moodHour(s: SaveData, w: Worker, foods: readonly string[]) {
  const goal = Math.max(friend(w) ? MOOD.friend : 0, Math.min(moodCap(w), moodWhy(s, w, foods).reduce((a, [, n]) => a + n, BASE))), now = moodOf(w);
  w.hours = Math.min(1e6, (w.hours ?? 0) + 1); w.mood = Math.round(now + Math.max(-MOOD.step, Math.min(MOOD.step, goal - now)));
}
/** 請吃一頓好的：背包或箱子裡的料理，一天一次 */
export const treats = (s: SaveData) => (Object.keys(MEALS) as ItemId[]).filter((id) => count(s.inv, id) || stores(s).some((x) => count(x.slots, id)));
export function treat(s: SaveData, w: Worker, id: string): string | null {
  if (w.trip) return '出門中，回來再請';
  if (w.treat === dayOf(s.time)) return '今天已經請過了，明天再來';
  if (!treats(s).includes(id as ItemId)) return '沒有這道料理';
  if (!payStores(s, { [id]: 1 })) { const i = s.inv.findIndex((x) => x?.id === id); if (i < 0) return '沒有這道料理'; if (--s.inv[i]!.n <= 0) s.inv[i] = null; }
  w.treat = dayOf(s.time); w.mood = Math.min(moodCap(w), moodOf(w) + MOOD.treat); w.food = 100; return null;
}

/** 契約還在的獸人，心情有上限 */
export const moodCap = (w: Worker) => (w.pact ? PACT.mood : 100);
export interface Tale { title: string; say: string; end: string; give?: [ItemId, number]; kill?: [EnemyType, number]; get: [ItemId, number] }
/** 依姓名編號排列，每人兩段 */
export const TALES: [Tale, Tale][] = [
  [{ title: '父親的工具箱', say: '「我爸是水電工。以前嫌他滿手機油，現在只想再聞一次那個味道。給我一些零件，我想把他教過的東西再做一遍。」', end: '他做出一把歪歪的扳手，掛在床頭。', give: ['parts', 6], get: ['whetstone', 2] },
    { title: '沒接的那通電話', say: '「出事那天他打給我三次，我在開會。後來我回老家，門口只剩巨屍。幫我把那種東西清掉，算是替我接起那通電話。」', end: '「謝謝你。今天晚上，我想我睡得著。」', kill: ['brute', 2], get: ['skill_book', 1] }],
  [{ title: '社區圖書館', say: '「我以前在圖書館打工，最喜歡下雨天沒有人的時候。如果有布和膠帶，我想把撿到的書修好。」', end: '床邊多了一排修補過的書，最舊的那本是食譜。', give: ['cloth', 15], get: ['skill_book', 1] },
    { title: '還書', say: '「有個小女孩借走一本童話，說隔天會還。後來我在醫院外看見她的書包。那裡的護理師太多了，我進不去。」', end: '她把童話放回書架，書名下寫著：已歸還。', kill: ['nurse', 12], get: ['medkit', 4] }],
  [{ title: '戒菸糖', say: '「開了三十年計程車，戒菸靠的是一顆一顆的糖。沒有糖，蜂蜜也行。別笑，這是正經事。」', end: '老周含著蜂蜜，把後照鏡吊飾掛到門邊。', give: ['honey', 3], get: ['tape', 10] },
    { title: '最後一位乘客', say: '「最後一趟載的是個孕婦，要去加油站找她先生。我放她下車，後照鏡裡就看見那群跑得飛快的東西。我沒有停車。」', end: '「這趟車資，我總算付清了。」', kill: ['runner', 25], get: ['adrenaline', 3] }],
  [{ title: '早餐店的味道', say: '「我賣了十二年早餐。只要有蛋，我就能讓大家覺得明天還是星期一。」', end: '隔天清晨，避難所裡第一次有了煎蛋的香味。', give: ['egg', 10], get: ['honey', 3] },
    { title: '賒帳本', say: '「店裡的賒帳本我一直帶著。有個叫阿良的年輕人欠我兩百三十元，他說過他在採石場。如果吐東西的那種怪物還在那裡……」', end: '她在帳本最後一頁寫下：阿良，結清。', kill: ['bloater', 10], get: ['gene1', 1] }],
  [{ title: '工地的安全帽', say: '「我蓋過七棟大樓，一棟都沒住過。給我鐵錠，我要把這裡蓋到連我自己都敢住。」', end: '他在牆角刻下日期，說這是第八棟。', give: ['iron_bar', 12], get: ['nails', 40] },
    { title: '第八棟', say: '「第七棟是被那種會撞牆的怪物撞垮的，裡面還有我三個兄弟。你見過牠們低頭衝過來的樣子吧。」', end: '他把三個名字刻在第八棟的牆上。', kill: ['breaker', 6], get: ['blueprint', 4] }],
  [{ title: '繡花鞋', say: '「我外婆的繡花鞋沾了泥，我一直想修好它。皮革就好，線我自己有。」', end: '那雙小小的鞋放在窗台，旁邊插了一朵野花。', give: ['leather', 8], get: ['cloth', 20] },
    { title: '戲台下', say: '「外婆是唱戲的。逃難那天她在台上走不快，叫我先跑，說她會把看戲的都引過去。那些東西到現在還在叫。」', end: '她低聲唱了一段，沒有唱完，但是笑了。', kill: ['screamer', 6], get: ['gene1', 1] }],
  [{ title: '會長大的東西', say: '「種田的人不能停，一停就會想東想西。給我種子，越多越好。」', end: '阿土在牆角種了一小排，誰都不准踩。', give: ['seeds', 25], get: ['compost', 4] },
    { title: '田裡的老鼠', say: '「我那塊地現在應該都是老鼠了，大得像狗。我不想要那塊地了，但我不想輸給老鼠。」', end: '「好。以後這裡就是我的田。」', kill: ['rat', 30], get: ['honey', 6] }],
  [{ title: '急診室的白板', say: '「我當過志工，白板上寫著還要等多久。現在換我們自己寫了。先給我繃帶，把架子補滿。」', end: '牆上多了一塊白板，寫著：等候時間，零分鐘。', give: ['bandage', 15], get: ['antidote', 3] },
    { title: '沒有回來的班', say: '「同一班的人後來都沒有下班。我認得她們的制服。請讓她們休息吧。」', end: '她在白板上寫下每個人的名字，後面都打了勾。', kill: ['nurse', 15], get: ['medkit', 5] }],
  [{ title: '頻道 7', say: '「我修過收音機。給我一些廢鐵，我想架根天線，聽聽看還有誰在說話。」', end: '雜訊裡有人在數數字。志明說，能數數就代表還活著。', give: ['scrap', 25], get: ['parts', 8] },
    { title: '數到一百', say: '「那個人今天數到四十七就停了。訊號是軍用頻率，附近全是感染的士兵。我想知道他是不是還在。」', end: '夜裡，數字從四十八開始繼續數了下去。', kill: ['soldier', 15], get: ['ammo_rifle', 40] }],
  [{ title: '畢業公演', say: '「我們的舞還差一週就要上台。給我幾顆莓果當顏料，我想把舞鞋畫回紅色。」', end: '她在院子裡跳了一小段，鞋子紅得發亮。', give: ['berries', 25], get: ['soda', 5] },
    { title: '鏡子裡的人', say: '「排練室有整面牆的假人。後來牠們會動了，我的舞伴沒跑出來。我想回去謝幕。」', end: '她朝沒有人的地方鞠躬，久久沒有抬頭。', kill: ['mannequin', 10], get: ['skill_book', 1] }],
  [{ title: '吃飽再說', say: '「我這個人很好懂，肚子餓就想家，吃飽就沒事。來一鍋肉吧，大家一起吃。」', end: '那晚每個人都吃撐了，沒有人提起外面。', give: ['cooked_meat', 15], get: ['jerky', 12] },
    { title: '便當', say: '「我媽叫我送便當去工廠給我弟。我在路上偷吃了一塊排骨，繞路買汽水，晚到十分鐘。就那十分鐘。」', end: '大頭把一個空便當盒洗乾淨，收進箱子最底下。', kill: ['walker', 60], get: ['gene1', 1] }],
  [{ title: '護身符', say: '「奶奶說布袋裡放炭可以擋煞。我不信這個，不過我想做幾個給大家。」', end: '每個人的枕頭下都多了一個小布袋。', give: ['charcoal', 15], get: ['bandage', 8] },
    { title: '影子', say: '「從逃出來那天，我就覺得有東西跟著我。不是心理作用，你也看過那些看不見的傢伙。」', end: '「今天回頭看，影子就只是影子。」', kill: ['stalker', 8], get: ['adrenaline', 3] }],
];
/** 獸人的故事放在 beast.ts */
export const talesFor = (who: number) => { const b = beastOf(who); return b ? BEAST_TALES[b.i] : TALES[who]; };
export const taleOf = (w: Worker) => (friend(w) || w.pact ? null : talesFor(w.who)[w.tale ?? 0]);
export const taleReady = (w: Worker) => !friend(w) && !w.pact && (w.hours ?? 0) >= TALE[w.tale ?? 0].hours && moodOf(w) >= TALE[w.tale ?? 0].mood;
/** 聽對方說：從這時開始計算擊倒數 */
export function hearTale(s: SaveData, w: Worker): string | null {
  const t = taleOf(w); if (!t || !taleReady(w)) return '對方還沒準備好談這件事';
  if (w.seek !== undefined) return '已經聽過了';
  w.seek = t.kill ? killsOf(s, t.kill[0]) : 0; return null;
}
export function taleProg(s: SaveData, w: Worker): { n: number; max: number; text: string } | null {
  const t = taleOf(w); if (!t || w.seek === undefined) return null;
  if (t.kill) return { n: Math.min(t.kill[1], killsOf(s, t.kill[0]) - w.seek), max: t.kill[1], text: `擊倒${foeName(t.kill[0])}` };
  return { n: Math.min(t.give![1], count(s.inv, t.give![0]) + stores(s).reduce((a, x) => a + count(x.slots, t.give![0]), 0)), max: t.give![1], text: `準備${item(t.give![0]).name}` };
}
export const TALE_XP = [60, 150], TALE_TOKEN = [25, 60];
/** 完成一段故事；背包放不下時不扣東西 */
export function endTale(s: SaveData, w: Worker): Tale | string {
  const t = taleOf(w), p = taleProg(s, w); if (!t || !p || p.n < p.max) return '還沒達成';
  const inv = s.inv.map((x) => (x ? { ...x } : null)), i = w.tale ?? 0;
  if (giveItem(s, t.get[0], t.get[1]) || giveItem(s, 'token', TALE_TOKEN[i])) { s.inv = inv; return '背包空間不足'; }
  if (t.give) {
    const [id, n] = t.give; let left = n;
    for (const l of [...stores(s).map((x) => x.slots), s.inv]) for (let k = 0; k < l.length && left > 0; k++) { const st = l[k]; if (st?.id !== id) continue; const m = Math.min(left, st.n); left -= m; st.n -= m; if (st.n <= 0) l[k] = null; }
  }
  w.tale = i + 1; delete w.seek; w.mood = Math.min(100, moodOf(w) + 15); return t;
}
export const validMood = (w: Record<string, unknown>) => { const n = (x: unknown, hi: number) => x === undefined || (Number.isInteger(x) && (x as number) >= 0 && (x as number) <= hi); return n(w.mood, 100) && n(w.hours, 1e6) && n(w.tale, TALE.length) && n(w.seek, 1e9) && n(w.treat, 1e7); };
