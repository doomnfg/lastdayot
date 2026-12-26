import { foeName } from './world.ts';
import { chenHome } from './after.ts';
import { townTier } from './growth.ts';
import { giveItem } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { questDay } from './quests.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { canPay, pay, snapshot, stock } from './stock.ts';
import type { EnemyType } from './zones.ts';

/** 好感度：聊天、送禮與個人委託 */
export type BondId = 'chief' | 'store' | 'smith' | 'clinic' | 'tavern' | 'giver' | 'chen' | 'master' | 'judge' | 'inn' | 'dealer' | 'baker' | 'scholar' | 'banker' | 'priest' | 'auctioneer';
export interface Errand { name: string; text: string; bring?: Cost; kill?: [EnemyType, number]; done: string; token: number; item: [ItemId, number] }
export interface BondDef {
  name: string; icon: string; /** 所在的建築 */ at: string; /** 升到鎮（1）或城（2）才會認識 */ tier?: 1 | 2; /** 每顆心讓費用便宜 3% */ off?: true; love: ItemId[]; like: ItemId[]; /** 每升一顆心多一句，共 6 句 */ lines: string[]; tasks: [Errand, Errand];
  /** 三顆心開放的每日交易 */ deal: { id: ItemId; n: number; price: number };
  /** 店鋪的額外好處：[需要幾顆心, 說明] */ perks?: [number, string][];
  /** 五顆心的信物，永久加成 */ keep: { name: string; stat: string; v: number; text: string };
}
export const BONDS: Record<BondId, BondDef> = {
  chief: { name: '村長・老周', icon: '👴', at: '村公所', off: true, love: ['stew', 'cooked_fish'], like: ['brick', 'plank', 'canned', 'carrot'],
    lines: ['外地人？進來可以，別惹事。', '你又來了。村裡的孩子開始學你走路的樣子。', '以前我是小學校長，現在也是，只是學生變少了。', '每晚我都點一次名。最怕的不是有人缺席，是我漸漸習慣有人缺席。', '我兒子和你差不多大。他出去找藥，那是第一年冬天。', '如果哪天我不在了，這串鑰匙給你。別急著推辭。'],
    tasks: [{ name: '教室的屋頂', text: '教室漏水，孩子們上課要撐傘。', bring: { plank: 12, nails: 20 }, done: '「今天的課是『晴天』。」老周說，自己笑了很久。', token: 15, item: ['skill_book', 1] },
      { name: '第一年冬天', text: '獵人說，採石場的奔跑者裡，有一隻穿著我兒子的外套。', kill: ['runner', 8], done: '老周把外套洗乾淨，摺好，放在教室最前排的椅子上。', token: 30, item: ['skill_book', 1] }],
    deal: { id: 'blueprint', n: 1, price: 18 }, keep: { name: '校長的哨子', stat: 'xp', v: 0.06, text: '獲得的經驗 +6%' } },
  store: { name: '雜貨商・阿滿', icon: '🧕', at: '雜貨店', off: true, love: ['jerky', 'soda'], like: ['cloth', 'tape', 'canned', 'berries'],
    lines: ['看看不用錢，摸了就要買喔。', '老客人啦，今天的繃帶我幫你多留一卷。', '我這人就是愛算帳，算著算著就不怕了。', '你知道嗎，末日前我開的是花店。', '那些花的種子，我一直留著。總會有人想買花的。', '你來的時候我都沒在算帳。這句話你自己想。'],
    tasks: [{ name: '補貨路線', text: '進貨的人被尖叫者嚇得不敢走。幫我清一清吧。', kill: ['screamer', 2], done: '阿滿多塞了一包糖給你：「這個不記帳。」', token: 15, item: ['parts', 4] },
      { name: '花店', text: '我想在店門口種一排花，還缺土和種子。', bring: { seeds: 12, stone: 15, wood: 10 }, done: '第二天，雜貨店門口站了好多人。沒有人買東西，都只是看。', token: 25, item: ['medkit', 3] }],
    deal: { id: 'repair_kit', n: 2, price: 11 }, keep: { name: '一包花種', stat: 'scavenge', v: 0.1, text: '開新箱子時多 10% 機率多一份物資' } },
  smith: { name: '鐵匠・馬卡斯', icon: '🧔', at: '鐵匠鋪', off: true, love: ['steel_boots', 'parts'], like: ['iron_bar', 'charcoal', 'scrap', 'cooked_meat'],
    lines: ['……要修什麼？', '你的刀磨壞了。放著，我順手弄。', '話少不是討厭你，是爐子太吵，喊習慣就不想喊了。', '我打過一百多把刀，記得每一把給了誰。回來的只有七把。', '我最會打的其實是搖籃。', '這把鎚子跟了我二十年。你拿著，手感會比較好。'],
    tasks: [{ name: '好鋼', text: '要打一把能用一輩子的東西，得有好料。', bring: { iron_bar: 12, charcoal: 10 }, done: '他打的是一個搖籃，隔天送到了診所隔壁。', token: 15, item: ['whetstone', 1] },
      { name: '沒回來的刀', text: '有把刀插在一隻破牆者背上。那是我弟的。', kill: ['breaker', 3], done: '馬卡斯把刀掛回牆上，第一次主動請你喝了一杯。', token: 30, item: ['blueprint', 3] }],
    deal: { id: 'iron_bar', n: 8, price: 12 }, keep: { name: '馬卡斯的舊鎚', stat: 'melee', v: 0.08, text: '近戰傷害 +8%' } },
  clinic: { name: '醫生・沈安', icon: '👩‍⚕️', at: '診所', off: true, love: ['medkit', 'alcohol'], like: ['bandage', 'painkiller', 'mushroom', 'water'],
    lines: ['坐下，手伸出來。別逞強。', '傷口癒合得不錯。你有好好換藥，難得。', '我本來是獸醫。村裡只有你和狗知道這件事。', '救不回來的人，我都記在這本子裡。不是懲罰自己，是怕忘記。', '最近本子好幾天沒翻開了。我想，那是因為你。', '你答應我一件事：每次都要走著回來，不要被抬回來。'],
    tasks: [{ name: '空藥櫃', text: '有三個人發燒，我手上只剩酒精棉。', bring: { painkiller: 5, bandage: 6 }, done: '天亮時燒都退了。沈安靠著牆睡著，手裡還握著聽診器。', token: 12, item: ['adrenaline', 1] },
      { name: '同事', text: '醫院裡那些穿護理師服的……有些是我認識的人。請讓她們休息。', kill: ['nurse', 12], done: '她在本子上寫下十二個名字，然後闔上，沒有哭。', token: 30, item: ['skill_book', 1] }],
    deal: { id: 'adrenaline', n: 1, price: 11 }, keep: { name: '沈安的聽診器', stat: 'heal', v: 0.25, text: '醫療品效果 +25%' } },
  tavern: { name: '酒館老闆・阿紫', icon: '💃', at: '酒館', off: true, love: ['alcohol', 'cooked_fish'], like: ['berries', 'soda', 'jerky', 'mushroom'],
    lines: ['新面孔。先喝一杯，故事等等再說。', '老位子幫你留著，靠牆、看得到門。', '每個人都說自己以前很厲害。我以前是真的很厲害。', '我唱過兩萬人的場。現在十二個人，我比較不緊張。', '有一首歌一直沒寫完，缺最後一句。', '最後一句寫好了。今晚你別太早走。'],
    tasks: [{ name: '私釀', text: '酒桶見底了，大家的心情也是。', bring: { berries: 15, mushroom: 8 }, done: '那晚酒館的歌聲大到老周來抗議，然後他也留下來唱。', token: 15, item: ['jerky', 6] },
      { name: '安可', text: '有人在購物中心舞台上放我的舊海報，旁邊站滿假人。幫我清場。', kill: ['mannequin', 5], done: '她把海報貼在吧台後面，用口紅在上面寫了日期。', token: 30, item: ['blueprint', 3] }],
    deal: { id: 'jerky', n: 6, price: 8 }, keep: { name: '簽名撥片', stat: 'stomach', v: 0.12, text: '食物與水分消耗 −12%' } },
  giver: { name: '公會接待員・小葉', icon: '📋', at: '冒險者公會', love: ['carrot', 'headlamp'], like: ['water', 'canned', 'cloth', 'rope'],
    lines: ['歡迎光臨冒險者公會！我是小葉，今天也請多多指教～', '哇，你又全部接了？不可以太勉強喔，受傷了我會擔心的！', '別看我現在站櫃台，以前我可是送信的，一年跑壞六雙鞋呢！', '有封信我一直沒送出去……地址已經不在了。', '後來我想通啦，信不一定要送到，寫的人寫完就會好多了。', '這、這是我寫給你的！回家再看，不可以現在拆！'],
    tasks: [{ name: '第七雙鞋', text: '嗚，鞋底又開口了……不好意思，可以拜託你嗎？', bring: { leather: 4, rope: 3 }, done: '小葉當場跳了兩下，繞著公會跑了一圈。', token: 15, item: ['repair_kit', 2] },
      { name: '退回的信', text: '郵袋掉在松樹林附近，被遊蕩者圍住了！大家的信都在裡面，拜託拜託！', kill: ['walker', 20], done: '信一封都沒少。小葉坐在地上，一封一封念給你聽。', token: 25, item: ['skill_book', 1] }],
    deal: { id: 'ammo_9mm', n: 25, price: 11 }, keep: { name: '小葉的信', stat: 'swift', v: 0.03, text: '移動速度 +3%' } },
  chen: { name: '阿辰', icon: '🧑', at: '避難所', love: ['cooked_fish', 'stew'], like: ['wood', 'nails', 'plank', 'soda'],
    lines: ['……我把北邊那面牆補好了。', '你不用特地來看我。我不會跑。', '晚上會夢到那些車。每次我都在車裡面。', '小武說想學釘椅子，我教他了。他手比我穩。', '你記得媽做的魚湯嗎？我試了好幾次，都太鹹。', '哥……今天的湯，你喝喝看。'],
    tasks: [{ name: '魚湯', text: '想再試一次。這次多準備一點。', bring: { cooked_fish: 6, carrot: 4 }, done: '還是太鹹。你們兩個都喝完了。', token: 10, item: ['medkit', 2] },
      { name: '欠的債', text: '還有一群人打著渡鴉的旗號。這件事，該由我們結束。', kill: ['raider', 6], done: '他把最後一面旗子燒了，灰撒進菜圃裡。', token: 30, item: ['blueprint', 4] }],
    deal: { id: 'nails', n: 30, price: 4 }, keep: { name: '修好的全家福', stat: 'guard', v: 0.05, text: '受到的傷害 −5%' } },
  master: { name: '公會長', icon: '🎖️', at: '冒險者公會', love: ['jerky', 'wine2'], like: ['corn', 'whetstone', 'leather', 'cooked_meat'],
    lines: ['證件拿好，別弄丟。補辦很麻煩。', '你的紀錄我都看過。字醜了點，事情辦得漂亮。', '這面牆上有四十三個名字。沒有一個是我准他們去的，他們還是去了。', '以前我也接委託。後來膝蓋不行了，就改成等人回來。', '每次門響我都會先數腳步聲。你的，我聽得出來。', '會長這位子遲早要換人坐。別緊張，我只是先跟你說一聲。'],
    tasks: [{ name: '名牌', text: '牆上的名牌鏽了，我想重做一批。料要好，字要深。', bring: { iron_bar: 8, leather: 4 }, done: '公會長一塊一塊釘回去，最後留了一個空位：「這格最好永遠空著。」', token: 15, item: ['repair_kit', 2] },
      { name: '沒寫完的報告', text: '採石場那次，我的隊友斷後。攔住他的是一群奔跑者。你替我把那份報告寫完。', kill: ['runner', 15], done: '他在報告最後補了一行字，蓋了章，然後把椅子轉過去坐了很久。', token: 30, item: ['skill_book', 1] }],
    deal: { id: 'whetstone', n: 1, price: 14 }, perks: [[3, '每天可以請公會長換一次告示板']], keep: { name: '會長的舊證件', stat: 'guild', v: 0.08, text: '委託的經驗與功勳 +8%' } },
  judge: { name: '鑑定師・溫硯', icon: '🔍', at: '冒險者公會', off: true, love: ['herb_tea', 'silver_bar'], like: ['alcohol', 'cloth', 'mushroom', 'flashlight'],
    lines: ['東西放下，手拿開。', '你撿東西的眼光有進步。以前那些，我是忍著沒說。', '真的東西不怕看。怕看的，通常是人。', '我看走眼過一次，那次之後就不喝酒了。', '有人問我你值多少。我說這件不鑑定。', '這副放大鏡給你。看清楚了再出手，別學我當年。'],
    tasks: [{ name: '擦鏡布', text: '鏡片花了，看什麼都像假的。幫我找些乾淨的料子。', bring: { cloth: 10, alcohol: 3 }, done: '溫硯擦好鏡片，看了你一眼：「嗯，是真的。」', token: 12, item: ['curio', 1] },
      { name: '贗品', text: '有幾隻破牆者身上掛著我當年開的鑑定書。假的那一批。收回來。', kill: ['breaker', 3], done: '他把鑑定書一張一張撕碎，第一次請你坐下來喝茶。', token: 30, item: ['blueprint', 3] }],
    deal: { id: 'curio', n: 1, price: 18 }, perks: [[3, '鑑定費減半']], keep: { name: '溫硯的放大鏡', stat: 'boss', v: 0.04, text: '對首領傷害 +4%' } },
  inn: { name: '旅店老闆', icon: '🛏️', at: '河谷旅店', off: true, love: ['milk', 'cream_stew'], like: ['cloth', 'egg', 'water', 'potato'],
    lines: ['樓上右轉，床單是新的。', '你睡著的時候會皺眉，自己知道嗎？', '我這裡不問客人從哪裡來，只問幾點要叫醒。', '有間房我一直沒租出去。鑰匙還在，人沒回來。', '昨晚你沒做惡夢，我在走廊聽了一會兒。', '那間房，以後就是你的。不用登記。'],
    tasks: [{ name: '換床單', text: '入秋了，薄被子撐不住。客人冷，我睡不著。', bring: { cloth: 15, rope: 3 }, done: '那天晚上整層樓都很安靜，只聽得見打呼聲。', token: 12, item: ['medkit', 1] },
      { name: '半夜的腳步聲', text: '有遊蕩者會在半夜繞著圍牆走，客人都被吵醒。去遠一點的地方把牠們清掉。', kill: ['walker', 25], done: '老闆把走廊的燈調暗了一格：「今晚不用留燈了。」', token: 25, item: ['skill_book', 1] }],
    deal: { id: 'medkit', n: 1, price: 10 }, perks: [[3, '住宿半價']], keep: { name: '204 號房的鑰匙', stat: 'dream', v: 0.25, text: '睡覺做夢得到的加成，持續時間 +25%' } },
  dealer: { name: '賭場荷官', icon: '🎲', at: '河谷賭場', love: ['juice', 'topaz1'], like: ['soda', 'cherry', 'jerky', 'tape'],
    lines: ['買定離手。', '運氣不好的時候，先去喝杯水。這是免費的建議。', '我發過的牌比你走過的路還多，沒有一張是我選的。', '老千我抓過十二個，第十三個是我教的。', '你要是想贏，就別坐下。你要是想聊天，坐這裡。', '這枚籌碼不能換錢，它只是一直陪我到今天。換它陪你。'],
    tasks: [{ name: '新桌布', text: '桌布磨破了，骰子會往左邊滾。這樣不公平，我不喜歡。', bring: { cloth: 12, tape: 4 }, done: '荷官把骰子丟了一百次，記下結果，滿意地點頭。', token: 15, item: ['topaz1', 1] },
      { name: '欠債的人', text: '有批掠奪者欠了賭場的債，還打傷了跑腿的。他們常在商路上攔人。債不用討，人別讓他們再來。', kill: ['raider', 5], done: '荷官劃掉帳本上的名字：「莊家也有輸得起的時候。」', token: 30, item: ['blueprint', 3] }],
    deal: { id: 'topaz1', n: 1, price: 14 }, perks: [[3, '每天送你 6 枚金幣']], keep: { name: '磨平的籌碼', stat: 'chest', v: 0.05, text: '首領寶箱多 5% 機率多一份物資' } },
  baker: { name: '烘焙師・阿麥', icon: '🥐', at: '烘焙坊', tier: 1, off: true, love: ['honey', 'milk'], like: ['wheat', 'egg', 'apple', 'strawberry'],
    lines: ['剛出爐，小心燙！', '你今天吃早餐了嗎？沒有？那先吃再講話。', '麵團要等，急的人做不出好麵包。所以我故意開在大家最急的路口。', '我的老麵從末日前養到現在，它比村裡一半的人年紀大。', '以前有個小孩每天來聞味道不買。現在我每天多烤一個，還是放在窗邊。', '老麵分你一半。記得每天餵它，就像記得回家一樣。'],
    tasks: [{ name: '窗邊的麵包', text: '麵粉快沒了，窗邊那一個快要烤不出來了。', bring: { wheat: 12, egg: 4 }, done: '第二天窗邊的麵包不見了，窗台上多了一顆擦得很亮的彈珠。', token: 15, item: ['honey_cake', 2] },
      { name: '被踩壞的田', text: '嘔吐者走過的麥田，三年長不出東西。趁牠們還沒走到這邊，拜託了。', kill: ['bloater', 6], done: '阿麥抱著第一束新麥子進門，整間店都是太陽的味道。', token: 28, item: ['skill_book', 1] }],
    deal: { id: 'honey_cake', n: 2, price: 9 }, perks: [[3, '每天可以試吃 2 份']], keep: { name: '一罐老麵', stat: 'meal', v: 0.2, text: '料理加成的持續時間 +20%' } },
  scholar: { name: '學者・伊蓮', icon: '📚', at: '書院', tier: 1, off: true, love: ['herb_tea', 'honey_cake'], like: ['flashlight', 'cloth', 'pear', 'charcoal'],
    lines: ['請小聲一點，有人在讀書。', '你借書都會準時還，這比打贏什麼都難得。', '我抄書抄到第三年才發現，有一頁我每次都抄錯，因為我不想讓那個人死。', '知識不會讓人不害怕，只會讓人知道該怕什麼。', '我把你說過的事寫下來了，放在「可信」那一架。', '這支筆跟了我八年。你寫下的東西，會有人讀的。'],
    tasks: [{ name: '燒過的書', text: '有批書從火裡搶出來，書背都散了。我需要修補的材料。', bring: { leather: 4, rope: 3, cloth: 8 }, done: '伊蓮把修好的第一本遞給你。封底內頁寫著你的名字，欄位是「修復者」。', token: 15, item: ['skill_book', 1] },
      { name: '舊圖書館', text: '購物中心的舊書店裡，還有一整層沒搬出來。那些假人不讓我靠近。', kill: ['mannequin', 6], done: '她抱著書坐在地上看了一個下午，忘了自己是來搬書的。', token: 30, item: ['blueprint', 4] }],
    deal: { id: 'blueprint', n: 1, price: 12 }, perks: [[3, '課程、進修再便宜 15%'], [5, '每天的學習點 +1']], keep: { name: '伊蓮的鋼筆', stat: 'study', v: 0.1, text: '職業與武器熟練度獲得 +10%' } },
  banker: { name: '銀行家・白朗', icon: '🏦', at: '河谷銀行', tier: 2, love: ['silver_bar', 'wine3'], like: ['copper_bar', 'nails', 'canned', 'apple_pie'],
    lines: ['存款、提款，還是只是進來躲雨？都歡迎。', '你的帳很乾淨，像一個知道自己要去哪裡的人。', '錢沒有用的那三年，我照樣每天開門。沒有人來，我就數椅子。', '第一個來存錢的是個孩子，存了兩顆鈕扣。到現在利息都還有算。', '有人說我在做夢。夢也要有人記帳。', '金庫的備用鑰匙。別誤會，不是要你拿錢，是要你知道我信你。'],
    tasks: [{ name: '金庫的門', text: '金庫的門軸裂了。門關不緊，大家就睡不好。', bring: { iron_bar: 15, parts: 5 }, done: '白朗把門開了又關、關了又開，聽了十幾次那個聲音。', token: 20, item: ['silver_bar', 5] },
      { name: '兩顆鈕扣', text: '那個孩子後來當了兵。基地的感染士兵裡，有人外套少了兩顆鈕扣。讓他回家吧。', kill: ['soldier', 12], done: '他結清了帳戶，連本帶利，十一顆鈕扣，縫回那件外套上。', token: 40, item: ['skill_book', 2] }],
    deal: { id: 'silver_bar', n: 4, price: 14 }, perks: [[3, '每日利息 1% → 1.2%，上限 10 → 12 金幣']], keep: { name: '金庫的備用鑰匙', stat: 'coin', v: 0.06, text: '打倒敵人得到的金幣 +6%' } },
  priest: { name: '祭司・露西亞', icon: '🕯️', at: '神殿', tier: 2, love: ['honey', 'herb_tea'], like: ['herb', 'water', 'charcoal', 'peach'],
    lines: ['願你平安。不信也沒關係，祝福不挑人。', '你每次來都先看出口。沒關係，門一直開著。', '我以前也問過，為什麼是我們活下來。後來改問，活下來要做什麼。', '蠟燭一天比一天短，可是每天都有人來點。這就是我的答案。', '昨晚我替你點了一盞。它到早上都沒有熄。', '這盞燈給你帶著。路太黑的時候，換你替別人點。'],
    tasks: [{ name: '長明燈', text: '燈油快見底了。這盞燈從第一年冬天亮到現在，我不想讓它在我手上熄掉。', bring: { charcoal: 15, honey: 2 }, done: '火光晃了一下，又穩穩地立了起來。露西亞鬆了一口氣，笑得像個孩子。', token: 15, item: ['medkit', 2] },
      { name: '安魂', text: '尖叫者會叫，是因為還記得害怕。請讓牠們安靜下來。', kill: ['screamer', 5], done: '那晚的鐘只敲了五下，每一下都等前一聲完全消失。', token: 35, item: ['gene1', 1] }],
    deal: { id: 'herb_salve', n: 4, price: 10 }, perks: [[3, '祝福持續 24 → 30 小時']], keep: { name: '隨身的燈', stat: 'regen', v: 0.2, text: '自然恢復速度 +20%' } },
  auctioneer: { name: '拍賣官・賽蓮', icon: '🔨', at: '友克鑫拍賣會', tier: 2, love: ['sashimi', 'sapphire1'], like: ['silver_bar', 'cherry', 'leather', 'soda'],
    lines: ['第一次來？手別亂舉，會買到東西的。', '您上次舉牌的時機不錯。猶豫半秒，剛好讓對方心虛。', '我賣過王冠，也賣過半塊麵包。那天麵包的成交價比較高。', '槌子落下之前，一切都還可以反悔。所以我敲得很慢。', '有件東西我一直沒有上架，它沒有底價。', '這把槌子給您。第一場拍賣用的，那天全場只有一個買家。'],
    tasks: [{ name: '絨布', text: '展示台不能鋪麻布，客人會以為東西是撿來的。雖然確實是撿來的。', bring: { leather: 6, cloth: 12 }, done: '賽蓮把一顆普通的石頭放上去，拍出了三十金幣。', token: 20, item: ['sapphire1', 2] },
      { name: '被劫的貨', text: '有批拍品在監獄附近被攔下來。那些囚犯不懂行情，替我教教他們。', kill: ['inmate', 12], done: '她清點完貨品，少了一件。「不要緊，」她說，「那件本來就是要送您的。」', token: 40, item: ['rift_shard', 2] }],
    deal: { id: 'rift_shard', n: 1, price: 36 }, perks: [[3, '提前一天知道特別拍品']], keep: { name: '第一把木槌', stat: 'fee', v: 0.04, text: '委託拍賣手續費 10% → 6%' } },
};
export const BOND_IDS = Object.keys(BONDS) as BondId[];
export const isBond = (x: string): x is BondId => Object.hasOwn(BONDS, x);
export const HEARTS = [0, 20, 50, 100, 170, 260];
export const POINTS = { talk: 4, like: 8, love: 14, task: 25 };
/** 接委託需要的心數 */
export const TASK_AT = [1, 3], DEAL_AT = 3;
/** 每顆心的店鋪折扣 */
export const HEART_OFF = 0.03;
/** talk、gift、deal：上次進行的日子；task：完成的委託數 */
export interface Bond { n: number; talk: number; gift: number; deal: number; task: number; on: boolean; prog: number }
const fresh = (): Bond => ({ n: 0, talk: -1, gift: -1, deal: -1, task: 0, on: false, prog: 0 });
export const bondOf = (s: SaveData, id: BondId): Bond => s.bond?.[id] ?? fresh();
const edit = (s: SaveData, id: BondId): Bond => ((s.bond ??= {})[id] ??= fresh());
export const heartsOf = (s: SaveData, id: BondId) => HEARTS.findLastIndex((n) => bondOf(s, id).n >= n);
/** 五顆心信物的永久加成 */
export const bondBonus = (s: SaveData, stat: string) => BOND_IDS.reduce((a, id) => a + (BONDS[id].keep.stat === stat && heartsOf(s, id) >= 5 ? BONDS[id].keep.v : 0), 0);
export const known = (s: SaveData, id: BondId) => (id === 'chen' ? chenHome(s) : townTier(s) >= (BONDS[id].tier ?? 0));
/** 店鋪好處是否開放 */
export const closeTo = (s: SaveData, id: BondId, at = 3) => heartsOf(s, id) >= at;
/** 全村的家人：阿辰只在特定結局回家，不列入 */
export const FAMILY = BOND_IDS.filter((id) => id !== 'chen');

