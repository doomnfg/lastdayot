# 末日黎明

網頁版單機末日生存遊戲：搜刮、製作、蓋基地、撐過夜晚。

## 執行

需要 Node.js 24 以上。

```
npm install
npm start        # 建置並啟動，開啟 http://localhost:8787
npm run dev      # 開發模式，開啟 http://localhost:5173
npm test         # 自動測試
npm run typecheck
```

## 操作

| 按鍵 | 動作 |
|---|---|
| WASD 或方向鍵 | 移動 |
| 滑鼠左鍵 | 攻擊（朝游標方向） |
| 空白鍵 | 攻擊（自動鎖定最近的敵人） |
| E | 互動；砍樹、挖礦請按住 |
| 按住 E（空箱） | 拆解搜刮一空的箱子、櫃子或車輛，取得材料 |
| C | 潛行；可靠近鹿與山豬，對未察覺的目標造成三倍傷害 |
| 連點同一方向鍵並按住 | 奔跑，持續消耗體力 |
| Shift＋方向 | 翻滾，消耗體力，可閃過首領招式 |
| H | 切換瞄準部位（身體、頭、手、腿） |
| 1–6 | 快捷欄：換上武器與裝備，或使用消耗品；按空格會收起右手武器 |
| Tab、I | 背包與製作；點選看說明，拖曳移動或交換，點兩下、右鍵或 Shift 點擊可快速轉移 |
| B | 建造房屋、設施與家具（限避難所）；R 旋轉家具；工具「移動」可搬動牆、門與家具，「拆除」退回一半材料，「配色」可替家具、牆、門、地板換色（單個、整排或全部同類），「升級修補」可一次修好全部 |
| P 或點一下右鍵 | 舉盾格擋（左手要拿盾） |
| R | 上下坐騎 |
| ;（水塘邊） | 把身上的空瓶全部裝滿髒水；沒拿釣竿時按 E 也可以 |
| K | 技能：每升一級得 1 點，可隨時重新分配 |
| T | 角色天賦：抽取、備用切換與合成 |
| G | 職業：選擇與轉職 |
| L | 主線劇情：查看、推進與抉擇 |
| Z、X、V | 施放職業技能；V 在等級 15 職業進階後解鎖 |
| J | 成就與圖鑑：領獎、配戴稱號、查看敵人研究與套裝 |
| F | 寵物：餵食、防具與項圈、馱袋、跟隨或留守 |
| M | 世界地圖；走到區域邊緣才能出發 |

手機與平板會自動切換成觸控介面（`client/src/touch.ts`），用滑鼠點一下則切回鍵盤滑鼠。直向與橫向各有版面，標題頁與 ☰ 選單可以轉向（`client/src/turn.ts`；不支援鎖定方向的瀏覽器會改為說明步驟）：

| 觸控 | 對應 |
|---|---|
| 左下搖桿；推到最外圈 | 移動；奔跑 |
| 點或按住畫面 | 朝該處攻擊 |
| 攻擊、互動、翻滾、潛行、自動、裝水按鈕 | 空白鍵、E、Shift、C、Q、R |
| 快捷欄、技能圖示、瞄準標籤 | 1–6、Z／X／V、H |
| 🎒、🗺️、🔨 | Tab、M、B |
| ☰ 選單 | K、T、G、L、J、F、Esc，以及視野、畫面、聲音、操作與字體、排行榜、世界首領、密語 |
| 兩指縮放 | 滾輪 |
| 兩指一起拖曳；選單的「視角轉正」 | 按住右鍵拖曳轉動鏡頭（`,`、`.` 轉 45 度）；O |
| 按住物品再拖曳；點兩下 | 拖曳；快速轉移 |

在避難所時，製作、設施、建造與維修會自動使用所有儲物箱與大櫃子的材料，並優先扣背包。

儲物箱與大櫃子可以升級兩次（打開箱子按「升級」，或用建造模式的升級工具），增加格數並把單格堆疊上限提高到 2 倍、3 倍。點兩下物品可快速轉移。異次元儲物櫃（等級 15）固定 100 格，單格無上限。

## 事件

