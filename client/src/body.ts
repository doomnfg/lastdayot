import * as THREE from 'three';
import type { Part, V3 } from './models.ts';

/**
 * 人物的身體與衣物：以一圈圈截面連成平滑曲面，手肘與膝蓋分成上下兩段。
 * m 為質感：1 皮膚、2 布、3 皮革、4 金屬、5 毛皮。
 */
export const SKIN = 1, CLOTH = 2, HIDE = 3, METAL = 4, FUR = 5;
/** 一圈截面：[高度, 半寬, 半深, 左右偏移, 前後偏移] */
export type Ring = [number, number, number, number?, number?];
/** 髖、肩、頸的高度，與四肢分段長度 */
export const HIP = 0.89, CHEST = 0.27, SHOULDER = 0.487, NECK = 0.618, UPPER = 0.29, THIGH = 0.42, HEAD = 0.8;
/** 人物的精細度：2 玩家、1 村民、0 敵人 */
let fine = 2;
export const detail = (v: number) => { fine = v; };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const at = (r: Ring, i: number) => r[i] ?? 0;
const spline = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
type Tone = (x: number, y: number, z: number) => number;
interface Opt { m?: number; tone?: Tone; seg?: number; /** 截面方圓程度，2 為橢圓 */ p?: number; pos?: V3; rot?: V3; /** 下緣破爛的程度 */ rag?: number; raw?: boolean }
/** 把截面連成封閉曲面；第一圈為底 */
export function loft(list: Ring[], c: string, o: Opt = {}): Part {
  const seg = o.seg ?? [7, 11, 16][fine], step = o.raw || !fine ? 1 : 2, rings: Ring[] = [];
  list.forEach((b, i) => {
    rings.push(b);
    const n = list[i + 1]; if (!n || step === 1) return;
    const a = list[i - 1] ?? b, d = list[i + 2] ?? n;
    rings.push([0, 1, 2, 3, 4].map((k) => spline(at(a, k), at(b, k), at(n, k), at(d, k), 0.5)) as Ring);
  });
  const pos: number[] = [], idx: number[] = [], e = 2 / (o.p ?? 2.3), put = (r: Ring, low: boolean) => {
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), y = r[0] + (low && o.rag ? (((s * 7) % 5) / 4) * o.rag : 0);
      pos.push(at(r, 3) + Math.sign(x) * Math.abs(x) ** e * r[1], y, at(r, 4) + Math.sign(z) * Math.abs(z) ** e * r[2]);
    }
  };
  rings.forEach((r, i) => put(r, !i));
  for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < seg; s++) { const a = i * seg + s, b = i * seg + (s + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); }
  // 上下蓋另外用一圈頂點，邊緣才不會糊掉
  for (const top of [false, true]) {
    const r = top ? rings[rings.length - 1] : rings[0], base = pos.length / 3; put(r, !top); pos.push(at(r, 3), r[0], at(r, 4));
    for (let s = 0; s < seg; s++) { const a = base + s, b = base + (s + 1) % seg; idx.push(...(top ? [a, b, base + seg] : [b, a, base + seg])); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return { g, at: o.pos ?? [0, 0, 0], c, rot: o.rot, s: true, k: o.m ?? CLOTH, f: o.tone };
}
export const ball = (w: number, h: number, d: number, p: V3, c: string, m = CLOTH, rot?: V3, seg = [6, 8, 12][fine]): Part => ({ g: new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.65)).scale(w, h, d), at: p, c, rot, s: true, k: m });
/** 邊角磨圓的方塊：口袋、扣環、護片 */
export const slab = (w: number, h: number, d: number, p: V3, c: string, m = HIDE, rot?: V3): Part => {
  const b = Math.min(w, h, d) * 0.22, s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b;
  s.moveTo(-x, -y - b); s.lineTo(x, -y - b); s.lineTo(x + b, -y); s.lineTo(x + b, y); s.lineTo(x, y + b); s.lineTo(-x, y + b); s.lineTo(-x - b, y); s.lineTo(-x - b, -y);
  const g = fine ? new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelThickness: b, bevelSize: b * 0.6, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -d / 2 + b) : new THREE.BoxGeometry(w, h, d);
  return { g, at: p, c, rot, k: m };
};
const spike = (r: number, h: number, p: V3, c: string, m = METAL, rot?: V3, seg = 6): Part => ({ g: new THREE.CylinderGeometry(0, r, h, seg), at: p, c, rot, k: m });
const disk = (r: number, h: number, p: V3, c: string, m = METAL, seg = 12): Part => ({ g: new THREE.CylinderGeometry(r * 0.86, r, h, seg), at: p, c, rot: [Math.PI / 2, 0, 0], k: m });
/** 圍繞身體的一圈：腰帶、衣領 */
function hoop(rx: number, rz: number, t: number, at: V3, c: string, m = HIDE, rot: V3 = [0, 0, 0]): Part {
  const g = new THREE.TorusGeometry(1, 0.0001, fine ? 6 : 4, [10, 14, 20][fine]).rotateX(Math.PI / 2), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rx + n.getX(i) * t, n.getY(i) * t, p.getZ(i) * rz + n.getZ(i) * t);
  return { g, at, c, rot, s: true, k: m };
}
const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
const dark = (c: string, t = 0.3) => mix(c, '#0c0a0a', t), lit = (c: string, t = 0.18) => mix(c, '#ffffff', t);

/** 身體的輪廓；原點在胸口下方，肩頂約 0.3，髖部約 -0.3 */
const TORSO: Ring[] = [[-0.36, 0.13, 0.105, 0, -0.005], [-0.28, 0.168, 0.12, 0, -0.008], [-0.18, 0.163, 0.116], [-0.09, 0.163, 0.113, 0, 0.004], [0.02, 0.178, 0.122, 0, 0.008], [0.12, 0.2, 0.132, 0, 0.01], [0.2, 0.212, 0.122, 0, 0.002], [0.255, 0.188, 0.097, 0, -0.008], [0.295, 0.115, 0.074, 0, -0.014], [0.36, 0.062, 0.062, 0, -0.008]];
export interface Frame { /** 體寬倍率 */ f: number; /** 腰圍倍率 */ belly: number }
export const PLAIN: Frame = { f: 1, belly: 1 };
function girth(y: number, fr: Frame): Ring {
  let i = TORSO.findIndex((r) => r[0] >= y); if (i < 0) i = TORSO.length - 1;
  const b = TORSO[i], a = TORSO[Math.max(0, i - 1)], t = b[0] === a[0] ? 0 : clamp((y - a[0]) / (b[0] - a[0])), v = [1, 2, 3, 4].map((k) => at(a, k) + (at(b, k) - at(a, k)) * t);
  const w = fr.f * (1 + (fr.belly - 1) * Math.exp(-(((y + 0.1) / 0.18) ** 2)));
  return [y, v[0] * w, v[1] * w, 0, v[3] + (w - fr.f) * 0.05];
}
/** 貼著身體長出一層衣物；d 為厚度，skirt 為下襬外張 */
function shell(y0: number, y1: number, d: number, c: string, m = CLOTH, fr = PLAIN, o: Opt & { skirt?: number; /** 最窄的半寬，讓大衣直筒不收腰 */ loose?: number } = {}): Part {
  const n = Math.max(3, Math.round((y1 - y0) / (fine ? 0.075 : 0.12)) + 1), rings: Ring[] = Array.from({ length: n }, (_, i) => {
    const y = y0 + ((y1 - y0) * i) / (n - 1), g = girth(Math.max(y, -0.28), fr), low = clamp((-0.2 - y) / 0.35), e = d + low * (o.skirt ?? 0.02);
    return [y, Math.max(g[1], y < 0.12 ? o.loose ?? 0 : 0) + e, Math.max(g[2], y < 0.12 ? (o.loose ?? 0) * 0.68 : 0) + e * 1.15, 0, g[4]];
  });
  return loft(rings, c, { m, raw: true, tone: folds, ...o });
}
/** 布料的皺褶與腋下的陰影 */
const folds: Tone = (x, y, z) => (1 + 0.07 * Math.sin(y * 46 + Math.atan2(x, z) * 3) * clamp((0.05 - y) * 6)) * (1 - 0.28 * clamp((Math.abs(x) - 0.15) * 9) * clamp((0.24 - y) * 8) * clamp((y + 0.12) * 8));
const pad = (k: number, w: number, c: string, m = METAL, fr = PLAIN, y = 0.245): Part => ball(w * 1.02, w * 0.78, w * 1.12, [k * 0.236 * fr.f, y, 0], c, m, [0, 0, -k * 0.42]);
const belt = (y: number, d: number, c: string, buckle: string, fr = PLAIN): Part[] => { const g = girth(y, fr); return [shell(y - 0.026, y + 0.026, d, c, HIDE, fr, { tone: undefined }), slab(0.062, 0.058, 0.018, [0, y, g[2] + at(g, 4) + d * 1.15 + 0.004], buckle, METAL), slab(0.034, 0.03, 0.022, [0, y, g[2] + at(g, 4) + d * 1.15 + 0.004], dark(c, 0.5))]; };
/** 身體正面在 (x, y) 的深度 */
export const chest = (x: number, y: number, d = 0, fr = PLAIN) => { const g = girth(y, fr); return at(g, 4) + g[2] * Math.sqrt(Math.max(0.05, 1 - (Math.abs(x) / g[1]) ** 2.3)) + d; };
const pouch = (x: number, y: number, w: number, h: number, d: number, c: string, fr = PLAIN): Part[] => { const z = chest(x, y, d, fr), r: V3 = [0, x * 2.6, 0]; return [slab(w, h, 0.05, [x, y, z + 0.018], c, HIDE, r), slab(w * 1.06, h * 0.4, 0.056, [x, y + h * 0.33, z + 0.02], dark(c, 0.22), HIDE, r)]; };

