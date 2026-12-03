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
2. **六種轉折**(T3):A1 無趨勢→漲、A2 跌→漲、A3 跌→無趨勢;B1 無趨勢→跌、B2 漲→跌、B3 漲→無趨勢;以後段之起始日為轉折日,較細之週期取該日之第一根.
3. **各種轉折各自為目標,不混看**.
4. 名稱:「起漲點 / 起跌點」只指真值轉折;由條件即時篩出者稱「事件」.
5. 每根另有**當下之真值狀態**(T2).

### M4 三種期限之目標

| 期限 | 目標 | 量法 |
|---|---|---|
| 短 | 其後數根之價格方向 | 碰觸(G3);一律減去全部之根之同一量(w-statistic `shiftMeanDiff`) |
| 中 | 其後 H 根內有某種轉折 | 比例(G2) |
| 長 | 當下屬何種趨勢 | 比例(T2) |

### M5 檢驗之程序(計算在 w-statistic;本套件只定流程與口徑)

1. **判準先寫**:主要統計量、對照、門檻、族之範圍、分段、通過之定義,先落檔並記寫定時刻,之後才計算.
2. **分段**:發現段 → 確認段(原樣重驗)→ 更早之段(有資料即必驗).另留一段從未讀過之資料作最後之檢核.
3. **區隔之量尺**:AUC − 0.5(以位階;同值取半).
4. **對照**:結果序列於段內循環位移(保留日內相位:位移取每日根數之倍數,段長先對齊;多標的同一位移);位移不重複抽樣、可用數不足時窮舉;**margin 預設 0(完整之保相位循環群)**,margin > 0 會使檢定偏寬鬆(審計 F2;原型原載「margin 過小偏寬鬆、建議 ≥ 10」方向相反,已改).
5. **族內校正**:同時試多格者,以全族各格標準化後之最大 |z| 之分佈定門檻;族內 p < 0.05 為「發現」(只用於發現段).
6. **確認**:確認段同號且單尾 p < 0.05;再於更早之段同號且 p < 0.05 ⇒「三段成立」.
7. **必做之兩項扣除**:對價格位置之增量(層內仍顯著);對趨勢狀態之扣除(目標為「其後有某種轉折」者,須另於「當下屬該轉折之前一種趨勢」之根內比).
8. **簡單基準必比**(B1、B2):新量須超出基準才稱有增量.
9. **由發現段之型態另立之假說**:發現段之讀數不作證據.
10. **嘗試數如實記**.
11. **對照之適用範圍**:循環位移要求分數與目標**至少一側之持續長度遠短於段長**;兩側皆持續(長期限目標配持續之分數)時連完整群亦偏寬鬆,須以同結構之無訊號資料模擬校準(審計 §2.2b).

### M6 目錄之收錄與分級(K1、K2)

- 收錄底線:**發現段通過且經族內校正**,且至少兩段同方向通過 ⇒ 收;**任一段方向相反而通過 ⇒ 不收(none)並標 conflict**(審計 F5,原則 3 衝突收嚴).標穩定等級(三段 / 兩段 / 線索〔另列一區,不收錄〕).
- 不以倍數之高低為收錄條件;含定義成分者照收,但歸於用途`state`.

### M7 推估機率函數(在 w-statistic)

- 條件以門檻化之位階表達;各級之機率 = 發現段之實際比例;檢核級序、校準、Brier 技巧分數;用級不用絕對機率;格內樣本 < 30 者退回基本比例.

## 二、軸(輸入空間)

