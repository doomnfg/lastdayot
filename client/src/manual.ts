import { BLOOD } from '../../shared/blood.ts';
import { STEEL_LV } from '../../shared/rules.ts';
import { BAG_UP } from '../../shared/bagup.ts';
import { BAG_MAX, BAG_STEP } from '../../shared/forge.ts';
import { SAIL } from '../../shared/boat.ts';
import { BRANCH_LV } from '../../shared/branch.ts';
import { CREW_MAX } from '../../shared/crew.ts';
import { DEPOT } from '../../shared/depot.ts';
import { ENCHANTER } from '../../shared/enchanter.ts';
import { HORDE_EVERY } from '../../shared/events.ts';
import { ESCORT } from '../../shared/escort.ts';
import { GUILD } from '../../shared/guild.ts';
import { EVENT_LV } from '../../shared/happen.ts';
import { INN_PRICE } from '../../shared/inn.ts';
import { JOB_LV } from '../../shared/job.ts';
import { SHOP_ODDS } from '../../shared/maze.ts';
import { REALM_LV } from '../../shared/realm.ts';
import { BUILDS } from '../../shared/recipes.ts';
import { SHOPS } from '../../shared/village.ts';
import type { ShopId } from '../../shared/village.ts';
import { MOUNT_IDS, MOUNTS } from '../../shared/mount.ts';
import { EVO_LV } from '../../shared/petevo.ts';
import { ZONES } from '../../shared/zones.ts';
import type { ZoneId } from '../../shared/zones.ts';
import { $, modal } from './ui.ts';

/** 新手教學：各種服務的用途、地點與開放條件；等級、時間與價格直接取自規則，改數值時不必改這裡 */
export interface Entry { icon: string; name: string; text: string; /** 地點或開啟方式 */ at?: string; /** 開放等級 */ lv?: number; /** 時間、費用等條件 */ when?: string }
export interface Chapter { id: string; tab: string; title: string; lead: string; items: Entry[] }
const hour = (n: number) => `${n}:00`;
const open = (id: ShopId) => { const o = SHOPS[id].open; return o ? `${hour(o[0])}–${o[1] < o[0] ? '隔日 ' : ''}${hour(o[1])}` : '整天營業'; };
const zone = (z: ZoneId): Pick<Entry, 'lv'> => ({ lv: ZONES[z].lv });
const build = (t: keyof typeof BUILDS): Pick<Entry, 'icon' | 'lv'> => ({ icon: BUILDS[t].icon, lv: BUILDS[t].lv > 1 ? BUILDS[t].lv : undefined });

