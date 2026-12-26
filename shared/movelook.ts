/** 首領招式的畫面風格：只影響特效，不影響範圍與傷害 */
export type MoveLook = 'rock' | 'blood' | 'shock' | 'acid' | 'water' | 'cannon' | 'steel' | 'card' | 'firework' | 'shade' | 'spore' | 'sound' | 'laser' | 'star' | 'sword' | 'war' | 'ghost' | 'fire' | 'ice' | 'snow' | 'gift' | 'moon' | 'bat' | 'feather' | 'pumpkin';
const GROUPS: Record<MoveLook, string> = {
  rock: '末日重擊 坑頂落石 地裂拳 落石 隧道落石 重擊 砸場 液壓重踏 踏地 裂地突襲 天降碎岩 狂怒震波 碎骨飛刺', blood: '橫掃 巨爪 撕抓 撕裂 撲擊 零距離 血月斬 緋紅利爪 血雨 化為血霧 緋紅領域', shock: '深淵脈衝 震地警棍 電磁脈衝 覺醒脈衝', acid: '腐蝕噴發 酸液噴吐 血清雨',
  water: '觸手橫掃 觸手突刺 潛入船底 巨浪 怒濤 潛水 漩渦 水柱', cannon: '火砲齊射 引爆坑道', steel: '鑽地突進 鑽頭橫掃 拔刀衝刺 彎刀橫掃 長鞭突進 列車衝撞', card: '飛牌', firework: '煙火秀 三、二、一 煙火噴射', shade: '虛空步 大變活人 影步 煙幕 鬼影重擊',
  spore: '孢子爆發 感染脈衝', sound: '悲鳴 共鳴尖嘯 回聲 音爆 震天吼 末班汽笛', laser: '貫穿雷射 衛星打擊', star: '星屑 群星墜落', sword: '裂空斬 審判之刃 萬劍歸宗 縮地 劍雨 誅仙劍陣', war: '衝陣 橫掃千軍 戰鼓 萬箭齊發 年獸衝撞', ghost: '冥火 骨矢 死亡波紋 萬骨穿心',
  fire: '岩漿吐息 提燈橫掃 黑焰 烈焰吐息 隕火 炎爆衝撞', ice: '寒冰吐息 霜環 冰錐 寒氣吐息 冰封千里', snow: '雪崩衝撞 震雪重擊 鹿角衝撞 雪中潛行 寒風 雪橇衝撞', gift: '禮物轟炸', moon: '月蝕 月步 搗藥重擊 月暈', bat: '蝙蝠群', feather: '俯衝 振翅狂風 掠襲 飛羽', pumpkin: '南瓜炸彈',
};
export const MOVE_LOOK: Record<string, MoveLook> = Object.fromEntries(Object.entries(GROUPS).flatMap(([k, v]) => v.split(' ').map((n) => [n, k as MoveLook])));
export const lookOf = (name: string): MoveLook => MOVE_LOOK[name] ?? 'rock';
