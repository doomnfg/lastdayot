import { TREES } from './orchard.ts';
import type { FruitTree, NodeType } from './zones.ts';

const FRUIT_TREES = Object.keys(TREES) as FruitTree[];

/** 自動採集可以指定的素材，與對應的資源點 */
export const GATHER = {
  wood: { name: '木材', icon: '🪵', nodes: ['tree', 'branch', 'bare'] }, stone: { name: '石塊', icon: '🪨', nodes: ['rock', 'pebble'] },
  fiber: { name: '植物纖維', icon: '🌾', nodes: ['grass'] }, food: { name: '水果與蘑菇', icon: '🍎', nodes: ['bush', 'mushroom', ...FRUIT_TREES] },
  iron: { name: '鐵礦', icon: '🟠', nodes: ['iron'] }, copper: { name: '銅礦', icon: '🟤', nodes: ['copper'] }, silver: { name: '銀礦', icon: '⚪', nodes: ['silver'] },
  titan: { name: '鈦礦', icon: '🔷', nodes: ['titan'] }, meteor: { name: '隕鐵礦', icon: '☄️', nodes: ['meteor'] },
} satisfies Record<string, { name: string; icon: string; nodes: NodeType[] }>;
export type GatherId = keyof typeof GATHER;
export const GATHER_IDS = Object.keys(GATHER) as GatherId[];
/** 是否要採這種資源點；沒有指定時全部都採 */
export const wants = (only: GatherId[] | undefined, t: NodeType) => !only?.length || only.some((id) => (GATHER[id].nodes as NodeType[]).includes(t));
/** 勾選或取消一種素材；全部取消或全選都等於不限制 */
export function toggleGather(only: GatherId[] | undefined, id: GatherId): GatherId[] | undefined {
  const list = only?.length ? only.includes(id) ? only.filter((x) => x !== id) : [...only, id] : [id];
  return list.length && list.length < GATHER_IDS.length ? list : undefined;
}
export const gatherText = (only: GatherId[] | undefined) => (only?.length ? only.map((id) => GATHER[id].name).join('、') : '全部素材');
export const validGather = (x: unknown) => Array.isArray(x) && x.length > 0 && x.length < GATHER_IDS.length && new Set(x).size === x.length && x.every((id) => typeof id === 'string' && Object.hasOwn(GATHER, id));