- **數值序列**:陣列 / 型別陣列(`BigInt64Array`之元素為 BigInt ⇒ 缺值)/ 稀疏陣列(空位 ⇒ 缺值)/ 含缺值(`NaN`、`null`、`undefined`、標記字串、`±Infinity`、布林、物件 ⇒ 一律 `NaN`)/ 數字字串(轉換;前後空白、科學記號可;`'1e400'`、`'1e-400'`、`'0x10'` ⇒ 缺值;`'-0'` ⇒ 0)/ 長度 0、1、視窗不足、足夠;已撤銷之 Proxy、存取器拋錯、Proxy 回傳異常之`length`(非數字、負數、小數、超過 2^32 − 1)(固定訊息).
- **結構類序列**(旗標、位置、時刻、段、`firstIndex`):元素無效即拋錯(帶索引);整數欄以 wsemi `iseint`判定(轉換有精度遺失之數字字串如`'1.00000000000000001'`、`'9007199254740993'`不算整數);索引與長度限於陣列可有之範圍.
- **值域類序列**(收盤 > 0、方向 −1/0/1、機率 [0, 1]):缺值為 `NaN`;有效數字而超出值域即拋錯.
- **鍵序列**(`groupRuns`):字串或有限數;以`===`比較(`1`與`'1'`不同、`+0`與`−0`相同);只合併相鄰者;空陣列.
- **巢狀與跨欄之約束**:跨欄等長(`bars`之三欄、`axes[i]`、`columns[i].values`、`srcTimes`/`srcValues`、`firstIndex`與粗點數);跨欄數值(高 ≥ 低、`n` > `firstIndex`之末值、`n`須與`firstIndex`並給、段之連續);陣列內唯一與列舉(欄名、段名、`labels`、`kinds`、`HORIZON_KINDS`、`USES`);凍結與其後改寫原輸入之隔離(`makeEntry`含`overlaps[i]`).
- **選填欄之未給**:`undefined`與`null`皆為未給(`code`、`use`、`overlaps`、`limits`、`corrected`、`columns[i].signed`、opt 之各鍵);機率類(`prob`、`base`、`coverage`)可缺值,`overlaps[i].share`不可.
- **參數**:未給(`undefined`、`null`)/ 合法 / 數字字串 / 型別錯 / 範圍外 / 讀取即拋錯之存取器;`opt`本身:未給 / 一般物件 / 陣列、Map、函數、原始值、已撤銷之 Proxy.
- **界**:恰在門檻(含等號:|slope| = minSlope、r2 = minR2、chg = q × sres、觸及之界、`maxAge`)/ 數學上相等而浮點差 1 ulp / 段之首尾 / 其後不足 H 根 / 變異為 0 / 0 < σ < 機器精度 ÷ 2.
- **量級**:常數序列 / 極大(1e300 級,全距或和溢位)/ 極小(次正規數)/ 全為負之極端量級 / 量級懸殊(1e17 與 1 並存)/ 極小與極大並存於同一序列(因果之交互).
- **時序**:截短於第 K 根 / 改動第 K 根以後之輸入 / 其後出現極端量級之值(因果之檢查).
- **輸出**:一般陣列;缺值為`NaN`;不含 −0.

## 三、各函數之規則(與測試)

### A1 匯出(`src/WTradeTrend.mjs`)

- 預設匯出為凍結之聚合物件(28 個),其鍵與具名匯出相同且為同一函數;一函數一檔(`src/<名>.mjs`,預設匯出),常數在`src/consts.mjs`;內部共用在`src/core/`(不匯出).
- **未檢測之函數不匯出**(審計 F4):原型之`prefix`、`fitRange`、`segmentKnots`、`segmentKnotsAvg`、`polyFit`、未檢之`trendSegments`不再匯出.
- 測試:`unit-api` A1、A2.

### A2 函數歸屬:一般統計歸 w-statistic(dspec〈函數歸屬與數值計算來源〉一)

- 一般統計(AUC、滾動位階與相關、段之對齊、循環位移檢驗、族內校正、單尾 p、分級與機率函數、分段線性回歸)由 w-statistic 單一擁有;本套件**一律自 w-statistic 匯入、不另寫、不轉匯出**(理由:單一文件與單一議題出處;本套件之 API 不隨 w-statistic 之增減而變;UMD 只打包實際用到者).
- 本套件內引用 w-statistic 一律`w-statistic/src/<名>.mjs`(公開之函數檔;不引用其`src/core/`).
- 對應表(原型 50 個匯出 → 本套件或 w-statistic;名稱與簽名之差異)見分冊`sgud/rule/rulebook_map.md`.
- 盤點:`rg -n "from 'w-statistic" src`(現況:`trendSegments.mjs` 3 處〔`segmentKnots`、`segmentKnotsAvg`、`regLinearSpline`〕、`core/num.mjs` 1 處〔`simpleStatistics`〕);`rg -n "prefix|fitRange|polyFit|Thomas" src` 應為 0.

### C1 輸入之檢測(全部入口;`src/core/check.mjs`;dspec〈輸入參數之檢測機制〉)

- 一般參數必給,無效即拋錯(K2);數值參數收數字字串並轉換(K7、K4:`isenum`/`iseint` 判定後 `Number(...)`,其後只用轉換值).
- 訊息固定為`invalid <名稱>: must be <描述>`,陣列之元素帶索引、物件之欄帶鍵名(V19),不含傳入之值(V20);讀取拋錯(存取器、已撤銷之 Proxy)以固定訊息(`a readable array`、`a readable value`、`a readable object`)拋錯,不外洩原錯誤(審計 F17②).
- 陣列先逐元素讀取並複製(每元素只讀一次),其後只用副本.
- 數值序列之非有效數字為缺值`NaN`、保留位置(主控裁示 B);事件旗標、位置、時刻、段之結構之元素無效即拋錯;值域類序列之有效數字超出值域即拋錯.
- **opt 逐鍵分類**(dspec K3、V4、§11;審計 F6;盤點`rg -n "rd\.(strict|int|strictInt)\(|optNum\(rd|strictNum\(rd|strictBool\(rd|strictArr\(rd" src`,站點全集 28 列:調校值 15、嚴格鍵 10〔`firstIndex`一處供兩函數,計 11 個函數之鍵〕、`src/core/check.mjs`之讀取函數本身 3):

