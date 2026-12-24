import { displayMenu } from './display.ts';
import { padMenu } from './padmenu.ts';
import { soundMenu } from './sound.ts';
import { $, modal } from './ui.ts';
import type { View } from './view.ts';

/** 標題頁與存檔頁的系統設定，集合畫面、聲音與操作 */
export function settingsMenu(view: View, back: () => void) {
  const again = () => settingsMenu(view, back);
  modal(`<div class="card"><h2>⚙️ 系統設定</h2><div class="stack setlist"><button id="setview">🖥️ 畫面設定<small>視角、解析度、畫質、畫面風格</small></button><button id="setsound">🔊 聲音設定<small>音量與靜音</small></button><button id="setpad">🎮 操作與字體<small>字體大小、按鈕與慣用手</small></button><button class="main" id="setok">返回</button></div></div>`, 'title');
  $('setview').onclick = () => displayMenu(view, again, 'title');
  $('setsound').onclick = () => soundMenu(again, 'title');
  $('setpad').onclick = () => padMenu(again, false, 'title');
  $('setok').onclick = back;
}
