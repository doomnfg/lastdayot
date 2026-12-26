import { isBeast } from './beast.ts';
import { crewName } from './crew.ts';
import type { Worker } from './crew.ts';
import type { Building, SaveData } from './save.ts';

/** 床位：專屬的主人記在床的 by（0 為玩家，其他為同伴的 id），所以搬床會跟著走，拆掉或被打壞就自動消失 */
export const ME = 0;
type Home = Pick<SaveData, 'builds' | 'crew'>;
export const bedsIn = (s: Pick<SaveData, 'builds'>) => s.builds.filter((b) => b.t === 'bed').sort((a, b) => a.id - b.id);
export const bedNo = (s: Pick<SaveData, 'builds'>, b: Building) => bedsIn(s).indexOf(b) + 1;
export const ownBed = (s: Pick<SaveData, 'builds'>, id: number) => s.builds.find((b) => b.t === 'bed' && b.by === id) ?? null;
/** 床上的名字；沒有指定時為 null */
export const bedOwner = (s: Home, b: Building): string | null => { if (b.by === undefined) return null; if (b.by === ME) return '你'; const w = s.crew.find((x) => x.id === b.by); return w ? crewName(w.who) : null; };
/** 每位同伴有沒有床：own 專屬、share 公用床分得到、null 沒有。公用床先留一張給沒有專屬床的玩家，再依倖存者、獸人的入隊順序 */
export function bedOf(s: Home, w: Worker): 'own' | 'share' | null {
  if (ownBed(s, w.id)) return 'own';
  const free = bedsIn(s).filter((b) => b.by === undefined).length - (ownBed(s, ME) ? 0 : 1), wait = s.crew.filter((x) => !ownBed(s, x.id)), line = [...wait.filter((x) => !isBeast(x)), ...wait.filter(isBeast)];
  return line.indexOf(w) < free ? 'share' : null;
}
/** 指定一張床給某人；id 為 null 時改回公用床。對方原本有專屬床時，兩張床的主人交換。回傳結果的說明 */
export function giveBed(s: Home, b: Building, id: number | null): string {
  const no = bedNo(s, b), was = b.by, name = (n: number) => (n === ME ? '你' : crewName(s.crew.find((w) => w.id === n)!.who));
  if (id === null) { delete b.by; return `${no} 號床改成公用床`; }
  if (was === id) return `${no} 號床本來就是${name(id)}的`;
  const old = ownBed(s, id); b.by = id;
  if (old) { if (was === undefined) delete old.by; else old.by = was; }
  return was === undefined ? `${no} 號床指定給${name(id)}${old ? `，${bedNo(s, old)} 號床改成公用床` : ''}` : old ? `${name(id)}和${name(was)}交換了床位` : `${no} 號床改給${name(id)}，${name(was)}${was === ME || bedOf(s, s.crew.find((w) => w.id === was)!) ? '改睡公用床' : '暫時沒有床'}`;
}
/** 同伴離開時收回他的床 */
export function leaveBed(s: Home, id: number) { const b = ownBed(s, id); if (b) delete b.by; }
/** 倖存者入住後沒有床可睡時，讓最晚入隊的獸人把專屬床讓出來；回傳要提示玩家的文字 */
export function makeRoom(s: Home): string | null {
  const out: string[] = [];
  while (s.crew.some((w) => !isBeast(w) && !bedOf(s, w))) { const w = s.crew.filter((x) => isBeast(x) && ownBed(s, x.id)).at(-1); if (!w) break; leaveBed(s, w.id); out.push(crewName(w.who)); }
  return out.length ? `${out.join('、')}把床讓給了新來的倖存者。多蓋一張床，就能再指定一張` : null;
}
/** 面板上的床位說明 */
export function bedText(s: Home, w: Worker): string {
  const own = ownBed(s, w.id);
  return own ? `有自己的床（${bedNo(s, own)} 號）` : bedOf(s, w) ? '睡公用床' : isBeast(w) ? '沒有床（多蓋一張心情會更好）' : '沒有床（多蓋一張會更舒適）';
}
export function validBeds(s: Home): boolean {
  const by = s.builds.filter((b) => b.by !== undefined);
  return by.every((b) => b.t === 'bed' && (b.by === ME || s.crew.some((w) => w.id === b.by))) && new Set(by.map((b) => b.by)).size === by.length;
}
