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

/** 鍵盤說明對應的觸控按鈕名稱 */
const BUTTON: Record<string, string> = { K: '技能', T: '天賦', G: '職業', L: '主線', J: '成就', F: '寵物', P: '舉盾', B: '建造', M: '地圖', Q: '自動', U: '重擊', I: '背包', C: '潛行', R: '坐騎', E: '互動', Esc: '選單' };
/** 把鍵盤操作說明改寫成觸控說明 */
export function touchText(s: string): string {
  return s.replace(/（(?:按 )?(?:[BEFGHJKLMPQRTUVXYZ]|Esc|Tab)）/g, '').replace(/・空白鍵/g, '')
    .replace(/按 Z、X/g, '點技能圖示').replace(/按 V /g, '點第三個技能圖示')
    .replace(/^按住 E /, '按住「互動」').replace(/^ ?E (?=\S)/, '').replace(/・; (?=\S)/, '・點「裝水」').replace(/按 R (?=轉)/g, '點「旋轉」')
    .replace(/按 ?([A-Z]|Esc)(?![A-Za-z]) ?/g, (m, k: string) => (BUTTON[k] ? `點「${BUTTON[k]}」` : m))
    .replace(/點兩下或按右鍵/g, '點兩下').replace(/，拖曳到/g, '，按住再拖曳到').replace(/；Alt＋點擊可鎖定，防止誤丟/g, '').replace(/^可拖曳|拖曳或點兩下/g, (m) => `按住${m.replace('可', '')}`);
}

/** 兩次按下同一方向的間隔在這個毫秒數之內，視為連點 */
const DOUBLE = 300;
const DIR: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };

/**
 * 記錄目前按住的按鍵。畫面更新慢時，按下與放開可能落在同一格之內，
 * 所以放開的按鍵要等遊戲處理過一格（settle）才真正移除，短按才不會漏掉。
 */
export class Keys extends Set<string> {
  private fresh = new Set<string>();
  private up = new Set<string>();
  private tap = { dir: '', at: 0 };
  /** 連點方向鍵要求奔跑；由遊戲判斷何時結束 */
  run = false;
  /** 觸控搖桿的方向；沒有推動時為 null */
  axis: [number, number] | null = null;
  /** 鏡頭的水平旋轉角；方向鍵以畫面為準 */
  yaw = 0;
  /** 目前的移動方向：搖桿優先，其次是方向鍵 */
  move(): [number, number] {
    const [x, z] = this.raw(), s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return this.yaw ? [x * c + z * s, z * c - x * s] : [x, z];
  }
  private raw(): [number, number] {
    if (this.axis) return [...this.axis];
    const on = (a: string, b: string) => Number(this.has(a) || this.has(b));
    return [on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp')];
  }
  press(code: string, now = performance.now()) {
    const dir = DIR[code];
    if (dir) {
      if (dir === this.tap.dir && now - this.tap.at <= DOUBLE) this.run = true;
      this.tap = { dir, at: now };
    }
    this.add(code); this.fresh.add(code); this.up.delete(code);
  }
  release(code: string) { if (this.fresh.has(code)) this.up.add(code); else this.delete(code); }
  /** 這一格內剛按下 */
  hit(code: string) { return this.fresh.has(code); }
  /** 遊戲處理完一格後呼叫 */
  settle() {
    for (const c of this.up) this.delete(c);
    this.up.clear(); this.fresh.clear();
  }
  override clear() { super.clear(); this.run = false; this.axis = null; this.tap = { dir: '', at: 0 }; this.up?.clear(); this.fresh?.clear(); }
}
