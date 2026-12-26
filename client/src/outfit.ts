import { count } from '../../shared/inventory.ts';
import { EQUIP_ORDER, item } from '../../shared/items.ts';
import { COLORS, dye, DYE_NAME, DYE_PARTS, dyePrice, GEARS, outfitOf } from '../../shared/look.ts';
import type { DyePart, Gear } from '../../shared/look.ts';
import { MODE_IDS, SOUVENIR, souvenirWon, wearSouvenir, wearsSouvenir } from '../../shared/modes.ts';
import type { ModeId } from '../../shared/modes.ts';
import { sfx } from './audio.ts';
import { facePanel } from './faceui.ts';
import { showDoll } from './doll.ts';
import type { UI } from './ui.ts';
import { modal } from './ui.ts';

export function outfitPanel(ui: UI) {
  const g = ui.g, s = g.s;
  let part: DyePart = GEARS.find((k) => s.equip[EQUIP_ORDER.indexOf(k)]) ?? 'shirt';
  const draw = (err = '') => {
    const own = count(s.inv, 'token'), now = s.look?.dye[part], cost = dyePrice(part), worn = (k: DyePart) => (GEARS as DyePart[]).includes(k) ? s.equip[EQUIP_ORDER.indexOf(k as Gear)] : null;
    g.dress();
    const m = modal(`<div class="card wide outfit"><h2>外觀與染色</h2><div class="cols"><div class="dollbox"><div id="doll"></div><button class="main" id="facego">🙂 捏臉</button></div><div>
      <div class="opts">${DYE_PARTS.map((k) => `<button data-part="${k}" class="${k === part ? 'on' : ''}">${DYE_NAME[k]}<small>${(GEARS as DyePart[]).includes(k) ? (worn(k) ? item(worn(k)!.id).name : '未裝備') : '免費'}</small></button>`).join('')}</div>
      <div class="dyes">${COLORS.map(([n, c], i) => `<button data-dye="${i}" style="--c:${c}" class="${now === i ? 'on' : ''}" title="${n}" aria-label="${n}" aria-pressed="${now === i}"></button>`).join('')}</div>
      <p>${cost ? `每次染色 ${cost} 金幣（持有 ${own}）。顏色記在部位上，換裝備也會保留。` : '便服與頭髮可以免費更換。'}${part === 'shirt' && worn('body') ? '身體裝備會蓋住上衣。' : ''}</p>
      <p class="err" role="alert">${err}</p><div class="row"><button data-dye="x" ${now === undefined ? 'disabled' : ''}>恢復原色</button><button id="bare">${s.look?.bare ? '顯示頭部裝備' : '隱藏頭部裝備'}</button>${MODE_IDS.filter((k) => souvenirWon(s, k)).map((k) => `<button data-keep="${k}" aria-pressed="${wearsSouvenir(s, k)}">${wearsSouvenir(s, k) ? '脫下' : '穿上'}${SOUVENIR[k].name}</button>`).join('')}<button class="main" id="ofok">完成</button></div></div></div></div>`);
    showDoll(m.querySelector('#doll')!, outfitOf(s), 'body');
    m.querySelector<HTMLElement>('#facego')!.onclick = () => facePanel(s.look ?? { dye: {} }, { ok: '儲存', done: (l) => { s.look = l; ui.save(); draw(); }, back: () => draw() });
    m.querySelectorAll<HTMLElement>('[data-part]').forEach((b) => { b.onclick = () => { part = b.dataset.part as DyePart; draw(); }; });
    m.querySelectorAll<HTMLElement>('[data-dye]').forEach((b) => { b.onclick = () => {
      const e = dye(s, part, b.dataset.dye === 'x' ? null : Number(b.dataset.dye));
      if (e) sfx.error(); else { sfx.pick(); ui.save(); }
      draw(e ?? '');
    }; });
    m.querySelectorAll<HTMLElement>('[data-keep]').forEach((b) => { b.onclick = () => { wearSouvenir(s, b.dataset.keep as ModeId); sfx.pick(); ui.save(); draw(); }; });
    m.querySelector<HTMLElement>('#bare')!.onclick = () => { s.look = { dye: {}, ...s.look, bare: !s.look?.bare }; ui.save(); draw(); };
    m.querySelector<HTMLElement>('#ofok')!.onclick = () => ui.closeOutfit();
  };
  draw();
}
