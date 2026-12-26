import type { Worker } from './crew.ts';
import type { ItemId } from './items.ts';
import type { Tale } from './mood.ts';
import type { SaveData } from './save.ts';

/** 異界獸人：被商隊從裂縫帶來、以契約拍賣的成年戰士。標下後直接住進避難所，由玩家決定契約的去留 */
export type Kin = 'cat' | 'hare' | 'fox' | 'tiger' | 'wolf';
/** arm：沒有配發武器時自備的近戰武器；沒有的話用遠程 */
export interface KinDef { name: string; icon: string; color: string; role: string; /** 天生的專長 */ gift: string; /** 在避難所的專長 */ home: string; arm?: { id: string; dmg: number; cd: number }; /** 專屬技能：聽完第一段故事後學會 */ art: { name: string; icon: string; text: string; cd: number; r: number; dmg: number }; /** 拍賣時的加價 */ price: number }
export const KIN: Record<Kin, KinDef> = {
  cat: { name: '貓族', icon: '🐱', color: '#c8a0ff', role: '匕首刺客', gift: '近戰出手快 20%，從背後攻擊傷害 +60%；同行時打倒敵人有機會多撿到金幣', home: '派遣時多帶 8～16 枚金幣', arm: { id: 'kin_cat', dmg: 15, cd: 0.5 }, art: { name: '影爪連舞', icon: '🐾', text: '每 9 秒瞬移到目標背後連擊 4 次，每擊 0.9 倍傷害', cd: 9, r: 8, dmg: 0.9 }, price: 20 },
  hare: { name: '兔族', icon: '🐰', color: '#ffd0dc', role: '斥候', gift: '移動速度 +45%；同行時把附近的敵人與沒開過的箱子標在小地圖', home: '做「採集」時改種菜，帶回蔬果；在家時你的收成多 15% 機率加倍', arm: { id: 'kin_hare', dmg: 21, cd: 0.8 }, art: { name: '月躍踢', icon: '🌙', text: '每 11 秒跳起重踢，對 3.8 公尺內造成 1.5 倍傷害並暈眩 2 秒，首領 0.8 秒', cd: 11, r: 3.8, dmg: 1.5 }, price: 0 },
  fox: { name: '妖狐族', icon: '🦊', color: '#ff9a5a', role: '狐火術士', gift: '遠程傷害 +20%、射程 +2；自備狐火，不需要彈藥', home: '做「烹飪」時順便用布料製作繃帶，有酒精時再做急救包', art: { name: '九尾狐火', icon: '🔥', text: '每 10 秒放出 9 團追蹤狐火，各 0.55 倍傷害並讓敵人燃燒', cd: 10, r: 11, dmg: 0.55 }, price: 30 },
  tiger: { name: '白虎族', icon: '🐯', color: '#d8e4f0', role: '前排戰士', gift: '血量 +60%、減傷 +10%，敵人會先攻擊她', home: '站崗時把闖進來的敵人引到自己身邊', arm: { id: 'kin_tiger', dmg: 32, cd: 1.1 }, art: { name: '白虎咆哮', icon: '💢', text: '每 14 秒嘲諷 9 公尺內的敵人，你和所有夥伴 5 秒內受到的傷害 −25%', cd: 14, r: 9, dmg: 0.6 }, price: 40 },
  wolf: { name: '狼族', icon: '🐺', color: '#a8c0e0', role: '近戰獵手', gift: '連續命中時愈打愈快，最多快 35%；攻擊生命低於一半的敵人傷害 +30%；同行時標出首領與大型動物', home: '做「採集」時改去打獵，帶回生肉與皮革', arm: { id: 'kin_wolf', dmg: 21, cd: 0.75 }, art: { name: '月下狼嚎', icon: '🌕', text: '每 16 秒長嚎，你和所有夥伴 6 秒內攻速 +20%、移動速度 +20%，並召來 2 隻幻影狼助戰 8 秒', cd: 16, r: 11, dmg: 0.45 }, price: 20 },
};
export interface Beast { name: string; kin: Kin; /** 拍賣台上的介紹 */ intro: string; /** 決定契約前說的話 */ plea: string }
/** 五位都是成年戰士，各只有一位 */
export const BEASTS: Beast[] = [
  { name: '貓女・米菈', kin: 'cat', intro: '24 歲，王都夜巡隊的匕首手。走過木地板也沒有聲音。', plea: '「門鎖我三秒就能打開，沒走是因為外面更糟。所以，你打算把我當鑰匙，還是當同伴？」' },
  { name: '兔女・露娜', kin: 'hare', intro: '23 歲，邊境軍的傳令斥候。一天能跑完別人三天的路。', plea: '「我送過幾百封信，這是第一次，紙上寫的是我自己。你能唸給我聽嗎？唸完再決定。」' },
  { name: '妖狐女・緋月', kin: 'fox', intro: '外表二十多歲，實際 312 歲的狐火術士。九條尾巴是修練的證明。', plea: '「三百年來，寫過契約給我的人，都先老去了。你倒是可以試試別的辦法。」' },
  { name: '白虎女・白凜', kin: 'tiger', intro: '28 歲，北關的重甲隊長。盾牌碎了三面，防線沒有退過一步。', plea: '「我守的關沒有破，是下令的人先走了。你若要我守，自己要站在後面，不要離開。」' },
  { name: '狼女・銀牙', kin: 'wolf', intro: '26 歲，雪原獵團的領頭人。聞過一次的氣味，隔山也找得到。', plea: '「狼不怕繩子，怕的是沒有狼群。先告訴我，你那裡有幾個人？」' },
];
const BASE = 100;
export const BEAST_MAX = 5;
/** 契約：傷害加成、心情上限；free 為還自由後的初始心情 */
export const PACT = { dmg: 0.1, mood: 60, free: 70 };
/** 名冊上的編號：接在一般倖存者之後，從 100 開始 */
export const sworn = (i: number) => BASE + i;
export const beastOf = (who: number): (Beast & { i: number }) | null => { const b = BEASTS[who - BASE]; return b ? { ...b, i: who - BASE } : null; };
export const isBeast = (w: Pick<Worker, 'who'>) => !!BEASTS[w.who - BASE];
export const kinOf = (w: Pick<Worker, 'who'>): Kin | null => BEASTS[w.who - BASE]?.kin ?? null;
export const beastsIn = (s: Pick<SaveData, 'crew'>) => s.crew.filter(isBeast);
/** 現在不能出價的原因 */
export function beastLock(s: Pick<SaveData, 'crew'>, i: number): string | null {
  const l = beastsIn(s);
  return l.some((w) => w.who === sworn(i)) ? '這位已經是你的夥伴了' : l.length >= BEAST_MAX ? `獸人夥伴最多 ${BEAST_MAX} 位` : null;
}
/** 撕毀契約：之後不能改回來 */
export function freeBeast(w: Worker): string | null {
  if (!isBeast(w) || !w.pact) return '沒有契約可以撕毀';
  delete w.pact; w.mood = Math.max(w.mood ?? 0, PACT.free); return null;
}
/** 專屬技能：撕毀契約並聽完第一段故事 */
export const artOf = (w: Worker) => { const k = kinOf(w); return k && !w.pact && (w.tale ?? 0) > 0 ? KIN[k].art : null; };

