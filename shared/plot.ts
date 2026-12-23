import { setAfter } from './after.ts';
import type { ItemId } from './items.ts';
import { item } from './items.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { canPay, pay, stock } from './stock.ts';
import { hash, openSpot, rng } from './worldgen.ts';
import type { World } from './worldgen.ts';
import { ENEMIES, isBoss, ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 主線劇情：建檔時三選一，途中的抉擇與進度決定結局 */
export type PlotId = 'cure' | 'signal' | 'raven';
export type Goal =
  | { k: 'kill'; t: EnemyType; n: number }
  | { k: 'bring'; cost: Cost }
  /** 到指定地點調查線索；foes 為看守的敵人 */
  | { k: 'find'; z: ZoneId; name: string; got: string; foes?: EnemyType[] }
  /** 主線首領；got 為擊敗後的劇情 */
  | { k: 'boss'; z: ZoneId; t: EnemyType; got: string; foes?: EnemyType[] };
export interface Option { id: string; label: string; text: string; /** 條件不足時不能選 */ need?: { text: string; ok: (s: SaveData, picks: Record<string, string>) => boolean } }
export interface Chapter { name: string; intro: string; goals: Goal[]; outro: string; pick?: { key: string; ask: string; options: Option[] } }
export interface Ending { id: string; name: string; icon: string; text: string; hint: string }
export interface PlotDef { name: string; icon: string; tag: string; desc: string; chapters: Chapter[]; endings: Ending[]; end: (picks: Record<string, string>) => string }
/** ch：目前章節；prog：各目標進度；end：已達成的結局 */
export interface PlotState { id: PlotId; ch: number; prog: number[]; picks: Record<string, string>; end?: string }

const beds = (s: SaveData) => s.builds.filter((b) => b.t === 'bed').length;
export const PLOTS: Record<PlotId, PlotDef> = {
  cure: {
    name: '最後的解藥', icon: '🧬', tag: '懸疑・醫療', desc: '你被咬過，卻沒有變成牠們。答案藏在醫院的病歷、洞穴的孢子，以及軍事基地最深處。',
    chapters: [
      { name: '被咬之後', intro: '手臂上的齒痕已經結痂。三天了，你沒有發燒，也沒有變異。你記得昏迷前有位醫師抽了你的血，她的名牌寫著「林若蘭」。她的病歷應該還在廢棄醫院。',
        goals: [{ k: 'find', z: 'hospital', name: '林醫師的病歷', got: '病歷最後一頁寫著：「七號受試者對感染完全免疫。若我沒能回來，請帶著血樣找到源頭。」七號，就是你。', foes: ['nurse', 'nurse', 'walker'] }], outro: '你把病歷折好收進口袋。世界上也許只剩你能把這件事做完。' },
      { name: '七號受試者', intro: '林醫師留下一份檢驗流程。你需要乾淨的器材，也需要感染組織來比對。', goals: [{ k: 'bring', cost: { alcohol: 4, bandage: 4 } }, { k: 'kill', t: 'nurse', n: 5 }],
        outro: '比對結果很清楚：病毒的外殼和某種洞穴真菌幾乎相同。病歷邊緣有一行小字：「北方洞穴，第一批病人都是採菇人。」' },
      { name: '孢子的源頭', intro: '怪物洞穴裡的發光蘑菇不是巧合。找到最早的菌株，才有可能做出解藥。', goals: [{ k: 'kill', t: 'crawler', n: 8 }, { k: 'find', z: 'cave', name: '原始菌株', got: '岩縫裡的菌絲像在呼吸。你小心切下一塊，封進玻璃瓶。', foes: ['crawler', 'crawler', 'crawler'] }],
        outro: '回程時，無線電突然有了聲音：「這裡是方舟計畫。交出菌株，我們保證你的安全。」同時你也想起，河谷村的診所一直缺一位願意教他們的人。',
        pick: { key: 'share', ask: '菌株的研究要交給誰？', options: [{ id: 'open', label: '公開給河谷村', text: '把筆記抄給診所，任何人都能接著做。' }, { id: 'ark', label: '交給方舟計畫', text: '他們有設備，也有武器，但只對名單上的人負責。' }] } },
      { name: '實驗日誌', intro: '不論交給誰，都還缺一塊拼圖：軍方當年在基地地下做了什麼。日誌應該在 B1。', goals: [{ k: 'find', z: 'base_b1', name: '零號實驗日誌', got: '「零號與七號注射了同一批血清。七號痊癒，零號……我們把門封起來了。」', foes: ['soldier', 'soldier', 'soldier'] }], outro: '原來你和 B2 那個東西，曾經躺在相鄰的病床上。' },
      { name: '零號', intro: '零號實驗體體內有完整的病毒序列。你得下去 B2，結束牠的痛苦。', goals: [{ k: 'boss', z: 'base_b2', t: 'zero', got: '牠跪倒在碎裂的培養槽前，嘴唇動了動，像在念一個編號：「七……」' }], outro: '牠倒下時，眼睛有一瞬間像是認得你。屍體還有餘溫，組織正在快速壞死。',
        pick: { key: 'tissue', ask: '要怎麼處理零號？', options: [{ id: 'keep', label: '採下活體組織', text: '也許能取代你的血，但樣本本身很危險。' }, { id: 'burn', label: '放火燒掉', text: '讓牠安息，也不留下任何後患。' }] } },
      { name: '最後一劑', intro: '材料、設備、紀錄都齊了。剩下的是漫長的合成，還有你一直不敢想的那個問題。', goals: [{ k: 'bring', cost: { medkit: 5, adrenaline: 2, parts: 10 } }, { k: 'kill', t: 'walker', n: 15 }], outro: '離心機停下來了。桌上有三支空針管，窗外是第一道晨光。',
        pick: { key: 'final', ask: '你決定……', options: [
          { id: 'tissue', label: '用零號的組織合成', text: '不必犧牲任何人，但需要零號的樣本。', need: { text: '先前選擇採下零號的組織', ok: (_, p) => p.tissue === 'keep' } },
          { id: 'self', label: '用自己的血合成', text: '產量足夠，但你會失去免疫力。' }, { id: 'destroy', label: '毀掉一切', text: '沒有人該擁有這種力量。' }] } },
    ],
    endings: [
      { id: 'dawn', name: '黎明', icon: '🌅', hint: '讓所有人都能研究，並找到不需要犧牲的方法', text: '第一批解藥在河谷村的診所裡裝瓶。零號留下的組織讓產量足以供應每一個來敲門的人。\n三個月後，有人在圍牆外種下第一排向日葵。孩子們問你手臂上的疤是怎麼來的，你說，那是一切好起來的開始。' },
      { id: 'blood', name: '七號的血', icon: '🩸', hint: '讓所有人都能研究，並付出自己的代價', text: '你抽到眼前發黑才停手。解藥成功了，診所外排起長長的隊伍，沒有人問它從哪裡來。\n你不再免疫。每次出門，你都和其他人一樣害怕。但走在路上，開始有陌生人對你點頭。' },
      { id: 'ark', name: '方舟的名單', icon: '🚢', hint: '把研究交給有權力的人', text: '直升機準時降落，帶走配方，留下一張印著你名字的通行證。方舟的燈火在海上亮了一整夜。\n名單上有三千人。河谷村不在上面。你把通行證收進抽屜，再也沒有打開過。' },
      { id: 'ash', name: '灰燼', icon: '🔥', hint: '在最後一刻放手', text: '火焰吞掉筆記、菌株和離心機。無線電裡的聲音從命令變成懇求，最後只剩雜訊。\n世界沒有得救，但也沒有人能再拿它當武器。你關上門，回去把今天的晚餐煮完。' },
    ],
    end: (p) => (p.final === 'destroy' ? 'ash' : p.share === 'ark' ? 'ark' : p.final === 'tissue' ? 'dawn' : 'blood'),
  },
  signal: {
    name: '最後的航班', icon: '📡', tag: '希望・抉擇', desc: '收音機裡有人在倒數。一架飛機正在尋找倖存者，座位有限，而聽見的人不只你一個。',
    chapters: [
      { name: '雜訊', intro: '半夜，收音機自己響了。「……還有人嗎？這裡是信天翁號……我們還能再飛一趟……」聲音斷在最關鍵的地方。先把無線電修好。', goals: [{ k: 'bring', cost: { scrap: 8, tape: 2, parts: 2 } }], outro: '焊上最後一個接點，機師的聲音清楚了：「我是韓子維。給我一條跑道，我就能帶你們走。」' },
      { name: '天線', intro: '訊號只有單向。加油站屋頂有一組業餘電台的天線，裝上它，對方才聽得見你。', goals: [{ k: 'find', z: 'gas', name: '電台天線', got: '天線桿上綁著一張紙條：「如果你拆走它，請替我們多喊幾聲。」', foes: ['runner', 'runner', 'walker'] }, { k: 'kill', t: 'runner', n: 6 }], outro: '「收到你了！」韓子維在另一頭大笑，然後沉默下來：「我得老實說，座位不多。」' },
      { name: '密碼本', intro: '信天翁號使用舊鐵路局的加密頻道。值班工程師的密碼本，還留在地鐵站的某個角落。', goals: [{ k: 'find', z: 'subway', name: '頻道密碼本', got: '密碼本裡夾著一張全家福，背面寫著：「等車的人，請往亮的地方走。」', foes: ['rat', 'rat', 'rat', 'rat'] }],
        outro: '頻道打通了。你可以把降落的消息說給所有人聽，也可以只讓機師知道。', pick: { key: 'voice', ask: '要怎麼使用這個頻道？', options: [{ id: 'all', label: '向所有人廣播', text: '會有更多人趕來，也會有更多麻煩。' }, { id: 'quiet', label: '只聯絡信天翁號', text: '安靜、安全，而且座位夠。' }] } },
      { name: '循聲而來', intro: '電波傳得很遠，喪屍也循著聲音聚集過來。在跑道整好之前，得先清出安全的範圍。', goals: [{ k: 'kill', t: 'walker', n: 20 }, { k: 'kill', t: 'screamer', n: 2 }], outro: '最後一聲尖叫停止時，你聽見遠方有引擎聲飛過，像在確認你還活著。' },
      { name: '備用電源', intro: '夜間降落需要導引燈。購物中心屋頂的太陽能控制器，是附近唯一還能用的。', goals: [{ k: 'find', z: 'mall', name: '太陽能控制器', got: '控制器的指示燈還亮著綠色，好像這幾年什麼事都沒發生過。', foes: ['mannequin', 'mannequin', 'runner'] }, { k: 'kill', t: 'clown', n: 1 }], outro: '導引燈試亮的那一刻，整片採石場像白天一樣。' },
      { name: '跑道', intro: '採石場的平地夠長。把坑洞填平，把燈架起來，然後決定飛機要載什麼。', goals: [{ k: 'bring', cost: { iron_bar: 15, plank: 15, gunpowder: 5 } }, { k: 'find', z: 'quarry', name: '降落地點', got: '你插下最後一支信號旗。風向西南，跑道淨空。', foes: ['breaker', 'runner', 'runner'] }],
        outro: '韓子維：「載重只夠選一邊。要人，還是要物資？」', pick: { key: 'load', ask: '空出來的載重要留給誰？', options: [{ id: 'people', label: '留給河谷村的老人和孩子', text: '物資可以再找，人不行。' }, { id: 'goods', label: '裝滿藥品與彈藥', text: '到了新的地方，沒有物資一樣活不下去。' }] } },
      { name: '最後一趟', intro: '引擎聲近了，被吸引來的不只是感染士兵。跑道上有個東西，正用韓子維的聲音喊你的名字。守住採石場，直到機輪著地。', goals: [{ k: 'kill', t: 'soldier', n: 6 }, { k: 'boss', z: 'quarry', t: 'siren', got: '那東西倒下後，喉嚨裡還斷斷續續播著求救訊號，都是它聽過的人。最後一句是：「……還有人嗎？」', foes: ['runner', 'runner', 'walker'] }], outro: '艙門打開，強風捲起沙塵。韓子維向你伸出手：「還有一個位子。」',
        pick: { key: 'final', ask: '你要上飛機嗎？', options: [{ id: 'go', label: '上飛機', text: '離開這裡，重新開始。' }, { id: 'stay', label: '留下來', text: '總得有人把燈點著。', need: { text: '避難所至少有 2 張床', ok: (s) => beds(s) >= 2 } }] } },
    ],
    endings: [
      { id: 'together', name: '同機的人', icon: '✈️', hint: '讓大家都聽見、把位子讓給人，然後一起離開', text: '機艙裡擠滿了人，有人哭，有人唱起走音的歌。一個孩子把臉貼在窗上，數著下面越來越小的燈。\n「那是我們家嗎？」她問。你說是。「那以後還能回來嗎？」你想了想，也說是。' },
      { id: 'alone', name: '空蕩的客艙', icon: '💺', hint: '離開，但有些人被留在身後', text: '飛機平穩地爬升，客艙安靜得能聽見安全帶扣環的碰撞聲。你身旁的座位都空著，或者堆滿了箱子。\n韓子維從頭到尾沒有回頭。快到海岸線時，他才開口：「下面有人在揮手。」你沒有往窗外看。' },
      { id: 'keeper', name: '守燈人', icon: '🏮', hint: '讓大家都聽見，自己卻選擇留下', text: '飛機帶走了第一批人。你站在跑道盡頭，把導引燈擦乾淨，等下一次引擎聲。\n後來每個月都有陌生人循著廣播走來。他們說，在很遠的地方就看見這裡的光。' },
      { id: 'static', name: '空頻道', icon: '📻', hint: '沒有告訴任何人，最後也沒有離開', text: '信天翁號消失在雲裡，再也沒有回應。知道它來過的，只有你一個人。\n你每晚還是會打開收音機，聽一會兒雜訊。偶爾，你覺得裡面有人在問：「還有人嗎？」' },
    ],
    end: (p) => (p.final === 'stay' ? (p.voice === 'all' ? 'keeper' : 'static') : p.voice === 'all' && p.load === 'people' ? 'together' : 'alone'),
  },
  raven: {
    name: '渡鴉的債', icon: '🐦‍⬛', tag: '復仇・人性', desc: '掠奪者燒了你的車隊，帶走你的弟弟。循著渡鴉的記號一路追下去，看你最後會成為什麼樣的人。',
    chapters: [
      { name: '燒毀的車隊', intro: '你在避難所醒來，身上全是煙味。最後的記憶是採石場的火光，還有弟弟阿辰喊你的聲音。回去看看還剩下什麼。', goals: [{ k: 'find', z: 'quarry', name: '燒毀的車隊', got: '車門上用紅漆畫著一隻渡鴉。阿辰的背包不見了，地上沒有血跡。他可能還活著。', foes: ['walker', 'walker', 'raider'] }], outro: '你把渡鴉的記號抄在手背上。' },
      { name: '林中的哨點', intro: '掠奪者在松樹林設了哨點，收過路費，也收人。', goals: [{ k: 'find', z: 'forest', name: '掠奪者的哨點', got: '名冊上有阿辰的名字，後面寫著「已編入，送加油站」。', foes: ['raider', 'raider', 'gunner'] }, { k: 'kill', t: 'walker', n: 8 }], outro: '「編入」。不是俘虜，是編入。你把那兩個字看了很多遍。' },
      { name: '帳冊', intro: '加油站是他們的補給點。找到帳冊，就能知道人被送去哪裡。', goals: [{ k: 'find', z: 'gas', name: '掠奪者的帳冊', got: '帳冊旁躲著一個十五、六歲的少年，舉著一把沒有子彈的槍，手抖得厲害。', foes: ['raider', 'raider', 'gunner', 'gunner'] }],
        outro: '少年說他叫小武，也是被「編入」的。他知道阿辰在哪裡，只求你別殺他。', pick: { key: 'boy', ask: '要怎麼處置小武？', options: [{ id: 'spare', label: '放他走', text: '他和阿辰差不多大。' }, { id: 'kill', label: '不留活口', text: '他會回去通風報信。' }] } },
      { name: '渡鴉的過去', intro: '帳冊提到首領「渡鴉」曾關在州立監獄。了解一個人，才找得到他的弱點。', goals: [{ k: 'find', z: 'prison', name: '渡鴉的檔案', got: '檔案照片上的人很年輕，罪名是偷竊藥品。備註寫著：「為了弟弟。」', foes: ['inmate', 'inmate', 'inmate', 'raider'] }, { k: 'kill', t: 'warden', n: 1 }], outro: '你把照片翻過去，不想再看第二次。' },
      { name: '軍火', intro: '渡鴉正在搬空軍事基地的彈藥。截下這批軍火，他就不得不親自出面。', goals: [{ k: 'find', z: 'base', name: '待運的軍火', got: '箱子上貼著封條，簽收人的字跡你認得。是阿辰。', foes: ['raider', 'raider', 'gunner', 'raidlord'] }, { k: 'bring', cost: { ammo_9mm: 40, medkit: 2 } }],
        outro: '村長聽說了這件事，派人來問你需不需要幫手。', pick: { key: 'ally', ask: '最後一戰要怎麼打？', options: [{ id: 'village', label: '與河谷村聯手', text: '他們也受夠了掠奪者。', need: { text: '河谷村聲望達到 50', ok: (s) => s.village.rep >= 50 } }, { id: 'alone', label: '自己解決', text: '這是你的家務事。' }] } },
      { name: '渡鴉的巢', intro: '購物中心的廣播亮了整夜，放的是你和阿辰小時候聽的歌。他在等你。', goals: [{ k: 'boss', z: 'mall', t: 'raven', got: '面罩裂成兩半，底下是阿辰的臉。「你怎麼現在才來？」他身後的牆上，畫滿了紅色的鳥。', foes: ['raider', 'raider', 'gunner', 'gunner'] }], outro: '原來的渡鴉早就死了。阿辰戴上他的面罩，帶著剩下的人活到今天，用的是渡鴉教他的方法。',
        pick: { key: 'final', ask: '你舉著武器，他沒有躲。', options: [
          { id: 'forgive', label: '帶他回家', text: '小武說過，他一直在等你。', need: { text: '先前放走了小武', ok: (_, p) => p.boy === 'spare' } },
          { id: 'revenge', label: '扣下扳機', text: '那些被燒掉的車隊，也都有家人。' }, { id: 'rule', label: '拿走面罩', text: '這些人需要一個更好的首領。或者說，更強的。' }] } },
    ],
    endings: [
      { id: 'home', name: '回家', icon: '🏡', hint: '曾經手下留情，才有機會再手下留情一次', text: '阿辰在避難所睡了整整兩天。醒來後他沒說話，只是拿起鎚子，把被屍潮打壞的牆一片一片補好。\n有些人永遠不會原諒他，他也知道。吃晚飯時，小武來敲門，手裡提著三條魚。你多擺了一副碗筷。' },
      { id: 'debt', name: '血債', icon: '⚰️', hint: '讓每一筆債都有個了結', text: '槍聲在空蕩的購物中心裡響了很久。掠奪者散了，路上安全了，經過的人都說要謝謝你。\n你把阿辰葬在採石場，面向日出的那一側。紅漆洗不掉，你就在渡鴉旁邊，多畫了一隻。' },
      { id: 'crown', name: '新的渡鴉', icon: '👑', hint: '接下不屬於你的東西', text: '面罩比想像中輕。你立了新規矩：不燒車隊、不抓孩子，過路費減半。大家都說，你比以前那位好多了。\n某個晚上，有人來報告，又有個年輕人循著記號找過來，說要帶走他的妹妹。你沉默了一會兒，戴上了面罩。' },
    ],
    end: (p) => ({ forgive: 'home', revenge: 'debt', rule: 'crown' })[p.final] ?? 'debt',
  },
};
export const PLOT_IDS = Object.keys(PLOTS) as PlotId[];
export const isPlot = (x: unknown): x is PlotId => typeof x === 'string' && Object.hasOwn(PLOTS, x);
export const newPlot = (id: PlotId): PlotState => ({ id, ch: 0, prog: PLOTS[id].chapters[0].goals.map(() => 0), picks: {} });
/** 開始或重玩主線；進行中不能更換 */
export function startPlot(s: SaveData, id: PlotId): string | null {
  if (s.plot && !s.plot.end) return '目前的主線還沒結束';
  s.plot = newPlot(id);
  return null;
}
export const chapterOf = (s: SaveData): Chapter | undefined => (s.plot && !s.plot.end ? PLOTS[s.plot.id].chapters[s.plot.ch] : undefined);
const goalDone = (s: SaveData, g: Goal, i: number) => (g.k === 'bring' ? canPay(s, g.cost) : s.plot!.prog[i] >= (g.k === 'kill' ? g.n : 1));
export const plotReady = (s: SaveData) => { const c = chapterOf(s); return !!c && c.goals.every((g, i) => goalDone(s, g, i)); };
export const goalText = (s: SaveData, g: Goal, i: number): { text: string; ok: boolean } => ({
  ok: goalDone(s, g, i),
  text: g.k === 'kill' ? `擊倒${ENEMIES[g.t].name} ${s.plot!.prog[i]}/${g.n}` : g.k === 'boss' ? `到${ZONES[g.z].name}擊敗首領「${ENEMIES[g.t].name}」${(ZONES[g.z].lv ?? 1) > s.player.level ? `（等級 ${ZONES[g.z].lv}）` : ''}` : g.k === 'find' ? `到${ZONES[g.z].name}調查「${g.name}」${(ZONES[g.z].lv ?? 1) > s.player.level ? `（等級 ${ZONES[g.z].lv}）` : ''}`
    : `準備${Object.entries(g.cost).map(([id, n]) => `${item(id).name} ${Math.min(n!, stock(s, id))}/${n}`).join('、')}`,
});
/** 擊倒敵人時推進；有進展時回傳 true */
export function plotKill(s: SaveData, t: EnemyType): boolean {
  let hit = false;
  chapterOf(s)?.goals.forEach((g, i) => { if (g.k === 'kill' && g.t === t && s.plot!.prog[i] < g.n) { s.plot!.prog[i]++; hit = true; } });
  return hit;
}
export interface Clue { i: number; x: number; z: number; name: string; got: string; foes: { id: string; t: EnemyType; x: number; z: number }[] }
/** 本章在這張地圖上尚未調查的線索 */
export function clueIn(s: SaveData, z: ZoneId, w: World): Clue | null {
  const c = chapterOf(s), i = c?.goals.findIndex((g, k) => g.k === 'find' && g.z === z && !s.plot!.prog[k]) ?? -1, g = c?.goals[i];
  if (g?.k !== 'find') return null;
  const seed = hash(`${s.plot!.id}${s.plot!.ch}`), at = openSpot(z, w, seed, 3) ?? openSpot(z, w, seed, 1.6);
  if (!at) return null;
  const R = rng(seed);
  return { i, ...at, name: g.name, got: g.got, foes: (g.foes ?? []).map((t, k) => { const a = k * 2.4 + R(), r = 2 + (k % 3) * 0.6; return { id: `plot:${s.plot!.id}${s.plot!.ch}:${k}`, t, x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r }; }) };
}
export interface BossSpot { i: number; t: EnemyType; x: number; z: number; got: string; foes: { id: string; t: EnemyType; x: number; z: number }[] }
/** 本章要在這張地圖擊敗的首領；有首領房間的地圖就佔用那裡 */
export function bossIn(s: SaveData, z: ZoneId, w: World): BossSpot | null {
  const i = chapterOf(s)?.goals.findIndex((g, k) => g.k === 'boss' && g.z === z && !s.plot!.prog[k]) ?? -1, g = chapterOf(s)?.goals[i];
  if (g?.k !== 'boss') return null;
  const seed = hash(`boss${s.plot!.id}`), at = w.lair ?? w.enemies.find((e) => isBoss(e.t)) ?? openSpot(z, w, seed, 3) ?? openSpot(z, w, seed, 1.6);
  if (!at) return null;
  return { i, t: g.t, x: at.x, z: at.z, got: g.got, foes: (g.foes ?? []).map((t, k) => ({ id: `plot:boss${s.plot!.id}:${k}`, t, x: at.x + Math.sin(k * 1.9) * 3.5, z: at.z + Math.cos(k * 1.9) * 3.5 })) };
}
export const beatBoss = (s: SaveData, b: { i: number }) => { if (s.plot && !s.plot.end) s.plot.prog[b.i] = 1; };
export const findClue = (s: SaveData, c: Clue) => { if (s.plot && !s.plot.end) s.plot.prog[c.i] = 1; };

export interface PlotStep { outro: string; /** 達成的結局 */ end?: Ending; first?: boolean; token: number; xp: number; items: [ItemId, number][] }
/** 完成目前章節；有抉擇的章節必須帶選項 */
export function advancePlot(s: SaveData, choice?: string): PlotStep | string {
  const p = s.plot, c = chapterOf(s);
  if (!p || !c || !plotReady(s)) return '本章的目標還沒完成';
  const o = c.pick?.options.find((x) => x.id === choice);
  if (c.pick && !o) return '請先做出選擇';
  if (o?.need && !o.need.ok(s, p.picks)) return `條件不足：${o.need.text}`;
  const all: Cost = {};
  for (const g of c.goals) if (g.k === 'bring') for (const [id, n] of Object.entries(g.cost)) all[id as ItemId] = (all[id as ItemId] ?? 0) + n!;
  if (Object.keys(all).length && !pay(s, all)) return '材料不足';
  if (o) p.picks[c.pick!.key] = o.id;
  const d = PLOTS[p.id], step: PlotStep = { outro: c.outro, token: 10 + p.ch * 5, xp: 40 + p.ch * 40, items: p.ch % 2 ? [['parts', 2]] : [['medkit', 1]] };
  if (++p.ch < d.chapters.length) { p.prog = d.chapters[p.ch].goals.map(() => 0); return step; }
  p.ch = d.chapters.length - 1; p.end = d.end(p.picks);
  setAfter(s, p.id, p.end);
  const key = `${p.id}:${p.end}`, ends = (s.ends ??= []);
  step.end = d.endings.find((e) => e.id === p.end); step.first = !ends.includes(key);
  if (step.first) { ends.push(key); step.token = 100; step.xp = 500; step.items = [['skill_book', 2], ['blueprint', 8]]; }
  return step;
}
export const endingKeys = PLOT_IDS.flatMap((id) => PLOTS[id].endings.map((e) => `${id}:${e.id}`));
export const validEnds = (x: unknown) => Array.isArray(x) && new Set(x).size === x.length && x.every((k) => endingKeys.includes(k as string));
export function validPlot(x: unknown): boolean {
  const p = x as PlotState;
  if (typeof x !== 'object' || x === null || !isPlot(p.id)) return false;
  const d = PLOTS[p.id], c = d.chapters[p.ch];
  return Number.isInteger(p.ch) && !!c && Array.isArray(p.prog) && p.prog.length === c.goals.length && p.prog.every((n) => Number.isInteger(n) && n >= 0 && n <= 999)
    && typeof p.picks === 'object' && p.picks !== null && Object.entries(p.picks).every(([k, v]) => d.chapters.some((q) => q.pick?.key === k && q.pick.options.some((o) => o.id === v)))
    && (p.end === undefined || d.endings.some((e) => e.id === p.end));
}
