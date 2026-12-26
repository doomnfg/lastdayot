import type { SaveData } from './save.ts';
import { arrival, hash, openSpot } from './worldgen.ts';
import type { World } from './worldgen.ts';
import { ZONES } from './zones.ts';
import type { ZoneId } from './zones.ts';

/** 探索筆記：每張地圖三頁散落的紀錄與一處隱藏地點，找齊後得到永久加成 */
export interface Leaf { name: string; text: string }
interface Trail { /** 加成：skills.ts 的加成名稱、數值與說明 */ stat: string; v: number; perk: string; pages: [Leaf, Leaf, Leaf]; place: Leaf }
const L = (name: string, text: string): Leaf => ({ name, text });
export const TRAILS = {
  forest: { stat: 'harvest', v: 0.03, perk: '採集時多 3% 機率雙倍', pages: [L('護林員日誌', '第三週，鹿群往北走了。牠們比我們早知道。'), L('露營清單', '帳篷、手電筒、棉花糖。最後一項被用力圈了起來。'), L('樹皮上的刻字', '「往南有煙，不要去。」刀痕還很新。')], place: L('瞭望石堆', '有人疊了七塊石頭，最上面那塊壓著一張全家福。') },
  savanna: { stat: 'beast', v: 0.06, perk: '寵物傷害 +6%', pages: [L('獸醫的筆記', '動物沒有被感染。牠們只是不再怕我們了。'), L('觀光手冊', '請勿下車、請勿餵食。旁邊補了一行：請勿停留。'), L('撕下的車票', '動物園單程票兩張，沒有剪過。')], place: L('象塚', '巨大的白骨圍成一圈，中間長滿了花。') },
  quarry: { stat: 'deft', v: 0.03, perk: '採集速度 +3%', pages: [L('爆破排程', '下午兩點，請確認無人。確認欄是空的。'), L('工頭的便條', '阿良欠早餐店兩百三，發薪日記得提醒他。'), L('石板塗鴉', '一個笑臉，下面寫著「今天也沒塌」。')], place: L('未爆孔', '鑽好的炸藥孔裡塞著一封寫給女兒的信。') },
  gas: { stat: 'ranged', v: 0.03, perk: '弓與槍械傷害 +3%', pages: [L('加油收據', '九五加滿，備註：趕時間，老婆要生了。'), L('大夜班交接', '凌晨三點有人敲玻璃，不要開。他昨天也敲過。'), L('車窗上的紙條', '「我往漁港去了，看到就跟上來。」')], place: L('屋頂帳篷', '一個人在這裡守了二十九天，日曆畫到第三十格。') },
  hospital: { stat: 'vitality', v: 8, perk: '生命上限 +8', pages: [L('病歷第零頁', '患者意識清楚，只是一直說他聽得見別人的心跳。'), L('護理站白板', '等候時間：請勿離開。'), L('小熊貼紙', '貼在點滴架上，背面寫著：你很勇敢。')], place: L('頂樓的椅子', '一張椅子面向日出，扶手磨得很亮。') },
  cave: { stat: 'stealth', v: 0.05, perk: '潛行時被發現的距離 −5%', pages: [L('探洞者手記', '關燈以後，牆壁在呼吸。'), L('斷掉的繩結', '繩子不是磨斷的，是從下面被解開的。'), L('孩子的手印', '十一個手印排成一排，高度都一樣。')], place: L('地底湖', '水面沒有倒影，丟進石頭也沒有聲音。') },
  mine: { stat: 'harvest', v: 0.03, perk: '採集時多 3% 機率雙倍', pages: [L('坑口公告', '發現未知金屬者，獎金一個月。'), L('金絲雀的名牌', '「小黃，服務滿三年，光榮退休。」'), L('便當盒蓋', '背面用釘子刻著：不要挖隕石。')], place: L('封死的坑道', '木板是從裡面釘上的。') },
  base: { stat: 'ranged', v: 0.04, perk: '弓與槍械傷害 +4%', pages: [L('值星官日報', '口令改為「回家」。沒有人答得出回令。'), L('沒寄出的信', '媽，伙食很好，不用擔心。日期是淪陷那天。'), L('射擊成績單', '滿分。備註：目標是昨天的室友。')], place: L('旗桿下', '國旗折得很整齊，壓在一雙擦亮的靴子下面。') },
  subway: { stat: 'swift', v: 0.02, perk: '移動速度 +2%', pages: [L('時刻表', '末班車之後，有人用紅筆多加了一班。'), L('失物招領單', '左腳皮鞋一隻、假牙一副、婚戒兩只。'), L('月台廣播稿', '請退到黃線後面。這句話劃掉了又寫，寫了又劃掉。')], place: L('站長的鋼琴', '塞在維修間裡的舊鋼琴，只有一個鍵還會響。') },
  mall: { stat: 'scavenge', v: 0.05, perk: '開新箱子時多 5% 機率多一份物資', pages: [L('週年慶傳單', '全館五折，最後一天。真的是最後一天。'), L('試衣間塗鴉', '「外面的模特兒剛剛轉頭了。」'), L('走失兒童紀錄', '小男孩，五歲，穿紅外套。領回欄簽了名。')], place: L('旋轉木馬', '頂樓的小木馬上坐著一隻穿紅外套的布偶。') },
  prison: { stat: 'melee', v: 0.04, perk: '近戰傷害 +4%', pages: [L('探視登記簿', '同一個名字連續來了四百次，對方都沒有見她。'), L('牆上的正字', '劃到第一千零七天，改成了一朵花。'), L('獄警的鑰匙牌', '「先放他們出來，再鎖自己。」')], place: L('放風場的菜圃', '有人用湯匙種出一排番茄。') },
  harbor: { stat: 'appetite', v: 10, perk: '食物與水分上限 +10', pages: [L('漁獲帳本', '今天的魚會看人，全部放回去。'), L('燈塔值班表', '燈不能熄。後面三十格都簽了同一個人。'), L('漂流瓶', '「有人在孤島上。船長不是人。」')], place: L('防波堤的鞋', '十二雙鞋整齊排在水邊，鞋尖全都朝著岸上。') },
  funpark: { stat: 'vigor', v: 10, perk: '體力上限 +10', pages: [L('小丑排班', '今天只有四個小丑上班。監視器裡有五個。'), L('鬼屋意見卡', '「太真實了，最後那個鬼一直跟到停車場。」'), L('摩天輪票根', '背面寫著：在最高的地方答應我好嗎？')], place: L('最高的車廂', '車廂裡刻著兩個名字，和一個「好」。') },
  snowcamp: { stat: 'stomach', v: 0.04, perk: '食物與水分消耗 −4%', pages: [L('登山日記', '雪停了，可是腳印還在增加。'), L('冰封的收音機', '指針停在頻道 7。'), L('補給單', '木柴、木柴、木柴，還有一副撲克牌。')], place: L('雪人哨兵', '七個雪人面朝山谷，每一個都戴著真的帽子。') },
  institute: { stat: 'medic', v: 0.08, perk: '醫療用品的恢復量 +8%', pages: [L('實驗紀錄 01', '受試者零號很安靜，會替其他人蓋被子。'), L('實驗紀錄 47', '我們沒有製造牠。我們只是忘了把門關好。'), L('離職申請書', '理由欄只有一個字：怕。')], place: L('溫室的蘋果樹', '樹上綁著標籤：如果有人看見這裡，請替它澆水。') },
  island: { stat: 'fortune', v: 0.02, perk: '擊倒感染者時多 2% 機率得到金幣', pages: [L('航海日誌', '月亮變紅的時候，船員都說自己聽見了家鄉的歌。'), L('藏寶圖的角落', '打叉的地方被改了三次。'), L('瓶中的牙齒', '標籤寫著：船長的，別還給他。')], place: L('燈火墓園', '每塊木牌前都有一盞燈，燈油像是昨天才添過。') },
} as const satisfies Partial<Record<ZoneId, Trail>>;
export type TrailId = keyof typeof TRAILS;
export const TRAIL_IDS = Object.keys(TRAILS) as TrailId[];
export const isTrail = (z: string): z is TrailId => Object.hasOwn(TRAILS, z);
/** 一張地圖共四處：0～2 為筆記，3 為隱藏地點 */
export const TRAIL = { n: 4, page: 6, place: 15, xp: 25, all: 0.05, hp: 20 };
export const leafOf = (z: TrailId, i: number): Leaf => (i === 3 ? TRAILS[z].place : TRAILS[z].pages[i]);
export const foundIn = (s: SaveData, z: TrailId): number[] => s.trail?.[z] ?? [];
export const trailDone = (s: SaveData, z: TrailId) => foundIn(s, z).length >= TRAIL.n;
export const trailSum = (s: SaveData) => TRAIL_IDS.reduce((a, z) => a + foundIn(s, z).length, 0);
export const trailFull = (s: SaveData) => TRAIL_IDS.every((z) => trailDone(s, z));
/** 還沒找到的地點；地圖每次重生位置都會換 */
export function trailSpots(s: SaveData, z: ZoneId, w: World, seed: number): { i: number; x: number; z: number }[] {
  if (!isTrail(z)) return [];
  const got = foundIn(s, z), out: { i: number; x: number; z: number }[] = [], from = arrival(z), all: { x: number; z: number }[] = [];
  for (let i = TRAIL.n - 1; i >= 0; i--) {
    const l = Array.from({ length: i === 3 ? 6 : 3 }, (_, k) => openSpot(z, w, hash(`trail${i}:${k}:${seed}`), 1.1)).filter((p) => p !== null);
    // 隱藏地點放在離入口最遠的地方，筆記彼此分開
    const far = (p: { x: number; z: number }) => (i === 3 ? Math.hypot(p.x - from.x, p.z - from.z) : Math.min(99, ...all.map((o) => Math.hypot(o.x - p.x, o.z - p.z))));
    const p = l.sort((a, b) => far(b) - far(a))[0]; if (!p) continue;
    all.push(p); if (!got.includes(i)) out.push({ i, ...p });
  }
  return out;
}
/** 記下找到的一處；回傳是否剛好找齊這張地圖 */
export function findLeaf(s: SaveData, z: TrailId, i: number): { token: number; done: boolean } | null {
  if (foundIn(s, z).includes(i)) return null;
  (s.trail ??= {})[z] = [...foundIn(s, z), i];
  return { token: i === 3 ? TRAIL.place : TRAIL.page, done: trailDone(s, z) };
}
export function trailBonus(s: SaveData, stat: string): number {
  if (!s.trail) return 0;
  let v = 0; for (const z of TRAIL_IDS) if (TRAILS[z].stat === stat && trailDone(s, z)) v += TRAILS[z].v;
  if ((stat === 'melee' || stat === 'ranged' || stat === 'vitality') && trailFull(s)) v += stat === 'vitality' ? TRAIL.hp : TRAIL.all;
  return v;
}
export const trailName = (z: TrailId) => ZONES[z].name.replace(' 1F', '').replace(' B1', '');
export const validTrail = (x: unknown) => x === undefined || (typeof x === 'object' && x !== null && Object.entries(x).every(([z, l]) => isTrail(z) && Array.isArray(l) && l.length <= TRAIL.n && new Set(l).size === l.length && l.every((i) => Number.isInteger(i) && i >= 0 && i < TRAIL.n)));
