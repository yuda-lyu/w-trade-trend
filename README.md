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
| 真值趨勢(事後之標準答案) | `trendSegments(y, avgLen, opt)`、`trendOf`(別名)、`trendStates(seg, opt)`、`turningPoints(seg, opt)`、`eventFlags(n, positions)`、`TURN_TYPES` | 分段線性真值(切法由 w-statistic `segmentKnotsAvg`/`segmentKnots`/`regLinearSpline` 計算);各根之狀態;六種轉折(A1～A3、B1～B3)。真值用到未來之資料,只作標準答案 |
| 序列之輔助 | `groupRuns(keys)` | 連續相同之鍵分組(例:各日之第一根) |
| 建軸 | `spread3`、`spreadOhlc`、`spreadRecent`、`normValue`、`normMaxAbs`、`speed`、`accel`、`turnRate`、`spreadColumns`、`buildAxes`、`KINDS` | 三種展開 × 四種型態;只用當根及其以前 |
| 雙段之變化率 | `twoSegmentRate(axes, opt)` | 後段與前段之各軸平均之歐氏距離 |
| 目標 | `eventWithin(flags, horizon)`、`touchBalance(bars, horizon, opt)` | 其後 H 根內有事件;其後之價格碰觸 |
| 簡單基準 | `baseReturn(close, window)`、`baseMaRatio(close, window)` | 近 S 期報酬;收盤對 S 期均線 |
| 條件目錄 | `stabilityLevel(segments)`、`makeEntry(fields)`、`LEVELS`、`HORIZON_KINDS`、`USES` | 穩定等級(發現段須通過且經族內校正;方向相反之通過段 ⇒ none、`conflict: true`);目錄之一條 |

**一般統計歸 w-statistic,本套件不轉匯出**:AUC(`rocAuc`)、滾動位階(`rollingRank`)、滾動相關(`rollingCorr`、`rollingCorrMean`)、段之對齊(`trimRange`)、循環位移之檢驗(`shiftCapacity`、`makeShifts`、`shiftAuc`、`shiftMeanDiff`)、族內校正(`familyMaxZ`)、單尾 p(`oneTailP`)、分級與機率函數(`gradeQuantile`、`gradeCount`、`gradeCell`、`fitGradeProbs`、`evalGradeProbs`)、分段線性回歸(`segmentKnots`、`segmentKnotsAvg`、`regLinearSpline`)請自 w-statistic 匯入。

## Parameters

- **一般參數**必給,無效即拋錯;訊息為 `invalid <名稱>: must be <描述>`,陣列之元素帶索引(如 `invalid flags[3]: must be 0 or 1`),不含傳入之值。
- **數值序列**之非有效數字(`null`、`undefined`、標記字串、`NaN`、`±Infinity`、布林、物件)視為缺值 `NaN`、保留位置,不使入口失敗;數字字串可(轉換後使用)。
- **事件旗標、位置、時刻、段之結構**之元素無效即拋錯(帶索引;整數欄以 wsemi `iseint` 判定);收盤之有效數字須 > 0、方向須為 −1、0、1,否則拋錯。
- **opt** 各鍵分兩類:
  - 調校值(`window`、`turnN`、`n`、`m`、`count`、`volWindow`、`q`、`minSlope`、`minR2`、`minLen`):給了而非預期者改用預設,`opt.debug` 為 `true` 時警告(交 `opt.funLog`,否則 `console.warn`)。
  - 嚴格鍵(決定對齊、樣本集合、口徑、模式之 `firstIndex`、`n`〔`trendStates`〕、`maxAge`、`signed`、`signedMid`、`labels`、`kinds`、`dirAxis`、`direction`、`lambda`):給了而無效即拋錯;有嚴格鍵之函數於 opt 給了而非一般物件時拋 `invalid opt: must be a readable object`,只有調校值之函數則視為未給;嚴格鍵先於調校值讀取。
- **輸出**一律為一般陣列(缺值為 `NaN`;不含 −0)。
- 數值計算:視窗之平均以 2 之冪縮放後以 simple-statistics 之 `sum`(經 w-statistic 之 `simpleStatistics`)補償加總;距離以最大絕對值縮放後補償加總;極大、極小之量級不溢位(平方量 `sse` 於原單位之限制見 `trendSegments` 之說明)。

## Tests

`npm test`(`test/unit-*.test.mjs`;合成資料,不連網、不讀外部資料)。`trendSegments` 以移入前之參考實作之凍結副本(`test/tools/trendSegOrig.mjs`)對照非退化輸入之切法與方向,以兩趟法之直接回歸與窮舉切法(`test/tools/refTrend.mjs`)為獨立參考解;`unit-causal` 驗特徵類函數只用當根及其以前之資料;`unit-integration` 驗本套件之輸出交給 w-statistic 之接縫。
