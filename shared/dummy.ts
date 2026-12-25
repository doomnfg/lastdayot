/** 練習木樁：不會倒下，用來比較武器與技能的傷害 */
const PRE = 'dummy:';
export const dummyId = (build: number) => `${PRE}${build}`;
export const isDummy = (id: string) => id.startsWith(PRE);
/** 不是真正威脅的目標：砲塔、寵物與自動反擊都不理會 */
export const inert = (id: string) => id === 'mercy' || isDummy(id);
/** 停手幾秒後，下一擊重新開始計算 */
export const DUMMY_GAP = 4;
/** 傷害測量：從第一擊算到最後一擊 */
export class Meter {
  private from = 0; private last = -99;
  total = 0; hits = 0; top = 0;
  add(t: number, dmg: number) {
    if (t - this.last > DUMMY_GAP) { this.from = t; this.total = this.hits = this.top = 0; }
    this.last = t; this.total += dmg; this.hits++; this.top = Math.max(this.top, dmg);
  }
  /** 經過的秒數；只有一擊時以 1 秒計 */
  get sec() { return Math.max(1, this.last - this.from); }
  get dps() { return this.hits ? this.total / this.sec : 0; }
  idle(t: number) { return t - this.last; }
}
