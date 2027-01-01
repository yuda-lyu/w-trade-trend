# 狀態

本檔為已開發功能之現況(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本);規則帳本(`sgud/rule/rulebook.md`)為藍圖,兩者比對即知尚未做到者.只記現況,過程寫入`sgud/exp/experience.md`.

## 版本與最近驗證

- `package.json` version 1.0.38(版號由發布流程升,本套件之工作不自改).
- 晚於 1.0.38(2026-12-31):
  - 新增`fitRhythm`(E9)、`fitRhythmVol`(E10)、`estimateRhythmVol`(E11):以高低幅與週期內之格推估其後數根之每根波動尺度,供`fitExcursion`、`estimateExcursion`用;形狀與係數由資料定,本套件不附.共用之讀取與自變數在`src/core/rhythm.mjs`;`fitVol`之最小平方抽至`src/core/line.mjs`共用.
  - 新增`fitLagMove`(E12)、`estimateLagMove`(E13):下一根之標準化漲跌對`lag`根以前那一根者之斜率,與代入所得之下一根預期對數漲跌;斜率由使用端定,本套件不附.共用之自變數在`src/core/lag.mjs`;`fitVol`之序列讀取抽為`src/core/check.mjs`之`readCloseRange`共用.匯出 48 個.
  - 上列五函數與`fitVol`、`estimateVol`把絕對值 ≤ 2^-46 之漲跌與高低幅視為 0(帳本 C3);`pairLead`另有自己之近零門檻.
  - 2027-01-02 複核後:節奏之尺度於`scaleWindow`非週期整數倍時改各格均權且須不小於週期(E9);漲跌與高低幅之捨入下限擴及`fitVol`、`estimateVol`;讀長度改用 wsemi `arrLength`(長度少報者拒);`flipFlags`改用`pm2resolve`.
  - 最近驗證:`npm test` 281 passing、0 pending、0 failing(24 檔);節奏、固定間隔、共用層之機械變異 1,154 個,存活 87 個,補案殺 24 個,其餘 63 個為等價(隨機比對);五函數對獨立參考解各約 2,000 組 0 不符;既有函數於既有夾具與隨機輸入下,改前改後之差僅限帳本〈五〉所列(含捨入級漲跌之輸入、自訂`length`之輸入、`flipFlags`之亂數回傳值為 thenable 或改寫標籤之 Promise);eslint 0 錯;README 之範例由`unit-readme`執行.
- 1.0.38 所含(pl2087,2026-12-31):
  - 新增`pairLead`(E8):兩條收盤之相對強弱之讀數;規律未經本套件檢定,不附係數.匯出 43 個.
  - `src/core/vol.mjs`之`readWindows`增第三參數(元素之判準與描述;未給者同前),供`places`用;其餘函數之程式未動.
  - 最近驗證:`npm test` 233 passing、0 pending、0 failing(22 檔);`src/`改動行之機械變異 342 項,殺死 314 項,補案後再殺 3 項,其餘 22 項為等價、3 項為使迴圈不停止而由既有案測得;與獨立參考解對拍 10,000 組 0 不符,植入錯誤 7 種皆轉紅;既有 37 個函數新舊各 97,085 次呼叫之值 0 不同;eslint 0 錯;暫存夾建置之 UMD 匯出 43 個(版控之`dist/`未更新,由發布流程重建).
