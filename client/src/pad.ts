/** 觸控與字體設定，存在瀏覽器；每個裝置各自設定 */
export interface PadSet { left: boolean; size: number; text: number; buzz: boolean; /** 自訂按鈕位移（佔畫面寬高的比例），直向與橫向分開 */ pos: Record<'p' | 'l', Record<string, [number, number]>> }
export const SIZES: [number, string][] = [[0.85, '小'], [1, '標準'], [1.2, '大'], [1.4, '特大']];
export const TEXTS: [number, string][] = [[1, '標準'], [1.15, '大'], [1.3, '特大']];
const KEY = 'lastdawn:pad';
const fresh = (): PadSet => ({ left: false, size: 1, text: 1, buzz: true, pos: { p: {}, l: {} } });
/** 可以移動的按鈕：名稱對應畫面上的元素 */
export const MOVABLE = ['#stick', '#acts .atk', '#acts .use', '#acts .roll', '#acts .sneak', '#acts .auto', '#acts .fill', '#acts .toss', '#acts .heavy', '#acts .lock', '#acts .guard', '#powers', '#squad', '#aim', '#hotbar', '#tools'];

/** 讀取設定；內容不合理時用預設值 */
export function parsePad(raw: string | null): PadSet {
  const d = fresh();
  try {
    const x = JSON.parse(raw ?? '{}') as Partial<PadSet>;
    d.left = x.left === true; d.buzz = x.buzz !== false;
    if (SIZES.some(([n]) => n === x.size)) d.size = x.size!;
    if (TEXTS.some(([n]) => n === x.text)) d.text = x.text!;
    for (const k of ['p', 'l'] as const) for (const id of MOVABLE) {
      const v = x.pos?.[k]?.[id];
      if (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Math.abs(n) <= 1)) d.pos[k][id] = [v[0], v[1]];
    }
  } catch { /* 設定損壞時使用預設值 */ }
  return d;
}
const web = typeof document !== 'undefined';
export const pad: PadSet = parsePad(web ? localStorage.getItem(KEY) : null);
export const facing = () => (innerWidth > innerHeight ? 'l' : 'p') as 'l' | 'p';
export const canBuzz = web && 'vibrate' in navigator;
export const buzz = (ms: number) => { if (canBuzz && pad.buzz) navigator.vibrate(ms); };

const zoomOf = (el: HTMLElement) => (el as { currentCSSZoom?: number }).currentCSSZoom ?? 1;
/** 套用左右手、大小、字體與自訂位置 */
export function applyPad() {
  const b = document.body;
  b.classList.toggle('lefty', pad.left);
  b.style.setProperty('--ps', String(pad.size)); b.style.setProperty('--ts', String(pad.text));
  const at = pad.pos[facing()];
  for (const id of MOVABLE) {
    const el = document.querySelector<HTMLElement>(id);
    if (!el) continue;
    const [x, y] = at[id] ?? [0, 0], z = zoomOf(el), css = x || y ? `${Math.round(x * innerWidth / z)}px ${Math.round(y * innerHeight / z)}px` : '';
    // 搖桿按住時會用 translate 移到手指處，自訂位置改放在 transform
    if (id === '#stick') el.style.transform = css && `translate(${css.replace(' ', ', ')})`; else el.style.translate = css;
  }
}
export function savePad() { try { localStorage.setItem(KEY, JSON.stringify(pad)); } catch { /* 無法儲存時只在這次有效 */ } applyPad(); }
export function resetPad() { pad.pos = { p: {}, l: {} }; savePad(); }
if (web) { applyPad(); addEventListener('resize', applyPad); }
