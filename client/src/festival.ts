import * as THREE from 'three';
import * as F from '../../shared/festival.ts';
import * as Q from '../../shared/festquest.ts';
import { count } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';

const btn = (act: string, v: string | number, label: string, on: boolean) => `<button data-act="${act}" data-v="${v}" ${on ? 'class="main"' : 'disabled'}>${label}</button>`;
/** 任務線目前的步驟；可交付時出現按鈕 */
function questBox(s: SaveData): string {
  const q = Q.questNow(s), h = Q.hallOf(s), d = F.festOf(s)!, prize = `${item(d.coin).icon} ${item(d.coin).name} ×${Q.PRIZE_COIN}、${Q.PRIZE.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}`;
  if (Q.questDone(s)) return `<p class="say">「${h.quest.say[5]}」</p><p class="note">這次活動的任務線已經完成。</p>`;
  if (!q) return `<div class="recipe"><div class="ic">📜</div><div>幫忙${d.host}<small>共 ${Q.STEPS.length} 步，完成可得 ${prize}</small></div>${btn('fquest', 'on', '接受', true)}</div>`;
  return `<p class="say">「${q.say}」</p><div class="recipe"><div class="ic">📜</div><div>第 ${s.fest!.q!.i + 1}/${Q.STEPS.length} 步<small class="${q.ok ? 'ok' : ''}">${q.text}${q.max > 1 && !q.hand ? ` ${q.n}/${q.max}` : ''}</small><small>完成任務線可得 ${prize}</small></div>${q.hand ? btn('fquest', 'hand', q.max === 1 ? '領獎' : '交付', q.ok) : ''}</div>`;
}
export function festPanel(s: SaveData): string {
  const d = F.festOf(s), now = Date.now();
  if (!d) return '<p>活動已經結束，謝謝你的參與。</p>';
  const own = stock(s, d.coin), bag = count(s.inv, d.coin), c = item(d.coin), gift = F.giftReady(s, now), boss = F.bossReady(s, now);
  const all = F.waresOf(d), ware = (w: F.Ware, i: number) => { const left = w.max - (s.fest!.used[i] ?? 0); return `<div class="recipe ${left ? '' : 'locked'}"><div class="ic">${item(w.id).icon}</div><div>${item(w.id).name}${w.n > 1 ? ` ×${w.n}` : ''}<small>${c.icon} <span class="${own < w.price ? 'no' : ''}">${c.name} ${own}/${w.price}</span>・剩 ${left} 次</small></div>${btn('fbuy', i, left ? '兌換' : '換完了', left > 0 && own >= w.price)}</div>`; };
  const wares = [true, false].map((k) => `<h3>${k ? `${d.name}限定` : '補給與材料'}</h3>${all.map((w, i) => (w.own === k ? ware(w, i) : '')).join('')}`).join('');
  return `<p class="say">「${d.hello}」</p><p class="note">活動到 ${F.dateText(s.fest!.to)} 為止・期間加成：${d.buff.text}</p>
    <div class="job upbox"><div>每日禮物<small>${c.icon} ${c.name} ×10、${item(d.food).icon} ${item(d.food).name} ×2，加上一份驚喜</small></div>${btn('fgift', '', gift ? '領取' : '明天再來', gift)}</div>
    <div class="scroll"><h3>任務線・${Q.hallOf(s).quest.title}</h3>${questBox(s)}<h3>活動首領</h3><div class="recipe"><div class="ic">${d.icon}</div><div>${d.bossName}<small>${boss ? '今天出現在松樹林，小地圖會標出位置。建議等級 8 以上。' : '今天已經擊敗，明天會再出現。'}</small><small>擊敗可得 ${c.icon} ${c.name} ×${F.DROP.boss}、金幣與技能書</small></div></div>
    <h3>節慶會場</h3><div class="recipe"><div class="ic">${Q.hallOf(s).icon}</div><div>${Q.hallOf(s).name}<small>${Q.hallOf(s).desc}建議等級 10 以上，在世界地圖上出發，活動結束就關閉。</small><small>打倒兩隻首領後可得 ${c.icon} ${c.name} ×${F.DROP.hall}，裡面還有十個節慶禮物箱</small></div></div>
    <h3>兌換<small>擊倒喪屍有機會掉落 ${c.icon} ${c.name}；限定區每個節慶都不同</small></h3><p class="note">持有 ${c.icon} ${own}（背包 ${bag}・箱櫃 ${own - bag}），不用帶在身上，兌換時先用背包的。</p>${wares}
    <h3>接下來的活動</h3><p class="note">${F.upcoming(now).map((f) => `${F.FESTS[f.id].icon} ${F.FESTS[f.id].name}：${F.dateText(f.from)}–${F.dateText(f.to)}`).join('<br>')}</p></div>`;
}
export function festAct(s: SaveData, act: string, v: string): { err?: string; msgs: string[]; big?: boolean } | null {
  if (act === 'fgift') { const r = F.claimGift(s, Date.now()); return typeof r === 'string' ? { err: r, msgs: [] } : { big: true, msgs: [`收到禮物：${r.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}`] }; }
  if (act === 'fquest' && v === 'on') { const err = Q.startQuest(s); return err ? { err, msgs: [] } : { msgs: [`接下任務：${Q.hallOf(s).quest.title}`] }; }
  if (act === 'fquest') { const r = Q.questHand(s); return typeof r === 'string' ? { err: r, msgs: [] } : { big: true, msgs: [`${Q.questDone(s) ? '任務線完成！' : ''}得到 ${r.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}`] }; }
  if (act === 'fbuy') { const err = F.festBuy(s, Number(v)); return err ? { err, msgs: [] } : { msgs: ['兌換成功！'] }; }
  return null;
}

