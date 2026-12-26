import * as THREE from 'three';
import { JOBS4, POWERS } from '../../shared/job.ts';
import type { PowerId } from '../../shared/job.ts';
import { item } from '../../shared/items.ts';
import { MARKS, mentorCape } from '../../shared/mentor.ts';
import type { Taught } from '../../shared/mentor.ts';
import { CAPES } from '../../shared/merit.ts';
import { outfitOf } from '../../shared/look.ts';
import { type RealmId, REALMS } from '../../shared/realm.ts';
import type { SaveData } from '../../shared/save.ts';
import { SEE } from './art.ts';
import { sfx } from './audio.ts';
import { Actor, box, cyl, geo, heldGeo, ico, mesh, type Part, riteGeo } from './models.ts';

/** 神秘職業的傳承場景：獨立的舞台與鏡頭，那個世界的人親自來問玩家要不要接下傳承 */
type Shot = 'wide' | 'elder' | 'guest' | 'gift' | 'me' | 'both';
type Line = [who: string, text: string, shot: Shot];
interface Script { who: string; title: string; spare: Line[]; relic: Line[]; tale: Line[]; ask: string; yes: string; no: string; again: string }
export const TALES: Record<RealmId, Script> = {
  xian: {
    who: '劍尊・清虛', title: '劍道傳承',
    spare: [['迷途的小師弟', '師尊……這個人看見我的劍，卻沒有拔出自己的劍。', 'guest'], ['劍尊・清虛', '他守了三百年的山門，你是第一個讓他平安回家的人。', 'elder']],
    relic: [['', '三把斷劍離開你的手，繞著山門緩緩飛起，發出清亮的劍鳴。', 'gift'], ['劍尊・清虛', '大師兄、二師兄、三師兄……原來你們一直在等我醒過來。', 'elder']],
    tale: [['劍尊・清虛', '我為求飛昇，把心裡最後一點人情斬了，才落得入魔的下場。是你讓我想起自己是誰。', 'elder'], ['劍尊・清虛', '山門只剩我一人，這一脈劍法卻不該跟著我散去。', 'both']],
    ask: '你願意接下這一脈的劍，成為劍仙嗎？', yes: '很好。從今以後，劍在心中，人未動，劍先至。', no: '不急。劍意已經記住你了，想通的那天，它自然會來。', again: '你已經走在這條路上了。這些心得，拿去繼續修行吧。',
  },
  war: {
    who: '大將軍・破陣', title: '武神傳承',
    spare: [['放下軍旗的老兵', '將軍，這位壯士沒有殺我。末將……想回家種田了。', 'guest'], ['大將軍・破陣', '准。你的那面旗，本將替你收著。', 'elder']],
    relic: [['', '三片虎符自己合攏，缺口嚴絲合縫。遠處敲了千年的戰鼓，停了。', 'gift'], ['大將軍・破陣', '虎符歸一……那道收兵的軍令，總算送到了。', 'elder']],
    tale: [['大將軍・破陣', '我們打了一場沒有人記得的仗，連輸贏都忘了，只記得不能退。', 'elder'], ['大將軍・破陣', '弟兄們可以歇了，但這身本事不該埋進黃沙。', 'both']],
    ask: '你敢不敢接下這面軍旗，成為武神？', yes: '好膽識！從今天起，你一人，就是一支軍隊。', no: '沙場上最怕逞強。旗子先插在這裡，等你準備好。', again: '旗子早就在你手上了。這些戰利品，拿去犒賞自己。',
  },
  dead: {
    who: '巫妖王・無名', title: '死靈傳承',
    spare: [['找不到墓的亡魂', '他沒有趕我走……我可以跟著他，走到有光的地方嗎？', 'guest'], ['巫妖王・無名', '這孩子的名字，我找了整本冊子都沒有。原來是我漏寫了。', 'elder']],
    relic: [['', '三盞引魂燈依序亮起。墓原上的亡者一個接一個，抬頭看向同一個方向。', 'gift'], ['巫妖王・無名', '燈還亮著……那麼，他們終於可以走了。', 'elder']],
    tale: [['巫妖王・無名', '我把每個死者都留在身邊，以為這樣就不算失去。這是我最長的一個謊。', 'elder'], ['巫妖王・無名', '死亡不該是牢籠。能與亡者並肩的人，應該是送他們一程的人。', 'both']],
    ask: '你願意替我拿起這本冊子，成為死靈法師嗎？', yes: '記住，他們不是你的僕人，是願意再陪你走一段的人。', no: '死亡很有耐心，我也是。這一頁會替你留著。', again: '冊子早就認得你的字跡了。這幾頁空白，留給你。',
  },
  ember: {
    who: '炎龍與霜龍', title: '龍騎傳承',
    spare: [['還沒長角的龍裔', '嗷……（牠縮在你腳邊，一半的鱗片溫熱，一半結著薄霜。）', 'guest'], ['炎龍', '牠從不讓任何人靠近。就連我們也不行。', 'elder']],
    relic: [['', '三枚龍鱗浮上半空，一面燃著火，一面凝著霜，慢慢拼成一個圓。', 'gift'], ['炎龍', '這是我們還是同伴的時候，換給彼此的鱗片。', 'elder']],
    tale: [['霜龍', '我們爭了一輩子誰是對的，忘了當初為什麼要爭。', 'elder'], ['炎龍', '火與冰本來可以站在同一邊。現在，需要一個人站在中間。', 'both']],
    ask: '你願意同時承受龍火與寒冰，成為龍騎士嗎？', yes: '那麼，從今天起，你的敵人要同時面對我們兩個。', no: '龍的一輩子很長，等一個答案不算什麼。', again: '你身上已經有我們的氣息了。這些，算是老朋友的見面禮。',
  },
};
interface Set3 { sky: string; far: string; floor: string; rim: string; sun: string; fill: string; motes: string; props: (o: THREE.Group) => void }
const put = (o: THREE.Group, key: string, parts: () => Part[], x = 0, y = 0, z = 0, r = 0) => { const m = mesh(geo(`heir:${key}`, parts)); m.position.set(x, y, z); m.rotation.y = r; o.add(m); return m; };
const SETS: Record<RealmId, Set3> = {
  xian: { sky: '#bcd9dc', far: '#d8ecec', floor: '#7f9a90', rim: '#5fb8a4', sun: '#fff2d6', fill: '#cfeaf0', motes: '#e8fff6', props: (o) => {
    put(o, 'xgate', () => [...[-2.7, 2.7].flatMap((x) => [cyl(0.24, 0.28, 4.4, [x, 2.2, 0], '#a83c30', 10), box(0.7, 0.24, 0.7, [x, 0.12, 0], '#d8d2c4')]), box(6.8, 0.34, 0.5, [0, 3.9, 0], '#a83c30'), box(7.6, 0.18, 1.3, [0, 4.42, 0.24], '#2f5a58', [0.3, 0, 0]), box(7.6, 0.18, 1.3, [0, 4.42, -0.24], '#28504e', [-0.3, 0, 0]), box(1.7, 0.66, 0.1, [0, 3.82, 0.3], '#241c18'), box(1.5, 0.1, 0.02, [0, 3.82, 0.36], '#e0b84a')], 0, 0, -4.6);
    for (const [x, y, z, k] of [[-10, 0, -15, 1.5], [9.5, 1.6, -17, 1.9], [-3, 3, -26, 2.6], [17, -1, -24, 2.2], [-19, 1, -23, 2]]) put(o, 'xpeak', () => [cyl(1.5, 0.5, 3, [0, 0, 0], '#6d8a80', 7), ico(1.7, [0, 1.6, 0], '#5f8a70', 0.45), cyl(0.7, 1.4, 2.3, [0.2, 2.6, 0], '#8aa69a', 7), ico(0.7, [-0.7, 2.3, 0.6], '#4f7a5c')], x, y, z, x).scale.setScalar(k);
    for (const [x, z, r] of [[-3.9, -1.2, 0.3], [3.8, -0.6, -0.4], [-4.6, 1.8, 0.2], [4.8, 1.6, -0.2], [2.4, -3.4, 0.15], [-2.2, -3.2, -0.25]]) { const m = put(o, 'xsword', () => [box(0.1, 1.2, 0.03, [0, 0.55, 0], '#cfe0dc'), box(0.34, 0.07, 0.09, [0, 1.16, 0], '#c8a04a'), box(0.06, 0.3, 0.06, [0, 1.34, 0], '#3a4a48')], x, 0, z); m.rotation.z = r; }
    for (const [x, z] of [[-6, -3.4], [6.2, -4]]) put(o, 'xpine', () => [cyl(0.12, 0.2, 2.2, [0, 1.1, 0], '#5a4434', 6, [0, 0, 0.18]), ico(1.1, [-0.7, 2.4, 0], '#3f6a52', 0.32), ico(0.9, [0.5, 1.8, 0.2], '#4a785c', 0.32), ico(0.6, [-0.2, 3, 0], '#4a785c', 0.4)], x, 0, z, x);
  } },
  war: { sky: '#c98a52', far: '#e0a868', floor: '#8f6a42', rim: '#c08a30', sun: '#ffd49a', fill: '#d8b08a', motes: '#ffd9a0', props: (o) => {
    put(o, 'wwall', () => [box(15, 3, 0.9, [0, 1.5, 0], '#7a5a3a'), ...[-6.4, -4.2, -2, 2, 4.2, 6.4].map((x) => box(1.1, 0.7, 0.9, [x, 3.3, 0], '#6b4e32')), box(3.2, 2.5, 0.2, [0, 1.25, 0.42], '#3a2a1e'), ...[-1, 1].map((k) => box(0.12, 2.4, 0.1, [k * 0.4, 1.2, 0.55], '#c08a30'))], 0, 0, -7);
    for (const [i, [x, z]] of [[-3.6, -3], [3.6, -3], [-5.4, -0.6], [5.4, -0.6]].entries()) put(o, `wflag${i % 2}`, () => [cyl(0.06, 0.07, 4, [0, 2, 0], '#4a3424', 6), box(1.1, 1.8, 0.05, [0.6, 2.9, 0], i % 2 ? '#a82c1c' : '#8a2418'), box(0.5, 0.5, 0.06, [0.6, 3, 0.01], '#e0b84a', [0, 0, 0.785]), cyl(0, 0.1, 0.4, [0, 4.15, 0], '#e0b84a', 5)], x, 0, z, 0.12 * (i % 2 ? -1 : 1));
    for (const x of [-4.4, 4.4]) put(o, 'wdrum', () => [cyl(0.72, 0.72, 0.7, [0, 1, 0], '#a83224', 14, [Math.PI / 2, 0, 0]), cyl(0.64, 0.64, 0.74, [0, 1, 0], '#ecdcb8', 14, [Math.PI / 2, 0, 0]), ...[-0.5, 0.5].map((k) => box(0.12, 1, 0.12, [k, 0.42, 0], '#4a3424', [0, 0, k * 0.5]))], x, 0, 1.4, x > 0 ? -0.8 : 0.8);
    for (let i = 0; i < 9; i++) { const m = put(o, 'wspear', () => [cyl(0.035, 0.035, 2, [0, 0.9, 0], '#5a4028', 5), cyl(0, 0.08, 0.36, [0, 2.05, 0], '#b8bec2', 4)], Math.sin(i * 2.4) * 6.4, 0, -4.6 + Math.cos(i * 1.7) * 1.4); m.rotation.z = Math.sin(i * 5) * 0.4; }
  } },
  dead: { sky: '#17142a', far: '#2c2650', floor: '#33343f', rim: '#6affb0', sun: '#b8b0ff', fill: '#5a4f90', motes: '#8fffc8', props: (o) => {
    put(o, 'dthrone', () => [box(3.6, 0.3, 2.6, [0, 0.15, 0], '#2a2836'), box(2.8, 0.3, 2, [0, 0.45, -0.1], '#32303f'), box(1.5, 3.2, 0.3, [0, 2, -0.7], '#3f3a56'), box(1.3, 0.2, 1, [0, 1.1, -0.2], '#4a3f72'), ...[-0.72, 0.72].flatMap((x) => [box(0.2, 0.7, 1, [x, 1.4, -0.2], '#3f3a56'), cyl(0, 0.2, 1.2, [x, 4.1, -0.7], '#5a5278', 5), ico(0.2, [x, 1.85, 0.3], '#d8d8c0')]), cyl(0, 0.24, 1.7, [0, 4.4, -0.7], '#5a5278', 5)], 0, 0, -4.8);
    for (let i = 0; i < 16; i++) { const a = i * 0.72 + 0.4, r = 5 + (i % 4) * 1.7, m = put(o, `dgrave${i % 3}`, () => i % 3 === 0 ? [box(0.7, 1, 0.18, [0, 0.5, 0], '#5a5a6a'), cyl(0.35, 0.35, 0.18, [0, 1, 0], '#5a5a6a', 12, [Math.PI / 2, 0, 0])] : i % 3 === 1 ? [box(0.14, 1.3, 0.14, [0, 0.65, 0], '#4a4a58'), box(0.7, 0.14, 0.14, [0, 0.95, 0], '#4a4a58')] : [box(0.8, 0.6, 0.2, [0, 0.3, 0], '#4e4e5e', [0, 0, 0.12]), ico(0.16, [0.6, 0.12, 0.3], '#d0ccb8')], Math.sin(a) * r, 0, -Math.abs(Math.cos(a)) * r - 0.6, Math.sin(i * 3) * 0.4); m.rotation.z = Math.sin(i * 7) * 0.12; }
    for (const x of [-3.2, 3.2]) put(o, 'dlamp', () => [cyl(0.05, 0.07, 2.4, [0, 1.2, 0], '#3a3648', 6), box(0.36, 0.46, 0.36, [0, 2.5, 0], '#8fffc8'), cyl(0, 0.34, 0.24, [0, 2.86, 0], '#3a3648', 5)], x, 0, -1.8);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.MeshBasicMaterial({ color: '#d8d0ff', fog: false })); moon.position.set(-7, 9, -26); o.add(moon);
  } },
  ember: { sky: '#3a2430', far: '#7a4a44', floor: '#54342e', rim: '#ff9a48', sun: '#ffd0a8', fill: '#a8b8d8', motes: '#ffb870', props: (o) => {
    const ice = new THREE.Mesh(new THREE.CircleGeometry(8.95, 48, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshLambertMaterial({ color: '#a4c4d4' })); ice.position.y = 0.012; o.add(ice);
    for (let i = 0; i < 9; i++) { const z = -4.4 + Math.sin(i * 2.1) * 2.2 - (i % 2), x = 3.4 + (i % 5) * 1.25, k = 0.7 + (i % 3) * 0.45; put(o, 'eice', () => [cyl(0, 0.55, 3, [0, 1.5, 0], '#bfe6ff', 5), cyl(0, 0.36, 1.9, [0.55, 0.9, 0.2], '#8fc8ec', 5, [0, 0, -0.25]), cyl(0, 0.3, 1.5, [-0.5, 0.7, 0.1], '#e8f8ff', 5, [0, 0, 0.3])], x, 0, z, i).scale.setScalar(k); put(o, 'erock', () => [cyl(0.1, 0.8, 2.6, [0, 1.2, 0], '#3a2420', 6), cyl(0.12, 0.2, 0.3, [0, 2.5, 0], '#ff7a2a', 6), box(0.1, 1.5, 0.06, [0.3, 1.1, 0.5], '#ff9a3a', [-0.2, 0, 0.2]), ico(0.5, [0.7, 0.2, 0.3], '#4a2c26')], -x, 0, z, i * 2).scale.setScalar(k); }
    for (const [x, c] of [[-9, 'f'], [9, 'i']] as const) put(o, `epeak${c}`, () => c === 'f' ? [cyl(1.2, 5, 7, [0, 3, 0], '#4a2a26', 8), cyl(1.1, 1.3, 0.4, [0, 6.5, 0], '#ffb04a', 8)] : [cyl(0, 4.4, 8, [0, 3.4, 0], '#7fa4bc', 7), cyl(0, 1.7, 3.1, [0, 6, 0], '#f0faff', 7)], x, 0, -19);
  } },
};
const SHOTS: Record<Shot, [THREE.Vector3Tuple, THREE.Vector3Tuple]> = { wide: [[0, 3, 11.5], [0, 1.8, -2]], elder: [[1.15, 1.75, 1.9], [0.12, 1.5, -1.6]], guest: [[-2.9, 1.5, 1.5], [-1.75, 1.05, -1.2]], gift: [[1.7, 1.7, 5.4], [0, 1.9, 0.1]], me: [[-1.1, 1.75, -0.4], [0.05, 1.25, 2.4]], both: [[3.5, 2, 4.6], [-0.1, 1.2, 0.2]] };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let gl: THREE.WebGLRenderer | null = null;

