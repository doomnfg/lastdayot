import type { Game } from './game.ts';
import { Nav } from './nav.ts';
import { blocked, resolve } from './physics.ts';
import type { Collider } from './physics.ts';

let from: Collider[] | null = null, size = 0, open: Collider[] = [];
/** 自己人用的障礙物：門不算，因為自動門會替他們打開；門外有敵人時門維持關閉，他們仍能通過 */
export function passable(g: Game): Collider[] {
  if (from !== g.cs || size !== g.cs.length) { from = g.cs; size = g.cs.length; open = g.cs.filter((c) => c.build?.t !== 'door'); }
  return open;
}
/** 會繞過牆壁與家具的走路方式，給夥伴與來幫忙的分身使用 */
export class Walker {
  private nav: Nav | null = null;
  private due = 0;
  private at = { x: 1e9, z: 1e9 };
  private cs: Collider[] | null = null;
  /** 往目標走一步；回傳面向，走不到時回傳 null */
  step(g: Game, o: { x: number; z: number }, x: number, z: number, speed: number, dt: number): number | null {
    const cs = passable(g), dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); this.due -= dt;
    if (d < 0.05) return 0;
    let dir = Math.atan2(dx, dz);
    // 目標移動、建築改變或過了一段時間才重算
    if (!this.nav || (this.due <= 0 && (cs !== this.cs || Math.hypot(x - this.at.x, z - this.at.z) > 1))) {
      this.nav = new Nav(g.def.half, cs); this.nav.update(x, z); this.at = { x, z }; this.cs = cs; this.due = 0.4 + Math.random() * 0.2;
    }
    if (d > 1.5 || blocked(cs, o.x, o.z, x, z, false)) { const a = this.nav.dir(o.x, o.z); if (a === null) return null; dir = a; }
    const q = resolve(cs, o.x + Math.sin(dir) * speed * dt, o.z + Math.cos(dir) * speed * dt, 0.34);
    o.x = q.x; o.z = q.z; return dir;
  }
}
