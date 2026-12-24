import type { Building } from './save.ts';

/** 自動門：靠近就開、離開就關，兩個距離不同才不會在邊緣反覆開關 */
export const DOOR_NEAR = 1.75;
export const DOOR_FAR = 2.35;
/** 這個範圍內有敵人時，要往門走才會開，免得站在屋內就把喪屍放進來 */
export const DOOR_FOE = 3;
type At = { x: number; z: number };
export const doorAt = (b: Building): At => ({ x: b.x * 2 + (b.dir ? 0 : 1), z: b.z * 2 + (b.dir ? 1 : 0) });
/** 回傳門應該開或關；go 為玩家正在移動的方向，busy 為門口有人擋住 */
export function doorWants(b: Building, me: At, go: At | null, friends: At[], foes: At[], busy: boolean): boolean {
  const c = doorAt(b), far = (o: At) => Math.hypot(o.x - c.x, o.z - c.z), d = far(me);
  if (b.open) return busy || d < DOOR_FAR || friends.some((o) => far(o) < DOOR_NEAR);
  const danger = foes.some((o) => far(o) < DOOR_FOE);
  if (d < DOOR_NEAR) return !danger || (!!go && go.x * (c.x - me.x) + go.z * (c.z - me.z) > 0.3 * d * Math.hypot(go.x, go.z));
  return !danger && friends.some((o) => far(o) < DOOR_NEAR);
}
