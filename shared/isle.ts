import type { Rect, World } from './worldgen.ts';
import type { BoxType } from './zones.ts';

/** 孤島：四周是海，南邊有一座棧橋；沉船、營地與椰子樹的位置依種子有三種變化 */
export const ISLE = { land: 27, pier: 35 };
const q = Math.PI / 2;
const SPOTS = [
  { wreck: [-17, -14], lair: [-9, -19], camp: [15, -8] }, { wreck: [16, -15], lair: [8, -20], camp: [-15, -4] }, { wreck: [2, -20], lair: [1, -11], camp: [17, 6] },
] as const;
export function isle(w: World, R: () => number, used: { x: number; z: number; r: number }[]) {
  const L = ISLE.land, sea = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }), at = SPOTS[Math.floor(R() * SPOTS.length)];
  w.sea = [sea(-90, -90, -L, 90), sea(L, -90, 90, 90), sea(-L, -90, L, -L), sea(-L, L, -1.6, 90), sea(1.6, L, L, 90), sea(-1.6, ISLE.pier, 1.6, 90)];
  // 削掉四個角，海岸線才不會是方的
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const [a, b] of [[4, 11], [11, 4]] as const) w.sea.push({ x: sx * (L - a / 2), z: sz * (L - b / 2), w: a, d: b });
  const deco = (t: World['decor'][number]['t'], x: number, z: number, rot = 0) => { w.decor.push({ t, x, z, rot }); };
  const [wx, wz] = at.wreck, [cx, cz] = at.camp;
  deco('wreck', wx, wz); deco('skiff', -3.2, 31); w.lair = { x: at.lair[0], z: at.lair[1] };
  deco('torch', cx - 2, cz + 2); deco('barrel', cx + 2.6, cz - 1); deco('barrel', cx + 3, cz + 0.4); deco('nets', cx - 3, cz - 0.6, 1); deco('cross', cx + 1, cz + 4); deco('cross', cx + 2.4, cz + 4.2);
  used.push({ x: wx, z: wz, r: 7.5 }, { x: cx, z: cz, r: 5.5 }, { ...w.lair, r: 3 }, { x: 0, z: 27, r: 5 });
  const box = (t: BoxType, x: number, z: number, r = 0) => w.boxes.push({ id: `s${w.boxes.length}`, t, x, z, rot: r * q });
  box('wreckbox', wx - 3, wz + 3.2); box('wreckbox', wx + 3, wz + 3.4); box('wreckbox', wx, wz - 3.4, 2); box('skillchest', cx, cz - 2.6); box('military', cx + 0.4, cz + 1.6);
  for (let k = 0, i = 0; k < 200 && i < 16; k++) {
    const x = (R() * 2 - 1) * (L - 3), z = (R() * 2 - 1) * (L - 3);
    if (Math.max(Math.abs(x), Math.abs(z)) < 13 || used.some((u) => Math.hypot(u.x - x, u.z - z) < u.r + 1.4) || Math.abs(x) + Math.abs(z) > L * 1.62) continue;
    deco('palm', x, z, R() * 6); used.push({ x, z, r: 1.2 }); i++;
  }
}