export const CHAPTERS: Chapter[] = [
  { id: 'start', tab: '第一天', title: '先活過第一個晚上', lead: '現實 12 分鐘是遊戲的一天。晚上 8 點到清晨 5 點半喪屍更兇猛，天黑前把下面六步做完。', items: [
    { icon: '🪵', name: '1. 撿樹枝與碎石', text: '走近後按互動撿起來，湊到木頭與石頭各 3 個。', at: '避難所地上' },
    { icon: '🪓', name: '2. 做石斧、石鎬與木矛', text: '打開背包，右邊就是製作清單。做好後點兩下拿在右手。', at: '背包' },
    { icon: '🛠️', name: '3. 蓋工作台、營火與儲物箱', text: '工作台解鎖更多製作，營火可以烤肉、煮乾淨的水，儲物箱放不想帶出門的東西。', at: '建造' },
    { icon: '🧱', name: '4. 圍一間小屋', text: '先鋪地板，再沿地板邊緣蓋牆與門。門會自動開關。', at: '建造' },
    { icon: '🥫', name: '5. 吃飽喝足', text: '左上角的食物與水分歸零會一直扣血。兩項都高於 40 才會慢慢回血。', at: '背包，點兩下使用' },
    { icon: '🛏️', name: '6. 蓋床睡覺', text: '晚上 6 點後可以睡到清晨 6 點並回血。附近有敵人或當晚有屍潮時不能睡。', at: '避難所', lv: BUILDS.bed.lv },
    { icon: '🎯', name: '接下來做什麼', text: '右上角一直會顯示下一個目標，照著做就會依序認識每種玩法。走到地圖邊緣可以前往其他地方；四面有牆的室內要從南側的「出口」門離開。' },
    { icon: '🎓', name: '忘記操作', text: '進入遊戲後打開選單，選「新手引導」可以重看一步一步的操作教學。', at: '選單' },
  ] },
  { id: 'keys', tab: '操作', title: '電腦與手機的操作', lead: '前面是電腦按鍵，後面是手機與平板的按鈕。', items: [
    { icon: '🏃', name: '移動與奔跑', text: '電腦：W A S D 或方向鍵，連點同方向並按住奔跑。手機：左下搖桿，推到最外圈奔跑。奔跑會消耗體力。' },
    { icon: '⚔️', name: '攻擊', text: '電腦：空白鍵自動鎖定，左鍵朝游標攻擊，H 切換瞄準部位。手機：⚔️ 自動鎖定，點畫面朝那裡攻擊。矛會貫穿、斧會橫掃、鎚會打暈、刀劍第三刀更痛。' },
    { icon: '💥', name: '蓄力重擊', text: '電腦：按住 U 或滑鼠中鍵，蓄滿後放開。手機：按住 💥。消耗 25 體力，每種武器的重擊都不一樣，點武器看說明。' },
    { icon: '🎯', name: '鎖定目標', text: '電腦：按 ` 鍵（Tab 上方）。手機：🎯。角色會一直面向牠，攻擊與技能都朝牠打；打倒後自動換下一隻，走遠就解除。' },
    { icon: '💨', name: '翻滾閃避', text: '電腦：Shift。手機：💨。翻滾中不會受傷，在最後一刻閃開還會反擊加傷。' },
    { icon: '✋', name: '互動', text: '電腦：E，砍樹挖礦要按住。手機：「互動」。' },
    { icon: '⛏️', name: '自動採集', text: '電腦：Q。手機：「自動採集」。會自己找資源，遇到敵人會反擊，血少時自動補血。按 Y（手機：選單「採集素材」）可以指定只採哪幾種素材。' },
    { icon: '🥷', name: '潛行', text: '電腦：C。手機：「潛行」。動物與敵人較難發現你，偷襲還沒發現你的敵人有三倍傷害。' },
    { icon: '🎒', name: '背包', text: '電腦：Tab 或 I。手機：🎒。點一下看說明，點兩下使用或裝備，拖曳可以搬動，箱子開著時點兩下會快速轉移。' },
    { icon: '🗺️', name: '地圖、建造與其他頁面', text: '電腦：M 地圖、B 建造、K 技能、T 天賦、G 職業、L 主線、J 成就、F 寵物、Esc 選單。手機：右上角的圖示與 ☰。' },
    { icon: '💣', name: '投擲武器', text: '電腦：選用後按住 N 瞄準，放開丟出。手機：按住投擲鈕拖曳瞄準。' },
    { icon: '🧭', name: '轉動視角', text: '電腦：按住滑鼠右鍵拖曳，滾輪縮放，O 轉正。手機：兩指一起拖曳，兩指開合縮放，☰ 選單可轉正。擋在角色前面的樹與牆會變透明。' },
    { icon: '⌨️', name: '自訂按鍵', text: '電腦的按鍵都能換掉，換到已使用的鍵會互換。', at: '系統設定「自訂鍵盤按鍵」' },
    { icon: '🖥️', name: '調整畫面', text: '視角、解析度、字體大小與慣用手都可以改。', at: '這個頁面外的「系統設定」' },
    { icon: '📷', name: '拍照模式', text: '遊戲會暫停並隱藏介面，可以轉動鏡頭、換姿勢與濾鏡，再下載或分享照片。', at: '選單' },
  ] },
  { id: 'home', tab: '避難所', title: '把家變成生產基地', lead: '在避難所製作時會自動使用箱子裡的材料，不用先拿到身上。', items: [
    { ...build('workbench'), name: '工作台', text: '做武器、工具、背包，也能加裝武器配件、打孔與鑲嵌寶石。', at: '建造' },
    { ...build('furnace'), name: '熔爐', text: '把礦石煉成金屬錠，也能燒木炭。可以一次排很多份。', at: '建造' },
    { ...build('belt'), name: '輸送帶', text: '把後方設施的東西送到箭頭指的設施，按 R 轉向，可以轉彎與合流。機器做好的成品、機器人的作物會自動進箱子；箱子搬到箱子時，只搬目的箱標籤指定的種類。也能把 9mm 子彈送進砲塔。', at: '建造' },
    { ...build('assembler'), name: '自動組裝機', text: '選好要做的東西，再用輸送帶把裝材料的箱子接過來，就會自己備料製作。熔爐也能設定自動製作。機器上方會用藍字標出正在做什麼。離開遊戲的時間會一併補算。', at: '建造' },
    { ...build('dummy'), name: '練習木樁', text: '打它會顯示每秒傷害、最高一擊與總傷害，還會留下最近的紀錄，方便比較武器、附魔與寶石。', at: '建造' },
    { icon: '🔥', name: '野外營火', text: '在戶外地圖或異世界按 B（手機按右上角的 🔥）就能架營火，用原木 3、石塊 3。可以烤肉、烤魚、煮水、取暖。每張地圖一座，地圖重生或傳送門關閉時會消失。', at: '戶外探索地圖、異世界' },
    { ...build('kitchen'), name: '廚房', text: '一次烤兩份肉、煮兩瓶水。料理會有好幾個小時的加成，同時只有一種有效。', at: '建造' },
    { ...build('garden'), name: '菜圃與農作機器人', text: `播種後等收成，當季作物長得快，收成時有一半機率留下種子，技能「農業專家」可以提高。等級 ${BUILDS.robot.lv} 可以做農作機器人，替你播種、收成並放進箱子。`, at: '建造' },
    { ...build('grove'), name: '果樹園', text: '用樹苗與 3 個水果種下果樹，兩天後開始結果，之後每天都能摘。樹苗在摘野外水果時偶爾會得到。', at: '避難所建造' },
    { ...build('sprinkler'), name: '肥料與灑水器', text: '灑水器讓 3 格內的生長時間 −20%。肥料可以徒手製作，撒一次讓接下來 3 次收成的時間減半。', at: '避難所建造' },
    { ...build('hive'), name: '蜂箱', text: '放在菜圃或果樹旁會產蜂蜜，附近的收成也變多。蜂蜜能做蛋糕與藥膏。', at: '避難所建造' },
    { ...build('cask'), name: '釀酒桶', text: '水果可以做成果汁或果酒。酒放 1、3、7 天各有不同等級，喝了有加成，也能賣給酒館。', at: '避難所建造' },
    { ...build('rain'), name: '集雨器', text: '先放一排空瓶，會自動裝滿乾淨的水。', at: '建造' },
    { ...build('chest'), name: '儲物箱與大櫃子', text: '用材料升級可以增加格數與單格上限，還有一鍵整理與放入同類物品。先選分類或搜尋，再按「移入篩選的物品」可以整批放進去。按「🏷️ 標籤」取名並指定要收的種類，之後在背包按「分送」就會自動放進對應的箱子。', at: '建造' },
    { ...build('rift'), name: BUILDS.rift.name, text: `${BUILDS.rift.slots} 格，可堆疊的物品沒有單格上限，雜物多了就靠它。`, at: '建造' },
    { ...build('recycler'), name: '物品分解機', text: '把不要的裝備拆回材料，最多退回一半。', at: '建造' },
    { ...build('turret'), name: '砲塔與陷阱', text: '尖刺陷阱和放了子彈的自動砲塔會幫忙守家。', at: '建造' },
    { ...build('pen'), name: '牧場', text: '潛行靠近野生的雞、羊、豬並餵食幾次，就會跟你回家。放入飼料後定期產出。', at: '建造「畜欄」' },
    { ...build('beacon'), name: '信標', text: '全家一座，提供恢復、移速、減傷等加成，離家也保有一半。', at: '建造' },
    { icon: '📐', name: '搬移、染色與藍圖', text: '建造工具可以移動、拆除、升級與換色。藍圖能記下整個格局，之後重建或分享給朋友。', at: '建造' },
    { icon: '🧑‍🌾', name: '倖存者夥伴', text: `從外地救回來的人會住進避難所，最多 ${CREW_MAX} 位，每人要一張床。可以安排守衛、採集、煮飯，或派出去找物資。守衛可以配發武器與防具，槍與弓的彈藥放在儲物箱就會自己拿；倒地後會自己站起來。`, at: '野外的紫點' },
    { icon: '🤝', name: '守衛成長與同行', text: '守衛和同行的夥伴打倒敵人會升級，4 級和 8 級各選一項專長。按「帶出門」後，對方會跟你去野外打怪、撿素材。', at: '倖存者面板' },
    { icon: '🔨', name: '修繕夥伴', text: '把夥伴的工作設為「修繕」，會自動走去修受損的牆與設施。', at: '避難所的夥伴' },
    { ...build('generator'), name: '電力設施', text: '發電機燒木炭、原木或能源電池，供應探照燈、通電鐵絲網與警報器。不必拉線，電力不足時先蓋的優先。', at: '建造' },
    { ...build('cellar'), name: '地下室', text: '走下入口就是可以布置的地下空間，能擴建兩次。屍潮時躲在下面，怪物會改為攻打入口。', at: '建造' },
    { ...build('stand'), name: '展示架與戰利品牆', text: '放上去的武器、印記與收藏會直接出現在架上，朋友來參觀也看得到。', at: '建造' },
    { icon: '😄', name: '心情與故事', text: '吃得好、床夠、擺設多，倖存者的心情就好，做事更快也更會打；每天可以請每人吃一頓料理。相處夠久會說起自己的故事，完成兩段後成為知己，得到永久加成。', at: '倖存者面板' },
    { icon: '📣', name: '夥伴指令', text: '帶夥伴出門時，畫面左側可以下令：跟緊、守在這裡、集火、撿東西。再點一次就恢復自由行動，也能按 ] 切換。' },
    { icon: '💫', name: '合擊', text: '和寵物或夥伴在 3 秒內打同一個目標會累積能量，滿了按 [ 或點「合擊」放出合體技。三方都在場時威力更大。' },
    { icon: '🐕', name: '寵物', text: '在野外餵食流浪動物幾次就會跟你回家。可以升級、穿護甲，並選擇跟隨或留守。等級 2、5、8 各得一點技能，可學撲倒、撿東西、加大馱袋、護主、強健與兇猛。', at: '例如松樹林的流浪狗' },
  ] },
  { id: 'visitor', tab: '訪客任務', title: '會來找你的人與任務', lead: '代幣可以從喪屍、寶箱和任務得到，交易時會合計背包與箱子裡的代幣。', items: [
    { icon: '☠️', name: '賞金獵人', text: '冒險者公會每天公布三隻有名號的強化怪物，寫明地圖、方位與特性。打倒得到獵人徽章，可換技能書、基因優化液與獵頭刃。', at: '冒險者公會的「懸賞」分頁' },
    { icon: '🪪', name: '冒險者公會', text: '到公會接委託，完成後回來交件。冒險者之證從 F 升到 S 級：先完成幾件同級以上的委託，再通過公會長的考核。接下的委託沒有期限，也不會被每日更新換掉；放棄要付違約金並扣信用。高等級委託看等級、防禦與武器，A 級起要帶寵物或夥伴。', at: '河谷村西南角', when: '告示板每天 6:00 更新' },
    { icon: '🔍', name: '鑑定師', text: 'D 級以上可以鑑定「未鑑定遺物」，開出寶石、技能書、稀有金屬或基因優化液，證件等級越高越容易開出好東西。', at: '冒險者公會的「鑑定」分頁' },
    { icon: '🛒', name: '行動商人', text: '以物換物，貨單每次不同。', at: '避難所', when: '每 3 天來一次，9:00–18:00' },
    { icon: '🎰', name: '旅行商人', text: '用代幣買東西，旁邊還有三台拉霸機：幸運機出外出補給、黃金機出技能書與寶石、末日機有機會開出傳說武器。', at: '避難所', when: '每 3 天來一次，9:00–19:00' },
    { icon: '🧟', name: '屍潮', text: '三波喪屍會攻打避難所。等級 10、20、30、40 時會各變強一次：數量更多、更耐打，最後一波還有巨屍壓陣。通關異世界傳送門超過 6 次後，屍潮有時會變成異世界軍團。提前修好牆、放砲塔並留在家裡，守住會出現獎勵寶箱，小地圖上閃爍的就是。倒數顯示在畫面上方。', at: '避難所', when: `每 ${HORDE_EVERY} 天，21:00` },
    { icon: '📋', name: '屍潮戰報', text: '守完屍潮會列出受損最重的方向與補強建議，之後也能從選單重看。', at: '選單' },
    { icon: '🩸', name: '血月之夜', text: `敵人變強、數量更多，掉落 ×${BLOOD.drop}。前一天會在畫面上方預告。野外還會出現緋紅領主，掉落血月結晶與緋月裝備的設計圖，每晚一隻。`, at: '野外與避難所', when: `第 ${BLOOD.from} 天起每 ${BLOOD.every} 天，20:00` },
    { icon: '🎁', name: '每日簽到', text: '七天一輪，漏簽不會歸零。離開一陣子再回來還有回歸禮。', at: '選單' },
    { icon: '📖', name: '主線劇情', text: '建立存檔時選一條主線，每條都有不同的世界觀與多種結局。', at: '主線頁' },
    { icon: '🚁', name: '世界事件', text: '外地會出現限時事件，例如救援被包圍的倖存者。出現時會通知並標在世界地圖；點兩下畫面上方的活動，就能直接出發。', at: '世界地圖', lv: EVENT_LV },
    { icon: '🎁', name: '節慶活動', text: '聖誕、新年、農曆新年、端午、中秋、萬聖節都有限定活動，用節慶代幣換獎勵。', at: '避難所的節慶使者', when: '依現實日期' },
  ] },
  { id: 'village', tab: '河谷村', title: '河谷村：交易、修裝備、休息', lead: '村裡不能動武，很安全。做村長任務與捐贈可以累積聲望，聲望愈高折扣愈多、商品也愈多。', items: [
    { icon: '🌀', name: '萬界交易', text: '行商墨白每天帶四個世界的客人來，用膠帶、罐頭、木柴這類普通材料，換丹藥或基因優化液。學會「丹道」技能，丹藥可以持續更久。每天另有 2 把異世界武器與 2 件套裝防具，要用異界結晶與代幣換。', at: '河谷村大門進來不遠' },
    { icon: '🏛️', name: '村公所', text: '村長有八個連續任務，也能每天捐贈物資換聲望，並發起村莊防衛戰。', at: '村子北側', when: open('chief'), ...zone('village') },
    { icon: '🧡', name: '護送任務', text: `陪一家人、醫師或商隊穿過危險地區。離太遠隊伍會停下來等你，伏擊時先保護他們，受傷可以用繃帶包紮。`, at: '村公所', lv: ESCORT.lv, when: `每天 ${ESCORT.daily} 趟` },
    { icon: '🏪', name: '雜貨店', text: '每天換一批商品，固定賣種子與回家捲軸，也收購你多出來的物資。', at: '村子西側', when: open('store') },
    { icon: '⚒️', name: '鐵匠馬卡斯', text: '修理裝備與強化，最高 +3，不會失敗。要先完成村長的「修好打鐵爐」才能強化。', at: '鐵匠鋪', when: open('smith') },
    { icon: '✨', name: `附魔師${ENCHANTER.name}`, text: '替武器、防具與盾牌附魔，也能強化與打洞。想知道她哪天來，去問馬卡斯。', at: '鐵匠鋪前面', when: `每 ${ENCHANTER.every} 天隨機來 1 天，${hour(ENCHANTER.open)}–${hour(ENCHANTER.close)}` },
    { icon: '🏥', name: '診所', text: '付代幣立即補滿生命，也賣繃帶、夾板與急救包。', at: '村子東側', when: open('clinic') },
    { icon: '🍺', name: '酒館', text: '打聽藏匿箱與下次屍潮的方向、雇用幫手，還能和對手玩德州撲克。', at: '村子東側', when: open('tavern') },
    { icon: '🛏️', name: '河谷旅店', text: '付錢睡覺，直接到清晨 6 點，生命全滿。有時會做夢，得到一天的加成。', at: '村子東北角', when: `18:00 後可投宿，原價 ${INN_PRICE} 代幣` },
    { icon: '📦', name: '村莊倉庫', text: '租用期間，在村裡就能使用避難所箱子裡的東西。', at: '酒館旁', when: `原價 ${DEPOT.price} 代幣租 ${DEPOT.days} 天` },
    { icon: '🛠️', name: '公共工作台', text: '不用回家也能製作、改造武器與鑲寶石。', at: '鐵匠鋪旁' },
    { icon: '🐟', name: '漁販', text: '收購漁獲，也賣魚餌與釣竿。每天有一種魚高價收購。', at: '雜貨店旁，漁港也有' },
    { icon: '🎲', name: '河谷賭場', text: '拉霸機、二十一點、輪盤與骰寶，用代幣下注。', at: '村子西北角' },
    { icon: '🥊', name: '地下競技場', text: '看選手對打並下注，或自己報名單挑。在這裡倒下不會掉東西。', at: '村子東南角的階梯' },
    { icon: '💛', name: '交情', text: '送對方喜歡的東西、完成委託可以提升好感，得到折扣與信物。', at: '各店面板的「交情」' },
    { icon: '🏗️', name: '投資店鋪', text: '每家店可以投資兩次，外觀會翻新，並永久提供更好的服務。', at: '各店面板' },
  ] },
  { id: 'world', tab: '外出探索', title: '從安全的地方慢慢往外走', lead: '世界地圖會標出危險度與路程。愈危險的地圖怪物愈強，低於建議等級時會更難打。第一次去新地方，帶好武器、食物、水和繃帶。部分地圖可以選簡單到地獄四種難易度。', items: [
    { icon: '🕳️', name: '隱藏地點', text: '松樹林、採石場、猛獸草原、加油站與醫院藏著地窖與密道，被殘牆擋住，轉動視角才看得到。地窖有物資，也可能有東西躲在裡面。' },
    { icon: '🍎', name: '水果樹', text: '徒手就能摘，摘完可以再砍成木材，地圖重生時又會結果。松樹林有蘋果、梨子、櫻桃，猛獸草原有芒果、橘子，孤島有椰子、香蕉，其他戶外地圖也有零星幾棵。水果可以直接吃，也能在廚房做成料理。', at: '避難所與戶外探索地圖' },
    { icon: '🌲', name: '松樹林', text: '木材、莓果與獵物，水塘可以裝水和釣魚。最適合第一站。', ...zone('forest') },
    { icon: '🦁', name: '猛獸草原', text: '全是動物的地圖，最適合收集生皮、皮革與肉。獵花鹿和兔子要潛行；狼成群出沒，花豹會撲擊，河馬守著水塘。晾皮架每個必有皮革。', ...zone('savanna') },
    { icon: '⛰️', name: '採石場', text: '石材與鐵礦的主要來源，要小心奔跑者。', ...zone('quarry') },
    { icon: '⛏️', name: '廢棄礦坑', text: '鐵、銅與更深處的銀、鈦、隕鐵。愈深需要愈好的鎬子。每層的礦車車站可以分次放入材料修理，修好後能快速往返並把礦石送回家。', ...zone('mine') },
    { icon: '🏥', name: '廢棄醫院', text: '大量藥品，庫房有技能書寶箱。2F 更危險。', ...zone('hospital') },
    { icon: '⛽', name: '廢棄加油站', text: '武器、零件與物資，有巨屍看守。', ...zone('gas') },
    { icon: '🏔️', name: '雪嶺營地', text: '終年寒冬，先穿暖。替營地的暖爐添木材或木炭取暖，捐物資讓營地升級，每級都有獎勵與加成。圍牆裡很安全，北邊冰洞有雪嶺巨獸。', ...zone('snowcamp') },
    { icon: '🚇', name: '地鐵站', text: '漆黑的月台擠滿變種鼠，記得帶光源。', ...zone('subway') },
    { icon: '🚉', name: '地鐵隧道', text: '從地鐵站軌道盡頭的隧道口走進去。沒有光源什麼都看不到；奔跑、開槍會累積聲響，滿了就湧出一群怪物，潛行不會發出聲響。聽到汽笛請離開軌道。', at: '地鐵站', ...zone('tunnel') },
    { icon: '🥚', name: '偷蛋與孵化', text: '巨鷹王與岩龍守著巢穴。潛行靠近，趁牠睡著時偷蛋，再跑到地圖邊緣；抱著蛋不能騎乘或傳送，被守護者打中 3 次蛋就會破。把蛋放進孵化箱，24 小時後孵出獅鷲或幼龍。', at: '猛獸草原、採石場', lv: BUILDS.incubator.lv },
    { icon: '🛍️', name: '購物中心', text: '代幣與名牌跑鞋，小心會動的假人。', ...zone('mall') },
    { icon: '⚓', name: '漁港與出海', text: `海釣稀有魚。修好漁船、等級 ${SAIL.lv} 後可以出海到孤島尋寶。`, ...zone('harbor') },
    { icon: '🏚️', name: '監獄、遊樂園、研究所', text: `給後期的你。監獄與遊樂園等級 ${ZONES.prison.lv}、研究所等級 ${ZONES.institute.lv}，都有首領與門鎖謎題。`, lv: ZONES.prison.lv },
    { icon: '💀', name: '倒下會怎樣', text: '身上的東西會留在原地成為遺物，地圖上會標示。你會在避難所醒來，回去撿就好。等級、技能與建築都不會消失。' },
  ] },
  { id: 'challenge', tab: '挑戰', title: '想打架時去這些地方', lead: '每週挑戰、首領連戰與噩夢試煉都不用帶自己的裝備。', items: [
    { icon: '🛡️', name: '村莊防衛戰', text: '和村民一起守住大門，依房屋剩餘耐久評分。完成前兩個村長任務後開放。', at: '村公所', when: '每天一場' },
    { icon: '🏰', name: '防衛戰（塔防）', text: '蓋塔擋住沿路前進的敵人。六張地圖，難度可以分開選。', at: '世界地圖' },
    { icon: '👻', name: '幽靈競速', text: '每週挑戰開始前可以選一位玩家的幽靈，迷宮裡會看到對方當時的走法，每到一層就顯示領先或落後幾秒。', at: '世界地圖「每週挑戰」' },
    { icon: '🔒', name: '怪物屋', text: '無盡迷宮第 2 層起，擺著三個寶箱的房間可能是陷阱。走進去會鎖門並湧出兩波怪物，清光才能開箱。', at: '無盡迷宮' },
    { icon: '🌀', name: '無盡地下迷宮', text: '愈深敵人愈強、物資愈多，途中可以選祝福。每 3 層有傳送門可以回家。偶爾會遇到擠滿怪物、沒有隔間的「怪物廣場」。', at: '世界地圖', ...zone('maze') },
    { icon: '🧳', name: '迷宮商人', text: `第 2 層起，每層約 ${Math.round(SHOP_ODDS * 100)}% 機率遇到。用身上的代幣買賣；也能偷光貨架，但店主會追殺你，三天內其他迷宮商人漲價一倍。`, at: '無盡地下迷宮' },
    { icon: '📜', name: '回家捲軸', text: '站著不動 3 秒，直接回避難所。移動或受傷會中斷，捲軸不會消失。異世界與挑戰中不能用。', at: '河谷村雜貨店、迷宮寶箱與迷宮商人' },
    { icon: '🌌', name: '異世界傳送門', text: '隨機出現在各地，同時最多 3 座，顏色代表難度：灰 D、綠 C、藍 B、紫 A、金 S。要打倒首領才能出來，還會得到異界結晶，可以做異次元背包、儲物櫃、界門羅盤與異世界家具。首領也會掉落該世界的套裝設計圖（飛仙、戰神、亡者、雙龍），學會後到工作台製作。部分房間有魚池，能釣到異世界的魚。', at: '世界地圖', lv: REALM_LV },
    { icon: '🎲', name: '噩夢試煉（肉鴿）', text: '從 1 級開始，攻擊自動施放，每升一級三選一強化。', at: '世界地圖或選單' },
    { icon: '🔥', name: '守住火種', text: '森林中央的營火不能熄滅。白天砍柴、搜刮、救回倖存者，晚上擋住撲向火光的怪物，每 5 夜會來一隻首領。', at: '世界地圖或選單' },
    { icon: '🚂', name: '末日列車', text: '在車站找煤炭送進爐子，再守住行駛中的列車。煤用完了列車會變慢，所以出發前盡量多裝；抵達第 5 站要打倒末班車長。', at: '世界地圖或選單' },
    { icon: '🛤️', name: '礦車追逐', text: '修好廢棄礦坑的三座車站後開放。上下移動切換三條軌道，閃開落石、撿金礦修車，並打退追兵。', at: '礦車車站、世界地圖或選單' },
    { icon: '👹', name: '首領連戰', text: '連續挑戰九隻首領，打完還能無限挑戰。', at: '選單' },
    { icon: '🏆', name: '每週挑戰', text: '每週規則不同，大家用同樣的裝備比誰走得深。', at: '選單' },
    { icon: '🐲', name: '世界首領', text: '所有玩家一起打同一隻首領，累積傷害排名。', at: '選單', when: '每天 3 場' },
    { ...build('altar'), name: '召喚祭壇', text: '收集各地首領掉落的印記，挑戰最強的「終焉之主」。', at: '避難所建造' },
  ] },
  { id: 'grow', tab: '變強', title: '角色與裝備怎麼變強', lead: '升級得到技能點，裝備則靠製作、強化、附魔和寶石。', items: [
    { icon: '🌳', name: '技能樹', text: '每升一級得 1 點，也能讀技能書。進階技能要先學會前置技能。獨特技能要完成試煉。', at: '技能頁' },
    { icon: '🧬', name: '基因優化液', text: '喝下後從生命、體力、攻擊、跑速選一項永久提升。最多喝初級 8、中級 6、高級 4 瓶；輪迴後加成保留，瓶數重新計算，跑速最多加到 +100%。中、高級用異界結晶調製，或打倒 A、S 級異世界首領取得。', at: '醫院、研究所、特種軍械庫、異世界' },
    { icon: '⚔️', name: '武器大師', text: '用同一類武器命中敵人就會熟練，每級傷害 +3%。3 級學會專屬招式，5 級再強化，還能改用第二招。打中敵人怕的武器類別時熟練加倍。', at: '技能頁' },
    { icon: '🎯', name: '怪物弱點', text: '每種敵人都怕一類武器（傷害 +25%）與一種屬性（+20%），屬性來自附魔與詞綴。打中 5 次就會記進圖鑑，之後血條上也看得到。', at: '圖鑑的「怪物」分頁' },
    { icon: '🛡️', name: '舉盾與完美格擋', text: '左手拿盾時，按 P、點一下右鍵或手機的 🛡️ 舉盾，受到的傷害減半。在被打中前一瞬間舉起就是完美格擋：不受傷，還會讓近身的敵人露出破綻，3 秒內傷害 +50%。' },
    { icon: '📒', name: '探索筆記', text: '16 張地圖各有 3 頁筆記與 1 處隱藏地點，靠近時小地圖會標出。找齊一張地圖就得到永久加成，輪迴後保留。', at: '圖鑑的「探索筆記」分頁' },
    { icon: '🐺', name: '寵物進化', text: `寵物升到 ${EVO_LV} 級後可用素材進化，外觀改變、生命與攻擊提升 50%，並學會自動施放的大招。`, at: '寵物頁' },
    { icon: '🐎', name: '坐騎', text: `${MOUNT_IDS.map((k) => `${MOUNTS[k].wild}（${ZONES[MOUNTS[k].zone].name}，等級 ${MOUNTS[k].lv}，愛吃${MOUNTS[k].eats}）`).join('、')}，餵夠次數就會跟你走。按 R 或手機的 🐎 上下坐騎，騎著也能攻擊；在室內、迷宮和異世界不能騎，受到重擊會被打落。`, at: '寵物頁可更換坐騎' },
    { icon: '🎴', name: '天賦', text: '建立角色時隨機抽出，從 C 到 SSS 級。', at: '天賦頁' },
    { icon: '🧙', name: '職業', text: `選職業後得到主動技能，用愈多次愈熟練。等級 ${BRANCH_LV} 可以進階，異世界還有隱藏職業。`, at: '職業頁', lv: JOB_LV },
    { icon: '🔨', name: '強化', text: '每級武器傷害 +12%、防具防護 +20%，最高 +3，不會失敗。', at: '河谷村鐵匠或附魔師' },
    { icon: '✨', name: '附魔', text: '武器有烈焰、寒霜、雷鳴、聖光、噬魂，防具有守護、活力、荊棘、幻影、疾風。', at: '附魔師薇拉' },
    { icon: '💎', name: '寶石', text: '先打洞再鑲入，隨時可以取下。三顆同樣的寶石加上代幣能合成更好的一顆。', at: '工作台' },
    { icon: '◈', name: '詞綴、配件與套裝', text: '稀有武器帶有吸血、擊退等詞綴。瞄準鏡、消音器可以加裝。穿同一套防具 2 件與 4 件有加成。', at: '背包的物品說明' },
    { icon: '📜', name: '武器與防具設計圖', text: '鈦合金、隕鐵、極地、異世界套裝與傳說武器，要先學會設計圖才能製作。打倒指定的首領必定學會一張還沒有的，永久有效。', at: '圖鑑（J）的設計圖頁' },
    { icon: '🎒', name: '更大的背包', text: `從小背包一路做到異次元背包。每個背包都能強化，每級多 ${BAG_STEP} 格，最高 +${BAG_MAX}，不會失敗。`, at: '工作台', when: `等級 ${BAG_UP[0].lv} 起可強化` },
    { icon: '🙂', name: '捏臉與外觀', text: '臉型、五官、髮型、鬍子與特徵都能調整，也能替衣服和裝備染色。捏臉免費，隨時可以改。護甲、背包、手套與鞋子都會顯示在角色身上。', at: '背包的「外觀」' },
    { icon: '🏅', name: '成就、圖鑑與稱號', text: '成就分八類，難度有銅、銀、金、白金，愈難獎勵與稱號愈好。領獎會累積點數提升「成就等級」，等級的加成不必配戴就一直有效；稱號一次配戴一個。', at: '成就頁' },
    { icon: '🔁', name: '輪迴', text: '完成主線後可以帶著加成重新開始，敵人與獎勵都會變強。在主線頁的結局畫面按「開始輪迴」。', at: '主線頁' },
    { icon: '🦋', name: '二週目劇情', text: '輪迴後重走達成過結局的主線，開場、線索與對話都會不同，並會想起上一輪的結局。中途有一次改變命運的機會，再配合前面的選擇，可以走到隱藏結局。', at: '主線頁' },
  ] },
  { id: 'care', tab: '求生', title: '遇到狀況怎麼辦', lead: '畫面左上角會顯示目前的傷勢與狀態。', items: [
    { icon: '🩸', name: '流血', text: '用繃帶治療。治好前會慢慢扣血，也不會自然回血。', at: '背包' },
    { icon: '🦴', name: '骨折', text: '用夾板治療。治好前不能奔跑和翻滾。', at: '背包' },
    { icon: '☠️', name: '中毒', text: '用解毒劑治療。治好前會慢慢扣血，體力也恢復得慢。', at: '背包' },
    { icon: '💧', name: '沒有水', text: '在水塘用空瓶裝髒水，再用營火或廚房煮沸。', at: '松樹林水塘' },
    { icon: '🧱', name: '牆和門常被打壞', text: `用建造的「升級修補」升級：木造 → 石造（耐久 3 倍）→ 鐵造（6 倍，等級 ${STEEL_LV} 解鎖）。`, at: '建造選單' },
    { icon: '🥶', name: '體溫太低', text: '靠近營火、穿保暖衣物、吃熱食。冬天與寒流時要特別注意。' },
    { icon: '🌧️', name: '極端天氣', text: '酸雨、沙塵暴、寒流與地震會提前一天預警。待在有地板的屋裡最安全。' },
    { icon: '🔧', name: '裝備快壞了', text: '用維修包修理，或到鐵匠鋪付代幣修。耐久歸零就會消失。', at: '背包或鐵匠鋪' },
    { icon: '🔒', name: '怕誤丟東西', text: '在物品說明裡按「鎖定」，就不會被丟棄或整理走。', at: '背包' },
    { icon: '🛟', name: '存檔壞了或想回到之前', text: '遊戲會自動存檔並保留備份，可以在選擇存檔的畫面還原。', at: '存檔頁' },
    { icon: '📴', name: '沒有網路也想玩', text: '在同一台裝置連線進過存檔頁後，沒有網路也能開啟並繼續玩，恢復連線會自動上傳。上傳前進度只在這台裝置上，請不要清除瀏覽器資料。', at: '開啟遊戲時' },
    { icon: '☁️', name: '兩台裝置的進度不同', text: '開啟存檔時會並排顯示兩份進度讓你選，沒選的那份會放進備份。', at: '存檔頁' },
  ] },
  { id: 'friends', tab: '和朋友玩', title: '和其他玩家互動', lead: '這些功能都在遊戲內的選單。', items: [
    { icon: '🛡️', name: '合作防守', text: '在「參觀避難所」按朋友的「求援」，對方的角色分身會在下一次屍潮當天傍晚到場幫忙。守住後你多拿獎勵，朋友也會收到謝禮。朋友不用在線上。', at: '選單「參觀避難所」' },
    { icon: '🏰', name: '公會', text: `最多 ${GUILD.members} 人。共用倉庫可以放取物資，每人每天取出 ${GUILD.takes} 次；每週三個任務由全體一起累積，有出力的人都能領獎。公會每級讓成員獲得的經驗 +${GUILD.xp * 100}%。`, at: '選單或世界地圖', when: `創立需要代幣 ${GUILD.cost}` },
    { icon: '🏪', name: '玩家市集', text: '用代幣買賣全新、沒有改造過的物品，上架最多保留 3 天。', at: '選單' },
    { icon: '🏘️', name: '參觀避難所', text: '看看別人的家，可以按讚、留言與送禮。不想公開也能關閉。', at: '選單' },
    { icon: '🏅', name: '排行榜', text: '綜合生存、等級、迷宮等多種排名，登入頁也看得到。', at: '選單' },
    { icon: '📐', name: '分享藍圖', text: '把避難所的格局變成一串代碼，朋友貼上就能照著蓋。', at: '建造的「藍圖」' },
  ] },
];
const hay = (e: Entry) => `${e.name} ${e.text} ${e.at ?? ''} ${e.when ?? ''}`.toLowerCase();
export const findEntries = (q: string) => { const k = q.trim().toLowerCase(); return k ? CHAPTERS.map((c) => ({ c, items: c.items.filter((e) => hay(e).includes(k)) })).filter((x) => x.items.length) : []; };

