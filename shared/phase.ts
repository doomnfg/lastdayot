import type { MoveLook } from './movelook.ts';
import type { Move, Shape } from './moves.ts';
import type { EnemyType } from './zones.ts';

/** 首領第二階段：生命剩一半時變身，換上新的外觀並多一招招牌技 */
export interface Phase { /** 加在名字前面的稱呼 */ pre: string; color: string; say: string; move: Move; look: MoveLook }
/** 變身後的傷害、速度與體型倍率；sec 為變身時的吼叫秒數 */
export const TURN = { at: 0.5, dmg: 1.12, fast: 1.08, size: 1.14, sec: 1 };
/** 三種新招式：往八方裂開、朝你連環落下、先圍住再砸中間 */
const FORM: Partial<Record<Shape, Omit<Move, 'k' | 'name'>>> = {
  star: { max: 13, wind: 1, cd: 7, dmg: 1.15, r: 11, n: 6 },
  march: { min: 1.5, max: 15, wind: 0.8, cd: 6, dmg: 1.15, r: 2.2, n: 7 },
  cage: { min: 1, max: 15, wind: 1.05, cd: 7, dmg: 1, r: 1.9, n: 8 },
};
/** 只取招式形狀，給沒有第二階段的敵人用 */
export const formMove = (k: 'star' | 'march' | 'cage', name: string): Move => ({ k, name, ...FORM[k]! });
const p = (pre: string, color: string, k: 'star' | 'march' | 'cage', name: string, look: MoveLook, say: string, n?: number): Phase => ({ pre, color, say, look, move: { k, name, ...FORM[k]!, ...(n ? { n } : {}) } });
export const PHASES: Partial<Record<EnemyType, Phase>> = {
  boss: p('暴怒', '#ff7a3a', 'star', '崩山裂地', 'rock', '捶著胸口怒吼，腳下的岩層裂開了！'),
  titan: p('失控', '#9ae02a', 'cage', '毒沼圍城', 'acid', '體內的藥劑全部外洩，地面開始冒泡！'),
  butcher: p('血宴', '#e0303a', 'march', '剁骨連斬', 'blood', '舔了舔刀上的血，愈砍愈快！'),
  clown: p('狂笑', '#ff5ac8', 'cage', '驚喜連環炸', 'firework', '的笑聲停不下來，口袋裡全是炸彈！'),
  overlord: p('真身', '#a05aff', 'star', '終焉裁決', 'shade', '褪去外殼，露出了真正的模樣！', 8),
  foreman: p('過載', '#ffb04a', 'march', '連鎖爆破', 'cannon', '拉下引爆桿，炸藥一路炸過來！'),
  warden: p('暴走', '#6ad8ff', 'cage', '高壓牢籠', 'shock', '把電流開到最大，要把你關起來！'),
  zero: p('覺醒', '#ff5a6a', 'star', '血清洪流', 'blood', '把剩下的血清一次打進體內！'),
  siren: p('破喉', '#f0f4ff', 'star', '八方迴響', 'sound', '的聲帶撕裂了，聲音從四面八方傳來！', 8),
  raven: p('夜影', '#8a7ad8', 'march', '千羽追魂', 'feather', '展開披風，黑羽鋪天蓋地！'),
  eden: p('最終協議', '#ff4a5a', 'star', '全域掃射', 'laser', '解除所有限制：清除目標。', 8),
  mora: p('星蝕', '#b88aff', 'cage', '星落牢籠', 'star', '念出禁忌的咒文，星星開始墜落！'),
  krampus: p('失控', '#ff5a4a', 'march', '禮物大遊行', 'gift', '把整袋禮物倒了出來，每一個都在倒數！'),
  wendigo: p('飢餓', '#d0ecff', 'cage', '白夜獵場', 'snow', '的飢餓到了極限，風雪把你圍住了！'),
  chrono: p('歸零', '#ffd76a', 'star', '跨年煙火', 'firework', '的指針全部歸零，最後一場煙火開始了！', 8),
  nian: p('破歲', '#ff6a2a', 'march', '爆竹連環', 'cannon', '踩爛了滿地爆竹，一路炸過來！'),
  drowned: p('漲潮', '#4ab8e8', 'cage', '溺水漩渦', 'water', '張開雙手，江水從地底湧上來！'),
  moonhare: p('滿月', '#ffe08a', 'march', '連環月擊', 'moon', '沐浴在月光下，愈跳愈高！'),
  jack: p('萬鬼夜行', '#ff8a2a', 'cage', '南瓜燈陣', 'pumpkin', '點亮了所有南瓜燈！'),
  snowbeast: p('雪崩', '#bfe6ff', 'star', '冰河裂隙', 'ice', '一掌拍下，腳下的冰河裂開了！'),
  fallen: p('入魔', '#7af0e0', 'star', '天劍八方', 'sword', '雙眼轉黑，萬劍齊鳴！', 8),
  wargod: p('不滅', '#ffb04a', 'march', '鐵騎踏陣', 'war', '舉起戰旗，千軍萬馬踏地而來！'),
  lich: p('不朽', '#3ae0a0', 'cage', '亡魂祭壇', 'ghost', '捏碎了命匣，亡魂圍了上來！'),
  pyro: p('焚天', '#ff6a1a', 'march', '龍焰焦土', 'fire', '的鱗片燒得通紅，大地化為焦土！'),
  cryo: p('永凍', '#8ae0ff', 'cage', '冰晶牢獄', 'ice', '展開雙翼，空氣瞬間結冰！'),
  captain: p('亡靈', '#ffcf6a', 'march', '側舷齊轟', 'cannon', '下令所有火砲，全部開火！'),
  kraken: p('深淵', '#4ab8e8', 'star', '八爪亂舞', 'water', '八隻觸手全部竄出海面！', 8),
  ringmaster: p('終場', '#ff4a6a', 'cage', '謝幕鋼圈', 'card', '鞠了個躬：「接下來是壓軸。」'),
  chimera: p('完全體', '#b0d84a', 'star', '增生荊棘', 'spore', '的身體再次增生，荊棘刺穿了地面！'),
  conductor: p('脫軌', '#ff8a3a', 'march', '幽靈列車', 'steel', '拉響汽笛，看不見的列車衝了過來！', 8),
  bloodlord: p('真祖', '#e0303a', 'cage', '鮮血棺木', 'blood', '吸乾了月光，血從地面升起！'),
  roc: p('風暴', '#d8d8f0', 'star', '風刃亂羽', 'feather', '捲起暴風，羽毛像刀一樣飛出來！', 8),
  wyrm: p('熔核', '#ff8a2a', 'star', '熔岩裂脈', 'fire', '的背甲裂開，岩漿沿著地縫噴出！'),
};
export const FORM_TEXT: Record<'star' | 'march' | 'cage', string> = {
  star: '往八個方向裂開，站到兩道紅線中間', march: '一路炸到你面前，往旁邊橫移', cage: '先圍住四周，再砸中間：先站著別動，外圈落下後馬上離開',
};
export const formText = (t: EnemyType) => FORM_TEXT[PHASES[t]!.move.k as 'star'];
