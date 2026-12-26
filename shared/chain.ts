import type { ArmKind } from './armsman.ts';

/** 武器連段：同一類武器連續命中會進到下一段，最後一段是終結技 */
export const CHAIN = { gap: 1.7, two: 1.1 };
export interface ChainDef { /** 幾段 */ n: number; name: string; text: string; /** 終結技的傷害倍率 */ fin: number; /** 波及其他敵人的比例與範圍 */ side?: number; r?: number }
export const CHAINS: Record<ArmKind, ChainDef> = {
  thrust: { n: 3, name: '破軍', text: '貫穿前方一整條直線並緩速', fin: 1.5, side: 0.9, r: 3 },
  cleave: { n: 3, name: '迴旋斬', text: '轉身橫掃四周並擊退', fin: 1.3, side: 0.75, r: 0.9 },
  crush: { n: 3, name: '裂地', text: '震開地面，周圍的敵人暈眩', fin: 1.35, side: 0.55, r: 2.7 },
  slash: { n: 3, name: '月牙斬', text: '揮出刀氣，斬過前方的敵人', fin: 1.5, side: 0.6, r: 4.6 },
  fist: { n: 3, name: '崩拳', text: '重拳擊退並打暈對方', fin: 2 },
  bow: { n: 3, name: '追心箭', text: '連續射中同一個目標的第 3 箭，傷害提高並緩速', fin: 1.5 },
  gun: { n: 8, name: '弱點連射', text: '連續射中同一個目標的第 8 發，傷害大幅提高', fin: 2.2 },
};
export interface ChainState { k: string; n: number; at: number; /** 遠程要打同一個目標 */ on?: string }
export const newChain = (): ChainState => ({ k: '', n: 0, at: -99 });
/** 命中一次；now 為真實秒數。回傳目前是第幾段 */
export function chainHit(c: ChainState, k: ArmKind, now: number, on?: string): number {
  const d = CHAINS[k], far = k === 'bow' || k === 'gun', keep = c.k === k && now - c.at <= CHAIN.gap && c.n < d.n && (!far || c.on === on);
  c.n = keep ? c.n + 1 : 1; c.k = k; c.at = now; c.on = on; return c.n;
}
export const isFin = (k: ArmKind, n: number) => n >= CHAINS[k].n;
export const chainMul = (k: ArmKind, n: number) => (isFin(k, n) ? CHAINS[k].fin : n === 2 && CHAINS[k].n === 3 ? CHAIN.two : 1);