const card = (e: Entry) => `<li><i>${e.icon}</i><div><h4>${e.name}${e.lv ? `<em>等級 ${e.lv}</em>` : ''}</h4><p>${e.text}</p>${e.at || e.when ? `<small>${[e.at && `📍 ${e.at}`, e.when && `🕒 ${e.when}`].filter(Boolean).join('　')}</small>` : ''}</div></li>`;
let last = CHAPTERS[0].id;
/** back 為按下返回時要開的畫面 */
export function manualPage(back: () => void, cls = '') {
  const m = modal(`<div class="card manual"><div class="mtop"><h2>📖 新手教學</h2><input id="mfind" type="search" placeholder="搜尋，例如：睡覺、強化" aria-label="搜尋教學" autocomplete="off"></div><div class="tabs" role="tablist">${CHAPTERS.map((c) => `<button role="tab" type="button" data-ch="${c.id}">${c.tab}</button>`).join('')}</div><div class="list" id="mbody" tabindex="0"></div><button class="main" id="mback">返回</button></div>`, cls);
  const body = $('mbody'), find = $<HTMLInputElement>('mfind'), tabs = [...m.querySelectorAll<HTMLElement>('[data-ch]')];
  const draw = () => {
    const hits = findEntries(find.value), on = CHAPTERS.find((c) => c.id === last)!;
    tabs.forEach((b) => { const yes = !find.value.trim() && b.dataset.ch === last; b.classList.toggle('on', yes); b.setAttribute('aria-selected', String(yes)); });
    if (find.value.trim()) body.innerHTML = hits.length ? hits.map((h) => `<h3>${h.c.tab}</h3><ul>${h.items.map(card).join('')}</ul>`).join('') : '<p class="note">找不到相關的教學，換個說法試試，例如「背包」「釣魚」。</p>';
    else body.innerHTML = `<figure><img src="/guide/${on.id}.jpg" alt=""><figcaption><h3>${on.title}</h3><p>${on.lead}</p></figcaption></figure><ul>${on.items.map(card).join('')}</ul>`;
    body.scrollTop = 0;
  };
  tabs.forEach((b) => { b.onclick = () => { last = b.dataset.ch!; find.value = ''; draw(); b.scrollIntoView({ block: 'nearest', inline: 'center' }); }; });
  find.oninput = draw;
  $('mback').onclick = back;
  draw(); tabs.find((b) => b.dataset.ch === last)?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