export interface HeirPick { s: SaveData; w: RealmId; how: 'spare' | 'relic'; /** 目前已是這個職業，只致意、不詢問 */ same: boolean; /** 先前就解鎖過：這次由前輩指點 */ again?: Taught; /** 選技能的按鈕與說明；沒有可選的為空字串 */ lesson: () => { html: string; note: string }; learn: (id: PowerId) => { err?: string; up?: number; title: string; text: string }; /** 接受時執行，回傳錯誤 */ take: () => string | null; end: () => void }
/** 播放傳承場景；無法建立畫面時回傳 false，由呼叫端改用文字視窗 */
export function playHeir(o: HeirPick): boolean {
  const soft = o.w === 'xian' ? 0.4 : 1; // 亮底的場景把光柱調淡
  const t = TALES[o.w], d = REALMS[o.w], set = SETS[o.w], job = JOBS4[d.job], calm = still();
  try { gl ??= new THREE.WebGLRenderer({ antialias: true }); } catch { return false; }
  const r = gl, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.1, 80), stage = new THREE.Group(), own: { dispose(): void }[] = [];
  scene.background = new THREE.Color(set.sky); scene.fog = new THREE.Fog(set.far, 13, 40); scene.add(stage);
  const sun = new THREE.DirectionalLight(set.sun, 2.3); sun.position.set(3, 6, 5); const back = new THREE.DirectionalLight(d.color, 1.5); back.position.set(-3, 4, -6); const glow = new THREE.PointLight(d.color, 0, 9); glow.position.set(0, 2, 0.4);
  scene.add(new THREE.HemisphereLight(set.fill, set.floor, 1.5), sun, back, glow);
  const glass = (g: THREE.BufferGeometry, color: string, opacity: number) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); own.push(g, m.material); return m; };
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(9, 8, 1.4, 48), new THREE.MeshLambertMaterial({ color: set.floor })); floor.position.y = -0.7; own.push(floor.geometry, floor.material); stage.add(floor);
  const rings = [1.5, 2.15, 3.4].map((q) => { const m = glass(new THREE.RingGeometry(q, q + 0.05, 64).rotateX(-Math.PI / 2), set.rim, 0.6); m.position.set(0, 0.03, 0.2); stage.add(m); return m; });
  set.props(stage);
  // 人物：前輩在後、玩家在前，留下的那個人站在旁邊
  const elders = d.bosses.map((k, i) => { const a = new Actor(k); a.root.scale.setScalar(o.w === 'ember' ? 1 : 1.22); a.root.position.set(o.w === 'ember' ? (i ? 1.75 : -1.75) : 0, 0, o.w === 'ember' ? -2.7 : -1.7); a.root.rotation.y = o.w === 'ember' ? (i ? -0.45 : 0.45) : 0; stage.add(a.root); return a; });
  const me = new Actor('player'); me.dress(outfitOf(o.s)); me.root.position.set(0, 0, 2.4); me.root.rotation.y = Math.PI; stage.add(me.root);
  const guest = o.how === 'spare' ? new Actor(d.mercy) : null; if (guest) { guest.root.scale.setScalar(o.w === 'ember' ? 0.72 : 0.92); guest.root.position.set(-1.8, 0, -1.1); guest.root.rotation.y = 0.5; stage.add(guest.root); }
  const cast = [...elders, me, ...(guest ? [guest] : [])];
  // 傳承之證：懸在光柱裡的兵器虛影，接受後化成光流進玩家
  const gift = new THREE.Group(), gear = heldGeo(d.gear), arm = gear ? mesh(gear) : null; if (arm) { arm.rotation.x = -Math.PI / 2; arm.position.y = -0.55; gift.add(arm); } gift.position.set(0, 2, 0.2); gift.scale.setScalar(0.01); stage.add(gift);
  const beam = glass(new THREE.CylinderGeometry(0.62, 0.9, 9, 28, 1, true), d.color, 0); beam.position.set(0, 4.5, 0.2); stage.add(beam);
  const halo = glass(new THREE.SphereGeometry(0.85, 24, 16), d.color, 0); halo.position.copy(gift.position); stage.add(halo);
  const relics = o.how === 'relic' ? [0, 1, 2].map(() => { const m = mesh(o.w === 'xian' ? geo('heir:shard', () => [box(0.12, 0.8, 0.04, [0, 0, 0], '#8ff0e0'), cyl(0, 0.07, 0.2, [0, -0.48, 0], '#8ff0e0', 4, [Math.PI, 0, 0]), box(0.34, 0.07, 0.1, [0, 0.42, 0], '#e0b84a'), box(0.07, 0.26, 0.07, [0, 0.58, 0], '#3a4a48')]) : riteGeo('relic', d.color)); if (o.w !== 'xian') m.scale.setScalar(0.62); stage.add(m); return m; }) : [];
  const N = 130, pos = new Float32Array(N * 3), rnd = Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random()]), dust = new THREE.BufferGeometry(); dust.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({ color: set.motes, size: 0.055, transparent: true, opacity: 0.85, depthWrite: false }); own.push(dust, dustMat); const motes = new THREE.Points(dust, dustMat); motes.frustumCulled = false; stage.add(motes);
  const aura = glass(new THREE.CylinderGeometry(0.55, 0.75, 2.1, 24, 1, true), d.color, 0); aura.position.set(0, 1.05, 2.4); stage.add(aura);

  const el = document.createElement('div'); el.id = 'heir'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', t.title); el.style.setProperty('--h', d.color);
  el.innerHTML = '<i class="lb"></i><i class="lb low"></i><button class="skip" type="button">略過</button><div class="flash"></div><div class="say" aria-live="polite"><strong></strong><p></p><div class="act"></div></div>';
  el.prepend(r.domElement); document.body.append(el); const say = el.querySelector<HTMLElement>('.say')!, name = say.querySelector('strong')!, text = say.querySelector('p')!, act = say.querySelector<HTMLElement>('.act')!, flash = el.querySelector<HTMLElement>('.flash')!, skip = el.querySelector<HTMLButtonElement>('.skip')!;
  const size = () => { const w = el.clientWidth, h = el.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 58 : 38; cam.updateProjectionMatrix(); };
  size(); addEventListener('resize', size);

  const lines: Line[] = [...(o.how === 'spare' ? t.spare : t.relic), ...t.tale];
  let step = -1, shown = 0, full = '', state: 'talk' | 'ask' | 'done' = 'talk', shot: Shot = 'wide', time = 0, cut = 0, giftUp = 0, burst = -1, over = false, last = performance.now(), id = 0;
  const eye = new THREE.Vector3(...SHOTS.wide[0]), look = new THREE.Vector3(...SHOTS.wide[1]), a = new THREE.Vector3(), b = new THREE.Vector3();
  const go = (s: Shot) => { if (s === shot) return; shot = s; cut = 0; if (calm) { eye.set(...SHOTS[s][0]); look.set(...SHOTS[s][1]); } };
  const speak = (who: string, words: string, s: Shot) => { name.textContent = who; name.hidden = !who; el.classList.toggle('tell', !who); full = words; shown = calm ? words.length : 0; text.textContent = words.slice(0, shown); act.innerHTML = '<small>點一下繼續 ▼</small>'; go(s); };
  const buttons = (list: [string, string, () => void][]) => { act.innerHTML = ''; for (const [label, cls, run] of list) { const x = document.createElement('button'); x.type = 'button'; x.textContent = label; x.className = cls; x.onclick = (e) => { e.stopPropagation(); run(); }; act.append(x); } };
  const finish = () => { if (over) return; over = true; cancelAnimationFrame(id); clearInterval(tick); removeEventListener('resize', size); removeEventListener('keydown', key, true); el.remove(); own.forEach((x) => x.dispose()); r.renderLists.dispose(); o.end(); };
  const got = o.again, reward = got ? `獲得${got.items.map(([k, n]) => `${item(k).name} ×${n}`).join('、')}。${got.n ? '' : '今天已經指點過了，明天再來。'}${got.mark === MARKS[2] ? `\n第 ${got.count} 次指點：得到「${CAPES[mentorCape(o.w)][0]}」（到職業頁穿上），稱號到圖鑑的成就頁領取。` : got.mark ? `\n第 ${got.count} 次指點，前輩多送了一份禮物。` : ''}` : '';
  /** 前輩親自指點：選一個技能增加熟練度；離開也不會遺失 */
  const guide = () => {
    if (!got?.pick) return finish(); const l = o.lesson(); if (!l.html) return finish();
    state = 'done'; burst = -1; el.classList.remove('title'); el.classList.add('ask', 'learn'); speak(t.who, '過來，我親自教你一招。', 'both'); full += `\n${l.note}`; shown = full.length; text.textContent = full;
    act.innerHTML = `<div class="lessons">${l.html}</div>`; const later = document.createElement('button'); later.type = 'button'; later.textContent = '之後再選'; later.title = '之後從職業頁（G）選'; later.onclick = (e) => { e.stopPropagation(); finish(); }; act.append(later);
    act.querySelectorAll<HTMLElement>('[data-learn]').forEach((b) => { b.onclick = (e) => {
      e.stopPropagation(); const r = o.learn(b.dataset.learn as PowerId); if (r.err) { sfx.error(); text.textContent = r.err; return; }
      el.classList.remove('ask', 'learn'); el.classList.add('title'); act.innerHTML = ''; burst = r.up ? 0 : -1; if (r.up) { sfx.rare(); go('gift'); } else sfx.quest();
      name.hidden = false; name.textContent = r.title; full = r.text; shown = full.length; text.textContent = full;
      window.setTimeout(() => { if (over) return; if (r.up) { sfx.fanfare(); go('me'); } buttons([['多謝前輩', 'main', finish]]); act.querySelector('button')!.focus(); }, r.up ? 1500 : 300);
    }; }); act.querySelector('button')!.focus();
  };
  const ending = (yes: boolean) => {
    state = 'done'; skip.hidden = true; el.classList.remove('ask'); act.innerHTML = '';
    if (yes) { burst = 0; sfx.rare(); go('gift'); } speak(t.who, yes ? t.yes : t.no, yes ? 'gift' : 'elder'); act.innerHTML = '';
    const card = () => { if (over) return; el.classList.add('title'); name.hidden = false; name.textContent = yes ? `${job.icon} ${job.name}` : `${job.icon} ${job.name}的傳承已記下`; full = yes ? job.powers.map((x, i) => `${'ZX'[i]}　${POWERS[x].name}`).join('　・　') + (reward ? `\n${reward}` : '') : `${reward}之後可以在職業畫面（G）轉職，費用與一般轉職相同。`; shown = full.length; text.textContent = full; buttons([[got?.pick ? '請前輩指點' : yes ? '踏上這條路' : '離開', 'main', guide]]); if (yes) { sfx.fanfare(); go('me'); } act.querySelector('button')!.focus(); };
    window.setTimeout(card, yes ? 2600 : 2200);
  };
  const ask = () => {
    if (o.same) { state = 'done'; skip.hidden = true; speak(t.who, t.again, 'elder'); full += `\n${reward}`; shown = full.length; text.textContent = full; buttons([[got?.pick ? '請前輩指點' : '收下', 'main', guide]]); act.querySelector('button')!.focus(); return; }
    state = 'ask'; speak(t.who, t.ask, 'both'); shown = full.length; text.textContent = full; el.classList.add('ask'); skip.hidden = true;
    act.innerHTML = ''; const info = document.createElement('div'); info.className = 'info';
    info.innerHTML = `<div><b>${job.icon} ${job.name}</b>${job.powers.map((x, i) => `<span><kbd>${'ZX'[i]}</kbd>${POWERS[x].icon} ${POWERS[x].name}<small>${POWERS[x].text(o.s.player.level)}</small></span>`).join('')}</div>${o.s.job ? `<small class="warn">會取代目前的「${JOBS4[o.s.job].name}」${o.s.branch ? '並清除進階' : ''}；職業樹的點數退回，熟練度保留。這次轉職免費。</small>` : '<small class="warn">這次轉職免費。</small>'}`;
    const hold = info; buttons([['接受傳承', 'main', () => { const err = o.take(); if (err) { sfx.error(); text.textContent = err; return; } ending(true); }], ['之後再說', '', () => { sfx.pick(); ending(false); }]]); act.prepend(hold); act.querySelector('button')!.focus();
  };
  const next = () => { if (state !== 'talk') return; if (shown < full.length) { shown = full.length; text.textContent = full; return; } step++; if (step >= lines.length) return ask(); sfx.tick(); speak(...lines[step]); };
  const key = (e: KeyboardEvent) => { e.stopImmediatePropagation(); if (e.key === 'Tab') return; if (state === 'talk') { e.preventDefault(); if (e.repeat) return; if (e.key === 'Escape') ask(); else if (e.key === ' ' || e.key === 'Enter' || e.code === 'KeyE') next(); } else if (e.key !== 'Enter' && e.key !== ' ') e.preventDefault(); };
  addEventListener('keydown', key, true); el.onclick = () => next(); skip.onclick = (e) => { e.stopPropagation(); ask(); };
  const tick = window.setInterval(() => { if (shown < full.length) { shown++; text.textContent = full.slice(0, shown); } }, 34);

  const frame = () => {
    if (over) return; id = requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt; cut += dt;
    // 鏡頭：開場從遠處推近，每句話換一個角度並緩慢移動
    const drift = calm ? 0 : Math.sin(time * 0.35) * 0.18; a.set(...SHOTS[shot][0]); b.set(...SHOTS[shot][1]); if (o.w === 'ember' && shot === 'elder') { a.set(0.2, 2.5, 1.7); b.set(0, 1.35, -2.7); }
    if (cam.aspect < 1) b.y -= shot === 'wide' ? 0.6 : 0.35; a.x += drift; a.y += drift * 0.3; if (burst >= 0 && shot === 'me' && !calm) { const q = Math.min(1, cut / 6) * 1.1; a.set(Math.sin(Math.PI + 0.45 + q) * 3, 1.6 + q * 0.3, 2.4 + Math.cos(Math.PI + 0.45 + q) * 3); }
    const k = 1 - Math.exp(-dt * (step < 0 ? 0.8 : 2.6)); eye.lerp(a, k); look.lerp(b, k); cam.position.copy(eye); cam.lookAt(look);
    for (const x of cast) x.update(dt, 0);
    if (!calm) { elders.forEach((x, i) => { x.root.position.y = o.w === 'xian' ? 0.22 + Math.sin(time * 1.1) * 0.06 : o.w === 'dead' ? 0.3 + Math.sin(time * 0.9) * 0.08 : o.w === 'ember' ? Math.max(0, Math.sin(time * 1.3 + i * 2)) * 0.06 : 0; }); rings.forEach((x, i) => { x.rotation.y += dt * (i % 2 ? -0.3 : 0.3); }); }
    const want = step >= lines.length - 2 || state !== 'talk' ? 1 : 0; giftUp += ((burst >= 0 ? Math.max(0, 1 - Math.max(0, burst - 0.9) * 1.6) : want) - giftUp) * Math.min(1, dt * 3);
    if (burst >= 0) burst += dt; const fly = burst < 0 ? 0 : Math.min(1, burst / 1.5) ** 2;
    gift.scale.setScalar(Math.max(0.01, giftUp * 0.72)); gift.position.set(0, 2.05 + (calm ? 0 : Math.sin(time * 1.6) * 0.07) - fly * 0.85, 0.2 + fly * 2.2); gift.rotation.y = calm ? 0.6 : time * 0.9 + fly * 9; halo.position.copy(gift.position); halo.scale.setScalar(1 + fly * 0.5); (halo.material as THREE.MeshBasicMaterial).opacity = giftUp * soft * 0.13;
    (beam.material as THREE.MeshBasicMaterial).opacity = giftUp * soft * 0.2 * (1 - fly); glow.intensity = giftUp * 14 + (burst > 1.4 ? 12 : 0); glow.position.z = gift.position.z;
    relics.forEach((m, i) => { m.visible = burst < 1.35 && !(o.w === 'ember' && shot === 'elder'); const q = i * 2.094 + (calm ? 0 : time * 0.55), c = 1 - giftUp * 0.35; m.position.set(Math.sin(q) * 1.5 * c, 1.55 + Math.sin(time * 1.3 + i) * 0.12, 0.2 + Math.cos(q) * 1.1 * c); m.rotation.y = q; });
    const lit = burst > 1.35 ? 1 : 0; (aura.material as THREE.MeshBasicMaterial).opacity += (lit * soft * (0.17 + (calm ? 0 : Math.sin(time * 4) * 0.04)) - (aura.material as THREE.MeshBasicMaterial).opacity) * Math.min(1, dt * 4);
    flash.style.opacity = calm ? '0' : String(burst > 1.35 && burst < 2 ? (1 - (burst - 1.35) / 0.65) * 0.55 : 0);
    rnd.forEach(([x, y, z], i) => { const up = (y * 5 + time * (0.12 + z * 0.25) * (calm ? 0 : 1)) % 5, near = lit ? 0.5 : 1; pos[i * 3] = (x - 0.5) * 9 * near + (calm ? 0 : Math.sin(time * 0.6 + i) * 0.2); pos[i * 3 + 1] = up; pos[i * 3 + 2] = (z - 0.5) * 8 * near + (lit ? 2.2 : 0); }); dust.attributes.position.needsUpdate = true;
    SEE.value.w = 0; r.render(scene, cam); // 主畫面替玩家挖開遮蔽物的效果在這裡不適用
  };
  sfx.portal(); speak('', `${d.name}安靜了下來。你完成了這個世界沒說出口的請求。`, 'wide'); eye.set(0, 5, 17); look.set(0, 2.4, -3); if (calm) { eye.set(...SHOTS.wide[0]); look.set(...SHOTS.wide[1]); }
  frame(); return true;
}
