# w-trade-trend
評估趨勢與轉折之方法庫(真值、建軸、目標、條件目錄;檢驗與分級機率見 w-statistic)。

A method library for evaluating trends and turning points of price series: truth trends, axes, targets and condition catalogs. Tests and graded probabilities are provided by [w-statistic](https://github.com/yuda-lyu/w-statistic).

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-trade-trend.svg?style=flat)](https://npmjs.org/package/w-trade-trend) 
[![license](https://img.shields.io/npm/l/w-trade-trend.svg?style=flat)](https://npmjs.org/package/w-trade-trend) 
[![npm download](https://img.shields.io/npm/dt/w-trade-trend.svg)](https://npmjs.org/package/w-trade-trend) 
[![npm download](https://img.shields.io/npm/dm/w-trade-trend.svg)](https://npmjs.org/package/w-trade-trend) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-trade-trend.svg)](https://www.jsdelivr.com/package/npm/w-trade-trend)

## 定位
交易趨勢與轉折之評估方法庫(真值、建軸、目標、條件目錄)

## 何時用 / 不適用
- 適用:對價格序列求事後之「真值趨勢」(分段線性)與六種轉折,作為研究時之標準答案
- 適用:把開高低收等序列展開成特徵軸(值、速度、加速度、轉向率),並建立「其後 H 根內有某轉折」或「其後先觸及上方或下方」之目標
- 適用:以簡單基準(近 S 期報酬、收盤對均線)比較新量,再把檢定結果整理成附穩定等級之條件目錄
- 適用:把自備之分數(正為看漲、負為看跌)以歷史資料定成各級之表,當下查得方向、先達幾倍止損距離之機率、平均結果與所需根數;已自行估得漂移(每根之期望漲跌)與波動者,直接換算同樣各量;其後之波動可由近期長短視窗之波動推估,其後數根內之最高、最低會到多遠再由波動推估,用以定目標與止損之距離(皆只有大小,不含方向);波動有固定日曆節奏(如一週內各時段)者,以高低幅與「接下來是哪幾格」推估波動;由同一時間軸之兩條收盤,可算出「其後哪一條可能較強」之讀數,再以自己之歷史資料核對並換成幅度;漲跌只與剛好 k 根以前那一根有關者(如隔一天之同一時段),以自備之資料定斜率、推估下一根之預期漲跌
- 不適用:AUC、滾動位階、循環位移之檢定、族內校正與分級機率之擬合請用 w-statistic;技術指標之計算請用 w-data-trade
- 不適用:即時預測或下單訊號(真值用到未來之資料,只作標準答案;`estimateMove` 只查使用端自己定出之表,`estimateVol`、`estimateRhythmVol`、`estimateExcursion`、`estimateLagMove` 只代入使用端自己定出之式、倍數與斜率,`driftMove` 只換算使用端自己估得之漂移,`pairLead` 只依定義算出讀數,其規律是否成立未經本套件檢定;本套件不附任何係數、倍數、機率或經檢定之分數);策略之回測請用 w-trade-backtest

## API 一覽
<!-- wpt:api:start files=WTradeTrend.mjs -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| trendSegments | y, avgLen, [opt], [opt.q], [opt.minSlope], [opt.minR2], [opt.minLen], [opt.lambda], [opt.debug], [opt.funLog] | 計算某尺度之分段線性真值趨勢(事後之標準答案) |
| trendOf | y, scale, [opt] | 計算某尺度之分段線性真值趨勢(trendSegments之別名) |
| trendStates | seg, [opt], [opt.firstIndex], [opt.lastIndex], [opt.n] | 計算各根之真值狀態 |
| turningPoints | seg, [opt], [opt.firstIndex], [opt.lastIndex] | 計算六種轉折之位置 |
| eventFlags | n, positions | 事件位置轉為逐根旗標 |
| turnTarget | seg, turn, horizon, [opt], [opt.firstIndex], [opt.lastIndex], [opt.n] | 計算某種轉折之目標(限定於其前一狀態之根) |
| groupRuns | keys | 連續相同之鍵分組 |
| spread3 | values | 由一根之內之序列計算三種展開 |
| spreadOhlc | open, high, low, close | 以開高低收計算三種展開 |
| spreadRecent | times, srcTimes, srcValues, [opt], [opt.count], [opt.maxAge], [opt.debug], [opt.funLog] | 低頻或延後公布之量之三種展開 |
| normValue | x, [opt], [opt.window], [opt.signed], [opt.debug], [opt.funLog] | 計算近N根正規化之值 |
| normMaxAbs | x, [opt], [opt.window], [opt.debug], [opt.funLog] | 以近N根之最大絕對值正規化 |
| speed | value, [opt], [opt.window], [opt.debug], [opt.funLog] | 計算速度 |
| accel | value, [opt], [opt.window], [opt.debug], [opt.funLog] | 計算加速度 |
| turnRate | x, [opt], [opt.n], [opt.debug], [opt.funLog] | 計算轉向率(波動頻率) |
| spreadColumns | name, rows, [opt], [opt.signedMid], [opt.labels] | 把逐根之展開拆成三條原始量之欄 |
| buildAxes | columns, [opt], [opt.window], [opt.turnN], [opt.kinds], [opt.debug], [opt.funLog] | 由原始量之欄建立軸集合 |
| twoSegmentRate | axes, [opt], [opt.n], [opt.m], [opt.dirAxis], [opt.debug], [opt.funLog] | 計算雙段之變化率 |
| eventWithin | flags, horizon | 計算其後H根內有事件之旗標 |
| touchBalance | bars, horizon, [opt], [opt.volWindow], [opt.direction], [opt.debug], [opt.funLog] | 計算其後之價格碰觸 |
| touchFirst | bars, horizon, [opt], [opt.volWindow], [opt.debug], [opt.funLog] | 計算其後之價格先觸及哪一側(短期目標) |
| touchReward | bars, side, stop, horizon, [opt], [opt.multiples] | 計算給定方向與止損距離時，其後之價格先達各倍數之止損距離或先碰止損(方向加幅度之目標) |
| fitMove | data, [opt], [opt.edges], [opt.minCount] | 以一段資料定各級分數之方向與幅度之表(各級先達各倍數止損距離之比例、結果之平均與所需根數) |
| estimateMove | model, score | 由當下之分數推估方向、幅度、機率與所需根數(查fitMove所定之表) |
| driftMove | drift, vol, stop, [opt], [opt.multiples], [opt.decay] | 由漂移(每根之期望漲跌)與波動換算方向、先達各倍數止損距離之機率、結果之平均與所需根數 |
| fitVol | data, windows, horizon, [opt], [opt.minLongest] | 以一段資料定波動之推估式：由近期各視窗之波動，推估其後數根之平均波動 |
| estimateVol | model, close | 由收盤推估各根其後之波動(代入fitVol所定之式) |
| fitExcursion | data, probs | 以一段資料定「其後數根內最高、最低會到多遠」之倍數：各機會對應幾倍之「每根波動 × √根數」 |
| estimateExcursion | model, vol, horizon | 由當下之波動推估其後數根內最高、最低會到多遠(代入fitExcursion所定之倍數) |
| fitRhythm | data, period, scaleWindow | 以一段資料定一個週期內各格之相對波動(日曆節奏之形狀；供fitRhythmVol用) |
| fitRhythmVol | data, rhythm, windows, cycles, horizon, [opt], [opt.depthWindow], [opt.minDepth], [opt.minCycles] | 以一段資料定知道日曆節奏之波動推估式：由近期之高低幅與「接下來是哪幾格」推估其後數根之波動尺度 |
| estimateRhythmVol | model, bars | 由高低收推估各根其後之波動尺度(代入fitRhythmVol所定之式) |
| pairLead | closeA, closeB, window, leads, places, [opt], [opt.minShare], [opt.clip] | 兩條價格序列之相對強弱之讀數：「近期誰領先」乘上「兩條目前在各自近期高低之間之位置」 |
| fitLagMove | data, lag, scaleWindow, [opt], [opt.cap] | 以一段資料定「剛好相隔lag根」之漲跌關係：下一根之標準化漲跌對lag根以前那一根者之斜率 |
| estimateLagMove | model, close | 由收盤推估各根之下一根之預期對數漲跌(代入fitLagMove所定之斜率) |
| baseReturn | close, window | 計算簡單基準一：近S期報酬 |
| baseMaRatio | close, window | 計算簡單基準二：收盤對S期均線 |
| baseReturnFlat | close, window | 計算無趨勢目標之簡單基準：近S期報酬(baseReturn)之以零為中心之偏離 |
| baseMaFlat | close, window | 計算無趨勢目標之簡單基準：收盤對S期均線(baseMaRatio)之以零為中心之偏離 |
| stabilityLevel | segments | 判定條件之穩定等級 |
| makeEntry | fields, fields.id, fields.condition, [fields.code], fields.horizon, fields.target, [fields.use], fields.segments, [fields.overlaps], [fields.limits] | 建立條件目錄之一條 |
| flipFlags | n, [opt], [opt.seed], [opt.rng] | 產生可播種之反號旗標(供flipBars用) |
| flipBars | bars, flags, [opt], [opt.mu] | 保漂移之正負號重抽(價格序列之對照) |

<!-- wpt:api:end -->

## Installation

### Using npm(ES6 module):
```alias
npm i w-trade-trend
```

## 用法
合成之日線資料,不讀檔、不連網:
```js
import WTradeTrend from 'w-trade-trend'

let W = WTradeTrend

//合成之日線收盤之對數: 前 60 日漲、後 60 日跌
let logClose = Array.from({ length: 120 }, (v, i) => Math.log(100) + 0.004 * (i < 60 ? i : 120 - i))

//真值趨勢: 分段線性(平均段長約 20 日); 各段含 a(起點)、b(終點)、dir(1 漲 | -1 跌 | 0 無趨勢)等欄
let seg = W.trendSegments(logClose, 20, { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 })
console.log(seg.segs.map((s) => `${s.a}-${s.b}:${s.dir}`).join(' '))
// => 0-60:1 60-119:-1

//轉折: 六種(A1~A3、B1~B3; B2 為漲轉跌), 各為位置陣列
console.log(JSON.stringify(W.turningPoints(seg)))
// => {"A1":[],"A2":[],"A3":[],"B1":[],"B2":[60],"B3":[]}

//目標: 其後 18 日內有 B2 者為 1(只計當日為漲勢且其後夠 18 日者)
let tt = W.turnTarget(seg, 'B2', 18)
console.log(tt.label.filter((v) => v === 1).length)
// => 18

//建軸: 開高低收之三種展開 × 四種型態(值、速度、加速度、轉向率)
let rows = logClose.map((v) => W.spreadOhlc(Math.exp(v), Math.exp(v) * 1.01, Math.exp(v) * 0.99, Math.exp(v)))
let axes = W.buildAxes(W.spreadColumns('price', rows), { window: 30 })
console.log(axes.length, axes.slice(0, 2).map((a) => a.name))
// => 12 [ 'price|delta|value', 'price|range|value' ]
```

### 由漂移與波動換算(`driftMove`)
已知每根之期望漲跌(漂移)與波動時,不必定表,直接換算任意止損距離與倍數之方向、機率、平均結果與根數:
```js
import WTradeTrend from 'w-trade-trend'

let W = WTradeTrend

//三個輸入皆為對收盤之比例(0.01 為 1%), 漂移與波動須為同一種根(此處為日線之一根)之值, 不是年化值
let close = 250
let drift = -0.003 //每根平均跌 0.3%
let vol = 0.02 //每根報酬之標準差 2%
let stop = 0.05 //止損距離 5%

//方向(-1 看跌); 其後四者各為 1 倍、2 倍止損距離之目標
let e = W.driftMove(drift, vol, stop, { multiples: [1, 2] })
console.log(e.side)
// => -1
console.log(e.reach.map((v) => v.toFixed(3)), e.stop.map((v) => v.toFixed(3))) //先達目標、先碰止損之機率(和為 1)
// => [ '0.679', '0.590' ] [ '0.321', '0.410' ]
console.log(e.reward.map((v) => v.toFixed(3)), e.bars.map((v) => v.toFixed(2))) //結果之平均(止損距離之倍數)、所需根數之平均
// => [ '0.358', '0.769' ] [ '5.97', '12.82' ]

//換算為價格: 止損價、各倍數之目標價
console.log(close * (1 - e.side * stop), e.multiples.map((m) => close * (1 + e.side * m * stop)))
// => 262.5 [ 237.5, 225 ]

//漂移不消退時, 每根之平均結果恆為漂移(0.003), 換止損距離或倍數皆同
console.log(e.reward.map((v, k) => (v * stop / e.bars[k]).toFixed(6)))
// => [ '0.003000', '0.003000' ]

//漂移會消退者: 每過 6 根降為原來之 1/e
let f = W.driftMove(drift, vol, stop, { multiples: [1, 2], decay: 6 })
console.log(f.reach.map((v) => v.toFixed(3)), f.reward.map((v) => v.toFixed(3)), f.bars.map((v) => v.toFixed(2)))
// => [ '0.598', '0.422' ] [ '0.197', '0.267' ] [ '6.15', '13.32' ]
```

- **回傳**:`side` 為漂移之號(1 看漲、−1 看跌;漂移為 0 或非有效數字者為 0 即不出手,其後四者之元素皆 `NaN`);`reach`、`stop` 為先達目標、先碰止損之機率;`reward` = m × `reach` − `stop`,為結果之平均(以止損距離為單位);`bars` 為所需根數之平均(可為小數)。四者各為倍數之陣列,欄名同 `estimateMove`。
- **前提**:連續時間、每根之波動固定、不限期限、不計成本、不計跳空越過界線之超出。波動相對於止損距離不小時,一根即可能越過界線,與逐根之實際結果有差。以逐根獨立之常態報酬、只看收盤是否越過界線之模擬(漂移為波動之 0.05 倍、倍數 2)為例:止損距離為波動之 1、2、3、10 倍時,實際根數約為換算值之 2.2、1.5、1.3、1.1 倍。
- **每根之平均結果恆為漂移**(漂移不消退時):`reward` × 止損距離 ÷ `bars` = |漂移|,與止損距離、倍數怎麼設無關;兩者只改變機率與輸贏大小之搭配,以及交易次數(成本)。此性質只在上一點之前提下成立,給了 `opt.decay` 即不成立。
- **何時改用別的函數**:有期限,或分數與其後漲跌之關係寫不成漂移者,用 `touchReward`、`fitMove`、`estimateMove`(見〈條件之判定與分級〉〈一〉第 9 點)。能用本函數者,亦須以 `touchReward` 於自己之資料量得之實際比例與根數核對,相符才可採用。
- **本套件不附任何係數**:漂移與波動由使用方只以當根及其以前之資料估計(波動可用下一節之 `fitVol`、`estimateVol`);有沒有漂移由使用方以對照檢定,並於時間上不重疊之資料重驗。漂移估錯則結果全錯。
- **精度與超出範圍者**:不給 `opt.decay` 者四個量皆有相對精度(平均根數小於約 1e-308 者之 `bars`、`reward` 除外,見〈可用之數值範圍〉);給 `opt.decay` 者為數值解,機率之絕對誤差、根數之相對誤差在 1e-6 內,`reward` 只有絕對精度。下列情形不拋錯,只影響該倍數,`side` 仍為漂移之號:①給 `opt.decay` 而漂移極強(|漂移| × (1 + m) × 止損距離 ÷ 波動² 大於 500;消退極慢或極快者除外,見函數說明)、或 m × 止損距離溢位或下溢為 0 者,四個量為 `NaN`;②平均根數大於 1.8e308 者 `bars` 為 `Infinity`,小於 5e-324 者為 0。

### 由近期之波動推估其後之波動(`fitVol`、`estimateVol`)
以自己之歷史收盤定出「近期各視窗之波動 ⇒ 其後數根之平均波動」之式,再代入當下之收盤;所得可作 `driftMove` 之波動,或用以定止損距離:
```js
import WTradeTrend from 'w-trade-trend'

let W = WTradeTrend

//合成之收盤 4,000 根: 波動會聚集(大漲大跌之後多半仍大), 方向隨機
let seed = 1
let rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
let level = 0
let price = 100
let close = Array.from({ length: 4000 }, () => {
    level = 0.97 * level + 0.8 * (rnd() - 0.5)
    price *= Math.exp(0.04 * Math.exp(level) * (rnd() - 0.5))
    return price
})

//定式: 只用前 2,000 根; 由近 5、20、60 根之波動推估其後 10 根之波動
let fit = (windows) => W.fitVol([{ close, lo: 0, hi: 2000 }], windows, 10)
let model = fit([5, 20, 60])
console.log(model.count, model.coefs.map((v) => v.toFixed(2)), model.smear.toFixed(2)) //計入之根數、各視窗之係數、校正之倍數
// => 1930 [ '0.60', '0.10', '0.02' ] 1.68

//代入: 模型可先以 JSON 保存; 各根之值只用當根及其以前之收盤
let vol = W.estimateVol(JSON.parse(JSON.stringify(model)), close)

//比較: 一律於時間上不重疊之其後 2,000 根看是否優於單一視窗
//  損失 = 比值 − ln 比值 − 1 之平均, 比值 = 其後 10 根之實際變異 ÷ 推估變異; 愈小愈好, 0 為完全相符
//  資料有缺值或連續平盤者, 須略去推估為 NaN 與比值為 0 之根, 且各推估只比共同可算之根
let loss = (v) => {
    let sum = 0
    for (let i = 2000; i < 3990; i++) {
        let real = 0
        for (let k = i + 1; k <= i + 10; k++) {
            real += Math.log(close[k] / close[k - 1]) ** 2 / 10
        }
        let q = real / v[i] ** 2
        sum += q - Math.log(q) - 1
    }
    return (sum / 1990).toFixed(3)
}
let recent = (n) => W.estimateVol({ windows: [n], minLongest: n, base: 0, coefs: [1] }, close) //近 n 根之波動, 不作推估(式子見下)
console.log(loss(vol)) //三個視窗
// => 0.638
console.log([5, 20, 60].map((n) => loss(W.estimateVol(fit([n]), close)))) //只用單一視窗定式
// => [ '0.642', '0.833', '1.341' ]
console.log([5, 20, 60].map((n) => loss(recent(n)))) //直接沿用近 n 根之波動
// => [ '1.286', '1.162', '1.739' ]

//交給 driftMove: 不可算之根為 NaN, 先判斷; 漂移 −0.1%、止損距離為波動之 2 倍
let v = vol[close.length - 1]
if (v > 0) {
    let e = W.driftMove(-0.001, v, 2 * v, { multiples: [1, 2] })
    console.log(v.toFixed(4), e.side, e.reach.map((p) => p.toFixed(3)))
    // => 0.0076 -1 [ '0.628', '0.515' ]
}
```

- **式子**:ln V = `base` + Σ `coefs[k]` × ln v(`windows[k]`);v(n) 為近 n 根(含當根)對數漲跌平方之平均(不減平均),V 為其後 `horizon` 根者,`estimateVol` 回傳 √V。它只讀模型之 `windows`、`minLongest`、`base`、`coefs` 四欄,故上例之 `base` 0、`coefs` [1] 即直接取近 n 根之波動。各視窗彼此相關,個別係數可為負,不單獨解讀。
- **輸入**:`close` 為各根之收盤(須 > 0;非有效數字為缺值),定式之各序列與代入時之收盤須為同一種根(例如皆為日線)。`lo`(含)至 `hi`(不含)為定式之範圍,皆必給:`hi` 及其以後之收盤不影響結果,`lo` 以前之收盤可供近期之視窗使用。`horizon` 為其後之根數,取所要推估之期間。各視窗與其後 `horizon` 根皆可算之根才計入,計入之根數不多於視窗之個數加 1 者拋錯。
- **結果之單位**:每根對數漲跌之標準差(0.02 約為 2%),為其後 `horizon` 根平均「每一根」之波動,不是年化值,也不是 `horizon` 根合計之波動;n 根合計者約為其 √n 倍(各根漲跌不相關時)。
- **交給 `driftMove`**:可直接作其 `vol`(為 `NaN` 者除外)。兩者口徑不同(對數漲跌與對收盤之比例),每根波動 0.5%、2%、5%、10% 時,後者大約多出其值之 0.002%、0.03%、0.2%、0.8%;每根波動大於 5% 而須更準者,以 √(e^(2s²) − e^(s²)) 換算(s 為本函數之值;對數漲跌為常態時)。`driftMove` 假設波動固定且不限期限,`horizon` 宜與其所得之 `bars`(所需根數)相近。
- **視窗怎麼選**:彼此差數倍(如 5、20、60);太接近者係數之誤差大,各視窗之波動恆成比例者拋錯。**最短者宜取 5 根以上**:視窗內之漲跌全為 0 即不可算,視窗為 1 根時,當根之漲跌碰巧極小也使推估大幅偏低。以合成資料量得(最短視窗依序為 1、2、5、10 根,另兩個視窗為 30、180 根):漲跌為 0 之根佔一成時,不可算之根佔 10%、1.2%、0%、0%,佔三成時佔 30%、9%、0.3%、0.01%;當根之漲跌改為百萬分之一時,推估之波動變為原來之 0.17、0.87、0.97、0.99 倍(中位數)。
- **何時為 `NaN`**:視窗內有缺值、某視窗之漲跌全為 0(絕對值不大於 2^-46 者只是收盤之捨入,記為 0)、歷史不足、結果超出浮點範圍。近 n 根之漲跌需 n + 1 個收盤:以 N 為最長之視窗,首個可算者為索引 N,一個缺值使其本身與其後 N 根皆不可算。歷史較短者可給 `opt.minLongest`(預設為最長之視窗,須大於次長之視窗):漲跌之根數達此數即以現有之根數計,上述之 N 改為此數;此值隨模型帶到 `estimateVol`。
- **校正**:方法為多視窗之對數變異迴歸(HAR 類)。由對數還原所得者為典型值,較平均之變異小,故以 `smear`(定式之資料上「實際變異 ÷ 未校正之推估變異」之平均)校正,已含於 `base`;要典型值者將結果除以 √`smear`。
- **多條序列**合併為同一式,每根之權重相同,故長者之影響大;各序列之波動水準相差很大者宜各自定式。
- **限制**:①相鄰各根之視窗與其後之根彼此重疊,`count` 不是獨立樣本數,不可據以計算係數之誤差;②`smear` 受少數其後變異極大之根影響;③波動之水準改變時(全部漲跌放大 c 倍),推估之波動只放大 c^(係數之和) 倍,係數之和小於 1 者偏向定式時之水準。新資料上「實際變異 ÷ 推估變異」之平均明顯偏離 1 時,須重新定式。
- **本套件不附任何係數**:係數由使用方以自己之資料定出,並如上例於時間上不重疊之資料比較,優於單一視窗才採用。結果只描述波動之大小,不含方向。

### 由波動推估其後最高、最低會到多遠(`fitExcursion`、`estimateExcursion`)
以自己之歷史高低收定出「各機會對應幾倍之波動」,再以當下之波動換算成距離;可用以定目標與止損之距離:
```js
import WTradeTrend from 'w-trade-trend'

let W = WTradeTrend

//合成之價格 12,000 根: 波動會聚集(大漲大跌之後多半仍大), 方向隨機; 每根由 20 小步組成, 取其最高、最低與最後
let seed = 1
let rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
let level = 0
let price = 100
let bars = { high: [], low: [], close: [] }
for (let i = 0; i < 12000; i++) {
    level = 0.97 * level + 0.8 * (rnd() - 0.5)
    let steps = Array.from({ length: 20 }, () => (price *= Math.exp(0.01 * Math.exp(level) * (rnd() - 0.5))))
    bars.high.push(Math.max(...steps))
    bars.low.push(Math.min(...steps))
    bars.close.push(price)
}

//定式: 只用前 6,000 根. 先定波動之式, 再定其後 10 根內之倍數(機會 50%、20%、10%)
let probs = [0.5, 0.2, 0.1]
let volModel = W.fitVol([{ close: bars.close, lo: 0, hi: 6000 }], [5, 20, 60], 10)
let vol = W.estimateVol(volModel, bars.close)
let model = W.fitExcursion([{ ...bars, vol, horizon: 10, lo: 0, hi: 6000 }], probs)
console.log(model.count, model.up.map((v) => v.toFixed(2)), model.down.map((v) => v.toFixed(2)))
// => 5930 [ '0.46', '1.01', '1.42' ] [ '0.43', '1.05', '1.53' ]

//代入: 最後一根之波動 ⇒ 其後 10 根內, 最高、最低各有 50%、20%、10% 之機會到達之距離(對現價之比例); 模型可先以 JSON 保存
let r = W.estimateExcursion(JSON.parse(JSON.stringify(model)), vol[11999], 10)
console.log(r.up.map((v) => v.toFixed(4)), r.down.map((v) => v.toFixed(4)))
// => [ '0.0096', '0.0214', '0.0301' ] [ '0.0090', '0.0217', '0.0313' ]

//核對: 於時間上不重疊之後 6,000 根, 實際到達之比例應接近所稱之機會; 除全部外, 另依當時之波動分低、高兩半各看
let reached = (m, v, keep) => {
    let n = 0
    let [up, down] = [[0, 0, 0], [0, 0, 0]]
    for (let i = 6000; i < 11990; i++) {
        if (keep(i)) {
            let d = W.estimateExcursion(m, v[i], 10)
            let top = Math.max(...bars.high.slice(i + 1, i + 11)) / bars.close[i]
            let bot = Math.min(...bars.low.slice(i + 1, i + 11)) / bars.close[i]
            n++
            probs.forEach((_, k) => {
                up[k] += top >= 1 + d.up[k] ? 1 : 0
                down[k] += bot <= 1 - d.down[k] ? 1 : 0
            })
        }
    }
    return [up, down].map((a) => a.map((c) => (c / n).toFixed(2)).join(' ')).join(' | ')
}
let mid = vol.slice(6000, 11990).sort((a, b) => a - b)[2995]
let groups = [() => true, (i) => vol[i] < mid, (i) => vol[i] >= mid]
groups.forEach((keep) => console.log(reached(model, vol, keep))) //依序為全部、波動低、波動高; 各為 向上 | 向下
// => 0.50 0.20 0.11 | 0.51 0.17 0.08
// => 0.50 0.21 0.13 | 0.50 0.18 0.09
// => 0.50 0.19 0.09 | 0.51 0.17 0.08
let flat = vol.map(() => 0.01) //對照: 波動一律當成同一值, 即距離固定
let flatModel = W.fitExcursion([{ ...bars, vol: flat, horizon: 10, lo: 0, hi: 6000 }], probs)
groups.forEach((keep) => console.log(reached(flatModel, flat, keep)))
// => 0.51 0.21 0.09 | 0.48 0.19 0.09
// => 0.34 0.09 0.02 | 0.29 0.05 0.01
// => 0.69 0.33 0.16 | 0.66 0.33 0.17

//交給 driftMove(看漲, 漂移 0.05%): 止損取向下 20% 之距離, 目標取向上 20% 之距離(換算為止損距離之倍數). 不能當止損距離者(0、1、NaN)先擋下
let usable = (d) => d > 0 && d < 1
if (usable(r.down[1]) && r.up[1] > 0) {
    let e = W.driftMove(0.0005, vol[11999], r.down[1], { multiples: [r.up[1] / r.down[1]] })
    console.log(e.side, e.reach[0].toFixed(3), e.stop[0].toFixed(3)) //先達目標、先碰止損之機率
    // => 1 0.625 0.375
}

//交給 touchReward: 各根之止損距離, 不可用者改為缺值
let stop = vol.map((v) => (v > 0 ? W.estimateExcursion(model, v, 10).down[1] : NaN)).map((d) => (usable(d) ? d : NaN))
let t = W.touchReward(bars, bars.close.map(() => 1), stop, 10, { multiples: [1] })
let part = t.outcome[0].slice(6000, 11990)
console.log([1, -1, 0].map((k) => (part.filter((v) => v === k).length / part.length).toFixed(2))) //先達目標、先碰止損、期滿之比例
// => [ '0.20', '0.17', '0.63' ]
```

- **式子**:對數距離 = 倍數 × 每根波動 × √`horizon`;向上之距離 = e^對數距離 − 1,向下者 = 1 − e^(−對數距離)。倍數為定式之資料上「其後 `horizon` 根之最高(最低)離現價之對數距離 ÷ (每根波動 × √`horizon`)」之第(1 − 機會)分位,未越過現價者計為 0。價位為現價 × (1 + `up`)、現價 × (1 − `down`)。
- **波動(`vol`)**:每根對數漲跌之標準差,只用當根及其以前之資料估得,上一節之 `estimateVol` 可直接用(其 `horizon` 取相同者)。定式與代入須用同一種波動;換了波動之算法、視窗或 K 線之週期,就要重新定倍數。缺值或為 0 之根不計。
- **高、低**須為該根真正之最高、最低。只有收盤而以收盤代入者,倍數偏低,`horizon` 愈短愈明顯:`horizon` 為 1 時約半數之根為 0,0.5 之倍數近於 0;數十根時仍低約一成。
- **`horizon`**:其後之根數,每個元素各給一個。同一標的要用多種 `horizon` 者,先各自定式比較,倍數相近才把各 `horizon` 各列為一個元素而合併為一組。下列情形不宜合併:①只有數根之 `horizon` 與較長者(前者偏低);②`vol` 未就各 `horizon` 分別推估(波動會回到平時之水準,一律沿用當下之波動時,`horizon` 愈長,低機會之倍數愈高);③漲跌方向明顯之期間(`horizon` 愈長,兩側之倍數差愈大)。
- **計入之根**:`lo`(含)至 `hi`(不含)內,其後 `horizon` 根皆在 `hi` 之前且高低皆無缺值者。`hi` 及其以後之資料不影響結果。計入之根數少於 1 ÷ 最小之機會者拋錯;此只是可計算之下限,要可信須多得多。
- **怎麼核對**:如上例,倍數只由前段定出,於時間上不重疊之後段數實際到達之比例,與所稱之機會比較;並依當時之波動分組各看。上例之對照(距離固定)全部合看尚可,分開看則波動低時遠少於、波動高時遠多於所稱之機會。
- **交給 `driftMove`、`touchReward`**:為同一口徑(對收盤之比例),可直接作止損距離,但下列三者不行:

  | 距離 | 何時出現 | `touchReward` | `driftMove` |
  |---|---|---|---|
  | 0 | 倍數為 0:定式之資料上沒有任何正的距離有這麼高之機會(機會高、`horizon` 短、以收盤代入高低者常見) | 拋錯 | 拋錯 |
  | 1(只有向下) | 對數距離大於約 37.4 | 不拋錯,但該價位為 0,看漲者碰不到止損、看跌者碰不到目標,結果沒有意義 | 不拋錯,結果沒有意義 |
  | `NaN`(只有向上) | 對數距離大於約 709.8 | 視為缺值 | 拋錯 |

  後二者多半是波動之單位弄錯(例:以 2 表示 2%,應為 0.02)。`driftMove` 不限期限,先達之機率不限於其後 `horizon` 根內;要含期限者以 `touchReward` 量。
- **理論值**:對數價格為無漂移之布朗運動、每根波動固定且為已知、高低為連續觀察所得時,機會 50%、20%、10%、5% 之倍數為 0.674、1.282、1.645、1.960(標準常態之第(1 − 機會 ÷ 2)分位),與 `horizon` 無關。實際資料不合此條件(每根內之成交點數有限亦使倍數偏低,`horizon` 愈短愈明顯),倍數一律由資料定;此值只供核對量級。
- **限制**:①不含方向,兩側各自計算,同一段期間內可能都到達,兩側之倍數或機會不可相減為方向;②套用於漲多之期間者低估向上之距離、跌多之期間者低估向下之距離,`horizon` 愈長愈明顯;③相鄰各根之其後 `horizon` 根彼此重疊,`count` 不是獨立樣本數。
- **本套件不附任何倍數**:由使用方以自己之資料定出,並如上例核對後才採用。

### 波動有日曆節奏者(`fitRhythm`、`fitRhythmVol`、`estimateRhythmVol`)
許多市場之波動有固定之日曆節奏(例:一週各時段之平均波動相差數倍)。`fitVol` 只看收盤、不知道接下來是哪個時段;本節三函數以高低幅量近期之波動,並依「接下來是哪幾格」推估其後數根之波動,所得之 `vol` 直接交給 `fitExcursion`、`estimateExcursion`:
```js
import WTradeTrend from 'w-trade-trend'

let W = WTradeTrend
//合成之價格 12,000 根, 週期 24 根: 第 8 ~ 15 格之波動為其餘之 3 倍, 另有會聚集之水準; 每根由 20 小步組成
let [seed, level, price] = [1, 0, 100]
let rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
let bars = { high: [], low: [], close: [], first: 0 } //first: 第 0 根之格(0 ~ 23); 缺根須以缺值列佔位
for (let i = 0; i < 12000; i++) {
    level = 0.97 * level + 0.4 * (rnd() - 0.5)
    let sd = 0.004 * (i % 24 >= 8 && i % 24 < 16 ? 3 : 1) * Math.exp(level)
    let steps = Array.from({ length: 20 }, () => (price *= Math.exp(sd * (rnd() - 0.5))))
    bars.high.push(Math.max(...steps))
    bars.low.push(Math.min(...steps))
    bars.close.push(price)
}
let train = [{ ...bars, lo: 0, hi: 6000 }] //定式只用前 6,000 根: 形狀、波動尺度之式(其後 6 根)
let rhythm = W.fitRhythm(train, 24, 168)
let model = W.fitRhythmVol(train, rhythm, [1, 6], [1, 4, 20], 6)
console.log([0, 8, 16].map((k) => rhythm.shape[k].toFixed(2)), model.count) //各格之相對變異(平均為 1)、計入根數
// => [ '0.29', '2.34', '0.27' ] 5515
let { vol, depth, pace } = W.estimateRhythmVol(JSON.parse(JSON.stringify(model)), bars)
console.log(depth[11999].toFixed(2), pace[11999].toFixed(3)) //最後一根: 節奏明顯程度(1 為與定式段相同)、其後各格之快慢
// => 1.01 0.517
//核對: 倍數亦由前 6,000 根定(宣稱到達機會 20%), 量後 6,000 根實際到達之比例; 依序為其後 6 根屬快時段者、屬慢時段者
let reached = (v) => {
    let m = W.fitExcursion([{ ...bars, vol: v, horizon: 6, lo: 0, hi: 6000 }], [0.2])
    return [7, 17].map((slot) => {
        let hit = []
        for (let i = 6000 + slot; i < 11994; i += 24) {
            let d = W.estimateExcursion(m, v[i], 6)
            hit.push(Math.max(...bars.high.slice(i + 1, i + 7)) >= bars.close[i] * (1 + d.up[0]))
            hit.push(Math.min(...bars.low.slice(i + 1, i + 7)) <= bars.close[i] * (1 - d.down[0]))
        }
        return (hit.filter(Boolean).length / hit.length).toFixed(2)
    })
}
console.log(reached(vol))
// => [ '0.19', '0.19' ]
console.log(reached(W.estimateVol(W.fitVol([{ close: bars.close, lo: 0, hi: 6000 }], [6, 24, 96], 6), bars.close))) //對照: 只看收盤之 estimateVol
// => [ '0.48', '0.03' ]
```

上例之對照(只看收盤之 `estimateVol`):快時段開始前到達者遠多於、慢時段開始前遠少於所稱之 20%。

- **格**:第 i 根之格 = (`first` + i) mod `period`;週期長度、時區與起點由使用方決定。各根須連續,缺根以缺值列(`NaN`)佔位,否則其後之格全部錯開。
- **定義**(第 i 根只用第 i 根及其以前):
  - 高低幅 g = ln(高 ÷ 低);變異 V = g² ÷ (4 ln 2)(Parkinson 1980);漲跌 r = ln(收 ÷ 前一根之收)。g 與 r 之絕對值不大於 2^-46(約 1.4e-14)者只是價格之捨入,記為 0;所需之價格缺值者無值(漲跌不跨缺值之根計,同 `fitVol`)。
  - 相對高低幅 y = ln(g ÷ 尺度),尺度取自其前 `scaleWindow` 根(不含當根,須不小於 `period`)之 r:r² 依各根之格分組平均、各格之平均再平均後開方(`scaleWindow` 為 `period` 之整數倍者即逐根之均方根);g 為 0、尺度為 0 或其中有缺值者無值。
  - 形狀:`lo` ≤ i < `hi` 之 y 依格平均得 m,shape = e^(2 × (m − 各格 m 之平均)) 再除以各格之平均(平均為 1)。
  - 明顯程度 `depth`:近 `depthWindow` 根(含當根)中,y 對 ½ ln shape(其格) 之最小平方斜率(含截距);有 y 者不足 `minDepth`、或窗內各格之形狀無差異者無值。0 為沒有節奏,1 為與定形狀之資料相同。
  - 快慢 f(s) = shape(s)^`depth` ÷ 各格之平均。
  - 近期變異:`windows` 之 w 為近 w 根 V ÷ f(其格) 之平均(f 皆取當根者);`cycles` 之 c 為近 c × `period` 根 V 之平均(整數個週期,不必除)。
  - `pace` = √(其後 `horizon` 根各格 f 之平均);`vol` = e^(`base` + Σ `coefs` × ln 近期變異) × `pace` ÷ √`horizon`,`coefs` 依 `windows`、`cycles` 之次序。
  - 定式:ln(向上最遠 + 向下最遠) − ln `pace` 對各 ln 近期變異作含截距之最小平方;向上最遠 = 其後 `horizon` 根最高離現價之對數距離(未越過者 0),向下同理,兩者之和不大於 2^-46 之根不計。
- **設定**(皆為嚴格鍵):`depthWindow` 預設最長之 `cycles` × `period`,`minDepth` 預設其半(進位),`minCycles` 預設最長之 `cycles`;歷史不足最長之 `cycles` 而達 `minCycles` 個週期者,該項改取現有之整數個週期。
- **何時為 `NaN`**:`depth` 無值、某近期變異為 0 或所需之根有缺值、歷史不足。`depth`、`pace` 只需明顯程度可估即有值。
- **`vol` 是「每根之尺度」,不是漲跌之標準差**:不作 `fitVol` 之校正,波動固定之合成隨機漫步上約為每根漲跌標準差之 1.5 倍(`estimateVol` 約 1.0 倍)。倍數須以 `fitExcursion` 用同一種 `vol` 重新定,不可沿用以 `estimateVol` 所定者,也不可直接交給 `driftMove`。
- **限制**:①只說會到多遠,不說往哪邊;②相鄰各根之視窗與其後之根彼此重疊,`count` 不是獨立樣本數;③節奏會隨年代改變其明顯程度(故以 `depth` 自估),也可能改變形狀(須重定);④是否優於 `estimateVol` 須由使用方於時間上不重疊之資料比較;⑤各格之形狀為等權平均:某格根數少或有極端根者偏差大,`fitRhythm` 另回傳各格計入之根數 `slotCounts` 供核對(量測數字見其 JSDoc)。
- **本套件不附任何形狀與係數**:由使用方以自己之資料定出並核對。

### 兩條序列之相對強弱(`pairLead`)
同一時間軸之兩條收盤,各根得一個讀數:正者表示其後 a 較 b 強,負者表示其後 b 較 a 強。所依之規律為「兩條都在各自近期之高處時,剛領先者續強;都在低處時,剛領先者轉弱」。此規律本套件未檢定,須先以自己之資料核對:
```js
import WTradeTrend from 'w-trade-trend'

let W = WTradeTrend

//合成之兩條收盤各 12,000 根: 共同之漲勢與跌勢每 300 根輪替; 漲勢中近 24 根領先者續強, 跌勢中領先者轉弱(pull)
let seed = 1
let rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5
let [x, y] = [[0], [0]] //兩條收盤之對數
for (let i = 0; i < 11999; i++) {
    let trend = i % 600 < 300 ? 1 : -1
    let k = Math.max(0, i - 24)
    let pull = 0.001 * trend * Math.sign((x[i] - x[k]) - (y[i] - y[k]))
    let both = 0.002 * trend + 0.02 * rnd()
    x.push(x[i] + both + 0.02 * rnd() + pull)
    y.push(y[i] + both + 0.02 * rnd() - pull)
}
let [a, b] = [x, y].map((s) => s.map((v) => 100 * Math.exp(v)))

//讀數: 標準化取 240 根, 判領先取近 8 與 24 根, 判位置取近 168 根; ahead 為其後 24 根 a 比 b 多走之對數比例
let r = W.pairLead(a, b, 240, [8, 24], [168])
let ahead = (i) => Math.log(a[i + 24] / a[i]) - Math.log(b[i + 24] / b[i])

//rowsOf, 第 lo 根起、其後 24 根亦在 hi 之前而有讀數者: [讀數, ahead 為每根波動之幾倍, 每根波動]
let rowsOf = (lo, hi) => r.value.map((v, i) => [v, i]).filter(([v, i]) => i >= lo && i + 24 < hi && Number.isFinite(v)).map(([v, i]) => [v, ahead(i) / r.vol[i], r.vol[i]])
let sum = (rows, f) => rows.reduce((s, v) => s + f(v), 0)

//定式: 只用前 6,000 根, 以過原點之最小平方求 slope
let fit = rowsOf(0, 6000)
let slope = sum(fit, ([v, u]) => v * u) / sum(fit, ([v]) => v * v)
console.log(slope.toFixed(2))
// => 2.13

//核對: 於時間上不重疊之後 6,000 根, 取讀數大於 0.5 與小於 -0.5 兩組, 各列根數、實際之平均(%)、推估之平均(%)
for (let side of [1, -1]) {
    let rows = rowsOf(6000, 12000).filter(([v]) => side * v > 0.5)
    console.log(rows.length, ...[([, u, s]) => u * s, ([v, , s]) => slope * v * s].map((f) => (100 * sum(rows, f) / rows.length).toFixed(2)))
}
// => 1419 2.47 1.71
// => 1147 -1.86 -1.79

//最後一根: 領先、位置、讀數, 與其後 24 根 a 比 b 多走之推估(%)
let e = 11999
console.log(...[r.lead[e], r.place[e], r.value[e], 100 * slope * r.value[e] * r.vol[e]].map((v) => v.toFixed(2)))
// => -0.81 -0.89 0.72 1.24
```

- **讀數**:`value` = `lead` × `place`。`lead` 為近期誰領先(正為 a 領先),`place` 為兩條目前在各自近期高低之間之位置(−1 為最低、1 為最高,兩條之平均),`vol` 為兩條每根波動之平均。各根只用當根及其以前之收盤;a、b 對調者 `value`、`lead` 變號,`place`、`vol` 不變。
- **算法**:
  1. 每根波動 = 近 `window` 根對數漲跌平方之平均(不減平均)之平方根;標準化漲跌 = 當根漲跌 ÷ 前一根之每根波動。
  2. `lead`:對 `leads` 之每個 k,取 a 與 b 近 k 根標準化漲跌之和之差,除以該差於前 `window` 根之均方根,截於 ±`opt.clip`(預設 3),再取各 k 之平均。
  3. `place`:對 `places` 之每個 k 與兩條各一,取近 k 根標準化漲跌之累加路徑,看末值在路徑之最低與最高之間何處,再取全部之平均。只看位置、不看幅度:近 k 根每根皆漲者即為 1;k 至少為 2,k 為 2 者每條只有 ±1。
- **換成幅度**:如上例,於一段資料求 `slope`,`slope` × `value` × `vol` 即其後 h 根 a 比 b 多走之對數比例之推估。採用前必於時間上不重疊之另一段核對:把上例之 `pull` 改為 0(即沒有此規律)重跑,仍會得出 `slope` 0.55,但兩組實際之平均為 0.01%、0.39%,推估為 0.47%、−0.45%,兩者不符即不採用。
- **缺值**:漲跌取對前一個已知之收盤,跨 m 根者其平方除以 m 後才計入每根波動,近 k 根之和依所跨之根數換算。當根缺值而其餘足夠者照算,取至該條最後已知之收盤,其 `lead` 之誤差為其他根之 4 倍以上;要求準確者自行略去當根有缺值之根。
- **何時為 `NaN`**(四個量同時為 `NaN`,只須檢查一個):某視窗之有值者不足 `opt.minShare`(預設 0.8)× 其根數,含歷史不足;某視窗全無漲跌;路徑之最高等於最低;兩條之漲跌逐根相同(含恰成固定倍數)而只差捨入。各視窗層層相依,缺值稍多即大量不可算:以上例之視窗、兩條各自隨機缺值之合成資料量得,預設之 `minShare` 於缺值占 2%、5%、10% 時,可算之根約 97%、82%、2% 以下;缺值多者須調低。
- **限制**:①兩條須為同一時間軸、同一週期,同一索引為同一時刻;②相鄰各根之視窗高度重疊,根數不是獨立樣本數,上例兩組之根數不可據以計算誤差;③只比兩條之相對強弱,不含整體漲跌,幅度常小於一買一賣兩條之成本。
- **本套件不附任何係數**:`slope` 由使用方以自己之資料定出,換了標的、週期、各視窗或其後之根數即須重定。

### 剛好相隔 k 根之漲跌(`fitLagMove`、`estimateLagMove`)
有些序列之下一根,與「剛好 k 根以前」那一根有關,與其間各根無關(如隔一天之同一時段)。把近 k 根加總當特徵時,相關之一根只佔 k 分之一,關係被攤薄。`fitLagMove` 只取相隔恰為 `lag` 根之一對,定出下一根對它之斜率;`estimateLagMove` 代入收盤,得各根之下一根之預期對數漲跌。下例以合成資料示範定式、與加總之比較,並於其後不重疊之段核對推估之正負與實際:
```js
import WTradeTrend from 'w-trade-trend'

let W = WTradeTrend

//合成之收盤 12,001 根: 每根之對數漲跌 = 雜訊(1%) − 0.1 × 剛好 24 根以前者
let seed = 1
let rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
let gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd())
let u = [] //各根之對數漲跌
let close = [100]
for (let i = 0; i < 12000; i++) {
    u.push(0.01 * gauss() - (i >= 24 ? 0.1 * u[i - 24] : 0))
    close.push(close[i] * Math.exp(u[i]))
}

//定式段(前 6,000 根): 相隔 24 根者與相鄰之間隔, 各列為 lag、計入根數、slope、t
let data = [{ close, lo: 0, hi: 6000 }]
for (let lag of [1, 24, 25]) {
    let m = W.fitLagMove(data, lag, 180) //以近 180 根漲跌之均方根為尺度
    console.log(lag, m.count, m.slope.toFixed(3), m.t.toFixed(1))
}
// => 1 5818 0.009 0.7
// => 24 5795 -0.106 -8.1
// => 25 5794 -0.006 -0.4
//同一段改以「近 24 根之加總」對下一根, 同一種 t: 相關之一根只佔 24 分之一
let xy = Array.from({ length: 5975 }, (_, k) => Math.log(close[k + 24] / close[k]) * Math.log(close[k + 25] / close[k + 24]))
console.log((xy.reduce((a, b) => a + b, 0) / Math.hypot(...xy)).toFixed(1))
// => -1.3
//其後不重疊之段: 依推估值之正負分兩組, 各列為根數、下一根實際之平均(%)、推估之平均(%)
let value = W.estimateLagMove(W.fitLagMove(data, 24, 180), close)
for (let side of [1, -1]) {
    let rows = value.map((v, i) => [Math.log(close[i + 1] / close[i]), v]).slice(6000, -1).filter((r) => Math.sign(r[1]) === side)
    let mean = (k) => (100 * rows.reduce((sum, r) => sum + r[k], 0) / rows.length).toFixed(3)
    console.log(rows.length, mean(0), mean(1))
}
// => 3002 0.071 0.085
// => 2998 -0.080 -0.084
```

- **定義**(第 i 根只用第 i 根及其以前之收盤):
  - 第 i 根之漲跌 r = ln(收 ÷ 前一根之收),絕對值不大於 2^-46(約 1.4e-14)者只是收盤之捨入,記為 0;本根或前一根之收缺值者無漲跌(不跨缺值之根計,同 `fitVol`)。尺度 sd = 近 `scaleWindow` 根 r(含當根)之均方根,其中有缺值或全為 0 者無值。`lag` 以陣列之位置計,缺根須以缺值列(`NaN`)佔位,否則其後之對位全部錯開。
  - 標準化漲跌 z = r ÷ 前一根之 sd(不含當根,故當根之大漲跌不稀釋自己),截於 ±`opt.cap`(預設 3,給 `null` 不截);前一根之 sd 無值者無值。
  - `fitLagMove`:計入 `lo <= i < hi` 且第 i 根與第 i − `lag` 根之 z 皆有值者(後者可早於 `lo`);x = 第 i − `lag` 根之 z、y = 第 i 根之 z,不含截距,`slope` = Σxy ÷ Σx²、`t` = Σxy ÷ √Σ(xy)²。多條序列合併為同一式,每根之權重相同。
  - `estimateLagMove`:第 i 個 = `slope` × 第 i + 1 − `lag` 根之 z × 第 i 根之 sd,即站在第 i 根收盤時,第 i + 1 根之預期對數漲跌;`lag` 為 1 者用到當根。當根之 sd 或所用之 z 無值者為 `NaN`(含近 `scaleWindow` 根全無漲跌者)。
- **回傳**:`fitLagMove` 回傳 `{ lag, scaleWindow, cap, slope, t, count }`,所含之數皆為有限數,可存為 JSON;`estimateLagMove` 回傳與收盤等長之陣列,不可算者 `NaN`。
- **是對數漲跌之期望**:與對收盤之比例之期望差約每根變異之一半(對數漲跌近常態時;每根波動 1% 者 0.005%、2% 者 0.02%),每根之期望本身很小時兩者同一量級;要交給收比例之函數(如 `driftMove` 之 `drift`)者,以 e^(值 + s² ÷ 2) − 1 換算(s 為每根波動)。`driftMove` 另假定漂移逐根固定並持續到碰觸界線,本值只是下一根一根之期望。
- **限制**:①掃描多個 `lag` 而挑 |`t`| 最大者,其 `t` 偏大:以 `flipFlags`、`flipBars` 重抽收盤(`flipBars` 之開高低收皆給收盤;收盤有缺值者它不收,須分段),全部 `lag` 重算,取各次之最大 |`t`| 之分布為校正;`t` 只供比較,不是關係成立之證據。②`t` 以各根之 xy 互不相關為前提:其他間隔上另有關係、或合併同一段時間之相關標的時即失準。③不含截距、不扣平均,有固定漂移之序列於各 `lag` 皆得正之 `slope`。④`slope` 會隨年代改變,須以時間不重疊之資料重驗。⑤單根之期望常小於一進一出之費用,扣費後值不值得做須另算。
- **本套件不附任何係數**:`lag`、`scaleWindow` 與 `slope` 由使用端以自己之資料定出。

#### Example:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-trade-trend/blob/master/g.mjs)]
```alias
import WTradeTrend from 'w-trade-trend'
import WStatistic from 'w-statistic'

let W = WTradeTrend
let { rollingRank, makeShifts, shiftAuc, familyMaxZ } = WStatistic

//日線收盤之對數 ⇒ 真值趨勢(平均段長約 14 日) ⇒ 4 小時線各根之狀態與六種轉折之位置
let g = W.groupRuns(dayKeys) //各根之日期 ⇒ 各日之第一根(first)、最後一根(last)
let seg = W.trendSegments(logClose, 14, { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 })
let state = W.trendStates(seg, { firstIndex: g.first, n: dayKeys.length })
let tp = W.turningPoints(seg, { firstIndex: g.first })
//以各日之收盤為基準(轉折日之較早之根仍屬前一段): 改給各日之最後一根 g.last
let stateAtClose = W.trendStates(seg, { lastIndex: g.last, n: dayKeys.length })
let tpAtClose = W.turningPoints(seg, { lastIndex: g.last })

//建軸: 開高低收之三種展開 × 四種型態(值、速度、加速度、轉向率)
let rows = bars.map((b) => W.spreadOhlc(b.open, b.high, b.low, b.close))
let axes = W.buildAxes(W.spreadColumns('price', rows), { window: 90, turnN: 12 })

//目標: 其後 18 根內有 B2(漲→跌)
let label = W.eventWithin(W.eventFlags(dayKeys.length, tp.B2), 18)
//其後 18 根內有 B2, 且只在當根為 B2 之前一狀態(漲勢)者: { label, domain }(domain = 狀態可判且其後夠 18 根之根)
let tt = W.turnTarget(seg, 'B2', 18, { firstIndex: g.first, n: dayKeys.length })

//檢驗(w-statistic): 位階 ⇒ 循環位移(保留日內相位, step 6) ⇒ 族內校正
//  本例之目標由事後真值而來, 通過循環位移不足以稱有資訊: 另須以 flipFlags、flipBars 重抽價格後整條重算為對照(見〈條件之判定與分級〉〈一〉第 6 點)
let phase = dayKeys.map((_, i) => i % 6)
let shifts = makeShifts(hi - lo, { step: 6 })
let cells = axes.map((a) => shiftAuc([{ score: rollingRank(a.values, { window: 60, phase }), label, lo, hi, phase }], shifts, { step: 6 }))
let fam = familyMaxZ(cells)

//條件目錄之一條: 發現段須通過且經族內校正才收錄; 方向相反之通過段即不收
let entry = W.makeEntry({ id: 'c1', condition: '...', horizon: { kind: 'mid', bars: 18 }, target: 'B2 within 18 bars', segments: [/* ... */] })
```

## API

純計算(輸入為陣列,不讀檔、不連網)。以套件名 `import WTradeTrend from 'w-trade-trend'`(UMD)取得整組;以原始碼路徑取用者,入口 `w-trade-trend/src/WTradeTrend.mjs` 只有具名匯出(整組寫 `import * as W from …`),單一函數亦可由 `w-trade-trend/src/<名>.mjs` 取用。

| 類 | 函數與常數 | 說明 |
|---|---|---|
| 真值趨勢(事後之標準答案) | `trendSegments(y, avgLen, opt)`、`trendOf`(別名)、`trendStates(seg, opt)`、`turningPoints(seg, opt)`、`eventFlags(n, positions)`、`turnTarget(seg, turn, horizon, opt)`、`TURN_TYPES` | 分段線性真值(切法由 w-statistic `segmentKnotsAvg`/`segmentKnots`/`regLinearSpline` 計算);各根之狀態;六種轉折(A1～A3、B1～B3);`turnTarget` 組合前述各函數與 `eventWithin`,回傳 `{ label, domain }`:label 只在當根狀態 = 該轉折之前一狀態且其後夠 H 根者為 0 / 1(其後 H 根內有該轉折),domain 為狀態可判且其後夠 H 根之根(1,其餘 `NaN`;供取可計之範圍,非 w-statistic 之 0 / 1 遮罩)。真值用到未來之資料,只作標準答案 |
| 序列之輔助 | `groupRuns(keys)` | 連續相同之鍵分組(例:各日之第一根、最後一根) |
| 建軸 | `spread3`、`spreadOhlc`、`spreadRecent`、`normValue`、`normMaxAbs`、`speed`、`accel`、`turnRate`、`spreadColumns`、`buildAxes`、`KINDS` | 三種展開 × 四種型態;只用當根及其以前 |
| 雙段之變化率 | `twoSegmentRate(axes, opt)` | 後段與前段之各軸平均之歐氏距離 |
| 目標 | `eventWithin(flags, horizon)`、`touchBalance(bars, horizon, opt)`、`touchFirst(bars, horizon, opt)`、`touchReward(bars, side, stop, horizon, opt)` | 其後 H 根內有事件;其後之價格碰觸(計根數);其後先觸及上方(1)或下方(0)(看先後,與 `touchBalance` 同一 σ,兩者不得互代);照呼叫端所給之方向與止損距離,其後先達 m 倍止損距離(1)、先碰止損(−1)或期滿(0),並給以止損距離為單位之結果與所需根數(同一根兩側皆觸及以碰止損計,`touchFirst` 於此為 `NaN`) |
| 方向與幅度之推估 | `fitMove(data, opt)`、`estimateMove(model, score)`、`driftMove(drift, vol, stop, opt)` | 分數之號為方向、絕對值分級:`fitMove` 於一段資料定各級之表(先達、先碰止損之比例由 w-statistic `fitGradeProbs`、結果與所需根數之平均由 `fitGradeMeans` 計算),分數與 `touchReward` 所用之方向不同號即拋錯(防錯開一根);`estimateMove` 以當下之分數查表,分數為 0 或缺值者不出手。模型只含有限數,可存為 JSON。用法與三項限制見〈條件之判定與分級〉〈一〉第 9 點。`driftMove` 不查表:由使用端估得之漂移、波動與止損距離換算同樣四個量(機率與根數由 w-statistic `firstPassage` 計算;不限期限;漂移會消退者給 `opt.decay`),用法與前提見〈由漂移與波動換算〉 |
| 波動之推估 | `fitVol(data, windows, horizon, opt)`、`estimateVol(model, close)` | 由近期各視窗之波動推估其後數根之平均波動:`fitVol` 於一段資料定式(對數變異之最小平方,由 w-statistic `regMpLine` 計算;由對數還原之偏差已校正),`estimateVol` 代入收盤得各根之值(只用當根及其以前)。模型只含有限數,可存為 JSON。用法、視窗之選法與限制見〈由近期之波動推估其後之波動〉 |
| 其後最高、最低之距離之推估 | `fitExcursion(data, probs)`、`estimateExcursion(model, vol, horizon)` | 其後數根內之最高、最低各有某機會到達之距離:`fitExcursion` 於一段資料定各機會對應幾倍之「每根波動 × √根數」(第 7 型分位,由 w-statistic `arrQuantile7` 計算),`estimateExcursion` 以當下之波動換算為對現價之比例,供定目標與止損之距離。模型只含有限數,可存為 JSON;不含方向。用法、何時不能當止損距離與限制見〈由波動推估其後最高、最低會到多遠〉 |
| 知道日曆節奏之波動之推估 | `fitRhythm(data, period, scaleWindow)`、`fitRhythmVol(data, rhythm, windows, cycles, horizon, opt)`、`estimateRhythmVol(model, bars)` | 一個週期內各格之相對波動;以高低幅量近期波動(扣除節奏)、加回其後各格之節奏,推估其後數根之每根波動尺度 `{ vol, depth, pace }`(只用當根及其以前);`vol` 可交給 `fitExcursion`、`estimateExcursion`。用法、定義與限制見〈波動有日曆節奏者〉 |
| 兩條序列之相對強弱 | `pairLead(closeA, closeB, window, leads, places, opt)` | 由兩條收盤算各根之讀數「近期誰領先 × 兩條在近期高低之間之位置」,並給每根波動供換成幅度(只用當根及其以前);所依之規律未經本套件檢定,不附係數。算法、換成幅度之作法與限制見〈兩條序列之相對強弱〉 |
| 剛好相隔 k 根之漲跌 | `fitLagMove(data, lag, scaleWindow, opt)`、`estimateLagMove(model, close)` | 下一根之標準化漲跌對 `lag` 根以前那一根者之斜率:`fitLagMove` 於一段資料定式(回傳 `{ lag, scaleWindow, cap, slope, t, count }`),`estimateLagMove` 代入收盤得各根之下一根之預期對數漲跌(只用當根及其以前)。模型只含有限數,可存為 JSON。用法、定義與限制見〈剛好相隔 k 根之漲跌〉 |
| 簡單基準 | `baseReturn(close, window)`、`baseMaRatio(close, window)`、`baseReturnFlat(close, window)`、`baseMaFlat(close, window)` | 近 S 期報酬;收盤對 S 期均線;後二者為其以零為中心之偏離 −\|ln(比)\|,供「無趨勢」之目標用(以序列自身之中位折疊之基準於持續之漲勢中失準,基準點須為目標定義上之零點) |
| 條件目錄 | `stabilityLevel(segments)`、`makeEntry(fields)`、`LEVELS`、`HORIZON_KINDS`、`USES` | 穩定等級(發現段須通過且經族內校正;方向相反之通過段 ⇒ none、`conflict: true`);目錄之一條 |
| 對照(價格序列之重抽) | `flipFlags(n, opt)`、`flipBars(bars, flags, opt)` | 保漂移之正負號重抽:旗標為 1 之根其對數報酬 r 改為 2μ − r(開高低收一併鏡射;主動買量改為成交量 − 主動買量;成交量不變);各根以機率 1/2 獨立反號時漂移保留(μ 取預設)、各根偏離漂移之方向與其前後之關係被打亂(幅度、成交量及兩者之關係保留),作為「方向無訊號」之對照;目標由事後真值而來者之檢定須以此整條重算(見〈條件之判定與分級〉〈一〉第 6 點)。`flipFlags` 產生可播種之旗標(`opt.seed`,亂數為 wsemi `pseudoRandom` 之 MT19937;或自給 `opt.rng`),旗標亦可由呼叫端另給;多個標的共用同一份旗標可保留同一時刻之同步 |

**一般統計歸 w-statistic,本套件不轉匯出**:AUC(`rocAuc`)、滾動位階(`rollingRank`)、滾動相關(`rollingCorr`、`rollingCorrMean`)、段之對齊(`trimRange`)、循環位移之檢驗(`shiftCapacity`、`makeShifts`、`shiftAuc`、`shiftMeanDiff`)、族內校正(`familyMaxZ`)、單尾 p(`oneTailP`)、分級與機率函數(`gradeQuantile`、`gradeCount`、`gradeCell`、`fitGradeProbs`、`evalGradeProbs`)、分級之平均(`fitGradeMeans`)、首次到達之機率與平均步數(`firstPassage`)、多變數之直線迴歸(`regMpLine`)、第 7 型分位(`arrQuantile7`)、分段線性回歸(`segmentKnots`、`segmentKnotsAvg`、`regLinearSpline`)請自 w-statistic 匯入。

## Parameters

- **一般參數**必給,無效即拋錯;訊息為 `invalid <名稱>: must be <描述>`,陣列之元素帶索引(如 `invalid flags[3]: must be 0 or 1`),不含傳入之值。
- **數值序列**之非有效數字(`null`、`undefined`、標記字串、`NaN`、`±Infinity`、布林、物件)視為缺值 `NaN`、保留位置,不使入口失敗;數字字串可(轉換後使用)。
- **事件旗標、位置、時刻、段之結構**之元素無效即拋錯(帶索引;整數欄以 wsemi `iseint` 判定);收盤之有效數字須 > 0、方向須為 −1、0、1,否則拋錯。
- **opt** 各鍵分兩類:
  - 調校值(`window`、`turnN`、`n`、`m`、`count`、`volWindow`、`q`、`minSlope`、`minR2`、`minLen`):給了而非預期者改用預設,`opt.debug` 為 `true` 時警告(交 `opt.funLog`,否則 `console.warn`)。同一函數同一鍵之警告於每個行程只出現一次(其後之呼叫不再提示,換用別的 `opt.funLog` 亦同);全行程至多記 256 種,與其他自有套件共用。
  - 嚴格鍵(決定對齊、樣本集合、口徑、模式之 `firstIndex`、`lastIndex`〔`trendStates`、`turningPoints`;二者擇一,同時給了即拋 `invalid opt.lastIndex: must be omitted when opt.firstIndex is given`(先於 `n` 之檢測);兩鍵皆未給而給 `n`(不論其值,含無效值)拋 `invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex`;兩鍵之元素皆為 0～4294967294 之整數、嚴格遞增,長度等於粗週期之點數〕、`n`〔`trendStates`;`turnTarget` 轉交此三鍵〕、`maxAge`、`signed`、`signedMid`、`labels`、`kinds`、`dirAxis`、`direction`、`lambda`、`seed`、`rng`〔`flipFlags`;二者擇一〕、`mu`〔`flipBars`〕、`multiples`〔`touchReward`、`driftMove`;嚴格遞增之正數、至少 1 個〕、`decay`〔`driftMove`;正數〕、`edges`〔`fitMove`;嚴格遞增之正數,空陣列為不分級〕、`minCount`〔`fitMove`〕、`minLongest`〔`fitVol`;大於次長之視窗而不大於最長之視窗之整數〕、`depthWindow`、`minDepth`、`minCycles`〔`fitRhythmVol`;整數,範圍見函數說明〕、`minShare`〔`pairLead`;大於 0 且不大於 1 之數〕、`clip`〔`pairLead`;正數〕、`cap`〔`fitLagMove`;正數,`null` 為有效值(不截)〕):給了而無效即拋錯;有嚴格鍵之函數於 opt 給了而非一般物件時拋 `invalid opt: must be a readable object`,只有調校值之函數則視為未給;嚴格鍵先於調校值讀取。
- **例外**:`flipBars` 之價格欄(開高低收)不收缺值(重抽之路徑以前一根之收遞推,且反號時高低互換),元素須為有限正數,否則拋錯並帶索引;其成交量與主動買量依慣例:非有效數字為缺值、負值拒收。
- **輸出**一律為一般陣列(缺值為 `NaN`;不含 −0)。
- 數值計算:視窗之平均以 2 之冪縮放後以 simple-statistics 之 `sum`(經 w-statistic 之 `simpleStatistics`)補償加總;距離以最大絕對值縮放後補償加總;單一量級之極大、極小不溢位,範圍見下一點。
- **可用之數值範圍**:輸入之非 0 有效值之絕對值於約 1e-150 ~ 1e150 之內者,各函數之輸出不因量級而失準(`flipBars` 另以重建後之價格須為有限正數為準)。超出者不一定拋錯,而下列之量會失準:
  - `trendSegments` 之 `sse`、`lambda` 為輸入之平方量級:約 1e155 以上得 `Infinity`、約 1e-162 以下得 0,此時之 `lambda` 不可再交回 `opt.lambda`(`Infinity` 被拒;0 即無懲罰,切法不同)。方向與轉折點不受影響。
  - `spread3`、`spreadOhlc`、`spreadRecent` 之起訖差與幅度為兩值之差:一正一負且接近 1.8e308 者得 `±Infinity`,其後之函數視為缺值。
  - 視窗之平均(`touchBalance` 之 σ、`baseMaRatio`、`twoSegmentRate`):同一視窗內之極大值正負相消而只剩極小值、兩者之量級差逾約 1e310 者,剩餘之極小值失準或得 0。
  - `driftMove`:漂移、波動、止損距離、倍數合起來使平均根數小於約 1e-308 者,`bars` 與 `reward` 只剩絕對精度;其餘超出範圍之情形見〈由漂移與波動換算〉。
  - `touchReward`:倍數 × 止損距離溢位或下溢為 0 者,該倍數之各量為 `NaN`,其餘倍數照給。
  - `fitExcursion`:某根之波動極小而「對數距離 ÷ (波動 × √`horizon`)」溢位者拋錯(帶索引),不略去該根。`estimateExcursion`:向上之距離溢位者為 `NaN`,向下者捨入為 1,見〈由波動推估其後最高、最低會到多遠〉。
- **耗時**:`driftMove` 不給 `opt.decay` 時每個倍數約數微秒,給 `opt.decay` 時為數值解,每個倍數多為 1 毫秒以內,漂移極強者可達數十毫秒,逐根大量換算者宜留意。`fitVol`、`estimateVol` 隨根數乘以各視窗根數之和線性成長:視窗為 5、20、200、2,000 根時,1 萬、5 萬、20 萬根之 `fitVol` 約 0.15、0.7、2.7 秒,`estimateVol` 約 0.08、0.4、1.7 秒(一般桌上型電腦);行程之記憶體用量約 0.15、0.4、1 GB。`fitExcursion` 約隨根數 × `horizon` 線性成長:`horizon` 為 30、500、2,000 時,1 萬根約 0.01、0.02、0.04 秒,5 萬根約 0.05、0.1、0.2 秒,20 萬根約 0.2、0.4、0.9 秒;行程之記憶體用量於 20 萬根時約 0.2 GB。`pairLead` 隨根數 ×(`window` 與 `leads` 各數之和)線性成長,與 `places` 之大小無關:7 萬根、`window` 720、`leads` 8、24、72 者約 1.1 秒,行程之記憶體用量約 0.2 GB。`trendSegments`(`trendOf`)隨點數之平方成長(點數加倍約為 4 倍),未給 `opt.lambda` 時為求懲罰至多重算約 49 次;同步執行,長序列宜先聚合為較粗之週期。`estimateRhythmVol` 隨根數乘以(明顯程度之視窗 + 各視窗根數 + 週期之根數)線性成長:7 萬根、週期 42、明顯程度之視窗 1,080、`windows` [1, 6]、`cycles` [1, 4, 52] 約 1.8 秒(`fitRhythmVol` 約 2.3 秒),行程之記憶體用量約 0.3 GB。`fitLagMove`、`estimateLagMove` 隨根數 × `scaleWindow` 線性成長(與 `lag` 無關):20 萬根、`scaleWindow` 為 180、720、2,000 時各約 0.2、0.4、1.2 秒,行程之記憶體用量約 0.3 GB;掃描多個 `lag` 或重抽校正者,耗時為單次乘以 `lag` 之個數與重抽次數。其餘函數隨根數(乘以視窗或期限之根數)線性成長。

## 條件之判定與分級(做法與已檢定之實例)

### 定位(必讀)

- 本節所列之條件是**供使用方參考之實例**,不是對任何標的皆成立之結論。條件成立與否取決於:標的(市場、資產類別、流動性)、K 線之週期、資料之期間,以及**真值趨勢之標註方法與其參數**(本套件 `trendSegments` 之尺度與 `q`、`minSlope`、`minR2`,及 `trendStates`、`turningPoints` 之取法)。換了其中任一項,「漲勢、跌勢、無趨勢」與「轉折」之標記即不同,目標與簡單基準隨之不同,結果可能不同,甚至相反。
- **使用方須以自己之資料與自己之真值之定義,依下列流程重新檢驗後才可使用**(清單見〈三、換標的或換真值時要重驗之項目〉)。本節不載任何機率、統計量或倍數:各級之機率由使用方以 w-statistic 之 `fitGradeProbs` 自其資料擬合。
- **以事後真值為目標之條件(情境甲、乙;條件 1 ~ 9)只是真值標記之估計器,不是對其後走勢之推估**:分段之真值用到當根前後之走勢,條件取自當根以前之價格,兩者共用同一段走勢;因此在**毫無方向結構**之價格序列(每根報酬之正負號隨機翻轉,整條重算)上,同樣出現級序、區隔與對簡單基準之增量。讀成「當下多半會被事後標為何種狀態」可以,讀成「其後會漲、會跌、會盤整」或「市場有此特性」不可以(條件 9 於設計段高於無結構序列、於確認段同向而未達顯著,只屬線索)。要作後者之用,目標須改為當根之後之量(報酬、碰觸;如情境丙),並依〈一〉第 6 點擇其對照。此類條件收入目錄(`makeEntry`)時,用途 `use` 填 `'state'`(推估當下趨勢狀態)。
- 〈二〉各條之「證據」只指在其所載之驗證情境內通過之檢定,**不是樣本外之保證**。「三段成立」之意:發現段(選量、定門檻、定各級之機率)通過且經族內校正,時間上不重疊之確認段與更早之前段皆同方向並通過(判準事先寫定、各段只依判準判一次);只有兩段者稱「兩段」。

### 一、流程:條件 ⇒ 分級 ⇒ 各級之機率

1. **真值與目標**(用到未來之資料,只作標準答案):對日線收盤之對數 `y` 以 `trendSegments(y, S, opt)` 分段;各根之狀態 `trendStates`,轉折 `turningPoints`(較細之週期以各日第一根對位:`groupRuns` 之 `first` 給 `firstIndex`、`n` 為細週期之根數;以 `firstIndex` 對位時轉折日之細根全被標為新段、轉折落在轉折日之第一根,以收盤為基準者改以 `groupRuns` 之 `last` 給 `lastIndex`,轉折日之最後一根起才為新段、轉折落在轉折日之最後一根,二者擇一)。目標有三種:長 = 當下屬何種趨勢(狀態等於 1、−1 或 0);中 = 其後 H 根內有某種轉折(`turnTarget` 限定於前一狀態之根,或 `eventFlags` 加 `eventWithin`);短 = 其後 H 根內之價格碰觸(`touchBalance` 計根數,`touchFirst` 看先觸及哪一側)。真值依資料之終點而定(整段一起分段,資料延長後較早各根之標記亦可能改變):同一份分析之各段須用各自固定終點之資料分段,段末(至少最長之尺度)不評。
2. **簡單基準必比**:新量須在簡單基準之外另有區隔才稱有增量。基準為近 S 期報酬(`baseReturn`)與收盤對 S 期均線(`baseMaRatio`);目標為「無趨勢」者改用以零為中心之 `baseReturnFlat`、`baseMaFlat`(以序列自身之中位折疊之基準於持續之漲勢中失準)。
3. **位階**:任何量用於比較前,一律換成「自身、同日內相位、前 W 日」之滾動位階(w-statistic `rollingRank`,`window` 為 W、`phase` 為日內相位,同值預設取半),不用全樣本之分位。
4. **條件與分級**:條件以位階之門檻或四等分表達:`gradeQuantile(rank, 4)`(四等分之級),或「位階 >= / <= 門檻」之條件之符合數 `gradeCount`,多條件之交集 `gradeCell`。
5. **各級之機率之擬合與評估**:於發現段 `fitGradeProbs(data, nGrade)` 定各級之機率(樣本不足之級退回基本比例);於時間上不重疊之段 `evalGradeProbs(model, data)` 檢核級序(`monotone`)、校準(`calibration`)與 Brier 技巧分數(`skill`)。用「級」不用絕對機率:機率之水準隨期間之基本比例漂移(漲勢期間尤甚)。
6. **區隔力之檢定**(判準先寫、嘗試數如實記):量尺 = 位階對目標之 AUC − 0.5(`rocAuc`,同值取半),多標的取平均;對簡單基準之增量 = 先扣除分數之位階對基準之位階之線性關係(取殘差),再以基準之位階分層(例如十等分;`gradeQuantile`),於各層內算殘差對目標之 AUC − 0.5,依層內正負樣本數之乘積加權平均;對照 = 結果序列於段內循環位移(`makeShifts`、`shiftAuc`;位移取每日根數之倍數以保留日內相位,多標的同一位移)與無訊號之合成資料,取較嚴者。合成資料有兩種,**用哪一種由目標決定**:①目標只取自當根之後之量(報酬、碰觸)者,可用與實際分數同結構之合成分數;②**目標由事後真值而來(當下之狀態、轉折之鄰近、其後 H 根內有某種轉折)者一律用整條重算**:以 `flipFlags`、`flipBars` 重抽價格後,條件、簡單基準、真值與統計量全部以同一套程式重算(多標的同一時刻用同一組旗標,日線由重抽後之細週期聚合),實際須高於其分布。循環位移與合成分數只換分數、不動價格與真值,看不到「條件與真值共用同一段走勢」所生之區隔,通過這兩者不足以稱有資訊;同時試多格者做族內校正(`familyMaxZ`);單尾 p(`oneTailP`)。
7. **穩定等級**:各段之方向與是否通過交給 `stabilityLevel(segments)`(三段 / 兩段 / 線索 / 不收;方向相反之通過段即否定)。
8. **目錄之一條**:`makeEntry({ id, condition, horizon, target, segments, overlaps, limits })` 凍結一條(條件、期限、目標、各段之機率與涵蓋率、穩定等級、已知之重疊與限制)。
9. **方向與幅度**(目標取自當根之後之量):條件能換成一個分數(正為看漲、負為看跌、絕對值愈大愈強)者,以 `touchReward` 量「照分數之方向與當根之止損距離,其後 H 根內先達 m 倍止損距離或先碰止損」,以 `fitMove` 於發現段定各級之表,當下以 `estimateMove` 查得方向、先達之機率、結果之平均與所需根數。止損距離只用當根及其以前之資料,定表與使用時須同一算法、同一期限。三項限制:
   - **不計跳空越過止損價之額外損失**:碰止損一律記 −1 倍,實際可能更多;成本亦未計,由使用方自行扣除。
   - **`count` 不是獨立樣本數**:相鄰各根之結果視窗重疊,多標的之同一時刻亦相關,不可據以計算誤差。
   - **有無優勢須以對照判斷**:看結果之平均 `reward` 是否高於對照,不看先達之比例 `reach` 與 1 ÷ (1 + m) 之大小(有期限時部分結果為期滿,後者不是打平點)。對照 = 分數於段內循環位移後,方向、`touchReward` 與 `fitMove` 整條重算(多標的同一位移);分數由價格算得者另以第 6 點之整條重算為對照;同時試多級、多倍數者做族內校正,並於時間上不重疊之段原樣重驗。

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

方向與幅度(第 9 點)之寫法:

```alias
import WTradeTrend from 'w-trade-trend'
import WStatistic from 'w-statistic'

let W = WTradeTrend
let { rollingRank, makeShifts } = WStatistic
let H = 7 //期限(根)

//①分數: 自備之量 x(與各根對齊)之滾動位階換成 −1 ~ 1, 正為看漲、負為看跌(x 愈高愈看跌者取反號); 是否成立須由使用方檢定
let score = rollingRank(x, { window: 180 }).map((r) => 2 * r - 1)

//②止損距離(對收盤之比例): 只用當根及其以前之資料; 例: 近 42 根之平均 (高 − 低) ÷ 收 之 2 倍
let bars = { high, low, close }
let stop = W.touchBalance(bars, 1).sigma.map((v) => (v > 0 ? 2 * v : NaN))

//③定表: 發現段 [a0, a1); 期限會用到其後 H 根, 故 a1 之後 H 根內不可屬於確認段
let fit = (s) => W.fitMove([{ score: s, result: W.touchReward(bars, s.map((v) => Math.sign(v)), stop, H), lo: a0, hi: a1 }])
let model = fit(score)

//④對照: 分數於發現段內循環位移, 方向與結果整條重算; 看最高級之 2 倍目標(multiples 之索引 1)之 reward 高於多少個對照
let top = (m) => m.grades[m.grades.length - 1].reward[1]
let nul = makeShifts(a1 - a0, { count: 200, seed: 1 }).map((k) => top(fit(score.map((v, i) => (i >= a0 && i < a1 ? score[a0 + (i - a0 + k) % (a1 - a0)] : NaN)))))
console.log(top(model), nul.filter((v) => v >= top(model)).length, nul.length)

//⑤當下: 查表; 模型可先以 JSON 保存
let e = W.estimateMove(JSON.parse(JSON.stringify(model)), score[close.length - 1])
let u = stop[close.length - 1]
if (e.side !== 0 && u > 0) {
    let c = close[close.length - 1]
    console.log(e.side, e.reach, e.reward, e.bars) //方向、各倍數之先達比例、結果之平均、所需根數
    console.log(c * (1 - e.side * u), e.multiples.map((m) => c * (1 + e.side * m * u))) //止損價、各倍數之目標價
}
```

平盤段(近 42 根各根之高皆等於低,`sigma` 為 0)無從定出止損距離,上例以 `NaN` 表示:這些根不計入表,當下遇之亦不出手。`touchReward` 之 `stop` 只收正數與缺值,給 0 即拋錯。

分數與其後漲跌之關係能寫成漂移(每根之期望漲跌)且不限期限者,可改以 `driftMove` 換算而不必定表,前提與限制見〈用法〉之〈由漂移與波動換算〉;漂移是否存在、換算值與 `touchReward` 之實際比例是否相符,仍依第 9 點之對照與核對。

### 二、已檢定之條件(供參考之實例)

下列為三種驗證情境與其下之條件;各條之括號內指明其所屬情境。情境甲、乙(條件 1 ~ 9)估計「當下多半會被事後標為何種狀態」,只有情境丙之目標取自當根之後(見〈定位〉)。除另有說明,位階皆為「自身、同日內相位、前 180 日」之滾動位階(同值與門檻等號之口徑見本節末之〈共同之限制〉),真值趨勢之標註皆為 `trendSegments(y, S, { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 })`(`y` 為日線收盤(日界取 UTC+8)之對數,S 為 7 日或 14 日;3 日尺度幾乎不可推估而未收),各根之狀態以 `trendStates`、轉折以 `turningPoints` 取得(4 小時線以各日第一根對位;條件 9 例外,以收盤對位,見該條)。

**情境甲(趨勢之長期條件;4 小時線)**
- 標的:兩個大型加密貨幣(以穩定幣計價之現貨);兩者同屬一市場、走勢相關,獨立性有限。
- 期間:發現段、時間上不重疊之確認段、更早之前段(三段);各級之機率由發現段所定,後兩段為樣本外。
- 評估:位階分級後各級之實際比例之級序、機率與實際比例之校準、Brier 技巧分數;區隔力以 AUC − 0.5 與對照(循環位移、合成分數)判定,**未以整條重算為對照**(見〈定位〉;事後以整條重算複驗,最高級與最低級之比例差與無結構序列者無從區別)。本情境之條件本身即簡單基準(收盤對均線)或其門檻化與組合,屬描述其與目標之關係,不是對簡單基準之增量(增量之檢定用於情境乙之新量)。

**情境乙(無趨勢之條件;4 小時線與日線)**
- 標的:加密貨幣(以穩定幣計價之現貨)之數十個標的;確認段另含未參與設計之標的,前段亦為多標的。
- 期間:發現段、時間上不重疊之確認段、更早之前段(三段);本節所稱「設計段」即發現段。
- 目標:當下屬 7 日或 14 日尺度之無趨勢(`trendStates` 為 0;尺度由各條註明);簡單基準為以零為中心之 `baseMaFlat`、`baseReturnFlat`(其 S 取目標之尺度;以根數傳入,4 小時線為日數 × 6)。
- 評估:位階對目標之 AUC − 0.5;對簡單基準之增量(扣除基準之位階後,以基準之位階分層之層內 AUC − 0.5 之加權平均);對參照指標之增量(參照指標 = 既有之指標〔w-data-trade 各計算函數之各欄、兩個方向〕中,於設計段對同一目標區隔最強者;同法扣除;各條實際通過之增量以其「證據」所載為準);對照 = 循環位移與同結構之合成分數,取較嚴者(**未以整條重算為對照**;事後以整條重算複驗各條之設計段,除條件 9 外,對簡單基準之增量與無結構序列者無從區別,見〈定位〉);確認段與前段以同一判準原樣重驗(前段至少須同號,另達顯著者稱三段);三段各級之實際比例之級序皆遞增,並檢核校準與 Brier 技巧分數。
- 同一目標之多個條件,其驗證共用同一確認段與前段,**不是彼此獨立之證據**(各量之相關由低到高不等;見長期之條件之後之「同一目標之多個條件與估計器之選用」)。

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
   - 證據:三段成立(含未參與設計之標的);且對既有之效率比(w-data-trade 之 `calcMomz` 之 `er`,期別 `'7day'`、同為 42 根,與決定係數同窗長)另有增量:決定係數對效率比以近 180 日之滾動線性迴歸取殘差,殘差較低者仍較常處於無趨勢(三段皆通過)。殘差之算法:於每根以含當根在內之最近 180 日(4 小時線為 1080 根)之成對原值(決定係數、效率比;不先換位階)以最小平方擬合 決定係數 = a + b × 效率比,當根之殘差 = 當根之決定係數 − (a + b × 當根之效率比);窗內任一對非有效值者該根無值,序列起始處窗未滿(不足 180 日)者一律無值。
   - 已知之限制:增量集中於收盤接近 7 日均線之根(在收盤離均線最近之四分之一層內,決定係數低之一半對高之一半有區隔;離均線最遠之層內無增量);單獨使用之區隔力不強(各級之機率之差有限),宜作為條件之一;與「收盤對均線」有重疊;14 日尺度之 4 小時線版只到線索;換了週期(4 小時線之 42 根為 7 日,日線為 7 根)或真值之尺度即須重驗。

3. **近 7 日日線對數收盤之直線配適之決定係數低 ⇒ 無趨勢**(情境乙;日線)
   - 條件:近 7 根日線對數收盤之直線配適之決定係數(`calcLinFit` 以 `opt.kp: { '7day': 7 }` 自訂之 `rsq`)之位階,四等分。
   - 目標:當下屬 7 日尺度之無趨勢。
   - 證據:三段成立;且對既有之效率比(w-data-trade 之 `calcMomz` 之 `er`,6 日)另有增量(在效率比之位階之同一四分之一層內,決定係數低之一半對高之一半之目標比例差於三段皆為正,惟設計段中效率比最高之層之增量甚小);決定係數對效率比(6 日)以近 180 日之滾動線性迴歸取殘差(算法同條件 2,窗為含當日之最近 180 日),殘差較低者亦較常處於無趨勢(三段皆通過;與上一句為同一問題之另一種檢定,不是獨立之新證據)。
   - 已知之限制:與效率比之位階相關偏高,不是互相獨立之量;與 4 小時線之版本為同一構造之兩個週期,分數不直接比較;限制同上(收盤接近均線時才有增量、宜作為條件之一)。

4. **日線自適應門檻之方向變化,現段之過衝比低 ⇒ 14 日尺度之無趨勢**(情境乙;日線)
   - 條件:w-data-trade 之 `calcDirChangeAdp` 之 `dirRun`(讀 High、Low、Close;日線以 `opt.kp: { '14day': { len: 14, mult: 1 } }` 自訂)之位階,四等分。定義:門檻 = 倍數(此處為 1)× 近 14 日之各日 (高 − 低) ÷ 收之平均,逐根變動;自最近一次轉向(上漲中自極值回落達門檻,或下跌中自極值反彈達門檻;極值、回落與反彈皆以收盤計,High、Low 只用於門檻)之轉折點起,過衝比 = |ln(當根收盤 ÷ 該轉折點)| ÷ ln(1 + 當根門檻)(不帶正負號)。過衝比愈低愈可能無趨勢(分級用 `gradeQuantile(rank, 4, { reverse: true })`)。
   - 目標:當下屬 14 日尺度之無趨勢(真值之 S 為 14)。
   - 證據:三段成立(含未參與設計之標的);且對參照指標另有增量;不是既有量之換寫:分別以固定百分比門檻之同類量(`calcDirChange` 之 `dirRun`)、14 日直線配適之決定係數、收盤對 14 日均線(簡單基準)之位階分層,各分層之層內增量於三段皆為正向。
   - 已知之限制:門檻須依目標之尺度選 —— 狀態機之段長須短於目標之尺度,段長達尺度(門檻倍數過大)時區隔消失;改以 7 日尺度為目標時只有較小之門檻倍數仍有區隔,本條之倍數不可原樣移用於其他尺度(以上為方向性之描述,其他倍數與窗長未經逐一檢定);路徑相依(轉向之狀態自序列之首起算,第一次轉向前無值,起點不同之序列最初數段可能不同);過衝比較高之兩級之無趨勢比例相近,區隔主要來自過衝比較低之兩級;單獨使用之區隔力有限,宜作為條件之一;只於日線檢定,每根為 4 小時之設定未檢定;換了週期、尺度或真值之標註參數即須重驗。

5. **距上次收盤突破前段高低區間之根數多 ⇒ 7 日尺度之無趨勢**(情境乙;4 小時線與日線)
   - 條件:w-data-trade 之 `calcBreakAge` 之 `breakAge`(讀 High、Low、Close)之位階,四等分。突破 = 當根收盤嚴格高於前段(當根之前 7 日,不含當根)之最高價,或嚴格低於其最低價;`breakAge` = 距最近一次突破之根數(當根突破為 0,超過上限者取上限,第一次突破前無值)。根數愈多愈可能無趨勢。設定:4 小時線為內建之 `'7day'`(前段 42 根、上限 360);日線以 `opt.kp: { '7day': { len: 7, cap: 60 } }` 自訂。
   - 目標:當下屬 7 日尺度之無趨勢。
   - 證據:4 小時線與日線各自三段成立(含未參與設計之標的),且各對參照指標另有增量;日線版於分層(與其最接近之既有指標〔w-data-trade 之 `calcBbpb` 之 6 日之 `BBwidth`,即布林帶寬〕之位階、決定係數之位階;兩量各自分層,非交叉分層)之層內增量於三段皆為正向(決定係數最高之層之增量近於零)。
   - 已知之限制:增量集中於收盤接近 7 日均線之根(離均線最遠之層無增量);前段區間之窗等於目標之尺度時區隔最強,窗明顯短於或長於目標之尺度時減弱(方向性之描述,其他窗與上限未經逐一檢定);上限於驗證之資料上未生效(經確認者實際上等於未封頂之齡,上限之值本身未經檢定,上限只在更長之無突破段才生效);4 小時線版與日線版為同一構造之兩個週期,分數不直接比較,兩者之相關偏高,4 小時線版是否只是日線版之重現未另行檢驗;與決定係數類(條件 2、3)為不同之量;單獨使用之區隔力有限,宜作為條件之一。

6. **距上次收盤突破前段收盤區間之根數多 ⇒ 7 日尺度之無趨勢**(情境乙;日線)
   - 條件:同條件 5 之日線版,惟前段區間取前段之最高收盤與最低收盤(`calcBreakAge` 之 `opt.rangeSrc: 'close'`,其餘同條件 5 之日線設定):當根收盤嚴格高於前段之最高收盤,或嚴格低於其最低收盤為突破。根數愈多愈可能無趨勢。
   - 目標:同條件 5。
   - 證據:三段成立(含未參與設計之標的),且對參照指標另有增量。與條件 5 為**不同之量**(相關不高),各自於同一情境經三段確認,可並用(以不同之 `opt.rangeSrc` 分別呼叫);一者之確認不代表另一者,亦不互相取代。
   - 已知之限制:增量集中於收盤**遠離** 7 日均線之根,與條件 5(集中於近均線之根)相反而互補;以條件 5 之位階分層,層內增量於三段皆為正向。只確認日線(前段 7 根、上限 60)之設定,其他週期、窗與上限在收盤區間之版本未檢定,不得由條件 5 之敘述類推;上限未生效之說明同條件 5;單獨使用之區隔力有限,宜作為條件之一。

7. **前段高低區間涵蓋當根收盤之比例高 ⇒ 7 日尺度之無趨勢**(情境乙;4 小時線與日線)
   - 條件:w-data-trade 之 `calcRangeCover` 之 `coverFrac`(讀 High、Low、Close)之位階,四等分。`coverFrac` = 前段(當根之前 N 根,不含當根)之中,高低區間含當根收盤(Low <= 收 <= High,含等於)之根所占之比例;逐根各自判定,與條件 5 只用前段最高與最低者不同(收盤即使在前段最高與最低之間,若落在各根高低區間之間隙,涵蓋之根數仍可為 0)。比例愈高愈可能無趨勢。設定:4 小時線為內建之 `'7day'`(N 為 42 根);日線以 `opt.kp: { '14day': 14 }` 自訂(N 為 14 日,長於目標之尺度)。
   - 目標:當下屬 7 日尺度之無趨勢。
   - 證據:兩個設定各自三段成立(含未參與設計之標的),且各對參照指標另有增量;在分層之層內仍有增量:4 小時線版以條件 5 之位階、以簡單基準之位階分層,層內增量皆於三段為正向;日線版以同兩種分層,層內增量亦於三段為正向,惟確認段有兩層近於零。
   - 已知之限制:窗長與目標之尺度之比之影響未有結論,只於所載兩個設定經確認,其他窗未檢定;比例為整數 ÷ N 之離散值,N 較小時可取之值少;與條件 5 及效率比類之量之相關中等,不是獨立之量;兩個設定之週期與前段之時間長度皆不同(4 小時線之前段為 7 日,日線版為 14 日),分數不直接比較;單獨使用之區隔力有限,宜作為條件之一。

8. **條件 5 之日線版與「決定係數對效率比之殘差」之等權位階和高 ⇒ 7 日尺度之無趨勢**(情境乙;日線;兩個已收錄之量之組合,不需新函數)
   - 條件:兩個成分先各自換成前 180 日之滾動位階,且方向先統一為愈大愈可能無趨勢:(a)條件 5 之日線版之 `breakAge`;(b)條件 3 所述之殘差(日線 7 根之決定係數對 6 日效率比,以近 180 日之滾動線性迴歸取殘差;殘差愈低愈可能無趨勢,故取反號)。兩者等權相加得組合分數,再依〈一〉之流程取一次滾動位階、四等分。
   - 目標:同條件 5。
   - 證據:三段成立(含未參與設計之標的),且對參照指標另有增量;只檢定等權之做法,未檢定其他權重。
   - 已知之限制:是兩個已收錄之量之組合,其成立只表示等權和對簡單基準與參照指標仍有增量,**不是新的因子**,亦不是兩者各自證據之加總;分層之結果:以決定係數之位階分層,層內增量於三段皆為正向;以條件 5 之位階分層,層內增量並非三段皆為正向(確認段之層內增量小,部分層近於零或為負);單獨使用之區隔力有限,宜作為條件之一。

9. **15 日負向動向、前段高低區間涵蓋與直線配適度低之等權位階平均高 ⇒ 7 日尺度之無趨勢(收盤對位之目標)**(情境乙;4 小時線;三個既有之量之組合,不需新函數)
   - 條件:三個成分先各自換成「自身、同日內相位、前 180 個同相位有效值」之滾動位階(w-statistic `rollingRank`,`window` 為 180,`phase` 為台北時之小時 ÷ 4;同值取半;視窗為前 180 個同相位有效值,不含當根),方向先統一為愈大愈可能無趨勢:(A)w-data-trade `calcAdx` 之期別 `'15day'`(4 小時線 90 根)之 `minusDI`(Wilder 平滑之負向動向指標);(B)`calcRangeCover` 之期別 `'7day'`(前段 42 根)之 `coverFrac`(即條件 7 之 4 小時線版之量);(C)`calcLinFit` 之期別 `'7day'`(近 42 根)之 `rsq`(即條件 2 之量;方向相反,故取 1 − 位階)。分數 = (A 之位階 + B 之位階 + (1 − C 之位階)) ÷ 3,不再取一次位階;暖身 1080 根(位階之視窗 180 日 × 每日 6 根)以前、或任一位階無值者為無值(成分 A 自第 180 根〔2 × 90〕起才有值,其位階再待 180 個同相位有效值,故實際首個有值之根在 1080 根之後)。分數愈高愈可能無趨勢(分級用 `gradeQuantile(score, 4)`,不加 `reverse`)。
   - 目標:當下屬 7 日尺度之無趨勢,且 4 小時線各根以**收盤為基準**對位:日線收盤對數之 `trendSegments` 狀態,以 `groupRuns` 之 `last` 給 `lastIndex`、4 小時線之根數給 `n`,以 `trendStates(seg, { lastIndex, n })` 對位(轉折日之最後一根起才為新段;見〈一〉第 1 點)。此與條件 2、5、7 之 4 小時線版所用之各日第一根對位(`firstIndex`)**不同**:目標之標記不同,條件 9 之讀數與條件 2、5、7 之 4 小時線版之讀數不直接互比,亦不可混用兩種對位下之機率。
   - 證據:三段成立(設計段、時間上不重疊之確認段〔含未參與設計之標的〕、更早之前段);且對該目標之最佳單一既有指標(成分 A,即 15 日之 `minusDI`)之增量於三段皆為正:以「優於參照」之量尺,即分數之分層增量減參照之分層增量(分層之做法同〈一〉第 6 點)。以上之對照為循環位移與同結構之合成分數;事後以整條重算複驗,設計段高於無結構序列、確認段同向而未達顯著,高出之部分主要來自成分 A ⇒ 就「市場之資訊」而言只屬線索。
   - 已知之限制:是三個已收錄或既有之量之等權組合,**不是新的因子**,亦不是各量證據之加總;對參照之增量之來源,研究上之拆解有兩項,**皆只於設計段所得、未經確認段,不得讀成已確認**:①於設計段檢驗,把成分 A 換成對稱之 DI 交叉之折疊版(同期別 `'15day'` 之 `DIcross`〔= `plusDI` − `minusDI`〕取 −|值|,即中心為 0 之折疊;位階之作法與方向同成分 A)後,增量明顯降低,故對參照之增量可能有一部分來自方向偵測之不對稱;②於設計段檢驗,資訊可能主要在日之尺度:同一公式改於日線聚合上計算、以收盤為錨鋪回 4 小時線之版本不弱於 4 小時線版,而 4 小時線版扣除日線版後之殘差近乎無區隔力(該日線版**未確認**:未經確認段,本條之結論只指 4 小時線版,不因此項而改以日線版);另於設計段檢驗,三個成分兩兩於簡單基準之各層內近乎無關(未經確認段);與條件 2、7 共用成分(C 即條件 2 之量,B 即條件 7 之 4 小時線版之量),彼此不是獨立之證據;單獨使用之區隔力有限,宜作為條件之一;以之過濾順勢規則之實用價值未經確認。

條件 4 ~ 7 之量之取得(日線;各函數回傳 Promise,resolve 為各期結果之陣列,各元素為 `{ period, len, vs }`(下列各呼叫只有一期,取 `[0].vs`);`vs` 之各元素為 `{ time, 欄 }` 且自第一個有效值之根起算,不與 `bars` 等長,須依 `time` 對位後才可交給 `rollingRank`;`bars` 各筆之 `High`、`Low`、`Close` 須為正之有限數(數字字串不收)且 `Low <= Close <= High`,否則整批拒收;`time` 原樣帶至輸出(不檢核),供對位):

```alias
import wdt from 'w-data-trade'

//條件 4: 欄 dirRun
let adp = await wdt.calcDirChangeAdp(bars, 'Close', { kp: { '14day': { len: 14, mult: 1 } } })
//條件 5: 欄 breakAge(4 小時線免給 kp);條件 6: 另給 rangeSrc: 'close'
let brk = await wdt.calcBreakAge(bars, 'Close', { kp: { '7day': { len: 7, cap: 60 } } })
let brkC = await wdt.calcBreakAge(bars, 'Close', { kp: { '7day': { len: 7, cap: 60 } }, rangeSrc: 'close' })
//條件 7: 欄 coverFrac(4 小時線免給 kp)
let cov = await wdt.calcRangeCover(bars, 'Close', { kp: { '14day': 14 } })
```

條件 9 之量之取得(4 小時線;各計算函數皆用內建週期表,免給 `kp`;`bars` 每根之 `time` 為台北時間之 `'YYYY-MM-DDTHH:00:00'`,每根之起始小時須為 4 之倍數,否則 `rollingRank` 之 `phase` 非整數而拋錯;輸出之形與對位之說明同上,惟 `calcAdx`、`calcLinFit` 之內建週期表各有 9 期,依 `period` 取所需之一期,`calcRangeCover` 之內建週期表只有 `'7day'`):

```alias
import wdt from 'w-data-trade'
import WStatistic from 'w-statistic'

let { rollingRank } = WStatistic

//各量依 time 對位成與 bars 等長之序列(vs 不與 bars 等長; 無值者為 NaN)
let byTime = (rs, period, field) => {
    let m = new Map(rs.find((r) => r.period === period).vs.map((v) => [v.time, v[field]]))
    return bars.map((b) => (Number.isFinite(m.get(b.time)) ? m.get(b.time) : NaN))
}
let adx = await wdt.calcAdx(bars, 'Close') //欄 minusDI, 期別 '15day'(90 根)
let cov = await wdt.calcRangeCover(bars, 'Close') //欄 coverFrac, 期別 '7day'(42 根)
let lin = await wdt.calcLinFit(bars, 'Close') //欄 rsq, 期別 '7day'(42 根)

//各自之位階: 同日內相位(台北時之小時 ÷ 4, 為 0 ~ 5)、前 180 個同相位有效值
let phase = bars.map((b) => Number(b.time.slice(11, 13)) / 4)
let rk = (x) => rollingRank(x, { window: 180, phase })
let a = rk(byTime(adx, '15day', 'minusDI'))
let b = rk(byTime(cov, '7day', 'coverFrac'))
let c = rk(byTime(lin, '7day', 'rsq'))

//分數 = (A + B + (1 - C)) ÷ 3; 暖身 1080 根以前、或任一位階無值者為 NaN
let score = bars.map((_, i) => (i < 1080 ? NaN : (a[i] + b[i] + (1 - c[i])) / 3))
```

**同一目標之多個條件與估計器之選用**(並列比較;**不是新的確認**,不屬上列之條目)

- 目標為 7 日尺度之無趨勢者,條件 2、3、5、6、7、8 皆可作估計器(條件 9 之目標以收盤對位,與此處各日第一根對位之目標不同,不在此列,見下);目標為 14 日尺度者,所收錄者為條件 4。同一目標之各條共用同一確認段與前段,**彼此不是獨立之證據**。各量之相關:同一族(決定係數類、突破類、涵蓋類)內多較高,惟條件 5 與條件 6(前段高低區間與收盤區間之突破)之相關不高;「決定係數對效率比之殘差」類與突破、涵蓋類近乎正交,故兩類之組合有增益之可能。
- 並列比較之做法(判準先寫、各段只讀一次):量尺一律為對簡單基準之增量(〈一〉第 6 點);同組各估計器對齊到同一可評之樣本;組合 = 各成分之位階之等權平均,**組合只在設計段選定**,確認段與前段各只讀一次。選用之規則事先寫定:組合之設計段增量須比最佳單一者高出至少一個標準差(此標準差 = 最佳單一者之增量於設計段之循環位移對照之分佈之標準差),確認段與前段之增量須皆高於最佳單一者,三段對參照指標之增量皆為正;多個組合合格時取設計段增量最高者,相差不及一個標準差時取成員較少者;無合格者取設計段增量最高之單一。上述採用條件含確認段與前段之讀數,故該兩段對「是否採用組合」不是獨立之檢驗。另有一條同為事先寫定之規則(本節前版漏載),只決定是否並列說明,不改變選用:無合格組合而取單一者時,若該單一者於確認段或前段落後同組另一單一者達一個標準差以上,兩者並列說明。此規則之標準差與選用規則者不同:為被選定之單一者之增量於其落後之該段(確認段或前段)之循環位移對照之分佈之標準差。寫定此規則時未指明所指為何一標準差,上述取法是看過結果後所定之讀法(換用同組另一者之標準差,日線 14 日尺度之並列與否不變);規則本身仍為事先寫定。
- 結果之讀法(供參考之實例;情境乙):
  - 日線 7 日尺度:依上述規則取單一者(條件 7 之日線版;建議,不是新的確認);組合(全部成員之組合、各族最佳者之組合)之設計段增量皆未達門檻。並列說明之規則未觸發(被選定之單一者於確認段落後同組另一單一者未達該規則之門檻,於前段為組內最高)。
  - 4 小時線 7 日尺度:條件 5 之 4 小時線版與「條件 2 之決定係數對效率比之殘差」之等權位階平均,**建議、未確認**:設計段達門檻,確認段與前段之增量亦高於最佳單一者,三段對參照指標之增量皆為正;成員較多之組合略高,但與其差不及一個標準差,依規則取成員較少者。條件 9 為另一份研究(目標以收盤對位,見條件 9)經三段確認之組合,其對位與本段所比較之各估計器(各日第一根對位)不同,故不併入本段之並列比較;本段所載「建議、未確認」仍只指其原研究之對位,結論不因條件 9 而改。
  - 日線 14 日尺度:組合不採(設計段未達門檻),依規則取設計段增量最高之單一 —— 前 28 日以成交量為權重之涵蓋比例(見下);其於確認段之增量落後條件 4,且差達上述並列說明之門檻,故與條件 4 並列說明(不改選用);成交量權重之版本之設計段之讀數可能偏高;組合於確認段之讀數較穩一事只屬線索(組合未達設計段之門檻,不作選用之依據)。兩者之量皆可由 w-data-trade 取得:條件 4 為 `calcDirChangeAdp`(設定見條件 4),成交量權重之版本為 `calcRangeCover`(給 `opt.weight: 'volume'`、`opt.kp: { '28day': 28 }`)。
- 限制:被比較者皆因通過確認段與前段而入選,單一與組合於該兩段之讀數皆有入選偏差,只作描述;組合是事後之構造,**不是新的確認**;以標準差為單位之差不是成對差之檢定(估計器彼此相關);單獨之區隔力有限,各級之機率之差有限,宜作為條件之一。使用方須以自己之設計段選定估計器或組合,再以確認段與前段各檢驗一次,不可沿用本節之選用。
- **以成交量為權重之涵蓋比例(14 日尺度之無趨勢;前 28 日)不另立條目**:定義 = 前 28 日(不含當日)之中,高低區間含當日收盤之各日之成交量之和 ÷ 前 28 日成交量之總和(逐日各自判定,同條件 7,只是以成交量加權),方向為比例愈高愈可能無趨勢,於其情境(日線、14 日尺度)三段成立。不另立之理由:①量之本身由 w-data-trade 之 `calcRangeCover` 即可取得(以成交量為權重者給 `opt.weight: 'volume'`,以日內振幅為權重者給 `'range'`;前 28 日以 `opt.kp: { '28day': 28 }` 自訂;本套件不依賴 w-data-trade);②研究上之拆解:權重之增量與以日內振幅(ln(高 ÷ 低))為權重者無從分辨,故增量不能歸於成交量之價位分布,較宜視為「大振幅之日是否涵蓋當日收盤」;③確認段中,以條件 7 之日線版之位階分層後,層內無增量,即其區隔力多與等權之涵蓋比例重疊(等權之 28 日窗版未經確認);④確認段之 Brier 技巧分數近於零(級序與區隔力雖通過,機率之增益不明顯)。使用方若要加權,宜同時試等權與以日內振幅為權重之版本,並對條件 4、條件 7 之日線版並列比較,不單獨當新資訊。

**短期之條件**(皆為情境丙;H 為其後之根數)

10. **近 3 根報酬之位階極低(急跌)⇒ 其後 2 根向下碰觸較多**:條件 = `baseReturn(close, 3)` 之位階 <= 0.2;目標 = 其後 2 根「觸及下方」減「觸及上方」之差為正;證據:三段成立。限制:下行之續行只及 2 根(6 根之期限未成立);在後來之一段跌勢期間之重驗中更強,依行情而定,換行情後須重驗。
11. **兩個標的於同一根皆急跌 ⇒ 各自其後 2 根向下碰觸較多**:條件 = 兩個標的於同一根皆符合條件 10(各以自身之位階判定);目標同條件 10;證據:三段成立。限制:涵蓋之根少於單一標的之條件 10。
12. **近 3 根報酬之位階極高(急漲)⇒ 其後 2 根向上碰觸較多**:條件 = `baseReturn(close, 3)` 之位階 >= 0.8;目標 = 其後 2 根「觸及上方」減「觸及下方」之差為正;證據:三段成立。限制:做多側之條件於後來之一段跌勢期間不成立,屬依行情而定,只於漲勢期間成立。
13. **兩個標的於同一根皆急漲 ⇒ 各自其後 2 根與 6 根向上碰觸較多**:條件 = 兩個標的於同一根皆符合條件 12;目標 = 其後 2 根與其後 6 根各為一個目標;證據:三段成立;限制同條件 12。
14. **大方向為漲(收盤對 14 日均線之位階於最高四分之一)⇒ 其後 6 根向上碰觸較多**:條件 = `baseMaRatio(close, 14 × 6)` 之位階 >= 0.75;目標 = 其後 6 根「觸及上方」減「觸及下方」之差為正;證據:三段成立;限制同條件 12。

**共同之限制**:上列證據取得時之位階之同值與門檻之等號之口徑,與 w-statistic 之預設(位階同值取半、門檻含等號以容差判定)可能略異;以預設重算時,涵蓋率與各級之機率略有不同,結論須以使用方自己之重算為準。

### 三、換標的或換真值時要重驗之項目(檢查清單)

- [ ] 真值之標註:`trendSegments` 之尺度 S、`q`、`minSlope`、`minR2` 是否沿用?換了者,目標(漲勢、跌勢、無趨勢、轉折)全部重新標記,條件與基準須全部重驗;日界、週期與 `firstIndex`(或 `lastIndex`)之對位是否仍正確(各日之根數、缺根)。
- [ ] 真值之終點:各段之真值是否由各自固定終點之資料分段、段末是否捨去(至少最長尺度加緩衝);新增資料後較早各根之標記可能改變,不得拿舊之機率直接配新之標記。
- [ ] 標的:市場、資產類別、流動性、交易時段(24 小時或有休市)是否相同?日內相位(每日根數)與位階之窗長是否仍合用?確認段是否含未參與設計之標的?標的之間之相關是否使有效樣本遠少於標的數?
- [ ] 週期與期別:同一量在不同週期之窗長是否等價(例:4 小時線 42 根與日線 7 根皆為 7 日,但雜訊不同);兩者不直接比較分數。
- [ ] 量之參數與目標之尺度:過衝比之門檻倍數、突破根數之前段窗與上限、涵蓋比例之窗,是否仍相稱於你之目標之尺度?(換了 S 或週期即須重驗,不可原樣移用;如過衝比之門檻倍數過大時區隔消失;涵蓋比例只於所載設定經確認,其窗長與目標之尺度之比之影響未有結論)
- [ ] 方向與暖機:各量於你之真值下是否仍為「愈高(或愈低)愈可能無趨勢」之同一方向?狀態機類之量(過衝比)自序列之首起算、起點不同者最初數段可能不同,各量第一筆有效值之前之根與位階之暖機段是否已自樣本排除?
- [ ] 同一目標之多個條件與估計器:是否把共用同一確認段與前段之多個條件當成獨立之證據?估計器或組合是否只在設計段選定,確認段與前段各只讀一次、判準事先寫定?
- [ ] 期間:是否有時間上不重疊之確認段與更早之前段?各段之行情(漲、跌、盤整)之基本比例是否差異甚大?條件是否只在某種行情成立(如做多側之短期條件)?
- [ ] 簡單基準:是否扣除近 S 期報酬與收盤對 S 期均線(目標為無趨勢者用以零為中心之基準)?層內是否仍有區隔?
- [ ] 對照:目標由事後真值而來者(當下之狀態、轉折之鄰近、其後 H 根內有某種轉折),是否以整條重算(`flipBars` 重抽價格,條件、基準、真值全部重算)為對照?其餘是否以循環位移(位移取每日根數之倍數)與無訊號之合成資料雙重對照並取較嚴者?循環位移要求分數與目標至少一側之持續長度遠短於段長,否則須以同結構之無訊號資料模擬校準;同時試多格者是否做族內校正?
- [ ] 判準先寫:主要統計量、門檻、族之範圍、分段、通過之定義是否在計算前寫定?嘗試之次數是否如實記?各段是否只依判準判一次?
- [ ] 機率:各級之機率是否以自己之發現段重新擬合(`fitGradeProbs`)?格內樣本不足者是否退回基本比例?是否以「級」而非絕對機率使用?
- [ ] 口徑:位階之同值(`ties`)與門檻之等號是否與證據取得時一致?不一致時重算涵蓋率與各級之機率。

## Tests

`npm test`(`test/unit-*.test.mjs`;合成資料,不連網、不讀外部資料)。`trendSegments` 以移入前之參考實作之凍結副本(`test/tools/trendSegOrig.mjs`)對照非退化輸入之切法與方向,以兩趟法之直接回歸與窮舉切法(`test/tools/refTrend.mjs`)為獨立參考解;`unit-causal` 驗特徵類函數只用當根及其以前之資料;`unit-integration` 驗本套件之輸出交給 w-statistic 之接縫;`unit-readme` 執行本檔〈用法〉之範例並比對所註之輸出。

## Breaking changes

### `fitVol`、`estimateVol` 把只差捨入之漲跌記為 0

收盤相鄰兩根之對數漲跌絕對值不大於 2^-46(約 1.4e-14,即收盤之末幾位之抖動)者改記為 0,與本套件其餘以高低收為輸入之推估一致。只含此等漲跌之視窗不可算(`estimateVol` 為 `NaN`、`fitVol` 不計該根);一般收盤之結果逐位不變。原依此等抖動而定出係數之序列,現可能改拋「係數無從定出」。

### 讀陣列長度改用 wsemi 之 `arrLength`

回報長度少於實際之代理物件(Proxy),原會照所報之長度收下(其後之元素靜默略過),現以固定訊息 `must be a readable array` 拒絕;讀取屬性描述即拋錯之代理物件亦然。型別陣列取其內部之長度,不受自訂之 `length` 屬性影響。一般陣列與型別陣列之結果不變。

### `opt.firstIndex`、`opt.lastIndex` 之元素須為陣列之索引

`trendStates`、`turningPoints`、`turnTarget` 之 `opt.firstIndex`、`opt.lastIndex`,其元素超過 4294967294(陣列索引之上限)者一律拋錯;前一版之 `turningPoints` 會接受而回傳不可能存在之位置.元素無效之訊息由 `invalid opt.firstIndex[<索引>]: must be a non-negative integer` 改為 `invalid opt.firstIndex[<索引>]: must be an integer from 0 to 4294967294`(`opt.lastIndex` 同);該鍵一經讀取即拋錯者(存取器)之訊息由 `must be an array of non-negative integers` 改為 `must be an array of integers from 0 to 4294967294`.比對此二訊息者須改.

### `touchReward` 之目標距離溢位或下溢為 0 者為 `NaN`

倍數 × 止損距離不是有限正數時(如止損距離 5e-324 之 0.5 倍),該倍數之 `outcome`、`reward`、`bars` 為 `NaN`;前一版於下溢為 0 時,價格未動即記為達到.其餘倍數與一般大小之輸入不變.

### `groupRuns` 之鍵 −0 記為 0

鍵為 `-0` 時,輸出之 `keys` 為 `0`(分組不變:`-0` 與 `0` 本就相同).以 `Object.is` 或嚴格之深層比較核對 `keys` 者才看得到差別.

### 入口不再有 default 匯出

`w-trade-trend/src/WTradeTrend.mjs` 只有具名匯出。以原始碼路徑取用整組者改 `import * as W from 'w-trade-trend/src/WTradeTrend.mjs'`(命名空間物件,不可擴充、不可改寫);以套件名 `import WTradeTrend from 'w-trade-trend'`(UMD)取得整組之寫法不變,惟該物件不再含 `default` 鍵。

### `opt.n` 單獨給之訊息指出兩個對位鍵

新增 `opt.lastIndex`(與 `opt.firstIndex` 擇一)後,`trendStates`(與轉交之 `turnTarget`)於兩鍵皆未給而給了 `opt.n` 時,不論 `n` 之值一律拋 `invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex`。前一版之訊息依 `n` 之值而異:`n` 為正整數時為 `invalid opt.n: must be given only together with opt.firstIndex`,`n` 無效時(如 `{ n: 0 }`、`{ n: 'x' }`)為 `invalid opt.n: must be a positive integer greater than the last element of opt.firstIndex`;兩者皆改為上述一則,以訊息字串比對者須隨升版調整。其餘輸入(含只給 `firstIndex` 者)之輸出與訊息不變。

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-trade-trend/global.html).
