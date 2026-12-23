import { count } from '../../shared/inventory.ts';
import { RIGHT } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import type { NodeType } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { touch } from './touch.ts';
import type { UI } from './ui.ts';

/** 新手引導：每一步依實際操作判斷完成；hi 為要醒目標示的按鈕，to 為要指出的資源 */
interface Step { title: string; pc: string; pad: string; done: (g: Game, u: UI, st: Guide) => boolean; hi?: (g: Game, u: UI) => string; to?: (g: Game) => NodeType[] }
const PAD = { bag: '[data-cmd="Tab"]', use: '#puse', atk: '#acts .atk', build: '#phome', done: '#buildpad .main' };
const wood = (g: Game) => count(g.s.inv, 'wood'), stone = (g: Game) => count(g.s.inv, 'stone');
const axe = (g: Game) => g.s.equip[RIGHT]?.id === 'hatchet' || (g.s.stats.built.floor ?? 0) > 0;
const slot = (g: Game, id: ItemId) => `#window .slot[data-c="inv"][data-i="${g.s.inv.findIndex((x) => x?.id === id)}"]`;
export const PRIZE: [ItemId, number][] = [['canned', 2], ['water', 2], ['token', 10]];
export const STEPS: Step[] = [
  { title: '四處走走', pc: '按 W A S D 或方向鍵移動；連點同一個方向並按住可以奔跑。', pad: '推動左下角的搖桿移動，推到最外圈會奔跑。', done: (g, _, st) => st.walked(g) > 4 },
  { title: '收集材料', pc: '走到樹枝和碎石旁，按 E 撿起來。需要木頭 3、石頭 3。', pad: '走到樹枝和碎石旁，點「互動」撿起來。需要木頭 3、石頭 3。', done: (g) => !!g.s.stats.crafted.hatchet || (wood(g) >= 3 && stone(g) >= 3), hi: () => PAD.use, to: (g) => [...(wood(g) < 3 ? ['branch' as const] : []), ...(stone(g) < 3 ? ['pebble' as const] : [])] },
  { title: '打開背包', pc: '按 Tab 打開背包，右邊就是製作清單。', pad: '點右上角的 🎒 打開背包，裡面也有製作清單。', done: (g, u) => u.open || !!g.s.stats.crafted.hatchet, hi: () => PAD.bag },
  { title: '製作石斧', pc: '在製作清單找到石斧，按「製作」。', pad: '往下找到石斧，點「製作」。', done: (g) => !!g.s.stats.crafted.hatchet, hi: (_, u) => (u.open ? '#window [data-act="craft"][data-v="hand:hatchet"]' : PAD.bag) },
  { title: '拿起石斧', pc: '點兩下背包裡的石斧，拿在右手。', pad: '點兩下背包裡的石斧，拿在右手。', done: axe, hi: (g, u) => (u.open ? slot(g, 'hatchet') : PAD.bag) },
  { title: '砍樹', pc: '關閉背包（Tab），走到松樹旁按住 E 砍樹，收集木頭到 8 個。', pad: '點 ✕ 關閉背包，走到松樹旁按住「互動」砍樹，收集木頭到 8 個。', done: (g) => wood(g) >= 8 || (g.s.stats.built.floor ?? 0) > 0, hi: (_, u) => (u.open ? '#winx' : PAD.use), to: () => ['tree'] },
  { title: '練習攻擊', pc: '按空白鍵自動鎖定攻擊，或用滑鼠左鍵朝游標攻擊。遇到危險時按 Shift 翻滾閃避。', pad: '點 ⚔️ 自動鎖定攻擊，或直接點畫面朝那裡攻擊。遇到危險時點 💨 翻滾閃避。', done: (g) => !g.paused && (g.keys.has('Space') || g.keys.has('Mouse')), hi: () => PAD.atk },
  { title: '進入建造', pc: '在避難所按 B 開啟建造。', pad: '在避難所點右上角的 🔨 開啟建造。', done: (g) => !!g.buildTool || (g.s.stats.built.wall ?? 0) > 0, hi: () => PAD.build },
  { title: '蓋第一面牆', pc: '先選「地板」點地面鋪一格，再選「牆壁」蓋在地板邊緣。', pad: '先選「地板」，點地面選位置再按「執行」；接著選「牆壁」蓋在地板邊緣。', done: (g) => (g.s.stats.built.floor ?? 0) > 0 && (g.s.stats.built.wall ?? 0) > 0, hi: (g) => (!g.buildTool ? PAD.build : (g.s.stats.built.floor ?? 0) > 0 ? (g.buildTool === 'wall' ? PAD.done : '[data-b="wall"]') : g.buildTool === 'floor' ? PAD.done : '[data-b="floor"]') },
  { title: '準備好了！', pc: '接下來照右上角的目標前進。晚上 8 點後喪屍更兇猛，記得先躲進屋裡。按 Esc 可以隨時重看引導。', pad: '接下來照右上角的目標前進。晚上 8 點後喪屍更兇猛，記得先躲進屋裡。☰ 選單裡有技能、天賦等其他功能。', done: () => false },
];