/** 沒有外衣時的上身：襯衫、衣領、前襟、腰帶、腰包 */
export function torsoParts(shirt: string, pants: string, skin: string, fr = PLAIN, o: { rag?: boolean; plain?: boolean; /** 外面還有圍裙之類，不畫口袋 */ apron?: boolean } = {}): Part[] {
  const out = [loft([[0.24, 0.1, 0.075, 0, -0.012], [0.3, 0.078, 0.07, 0, -0.012], [0.38, 0.06, 0.062, 0, -0.006]], skin, { m: SKIN, raw: true }), shell(-0.36, -0.2, 0.006, pants, CLOTH, fr), shell(o.rag ? -0.3 : -0.27, 0.285, 0.012, shirt, CLOTH, fr, { rag: o.rag ? 0.08 : 0, skirt: 0.05 })];
  for (const k of [-1, 1]) out.push(loft([[-0.012, 0.03, 0.05], [0.03, 0.05, 0.068], [0.12 * fr.f, 0.058, 0.076], [0.175 * fr.f, 0.052, 0.07], [0.2 * fr.f, 0.026, 0.04]], shirt, { m: CLOTH, seg: [7, 10, 14][fine], pos: [k * 0.065 * fr.f, 0.262, -0.008], rot: [0, 0, -k * 1.86] }));
  if (o.plain) return out;
  out.push(...belt(-0.215, 0.02, '#33261c', '#b9a878', fr), hoop(0.084, 0.076, 0.016, [0, 0.292, -0.008], dark(shirt, 0.18), CLOTH, [0.16, 0, 0]));
  if (o.rag) return out;
  for (let i = 0; i < 4; i++) { const y = 0.2 - i * 0.1; out.push(ball(0.0085, 0.0085, 0.006, [0.012, y, chest(0, y, 0.02, fr)], lit(shirt, 0.35), HIDE, undefined, 6)); }
  out.push(loft([[-0.19, 0.022, 0.006, 0, chest(0, -0.19, 0.01, fr)], [0, 0.022, 0.006, 0, chest(0, 0, 0.01, fr)], [0.14, 0.022, 0.006, 0, chest(0, 0.14, 0.01, fr)], [0.25, 0.022, 0.006, 0, chest(0, 0.25, 0.006, fr)]], dark(shirt, 0.14), { seg: 6 }));
  if (fine && !o.apron) out.push(...pouch(0.105, 0.1, 0.075, 0.075, 0.004, dark(shirt, 0.1), fr).map((p) => ({ ...p, k: CLOTH })), ...pouch(-0.12, -0.24, 0.07, 0.085, 0.022, '#5a4028', fr), slab(0.055, 0.11, 0.05, [0.175 * fr.f, -0.25, 0.02], '#4a3422'));
  return out;
}

export interface Limb { skin: string; /** 體型粗細 */ w?: number; bone?: boolean; rag?: boolean }
const thin = (l: Limb) => (l.w ?? 1) * (l.bone ? 0.6 : 1);
/** 上臂；k 為 1 是左手 */
export function armParts(l: Limb, sleeve: string | null): Part[] {
  const w = thin(l), c = sleeve ?? l.skin, m = sleeve ? CLOTH : SKIN, e = sleeve ? 0.007 : 0;
  const cloth: Tone = (x, y) => 1 + 0.09 * Math.sin(y * 62 + x * 30) * clamp((-0.12 - y) * 7);
  return [loft([[-UPPER - 0.01, 0.043 * w + e, 0.045 * w + e], [-0.21, 0.05 * w + e, 0.052 * w + e, 0, 0.004], [-0.12, 0.057 * w + e, 0.062 * w + e, 0, 0.006], [-0.04, 0.062 * w + e, 0.068 * w + e], [0.02, 0.048 * w + e, 0.056 * w + e], [0.042, 0.018 * w, 0.024 * w]], c, { m, tone: sleeve ? cloth : undefined }),
    ball(0.045 * w + e, 0.046 * w + e, 0.047 * w + e, [0, -UPPER, 0], c, m), ...(l.bone ? [ball(0.058, 0.05, 0.058, [0, -0.01, 0], c, m)] : [])];
}
/** 前臂與手；cuff 為袖子的長度比例（0 為捲到手肘） */
export function foreParts(l: Limb, k: number, sleeve: string | null, glove: { c: string; m: number; long?: boolean } | null = null, claw?: string): Part[] {
  const w = thin(l), h = 0.5 + w * 0.5, s = l.skin, hand = glove?.c ?? s, hm = glove?.m ?? SKIN, g = glove ? 0.004 : 0, out: Part[] = [];
  out.push(loft([[-0.265, 0.027 * h, 0.034 * h], [-0.2, 0.032 * w, 0.038 * w], [-0.11, 0.045 * w, 0.048 * w], [-0.04, 0.05 * w, 0.05 * w], [0.015, 0.042 * w, 0.044 * w]], s, { m: SKIN }));
  if (sleeve) out.push(loft([[-0.235, 0.042 * w, 0.047 * w], [-0.225, 0.044 * w, 0.049 * w], [-0.12, 0.054 * w, 0.057 * w], [-0.04, 0.058 * w, 0.058 * w], [0.02, 0.05 * w, 0.052 * w]], sleeve, { rag: l.rag ? 0.09 : 0, tone: (x, y) => 1 + 0.09 * Math.sin(y * 70 + x * 40) }));
  else if (!l.rag && !l.bone) out.push(loft([[-0.055, 0.057 * w, 0.058 * w], [-0.05, 0.061 * w, 0.062 * w], [-0.005, 0.06 * w, 0.061 * w], [0.012, 0.05 * w, 0.052 * w]], dark(s, 0.02), { seg: 9 }));
  // 手掌、拇指與彎曲的手指
  out.push(loft([[-0.345, 0.019 * h + g, 0.04 * h + g, -k * 0.004], [-0.3, 0.022 * h + g, 0.041 * h + g], [-0.255, 0.024 * h + g, 0.032 * h + g]], hand, { m: hm }));
  const joint = (a: V3, b: V3, r: number, c = hand): Part => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return { ...loft([[-d.length() / 2 - r * 0.4, r * 0.55, r * 0.55], [-d.length() / 2 + r * 0.4, r, r], [d.length() / 2 - r * 0.5, r * 0.94, r * 0.94], [d.length() / 2 + r * 0.5, r * 0.5, r * 0.5]], c, { m: hm, seg: fine > 1 ? 7 : 5, raw: true }), at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [q.x, q.y, q.z] }; };
  const n = fine ? 4 : 0, r = 0.0105 * h + g;
  // 敵人遠看即可：四指併成一片
  if (!fine) out.push(loft([[-0.405, 0.012 * h, 0.03 * h, -k * 0.05], [-0.385, 0.02 * h, 0.038 * h, -k * 0.026], [-0.335, 0.019 * h, 0.04 * h, -k * 0.004]], hand, { m: hm, seg: 6 }));
  for (let i = 0; i < n; i++) { const z = ((i + 0.5) / n - 0.5) * 0.078 * h; out.push(joint([-k * 0.002, -0.335, z], [-k * 0.016, -0.385, z * 1.02], r), joint([-k * 0.016, -0.385, z * 1.02], [-k * 0.048, -0.39, z], r * 0.95)); if (claw) out.push(spike(0.011 * h, 0.075, [-k * 0.03, -0.425, z * 1.1], claw, METAL, [Math.PI, 0, -k * 0.3], 5)); }
  out.push(joint([-k * 0.008, -0.275, 0.036 * h], [-k * 0.03, -0.335, 0.056 * h], 0.0125 * h + g)); if (fine) out.push(joint([-k * 0.03, -0.335, 0.056 * h], [-k * 0.042, -0.365, 0.046 * h], 0.011 * h + g));
  if (glove) out.push(loft([[-0.262, 0.036 * h, 0.042 * h], [-0.25, 0.043 * w, 0.048 * w], [glove.long ? -0.1 : -0.2, 0.058 * w, 0.061 * w], [glove.long ? -0.085 : -0.188, 0.05 * w, 0.053 * w]], glove.m === METAL ? glove.c : dark(glove.c, 0.12), { m: glove.m }), loft([[glove.long ? -0.115 : -0.212, 0.06 * w, 0.063 * w], [glove.long ? -0.1 : -0.197, 0.061 * w, 0.064 * w]], dark(glove.c, 0.35), { m: HIDE, raw: true }));
  return out;
}
/** 大腿 */
export function thighParts(l: Limb, pants: string, pouched = false, k = 1): Part[] {
  const w = thin(l) * 1.1, out = [loft([[-THIGH - 0.02, 0.06 * w, 0.063 * w, 0, 0.004], [-0.33, 0.066 * w, 0.07 * w, 0, 0.004], [-0.2, 0.079 * w, 0.087 * w], [-0.08, 0.092 * w, 0.1 * w], [0.01, 0.088 * w, 0.1 * w, -k * 0.004], [0.07, 0.05 * w, 0.07 * w, -k * 0.012]], pants, { tone: (x, y, z) => (1 + 0.07 * Math.sin(y * 52 + z * 26) * clamp((-0.24 - y) * 8)) * (1 - 0.25 * clamp(-x * k * 9)) }), ball(0.061 * w, 0.06 * w, 0.064 * w, [0, -THIGH, 0.004], pants)];
  if (pouched) out.push(slab(0.035, 0.11, 0.09, [k * 0.09 * w, -0.2, 0.005], dark(pants, 0.12), CLOTH), slab(0.04, 0.035, 0.094, [k * 0.091 * w, -0.155, 0.005], dark(pants, 0.25), CLOTH));
  return out;
}
export interface Boot { c: string; m: number; /** 靴筒高度，0 為低筒 */ high: number; sole: string; toe?: string; open?: boolean }
/** 小腿與鞋 */
export function shinParts(l: Limb, pants: string, b: Boot, bare = false, k = 1): Part[] {
  const w = thin(l) * 1.1, out: Part[] = [], sole = -0.47, h = 0.6 + w * 0.4;
  out.push(loft([[-0.42, 0.037 * w, 0.041 * w, 0, -0.006], [-0.32, 0.041 * w, 0.047 * w, 0, -0.008], [-0.18, 0.055 * w, 0.063 * w, 0, -0.014], [-0.08, 0.06 * w, 0.067 * w, 0, -0.01], [0.02, 0.056 * w, 0.058 * w]], bare ? l.skin : pants, { m: bare ? SKIN : CLOTH, tone: bare ? undefined : (x, y, z) => 1 + 0.08 * Math.sin(y * 58 + z * 30) * clamp((-0.15 - y) * 6) }));
  if (bare) out.push(loft([[-0.13, 0.068 * w, 0.075 * w, 0, -0.012], [-0.05, 0.066 * w, 0.073 * w, 0, -0.008], [0.02, 0.06 * w, 0.062 * w]], pants, { rag: 0.08 }));
  // 鞋身：沿前後方向的截面
  const shoe = (c: string, m: number, y: number, d: number, tall: number): Part => loft([[-0.082, 0.026 * h + d, 0.026 + tall * 0.6], [-0.055, 0.042 * h + d, 0.042 + tall], [0.02, 0.044 * h + d, 0.046 + tall * 0.9], [0.09, 0.047 * h + d, 0.034 + tall * 0.4], [0.15, 0.046 * h + d, 0.026 + tall * 0.2], [0.195, 0.03 * h + d, 0.016 + tall * 0.1]].map(([z, a, t]) => [z, a, t, k * 0.004, -(y + t)] as Ring), c, { m, rot: [Math.PI / 2, 0, 0], seg: fine > 1 ? 12 : 8 });
  const flat = (z0: number, z1: number, y: number, t: number, d: number, c: string): Part => loft([[y, 0.05 * h + d, (z1 - z0) / 2, 0, (z0 + z1) / 2], [y + t, 0.05 * h + d, (z1 - z0) / 2, 0, (z0 + z1) / 2]], c, { m: HIDE, raw: true, p: 2.8 });
  if (b.open) out.push(shoe(l.skin, SKIN, sole + 0.018, -0.004, 0), flat(-0.088, 0.2, sole, 0.022, 0, b.sole), slab(0.1 * h, 0.03, 0.03, [0, sole + 0.066, 0.1], b.c), hoop(0.045 * h, 0.05 * h, 0.009, [0, sole + 0.09, -0.01], b.c));
  else out.push(shoe(b.c, b.m, sole + 0.018, 0.004, 0.008), flat(-0.09, 0.204, sole, 0.026, 0.004, b.sole));
  if (b.high) {
    const y = -0.42 + b.high;
    out.push(loft([[-0.43, 0.047 * w, 0.054 * w, 0, -0.004], [-0.36, 0.05 * w, 0.056 * w, 0, -0.006], [y - 0.02, 0.066 * w, 0.074 * w, 0, -0.012], [y, 0.067 * w, 0.075 * w, 0, -0.012]], b.c, { m: b.m, tone: (x, yy) => 1 + 0.06 * Math.sin(yy * 60) }), loft([[y - 0.022, 0.071 * w, 0.079 * w, 0, -0.012], [y + 0.008, 0.073 * w, 0.081 * w, 0, -0.012]], dark(b.c, 0.3), { m: HIDE, raw: true }));
    if (fine) out.push(...[-0.35, -0.41].map((yy) => loft([[yy - 0.01, 0.054 * w, 0.061 * w, 0, -0.005], [yy + 0.01, 0.055 * w, 0.062 * w, 0, -0.005]], dark(b.c, 0.42), { m: HIDE, raw: true })), slab(0.022, 0.026, 0.012, [k * 0.056 * w, -0.35, 0], '#b9b09a', METAL, [0, Math.PI / 2, 0]));
  } else if (!b.open && fine) out.push(...[0.05, 0.075, 0.1].map((z, i) => slab(0.05, 0.007, 0.01, [0, sole + 0.103 - i * 0.012, z], lit(b.c, 0.6), CLOTH, [0.4, 0, 0])));
  if (b.toe) out.push(ball(0.049 * h, 0.032, 0.055, [k * 0.004, sole + 0.045, 0.15], b.toe, METAL));
  return out;
}
/** 護膝與脛甲 */
export const greave = (c: string, w = 1, m = METAL): Part[] => [ball(0.062 * w, 0.06, 0.04, [0, 0, 0.045], c, m), loft([[-0.31, 0.04 * w, 0.02, 0, 0.045], [-0.18, 0.052 * w, 0.03, 0, 0.045], [-0.06, 0.054 * w, 0.03, 0, 0.045]], c, { m })];

