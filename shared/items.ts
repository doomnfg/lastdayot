// 物品定義：前後端共用，存檔驗證也以此為準
export type EquipSlot = 'head' | 'body' | 'feet' | 'bag' | 'hands' | 'right' | 'left';
/** 存檔以此順序儲存，只能在尾端新增 */
export const EQUIP_ORDER: EquipSlot[] = ['head', 'body', 'feet', 'bag', 'hands', 'right', 'left'];
export const HANDS = 4, RIGHT = 5, LEFT = 6;

import type { LegendId } from './legend.ts';

export interface ItemDef {
  name: string;
  icon: string;
  stack: number;
  cat: '材料' | '食物' | '醫療' | '武器' | '彈藥' | '工具' | '防具' | '書籍' | '貨幣';
  desc?: string;
  /** 耐久度；有耐久的物品不可堆疊 */
  dur?: number;
  /** 雙手武器：拿著時左手裝備不生效 */
  twoHanded?: boolean;
  /** 盾牌完全擋下攻擊的機率 */
  block?: number;
  /** 手套加快攻擊與採集的比例 */
  grip?: number;
  /** 鞋子增加移動速度的比例 */
  speed?: number;
  /** 可照明 */
  light?: boolean;
  weapon?: { dmg: number; range: number; cd: number; ammo?: string; pellets?: number; noise?: number; /** 彈道隨機偏移（弧度） */ spread?: number; /** 傳說武器的專屬效果 */ legend?: LegendId };
  tool?: { kind: 'axe' | 'pick'; power: number };
  equip?: EquipSlot;
  armor?: number;
  slots?: number; /** 背包：單格沒有數量上限 */ endless?: boolean;
  /** 合金防具：放寬護甲減傷上限的比例 */ tough?: number;
  use?: { food?: number; water?: number; hp?: number; returns?: string; /** 技能點 */ points?: number; /** 基因優化液的階級，見 gene.ts */ gene?: 1 | 2 | 3; /** 傳送回避難所 */ home?: true };
}

/** 槍械沒有合適的 emoji，以 SVG 繪製；內容為程式常數，可安全放入 innerHTML */
const gun = (body: string) => `<svg class="gun" viewBox="0 0 32 24" aria-hidden="true">${body}</svg>`;
/** 寶石圖示：等級愈高愈大、光芒愈多 */
const gem = (c: string, hi: string, lv: number) => gun(`<g transform="translate(16 12) scale(${0.62 + lv * 0.13})"><path d="M-7 -8h14l5 6L0 11L-12 -2z" fill="${c}"/><path d="M-7 -8L-4 -2L0 11L-12 -2zM-4 -2h8L0 -8z" fill="${hi}" opacity=".55"/></g>${lv > 1 ? '<path d="M27 3v6M24 6h6" stroke="#fff" stroke-width="1.4"/>' : ''}${lv > 2 ? '<path d="M5 15v6M2 18h6" stroke="#fff" stroke-width="1.4"/>' : ''}`);
/** 海魚圖示：身體、背部與花紋 */
const fish = (body: string, back: string, extra = '') => gun(`<path d="M22 12l8-6v12z" fill="${back}"/><path d="M2 12C7 3 19 3 25 12 19 21 7 21 2 12z" fill="${body}"/><path d="M2 12C7 3 19 3 25 12z" fill="${back}"/>${extra}<circle cx="7" cy="11" r="1.5" fill="#fff"/><circle cx="7" cy="11" r=".8" fill="#111"/>`);
const S = '#b9c0c6', D = '#7d868d', W = '#a9743f';
/** 礦石與金屬錠：同一個形狀，顏色分辨種類 */
const ore = (c: string, hi: string) => gun(`<path d="M3 19l3-10 7-6 9 2 7 8-2 8-13 2z" fill="#6e655e"/><path d="M8 13l3-5 5 1 1 5-5 3zM18 17l3-5 5 2 0 4-5 2z" fill="${c}"/><path d="M10 11l2-2 2 1zM20 15l2-2 2 1zM14 20l2-1 2 2z" fill="${hi}"/>`);
const bar = (c: string, hi: string) => gun(`<path d="M2 18l6-9h17l5 9-4 4H6z" fill="${c}"/><path d="M8 9h17l3 5H5z" fill="${hi}"/><path d="M11 11h10" stroke="${c}" stroke-width="1.400"/>`);
const sword = (c: string, hi: string, w = 3) => gun(`<path d="M9 18L27 1l3 1-1 3L12 20z" fill="${c}" stroke="${c}" stroke-width="${w - 2}"/><path d="M11 18L28 3" stroke="${hi}" stroke-width="1"/><path d="M6 13l8 8M8 19l-5 4" stroke="#4a3424" stroke-width="2.600"/>`);
const pick = (c: string, hi: string) => gun(`<path d="M5 23L20 7" stroke="#4a3a2c" stroke-width="2.600"/><path d="M10 3c9-3 18 4 18 14-3-7-9-12-18-14z" fill="${c}" stroke="${c}" stroke-width="1.600"/><path d="M12 3c7 0 13 5 15 11" fill="none" stroke="${hi}" stroke-width="1"/>`);
const axe = (c: string, hi: string) => gun(`<path d="M6 23L20 5" stroke="#4a3a2c" stroke-width="2.600"/><path d="M15 5l5-4c6 1 10 6 9 12-4-3-7-3-10-2z" fill="${c}"/><path d="M21 2c5 2 8 6 8 11" fill="none" stroke="${hi}" stroke-width="1.2"/>`);
const shieldOf = (c: string, hi: string) => gun(`<path d="M6 3l10-2 10 2v9c0 6-5 9-10 11C11 21 6 18 6 12z" fill="${c}"/><path d="M9 5l7-1.5V20c-4-2-7-4-7-8z" fill="${hi}" opacity=".7"/>`);
const helm = (c: string, hi: string) => gun(`<path d="M5 18V12C5 0 27 0 27 12v6h-6v-5H11v5z" fill="${c}"/><path d="M8 10c1-6 7-7 10-7" fill="none" stroke="${hi}" stroke-width="1.600"/><path d="M15 3h2v10h-2z" fill="${hi}"/>`);
const plate = (c: string, hi: string) => gun(`<path d="M6 3l6-2c2 3 6 3 8 0l6 2 2 7-4 1v11H8V11l-4-1z" fill="${c}"/><path d="M10 10h12M10 15h12M16 6v15" stroke="${hi}" stroke-width="1.3"/>`);
const glove = (c: string, hi: string) => gun(`<path d="M9 23V12L6 8l3-2 3 3V2h3v6h1V1h3v7h1V3h3v11l-2 9z" fill="${c}"/><path d="M9 18h12" stroke="${hi}" stroke-width="2"/>`);
const boot = (c: string, hi: string) => gun(`<path d="M10 1h9v13l8 4v4H9z" fill="${c}"/><path d="M10 5h9M9 21h18" stroke="${hi}" stroke-width="1.800"/>`);
/** 首領印記：圓牌加上圖案 */
const mark = (c: string, d: string) => gun(`<circle cx="16" cy="12.5" r="11" fill="${c}"/><circle cx="16" cy="12.5" r="9" fill="none" stroke="#f0d890" stroke-width="1.2"/><path d="${d}" fill="#f6e6b8" stroke="#f6e6b8" stroke-width="1"/>`);
const pill = (a: string, b: string) => gun(`<circle cx="16" cy="12.5" r="9.5" fill="${b}"/><circle cx="16" cy="12.5" r="8.300" fill="${a}"/><path d="M10 14c2 4 9 5 12 0" fill="none" stroke="${b}" stroke-width="1.300" opacity=".7"/><ellipse cx="13" cy="8.500" rx="3" ry="1.800" fill="#fff" opacity=".75" transform="rotate(-30 13 8.500)"/>`);
const ICON = {
  hunter: gun('<path d="M4 21l3-3 3 2-4 3z" fill="#3a2a20"/><path d="M8 16l3 4 3-2-4-4z" fill="#e0b84a"/><path d="M10 14L25 1c3 0 4 2 3 5L14 18z" fill="#dfe6ea"/><path d="M12 16L27 4" stroke="#a8303a" stroke-width="1.600"/><path d="M17 8l2 2M20 5l2 2" stroke="#6a7480"/>'),
  pipe: gun(`<rect x="6" y="7" width="21" height="4" rx="1" fill="${S}"/><rect x="12" y="6" width="3" height="6" fill="#d9cfae"/><path d="M6 9h7l-3 11H5z" fill="${W}"/>`),
  torch: gun(`<path d="M14 12h4l-1 11h-2z" fill="${W}"/><path d="M16 0c5 5 5 8 3 12h-6c-3-4 1-6 3-12z" fill="#ff9a2e"/><path d="M16 5c2 3 2 5 1 7h-2c-2-2 0-4 1-7z" fill="#ffe07a"/>`),
  rod: gun(`<path d="M3 22L25 3" stroke="${W}" stroke-width="2"/><path d="M25 3v13" stroke="#dfe6ea" stroke-width=".7"/><circle cx="25" cy="17" r="2" fill="#d8493c"/><rect x="6" y="15" width="4" height="4" rx="2" fill="${D}"/>`),
  headlamp: gun(`<path d="M4 13c0-6 24-6 24 0v3H4z" fill="#4a5157"/><circle cx="16" cy="12" r="5" fill="#ffe07a"/><circle cx="16" cy="12" r="2.500" fill="#fffbe6"/><path d="M13 4l-1-3M19 4l1-3M16 4V0" stroke="#ffe07a" stroke-width="1.2"/>`),
  harpoon: gun(`<path d="M2 23L21 7" stroke="${W}" stroke-width="2.2"/><path d="M30 1l-4 10-2-3-3 3 0-5-4-1z" fill="${S}"/><path d="M5 20c-4-6 4-8 1-13" fill="none" stroke="#dfe6ea"/>`),
  dynamite: gun(`<g transform="rotate(-18 16 14)"><rect x="7" y="9" width="5.5" height="13" rx="1.5" fill="#b8322a"/><rect x="13" y="8" width="5.5" height="14" rx="1.5" fill="#d8463a"/><rect x="19" y="9" width="5.5" height="13" rx="1.5" fill="#b8322a"/><rect x="6" y="13" width="20" height="3" fill="#3a3026"/></g><path d="M14 8c0-5 6-3 6-7" fill="none" stroke="#d9cfae" stroke-width="1.3"/><circle cx="20" cy="2" r="2" fill="#ffd04a"/>`),
  grenade: gun(`<path d="M9 11c0-4 14-4 14 0v6c0 6-14 6-14 0z" fill="#5a7040"/><path d="M9 14h14M13 8v13M19 8v13" stroke="#3c4c2a" stroke-width="1"/><rect x="13" y="3" width="6" height="5" fill="${D}"/><path d="M19 4l6 2v7" fill="none" stroke="${S}" stroke-width="1.6"/><circle cx="10" cy="4" r="2.6" fill="none" stroke="#ffe07a" stroke-width="1.2"/>`),
  molotov: gun(`<path d="M13 9h6v3l3 3v7H10v-7l3-3z" fill="#7fae6a"/><path d="M10 16h12v6H10z" fill="#e0983a"/><path d="M14 9V6h4v3z" fill="#e8e2d4"/><path d="M16 0c4 3 3 5 1 7h-2c-3-2 0-4 1-7z" fill="#ff7a2a"/>`),
  splint: gun(`<rect x="7" y="2" width="5" height="20" rx="1.5" fill="#c9965a"/><rect x="20" y="2" width="5" height="20" rx="1.5" fill="#c9965a"/><path d="M5 7h22M5 12h22M5 17h22" stroke="#f0ece2" stroke-width="2.600"/>`),
  antidote: gun(`<path d="M12 2h8v3h-1v5l4 9c1 3-15 3-14 0l4-9V5h-1z" fill="#dfeee8" opacity=".9"/><path d="M11 14h10l2 5c1 3-15 3-14 0z" fill="#58c070"/><path d="M14 17h4M16 15v4" stroke="#fff" stroke-width="1.4"/>`),
  cutlass: gun(`<path d="M9 18C18 16 26 10 29 1c3 9-4 18-17 21z" fill="${S}"/><path d="M10 19C19 17 27 11 29 3" fill="none" stroke="#fff" stroke-width=".8"/><path d="M4 13c3-1 9 3 10 9M7 17l-5 5" fill="none" stroke="#e0b84a" stroke-width="2.4"/>`),
  silencer: gun(`<rect x="4" y="9" width="20" height="6" rx="2" fill="#4a5157"/><rect x="24" y="11" width="4" height="2" fill="${S}"/><path d="M8 9v6M12 9v6M16 9v6M20 9v6" stroke="#2c3135"/>`),
  mag: gun(`<path d="M12 3h8l2 18h-8z" fill="${D}"/><path d="M13 3h6V1h-6z" fill="#d8a93a"/><path d="M13 8h7M13.500 12h7M14 16h7" stroke="#4a5157"/>`),
  pistol: gun(`<path d="M4 6h23v6H14l-1 3h-3l-1 6H4l1-9H4z" fill="${S}"/><rect x="4" y="6" width="23" height="2" fill="${D}"/>`),
  smg: gun(`<path d="M7 7h16v5H7z" fill="${S}"/><rect x="23" y="8" width="7" height="2" fill="${D}"/><path d="M15 12h4l1 9h-4z" fill="${D}"/><path d="M9 12h4l-2 7H8z" fill="${S}"/><path d="M1 8h6v2H3v5H1z" fill="${D}"/>`),
  shotgun: gun(`<rect x="11" y="8" width="20" height="2.4" fill="${S}"/><rect x="11" y="10.8" width="16" height="2" fill="${D}"/><rect x="18" y="10.6" width="7" height="3.4" rx="1" fill="${W}"/><path d="M12 8v5l-4 1-7 5v-6l6-5z" fill="${W}"/>`),
  azure: gun(`<path d="M9 18L27 2l2 2-16 18z" fill="#8ff0e0"/><path d="M11 20L28 3" stroke="#e8fffb" stroke-width=".9"/><path d="M7 14l7 7M8 20l-5 3" stroke="#2f6f78" stroke-width="2.4"/>`),
  halberd: gun(`<path d="M4 23L24 5" stroke="${W}" stroke-width="2.2"/><path d="M22 7l7-6-1 8zM17 5c3-4 8-3 9 0-1 2-3 4-5 4z" fill="#e0b84a"/><path d="M20 12l7 3-4-6z" fill="${S}"/>`),
  scythe: gun(`<path d="M7 23L21 5" stroke="#4a4058" stroke-width="2.200"/><path d="M20 6C14-1 5 0 1 7c7-3 12-2 17 3z" fill="#b8a4ff"/><circle cx="21" cy="5" r="2" fill="#ece6d0"/>`),
  lance: gun(`<path d="M3 23L20 8" stroke="#6a3a2a" stroke-width="2.4"/><path d="M18 9L30 1l-6 13-3-2z" fill="#ff9a48"/><path d="M20 9l8-6" stroke="#ffe9c0" stroke-width="1"/><path d="M14 9l8 7" stroke="#8fd8ff" stroke-width="1.800"/>`),
  storm: gun(`<path d="M9 2c11 3 11 17 0 20" fill="none" stroke="#6fb6ff" stroke-width="2.4"/><path d="M9 2v20" stroke="#dfe6ea" stroke-width=".8"/><path d="M6 12h20l-3-2.500M26 12l-3 2.500" stroke="#ffe07a" stroke-width="1.4" fill="none"/>`),
  blade: gun(`<path d="M8 19L25 2l3 1-2 4L12 21z" fill="#e0465a"/><path d="M10 19L26 3" stroke="#ffb3bd" stroke-width=".9"/><path d="M6 14l7 7M8 19l-5 4" stroke="#3a2a30" stroke-width="2.600"/>`),
  hammer: gun(`<path d="M5 23L18 9" stroke="${W}" stroke-width="2.600"/><path d="M13 5l6-4 9 8-5 6z" fill="#8a7f9c"/><path d="M17 4l8 7M20 3l-3 5" stroke="#ff9a48" stroke-width="1.3"/>`),
  dragon: gun(`<rect x="11" y="8" width="20" height="2.4" fill="#ffb04a"/><rect x="11" y="10.8" width="16" height="2" fill="#c8452a"/><rect x="18" y="10.6" width="7" height="3.4" rx="1" fill="#5a2a1e"/><path d="M12 8v5l-4 1-7 5v-6l6-5z" fill="#5a2a1e"/>`),
  frost: gun(`<path d="M7 7h16v5H7z" fill="#a8e4ff"/><rect x="23" y="8" width="7" height="2" fill="#4f8fc0"/><path d="M15 12h4l1 9h-4z" fill="#4f8fc0"/><path d="M9 12h4l-2 7H8z" fill="#a8e4ff"/><path d="M1 8h6v2H3v5H1z" fill="#4f8fc0"/>`),
  judge: gun(`<rect x="13" y="10" width="18" height="2" fill="#ffe07a"/><path d="M14 9.500h7v4h-7l-5 1-8 4v-5l7-4z" fill="#4a3a66"/><rect x="11" y="5" width="9" height="3" rx="1.2" fill="#c79a34"/><rect x="14" y="8" width="2" height="2" fill="#c79a34"/>`),
  plasma: gun(`<rect x="12" y="8" width="17" height="5" rx="1" fill="#3a4a58"/><rect x="14" y="9.500" width="15" height="2" fill="#5fe0ff"/><path d="M12 9v6l-4 1-6 4v-6l5-5z" fill="#6a7c8a"/><circle cx="30" cy="10.500" r="1.800" fill="#d8fbff"/>`),
  staff: gun(`<path d="M5 23L21 7" stroke="#6a4a8a" stroke-width="2.400"/><path d="M24 0l2 4 5 1-4 3 1 5-4-3-5 2 2-5-3-4 5 1z" fill="#ffe9a0"/><circle cx="24" cy="6" r="2" fill="#c98aff"/>`),
  rifle: gun(`<rect x="13" y="10" width="18" height="2" fill="${S}"/><path d="M14 9.500h7v4h-7l-5 1-8 4v-5l7-4z" fill="${W}"/><rect x="11" y="5" width="9" height="3" rx="1.2" fill="${D}"/><rect x="14" y="8" width="2" height="2" fill="${D}"/>`),
};

