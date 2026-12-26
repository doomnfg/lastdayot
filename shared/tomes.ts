import type { SaveData } from './save.ts';
import type { EnemyType, ZoneId } from './zones.ts';
import type { PowerId } from './job.ts';

/** 書院藏書閣收藏的古籍：找到後捐給書院，永久得到小加成。items.ts 會引用這個檔案，不可引用其他執行期模組 */
export type TomeStat = /** 熟練度獲得 % */ 'mastery' | /** 講課經驗 % */ 'lesson' | /** 學費 −% */ 'fee' | /** 同伴課堂 % */ 'crew' | /** 武器講座 % */ 'arms' | /** 進修時間 −% */ 'term' | /** 考試秒數 */ 'exam' | /** 每天多抄幾份圖紙 */ 'copy' | /** 每天多讀幾本技能書 */ 'book' | /** 學習點 */ 'point';
type From = { k: 'zone'; z: ZoneId[]; at: string } | { k: 'boss'; t: EnemyType; at: string } | { k: 'maze'; d: number; at: string } | { k: 'curio'; at: string };
interface Tome { name: string; desc: string; stat: TomeStat; v: number; text: string; from: From; /** 書皮 */ c: string }
export const TOMES = {
  tome_forest: { name: '《護林歲時記》', desc: '一位護林員記下的四季，最後一頁停在初雪。', stat: 'lesson', v: 10, text: '每日講課經驗 +10%', from: { k: 'zone', z: ['forest'], at: '松樹林的箱子' }, c: '#3f7a4a' },
  tome_quarry: { name: '《礦脈輿圖》', desc: '手繪的岩層剖面，旁邊標著當年的米價。', stat: 'fee', v: 10, text: '書院學費 −10%', from: { k: 'zone', z: ['quarry'], at: '採石場的箱子' }, c: '#8a7a5a' },
  tome_clinic: { name: '《百草問對》', desc: '老醫師與學徒的一百個問答，第一百題沒有答案。', stat: 'crew', v: 20, text: '同伴課堂經驗 +20%', from: { k: 'zone', z: ['hospital', 'hospital_2f'], at: '廢棄醫院的箱子' }, c: '#c8504a' },
  tome_drill: { name: '《兵器訓練綱要》', desc: '每一頁都蓋著「限閱」，每一頁都有人偷偷做過筆記。', stat: 'arms', v: 20, text: '武器講座熟練 +20%', from: { k: 'zone', z: ['base', 'base_b1', 'base_b2'], at: '軍事基地的箱子' }, c: '#5a6a3a' },
  tome_snow: { name: '《雪線行記》', desc: '寫給下一個上山的人，字跡愈到後面愈淡。', stat: 'term', v: 15, text: '進修所需時間 −15%', from: { k: 'zone', z: ['snowcamp'], at: '雪嶺營地的箱子' }, c: '#5a90b8' },
  tome_zero: { name: '《零號觀察筆記》', desc: '「它會模仿我翻書的動作。」', stat: 'mastery', v: 5, text: '職業熟練度獲得 +5%', from: { k: 'zone', z: ['institute'], at: '研究所的容器' }, c: '#4aa890' },
  tome_wall: { name: '《洞窟壁書》', desc: '從岩壁拓下來的圖案，畫的是一群人圍著一個影子練武。', stat: 'exam', v: 10, text: '考試時間 +10 秒', from: { k: 'boss', t: 'boss', at: '擊倒洞穴巨怪' }, c: '#8a5a3a' },
  tome_rail: { name: '《末班車日誌》', desc: '三十年準點，只有最後一天寫著「誤點」。', stat: 'mastery', v: 5, text: '職業熟練度獲得 +5%', from: { k: 'boss', t: 'conductor', at: '擊倒末班車長' }, c: '#3a4a7a' },
  tome_mask: { name: '《面具戲譜》', desc: '七張臉譜，七種笑法，沒有一種是真的在笑。', stat: 'copy', v: 1, text: '每天多抄錄 1 份圖紙碎片', from: { k: 'boss', t: 'ringmaster', at: '擊倒面具團長' }, c: '#a03a78' },
  tome_dark: { name: '《無燈集》', desc: '作者在黑暗裡寫完整本，行與行都疊在一起。', stat: 'book', v: 1, text: '每天多研讀 1 本技能書', from: { k: 'maze', d: 1, at: '無盡迷宮的寶箱' }, c: '#3a3448' },
  tome_deep: { name: '《深層方誌》', desc: '記載地下十層以後的風土，物產一欄只有「回聲」。', stat: 'point', v: 1, text: '每天學習點 +1', from: { k: 'maze', d: 10, at: '無盡迷宮第 10 層以後的寶箱' }, c: '#6a4aa8' },
  tome_noname: { name: '《無名抄本》', desc: '沒有書名，也沒有作者，封底寫著「請傳下去」。', stat: 'lesson', v: 10, text: '每日講課經驗 +10%', from: { k: 'curio', at: '鑑定未鑑定遺物' }, c: '#b8934a' },
} as const satisfies Record<string, Tome>;
export type TomeId = keyof typeof TOMES;
export const TOME_IDS = Object.keys(TOMES) as TomeId[];
export const isTome = (id: unknown): id is TomeId => typeof id === 'string' && Object.hasOwn(TOMES, id);
export const tomeOf = (id: TomeId): Tome => TOMES[id];