/** 避難所夜空的煙火：新年與農曆新年 */
const COLORS = ['#ff6a5a', '#ffd76a', '#7fe08a', '#7cc8ff', '#d58bff'], SPARKS = 70;
export class Fireworks {
  private list: { o: THREE.Points; v: Float32Array; t: number }[] = [];
  private wait = 0;
  update(world: THREE.Object3D, on: boolean, x: number, z: number, dt: number) {
    if (on && (this.wait -= dt) <= 0) {
      this.wait = 0.7 + Math.random() * 1.6;
      const pos = new Float32Array(SPARKS * 3), v = new Float32Array(SPARKS * 3), cx = x + (Math.random() - 0.5) * 18, cz = z - 3 - Math.random() * 6, cy = 4 + Math.random() * 2;
      for (let i = 0; i < SPARKS; i++) {
        const a = Math.random() * 6.28, b = Math.acos(Math.random() * 2 - 1), k = 3 + Math.random() * 1.4;
        pos.set([cx, cy, cz], i * 3); v.set([Math.sin(b) * Math.cos(a) * k, Math.cos(b) * k, Math.sin(b) * Math.sin(a) * k], i * 3);
      }
      const o = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: COLORS[Math.floor(Math.random() * COLORS.length)], size: 0.5, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending }));
      o.frustumCulled = false; world.add(o); this.list.push({ o, v, t: 0 });
    }
    for (const f of [...this.list]) {
      f.t += dt;
      const p = f.o.geometry.getAttribute('position') as THREE.BufferAttribute, a = p.array as Float32Array;
      for (let i = 0; i < a.length; i++) a[i] += f.v[i] * dt * Math.max(0, 1 - f.t * 0.6) - (i % 3 === 1 ? f.t * dt * 1.6 : 0);
      p.needsUpdate = true; (f.o.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - f.t / 1.7);
      if (f.t > 1.7) this.drop(f);
    }
  }
  private drop(f: (typeof this.list)[number]) { f.o.removeFromParent(); f.o.geometry.dispose(); (f.o.material as THREE.Material).dispose(); this.list.splice(this.list.indexOf(f), 1); }
  clear() { for (const f of [...this.list]) this.drop(f); }
}