/** 套在外面的上衣。回傳的零件蓋住身體，袖子另外處理 */
export function coatParts(id: string, c: string, hasBag: boolean): Part[] {
  const strap = (x: number, w: number, col: string, d: number): Part => loft([[-0.2, w, 0.012, x * 1.05, chest(x, -0.2, d)], [0, w, 0.012, x, chest(x, 0, d)], [0.14, w, 0.012, x, chest(x, 0.14, d)], [0.24, w, 0.02, x, chest(x, 0.22, d - 0.02)], [0.275, w, 0.05, x, 0.01]], col, { m: HIDE, seg: 8 });
  const both = (f: (k: number) => Part[]) => [-1, 1].flatMap(f), gold = '#e0bb58';
  const rim = (y: number, d: number, col: string, m = METAL, t = 0.012): Part => shell(y - t, y + t, d, col, m, PLAIN, { tone: undefined });
  switch (id) {
    case 'cloth_shirt': return [shell(-0.36, 0.288, 0.018, c, CLOTH, PLAIN, { skirt: 0.05 }), ...both((k) => [ball(0.073, 0.062, 0.079, [k * 0.2, 0.226, -0.002], c)]), ...belt(-0.2, 0.03, '#6b5436', '#a89468'), hoop(0.088, 0.08, 0.022, [0, 0.29, -0.006], lit(c, 0.12), CLOTH, [0.2, 0, 0]), slab(0.012, 0.16, 0.012, [0, 0.17, chest(0, 0.17, 0.018)], dark(c, 0.4), CLOTH), ...both((k) => [slab(0.075, 0.008, 0.01, [0, 0.16 + k * 0.035, chest(0, 0.16, 0.024)], '#6b5436', HIDE, [0, 0, k * 0.5])])];
    case 'leather_vest': return [shell(-0.3, 0.275, 0.026, c, HIDE, PLAIN, { skirt: 0.03 }), loft([[-0.2, 0.03, 0.008, 0, chest(0, -0.2, 0.024)], [0, 0.034, 0.008, 0, chest(0, 0, 0.024)], [0.16, 0.05, 0.008, 0, chest(0, 0.16, 0.022)], [0.25, 0.062, 0.012, 0, chest(0, 0.24, 0.014)]], '#cdbd98', { seg: 8 }), ...[0.14, 0.05, -0.04, -0.13].map((y) => slab(0.09, 0.012, 0.012, [0, y, chest(0, y, 0.034)], '#3a2416')), ...both((k) => [ball(0.092, 0.05, 0.095, [k * 0.21, 0.262, 0], dark(c, 0.12), HIDE, [0, 0, -k * 0.5]), ...pouch(k * 0.115, -0.1, 0.075, 0.075, 0.026, dark(c, 0.25))]), ...belt(-0.215, 0.036, '#2e1d12', gold)];
    case 'plate_vest': return [shell(-0.17, 0.27, 0.03, c, METAL), shell(-0.33, -0.14, 0.032, dark(c, 0.18), METAL, PLAIN, { skirt: 0.05 }), rim(-0.155, 0.044, dark(c, 0.45)), ...belt(-0.215, 0.05, '#33261c', '#b9a878'), loft([[0.04, 0.12, 0.02, 0, chest(0, 0.04, 0.026)], [0.12, 0.155, 0.03, 0, chest(0, 0.12, 0.018)], [0.21, 0.13, 0.024, 0, chest(0, 0.21, 0.018)]], lit(c, 0.1), { m: METAL, seg: 14 }), rim(0.03, 0.036, dark(c, 0.4)), slab(0.014, 0.3, 0.02, [0, 0.03, chest(0, 0.03, 0.034)], lit(c, 0.2), METAL), hoop(0.1, 0.088, 0.018, [0, 0.282, 0], dark(c, 0.25), METAL, [0.14, 0, 0]),
      ...both((k) => [pad(k, 0.095, c), pad(k, 0.1, dark(c, 0.3), METAL, PLAIN, 0.21), ...[0.2, -0.08].map((y) => disk(0.012, 0.014, [k * 0.13, y, chest(0.13, y, 0.034)], lit(c, 0.35)))])];
    case 'swat_vest': return [shell(-0.22, 0.26, 0.036, c, CLOTH), slab(0.25, 0.28, 0.045, [0, 0.07, chest(0, 0.07, 0.026)], lit(c, 0.05), CLOTH), slab(0.2, 0.05, 0.012, [0, 0.165, chest(0, 0.16, 0.056)], '#d8d6cc', CLOTH), ...[-0.105, 0, 0.105].flatMap((x) => pouch(x, -0.1, 0.082, 0.13, 0.036, '#1d2127')), slab(0.05, 0.1, 0.04, [0.13, 0.15, chest(0.13, 0.15, 0.036)], '#15181c', METAL), spike(0.006, 0.12, [0.145, 0.25, chest(0.13, 0.15, 0.036)], '#15181c'), ...both((k) => [ball(0.085, 0.06, 0.09, [k * 0.205, 0.255, 0], dark(c, 0.15), CLOTH, [0, 0, -k * 0.4])]), ...belt(-0.225, 0.04, '#15181c', '#50565c')];
    case 'hazmat': return [shell(-0.44, 0.3, 0.03, c, HIDE, PLAIN, { skirt: 0.04, loose: 0.185 }), slab(0.03, 0.58, 0.014, [0, -0.05, chest(0, 0, 0.036)], '#3a3a34', CLOTH), ...belt(-0.2, 0.05, '#3a3a34', '#9aa0a0'), hoop(0.115, 0.1, 0.034, [0, 0.29, 0], dark(c, 0.12), HIDE, [0.1, 0, 0]), disk(0.05, 0.012, [0.1, 0.13, chest(0.1, 0.13, 0.036)], '#1c1c18', CLOTH, 3), disk(0.016, 0.014, [0.1, 0.13, chest(0.1, 0.13, 0.04)], c, CLOTH), ...both((k) => [ball(0.094, 0.085, 0.096, [k * 0.215, 0.22, 0], c, HIDE)]), ...(hasBag ? [] : [loft([[-0.16, 0.05, 0.05, 0, -0.2], [-0.12, 0.075, 0.075, 0, -0.2], [0.14, 0.075, 0.075, 0, -0.2], [0.2, 0.04, 0.04, 0, -0.2]], '#8a9298', { m: METAL }), rim(0.06, 0.045, '#3a3a34', HIDE)])];
    case 'medic_coat': return [shell(-0.62, 0.285, 0.02, c, CLOTH, PLAIN, { skirt: 0.035, loose: 0.19 }), loft([[-0.61, 0.006, 0.006, 0, 0.2], [-0.3, 0.006, 0.006, 0, 0.173], [0, 0.006, 0.006, 0, 0.158], [0.2, 0.006, 0.006, 0, chest(0, 0.2, 0.022)]], '#a3adb0', { seg: 5 }), ...both((k) => [ball(0.074, 0.063, 0.081, [k * 0.2, 0.226, 0], c), loft([[0.06, 0.008, 0.006, k * 0.015, chest(0, 0.06, 0.028)], [0.17, 0.036, 0.008, k * 0.05, chest(0.05, 0.17, 0.028)], [0.27, 0.026, 0.016, k * 0.075, 0.075]], lit(c, 0.4), { seg: 7 }), slab(0.09, 0.09, 0.014, [k * 0.115, -0.3, 0.158], dark(c, 0.09), CLOTH, [-0.08, k * 0.45, 0]), ...[-0.08, 0.02].map((y) => ball(0.01, 0.01, 0.006, [0.03, y, chest(0.03, y, 0.03)], '#7d888c', HIDE, undefined, 6))]), slab(0.075, 0.022, 0.012, [0.11, 0.12, chest(0.11, 0.12, 0.03)], '#cf3b34', CLOTH, [0, 0.3, 0]), slab(0.022, 0.075, 0.013, [0.11, 0.12, chest(0.11, 0.12, 0.03)], '#cf3b34', CLOTH, [0, 0.3, 0]), hoop(0.095, 0.1, 0.008, [0, 0.225, 0.03], '#2a2c30', HIDE, [0.75, 0, 0])];
    case 'fur_coat': case 'polar_coat': { const polar = id === 'polar_coat', trim = polar ? '#8a6f55' : '#e2d6c2', m = polar ? CLOTH : FUR;
      return [shell(-0.52, 0.29, 0.034, c, m, PLAIN, { skirt: 0.05, loose: 0.188 }), shell(-0.56, -0.48, 0.046, trim, FUR, PLAIN, { skirt: 0.055, tone: undefined, loose: 0.188 }), hoop(0.125, 0.115, 0.045, [0, 0.29, 0], trim, FUR, [0.15, 0, 0]), slab(0.05, 0.7, 0.03, [0, -0.12, chest(0, -0.1, 0.06)], polar ? '#6fb8d8' : trim, polar ? CLOTH : FUR), ...belt(-0.17, 0.07, '#4c3826', gold), ...both((k) => [ball(0.085, 0.072, 0.09, [k * 0.2, 0.224, 0], c, m), ...(polar ? pouch(k * 0.12, -0.3, 0.1, 0.1, 0.06, dark(c, 0.12)) : [])])]; }
    case 'titan_vest': return [shell(-0.2, 0.275, 0.034, c, METAL), shell(-0.36, -0.17, 0.034, dark(c, 0.2), METAL, PLAIN, { skirt: 0.055 }), loft([[-0.08, 0.05, 0.02, 0, chest(0, -0.08, 0.03)], [0.06, 0.11, 0.026, 0, chest(0, 0.06, 0.028)], [0.2, 0.13, 0.024, 0, chest(0, 0.2, 0.022)]], '#8ea2ee', { m: METAL, seg: 8, p: 3 }), rim(-0.185, 0.05, '#8ea2ee'), rim(-0.27, 0.052, '#5b70d0'), hoop(0.11, 0.1, 0.026, [0, 0.29, 0], '#5b70d0', METAL, [0.12, 0, 0]), ...both((k) => [pad(k, 0.125, '#5b70d0', METAL, PLAIN, 0.255), pad(k, 0.112, '#8ea2ee', METAL, PLAIN, 0.215), slab(0.03, 0.02, 0.2, [k * 0.25, 0.335, 0], '#8ea2ee', METAL, [0, 0, -k * 0.42])])];
    case 'meteor_vest': return [shell(-0.22, 0.275, 0.036, c, METAL), shell(-0.42, -0.18, 0.038, dark(c, 0.3), METAL, PLAIN, { skirt: 0.07 }), ball(0.05, 0.05, 0.028, [0, 0.1, chest(0, 0.1, 0.03)], '#ff8a4a', METAL), ...both((k) => [loft([[-0.16, 0.007, 0.01, k * 0.04, chest(0.04, -0.16, 0.036)], [0, 0.01, 0.012, k * 0.1, chest(0.1, 0, 0.036)], [0.09, 0.008, 0.012, k * 0.05, chest(0.05, 0.09, 0.036)]], '#ff8a4a', { seg: 6 }), pad(k, 0.125, c), pad(k, 0.112, dark(c, 0.35), METAL, PLAIN, 0.2), spike(0.035, 0.17, [k * 0.31, 0.37, 0], '#ff8a4a', METAL, [0, 0, -k * 0.6]), spike(0.025, 0.12, [k * 0.35, 0.29, 0], '#ff8a4a', METAL, [0, 0, -k * 1.1])]), ...belt(-0.2, 0.05, '#1d1826', '#ff8a4a')];
    case 'jade_robe': return [shell(-0.74, 0.285, 0.024, c, CLOTH, PLAIN, { skirt: 0.12 }), shell(-0.76, -0.71, 0.03, '#e8c860', CLOTH, PLAIN, { skirt: 0.122, tone: undefined }), shell(-0.245, -0.155, 0.04, '#ffffff', CLOTH, PLAIN, { tone: undefined }), ...[-0.25, -0.15].map((y) => rim(y, 0.045, '#e8c860', METAL, 0.007)), ball(0.024, 0.024, 0.014, [0, -0.2, chest(0, -0.2, 0.05)], c, METAL), ...both((k) => [loft([[-0.15, 0.026, 0.008, -k * 0.05, chest(0.05, -0.15, 0.032)], [0.05, 0.028, 0.009, k * 0.02, chest(0.02, 0.05, 0.032)], [0.2, 0.026, 0.01, k * 0.07, chest(0.07, 0.2, 0.026)], [0.29, 0.02, 0.03, k * 0.085, 0.02]], '#f6fffb', { seg: 7 }), ball(0.076, 0.064, 0.083, [k * 0.2, 0.226, 0], c), loft([[-0.62, 0.028, 0.006, k * 0.075, 0.285], [-0.4, 0.024, 0.006, k * 0.05, 0.232], [-0.22, 0.02, 0.006, k * 0.025, chest(0, -0.22, 0.05)]], '#ffffff', { seg: 6 })])];
    case 'war_armor': return [shell(-0.2, 0.275, 0.034, c, METAL), ...[0.16, 0.08, 0, -0.08].map((y) => rim(y, 0.044 - (y > 0.1 ? 0.006 : 0), gold, METAL, 0.007)), ball(0.042, 0.042, 0.03, [0, 0.12, chest(0, 0.12, 0.03)], gold, METAL), shell(-0.62, -0.17, 0.03, '#a82c26', CLOTH, PLAIN, { skirt: 0.09 }), ...[-0.11, 0, 0.11].map((x) => slab(0.092, 0.24, 0.022, [x, -0.33, chest(x * 0.8, -0.28, 0.082)], dark(c, 0.1), METAL, [-0.3, x * 2, 0])), ...belt(-0.19, 0.05, '#4a1f18', gold), hoop(0.105, 0.095, 0.026, [0, 0.29, 0], '#b8322a', CLOTH, [0.12, 0, 0]), ...both((k) => [pad(k, 0.13, '#b8322a', METAL, PLAIN, 0.265), pad(k, 0.128, c, METAL, PLAIN, 0.225), pad(k, 0.12, gold, METAL, PLAIN, 0.185)])];
    case 'bone_armor': return [shell(-0.46, 0.28, 0.026, c, HIDE, PLAIN, { skirt: 0.06, rag: 0.12 }), loft([[-0.16, 0.014, 0.014, 0, chest(0, -0.16, 0.032)], [0.05, 0.018, 0.016, 0, chest(0, 0.05, 0.032)], [0.22, 0.02, 0.016, 0, chest(0, 0.22, 0.026)]], '#ece8dc', { m: HIDE, seg: 7 }), ...[0.17, 0.09, 0.01, -0.07].flatMap((y, i) => both((k) => [loft([[0, 0.012, 0.014, 0, 0], [0.09 - i * 0.008, 0.013, 0.013, 0, -0.02], [0.17 - i * 0.012, 0.007, 0.008, 0, -0.075]], '#ece8dc', { m: HIDE, seg: 6, pos: [0, y, chest(0, y, 0.036)], rot: [0, 0, -k * 1.75] })])), ball(0.03, 0.03, 0.02, [0, 0.23, chest(0, 0.23, 0.036)], '#b48aff', METAL), ...belt(-0.2, 0.04, '#2a2436', '#ece8dc'), ...both((k) => [ball(0.105, 0.09, 0.11, [k * 0.236, 0.25, 0], '#ece8dc', HIDE, [0, 0, -k * 0.4]), ...[-0.032, 0.032].map((z) => ball(0.022, 0.024, 0.02, [k * 0.318, 0.24, z], '#1a1620')), spike(0.026, 0.17, [k * 0.3, 0.36, 0], '#ece8dc', HIDE, [0, 0, -k * 0.5])])];
    case 'dragon_mail': { const side = (k: number) => (k < 0 ? c : '#3f8fd0');
      return [shell(-0.34, 0.275, 0.032, dark(c, 0.2), METAL, PLAIN, { skirt: 0.04 }), ...[0.2, 0.12, 0.04, -0.04, -0.12, -0.2, -0.28].flatMap((y, r) => [-0.15, -0.09, -0.03, 0.03, 0.09, 0.15].map((x0) => { const x = x0 + (r % 2) * 0.03 - 0.015; return ball(0.036, 0.05, 0.016, [x, y, chest(x, Math.max(y, -0.28), 0.03)], (r % 2 ? lit : dark)(side(x < 0 ? -1 : 1), 0.08), METAL, [-0.12, x * 3, 0], 7); })), ball(0.04, 0.04, 0.026, [0, 0.14, chest(0, 0.14, 0.042)], '#ffd23a', METAL), ...belt(-0.2, 0.052, '#3a2418', '#f0d8a0'), hoop(0.105, 0.095, 0.022, [0, 0.29, 0], '#f0d8a0', METAL, [0.12, 0, 0]), ...both((k) => [pad(k, 0.12, side(k)), pad(k, 0.11, dark(side(k), 0.25), METAL, PLAIN, 0.2), ...[0, 1, 2].map((i) => spike(0.028, 0.16 - i * 0.025, [k * (0.27 + i * 0.045), 0.36 - i * 0.05, -0.01], k < 0 ? '#ff9a4a' : '#8fd8ff', METAL, [-0.2, 0, -k * (0.45 + i * 0.4)]))])]; }
    default: return [strap(0.11, 0.02, c, 0.014), strap(-0.11, 0.02, c, 0.014)];
  }
}
/** 背包：圓角包身、上蓋、側袋與背帶 */
export function packParts(id: string, c: string): Part[] {
  const [w, h, d, y] = ({ small_bag: [0.15, 0.32, 0.075, 0.0], large_bag: [0.18, 0.43, 0.1, 0.02], huge_bag: [0.205, 0.52, 0.12, 0.06], tactical_bag: [0.195, 0.52, 0.12, 0.05] } as Record<string, number[]>)[id] ?? [0.185, 0.46, 0.105, 0.03], z = -0.135 - d, m = CLOTH;
  const body = loft([[y - h / 2, w * 0.82, d * 0.72, 0, z], [y - h / 2 + 0.05, w, d, 0, z], [y, w * 1.02, d * 1.06, 0, z], [y + h / 2 - 0.06, w * 0.95, d * 0.94, 0, z], [y + h / 2, w * 0.76, d * 0.7, 0, z]], c, { m, p: 3.2, tone: (x, yy) => 1 + 0.06 * Math.sin(yy * 38 + x * 14) });
  const flap = loft([[y + h / 2 - 0.13, w * 1.04, d * 1.1, 0, z], [y + h / 2 - 0.03, w * 1.02, d * 1.04, 0, z], [y + h / 2 + 0.018, w * 0.78, d * 0.72, 0, z]], dark(c, 0.16), { m, p: 3 });
  const straps = [-1, 1].map((k) => { const g = new THREE.TorusGeometry(0.15, 0.017, 5, fine > 1 ? 16 : 10, Math.PI * 1.25); return { g: g.rotateZ(-Math.PI * 0.125 - Math.PI / 2 + 0.4).rotateY(-Math.PI / 2).scale(1.3, 1.05, 1.08), at: [k * 0.135, 0.13, -0.005] as V3, c: '#3a2c1e', s: true as const, k: HIDE }; });
  const buckles = [-0.5, 0.5].flatMap((k) => [slab(0.02, 0.17, 0.012, [k * w, y + h / 2 - 0.13, z - d * 1.12], '#3a2c1e'), slab(0.034, 0.026, 0.018, [k * w, y + h / 2 - 0.17, z - d * 1.13], '#b9a878', METAL)]);
  const side = [-1, 1].map((k) => slab(0.05, h * 0.36, d * 1.2, [k * w * 1.08, y - h * 0.18, z], dark(c, 0.12), m));
  const roll = (cc: string, yy: number): Part => loft([[-w * 1.25, 0.045, 0.045], [-w * 1.2, 0.066, 0.066], [w * 1.2, 0.066, 0.066], [w * 1.25, 0.045, 0.045]], cc, { m, pos: [0, yy, z], rot: [0, 0, Math.PI / 2], raw: true });
  return [body, flap, ...straps, ...buckles, ...(id === 'small_bag' ? [] : side), ...(id === 'large_bag' ? [slab(w * 1.1, 0.15, 0.06, [0, y - 0.11, z - d], dark(c, 0.2), m)] : id === 'huge_bag' ? [roll('#c9b98a', y + h / 2 + 0.08), slab(w * 1.2, 0.18, 0.07, [0, y - 0.13, z - d], dark(c, 0.2), m)]
    : id === 'tactical_bag' ? [...[-0.09, 0.09].map((x) => slab(0.14, 0.17, 0.08, [x, y - 0.13, z - d], '#2c3126', m)), ...[0, 0.05].map((e) => slab(w * 1.7, 0.012, 0.01, [0, y + 0.02 + e, z - d * 1.06], '#22261d')), roll('#4c5340', y - h / 2 - 0.05)]
    : id === 'dimension_bag' ? [disk(0.085, 0.03, [0, y - 0.04, z - d * 1.05], '#9ff4ff'), disk(0.052, 0.036, [0, y - 0.04, z - d * 1.06], '#140a2e')] : [])];
}
/** 衣服上的血跡與破口，貼著身體表面；位置依長相不同 */
export const wounds = (v: number, fr: Frame): Part[] => ([[0.07, 0.07, 0.05], [-0.09, -0.06, 0.044], [0.02, 0.15, 0.036], [0.1, -0.13, 0.046]] as V3[]).flatMap(([x0, y, r], i) => {
  if (i !== v && i !== (v + 1) % 4) return [];
  const x = x0 * fr.f, spot = (dx: number, dy: number, w: number, h: number, d: number, c: string) => ball(w, h, d, [x + dx, y + dy, chest(x + dx, Math.max(-0.27, y + dy), 0.012, fr)], c, SKIN, [0, (x + dx) * 3 / fr.f, dx * 6], 6);
  return [spot(0, 0, r, r * 0.62, 0.006, '#4a1714'), spot(r * 0.55, -r * 0.5, r * 0.62, r * 0.5, 0.006, '#4f1916'), spot(-r * 0.6, r * 0.45, r * 0.45, r * 0.32, 0.006, '#4a1714'), spot(r * 0.2, -r * 1.35, r * 0.14, r * 0.22, 0.005, '#4a1714'), spot(0, 0, r * 0.62, r * 0.13, 0.009, '#1c0606')];
});
const boxOf = (p: Part) => (p.g.type === 'BoxGeometry' ? (p.g as THREE.BoxGeometry).parameters : null);
const round = (p: Part): Part => {
  if (p.g.type !== 'CylinderGeometry') return p;
  const q = (p.g as THREE.CylinderGeometry).parameters; if (q.radialSegments < 7) return p;
  return { ...p, g: new THREE.CylinderGeometry(q.radiusTop, q.radiusBottom, q.height, fine ? 20 : 14), s: true };
};
/** 早期的配件是照方塊身體做的：環繞的改成貼身的一圈，肩膀的改成圓弧護肩，其餘依身體曲面彎折 */
export function fit(list: Part[], fr = PLAIN): Part[] {
  const X = 0.76, old = 0.16 * fr.f;
  return list.map((p) => {
    const b = boxOf(p), [x, y, z] = p.at, turned = !!p.rot && p.rot.some(Boolean);
    if (b && !turned && b.width > 0.5 * fr.f && b.depth > 0.28 * fr.f && Math.abs(x) < 0.02 && Math.abs(z) < 0.06) return shell(y - b.height / 2, y + Math.min(b.height / 2, 0.3 - y), 0.014 + Math.max(0, b.depth / 2 - old) * 0.7, p.c, p.k ?? 0, fr, { skirt: 0.07, loose: b.height > 0.4 ? 0.17 * fr.f : 0 });
    if (b && Math.abs(x) > 0.3 * fr.f && y > 0.15 && b.width >= 0.18 && b.depth >= 0.3 * fr.f) return ball(b.width * 0.42, b.height * 0.62, b.depth * 0.36, [Math.sign(x) * 0.245 * fr.f, y - 0.03, 0], p.c, p.k ?? METAL, [0, 0, -Math.sign(x) * 0.4]);
    const q: Part = b && !p.s ? { ...p, s: true, g: new THREE.BoxGeometry(b.width, b.height, b.depth, Math.max(1, Math.ceil(b.width / 0.07)), Math.max(1, Math.ceil(b.height / 0.07)), 1) as THREE.BufferGeometry } : round(p);
    const g = q.g.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))).setPosition(...p.at)), v = g.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const vx = v.getX(i) * X, vy = v.getY(i), vz = v.getZ(i), side = vz < 0 ? -1 : 1, hug = b && Math.abs(vz) > old * 0.7 && Math.abs(x) < 0.3 * fr.f && vy < 0.34;
      v.setXYZ(i, vx, vy, hug ? side * (chest(vx, Math.max(vy, -0.28), 0.014, fr) + Math.max(-0.01, Math.abs(vz) - old) * 0.9) : vz * 0.88);
    }
    if (b || !q.s) g.computeVertexNormals();
    return { ...q, g, at: [0, 0, 0] as V3, rot: undefined };
  });
}
/** 頭上的舊配件：方帽改成圓頂，方形帽簷改成弧形 */
export function crown(list: Part[]): Part[] {
  return list.map((p) => {
    const b = boxOf(p), [x, y, z] = p.at, m = p.k ?? CLOTH, turned = !!p.rot && p.rot.some(Boolean);
    if (!b || turned) return round(p);
    if (b.width >= 0.36 && b.depth >= 0.36 && Math.abs(x) < 0.02) {
      const top = y + b.height / 2, w = Math.max(0.215, b.width * 0.52), d = Math.max(0.22, b.depth * 0.52);
      if (top < 0.44 || b.height < 0.07) return loft([[y - b.height / 2, w, d], [top, w, d]], p.c, { m, raw: true, pos: [0, 0, z] });
      const y0 = Math.min(y - b.height / 2, 0.33);
      return loft([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => { const e = Math.max(0.05, Math.cos(t * 1.5) ** 0.5); return [y0 + Math.sin(t * 1.57) * (top + 0.02 - y0), w * e, d * e] as Ring; }), p.c, { m, raw: true, pos: [0, 0, z] });
    }
    if (b.height <= 0.06 && b.width >= 0.2 && z >= 0.16) return loft([[y - b.height / 2, b.width * 0.52, b.depth * 0.62], [y + b.height / 2, b.width * 0.5, b.depth * 0.6]], p.c, { m, raw: true, pos: [0, 0, z - 0.03] });
    return round(p);
  });
}