// ---------- 天生的專長 ----------
export function bornArm(w: Worker, far: boolean): { dmg: number; range: number; cd: number } {
  const k = kinOf(w); return k === 'cat' && !far ? { dmg: 1, range: 0, cd: 0.8 } : k === 'fox' && far ? { dmg: 1.2, range: 2, cd: 1 } : { dmg: 1, range: 0, cd: 1 };
}
export const bornHp = (w: Worker) => (kinOf(w) === 'tiger' ? 1.6 : 1);
export const bornGuard = (w: Worker) => (kinOf(w) === 'tiger' ? 0.1 : 0);
export const bornPace = (w: Worker) => (kinOf(w) === 'hare' ? 1.45 : 1);
/** 命中時的加成：貓族從背後、狼族打受傷的敵人；連擊加速每次的幅度、上限與中斷秒數 */
export const BORN = { back: 1.6, hurt: 1.3, half: 0.5, combo: 0.05, fast: 0.35, link: 3, coin: 0.2, coins: [1, 3], sight: 26 };
/** 連續命中 n 次後的出手間隔倍率 */
export const comboPace = (w: Worker, n: number) => (kinOf(w) === 'wolf' ? 1 - Math.min(BORN.fast, n * BORN.combo) : 1);
/** 白虎咆哮與月下狼嚎的效果 */
export const ROAR_FX = { sec: 5, guard: 0.25 }, HOWL_FX = { sec: 6, haste: 0.2, pace: 0.2, wolves: 2, stay: 8 };
/** 在避難所做「採集」時改帶回的東西：[物品, 機率, 最少, 最多] */
export const FORAGE: Partial<Record<Kin, [ItemId, number, number, number][]>> = {
  hare: [['corn', 25, 1, 3], ['tomato', 25, 1, 3], ['cabbage', 20, 1, 3], ['carrot', 30, 1, 3]],
  wolf: [['raw_meat', 60, 1, 3], ['leather', 40, 1, 2]],
};
/** 緋月每小時製作的藥品：[成品, 材料, 庫存達到這個數量就停手, 材料至少留下] */
export const BREW: [ItemId, Partial<Record<ItemId, number>>, number][] = [['medkit', { alcohol: 1, bandage: 2 }, 20], ['bandage', { cloth: 2 }, 40]];
export const BREW_KEEP = 10;
/** 露娜在家時，親手收成加倍的機率 */
export const farmHand = (s: Pick<SaveData, 'crew'>) => (s.crew.some((w) => kinOf(w) === 'hare' && !w.trip && !w.out && w.food > 0) ? 0.15 : 0);

