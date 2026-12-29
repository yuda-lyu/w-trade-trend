# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

本套件之規則源自「評估趨勢與起漲 / 起跌點之方法論」(只取方法、定義與原則;資料、標的、期間與研究結論不在本套件).需求出處:使用端之提案(Gitea #274,第 830 項).測試之執行:以套件之根為工作目錄`npm test`;單檔:`npx mocha --no-parallel test/<檔> --timeout 180000`.

## 一、方法論之原則(M)

### M1 目的與產出

- 推估**短、中、長**之趨勢與其機率;條件多而機率高、條件少而機率低者皆收,供不同策略依其下單模式選用.
- 產出三種:①**條件目錄**(每條:條件、期限、涵蓋率、機率、各段之機率、穩定等級);②**推估機率函數**(短 / 中 / 長各一;以條件之分級查表,分級與機率函數在 w-statistic);③**不收名單**(試過而不成立者,免得重試).

### M2 資料與軸

1. **原始量**:每根 K 線之各量(依市場而定).只有價格與成交量之市場為縮減版,須註明.
2. **三種展開**(X1):有根內序列者取起訖差、幅度、中點;以開高低收表達者用該根之開高低收;低頻或延後公布之量用「至該根為止最近 k 個值」.
3. **四種型態**(X2、X3):值、速度、加速度(速度之原始差之差)、波動頻率(轉向率).軸數 = 量數 × 3 × 4(不寫死).
4. **位階**:任何量用於比較前,一律換成「自身、同日內相位、前 W 日」之滾動位階(w-statistic `rollingRank`;預設同值計半).
5. **低頻或延後公布之資料**:以「實際可得之時刻」對位;取不到或過舊之值不用(X1 之`maxAge`).
6. **新增一種展開或一個量時之重疊檢查**:與同量之既有軸比,且須連「同視窗平滑後之既有軸」一起比.
7. **軸間之關係**:軸間之滾動相關(w-statistic `rollingCorr`)、雙段之變化率(F3)亦為候選之量;只用當根以前.

### M3 真值趨勢與轉折(標準答案;用到未來)

1. 多時間尺度之真值趨勢(T1):對對數收盤分段,每段為漲勢、跌勢或無趨勢.真值趨勢用到整段資料,資料延長後較早各根之標記亦可能改變 —— 同一份分析內須用同一終點之資料.
2. **六種轉折**(T3):A1 無趨勢→漲、A2 跌→漲、A3 跌→無趨勢;B1 無趨勢→跌、B2 漲→跌、B3 漲→無趨勢;以後段之起始日為轉折日,較細之週期取該日之第一根(`opt.firstIndex`);以粗週期之收盤為基準者取該日之最後一根(`opt.lastIndex`;二者擇一,見 T2、T3).
3. **各種轉折各自為目標,不混看**.
4. 名稱:「起漲點 / 起跌點」只指真值轉折;由條件即時篩出者稱「事件」.
5. 每根另有**當下之真值狀態**(T2).

### M4 三種期限之目標

| 期限 | 目標 | 量法 |
|---|---|---|
| 短 | 其後數根之價格方向 | 碰觸(G3);一律減去全部之根之同一量(w-statistic `shiftMeanDiff`).給定方向與止損距離者量先達或先碰止損(G6),以循環位移之對照判斷(E1) |
| 中 | 其後 H 根內有某種轉折 | 比例(G2) |
| 長 | 當下屬何種趨勢 | 比例(T2) |

### M5 檢驗之程序(計算在 w-statistic;本套件只定流程與口徑)

1. **判準先寫**:主要統計量、對照、門檻、族之範圍、分段、通過之定義,先落檔並記寫定時刻,之後才計算.
2. **分段**:發現段 → 確認段(原樣重驗)→ 更早之段(有資料即必驗).另留一段從未讀過之資料作最後之檢核.
3. **區隔之量尺**:AUC − 0.5(以位階;同值取半).
4. **對照**:結果序列於段內循環位移(保留日內相位:位移取每日根數之倍數,段長先對齊;多標的同一位移);位移不重複抽樣、可用數不足時窮舉;**margin 預設 0(完整之保相位循環群)**,margin > 0 會使檢定偏寬鬆(審計 F2;原型原載「margin 過小偏寬鬆、建議 ≥ 10」方向相反,已改).目標由事後真值而來者,此對照不足(第 12 點).
5. **族內校正**:同時試多格者,以全族各格標準化後之最大 |z| 之分佈定門檻;族內 p < 0.05 為「發現」(只用於發現段).
6. **確認**:確認段同號且單尾 p < 0.05;再於更早之段同號且 p < 0.05 ⇒「三段成立」.
7. **必做之兩項扣除**:對價格位置之增量(層內仍顯著);對趨勢狀態之扣除(目標為「其後有某種轉折」者,須另於「當下屬該轉折之前一種趨勢」之根內比).
8. **簡單基準必比**(B1、B2):新量須超出基準才稱有增量.
9. **由發現段之型態另立之假說**:發現段之讀數不作證據.
10. **嘗試數如實記**.
11. **對照之適用範圍**:循環位移要求分數與目標**至少一側之持續長度遠短於段長**;兩側皆持續(長期限目標配持續之分數)時連完整群亦偏寬鬆,須以同結構之無訊號資料模擬校準(審計 §2.2b).
12. **目標由事後真值而來者,對照用整條重算**(Gitea #387,2026-12-22;條件 1～9 當初未做):當下之狀態、轉折之鄰近、其後 H 根內有某種轉折等目標由分段之真值而來,與條件共用同一段走勢;循環位移與合成分數只換分數,看不到此重疊.須以`flipFlags`、`flipBars`重抽價格後,條件、簡單基準、真值與統計量全部重算,實際高於其分布才稱有資訊;未過者只能記為真值標記之估計器,不得讀成對其後走勢之推估.

### M6 目錄之收錄與分級(K1、K2)

- 收錄底線:**發現段通過且經族內校正**,且至少兩段同方向通過 ⇒ 收;**任一段方向相反而通過 ⇒ 不收(none)並標 conflict**(審計 F5,原則 3 衝突收嚴).標穩定等級(三段 / 兩段 / 線索〔另列一區,不收錄〕).
- 不以倍數之高低為收錄條件;含定義成分者照收,但歸於用途`state`.

### M7 推估機率函數(在 w-statistic;方向與幅度之表為本套件之 E1、E2,由漂移換算為 E3,波動之推估為 E4、E5,其後最高、最低之距離為 E6、E7)

- 條件以門檻化之位階表達;各級之機率 = 發現段之實際比例;檢核級序、校準、Brier 技巧分數;用級不用絕對機率;格內樣本 < 30 者退回基本比例.
- 同時要方向、幅度、機率、時間者用`fitMove`、`estimateMove`(E1、E2):比例與平均之計算仍在 w-statistic,本套件只負責分數之號與結果之對位、分級、合併為一表.
- 關係已能寫成漂移(每根之期望漲跌)且不限期限者用`driftMove`(E3):不必每一級各有足夠之根數,止損距離與倍數可任意換;代價為依賴 E3 之前提,須以`touchReward`之實際比例核對.機率與步數之公式仍在 w-statistic.
- 其後波動之大小用`fitVol`、`estimateVol`(E4、E5):只有大小,不含方向;所得可作`driftMove`之波動,或用以定`touchReward`之止損距離.迴歸之計算仍在 w-statistic.
- 其後最高、最低會到多遠用`fitExcursion`、`estimateExcursion`(E6、E7):以波動為單位之倍數,供定目標與止損之距離;不含方向,先到哪一側仍由 E3 或 G6 答.分位之計算仍在 w-statistic.

## 二、軸(輸入空間)

- **數值序列**:陣列 / 型別陣列(`BigInt64Array`之元素為 BigInt ⇒ 缺值)/ 稀疏陣列(空位 ⇒ 缺值)/ 含缺值(`NaN`、`null`、`undefined`、標記字串、`±Infinity`、布林、物件 ⇒ 一律 `NaN`)/ 數字字串(轉換;前後空白、科學記號可;`'1e400'`、`'1e-400'`、`'0x10'` ⇒ 缺值;`'-0'` ⇒ 0)/ 長度 0、1、視窗不足、足夠;已撤銷之 Proxy、存取器拋錯、Proxy 回傳異常之`length`(非數字、負數、小數、超過 2^32 − 1)(固定訊息).
- **結構類序列**(旗標、位置、時刻、段、`firstIndex`、`lastIndex`):元素無效即拋錯(帶索引);整數欄以 wsemi `iseint`判定(轉換有精度遺失之數字字串如`'1.00000000000000001'`、`'9007199254740993'`不算整數);索引與長度限於陣列可有之範圍.
- **值域類序列**(收盤 > 0、方向 −1/0/1、機率 [0, 1]):缺值為 `NaN`;有效數字而超出值域即拋錯.
- **鍵序列**(`groupRuns`):字串或有限數;以`===`比較(`1`與`'1'`不同、`+0`與`−0`相同);只合併相鄰者;空陣列.
- **巢狀與跨欄之約束**:跨欄等長(`bars`之三欄、`axes[i]`、`columns[i].values`、`srcTimes`/`srcValues`、`firstIndex`或`lastIndex`與粗點數);跨欄數值(高 ≥ 低、`n` > `firstIndex`或`lastIndex`之末值、`n`須與`firstIndex`或`lastIndex`並給、二者不得同時給、段之連續);陣列內唯一與列舉(欄名、段名、`labels`、`kinds`、`HORIZON_KINDS`、`USES`);凍結與其後改寫原輸入之隔離(`makeEntry`含`overlaps[i]`).
- **選填欄之未給**:`undefined`與`null`皆為未給(`code`、`use`、`overlaps`、`limits`、`corrected`、`columns[i].signed`、opt 之各鍵);機率類(`prob`、`base`、`coverage`)可缺值,`overlaps[i].share`不可.
- **參數**:未給(`undefined`、`null`)/ 合法 / 數字字串 / 型別錯 / 範圍外 / 讀取即拋錯之存取器;`opt`本身:未給 / 一般物件 / 陣列、Map、函數、原始值、已撤銷之 Proxy.
- **界**:恰在門檻(含等號:|slope| = minSlope、r2 = minR2、chg = q × sres、觸及之界、`maxAge`)/ 數學上相等而浮點差 1 ulp / 段之首尾 / 其後不足 H 根 / 變異為 0 / 0 < σ < 機器精度 ÷ 2.
- **量級**:常數序列 / 極大(1e300 級,全距或和溢位)/ 極小(次正規數)/ 全為負之極端量級 / 量級懸殊(1e17 與 1 並存)/ 極小與極大並存於同一序列(因果之交互).
- **時序**:截短於第 K 根 / 改動第 K 根以後之輸入 / 其後出現極端量級之值(因果之檢查).
- **輸出**:一般陣列;缺值為`NaN`;不含 −0.

## 三、各函數之規則(與測試)

### A1 匯出(`src/WTradeTrend.mjs`)

- **建置入口只用具名匯出**(對應 w-package-tools R29:`umd`／`iife`／`cjs`／`amd` 之入口同時有 default 與具名匯出即建置失敗):入口 42 個具名匯出(原型移入之 28 個,另新增`baseReturnFlat`、`baseMaFlat`〔B3〕、`touchFirst`〔G4〕、`turnTarget`〔G5〕、`touchReward`〔G6〕、`fitMove`〔E1〕、`estimateMove`〔E2〕、`driftMove`〔E3〕、`fitVol`〔E4〕、`estimateVol`〔E5〕、`fitExcursion`〔E6〕、`estimateExcursion`〔E7〕、`flipFlags`〔R1〕、`flipBars`〔R2〕),無`export default`,亦不另組聚合物件;整組以`import * as W`取用,以套件名經 UMD 者取得同一組;一函數一檔(`src/<名>.mjs`,預設匯出),常數在`src/consts.mjs`;內部共用在`src/core/`(不匯出).
- 盤點:`git grep -n "export default" -- src/WTradeTrend.mjs` 應 0 筆.
- **未檢測之函數不匯出**(審計 F4):原型之`prefix`、`fitRange`、`segmentKnots`、`segmentKnotsAvg`、`polyFit`、未檢之`trendSegments`不再匯出.
- 測試:`unit-api` A1、A2.

### A2 函數歸屬:一般統計歸 w-statistic(dspec〈函數歸屬與數值計算來源〉一)

- 一般統計(AUC、滾動位階與相關、段之對齊、循環位移檢驗、族內校正、單尾 p、分級與機率函數、分段線性回歸)由 w-statistic 單一擁有;本套件**一律自 w-statistic 匯入、不另寫、不轉匯出**(理由:單一文件與單一議題出處;本套件之 API 不隨 w-statistic 之增減而變;UMD 只打包實際用到者).
- 本套件內引用 w-statistic 一律`w-statistic/src/<名>.mjs`(公開之函數檔;不引用其`src/core/`).
- 對應表(原型 50 個匯出 → 本套件或 w-statistic;名稱與簽名之差異)見分冊`sgud/rule/rulebook_map.md`.
- 盤點:`rg -n "from 'w-statistic" src`(現況:`trendSegments.mjs` 3 處〔`segmentKnots`、`segmentKnotsAvg`、`regLinearSpline`〕、`core/num.mjs` 1 處〔`simpleStatistics`〕、`fitMove.mjs` 2 處〔`fitGradeProbs`、`fitGradeMeans`〕、`driftMove.mjs` 1 處〔`firstPassage`〕、`fitVol.mjs` 1 處〔`regMpLine`〕、`fitExcursion.mjs` 1 處〔`arrQuantile7`〕);`rg -n "prefix|fitRange|polyFit|Thomas" src` 應為 0.

### C1 輸入之檢測(全部入口;`src/core/check.mjs`;dspec〈輸入參數之檢測機制〉)

- 一般參數必給,無效即拋錯(K2);數值參數收數字字串並轉換(K7、K4:`isenum`/`iseint` 判定後 `Number(...)`,其後只用轉換值).
- 訊息固定為`invalid <名稱>: must be <描述>`,陣列之元素帶索引、物件之欄帶鍵名(V19),不含傳入之值(V20);讀取拋錯(存取器、已撤銷之 Proxy)以固定訊息(`a readable array`、`a readable value`、`a readable object`)拋錯,不外洩原錯誤(審計 F17②).
- 陣列先逐元素讀取並複製(每元素只讀一次),其後只用副本.
- 數值序列之非有效數字為缺值`NaN`、保留位置(主控裁示 B);事件旗標、位置、時刻、段之結構之元素無效即拋錯;值域類序列之有效數字超出值域即拋錯.
- **有界之例外**(唯一):`flipBars`之價格欄(`open`、`high`、`low`、`close`)之缺值**拒收**(帶索引);理由與界線見 R2.其`volume`、`takerBuy`不在例外內(值域類:缺值`NaN`、負值拒收).
- **opt 逐鍵分類**(dspec K3、V4、§11;審計 F6;盤點`rg -n "rd\.(strict|int|strictInt)\(|optNum\(rd|strictNum\(rd|strictBool\(rd|strictArr\(rd" src`,站點全集 38 列:調校值 16、嚴格鍵 19〔`firstIndex`、`lastIndex`共用一處(`src/core/segs.mjs`之`readIndexMap`,鍵名為參數),各供兩函數,計 22 個函數之鍵;`turnTarget`轉交`firstIndex`、`lastIndex`、`n`,不另讀〕、`src/core/check.mjs`之讀取函數本身 3):

| 類 | 鍵(函數) | 處置 |
|---|---|---|
| 調校值(16 站;視窗長度、段長與門檻) | `window`(normValue、normMaxAbs、speed、accel、buildAxes)、`turnN`(buildAxes)、`n`(turnRate)、`n`、`m`(twoSegmentRate)、`count`(spreadRecent)、`volWindow`(touchBalance、touchFirst)、`q`、`minSlope`、`minR2`、`minLen`(trendSegments、trendOf) | 給了而非預期改用預設;`opt.debug === true` 時經`opt.funLog`(否則`console.warn`)警告,不含值.**門檻類(q、minSlope、minR2)歸調校值之界線**:其值改變標準答案之鬆緊而不改變其定義與模式(審計 F6 之分類;外審 2026-12-03 提請明記) |
| 嚴格鍵(19 站、22 個函數之鍵;對齊、樣本集合、口徑、模式、可重現性) | `multiples`(touchReward、driftMove;口徑:量哪幾個倍數)、`decay`(driftMove;口徑:漂移是否消退與其快慢)、`edges`(fitMove;口徑:分級之界)、`minCount`(fitMove;口徑:哪些級退回全體,同 w-statistic `fitGradeProbs`)、`minLongest`(fitVol;樣本集合:歷史不足最長之視窗者至少幾根即計入)、`seed`、`rng`(flipFlags;可重現性)、`firstIndex`(trendStates、turningPoints、turnTarget〔轉交〕;對齊,對映到粗點之第一根)、`lastIndex`(trendStates、turningPoints、turnTarget〔轉交〕;對齊,對映到粗點之最後一根;與`firstIndex`擇一,同時給了拋`invalid opt.lastIndex: must be omitted when opt.firstIndex is given`〔固定訊息、不含值;兩鍵各自通過檢測後才判,先於`n`之檢測;描述詞沿用本套件 R1 之擇一句式,wsemi 詞彙表 R-MSG-V19-01 無跨鍵之詞〕)、`n`(trendStates、turnTarget〔轉交〕;對齊;給`firstIndex`或`lastIndex`時必給且須大於其末值;兩者皆未給時不得給,給了〔不論其值,含無效值與讀取拋錯;只有`undefined`、`null`為未給;不檢`n`之值〕拋`invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex`)、`mu`(flipBars;鏡射之中心,口徑)、`maxAge`(spreadRecent;樣本集合)、`signed`(normValue;口徑)、`signedMid`、`labels`(spreadColumns;口徑、名稱)、`kinds`(buildAxes;輸出之軸)、`dirAxis`(twoSegmentRate;口徑)、`direction`(touchBalance;口徑)、`lambda`(trendSegments、trendOf;給了即改以固定懲罰分段,為模式與對照之口徑——給了而無效若靜默退回以 avgLen 求懲罰,對照序列即與實際序列不可比;外審 2026-12-03 指出後改) | 給了而無效即拋錯;函數有嚴格鍵者 opt 給了而非一般物件拋`invalid opt: must be a readable object`;只有調校值之函數(normMaxAbs、speed、accel、turnRate)視為未給.**有嚴格鍵與調校值之函數先讀嚴格鍵**(拋錯前不發調校值之警告;外審 F10) |
| 共用鍵(全部收 opt 之 22 函數;wsemi `getOptReader`) | `debug`(恰為`true`才生效,其餘視為`false`)、`funLog`(函數;`debug`為`true`時才讀,非函數則`console.warn`) | 不拋錯;JSDoc 記於有調校值之函數.同一函數同一鍵之警告每個行程只一次,全行程至多 256 種(`getOptReader`之既有設計;README〈Parameters〉載明) |

- **dspec §11 之 K3 例外**:`firstIndex`、`lastIndex`(trendStates、turningPoints、turnTarget〔轉交〕)與`n`(trendStates、turnTarget〔轉交〕;turningPoints 不讀)屬「決定資料口徑」之類別(粗週期之結果對映到細週期之何根,改變標準答案之時點),故為給了而無效即拒之嚴格鍵;dspec 以類別定此例外、不逐鍵登記(主控 2026-12-10 裁示,Gitea #327).
- 測試:`unit-api` C1a ~ C1d;各檔之檢測案.

### C2 因果(特徵類函數)

- 建軸(`normValue`、`normMaxAbs`、`speed`、`accel`、`turnRate`、`buildAxes`)、基準(`baseReturn`、`baseMaRatio`、`baseReturnFlat`、`baseMaFlat`)、低頻取值(`spreadRecent`)、σ(`touchBalance`之`sigma`;`touchFirst`之 σ 同源)、`twoSegmentRate`、波動之推估(`estimateVol`;模型須由其前之資料定出):截短於第 K 根或改動第 K 根以後之輸入,其前之輸出不變.
- 目標(`touchFirst`、`touchReward`)之標記刻意用到其後 H 根:截短或改動第 K 根以後之輸入,i <= K − 1 − H 之標記不變.`flipBars`為整段之合成對照(預設 μ 用整段資料),不是特徵,不在本條.`fitVol`之結果不受各序列之終點及其以後之收盤影響(其後之根跨過終點者不計),起點以前之收盤則供自變數使用.`fitExcursion`之結果不受各序列之終點及其以後之高、低、收、波動影響,各根之倍數只用當根之`vol`;`vol`本身是否只用當根及其以前之資料由呼叫端負責.
- 測試:`unit-causal`(每函數一案;並驗其後有變);`baseReturnFlat`、`baseMaFlat`於`unit-baseFlat`、`touchFirst`於`unit-touchFirst`(各 C2 一案)、`touchReward`於`unit-touchReward`(G6e)、`fitVol`與`estimateVol`於`unit-vol`(E4c、E5b)、`fitExcursion`於`unit-excursion`(E6d).

### C3 數值計算(`src/core/num.mjs`、`src/core/axes.mjs`;dspec〈函數歸屬與數值計算來源〉二)

- 視窗之平均(`touchBalance`之 σ、`baseMaRatio`之均線、`twoSegmentRate`之段平均、`fitVol`與`estimateVol`之平均變異)以 2 之冪縮放後以 simple-statistics `sum`(Kahan–Babuska;經 w-statistic 公開之`simpleStatistics`)補償加總,逐窗直接計算(不以全段之前綴和相減;審計 F21②).自寫之理由:w-statistic `arrMovingAverage` 略過無效元素、邊界截斷以實際點數平均,與「視窗含缺值即 NaN、不足 W 即 NaN」之定義不同.
- 距離以最大絕對值縮放後補償加總(`src/core/num.mjs`之`hypotOf`;不因平方溢位或下溢).不用`Math.hypot(...ds)`:展開參數有上限(15 萬軸即`RangeError`;外審 2026-12-03 指出).
- 正規化之全距溢位時以半值計算;逐根差前,該根之視窗所需之輸入範圍(第 i − W + 1 − order ~ i 根)之量級 > 2^1020 者以 2^−3 縮放(比值不變;**縮放只依該範圍決定,不依全序列**,否則其後之極大值改變其前之輸出——外審 2026-12-03 指出);中點之和溢位時以半值相加.
- 不輸出 −0(`touchBalance`之 net、`twoSegmentRate`之 sign、`baseReturnFlat`與`baseMaFlat`〔比恰為 1 時 −\|ln 1\| 為 −0,記為 0〕).
- 測試:`unit-axes` X2e、X3c、X1a/X1b(中點);`unit-target` G3h;`unit-baseline` B2b;`unit-twoSegmentRate` F3c、F3b;`unit-baseFlat` B3d、B3f;`unit-vol` E5c.

### T1 `trendSegments`、T1b `trendOf`

- 切法:w-statistic `segmentKnotsAvg(y, avgLen, minLen)`(未給`opt.lambda`)或`segmentKnots(y, minLen, { lambda })`;轉折點之值:`regLinearSpline`.y 先以 2 之冪縮放(精確),方向於縮放後之單位判定(與尺度無關),數值換回原單位.
- 方向:chg = yb − ya;sres = sqrt(sse ÷ (有效點數 − 2))(有效點數 ≤ 2 者 0);thr = q × sres;chg ≥ thr 且 > 0 為 1、≤ −thr 且 < 0 為 −1、其餘 0;|slope| < minSlope 或 r2 < minR2 者 0.
- **F15**:|chg| ≤ 1e-12 × 序列之有效值之最大絕對值者,chg 與 slope 皆記為 0(line 亦為常數).現行 w-statistic 對常數序列(含缺值)之斜率恰為 0(實測 418 段 0 個非零),本容差為第二道防線,並使相對於量級 < 1e-12 之變動不判方向.
- 缺值:不計入回歸、位置保留(狀態屬其所在之段);有效點不足 2 之段為無趨勢.
- minLen 之預設 = min(max(3, round(avgLen ÷ 3)), max(1, avgLen − 1)).
- 非退化輸入之切法與方向與移入前之參考實作(`test/tools/trendSegOrig.mjs`,凍結,不得改以將就)相同.
- `trendOf` 為`trendSegments`之別名(同一計算、檢測、訊息).
- **耗時隨點數之平方成長**(w-statistic `segmentKnots`之動態規劃;未給`opt.lambda`時為求懲罰至多重算約 49 次;實測點數加倍約 4 倍),JSDoc 與 README 載明;本套件其餘函數隨根數(乘以視窗或期限)線性成長,新增函數有平方成長者須於 JSDoc 與 README 寫明.
- 測試:`unit-trendSegments` T1a ~ T1m.

### T2 `trendStates`、T3 `turningPoints`、`TURN_TYPES`;G1 `eventFlags`

- T2:各點之狀態 = 所屬段之方向;轉折點歸其後之一段;對映(`opt.firstIndex`、`opt.n`)時第一根之前為`NaN`.
- T2(`lastIndex`):對映到粗點之最後一根(`opt.lastIndex`、`opt.n`):第 q 段涵蓋細週期之第`lastIndex[segs[q].a]`根至下一段之`lastIndex`之前一根(最後一段至第 n − 1 根);第一個粗點之最後一根之前之根為`NaN`.語意:各根之狀態 = 其時已收盤之最後一個粗點所屬段之方向,轉折日之較早之根(其收盤尚未定案)屬前一段.與`firstIndex`之對映僅在「第一個粗點之日之最後一根之前」與「方向異於前一粗點之各粗點之日之最後一根之前」之根不同.
- T3:相鄰兩段方向不同者以後一段之起點為轉折點,歸入六種;對映時取轉折日之第一根.
- T3(`lastIndex`):對映到`lastIndex`時取轉折日之最後一根(六種轉折之歸類不隨對映而變).
- `firstIndex`與`lastIndex`擇一:同時給了拋`invalid opt.lastIndex: must be omitted when opt.firstIndex is given`(先於`n`之檢測);兩鍵之檢測相同(陣列之索引 0 ~ 4294967294〔`iseint`之`use: 'index'`,同`seg.segs`之`a`、`b`〕、嚴格遞增、長度 = 粗點數 = 最後一段之 b + 1;讀取共用`src/core/segs.mjs`之`readIndexMap`、擇一在`readAlign`);兩鍵皆未給而給`n`(不論其值,含無效值與讀取拋錯;以`rd.status('n')`判給否,不檢其值)拋`invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex`.未給`lastIndex`時之輸出與前一版逐位相同,錯誤訊息只有上一句之一則改變(前一版依`n`之值分兩則,見〈五〉).`groupRuns`之`last`可直接給`lastIndex`;演算法與`firstIndex`相同(以`last`給前一版之`firstIndex`得逐位相同之輸出),差在陣列之語意.
- 只讀 segs 之 a、b、dir(不要求 sse;原型以 sse 擋未檢之分段,現已無此需要).
- G1:位置轉為 0 / 1 旗標;位置可重複;超出範圍拒收(帶索引).
- 測試:`unit-trendStates`(T2e ~ T2h、T3f ~ T3i 為`lastIndex`:手算、30 組隨機對獨立參考解、檢測與不洩值、與`firstIndex`之擇一).

### S1 `groupRuns`

- 只合併相鄰之相同鍵(以`===`比較;鍵不做數字字串之轉換);鍵為字串或有限數,否則拋錯(帶索引);−0 記為 0.輸出之`first`供`opt.firstIndex`、`last`供`opt.lastIndex`(T2、T3;僅說明,行為不變).測試:`unit-groupRuns`.

### X1 ~ X4 建軸

- X1:`spread3`(含缺值者三者 NaN;空陣列拒)、`spreadOhlc`(四者為有效數字;**高 < 低即拒**,審計 F21③;開、收落在 [低, 高] 外不檢)、`spreadRecent`(時刻 <= 該根之最近 count 個值;`maxAge`:t − 最舊 < maxAge).
- X2:視窗 = 第 i − N + 1 ~ i 根(預設 90);無號全同為 0;有號全為 0 為 0、全同非 0 為 ±1;截於 [−1, 1].
- X3:速度 = 逐根差之正規化;加速度 = 逐根差之差之正規化;轉向率 = 反向次數 ÷ (n − 2).
- X4:起訖有號、幅度無號、中點依`signedMid`;軸依型態之次序、型態內依欄之次序.
- 測試:`unit-axes`.

### F3 `twoSegmentRate`

- 後段 = 最近 m 根(預設 1)、前段 = 其前 n 根(預設 7)之各軸平均;rate = 歐氏距離;sign = 方向軸之正負號(未給者 null);兩段不足或含缺值者 NaN.測試:`unit-twoSegmentRate`.

### G2 `eventWithin`、G3 `touchBalance`

- G2:其後 1 ~ H 根內有事件(不含當根);其後不足 H 根者`NaN`;旗標元素須為 0 / 1.
- G3:σ = 各根之(高 − 低)÷ 收 之近 W 根(預設 42)平均(逐窗,F21②);觸及含等號,以「(高 − 收)÷ 收 ≥ σ」「(收 − 低)÷ 收 ≥ σ」判定(與「高 ≥ 收 ×(1 + σ)」數學上相同,與 σ 同為比值;1 + σ 捨去 σ 之低位;近界之隨機案以精確有理數比對誤判 13113 → 48 / 20 萬,單根之整數界 2 萬判定漏判 1574 → 0;外審 2026-12-03 指出,寫法依其建議);高 − 低溢位而比值有限者以半值計算(外審 F3);net = (上 − 下)÷ H 或 方向 ×(上 − 下)÷ H;高 < 低、收 ≤ 0 之根拒收(帶索引);σ 為 0 或不可算、方向 0 或缺值、其後不足 H 根、用到缺值者`NaN`.
- 測試:`unit-target`.

### G4 `touchFirst`(先觸及之短期目標)

- 高 ≥ 低之檢測為`src/core/bars.mjs`之`checkHighLow`,`readBars`(G3、G4、G6)與 E6 共用;盤點:`rg -n "H\[i\] < L\[i\]" src`應只 1 處.
- σ 與 G3 同源 —— 兩函數共用核心`src/core/bars.mjs`之`readBars`(bars 之檢測與訊息)與`sigmaOf`(σ;不各寫一份,口徑一致之修正只改一處).其後第 1 ~ H 根依序掃描,先有「(高 − 收_i)÷ 收_i ≥ σ_i」者 1、先有「(收_i − 低)÷ 收_i ≥ σ_i」者 0,找到即止(含等號;不以「高 ≥ 收 ×(1 + σ)」判定,理由同 G3).
- `NaN`:同一根之高與低兩者皆觸及(根內先後不可知)、其後 H 根皆未觸及、σ 不可算或為 0、其後不足 H 根(即使較早已觸及;使可算之根不隨資料之終點而變)、掃描至觸及前遇高或低為缺值(先後不可知;同一根一側已觸及而另一側缺值亦同);已觸及之後之缺值不影響結果(輸入仍於入口整段檢測);其後之根之收缺值亦不影響(只讀其高與低).
- 觸及之判定與 G3 逐字同式,故 G3 之浮點界線亦同(σ 之平均之捨入使數學上恰等之界偶判為未及;高、低為與收同量級之極端負值時減法溢位而判為觸及).
- 與 G3 之差異:G3 計其後 H 根中觸及之根數(不計先後),G4 看先後;先上後下與先下後上於 G3 之 net 同為 0,於 G4 為 1 與 0 —— **兩者目標不同,不得互代**.
- `opt.volWindow`(預設 42)為調校值(同 G3);無嚴格鍵,opt 非一般物件視為未給.
- **同類函數之現有落點查核**(dspec〈函數歸屬與數值計算來源〉一):同類為 G3`touchBalance`,已共用核心`src/core/bars.mjs`,不另寫一份 σ;w-statistic 無價格碰觸類函數(其`shiftMeanDiff`為比較用之統計,非目標之計算).**外部套件提供與否之查核**(同規格二):計算僅比較與除法,σ 之平均沿用本套件之補償加總(C3),無須外部函數.
- 測試:`unit-touchFirst` G4a ~ G4j(含 G4e2)、C2;`touchBalance`改用共用核心後之行為不變:`unit-target`全數照舊通過,抽取前後之`touchBalance`另以隨機與對抗輸入逐值(含錯誤訊息)對拍為 0 差異(見經驗).

### G5 `turnTarget(seg, turn, horizon, opt)`(轉折目標限定前一狀態)

- `turn`為`TURN_TYPES`之鍵(A1 ~ B3;`===`比對,其餘拋`invalid turn: must be one of A1, A2, A3, B1, B2, B3`);**組合`trendStates`、`turningPoints`、`eventFlags`、`eventWithin`與`TURN_TYPES`(以`from`取前一狀態),不重寫其中任何一個**;opt 原樣交給`trendStates`、`turningPoints`(嚴格鍵`firstIndex`、`lastIndex`、`n`由其檢測;給`lastIndex`時狀態與轉折皆對映到粗點之最後一根,`firstIndex`與`lastIndex`同時給了即拒).
- `label[i]` = 當根之狀態 = `from` 且`eventWithin`有值者為 0 / 1(其後 1 ~ H 根內有該轉折為 1),其餘`NaN`;`domain[i]` = 狀態可判(非`NaN`)且`eventWithin`有值者 1,其餘`NaN`(**不隨前一狀態之限定而縮小**,為該序列自身可計之範圍〔起點依其對映〕;`domain`為取範圍 [lo, hi) 之依據,不是 w-statistic 之`mask`——`mask`之元素須為 0 / 1).
- 為何限定前一狀態:樣本之選擇(M5 之 7)——不限定時,區隔力多來自辨認「當下屬何種趨勢」而非轉折之預兆.其後 H 根內狀態可能先轉為`from`再發生該轉折,當根狀態不是`from`者仍不計入.
- **同類函數之現有落點查核**:本函數為既有函數之組合,同類之目標函數 G2、G3 皆在本套件;w-statistic 無真值趨勢或轉折類函數.**外部套件**:無數值計算.
- 測試:`unit-turnTarget` G5a ~ G5h(手算之例〔含對映〕、六種轉折 × H × 對映與否對組合與獨立參考解逐位相同、label 之限定與 domain 之範圍、輸入之檢測、輸出形狀與輸入不被改動;G5f ~ G5h 為`lastIndex`:手算、對組合與獨立參考解、檢測).

### G6 `touchReward(bars, side, stop, horizon, opt)`(方向加幅度之目標;Gitea #436)

- 於第 i 根之收,方向 side_i(1、−1)、止損距離 stop_i(對收之比例)由呼叫端給.其後第 1 ~ H 根依序掃描,每根**先判不利之一側**:不利距離 ÷ 收_i ≥ stop_i 為碰止損,其時尚未達到之各倍數記 −1;否則有利距離 ÷ 收_i ≥ m × stop_i 之各倍數記 1;含等號(寫法之理由同 G3).掃描完 H 根皆無者為期滿 0.
- **同一根兩側皆觸及以碰止損計**(保守;與 G4 之`NaN`刻意不同:G4 問方向有無區隔,丟掉不可知者;本函數問照此方向之平均結果,丟掉即高估).
- `reward`以止損距離為單位:達到 m、碰止損 −1、期滿為 side × (第 H 根之收 − 收_i) ÷ 收_i ÷ stop_i;`bars`為結果出現於其後第幾根,期滿為 H.未計成本,**不計跳空越過止損價之額外損失**(JSDoc、README 載明).
- `NaN`(三個量皆然):side 為 0 或缺值、stop 或收為缺值、**其後不足 H 根(即使較早已觸及;同 G4)**、判定前遇高或低為缺值(只有其時尚未判定之倍數)、期滿而第 H 根之收為缺值(或比值超出浮點範圍).
- **m × stop_i 不是有限正數(溢位或下溢為 0)者,該倍數之三個量為`NaN`,其餘倍數照給**(處置同 E3;否則下溢為 0 時價格未動即記為達到).倍數遞增,故下溢者在最前、溢位者在最後.
- 對稱:距離為對收之比例,故以收為中心之算術鏡射(p ⇒ 2 × 收 − p)並反號者結果逐值相同;比值之鏡射(p ⇒ 收² ÷ p)不對稱(漲 x 對應跌 x ÷ (1 + x)).倍數 ≥ 1 者同一根之兩方向不同時為 1;倍數 < 1 者可以.
- `opt.multiples`(預設 [1, 2, 3])為嚴格鍵:嚴格遞增之有限正數、至少 1 個(`src/core/move.mjs`之`readMultiples`,與 E1、E2、E3 共用).回傳含所用之`side`,供 E1 核對.
- **同類函數之現有落點查核**(dspec〈函數歸屬與數值計算來源〉一):同類為 G3、G4,`bars`之檢測共用`src/core/bars.mjs`之`readBars`;止損距離由呼叫端給,故不用`sigmaOf`.成交之模擬(撮合、成本、持倉)屬回測套件,不在此;w-statistic 無價格先觸及類函數.**外部套件提供與否之查核**:計算僅比較與乘除,無須外部函數.
- 測試:`unit-touchReward` G6a ~ G6k(獨立參考解`test/tools/refReward.mjs`為每個倍數各自由頭掃描,並以 5 種植入之差異自驗;手算;不可算;與 G4 對接;因果;對稱;兩方向;形狀;檢測;與價格之單位無關;目標距離溢位或下溢).

### E1 `fitMove(data, opt)`(各級之方向與幅度之表;Gitea #436)

- 分數之號為方向,|分數| 依`opt.edges`(預設 [1/3, 2/3])分級:**級 = 嚴格小於 |分數| 之分界之個數**,恰在分界者屬較低之級(E1、E2 共用`src/core/move.mjs`之`gradeOf`,不各寫一份).以浮點直接比較,不設容差:由有理數之位階換算之分數(如 1 − 2 × 位階)恰在 1/3、2/3 者,捨入可使其歸於相鄰之級(w-statistic `gradeQuantile`另有容差,兩者之級界不必相同).
- **只計**「分數不為 0、且全部倍數之三個量皆可算」之根(各倍數之樣本相同);可計之根為 0 者拋錯.
- **分數之號須等於`result.side`**:起點至終點內凡分數不為 0 之根逐一核對,**不論其結果是否可算**(錯開一根時,方向為 0 或缺值之處最先露出),不同即拋`invalid data[j].score[i]: must be a number with the same sign as data[j].result.side[i]`;分數為 0 或缺值者不核.
- **比例用 w-statistic `fitGradeProbs`、平均用`fitGradeMeans`(1.0.126 起),不自寫**(A2);可計之根先合併為一條再交給兩者,四個量之根數與退回判準因此一致.結果與序列及各根之先後無關.
- **起訖點**之判準與訊息同 w-statistic(`lo < hi <=` 長度;`lo`等於`hi`於讀取時即拒),於讀取時一次判定,不留給下游以另一則訊息拒絕.
- 全體與各級(T 為可計之根數):

| 情形 | 該級之四個量 | 該級之`count` | 該級之`fallback` | `base` |
|---|---|---|---|---|
| 根數 ≥ `minCount`且至少 1 根 | 該級自己之值 | 自己之根數 | `false` | 全部可計之根之值、`count`為 T、`fallback`為`false` |
| 根數 < `minCount` | 全體之值 | 自己之根數 | `true` | 同上 |
| 該級沒有根(`minCount`為 0 亦然) | 全體之值 | 0 | `true` | 同上 |
| 全部級皆不足 | 各級皆為全體之值 | 各自之根數(合計為 T) | 皆`true` | 同上 |
| 只有一個倍數 | 四個量各為 1 個元素 | 不變 | 不變 | 四個量各為 1 個元素 |
| `edges`為空陣列(不分級) | 唯一之級,值恆等於全體 | T | T < `minCount`者`true` | 同上 |

- **模型只含有限數**(可存 JSON):根數與各級之欄皆有值——無根之級取全體之值,可計之根至少 1 個故全體恆有值;平均經縮放加總,不溢位;不輸出 −0.`NaN`只可能出現於`touchReward`之結果(經 JSON 為`null`,讀回仍為缺值)與`estimateMove`不出手之回傳.
- **判讀之限制**(JSDoc、README 載明):`count`含重疊之結果視窗,不是獨立樣本數;有無優勢以對照(分數循環位移後整條重算)判斷,不以`reach`與 1 ÷ (1 + m) 之大小判斷;未計成本與跳空.本套件不附任何分數、分界以外之門檻或機率(D1).
- **同類函數之現有落點查核**:各級之比例、平均在 w-statistic,本函數為其組合加上對位之核對;無同類函數.**外部套件**:無自寫之統計計算.
- 測試:`unit-move` E1a ~ E1i、整條流程一案(案名 E3,非本帳本之條號 E3:植入者高於 40 個循環位移對照之最大者,未植入者落在範圍內;`test/tools/moveFlow.mjs`).

### E2 `estimateMove(model, score)`(查表;Gitea #436)

- **只查表,不另計算**:方向 = 分數之號,級同 E1,其餘取該級之值.分數為 0 或缺值者不出手:`side` 0、`grade` `NaN`、`count` 0、`fallback` `false`、四個量`NaN`.
- `model`可為經 JSON 往返者(結果逐值相同);不論出手與否皆先檢測.四個量有缺值者拋`must be a valid number`:E1 之模型不含缺值,有缺值即表示損毀.`base`不讀.
- 測試:`unit-move` E2a ~ E2d.

### E3 `driftMove(drift, vol, stop, opt)`(由漂移與波動換算;Gitea #437)

- 方向 = 漂移之號;每個倍數 m 以 w-statistic `firstPassage(|drift|, vol, m × stop, stop, { decay })`(1.0.127 起)得先達目標之機率、先碰止損之機率、平均步數,`reach`、`stop`、`bars`即此三值(照傳、不夾取),`reward` = m × `reach` − `stop`.**首次到達之公式不得在本套件另寫一份**(盤點:`rg -n "expm1|Math\.exp" src/driftMove.mjs` 應 0 筆).
- **`reward`之取法**:不消退者取 (|drift| ÷ stop) × `bars`(`firstPassage`所載之性質「機率加權之距離 = 平均 × 步數」,數學上即 m × `reach` − `stop`);給`opt.decay`者該性質不成立,該積非有限數者無從計算,兩者直接相減.理由:漂移趨近 0 時 m × `reach`與`stop`相近,直接相減於漂移為波動之 1e-12、1e-8、1e-6 倍時之相對差為 1.6e-4、4e-8、2e-10(2026-12-29 實測,止損距離為波動之 0.5 ~ 8 倍、倍數 0.01 ~ 40),而絕對差恆在 1e-15 × (1 + m) 內.
- **前提**(JSDoc、README 載明):連續時間、每根之波動固定、不限期限、不計成本、不計跳空越過界線之超出;波動相對於止損距離不小時與逐根之實際結果有差.有期限、或關係寫不成漂移者用 G6、E1、E2;能用者亦須以`touchReward`之實際比例核對.
- **不消退時每根之平均結果恆為漂移**:`reward` × stop ÷ `bars` = |drift|,與止損距離、倍數無關;給`opt.decay`即不成立(恆較小).
- `opt.multiples`之預設、判準與訊息同 G6(共用`readMultiples`);`opt.decay`為正數,`undefined`、`null`為不消退;皆為嚴格鍵.
- 缺值與超出範圍:

| 情形 | `side` | 該倍數之四個量 | 其餘倍數 |
|---|---|---|---|
| 漂移為 0 或缺值(同 E2;其餘輸入仍先檢測) | 0 | `NaN` | `NaN` |
| 給`opt.decay`而 \|drift\| × (1 + m) × stop ÷ vol² 大於 500(消退極慢、極快者除外;`firstPassage`回`NaN`) | 漂移之號 | `NaN` | 照給 |
| m × stop 溢位或下溢為 0(不交給`firstPassage`,其訊息為該函數自己之參數名) | 漂移之號 | `NaN` | 照給 |
| 平均根數大於 1.8e308、小於 5e-324 | 漂移之號 | `bars`為`Infinity`、0,其餘三者照給 | 照給 |

- 不拋錯而回`NaN`之理由:三個輸入與各倍數各自有效,只是其積超出浮點範圍,屬算不出而非誤用;其餘倍數仍可用.
- 本套件不附任何漂移之係數(D1).
- **同類函數之現有落點查核**(dspec〈函數歸屬與數值計算來源〉一):首次到達之機率與步數為一般統計,在 w-statistic;本函數為其組合,輸入輸出以止損距離與倍數表達,與 G6、E2 為同一組量.**外部套件**:無自寫之數值計算.
- 測試:`unit-driftMove` E3a ~ E3k(獨立參考解`test/tools/refDrift.mjs`之`walkOnGrid`為整數格點上之機率分佈逐步推進,不用任何首達公式,格數 8、16、32 之誤差依 h² 縮小,容差由相鄰兩格數之差推得;另與`touchReward`之實際比例對接);`unit-api` A1、C1a、C1b.

### E4 `fitVol(data, windows, horizon, opt)`(波動之推估式;Gitea #438)

- **方法為多視窗之對數變異迴歸(HAR 類;Corsi 2009),由對數還原時以殘差指數之平均校正(smearing;Duan 1983)**:v(n) 為近 n 根(含當根)對數漲跌平方之平均(不減平均),V 為其後`horizon`根者;以最小平方定 ln V = base + Σ coefs[k] × ln v(windows[k]).與 Corsi 原式之差異:原式以已實現波動之日、週、月平均作線性迴歸,此處為逐根收盤、任意視窗、對數.
- **常數已校正**:`smear` = 計入之根之 e^殘差 之平均,`base`已加 ln(`smear`),故定式之資料上「實際變異 ÷ 推估變異」之平均為 1;`smear`隨模型回傳,推估之波動除以 √`smear`即未校正者.
- **計入之根 i**:`lo` ≤ i 且 i + `horizon` < `hi`,各視窗與其後`horizon`根皆可算(無缺值、漲跌不全為 0).`hi`及其以後之收盤不影響結果,`lo`以前者供自變數使用.最長之視窗歷史不足而達`opt.minLongest`(預設最長之視窗;須大於次長者)者,取現有之根數.
- **多條序列**合併為一式,每根之權重相同,即以計入之根數為各序列之權重.不另給等權之選項:要等權者自行取等長之範圍,或各自定式.
- **無從定出者拋錯**,不回傳任意之係數:①計入之根數 ≤ 視窗之個數 + 1;②某視窗之對數變異無變動:標準差 ≤ max(1e-9, 2^-46 × e^(−平均 ÷ 2))(收盤之捨入使漲跌大小為 r 者之對數變異有約 2^-52 ÷ r 之誤差,固定門檻於漲跌極小時認不出「只差捨入」;2026-12-29 以收盤 1e-6、100、1e9 × 漲跌 0.5 ~ 1e-12 之固定大小序列實測全部拋錯);③某視窗可由其前各視窗算得:標準化後以`regMpLine`對其前各欄迴歸,1 − R² ≤ 1e-9.另`smear`溢位者拋錯(模型只含有限數).
- **精度**:各欄先減平均、除以標準差再配適,係數再換回;對精確有理數解之差,一般視窗為 1e-14 級,相鄰之視窗(300、301、302)為 1e-10 級(正規方程式之捨入隨 1 ÷ (1 − R²) 放大).
- **最短之視窗不設限**,只於 JSDoc、README 寫明宜取 5 根以上:短視窗不可算之比例約為 p^n(p 為漲跌為 0 之佔比)、當根漲跌極小時推估偏低,皆於 5 根以上可忽略.不加「漲跌下限」類之選項:該值依標的與單位而定,給了即改變各根之值,而改用較長之視窗已足.
- **判讀之限制**(JSDoc、README 載明):相鄰各根之視窗與其後之根重疊,`count`不是獨立樣本數;`smear`受殘差之厚尾影響;波動之水準改變(全部漲跌放大 c 倍)時,推估只放大 c^(Σ coefs) 倍;只描述大小,不含方向;本套件不附任何係數(D1),是否優於單一視窗由使用方於時間上不重疊之資料比較.
- **同類函數之現有落點查核**(dspec〈函數歸屬與數值計算來源〉一):最小平方在 w-statistic(`regMpLine`),視窗之平均用本套件`winMean`(C3);由收盤組成自變數、缺值與終點之處置為價格序列特有,故函數在本套件.w-statistic、w-data-trade 無推估其後波動者(後者之`calcAtr`為當下之指標).**外部套件**:無自寫之矩陣計算;共線之判定亦經`regMpLine`.
- 測試:`unit-vol` E4a ~ E4l(獨立參考解`test/tools/refVol.mjs`:逐窗直算、Householder 分解,另以整數運算之精確解互證);`unit-api` A1、C1a、C1b.

### E5 `estimateVol(model, close)`(代入;Gitea #438)

- 第 i 根之值 = √(e^(base + Σ coefs[k] × ln v(windows[k]))),為其後`model.horizon`根平均每一根之對數漲跌之標準差;自變數與 E4 共用`src/core/vol.mjs`之`lnVarsOf`,不各寫一份.
- 只用當根及其以前之收盤(C2).不可算者`NaN`:視窗內有缺值、某視窗之漲跌全為 0、歷史不足(遇缺值自其後重新累計)、結果超出浮點範圍(含下溢為 0).故回傳之元素恆為有限正數或`NaN`.
- **與 E3 之口徑**:本函數為對數漲跌之標準差,`driftMove`之`vol`為對收盤之比例之標準差;每根波動 0.5%、2%、5%、10% 時差 0.002%、0.03%、0.2%、0.8%,直接使用;更大者以 √(e^(2s²) − e^(s²)) 換算(常態時).不另給換算之函數或選項.
- `model`可為經 JSON 往返者(結果逐位相同);只讀`windows`、`minLongest`、`base`、`coefs`,判準同 E4,有缺值即拋`must be a valid number`(同 E2).
- 測試:`unit-vol` E5a ~ E5g.

### E6 `fitExcursion(data, probs)`(其後最高、最低之距離之倍數;Gitea #440)

- **倍數 = 以波動為單位之距離之分位**:令 s = `vol[i]` × √`horizon`,上 = ln(其後`horizon`根之最高 ÷ 收_i) ÷ s、下 = ln(收_i ÷ 其後`horizon`根之最低) ÷ s,未越過收_i 者為 0(不為負).機會 p 之倍數 = 全部計入之根之第 (1 − p) 分位(第 7 型;w-statistic `arrQuantile7`).對數比用`src/core/vol.mjs`之`lnRatio`(E4 同源).
- **計入之根 i**:`lo` ≤ i 且 i + `horizon` < `hi`(同 E4),收_i 可用、`vol[i]` > 0,其後`horizon`根之高、低皆無缺值.`vol[i]`為 0(平盤,無波動可言)或缺值者不計,負值拒收.其後各根之收不看(同 G4).
- **`horizon`屬各元素**,不為共用之參數:各 horizon 可用各自推估之`vol`,並可合併為一組倍數;每根之權重相同.合併前須先各自定式比較(JSDoc、README 載明).不宜合併者:只有數根之 horizon(極值由有限之點而來,偏低)、`vol`未就各 horizon 分別推估、方向明顯之期間.依據(合成資料之量測):波動固定者,只有數根之 horizon 倍數偏低,其餘相近;波動會回到平時之水準而一律沿用當下之波動者,horizon 愈長則低機會之倍數愈高;改用各 horizon 各自定式之`estimateVol`後差距大減.
- **無從定出者拋錯**,不回傳任意之值:①計入之根數 × 最小之機會 < 1(該分位只由最大之一兩個值內插);比較時容許 4 × 2^-52 之捨入(如 49 × (1 ÷ 49) 之浮點值小於 1,不容許即誤拒恰足者;2 ~ 2,000 之整數有 216 個如此);②某根之波動極小而倍數溢位:`arrQuantile7`只取有限數,放行即成「去除最遠者之分位」而無訊息,故於計入時即拋,訊息帶`data[j].vol[i]`,只有一側溢位者亦然.波動 × √`horizon`溢位者倍數為 0,照計.
- 機會嚴格遞減、各在 (0, 1) 內.**輸出之倍數依機會之次序必不變小**(`arrQuantile7`對分位之位置不遞減:同一區間內 a + f × (b − a) 之各步捨入皆單調,而位置距整數在 4 × 2^-52 內者取整,使其不超過 b),故恆通過 E7 之檢查.
- **理論值**(核對用,不作預設):對數價格為無漂移之布朗運動、每根波動固定且為已知、連續觀察者,一段期間之最高到達某距離之機會為期末超過該距離之 2 倍(反射原理),故機會 p 之倍數為標準常態之第 (1 − p ÷ 2) 分位,與 horizon 無關.每段只觀察 K 點者約低 0.5826 ÷ √K(Broadie、Glasserman、Kou 之離散觀察修正;以每根 1、5、50 步實測,K ≥ 50 時相符至抽樣誤差內).
- **高、低須為該根真正之極值**:以收盤代入者(每根 1 點),horizon 1 時約半數之根為 0,0.5 之倍數近於 0,數十根時仍低約一成.
- **耗時**:根數 × `horizon`逐根掃描;20 萬根、`horizon` 2,000 約 0.9 秒,未逾 5 秒,故不用滑動視窗之極值.
- 限制(JSDoc、README 載明):不含方向,兩側不可相減;`count`不是獨立樣本數;不附任何倍數(D1),由使用方於時間上不重疊之資料、並依波動高低分組核對到達之比例(只看合計會放過「距離不隨波動調整」之缺點).
- **同類函數之現有落點查核**(dspec〈函數歸屬與數值計算來源〉一):分位在 w-statistic;由高低收與波動組成倍數、缺值與終點之處置為價格序列特有,故在本套件.G6 為照所給之距離記錄各根之結果,E3 為由漂移換算先到哪一側之機率,本函數定「距離應為多少」,三者不重複.**外部套件**:無自寫之統計計算.
- 測試:`unit-excursion` E6a ~ E6k(獨立參考解`test/tools/refExcursion.mjs`,容差由對數相減之捨入推得;理論值與到達比例之容差由段數推得).

### E7 `estimateExcursion(model, vol, horizon)`(代入;Gitea #440)

- 上 = e^(倍數 × `vol` × √`horizon`) − 1、下 = 1 − e^(−倍數 × `vol` × √`horizon`)(以 expm1 計,距離極小者不失精度),皆為對現價之比例,與 E3、G6 之止損距離同一口徑.
- **模型之檢查**(`src/core/excursion.mjs`之`readExcursionModel`):只讀`probs`、`up`、`down`;`up`、`down`個數同`probs`、各為非負之數、依次序不得變小(違者拋`invalid model.up[k]: must be not less than the previous element`;防次序放反而照算).經 JSON 往返者結果逐位相同.
- **極端之距離照數學之值給,不改為`NaN`**(2026-12-29 逐一以 G6、E3 實測):

| 距離 | 何時 | G6 `touchReward` | E3 `driftMove` | 處置與理由 |
|---|---|---|---|---|
| 0 | 倍數為 0 | 拋錯 | 拋錯 | 照給:為正確之值(沒有正的距離有這麼高之機會),且下游皆明確拒絕;同`touchBalance`之`sigma`為 0 者由呼叫端轉換(D2) |
| 1 | 向下之對數距離 > 約 37.43 | 不拋錯,看漲者碰不到止損、看跌者碰不到目標 | 不拋錯 | 照給:為最接近之浮點數,且與 1 − 2^-53 所得之結果相同,只把恰為 1 者改為`NaN`擋不住同樣無意義之鄰近值;於 JSDoc、README 寫明須小於 1 |
| `NaN` | 向上之對數距離 > 約 709.78 | 視為缺值 | 拋錯 | 超出浮點範圍,同 E5 |

- 倍數先乘波動再乘 √`horizon`:波動 × √`horizon`溢位而倍數為 0 者仍為 0,不成`NaN`.
- 測試:`unit-excursion` E7a ~ E7d.

### B1 `baseReturn`、B2 `baseMaRatio`

- B1:close[i] ÷ close[i − S] − 1;B2:close[i] ÷ 近 S 根(含當根)之平均 − 1(逐窗補償加總;含缺值之視窗為`NaN`).測試:`unit-baseline`.
- **B3 `baseReturnFlat`、`baseMaFlat`**(無趨勢之目標之基準;以零為中心):`baseReturnFlat` = −\|ln(close[i] ÷ close[i − S])\|、`baseMaFlat` = −\|ln(close[i] ÷ 近 S 根之平均)\|,即 B1、B2 之輸出 v 經 −\|log1p(v)\|(`src/core/num.mjs`之`negAbsLog1p`).
  - **單一來源**:均線、視窗不足與缺值之處置、輸入之檢測與訊息全部取自 B1、B2,不另寫均線;本函數只轉換輸出(測試 B3c 以 B1、B2 之輸出經轉換逐位比對,並以獨立之直接公式於 1e-13 內比對).
  - **為何以零為中心**(一般化之說法):無趨勢之目標之基準,其「愈接近愈可能無趨勢」之基準點須為目標定義上之零點(收盤 = 均線、或 = S 期前之收盤);折疊之中心不可取樣本自身之中位或平均 —— 以中位折疊(如位階取 1 − 2\|位階 − 0.5\|)於持續之漲勢中,比值之中位本身偏離零,靠近中位不等於靠近無趨勢.漲與跌於對數上對稱.
  - 非有限者(缺值、視窗不足、比上溢為 ∞、「比 − 1」捨入為 −1〔比約 5.6e-17 以下,含下溢為 0〕)為`NaN`;比恰為 1 時為 0(不為 −0).
  - **精度**:以 B1 / B2 之輸出(比 − 1)轉換,ln 之絕對誤差約 1.1e-16 ÷ 比(比 − 1 之捨入):比於 [0.5, 2] 者可忽略,比極小時放大(比 1e-8 約 5e-9、1e-14 約 8e-4).此為「單一來源以既有輸出轉換」之代價,價格序列之比值遠離此範圍;需求若改為極端比值亦須精確,改由收盤直接計算(屆時不再與 B1 / B2 同一來源).
  - **同類函數之現有落點查核**(dspec〈函數歸屬與數值計算來源〉一):本套件之 B1、B2 即單一來源,不另寫;w-statistic 無「−\|ln 比\|」或對零折疊之函數(`arrMovingAverage`略過無效元素且邊界截斷,與 B2 之定義不同,見 C3);wsemi 無同類.**外部套件提供與否之查核**(同規格二):計算僅 `Math.log1p` 與取絕對值(語言內建),simple-statistics、jstat 無對應函數,無須引入.
  - 測試:`unit-baseFlat` B3a ~ B3g、C2.

### K1 `stabilityLevel`、K2 `makeEntry`(審計 F5)

- K1:主方向 = 發現段之正負號(0 ⇒ none);**任一段與主方向相反且通過 ⇒ none、conflict: true**;corr = 發現段通過且 corrected(0 / 1;他段之 corrected 不計);same、pass = 同號之段數、同號且通過之段數;three = corr 且 pass ≥ 3、two = corr 且 pass ≥ 2、clue = 未達上列而 same ≥ 2 且 pass ≥ 1、其餘 none;回`{ level, included, listed, same, pass, corr, conflict }`.
- K2:欄位之檢測與正規化(機率之缺值為 NaN、數字字串可)、凍結之物件、附 level、included、listed、conflict;欄位讀取拋錯以固定訊息(F17②).
- 測試:`unit-catalog`.

### R1 `flipFlags`(可播種之反號旗標;`src/flipFlags.mjs`)

- `flipFlags(n, opt)`(使用端,Gitea #287):回長度 n 之 0 / 1,依序逐根取一個 [0, 1) 之亂數 u,u < 0.5 為 1(第 0 根亦取,使 n 不同之結果之前段相同);`opt.seed`(0 ~ 4294967295 之整數,數字字串可,預設 1)與`opt.rng`(自給之 [0, 1) 函數)擇一,皆嚴格鍵(形同 w-statistic `makeShifts`);`opt.rng`之回傳值逐一檢查,拋錯或非 [0, 1) 之數拋`invalid opt.rng: must be a function that returns numbers within [0, 1)`(回傳拒絕中之 Promise 者承接,不留下未處理之拒絕);同一份旗標交給多個標的之`flipBars`使同一時刻同時反號.
- **亂數源 = wsemi `pseudoRandom(seed, true)`**(Mersenne Twister MT19937 之逐值產生器;各呼叫各有獨立狀態).**本套件不自寫產生器**:可播種之亂數屬通用處理,歸 wsemi(dspec〈函數歸屬與數值計算來源〉一;主控原則 18;2026-12-04 裁定).提出端原附之自寫亂數(mulberry32)不採;其所指 wsemi 之缺陷(輸出非 MT19937)已於 wsemi 1.9.100 修正,`package.json`之下限因此為`^1.9.100`(舊版會使 R1b、R1e 轉紅).
- **種子之檢測在本函數**:`pseudoRandom`另收字串(取雜湊)與任意有限數字,本函數只收 0 ~ 4294967295 之整數,數字字串轉為數值後交給亂數源(不以字串交給:否則同一種子之兩種寫法得不同序列).
- **同類函數之現有落點查核**:w-statistic `makeShifts`之位移抽樣用同一亂數源,但產生位移而非逐根旗標;無同類函數.非密碼學用途.
- 測試:`unit-flip` R1a ~ R1e(長度、種子、前段相同;對 MT19937 公開已知值〔seed 5489 之前 10 個與第 10000 個輸出〕與獨立之 BigInt 參考解前 20000 個;`opt.rng`與檢測;回傳值之各種無效;固定種子之統計粗查與有偏、交錯之負對照)、R2j(與`flipBars`之組合與保漂移);`unit-api` A1、C1a、C1b.

### R2 `flipBars`(保漂移之正負號重抽;`src/flipBars.mjs`)

- 輸入 bars = `{ open, high, low, close }`(等長之有限正數序列;數字字串可;高 >= 低)與選填之`volume`、`takerBuy`(等長;值域類:非有效數字為缺值`NaN`、有效數字須 >= 0;`takerBuy`不得大於`volume`〔兩者皆有效時〕;給`takerBuy`須給`volume`);flags 為與 bars 等長之 0 / 1(由呼叫端給定,例如 R1 之`flipFlags`;本函數不產生亂數);`opt.mu`(嚴格鍵)為鏡射之中心,預設 (ln 末根之收 − ln 首根之收)÷(根數 − 1)(根數 <= 1 為 0);給了 mu 者 e^(2μ) 須為有限正數(由資料推出之 μ 不另限制).
- 定義:旗標為 1 之根(第 1 根起)之對數報酬 r ⇒ 2μ − r;開、高、低、收一併對前一根之收鏡射(新價 = 前一根之新收 × e^(2μ) ×(前一根之舊收 ÷ 該價);新高 = 鏡射之低、新低 = 鏡射之高,故高 >= 低恆成立);旗標為 0 之根保持原報酬(新價 = 最近一次反號之根之新收 ×(該價 ÷ 該根之舊收));第 0 根不變;反號之根之主動買量 ⇒ 成交量 − 主動買量(任一缺值為`NaN`),成交量一律不變;旗標全 0 ⇒ 恆等(逐位相同);各根以機率 1/2 獨立反號 ⇒ 每根報酬之期望 = μ(μ 取預設時漂移保留);打亂者為各根偏離漂移之方向,幅度、成交量及兩者之關係保留.
- **數值**:反號之根之運算次序 c1 ×(e^(2μ) ×(pc ÷ x))—— 不先乘出兩價格之積(量級 1e300 級不溢位);未反號之根不先算「新收 ÷ 舊收」(新舊收相同者恆等);**任一中間量超出正規數範圍(溢位、下溢、次正規)即改於對數上計算**,只有重建後之價格本身非有限正數才拋`invalid bars: must be a path that stays finite and positive after resampling`;累積之相對誤差約 根數 × 機器精度(改於對數上計算者約 |ln 價| × 機器精度).
- **高 >= 低 以比較確保**:高、低各自計算,兩者極接近而分屬直接相乘與對數兩種算法時,捨入可使高略小於低(外審 2026-12-29 指出;三處切換皆已重現,相對差約 1e-14,一般量級之價格 0 筆);每根算完後若高 < 低即對調(反號與未反號之根共用一處).開、收與高、低之間不另比較(輸入亦不檢開、收是否在其間).測試:R2f5.
- **有界之例外**:價格欄之缺值**拒收**(帶索引),不依 C1「數值序列之非有效數字為缺值」.理由:①收之缺值使其後各根全部無從計算(前一根之收遞推);②開、高、低之缺值雖只影響該根,但反號時高低互換,缺值之位置隨旗標在高與低之間移動,而本函數之產物是供其他量使用之合成 K 線,不輸出半缺之根(收嚴;日後放寬不破壞呼叫端,反之則破壞).界線:只限四個價格欄;`volume`、`takerBuy`依慣例.
- **同類函數之現有落點查核**(dspec〈函數歸屬與數值計算來源〉一):w-statistic 之`makeShifts`、`shiftAuc`為循環位移(保留序列之內部結構、錯開對位),本函數保留漂移與各根內之幅度而重抽各根之方向,兩者為互補之對照;K 線與主動買量之鏡射屬本套件;無同類函數.**外部套件**:僅指數、對數與乘除,無外部函數可用.
- 測試:`unit-flip` R2a ~ R2i(恆等與第 0 根、全反號之定義式、部分反號、成交量與主動買量、`opt.mu`、量級與溢位、不因中間量誤拒、極端資料之恆等、檢測、量之缺值、以窮舉旗標驗保漂移、同步)、R2j(與`flipFlags`之組合);R2a ~ R2i 之旗標一律固定給定,不依賴亂數.

### D1 README〈條件之判定與分級(做法與已檢定之實例)〉(文件,無函數)

- **定位**:該節之條件為**供使用方參考之實例**,不是對任何標的皆成立之結論;開頭須明寫:換了標的(市場、資產類別、流動性)、週期、資料期間,或換了真值趨勢之標註方法與參數,結果可能不同甚至相反,使用方須以自己之資料與真值之定義依流程重驗.
- **目標由事後真值而來之條件(情境甲、乙;條件 1～9)須寫明用途**(Gitea #387):只是真值標記之估計器,不是對其後走勢之推估,在毫無方向結構之價格上同樣有區隔;當初之對照(循環位移、同結構之合成分數)不足以稱有資訊(M5 第 12 點).日後新增此類條件者,證據須含整條重算之對照,未做或未過者照實寫明.
- **每一條件須寫明驗證之情境**:標的(類型與個數之量級,如實寫,兩個標的者不得寫成多個)、週期、期間之性質(發現段、時間上不重疊之確認段、更早之前段;「三段成立」之意)、真值之標註(`trendSegments`之尺度與`q`、`minSlope`、`minR2`;`trendStates`、`turningPoints`之取法;各段真值之終點)、目標之定義、評估之方法(簡單基準之扣除、量尺、對照、確認之判準)、證據等級與已知之限制(文字,不用數字).
- **不載**任何機率、統計量、倍數、年份之數字、個別標的之名稱與研究專案之名稱與案情(條件定義所需之參數照寫);統計之讀數以文字表達亦同(如相關之約略大小、約幾倍),改為等級之文字(如「中等」)或刪除,事先寫定之規則之門檻通過與否可寫;看過結果後才定之讀法(如寫定規則時未指明之口徑)須指名事後者為哪一項並另寫規則本身是否事先寫定,「換他種取法結論不變」之敘述只寫提出端實際核對過之尺度與段;機率由使用方以 w-statistic 之`fitGradeProbs`自其資料擬合.收錄限於已達「三段」且定義完整者;定義不完整者(窗長、取法未載足,或類別之組成為推定者)不收,待釐清後另案補,不以「細節由使用方自訂」代替.**非條目之敘述限兩類**,且須明寫其性質:①同一目標之多個條件之並列比較與估計器之選用(組合只在設計段選定,寫「建議、未確認」,不得寫成已確認;須寫「同一目標之各條共用同一確認段,不是獨立之證據」);②節內所用之 w-data-trade 函數(本套件不依賴它)算不出之變體(如以成交量加權之涵蓋比例)之注意事項(寫明定義、不另立條目之理由與其與已收錄條目之重疊).**目標之對位不同者須於該條明寫**(4 小時線之目標預設以各日第一根對位〔`firstIndex`〕;以收盤對位〔`lastIndex`〕者,其讀數不與前者直接互比;條件 9 屬後者).條件所用之函數(w-data-trade 之 `calcAdx`、`calcDirChangeAdp`、`calcBreakAge`、`calcRangeCover`、`calcLinFit`、`calcMomz`)之選項與輸出欄改名或改定義時,節內之設定寫法須同步.
- **等級之文字須寫明其所在之段**(主控 2026-12-12 裁示,Gitea #330):條目內以文字表達之讀數(如「明顯降低」「近乎無區隔力」「不弱於」「近乎無關」)須於同句寫明是設計段或確認段所得;只於設計段所得者須寫「未經確認段」、不得讀成已確認(其證據欄之「三段成立」不涵蓋之);指涉未經確認之變體(如日線版)者須寫「未確認」,並寫明不因之而改本條之結論;所在之段無從判明者不載(刪,待提出端補明後依本規則處置;已處置之例:#330 所刪之句,#331 補明為設計段後恢復為獨立之一句——屬成分之間之關係而非對參照之增量之來源者不併入拆解之項,項數不改).盤點:`rg -n "明顯|近乎|不弱於|區隔力" README.md`,逐句判所在之段(「單獨使用之區隔力有限,宜作為條件之一」為各條共用之使用提醒,非讀數,不在此限).
- 流程一節引用之統計函數屬 w-statistic(本套件不轉匯出,A2);另含〈換標的或換真值時要重驗之項目〉之檢查清單.節內引用之他套件函數與選項改名或改定義時,本節須同步.
- 測試:無自動測試(純文件);修改本節時以合成資料把範例碼與節內提到之各函數實跑一次(只驗函數名、簽名與資料形狀,不驗統計結論).

### D2 README 之範例須可執行

- 〈用法〉之各`js`範例原樣執行,各次輸出須與所註者(`// =>`)相同;範例之資料一律為合成之數.
- 範例須合於被呼叫函數之輸入判準,含資料有平盤段之情形:`touchBalance`之`sigma`於近 W 根皆高 = 低時為 0,作`touchReward`之`stop`前須轉為`NaN`.盤點:`rg -n "sigma\.map" README.md g.mjs src`,各處皆須排除非正值.
- 測試:`unit-readme` D2a、D2b.

### I 整合(w-statistic 之接縫)

- 本套件之輸出(一般陣列、缺值 NaN、位置對齊)直接交給 w-statistic 之`rollingRank`、`rocAuc`、`makeShifts`、`shiftAuc`、`shiftMeanDiff`、`familyMaxZ`.測試:`unit-integration`.

## 四、已知限制

- 可用之數值範圍:輸入之非 0 有效值之絕對值約 1e-150 ~ 1e150(README〈Parameters〉;2026-12-29 以 10 之冪縮放實測).其外:
  - `trendSegments`之平方量(sse、回傳之 lambda)於 |y| 約 > 1e154 或 < 1e-154 時於原單位溢位為 Infinity 或下溢為 0(方向、切法、r2 與一次量不受影響);其時之 lambda 不可再交回`opt.lambda`.
  - `spread3`、`spreadOhlc`、`spreadRecent`:一正一負且接近 1.8e308 者之差溢位為 ±Infinity.
  - 視窗之平均(`winMean`):同一視窗內之極大值相消而只剩極小值、量級差逾約 1e310 者,極小值失準或得 0(縮放使其成為次正規數或 0).
- `driftMove`:前提見 E3(連續時間、波動固定、不限期限、不計成本與跳空);止損距離只有波動之數倍者,只看收盤時實際根數明顯較多(README 載有數例,`unit-driftMove` E3f 守之).給`opt.decay`而漂移極強者為`NaN`;給`opt.decay`者`reward`只有絕對精度.倍數小於約 1e-16 時`reach`可因捨入為 1.0000000000000002(`firstPassage`照傳).
- `fitVol`、`estimateVol`:樣本重疊、校正受厚尾影響、水準改變時偏向定式時之水準(E4);耗時與記憶體隨根數 × 各視窗根數之和成長,20 萬根、視窗最長 2,000 根時定式約 3 秒、行程用量約 1 GB(C3 之逐窗直算不為此放寬).
- `fitExcursion`、`estimateExcursion`:不含方向、樣本重疊、方向明顯之期間兩側失準;以收盤代入高低者偏低;距離為 0、1、`NaN`者不能當止損距離(E6、E7).
- `touchReward`、`fitMove`:不計成本與跳空;`count`不是獨立樣本數;分級之比較不設容差(E1).
- 有效點不足 2 之段判為無趨勢(0),不輸出`NaN`;`regLinearSpline` 秩不足時`vals`全為`NaN`.
- `spreadOhlc`不檢開、收是否落在 [低, 高] 內.
- `turnTarget`經`trendStates`、`turningPoints`各讀一次`seg`與`opt`(組合公開函數之代價);呼叫端之`seg`、`opt`若為每次讀取回不同值之存取器,兩者可能不一致.
- `touchBalance`、`touchFirst`:σ 之平均之捨入使數學上恰等之界偶判為未及.`touchBalance`、`touchFirst`、`touchReward`:高、低為與收同量級之極端負值時減法溢位而判為觸及.
- 物件欄位之讀取函數(`readObj`)亦讀得到原型鏈上之欄位(全部收物件之入口同).
- `baseReturnFlat`、`baseMaFlat`之精度隨比值變小而降(B3).
- 分段之長序列精度、循環位移之前提(至少一側短記憶)屬 w-statistic(其帳本 R7、R10).

## 五、破壞性變更紀錄(相對於原型;原型未發布)

- 匯出 50 → 28:一般統計 17 個改由 w-statistic 提供(名稱與簽名之差異見 state〈匯入對照〉);未檢之內部組件 5 個不匯出.
- 輸出由 Float64Array / Uint8Array / Int8Array 改為一般陣列.
- 數值序列之非有效數字由拒收改為缺值`NaN`;數字字串由拒收改為轉換.
- 調校值之 opt 鍵由「給了而無效即拒」改為「改用預設(debug 警告)」;只有調校值之函數不再拒非一般物件之 opt.
- 訊息改為帶索引與鍵名之 V19 格式.
- `stabilityLevel`:方向相反之通過段 ⇒ none、conflict;corr 只認發現段;回傳增`conflict`.`makeEntry`回傳增`conflict`.
- `trendStates`/`turningPoints`不再要求 segs 之 sse.
- `trendSegments`:輸入受檢測、缺值不計入、常數與相對 1e-12 以下之變動為無趨勢、segs 增`n`;`trendOf`為其別名.
- `spreadOhlc`拒高 < 低;`touchBalance`之 σ 逐窗平均.

### 對映到粗點之最後一根(2026-12-10,Gitea #327)

- 相容之新增:`trendStates`、`turningPoints`、`turnTarget`新增嚴格鍵`opt.lastIndex`(對映到粗點之最後一根;與`opt.firstIndex`擇一):未給時(含只給`firstIndex`者)之輸出與前一版逐位相同;`opt.n`之訊息於給了`lastIndex`時指`opt.lastIndex`之末值.
- 破壞性(訊息):兩鍵皆未給而給`opt.n`時,不論`n`之值一律拋`invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex`.前一版依`n`之值分兩則:正整數者`invalid opt.n: must be given only together with opt.firstIndex`、無效者(如`{ n: 0 }`、`{ n: 'x' }`)`invalid opt.n: must be a positive integer greater than the last element of opt.firstIndex`(主控裁示,tt327 與 tt327b;未給任何對位鍵時指出缺鍵比指出`n`之值更直接;專案原則 14 不做舊版相容,訊息正確優先);README〈Breaking changes〉同記.測試:T2d(`n`之 15 種值〔有效、無效〕各兩種寫法、讀取拋錯之存取器、未給之三種寫法)、G5d、C1b.

### 目標距離溢位或下溢為 0 者、對位鍵之訊息(2026-12-29,Gitea #438 同輪)

- `touchReward`:倍數 × 止損距離不是有限正數者,該倍數之三個量改為`NaN`(前一版下溢為 0 時價格未動即記為達到);一般大小之輸入逐值相同(新舊對拍 3 萬案 0 差異).測試:G6k.
- `opt.firstIndex`、`opt.lastIndex`讀取即拋錯者之訊息由`must be an array of non-negative integers`改為`must be an array of integers from 0 to 4294967294`(與元素之訊息同一範圍).README〈Breaking changes〉同記.測試:T2d、C1b.
