import { setArt, wantArt } from './art.ts';
import { RES_NAME, RESOLUTIONS } from '../../shared/screen.ts';
import { $, modal } from './ui.ts';
import { software } from './view.ts';
import type { QualityMode, View } from './view.ts';

const QUALITY: [QualityMode, string, string][] = [['auto', '自動', '太慢時自動降低'], ['high', '高', '細緻陰影'], ['mid', '中', '一般陰影'], ['low', '低', '關閉陰影，最順暢']];
let timer = 0;

/** 畫面設定；標題與暫停選單共用 */
/** 稀有道具圖示的動態：沒有選過時跟隨系統的「減少動態效果」 */
const ANI = 'lastdawn:ani', still = matchMedia('(prefers-reduced-motion: reduce)');
const aniOn = () => { const v = document.documentElement.dataset.ani; return v ? v === 'on' : !still.matches; };
const setAni = (on: boolean) => { const v = on ? 'on' : 'off'; document.documentElement.dataset.ani = v; try { localStorage.setItem(ANI, v); } catch { /* 無法儲存時只在這次有效 */ } };
try { const v = localStorage.getItem(ANI); if (v === 'on' || v === 'off') document.documentElement.dataset.ani = v; } catch { /* 跟隨系統 */ }

export function displayMenu(view: View, back: () => void, cls = '') {
  clearInterval(timer);
  const nat = Math.round(Math.min(innerWidth, innerHeight) * devicePixelRatio);
  const m = modal(`<div class="card wide"><h2>畫面設定</h2>
    <h3>3D 解析度</h3><div class="opts">${RESOLUTIONS.map((r) => `<button data-res="${r}">${RES_NAME[r]}</button>`).join('')}</div>
    <p>數字愈大愈清晰，愈小愈順暢。你的視窗原生約 ${nat}p，選更高會讓邊緣更平滑；文字與介面永遠保持清晰。</p>
    <h3>畫質（陰影與燈光）</h3><div class="opts">${QUALITY.map(([k, n, t]) => `<button data-q="${k}">${n}<small>${t}</small></button>`).join('')}</div>
    <h3>視角</h3><div class="opts"><button data-tilt="1">45 度<small>斜角俯視</small></button><button data-tilt="0">原來的視角<small>正面俯視</small></button></div><p>立刻生效；移動方向與小地圖會跟著調整。遊戲中按住滑鼠右鍵拖曳（手機用兩指一起拖曳）可以自由轉動鏡頭，選這裡的視角會轉正。塔防與噩夢試煉使用固定視角。</p>
    <h3>畫面風格</h3><div class="opts"><button data-look="old">原本<small>明亮色塊</small></button><button data-look="new">新畫面<small>材質與暗色光影</small></button></div><p>換到下一張地圖或重新載入存檔後生效。</p>
    <h3>圖示動態</h3><div class="opts"><button data-anim="1">開啟<small>稀有道具會閃光、旋轉</small></button><button data-anim="0">關閉<small>全部靜止</small></button></div><p>沒有選過時，會跟隨系統的動畫效果設定。</p>
    <p id="dpnow"></p><div class="row"><button class="main" id="dpok">返回</button><button id="dpfull"></button></div></div>`, cls);
  const draw = () => {
    m.querySelectorAll<HTMLElement>('[data-res]').forEach((b) => b.classList.toggle('on', b.dataset.res === String(view.res)));
    m.querySelectorAll<HTMLElement>('[data-q]').forEach((b) => b.classList.toggle('on', b.dataset.q === view.mode));
    const [w, h] = view.size;
    $('dpnow').innerHTML = `目前實際輸出 <b>${w} × ${h}</b>・<b>${view.fps}</b> FPS${software ? '<br>⚠️ 這個瀏覽器目前沒有使用顯示卡，畫面由處理器繪製，會比較慢。請確認瀏覽器設定的「硬體加速」已開啟；虛擬機或遠端桌面通常沒有顯示卡可用。' : ''}`;
    $('dpfull').textContent = document.fullscreenElement ? '離開全螢幕' : '全螢幕';
  };
  m.querySelectorAll<HTMLElement>('[data-res]').forEach((b) => { b.onclick = () => { view.setRes(RESOLUTIONS.find((r) => String(r) === b.dataset.res)!); draw(); }; });
  m.querySelectorAll<HTMLElement>('[data-q]').forEach((b) => { b.onclick = () => { view.setMode(b.dataset.q as QualityMode); draw(); }; });
  const look = () => m.querySelectorAll<HTMLElement>('[data-look]').forEach((b) => b.classList.toggle('on', (b.dataset.look === 'new') === wantArt()));
  m.querySelectorAll<HTMLElement>('[data-look]').forEach((b) => { b.onclick = () => { setArt(b.dataset.look === 'new'); look(); }; }); look();
  const tilt = () => m.querySelectorAll<HTMLElement>('[data-tilt]').forEach((b) => { const on = (b.dataset.tilt === '1') === view.tilt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  m.querySelectorAll<HTMLElement>('[data-tilt]').forEach((b) => { b.onclick = () => { view.setTilt(b.dataset.tilt === '1'); tilt(); }; }); tilt();
  const ani = () => m.querySelectorAll<HTMLElement>('[data-anim]').forEach((b) => { const on = (b.dataset.anim === '1') === aniOn(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  m.querySelectorAll<HTMLElement>('[data-anim]').forEach((b) => { b.onclick = () => { setAni(b.dataset.anim === '1'); ani(); }; }); ani();
  $('dpfull').hidden = !document.fullscreenEnabled;
  $('dpfull').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        // 全螢幕時 Esc 留給遊戲選單，長按 Esc 才離開；不支援的瀏覽器維持原本行為
        await (navigator as { keyboard?: { lock?(k: string[]): Promise<void> } }).keyboard?.lock?.(['Escape']);
      }
    } catch { /* 瀏覽器拒絕時維持原狀 */ }
    if (m.isConnected && document.getElementById('dpfull')) draw();
  };
  $('dpok').onclick = back;
  timer = window.setInterval(() => { if (document.getElementById('dpnow')) draw(); else clearInterval(timer); }, 500);
  draw();
}

/** 背包右側的製作欄是否收合 */
const CRAFT = 'lastdawn:craftshut';
let shut = false;
try { shut = localStorage.getItem(CRAFT) === '1'; } catch { /* 讀不到時維持展開 */ }
export const craftShut = () => shut;
export const setCraftShut = (on: boolean) => { shut = on; try { localStorage.setItem(CRAFT, on ? '1' : '0'); } catch { /* 無法儲存時只在這次有效 */ } };
