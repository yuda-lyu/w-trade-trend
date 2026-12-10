# 規則帳本分冊:函數歸屬之對應表(A2)

原型(使用端之提案,Gitea #274;未發布)之 50 個匯出 → 本套件(28)、不匯出之內部組件(5)、w-statistic(17).索引見`rulebook.md` A2.

共通之差異(本套件與 w-statistic 皆同):
- **輸出一律為一般陣列**(原型為 Float64Array / Uint8Array / Int8Array:`subarray`、`instanceof Float64Array` 須改).
- 數值序列之非有效數字(`null`、`undefined`、標記字串、`NaN`、`±Infinity`、布林、物件)為缺值`NaN`、保留位置(原型拒收,只收`NaN`);數字字串可(原型拒收).
- 調校值之 opt 鍵給了而非預期改用預設(`opt.debug`時警告),原型為拋錯;只有調校值之函數不再拒非一般物件之 opt.
- 訊息為 V19 格式,陣列之元素帶索引(如`invalid flags[3]: must be 0 or 1`),物件之欄帶鍵名.

## 一、本套件(28)

| 原型 | 本套件 | 簽名與行為之差異 |
|---|---|---|
| `trendSegments(y, avgLen, opt)` | 同 | 原型不檢輸入(遇 NaN 回單一段、`opt = null` 拋 TypeError);現檢測:y 至少 2 元素、有效值至少 2 個,avgLen 為正整數(原型收 >= 1 之實數);缺值不計入回歸;常數與相對於量級 1e-12 以下之變動為無趨勢(chg、slope 記 0,ya = yb = 兩端之中點;F15);segs 增`n`(有效點數);`dir`、`line`、`vals`為一般陣列;切法改由 w-statistic(非退化輸入之切法與方向相同,sse 等數值末位可不同);q、minSlope、minR2、minLen 為調校值,`lambda`為嚴格鍵 |
| `trendOf(y, scale, opt)` | 同(`trendSegments`之別名) | 原型拒 NaN、opt 鍵一律嚴格;現同`trendSegments`(缺值可;門檻與段長為調校值、`lambda`嚴格);訊息稱`avgLen`(原`scale`) |
| `TURN_TYPES` | 同 | — |
| `trendStates(seg, opt)` | 同 | 一般陣列;不要求 segs 之`sse`;訊息帶索引(`seg.segs[i].a`…);`firstIndex`、`n`收數字字串;新增(相容)嚴格鍵`lastIndex`(對映到粗點之最後一根,與`firstIndex`擇一,見帳本 T2) |
| `turningPoints(seg, opt)` | 同 | 同上(回傳之形狀不變);同樣新增`lastIndex` |
| `eventFlags(n, positions)` | 同 | 一般陣列(原 Uint8Array);訊息`invalid positions[i]: …` |
| `groupRuns(keys)` | 同 | 訊息帶索引 |
| `KINDS` | 同 | — |
| `spread3(values)` | 同 | 含缺值 ⇒ `[NaN, NaN, NaN]`(原拒收);空陣列訊息改;中點之和溢位時以半值相加 |
| `spreadOhlc(open, high, low, close)` | 同 | 收數字字串;**高 < 低即拒**(F21③;訊息`invalid high: must be greater than or equal to low`) |
| `spreadRecent(times, srcTimes, srcValues, opt)` | 同 | 時刻之元素訊息帶索引;srcValues 之無效元素為缺值;`count`為調校值;`maxAge`為嚴格鍵(收數字字串) |
| `normValue(x, opt)` | 同 | `window`為調校值;`signed`為嚴格鍵;全距溢位時仍正確 |
| `normMaxAbs`、`speed`、`accel`(x, opt) | 同 | `window`為調校值;速度、加速度之逐根差溢位時仍正確 |
| `turnRate(x, opt)` | 同 | `n`為調校值(n < 3 改用預設 12,原拒收) |
| `spreadColumns(name, rows, opt)` | 同 | 列之訊息帶索引;列之無效元素為缺值;`values`為一般陣列 |
| `buildAxes(columns, opt)` | 同 | 欄之訊息帶索引與鍵名;`window`、`turnN`為調校值;`kinds`為嚴格鍵(元素訊息帶索引) |
| `twoSegmentRate(axes, opt)` | 同 | `n`、`m`為調校值;`dirAxis`為嚴格鍵(收數字字串);段平均以補償加總、距離以縮放後補償加總(不溢位;軸數不限);sign 不為 −0 |
| `eventWithin(flags, horizon)` | 同 | 一般陣列;旗標收`'0'`、`'1'`;訊息帶索引 |
| `touchBalance(bars, horizon, opt)` | 同 | 無效元素為缺值;收 ≤ 0、高 < 低之訊息帶索引;`volWindow`為調校值;`direction`為嚴格鍵(其非有效數字為缺值);σ 逐窗平均(F21②);觸及改以「(高 − 收)÷ 收 ≥ σ」判定(原「高 ≥ 收 ×(1 + σ)」於近界與 σ 極小時誤判;結果於界上之根可不同);net 不為 −0 |
| `baseReturn(close, window)`、`baseMaRatio(close, window)` | 同 | 一般陣列;close 之無效元素為缺值、≤ 0 拒收(帶索引);均線逐窗補償加總 |
| `LEVELS`、`HORIZON_KINDS`、`USES` | 同 | — |
| `stabilityLevel(segments)` | 同 | **F5**:方向相反之通過段 ⇒ none;corr 只認發現段之族內校正;回傳增`conflict` |
| `makeEntry(fields)` | 同 | 回傳增`conflict`;等級同上;欄位讀取拋錯以固定訊息;機率之非有效數字為缺值、`bars`收數字字串 |

## 二、不匯出之內部組件(5)

| 原型 | 改用 |
|---|---|
| `prefix(y)`、`fitRange(P, a, b)` | w-statistic `segmentKnots(...).segs[s]`之`{ a, b, n, slope, ya, yb, sse, sst }`(原單位;sse <= 1e-14·sst 者為 0) |
| `segmentKnots(y, minLen, lambda)` | w-statistic `segmentKnots(y, minLen, { lambda })`(lambda 改放 opt,調校值;回傳加`segs`;缺值點不計) |
| `segmentKnotsAvg(y, avgLen, minLen)` | w-statistic `segmentKnotsAvg(y, avgLen, minLen)`(回傳加`segs`) |
| `polyFit(y, knots)` | w-statistic `regLinearSpline(y, knots)`(秩不足回全 NaN;knots 檢測) |

## 三、w-statistic(17;差異之細節見 w-statistic 之 README 與其帳本 R6～R12)

| 原型 | w-statistic | 簽名與行為之差異 |
|---|---|---|
| `auc(score, label, opt)` | `rocAuc(score, label, opt)` | 同 opt(`lo`、`hi`、`mask`);label 之有效數字非 0 / 1 拋錯並帶索引 |
| `shiftCapacity(span, opt)` | 同 | margin 預設 10 → **0**;可用數 = m − 1 − 2·margin |
| `makeShifts(span, opt)` | 同 | margin 預設 0;不重複、由小至大、count ≥ 可用數時窮舉 |
| `shiftAuc(series, shifts, opt)`、`shiftMeanDiff(series, shifts, opt)` | 同 | series 可加`phase`(須給`opt.step`);拒重複位移;回傳加`shifts`、`nShift`、`nMissing`、`pMin`;不可算之對照計為不利 |
| `familyMaxZ(cells, opt)` | 同 | cells 讀`{ v, nul, shifts }`(原讀 z、mean、sd);對稱標準化;回傳加`z`;shifts 須逐一相同 |
| `oneTailP(res, sign)` | 同 | p 欄收數字字串、缺值回 NaN |
| `trimRange(lo, hi, opt)` | 同 | 給 phase 時檢段內相位連續 |
| `rollingRank(values, opt)` | 同 | **ties 預設 'half'**(原 strict);`window`為調校值 |
| `strataOf(rank, k)` | `gradeQuantile(rank, k)` | 同式 |
| `rollingCorr`、`rollingCorrMean` | 同 | 判零只認全同;`window`為調校值 |
| `gradeQuantile`、`gradeCount`、`gradeCell`、`fitGradeProbs` | 同 | k <= 1e6;乘積須為安全整數;`minCount`為調校值 |
| `evalGradeProbs(model, data)` | 同 | 回傳加`climate`、`uncertainty`、`skillClim`、`reliability`、`resolution` |