| 類 | 鍵(函數) | 處置 |
|---|---|---|
| 調校值(15 站;視窗長度、段長與門檻) | `window`(normValue、normMaxAbs、speed、accel、buildAxes)、`turnN`(buildAxes)、`n`(turnRate)、`n`、`m`(twoSegmentRate)、`count`(spreadRecent)、`volWindow`(touchBalance)、`q`、`minSlope`、`minR2`、`minLen`(trendSegments、trendOf) | 給了而非預期改用預設;`opt.debug === true` 時經`opt.funLog`(否則`console.warn`)警告,不含值.**門檻類(q、minSlope、minR2)歸調校值之界線**:其值改變標準答案之鬆緊而不改變其定義與模式(審計 F6 之分類;外審 2026-12-03 提請明記) |
| 嚴格鍵(10 站、11 個函數之鍵;對齊、樣本集合、口徑、模式) | `firstIndex`(trendStates、turningPoints;對齊)、`n`(trendStates;對齊)、`maxAge`(spreadRecent;樣本集合)、`signed`(normValue;口徑)、`signedMid`、`labels`(spreadColumns;口徑、名稱)、`kinds`(buildAxes;輸出之軸)、`dirAxis`(twoSegmentRate;口徑)、`direction`(touchBalance;口徑)、`lambda`(trendSegments、trendOf;給了即改以固定懲罰分段,為模式與對照之口徑——給了而無效若靜默退回以 avgLen 求懲罰,對照序列即與實際序列不可比;外審 2026-12-03 指出後改) | 給了而無效即拋錯;函數有嚴格鍵者 opt 給了而非一般物件拋`invalid opt: must be a readable object`;只有調校值之函數(normMaxAbs、speed、accel、turnRate)視為未給.**有嚴格鍵與調校值之函數先讀嚴格鍵**(拋錯前不發調校值之警告;外審 F10) |
| 共用鍵(全部收 opt 之 14 函數;wsemi `getOptReader`) | `debug`(恰為`true`才生效,其餘視為`false`)、`funLog`(函數;`debug`為`true`時才讀,非函數則`console.warn`) | 不拋錯;JSDoc 記於有調校值之函數 |

- 測試:`unit-api` C1a ~ C1d;各檔之檢測案.

### C2 因果(特徵類函數)

- 建軸(`normValue`、`normMaxAbs`、`speed`、`accel`、`turnRate`、`buildAxes`)、基準(`baseReturn`、`baseMaRatio`)、低頻取值(`spreadRecent`)、σ(`touchBalance`之`sigma`)、`twoSegmentRate`:截短於第 K 根或改動第 K 根以後之輸入,其前之輸出不變.
- 測試:`unit-causal`(每函數一案;並驗其後有變).

### C3 數值計算(`src/core/num.mjs`、`src/core/axes.mjs`;dspec〈函數歸屬與數值計算來源〉二)

- 視窗之平均(`touchBalance`之 σ、`baseMaRatio`之均線、`twoSegmentRate`之段平均)以 2 之冪縮放後以 simple-statistics `sum`(Kahan–Babuska;經 w-statistic 公開之`simpleStatistics`)補償加總,逐窗直接計算(不以全段之前綴和相減;審計 F21②).自寫之理由:w-statistic `arrMovingAverage` 略過無效元素、邊界截斷以實際點數平均,與「視窗含缺值即 NaN、不足 W 即 NaN」之定義不同.
- 距離以最大絕對值縮放後補償加總(`src/core/num.mjs`之`hypotOf`;不因平方溢位或下溢).不用`Math.hypot(...ds)`:展開參數有上限(15 萬軸即`RangeError`;外審 2026-12-03 指出).
- 正規化之全距溢位時以半值計算;逐根差前,該根之視窗所需之輸入範圍(第 i − W + 1 − order ~ i 根)之量級 > 2^1020 者以 2^−3 縮放(比值不變;**縮放只依該範圍決定,不依全序列**,否則其後之極大值改變其前之輸出——外審 2026-12-03 指出);中點之和溢位時以半值相加.
- 不輸出 −0(`touchBalance`之 net、`twoSegmentRate`之 sign).
- 測試:`unit-axes` X2e、X3c、X1a/X1b(中點);`unit-target` G3h;`unit-baseline` B2b;`unit-twoSegmentRate` F3c、F3b.

