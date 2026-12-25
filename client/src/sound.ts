import { CHANNEL_NAME, CHANNELS, isMuted, setMuted, setVolume, sfx, SOUNDS, unlockAudio, volumeOf } from './audio.ts';
import { $, modal } from './ui.ts';

/** 聲音設定；標題與暫停選單共用 */
export function soundMenu(back: () => void, cls = '') {
  const m = modal(`<div class="card"><h2>聲音設定</h2><div class="vols">${CHANNELS.map((k) => `<label for="v-${k}">${CHANNEL_NAME[k]}<b></b></label><input type="range" id="v-${k}" min="0" max="100" step="5" value="${volumeOf(k)}">`).join('')}</div><details class="listen"><summary>試聽音效</summary>${SOUNDS.map(([t, l]) => `<h4>${t}</h4><div>${l.map(([id, n]) => `<button data-snd="${id}">${n}</button>`).join('')}</div>`).join('')}</details><div class="row"><button class="main" id="sdok">返回</button><button id="sdmute"></button></div></div>`, cls);
  const draw = () => {
    CHANNELS.forEach((k) => { m.querySelector(`label[for="v-${k}"] b`)!.textContent = volumeOf(k) ? `${volumeOf(k)}%` : '關'; });
    $('sdmute').textContent = isMuted() ? '取消靜音' : '全部靜音';
  };
  CHANNELS.forEach((k) => { const i = $<HTMLInputElement>(`v-${k}`); i.oninput = () => { setVolume(k, Number(i.value)); draw(); }; if (k === 'sfx') i.onchange = () => sfx.pick(); });
  m.querySelectorAll<HTMLElement>('[data-snd]').forEach((b) => { b.onclick = () => { unlockAudio(); (sfx[b.dataset.snd as keyof typeof sfx] as () => void)(); }; });
  $('sdmute').onclick = () => { setMuted(!isMuted()); draw(); };
  $('sdok').onclick = back;
  draw();
}