/** 頭上的裝備中，原本是方塊的改成貼頭的曲面；頭頂約 0.41 */
export function hatParts(id: string, c: string): Part[] | null {
  const dome = (r: number, y0: number, top: number, col = c, m = METAL, z = -0.005): Part => { const n = 5; return loft(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * Math.PI * 0.5; return [y0 + Math.sin(a) * (top - y0), Math.max(0.02, r * Math.cos(a) ** 0.55), Math.max(0.02, r * 1.02 * Math.cos(a) ** 0.55), 0, z] as Ring; }), col, { m, raw: true }); };
  const band = (r: number, y: number, t: number, col: string, m = HIDE): Part => loft([[y - t, r, r * 1.02, 0, -0.005], [y + t, r, r * 1.02, 0, -0.005]], col, { m, raw: true });
  const both = (f: (k: number) => Part[]) => [-1, 1].flatMap(f);
  switch (id) {
    case 'helmet': return [dome(0.235, 0.26, 0.5), band(0.24, 0.27, 0.014, dark(c, 0.3), METAL), ...both((k) => [slab(0.016, 0.26, 0.03, [k * 0.205, 0.13, 0.02], '#2a2a26'), slab(0.03, 0.07, 0.12, [k * 0.222, 0.21, -0.02], dark(c, 0.25), METAL)]), slab(0.05, 0.05, 0.03, [0, 0.38, 0.215], dark(c, 0.45), METAL)];
    case 'cloth_cap': return [dome(0.222, 0.27, 0.46, c, CLOTH), band(0.226, 0.28, 0.018, dark(c, 0.2), CLOTH), loft([[0.262, 0.16, 0.12, 0, 0.24], [0.276, 0.16, 0.12, 0, 0.235]], dark(c, 0.14), { raw: true })];
    case 'leather_cap': return [loft([[0.3, 0.37, 0.36, 0, 0], [0.315, 0.37, 0.36, 0, 0]], c, { m: HIDE, raw: true }), loft([[0.31, 0.225, 0.225], [0.42, 0.2, 0.21], [0.5, 0.17, 0.19], [0.515, 0.09, 0.13]], c, { m: HIDE }), band(0.228, 0.335, 0.024, '#2f2018')];
    case 'fur_cap': return [dome(0.25, 0.27, 0.52, c, FUR), hoop(0.225, 0.23, 0.05, [0, 0.31, 0], '#e2d6c2', FUR), ...both((k) => [ball(0.055, 0.14, 0.1, [k * 0.215, 0.18, -0.02], c, FUR)])];
    case 'polar_hood': return [dome(0.235, -0.02, 0.48, c, CLOTH, -0.085), hoop(0.185, 0.215, 0.042, [0, 0.2, 0.07], '#8a6f55', FUR, [Math.PI / 2 - 0.12, 0, 0])];
    case 'medic_cap': return [dome(0.222, 0.29, 0.45, c, CLOTH), band(0.225, 0.3, 0.02, dark(c, 0.08), CLOTH), slab(0.07, 0.022, 0.012, [0, 0.36, 0.205], '#cf3b34', CLOTH), slab(0.022, 0.07, 0.013, [0, 0.36, 0.205], '#cf3b34', CLOTH)];
    case 'headlamp': return [band(0.215, 0.3, 0.02, c, CLOTH), disk(0.055, 0.06, [0, 0.31, 0.23], '#3a3e42'), disk(0.042, 0.066, [0, 0.31, 0.235], '#fff3b0')];
    case 'gas_mask': return [dome(0.222, 0.24, 0.45, c, HIDE), band(0.215, 0.23, 0.02, '#22261f'), loft([[0, 0.09, 0.07, 0, 0.13], [0.06, 0.13, 0.1, 0, 0.12], [0.16, 0.165, 0.12, 0, 0.1], [0.25, 0.175, 0.12, 0, 0.09]], c, { m: HIDE }), ...both((k) => [disk(0.055, 0.03, [k * 0.078, 0.2, 0.2], '#20241e'), disk(0.043, 0.036, [k * 0.078, 0.2, 0.203], '#8fd0c8'), { ...disk(0.045, 0.08, [k * 0.1, 0.05, 0.2], '#8a8f86'), rot: [Math.PI / 2, 0, -k * 0.6] as V3 }]), disk(0.035, 0.05, [0, 0.08, 0.235], '#20241e')];
    case 'titan_helmet': return [dome(0.24, 0.1, 0.49), loft([[-0.01, 0.13, 0.13, 0, 0.09], [0.1, 0.185, 0.16, 0, 0.06], [0.15, 0.2, 0.165, 0, 0.05]], dark(c, 0.15), { m: METAL }), slab(0.3, 0.03, 0.03, [0, 0.2, 0.222], '#0e1430', METAL), slab(0.26, 0.012, 0.034, [0, 0.2, 0.224], '#b8c8ff', METAL), slab(0.04, 0.24, 0.42, [0, 0.42, -0.01], '#8ea2ee', METAL), band(0.246, 0.255, 0.012, '#8ea2ee', METAL)];
    case 'meteor_helmet': return [dome(0.24, 0.12, 0.49), ...both((k) => [loft([[-0.04, 0.03, 0.08, k * 0.13, 0.07], [0.08, 0.04, 0.12, k * 0.18, 0.03], [0.24, 0.03, 0.12, k * 0.205, 0.02]], dark(c, 0.2), { m: METAL }), loft([[0.3, 0.045, 0.05, k * 0.2, 0], [0.42, 0.034, 0.038, k * 0.3, -0.01], [0.54, 0.02, 0.022, k * 0.34, 0.01], [0.64, 0.004, 0.004, k * 0.32, 0.04]], '#ff8a4a', { m: METAL, seg: 8 })]), slab(0.024, 0.2, 0.03, [0, 0.36, 0.215], '#ff8a4a', METAL), band(0.246, 0.275, 0.014, '#ff8a4a', METAL)];
    case 'war_plume': return [dome(0.238, 0.25, 0.52), band(0.246, 0.265, 0.018, '#e0bb58', METAL), slab(0.02, 0.22, 0.03, [0, 0.38, 0.2], '#e0bb58', METAL, [-0.35, 0, 0]), ...both((k) => [loft([[0.02, 0.012, 0.07, k * 0.185, -0.01], [0.24, 0.016, 0.11, k * 0.222, -0.02]], c, { m: METAL, seg: 8 })]), spike(0.03, 0.14, [0, 0.58, 0], '#e0bb58'), loft([[0, 0.02, 0.02], [0.08, 0.055, 0.06, 0, -0.03], [0.2, 0.06, 0.075, 0, -0.13], [0.3, 0.03, 0.04, 0, -0.28]], '#d8342a', { m: FUR, pos: [0, 0.6, 0] })];
    default: return null;
  }
}