- **冒險者公會**：河谷村廣場西側的公會館。連鎖劇情 `shared/saga.ts`、冒險者隊伍 `shared/rivals.ts`、功勳商店 `shared/merit.ts`、緊急委託 `shared/urgent.ts`。委託表、門檻、信用、抽成、升級考核與鑑定都在 `shared/adventure.ts`，面板在 `client/src/adventure.ts`。委託內容是固定表格，存檔只記代號與進度；`adv.board` 每天 6:00 更換，`adv.list` 是已接下的委託，不會被更換。`shared/quests.ts` 只負責讓 0.85.0 之前接下的每日任務做完。
- **河谷城的拍賣會與居民**：拍賣規則 `shared/auction.ts`、畫面 `client/src/auction.ts`；街上的居民 `client/src/folk.ts`；世界地圖的任務地點 `shared/errands.ts`。
- **特殊護身符（首領與拍賣會限定）**：定義、數值、掉落保底與存檔驗證 `shared/charms.ts`；拍賣日 `charmLot`（`shared/auction.ts`）；戰鬥觸發、特效與左上角標示 `client/src/charmrun.ts`；收藏頁在 `client/src/codex.ts`。只有 `Game.act()` 內造成的傷害算玩家親手。
- **前輩的指點**：`shared/mentor.ts`；選技能的畫面在 `client/src/heir.ts` 與 `ui.openLesson`。
- **30 級以上首領與召喚物指令**：`shared/bossgrow.ts`；`shared/orders.ts`、`client/src/legion.ts`。
- **寶石一鍵合成、拍賣會會員與神殿祝福**：`shared/fuse.ts`、`client/src/fuse.ts`；`MEMBERS`（`shared/auction.ts`）；`shared/bless.ts`、`client/src/temple.ts`。
- **異界強化卷軸與異界獸人（拍賣會限定）**：卷軸規則 `shared/ascend.ts`、畫面 `client/src/ascend.ts`；獸人規則 `shared/beast.ts`、契約場景與展示模型 `client/src/pact.ts`、專屬技能、全隊效果與追蹤彈 `client/src/kin.ts`。
- **同行夥伴**：最多 2 位，規則是 `shared/crew.ts` 的 `toggleOut`，現場由 `client/src/buddy.ts` 的 `Mates` 管理；雇來的冒險者（`Merc`）另計。
- **床位**：規則在 `shared/beds.ts`，專屬主人記在床的 `by`（0 為玩家、其他為同伴 id），沒有就是公用床；指定畫面、名牌與夜裡分床在 `client/src/beds.ts`。
- **同伴頁**：`client/src/crewpage.ts` 是整頁的內容與操作，`client/src/crewstage.ts` 是全身模型、頭像縮圖與心事場景（全頁只有一個預覽畫面）。台詞在 `shared/voice.ts`，每人各自一份，不可共用句子；說哪一句、聊天的心情變化與待處理提示在 `shared/chat.ts`。剛發生的事用 `tell()` 記在 `save.buzz`，保留一天。
- **魔法術士**：只有魔法世界主線能選（`shared/job.ts` 的 `jobLock`）；元素輪替與過載狀態在 `client/src/powers.ts`，不寫入存檔。
- **自動採集**：按 Q 切換，邏輯在 `client/src/auto.ts`；有敵人靠近時先反擊，手動操作、背包滿、缺工具時停止。生命低於 50% 會自動使用補血物品（`healSlot`），用完且低於 30% 時停止。
- **防衛戰（特殊地圖）**：塔防玩法，從世界地圖出發，三種難度，評分 S 到 C 對應不同獎勵，每種難度每天可領一次。規則、數值與獎勵在 `shared/td.ts`。中途重新整理頁面，該場不計分。
- **倖存者**：松樹林、採石場、醫院與加油站有機會出現求救者（地圖紫點），用繃帶 ×2 與乾淨的水 ×1 救回。每人需要一張床，可安排守衛、採集、烹飪或休息；規則在 `shared/crew.ts`。守衛可配發武器與防具，規則在 `shared/crewgear.ts`，繞路在 `client/src/path.ts`。
- **河谷村**：等級 3 開放的安全村莊，有村長任務、雜貨店、鐵匠、診所與酒館，以金幣交易並累積聲望。貨單、價格、任務與營業時間在 `shared/village.ts`，強化數值在 `shared/forge.ts`，介面在 `client/src/village.ts`。
- **村、鎮、城**：建築位置、街道與室內陳設在 `shared/townmap.ts`，繁榮度門檻在 `shared/growth.ts`，建設基金與新店在 `shared/town.ts`、`shared/townbank.ts`、`shared/bless.ts`；模型在 `client/src/townart.ts`，場景與面板在 `client/src/town.ts`。
- **好感與懸賞（0.96）**：16 位 NPC 的資料、三顆心的店鋪好處（`perks`）與信物都在 `shared/bond.ts`，數值由各系統用 `closeTo` 與 `bondBonus` 讀取；四、五星懸賞在 `shared/bounty.ts`，接在前三張之後抽，不影響既有結果。
- **書院（0.95）**：課程、進修、考場的規則在 `shared/academy.ts`，古籍的定義、機率與存檔驗證在 `shared/tomes.ts`，面板在 `client/src/academy.ts`，後院考場在 `client/src/exam.ts`（村莊地圖外圍另闢的一塊）。職業熟練度一律經由 `shared/mastery.ts` 的 `gainMastery` 增加。
- **菁英怪、連段、巧遇與擺攤**：`shared/elite.ts`、`shared/chain.ts`、`shared/roadside.ts`、`shared/stall.ts`，畫面在 `client/src` 的同名檔案（巧遇為 `meet.ts`）。
- **村莊防衛戰**：完成村長前兩個任務後，每天可在村公所發起一場。波次、難度與獎勵在 `shared/siege.ts`，戰鬥流程在 `client/src/siege.ts`；進行中的戰鬥不寫入存檔。
- **村莊投資與遇襲**：各店鋪可投資兩次（`INVEST`，在 `shared/village.ts`），外觀由 `shellGeo`（`client/src/townart.ts`）依投資與城鎮等級產生。遇襲日期由日期決定（`raidAt`，在 `shared/siege.ts`），9:00 到 14:00 之間開始，持續 6 小時。
- **萬寶閣（0.97）**：雜貨店的第三次投資（`WAN_COST`，在 `shared/village.ts`）。珍寶櫃、鎮店之寶、訂金、高價收購與贈禮在 `shared/wanbao.ts`；建築模型在 `client/src/wanart.ts`，開張場景在 `client/src/wanscene.ts`，面板在 `client/src/wanbao.ts`。
- **特殊喪屍**：尖叫者、潛伏者、破牆者；數值在 `shared/zones.ts`，行為在 `client/src/game.ts`。
- **軍事基地**：1F、B1、B2 是三個區域（`base`、`base_b1`、`base_b2`），地下樓層以 `up` 標示，只能搭電梯進出。佈局與門禁規則在 `shared/worldgen.ts` 的 `base`、`callLift`。
- **無盡地下迷宮**：樓層、難度、守衛與獎勵在 `shared/maze.ts`；進度存在 `maze` 欄位，走過的樓層保留一天（最多 40 層）。
- **微光小村**：迷宮第 15 層的安全區，規則與固定地圖在 `shared/hamlet.ts`，現場與面板在 `client/src/hamlet.ts`；進度存在 `maze.town`，分次放入的材料在 `dep` 的 `hamlet:`。每週挑戰仍用原本的 `mazeWorld`。
- **天氣與季節**：規則、機率與體溫在 `shared/weather.ts`，完全由遊戲時間推算，不寫入存檔；體溫存在 `player.warm`。集雨器與菜圃的速度由 `finishAt` 依天氣、季節計算。
- **職業**：職業、技能數值與轉職規則在 `shared/job.ts`，施放與場上效果在 `client/src/powers.ts`；冷卻不寫入存檔。
- **技能熟練度**：升級門檻與每次強化的幅度在 `shared/mastery.ts`。
- **職業技能樹**：節點、變招、本領、奧義與重置費用在 `shared/jobtree.ts`；威力、冷卻、特化記在 `mastery` 的 `p`、`c`、`x`，變招為 `f`，其他在 `jtree`。轉職與改選進階呼叫 `clearTree`。
- **終極技能、組合技與滿級效果**：表格在 `shared/perks.ts`，實際觸發在 `client/src/perks.ts`；選擇記在 `ults`，第二組在 `ults2`。
- **配點存檔**：`shared/preset.ts`，三個欄位，存在 `presets`，輪迴後保留。
- **傳承場景**：`client/src/heir.ts`，獨立的 3D 舞台，四個異世界的對白在 `TALES`、佈景在 `SETS`。首領倒下後才找齊遺物由 `lateSecret` 補發。
- **世界觀**：主線決定身處末日、科技或魔法世界（`PLOT_WORLD`）；規則、敵人名稱與掉落在 `shared/world.ts`，色調與光點在 `client/src/view.ts` 的 `TONES`，樹木、地標與敵人外觀在 `client/src/models.ts` 的 `WORLD_NODES`、`landmarkGeo`、`WARP_*`。
- **主線劇情**：五條主線的章節、抉擇、結局條件與獎勵都在 `shared/plot.ts`（`PLOTS`、`advancePlot`）；二週目的開場、回憶、改變命運的抉擇與隱藏結局在 `shared/echo.ts`，由 `chapterOf` 套用；畫面在 `client/src/plot.ts`。
- **隨機事件**：機率、地點、陣容與獎勵在 `shared/happen.ts`。
- **地鐵站、購物中心、監獄**：佈局與配色在 `shared/sites.ts`。
- **異世界傳送門**：等級 3 起隨機出現在六張野外地圖，分 D 到 S 五級。等級、世界、祭壇效果與狀態在 `shared/realm.ts`，出現時機、房間產生、獎勵與隱藏任務在 `shared/realmmap.ts`，視窗在 `client/src/realm.ts`；進度存在 `realm` 欄位，入口關閉時連同裡面的遺物一起清除。
- **設計圖**：鈦合金、隕鐵、極地、傳說武器與異世界套裝要先學會設計圖才能製作，由指定首領掉落、永久有效；對照表與規則在 `shared/learn.ts`，存在 `save.learned`。
- **裝備欄（0.93）**：`EQUIP_ORDER` 共 11 格，新部位一律接在最後面；讀檔接受 `EQUIP_LENS` 列出的舊長度再補空格。背包的角色面板在 `client/src/heropanel.ts`，3D 人物共用 `client/src/doll.ts`。
- **異世界套裝**：四個世界各一套，各六件；套裝加成在 `shared/sets.ts`，鍵名與世界相同。
- **神秘職業**：劍仙、武神、死靈法師、龍騎士（`MYSTERY_IDS`，在 `shared/job.ts`），只能在 B 級以上的異世界達成隱藏任務解鎖。
- **傳說武器**：效果數值在 `shared/legend.ts`，武器本體在 `shared/items.ts`。
- **職業進階**：分支、被動與費用在 `shared/branch.ts`，技能數值在 `shared/job.ts`；各技能的特化項目是 `XTRA`。
- **槍械掉落**：哪些地圖的箱子有槍、占比與替代的冷兵器在 `shared/guns.ts`。
- **影子軍團**：影子兵的抽取機率、將軍的星級門檻、傷害與出戰人數在 `shared/shadow.ts`。
- **難度**：倍率與等級成長在 `shared/difficulty.ts`，存在 `diff` 欄位。
- **迷宮祝福**：種類與數值在 `shared/boon.ts`，存在 `maze.run`，離開迷宮時清除。
- **角色天賦**：種類、機率（`ODDS`）、倍率（`POWER`）與保底在 `shared/talent.ts`。
- **翻滾與部位瞄準**：規則在 `shared/fight.ts`。
- **首領招式**：招式、範圍與冷卻在 `shared/moves.ts`，施放在 `client/src/moves.ts`。
- **結局影響**：各結局對世界的改變在 `shared/after.ts`。
- **好感度**：NPC、禮物與獎勵在 `shared/bond.ts`，介面在 `client/src/bond.ts`。
- **排行榜**：榜別、計分公式與資料表在 `shared/rank.ts`，畫面在 `client/src/rank.ts`；存檔寫入時同步更新，分數由存檔計算，不防竄改。
- **密語**：內建密語在 `shared/code.ts`，只存雜湊值；存檔選單的「密語管理」可新增自訂密語，存在 `codes` 資料表。本機版限從這台電腦開啟；線上版需將 `players.admin` 設為 1。已兌換的記在存檔的 `codes` 欄位。
- **寶石**：效果、打孔花費與掉落在 `shared/gem.ts`；裝備的 `h` 為孔數、`g` 為已鑲嵌的寶石。
- **世界首領**：輪替、生命、獎勵與競技場在 `shared/raid.ts`，傷害存在 `raid` 資料表；挑戰用的是角色分身，不會寫回存檔。
- **新手引導**：步驟在 `client/src/guide.ts`，進度記在存檔的 `guide` 欄位。
- **觸控與字體設定**：在 `client/src/pad.ts`，存在瀏覽器，各裝置分開。
- **安裝到主畫面**：設定在 `client/public/manifest.webmanifest`；沒有使用 service worker，避免停在舊版。
- **音樂與環境音**：`client/src/music.ts`；音量設定在 `client/src/sound.ts`，存在瀏覽器。
- **外觀染色**：`shared/look.ts` 與 `client/src/outfit.ts`。
- **家具配色**：可換色的建築與零件在 `shared/paint.ts`，顏色與外觀染色共用；存在建築的 `c` 欄位。新增可換色的建築時，列出模型裡要換掉的原色。
- **輪迴**：保留項目與加成在 `shared/loop.ts`；開始輪迴前 Server 會先留一份備份。
- **每週挑戰**：規則與獎勵在 `shared/weekly.ts`，排行榜存在 `weekly` 資料表。
- **節慶活動**：聖誕節、新年、農曆新年、端午、中秋、萬聖節，依現實的台灣日期開始與結束（以玩家電腦的時鐘判斷）。內容、獎品與日期在 `shared/festival.ts`，介面與煙火在 `client/src/festival.ts`。農曆節日的國曆日期（`LUNAR`）目前填到 2035 年，之後的年份要補上，否則三個農曆活動不會出現。
- **套裝與詞綴**：套裝在 `shared/sets.ts`，武器詞綴在 `shared/affix.ts`（存在物品的 `a` 欄位）。
- **設計紀錄**：開發過程、決定與完整數值表見 `docs/LDID設計紀錄.md`。
- **神秘職業前輩與傳承試煉**：規則在 `shared/elders.ts`，現場在 `client/src/elders.ts`；進度存在 `elder`，進行中的試煉存在 `proof`（離開時還原位置與狀態）。試煉的敵人 id 以 `heir` 開頭，不給掉落。第二種變招為 `TWISTS2`，記在 `mastery` 的 `f: 2`。外觀為 `look.robe`。
- **載具**：`shared/garage.ts` 與 `client/src/cars.ts`；和坐騎共用 `stable`，車輛在 `stable.cars`，駕駛與撞擊在 `client/src/mount.ts`。
- **家具套組**：`shared/rooms.ts`，由牆與門圍出的區域判斷，成立的套組記在 `rooms`。
- **部位破壞與寶箱品質**：部位名稱與素材在 `shared/spoils.ts`，評分在 `shared/bosschest.ts` 的 `gradeOf`。
- **首領強度分析**：規則在 `shared/bosslog.ts`，記錄在 `client/src/bosslog.ts`，管理者從存檔頁的「首領分析」查看。
- **成就與圖鑑**：規則在 `shared/codex.ts`，介面在 `client/src/codex.ts`。
- **寵物**：松樹林水塘邊有流浪狗，餵 3 次肉或罐頭即可馴服。牠會協助戰鬥並有 6 格馱袋，重傷時回家休養，不會死亡。每隻寵物有防具與項圈兩格，拖曳或從清單挑選，共六種防具與四種項圈。
- **首領寶箱**：首領的掉落裝進從空中落下的寶箱（`shared/bosschest.ts`）。
- **屍潮**：第 4 天起約每 4 天一次，21:00 開始，共三波；等級 10、20、30、40 各再增強一次（`shared/events.ts` 的 `HORDE_RANKS`）。當晚不在家會順延；守住可得獎勵寶箱。
- **行動商人**：第 2 天起每 3 天，9:00 到 18:00 在避難所南側，以物換物。
- **新手教學**：登入頁、存檔頁與暫停選單都能打開，10 個分類、可搜尋；內容在 `client/src/manual.ts`，等級、時間與價格直接取自規則資料。
- **背包強化**：工作台可強化任何背包，每級 +5 格、最高 +5；規則在 `shared/bagup.ts`。
- **捏臉**：建檔時或背包的「外觀」設定，10 項選擇與 8 條微調，免費；選項在 `shared/face.ts`，模型在 `client/src/face.ts`。
- **人物模型**：身體、衣物、護甲與背包在 `client/src/body.ts`，以一圈圈截面（`loft`）連成曲面；`k` 是質感（皮膚、布、皮革、金屬、毛皮），反光在 `client/src/art.ts` 的 `GLOSS`。姿勢與關節在 `models.ts` 的 `pose()`。敵人用較少的面，肉鴿與塔防的波次敵人不分關節（`lite`）。
- **附魔師薇拉**：鐵匠馬卡斯（Marcus）的老朋友，每三天隨機一天 8:00–22:00 在鐵匠鋪前，提供附魔、強化與打洞。附魔種類與數值在 `shared/enchant.ts`，來訪日、費用與規則在 `shared/enchanter.ts`，面板在 `client/src/enchanter.ts`，命中效果是 `Game.enchantHit()`。附魔記在物品的 `e` 欄位（例如 `flame2`）。
- **河谷旅店與公共工作台**：旅店在公所西側，18:00 後付金幣睡到清晨，價格、規則與每日消息在 `shared/inn.ts`，夢境與增益在 `shared/dream.ts`；公共工作台在鐵匠鋪旁，一般、槍械、寶石三種檯面都能用，使用身上的材料，租了村莊倉庫時也會用到避難所的箱櫃。
- **村莊倉庫**：租金與天數在 `shared/depot.ts`；哪些地點用得到家裡的箱櫃由 `shared/stock.ts` 的 `pooled` 決定。
- **廢棄漁港與漁販**：佈局與海面在 `shared/sites.ts`（`sea`），海釣漁獲在 `shared/fishing.ts`，收購價與釣具在 `shared/fisher.ts`。
- **地下競技場**：入口在河谷村南門右側。選手、賠率、每日場次與獎勵在 `shared/pit.ts` 與 `shared/fighters.ts`，演出與面板在 `client/src/pit.ts`；只使用遊戲內金幣，對戰倒下不會掉落物品。
- **投擲武器**：數值在 `shared/toss.ts`，瞄準、飛行、火海與誘餌在 `client/src/toss.ts`。
- **傷勢**：種類、各敵人的機率與治療品在 `shared/wounds.ts`。
- **派遣**：地點、時數、風險與戰利品在 `shared/trips.ts`，結果在出發時由種子決定；面板在 `client/src/sea.ts`。
- **出海與外海孤島**：修船、航程事件與寶藏在 `shared/boat.ts`，島的佈局在 `shared/isle.ts`；`ZoneDef.isle` 代表有 `up` 但屬於戶外，只能搭船進出。
- **作物與料理**：季節加成在 `shared/crops.ts`，料理的限時加成在 `shared/meal.ts`。
- **極端天氣**：發生時間在 `shared/weather.ts`（`extremeOf`），影響、室內範圍與地震在 `shared/extreme.ts`。
- **遊樂園與研究所**：佈局在 `shared/sites.ts`；門鎖、紙條、配電盤、面具與變異在 `shared/lab.ts`。
- **首領連戰**：首領順序、強度與獎勵在 `shared/rush.ts`，成績存在 `rush` 資料表；挑戰用獨立存檔，不會寫回。打完九隻後的無限挑戰由 `ENDLESS`、`rushPower()`、`rushSupply()` 決定。
- **噩夢試煉（肉鴿）**：攻擊技、被動、敵人、首領、獎勵與每一步的推進都在 `shared/rogue.ts`（不含畫面，可直接模擬），畫面與操作在 `client/src/rogue.ts`。最佳分數與領獎日存在存檔的 `rogue`。
- **技能樹與獨特技能**：技能、前置條件（`need`）與每級效果在 `shared/skills.ts`；獨特技能與試煉在 `shared/unique.ts`，進度由既有的累計紀錄減去接下時的數值算出。
- **避難所造型**：新畫面的牆與家具在 `client/src/furnish.ts`（零件的 `t` 為染色倍率、`m` 為材質），搭配 `CRAFT` 材質；自動門的判斷在 `shared/door.ts`。
- **畫面風格**：材質 shader、地面暗影與剪影在 `client/src/art.ts`，預設為新畫面，由「畫面設定」切換；視角另外選（`View.setTilt`，45 度或正面，立刻生效），玩家再自由轉動的角度存在 `localStorage`（`View.turn`／`resetTurn`），合計的鏡頭角度是 `View.yaw`，方向鍵依 `Keys.yaw` 轉換。塔防與噩夢試煉會隱藏地圖，維持正面視角。
- **防衛戰地圖**：路線、障礙、特殊地形與血量倍率在 `shared/td.ts` 的 `MAPS`，場景配色與擺設在 `client/src/td.ts` 的 `LOOKS`。
- **世界首領強度**：生命、狂暴階段、追加招式與同伴在 `shared/raid.ts`；調整生命時用 `RAID_SINCE` 指定生效週次，避免改變已結算的週。
- **危險度與建議等級**：倍率在 `shared/tier.ts` 的 `HARSH`，建議等級在 `ADVISE`，低於建議等級的加成在 `UNDER`，由 `toughen()` 套用；迷宮、異世界、每週挑戰、劇情與節慶首領、動物除外。
- **節慶會場與任務線**：各節慶的外觀、敵人、首領與對白在 `shared/hall.ts`，場地在 `shared/sites.ts` 的 `festhall()`，步驟與重置在 `shared/festquest.ts`；輸送帶與壓床在 `client/src/belts.ts`。
- **任務追蹤**：`client/src/tracker.ts` 的 `tracks()` 彙整所有任務；釘選與收合記在瀏覽器的 localStorage。
- **限時救援**：失血速度與謝禮倍率在 `shared/happen.ts` 的 `siegeDrain()`、`thanks()`。
- **廢棄礦坑**：三層地圖與礦脈在 `shared/zones.ts`（`MINE`、`NODES` 的 `need` 為需要的採集力），通道與豎井在 `shared/worldgen.ts` 的 `cave()`、`mineTo()`；金屬裝備在 `shared/items.ts`、`shared/recipes.ts`，防具的 `tough` 放寬減傷上限。
- **礦坑事件與礦車**：規則在 `shared/shaft.ts`，畫面在 `client/src/shaft.ts`；炸藥在 `shared/toss.ts`、`client/src/toss.ts`。
- **牧場、信標、祭壇、藍圖**：規則在 `shared/ranch.ts`、`shared/beacon.ts`、`shared/summon.ts`、`shared/plans.ts`，面板在 `client/src/estate.ts`、`client/src/plans.ts`，動物在 `client/src/ranch.ts`。
- **雪嶺營地**：供暖、捐獻與營地等級在 `shared/snow.ts`（存檔欄位 `snow`），面板在 `client/src/snow.ts`，地圖在 `shared/sites.ts`。
- **合作防守**：分身資料與戰力在 `shared/ally.ts`（存檔欄位 `ally`），行動在 `client/src/ally.ts`；謝禮沿用 `/homes` 的禮物端點，不需要新的資料表。
- **迷宮商人與怪物廣場**：機率在 `shared/maze.ts`（`SHOP_ODDS`、`SWARM`），貨單、收購與偷竊在 `shared/peddler.ts`；貨架存在該樓層的 `loot.shop`。
- **回家捲軸**：物品在 `shared/items.ts`（`use.home`），迷宮寶箱機率是 `shared/worldgen.ts` 的 `SCROLL_ODDS`。
- **儲物箱標籤、採集篩選**：`shared/tags.ts`、`shared/gather.ts`。
- **參觀避難所**：規則與共用 SQL 在 `shared/homes.ts`，畫面在 `client/src/homes.ts`，端點為 `/api/players/:id/homes`；線上版部署前要先套用 `cloud/migrations/0005_homes.sql`。
- **招式特效**：招式名稱對應的風格在 `shared/movelook.ts`（新增招式時要一起補，有測試把關），畫面在 `client/src/bossfx.ts`；肉鴿關卡共用同一套粒子，武器與道具外形在 `client/src/rogue.ts` 的 `ART`。粒子數量會隨畫質降低。
- **魚種習性**：夜晚與季節倍率在 `shared/fishing.ts` 的 `HABIT`。
- **玩家市集**：參考價、每日上限與兩邊 Server 共用的 SQL 在 `shared/market.ts`，畫面在 `client/src/market.ts`。物品掛單時就離開存檔，進行中的交易記在存檔的 `deals`，以相同代號重送不會重複。
- **公會**：規則、資料表與兩邊 Server 共用的查詢都在 `shared/guild.ts`，畫面在 `client/src/guild.ts`，線上版資料表為 `cloud/migrations/0008_guild.sql`。倉庫、等級與任務進度由 `guild_log` 加總；進行中的操作記在存檔的 `gops`，以相同代號重送不會重複。
- **首領第二階段、戰鬥統計、收藏架**：規則在 `shared/phase.ts`、`fights.ts`、`shelf.ts`，畫面在 `client/src/fightcard.ts`、`bossdex.ts`。
- **守住火種、末日列車**：規則在 `shared/modes.ts`，畫面在 `client/src/flame.ts`、`express.ts`；使用臨時角色，結束後把獎勵寫回原存檔。每週獎勵在 `shared/modeprize.ts`，依原存檔的等級分四檔。
- **礦車追逐**：規則在 `shared/modes.ts`（`CART`），畫面在 `client/src/cart.ts`。
- **留言板、問題回報**：規則與共用 SQL 在 `shared/social.ts`，畫面在 `client/src/notes.ts`、`report.ts`；線上版部署前要先套用 `cloud/migrations/0009_social.sql`。
- **地下室、電力、屍潮戰報**：規則在 `shared/cellar.ts`、`power.ts`、`war.ts`，畫面在 `client/src/` 的同名檔案。地下室位於避難所地圖 x 120 以右。
- **分次放料、缺料追蹤、簽到**：`shared/put.ts`、`follow.ts`、`sign.ts`。
- **動物造型**：`client/src/beast.ts`；人物體型在 `client/src/body.ts` 的 `BUILDS_OF`，選項在 `shared/face.ts` 且只能往後加。
- **拍照模式**：`client/src/photo.ts`。
- **地鐵隧道、偷蛋、護送**：規則在 `shared/tube.ts`、`nest.ts`、`escort.ts`，現場行為在 `client/src/` 的同名檔案，都實作 `extra.ts` 的 `Extra` 介面。
- **裝備預設組**：`shared/loadout.ts`，存在存檔的 `sets`，不含背包欄。
- **河谷賭場**：公所東側，二十一點、輪盤、骰寶與拉霸機，只使用遊戲內金幣。規則、賠率與下注上限在 `shared/casino.ts`，畫面在 `client/src/casino.ts`。
- **酒館德州撲克**：和三位電腦對手打無限注德州撲克，每天可入座 3 次。牌型比較在 `shared/cards.ts`，下注流程、邊池與電腦判斷在 `shared/poker.ts`；桌上籌碼記在存檔的 `poker`，沒有正常離桌時下次載入會退回。
- **旅行商人**：第 3 天起每 3 天，9:00 到 19:00，以金幣交易並附三台拉霸機。獎品與機率在 `shared/slots.ts`。金幣只在遊戲內取得與使用。
- **農作機器人**：在工作台製作後放在避難所，照顧 3 格內的菜圃；規則在 `shared/robot.ts`。
- **廢棄醫院 2F**：從 1F 走廊盡頭的樓梯上去，有病房、手術室與藥局，敵人更多，管制藥櫃的藥品更好。佈局在 `shared/worldgen.ts` 的 `ward`。
- **技能書寶箱**：在廢棄醫院庫房與怪物洞穴最深處，區域每 24 小時（遊戲時間）重生。