export const ITEMS = {
  // 材料
  wood: { name: '原木', icon: '🪵', stack: 50, cat: '材料' },
  stone: { name: '石塊', icon: '🪨', stack: 50, cat: '材料' },
  fiber: { name: '植物纖維', icon: '🌾', stack: 50, cat: '材料' },
  rope: { name: '繩索', icon: '🪢', stack: 50, cat: '材料' },
  cloth: { name: '布料', icon: '🧵', stack: 50, cat: '材料' },
  plank: { name: '木板', icon: '🟫', stack: 50, cat: '材料' },
  brick: { name: '石磚', icon: '🧱', stack: 50, cat: '材料' },
  iron_ore: { name: '鐵礦石', icon: '🟠', stack: 50, cat: '材料' },
  iron_bar: { name: '鐵錠', icon: '⬜', stack: 50, cat: '材料' },
  egg: { name: '雞蛋', icon: '🥚', stack: 50, cat: '食物', desc: '畜欄裡的雞生的，煮熟更有營養。', use: { food: 8 } },
  milk: { name: '羊奶', icon: '🥛', stack: 50, cat: '食物', desc: '畜欄裡的山羊提供，可以直接喝。', use: { food: 10, water: 18 } },
  wool: { name: '羊毛', icon: '🧶', stack: 50, cat: '材料', desc: '畜欄裡的綿羊提供，可以織成布料或保暖的大衣。' },
  fried_egg: { name: '荷包蛋', icon: '🍳', stack: 50, cat: '食物', use: { food: 24, hp: 4 } },
  pudding: { name: '布丁', icon: '🍮', stack: 50, cat: '食物', desc: '吃下後移動速度提升一段時間。', use: { food: 30, water: 10, hp: 6 } },
  cream_stew: { name: '奶油燉肉', icon: '🍲', stack: 50, cat: '食物', desc: '吃下後近戰傷害提升，也很暖身。', use: { food: 62, water: 20, hp: 22 } },
  mark_might: { name: '巨力印記', icon: mark('#a8482e', 'M16 6l3 5h-6zM10 13h12l-2 6h-8z'), stack: 50, cat: '材料', desc: '岩洞、地鐵與軍事基地的首領掉落。在召喚祭壇使用。' },
  mark_mask: { name: '瘋面印記', icon: mark('#8a3a9a', 'M10 8c2-3 10-3 12 0-1 9-3 11-6 12-3-1-5-3-6-12z'), stack: 50, cat: '材料', desc: '購物中心與遊樂園的首領掉落。在召喚祭壇使用。' },
  mark_iron: { name: '鋼鐵印記', icon: mark('#5f7284', 'M16 5l7 4v7l-7 4-7-4V9z'), stack: 50, cat: '材料', desc: '監獄與礦坑的首領掉落。在召喚祭壇使用。' },
  mark_tide: { name: '深潮印記', icon: mark('#2a7a94', 'M8 14c3-4 5 0 8-3s5 1 8-2c0 7-3 11-8 11s-8-2-8-6z'), stack: 50, cat: '材料', desc: '漁港與孤島的首領掉落。在召喚祭壇使用。' },
  mark_gene: { name: '變異印記', icon: mark('#4c8a3a', 'M11 5c8 5 2 9 10 15M21 5c-8 5-2 9-10 15'), stack: 50, cat: '材料', desc: '研究所與節慶會場的首領掉落。在召喚祭壇使用。' },
  copper_ore: { name: '銅礦石', icon: ore('#d0743a', '#ffb47a'), stack: 50, cat: '材料', desc: '在廢棄礦坑開採，用熔爐煉成銅錠。' },
  copper_bar: { name: '銅錠', icon: bar('#b8622e', '#e89a60'), stack: 50, cat: '材料', desc: '做銅製武器，也能做子彈，比用鐵錠做得更多。' },
  silver_ore: { name: '銀礦石', icon: ore('#c8d2da', '#ffffff'), stack: 50, cat: '材料', desc: '廢棄礦坑 B2 以下才有，要用鐵鎬以上的鎬子開採。' },
  silver_bar: { name: '銀錠', icon: bar('#a9b6c0', '#eef4f8'), stack: 50, cat: '材料', desc: '做銀刃與鈦合金裝備。' },
  titan_ore: { name: '鈦礦石', icon: ore('#7f92e0', '#cfd8ff'), stack: 50, cat: '材料', desc: '廢棄礦坑 B2 以下才有，要用精鐵鎬以上的鎬子開採。' },
  titan_bar: { name: '鈦錠', icon: bar('#5f73c4', '#a9b8ff'), stack: 50, cat: '材料', desc: '輕而堅硬，用來做鈦合金裝備。' },
  frost_core: { name: '冰霜核心', icon: gun('<path d="M16 3l4 7 8 2-5 6 1 9-8-3-8 3 1-9-5-6 8-2z" fill="#6fc8ec"/><path d="M16 8v16M9 12l14 8M23 12L9 20" stroke="#f0fbff" stroke-width="1.6"/>'), stack: 50, cat: '材料', desc: '雪嶺的冰凍怪物身上結出的核心，永遠不會融化。製作極地裝備用，營地也收。' },
  meteor_ore: { name: '隕鐵原石', icon: ore('#ff7a3a', '#ffe09a'), stack: 50, cat: '材料', desc: '只在廢棄礦坑 B3，要用鈦鎬開採。' },
  meteor_bar: { name: '隕鐵錠', icon: bar('#65568f', '#ff8a4a'), stack: 50, cat: '材料', desc: '還帶著餘溫的金屬，用來做隕鐵裝備。' },
  charcoal: { name: '木炭', icon: '⚫', stack: 50, cat: '材料' },
  nails: { name: '釘子', icon: '📌', stack: 50, cat: '材料' },
  hide: { name: '生皮', icon: '🟤', stack: 50, cat: '材料' },
  leather: { name: '皮革', icon: '👝', stack: 50, cat: '材料' },
  scrap: { name: '廢金屬', icon: '⚙️', stack: 50, cat: '材料', desc: '可在熔爐中重新熔煉。' },
  parts: { name: '機械零件', icon: '🔩', stack: 50, cat: '材料', desc: '製作槍械的關鍵材料，加油站較常見。' },
  tape: { name: '膠帶', icon: '📼', stack: 50, cat: '材料' },
  gunpowder: { name: '火藥', icon: '🧨', stack: 50, cat: '材料' },
  seeds: { name: '種子', icon: '🌱', stack: 50, cat: '材料', desc: '在菜圃播種。可種 11 種作物，季節對了長得更快。' },
  empty_bottle: { name: '空瓶', icon: '🍾', stack: 50, cat: '材料', desc: '可在水塘或集雨器裝水。' },
  alcohol: { name: '消毒酒精', icon: '🧴', stack: 50, cat: '材料', desc: '在工作台製作急救包的材料。' },
  // 食物
  mushroom: { name: '發光蘑菇', icon: '🍄', stack: 50, cat: '食物', desc: '只長在洞穴裡。', use: { food: 12, water: 6, hp: 4 } },
  berries: { name: '莓果', icon: '🫐', stack: 50, cat: '食物', use: { food: 6, water: 4 } },
  carrot: { name: '胡蘿蔔', icon: '🥕', stack: 50, cat: '食物', use: { food: 14, water: 4, hp: 2 } },
  corn: { name: '玉米', icon: '🌽', stack: 50, cat: '食物', desc: '夏天長得最快。', use: { food: 16, water: 2 } },
  tomato: { name: '番茄', icon: '🍅', stack: 50, cat: '食物', desc: '春夏長得最快。', use: { food: 8, water: 12, hp: 1 } },
  potato: { name: '馬鈴薯', icon: '🥔', stack: 50, cat: '食物', desc: '秋冬長得最快，生吃不太舒服。', use: { food: 12, hp: -2 } },
  wheat: { name: '小麥', icon: '🌾', stack: 50, cat: '食物', desc: '春秋長得最快。磨碎就能烤麵包、做章魚燒。', use: { food: 6 } },
  rice: { name: '稻米', icon: '🍚', stack: 50, cat: '食物', desc: '夏秋長得最快。飯糰、炒飯與鰻魚飯的主角。', use: { food: 8 } },
  cabbage: { name: '高麗菜', icon: '🥬', stack: 50, cat: '食物', desc: '秋冬長得最快，冬天的菜園靠它。', use: { food: 10, water: 8, hp: 1 } },
  pumpkin: { name: '南瓜', icon: '🎃', stack: 50, cat: '食物', desc: '秋天長得最快，長得慢但很有份量。', use: { food: 20, water: 4 } },
  strawberry: { name: '草莓', icon: '🍓', stack: 50, cat: '食物', desc: '冬春長得最快，直接吃就很甜。', use: { food: 8, water: 8, hp: 3 } },
  chili: { name: '辣椒', icon: '🌶️', stack: 50, cat: '食物', desc: '夏天長得最快。生吃會後悔，入菜能暖身。', use: { food: 2, water: -8 } },
  bread: { name: '麵包', icon: '🍞', stack: 50, cat: '食物', desc: '廚房料理，剛出爐最香，也適合帶出門。', use: { food: 40, hp: 6 } },
  onigiri: { name: '飯糰', icon: '🍙', stack: 50, cat: '食物', desc: '兩份米捏兩個，遠行必備。', use: { food: 32, hp: 6 } },
  pumpkin_soup: { name: '南瓜濃湯', icon: '🥣', stack: 50, cat: '食物', desc: '廚房料理，熱呼呼的一碗。', use: { food: 55, water: 35, hp: 18, returns: 'empty_bottle' } },
  kimchi: { name: '泡菜', icon: '🥗', stack: 50, cat: '食物', desc: '廚房料理，放得久又開胃。', use: { food: 24, water: 6, hp: 6 } },
  dew_fruit: { name: '水靈果實', icon: '💧', stack: 50, cat: '食物', desc: '在雨中長大的變種果實。先吃料理再吃它，料理效果增加 20%；也能賣給雜貨店或入菜。', use: { food: 18, water: 22, hp: 8 } },
  frost_fruit: { name: '霜晶果實', icon: '🧊', stack: 50, cat: '食物', desc: '在雪中長大的變種果實。先吃料理再吃它，料理效果增加 35%；也能賣給雜貨店或入菜。', use: { food: 22, water: 18, hp: 15 } },
  bolt_fruit: { name: '雷光果實', icon: '⚡', stack: 50, cat: '食物', desc: '被閃電打中的稀有果實。先吃料理再吃它，料理效果增加 60%；雜貨店出高價收購，也能入菜。', use: { food: 30, water: 30, hp: 40 } },
  dew_salad: { name: '水靈沙拉', icon: '🥗', stack: 50, cat: '食物', desc: '廚房料理，用變種果實做的。', use: { food: 45, water: 45, hp: 25 } },
  frost_sorbet: { name: '霜晶冰沙', icon: '🍧', stack: 50, cat: '食物', desc: '廚房料理，用變種果實做的。', use: { food: 40, water: 55, hp: 35 } },
  bolt_curry: { name: '雷光咖哩', icon: '🍛', stack: 50, cat: '食物', desc: '廚房料理，吃下去全身發麻，力氣用不完。', use: { food: 90, water: 30, hp: 80 } },
  strawberry_jam: { name: '草莓果醬', icon: '🍯', stack: 50, cat: '食物', desc: '廚房料理，末日裡少見的甜味。', use: { food: 35, hp: 15, returns: 'empty_bottle' } },
  hotpot: { name: '麻辣火鍋', icon: '🫕', stack: 50, cat: '食物', desc: '廚房料理，天再冷也會流汗。', use: { food: 80, water: 25, hp: 35, returns: 'empty_bottle' } },
  herb: { name: '草藥', icon: '🌿', stack: 50, cat: '材料', desc: '春秋長得最快。可泡茶、入菜，也能做草藥膏與解毒劑。' },
  herb_salve: { name: '草藥膏', icon: '🫙', stack: 50, cat: '醫療', desc: '用自己種的草藥做的，便宜又好用。', use: { hp: 35 } },
  grilled_corn: { name: '烤玉米', icon: '🍿', stack: 50, cat: '食物', use: { food: 30, hp: 5 } },
  baked_potato: { name: '烤馬鈴薯', icon: '🍠', stack: 50, cat: '食物', desc: '冬天出門前吃一份。', use: { food: 34, hp: 5 } },
  tomato_stew: { name: '番茄燉肉', icon: '🥘', stack: 50, cat: '食物', desc: '廚房料理。', use: { food: 60, water: 25, hp: 20, returns: 'empty_bottle' } },
  corn_soup: { name: '玉米濃湯', icon: '🥛', stack: 50, cat: '食物', desc: '廚房料理，喝一碗可以撐很久。', use: { food: 50, water: 40, hp: 10, returns: 'empty_bottle' } },
  herb_tea: { name: '草藥茶', icon: '🍵', stack: 50, cat: '食物', desc: '廚房料理。', use: { water: 45, hp: 15, returns: 'empty_bottle' } },
  herb_steak: { name: '香草烤排', icon: '🥩', stack: 50, cat: '食物', desc: '廚房料理。', use: { food: 60, hp: 25 } },
  farm_feast: { name: '農家大鍋', icon: '🍛', stack: 50, cat: '食物', desc: '廚房料理。把整座菜園都放進去了。', use: { food: 90, water: 50, hp: 50, returns: 'empty_bottle' } },
  raw_meat: { name: '生肉', icon: '🥩', stack: 50, cat: '食物', desc: '生吃傷身，請先用營火烤熟。', use: { food: 10, hp: -8 } },
  cooked_meat: { name: '烤肉', icon: '🍖', stack: 50, cat: '食物', use: { food: 38, hp: 8 } },
  canned: { name: '豆子罐頭', icon: '🥫', stack: 50, cat: '食物', use: { food: 30, hp: 3 } },
  water: { name: '乾淨的水', icon: '💧', stack: 50, cat: '食物', use: { water: 40, returns: 'empty_bottle' } },
  dirty_water: { name: '髒水', icon: '🟢', stack: 50, cat: '食物', desc: '煮沸後才安全。', use: { water: 20, hp: -10, returns: 'empty_bottle' } },
  soda: { name: '汽水', icon: '🥤', stack: 50, cat: '食物', use: { food: 8, water: 25 } },
  stew: { name: '燉肉', icon: '🍲', stack: 50, cat: '食物', desc: '廚房料理，一份就能吃飽。', use: { food: 65, water: 25, hp: 20, returns: 'empty_bottle' } },
  veggie_soup: { name: '蔬菜湯', icon: '🥣', stack: 50, cat: '食物', use: { food: 40, water: 35, hp: 8, returns: 'empty_bottle' } },
  jerky: { name: '肉乾', icon: '🥓', stack: 50, cat: '食物', desc: '適合帶著遠行。', use: { food: 28, hp: 4 } },
  raw_fish: { name: '生魚', icon: '🐟', stack: 50, cat: '食物', desc: '在水塘釣到的，先烤熟再吃。', use: { food: 8, hp: -6 } },
  mackerel: { name: '鯖魚', icon: fish('#dfe8ec', '#4f7f9c', '<path d="M11 6l1 5M15 6l1 5M19 7l1 4" stroke="#254a60"/>'), stack: 50, cat: '食物', desc: '漁港最常見的海魚。可烤來吃，或賣給漁販。', use: { food: 8, hp: -6 } },
  squid: { name: '魷魚', icon: '🦑', stack: 50, cat: '食物', desc: '在漁港海釣取得。烤魷魚或煮海鮮湯都好吃。', use: { food: 8, hp: -6 } },
  grouper: { name: '石斑魚', icon: fish('#d8a06a', '#9a5a34', '<circle cx="13" cy="9" r="1" fill="#5a2f1a"/><circle cx="17" cy="13" r="1" fill="#5a2f1a"/><circle cx="12" cy="15" r="1" fill="#5a2f1a"/>'), stack: 50, cat: '食物', desc: '在漁港海釣取得，清蒸最補。', use: { food: 10, hp: -6 } },
  tuna: { name: '黑鮪魚', icon: fish('#c8d0da', '#26344c', '<path d="M14 4l3-4 1 5z" fill="#e0b84a"/>'), stack: 50, cat: '食物', desc: '稀有海魚。做成生魚片，或高價賣給漁販。', use: { food: 14, hp: -4 } },
  lanternfish: { name: '燈籠魚', icon: fish('#3a3f5c', '#232743', '<path d="M8 6C8 0 3 0 3 3" fill="none" stroke="#8a90b0"/><circle cx="3" cy="4" r="2" fill="#8fffe0"/>'), stack: 50, cat: '食物', desc: '來自深海的稀有魚，夜裡比較容易釣到。漁販願意出高價。', use: { food: 6, hp: -10 } },
  coelacanth: { name: '腔棘魚', icon: fish('#5f7fa8', '#34507a', '<path d="M12 9h1M16 11h1M13 15h1M19 13h1" stroke="#e8f0ff" stroke-width="1.6"/>'), stack: 50, cat: '食物', desc: '傳說中的活化石，非常罕見。漁販會用一大筆代幣收購。', use: { food: 10, hp: -10 } },
  grilled_squid: { name: '烤魷魚', icon: '🍡', stack: 50, cat: '食物', use: { food: 34, water: 4, hp: 10 } },
  steamed_grouper: { name: '清蒸石斑', icon: '🍽️', stack: 50, cat: '食物', desc: '廚房料理，恢復大量生命。', use: { food: 50, water: 15, hp: 40 } },
  sashimi: { name: '生魚片拼盤', icon: '🍣', stack: 50, cat: '食物', desc: '廚房料理，用黑鮪魚做的頂級美食。', use: { food: 75, water: 20, hp: 60 } },
  seafood_soup: { name: '海鮮湯', icon: '🍜', stack: 50, cat: '食物', desc: '廚房料理，又飽又解渴，冬天喝很暖。', use: { food: 60, water: 45, hp: 25, returns: 'empty_bottle' } },
  crucian: { name: '鯽魚', icon: fish('#d8d2b0', '#8f8a5a'), stack: 50, cat: '食物', desc: '水塘常見的淡水魚，刺多但味道鮮。', use: { food: 8, hp: -6 } },
  carp: { name: '鯉魚', icon: fish('#e8a04a', '#b85f2a', '<path d="M11 9q2 3 0 6M15 8q2 4 0 8" fill="none" stroke="#7a3a18"/>'), stack: 50, cat: '食物', desc: '水塘裡的大傢伙，糖醋最對味。', use: { food: 12, hp: -6 } },
  catfish: { name: '鯰魚', icon: fish('#8a8470', '#4f4a3c', '<path d="M4 14l-3 4M6 15l-2 5" stroke="#3a362c"/>'), stack: 50, cat: '食物', desc: '夜裡比較容易釣到，肉質適合下鍋。', use: { food: 12, hp: -6 } },
  trout: { name: '鱒魚', icon: fish('#d8b8a8', '#6f7f6a', '<circle cx="12" cy="8" r=".9" fill="#a8433a"/><circle cx="16" cy="10" r=".9" fill="#a8433a"/><circle cx="19" cy="13" r=".9" fill="#a8433a"/>'), stack: 50, cat: '食物', desc: '喜歡冷水，冬春比較多。煙燻後可以放很久。', use: { food: 10, hp: -6 } },
  eel: { name: '鰻魚', icon: fish('#5a5a48', '#2c2c22'), stack: 50, cat: '食物', desc: '稀有的淡水魚，夜裡才肯咬鉤。蒲燒是頂級美味。', use: { food: 10, hp: -8 } },
  river_shrimp: { name: '河蝦', icon: '🦐', stack: 50, cat: '食物', desc: '水塘邊的小蝦，一次常有好幾隻。', use: { food: 5, hp: -4 } },
  saury: { name: '秋刀魚', icon: fish('#d4dce4', '#3f5a7a'), stack: 50, cat: '食物', desc: '秋天成群靠岸，鹽烤最香。', use: { food: 8, hp: -6 } },
  octopus: { name: '章魚', icon: '🐙', stack: 50, cat: '食物', desc: '在漁港海釣取得，做成章魚燒一次就有兩份。', use: { food: 8, hp: -6 } },
  lobster: { name: '龍蝦', icon: '🦞', stack: 50, cat: '食物', desc: '稀有海鮮。漁販高價收，自己煮更划算。', use: { food: 12, hp: -6 } },
  puffer: { name: '河豚', icon: '🐡', stack: 50, cat: '食物', desc: '內臟有毒，千萬別生吃。會煮的人才知道有多鮮。', use: { food: 6, hp: -35 } },
  braised_crucian: { name: '紅燒鯽魚', icon: '🍛', stack: 50, cat: '食物', desc: '廚房料理，微辣下飯。', use: { food: 45, water: 8, hp: 16 } },
  sweet_carp: { name: '糖醋鯉魚', icon: '🍲', stack: 50, cat: '食物', desc: '廚房料理，酸酸甜甜。', use: { food: 55, water: 12, hp: 20 } },
  spirit_carp: { name: '靈鯉', icon: fish('#c8fff0', '#4fc0a8', '<path d="M11 9q2 3 0 6M15 8q2 4 0 8" fill="none" stroke="#ffffff"/>'), stack: 50, cat: '食物', desc: '修仙界魚池裡的魚，吃了幾百年靈氣。', use: { food: 14, hp: 4 } },
  iron_fish: { name: '鐵甲魚', icon: fish('#b08a5a', '#5a4632', '<path d="M10 7v9M13 6v11M16 6v11M19 7v8" stroke="#e0c48a" stroke-width="1.3"/>'), stack: 50, cat: '食物', desc: '古代戰場魚池裡的魚，鱗片像札甲。', use: { food: 12, hp: -4 } },
  bone_fish: { name: '幽骨魚', icon: fish('#3a3458', '#8a78d8', '<path d="M8 12h13M11 8v8M14 7v10M17 8v8" stroke="#ece8f4" stroke-width="1.4"/>'), stack: 50, cat: '食物', desc: '亡靈世界魚池裡的魚，看得見骨頭，卻還在游。', use: { food: 8, hp: -12 } },
  flame_fish: { name: '炎冰魚', icon: fish('#ff8a4a', '#4aa8e0', '<path d="M14 6l3 5-3 6" fill="none" stroke="#fff3c0" stroke-width="1.5"/>'), stack: 50, cat: '食物', desc: '冰與火魚池裡的魚，一半燙手、一半凍手。', use: { food: 10, hp: -8 } },
  star_koi: { name: '星辰錦鯉', icon: fish('#2a2f6a', '#ffd76a', '<circle cx="11" cy="9" r="1" fill="#fff"/><circle cx="16" cy="13" r="1.2" fill="#ffe9a0"/><circle cx="18" cy="8" r=".8" fill="#fff"/><circle cx="12" cy="15" r=".8" fill="#9fe0ff"/>'), stack: 50, cat: '食物', desc: '傳說中的魚，每個異世界都有機會遇到。身上有一整片夜空。', use: { food: 20, hp: 20 } },
  spirit_soup: { name: '靈鯉羹', icon: '🍵', stack: 50, cat: '食物', desc: '廚房料理，喝完神清氣爽。', use: { food: 60, water: 45, hp: 45, returns: 'empty_bottle' } },
  iron_grill: { name: '鐵甲魚燒', icon: '🍘', stack: 50, cat: '食物', desc: '廚房料理，外殼烤到能敲出聲音。', use: { food: 75, hp: 40 } },
  bone_broth: { name: '幽骨白湯', icon: '🍜', stack: 50, cat: '食物', desc: '廚房料理，熬到骨頭都化了。', use: { food: 65, water: 40, hp: 35, returns: 'empty_bottle' } },
  twin_platter: { name: '炎冰雙味', icon: '🍛', stack: 50, cat: '食物', desc: '廚房料理，一半燒、一半涼拌。', use: { food: 75, water: 15, hp: 40 } },
  star_feast: { name: '星辰御膳', icon: '🍱', stack: 50, cat: '食物', desc: '廚房料理，末日之後最奢侈的一餐。', use: { food: 100, water: 60, hp: 100 } },
  eel_rice: { name: '蒲燒鰻魚飯', icon: '🍱', stack: 50, cat: '食物', desc: '廚房料理，吃完全身是勁。', use: { food: 85, water: 10, hp: 45 } },
  shrimp_rice: { name: '蝦仁炒飯', icon: '🍤', stack: 50, cat: '食物', desc: '廚房料理，粒粒分明。', use: { food: 60, hp: 18 } },
  smoked_trout: { name: '煙燻鱒魚', icon: '🍢', stack: 50, cat: '食物', desc: '廚房料理，適合帶去雪地。', use: { food: 36, hp: 12 } },
  catfish_pot: { name: '麻辣鯰魚鍋', icon: '🥘', stack: 50, cat: '食物', desc: '廚房料理，又麻又辣。', use: { food: 65, water: 25, hp: 28, returns: 'empty_bottle' } },
  grilled_saury: { name: '鹽烤秋刀魚', icon: '🍡', stack: 50, cat: '食物', desc: '廚房料理，秋天的味道。', use: { food: 36, water: 4, hp: 10 } },
  takoyaki: { name: '章魚燒', icon: '🧆', stack: 50, cat: '食物', desc: '廚房料理，小心燙口。', use: { food: 38, hp: 12 } },
  lobster_feast: { name: '香草焗龍蝦', icon: '🦞', stack: 50, cat: '食物', desc: '廚房料理，末日裡最奢侈的一餐。', use: { food: 85, water: 15, hp: 60 } },
  puffer_pot: { name: '河豚火鍋', icon: '🍜', stack: 50, cat: '食物', desc: '廚房料理。毒已經處理乾淨了，大概。', use: { food: 65, water: 35, hp: 30, returns: 'empty_bottle' } },
  bait: { name: '魚餌', icon: '🪱', stack: 50, cat: '工具', desc: '放在背包裡，拋竿時自動用掉 1 個：魚更快咬鉤，稀有魚的機率加倍。' },
  cooked_fish: { name: '烤魚', icon: '🍢', stack: 50, cat: '食物', use: { food: 32, water: 5, hp: 8 } },
  // 醫療
  bandage: { name: '繃帶', icon: '🩹', stack: 50, cat: '醫療', use: { hp: 25 } },
  medkit: { name: '急救包', icon: '⛑️', stack: 50, cat: '醫療', use: { hp: 70 } },
  splint: { name: '夾板', icon: ICON.splint, stack: 50, cat: '醫療', use: { hp: 10 } },
  antidote: { name: '解毒劑', icon: ICON.antidote, stack: 50, cat: '醫療', use: { hp: 10 } },
  painkiller: { name: '止痛藥', icon: '💊', stack: 50, cat: '醫療', use: { hp: 40 } },
  adrenaline: { name: '強心針', icon: '💉', stack: 50, cat: '醫療', desc: '危急時的救命藥。', use: { hp: 130, food: 5, water: 5 } },
  // 貨幣與書籍
  serum: { name: '七號血清', icon: '🧪', stack: 50, cat: '醫療', desc: '用解藥配方製成。達成「黎明」結局後，河谷村診所才有賣。', use: { hp: 200 } },
  token: { name: '代幣', icon: '🪙', stack: 999, cat: '貨幣', desc: '在河谷村消費，或向旅行商人換貨、玩拉霸機。' },
  // 節慶活動
  candy_cane: { name: '拐杖糖', icon: '🍬', stack: 999, cat: '貨幣', desc: '聖誕節活動期間由喪屍掉落，向避難所的節慶使者兌換獎品。可以留到明年。' },
  firework: { name: '煙火筒', icon: '🎇', stack: 999, cat: '貨幣', desc: '新年活動期間由喪屍掉落，向避難所的節慶使者兌換獎品。可以留到明年。' },
  red_envelope: { name: '紅包', icon: '🧧', stack: 999, cat: '貨幣', desc: '農曆新年活動期間由喪屍掉落，向避難所的節慶使者兌換獎品。可以留到明年。' },
  reed_leaf: { name: '粽葉', icon: '🍃', stack: 999, cat: '貨幣', desc: '端午節活動期間由喪屍掉落，向避難所的節慶使者兌換獎品。可以留到明年。' },
  moon_shard: { name: '月光玉屑', icon: '🌕', stack: 999, cat: '貨幣', desc: '中秋節活動期間由喪屍掉落，向避難所的節慶使者兌換獎品。可以留到明年。' },
  pumpkin_candy: { name: '南瓜糖', icon: '🍭', stack: 999, cat: '貨幣', desc: '萬聖節活動期間由喪屍掉落，向避難所的節慶使者兌換獎品。可以留到明年。' },
  gingerbread: { name: '薑餅人', icon: '🍪', stack: 50, cat: '食物', desc: '聖誕節限定料理。', use: { food: 45, hp: 60 } },
  champagne: { name: '香檳', icon: '🍾', stack: 50, cat: '食物', desc: '新年限定料理。', use: { food: 5, water: 60, hp: 40 } },
  rice_cake: { name: '年糕', icon: '🍘', stack: 50, cat: '食物', desc: '農曆新年限定料理。', use: { food: 70, hp: 45 } },
  zongzi: { name: '粽子', icon: '🍙', stack: 50, cat: '食物', desc: '端午節限定料理。', use: { food: 80, hp: 50 } },
  mooncake: { name: '月餅', icon: '🥮', stack: 50, cat: '食物', desc: '中秋節限定料理。', use: { food: 50, water: 10, hp: 70 } },
  pumpkin_pie: { name: '南瓜派', icon: '🥧', stack: 50, cat: '食物', desc: '萬聖節限定料理。', use: { food: 60, water: 5, hp: 60 } },
  santa_hat: { name: '聖誕帽', icon: '🎅', stack: 1, cat: '防具', dur: 260, equip: 'head', armor: 11, desc: '聖誕節限定頭飾，也相當保暖。' },
  party_hat: { name: '派對高帽', icon: '🎩', stack: 1, cat: '防具', dur: 260, equip: 'head', armor: 11, desc: '新年限定頭飾，也相當保暖。' },
  tiger_hat: { name: '虎頭帽', icon: '🐯', stack: 1, cat: '防具', dur: 260, equip: 'head', armor: 11, desc: '農曆新年限定頭飾，也相當保暖。' },
  bamboo_hat: { name: '斗笠', icon: '👒', stack: 1, cat: '防具', dur: 260, equip: 'head', armor: 11, desc: '端午節限定頭飾，也相當保暖。' },
  rabbit_ears: { name: '月兔耳飾', icon: '🐰', stack: 1, cat: '防具', dur: 260, equip: 'head', armor: 11, desc: '中秋節限定頭飾，也相當保暖。' },
  pumpkin_head: { name: '南瓜頭', icon: '🎃', stack: 1, cat: '防具', dur: 260, equip: 'head', armor: 11, desc: '萬聖節限定頭飾，也相當保暖。' },
  blueprint: { name: '圖紙碎片', icon: '📜', stack: 50, cat: '材料', desc: '傳說武器的設計圖殘頁。首領必定掉落，巨屍與迷宮深層的傳送門也會取得；集滿後在工作台製作。' },
  lab_card: { name: '研究所門禁卡', icon: '🪪', stack: 50, cat: '材料', desc: '刷開研究所西側的生物實驗室。每次開門用掉一張，研究所重生後門會重新鎖上。' },
  keycard: { name: '門禁卡', icon: '💳', stack: 50, cat: '材料', desc: '軍事基地電梯的授權卡。刷一張可開放 B2，直到 B1 重生為止；B2 的特種軍械庫要再刷一張。' },
  rift_shard: { name: '異界結晶', icon: gun('<path d="M16 1l6 8-3 13h-6L10 9z" fill="#7a5cff"/><path d="M16 1l-2 9 2 12 2-12z" fill="#c9f4ff"/><path d="M10 9h12l-4 1h-4z" fill="#a98bff"/><path d="M5 12l3 4-2 6H4l-2-6zM27 11l3 4-2 7h-2l-2-6z" fill="#5fd8f0"/>'), stack: 50, cat: '材料', desc: '兩個世界的裂縫凝成的晶體。打倒異世界傳送門裡的首領必定獲得，等級愈高愈多，用來製作異次元背包與異次元儲物櫃。' },
  home_scroll: { name: '回家捲軸', icon: gun('<path d="M7 6h17v19H7z" fill="#ecdcb0"/><path d="M5 4h21v4H5zM5 23h21v4H5z" fill="#a8743a"/><path d="M10 17l6-6 6 6v5H10z" fill="#7a4fd0"/><path d="M14.500 22v-4h3v4z" fill="#ffe9a0"/>'), stack: 50, cat: '書籍', desc: '站著不動 3 秒，直接傳送回避難所。移動或被打中會中斷，捲軸不會消失。異世界、首領連戰與每週挑戰中不能用。河谷村雜貨店有賣，迷宮的寶箱偶爾會開出。', use: { home: true } },
  gene1: { name: '初級基因優化液', icon: gun('<g transform="rotate(40 16 12) translate(16 12) scale(1.45 1.05) translate(-16 -12.500)"><path d="M13 5h6v15a3 3 0 0 1-6 0z" fill="#dcecf4" opacity=".55"/><path d="M13 11h6v9a3 3 0 0 1-6 0z" fill="#2f8fe0"/><path d="M13 11h6v1.500h-6z" fill="#9fdcff"/><path d="M12 2h8v4h-8z" fill="#8a929a"/><circle cx="15" cy="17" r=".9" fill="#fff" opacity=".8"/><circle cx="17" cy="14.500" r=".7" fill="#fff" opacity=".8"/></g>'), stack: 50, cat: '醫療', desc: '喝下後選一項能力永久提升：生命、體力、攻擊或跑速，每次輪迴最多 8 瓶。醫院的管制藥櫃、研究所的標本櫃與特種軍械庫找得到。', use: { gene: 1 } },
  gene2: { name: '中級基因優化液', icon: gun('<g transform="rotate(40 16 12) translate(16 12) scale(1.45 1.05) translate(-16 -12.500)"><path d="M13 5h6v15a3 3 0 0 1-6 0z" fill="#dcecf4" opacity=".55"/><path d="M13 11h6v9a3 3 0 0 1-6 0z" fill="#8a4fe0"/><path d="M13 11h6v1.500h-6z" fill="#d8b8ff"/><path d="M12 2h8v4h-8z" fill="#7a7f88"/><circle cx="15" cy="17" r=".9" fill="#fff" opacity=".8"/><circle cx="17" cy="14.500" r=".7" fill="#fff" opacity=".8"/></g>'), stack: 50, cat: '醫療', desc: '效果是初級的 2 倍，每次輪迴最多 6 瓶。用異界結晶調製，或打倒 A 級異世界的首領取得。', use: { gene: 2 } },
  gene3: { name: '高級基因優化液', icon: gun('<g transform="rotate(40 16 12) translate(16 12) scale(1.45 1.05) translate(-16 -12.500)"><path d="M13 5h6v15a3 3 0 0 1-6 0z" fill="#dcecf4" opacity=".55"/><path d="M13 11h6v9a3 3 0 0 1-6 0z" fill="#f0a020"/><path d="M13 11h6v1.500h-6z" fill="#ffe9a0"/><path d="M12 2h8v4h-8z" fill="#c8a040"/><circle cx="15" cy="17" r=".9" fill="#fff" opacity=".8"/><circle cx="17" cy="14.500" r=".7" fill="#fff" opacity=".8"/></g>'), stack: 50, cat: '醫療', desc: '效果是初級的 3 到 4 倍，每次輪迴最多 4 瓶，還有 25% 機率讓目前的天賦提升一級。用異界結晶調製，或打倒 S 級異世界的首領取得。', use: { gene: 3 } },
  pill_spirit: { name: '回靈丹', icon: pill('#7af0d0', '#1f7f6a'), stack: 50, cat: '醫療', desc: '修仙界的丹藥，入口即化。藥效與料理的加成不能同時存在。', use: { hp: 160 } },
  pill_power: { name: '虎骨丹', icon: pill('#ffb04a', '#a8482e'), stack: 50, cat: '醫療', desc: '古代戰場的軍中秘藥，吞下去渾身發燙。藥效與料理的加成不能同時存在。', use: { hp: 60 } },
  pill_soul: { name: '還魂丹', icon: pill('#c8b0ff', '#5a3a9a'), stack: 50, cat: '醫療', desc: '亡靈世界的丹藥，吃完好像多活了幾年。藥效與料理的加成不能同時存在。', use: { hp: 60 } },
  pill_guard: { name: '龍血丹', icon: pill('#ff6a4a', '#7a1a1e'), stack: 50, cat: '醫療', desc: '冰與火世界的丹藥，皮膚會硬得像鱗片。藥效與料理的加成不能同時存在。', use: { hp: 60 } },
  hunter_badge: { name: '獵人徽章', icon: mark('#7a5a2a', 'M16 5l2.200 5 5.300.5-4 3.600 1.200 5.400-4.700-2.800-4.700 2.800 1.200-5.400-4-3.600 5.300-.5z'), stack: 999, cat: '貨幣', desc: '打倒懸賞目標的證明，向避難所的聯絡員兌換獎品。' },
  skill_book: { name: '技能書', icon: '📘', stack: 50, cat: '書籍', desc: '閱讀後獲得技能點，按 K 分配。', use: { points: 1 } },
  // 武器
  spear: { name: '木矛', icon: '🔱', stack: 1, cat: '武器', dur: 45, weapon: { dmg: 14, range: 2.5, cd: 0.7 } },
  nail_bat: { name: '釘棒', icon: '🏏', stack: 1, cat: '武器', dur: 70, weapon: { dmg: 22, range: 2.1, cd: 0.7 } },
  storm_bow: { name: '雷霆弓', twoHanded: true, icon: ICON.storm, stack: 1, cat: '武器', dur: 260, desc: '弓弦間總有電光流竄。', weapon: { dmg: 36, range: 16, cd: 0.9, ammo: 'arrow', noise: 5, legend: 'chain' } },
  blood_blade: { name: '飲血刀', icon: ICON.blade, stack: 1, cat: '武器', dur: 320, desc: '刀身的紅色擦不掉。', weapon: { dmg: 38, range: 2.4, cd: 0.5, legend: 'reap' } },
  quake_hammer: { name: '隕石錘', twoHanded: true, icon: ICON.hammer, stack: 1, cat: '武器', dur: 320, desc: '錘頭是一塊還在發燙的隕石。', weapon: { dmg: 68, range: 2.6, cd: 1, legend: 'quake' } },
  dragon_shotgun: { name: '龍息霰彈槍', twoHanded: true, icon: ICON.dragon, stack: 1, cat: '武器', dur: 240, desc: '每一發都是一道火牆。', weapon: { dmg: 20, range: 10, cd: 1, ammo: 'shell', pellets: 6, noise: 25, legend: 'inferno' } },
  frost_smg: { name: '霜噬衝鋒槍', twoHanded: true, icon: ICON.frost, stack: 1, cat: '武器', dur: 700, desc: '槍管永遠結著一層霜。', weapon: { dmg: 19, range: 13, cd: 0.12, ammo: 'ammo_9mm', noise: 18, spread: 0.1, legend: 'frost' } },
  judge_rifle: { name: '審判者', twoHanded: true, icon: ICON.judge, stack: 1, cat: '武器', dur: 260, desc: '扣下扳機之前，結果就已經決定。', weapon: { dmg: 115, range: 22, cd: 1.1, ammo: 'ammo_rifle', noise: 28, legend: 'judge' } },
  // 異世界 A、S 級傳送門限定
  azure_sword: { name: '青冥劍', icon: ICON.azure, stack: 1, cat: '武器', dur: 420, desc: '修仙界限定。出鞘時，劍氣會自己去找下一個敵人。', weapon: { dmg: 56, range: 2.6, cd: 0.46, legend: 'chain' } },
  army_halberd: { name: '破軍戟', twoHanded: true, icon: ICON.halberd, stack: 1, cat: '武器', dur: 420, desc: '古代戰場限定。每一擊都帶著千軍萬馬的重量。', weapon: { dmg: 88, range: 3.1, cd: 0.95, legend: 'quake' } },
  soul_scythe: { name: '冥王鐮', twoHanded: true, icon: ICON.scythe, stack: 1, cat: '武器', dur: 420, desc: '亡靈世界限定。收走的命，會有一部分留在你身上。', weapon: { dmg: 70, range: 2.9, cd: 0.72, legend: 'reap' } },
  dragon_lance: { name: '龍牙槍', twoHanded: true, icon: ICON.lance, stack: 1, cat: '武器', dur: 420, desc: '冰與火限定。槍尖是炎龍換下來的牙，至今沒有冷卻。', weapon: { dmg: 76, range: 3.4, cd: 0.78, legend: 'inferno' } },
  hunter_blade: { name: '獵頭刃', icon: ICON.hunter, stack: 1, cat: '武器', dur: 450, desc: '賞金獵人限定。每一道刻痕，都是一張結掉的懸賞。', weapon: { dmg: 66, range: 2.5, cd: 0.5, legend: 'reap' } },
  iron_spear: { name: '鐵矛', icon: '🔱', stack: 1, cat: '武器', dur: 120, desc: '攻擊距離很長，不讓敵人近身。', weapon: { dmg: 24, range: 2.9, cd: 0.7 } },
  mallet: { name: '大力士木槌', icon: '🔨', stack: 1, cat: '武器', dur: 260, twoHanded: true, desc: '遊樂園測力機的巨大木槌，揮得慢，但沒有任何武器比它更痛。只在遊樂園找得到。', weapon: { dmg: 78, range: 2.5, cd: 1.15 } },
  harpoon: { name: '魚叉', icon: ICON.harpoon, stack: 1, cat: '武器', dur: 260, desc: '捕鯨用的長柄魚叉，單手武器中攻擊距離最遠。只在漁港找得到。', weapon: { dmg: 40, range: 3.2, cd: 0.68 } },
  iron_sword: { name: '鐵劍', icon: '🗡️', stack: 1, cat: '武器', dur: 170, desc: '出手快，傷害穩定。', weapon: { dmg: 36, range: 2.3, cd: 0.55 } },
  iron_hammer: { name: '鐵鎚', twoHanded: true, icon: '🔨', stack: 1, cat: '武器', dur: 180, desc: '沉重緩慢，但一鎚就很痛。', weapon: { dmg: 58, range: 2.4, cd: 0.95 } },
  battle_axe: { name: '鐵戰斧', twoHanded: true, icon: '🪓', stack: 1, cat: '武器', dur: 200, desc: '能戰鬥也能砍樹，砍樹效率與鐵斧相同。', tool: { kind: 'axe', power: 2 }, weapon: { dmg: 48, range: 2.3, cd: 0.75 } },
  copper_sword: { name: '銅劍', icon: sword('#c8743a', '#ffc08a'), stack: 1, cat: '武器', dur: 120, desc: '鐵劍之前的好選擇，材料在廢棄礦坑 B1。', weapon: { dmg: 29, range: 2.2, cd: 0.55 } },
  silver_blade: { name: '銀刃', icon: sword('#d4dde4', '#ffffff'), stack: 1, cat: '武器', dur: 240, desc: '輕薄鋒利，出手比鐵劍更快。', weapon: { dmg: 39, range: 2.3, cd: 0.48 } },
  titan_sword: { name: '鈦合金劍', icon: sword('#7f92e0', '#dfe5ff'), stack: 1, cat: '武器', dur: 420, desc: '輕而堅硬，很少需要修理。', weapon: { dmg: 51, range: 2.4, cd: 0.5 } },
  meteor_sword: { name: '隕鐵大劍', twoHanded: true, icon: sword('#65568f', '#ff8a4a', 4), stack: 1, cat: '武器', dur: 600, desc: '劍身的裂紋裡還有火光，揮得慢，但範圍長、傷害高。', weapon: { dmg: 86, range: 2.9, cd: 0.82 } },
  meteor_bow: { name: '隕鐵弓', twoHanded: true, icon: gun('<path d="M9 2c12 3 12 17 0 20" fill="none" stroke="#65568f" stroke-width="3.200"/><path d="M10 3c10 3 10 15 0 18" fill="none" stroke="#ff8a4a" stroke-width="1"/><path d="M9 2v20" stroke="#dfe6ea" stroke-width=".8"/><path d="M6 12h21l-3-2.500M27 12l-3 2.500" stroke="#d9cfae" stroke-width="1.400" fill="none"/>'), stack: 1, cat: '武器', dur: 420, desc: '沒有槍聲，威力卻不輸步槍。', weapon: { dmg: 54, range: 17, cd: 0.88, ammo: 'arrow', noise: 5 } },
  machete: { name: '開山刀', icon: '🔪', stack: 1, cat: '武器', dur: 110, weapon: { dmg: 30, range: 2.1, cd: 0.55 } },
  bow: { name: '獵弓', twoHanded: true, icon: '🏹', stack: 1, cat: '武器', dur: 80, desc: '安靜，適合潛行狙殺。', weapon: { dmg: 28, range: 15, cd: 0.95, ammo: 'arrow', noise: 4 } },
  pistol: { name: '手槍', icon: ICON.pistol, stack: 1, cat: '武器', dur: 120, desc: '槍聲會引來附近的喪屍。', weapon: { dmg: 34, range: 16, cd: 0.38, ammo: 'ammo_9mm', noise: 18 } },
  plasma_rifle: { name: '電漿步槍', twoHanded: true, icon: ICON.plasma, stack: 1, cat: '武器', dur: 420, desc: '科技世界限定。扣下扳機時沒有槍聲，只有空氣燃燒的味道。', weapon: { dmg: 44, range: 15, cd: 0.42, ammo: 'energy_cell', noise: 9, legend: 'plasma' } },
  star_staff: { name: '星辰法杖', twoHanded: true, icon: ICON.staff, stack: 1, cat: '武器', dur: 420, desc: '魔法世界限定。杖頭的星星從來不是同一顆。', weapon: { dmg: 58, range: 13, cd: 0.62, ammo: 'mana_crystal', noise: 5, legend: 'arcane' } },
  shotgun: { name: '霰彈槍', twoHanded: true, icon: ICON.shotgun, stack: 1, cat: '武器', dur: 80, desc: '近距離威力驚人，槍聲極大。', weapon: { dmg: 19, range: 10, cd: 1.05, ammo: 'shell', pellets: 6, noise: 25 } },
  pipe_pistol: { name: '土製手槍', icon: ICON.pipe, stack: 1, cat: '武器', dur: 45, desc: '用廢料拼成，容易損壞，但很早就能做。', weapon: { dmg: 24, range: 11, cd: 0.8, ammo: 'scrap_shot', noise: 16, spread: 0.05 } },
  smg: { name: '衝鋒槍', twoHanded: true, icon: ICON.smg, stack: 1, cat: '武器', dur: 260, desc: '按住連射，適合對付屍潮，但很耗子彈。', weapon: { dmg: 17, range: 13, cd: 0.12, ammo: 'ammo_9mm', noise: 20, spread: 0.12 } },
  rifle: { name: '步槍', twoHanded: true, icon: ICON.rifle, stack: 1, cat: '武器', dur: 90, desc: '射程最遠、單發傷害最高。', weapon: { dmg: 90, range: 20, cd: 1.15, ammo: 'ammo_rifle', noise: 28 } },
  // 彈藥
  scrap_shot: { name: '鐵屑彈', icon: '🔹', stack: 99, cat: '彈藥' },
  ammo_rifle: { name: '步槍彈', icon: '🔶', stack: 99, cat: '彈藥' },
  arrow: { name: '箭矢', icon: '➶', stack: 99, cat: '彈藥' },
  ammo_9mm: { name: '9mm 子彈', icon: '🔸', stack: 99, cat: '彈藥' },
  grenade: { name: '手榴彈', icon: ICON.grenade, stack: 99, cat: '彈藥', desc: '投擲武器。落地後爆炸，傷害隨等級提高；太靠近也會炸傷自己。' },
  dynamite: { name: '炸藥', icon: ICON.dynamite, stack: 99, cat: '彈藥', desc: '投擲武器。炸開附近所有礦脈，不需要對應的鎬子，也能炸開封死的岩壁；巨響會引來怪物。' },
  molotov: { name: '燃燒瓶', icon: ICON.molotov, stack: 99, cat: '彈藥', desc: '投擲武器。燒出一片持續 7 秒的火海，自己走進去也會被燒。' },
  decoy: { name: '誘餌鬧鐘', icon: '⏰', stack: 99, cat: '彈藥', desc: '投擲武器。響 9 秒，把附近的喪屍引過去，正好從背後下手。' },
  cutlass: { name: '船長彎刀', icon: ICON.cutlass, stack: 1, cat: '武器', dur: 280, desc: '幽靈船長的佩刀，出手極快。只在外海孤島找得到。', weapon: { dmg: 37, range: 2.3, cd: 0.5 } },
  treasure_map: { name: '藏寶圖', icon: '🗺️', stack: 50, cat: '材料', desc: '帶到外海的孤島，小地圖會標出埋藏寶藏的位置，挖出來時用掉一張。' },
  energy_cell: { name: '能源電池', icon: '🔋', stack: 99, cat: '彈藥', desc: '電漿步槍的彈藥。在科技世界擊倒敵人時掉落。' },
  mana_crystal: { name: '魔晶', icon: '💠', stack: 99, cat: '彈藥', desc: '施放星辰法杖所需的魔力。在魔法世界擊倒敵人時掉落。' },
  shell: { name: '霰彈', icon: '🟥', stack: 99, cat: '彈藥' },
  // 寶石：效果在 shared/gem.ts
  ruby1: { name: '粗糙紅寶石', icon: gem('#e0484a', '#ff9a92', 1), stack: 99, cat: '材料', desc: '碎裂的原石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  ruby2: { name: '精緻紅寶石', icon: gem('#e0484a', '#ff9a92', 2), stack: 99, cat: '材料', desc: '打磨過的寶石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  ruby3: { name: '完美紅寶石', icon: gem('#e0484a', '#ff9a92', 3), stack: 99, cat: '材料', desc: '毫無瑕疵的寶石，在工作台鑲入打過孔的武器或防具。' },
  sapphire1: { name: '粗糙藍寶石', icon: gem('#3f7fe0', '#a4ccff', 1), stack: 99, cat: '材料', desc: '碎裂的原石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  sapphire2: { name: '精緻藍寶石', icon: gem('#3f7fe0', '#a4ccff', 2), stack: 99, cat: '材料', desc: '打磨過的寶石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  sapphire3: { name: '完美藍寶石', icon: gem('#3f7fe0', '#a4ccff', 3), stack: 99, cat: '材料', desc: '毫無瑕疵的寶石，在工作台鑲入打過孔的武器或防具。' },
  emerald1: { name: '粗糙綠寶石', icon: gem('#2fae62', '#a2f0bd', 1), stack: 99, cat: '材料', desc: '碎裂的原石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  emerald2: { name: '精緻綠寶石', icon: gem('#2fae62', '#a2f0bd', 2), stack: 99, cat: '材料', desc: '打磨過的寶石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  emerald3: { name: '完美綠寶石', icon: gem('#2fae62', '#a2f0bd', 3), stack: 99, cat: '材料', desc: '毫無瑕疵的寶石，在工作台鑲入打過孔的武器或防具。' },
  topaz1: { name: '粗糙黃玉', icon: gem('#e0a22c', '#ffe49a', 1), stack: 99, cat: '材料', desc: '碎裂的原石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  topaz2: { name: '精緻黃玉', icon: gem('#e0a22c', '#ffe49a', 2), stack: 99, cat: '材料', desc: '打磨過的寶石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  topaz3: { name: '完美黃玉', icon: gem('#e0a22c', '#ffe49a', 3), stack: 99, cat: '材料', desc: '毫無瑕疵的寶石，在工作台鑲入打過孔的武器或防具。' },
  amethyst1: { name: '粗糙紫水晶', icon: gem('#9a55d8', '#dcb4ff', 1), stack: 99, cat: '材料', desc: '碎裂的原石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  amethyst2: { name: '精緻紫水晶', icon: gem('#9a55d8', '#dcb4ff', 2), stack: 99, cat: '材料', desc: '打磨過的寶石，在工作台鑲入打過孔的武器或防具。三顆可合成高一級。' },
  amethyst3: { name: '完美紫水晶', icon: gem('#9a55d8', '#dcb4ff', 3), stack: 99, cat: '材料', desc: '毫無瑕疵的寶石，在工作台鑲入打過孔的武器或防具。' },
  // 工具（也能勉強當武器）
  hatchet: { name: '石斧', icon: '🪓', stack: 1, cat: '工具', dur: 50, tool: { kind: 'axe', power: 1 }, weapon: { dmg: 9, range: 1.9, cd: 0.75 } },
  pickaxe: { name: '石鎬', icon: '⛏️', stack: 1, cat: '工具', dur: 50, tool: { kind: 'pick', power: 1 }, weapon: { dmg: 9, range: 1.9, cd: 0.85 } },
  iron_hatchet: { name: '鐵斧', icon: '🪓', stack: 1, cat: '工具', dur: 140, tool: { kind: 'axe', power: 2 }, weapon: { dmg: 15, range: 1.9, cd: 0.7 } },
  iron_pickaxe: { name: '鐵鎬', icon: '⛏️', stack: 1, cat: '工具', dur: 140, tool: { kind: 'pick', power: 2 }, weapon: { dmg: 15, range: 1.9, cd: 0.8 } },
  steel_hatchet: { name: '精鐵斧', icon: '🪓', stack: 1, cat: '工具', dur: 340, desc: '砍樹比鐵斧更快，耐用得多。', tool: { kind: 'axe', power: 3 }, weapon: { dmg: 21, range: 1.9, cd: 0.7 } },
  titan_hatchet: { name: '鈦斧', icon: axe('#7f92e0', '#dfe5ff'), stack: 1, cat: '工具', dur: 700, desc: '砍樹最快的斧頭，非常耐用。', tool: { kind: 'axe', power: 4 }, weapon: { dmg: 27, range: 1.9, cd: 0.68 } },
  titan_pickaxe: { name: '鈦鎬', icon: pick('#7f92e0', '#dfe5ff'), stack: 1, cat: '工具', dur: 700, desc: '採礦最快的鎬子，只有它挖得動隕鐵。', tool: { kind: 'pick', power: 4 }, weapon: { dmg: 27, range: 1.9, cd: 0.78 } },
  steel_pickaxe: { name: '精鐵鎬', icon: '⛏️', stack: 1, cat: '工具', dur: 340, desc: '採礦比鐵鎬更快，耐用得多。', tool: { kind: 'pick', power: 3 }, weapon: { dmg: 21, range: 1.9, cd: 0.8 } },
  iron_rod: { name: '鐵釣竿', icon: ICON.rod, stack: 1, cat: '工具', dur: 150, equip: 'right', desc: '用法與釣竿相同，耐用得多。' },
  farm_robot: { name: '農作機器人', icon: '🤖', stack: 1, cat: '工具', desc: '在避難所按 B，從「設施」放置。會自動照顧附近的菜圃。' },
  deep_rod: { name: '深海釣竿', icon: ICON.rod, stack: 1, cat: '工具', dur: 400, equip: 'right', desc: '最好的釣竿，海釣時稀有魚的機率加倍。向漁販購買，或在漁港的船長寶箱裡找到。' },
  fishing_rod: { name: '釣竿', icon: ICON.rod, stack: 1, cat: '工具', dur: 40, equip: 'right', desc: '拿在右手，到松樹林水塘或漁港岸邊按 E 拋竿，浮標下沉時再按 E 收竿。' },
  scope: { name: '瞄準鏡', icon: '🔭', stack: 50, cat: '工具', desc: '武器配件：射程 +25%、傷害 +10%、散射減半。可裝在弓與槍械。' },
  silencer: { name: '消音器', icon: ICON.silencer, stack: 50, cat: '工具', desc: '武器配件：槍聲傳播距離 −65%。可裝在槍械。' },
  ext_mag: { name: '擴充彈匣', icon: ICON.mag, stack: 50, cat: '工具', desc: '武器配件：射擊間隔 −20%。可裝在槍械。' },
  whetstone: { name: '磨刀石', icon: '🪨', stack: 50, cat: '工具', desc: '武器配件：近戰傷害 +25%。' },
  repair_kit: { name: '維修包', icon: '🧰', stack: 50, cat: '工具', desc: '選取受損裝備後可修復 60% 耐久。' },
  flashlight: { name: '手電筒', icon: '🔦', stack: 1, cat: '工具', dur: 240, equip: 'left', light: true, desc: '拿在左手，朝你面對的方向照出一道光束，看得比火把遠，也不會燒完。' },
  egg_griffin: { name: '獅鷲蛋', icon: '🥚', stack: 50, cat: '材料', desc: '從巨鷹巢偷來的蛋，殼上有金色羽紋。放進避難所的孵化箱，24 小時後孵出獅鷲。' },
  egg_drake: { name: '幼龍蛋', icon: '🐣', stack: 50, cat: '材料', desc: '從岩龍巢偷來的蛋，摸起來燙手。放進避難所的孵化箱，24 小時後孵出幼龍。' },
  torch: { name: '火把', icon: ICON.torch, stack: 1, cat: '工具', dur: 100, equip: 'left', light: true, desc: '拿在左手，大幅擴大夜晚與洞穴的照明範圍，會慢慢燒完。' },
  // 盾牌與手套
  wood_shield: { name: '木盾', icon: '🛡️', stack: 1, cat: '防具', dur: 40, equip: 'left', block: 0.25 },
  iron_shield: { name: '鐵盾', icon: '🛡️', stack: 1, cat: '防具', dur: 110, equip: 'left', block: 0.4 },
  cloth_gloves: { name: '布手套', icon: '🧤', stack: 1, cat: '防具', dur: 60, equip: 'hands', armor: 1, grip: 0.05 },
  leather_gloves: { name: '皮手套', icon: '🧤', stack: 1, cat: '防具', dur: 120, equip: 'hands', armor: 3, grip: 0.1 },
  combat_gloves: { name: '戰鬥手套', icon: '🧤', stack: 1, cat: '防具', dur: 200, equip: 'hands', armor: 6, grip: 0.15 },
  // 防具
  cloth_cap: { name: '布帽', icon: '🧢', stack: 1, cat: '防具', dur: 60, equip: 'head', armor: 4 },
  helmet: { name: '鋼盔', icon: '🪖', stack: 1, cat: '防具', dur: 150, equip: 'head', armor: 12 },
  cloth_shirt: { name: '粗布衣', icon: '👕', stack: 1, cat: '防具', dur: 70, equip: 'body', armor: 7 },
  leather_vest: { name: '皮背心', icon: '🧥', stack: 1, cat: '防具', dur: 120, equip: 'body', armor: 15 },
  plate_vest: { name: '鐵片護甲', icon: '🦺', stack: 1, cat: '防具', dur: 200, equip: 'body', armor: 25 },
  sandals: { name: '草鞋', icon: '👡', stack: 1, cat: '防具', dur: 60, equip: 'feet', armor: 2, speed: 0.05 },
  boots: { name: '皮靴', icon: '🥾', stack: 1, cat: '防具', dur: 140, equip: 'feet', armor: 7, speed: 0.08 },
  leather_cap: { name: '皮帽', icon: '🤠', stack: 1, cat: '防具', dur: 110, equip: 'head', armor: 8 },
  steel_boots: { name: '鐵頭靴', icon: '👢', stack: 1, cat: '防具', dur: 200, equip: 'feet', armor: 11, speed: 0.05 },
  pet_vest: { name: '寵物皮甲', icon: '🦺', stack: 50, cat: '材料', desc: '在寵物面板（F）穿上，受到的傷害 −25%。' },
  pet_plate: { name: '寵物鋼甲', icon: '🛡️', stack: 50, cat: '材料', desc: '在寵物面板（F）穿上，受到的傷害 −45%。' },
  gas_mask: { name: '防毒面具', icon: '😷', stack: 1, cat: '防具', dur: 160, equip: 'head', armor: 6, desc: '戴著就不怕酸雨與沙塵暴，但會慢慢損耗。' },
  fur_cap: { name: '毛皮帽', icon: '🎩', stack: 1, cat: '防具', dur: 120, equip: 'head', armor: 5, desc: '冬天保暖用。' },
  wool_coat: { name: '羊毛大衣', icon: '🧥', stack: 1, cat: '防具', dur: 170, equip: 'body', armor: 16, desc: '非常保暖，防護也比毛皮大衣好。' },
  fur_coat: { name: '毛皮大衣', icon: '🧥', stack: 1, cat: '防具', dur: 140, equip: 'body', armor: 11, desc: '冬天保暖用，搭配帽子、手套與靴子就不怕冷。' },
  medic_cap: { name: '醫護帽', icon: '👒', stack: 1, cat: '防具', dur: 90, equip: 'head', armor: 5, desc: '在廢棄醫院尋找，或向升級後的村莊診所購買。' },
  medic_coat: { name: '醫護袍', icon: '🥼', stack: 1, cat: '防具', dur: 130, equip: 'body', armor: 12, desc: '在廢棄醫院尋找，或向升級後的村莊診所購買。' },
  medic_gloves: { name: '醫護手套', icon: '🧤', stack: 1, cat: '防具', dur: 90, equip: 'hands', armor: 2, grip: 0.08, desc: '在廢棄醫院尋找，或向升級後的村莊診所購買。' },
  medic_shoes: { name: '醫護鞋', icon: '👟', stack: 1, cat: '防具', dur: 90, equip: 'feet', armor: 4, speed: 0.12, desc: '在廢棄醫院尋找，或向升級後的村莊診所購買。' },
  headlamp: { name: '頭燈', icon: ICON.headlamp, stack: 1, cat: '防具', dur: 160, equip: 'head', armor: 6, light: true, desc: '戴在頭上照明，效果與火把相同但不會燒完，左手可以空出來。只在地鐵站找得到。' },
  sneakers: { name: '名牌跑鞋', icon: '👟', stack: 1, cat: '防具', dur: 160, equip: 'feet', armor: 5, speed: 0.2, desc: '跑得最快的鞋。只在購物中心找得到。' },
  copper_shield: { name: '銅盾', icon: shieldOf('#b8622e', '#ffb47a'), stack: 1, cat: '防具', dur: 80, equip: 'left', block: 0.32 },
  titan_shield: { name: '鈦盾', icon: shieldOf('#5f73c4', '#cfd8ff'), stack: 1, cat: '防具', dur: 340, equip: 'left', block: 0.55, desc: '格擋機率最高的盾牌。' },
  jade_crown: { name: '飛仙玉冠', icon: gun('<path d="M7 20l2-10 5 4 2-11 2 11 5-4 2 10z" fill="#8fe0c8"/><path d="M7 20h18v2H7z" fill="#e8c860"/><circle cx="16" cy="12" r="1.800" fill="#fff"/>'), stack: 1, cat: '防具', dur: 320, equip: 'head', armor: 14, desc: '用異界結晶做的頭飾，修仙界的樣式。' },
  war_plume: { name: '將軍盔纓', icon: gun('<path d="M7 21V13C7 3 25 3 25 13v8h-5v-5h-8v5z" fill="#8a5a30"/><path d="M15 7C13 3 14 0 18 0c-1 2 0 4-1 7z" fill="#d8342a"/><path d="M8 13h16v2H8z" fill="#e8c860"/>'), stack: 1, cat: '防具', dur: 320, equip: 'head', armor: 14, desc: '用異界結晶做的頭飾，古代戰場的樣式。' },
  bone_crown: { name: '亡者骨冠', icon: gun('<path d="M6 20L7 7l4 7 2-10 3 9 3-9 2 10 4-7 1 13z" fill="#ece8dc"/><path d="M6 20h20v2H6z" fill="#7a68c8"/><circle cx="16" cy="17" r="1.800" fill="#b48aff"/>'), stack: 1, cat: '防具', dur: 320, equip: 'head', armor: 14, desc: '用異界結晶做的頭飾，亡靈世界的樣式。' },
  dragon_horns: { name: '雙龍角飾', icon: gun('<path d="M12 21C6 18 4 10 7 2c1 6 4 9 8 11z" fill="#ff7a3a"/><path d="M20 21c6-3 8-11 5-19-1 6-4 9-8 11z" fill="#5ab8f0"/><path d="M10 18h12v3H10z" fill="#4a4048"/>'), stack: 1, cat: '防具', dur: 320, equip: 'head', armor: 14, desc: '用異界結晶做的頭飾，一角是火、一角是冰。' },
  polar_hood: { name: '極地毛帽', icon: helm('#e4eef4', '#6fb8d8'), stack: 1, cat: '防具', dur: 260, equip: 'head', armor: 12, desc: '雪嶺獵隊的帽子，非常保暖。' },
  polar_coat: { name: '極地大衣', icon: plate('#e4eef4', '#6fb8d8'), stack: 1, cat: '防具', dur: 340, equip: 'body', armor: 27, desc: '冰霜核心織進內襯，寒氣反而進不來。' },
  polar_gloves: { name: '極地手套', icon: glove('#e4eef4', '#6fb8d8'), stack: 1, cat: '防具', dur: 300, equip: 'hands', armor: 6, grip: 0.12, desc: '雪嶺獵隊的手套，非常保暖。' },
  polar_boots: { name: '極地雪靴', icon: boot('#e4eef4', '#6fb8d8'), stack: 1, cat: '防具', dur: 300, equip: 'feet', armor: 9, speed: 0.12, desc: '鞋底有冰爪，踩在雪上也跑得快。' },
  titan_helmet: { name: '鈦盔', icon: helm('#5f73c4', '#cfd8ff'), stack: 1, cat: '防具', dur: 320, equip: 'head', armor: 15, tough: 0.01, desc: '鈦合金防具，輕巧不拖累腳步。' },
  titan_vest: { name: '鈦甲', icon: plate('#5f73c4', '#cfd8ff'), stack: 1, cat: '防具', dur: 420, equip: 'body', armor: 34, tough: 0.01, desc: '鈦合金防具，輕巧不拖累腳步。' },
  titan_gloves: { name: '鈦護手', icon: glove('#5f73c4', '#cfd8ff'), stack: 1, cat: '防具', dur: 380, equip: 'hands', armor: 8, grip: 0.18, tough: 0.01, desc: '鈦合金防具，輕巧不拖累腳步。' },
  titan_boots: { name: '鈦靴', icon: boot('#5f73c4', '#cfd8ff'), stack: 1, cat: '防具', dur: 380, equip: 'feet', armor: 12, speed: 0.1, tough: 0.01, desc: '鈦合金防具，輕巧不拖累腳步。' },
  meteor_helmet: { name: '隕鐵盔', icon: helm('#65568f', '#ff8a4a'), stack: 1, cat: '防具', dur: 480, equip: 'head', armor: 19, tough: 0.02, desc: '隕鐵防具，摸起來永遠是溫的。' },
  meteor_vest: { name: '隕鐵重甲', icon: plate('#65568f', '#ff8a4a'), stack: 1, cat: '防具', dur: 600, equip: 'body', armor: 42, tough: 0.02, desc: '隕鐵防具，摸起來永遠是溫的。' },
  meteor_gloves: { name: '隕鐵護手', icon: glove('#65568f', '#ff8a4a'), stack: 1, cat: '防具', dur: 520, equip: 'hands', armor: 11, grip: 0.15, tough: 0.02, desc: '隕鐵防具，摸起來永遠是溫的。' },
  meteor_boots: { name: '隕鐵靴', icon: boot('#65568f', '#ff8a4a'), stack: 1, cat: '防具', dur: 520, equip: 'feet', armor: 16, speed: 0.06, tough: 0.02, desc: '隕鐵防具，摸起來永遠是溫的。' },
  riot_shield: { name: '鎮暴盾', icon: '🛡️', stack: 1, cat: '防具', dur: 220, equip: 'left', block: 0.5, desc: '警用透明盾牌。只在監獄找得到。' },
  hazmat: { name: '防護衣', icon: '🥼', stack: 1, cat: '防具', dur: 260, equip: 'body', armor: 26, desc: '密封的黃色防護衣，酸雨與沙塵暴傷不到你，也不會中毒。只在研究所找得到。' },
  swat_vest: { name: '防彈背心', icon: '🦺', stack: 1, cat: '防具', dur: 280, equip: 'body', armor: 32, desc: '特警裝備，防護最好的上衣。只在監獄找得到。' },
  small_bag: { name: '小背包', icon: '🎒', stack: 1, cat: '防具', equip: 'bag', slots: 10, desc: '增加 10 格。' },
  large_bag: { name: '中背包', icon: '🎒', stack: 1, cat: '防具', equip: 'bag', slots: 15, desc: '增加 15 格。' },
  huge_bag: { name: '大背包', icon: '🧳', stack: 1, cat: '防具', equip: 'bag', slots: 25, desc: '增加 25 格。' },
  tactical_bag: { name: '戰術背包', icon: '🪖', stack: 1, cat: '防具', equip: 'bag', slots: 30, desc: '軍規背包，增加 30 格。' },
  dimension_bag: { name: '異次元背包', icon: '🌌', stack: 1, cat: '防具', equip: 'bag', slots: 45, endless: true, desc: '增加 45 格，可堆疊的物品放進來沒有數量上限。' },
} satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEMS;
export const isItem = (id: unknown): id is ItemId => typeof id === 'string' && Object.hasOwn(ITEMS, id);
export const item = (id: string): ItemDef => {
  if (!isItem(id)) throw new Error(`未知物品：${id}`);
  return ITEMS[id];
};
/** 能用來釣魚的釣竿 */
export const isRod = (id?: string) => id === 'fishing_rod' || id === 'iron_rod' || id === 'deep_rod';
