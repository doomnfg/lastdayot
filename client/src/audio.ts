// 以 WebAudio 即時合成音效，不需要音檔
let ctx: AudioContext | null = null;
let muted = localStorage.getItem('lastdawn:mute') === '1';
export const isMuted = () => muted;
export const setMuted = (m: boolean) => { muted = m; store('mute', m ? '1' : '0'); apply(); };
/** 三個獨立音量，0–100 */
export const CHANNELS = ['sfx', 'music', 'amb'] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_NAME: Record<Channel, string> = { sfx: '音效', music: '背景音樂', amb: '環境音（雨、風、蟲鳴）' };
const saved = (k: Channel, def: number) => { const v = localStorage.getItem(`lastdawn:vol:${k}`), n = Number(v); return v !== null && n >= 0 && n <= 100 ? n : def; };
const store = (k: string, v: string) => { try { localStorage.setItem(`lastdawn:${k}`, v); } catch { /* 無法儲存時只在這次有效 */ } };
const volumes: Record<Channel, number> = { sfx: saved('sfx', 100), music: saved('music', 60), amb: saved('amb', 70) };
let buses: Record<Channel, GainNode> | null = null;
const apply = () => { if (ctx && buses) for (const k of CHANNELS) buses[k].gain.setTargetAtTime(muted ? 0 : volumes[k] / 100, ctx.currentTime, 0.03); };
export const volumeOf = (k: Channel) => volumes[k];
export const setVolume = (k: Channel, v: number) => { volumes[k] = v; store(`vol:${k}`, String(v)); apply(); };
export const audioNow = () => ctx;
export const musicBus = () => buses?.music;
export const ambBus = () => buses?.amb;
/** 三個音量接到同一個限幅器，同時很多聲音也不會破音；音效另外送一點回音 */
function wire(c: BaseAudioContext): Record<Channel, GainNode> {
  const lim = c.createDynamicsCompressor(), bus = () => { const g = c.createGain(); g.gain.value = 0; g.connect(lim); return g; };
  lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.14; lim.knee.value = 6; lim.connect(c.destination);
  const all = { sfx: bus(), music: bus(), amb: bus() }, d = c.createDelay(0.5), fb = c.createGain(), lp = c.createBiquadFilter();
  echo = c.createGain(); echo.gain.value = 0.3; d.delayTime.value = 0.15; fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2600;
  echo.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(all.sfx);
  pulses.clear(); hiss = null;
  return all;
}
let echo: GainNode | null = null;
export const unlockAudio = () => {
  if (!ctx) {
    ctx = new AudioContext();
    buses = wire(ctx); apply();
  }
  void ctx.resume();
};
/** 瀏覽器要等玩家操作過才准播放聲音。從哪個畫面進遊戲都一樣，被來電等中斷後也會在下一次操作時恢復 */
for (const k of ['pointerup', 'click', 'keydown']) document.addEventListener(k, unlockAudio, { capture: true, passive: true });
/** 切到別的分頁時安靜下來 */
document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx?.suspend(); else void ctx?.resume(); });

