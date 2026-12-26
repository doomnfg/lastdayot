import { ascend, ascendable, RUNE } from '../../shared/ascend.ts';
import type { Mark } from '../../shared/ascend.ts';
import { armorVal, blockVal, FORGE_MAX, gearName, SMITH_MAX, starCls } from '../../shared/forge.ts';
import type { Stack } from '../../shared/inventory.ts';
import { count } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import { weaponOf } from '../../shared/mods.ts';
import { sfx } from './audio.ts';
import { modal } from './ui.ts';
import type { UI } from './ui.ts';

const r = (n: number) => Math.round(n * 10) / 10, pct = (n: number) => `${Math.round(n * 100)}%`;
/** 強化前後的數值 */
export function gainOf(st: Stack): [string, string, string] {
  const up = { ...st, u: (st.u ?? 0) + 1 }, a = weaponOf(st), b = weaponOf(up);
  return a && b ? ['傷害', String(r(a.dmg)), String(r(b.dmg))] : item(st.id).armor ? ['防護', String(armorVal(st)), String(armorVal(up))] : ['擋下機率', pct(blockVal(st)), pct(blockVal(up))];
}
/** 使用異界強化卷軸：挑一件 +3 或 +4 的裝備 */
export function openRune(ui: UI) {
  const g = ui.g, s = g.s; let at = 0, busy = false;
  if (!ascendable(s).length) { sfx.error(); return ui.toast(`身上沒有可以使用的裝備：要先由鐵匠把武器、防具或盾牌強化到 +${SMITH_MAX}`, 'bad'); }
  ui.talentOpen = true; g.paused = true;
  const leave = () => ui.closeTalent();
  const draw = (done?: Stack) => {
    const l = ascendable(s), n = count(s.inv, RUNE); if (at >= l.length) at = 0; const me: Mark | undefined = l[at], cur = done ?? me?.st;
    const [k, was, now] = !done && me ? gainOf(me.st) : ['', '', ''];
    const m = modal(`<div class="card wide rune ${done ? 'done' : ''}"><h2>${item(RUNE).icon} ${item(RUNE).name}</h2><p>必定成功，一張升一級，最高 +${FORGE_MAX}。背包裡有 ${n} 張。</p>
      ${cur ? `<div class="altar"><i></i><i></i><span>${item(cur.id).icon}</span><b class="${starCls(cur.u)}">${gearName(cur)}</b>${done ? '<em>異界的光留在了上面</em>' : `<em>${k} ${was} → <strong>${now}</strong></em>`}</div>` : ''}
      ${n && l.length ? `${done ? '<p class="note">繼續選下一件：</p>' : ''}<div class="enpick">${l.map((x, i) => `<button data-rune="${i}" class="${i === at && !done ? 'on' : ''}" title="${gearName(x.st)}" aria-label="${gearName(x.st)}">${item(x.st.id).icon}<i>${x.c === 'equip' ? '裝備中' : `+${x.st.u}`}</i></button>`).join('')}</div>` : ''}
      <div class="row"><button id="runeout">${done ? '完成' : '先不要'}</button>${done || !me ? '' : `<button class="main" id="runego">強化到 +${(me.st.u ?? 0) + 1}</button>`}</div></div>`);
    document.getElementById('runeout')!.onclick = () => { if (!busy) leave(); };
    m.querySelectorAll<HTMLElement>('[data-rune]').forEach((b) => { b.onclick = () => { if (busy) return; at = Number(b.dataset.rune); sfx.tick(); draw(); }; });
    const go = document.getElementById('runego') as HTMLButtonElement | null;
    if (go) go.onclick = () => {
      if (busy || !me) return; const err = ascend(s, me.c, me.i); if (err) { sfx.error(); return ui.toast(err, 'bad'); }
      // 先存檔再播光效，中途關閉也不會失去結果
      busy = true; ui.save(); ui.dirty(); sfx.portal(); m.querySelector('.rune')!.classList.add('cast'); go.disabled = true;
      window.setTimeout(() => { busy = false; if (!ui.talentOpen || !m.querySelector('.rune')) return; sfx.rare(); draw(me.st); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 150 : 1300);
    };
  };
  draw();
}
