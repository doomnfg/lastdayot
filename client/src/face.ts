import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { IRIS, pickOf, SKINS, slideOf } from '../../shared/face.ts';
import type { Face } from '../../shared/face.ts';
import type { Part, V3 } from './models.ts';

/** 依捏臉選項組出頭部；平滑曲面，頭的底部在 y=0，臉朝 +z */
const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
/** 玩家用細緻的面數；村民遠看即可，用較少的面 */
let fine = true, rough = false;
const ball = (w: number, h: number, d: number, at: V3, c: string, rot?: V3, seg = fine ? 10 : 7): Part => ({ g: new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)).scale(w, h, d), at, c, rot, s: true });
const cone = (r1: number, r2: number, h: number, at: V3, c: string, rot?: V3, seg = 8): Part => ({ g: new THREE.CylinderGeometry(r1, r2, h, seg), at, c, rot });
const ring = (r: number, t: number, arc: number, at: V3, c: string, rot?: V3): Part => ({ g: new THREE.TorusGeometry(r, t, fine ? 6 : 4, fine ? 16 : 10, arc), at, c, rot, s: true });
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** 各臉型的 [寬, 高, 深, 方圓程度（愈大愈方）, 下巴收窄] */
const SHAPES: [number, number, number, number, number][] = [[0.19, 0.205, 0.19, 3, 0.16], [0.202, 0.2, 0.195, 2.4, 0.08], [0.184, 0.214, 0.188, 2.6, 0.24], [0.196, 0.205, 0.19, 4, 0.02], [0.174, 0.222, 0.186, 3, 0.14], [0.194, 0.21, 0.188, 2.7, 0.4]];
const MID = 0.2;
type Thick = (x: number, y: number, z: number) => number;

function skull(f: Face) {
  const [w0, H, D, P, j0] = SHAPES[pickOf(f, 'shape')], W = w0 * (1 + slideOf(f, 'wide') * 0.13), jaw = clamp(j0 - slideOf(f, 'chin') * 0.16, -0.12, 0.55);
  /** 依高度收窄下半臉；t 為 -1 到 1 的高度 */
  const slim = (t: number) => 1 - jaw * clamp(-t) ** 1.5;
  const base = new THREE.SphereGeometry(1, fine ? 30 : rough ? 16 : 20, fine ? 22 : rough ? 11 : 14); base.deleteAttribute('uv'); base.deleteAttribute('normal');
  const unit = mergeVertices(base, 1e-4), up = unit.attributes.position;
  /** 沿著頭皮長出一層；厚度為負的地方縮進頭裡，形成平順的髮際線 */
  const shell = (thick: Thick | null): THREE.BufferGeometry => {
    const g = unit.clone(), p = g.attributes.position;
    for (let i = 0; i < up.count; i++) {
      const x = up.getX(i), y = up.getY(i), z = up.getZ(i), k = 1 / (Math.abs(x) ** P + Math.abs(y) ** P + Math.abs(z) ** P) ** (1 / P), t = thick ? thick(x, y, z) : 0, s = slim(y * k);
      p.setXYZ(i, x * (k * W * s + t), MID + y * (k * H + t), z * (k * D * (0.35 + 0.65 * s) + t));
    }
    g.computeVertexNormals();
    return g;
  };
  /** 臉部前方在 (x, y) 的深度 */
  const front = (x: number, y: number) => { const v = (y - MID) / H, s = slim(v); return D * (0.35 + 0.65 * s) * clamp(1 - Math.abs(x / (W * s)) ** P - Math.abs(v) ** P, 0.02) ** (1 / P); };
  const turn = (x: number, y: number) => Math.atan((front(x - 0.01, y) - front(x + 0.01, y)) / 0.02);
  return { W, H, D, slim, shell, front, turn };
}
type Skull = ReturnType<typeof skull>;

/** 髮際線：前額高、耳前留鬢角、後腦到頸部 */
const line = (z: number, front = 0.46, back = -0.5, side = 0.05) => (z > 0.62 ? front : z > 0.3 ? front + ((0.62 - z) / 0.32) * (side - front) : z > -0.15 ? side : side + clamp((-0.15 - z) / 0.35) * (back - side));
const over = (y: number, edge: number, t: number) => clamp((y - edge) / 0.16, -0.6, 1) * t;