### T1 `trendSegments`、T1b `trendOf`

- 切法:w-statistic `segmentKnotsAvg(y, avgLen, minLen)`(未給`opt.lambda`)或`segmentKnots(y, minLen, { lambda })`;轉折點之值:`regLinearSpline`.y 先以 2 之冪縮放(精確),方向於縮放後之單位判定(與尺度無關),數值換回原單位.
- 方向:chg = yb − ya;sres = sqrt(sse ÷ (有效點數 − 2))(有效點數 ≤ 2 者 0);thr = q × sres;chg ≥ thr 且 > 0 為 1、≤ −thr 且 < 0 為 −1、其餘 0;|slope| < minSlope 或 r2 < minR2 者 0.
- **F15**:|chg| ≤ 1e-12 × 序列之有效值之最大絕對值者,chg 與 slope 皆記為 0(line 亦為常數).現行 w-statistic 對常數序列(含缺值)之斜率恰為 0(實測 418 段 0 個非零),本容差為第二道防線,並使相對於量級 < 1e-12 之變動不判方向.
- 缺值:不計入回歸、位置保留(狀態屬其所在之段);有效點不足 2 之段為無趨勢.
- minLen 之預設 = min(max(3, round(avgLen ÷ 3)), max(1, avgLen − 1)).
- 非退化輸入之切法與方向與移入前之參考實作(`test/tools/trendSegOrig.mjs`,凍結,不得改以將就)相同.
- `trendOf` 為`trendSegments`之別名(同一計算、檢測、訊息).
- 測試:`unit-trendSegments` T1a ~ T1m.

### T2 `trendStates`、T3 `turningPoints`、`TURN_TYPES`;G1 `eventFlags`

- T2:各點之狀態 = 所屬段之方向;轉折點歸其後之一段;對映(`opt.firstIndex`、`opt.n`)時第一根之前為`NaN`.
- T3:相鄰兩段方向不同者以後一段之起點為轉折點,歸入六種;對映時取轉折日之第一根.
- 只讀 segs 之 a、b、dir(不要求 sse;原型以 sse 擋未檢之分段,現已無此需要).
- G1:位置轉為 0 / 1 旗標;位置可重複;超出範圍拒收(帶索引).
- 測試:`unit-trendStates`.

### S1 `groupRuns`

- 只合併相鄰之相同鍵(以`===`比較;鍵不做數字字串之轉換);鍵為字串或有限數,否則拋錯(帶索引).測試:`unit-groupRuns`.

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

### B1 `baseReturn`、B2 `baseMaRatio`

- B1:close[i] ÷ close[i − S] − 1;B2:close[i] ÷ 近 S 根(含當根)之平均 − 1(逐窗補償加總;含缺值之視窗為`NaN`).測試:`unit-baseline`.

### K1 `stabilityLevel`、K2 `makeEntry`(審計 F5)

- K1:主方向 = 發現段之正負號(0 ⇒ none);**任一段與主方向相反且通過 ⇒ none、conflict: true**;corr = 發現段通過且 corrected(0 / 1;他段之 corrected 不計);same、pass = 同號之段數、同號且通過之段數;three = corr 且 pass ≥ 3、two = corr 且 pass ≥ 2、clue = 未達上列而 same ≥ 2 且 pass ≥ 1、其餘 none;回`{ level, included, listed, same, pass, corr, conflict }`.
- K2:欄位之檢測與正規化(機率之缺值為 NaN、數字字串可)、凍結之物件、附 level、included、listed、conflict;欄位讀取拋錯以固定訊息(F17②).
- 測試:`unit-catalog`.

### I 整合(w-statistic 之接縫)

- 本套件之輸出(一般陣列、缺值 NaN、位置對齊)直接交給 w-statistic 之`rollingRank`、`rocAuc`、`makeShifts`、`shiftAuc`、`shiftMeanDiff`、`familyMaxZ`.測試:`unit-integration`.

## 四、已知限制

- `trendSegments`之平方量(sse)於 |y| 約 > 1e154 或 < 1e-154 時於原單位溢位為 Infinity 或下溢為 0(方向、切法、r2 與一次量不受影響).
- 有效點不足 2 之段判為無趨勢(0),不輸出`NaN`;`regLinearSpline` 秩不足時`vals`全為`NaN`.
- `spreadOhlc`不檢開、收是否落在 [低, 高] 內.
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
