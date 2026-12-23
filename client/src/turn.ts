import { facing } from './pad.ts';
import { touch } from './touch.ts';
import { modal } from './ui.ts';

/** 手機畫面方向：瀏覽器能鎖定時直接轉向，否則說明怎麼關閉手機的方向鎖定 */
type Lockable = ScreenOrientation & { lock?(o: 'landscape' | 'portrait'): Promise<void> };
const KEY = 'turn', orient = () => screen.orientation as Lockable | undefined;
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const keep = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* 無法儲存時只影響下次開啟 */ } };

async function lock(to: 'l' | 'p') {
  const o = orient(), way = to === 'l' ? 'landscape' : 'portrait';
  if (!o?.lock) return false;
  try { await o.lock(way); return true; } catch { /* 多數瀏覽器要先進入全螢幕才能鎖定 */ }
  const had = !!document.fullscreenElement;
  try {
    if (!had) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await o.lock(way); return true;
  } catch {
    if (!had && document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    return false;
  }
}

export const turnName = () => (facing() === 'l' ? '轉成直向' : '轉成橫向');
/** 轉到另一個方向；done 在成功後呼叫，back 是說明視窗的返回 */
export async function turnScreen(done: () => void, back: () => void) {
  const to = facing() === 'l' ? 'p' : 'l';
  if (await lock(to)) { keep(to); return done(); }
  const way = to === 'l' ? '橫' : '直';
  modal(`<div class="card"><h2>📱 ${way}向模式</h2><p>這個瀏覽器不能由遊戲轉向，請改用手機本身的設定。畫面會自動換成${way}向版面。</p><ol class="steps"><li>打開手機的控制中心或快速設定</li><li>關閉「直向鎖定」，或開啟「自動旋轉」</li><li>把手機轉${way}</li></ol><button class="main" id="turnok">返回</button></div>`, 'title').querySelector<HTMLElement>('#turnok')!.onclick = back;
}

/** 標題頁的方向按鈕，只在觸控裝置出現 */
export function turnButton(foot: HTMLElement, back: () => void) {
  if (!touch.on) return;
  const b = document.createElement('button'), draw = () => { if (b.isConnected) b.textContent = `🔄 ${turnName()}`; else removeEventListener('resize', draw); };
  b.type = 'button'; b.id = 'turn'; foot.append(b); draw(); addEventListener('resize', draw);
  b.onclick = () => void turnScreen(() => setTimeout(draw, 300), back);
}

/** 上次選過方向時，這次開啟後的第一下觸控就套用；只試一次，之後離開全螢幕不會再被拉回來 */
export function initTurn() {
  const to = saved();
  if (to !== 'l' && to !== 'p') return;
  addEventListener('click', () => { if (touch.on && facing() !== to) void lock(to); }, { once: true, capture: true });
}
