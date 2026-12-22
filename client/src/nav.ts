import type { Collider } from './physics.ts';

/** 以 1 單位方格計算到玩家的距離場，讓敵人與寵物能繞過牆壁（醫院、洞穴等有隔間的區域） */
export class Nav {
  private n: number;
  private half: number;
  private solid: Uint8Array;
  private dist: Int32Array;
  private queue: Int32Array;
  constructor(half: number, cs: Collider[]) {
    this.half = half; this.n = Math.ceil(half * 2);
    this.solid = new Uint8Array(this.n * this.n);
    this.dist = new Int32Array(this.n * this.n).fill(-1);
    this.queue = new Int32Array(this.n * this.n);
    const pad = 0.42;
    for (const c of cs) {
      const hw = (c.r ?? c.w! / 2) + pad, hd = (c.r ?? c.d! / 2) + pad;
      for (let j = Math.max(0, Math.floor(c.z - hd + half)); j <= Math.min(this.n - 1, Math.floor(c.z + hd + half)); j++) {
        for (let i = Math.max(0, Math.floor(c.x - hw + half)); i <= Math.min(this.n - 1, Math.floor(c.x + hw + half)); i++) {
          const dx = i + 0.5 - half - c.x, dz = j + 0.5 - half - c.z;
          if (c.r !== undefined ? Math.hypot(dx, dz) < hw : Math.abs(dx) < hw && Math.abs(dz) < hd) this.solid[j * this.n + i] = 1;
        }
      }
    }
  }
  private cell(x: number, z: number) {
    const c = (v: number) => Math.max(0, Math.min(this.n - 1, Math.floor(v + this.half)));
    return c(z) * this.n + c(x);
  }
  /** 從玩家位置向外重算距離 */
  update(x: number, z: number) {
    const { n, dist, queue, solid } = this;
    dist.fill(-1);
    let head = 0, tail = 0;
    const start = this.cell(x, z);
    dist[start] = 0; queue[tail++] = start;
    while (head < tail) {
      const k = queue[head++], i = k % n;
      for (const [q, ok] of [[k - 1, i > 0], [k + 1, i < n - 1], [k - n, k >= n], [k + n, k < n * (n - 1)]] as [number, boolean][]) {
        if (ok && dist[q] < 0 && !solid[q]) { dist[q] = dist[k] + 1; queue[tail++] = q; }
      }
    }
  }
  /** 目標半徑內最近的可走格距離；到不了時回傳 -1 */
  near(x: number, z: number, r: number): number {
    let best = -1;
    for (let dz = -Math.ceil(r); dz <= r; dz++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
      if (Math.hypot(dx, dz) > r) continue;
      const d = this.dist[this.cell(x + dx, z + dz)];
      if (d >= 0 && (best < 0 || d < best)) best = d;
    }
    return best;
  }
  /** 往玩家的下一步方向；到不了時回傳 null */
  dir(x: number, z: number): number | null {
    const { n, dist, solid, half } = this, k = this.cell(x, z), i = k % n, j = (k - i) / n;
    let best = -1, bd = dist[k] < 0 ? Infinity : dist[k];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = i + di, b = j + dj;
      if ((!di && !dj) || a < 0 || b < 0 || a >= n || b >= n) continue;
      const q = b * n + a;
      if (dist[q] < 0 || dist[q] >= bd) continue;
      if (di && dj && (solid[j * n + a] || solid[b * n + i])) continue; // 不切過牆角
      bd = dist[q]; best = q;
    }
    if (best < 0) return null;
    return Math.atan2((best % n) + 0.5 - half - x, Math.floor(best / n) + 0.5 - half - z);
  }
}
