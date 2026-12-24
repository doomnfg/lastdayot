import type { Lot } from './festquest.ts';
import type { FestId } from './festival.ts';
import type { Lock, Note } from './lab.ts';
import type { EnemyType } from './zones.ts';

/** 節慶會場：同一套場地，外觀、敵人與首領依當時的節慶更換 */
export interface HallDef {
  name: string; desc: string; /** 開門要找的零件 */ part: string; icon: string; foes: Partial<Record<EnemyType, number>>;
  /** 最深處的首領；第一隻是該節慶的活動首領 */ last: EnemyType;
  wall: [string, string, string]; /** 地面、輸送帶大廳、首領廳、最深處 */ floor: [string, string, string, string]; lamp: string; /** 輸送帶上的貨物 [箱子, 緞帶] */ goods: [string, string][];
  /** 任務線：標題、六句對白與要交的物資 */ quest: { title: string; say: string[]; bring: Lot[] };
}
export const HALLS: Record<FestId, HallDef> = {
  xmas: { name: '聖誕工廠', desc: '輸送帶還在轉，做玩具的卻不是精靈。', part: '齒輪', icon: '⚙️', foes: { walker: 8, runner: 4, frostling: 5, bloater: 2 }, last: 'wendigo',
    wall: ['#e8e2d6', '#b3262a', '#2c6b3c'], floor: ['#8d8a84', '#75808a', '#7a4a44', '#b8ccd8'], lamp: '#ffd9a0', goods: [['#c4282c', '#ffd76a'], ['#2f7f4a', '#f2f0ea'], ['#3c78b0', '#f2f0ea']],
    quest: { title: '找回聖誕節', bring: [['cloth', 10], ['rope', 5], ['plank', 10]], say: ['工廠還亮著燈，可是精靈一個都沒回來。先幫我把附近的喪屍趕遠一點。', '雪橇壞了，需要布料、繩子和木板才修得好。', '雪橇好了。請到聖誕工廠看看裡面出了什麼事。', '大廳的機關門少了三個齒輪，應該散落在兩側的房間。', '裡面傳來鹿角刮牆的聲音……那不是馴鹿。', '你把聖誕節帶回來了。這些禮物，是精靈們留給你的。'] } },
  newyear: { name: '煙火工廠', desc: '庫存還有整年份的煙火，和一群等著倒數的喪屍。', part: '引信', icon: '🧨', foes: { walker: 8, runner: 5, jester: 5, bloater: 2 }, last: 'clown',
    wall: ['#3a4468', '#ffd76a', '#232a48'], floor: ['#5a5f70', '#4a5068', '#6a3a4a', '#3f3a5a'], lamp: '#ffe07a', goods: [['#c4282c', '#ffd76a'], ['#3c78b0', '#ffd76a'], ['#75509c', '#ffd76a']],
    quest: { title: '跨年煙火', bring: [['gunpowder', 5], ['cloth', 8], ['rope', 5]], say: ['沒有煙火算什麼跨年？先把吵人的喪屍清一清。', '火藥不夠了，再幫我找些布和繩子。', '材料齊了，還缺發射器。它在煙火工廠裡。', '機關門要三條引信才炸得開，去兩側房間找找。', '發射器被一個愛笑的傢伙霸占了。小心他的炸彈。', '看！天空亮了。新的一年，一起活下去。'] } },
  lunar: { name: '廟會大街', desc: '燈籠一盞盞亮著，逛廟會的人卻都沒有影子。', part: '燈籠', icon: '🏮', foes: { jiangshi: 9, walker: 5, runner: 3, talisman: 2 }, last: 'fallen',
    wall: ['#b8322a', '#ffd76a', '#6a2018'], floor: ['#8a7a68', '#7a6a5c', '#8a3028', '#5a4438'], lamp: '#ffb070', goods: [['#c4282c', '#ffd76a'], ['#d9a72f', '#c4282c'], ['#e8dcc4', '#c4282c']],
    quest: { title: '除舊布新', bring: [['cloth', 10], ['charcoal', 10], ['plank', 8]], say: ['過年前要大掃除，外面那些也一起掃一掃。', '婆婆要做燈籠，布、木炭和木板都要一點。', '廟會大街好久沒人去了，替婆婆去看看吧。', '街底的大門要掛滿三盞燈籠才會開。', '有個持劍的人守在廟前，他忘記自己是誰了。', '年獸走了，迷路的人也安息了。來，這是你的大紅包。'] } },
  dragon: { name: '龍舟倉庫', desc: '江水倒灌進倉庫，龍舟底下有東西在游。', part: '船槳', icon: '🛶', foes: { finner: 7, walker: 6, crab: 4, jelly: 2 }, last: 'kraken',
    wall: ['#6a8a86', '#d9a72f', '#3a5450'], floor: ['#6f7a72', '#55706e', '#4a6a4a', '#33606c'], lamp: '#c8ffe8', goods: [['#6a8a3a', '#e8dcc4'], ['#8a6a44', '#6a8a3a'], ['#c8a45a', '#4a6a2a']],
    quest: { title: '龍舟下水', bring: [['plank', 12], ['rope', 6], ['nails', 20]], say: ['划船前要先熱身，去打倒幾隻喪屍吧。', '船身破了洞，木板、繩子和釘子都要。', '船補好了，但龍頭還在倉庫裡，幫我搬出來。', '倉庫的閘門要插上三支船槳才絞得動。', '水底那團黑影很大，千萬別被捲下去。', '龍舟下水了！今年一定風調雨順。'] } },
  moon: { name: '月餅工廠', desc: '烤箱還熱著，月光照不進來。', part: '餅模', icon: '🥮', foes: { ghoul: 6, walker: 6, wraith: 3, stalker: 2 }, last: 'lich',
    wall: ['#4a4a78', '#ffe07a', '#2c2c50'], floor: ['#5f6070', '#565a78', '#6a5a3a', '#2f2f54'], lamp: '#fff0b0', goods: [['#d9a45a', '#8a5a2a'], ['#c8843a', '#ffe07a'], ['#8a4a6a', '#ffe07a']],
    quest: { title: '月圓人團圓', bring: [['wheat', 6], ['berries', 10], ['charcoal', 8]], say: ['月亮這麼圓，路上卻這麼危險，先清一清吧。', '想做月餅要有小麥、莓果和木炭。', '餅模都在工廠裡，只有那裡才做得出來。', '工廠的內門嵌著三個餅模的凹槽，找齊就會開。', '有個不肯離席的賓客坐在最裡面，等了很久很久。', '月餅出爐了。這一塊，留給還沒回家的人。'] } },
  hallow: { name: '南瓜鬼屋', desc: '不給糖，就留下來。', part: '南瓜燈', icon: '🎃', foes: { skeleton: 7, walker: 6, jester: 3, screamer: 1 }, last: 'butcher',
    wall: ['#4a3a50', '#e07a2a', '#2a2030'], floor: ['#5a5048', '#4a4450', '#6a3a1a', '#3a2a34'], lamp: '#ff9a48', goods: [['#e07a2a', '#2a2030'], ['#75509c', '#e07a2a'], ['#3a3a3a', '#e07a2a']],
    quest: { title: '不給糖就搗蛋', bring: [['pumpkin', 3], ['cloth', 8], ['charcoal', 8]], say: ['今晚出門的不全是小朋友，先趕走真的那些。', '我要刻南瓜燈，南瓜可以自己種，也要布和木炭。', '最棒的鬼屋在鎮外，膽子夠大就進去看看。', '鬼屋的門認得三盞南瓜燈，找齊它才肯開。', '廚房裡有人在磨刀，磨了一整夜。', '好膽量！這桶糖果全是你的。'] } },
};
/** 輸送帶：站在上面會被往 dir 的方向推，盡頭是壓床 */
export interface Belt { x: number; z: number; w: number; d: number; dir: 1 | -1 }
export const BELTS: Belt[] = [{ x: 0, z: 18, w: 31.4, d: 4, dir: 1 }, { x: 0, z: 10, w: 31.4, d: 4, dir: -1 }, { x: 0, z: 2, w: 31.4, d: 4, dir: 1 }];
export const BELT_SPEED = 3, BELT_FOE = 1.3, /** 壓床的長度、間隔秒數與占最大生命的傷害 */ PRESS = { w: 2.2, every: 1.6, hurt: 0.12 };
export const beltAt = (list: Belt[] | undefined, x: number, z: number) => list?.find((b) => Math.abs(b.x - x) < b.w / 2 && Math.abs(b.z - z) < b.d / 2);
export const inPress = (b: Belt, x: number) => (x - b.x) * b.dir > b.w / 2 - PRESS.w;
export const HALL_LOCKS: Lock[] = [{ id: 'gears', x: 0, z: -6, w: 4.6, d: 0.36, room: [-33, -19, 33, -6] }, { id: 'final', x: 0, z: -19, w: 4.6, d: 0.36, room: [-33, -33, 33, -19] }];
/** 四個房間選三個放零件 */
export const partSpots = (seed: number): Note[] => ([[-28, 12.5], [28, 12.5], [-28, -2.5], [28, -2.5]] as [number, number][]).filter((_, i) => i !== seed % 4).map(([x, z], i) => ({ i, x, z }));
/** 最深處首領的基礎生命下限；借用異世界首領時補到這個值 */
export const LAST_HP = 1300;
export const HALL_BOSS = [{ x: 0, z: -13.5 }, { x: 0, z: -27 }];