function hairParts(style: number, k: Skull, c: string, hat: boolean): Part[] {
  const dark = mix(c, '#000000', 0.22), lit = mix(c, '#ffffff', 0.025), out: Part[] = [], cap = (t: Thick) => out.push({ g: k.shell(hat ? (x, y, z) => Math.min(0.012, t(x, y, z)) : t), at: [0, 0, 0], c, s: true });
  const tail = (at: V3, w: number, h: number, rot: V3) => out.push(ball(w, h, w * 0.85, at, c, rot), ball(w * 0.5, h * 0.5, w * 0.5, [at[0], at[1] - h * 0.85, at[2] - 0.01], dark, rot));
  switch (style) {
    case 1: cap((x, y, z) => over(y, line(z, 0.5, -0.3, 0.12), 0.009)); break;
    case 2: cap((x, y, z) => over(y, line(z, 0.42 - x * 0.28), 0.018 + clamp(y) * (0.024 + clamp(x + 0.35) * 0.03))); if (!hat) out.push(ball(0.12, 0.045, 0.06, [0.055, MID + k.H * 0.86, k.D * 0.8], c, [0.35, 0.1, -0.32])); break;
    case 3: cap((x, y, z) => over(y, line(z, 0.24, -0.85, z > 0.5 ? 0 : -0.62), 0.032)); break;
    case 4: cap((x, y, z) => over(y, line(z), 0.02)); if (!hat) for (const [x, z, h, a, b] of [[0, 0.1, 0.17, 0.45, 0], [-0.1, 0.08, 0.15, 0.4, 0.5], [0.1, 0.08, 0.15, 0.4, -0.5], [0, -0.02, 0.19, 0, 0], [-0.1, -0.04, 0.17, -0.1, 0.45], [0.1, -0.04, 0.17, -0.1, -0.45], [-0.05, -0.13, 0.17, -0.55, 0.2], [0.05, -0.13, 0.17, -0.55, -0.2]]) out.push(cone(0, 0.062, h, [x, MID + k.H + 0.045 - Math.abs(x) * 0.25, z], z > 0 ? lit : c, [a, 0, b], 6)); break;
    case 5: cap((x, y, z) => over(y, line(z, 0.4, -1.4, z > 0.35 ? 0.05 : -1), 0.03)); out.push(ball(0.185, 0.23, 0.065, [0, 0.03, -k.D - 0.005], c), ball(0.05, 0.19, 0.06, [-k.W - 0.005, 0.07, -0.02], dark), ball(0.05, 0.19, 0.06, [k.W + 0.005, 0.07, -0.02], dark)); break;
    case 6: cap((x, y, z) => over(y, line(z, 0.48), 0.02)); tail([0, 0.16, -k.D - 0.085], 0.062, 0.18, [0.28, 0, 0]); out.push(ring(0.04, 0.014, Math.PI * 2, [0, 0.31, -k.D - 0.02], '#b8443a', [0.5, 0, 0])); break;
    case 7: cap((x, y, z) => over(y, line(z, 0.48), 0.02)); if (!hat) out.push(ball(0.088, 0.08, 0.088, [0, MID + k.H + 0.075, -0.06], c), ring(0.062, 0.014, Math.PI * 2, [0, MID + k.H + 0.02, -0.05], '#b8443a', [Math.PI / 2 - 0.2, 0, 0])); break;
    case 8: cap((x, y, z) => over(y, line(z, 0.42, -0.6), 0.03)); if (!hat) for (let i = 0; i < 46; i++) { // 平均分布在頭皮上的小髮捲
      const y = 1 - (i + 0.5) / 46 * 1.6, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (y > line(z, 0.42, -0.6)) out.push(ball(0.052, 0.05, 0.052, [x * (k.W + 0.022), MID + y * (k.H + 0.022), z * (k.D + 0.022)], i % 3 ? c : lit, undefined, 7));
    } break;
    case 9: cap((x, y, z) => over(y, line(z, 0.55, -0.4, 0.15), 0.006)); if (!hat) for (let i = 0; i < 7; i++) { const a = -0.95 + i * 0.36; out.push({ g: new THREE.BoxGeometry(0.05, 0.17 - Math.abs(i - 2.5) * 0.012, 0.1), at: [0, MID + Math.cos(a) * (k.H + 0.05), -Math.sin(a) * (k.D + 0.05)], c: i % 2 ? c : lit, rot: [-a, 0, 0] }); } break;
    case 10: cap((x, y, z) => over(y, line(z, 0.38 - Math.abs(x) * 0.2), 0.022)); for (const s of [-1, 1]) { tail([s * (k.W + 0.075), 0.13, -0.05], 0.05, 0.17, [0, 0, s * 0.22]); out.push(ball(0.03, 0.03, 0.03, [s * (k.W + 0.03), 0.28, -0.05], '#b8443a')); } break;
    case 11: break;
    case 12: cap((x, y, z) => over(y, line(z, 0.27, -1.05, z > 0.42 ? 0 : -0.92), 0.04)); for (const s of [-1, 1]) out.push(ball(0.05, 0.15, 0.115, [s * (k.W + 0.006), 0.115, 0.005], c, [0.12, 0, s * 0.05])); out.push(ball(0.17, 0.13, 0.055, [0, 0.1, -k.D - 0.004], c)); break;
    case 13: cap((x, y, z) => over(y, line(z, 0.4 - x * 0.2), 0.022)); tail([k.W + 0.045, 0.06, 0.04], 0.056, 0.2, [-0.12, 0, 0.1]); out.push(ring(0.036, 0.014, Math.PI * 2, [k.W + 0.03, 0.225, -0.01], '#4a7ab8', [Math.PI / 2, 0.2, 0])); break;
    case 14: cap((x, y, z) => over(y, line(z, 0.42 - Math.abs(x) * 0.16), 0.021)); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) out.push(ball(0.036 - i * 0.002, 0.036, 0.036, [s * (k.W + 0.014 + (i % 2) * 0.012), 0.15 - i * 0.05, 0.01 + i * 0.016], i % 2 ? c : lit, [0, 0, s * (i % 2 ? 0.5 : -0.5)])); out.push(ball(0.026, 0.02, 0.026, [s * (k.W + 0.02), -0.145, 0.105], '#b8443a'), ball(0.022, 0.045, 0.022, [s * (k.W + 0.02), -0.19, 0.112], c)); } break;
    case 15: cap((x, y, z) => over(y, line(z, 0.38 - x * 0.16, -1.4, z > 0.35 ? 0.05 : -1), 0.033)); for (let r = 0; r < 6; r++) for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 2.5, w = (r + i) % 2; out.push(ball(0.07, 0.08, 0.05, [Math.sin(a) * (k.W + 0.012 + w * 0.014), 0.2 - r * 0.075, -Math.cos(a) * (k.D + 0.005 + w * 0.014) - 0.01], c)); } break;
    case 16: cap((x, y, z) => over(y, line(z, 0.55, -0.55, 0.12), 0.013 + clamp(y) * 0.018 + 0.0045 * Math.sin(x * 46))); if (!hat) out.push(ball(0.105, 0.03, 0.05, [0, MID + k.H * 0.9, k.D * 0.62], c, [0.75, 0, 0])); break;
    case 17: cap((x, y, z) => over(y, line(z, 0.36 - Math.abs(x) * 0.12), 0.022)); for (const s of [-1, 1]) { if (!hat) out.push(ball(0.07, 0.068, 0.07, [s * 0.135, MID + k.H + 0.02, -0.02], c), ring(0.046, 0.012, Math.PI * 2, [s * 0.115, MID + k.H - 0.02, -0.015], '#b8443a', [Math.PI / 2, 0, -s * 0.5])); out.push(ball(0.024, 0.1, 0.028, [s * (k.W - 0.004), 0.16, 0.085], c, [0.1, 0, 0])); } break;
    default: cap((x, y, z) => over(y, line(z, 0.46 + Math.sin(x * 9) * 0.05), 0.022 + clamp(y) * 0.018));
  }
  return out;
}
/** 眼型：寬、高、外眼角角度、上眼皮遮住的比例 */
const EYES: [number, number, number, number][] = [[0.037, 0.027, 0, 0.12], [0.041, 0.035, 0, 0], [0.042, 0.017, 0.08, 0.3], [0.04, 0.021, 0.24, 0.45], [0.038, 0.024, -0.22, 0.4], [0.038, 0.007, 0, 0]];
function eyeParts(f: Face, k: Skull, skin: string, hair: string): Part[] {
  const [w, h, tilt, lid] = EYES[pickOf(f, 'eyes')], z = 1 + slideOf(f, 'eyeSize') * 0.28, x0 = 0.079 + slideOf(f, 'eyeGap') * 0.016, y = 0.205 + slideOf(f, 'eyeY') * 0.022, iris = IRIS[pickOf(f, 'iris')][1], brow = pickOf(f, 'brow'), patch = pickOf(f, 'mark') === 6, out: Part[] = [];
  for (const s of [-1, 1]) {
    const x = s * x0, ry = k.turn(x, y), d = k.front(x, y), at = (dx: number, dy: number, dz: number): V3 => [x + dx * Math.cos(ry) + dz * Math.sin(ry), y + dy, d - dx * Math.sin(ry) + dz * Math.cos(ry)], W = w * z, H = h * z, a = s * tilt;
    if (patch && s === -1) { out.push(ball(0.052, 0.046, 0.016, at(0, 0, 0.004), '#1a1716', [0, ry, 0])); continue; }
    if (h > 0.01) {
      const r = Math.min(W * 0.56, H * 0.94);
      out.push(ball(W, H, 0.009, at(0, 0, 0), '#f4f0e8', [0, ry, a]), ball(r, r, 0.006, at(0, -H * 0.04, 0.006), iris, [0, ry, 0]), ball(r * 0.55, r * 0.55, 0.005, at(0, -H * 0.04, 0.0095), '#0e0c0c', [0, ry, 0]), ball(r * 0.24, r * 0.24, 0.003, at(r * 0.36, r * 0.36, 0.0135), '#ffffff', [0, ry, 0], 8));
      out.push(ball(W * 1.08, H * 0.42, 0.012, at(0, H * (1.12 - lid * 0.55), 0.002), mix(skin, '#6a3a28', 0.18), [0, ry, a]));
    }
    out.push(ball(W * 1.14, 0.0055, 0.008, at(0, h > 0.01 ? H * (0.92 - lid * 0.8) : 0, 0.009), '#231815', [0, ry, a + (h > 0.01 ? 0 : -s * 0.12)])); // 睫毛
    if (brow !== 5) { const t = [0.0105, 0.017, 0.006, 0.012, 0.011][brow], b = [0.03, 0.02, 0.05, 0.3, -0.3][brow] * s; out.push(ball(0.046, t, 0.012, at(0, 0.052 + H * 0.35, 0), mix(hair, '#000000', 0.25), [0, ry, b])); }
  }
  return out;
}
function noseParts(f: Face, k: Skull, skin: string): Part[] {
  const z = 1 + slideOf(f, 'noseSize') * 0.35, [w, h, d] = ([[0.02, 0.04, 0.026], [0.015, 0.026, 0.019], [0.016, 0.05, 0.036], [0.031, 0.036, 0.024], [0.026, 0.026, 0.03]] as V3[])[pickOf(f, 'nose')].map((v) => v * z), y = 0.15, at = k.front(0, y), c = mix(skin, '#b8583a', 0.12);
  return [ball(w * 0.72, h, d * 0.7, [0, y + h * 0.55, at], skin, [-0.16, 0, 0]), ball(w, w * 0.8, d, [0, y - 0.004, at + 0.002], c), ...[-1, 1].map((s) => ball(w * 0.5, w * 0.45, d * 0.5, [s * w * 0.85, y - 0.008, at], c))];
}
function mouthParts(f: Face, k: Skull, skin: string): Part[] {
  const w = 0.042 * (1 + slideOf(f, 'mouthWide') * 0.4), y = 0.088 + slideOf(f, 'mouthY') * 0.018, z = k.front(0, y), lip = mix(skin, '#a03a34', 0.5), dark = '#4a1c1a';
  switch (pickOf(f, 'mouth')) {
    case 1: return [ring(w, 0.0055, Math.PI * 0.7, [0, y + w * 0.75, z - 0.001], lip, [0, 0, -Math.PI * 0.85])];
    case 2: return [ring(w, 0.0055, Math.PI * 0.6, [0, y - w * 0.85, z - 0.001], lip, [0, 0, Math.PI * 0.2])];
    case 3: return [ball(w * 0.95, 0.011, 0.012, [0, y + 0.007, z - 0.002], lip), ball(w * 0.85, 0.013, 0.014, [0, y - 0.009, z - 0.002], mix(lip, '#ffffff', 0.12)), ball(w * 0.9, 0.0025, 0.012, [0, y, z + 0.003], dark)];
    case 4: return [ball(w, 0.022, 0.008, [0, y, z - 0.001], dark), ball(w * 0.82, 0.008, 0.007, [0, y + 0.01, z + 0.003], '#f6f2ea'), ball(w * 0.5, 0.008, 0.006, [0, y - 0.012, z + 0.003], '#c4584e')];
    case 5: return [ball(w * 0.8, 0.004, 0.008, [0, y, z], dark)];
    default: return [ball(w, 0.0065, 0.009, [0, y + 0.004, z - 0.001], lip), ball(w * 0.72, 0.0075, 0.01, [0, y - 0.006, z - 0.001], mix(lip, '#ffffff', 0.1)), ball(w * 0.95, 0.002, 0.009, [0, y, z + 0.003], dark)];
  }
}
function beardParts(f: Face, k: Skull, hair: string, skin: string): Part[] {
  const b = pickOf(f, 'beard'), c = mix(hair, '#000000', 0.12), y = 0.088 + slideOf(f, 'mouthY') * 0.018, lip = (x: number, dy: number, w: number, h: number, r: number): Part => ball(w, h, 0.013, [x, y + dy, k.front(x, y + dy)], c, [0, k.turn(x, y), r]);
  const shell = (t: number, col: string): Part => ({ g: k.shell((x, yy, z) => (z < -0.05 ? -0.012 : Math.abs(x) < 0.24 && z > 0.6 && yy > -0.62 && yy < -0.42 ? -0.004 : clamp((-0.3 + clamp(Math.abs(x) - 0.45) * 0.75 - yy) / 0.14, -0.6, 1) * t)), at: [0, 0, 0], c: col, s: true });
  const stache = [-1, 1].map((s) => lip(s * 0.022, 0.024, 0.029, 0.0095, -s * 0.28));
  if (b === 1) return [shell(0.0035, mix(skin, hair, 0.42))];
  if (b === 2) return [...stache, ...[-1, 1].map((s) => lip(s * 0.05, 0.02, 0.014, 0.0065, s * 0.7))];
  if (b === 3) return [...stache, ball(0.04, 0.04, 0.034, [0, 0.026, k.front(0, 0.05) - 0.012], c)];
  if (b === 4) return [shell(0.02, c), ...stache];
  if (b === 5) return [shell(0.022, c), ...stache, ball(0.1, 0.13, 0.05, [0, -0.045, k.D * 0.72], c, [-0.12, 0, 0]), ball(0.05, 0.07, 0.035, [0, -0.15, k.D * 0.72 + 0.01], mix(c, '#ffffff', 0.02), [-0.1, 0, 0])];
  if (b === 6) return [...stache, ...[-1, 1].map((s) => ring(0.02, 0.0055, Math.PI * 1.1, [s * 0.068, y + 0.036, k.front(0.068, y + 0.03) + 0.004], c, [0, s * 0.3, s > 0 ? -Math.PI * 0.75 : Math.PI * 0.65]))];
  if (b === 7) return [ball(0.012, 0.03, 0.012, [0, 0.045, k.front(0, 0.05) - 0.004], c), ball(0.02, 0.012, 0.01, [0, y - 0.024, k.front(0, y - 0.024)], c)];
  if (b === 8) return [shell(0.02, c), ...stache, ...[-1, 1].flatMap((s) => [...[0, 1, 2, 3].map((i) => ball(0.026 - i * 0.003, 0.026, 0.024 - i * 0.002, [s * (0.045 + i * 0.004), -0.005 - i * 0.04, k.D * 0.82 - i * 0.004], i % 2 ? mix(c, '#ffffff', 0.05) : c)), ball(0.017, 0.012, 0.017, [s * 0.06, -0.145, k.D * 0.8], '#c8a24a')])];
  if (b === 9) return [-1, 1].flatMap((s) => [[0.17, 0.15, 0.02, 0.05], [0.155, 0.095, 0.024, 0.042], [0.125, 0.06, 0.028, 0.026]].map(([x, yy, w, h]) => ball(w, h, 0.02, [s * x, yy, k.front(x, yy) - 0.008], c, [0, k.turn(s * x, yy), -s * 0.35])));
  return [];
}
/** 疤痕、刺青與首飾；可以和其他特徵一起使用 */
function extraParts(f: Face, k: Skull): Part[] {
  const ey = 0.205 + slideOf(f, 'eyeY') * 0.022, ex = 0.079 + slideOf(f, 'eyeGap') * 0.016, my = 0.088 + slideOf(f, 'mouthY') * 0.018, H = MID + k.H, out: Part[] = [];
  const on = (x: number, y: number, w: number, h: number, c: string, r = 0): Part => ball(w, h, 0.0035, [x, y, k.front(x, y)], c, [0, k.turn(x, y), r], 8);
  const stitch = (x: number, y: number, len: number, r: number, n: number, c = '#a8483e', d = '#7f2f28') => [on(x, y, len, 0.0042, c, r), ...Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n * 2 - 1) * len * 0.8; return on(x + Math.cos(r) * t, y + Math.sin(r) * t, 0.0028, 0.0125, d, r); })];
  switch (pickOf(f, 'scar')) {
    case 1: out.push(...stitch(-0.11, 0.14, 0.05, -0.95, 4)); break;
    case 2: out.push(...[-0.022, 0, 0.022].map((d) => on(ex + d, ey - 0.002, 0.0038, 0.078 - Math.abs(d) * 0.6, '#b0503f', 0.2))); break;
    case 3: out.push(...stitch(0.04, 0.3, 0.05, 0.15, 5)); break;
    case 4: out.push(...stitch(-0.062, my + 0.012, 0.03, 2.5, 3)); break;
    case 5: out.push(on(-0.1, 0.145, 0.04, 0.0045, '#a8483e', 0.7), on(-0.1, 0.145, 0.04, 0.0045, '#a8483e', -0.7)); break;
    case 6: out.push(on(ex + 0.014, ey + 0.062, 0.005, 0.022, '#c98a70', 0.3), on(ex + 0.02, ey + 0.085, 0.0035, 0.014, '#b0503f', 0.3)); break;
  }
  const ink = '#1f2c3f';
  switch (pickOf(f, 'tattoo')) {
    case 1: out.push(on(-ex, ey - 0.05, 0.0075, 0.011, ink), on(-ex, ey - 0.036, 0.0035, 0.008, ink)); break;
    case 2: out.push(...[-1, 1].flatMap((s) => [on(s * 0.115, 0.165, 0.028, 0.0055, ink, s * 0.5), on(s * 0.12, 0.145, 0.03, 0.005, ink, s * 0.3), on(s * 0.112, 0.125, 0.024, 0.0045, ink, s * 0.1)])); break;
    case 3: out.push(...[0, 1, 2, 3, 4].map((i) => { const a = i * 1.2566; return on(0.108 + Math.sin(a) * 0.011, 0.14 + Math.cos(a) * 0.011, 0.0038, 0.0125, '#c23a34', -a); })); break;
    case 4: out.push(...[-0.02, 0, 0.02].map((x) => on(x, 0.045, 0.004, 0.019, ink))); break;
    case 5: out.push(...[-1, 1].map((s) => on(s * ex, ey - 0.042, 0.042, 0.0065, ink, -s * 0.05))); break;
    case 6: out.push(on(0, 0.3, 0.013, 0.02, '#7a4ae0'), on(0, 0.3, 0.005, 0.01, '#e8dcff'), ...[-1, 1].map((s) => on(s * 0.026, 0.298, 0.01, 0.0035, '#7a4ae0', s * 0.4))); break;
    case 7: out.push(...[0.28, 0.245, 0.17, 0.14, 0.11].map((y, i) => on(0.1 + (i % 2) * 0.012, y, 0.034 - (i % 2) * 0.008, 0.0055, ink, i < 2 ? -0.5 : 0.45)), on(0.128, 0.205, 0.005, 0.05, ink)); break;
  }
  const gold = '#e8c04a', nose = 0.15;
  switch (pickOf(f, 'jewel')) {
    case 1: out.push(...[-1, 1].map((s) => ball(0.0095, 0.0095, 0.0095, [s * (k.W + 0.016), 0.148, 0.004], '#e8f4ff', undefined, 8))); break;
    case 2: out.push(...[-1, 1].map((s) => ring(0.034, 0.0055, Math.PI * 2, [s * (k.W + 0.018), 0.112, 0], gold, [0, Math.PI / 2, 0]))); break;
    case 3: out.push(ring(0.014, 0.0034, Math.PI * 2, [0, nose - 0.016, k.front(0, nose) + 0.018], gold, [0.25, 0, 0])); break;
    case 4: out.push(ring(0.0105, 0.0032, Math.PI * 2, [0.028, my - 0.012, k.front(0.028, my) + 0.004], '#d8e0e8', [0, 0.9, 0])); break;
    case 5: out.push({ g: new THREE.TorusGeometry(1, 0.022, 5, 28).scale(k.W + 0.008, k.D + 0.008, 0.18), at: [0, H - 0.105, 0], c: gold, rot: [Math.PI / 2 - 0.08, 0, 0], s: true }, ball(0.014, 0.018, 0.008, [0, H - 0.105, k.front(0, H - 0.105) + 0.012], '#3f8fd0')); break;
    case 6: out.push(ring(0.125, 0.012, Math.PI * 2, [0, 0.012, 0.004], '#2a2628', [Math.PI / 2, 0, 0]), ...[-0.6, -0.2, 0.2, 0.6].map((a) => cone(0, 0.009, 0.024, [Math.sin(a) * 0.14, 0.012, Math.cos(a) * 0.14 + 0.004], '#c8ccd0', [Math.PI / 2, 0, -a], 5))); break;
    case 7: out.push(ring(0.0095, 0.003, Math.PI * 2, [-ex - 0.034, ey + 0.055, k.front(ex + 0.034, ey + 0.055) + 0.003], '#d8e0e8', [0, 0.9, 0])); break;
  }
  return out;
}
function markParts(f: Face, k: Skull): Part[] {
  const m = pickOf(f, 'mark'), y = 0.205 + slideOf(f, 'eyeY') * 0.022, x0 = 0.079 + slideOf(f, 'eyeGap') * 0.016, z = k.front(x0, y), on = (x: number, yy: number, w: number, h: number, c: string, r = 0): Part => ball(w, h, 0.004, [x, yy, k.front(x, yy)], c, [0, k.turn(x, yy), r]);
  /** 鏡腳：從鏡框外緣連到耳朵上方 */
  const arm = (s: number): Part => { const ax = x0 + 0.05, az = z + 0.02, bx = k.W + 0.012, bz = 0.01; return { g: new THREE.BoxGeometry(0.007, 0.009, Math.hypot(bx - ax, az - bz)), at: [s * (ax + bx) / 2, y + 0.01, (az + bz) / 2], c: '#22201f', rot: [0, -s * Math.atan2(bx - ax, az - bz), 0] }; };
  switch (m) {
    case 1: case 2: return [...[-1, 1].flatMap((s): Part[] => [ring(0.05, 0.0055, Math.PI * 2, [s * x0, y, z + 0.022], '#22201f'), ...(m === 2 ? [ball(0.05, 0.05, 0.005, [s * x0, y, z + 0.022], '#15161c')] : []), arm(s)]), { g: new THREE.BoxGeometry(Math.max(0.012, (x0 - 0.05) * 2), 0.008, 0.008), at: [0, y + 0.006, z + 0.024], c: '#22201f' }];
    case 3: return [on(0.105, y - 0.03, 0.006, 0.072, '#a8483e', 0.25), ...[-0.03, 0, 0.03].map((d) => on(0.105 - d * 0.25, y - 0.03 + d, 0.016, 0.0035, '#8f3a32', 0.25))];
    case 4: return [-1, 1].flatMap((s) => [[0.06, 0.15], [0.085, 0.158], [0.105, 0.145], [0.078, 0.137], [0.045, 0.143]].map(([x, yy]) => on(s * x, yy, 0.0055, 0.005, '#a8623e')));
    case 5: return [-1, 1].map((s) => on(s * 0.1, 0.14, 0.03, 0.017, '#e58a80'));
    case 6: return [{ g: new THREE.TorusGeometry(1, 0.03, 5, 26).scale(k.W + 0.012, k.D + 0.012, 0.2), at: [0, y + 0.045, 0], c: '#1a1716', rot: [Math.PI / 2, 0.2, 0], s: true }];
    case 7: return [-1, 1].flatMap((s) => [on(s * 0.1, 0.153, 0.036, 0.0065, '#c4302a', -s * 0.12), on(s * 0.1, 0.132, 0.032, 0.0065, '#e8e4da', -s * 0.12)]);
    case 8: return [-1, 1].map((s) => ring(0.02, 0.005, Math.PI * 2, [s * (k.W + 0.018), 0.125, 0], '#e8c04a', [0, Math.PI / 2, 0]));
    case 9: return [{ g: new THREE.BoxGeometry(0.066, 0.02, 0.006), at: [0.1, 0.145, k.front(0.1, 0.145) + 0.003], c: '#e8c39a', rot: [0, k.turn(0.1, 0.145), 0.45] }, { g: new THREE.BoxGeometry(0.02, 0.018, 0.003), at: [0.1, 0.145, k.front(0.1, 0.145) + 0.007], c: '#f6e2c6', rot: [0, k.turn(0.1, 0.145), 0.45] }];
    default: return [];
  }
}
/** 喪屍的頭：凹陷的眼窩、發亮的眼睛、裂開的嘴與傷口；v 決定傷在哪裡 */
export function foeParts(f: Face, hair: string, skin: string, v: number, eye: string, hat = false): Part[] {
  fine = false; rough = true;
  const k = skull(f), rot = mix(skin, '#1a0d10', 0.62), raw = '#7a1f1c', gore = '#4a1012', bone = '#d8cfb4', ey = 0.205, ex = 0.079, my = 0.084;
  const on = (x: number, y: number, w: number, h: number, d: number, c: string, r = 0): Part => ball(w, h, d, [x, y, k.front(x, y)], c, [0, k.turn(x, y), r], 6);
  const out: Part[] = [{ g: k.shell(null), at: [0, 0, 0], c: skin, s: true }, { ...cone(0.075, 0.095, 0.12, [0, -0.01, -0.01], mix(skin, '#2a1614', 0.35), undefined, 8), s: true, k: 1 }];
  for (const s of [-1, 1]) {
    if (v !== 1 || s > 0) out.push(ball(0.018, 0.04, 0.028, [s * k.W * 0.985, 0.185, -0.005], mix(skin, '#2a1614', 0.15), [0, s * -0.25, 0], 6));
    const low = v === 3 && s < 0 ? -0.014 : 0;
    out.push(on(s * ex, ey + low, 0.05, 0.043, 0.009, rot), ball(0.026, 0.024, 0.014, [s * ex, ey + low, k.front(ex, ey) + 0.004], v === 2 && s > 0 ? '#e8e6da' : eye, undefined, 7));
    if (v !== 2 || s < 0) out.push(ball(0.0085, 0.011, 0.006, [s * ex, ey + low, k.front(ex, ey) + 0.017], '#1a0d08', undefined, 5));
    out.push(on(s * ex, ey + 0.052 + low, 0.052, 0.013, 0.016, mix(skin, '#2a1614', 0.3), s * 0.28));
  }
  const nz = k.front(0, 0.15);
  if (v === 2) out.push(...[-1, 1].map((s) => ball(0.009, 0.02, 0.006, [s * 0.01, 0.15, nz + 0.002], gore, [0, 0, s * 0.25], 6)));
  else out.push(ball(0.02, 0.034, 0.024, [0, 0.158, nz], mix(skin, '#3a1a18', 0.16), undefined, 7));
  // 嘴：張開的幅度不同，露出牙齒
  const w = [0.052, 0.04, 0.058, 0.046][v], h = [0.024, 0.015, 0.03, 0.02][v], mz = k.front(0, my);
  out.push(ball(w, h, 0.008, [0, my, mz], gore, [0, 0, [0, 0.12, -0.06, 0][v]], 8));
  for (let i = -2; i <= 2; i++) if ((i + v) % 4 !== 1) out.push({ g: new THREE.BoxGeometry(0.013, 0.012, 0.006), at: [i * w * 0.36, my + h * 0.62 - Math.abs(i) * 0.002, mz + 0.005 - Math.abs(i) * 0.002], c: '#d8cda0' }, ...(i % 2 ? [{ g: new THREE.BoxGeometry(0.012, 0.01, 0.006), at: [i * w * 0.36, my - h * 0.6, mz + 0.004] as V3, c: '#c4b888' }] : []));
  // 傷口
  if (v === 0) out.push(on(-0.115, 0.13, 0.038, 0.03, 0.006, raw, 0.4), on(-0.112, 0.128, 0.022, 0.015, 0.009, gore, 0.4), on(0.03, 0.045, 0.016, 0.03, 0.005, raw));
  if (v === 1) out.push(on(0.055, 0.305, 0.05, 0.026, 0.006, raw, 0.35), on(0.058, 0.306, 0.032, 0.014, 0.01, bone, 0.35), ball(0.012, 0.026, 0.02, [-k.W * 0.98, 0.185, -0.005], raw, undefined, 6));
  if (v === 2) out.push(on(0.105, 0.12, 0.04, 0.036, 0.005, raw, -0.3), ...[-0.012, 0.006, 0.024].map((d) => on(0.09 + d, 0.1, 0.006, 0.012, 0.012, bone)), on(-0.05, 0.05, 0.02, 0.016, 0.005, raw));
  if (v === 3) out.push(...[-0.02, 0.004, 0.028].map((d) => on(0.09 + d, 0.17, 0.005, 0.07, 0.005, raw, 0.35)), on(-0.03, 0.31, 0.03, 0.02, 0.005, raw, -0.2));
  const style = pickOf(f, 'hair');
  if (style !== 11) out.push(...hairParts(style, k, hair, hat));
  return out;
}
/** 娃娃臉：水亮大眼、小鼻子、淺淺的笑與腮紅，加上蓬鬆的瀏海 */
function dollParts(f: Face, k: Skull, skin: string, hair: string): Part[] {
  const out: Part[] = [], iris = IRIS[pickOf(f, 'iris')][1], lit = mix(hair, '#ffffff', 0.14), y = 0.172;
  for (const s of [-1, 1]) {
    const x = s * 0.083, ry = k.turn(x, y) * 0.8, d = k.front(x, y), at = (dx: number, dy: number, dz: number): V3 => [x + dx * Math.cos(ry) + dz * Math.sin(ry), y + dy, d - dx * Math.sin(ry) + dz * Math.cos(ry)];
    out.push(ball(0.05, 0.056, 0.012, at(0, 0, 0), '#fffdf8', [0, ry, 0], 14), ball(0.038, 0.049, 0.009, at(0, -0.002, 0.007), mix(iris, '#10202a', 0.35), [0, ry, 0], 14), ball(0.032, 0.034, 0.008, at(0, -0.014, 0.0105), mix(iris, '#ffffff', 0.28), [0, ry, 0], 12), ball(0.017, 0.024, 0.006, at(0, -0.002, 0.0155), '#141018', [0, ry, 0]));
    out.push(ball(0.0125, 0.0145, 0.004, at(0.013, 0.02, 0.0195), '#ffffff', [0, ry, 0], 8), ball(0.007, 0.007, 0.004, at(-0.013, -0.022, 0.0185), '#ffffff', [0, ry, 0], 8));
    out.push(ball(0.05, 0.007, 0.012, at(0, 0.056, 0.004), '#3a2224', [0, ry, s * -0.08]), ball(0.017, 0.0065, 0.008, at(s * 0.052, 0.042, 0.002), '#2c1a1c', [0, ry, s * 0.6]));
    out.push(ball(0.026, 0.0042, 0.008, at(s * 0.006, 0.098, 0), mix(hair, '#000000', 0.12), [0, ry, s * -0.26]), ball(0.031, 0.015, 0.005, at(s * 0.026, -0.066, 0), mix(skin, '#ff6a7a', 0.42), [0, ry, 0]));
  }
  out.push(ball(0.009, 0.007, 0.009, [0, 0.125, k.front(0, 0.125)], mix(skin, '#c8583a', 0.16)), ring(0.021, 0.0045, Math.PI * 0.8, [0, 0.098, k.front(0, 0.085)], '#b8424a', [0, 0, -Math.PI * 0.9]));
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.3; out.push(ball(0.036, 0.062 - Math.abs(i - 3) * 0.002, 0.024, [Math.sin(a) * (k.W + 0.004), 0.315 - Math.abs(i - 3) * 0.004 + (i % 2) * 0.012, Math.cos(a) * (k.D - 0.018)], i % 2 ? lit : hair, [0.28, a, (i - 3) * -0.05])); }
  for (const s of [-1, 1]) out.push(ball(0.024, 0.11, 0.028, [s * (k.W - 0.002), 0.17, 0.09], hair, [0.08, 0, s * -0.06]));
  return out;
}
/** 沒有五官的頭：骷髏、鏡像與人偶 */
export function blankHead(skin: string, hat = false): Part[] { fine = false; rough = true; const k = skull(hat ? { shape: 1 } : {}); return [{ g: k.shell(null), at: [0, 0, 0], c: skin, s: true }, cone(0.07, 0.09, 0.12, [0, -0.01, -0.01], skin, undefined, 8)]; }
export const skinOf = (f: Face) => SKINS[pickOf(f, 'skin')][1];
/** hat 為真時收起會穿出帽子的頭髮 */
export function headParts(f: Face, hair: string, hat = false, skin = skinOf(f), detail = true, doll = false): Part[] {
  fine = detail; rough = false;
  const k = skull(f), ear = mix(skin, '#b8583a', 0.12);
  return [{ g: k.shell(null), at: [0, 0, 0], c: skin, s: true, k: 1 }, { ...cone(0.085, 0.1, 0.12, [0, -0.01, -0.01], mix(skin, '#5a2c1c', 0.16), undefined, 12), k: 1, s: true },
    ...[-1, 1].flatMap((s) => [ball(0.02, 0.042, 0.03, [s * (k.W * 0.985), 0.185, -0.005], skin, [0, s * -0.25, 0]), ball(0.008, 0.024, 0.016, [s * (k.W * 0.985 + 0.016), 0.187, 0.002], ear)]),
    ...(doll ? dollParts(f, k, skin, hair) : [...eyeParts(f, k, skin, hair), ...noseParts(f, k, skin), ...mouthParts(f, k, skin)]), ...beardParts(f, k, hair, skin), ...markParts(f, k), ...extraParts(f, k), ...hairParts(pickOf(f, 'hair'), k, hair, hat)];
}
