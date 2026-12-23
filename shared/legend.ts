/** 傳說武器的專屬效果；數值與說明共用 */
export type LegendId = 'chain' | 'reap' | 'quake' | 'inferno' | 'frost' | 'judge' | 'plasma' | 'arcane';
export const LX = {
  chain: { n: 3, r: 5, dmg: 0.6 }, reap: { heal: 0.1 }, quake: { r: 3, dmg: 0.5, stun: 0.7 },
  inferno: { dmg: 1, sec: 4, r: 2.5 }, frost: { p: 0.12, sec: 1.5 }, judge: { below: 0.2, elite: 0.35 },
  plasma: { r: 2.4, dmg: 0.45 }, arcane: { slow: true, heal: 0.05 },
};
const pct = (n: number) => `${Math.round(n * 100)}%`;
export const LEGENDS: Record<LegendId, { name: string; desc: string }> = {
  chain: { name: '連鎖閃電', desc: `命中時電弧跳向 ${LX.chain.r} 公尺內最多 ${LX.chain.n} 個敵人，各造成 ${pct(LX.chain.dmg)} 傷害` },
  reap: { name: '收割', desc: `揮砍面前所有敵人，造成傷害的 ${pct(LX.reap.heal)} 轉為生命` },
  quake: { name: '震地', desc: `命中時震波對 ${LX.quake.r} 公尺內造成 ${pct(LX.quake.dmg)} 傷害並暈眩 ${LX.quake.stun} 秒` },
  inferno: { name: '煉獄', desc: `命中後 ${LX.inferno.sec} 秒內再造成 ${pct(LX.inferno.dmg)} 傷害，火焰會蔓延到 ${LX.inferno.r} 公尺內的敵人` },
  frost: { name: '霜噬', desc: `命中必定減速，並有 ${pct(LX.frost.p)} 機率凍結 ${LX.frost.sec} 秒` },
  plasma: { name: '電漿爆裂', desc: `命中時爆裂，對 ${LX.plasma.r} 公尺內的敵人造成 ${pct(LX.plasma.dmg)} 傷害` },
  arcane: { name: '星光共鳴', desc: `貫穿路徑上的所有敵人並使其減速，造成傷害的 ${pct(LX.arcane.heal)} 轉為生命` },
  judge: { name: '審判', desc: `子彈貫穿所有敵人；一般敵人生命低於 ${pct(LX.judge.below)} 時直接擊倒，對首領傷害 +${pct(LX.judge.elite)}` },
};
export const LEGEND_ITEMS = ['storm_bow', 'blood_blade', 'quake_hammer', 'dragon_shotgun', 'frost_smg', 'judge_rifle'] as const;
