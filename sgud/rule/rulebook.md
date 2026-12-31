# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

本套件之規則源自「評估趨勢與起漲 / 起跌點之方法論」(只取方法、定義與原則;資料、標的、期間與研究結論不在本套件).需求出處:使用端之提案(Gitea #274,第 830 項).測試之執行:以套件之根為工作目錄`npm test`;單檔:`npx mocha --no-parallel test/<檔> --timeout 180000`.

## 分冊索引

2026-12-30 起依類型分冊(只搬移,條號、節號、標題與內容不變).他處所引之「rulebook.md 之某條」依下表找到所在之檔.新增時編號續用、寫入所屬分冊,並更新本表.

| 檔 | 內容 | 條號或節 |
|---|---|---|
| `rulebook.md`(本檔) | A1 匯出;A2 函數歸屬;C1 輸入之檢測;C2 因果;C3 數值計算;I 整合;四、已知限制;五、破壞性變更紀錄 | A1、A2、C1～C3、I、四、五 |
| `rulebook_method.md` | 一、方法論之原則(M1 目的與產出;M2 資料與軸;M3 真值趨勢與轉折;M4 三種期限之目標;M5 檢驗之程序;M6 目錄之收錄與分級;M7 推估機率函數);二、軸(輸入空間:數值、結構、值域、鍵序列,參數、界、量級、時序、輸出);D1 README〈條件之判定與分級〉之寫法;D2 README 之範例須可執行 | M1～M7、二、D1、D2 |
| `rulebook_trend.md` | T1 `trendSegments`、T1b `trendOf`;T2 `trendStates`、T3 `turningPoints`、G1 `eventFlags`;S1 `groupRuns`;X1～X4 建軸;F3 `twoSegmentRate`;B1 `baseReturn`、B2 `baseMaRatio`、B3 無趨勢之目標之基準;K1 `stabilityLevel`、K2 `makeEntry`;R1 `flipFlags`、R2 `flipBars` | T1～T3、G1、S1、X1～X4、F3、B1～B3、K1、K2、R1、R2 |
| `rulebook_target.md` | G2 `eventWithin`、G3 `touchBalance`;G4 `touchFirst`;G5 `turnTarget`;G6 `touchReward`;E1 `fitMove`、E2 `estimateMove`(各級之方向與幅度);E3 `driftMove`(由漂移與波動換算);E8 `pairLead`(兩條序列之相對強弱之讀數) | G2～G6、E1～E3、E8 |
| `rulebook_vol.md` | E4 `fitVol`、E5 `estimateVol`(波動之推估);E6 `fitExcursion`、E7 `estimateExcursion`(其後最高、最低之距離) | E4～E7 |
| `rulebook_map.md` | A2 之對應表:原型 50 個匯出 → 本套件或 w-statistic,名稱與簽名之差異(早先已分冊) | A2 之對應表 |

## 三、各函數之規則(與測試)

本節之 T1～T3、G1～G6、S1、X1～X4、F3、E1～E8、B1～B3、K1、K2、R1、R2、D1、D2 已分冊,所在之檔見〈分冊索引〉.

### A1 匯出(`src/WTradeTrend.mjs`)

- **建置入口只用具名匯出**(對應 w-package-tools R29:`umd`／`iife`／`cjs`／`amd` 之入口同時有 default 與具名匯出即建置失敗):入口 43 個具名匯出(原型移入之 28 個,另新增`baseReturnFlat`、`baseMaFlat`〔B3〕、`touchFirst`〔G4〕、`turnTarget`〔G5〕、`touchReward`〔G6〕、`fitMove`〔E1〕、`estimateMove`〔E2〕、`driftMove`〔E3〕、`fitVol`〔E4〕、`estimateVol`〔E5〕、`fitExcursion`〔E6〕、`estimateExcursion`〔E7〕、`pairLead`〔E8〕、`flipFlags`〔R1〕、`flipBars`〔R2〕),無`export default`,亦不另組聚合物件;整組以`import * as W`取用,以套件名經 UMD 者取得同一組;一函數一檔(`src/<名>.mjs`,預設匯出),常數在`src/consts.mjs`;內部共用在`src/core/`(不匯出).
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
- **opt 逐鍵分類**(dspec K3、V4、§11;審計 F6;盤點`rg -n "rd\.(strict|int|strictInt)\(|optNum\(rd|strictNum\(rd|strictBool\(rd|strictArr\(rd" src`,站點全集 40 列:調校值 16、嚴格鍵 21〔`firstIndex`、`lastIndex`共用一處(`src/core/segs.mjs`之`readIndexMap`,鍵名為參數),各供兩函數,計 24 個函數之鍵;`turnTarget`轉交`firstIndex`、`lastIndex`、`n`,不另讀〕、`src/core/check.mjs`之讀取函數本身 3):

| 類 | 鍵(函數) | 處置 |
|---|---|---|
| 調校值(16 站;視窗長度、段長與門檻) | `window`(normValue、normMaxAbs、speed、accel、buildAxes)、`turnN`(buildAxes)、`n`(turnRate)、`n`、`m`(twoSegmentRate)、`count`(spreadRecent)、`volWindow`(touchBalance、touchFirst)、`q`、`minSlope`、`minR2`、`minLen`(trendSegments、trendOf) | 給了而非預期改用預設;`opt.debug === true` 時經`opt.funLog`(否則`console.warn`)警告,不含值.**門檻類(q、minSlope、minR2)歸調校值之界線**:其值改變標準答案之鬆緊而不改變其定義與模式(審計 F6 之分類;外審 2026-12-03 提請明記) |
| 嚴格鍵(21 站、24 個函數之鍵;對齊、樣本集合、口徑、模式、可重現性) | `multiples`(touchReward、driftMove;口徑:量哪幾個倍數)、`decay`(driftMove;口徑:漂移是否消退與其快慢)、`edges`(fitMove;口徑:分級之界)、`minCount`(fitMove;口徑:哪些級退回全體,同 w-statistic `fitGradeProbs`)、`minLongest`(fitVol;樣本集合:歷史不足最長之視窗者至少幾根即計入)、`minShare`(pairLead;樣本集合:各視窗之有值者至少占幾成才計入)、`clip`(pairLead;口徑:領先量之上限)、`seed`、`rng`(flipFlags;可重現性)、`firstIndex`(trendStates、turningPoints、turnTarget〔轉交〕;對齊,對映到粗點之第一根)、`lastIndex`(trendStates、turningPoints、turnTarget〔轉交〕;對齊,對映到粗點之最後一根;與`firstIndex`擇一,同時給了拋`invalid opt.lastIndex: must be omitted when opt.firstIndex is given`〔固定訊息、不含值;兩鍵各自通過檢測後才判,先於`n`之檢測;描述詞沿用本套件 R1 之擇一句式,wsemi 詞彙表 R-MSG-V19-01 無跨鍵之詞〕)、`n`(trendStates、turnTarget〔轉交〕;對齊;給`firstIndex`或`lastIndex`時必給且須大於其末值;兩者皆未給時不得給,給了〔不論其值,含無效值與讀取拋錯;只有`undefined`、`null`為未給;不檢`n`之值〕拋`invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex`)、`mu`(flipBars;鏡射之中心,口徑)、`maxAge`(spreadRecent;樣本集合)、`signed`(normValue;口徑)、`signedMid`、`labels`(spreadColumns;口徑、名稱)、`kinds`(buildAxes;輸出之軸)、`dirAxis`(twoSegmentRate;口徑)、`direction`(touchBalance;口徑)、`lambda`(trendSegments、trendOf;給了即改以固定懲罰分段,為模式與對照之口徑——給了而無效若靜默退回以 avgLen 求懲罰,對照序列即與實際序列不可比;外審 2026-12-03 指出後改) | 給了而無效即拋錯;函數有嚴格鍵者 opt 給了而非一般物件拋`invalid opt: must be a readable object`;只有調校值之函數(normMaxAbs、speed、accel、turnRate)視為未給.**有嚴格鍵與調校值之函數先讀嚴格鍵**(拋錯前不發調校值之警告;外審 F10) |
| 共用鍵(全部收 opt 之 23 函數;wsemi `getOptReader`) | `debug`(恰為`true`才生效,其餘視為`false`)、`funLog`(函數;`debug`為`true`時才讀,非函數則`console.warn`) | 不拋錯;JSDoc 記於有調校值之函數.同一函數同一鍵之警告每個行程只一次,全行程至多 256 種(`getOptReader`之既有設計;README〈Parameters〉載明) |

- **dspec §11 之 K3 例外**:`firstIndex`、`lastIndex`(trendStates、turningPoints、turnTarget〔轉交〕)與`n`(trendStates、turnTarget〔轉交〕;turningPoints 不讀)屬「決定資料口徑」之類別(粗週期之結果對映到細週期之何根,改變標準答案之時點),故為給了而無效即拒之嚴格鍵;dspec 以類別定此例外、不逐鍵登記(主控 2026-12-10 裁示,Gitea #327).
- 測試:`unit-api` C1a ~ C1d;各檔之檢測案.

### C2 因果(特徵類函數)

- 建軸(`normValue`、`normMaxAbs`、`speed`、`accel`、`turnRate`、`buildAxes`)、基準(`baseReturn`、`baseMaRatio`、`baseReturnFlat`、`baseMaFlat`)、低頻取值(`spreadRecent`)、σ(`touchBalance`之`sigma`;`touchFirst`之 σ 同源)、`twoSegmentRate`、波動之推估(`estimateVol`;模型須由其前之資料定出)、相對強弱(`pairLead`):截短於第 K 根或改動第 K 根以後之輸入,其前之輸出不變.
- 目標(`touchFirst`、`touchReward`)之標記刻意用到其後 H 根:截短或改動第 K 根以後之輸入,i <= K − 1 − H 之標記不變.`flipBars`為整段之合成對照(預設 μ 用整段資料),不是特徵,不在本條.`fitVol`之結果不受各序列之終點及其以後之收盤影響(其後之根跨過終點者不計),起點以前之收盤則供自變數使用.`fitExcursion`之結果不受各序列之終點及其以後之高、低、收、波動影響,各根之倍數只用當根之`vol`;`vol`本身是否只用當根及其以前之資料由呼叫端負責.
- 測試:`unit-causal`(每函數一案;並驗其後有變);`baseReturnFlat`、`baseMaFlat`於`unit-baseFlat`、`touchFirst`於`unit-touchFirst`(各 C2 一案)、`touchReward`於`unit-touchReward`(G6e)、`fitVol`與`estimateVol`於`unit-vol`(E4c、E5b)、`fitExcursion`於`unit-excursion`(E6d)、`pairLead`於`unit-pairLead`(E8e).

### C3 數值計算(`src/core/num.mjs`、`src/core/axes.mjs`;dspec〈函數歸屬與數值計算來源〉二)

- 視窗之平均(`touchBalance`之 σ、`baseMaRatio`之均線、`twoSegmentRate`之段平均、`fitVol`與`estimateVol`之平均變異、`pairLead`之各視窗)以 2 之冪縮放後以 simple-statistics `sum`(Kahan–Babuska;經 w-statistic 公開之`simpleStatistics`)補償加總,逐窗直接計算(不以全段之前綴和相減;審計 F21②).自寫之理由:w-statistic `arrMovingAverage` 略過無效元素、邊界截斷以實際點數平均,與「視窗含缺值即 NaN、不足 W 即 NaN」之定義不同.
- 近 k 根累加路徑之最高、最低(`pairLead`之位置)以每 k 根為一區塊、只累加窗內之值而得,不以全段之累加和相減:窗外或窗首之極大漲跌不使其後失準,耗時與 k 無關(E8).
- 距離以最大絕對值縮放後補償加總(`src/core/num.mjs`之`hypotOf`;不因平方溢位或下溢).不用`Math.hypot(...ds)`:展開參數有上限(15 萬軸即`RangeError`;外審 2026-12-03 指出).
- 正規化之全距溢位時以半值計算;逐根差前,該根之視窗所需之輸入範圍(第 i − W + 1 − order ~ i 根)之量級 > 2^1020 者以 2^−3 縮放(比值不變;**縮放只依該範圍決定,不依全序列**,否則其後之極大值改變其前之輸出——外審 2026-12-03 指出);中點之和溢位時以半值相加.
- 不輸出 −0(`touchBalance`之 net、`twoSegmentRate`之 sign、`baseReturnFlat`與`baseMaFlat`〔比恰為 1 時 −\|ln 1\| 為 −0,記為 0〕).
- 測試:`unit-axes` X2e、X3c、X1a/X1b(中點);`unit-target` G3h;`unit-baseline` B2b;`unit-twoSegmentRate` F3c、F3b;`unit-baseFlat` B3d、B3f;`unit-vol` E5c;`unit-pairLead` E8l、E8o.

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
- `pairLead`:所依之規律未檢定,不附係數;當根缺值而其餘足夠者照算,其`lead`之誤差為其他根之 4 倍以上;預設之`minShare`於缺值占一成時幾乎全無可算者;兩條之差異本身與收盤之捨入同級者(每根波動約 1e-7 以下)有無值不可靠(E8).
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
