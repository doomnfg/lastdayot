import { ambBus, audioNow, musicBus } from './audio.ts';

/** 即時合成的配樂與環境音：每小節先排好下一段音符，不需要音檔 */
export type Mood = 'home' | 'village' | 'wild' | 'ruin' | 'deep' | 'night' | 'danger' | 'boss';
interface Score { bpm: number; /** 每小節一個和弦，MIDI 音高 */ chords: number[][]; /** 旋律出現的機率 */ lead: number; bass: boolean; /** 鼓點樣式：0 無、1 心跳、2 緊張 */ drum: 0 | 1 | 2; wave: OscillatorType; /** 墊音的濾波頻率 */ warm: number; vol: number }
export const SCORES: Record<Mood, Score> = {
  home: { bpm: 72, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], lead: 0.3, bass: true, drum: 0, wave: 'triangle', warm: 900, vol: 1 },
  village: { bpm: 88, chords: [[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60]], lead: 0.45, bass: true, drum: 0, wave: 'triangle', warm: 1200, vol: 1 },
  wild: { bpm: 66, chords: [[50, 57, 60], [48, 55, 60], [46, 53, 58], [45, 52, 57]], lead: 0.22, bass: false, drum: 0, wave: 'triangle', warm: 800, vol: 0.9 },
  ruin: { bpm: 60, chords: [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 50, 54]], lead: 0.14, bass: true, drum: 0, wave: 'sine', warm: 600, vol: 0.95 },
  deep: { bpm: 52, chords: [[40, 47, 51], [41, 48, 51], [39, 46, 50], [40, 46, 52]], lead: 0.1, bass: true, drum: 1, wave: 'sine', warm: 420, vol: 1 },
  night: { bpm: 56, chords: [[45, 52, 56], [44, 51, 56], [41, 48, 53], [40, 47, 53]], lead: 0.12, bass: false, drum: 0, wave: 'sine', warm: 520, vol: 0.9 },
  danger: { bpm: 126, chords: [[45, 52, 57], [45, 53, 57], [46, 53, 58], [44, 51, 56]], lead: 0.18, bass: true, drum: 2, wave: 'sawtooth', warm: 700, vol: 1 },
  boss: { bpm: 142, chords: [[40, 47, 52], [41, 48, 53], [40, 46, 52], [43, 49, 55]], lead: 0.32, bass: true, drum: 2, wave: 'sawtooth', warm: 900, vol: 1.05 },
};
export interface Scene { zone: string; /** 地下或室內 */ dark: boolean; night: boolean; horde: boolean; boss: boolean; rain: boolean; snow: boolean; world?: 'doom' | 'tech' | 'magic' }
export function moodOf(s: Scene): Mood {
  if (s.boss) return 'boss';
  if (s.horde) return 'danger';
  if (s.dark) return 'deep';
  if (s.night) return 'night';
  return s.zone === 'home' ? 'home' : s.zone === 'village' ? 'village' : s.zone === 'forest' || s.zone === 'savanna' || s.zone === 'quarry' ? 'wild' : 'ruin';
}
/** 各種環境音的音量 */
export const ambienceOf = (s: Scene) => ({ rain: s.rain && !s.dark ? 0.16 : 0, wind: s.dark ? 0 : s.snow ? 0.13 : 0.045, hum: s.dark ? 0.1 : 0, cricket: s.night && !s.dark && !s.rain && !s.snow });

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const AHEAD = 1.6;
type Loop = 'rain' | 'wind' | 'hum';
export class Music {
  mood: Mood | null = null; private tone: 'doom' | 'tech' | 'magic' = 'doom';
  private next = 0; private bar = 0; private chirp = 0;
  private group: GainNode | null = null;
  private loops: Partial<Record<Loop, GainNode>> = {};
  private buf: AudioBuffer | null = null;

