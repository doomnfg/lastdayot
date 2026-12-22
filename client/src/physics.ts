import type { Building } from '../../shared/save.ts';

/** 圓形（r）或軸對齊矩形（w × d）障礙物 */
export interface Collider { x: number; z: number; r?: number; w?: number; d?: number; tall: boolean; build?: Building }

/** 將半徑 r 的圓推出障礙物，out.hit 為最後碰到的障礙 */
export function resolve(cs: Collider[], x: number, z: number, r: number): { x: number; z: number; hit: Collider | null } {
  let hit: Collider | null = null;
  for (const c of cs) {
    if (c.r !== undefined) {
      const dx = x - c.x, dz = z - c.z, min = c.r + r, d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.001;
      x = c.x + (dx / d) * min; z = c.z + (d2 ? dz / d : 1) * min;
      hit = c;
    } else {
      const hw = c.w! / 2, hd = c.d! / 2, dx = x - c.x, dz = z - c.z;
      if (Math.abs(dx) >= hw + r || Math.abs(dz) >= hd + r) continue;
      const nx = Math.max(-hw, Math.min(hw, dx)), nz = Math.max(-hd, Math.min(hd, dz));
      const ox = dx - nx, oz = dz - nz, d = Math.hypot(ox, oz);
      if (d >= r) continue;
      if (d > 0.0001) { x = c.x + nx + (ox / d) * r; z = c.z + nz + (oz / d) * r; }
      else if (hw - Math.abs(dx) < hd - Math.abs(dz)) x = c.x + Math.sign(dx || 1) * (hw + r);
      else z = c.z + Math.sign(dz || 1) * (hd + r);
      hit = c;
    }
  }
  return { x, z, hit };
}

/** 線段是否被高障礙擋住；rectOnly 時忽略樹木岩石 */
export function blocked(cs: Collider[], x1: number, z1: number, x2: number, z2: number, rectOnly = true): Collider | null {
  const dx = x2 - x1, dz = z2 - z1;
  for (const c of cs) {
    if (!c.tall) continue;
    if (c.r !== undefined) {
      if (rectOnly) continue;
      const t = Math.max(0, Math.min(1, ((c.x - x1) * dx + (c.z - z1) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x1 + dx * t - c.x, z1 + dz * t - c.z) < c.r) return c;
      continue;
    }
    let lo = 0, hi = 1;
    for (const [p, v, q, half] of [[x1, dx, c.x, c.w! / 2], [z1, dz, c.z, c.d! / 2]]) {
      if (Math.abs(v) < 1e-9) { if (Math.abs(p - q) > half) { lo = 2; break; } continue; }
      const a = (q - half - p) / v, b = (q + half - p) / v;
      lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b));
    }
    if (lo <= hi) return c;
  }
  return null;
}
