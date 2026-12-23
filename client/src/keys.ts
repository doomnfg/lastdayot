/** 注音鍵盤各字母鍵對應的符號；中文輸入法有時只回報符號、不附按鍵位置 */
const ZHUYIN: Record<string, string> = { ㄇ: 'A', ㄖ: 'B', ㄏ: 'C', ㄎ: 'D', ㄍ: 'E', ㄑ: 'F', ㄕ: 'G', ㄘ: 'H', ㄛ: 'I', ㄨ: 'J', ㄜ: 'K', ㄠ: 'L', ㄩ: 'M', ㄙ: 'N', ㄟ: 'O', ㄣ: 'P', ㄆ: 'Q', ㄐ: 'R', ㄋ: 'S', ㄔ: 'T', ㄧ: 'U', ㄒ: 'V', ㄊ: 'W', ㄌ: 'X', ㄗ: 'Y', ㄈ: 'Z' };
const NAMED: Record<string, string> = { ' ': 'Space', Shift: 'ShiftLeft', Escape: 'Escape', Tab: 'Tab', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight' };
/** 實體按鍵代號；輸入法沒有提供時改由字元推算，仍無法判斷則為空字串 */
export function codeOf(e: { code: string; key: string; keyCode?: number }): string {
  if (e.code && e.code !== 'Unidentified') return e.code;
  const k = e.key ?? '', n = e.keyCode ?? 0, c = ZHUYIN[k] ?? (/^[a-z]$/i.test(k) ? k.toUpperCase() : n >= 65 && n <= 90 ? String.fromCharCode(n) : '');
  if (c) return `Key${c}`;
  return /^[0-9]$/.test(k) ? `Digit${k}` : NAMED[k] ?? '';
}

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