// ---- 合成 ----
type Wave = OscillatorType | 'p12' | 'p25';
interface Opt { /** 起音秒數 */ a?: number; /** 維持不衰減的秒數 */ hold?: number; /** 送往回音的比例 */ wet?: number; /** 抖音：[次數/秒, 音分] */ vib?: [number, number] }
/** 掌機風格的窄脈衝波 */
const pulses = new Map<string, PeriodicWave>();
function pulse(c: BaseAudioContext, w: 'p12' | 'p25') {
  let p = pulses.get(w);
  if (!p) { const duty = w === 'p12' ? 0.125 : 0.25, n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) re[i] = 2 * Math.sin(Math.PI * i * duty) / (Math.PI * i); p = c.createPeriodicWave(re, im); pulses.set(w, p); }
  return p;
}
/** 目前這個音效的去處、音高倍率 */
let out: AudioNode | null = null, pitch = 1;
const send = (g: AudioNode, wet = 0) => { g.connect(out ?? buses!.sfx); if (wet && echo) { const k = ctx!.createGain(); k.gain.value = wet; g.connect(k).connect(echo); } };
function tone(type: Wave, f0: number, f1: number, dur: number, vol: number, delay = 0, o: Opt = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, osc = ctx.createOscillator(), g = ctx.createGain(), a = o.a ?? 0.003, hold = Math.min(o.hold ?? 0, dur * 0.8);
  if (type === 'p12' || type === 'p25') osc.setPeriodicWave(pulse(ctx, type)); else osc.type = type;
  osc.frequency.setValueAtTime(f0 * pitch, t);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pitch), t + dur);
  if (o.vib) { const l = ctx.createOscillator(), k = ctx.createGain(); l.frequency.value = o.vib[0]; k.gain.value = o.vib[1]; l.connect(k).connect(osc.detune); l.start(t); l.stop(t + dur); }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a);
  if (hold) g.gain.setValueAtTime(vol, t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + hold + 0.01));
  osc.connect(g); send(g, o.wet); osc.start(t); osc.stop(t + dur + 0.02);
}
let hiss: AudioBuffer | null = null;
/** 雜訊：由 freq 掃到 to；band 為帶通，聽起來像風聲或金屬 */
function noise(dur: number, vol: number, freq: number, delay = 0, to = freq, kind: BiquadFilterType = 'lowpass', o: Opt = {}) {
  if (!ctx) return;
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), a = o.a ?? 0.002;
  s.buffer = hiss; s.loop = true; f.type = kind; f.Q.value = kind === 'bandpass' ? 1.4 : 0.7; f.frequency.setValueAtTime(freq * pitch, t); if (to !== freq) f.frequency.exponentialRampToValueAtTime(Math.max(30, to * pitch), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + 0.01));
  s.connect(f).connect(g); send(g, o.wet); s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.02);
}
/** 依半音排出一段短旋律；0 為 C5 */
const hz = (n: number) => 523.25 * 2 ** (n / 12);
const tune = (w: Wave, notes: (number | null)[], step: number, vol: number, len = step * 1.6, delay = 0, o: Opt = {}) => notes.forEach((n, i) => { if (n !== null) tone(w, hz(n), hz(n), len, vol, delay + i * step, o); });
const chord = (w: Wave, notes: number[], dur: number, vol: number, delay = 0, o: Opt = {}) => notes.forEach((n) => tone(w, hz(n), hz(n), dur, vol, delay, o));
/** 得到重要東西時讓配樂退到後面 */
let duckAt = 0;
function duck(sec: number) {
  if (!ctx || !buses || muted) return;
  const g = buses.music.gain, t = ctx.currentTime, v = volumes.music / 100; if (t + sec < duckAt) return; duckAt = t + sec;
  g.cancelScheduledValues(t); g.setTargetAtTime(v * 0.25, t, 0.05); g.setTargetAtTime(v, t + sec, 0.4);
}

