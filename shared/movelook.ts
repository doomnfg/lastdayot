/** 首領招式的畫面風格：只影響特效，不影響範圍與傷害 */
export type MoveLook = 'rock' | 'blood' | 'shock' | 'acid' | 'water' | 'cannon' | 'steel' | 'card' | 'firework' | 'shade' | 'spore' | 'sound' | 'laser' | 'star' | 'sword' | 'war' | 'ghost' | 'fire' | 'ice' | 'snow' | 'gift' | 'moon' | 'bat' | 'feather' | 'pumpkin';
const GROUPS: Record<MoveLook, string> = {
  rock: '末日重擊 坑頂落石 地裂拳 落石 隧道落石 重擊 砸場 液壓重踏 踏地 裂地突襲 天降碎岩 狂怒震波 碎骨飛刺 崩山裂地 裂地重踏', blood: '橫掃 巨爪 撕抓 撕裂 撲擊 零距離 血月斬 緋紅利爪 血雨 化為血霧 緋紅領域 剁骨連斬 血清洪流 鮮血棺木 血色圍獵', shock: '深淵脈衝 震地警棍 電磁脈衝 覺醒脈衝 高壓牢籠 追獵落雷', acid: '腐蝕噴發 酸液噴吐 血清雨 毒沼圍城',
  water: '觸手橫掃 觸手突刺 潛入船底 巨浪 怒濤 潛水 漩渦 水柱 溺水漩渦 八爪亂舞', cannon: '火砲齊射 引爆坑道 連鎖爆破 爆竹連環 側舷齊轟', steel: '鑽地突進 鑽頭橫掃 拔刀衝刺 彎刀橫掃 長鞭突進 列車衝撞 幽靈列車', card: '飛牌 謝幕鋼圈', firework: '煙火秀 三、二、一 煙火噴射 驚喜連環炸 跨年煙火', shade: '虛空步 大變活人 影步 煙幕 鬼影重擊 終焉裁決',
  spore: '孢子爆發 感染脈衝 增生荊棘', sound: '悲鳴 共鳴尖嘯 回聲 音爆 震天吼 末班汽笛 八方迴響', laser: '貫穿雷射 衛星打擊 全域掃射', star: '星屑 群星墜落 星落牢籠', sword: '裂空斬 審判之刃 萬劍歸宗 縮地 劍雨 誅仙劍陣 天劍八方', war: '衝陣 橫掃千軍 戰鼓 萬箭齊發 年獸衝撞 鐵騎踏陣', ghost: '冥火 骨矢 死亡波紋 萬骨穿心 亡魂祭壇',
  fire: '岩漿吐息 提燈橫掃 黑焰 烈焰吐息 隕火 炎爆衝撞 龍焰焦土 熔岩裂脈', ice: '寒冰吐息 霜環 冰錐 寒氣吐息 冰封千里 冰河裂隙 冰晶牢獄', snow: '雪崩衝撞 震雪重擊 鹿角衝撞 雪中潛行 寒風 雪橇衝撞 白夜獵場', gift: '禮物轟炸 禮物大遊行', moon: '月蝕 月步 搗藥重擊 月暈 連環月擊', bat: '蝙蝠群', feather: '俯衝 振翅狂風 掠襲 飛羽 千羽追魂 風刃亂羽', pumpkin: '南瓜炸彈 南瓜燈陣',
};
export const MOVE_LOOK: Record<string, MoveLook> = Object.fromEntries(Object.entries(GROUPS).flatMap(([k, v]) => v.split(' ').map((n) => [n, k as MoveLook])));
export const lookOf = (name: string): MoveLook => MOVE_LOOK[name] ?? 'rock';