/** 體型：套在算好的外形上，衣服、背包與護甲都跟著變。數字為相對標準體型的倍率 */
export interface Build { shoulder: number; chest: number; waist: number; hip: number; bust: number; arm: number; leg: number }
export const BUILDS_OF: Build[] = [
  { shoulder: 1, chest: 1, waist: 1, hip: 1, bust: 0, arm: 1, leg: 1 }, { shoulder: 0.87, chest: 0.91, waist: 0.8, hip: 1.05, bust: 0.034, arm: 0.82, leg: 0.95 },
  { shoulder: 1.16, chest: 1.15, waist: 1.03, hip: 1.03, bust: 0, arm: 1.26, leg: 1.14 }, { shoulder: 0.93, chest: 0.89, waist: 0.86, hip: 0.92, bust: 0, arm: 0.84, leg: 0.86 }, { shoulder: 1.04, chest: 1.1, waist: 1.3, hip: 1.16, bust: 0, arm: 1.12, leg: 1.14 },
];
export function reshape(g: THREE.BufferGeometry, b: Build, part: 'torso' | 'arm' | 'fore' | 'leg' | 'shin') {
  const p = g.attributes.position, n = g.attributes.normal, curve: [number, number][] = [[-0.3, b.hip], [-0.08, b.waist], [0.12, b.chest], [0.24, b.shoulder], [0.33, 1]];
  const at = (y: number) => { let i = curve.findIndex((c) => c[0] >= y); if (i < 0) i = curve.length - 1; const q = curve[i], o = curve[Math.max(0, i - 1)], t = q[0] === o[0] ? 0 : clamp((y - o[0]) / (q[0] - o[0])); return o[1] + (q[1] - o[1]) * t * t * (3 - 2 * t); };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (part === 'torso') {
      const k = at(y), u = Math.abs(x) - 0.072, v = y - 0.1, d = b.bust * clamp(z * 14) * Math.exp(-((u / 0.062) ** 2) - (v / 0.075) ** 2);
      p.setXYZ(i, x * k, y, z * (0.35 + 0.65 * k) + d);
      // 保留原本平滑的法線，只補上隆起處的傾斜
      if (d > 1e-4) { const nz = n.getZ(i), e = new THREE.Vector3(n.getX(i) + nz * d * 2 * u / 0.062 ** 2 * Math.sign(x), n.getY(i) + nz * d * 2 * v / 0.075 ** 2, nz).normalize(); n.setXYZ(i, e.x, e.y, e.z); }
    }
    else { const w = part === 'arm' || part === 'fore' ? b.arm : b.leg, end = part === 'fore' ? clamp((-0.18 - y) / 0.08) : part === 'shin' ? clamp((-0.34 - y) / 0.08) : 0, k = w + (1 - w) * end; p.setXYZ(i, x * k, y, z * k); }
  }
  return g;
}