- 1.0.37 所含(ir1995,2026-12-31;只改文件,程式碼以語法樹比對證明未變):README 並列比較之日線 14 日尺度一句改為條件 4 與成交量權重之版本皆可由 w-data-trade 取得(原寫後者須使用方自行計算);`turnTarget`之 JSDoc 補`opt.firstIndex`、`opt.lastIndex`各元素之範圍.`npm test` 217 passing、0 failing(21 檔).
- 1.0.36 所含(ec1947,2026-12-29,Gitea #440):
  - 新增`fitExcursion`(E6)、`estimateExcursion`(E7):由當下之波動推估其後數根內最高、最低會到多遠;倍數由資料定,本套件不附;分位由 w-statistic `arrQuantile7`計算;共用之讀取在`src/core/excursion.mjs`(不匯出).
  - 高 >= 低之檢測自`readBars`抽出為`checkHighLow`,兩處共用;既有函數之結果與訊息不變(`touchBalance`、`touchFirst`、`touchReward`各 6,000 案、`fitVol`與`estimateVol`各 600 案新舊對拍 0 差異).
  - 最近驗證:`npm test` 217 passing、0 pending、0 failing(21 檔);`src/`改動行之機械變異 323 項,殺死 310 項,補案後再殺 5 項,其餘存活 8 項為等價(各附哨兵);各規則逐條改壞 34 項全數轉紅;eslint 0 錯;暫存夾建置之 UMD 匯出 42 個(版控之`dist/`未更新,由發布流程重建).
- 1.0.35 所含(vl1933,Gitea #438 與外審 4 條):`fitVol`(E4)、`estimateVol`(E5;最小平方由 w-statistic `regMpLine`計算,共用部分在`src/core/vol.mjs`);`touchReward`之倍數 × 止損距離溢位或下溢為 0 者,該倍數之三個量為`NaN`(G6);`opt.firstIndex`、`opt.lastIndex`之文件與讀取拋錯之訊息一律寫 0 ~ 4294967294;README 之範例由`unit-readme`自動執行(D2).作法與教訓見`sgud/exp/experience.md`第 74 至 79 條.
- 1.0.34 所含(Gitea #437):`driftMove`(E3;由漂移與波動換算方向、機率、平均結果與根數,機率與根數由 w-statistic 1.0.127 起之`firstPassage`計算).
- 1.0.33 所含(tt1914,Gitea #436):`touchReward`(G6)、`fitMove`(E1)、`estimateMove`(E2);`flipBars`各根最後以比較確保高 >= 低(R2);README〈可用之數值範圍〉〈耗時〉與〈一〉第 9 點.作法與教訓見`sgud/exp/experience.md`第 64 至 68 條.
- 文件更正(Gitea #387,2026-12-22,隨下一版發布;只改文件與範例之註解,`src/`、`test/` 不動,版號基準 1.0.27):以事後真值為目標之條件(情境甲、乙;條件 1～9)寫明只是真值標記之估計器、不是對其後走勢之推估,當初之對照(循環位移、同結構之合成分數)看不到「條件與真值共用同一段走勢」所生之區隔;README〈定位〉、〈一〉第 6 點(對照依目標選用)、〈二〉之開頭與情境甲、乙之評估、條件 9 之證據、重驗清單、Example 之註解、API 表之 `flipBars` 一列,帳本 M5 第 4、12 點與 D1 皆已改;條件之定義、參數、編號不變,`makeEntry` 之 `use` 對此類條件填 `'state'`.
- 較早之版本:#307 文件增修、建置入口(2026-12-08)與 #327(含 tt327b;2026-12-10 提交 `93181c5`)皆已隨 1.0.19 以前之版發布(主控 2026-12-12 核私有倉庫最新為 1.0.19);#330 之文件增修隨下一版(1.0.20)發布.相依:wsemi ^1.9.129(`flipFlags`之亂數源須為修正後之 MT19937,下限之理由見帳本 R1)、w-statistic ^1.0.127(`firstPassage`自此版起有,`driftMove`用之);devDependencies:w-package-tools ^1.1.47.不相依 w-data-trade(README 之條件實例引用其函數).
- 已發布之文件現況(Gitea #305、#306):README〈條件之判定與分級〉〈二、已檢定之條件〉之長期之條件 8 條、短期之條件 9～13(全節 13 條;長期之無趨勢者 2～8)、「同一目標之多個條件與估計器之選用」一段與成交量權重之注意事項;條件 2 載殘差之算法(含當根之近 180 日、成對原值、任一對無效即無值),條件 5 指名最接近之既有指標(w-data-trade `calcBbpb` 之 6 日 `BBwidth`),〈並列比較之做法〉載事先寫定之並列說明規則(只決定並列、不改選用).
- 文件增修(Gitea #330,2026-12-12,隨 1.0.20 發布;只改文件,`package.json`、`src/`、`test/` 不動,版號基準 1.0.19):README〈二〉新增長期之條件 9(15 日 `minusDI`、7 日 `coverFrac`、7 日 `rsq` 之同相位滾動位階之等權平均 ⇒ 7 日尺度之無趨勢;4 小時線;**目標以收盤對位**〔`lastIndex`〕,與條件 2、5、7 之 4 小時線版之各日第一根對位〔`firstIndex`〕不同,讀數不互比、不混用機率);原短期條件 9～13 順延為 10～14,README 內之互相引用同步(不做舊編號相容);全節 14 條(長期 9 條,其中無趨勢者 2～9;短期 10～14);另含〈二〉開頭之例外句、條件 9 之量之取得範例一段、「同一目標之多個條件與估計器之選用」兩處說明(條件 9 之對位不同,不併入並列比較).條件 9 之已知之限制:兩項研究上之拆解只於設計段所得,寫明未經確認段、不得讀成已確認;日線版寫明未確認、不改本條之結論;提案原有之一句(三個成分於簡單基準之各層內之關聯程度)因所在之段原未載而刪,現已由 #331 補明(見下一行),為獨立之一句.
- 文件增修(Gitea #331,2026-12-12,補充 #330,隨 1.0.21 發布;只改文件,`package.json`、`src/`、`test/` 不動,版號基準 1.0.20):README 條件 9 之已知之限制一句補明兩處——①折疊版之取法寫入①之括號(同期別 `'15day'` 之 `calcAdx` 之 `DIcross`〔= plusDI − minusDI〕取 −|值|,中心為 0 之折疊;位階之作法與方向同成分 A);②「三個成分兩兩於簡單基準之各層內近乎無關」出自設計段(提出端之研究於第一次計分前之預檢),以獨立之一句置於「與條件 2、7 共用成分」之前,句內寫「於設計段檢驗」與「未經確認段」;因屬成分之間之關係、非對參照之增量之來源,不列為拆解之項(拆解仍為兩項).
- 已發布之文件增修(Gitea #307;1.0.19 以前):條件 2 之殘差於序列起始處窗未滿者無值;條件 5 之分層為兩量各自分層(非交叉分層);並列說明規則之標準差 = 被選定之單一者於其落後之段之對照分佈之標準差(寫明此取法為看過結果後所定、規則本身事先寫定;日線 14 日之並列與否不隨取法而變);日線 7 日之並列說明規則未觸發.
- 最近驗證(2026-12-05,文件):`npm test` 136 passing、0 pending、0 failing;節內兩段範例碼以合成資料實跑可執行(#306 時);節內之量之文字定義與 w-data-trade 1.0.92 逐值相同、輸入檢核與預設週期表相符(#306 時);`calcBbpb` 之 6 日 `BBwidth` 之週期表(日線`opt.intervalSec: 86400`之`6day`)與欄名相符(#306 時);殘差之算法照文字實作與另一解法相符(#306 時),其起始處之邊界以合成資料實跑:日線窗 180 根者前 179 個有效配對無值、第 180 個起有值,4 小時線窗 1080 根者第 1080 個起有值.
- 最近驗證(2026-12-12,tt1108,文件,Gitea #330):`npm test` 144 passing、0 pending、0 failing(15 檔,與改前相同,只改文件);條件 9 範例碼自 README 原樣擷取、以合成 4 小時線(2400 根與中間缺 5 根兩組)實跑:w-data-trade 1.0.102 原始碼之 `calcAdx`、`calcRangeCover`、`calcLinFit` 之週期表、首筆有值之根(第 180、43、42 根)、`minusDI`、`coverFrac`、`rsq`、三個位階、分數、`gradeQuantile(score, 4)` 皆與獨立算式相符(差為浮點捨入級),索引 1080 以前全無值(實際首個有值之根在其後,`i < 1080` 之守衛不作用,僅作定義之界);目標以 `groupRuns` 之 `last`、`trendStates(seg, { lastIndex, n })` 對位,56 個轉折日皆於最後一根起為新段,與 `firstIndex` 對位不同(180 根狀態不同).
- 程式之最近驗證(2026-12-04,wsemi 1.9.100):`npm test` 136 passing(15 檔;連跑 5 次皆同);發布包解開之目錄再跑全套 136 passing;單點變異 114 項全殺;eslint 0 錯;`toolg/gDistRollup.mjs` 建置並`npm pack`於乾淨目錄離線安裝,UMD 與 ESM 皆 34 個匯出(版控之`dist/`未更新,由發布流程重建);`touchBalance`抽共用核心前後以 4 萬案對拍 0 差異(第一段).

- 已發布(1.0.19 以前;2026-12-08,建置入口):入口 `src/WTradeTrend.mjs` 只有具名匯出(34 個),已無 `export default`(帳本 A1;對應 w-package-tools R29);以原始碼路徑取整組者改 `import * as`,以套件名取用不變;`dist/` 由發布流程重建.本次 `npm test` 136 passing、0 pending、0 failing.

- 已發布 1.0.19(2026-12-10,Gitea #327,對映到粗點之最後一根):`trendStates`、`turningPoints`、`turnTarget`新增嚴格鍵`opt.lastIndex`(與`opt.firstIndex`擇一,同給即拒且先於`n`之檢測;`groupRuns`之`last`可直接給;帳本 T2、T3、G5、opt 逐鍵分類).未給`lastIndex`時之輸出與前一版逐位相同;錯誤訊息只有「兩鍵皆未給而給`n`」一處改變:不論`n`之值(含無效值、讀取拋錯)一律為`invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex`(前一版依`n`之值分兩則;破壞性,README〈Breaking changes〉;不論其值之部分為 tt327b 主控裁示).tt327 之驗證:`npm test` 144 passing、0 pending、0 failing(15 檔;新增 8 案、改動 3 案;連跑 2 次皆同;發布包解開之目錄另跑 1 次同);新增與改動之 11 案放入修前之 src 全數轉紅、同 3 檔其餘 16 案仍綠;變異(本輪改動之行)89 項殺死 85 項,存活 4 項中 3 項補案後殺死、1 項為等價(倒數第二段多填之根隨即被最後一段覆寫;4.8 萬案對拍 0 差異,對照變異 4.2 萬案差異);等價實證`lastIndex: last`與`firstIndex: last`(修前與修後)4.2 萬案逐位相同(含 NaN、±0),`firstIndex: first`與`lastIndex: last`於 3000 組之 2874 組不同;未給`lastIndex`之修前修後對拍 8.4 萬案 0 差異、錯誤語料 60 案只有上述一則訊息不同,對拍工具以 7 項變異自驗;eslint 改動之 8 檔 0 錯;`dist/`、`docs/`由發布流程重建.

- 最近驗證(2026-12-10,tt327b;兩鍵皆未給而給`n`不論其值先報只能同給):`npm test` 144 passing、0 pending、0 failing(15 檔;連跑 2 次皆同;案數不變,T2d、G5d、C1b 增斷言);T2d、G5d、C1b 三案放入本輪修前之 src 全數轉紅、同 3 檔其餘 24 案仍綠;變異(本輪改動之行)27 項殺死 23 項,存活 4 項(對位鍵已給之分支之`n`之下限與預設值)為等價(3 萬案對拍 0 差異,負對照 2 項得差異);另以自訂變異驗「判給否」之 4 種錯寫(改判`=== 'given'`、改以快照之值或真假值、回到修前次序)全數被殺;修前修後對拍 3 萬案:有給`firstIndex`或`lastIndex`(含同給)者、`n`未給者、`n`為有效值者皆 0 差異,只有「兩鍵皆未給而`n`無效」一類之訊息改變;eslint 改動之 4 檔 0 錯.

- 最近驗證(2026-12-28,外審發現之修正,晚於 1.0.31):`opt.firstIndex`、`opt.lastIndex` 之元素限為陣列之索引(訊息隨改)、`groupRuns` 之鍵 −0 記為 0、`baseReturnFlat` 與 `baseMaFlat` 之說明去除與 `baseReturn`、`baseMaRatio` 相反之編號、README 成交量權重一句改述 w-data-trade 已有之 `opt.weight`.`npm test` 144 passing、0 pending、0 failing(案數不變,T2d 與 S1a 增斷言);兩處程式改動逐一改回皆有案轉紅.

## 功能現況

| 功能 | 函數 | 帳本 | 測試檔 | 現況 |
|---|---|---|---|---|
| 真值趨勢 | `trendSegments`、`trendOf`(別名) | T1 | `unit-trendSegments` | 完成(切法經 w-statistic;F15;缺值;極端量級) |
| 狀態與轉折 | `trendStates`、`turningPoints`、`TURN_TYPES`、`eventFlags` | T2、T3、G1 | `unit-trendStates` | 完成(對映有`opt.firstIndex`〔各粗點之第一根〕與`opt.lastIndex`〔各粗點之最後一根,以收盤為基準者用;二者擇一〕) |
| 序列之輔助 | `groupRuns` | S1 | `unit-groupRuns` | 完成 |
| 建軸 | `spread3`、`spreadOhlc`、`spreadRecent`、`normValue`、`normMaxAbs`、`speed`、`accel`、`turnRate`、`spreadColumns`、`buildAxes`、`KINDS` | X1 ~ X4、C3 | `unit-axes` | 完成(F21③;極端量級) |
| 雙段之變化率 | `twoSegmentRate` | F3、C3 | `unit-twoSegmentRate` | 完成 |
| 目標 | `eventWithin`、`touchBalance` | G2、G3 | `unit-target` | 完成(F21②;bars 檢測與 σ 在共用核心`src/core/bars.mjs`) |
| 目標(先觸及) | `touchFirst` | G4 | `unit-touchFirst` | 完成(σ 與`touchBalance`同源;兩者目標不同,不得互代) |
| 目標(方向加幅度) | `touchReward` | G6 | `unit-touchReward` | 完成(方向與止損距離由呼叫端給定;觸及之判定同`touchFirst`,同根兩側皆觸及以碰止損計;目標距離溢位或下溢者該倍數為`NaN`) |
| 方向與幅度之推估 | `fitMove`、`estimateMove` | E1、E2 | `unit-move` | 完成(比例與平均皆由 w-statistic 計算;模型只含有限數,可存 JSON) |
| 方向與幅度之換算(由漂移與波動) | `driftMove` | E3 | `unit-driftMove` | 完成(機率與根數由 w-statistic `firstPassage`計算;不限期限;`opt.decay`為漂移之消退) |
| 其後波動之推估 | `fitVol`、`estimateVol` | E4、E5、C2、C3 | `unit-vol` | 完成(最小平方由 w-statistic `regMpLine`計算;只差捨入之漲跌記為 0;模型只含有限數,可存 JSON;只有大小,不含方向) |
| 其後最高、最低之距離之推估 | `fitExcursion`、`estimateExcursion` | E6、E7、C2 | `unit-excursion` | 完成(倍數依機會之次序必不變小,可存 JSON;兩側各自計算,不含方向;逐根展開,耗時與「根數 × horizon」成正比) |
| 知道日曆節奏之波動之推估 | `fitRhythm`、`fitRhythmVol`、`estimateRhythmVol` | E9 ~ E11、C2、C3 | `unit-rhythm` | 完成(高低幅 × 週期內之格;`scaleWindow`須不小於`period`,尺度以各格均權;形狀等權平均並附各格根數;明顯程度由近期自估;`vol`為每根之尺度(約每根漲跌標準差之 1.5 倍),倍數須以同一種尺度定;模型只含有限數,可存 JSON) |
| 兩條序列之相對強弱 | `pairLead` | E8、C2、C3 | `unit-pairLead` | 完成(只給讀數與每根波動;四個量同時有值或同時為`NaN`;缺值跨根者之變異以每根計;近零門檻隨波動而定) |
| 剛好相隔之漲跌 | `fitLagMove`、`estimateLagMove` | E12、E13、C2、C3 | `unit-lagMove` | 完成(只看一個間隔;多間隔挑最大之校正由使用端以`flipFlags`、`flipBars`做;模型只含有限數,可存 JSON) |
| 轉折目標(限定前一狀態) | `turnTarget` | G5 | `unit-turnTarget` | 完成(只組合既有函數;opt 含`lastIndex`原樣轉交) |
| 簡單基準 | `baseReturn`、`baseMaRatio` | B1、B2 | `unit-baseline` | 完成 |
| 簡單基準(無趨勢之目標;以零為中心) | `baseReturnFlat`、`baseMaFlat` | B3、C2、C3 | `unit-baseFlat` | 完成(單一來源:B1、B2 之輸出經 −\|log1p\|;比值極小時精度下降,見 B3) |
| 條件目錄 | `stabilityLevel`、`makeEntry`、`LEVELS`、`HORIZON_KINDS`、`USES` | K1、K2 | `unit-catalog` | 完成(F5、F17②) |
| 對照(價格序列之保漂移重抽) | `flipBars` | R2 | `unit-flip` | 完成(旗標由呼叫端給定;價格欄缺值拒收為有界例外;各根最後以比較確保高 >= 低) |
| 對照之旗標(可播種) | `flipFlags` | R1 | `unit-flip` | 完成(亂數源 wsemi `pseudoRandom(seed, true)`,MT19937;本套件不自寫產生器) |
| 匯出與輸入檢測 | `src/WTradeTrend.mjs`(48 個具名匯出) | A1、A2、C1 | `unit-api` | 完成(F4;opt 逐鍵分類;無 default) |
| 因果 | 特徵類函數 | C2 | `unit-causal` | 完成 |
| README 之範例可執行 | — | D2 | `unit-readme` | 完成(〈用法〉之`js`範例比對所註之輸出;〈一〉第 9 點之範例以含平盤段之資料執行;其餘`alias`範例無自動測試) |
| w-statistic 之接縫 | — | I | `unit-integration` | 完成 |
| 文件:條件之判定與分級(做法與已檢定之實例) | README 一節(無函數) | D1、M5 第 12 點 | (文件,無自動測試) | 完成(定位、流程、14 條實例之驗證情境、同一目標之選用段、重驗清單;條件 1～9 之用途限於推估當下之事後標記;不載研究數字);節內各條之證據出自使用端之檢定,本套件未重驗 |

## 已知缺口與待辦

- 已知限制見帳本〈四〉(平方量於原單位之溢位、有效點不足 2 之段為無趨勢、`spreadOhlc`不檢開收落在高低之間、`turnTarget`兩次讀取`seg`與`opt`、`touchBalance`／`touchFirst`之浮點界線、`readObj`讀得到原型鏈欄位、`baseReturnFlat`／`baseMaFlat`於極小比值之精度、`touchReward`與`fitMove`不計成本與跳空且`count`不是獨立樣本數、`driftMove`之前提與超出範圍者、`fitVol`與`estimateVol`之樣本重疊、厚尾、水準改變與長序列之耗時、`fitExcursion`與`estimateExcursion`之樣本重疊、方向明顯之期間、以收盤代入高低者與不能當止損距離之 0、1、`NaN`、`pairLead`之當根缺值與缺值多時幾乎無可算者、`fitRhythm`～`estimateRhythmVol`之樣本重疊、形狀改變須重定、`vol`不是漲跌之標準差與形狀之等權平均於少根之格及極端根之偏差、`fitLagMove`／`estimateLagMove`只看一個間隔且`t`以各根之 xy 互不相關為前提).
- 尚無以真實資料之驗證(本套件之測試皆為合成資料).
- 條件文件之各條證據出自使用端之條件目錄,本套件未重驗.提出端已依其紀錄確認(Gitea #306):條件 6、7 之「含未參與設計之標的」與參照指標增量、條件 2～8 之四等分級序三段皆遞增、各條之分層層內增量之敘述;並列說明之規則「事先寫定」亦出自提出端,本套件無從覆核;Gitea #307 所補明之四點(殘差起始處、並列說明之標準差、日線 7 日未觸發、條件 5 之分層)同為提出端依其紀錄之回覆,本套件只能核對可依文字實作之殘差部分.
- 待提出端確認(不以推測補):①其回覆稱研究成品之迴圈「自第 180 個有效之配對起」計算,此數合日線之窗(180 根),而條件 2(4 小時線)之文件窗為 1080 根(第 1080 個起有值),4 小時線之起算根為何;②並列說明規則「換用同組另一者之標準差,並列與否不變」只就日線 14 日陳述,日線 7 日之「未觸發」於該取法下是否亦同未載.
- 已處置(原「待提出端確認(Gitea #330)」之兩點,提出端以 #331 補明,2026-12-12,隨下一版發布):①已刪之一句「三個成分於簡單基準之各層內近乎無關」出自設計段,已依帳本 D1 之段別規則恢復為獨立之一句;②「對稱之 DI 交叉之折疊版」= 同期別 `'15day'` 之 `calcAdx` 之 `DIcross`(= plusDI − minusDI)取 −|值|,位階之作法與方向同成分 A,已寫入條件 9 之限制之括號.本套件對此二點之研究面(段別、取法之用途)無從覆核,只核對 `DIcross` 之定義與 w-data-trade 之 `calcAdx` 原始碼相符.
- 須他套件配合(w-data-trade):`calcRangeCover`、`calcBreakAge`(`rangeSrc: 'close'`)之函數說明寫「多個」標的且未載提出端已確認之兩子句;`calcLinFit`之函數說明寫殘差之窗為「前180日」(見`sgud/feedback/feedback.md`).
- 循環位移之前提(至少一側短記憶)與長期限目標之模擬校準屬使用端(w-statistic 帳本 R7).