/** 進修中的課程；until 為遊戲時間 */
export interface Course { k: 'topic' | 'audit'; id: PowerId; from: number; until: number }
export interface Academy {
  /** 已捐贈的古籍 */ give: TomeId[];
  /** 各古籍連續沒找到的次數 */ miss?: Partial<Record<TomeId, number>>;
  on?: Course;
  /** 考過 S 級 */ ace?: true;
  /** 熟練度加成累積的零頭，以百分之一計 */ frac?: number;
}
export const given = (s: Pick<SaveData, 'acad'>): readonly TomeId[] => s.acad?.give ?? [];
/** 已捐贈古籍的加成合計 */
export const tomeSum = (s: Pick<SaveData, 'acad'>, stat: TomeStat) => given(s).reduce((a, id) => a + (tomeOf(id).stat === stat ? tomeOf(id).v : 0), 0);

/** 每次開新箱、擊倒首領或鑑定的機率；連續沒找到達到次數後必定出現 */
export const TOME_ODDS = { zone: 0.06, maze: 0.05, boss: 0.3, curio: 0.08 }, TOME_PITY = { zone: 25, maze: 30, boss: 4, curio: 15 };
export type TomeSrc = { zone: ZoneId } | { boss: EnemyType } | { maze: number } | { curio: true };
const match = (f: From, q: TomeSrc) => ('zone' in q ? f.k === 'zone' && f.z.includes(q.zone) : 'boss' in q ? f.k === 'boss' && f.t === q.boss : 'maze' in q ? f.k === 'maze' && q.maze >= f.d : f.k === 'curio');
/** 判定是否找到古籍；has 回報玩家手上或家裡是否已經有這本，已有或已捐的不再出現 */
export function rollTome(s: SaveData, q: TomeSrc, has: (id: TomeId) => boolean, R: () => number = Math.random): TomeId | null {
  if (s.week !== undefined) return null;
  for (const id of TOME_IDS) {
    const f = tomeOf(id).from; if (!match(f, q) || given(s).includes(id) || has(id)) continue;
    const a = (s.acad ??= { give: [] }), miss = (a.miss ??= {}), n = (miss[id] ?? 0) + 1;
    if (R() < TOME_ODDS[f.k] || n >= TOME_PITY[f.k]) { delete miss[id]; return id; }
    miss[id] = n;
  }
  return null;
}
/** 輪迴後保留捐贈與考試紀錄；進行中的課程與零頭清除 */
export const keepAcad = (a: Academy | undefined): Academy | undefined => (a && (a.give.length || a.ace) ? { give: [...a.give], ...(a.ace ? { ace: true as const } : {}) } : undefined);
export function validAcad(x: unknown, power: (id: string) => boolean): boolean {
  if (x === undefined) return true;
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return false;
  const a = x as Academy, o = a.on, num = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e9;
  return Array.isArray(a.give) && a.give.every(isTome) && new Set(a.give).size === a.give.length
    && (a.miss === undefined || (typeof a.miss === 'object' && a.miss !== null && Object.entries(a.miss).every(([id, n]) => isTome(id) && Number.isInteger(n) && n >= 0 && n < TOME_PITY[tomeOf(id).from.k])))
    && (o === undefined || (typeof o === 'object' && o !== null && (o.k === 'topic' || o.k === 'audit') && power(o.id) && num(o.from) && num(o.until) && o.until >= o.from && o.until - o.from <= 2880))
    && (a.ace === undefined || a.ace === true) && (a.frac === undefined || (Number.isInteger(a.frac) && a.frac >= 0 && a.frac < 100));
}
