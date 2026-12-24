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
export const unlockAudio = () => {
  if (!ctx) {
    ctx = new AudioContext();
    const c = ctx, bus = () => { const g = c.createGain(); g.gain.value = 0; g.connect(c.destination); return g; };
    buses = { sfx: bus(), music: bus(), amb: bus() }; apply();
  }
  void ctx.resume();
};
/** 切到別的分頁時安靜下來 */
document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx?.suspend(); else void ctx?.resume(); });

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
  if (!ctx || muted || !volumes.sfx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(buses!.sfx);
  o.start(t); o.stop(t + dur);
}
function noise(dur: number, vol: number, freq: number) {
  if (!ctx || muted || !volumes.sfx) return;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(buses!.sfx);
  s.start();
}
export const sfx = {
  chop: () => { noise(0.12, 0.35, 900); tone('triangle', 180, 80, 0.1, 0.2); },
  mine: () => { noise(0.08, 0.25, 4000); tone('square', 900, 500, 0.06, 0.05); },
  pick: () => tone('sine', 500, 800, 0.09, 0.1),
  swing: () => noise(0.12, 0.12, 1500),
  hit: () => { noise(0.1, 0.4, 700); tone('sine', 140, 60, 0.12, 0.3); },
  hurt: () => { tone('sawtooth', 220, 90, 0.2, 0.15); noise(0.1, 0.3, 500); },
  shot: () => { noise(0.25, 0.6, 3000); tone('square', 160, 40, 0.15, 0.2); },
  turret: () => { noise(0.08, 0.2, 2600); tone('square', 210, 80, 0.06, 0.06); },
  splash: () => { noise(0.22, 0.22, 1400); tone('sine', 420, 160, 0.16, 0.08); },
  bow: () => { noise(0.1, 0.15, 2500); tone('triangle', 300, 120, 0.12, 0.12); },
  snort: () => { noise(0.18, 0.25, 700); tone('sawtooth', 130, 75, 0.22, 0.12); },
  howl: () => { tone('triangle', 330, 620, 0.35, 0.1); tone('triangle', 620, 400, 0.8, 0.1, 0.33); },
  roar: () => { tone('sawtooth', 120, 45, 1.1, 0.2); noise(0.7, 0.35, 500); },
  scream: () => { tone('sawtooth', 700, 1500, 0.9, 0.14); tone('square', 930, 1750, 0.8, 0.05, 0.05); noise(0.6, 0.15, 5000); },
  lift: () => { tone('sine', 880, 880, 0.25, 0.12); tone('sawtooth', 70, 95, 1, 0.1, 0.2); tone('sine', 660, 660, 0.3, 0.1, 1.1); },
  reel: () => tone('square', 620, 560, 0.03, 0.03),
  bark: () => { tone('sawtooth', 420, 180, 0.09, 0.12); noise(0.06, 0.12, 1600); },
  horn: () => { tone('sawtooth', 110, 105, 1.6, 0.14); tone('sawtooth', 165, 158, 1.6, 0.08, 0.1); },
  groan: () => tone('sawtooth', 95 + Math.random() * 30, 60, 0.6, 0.06),
  craft: () => { tone('triangle', 440, 440, 0.08, 0.12); tone('triangle', 660, 660, 0.1, 0.12, 0.08); },
  build: () => { noise(0.08, 0.35, 1200); tone('triangle', 240, 160, 0.1, 0.2, 0.05); },
  door: () => { noise(0.07, 0.12, 800); tone('triangle', 170, 115, 0.13, 0.07, 0.03); },
  level: () => [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.2, 0.12, i * 0.1)),
  break: () => { noise(0.2, 0.3, 2000); tone('square', 300, 80, 0.2, 0.08); },
  alarm: () => { tone('square', 1500, 1500, 0.07, 0.05); tone('square', 1900, 1900, 0.07, 0.05, 0.1); tone('square', 1500, 1500, 0.07, 0.05, 0.2); },
  thunder: () => { noise(0.9, 0.5, 320); tone('sawtooth', 90, 30, 0.8, 0.16); },
  eat: () => { noise(0.06, 0.2, 1000); tone('sine', 300, 380, 0.1, 0.08, 0.06); },
  /** 回家捲軸：展開紙張、每秒的鐘聲、化光離開、落地、中斷 */
  unroll: () => { noise(0.35, 0.22, 5200); tone('sine', 330, 660, 0.7, 0.07, 0.1); tone('sine', 495, 990, 0.9, 0.05, 0.2); },
  chime: (k = 0) => [0, 4, 7].forEach((n, i) => { const f = 523 * 2 ** ((n + k * 2) / 12); tone('sine', f, f, 0.55, 0.08, i * 0.07); }),
  warp: () => { tone('sine', 260, 2400, 0.55, 0.14); tone('triangle', 390, 3100, 0.55, 0.06, 0.04); noise(0.5, 0.18, 6500); },
  land: () => { tone('sine', 1800, 180, 0.4, 0.1); noise(0.5, 0.25, 900); [784, 988, 1175, 1568].forEach((f, i) => tone('sine', f, f, 0.7, 0.07, 0.38 + i * 0.08)); },
  fizzle: () => { tone('triangle', 700, 110, 0.45, 0.12); noise(0.25, 0.25, 2600); },
  error: () => tone('square', 160, 120, 0.12, 0.05),
};