export class Guide {
  private from: { g: Game; x: number; z: number; far: number } | null = null;
  private shown = '';
  private lit: Element | null = null;
  private ui: UI;
  constructor(ui: UI) { this.ui = ui; }
  /** 從這一步開始到現在離起點最遠的距離 */
  walked(g: Game) {
    if (this.from?.g !== g) this.from = { g, x: g.p.x, z: g.p.z, far: 0 };
    return (this.from.far = Math.max(this.from.far, Math.hypot(g.p.x - this.from.x, g.p.z - this.from.z)));
  }
  frame(g: Game | null) {
    const el = document.getElementById('guide')!, mark = document.getElementById('guidemark')!, i = g?.s.guide;
    const step = i === undefined ? undefined : STEPS[i];
    if (!g || i === undefined || !step || g.s.week !== undefined || g.siege) { this.hide(el, mark); return; }
    if (g.paused) { el.hidden = mark.hidden = true; this.light(null); return; }
    if (step.done(g, this.ui, this)) { g.s.guide = i + 1; this.from = null; sfx.pick(); this.ui.save(); return; }
    const key = `${i}${touch.on}`;
    if (key !== this.shown || el.hidden) {
      this.shown = key; el.hidden = false;
      el.innerHTML = `<small>新手引導 ${i + 1}/${STEPS.length}</small><b>${step.title}</b><p>${touch.on ? step.pad : step.pc}</p><button>${i === STEPS.length - 1 ? '開始冒險' : '跳過引導'}</button>`;
      el.querySelector('button')!.onclick = () => {
        const all = g.s.guide === STEPS.length - 1; delete g.s.guide;
        if (all && !g.s.codes?.includes(GIFT_KEY)) { (g.s.codes ??= []).push(GIFT_KEY); for (const [id, n] of PRIZE) g.give(id, n); sfx.level(); this.ui.toast('完成新手引導！獲得罐頭、水與代幣', 'good'); }
        this.ui.save();
      };
    }
    this.light(step.hi ? document.querySelector(step.hi(g, this.ui)) : null);
    this.point(g, mark, this.ui.open ? [] : step.to?.(g) ?? []);
  }
  private hide(el: HTMLElement, mark: HTMLElement) { if (el.hidden && !this.lit) return; el.hidden = mark.hidden = true; this.light(null); }
  private light(el: Element | null) { if (el === this.lit && (!el || el.classList.contains('guidehi'))) return; this.lit?.classList.remove('guidehi'); el?.classList.add('guidehi'); this.lit = el; }
  /** 指向最近的資源；在畫面外時貼在邊緣 */
  private point(g: Game, mark: HTMLElement, types: NodeType[]) {
    let best: { x: number; z: number } | null = null, bd = Infinity;
    for (const n of g.world.nodes) if (types.includes(n.t)) { const d = Math.hypot(n.x - g.p.x, n.z - g.p.z); if (d < bd) { best = n; bd = d; } }
    mark.hidden = !best;
    if (!best) return;
    const [x, y] = g.view.toScreen(best.x, types.includes('tree') ? 3 : 0.8, best.z);
    mark.style.left = `${Math.max(24, Math.min(innerWidth - 24, x))}px`; mark.style.top = `${Math.max(60, Math.min(innerHeight - 60, y))}px`;
  }
}
/** 完成獎勵每份存檔一次，與密語共用記錄欄位 */
const GIFT_KEY = 1;
