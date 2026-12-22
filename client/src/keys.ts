/**
 * 記錄目前按住的按鍵。畫面更新慢時，按下與放開可能落在同一格之內，
 * 所以放開的按鍵要等遊戲處理過一格（settle）才真正移除，短按才不會漏掉。
 */
export class Keys extends Set<string> {
  private fresh = new Set<string>();
  private up = new Set<string>();
  press(code: string) { this.add(code); this.fresh.add(code); this.up.delete(code); }
  release(code: string) { if (this.fresh.has(code)) this.up.add(code); else this.delete(code); }
  /** 這一格內剛按下 */
  hit(code: string) { return this.fresh.has(code); }
  /** 遊戲處理完一格後呼叫 */
  settle() {
    for (const c of this.up) this.delete(c);
    this.up.clear(); this.fresh.clear();
  }
  override clear() { super.clear(); this.up?.clear(); this.fresh?.clear(); }
}