  update(s: Scene) {
    const c = audioNow();
    if (!c || c.state !== 'running') return;
    const mood = moodOf(s), t = c.currentTime; this.tone = s.world ?? 'doom';
    if (mood !== this.mood) {
      // 舊的樂段淡出，新的從下一刻開始
      if (this.group) { const old = this.group; old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => old.disconnect(), 6000); }
      this.group = c.createGain(); this.group.gain.setValueAtTime(0, t); this.group.gain.linearRampToValueAtTime(SCORES[mood].vol, t + 1.5); this.group.connect(musicBus()!);
      this.mood = mood; this.next = t + 0.15; this.bar = 0;
    }
    if (this.next < t) this.next = t + 0.05; // 分頁停頓後不補播
    while (this.next < t + AHEAD) this.compose(c, SCORES[mood]);
    const a = ambienceOf(s);
    for (const k of ['rain', 'wind', 'hum'] as const) this.loop(c, k, a[k]);
    if (this.chirp < t) this.chirp = t;
    while (a.cricket && this.chirp < t + AHEAD) { this.cricket(c, this.chirp); this.chirp += 0.7 + Math.random() * 1.6; }
  }
  private note(c: AudioContext, type: OscillatorType, f: number, at: number, dur: number, vol: number, attack = 0.01, cut = 4000) {
    const o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.setTargetAtTime(0.0001, at + Math.max(attack, dur * 0.55), dur * 0.18);
    o.connect(l).connect(g).connect(this.group!); o.start(at); o.stop(at + dur * 1.6);
  }
  private compose(c: AudioContext, s: Score) {
    const at = this.next, beat = 60 / s.bpm, len = beat * 4, chord = s.chords[this.bar % s.chords.length];
    for (const n of chord) for (const d of [-0.04, 0.04]) this.note(c, s.wave, hz(n + d), at, len, 0.028, s.drum === 2 ? 0.05 : len * 0.3, s.warm);
    if (s.bass) for (let i = 0; i < (s.drum === 2 ? 8 : 2); i++) this.note(c, 'triangle', hz(chord[0] - 12), at + i * (s.drum === 2 ? beat / 2 : beat * 2), s.drum === 2 ? beat * 0.4 : beat * 1.6, 0.09, 0.01, 500);
    for (let i = 0; i < 8; i++) if (Math.random() < s.lead) this.note(c, 'sine', hz(chord[Math.floor(Math.random() * 3)] + (Math.random() < 0.3 ? 24 : 12)), at + i * beat / 2, beat * 1.8, 0.045);
    const hits = s.drum === 2 ? [0, 0.75, 1, 2, 2.75, 3, 3.5] : s.drum ? [0, 0.35] : [];
    for (const h of hits) this.drum(c, at + h * beat, s.drum === 2 && h % 1 === 0 ? 0.3 : 0.17);
    // 科技世界加上電子琶音，魔法世界加上高音鈴聲
    if (this.tone === 'tech') for (let i = 0; i < 16; i++) { if (i % 4 !== 3) this.note(c, 'square', hz(chord[i % 3] + 12), at + i * beat / 4, beat * 0.3, 0.009, 0.005, 1500); }
    if (this.tone === 'magic') for (let i = 0; i < 4; i++) if (Math.random() < 0.55) this.note(c, 'sine', hz(chord[i % 3] + 31), at + i * beat + Math.random() * 0.1, beat * 3, 0.022);
    this.next += len; this.bar++;
  }
  private drum(c: AudioContext, at: number, vol: number) {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(95, at); o.frequency.exponentialRampToValueAtTime(38, at + 0.16);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
    o.connect(g).connect(this.group!); o.start(at); o.stop(at + 0.25);
  }
  private cricket(c: AudioContext, at: number) {
    const f = 4100 + Math.random() * 500, v = 0.008 + Math.random() * 0.01;
    for (let i = 0; i < 3; i++) {
      const o = c.createOscillator(), g = c.createGain(), t = at + i * 0.055;
      o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.linearRampToValueAtTime(0, t + 0.04);
      o.connect(g).connect(ambBus()!); o.start(t); o.stop(t + 0.05);
    }
  }
  /** 持續的雜音；第一次需要時才建立 */
  private loop(c: AudioContext, k: Loop, vol: number) {
    if (!this.loops[k]) {
      if (!vol) return;
      if (!this.buf) { this.buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      n.buffer = this.buf; n.loop = true; f.type = k === 'rain' ? 'highpass' : 'lowpass'; f.frequency.value = { rain: 1800, wind: 420, hum: 110 }[k];
      if (k === 'wind') { const o = c.createOscillator(), m = c.createGain(); o.frequency.value = 0.11; m.gain.value = 220; o.connect(m).connect(f.frequency); o.start(); }
      g.gain.value = 0; n.connect(f).connect(g).connect(ambBus()!); n.start(); this.loops[k] = g;
    }
    this.loops[k]!.gain.setTargetAtTime(vol, c.currentTime, 1.2);
  }
}
