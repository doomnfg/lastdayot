/** 捏臉：臉部選項與微調；存檔只記索引，選項只能在尾端新增。只影響樣子，不影響數值 */
export const SKINS: [string, string][] = [['自然', '#d9a97e'], ['白皙', '#f0cdb0'], ['粉潤', '#e8b598'], ['小麥', '#c8925f'], ['古銅', '#a8714a'], ['深棕', '#7d4f34'], ['黝黑', '#573626'], ['蒼白', '#d8d2c4']];
export const IRIS: [string, string][] = [['深棕', '#4a2c18'], ['墨黑', '#1c1a1c'], ['琥珀', '#b9782a'], ['湛藍', '#3f7fc4'], ['翠綠', '#3f8f5a'], ['銀灰', '#8a96a0'], ['赤紅', '#b8322c'], ['紫羅蘭', '#7a4fb0']];
export const PICKS = {
  shape: { name: '臉型', opts: ['標準', '圓臉', '鵝蛋臉', '國字臉', '長臉', '尖下巴'] },
  skin: { name: '膚色', opts: SKINS.map((x) => x[0]) },
  eyes: { name: '眼型', opts: ['標準', '大眼', '細長', '銳利', '下垂', '瞇眼'] },
  iris: { name: '眼睛顏色', opts: IRIS.map((x) => x[0]) },
  brow: { name: '眉毛', opts: ['標準', '粗眉', '細眉', '劍眉', '八字眉', '無眉'] },
  nose: { name: '鼻子', opts: ['標準', '小巧', '高挺', '寬鼻', '圓鼻'] },
  mouth: { name: '嘴巴', opts: ['標準', '微笑', '嚴肅', '厚唇', '大笑', '抿嘴'] },
  hair: { name: '髮型', opts: ['短髮', '平頭', '旁分', '瀏海短髮', '刺蝟頭', '長髮', '馬尾', '丸子頭', '捲髮', '龐克頭', '雙馬尾', '光頭', '鮑伯頭', '側馬尾', '雙麻花辮', '波浪長髮', '後梳油頭', '雙丸子頭'] },
  beard: { name: '鬍子', opts: ['無', '鬍渣', '八字鬍', '山羊鬍', '絡腮鬍', '長鬍', '捲翹鬍', '下巴細鬍', '雙辮鬍', '連鬢鬍'] },
  mark: { name: '特徵', opts: ['無', '眼鏡', '墨鏡', '刀疤', '雀斑', '腮紅', '眼罩', '戰妝', '耳環', 'OK 繃'] },
  scar: { name: '疤痕', opts: ['無', '左頰長疤', '右眼爪痕', '額頭縫線', '嘴角疤', '十字疤', '斷眉'] },
  tattoo: { name: '刺青', opts: ['無', '淚滴', '圖騰', '星星', '下巴直紋', '眼下橫線', '額印', '半臉紋'] },
  jewel: { name: '首飾', opts: ['無', '耳釘', '大耳環', '鼻環', '唇環', '額飾', '項圈', '眉環'] },
  body: { name: '體型', opts: ['標準', '女性', '健壯', '纖瘦', '圓潤'] },
} as const;
export type Pick = keyof typeof PICKS;
export const SLIDES = { wide: '臉寬', chin: '下巴', eyeSize: '眼睛大小', eyeGap: '兩眼距離', eyeY: '眼睛高低', noseSize: '鼻子大小', mouthWide: '嘴巴寬度', mouthY: '嘴巴高低' } as const;
export type Slide = keyof typeof SLIDES;
/** 微調範圍 0 到 10，5 為原樣 */
export const SLIDE_MAX = 10, SLIDE_MID = 5;
/** 沒有的欄位視為標準 */
export type Face = Partial<Record<Pick | Slide, number>>;
export const PICK_IDS = Object.keys(PICKS) as Pick[];
export const SLIDE_IDS = Object.keys(SLIDES) as Slide[];
export const pickOf = (f: Face, k: Pick) => f[k] ?? 0;
/** 微調量，-1 到 1 */
export const slideOf = (f: Face, k: Slide) => ((f[k] ?? SLIDE_MID) - SLIDE_MID) / SLIDE_MID;
export function randomFace(rnd: () => number = Math.random): Face {
  const f: Face = {};
  for (const k of PICK_IDS) f[k] = Math.floor(rnd() * PICKS[k].opts.length);
  if (rnd() < 0.6) f.beard = 0;
  if (rnd() < 0.5) f.mark = 0;
  for (const k of ['scar', 'tattoo', 'jewel'] as const) if (rnd() < 0.72) f[k] = 0;
  for (const k of SLIDE_IDS) f[k] = 2 + Math.floor(rnd() * 7);
  return f;
}
export const validFace = (x: unknown): x is Face => typeof x === 'object' && x !== null && !Array.isArray(x)
  && Object.entries(x).every(([k, v]) => Number.isInteger(v) && v >= 0 && (Object.hasOwn(PICKS, k) ? v < PICKS[k as Pick].opts.length : Object.hasOwn(SLIDES, k) && v <= SLIDE_MAX));