/** 個人故事，順序與 BEASTS 相同 */
export const BEAST_TALES: [Tale, Tale][] = [
  [{ title: '夜巡的規矩', say: '「夜巡隊出門前，要把披風的裂口補好。裂口會勾到東西，勾到就有聲音。給我一些布，我教你縫。」', end: '米菈把縫好的披風抖了兩下，真的一點聲音也沒有。', give: ['cloth', 20], get: ['parts', 8] },
    { title: '最後一班', say: '「最後一次巡邏，我聽見背後有腳步，以為是隊友。這裡也有那種走路沒聲音的東西，我想搶在牠前面一次。」', end: '「這次是我先聽見的。」她把匕首收好，第一次坐在燈下吃飯。', kill: ['stalker', 10], get: ['gene1', 1] }],
  [{ title: '沒送到的信', say: '「我還有一封信沒送到。收信的村子已經不在了，可是信不能一直放在包裡。給我木板，我想做一個信箱。」', end: '信箱立在避難所門口。露娜把那封信放進去，轉身敬了一個禮。', give: ['plank', 15], get: ['skill_book', 1] },
    { title: '跑在前面的人', say: '「斥候跑在最前面，所以也最先看見壞消息。這裡跑得最快的亡者，就交給我去帶開。」', end: '「我回頭看了，你們都還在。以後我就跑這一段路，來回。」', kill: ['runner', 40], get: ['gene1', 1] }],
  [{ title: '三百年的藥方', say: '「活得久的好處，是記得很多沒人記得的藥方。給我一些蘑菇，我看看這個世界的藥草聽不聽話。」', end: '藥苦得讓人說不出話，但傷口隔天就好了。緋月說，三百年前也是這個味道。', give: ['mushroom', 20], get: ['medkit', 3] },
    { title: '送行', say: '「我替很多人送過行，卻沒有好好說過一次再見。這裡有許多還站著的亡者，讓我用狐火送他們一程。」', end: '九團火靜靜飄上夜空。「再見。」她說得很慢，像是在練習。', kill: ['walker', 60], get: ['skill_book', 1] }],
  [{ title: '第四面盾', say: '「三面盾都碎了。第四面我想自己打。給我鐵錠，不用多好的料，夠厚就行。」', end: '新盾牌掛在門邊，上面沒有軍徽，只刻了避難所的名字。', give: ['iron_bar', 15], get: ['parts', 8] },
    { title: '撤退的號角', say: '「那天我聽見撤退的號角，可是我身後還有村子。我沒有退，後來一直在想，那樣對不對。再遇到那種大傢伙，我會知道答案。」', end: '「我想通了。號角是吹給想走的人聽的。」', kill: ['brute', 12], get: ['titan_bar', 4] }],
  [{ title: '分肉的順序', say: '「獵團分肉有順序：先給受傷的，再給年紀大的，領頭的最後吃。給我烤肉，我分一次給你看。」', end: '銀牙最後才坐下來，盤子裡只剩一小塊。她說，這樣剛好。', give: ['cooked_meat', 10], get: ['leather', 12] },
    { title: '雪地上的腳印', say: '「獵團散掉的那個冬天，雪地上只剩我的腳印。這裡的狼也離了群，見人就咬。帶我去，讓牠們安靜下來。」', end: '她在雪地走了一圈，回頭數了數腳印，笑了：「不只一個人。」', kill: ['wolf', 15], get: ['skill_book', 1] }],
];

/** 名冊的人數與契約是否合理 */
export function validRoster(l: unknown[]): boolean {
  const all = l as Worker[], b = all.filter((w) => w && isBeast(w));
  return all.length - b.length <= 4 && b.length <= BEAST_MAX && new Set(b.map((w) => w.who)).size === b.length
    && all.every((w) => !w || w.pact === undefined || (w.pact === true && isBeast(w) && w.tale === undefined && w.seek === undefined && (w.mood ?? 0) <= PACT.mood));
}
