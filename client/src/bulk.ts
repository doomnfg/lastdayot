import { isBig } from '../../shared/zones.ts';
import type { EnemyType } from '../../shared/zones.ts';

/** 不易擊退、暈眩減半：體型大的敵人，以及四、五星的懸賞目標 */
export const bulky = (e: { t: EnemyType; bulk?: true }) => !!e.bulk || isBig(e.t);
