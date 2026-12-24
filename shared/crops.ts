/** 作物適合的季節：0 春、1 夏、2 秋、3 冬。適合時長得快，不受冬天減速影響 */
export interface Crop { /** 適合的季節；空白代表四季都一樣 */ good: number[]; color: string }
export const CROPS: Record<string, Crop> = {
  'garden:carrot': { good: [], color: '#e8862e' },
  'garden:corn': { good: [1], color: '#f0c93a' },
  'garden:tomato': { good: [0, 1], color: '#d8402e' },
  'garden:potato': { good: [2, 3], color: '#b98a55' },
  'garden:wheat': { good: [0, 2], color: '#e0bf5a' },
  'garden:rice': { good: [1, 2], color: '#d8d08a' },
  'garden:cabbage': { good: [2, 3], color: '#a8d890' },
  'garden:pumpkin': { good: [2], color: '#e07a2a' },
  'garden:strawberry': { good: [3, 0], color: '#e0344a' },
  'garden:chili': { good: [1], color: '#d8281e' },
  'garden:herb': { good: [0, 2], color: '#7fd0a0' },
};
export const CROP_BOOST = 1.5;
export const isCrop = (id: unknown): id is string => typeof id === 'string' && Object.hasOwn(CROPS, id);
/** 本季的生長速度；grow 為季節的基本速度 */
export const cropRate = (id: string, season: number, grow: number) => (CROPS[id]?.good.includes(season) ? Math.max(1, grow) * CROP_BOOST : grow);
export const seasonText = (id: string) => (CROPS[id]?.good.length ? `適合${CROPS[id].good.map((i) => '春夏秋冬'[i]).join('、')}季（生長 ×${CROP_BOOST}）` : '四季都能種');