const raw = {
  // ---- 介面 ----
  tick: () => tone('p25', 1250, 1250, 0.035, 0.1),
  open: () => tune('p25', [7, 14], 0.045, 0.05, 0.07),
  close: () => tune('p25', [14, 7], 0.045, 0.045, 0.07),
  grab: () => tone('triangle', 520, 780, 0.06, 0.2),
  drop: () => { tone('triangle', 420, 250, 0.07, 0.16); noise(0.03, 0.08, 1800); },
  pick: () => tune('p25', [12, 19], 0.035, 0.055, 0.06),
  error: () => { tone('p12', 185, 180, 0.09, 0.09); tone('p12', 139, 134, 0.14, 0.09, 0.1); },
  pause: () => tune('p25', [19, 14, 19], 0.06, 0.05, 0.08),
  // ---- 收穫 ----
  coin: () => { tone('p25', hz(16), hz(16), 0.05, 0.06); tone('p25', hz(23), hz(23), 0.28, 0.06, 0.05, { wet: 0.3 }); },
  chest: () => { noise(0.12, 0.2, 700); tone('sawtooth', 95, 150, 0.22, 0.06, 0.02); tune('triangle', [0, 4, 9, 14], 0.07, 0.1, 0.16, 0.2, { wet: 0.4 }); },
  loot: () => { tone('triangle', 380, 620, 0.07, 0.18); noise(0.04, 0.09, 2200); },
  rare: () => { duck(1.1); tune('p25', [2, 6, 9, 14], 0.07, 0.07, 0.12, 0, { wet: 0.4 }); chord('triangle', [2, 6, 9, 18], 0.7, 0.07, 0.3, { hold: 0.2, wet: 0.5 }); },
  fanfare: () => { duck(1.8); tune('p25', [-5, 0, 2, 7], 0.11, 0.07, 0.16, 0, { wet: 0.3 }); chord('p25', [4, 9, 12], 0.8, 0.045, 0.46, { hold: 0.35, wet: 0.5, vib: [6, 8] }); tone('triangle', hz(-24), hz(-24), 0.8, 0.16, 0.46, { hold: 0.3 }); },
  secret: () => tune('triangle', [0, 3, 6, 10, 13, 18], 0.075, 0.11, 0.2, 0, { wet: 0.7 }),
  level: () => { duck(1.5); tune('p25', [0, 7, 4, 11, 7, 16], 0.075, 0.065, 0.12, 0, { wet: 0.3 }); chord('triangle', [4, 11, 19], 0.6, 0.08, 0.45, { hold: 0.2, wet: 0.5 }); },
  quest: () => { tune('p25', [7, 7, 14], 0.09, 0.06, 0.12, 0, { wet: 0.3 }); tone('triangle', hz(11), hz(11), 0.35, 0.09, 0.27, { hold: 0.1, wet: 0.4 }); },
  goal: () => tune('triangle', [9, 14, 21], 0.06, 0.1, 0.15, 0, { wet: 0.4 }),
  buy: () => { noise(0.05, 0.16, 6000, 0, 6000, 'highpass'); tone('p25', hz(21), hz(21), 0.09, 0.05, 0.03); tone('p25', hz(26), hz(26), 0.24, 0.05, 0.1, { wet: 0.3 }); },
  forge: () => { [0, 0.16, 0.32].forEach((t, i) => { noise(0.05, 0.2, 5000, t, 5000, 'bandpass'); tone('p12', 1450 + i * 220, 1400 + i * 220, 0.16, 0.05, t); }); tune('triangle', [12, 19, 24], 0.06, 0.09, 0.25, 0.48, { wet: 0.5 }); },
  magic: () => { tune('sine', [12, 16, 19, 23, 28, 31], 0.05, 0.07, 0.3, 0, { wet: 0.7 }); noise(0.5, 0.05, 3000, 0, 9000, 'bandpass', { a: 0.1 }); },
  // ---- 動作 ----
  step: () => { noise(0.07, 0.3, 850); tone('sine', 110, 65, 0.05, 0.05); },
  stepstone: () => { noise(0.045, 0.16, 2300, 0, 2300, 'bandpass'); tone('sine', 170, 90, 0.05, 0.09); },
  stepwood: () => { tone('triangle', 190, 110, 0.06, 0.12); noise(0.04, 0.09, 900); },
  stepsnow: () => noise(0.1, 0.13, 3400, 0, 1400, 'bandpass', { a: 0.02 }),
  roll: () => noise(0.24, 0.17, 500, 0, 1700, 'bandpass', { a: 0.06 }),
  swing: () => noise(0.12, 0.2, 700, 0, 2600, 'bandpass', { a: 0.03 }),
  slash: () => { noise(0.13, 0.24, 1600, 0, 5200, 'bandpass', { a: 0.02 }); tone('p12', 1900, 900, 0.07, 0.018); },
  heft: () => { noise(0.22, 0.26, 260, 0, 1100, 'bandpass', { a: 0.07 }); tone('sine', 120, 70, 0.18, 0.1); },
  poke: () => { noise(0.1, 0.3, 2200, 0, 3800, 'bandpass', { a: 0.01 }); tone('triangle', 700, 1100, 0.06, 0.07); },
  charged: () => tune('p25', [12, 19, 24], 0.035, 0.055, 0.1, 0, { wet: 0.3 }),
  heavy: () => { noise(0.3, 0.32, 300, 0, 1500, 'bandpass', { a: 0.05 }); tone('p12', 900, 180, 0.22, 0.06); tone('sine', 160, 50, 0.25, 0.22, 0.05); },
  chop: () => { noise(0.07, 0.3, 1100); tone('triangle', 230, 95, 0.09, 0.26); },
  mine: () => { noise(0.05, 0.2, 5200, 0, 5200, 'highpass'); tone('p12', 1300, 1180, 0.09, 0.05); tone('triangle', 260, 140, 0.05, 0.12); },
  block: () => { tone('p12', 980, 960, 0.2, 0.07, 0, { wet: 0.3 }); tone('p12', 1470, 1440, 0.14, 0.04); noise(0.05, 0.22, 4000, 0, 4000, 'highpass'); },
  dodge: () => { noise(0.16, 0.14, 1800, 0, 6000, 'bandpass', { a: 0.04 }); tune('sine', [19, 26], 0.05, 0.1, 0.2, 0.03, { wet: 0.6 }); },
  // ---- 命中 ----
  hit: () => { noise(0.06, 0.34, 1300); tone('p25', 260, 75, 0.09, 0.13); },
  thud: () => { noise(0.09, 0.4, 480); tone('sine', 170, 48, 0.16, 0.36); },
  crit: () => { noise(0.08, 0.38, 2600); tone('p12', 620, 140, 0.13, 0.12); tone('p25', 1240, 1860, 0.1, 0.05, 0.03, { wet: 0.3 }); },
  down: () => { tone('p25', 420, 90, 0.2, 0.09); noise(0.18, 0.2, 900, 0.05, 250); },
  hurt: () => { tone('p25', 340, 120, 0.17, 0.15); noise(0.09, 0.28, 700); },
  beep: () => { tone('sine', 740, 740, 0.07, 0.09); tone('sine', 740, 740, 0.07, 0.07, 0.13); },
  crack: () => { [0, 0.03, 0.07].forEach((t) => noise(0.05, 0.28, 2400, t, 900, 'bandpass')); tone('triangle', 200, 70, 0.14, 0.22); },
  // ---- 武器 ----
  shot: () => { noise(0.2, 0.5, 3600, 0, 500); tone('p25', 240, 45, 0.12, 0.22); },
  shotgun: () => { noise(0.36, 0.6, 2600, 0, 260); tone('sine', 150, 34, 0.26, 0.42); noise(0.05, 0.14, 3200, 0.34, 3200, 'bandpass'); noise(0.05, 0.14, 2300, 0.43, 2300, 'bandpass'); },
  smg: () => { noise(0.08, 0.34, 4200, 0, 900); tone('p25', 310, 90, 0.05, 0.12); },
  rifle: () => { noise(0.42, 0.55, 5000, 0, 320, 'lowpass', { wet: 0.4 }); tone('sine', 190, 38, 0.24, 0.36); },
  frost: () => { tune('sine', [31, 26, 33], 0.04, 0.07, 0.18, 0, { wet: 0.6 }); noise(0.28, 0.12, 7000, 0, 3200, 'highpass'); },
  stopclock: () => { [0, 0.16, 0.36, 0.62].forEach((t) => { tone('p12', 1500, 1450, 0.04, 0.07, t); }); tone('sine', 520, 60, 1.1, 0.16, 0.1, { wet: 0.6 }); noise(0.9, 0.08, 4000, 0, 300, 'lowpass'); },
  zap: () => { tone('sawtooth', 1700, 240, 0.16, 0.08); tone('p12', 2500, 420, 0.13, 0.05, 0.01, { wet: 0.4 }); },
  turret: () => { noise(0.07, 0.3, 3200, 0, 900); tone('p25', 260, 110, 0.06, 0.09); },
  bow: () => { tone('triangle', 190, 520, 0.05, 0.14); noise(0.12, 0.16, 2600, 0.03, 900, 'bandpass'); },
  boom: () => { noise(0.75, 0.6, 1400, 0, 70, 'lowpass', { wet: 0.4 }); tone('sine', 130, 26, 0.6, 0.5); },
  // ---- 怪物與動物 ----
  groan: () => tone('sawtooth', 105, 62, 0.6, 0.06, 0, { a: 0.09, vib: [7, 60] }),
  snort: () => { noise(0.18, 0.25, 700); tone('sawtooth', 130, 75, 0.22, 0.12); },
  howl: () => { tone('triangle', 330, 620, 0.35, 0.1, 0, { a: 0.06, wet: 0.5 }); tone('triangle', 620, 400, 0.8, 0.1, 0.33, { wet: 0.5, vib: [5, 25] }); },
  flame: () => { noise(0.45, 0.24, 500, 0, 1800, 'bandpass'); noise(0.3, 0.14, 300, 0.05); },
  roar: () => { tone('sawtooth', 130, 46, 1.1, 0.2, 0, { a: 0.06, vib: [22, 90] }); noise(0.8, 0.32, 700, 0, 200, 'lowpass', { a: 0.05, wet: 0.3 }); },
  scream: () => { tone('sawtooth', 700, 1500, 0.9, 0.12, 0, { vib: [18, 70] }); tone('square', 930, 1750, 0.8, 0.045, 0.05); noise(0.6, 0.15, 5000); },
  bark: () => { tone('sawtooth', 420, 180, 0.09, 0.12); noise(0.06, 0.12, 1600); tone('sawtooth', 390, 170, 0.09, 0.09, 0.15); },
  neigh: () => { tone('sawtooth', 900, 520, 0.55, 0.07, 0, { a: 0.03, vib: [15, 110], wet: 0.3 }); noise(0.2, 0.12, 900, 0.5); },
  gallop: () => { [0, 0.07, 0.17].forEach((t, i) => { noise(0.04, 0.12, 700, t); tone('sine', 140 - i * 12, 70, 0.05, 0.13, t); }); },
  // ---- 場面 ----
  horn: () => { tone('sawtooth', 110, 108, 1.4, 0.13, 0, { a: 0.08, hold: 0.8, wet: 0.4 }); tone('sawtooth', 165, 162, 1.3, 0.08, 0.1, { a: 0.08, hold: 0.7 }); },
  boss: () => { duck(2); [0, 0.34, 0.68].forEach((t, i) => { chord('sawtooth', [-24, -18 + i, -12], 0.3, 0.075, t, { hold: 0.15, wet: 0.3 }); tone('sine', 90, 34, 0.28, 0.38, t); }); tone('sawtooth', hz(-23), hz(-25), 0.9, 0.13, 1.02, { hold: 0.4, wet: 0.5, vib: [6, 20] }); },
  victory: () => { duck(2.4); tune('p25', [2, 2, 9, 6, 14], 0.12, 0.07, 0.17, 0, { wet: 0.3 }); tune('triangle', [-22, -22, -15, -18, -10], 0.12, 0.13, 0.17); chord('p25', [6, 9, 14, 18], 1, 0.04, 0.6, { hold: 0.45, wet: 0.5, vib: [6, 8] }); tone('triangle', hz(-22), hz(-22), 1, 0.17, 0.6, { hold: 0.45 }); },
  death: () => { duck(2.4); tune('p25', [12, 11, 8, 5, 3], 0.15, 0.06, 0.24, 0, { wet: 0.3 }); tone('triangle', hz(0), hz(-12), 0.9, 0.12, 0.78, { wet: 0.5, vib: [5, 40] }); },
  revive: () => { duck(1.5); tune('sine', [-12, -5, 0, 4, 7, 12, 16, 19], 0.07, 0.09, 0.3, 0, { wet: 0.7 }); },
  warn: () => [0, 0.2].forEach((t) => tone('p12', 660, 640, 0.13, 0.08, t, { hold: 0.05 })),
  thunder: () => { noise(1.1, 0.5, 900, 0, 90, 'lowpass', { wet: 0.4 }); tone('sawtooth', 90, 30, 0.8, 0.14); },
  weather: () => tune('sine', [7, 12, 9], 0.14, 0.06, 0.4, 0, { wet: 0.6 }),
  portal: () => { tone('sine', 180, 900, 0.9, 0.11, 0, { a: 0.1, vib: [9, 90], wet: 0.6 }); tone('triangle', 270, 1350, 0.9, 0.05, 0.06, { a: 0.1, vib: [11, 90], wet: 0.6 }); },
  stairs: () => [0, 0.11, 0.22, 0.33].forEach((t, i) => tone('p25', hz(7 - i * 3), hz(5 - i * 3), 0.07, 0.05, t)),
  // ---- 設施 ----
  craft: () => { noise(0.04, 0.14, 2600); tune('triangle', [4, 11], 0.07, 0.13, 0.12, 0.03); },
  build: () => { [0, 0.09].forEach((t) => { noise(0.05, 0.26, 1500, t); tone('triangle', 290, 170, 0.07, 0.2, t); }); },
  door: () => { noise(0.07, 0.12, 800); tone('triangle', 170, 115, 0.13, 0.09, 0.03); },
  unlock: () => { [0, 0.07].forEach((t, i) => { noise(0.03, 0.2, 4200, t, 4200, 'bandpass'); tone('p12', 900 + i * 380, 880 + i * 380, 0.05, 0.05, t); }); tone('triangle', 130, 190, 0.3, 0.12, 0.16); tune('triangle', [7, 14], 0.07, 0.08, 0.2, 0.3, { wet: 0.4 }); },
  break: () => { noise(0.2, 0.3, 2400, 0, 500); tone('p25', 330, 80, 0.16, 0.1); noise(0.06, 0.12, 5000, 0.08, 5000, 'highpass'); },
  lift: () => { tone('sine', 880, 880, 0.25, 0.1, 0, { wet: 0.3 }); tone('sawtooth', 70, 95, 1, 0.09, 0.2, { a: 0.1 }); tone('sine', 660, 660, 0.3, 0.1, 1.1, { wet: 0.3 }); },
  belt: () => { noise(0.18, 0.035, 500, 0, 900, 'bandpass', { a: 0.05 }); tone('triangle', 210, 190, 0.04, 0.03, 0.1); },
  splash: () => { noise(0.24, 0.24, 1800, 0, 600, 'bandpass'); tone('sine', 420, 160, 0.16, 0.09); tone('sine', 700, 1100, 0.07, 0.05, 0.14); },
  bite: () => { tone('sine', 900, 500, 0.07, 0.14); noise(0.14, 0.2, 1600, 0.05, 700, 'bandpass'); },
  eat: () => { [0, 0.11].forEach((t) => noise(0.05, 0.22, 1300, t, 800, 'bandpass')); tone('sine', 300, 420, 0.1, 0.09, 0.2); },
  heal: () => tune('sine', [7, 12, 16, 19], 0.06, 0.09, 0.22, 0, { wet: 0.5 }),
  alarm: () => { tone('square', 1500, 1500, 0.07, 0.05); tone('square', 1900, 1900, 0.07, 0.05, 0.1); tone('square', 1500, 1500, 0.07, 0.05, 0.2); },
  // ---- 賭場 ----
  reel: () => tone('p25', 760, 700, 0.035, 0.1),
  stop: () => { noise(0.05, 0.22, 2600); tone('p25', 420, 300, 0.08, 0.12); },
  card: () => noise(0.09, 0.28, 2600, 0, 6500, 'bandpass', { a: 0.015 }),
  chip: () => { tone('p12', 2300, 2250, 0.05, 0.08); tone('p12', 2900, 2850, 0.06, 0.07, 0.045); },
  jackpot: () => { duck(2); tune('p25', [0, 5, 9, 14, 9, 14, 17, 21], 0.08, 0.06, 0.13, 0, { wet: 0.3 }); chord('p25', [9, 14, 21], 0.8, 0.045, 0.66, { hold: 0.35, wet: 0.5 }); },
  // ---- 回家捲軸 ----
  unroll: () => { noise(0.35, 0.22, 5200); tone('sine', 330, 660, 0.7, 0.07, 0.1); tone('sine', 495, 990, 0.9, 0.05, 0.2); },
  chime: (k = 0) => [0, 4, 7].forEach((n, i) => { const f = hz(n + k * 2); tone('sine', f, f, 0.55, 0.08, i * 0.07, { wet: 0.4 }); }),
  warp: () => { tone('sine', 260, 2400, 0.55, 0.14); tone('triangle', 390, 3100, 0.55, 0.06, 0.04); noise(0.5, 0.18, 6500); },
  land: () => { tone('sine', 1800, 180, 0.4, 0.1); noise(0.5, 0.25, 900); tune('sine', [7, 11, 14, 19], 0.08, 0.07, 0.6, 0.38, { wet: 0.4 }); },
  fizzle: () => { tone('triangle', 700, 110, 0.45, 0.12); noise(0.25, 0.25, 2600); },
  // ---- 怪物屋、坐騎、進化 ----
  denshut: () => { duck(1.6); noise(0.3, 0.45, 600, 0, 140); tone('sine', 110, 36, 0.4, 0.45); tune('p12', [6, 5, 6, 5], 0.12, 0.06, 0.13, 0.35); },
  denopen: () => { noise(0.5, 0.2, 200, 0, 900, 'bandpass', { a: 0.1 }); tune('triangle', [2, 7, 11, 14, 19], 0.08, 0.1, 0.24, 0.25, { wet: 0.5 }); },
  /** 引擎：f 為轉速對應的音高 */
  engine: (f = 60) => { tone('sawtooth', f * (0.97 + Math.random() * 0.06), f * 0.86, 0.16, 0.045); noise(0.1, 0.045, f * 5); },
  ignite: () => { [0, 0.16, 0.32].forEach((t) => noise(0.1, 0.12, 500, t)); tone('sawtooth', 40, 110, 0.6, 0.09, 0.45); noise(0.5, 0.16, 420, 0.45); },
  dismount: () => { noise(0.08, 0.2, 700); tone('triangle', 260, 150, 0.09, 0.14); },
  evolve: () => { duck(2.4); tune('p25', [0, 2, 0, 4, 2, 6, 4, 8, 6, 10, 8, 12], 0.075, 0.05, 0.09); tone('sine', 200, 1600, 0.9, 0.06, 0, { a: 0.3 }); chord('p25', [4, 9, 16, 21], 1, 0.045, 0.95, { hold: 0.4, wet: 0.6, vib: [6, 8] }); },
  dash: () => { noise(0.22, 0.25, 600, 0, 4500, 'bandpass', { a: 0.03 }); tone('p25', 300, 950, 0.14, 0.05); },
  quake: () => { noise(0.7, 0.45, 400, 0, 60); tone('sine', 85, 28, 0.6, 0.45, 0, { vib: [14, 120] }); },
  ghost: () => tone('sine', 620, 740, 0.5, 0.07, 0, { a: 0.12, vib: [6, 70], wet: 0.7 }),
};
export type SoundId = keyof typeof raw;
/** 每次播放音高略有不同的聲音，連續聽也不單調；旋律類不變調 */
const LOOSE = new Set<SoundId>(['step', 'stepstone', 'stepwood', 'stepsnow', 'swing', 'slash', 'heft', 'poke', 'chop', 'mine', 'hit', 'thud', 'crit', 'hurt', 'down', 'shot', 'smg', 'rifle', 'shotgun', 'turret', 'bow', 'groan', 'snort', 'bark', 'roar', 'engine', 'break', 'crack', 'boom', 'card', 'loot', 'gallop', 'roll', 'splash', 'howl']);
/** 同一種聲音最短的間隔（秒）；沒列的為 0.03 */
const GAP: Partial<Record<SoundId, number>> = { error: 0.12, groan: 0.25, roar: 0.4, howl: 0.5, scream: 0.4, level: 0.4, fanfare: 0.6, victory: 1, quest: 0.4, coin: 0.06, tick: 0.05, hit: 0.045, turret: 0.05, boom: 0.09, thunder: 0.3, horn: 0.8, boss: 2, goal: 0.4, magic: 0.25 };
const last = new Map<SoundId, number>();
let side: { pan: number; vol: number } | null = null;
function play(id: SoundId, arg?: number) {
  if (!ctx || !buses || muted || !volumes.sfx || ctx.state !== 'running') return;
  const t = ctx.currentTime; if (t - (last.get(id) ?? -9) < (GAP[id] ?? 0.03)) return;
  last.set(id, t); pitch = LOOSE.has(id) ? 0.92 + Math.random() * 0.16 : 1;
  if (side) { const g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = side.vol; p.pan.value = side.pan; g.connect(p).connect(buses.sfx); out = g; }
  try { (raw[id] as (k?: number) => void)(arg); } finally { out = null; pitch = 1; }
}
export const sfx = Object.fromEntries(Object.keys(raw).map((k) => [k, (n?: number) => play(k as SoundId, n)])) as typeof raw;
/** 在相對玩家 (dx, dz) 的位置播放：越遠越小聲，左右分開；24 公尺外聽不到 */
export function heard(dx: number, dz: number, fn: () => void) {
  const d = Math.hypot(dx, dz); if (d > 24) return;
  side = { pan: Math.max(-0.75, Math.min(0.75, dx / 12)), vol: Math.max(0.12, 1 - d / 26) };
  try { fn(); } finally { side = null; }
}
/** 地面種類對應的腳步聲 */
export type Ground = 'soft' | 'stone' | 'wood' | 'snow';
export const footstep = (g: Ground) => (g === 'stone' ? sfx.stepstone : g === 'wood' ? sfx.stepwood : g === 'snow' ? sfx.stepsnow : sfx.step)();
/** 離線算出一種音效的波形，供測試檢查音量 */
export async function renderSound(id: SoundId): Promise<AudioBuffer> {
  const keep = { ctx, buses, echo, volumes: { ...volumes } }, off = new OfflineAudioContext(2, 44100 * 3, 44100);
  ctx = off as unknown as AudioContext; pulses.clear(); buses = wire(off); buses.sfx.gain.value = 1; duckAt = 0;
  try { (raw[id] as (k?: number) => void)(); } finally { ctx = keep.ctx; buses = keep.buses; echo = keep.echo; pulses.clear(); hiss = null; duckAt = 0; }
  return off.startRendering();
}
/** 聲音設定裡的試聽清單 */
export const SOUNDS: [string, [SoundId, string][]][] = [
  ['收穫', [['coin', '代幣'], ['loot', '撿起物品'], ['chest', '打開寶箱'], ['rare', '稀有物品'], ['fanfare', '大獎'], ['secret', '發現密室'], ['level', '升級'], ['quest', '任務完成'], ['goal', '目標達成']]],
  ['戰鬥', [['slash', '刀劍'], ['heft', '重武器'], ['poke', '長矛'], ['heavy', '蓄力重擊'], ['hit', '命中'], ['crit', '致命一擊'], ['down', '擊倒'], ['hurt', '受傷'], ['block', '格擋'], ['dodge', '驚險閃避'], ['beep', '生命偏低']]],
  ['射擊與爆炸', [['shot', '手槍'], ['shotgun', '霰彈槍'], ['smg', '衝鋒槍'], ['rifle', '步槍'], ['zap', '能量槍'], ['bow', '弓'], ['turret', '砲塔'], ['boom', '爆炸']]],
  ['腳步與坐騎', [['step', '草地'], ['stepstone', '石地'], ['stepwood', '木地板'], ['stepsnow', '雪地'], ['gallop', '奔馳'], ['neigh', '馬鳴'], ['ignite', '發動引擎'], ['engine', '引擎'], ['roll', '翻滾']]],
  ['場面', [['boss', '首領登場'], ['victory', '擊敗首領'], ['death', '倒下'], ['revive', '復活'], ['portal', '傳送門'], ['denshut', '怪物屋上鎖'], ['denopen', '怪物屋開門'], ['evolve', '寵物進化'], ['horn', '號角'], ['ghost', '幽靈']]],
  ['生活', [['chop', '砍樹'], ['mine', '採礦'], ['craft', '製作'], ['build', '建造'], ['door', '門'], ['unlock', '開鎖'], ['forge', '強化'], ['magic', '附魔'], ['buy', '交易'], ['eat', '吃喝'], ['heal', '治療'], ['splash', '水花'], ['bite', '魚上鉤']]],
  ['賭場與介面', [['reel', '轉輪'], ['stop', '轉輪停下'], ['card', '發牌'], ['chip', '籌碼'], ['jackpot', '中大獎'], ['tick', '按鈕'], ['open', '開啟視窗'], ['close', '關閉視窗'], ['error', '不能這樣做']]],
];
