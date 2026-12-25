import { IRIS, pickOf, PICKS, randomFace, SKINS, SLIDE_MAX, SLIDE_MID, SLIDES } from '../../shared/face.ts';
import type { Face, Pick, Slide } from '../../shared/face.ts';
import { COLORS, saveStyle, STYLE_MAX, wearStyle } from '../../shared/look.ts';
import type { LookState, Outfit } from '../../shared/look.ts';
import { sfx } from './audio.ts';
import { showDoll } from './doll.ts';
import { modal } from './ui.ts';

const TABS: { name: string; picks: Pick[]; slides: Slide[]; dye?: true; saved?: true; /** 預覽全身 */ full?: true }[] = [
  { name: '臉型', picks: ['shape', 'skin'], slides: ['wide', 'chin'] },
  { name: '體型', picks: ['body'], slides: [], full: true },
  { name: '眼睛', picks: ['eyes', 'iris', 'brow'], slides: ['eyeSize', 'eyeGap', 'eyeY'] },
  { name: '鼻嘴', picks: ['nose', 'mouth'], slides: ['noseSize', 'mouthWide', 'mouthY'] },
  { name: '頭髮', picks: ['hair'], slides: [], dye: true },
  { name: '鬍子特徵', picks: ['beard', 'mark'], slides: [] },
  { name: '疤痕刺青', picks: ['scar', 'tattoo'], slides: [] },
  { name: '首飾', picks: ['jewel'], slides: [] },
  { name: '造型', picks: [], slides: [], saved: true },
];
const SWATCH: Partial<Record<Pick, [string, string][]>> = { skin: SKINS, iris: IRIS };
const outfit = (l: LookState): Outfit => ({ wear: {}, color: Object.fromEntries(Object.entries(l.dye).map(([k, c]) => [k, COLORS[c][1]])), face: l.face ?? {} });
interface Opts { title?: string; ok: string; cls?: string; done: (l: LookState) => void | Promise<void>; back: (l: LookState) => void }
let tab = 0;
/** 捏臉；編輯的是副本，按下確定才交給 done */
export function facePanel(from: LookState, o: Opts) {
  const l: LookState = structuredClone(from), f: Face = (l.face ??= {});
  const m = modal(`<div class="card wide facecard"><h2>${o.title ?? '捏臉'}</h2><div class="cols"><div class="dollbox"><div id="doll"></div><div class="row"><button type="button" id="fcrand">🎲 隨機</button><button type="button" id="fcreset">重設</button></div></div>
    <div class="faceedit"><div class="tabs" role="tablist">${TABS.map((t, i) => `<button type="button" role="tab" data-ftab="${i}">${t.name}</button>`).join('')}</div><div class="facelist" tabindex="0"></div></div></div>
    <p class="err" role="alert"></p><div class="row"><button class="main" id="fcok">${o.ok}</button><button id="fcback">返回</button><small class="note">免費，之後可在背包的「外觀」隨時修改</small></div></div>`, o.cls);
  const q = <T extends HTMLElement>(s: string) => m.querySelector<T>(s)!, list = q('.facelist'), show = () => showDoll(q('#doll'), outfit(l), TABS[tab].full ? 'body' : 'face');
  const draw = () => {
    const t = TABS[tab], at = list.scrollTop;
    m.querySelectorAll<HTMLElement>('[data-ftab]').forEach((b) => { const on = Number(b.dataset.ftab) === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    const dots = (all: [string, string][], now: number | undefined, attr: string) => `<div class="dyes">${all.map(([n, c], i) => `<button type="button" ${attr}="${i}" style="--c:${c}" class="${now === i ? 'on' : ''}" title="${n}" aria-label="${n}" aria-pressed="${now === i}"></button>`).join('')}</div>`;
    list.innerHTML = t.picks.map((k) => `<h3>${PICKS[k].name}</h3>${SWATCH[k] ? dots(SWATCH[k]!, pickOf(f, k), `data-k="${k}" data-v`) : `<div class="opts">${PICKS[k].opts.map((n, i) => `<button type="button" data-k="${k}" data-v="${i}" class="${pickOf(f, k) === i ? 'on' : ''}" aria-pressed="${pickOf(f, k) === i}">${n}</button>`).join('')}</div>`}`).join('')
      + (t.dye ? `<h3>髮色</h3>${dots(COLORS, l.dye.hair, 'data-hair')}<button type="button" class="mini" data-hair="x">自然棕色</button>` : '')
      + (t.slides.length ? `<h3>微調</h3><div class="slides">${t.slides.map((k) => `<label>${SLIDES[k]}<input type="range" min="0" max="${SLIDE_MAX}" step="1" value="${f[k] ?? SLIDE_MID}" data-s="${k}"></label>`).join('')}</div>` : '');
    if (t.saved) list.innerHTML = `<p class="note">把現在的長相和髮色存成一組，之後點「套用」就能換回來。</p>${Array.from({ length: STYLE_MAX }, (_, i) => { const st = l.saved?.[i]; return `<div class="styleslot"><b>造型 ${i + 1}</b><small>${st ? `${PICKS.hair.opts[pickOf(st.face, 'hair')]}・${PICKS.shape.opts[pickOf(st.face, 'shape')]}` : '空的'}</small><button type="button" data-wear="${i}" ${st ? '' : 'disabled'}>套用</button><button type="button" data-keep="${i}">${st ? '覆蓋' : '存入'}</button></div>`; }).join('')}`;
    list.scrollTop = at;
    list.querySelectorAll<HTMLElement>('[data-keep]').forEach((b) => { b.onclick = () => { saveStyle(l, Number(b.dataset.keep)); sfx.build(); draw(); }; });
    list.querySelectorAll<HTMLElement>('[data-wear]').forEach((b) => { b.onclick = () => { if (wearStyle(l, Number(b.dataset.wear))) { const n = l.face!; l.face = f; swap(n); } }; });
    list.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => { b.onclick = () => { f[b.dataset.k as Pick] = Number(b.dataset.v); sfx.pick(); draw(); show(); }; });
    list.querySelectorAll<HTMLElement>('[data-hair]').forEach((b) => { b.onclick = () => { if (b.dataset.hair === 'x') delete l.dye.hair; else l.dye.hair = Number(b.dataset.hair); sfx.pick(); draw(); show(); }; });
    list.querySelectorAll<HTMLInputElement>('[data-s]').forEach((b) => { b.oninput = () => { f[b.dataset.s as Slide] = Number(b.value); show(); }; });
  };
  m.querySelectorAll<HTMLElement>('[data-ftab]').forEach((b) => { b.onclick = () => { tab = Number(b.dataset.ftab); list.scrollTop = 0; draw(); show(); }; });
  const swap = (n: Face) => { for (const k of Object.keys(f)) delete f[k as Pick]; Object.assign(f, n); sfx.pick(); draw(); show(); };
  q('#fcrand').onclick = () => { l.dye.hair = Math.floor(Math.random() * COLORS.length); if (Math.random() < 0.4) delete l.dye.hair; swap(randomFace()); };
  q('#fcreset').onclick = () => { delete l.dye.hair; swap({}); };
  q('#fcback').onclick = () => o.back(l);
  const ok = q<HTMLButtonElement>('#fcok');
  ok.onclick = async () => { ok.disabled = true; try { await o.done(l); } catch (e) { q('.err').textContent = e instanceof Error ? e.message : String(e); ok.disabled = false; } };
  draw(); show();
}
