import { modal } from './ui.ts';
import { touch } from './touch.ts';

/** 安裝到主畫面：瀏覽器支援時直接安裝，否則說明手動加入的步驟 */
interface Prompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let ready: Prompt | null = null;
const watchers = new Set<() => void>();
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ready = e as Prompt; watchers.forEach((f) => f()); });
addEventListener('appinstalled', () => { ready = null; watchers.forEach((f) => f()); });
const installed = () => matchMedia('(display-mode: fullscreen) and (hover: none), (display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function installButton(foot: HTMLElement, back: () => void) {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'install'; b.textContent = '📲 安裝';
  const show = () => { if (!b.isConnected && watchers.has(show)) { watchers.delete(show); return; } b.hidden = installed() || !(ready || touch.on); };
  foot.append(b); watchers.add(show); show();
  b.onclick = async () => {
    if (ready) { const p = ready; ready = null; await p.prompt(); await p.userChoice; show(); return; }
    const steps = isApple() ? ['點瀏覽器的「分享」按鈕（方框與向上箭頭）', '往下捲動，選「加入主畫面」', '按「加入」，之後從主畫面的圖示開啟'] : ['點瀏覽器右上角的選單（⋮）', '選「安裝應用程式」或「加到主畫面」', '按「安裝」，之後從主畫面的圖示開啟'];
    modal(`<div class="card"><h2>📲 安裝到主畫面</h2><p>安裝後會全螢幕開啟，沒有網址列，畫面更大。</p><ol class="steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol><button class="main" id="insback">返回</button></div>`, 'title').querySelector<HTMLElement>('#insback')!.onclick = back;
  };
}
