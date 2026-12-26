import type { SaveData } from './save.ts';

/** 連鎖劇情的長期影響：完成後依選的立場生效 */
export type SagaPerk = 'judge' | 'truth' | 'guards' | 'shops' | 'mates' | 'honor';
/** 影響對應第幾條劇情、哪個立場 */
const WHERE: Record<SagaPerk, [number, number]> = { judge: [0, 0], truth: [0, 1], guards: [1, 0], shops: [1, 1], mates: [2, 0], honor: [2, 1] };
export const SAGA_STEPS = 3;
export interface SagaState { /** 已完成的段數；3 為全部完成 */ step: number; /** 第三段之前選的立場 */ side?: 0 | 1 }
export const sagaPerk = (s: Pick<SaveData, 'adv'>, k: SagaPerk): boolean => { const [i, side] = WHERE[k], q = s.adv?.saga?.[i]; return !!q && q.step >= SAGA_STEPS && q.side === side; };
export const validSaga = (x: unknown, n: number) => x === undefined || (Array.isArray(x) && x.length <= n && x.every((q) => typeof q === 'object' && q !== null && Number.isInteger(q.step) && q.step >= 0 && q.step <= SAGA_STEPS
  && (q.side === undefined ? q.step < SAGA_STEPS : (q.side === 0 || q.side === 1) && q.step >= SAGA_STEPS - 1)));
