import type { Enemy, Game } from './game.ts';
import type { Collider } from './physics.ts';
import type { Weather } from '../../shared/weather.ts';

/** 可以按 E 互動的地點 */
export interface Spot { x: number; z: number; r: number; hint: string; use(): void }
export interface Mark { x: number; z: number; name: string; color: string }
/** 敵人暫時改打的目標；dir 為繞路方向 */
export interface Lure { x: number; z: number; dir: number | null; hit(n: number): void }
/** 一種玩法的現場邏輯；遊戲主迴圈依序呼叫，沒有實作的部分略過 */
export interface Extra {
  load(): void;
  update?(dt: number, speed: number): void;
  readonly spots?: Spot[];
  readonly marks?: Mark[];
  readonly colliders?: Collider[];
  /** 左上角目標欄的內容；空字串表示不顯示 */
  readonly hud?: string;
  /** 移動速度倍率 */
  readonly pace?: number;
  /** 這種玩法指定的天氣 */
  readonly sky?: Weather;
  /** 腳下的高度（站在車上） */
  readonly stand?: number;
  /** 現在不能傳送或離開的原因 */
  readonly lock?: string | null;
  /** 這隻敵人該由玩法自己控制，不執行一般行為 */
  holds?(e: Enemy): boolean;
  goal?(e: Enemy, foe: { x: number; z: number }): Lure | null;
  /** 這種玩法裡敵人的強度 */
  power?(id: string): { hp: number; dmg: number };
  /** 敵人倒下 */
  down?(e: Enemy): void;
  /** 玩家發出聲響 */
  noise?(r: number): number;
  /** 玩家受傷 */
  hurt?(from?: Enemy): void;
}
export type ExtraMaker = (g: Game) => Extra;