// ---------- 腰帶、披風、褲子、護身符 ----------
/** 各外衣在腰間的厚度，腰帶要繫在外衣外面 */
const WAIST: Record<string, number> = { fur_coat: 0.078, polar_coat: 0.078, wool_coat: 0.078, cloth_shirt: 0.038, leather_vest: 0.042, hazmat: 0.058 };
export function beltParts(id: string, c: string, body?: string): Part[] {
  const d = body ? WAIST[body] ?? 0.055 : 0.034, y = -0.2, z = (x: number) => chest(x, y, d + 0.004), both = (f: (k: number) => Part[]) => [-1, 1].flatMap(f);
  const band = (h: number, e: number, col: string, m = HIDE): Part => shell(y - h, y + h, d + e, col, m, PLAIN, { tone: undefined });
  const metal = id === 'titan_belt' || id === 'meteor_belt', gold = '#e0bb58';
  const buckle = (w: number, h: number, col: string, gem?: string): Part[] => [slab(w, h, 0.022, [0, y, z(0) + 0.008], col, METAL), gem ? ball(w * 0.24, h * 0.3, 0.014, [0, y, z(0) + 0.022], gem, METAL) : slab(w * 0.5, h * 0.5, 0.026, [0, y, z(0) + 0.009], dark(c, 0.5))];
  const bag = (x: number, w: number, h: number, col: string) => pouch(x, y - 0.03, w, h, d + 0.012, col);
  switch (id) {
    case 'rope_belt': return [...[-0.014, 0.014].map((e) => shell(y + e - 0.013, y + e + 0.013, d, c, CLOTH, PLAIN, { tone: (x, yy, zz) => 1 + 0.2 * Math.sin(Math.atan2(x, zz) * 26 + e * 90) })), ball(0.03, 0.03, 0.024, [0.03, y, z(0.03)], c), ...[0.018, 0.045].map((x, i) => loft([[-0.15 + i * 0.03, 0.013, 0.013], [0, 0.01, 0.01]], dark(c, 0.1), { pos: [x, y, z(x) + 0.008], rot: [-0.08, 0, (i - 0.5) * 0.3], seg: 6 }))];
    case 'medic_belt': return [band(0.024, 0, c, CLOTH), ...buckle(0.06, 0.05, '#aab4ba'), slab(0.1, 0.1, 0.055, [0.125, y - 0.025, z(0.125) + 0.018], '#c4322e', CLOTH, [0, 0.34, 0]), slab(0.05, 0.016, 0.06, [0.127, y - 0.025, z(0.125) + 0.023], '#ffffff', CLOTH, [0, 0.34, 0]), slab(0.016, 0.05, 0.06, [0.127, y - 0.025, z(0.125) + 0.023], '#ffffff', CLOTH, [0, 0.34, 0])];
    case 'tactical_belt': return [band(0.032, 0, c, CLOTH), ...buckle(0.075, 0.056, '#24281f'), ...both((k) => [...bag(k * 0.1, 0.07, 0.1, dark(c, 0.15)), slab(0.05, 0.13, 0.09, [k * (0.19 + d), y - 0.045, 0], dark(c, 0.22))])];
    case 'war_belt': return [band(0.036, 0, c), band(0.012, 0.008, gold, METAL), ball(0.055, 0.05, 0.032, [0, y, z(0)], gold, METAL), ...both((k) => [ball(0.011, 0.011, 0.01, [k * 0.022, y + 0.012, z(0) + 0.028], '#a82c26'), spike(0.013, 0.05, [k * 0.045, y + 0.045, z(0) + 0.006], gold, METAL, [0, 0, -k * 0.6])]), loft([[-0.3, 0.05, 0.007], [0, 0.036, 0.007]], c, { pos: [0, y, z(0) + 0.002], rot: [-0.1, 0, 0], seg: 8 })];
    case 'bone_belt': return [band(0.03, 0, c), ...[-0.14, -0.095, 0.095, 0.14].map((x) => ball(0.012, 0.04, 0.014, [x, y, z(x)], '#ece8dc', HIDE)), ball(0.04, 0.042, 0.03, [0, y + 0.004, z(0) + 0.004], '#ece8dc', HIDE), ...both((k) => [ball(0.011, 0.012, 0.01, [k * 0.015, y + 0.008, z(0) + 0.03], '#7a4af0')])];
    case 'jade_belt': return [band(0.03, 0, c, CLOTH), ...[-0.026, 0.026].map((e) => shell(y + e - 0.005, y + e + 0.005, d + 0.006, gold, METAL, PLAIN, { tone: undefined })), ...buckle(0.07, 0.056, gold, '#dff6ee'), ...both((k) => [loft([[-0.34, 0.022, 0.005], [0, 0.015, 0.005]], k > 0 ? '#ffffff' : c, { pos: [k * 0.035, y, z(0.03)], rot: [-0.1, 0, k * 0.08], seg: 6 })])];
    case 'dragon_belt': return [band(0.032, 0, c, METAL), band(0.01, 0.008, '#3f8fd0', METAL), ...buckle(0.076, 0.066, gold, '#ff5a2a'), ...both((k) => [0.09, 0.135].map((x) => ball(0.026, 0.034, 0.014, [k * x, y, z(x)], k < 0 ? c : '#3f8fd0', METAL)))];
    case 'polar_belt': return [band(0.036, 0.004, '#e8eef2', FUR), band(0.02, 0.018, c), ...buckle(0.064, 0.05, '#aebcc6', '#6fd8ff')];
    default: return [band(metal ? 0.032 : 0.026, 0, c, metal ? METAL : HIDE), ...buckle(metal ? 0.08 : 0.064, metal ? 0.062 : 0.054, metal ? lit(c, 0.35) : '#c9b888', id === 'titan_belt' ? '#5ff0ff' : id === 'meteor_belt' ? '#ff8a4a' : undefined), ...(metal ? both((k) => [slab(0.055, 0.05, 0.016, [k * 0.1, y, z(0.1) + 0.004], lit(c, 0.15), METAL, [0, k * 0.28, 0])]) : [...bag(-0.115, 0.075, 0.085, dark(c, 0.1))])];
  }
}
/** 背後的披風與肩上的短披；內外兩層，正面敞開。bag 時背包壓在外面，布面貼身一點 */
export function cloakParts(id: string, c: string, bag: boolean): Part[] {
  const fur = id === 'hide_cloak' || id === 'polar_cloak', trim = ({ cloth_cloak: lit(c, 0.18), hide_cloak: '#e2d6c2', night_cloak: '#4a5290', polar_cloak: '#f2f6f8', meteor_cloak: '#ff8a4a' } as Record<string, string>)[id] ?? c;
  const ring = (y: number): [number, number, number] => { const t = clamp((0.24 - y) / 1.02); return [0.225 + t * 0.12, 0.15 + t * 0.09, -0.01 - t * (bag ? 0.05 : 0.09)]; };
  /** y0 到 y1 的一片布；wide 為包住身體的角度 */
  const sheet = (y0: number, y1: number, wide: number, col: string, e: number, m: number, size: (y: number) => [number, number, number], rag = 0): Part => {
    const nx = [8, 14, 24][fine], ny = Math.max(1, Math.round((y1 - y0) / (fine > 1 ? 0.07 : 0.14))), pos: number[] = [], idx: number[] = [];
    for (const s of [1, -1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, a = (u - 0.5) * 2 * wide, y = y0 + (y1 - y0) * (j / ny) + (j ? 0 : ((i * 5) % 4) * rag), [w, d, z] = size(y), low = clamp((0.15 - y) / 0.9), f = 1 + Math.cos(a * 7.5) * 0.07 * low;
      pos.push(Math.sin(a) * (w + e + s * 0.005) * f, y, z - Math.cos(a) * (d + e + s * 0.005) * f);
    }
    const row = nx + 1, half = row * (ny + 1), quad = (p: number, q: number, r: number, t: number) => idx.push(p, q, r, q, t, r);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * row + i; quad(p + 1, p, p + row + 1, p + row); quad(half + p, half + p + 1, half + p + row, half + p + row + 1); }
    for (let i = 0; i < nx; i++) { quad(i, i + 1, half + i, half + i + 1); }
    for (let j = 0; j < ny; j++) { const p = j * row, q = p + nx; quad(p, half + p, p + row, half + p + row); quad(half + q, q, half + q + row, q + row); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return { g, at: [0, 0, 0], c: col, s: true, k: m, f: (x, y) => (1 + 0.1 * Math.cos(Math.asin(clamp(x / 0.36, -1, 1)) * 7.5) * clamp((0.15 - y) * 1.6)) };
  };
  const cape = (y: number): [number, number, number] => { const t = clamp((0.3 - y) / 0.2); return [0.12 + Math.sqrt(t) * 0.205, 0.1 + Math.sqrt(t) * 0.07, -0.006]; };
  const low = id === 'night_cloak' ? -0.8 : id === 'cloth_cloak' ? -0.62 : -0.74, z = chest(0, 0.24, 0.05), out: Part[] = [sheet(low, 0.24, 1.42, c, 0, CLOTH, ring, id === 'cloth_cloak' ? 0.03 : 0), sheet(0.1, 0.3, 2.45, dark(c, 0.12), 0, fur ? FUR : CLOTH, cape)];
  if (id !== 'cloth_cloak') out.push(sheet(low - 0.01, low + (fur ? 0.06 : 0.03), 1.44, trim, 0.008, fur ? FUR : CLOTH, ring));
  out.push(hoop(0.115, 0.105, fur ? 0.045 : 0.026, [0, 0.295, -0.008], fur ? trim : dark(c, 0.2), fur ? FUR : CLOTH, [0.18, 0, 0]));
  if (id === 'night_cloak') out.push(ball(0.12, 0.085, 0.075, [0, 0.29, -0.13], dark(c, 0.1), CLOTH, [0.5, 0, 0])); // 垂在背後的兜帽
  if (id === 'meteor_cloak') out.push(...[-1, 1].flatMap((k) => [pad(k, 0.115, dark(c, 0.15), METAL, PLAIN, 0.27), spike(0.022, 0.1, [k * 0.31, 0.33, 0], trim, METAL, [0, 0, -k * 0.7])]));
  out.push(disk(0.026, 0.02, [0, 0.215, z], id === 'cloth_cloak' ? '#6b5436' : '#e0bb58'));
  return out;
}
/** 褲子上的護片：大腿與小腿各一組，原點分別在髖部與膝蓋；k 為 1 是左腿 */
export function legParts(id: string, c: string, k: number): { thigh: Part[]; shin: Part[] } {
  const plate = (col: string, m: number, y0: number, y1: number, w: number): Part => loft([[y0, w * 0.7, 0.02, 0, 0.074], [(y0 + y1) / 2, w, 0.026, 0, 0.08], [y1, w * 0.86, 0.02, 0, 0.084]], col, { m, seg: 10 });
  const knee = (col: string, m = METAL, s = 1): Part => ball(0.06 * s, 0.062 * s, 0.036, [0, -THIGH + 0.005, 0.05], col, m), guard = (col: string, m = METAL): Part[] => [loft([[-0.27, 0.036, 0.018, 0, 0.044], [-0.15, 0.05, 0.026, 0, 0.044], [-0.07, 0.052, 0.024, 0, 0.048]], col, { m, seg: 10 })];
  const side = (col: string, y: number, h: number, m = METAL): Part => slab(0.02, h, 0.1, [k * (0.112 + y * 0.09), y, 0], col, m, [0, 0, k * 0.09]);
  const stripe = (col: string, w: number, m = CLOTH): Part => loft([[-0.38, 0.005, w, k * 0.069], [-0.33, 0.005, w, k * 0.076], [-0.2, 0.005, w, k * 0.09], [-0.08, 0.005, w, k * 0.103]], col, { m, seg: 6 });
  switch (id) {
    case 'cloth_pants': return { thigh: [slab(0.06, 0.055, 0.01, [k * 0.012, -0.24, 0.092], lit(c, 0.2), CLOTH, [0, 0, 0.12])], shin: [] };
    case 'leather_pants': return { thigh: [stripe(lit(c, 0.25), 0.007, HIDE), knee(dark(c, 0.2), HIDE)], shin: [] };
    case 'combat_pants': return { thigh: [knee('#23271f', HIDE, 1.08), side(dark(c, 0.15), -0.2, 0.13, CLOTH), slab(0.026, 0.035, 0.104, [k * 0.1, -0.15, 0], dark(c, 0.32), CLOTH, [0, 0, k * 0.09]), plate(dark(c, 0.25), HIDE, -0.3, -0.13, 0.055)], shin: [] };
    case 'medic_pants': return { thigh: [stripe('#5ac0b0', 0.02)], shin: [] };
    case 'polar_pants': return { thigh: [knee('#e8eef2', FUR), stripe('#6fb8d8', 0.022)], shin: [] };
    case 'titan_pants': return { thigh: [plate('#5b70d0', METAL, -0.34, -0.08, 0.075), knee('#8ea2ee'), side('#5b70d0', -0.17, 0.2)], shin: guard('#5b70d0') };
    case 'meteor_pants': return { thigh: [plate(c, METAL, -0.34, -0.08, 0.078), slab(0.012, 0.19, 0.014, [0, -0.21, 0.104], '#ff8a4a', METAL, [0, 0, k * 0.3]), knee(dark(c, 0.25), METAL, 1.1), side(dark(c, 0.2), -0.17, 0.2)], shin: [...guard(c), slab(0.01, 0.12, 0.012, [0, -0.16, 0.071], '#ff8a4a', METAL)] };
    case 'war_pants': return { thigh: [...[-0.1, -0.18, -0.26].map((y) => slab(0.13, 0.085, 0.018, [k * 0.012, y, 0.1 + (y + 0.1) * 0.04], '#a8782e', METAL, [-0.12, 0, 0])), side('#a8782e', -0.17, 0.2), knee('#e0bb58')], shin: guard('#a8782e') };
    case 'bone_pants': return { thigh: [loft([[-0.35, 0.026, 0.016, 0, 0.082], [-0.31, 0.014, 0.014, 0, 0.088], [-0.13, 0.014, 0.014, 0, 0.098], [-0.08, 0.028, 0.016, 0, 0.094]], '#ece8dc', { m: HIDE, seg: 8 }), knee('#ece8dc', HIDE)], shin: guard('#ece8dc', HIDE) };
    case 'dragon_pants': { const q = k < 0 ? '#c8482a' : '#3f8fd0'; return { thigh: [...[-0.09, -0.155, -0.22, -0.285].flatMap((y, r) => [-0.034, 0.034].map((x) => ball(0.04, 0.046, 0.016, [x + (r % 2) * 0.012, y, 0.084], (r % 2 ? lit : dark)(q, 0.1), METAL, [-0.12, x * 6, 0], 7))), knee('#f0d8a0')], shin: guard(q) }; }
    case 'jade_pants': return { thigh: [stripe('#e8c860', 0.009, METAL)], shin: [loft([[-0.25, 0.062, 0.068, 0, -0.01], [-0.225, 0.064, 0.07, 0, -0.01]], '#e8c860', { m: METAL, raw: true })] };
    default: return { thigh: [], shin: [] };
  }
}
/** 墜子的位置；發光的墜子要另外疊一層 */
export const amuletAt = (over: boolean): [number, number, number] => { const d = over ? 0.056 : 0.024; return [0, 0.09, chest(0, 0.1, d) + 0.006]; };
/** 掛在胸前的護身符 */
export function amuletParts(id: string, over: boolean): Part[] {
  const d = over ? 0.056 : 0.024, y = 0.1, z = chest(0, y, d), cord = id === 'fang_charm' || id === 'herb_charm' ? '#6a4426' : '#cbb47a';
  const [c, m] = ({ fang_charm: ['#f4ecd6', HIDE], hawk_charm: ['#e8b84a', METAL], herb_charm: ['#7ab05a', CLOTH], swift_charm: ['#5ac8e0', METAL], guard_charm: ['#e8eef4', METAL], rift_charm: ['#8a4af0', METAL] } as Record<string, [string, number]>)[id] ?? ['#cbb47a', METAL];
  const string = [-1, 1].map((k) => { const p = [[0.095, 0.262], [0.07, 0.2], [0.035, 0.145], [0.004, y + 0.022]].map(([x, yy]) => new THREE.Vector3(k * x, yy, chest(x, Math.min(yy, 0.22), d) - (yy > 0.23 ? 0.03 : 0))); return { g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 10, 0.0052, 5), at: [0, 0, 0] as V3, c: cord, s: true as const, k: METAL }; });
  if (id === 'fang_charm') return [...string, slab(0.026, 0.016, 0.02, [0, y + 0.016, z], '#8a5a34'), spike(0.014, 0.066, [0, y - 0.022, z + 0.004], c, HIDE, [Math.PI, 0, 0.12]), ...[-1, 1].map((k) => spike(0.009, 0.04, [k * 0.024, y - 0.006, z], c, HIDE, [Math.PI, 0, k * 0.2]))];
  if (id === 'herb_charm') return [...string, ball(0.027, 0.033, 0.02, [0, y - 0.012, z + 0.004], c), slab(0.026, 0.01, 0.026, [0, y + 0.016, z + 0.003], '#d8b060', CLOTH)];
  const yc = y - 0.01, zc = z + 0.006;
  switch (id) {
    case 'flame_charm': return [...string, disk(0.027, 0.01, [0, yc - 0.006, zc - 0.002], '#4a2014'), spike(0.016, 0.046, [0, yc + 0.006, zc + 0.006], '#ff7a2a', CLOTH, undefined, 6), ball(0.0165, 0.015, 0.011, [0, yc - 0.014, zc + 0.006], '#ff7a2a', CLOTH), spike(0.008, 0.026, [0, yc - 0.004, zc + 0.016], '#ffe07a', CLOTH, undefined, 5), ...[-1, 1].map((k) => spike(0.007, 0.026, [k * 0.014, yc + 0.002, zc + 0.006], '#ff9a3a', CLOTH, [0, 0, -k * 0.25], 5))];
    case 'ice_charm': return [...string, spike(0.017, 0.05, [0, yc - 0.022, zc], '#8fe0ff', METAL, [Math.PI, 0, 0], 5), spike(0.017, 0.026, [0, yc + 0.014, zc], '#d8f6ff', METAL, undefined, 5), ...[-1, 1].map((k) => spike(0.007, 0.028, [k * 0.018, yc - 0.004, zc], '#bfeaff', METAL, [Math.PI, 0, k * 0.4], 5))];
    case 'gear_charm': return [...string, disk(0.022, 0.016, [0, yc, zc], '#e0a040'), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => slab(0.011, 0.011, 0.013, [Math.sin(i * 0.785) * 0.026, yc + Math.cos(i * 0.785) * 0.026, zc], '#b8742a', METAL, [0, 0, -i * 0.785])), disk(0.009, 0.02, [0, yc, zc], '#4a2c10')];
    case 'lock_charm': return [...string, slab(0.044, 0.036, 0.018, [0, yc - 0.008, zc], '#aab6be', METAL), ...[-1, 1].map((k) => slab(0.007, k < 0 ? 0.026 : 0.014, 0.008, [k * 0.013, yc + (k < 0 ? 0.021 : 0.016), zc], '#76828a', METAL)), slab(0.005, 0.034, 0.004, [0.004, yc - 0.008, zc + 0.01], '#1c2226', METAL, [0, 0, 0.45])];
    case 'moon_charm': return [...string, disk(0.028, 0.012, [0, yc, zc], '#5a0a18'), ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => { const a = Math.PI / 2 + i * 0.36, r = 0.0095 - Math.abs(i) * 0.0016; return ball(r, r, 0.006, [Math.sin(a) * -0.016, yc + Math.cos(a) * 0.018, zc + 0.008], '#ff4a5a', METAL); }), ball(0.006, 0.009, 0.006, [0.008, yc - 0.036, zc], '#ff8a94', METAL)];
    case 'chaos_charm': return [...string, ball(0.036, 0.021, 0.012, [0, yc, zc], '#f4ecff', METAL), ball(0.014, 0.014, 0.009, [0, yc, zc + 0.008], '#8a30e0', METAL), ball(0.004, 0.011, 0.005, [0, yc, zc + 0.015], '#12081c', METAL), ...[-1, 0, 1].map((k) => spike(0.005, 0.02, [k * 0.018, yc + 0.026 - Math.abs(k) * 0.006, zc], ['#ff8a3a', '#ffe04a', '#5ad0ff'][k + 1], METAL, [0, 0, -k * 0.5]))];
    case 'gill_charm': return [...string, ball(0.026, 0.034, 0.012, [0, yc - 0.004, zc], '#1f8a86', METAL), ...[-1, 1].flatMap((k) => [0, 1].map((i) => slab(0.014, 0.004, 0.005, [k * 0.012, yc + 0.004 - i * 0.013, zc + 0.011], '#8ff4e4', METAL, [0, 0, k * 0.5])))];
    case 'phoenix_charm': return [...string, ball(0.015, 0.042, 0.007, [0, yc - 0.018, zc], '#ff6a2a', METAL, [0, 0, 0.12]), ball(0.008, 0.026, 0.007, [0.001, yc - 0.024, zc + 0.003], '#ffd24a', METAL, [0, 0, 0.12]), slab(0.003, 0.08, 0.004, [0, yc - 0.018, zc + 0.008], '#a82c10', METAL, [0, 0, 0.12])];
    case 'hourglass_charm': return [...string, ...[-1, 1].map((k) => slab(0.034, 0.006, 0.02, [0, yc - 0.004 + k * 0.03, zc], '#a8742a', METAL)), ...[-1, 1].map((k) => spike(0.014, 0.028, [0, yc - 0.004 + k * 0.014, zc], k < 0 ? '#f0b84a' : '#dff4ff', METAL, k > 0 ? [Math.PI, 0, 0] : undefined, 8))];
    case 'scarab_charm': return [...string, ball(0.023, 0.028, 0.014, [0, yc - 0.008, zc], '#ffd24a', METAL), ball(0.013, 0.011, 0.011, [0, yc + 0.021, zc], '#e0a020', METAL), slab(0.003, 0.046, 0.004, [0, yc - 0.01, zc + 0.013], '#8a5a10', METAL), ball(0.006, 0.006, 0.005, [0, yc + 0.004, zc + 0.014], '#3fb8c8', METAL)];
    case 'twin_charm': return [...string, ...[-1, 1].flatMap((k) => [disk(0.019, 0.01, [k * 0.018, yc - 0.004, zc], '#8a96b4'), disk(0.0135, 0.013, [k * 0.018, yc - 0.004, zc], k < 0 ? '#c8f0ff' : '#e4d0ff')])];
  }
  return [...string, disk(0.03, 0.014, [0, y - 0.008, z + 0.004], '#a8863a'), ball(0.02, 0.02, 0.012, [0, y - 0.008, z + 0.012], c, m)];
}
