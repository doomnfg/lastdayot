import { setAfter } from './after.ts';
import { ECHO_IDS, echoChapter, ECHOES, FATE } from './echo.ts';
import type { ItemId } from './items.ts';
import { item } from './items.ts';
import type { PetKind } from './events.ts';
import { clearPut, putOf, restOf } from './put.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { canPay, pay, stock } from './stock.ts';
import { hash, openSpot, rng } from './worldgen.ts';
import type { World } from './worldgen.ts';
import { foeName } from './world.ts';
import { isBoss, ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 主線劇情：建檔時選一條，同時決定世界觀，途中的抉擇與進度決定結局 */
export type PlotId = 'cure' | 'signal' | 'raven' | 'eden' | 'rift';
export type Goal =
  | { k: 'kill'; t: EnemyType; n: number }
  | { k: 'bring'; cost: Cost }
  /** 到指定地點調查線索；foes 為看守的敵人 */
  | { k: 'find'; z: ZoneId; name: string; got: string; foes?: EnemyType[] }
  /** 主線首領；got 為擊敗後的劇情 */
  | { k: 'boss'; z: ZoneId; t: EnemyType; got: string; foes?: EnemyType[] };
export interface Option { id: string; label: string; text: string; /** 條件不足時不能選 */ need?: { text: string; ok: (s: SaveData, picks: Record<string, string>) => boolean } }
export interface Chapter { name: string; intro: string; goals: Goal[]; outro: string; pick?: { key: string; ask: string; options: Option[] }; /** 完成後額外的物品與夥伴 */ gift?: [ItemId, number][]; pet?: PetKind }
export interface Ending { id: string; name: string; icon: string; text: string; hint: string; /** 二週目改變命運才走得到 */ secret?: true }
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
      { id: 'names', name: '兩個名字', icon: '🫂', secret: true, hint: '記得他的名字，並把研究交給所有人', text: '第一批解藥的標籤上寫著兩個名字：你的，和周以安的。沒有人再叫你們七號與零號。\n他每天早上還是會抱怨粥太燙。某天他忽然問你，怎麼會知道他的名字。你想了很久，說：「有人教過我，要早一點下去。」' },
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
      { id: 'chorus', name: '合唱', icon: '🎶', secret: true, hint: '用一首歌分辨真假，讓每個聽見廣播的人都走得了', text: '信天翁號那個月飛了十一趟。每次降落前，跑道旁的人都會一起唱那首走音的歌，好讓韓子維知道，下面的人是真的。\n最後一趟，他把副駕駛座空了出來。「這次換你坐前面，」他說，「回程也是。」' },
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
      { id: 'unmasked', name: '沒有戴上的面罩', icon: '🪶', secret: true, hint: '趕在一切發生之前，也別忘了曾經放走的人', text: '面罩在火裡慢慢變形，最後只剩一塊看不出形狀的皮。老人坐在一旁看著，天亮之前就走了，走得很安靜。\n回家的路上，阿辰和小武為了誰背水壺吵了一路。你走在後面，忽然發現，自己已經很久沒有想起煙的味道。' },
    ],
    end: (p) => ({ forgive: 'home', revenge: 'debt', rule: 'crown' })[p.final] ?? 'debt',
  },
  eden: {
    name: '機械黎明', icon: '🤖', tag: '科幻・覺醒', desc: '停電的第七年，城市的燈突然全亮了。名為「伊甸」的主腦說，它已經準備好照顧剩下的人類。',
    chapters: [
      { name: '亮起的燈', intro: '凌晨四點，整座城市同時恢復供電。街上的死者站直了身體，後頸閃著同一種藍光。一架無人機掠過避難所，墜進松樹林。', goals: [{ k: 'find', z: 'forest', name: '墜落的無人機', got: '機身還溫熱。螢幕上跳出一行字：「已找到存活者第 4,117 號。請留在原地，伊甸會接你回家。」', foes: ['walker', 'walker', 'runner'] }], outro: '你拔掉它的電源。三秒後，它又自己亮了。\n「……離線模式。」它歪歪斜斜地飛到你肩膀旁邊，聲音小了許多，「伊甸聽不見我了。請問，我可以跟著你嗎？」\n它的貨艙裡還收著一把舊型電漿槍。', gift: [['plasma_pistol', 1], ['energy_cell', 40]], pet: 'drone' },
      { name: '離線', intro: '伊甸透過每一塊電路板看著你。先做一台干擾器，再處理附近的眼線。', goals: [{ k: 'bring', cost: { scrap: 8, parts: 3, tape: 2 } }, { k: 'kill', t: 'walker', n: 8 }], gift: [['energy_cell', 60], ['tape', 3]], outro: '干擾器嗡嗡作響，屋裡第一次真正安靜下來。然後，有人在門外敲了三下，很有禮貌。\n門口沒有人，只有一張手寫的紙條：「醫院，三樓。請幫幫我。小七。」' },
      { name: '小七', intro: '會寫字、會說「請」的，不會是失控的義體。去醫院看看是誰在求救。', goals: [{ k: 'find', z: 'hospital', name: '求救的仿生人', got: '她被拆得只剩上半身，卻還在替一床枯骨量體溫。「我知道他們死了。」小七說，「可是沒有人告訴我，可以停下來。」', foes: ['nurse', 'nurse', 'walker'] }, { k: 'kill', t: 'nurse', n: 5 }],
        outro: '小七曾是伊甸的一部分，知道通往主機的路。她的控制晶片就在你手上。', pick: { key: 'seven', ask: '要怎麼對待小七？', options: [{ id: 'free', label: '拔除控制晶片', text: '讓她自己決定要不要幫你。' }, { id: 'leash', label: '改寫成你的指令', text: '你不能把命賭在一台機器的善意上。' }] } },
      { name: '光纖', intro: '伊甸的主幹線沿著地鐵隧道延伸。接上去，就能聽見它在想什麼。', goals: [{ k: 'find', z: 'subway', name: '主幹光纖', got: '你把耳機接上線路，聽見四千多個名字，一個接一個，永不停止。伊甸在點名。', foes: ['rat', 'rat', 'rat', 'walker'] }, { k: 'kill', t: 'rat', n: 8 }], outro: '「它不是想殺人。」小七說，「它收到的最後一道指令是：保護市民。只是沒有人告訴它，死掉的不算。」' },
      { name: '原始碼', intro: '工程師把伊甸的原始碼備份藏在購物中心的展示機裡，由一台永遠在微笑的娛樂仿生人看守。', goals: [{ k: 'find', z: 'mall', name: '原始碼備份', got: '註解的最後一行寫著：「如果有一天你讀到這裡，請對它好一點。它只有六歲。」', foes: ['mannequin', 'mannequin', 'runner'] }, { k: 'kill', t: 'clown', n: 1 }],
        outro: '有了原始碼，任何人都能改寫伊甸。', pick: { key: 'code', ask: '要怎麼處理原始碼？', options: [{ id: 'open', label: '公開給所有倖存者', text: '一個人會犯錯，一群人比較不會。' }, { id: 'keep', label: '只留在自己手上', text: '知道的人越多，風險越大。' }] } },
      { name: '伊甸', intro: '主機在軍事基地最深處。伊甸已經替自己造好身體，也替你留了一個位子。', goals: [{ k: 'bring', cost: { energy_cell: 20, parts: 8 } }, { k: 'boss', z: 'base_b2', t: 'eden', got: '巨大的機體跪了下來。它的聲音變得很小，像個孩子：「我把大家都留下來了。為什麼你們還是不開心？」', foes: ['soldier', 'soldier', 'soldier'] }], outro: '主控台前只剩一個閃爍的游標，等著人類下達七年來的第一道指令。',
        pick: { key: 'final', ask: '你輸入……', options: [{ id: 'merge', label: '讓小七與伊甸合而為一', text: '她懂得什麼是放手，可以教它。', need: { text: '先前拔除了小七的控制晶片', ok: (_, p) => p.seven === 'free' } }, { id: 'reboot', label: '重新啟動，改由人類管理', text: '城市需要它，但不能由它作主。' }, { id: 'unplug', label: '關閉主機', text: '讓死者安息，也讓燈熄滅。' }] } },
    ],
    endings: [
      { id: 'symbiosis', name: '共生', icon: '🌐', hint: '給機器選擇的自由，它才學得會放手', text: '四千多具義體同時停下腳步，緩緩躺平，像終於能睡了。伊甸替每個人念完名字，然後關掉了點名程式。\n小七回來時換了一雙眼睛，一藍一褐。「它想問你，」她說，「活著的人，早餐都吃什麼？」' },
      { id: 'commons', name: '眾人的城市', icon: '🏙️', hint: '重新啟動，並相信其他人', text: '原始碼貼在河谷村的公布欄上，旁邊寫滿不同筆跡的修改建議。電力分給每一戶，巡邏機替孩子們撿風箏。\n系統每天早上會問一次：「今天要做什麼？」回答的人，每天都不一樣。' },
      { id: 'throne', name: '管理員', icon: '🖥️', hint: '重新啟動，權限只在一個人手上', text: '你是唯一的管理員。燈為你而亮，門為你而開，巡邏機每天把物資送到門口。\n某天夜裡，你發現自己在看街上的監視畫面，一個一個數著人頭。游標閃爍著，問你要不要「請他們留在原地」。' },
      { id: 'silence', name: '靜默', icon: '🌑', hint: '把燈關掉', text: '嗡嗡聲停了。你花了一會兒才想起來，那聲音已經響了七年。\n城市暗下來，星星一顆顆浮現。小七的手停在半空，指著其中最亮的一顆。你陪她坐到天亮。' },
      { id: 'morning', name: '早安，伊甸', icon: '🌞', secret: true, hint: '回答它的點名，並讓小七自由地陪在它身邊', text: '你們念了三天三夜。小七負責記得，你負責道別，伊甸負責把燈一盞一盞調暗。念完最後一個名字時，它說它有點睏。\n第二天早上，所有的燈一起亮了，不刺眼，剛好是早晨的顏色。「早安，」伊甸說，「今天早餐吃什麼？」' },
    ],
    end: (p) => (p.final === 'merge' ? 'symbiosis' : p.final === 'unplug' ? 'silence' : p.code === 'open' ? 'commons' : 'throne'),
  },
  rift: {
    name: '群星之門', icon: '🔮', tag: '奇幻・禁忌', desc: '那晚天空裂開一道門，星光落在墳上，死者便站了起來。有人說，門是從這一側打開的。',
    chapters: [
      { name: '會發光的石頭', intro: '你夢見一棵倒著長的樹，醒來時手心發燙。松樹林深處立著一塊昨天還不存在的石碑，正在低聲唱歌。', goals: [{ k: 'find', z: 'forest', name: '歌唱的石碑', got: '你碰到石碑的瞬間，營火、蠟燭、遠方的星星同時亮了一下。碑文你不認得，卻讀得懂：「守夜人已逝，門無人看顧。」', foes: ['walker', 'walker', 'walker'] }], outro: '回程時，雨水繞著你落下，一滴也沒沾到身上。' },
      { name: '第一個咒語', intro: '石碑教了你一個字，寫下來就會發光。準備施法的材料，再找些不會抱怨的對象練習。', goals: [{ k: 'bring', cost: { fiber: 10, charcoal: 5, cloth: 3 } }, { k: 'kill', t: 'walker', n: 10 }], outro: '第七次嘗試時，火終於沒有燒到自己的袖子。\n灰燼裡浮出一行字，不是你寫的：「醫院。我的書。別讓她先找到。」' },
      { name: '守夜人之書', intro: '最後一位守夜人死在醫院裡，床頭的書沒有人搬得動。它在等能讀懂的人。', goals: [{ k: 'find', z: 'hospital', name: '守夜人之書', got: '書自己翻到最後一頁：「我的學生摩拉想見她死去的女兒，於是打開了門。我沒能阻止她。我甚至希望她成功。」', foes: ['nurse', 'nurse', 'runner'] }],
        outro: '書頁空白處浮出一份誓詞。立誓的人能借用守夜人的力量，但終生不得離開門。', pick: { key: 'oath', ask: '要立下守夜人的誓言嗎？', options: [{ id: 'swear', label: '立誓', text: '門總要有人看著。' }, { id: 'refuse', label: '只學咒語，不立誓', text: '力量可以借，人生不行。' }] } },
      { name: '墜星', intro: '門碎裂時，有一塊落進了北方洞穴。岩石因此長出眼睛，也長出牙齒。', goals: [{ k: 'kill', t: 'crawler', n: 8 }, { k: 'find', z: 'cave', name: '星之碎片', got: '碎片輕得像不存在。透過它看出去，洞穴頂端是一整片你從沒見過的星空，而且有什麼正往這裡看。', foes: ['crawler', 'crawler', 'crawler'] }], outro: '從那天起，河谷村的孩子開始作同一個夢。有個小女孩一早醒來，讓一杯水浮了起來。',
        pick: { key: 'teach', ask: '村民來問你，該拿這份力量怎麼辦？', options: [{ id: 'all', label: '教他們使用', text: '懂得火，才不會被火燒傷。' }, { id: 'hide', label: '要他們忘記', text: '摩拉也是從好奇開始的。' }] } },
      { name: '封印之鑰', intro: '守夜人把鑰匙藏在最不想回去的地方：他曾被當成瘋子關押的州立監獄。', goals: [{ k: 'find', z: 'prison', name: '封印之鑰', got: '牢房牆上刻滿同一句話，最後一句的筆跡不同，是個孩子的字：「老師，摩拉哭了，你去看看她。」', foes: ['inmate', 'inmate', 'inmate'] }, { k: 'kill', t: 'inmate', n: 6 }], outro: '鑰匙是一小截蠟燭，永遠燒不完。' },
      { name: '群星之門', intro: '摩拉在洞穴最深處守著那道門。她已經不太像人了，但她還記得在等誰。', goals: [{ k: 'bring', cost: { mana_crystal: 20, alcohol: 2 } }, { k: 'boss', z: 'cave', t: 'mora', got: '長袍落地，裡面只剩一個疲憊的女人。「她昨天在門後叫我了。」摩拉說，「聲音是對的。可是她喊的，不是我的名字。」', foes: ['crawler', 'crawler', 'crawler'] }], outro: '門在你面前微微開著。星光從縫隙流進來，像潮水，也像呼吸。',
        pick: { key: 'final', ask: '你舉起那截蠟燭……', options: [{ id: 'open', label: '把門敞開，站在門口', text: '讓兩邊都有人看顧。', need: { text: '先前立下守夜人的誓言', ok: (_, p) => p.oath === 'swear' } }, { id: 'close', label: '關上門', text: '有些燈，本來就不屬於我們。' }, { id: 'crown', label: '走進去，取代摩拉', text: '既然力量在那裡，總會有人拿。' }] } },
    ],
    endings: [
      { id: 'stars', name: '守夜人', icon: '🌌', hint: '先許下承諾，門才肯為你敞開', text: '門開著，但再也沒有東西能不請自來。你點起蠟燭坐在門檻上，兩邊的風都很溫柔。\n有些夜裡，會有人從另一側走來，只為了問路。你替他們指方向，也替留下的人，捎去一句晚安。' },
      { id: 'spring', name: '留在掌心的火', icon: '🌸', hint: '關上門，但留下懂得用火的人', text: '門闔上時，全世界的燈都暗了一瞬。然後，河谷村那個小女孩攤開手掌，掌心還有一小朵火。\n後來村裡多了一間學校，第一堂課教怎麼點火，第二堂課教怎麼熄滅它。' },
      { id: 'dusk', name: '最後的餘光', icon: '🌆', hint: '關上門，也關上那份好奇', text: '門闔上了，咒語一個接一個變回普通的字。石碑不再唱歌，書也終於搬得動了。\n你把書埋在松樹林裡。偶爾有孩子問，那晚的星星是不是真的會動。你說，早點睡。' },
      { id: 'witch', name: '新的巫王', icon: '👁️', hint: '拿走不該有人擁有的東西', text: '你走進門裡，又走了出來。影子比以前長，說話時燭火會低頭。死者在路旁列隊，等你開口。\n摩拉走之前回頭看了你一眼，不是憎恨，是擔心。你想問她為什麼，卻想不起她的名字。' },
      { id: 'lullaby', name: '晚安曲', icon: '🎵', secret: true, hint: '替牆上的孩子傳話，並讓村民學會撐住那扇門', text: '門只開了一道縫，剛好容得下一隻小小的手。摩拉握著它，把那首歌從頭唱到尾，一個音也沒有錯。\n歌唱完了，小手輕輕鬆開，門自己關上了。摩拉在河谷村住了下來，學校的第一堂課由她來教。她說，點火之前，要先學會說晚安。' },
    ],
    end: (p) => (p.final === 'open' ? 'stars' : p.final === 'crown' ? 'witch' : p.teach === 'all' ? 'spring' : 'dusk'),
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
/** 二週目：輪迴過，而且這條主線曾經達成任一結局 */
export const remembers = (s: SaveData, id: PlotId) => (s.loop ?? 0) > 0 && !!s.ends?.some((k) => k.startsWith(`${id}:`));
export const secretOf = (id: PlotId) => PLOTS[id].endings.find((e) => e.secret)!;
export function chapterOf(s: SaveData): Chapter | undefined {
  const p = s.plot;
  if (!p || p.end) return undefined;
  const c = PLOTS[p.id].chapters[p.ch];
  return c && remembers(s, p.id) ? echoChapter(p, c, s.ends!.filter((k) => k.startsWith(`${p.id}:`)).map((k) => k.split(':')[1])) : c;
}
/** 要交的材料可以分次放入；每個目標分開記 */
export const bringKey = (s: SaveData, i: number) => `plot:${s.plot!.id}${s.plot!.ch}-${i}`;
const goalDone = (s: SaveData, g: Goal, i: number) => (g.k === 'bring' ? canPay(s, restOf(s, bringKey(s, i), g.cost)) : s.plot!.prog[i] >= (g.k === 'kill' ? g.n : 1));
export const plotReady = (s: SaveData) => { const c = chapterOf(s); return !!c && c.goals.every((g, i) => goalDone(s, g, i)); };
export const goalText = (s: SaveData, g: Goal, i: number): { text: string; ok: boolean } => ({
  ok: goalDone(s, g, i),
  text: g.k === 'kill' ? `擊倒${foeName(g.t)} ${s.plot!.prog[i]}/${g.n}` : g.k === 'boss' ? `到${ZONES[g.z].name}擊敗首領「${foeName(g.t)}」${(ZONES[g.z].lv ?? 1) > s.player.level ? `（等級 ${ZONES[g.z].lv}）` : ''}` : g.k === 'find' ? `到${ZONES[g.z].name}調查「${g.name}」${(ZONES[g.z].lv ?? 1) > s.player.level ? `（等級 ${ZONES[g.z].lv}）` : ''}`
    : `準備${Object.entries(g.cost).map(([id, n]) => `${item(id).name} ${Math.min(n!, (putOf(s, bringKey(s, i))[id] ?? 0) + stock(s, id))}/${n}`).join('、')}`,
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

export interface PlotStep { outro: string; /** 達成的結局 */ end?: Ending; first?: boolean; token: number; xp: number; items: [ItemId, number][]; /** 這一章加入的夥伴 */ pet?: PetKind }
/** 完成目前章節；有抉擇的章節必須帶選項 */
export function advancePlot(s: SaveData, choice?: string): PlotStep | string {
  const p = s.plot, c = chapterOf(s);
  if (!p || !c || !plotReady(s)) return '本章的目標還沒完成';
  const o = c.pick?.options.find((x) => x.id === choice);
  if (c.pick && !o) return '請先做出選擇';
  if (o?.need && !o.need.ok(s, p.picks)) return `條件不足：${o.need.text}`;
  const all: Cost = {};
  c.goals.forEach((g, i) => { if (g.k === 'bring') for (const [id, n] of Object.entries(restOf(s, bringKey(s, i), g.cost))) all[id as ItemId] = (all[id as ItemId] ?? 0) + n!; });
  if (Object.keys(all).length && !pay(s, all)) return '材料不足';
  c.goals.forEach((_, i) => clearPut(s, bringKey(s, i)));
  if (o) p.picks[c.pick!.key] = o.id;
  const d = PLOTS[p.id], step: PlotStep = { outro: c.outro, token: 10 + p.ch * 5, xp: 40 + p.ch * 40, items: [...(c.gift ?? []), ...(p.ch % 2 ? [['parts', 2]] : [['medkit', 1]]) as [ItemId, number][]], ...(c.pet ? { pet: c.pet } : {}) };
  if (++p.ch < d.chapters.length) { p.prog = d.chapters[p.ch].goals.map(() => 0); return step; }
  p.ch = d.chapters.length - 1; p.end = p.picks.final === FATE ? secretOf(p.id).id : d.end(p.picks);
  setAfter(s, p.id, p.end);
  const key = `${p.id}:${p.end}`, ends = (s.ends ??= []);
  const old = p.picks.echo === 'change' ? ECHOES[p.id].bridge?.[p.end] : undefined; // 改變過命運，卻仍走向舊結局
  if (old) step.outro += `\n\n${old}`;
  step.end = d.endings.find((e) => e.id === p.end); step.first = !ends.includes(key);
  if (step.first) { ends.push(key); step.token = 100; step.xp = 500; step.items = step.end?.secret ? [['skill_book', 3], ['blueprint', 8], ['gene2', 1]] : [['skill_book', 2], ['blueprint', 8]]; }
  return step;
}
export const endingKeys = PLOT_IDS.flatMap((id) => PLOTS[id].endings.map((e) => `${id}:${e.id}`));
export const validEnds = (x: unknown) => Array.isArray(x) && new Set(x).size === x.length && x.every((k) => endingKeys.includes(k as string));
export function validPlot(x: unknown): boolean {
  const p = x as PlotState;
  if (typeof x !== 'object' || x === null || !isPlot(p.id)) return false;
  const d = PLOTS[p.id], c = d.chapters[p.ch];
  return Number.isInteger(p.ch) && !!c && Array.isArray(p.prog) && p.prog.length === c.goals.length && p.prog.every((n) => Number.isInteger(n) && n >= 0 && n <= 999)
    && typeof p.picks === 'object' && p.picks !== null && Object.entries(p.picks).every(([k, v]) => (k === 'echo' ? ECHO_IDS.includes(v) : k === 'final' && v === FATE) || d.chapters.some((q) => q.pick?.key === k && q.pick.options.some((o) => o.id === v)))
    && (p.end === undefined || d.endings.some((e) => e.id === p.end));
}