export interface BondStep { text: string; n: number; /** 升到幾顆心 */ up?: number }
function add(s: SaveData, id: BondId, n: number, text: string): BondStep {
  const was = heartsOf(s, id), b = edit(s, id);
  b.n = Math.min(HEARTS[5], b.n + n);
  const now = heartsOf(s, id);
  return { text, n, up: now > was ? now : undefined };
}
export const line = (s: SaveData, id: BondId) => { const h = heartsOf(s, id); return BONDS[id].lines[h && questDay(s.time) % 3 === 0 ? h - 1 : h]; };
export function talk(s: SaveData, id: BondId): BondStep | string {
  if (bondOf(s, id).talk === questDay(s.time)) return '今天已經聊過了';
  const text = line(s, id); edit(s, id).talk = questDay(s.time);
  return add(s, id, POINTS.talk, text);
}
export function gift(s: SaveData, id: BondId, it: string): BondStep | string {
  const d = BONDS[id], love = d.love.includes(it as ItemId);
  if (!love && !d.like.includes(it as ItemId)) return '對方對這個沒有興趣';
  if (bondOf(s, id).gift === questDay(s.time)) return '今天已經送過禮了';
  if (!pay(s, { [it]: 1 })) return `${item(it).name}不足`;
  edit(s, id).gift = questDay(s.time);
  return add(s, id, love ? POINTS.love : POINTS.like, love ? '「這個……你怎麼知道我最喜歡？」' : '「謝謝，我會好好用的。」');
}
export const errandOf = (s: SaveData, id: BondId): Errand | undefined => BONDS[id].tasks[bondOf(s, id).task];
export const errandOpen = (s: SaveData, id: BondId) => heartsOf(s, id) >= (TASK_AT[bondOf(s, id).task] ?? 9);
export const errandReady = (s: SaveData, id: BondId) => { const e = errandOf(s, id), b = bondOf(s, id); return !!e && b.on && (e.kill ? b.prog >= e.kill[1] : canPay(s, e.bring!)); };
export const errandText = (s: SaveData, id: BondId) => { const e = errandOf(s, id)!; return e.kill ? `${foeName(e.kill[0])} ${Math.min(e.kill[1], bondOf(s, id).prog)}/${e.kill[1]}` : Object.entries(e.bring!).map(([k, n]) => `${item(k).name} ${Math.min(n!, stock(s, k))}/${n}`).join('、'); };
export function errandStart(s: SaveData, id: BondId): string | null {
  if (!errandOf(s, id) || bondOf(s, id).on) return '沒有可接的委託';
  if (!errandOpen(s, id)) return '交情還不夠';
  Object.assign(edit(s, id), { on: true, prog: 0 });
  return null;
}
export function errandClaim(s: SaveData, id: BondId): BondStep | string {
  const e = errandOf(s, id);
  if (!e || !errandReady(s, id)) return '委託尚未完成';
  const undo = snapshot(s);
  if (e.bring) pay(s, e.bring);
  if (giveItem(s, 'token', e.token) || giveItem(s, ...e.item)) { undo(); return '背包已滿'; }
  const b = edit(s, id); b.task++; b.on = false; b.prog = 0;
  return add(s, id, POINTS.task, e.done);
}
/** 擊倒敵人時推進；回傳有進展的對象 */
export function bondKill(s: SaveData, t: EnemyType): BondId[] {
  return BOND_IDS.filter((id) => { const b = s.bond?.[id], k = b?.on ? errandOf(s, id)?.kill : undefined; if (!b || !k || k[0] !== t || b.prog >= k[1]) return false; b.prog++; return true; });
}
export function dealBuy(s: SaveData, id: BondId): string | null {
  const d = BONDS[id].deal;
  if (heartsOf(s, id) < DEAL_AT) return '交情還不夠';
  if (bondOf(s, id).deal === questDay(s.time)) return '今天已經買過了';
  const undo = snapshot(s);
  if (!pay(s, { token: d.price })) return '金幣不足';
  if (giveItem(s, d.id, d.n)) { undo(); return '背包已滿'; }
  edit(s, id).deal = questDay(s.time);
  return null;
}
export const validBond = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x) && Object.entries(x).every(([id, b]) => isBond(id) && typeof b === 'object' && b !== null
  && Number.isInteger(b.n) && b.n >= 0 && b.n <= HEARTS[5] && [b.talk, b.gift, b.deal].every((n) => Number.isInteger(n) && n >= -1 && n <= 1e7) && [0, 1, 2].includes(b.task) && typeof b.on === 'boolean' && Number.isInteger(b.prog) && b.prog >= 0 && b.prog <= 999);