## 存檔

- 存在 `data/game.db`（SQLite）。備份時先關閉 Server，再複製整個 `data` 資料夾。
- 每 30 秒及重要動作後自動存檔；每 5 分鐘留一份備份，最多 5 份，可在存檔選單還原。
- 連不上 Server 時，進度會存在裝置上，恢復後自動上傳。
- **離線遊玩**：`client/sw.js` 把遊戲檔案存在裝置上，檔案清單與版本由 `vite.config.ts` 在建置時填入，開發模式不註冊，要測離線請用 `npm run build` 後的正式版。瀏覽器只在 https 或 localhost 允許離線開啟。
- 裝置上的存檔在 `client/src/keep.ts`，上傳、合併與衝突判斷在 `client/src/net.ts`。兩邊進度分岔時由玩家選，沒選的那份進備份；未上傳的進度不到 1 分鐘時直接採用 Server 版本。

環境變數：`PORT`（預設 8787）、`HOST`（預設 127.0.0.1）、`DB_FILE`。

遊戲沒有密碼，知道暱稱就能開啟該玩家的存檔。`HOST=0.0.0.0` 只適合在信任的區網使用，公開上線請使用 Cloudflare 版（Google 登入），步驟見 [上架說明.md](上架說明.md)。

## 版本

3D 解析度與畫質在「畫面設定」（登入頁與暫停選單）選擇，選項與計算在 `shared/screen.ts`，設定存在瀏覽器。

物品圖示全部在 `shared/icons.ts` 以向量繪製（32×32），新增物品時加一筆同名圖示；稀有道具的動態寫在 `client/src/style.css` 的 `.i-spin`、`.i-glint`、`.i-aura`，可在「畫面設定」開關。

暫停選單（Esc）最下方會顯示版本。發布新版時改 `package.json` 的 `version`，並在 `client/src/changelog.ts` 最前面加上該版說明（登入頁與暫停選單會顯示）。

## 結構

- `shared/`：物品、配方、區域、規則與存檔格式，前後端共用。調整平衡主要改這裡。
- `server/`：API 與資料存取。換資料庫只需重做 `db.ts` 的 `Store`。
- `cloud/`：正式站（Cloudflare Workers + D1）的 API、Google 登入與資料表；路徑與 `server/` 相同，改 API 時兩邊都要改。
- `client/`：Three.js 畫面、遊戲邏輯與介面。
