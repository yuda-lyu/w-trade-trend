# w-trade-trend
評估趨勢與轉折之方法庫(真值、建軸、目標、條件目錄;檢驗與分級機率見 w-statistic)。

A method library for evaluating trends and turning points of price series: truth trends, axes, targets and condition catalogs. Tests and graded probabilities are provided by [w-statistic](https://github.com/yuda-lyu/w-statistic).

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-trade-trend.svg?style=flat)](https://npmjs.org/package/w-trade-trend) 
[![license](https://img.shields.io/npm/l/w-trade-trend.svg?style=flat)](https://npmjs.org/package/w-trade-trend) 
[![npm download](https://img.shields.io/npm/dt/w-trade-trend.svg)](https://npmjs.org/package/w-trade-trend) 
[![npm download](https://img.shields.io/npm/dm/w-trade-trend.svg)](https://npmjs.org/package/w-trade-trend) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-trade-trend.svg)](https://www.jsdelivr.com/package/npm/w-trade-trend)

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-trade-trend/global.html).

## Installation

### Using npm(ES6 module):
```alias
npm i w-trade-trend
```

#### Example:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-trade-trend/blob/master/g.mjs)]
```alias
import WTradeTrend from 'w-trade-trend'
import WStatistic from 'w-statistic'

let W = WTradeTrend
let { rollingRank, makeShifts, shiftAuc, familyMaxZ } = WStatistic

//日線收盤之對數 ⇒ 真值趨勢(平均段長約 14 日) ⇒ 4 小時線各根之狀態與六種轉折之位置
let g = W.groupRuns(dayKeys) //各根之日期 ⇒ 各日之第一根
let seg = W.trendSegments(logClose, 14, { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 })
let state = W.trendStates(seg, { firstIndex: g.first, n: dayKeys.length })
let tp = W.turningPoints(seg, { firstIndex: g.first })

//建軸: 開高低收之三種展開 × 四種型態(值、速度、加速度、轉向率)
let rows = bars.map((b) => W.spreadOhlc(b.open, b.high, b.low, b.close))
let axes = W.buildAxes(W.spreadColumns('price', rows), { window: 90, turnN: 12 })

//目標: 其後 18 根內有 B2(漲→跌)
let label = W.eventWithin(W.eventFlags(dayKeys.length, tp.B2), 18)
//其後 18 根內有 B2, 且只在當根為 B2 之前一狀態(漲勢)者: { label, domain }(domain = 狀態可判且其後夠 18 根之根)
let tt = W.turnTarget(seg, 'B2', 18, { firstIndex: g.first, n: dayKeys.length })

//檢驗(w-statistic): 位階 ⇒ 循環位移(保留日內相位, step 6) ⇒ 族內校正
let phase = dayKeys.map((_, i) => i % 6)
let shifts = makeShifts(hi - lo, { step: 6 })
let cells = axes.map((a) => shiftAuc([{ score: rollingRank(a.values, { window: 60, phase }), label, lo, hi, phase }], shifts, { step: 6 }))
let fam = familyMaxZ(cells)

//條件目錄之一條: 發現段須通過且經族內校正才收錄; 方向相反之通過段即不收
let entry = W.makeEntry({ id: 'c1', condition: '...', horizon: { kind: 'mid', bars: 18 }, target: 'B2 within 18 bars', segments: [/* ... */] })
```

## API

純計算(輸入為陣列,不讀檔、不連網)。預設匯出為凍結之聚合物件,各函數亦可具名匯入(`w-trade-trend/src/WTradeTrend.mjs`)或以 `w-trade-trend/src/<名>.mjs` 取用。

| 類 | 函數與常數 | 說明 |
|---|---|---|
| 真值趨勢(事後之標準答案) | `trendSegments(y, avgLen, opt)`、`trendOf`(別名)、`trendStates(seg, opt)`、`turningPoints(seg, opt)`、`eventFlags(n, positions)`、`turnTarget(seg, turn, horizon, opt)`、`TURN_TYPES` | 分段線性真值(切法由 w-statistic `segmentKnotsAvg`/`segmentKnots`/`regLinearSpline` 計算);各根之狀態;六種轉折(A1～A3、B1～B3);`turnTarget` 組合前述各函數與 `eventWithin`,回傳 `{ label, domain }`:label 只在當根狀態 = 該轉折之前一狀態且其後夠 H 根者為 0 / 1(其後 H 根內有該轉折),domain 為狀態可判且其後夠 H 根之根(1,其餘 `NaN`;供取可計之範圍,非 w-statistic 之 0 / 1 遮罩)。真值用到未來之資料,只作標準答案 |
| 序列之輔助 | `groupRuns(keys)` | 連續相同之鍵分組(例:各日之第一根) |
| 建軸 | `spread3`、`spreadOhlc`、`spreadRecent`、`normValue`、`normMaxAbs`、`speed`、`accel`、`turnRate`、`spreadColumns`、`buildAxes`、`KINDS` | 三種展開 × 四種型態;只用當根及其以前 |
| 雙段之變化率 | `twoSegmentRate(axes, opt)` | 後段與前段之各軸平均之歐氏距離 |
| 目標 | `eventWithin(flags, horizon)`、`touchBalance(bars, horizon, opt)`、`touchFirst(bars, horizon, opt)` | 其後 H 根內有事件;其後之價格碰觸(計根數);其後先觸及上方(1)或下方(0)(看先後,與 `touchBalance` 同一 σ,兩者不得互代) |
| 簡單基準 | `baseReturn(close, window)`、`baseMaRatio(close, window)`、`baseReturnFlat(close, window)`、`baseMaFlat(close, window)` | 近 S 期報酬;收盤對 S 期均線;後二者為其以零為中心之偏離 −\|ln(比)\|,供「無趨勢」之目標用(以序列自身之中位折疊之基準於持續之漲勢中失準,基準點須為目標定義上之零點) |
| 條件目錄 | `stabilityLevel(segments)`、`makeEntry(fields)`、`LEVELS`、`HORIZON_KINDS`、`USES` | 穩定等級(發現段須通過且經族內校正;方向相反之通過段 ⇒ none、`conflict: true`);目錄之一條 |
| 對照(價格序列之重抽) | `flipFlags(n, opt)`、`flipBars(bars, flags, opt)` | 保漂移之正負號重抽:旗標為 1 之根其對數報酬 r 改為 2μ − r(開高低收一併鏡射;主動買量改為成交量 − 主動買量;成交量不變);各根以機率 1/2 獨立反號時漂移保留(μ 取預設)、各根偏離漂移之方向與其前後之關係被打亂(幅度、成交量及兩者之關係保留),作為「方向無訊號」之對照。`flipFlags` 產生可播種之旗標(`opt.seed`,亂數為 wsemi `pseudoRandom` 之 MT19937;或自給 `opt.rng`),旗標亦可由呼叫端另給;多個標的共用同一份旗標可保留同一時刻之同步 |

**一般統計歸 w-statistic,本套件不轉匯出**:AUC(`rocAuc`)、滾動位階(`rollingRank`)、滾動相關(`rollingCorr`、`rollingCorrMean`)、段之對齊(`trimRange`)、循環位移之檢驗(`shiftCapacity`、`makeShifts`、`shiftAuc`、`shiftMeanDiff`)、族內校正(`familyMaxZ`)、單尾 p(`oneTailP`)、分級與機率函數(`gradeQuantile`、`gradeCount`、`gradeCell`、`fitGradeProbs`、`evalGradeProbs`)、分段線性回歸(`segmentKnots`、`segmentKnotsAvg`、`regLinearSpline`)請自 w-statistic 匯入。

## Parameters

- **一般參數**必給,無效即拋錯;訊息為 `invalid <名稱>: must be <描述>`,陣列之元素帶索引(如 `invalid flags[3]: must be 0 or 1`),不含傳入之值。
- **數值序列**之非有效數字(`null`、`undefined`、標記字串、`NaN`、`±Infinity`、布林、物件)視為缺值 `NaN`、保留位置,不使入口失敗;數字字串可(轉換後使用)。
- **事件旗標、位置、時刻、段之結構**之元素無效即拋錯(帶索引;整數欄以 wsemi `iseint` 判定);收盤之有效數字須 > 0、方向須為 −1、0、1,否則拋錯。
- **opt** 各鍵分兩類:
  - 調校值(`window`、`turnN`、`n`、`m`、`count`、`volWindow`、`q`、`minSlope`、`minR2`、`minLen`):給了而非預期者改用預設,`opt.debug` 為 `true` 時警告(交 `opt.funLog`,否則 `console.warn`)。
  - 嚴格鍵(決定對齊、樣本集合、口徑、模式之 `firstIndex`、`n`〔`trendStates`;`turnTarget` 轉交此二鍵〕、`maxAge`、`signed`、`signedMid`、`labels`、`kinds`、`dirAxis`、`direction`、`lambda`、`seed`、`rng`〔`flipFlags`;二者擇一〕、`mu`〔`flipBars`〕):給了而無效即拋錯;有嚴格鍵之函數於 opt 給了而非一般物件時拋 `invalid opt: must be a readable object`,只有調校值之函數則視為未給;嚴格鍵先於調校值讀取。
- **例外**:`flipBars` 之價格欄(開高低收)不收缺值(重抽之路徑以前一根之收遞推,且反號時高低互換),元素須為有限正數,否則拋錯並帶索引;其成交量與主動買量依慣例:非有效數字為缺值、負值拒收。
- **輸出**一律為一般陣列(缺值為 `NaN`;不含 −0)。
- 數值計算:視窗之平均以 2 之冪縮放後以 simple-statistics 之 `sum`(經 w-statistic 之 `simpleStatistics`)補償加總;距離以最大絕對值縮放後補償加總;極大、極小之量級不溢位(平方量 `sse` 於原單位之限制見 `trendSegments` 之說明)。

## 條件之判定與分級(做法與已檢定之實例)

### 定位(必讀)

- 本節所列之條件是**供使用方參考之實例**,不是對任何標的皆成立之結論。條件成立與否取決於:標的(市場、資產類別、流動性)、K 線之週期、資料之期間,以及**真值趨勢之標註方法與其參數**(本套件 `trendSegments` 之尺度與 `q`、`minSlope`、`minR2`,及 `trendStates`、`turningPoints` 之取法)。換了其中任一項,「漲勢、跌勢、無趨勢」與「轉折」之標記即不同,目標與簡單基準隨之不同,結果可能不同,甚至相反。
- **使用方須以自己之資料與自己之真值之定義,依下列流程重新檢驗後才可使用**(清單見〈三、換標的或換真值時要重驗之項目〉)。本節不載任何機率、統計量或倍數:各級之機率由使用方以 w-statistic 之 `fitGradeProbs` 自其資料擬合。
- 〈二〉各條之「證據」只指在其所載之驗證情境內通過之檢定,**不是樣本外之保證**。「三段成立」之意:發現段(選量、定門檻、定各級之機率)通過且經族內校正,時間上不重疊之確認段與更早之前段皆同方向並通過(判準事先寫定、各段只依判準判一次);只有兩段者稱「兩段」。

### 一、流程:條件 ⇒ 分級 ⇒ 各級之機率

1. **真值與目標**(用到未來之資料,只作標準答案):對日線收盤之對數 `y` 以 `trendSegments(y, S, opt)` 分段;各根之狀態 `trendStates`,轉折 `turningPoints`(較細之週期以各日第一根對位:`groupRuns` 之 `first` 給 `firstIndex`、`n` 為細週期之根數)。目標有三種:長 = 當下屬何種趨勢(狀態等於 1、−1 或 0);中 = 其後 H 根內有某種轉折(`turnTarget` 限定於前一狀態之根,或 `eventFlags` 加 `eventWithin`);短 = 其後 H 根內之價格碰觸(`touchBalance` 計根數,`touchFirst` 看先觸及哪一側)。真值依資料之終點而定(整段一起分段,資料延長後較早各根之標記亦可能改變):同一份分析之各段須用各自固定終點之資料分段,段末(至少最長之尺度)不評。
2. **簡單基準必比**:新量須在簡單基準之外另有區隔才稱有增量。基準為近 S 期報酬(`baseReturn`)與收盤對 S 期均線(`baseMaRatio`);目標為「無趨勢」者改用以零為中心之 `baseReturnFlat`、`baseMaFlat`(以序列自身之中位折疊之基準於持續之漲勢中失準)。
3. **位階**:任何量用於比較前,一律換成「自身、同日內相位、前 W 日」之滾動位階(w-statistic `rollingRank`,`window` 為 W、`phase` 為日內相位,同值預設取半),不用全樣本之分位。
4. **條件與分級**:條件以位階之門檻或四等分表達:`gradeQuantile(rank, 4)`(四等分之級),或「位階 >= / <= 門檻」之條件之符合數 `gradeCount`,多條件之交集 `gradeCell`。
5. **各級之機率之擬合與評估**:於發現段 `fitGradeProbs(data, nGrade)` 定各級之機率(樣本不足之級退回基本比例);於時間上不重疊之段 `evalGradeProbs(model, data)` 檢核級序(`monotone`)、校準(`calibration`)與 Brier 技巧分數(`skill`)。用「級」不用絕對機率:機率之水準隨期間之基本比例漂移(漲勢期間尤甚)。
6. **區隔力之檢定**(判準先寫、嘗試數如實記):量尺 = 位階對目標之 AUC − 0.5(`rocAuc`,同值取半),多標的取平均;對簡單基準之增量 = 先扣除分數之位階對基準之位階之線性關係(取殘差),再以基準之位階分層(例如十等分;`gradeQuantile`),於各層內算殘差對目標之 AUC − 0.5,依層內正負樣本數之乘積加權平均;對照 = 結果序列於段內循環位移(`makeShifts`、`shiftAuc`;位移取每日根數之倍數以保留日內相位,多標的同一位移)與無訊號之合成資料(以 `flipFlags`、`flipBars` 作價格之保漂移重抽;或與實際分數同結構之合成分數),取較嚴者;同時試多格者做族內校正(`familyMaxZ`);單尾 p(`oneTailP`)。
7. **穩定等級**:各段之方向與是否通過交給 `stabilityLevel(segments)`(三段 / 兩段 / 線索 / 不收;方向相反之通過段即否定)。
8. **目錄之一條**:`makeEntry({ id, condition, horizon, target, segments, overlaps, limits })` 凍結一條(條件、期限、目標、各段之機率與涵蓋率、穩定等級、已知之重疊與限制)。

```alias
import WTradeTrend from 'w-trade-trend'
import WStatistic from 'w-statistic'

let W = WTradeTrend
let { rollingRank, gradeQuantile, fitGradeProbs, evalGradeProbs } = WStatistic

//①真值與目標: 日線收盤之對數 ⇒ 分段(尺度 7 日) ⇒ 4 小時線各根之狀態; 目標 = 當下屬無趨勢(狀態為 0)
let g = W.groupRuns(dayKeys)
let seg = W.trendSegments(logClose, 7, { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 })
let state = W.trendStates(seg, { firstIndex: g.first, n: dayKeys.length })
let label = state.map((s) => (Number.isFinite(s) ? (s === 0 ? 1 : 0) : NaN))

//②條件之量 x(與各根對齊; 例: w-data-trade 之 calcLinFit(回傳 Promise)之 '7day' 之 rsq 依 time 對位)之位階 ⇒ 四等分之級(級愈高 = 位階愈低 = 直線配適愈差, 愈可能無趨勢)
let phase = dayKeys.map((_, i) => i % 6)
let rank = rollingRank(x, { window: 180, phase })
let grade = gradeQuantile(rank, 4, { reverse: true })

//③發現段 [a0, a1) 定各級之機率; 時間上不重疊之確認段 [b0, b1) 檢核(級序、校準、Brier 技巧分數)
let model = fitGradeProbs([{ grade, label, lo: a0, hi: a1 }], 4)
let ev = evalGradeProbs(model, [{ grade, label, lo: b0, hi: b1 }])
console.log(ev.monotone, ev.calibration, ev.skill)
```

### 二、已檢定之條件(供參考之實例)

下列為三種驗證情境與其下之條件;各條之括號內指明其所屬情境。除另有說明,位階皆為「自身、同日內相位、前 180 日」之滾動位階(同值與門檻等號之口徑見本節末之〈共同之限制〉),真值趨勢之標註皆為 `trendSegments(y, S, { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 })`(`y` 為日線收盤(日界取 UTC+8)之對數,S 為 7 日或 14 日;3 日尺度幾乎不可推估而未收),各根之狀態以 `trendStates`、轉折以 `turningPoints` 取得(4 小時線以各日第一根對位)。

**情境甲(趨勢之長期條件;4 小時線)**
- 標的:兩個大型加密貨幣(以穩定幣計價之現貨);兩者同屬一市場、走勢相關,獨立性有限。
- 期間:發現段、時間上不重疊之確認段、更早之前段(三段);各級之機率由發現段所定,後兩段為樣本外。
- 評估:位階分級後各級之實際比例之級序、機率與實際比例之校準、Brier 技巧分數;區隔力以 AUC − 0.5 與對照(循環位移、無訊號之合成)判定。本情境之條件本身即簡單基準(收盤對均線)或其門檻化與組合,屬描述其與目標之關係,不是對簡單基準之增量(增量之檢定用於情境乙之新量)。

**情境乙(無趨勢之條件;4 小時線與日線)**
- 標的:加密貨幣(以穩定幣計價之現貨)之數十個標的;確認段另含未參與設計之標的,前段亦為多標的。
- 期間:發現段、時間上不重疊之確認段、更早之前段(三段)。
- 目標:當下屬 7 日尺度之無趨勢(`trendStates` 為 0);簡單基準為以零為中心之 `baseMaFlat`、`baseReturnFlat`。
- 評估:位階對目標之 AUC − 0.5;對簡單基準之增量(扣除基準之位階後,以基準之位階分層之層內 AUC − 0.5 之加權平均);對照 = 循環位移與無訊號之合成資料,取較嚴者;確認段與前段以同一判準原樣重驗(前段至少須同號,另達顯著者稱三段);三段各級之實際比例之級序皆遞增,並檢核校準與 Brier 技巧分數。

**情境丙(短期之價格碰觸條件;4 小時線)**
- 標的:同情境甲(兩個大型加密貨幣)。
- 期間:發現段、確認段、更早之前段(三段;另有一次更晚之樣本外期間之重驗,結果見各條之限制,不在本節之等級內)。
- 目標:其後 H 根(2 根或 6 根)中,觸及 收 ×(1 + σ) 之根數比例與觸及 收 ×(1 − σ) 之根數比例之差(順向 − 逆向;σ = 近 42 根之平均 (高 − 低) ÷ 收,`touchBalance` 之 `up`、`down`);一律減去全部之根之同一量(`shiftMeanDiff`)。
- 評估:循環位移之對照(位移取每日根數之倍數,多標的同一位移),單尾 p。

**長期之條件**

1. **收盤對 S 日均線之位階之四等分 ⇒ 當下之趨勢**(情境甲)
   - 條件:收盤對 S 日均線之差(`baseMaRatio(close, S × 6)`)之位階,四等分;目標為漲勢者以高位階為有利,目標為跌勢者以低位階為有利;S 取目標之尺度。
   - 目標:當下屬 14 日跌勢、當下屬 7 日漲勢、當下屬 7 日跌勢(各為一個目標)。
   - 證據:三段成立。同一條件對 14 日漲勢只到兩段,不列。
   - 已知之限制:漲勢之機率水準隨期間之基本比例漂移(用級不用絕對機率;以近期行情水準校正反而更差);3 日尺度幾乎不可推估;換了真值之尺度或標註參數即須重驗。

2. **近 42 根(7 日)4 小時對數收盤之直線配適之決定係數低 ⇒ 無趨勢**(情境乙;4 小時線)
   - 條件:近 42 根對數收盤對序號之最小平方直線之決定係數(w-data-trade 之 `calcLinFit` 之期別 `'7day'` 之 `rsq`)之位階,四等分;決定係數愈低愈可能無趨勢。
   - 目標:當下屬 7 日尺度之無趨勢。
   - 證據:三段成立(含未參與設計之標的);且對既有之效率比(w-data-trade 之 `calcMomz` 之 `er`,期別 `'7day'`、同為 42 根,與決定係數同窗長)另有增量:決定係數對效率比以前 180 日之滾動線性迴歸取殘差,殘差較低者仍較常處於無趨勢(三段皆通過)。
   - 已知之限制:增量集中於收盤接近 7 日均線之根(在收盤離均線最近之四分之一層內,決定係數低之一半對高之一半有區隔;離均線最遠之層內無增量);單獨使用之區隔力不強(各級之機率之差有限),宜作為條件之一;與「收盤對均線」有重疊;14 日尺度之 4 小時線版只到線索;換了週期(4 小時線之 42 根為 7 日,日線為 7 根)或真值之尺度即須重驗。

3. **近 7 日日線對數收盤之直線配適之決定係數低 ⇒ 無趨勢**(情境乙;日線)
   - 條件:近 7 根日線對數收盤之直線配適之決定係數(`calcLinFit` 以 `opt.kp: { '7day': 7 }` 自訂之 `rsq`)之位階,四等分。
   - 目標:當下屬 7 日尺度之無趨勢。
   - 證據:三段成立;且對既有之效率比(w-data-trade 之 `calcMomz` 之 `er`,6 日)另有增量(在效率比之位階之同一四分之一層內,決定係數低之一半對高之一半之目標比例差於三段皆為正,惟設計段中效率比最高之層之增量甚小);決定係數對效率比(6 日)以前 180 日之滾動線性迴歸取殘差,殘差較低者亦較常處於無趨勢(三段皆通過;與上一句為同一問題之另一種檢定,不是獨立之新證據)。
   - 已知之限制:與效率比之位階相關偏高,不是互相獨立之量;與 4 小時線之版本為同一構造之兩個週期,分數不直接比較;限制同上(收盤接近均線時才有增量、宜作為條件之一)。

**短期之條件**(皆為情境丙;H 為其後之根數)

4. **近 3 根報酬之位階極低(急跌)⇒ 其後 2 根向下碰觸較多**:條件 = `baseReturn(close, 3)` 之位階 <= 0.2;目標 = 其後 2 根「觸及下方」減「觸及上方」之差為正;證據:三段成立。限制:下行之續行只及 2 根(6 根之期限未成立);在後來之一段跌勢期間之重驗中更強,依行情而定,換行情後須重驗。
5. **兩個標的於同一根皆急跌 ⇒ 各自其後 2 根向下碰觸較多**:條件 = 兩個標的於同一根皆符合條件 4(各以自身之位階判定);目標同條件 4;證據:三段成立。限制:涵蓋之根少於單一標的之條件 4。
6. **近 3 根報酬之位階極高(急漲)⇒ 其後 2 根向上碰觸較多**:條件 = `baseReturn(close, 3)` 之位階 >= 0.8;目標 = 其後 2 根「觸及上方」減「觸及下方」之差為正;證據:三段成立。限制:做多側之條件於後來之一段跌勢期間不成立,屬依行情而定,只於漲勢期間成立。
7. **兩個標的於同一根皆急漲 ⇒ 各自其後 2 根與 6 根向上碰觸較多**:條件 = 兩個標的於同一根皆符合條件 6;目標 = 其後 2 根與其後 6 根各為一個目標;證據:三段成立;限制同條件 6。
8. **大方向為漲(收盤對 14 日均線之位階於最高四分之一)⇒ 其後 6 根向上碰觸較多**:條件 = `baseMaRatio(close, 14 × 6)` 之位階 >= 0.75;目標 = 其後 6 根「觸及上方」減「觸及下方」之差為正;證據:三段成立;限制同條件 6。

**共同之限制**:上列證據取得時之位階之同值與門檻之等號之口徑,與 w-statistic 之預設(位階同值取半、門檻含等號以容差判定)可能略異;以預設重算時,涵蓋率與各級之機率略有不同,結論須以使用方自己之重算為準。

### 三、換標的或換真值時要重驗之項目(檢查清單)

- [ ] 真值之標註:`trendSegments` 之尺度 S、`q`、`minSlope`、`minR2` 是否沿用?換了者,目標(漲勢、跌勢、無趨勢、轉折)全部重新標記,條件與基準須全部重驗;日界、週期與 `firstIndex` 之對位是否仍正確(各日之根數、缺根)。
- [ ] 真值之終點:各段之真值是否由各自固定終點之資料分段、段末是否捨去(至少最長尺度加緩衝);新增資料後較早各根之標記可能改變,不得拿舊之機率直接配新之標記。
- [ ] 標的:市場、資產類別、流動性、交易時段(24 小時或有休市)是否相同?日內相位(每日根數)與位階之窗長是否仍合用?確認段是否含未參與設計之標的?標的之間之相關是否使有效樣本遠少於標的數?
- [ ] 週期與期別:同一量在不同週期之窗長是否等價(例:4 小時線 42 根與日線 7 根皆為 7 日,但雜訊不同);兩者不直接比較分數。
- [ ] 期間:是否有時間上不重疊之確認段與更早之前段?各段之行情(漲、跌、盤整)之基本比例是否差異甚大?條件是否只在某種行情成立(如做多側之短期條件)?
- [ ] 簡單基準:是否扣除近 S 期報酬與收盤對 S 期均線(目標為無趨勢者用以零為中心之基準)?層內是否仍有區隔?
- [ ] 對照:是否以循環位移(位移取每日根數之倍數)與無訊號之合成資料雙重對照並取較嚴者?循環位移要求分數與目標至少一側之持續長度遠短於段長,否則須以同結構之無訊號資料模擬校準;同時試多格者是否做族內校正?
- [ ] 判準先寫:主要統計量、門檻、族之範圍、分段、通過之定義是否在計算前寫定?嘗試之次數是否如實記?各段是否只依判準判一次?
- [ ] 機率:各級之機率是否以自己之發現段重新擬合(`fitGradeProbs`)?格內樣本不足者是否退回基本比例?是否以「級」而非絕對機率使用?
- [ ] 口徑:位階之同值(`ties`)與門檻之等號是否與證據取得時一致?不一致時重算涵蓋率與各級之機率。

## Tests

`npm test`(`test/unit-*.test.mjs`;合成資料,不連網、不讀外部資料)。`trendSegments` 以移入前之參考實作之凍結副本(`test/tools/trendSegOrig.mjs`)對照非退化輸入之切法與方向,以兩趟法之直接回歸與窮舉切法(`test/tools/refTrend.mjs`)為獨立參考解;`unit-causal` 驗特徵類函數只用當根及其以前之資料;`unit-integration` 驗本套件之輸出交給 w-statistic 之接縫。
