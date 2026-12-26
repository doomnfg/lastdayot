import { codeOf } from './keys.ts';

/** 可以自訂的按鍵：預設代號與說明。程式其他地方一律使用預設代號 */
export const BINDS: [string, [string, string][]][] = [
  ['移動與戰鬥', [['KeyW', '往上'], ['KeyS', '往下'], ['KeyA', '往左'], ['KeyD', '往右'], ['Space', '攻擊'], ['KeyU', '蓄力重擊'], ['Backquote', '鎖定目標'], ['KeyP', '舉盾格擋'], ['BracketLeft', '合擊'], ['BracketRight', '夥伴指令'], ['Quote', '召喚物指令'], ['ShiftLeft', '翻滾'], ['KeyC', '潛行'], ['KeyN', '投擲'], ['KeyH', '瞄準部位'], ['KeyZ', '職業技能 1'], ['KeyX', '職業技能 2'], ['KeyV', '職業技能 3']]],
  ['互動', [['KeyE', '互動'], ['KeyQ', '自動採集'], ['KeyY', '採集素材'], ['KeyR', '上下坐騎、旋轉家具'], ['Semicolon', '裝水'], ['Digit1', '快捷欄 1'], ['Digit2', '快捷欄 2'], ['Digit3', '快捷欄 3'], ['Digit4', '快捷欄 4'], ['Digit5', '快捷欄 5'], ['Digit6', '快捷欄 6']]],
  ['畫面', [['Tab', '背包（I 也能開）'], ['KeyM', '地圖'], ['KeyB', '建造、營火'], ['KeyF', '寵物'], ['KeyK', '技能'], ['KeyT', '天賦'], ['KeyG', '職業'], ['KeyL', '主線'], ['KeyJ', '成就'], ['Comma', '視角左轉'], ['Period', '視角右轉'], ['KeyO', '視角轉正']]],
];
const ALL = BINDS.flatMap(([, l]) => l.map(([c]) => c)), KEY = 'lastdawn:keys', web = typeof localStorage !== 'undefined';
/** 被取代而沒有功能的按鍵 */
export const OFF = 'Off';
/** 不能拿來自訂的按鍵：系統用途或本來就有固定功能 */
export const usable = (c: string) => /^(Key[A-Z]|Digit\d|Numpad\w+|Space|Tab|Backquote|Minus|Equal|Bracket(Left|Right)|Backslash|Semicolon|Quote|Comma|Period|Slash|ShiftLeft|CapsLock)$/.test(c);
export type BindMap = Record<string, string>;
const LATER = ['KeyP', 'Semicolon', 'BracketLeft', 'BracketRight', 'Quote'], VER = '2';
/** 0.82.1 起 P 是舉盾、R 是坐騎、; 是裝水；舊設定依功能搬到新的代號 */
function moved(x: BindMap): BindMap {
  if (x.v === VER) return x;
  const { KeyP: ride, KeyR: fill, KeyI: _, ...out } = x;
  if (ride) out.KeyR = ride;
  if (fill) out.Semicolon = fill;
  return out;
}
/** 讀取設定；重複或不合理的內容改用預設 */
export function parseBinds(raw: string | null): BindMap {
  try {
    const x = moved(JSON.parse(raw ?? '{}') as BindMap), out: BindMap = {};
    for (const c of ALL) if (typeof x[c] === 'string' && usable(x[c]) && x[c] !== c) out[c] = x[c];
    for (const n of LATER) { // 後來新增的功能，不能因為按鍵重複就清掉玩家的設定：改用對方空出來的鍵
      let free = ALL.find((c) => c !== n && out[c] === n);
      if (!free || out[n]) continue;
      for (let i = 0, o: string | undefined; i < ALL.length && (o = ALL.find((c) => out[c] === free)); i++) free = o;
      out[n] = free;
    }
    const used = ALL.map((c) => out[c] ?? c);
    return new Set(used).size === used.length ? out : {};
  } catch { return {}; }
}
let map: BindMap = web ? parseBinds(localStorage.getItem(KEY)) : {};
export const binds = () => map;
export const setBinds = (m: BindMap) => { map = m; if (web) try { localStorage.setItem(KEY, JSON.stringify({ ...m, v: VER })); } catch { /* 無法儲存時只在這次有效 */ } };
export const keyOf = (c: string, m = map) => m[c] ?? c;
/** 實際按下的鍵換成功能代號 */
export function toAction(raw: string, m = map): string {
  if (!raw) return '';
  const c = raw === 'ShiftRight' ? 'ShiftLeft' : raw, hit = ALL.find((a) => keyOf(a, m) === c);
  return hit ?? (ALL.includes(c) ? OFF : raw);
}
export const actionOf = (e: Parameters<typeof codeOf>[0]) => toAction(codeOf(e));
/** 指定按鍵；已經被別的功能使用時互換 */
export function rebind(m: BindMap, action: string, to: string): BindMap {
  const was = keyOf(action, m), other = ALL.find((a) => a !== action && keyOf(a, m) === to), out = { ...m, [action]: to };
  if (other) out[other] = was;
  for (const c of ALL) if (out[c] === c) delete out[c];
  return out;
}
const NAMES: Record<string, string> = { Space: '空白鍵', ShiftLeft: 'Shift', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: '，', Period: '．', Slash: '/', CapsLock: 'Caps' };
export const keyLabel = (c: string) => NAMES[c] ?? c.replace(/^Key|^Digit/, '').replace('Numpad', '九宮格 ');
export const keyName = (action: string, m = map) => keyLabel(keyOf(action, m));
/** 說明文字裡的預設按鍵換成玩家設定的按鍵 */
export function bindText(s: string, m = map): string {
  if (!Object.keys(m).length) return s;
  const code = (k: string) => (k === 'Tab' ? 'Tab' : k === 'Shift' ? 'ShiftLeft' : k === '空白鍵' ? 'Space' : `Key${k}`), put = (k: string) => keyName(code(k), m);
  return s.replace(/（(按 )?([A-Z]|Tab|Shift)）/g, (_, a: string | undefined, k: string) => `（${a ?? ''}${put(k)}）`)
    .replace(/(按住? ?)([A-Z]|Tab|Shift|空白鍵)(?![A-Za-z0-9])/g, (_, a: string, k: string) => a + put(k))
    .replace(/^( ?)([A-Z])(?= \S)/, (_, a: string, k: string) => a + put(k)).replace(/・; (?=\S)/, `・${keyName('Semicolon', m)} `);
}
/** 電腦畫面下方的操作列 */
export const keyBar = () => { const k = keyName; return [`${['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((c) => k(c)).join('')} 移動`, `左鍵／${k('Space')} 攻擊`, `${k('KeyU')} 蓄力重擊`, `${k('KeyP')} 舉盾`, `${k('Backquote')} 鎖定`, `${k('KeyE')} 互動`, `${k('KeyC')} 潛行`, `${k('ShiftLeft')} 翻滾`, `${k('KeyN')} 投擲`, `${k('Tab')}${toAction('KeyI') === 'KeyI' ? '／I' : ''} 背包`, `${k('KeyK')} 技能`, `${k('KeyT')} 天賦`, `${k('KeyG')} 職業`, `${k('KeyL')} 主線`, `${k('KeyZ')}／${k('KeyX')}／${k('KeyV')} 職業技能`, `${k('KeyF')} 寵物`, `${k('KeyR')} 坐騎`, `${k('KeyB')} 建造`, `${k('KeyM')} 地圖`, 'Esc 選單'].join(' · '); };
