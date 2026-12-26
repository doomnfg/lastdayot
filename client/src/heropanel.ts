import { enchantSum, gemSum } from '../../shared/gem.ts';
import { offhand } from '../../shared/inventory.ts';
import { AMULET, BELT, CLOAK, HANDS, item, LEFT, LEGS, RIGHT } from '../../shared/items.ts';
import { outfitOf } from '../../shared/look.ts';
import { weaponOf } from '../../shared/mods.ts';
import * as R from '../../shared/rules.ts';
import { activeSets, setBonus, setStep } from '../../shared/sets.ts';
import * as W from '../../shared/weather.ts';
import { showHero } from './doll.ts';
import type { Game } from './game.ts';
import { touch } from './touch.ts';

/** 左邊是武器與外部配件，右邊由上到下是六個防具部位 */
export const WEAR_L = [RIGHT, LEFT, CLOAK, AMULET, 3], WEAR_R = [0, 1, HANDS, BELT, LEGS, 2];
/** 手機與平板橫向放不下三欄，角色與製作改用頁籤切換 */
export const narrow = () => touch.on && matchMedia('(orientation: landscape) and (max-height: 520px), (orientation: landscape) and (max-width: 1180px)').matches;
/** 穿戴中的套裝與目前生效的加成 */
export const setLines = (g: Game) => activeSets(g.s.equip).map((x) => `<p class="setline">${x.d.name} ${x.n}/6：${x.d.text[setStep(x.n) - 1]}</p>`).join('');
function stats(g: Game): [string, string, string][] {
  const e = g.s.equip, st = e[RIGHT], w = st && weaponOf(st), feet = e[2], fast = (feet ? item(feet.id).speed ?? 0 : 0) + setBonus(e).speed + gemSum(e, 'speed') + enchantSum(e, 'fleet');
  return [['⚔️', '傷害', w ? `${Math.round(w.dmg * 10) / 10}${w.pellets ? `×${w.pellets}` : ''}` : '徒手'], ['🛡️', '防護', `${Math.round(R.armorOf(e) * 10) / 10}`], ['💢', '減傷', `${Math.round(R.guardAll(g.s) * 100)}%`],
    ['👟', '裝備加速', `+${Math.round(fast * 100)}%`], ['🫁', '體力', `${R.maxStamina(g.s)}`], ['🔥', '保暖', `${W.warmth(e)}/${W.WARM_FULL}`]];
}
/** 角色面板；slot 由呼叫端畫出每一格，才能沿用拖曳與點選 */
export const heroHtml = (g: Game, slot: (i: number) => string, sets: string) => `<h2 class="herohead">裝備<small>等級 ${g.p.level}</small><button data-act="outfit" class="mini">外觀染色</button></h2>
  <div class="wear"><div class="wcol">${WEAR_L.map(slot).join('')}</div><div id="hero3d" title="拖曳可以旋轉"></div><div class="wcol">${WEAR_R.map(slot).join('')}</div></div>
  <div class="hstats">${stats(g).map(([i, n, v]) => `<span title="${n}">${i}<small>${n}</small><b>${v}</b></span>`).join('')}</div>${sets}${setLines(g)}`;
export function drawHero(g: Game, box: HTMLElement) {
  const m = g.s.equip[RIGHT], o = offhand(g.s.equip);
  showHero(box, outfitOf(g.s), m?.id ?? '', o?.id ?? '', g.glowOf(m));
}
