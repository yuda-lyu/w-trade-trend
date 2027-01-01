import { fail, toNum, readArr, readObj, readPositives, readInt, readRange, pow2Of } from './check.mjs'
import { checkHighLow } from './bars.mjs'
import { ssSum, winMean } from './num.mjs'
import { ROUNDING, squaresOf, lnVarOf, lnRatio } from './vol.mjs'


//內部共用(不對外匯出): 日曆節奏之波動(fitRhythm、fitRhythmVol、estimateRhythmVol 共用之讀取與自變數; 規則帳本 E9 ~ E11)


//PERIOD, 週期之根數之範圍與描述: 1 根之週期沒有節奏可言
let PERIOD = [{ min: 2 }, 'an integer greater than 1']


//FLAT, 窗內各根之 ½ ln 形狀之最大差不大於此者視為無差異(形狀之各值只差捨入): 斜率之分母為 0, 除之即成任意之值
let FLAT = 1e-9


//readSeries, 一條序列之 high、low、close、first(get 為 readObj 所回之讀取函數) ⇒ { H, L, C, first }(價格之有效數字須 > 0, 非有效數字為缺值)
let readSeries = (get, nm, period) => {
    let C = readPositives(get('close'), `${nm}.close`)
    let read = (key) => {
        let a = readPositives(get(key), `${nm}.${key}`)
        if (a.length !== C.length) {
            throw fail(`${nm}.${key}`, 'an array with the same length as close')
        }
        return a
    }
    let H = read('high')
    let L = read('low')
    checkHighLow(H, L, nm)
    let first = readInt(get('first'), `${nm}.first`, { min: 0, max: period - 1 }, 'a non-negative integer less than the period')
    return { H, L, C, first }
}


//readFitItem, 定式之一條序列 { high, low, close, first, lo, hi } ⇒ { H, L, C, first, lo, hi }
let readFitItem = (x, nm, period) => {
    let get = readObj(x, nm, 'an object { high, low, close, first, lo, hi }')
    let s = readSeries(get, nm, period)
    return { ...s, ...readRange(get, nm, s.C.length, 'close') }
}


//scaleSpec, 定尺度所用之漲跌根數之範圍與描述: 不少於週期(視窗內每格至少 1 根, 方能各格均權; 見 weightsOf)
let scaleSpec = (period) => [{ min: period }, 'an integer not less than the period']


//readRhythm, fitRhythm 之結果(可為經 JSON 往返者) ⇒ { period, scaleWindow, shape }(皆為副本; 其餘欄不讀)
let readRhythm = (v, name) => {
    let get = readObj(v, name, 'an object { period, scaleWindow, shape } (the result of fitRhythm)')
    let period = readInt(get('period'), `${name}.period`, ...PERIOD)
    let scaleWindow = readInt(get('scaleWindow'), `${name}.scaleWindow`, ...scaleSpec(period))
    let shape = readArr(get('shape'), `${name}.shape`, (u, k) => {
        let x = toNum(u)
        if (!(x > 0)) {
            throw fail(`${name}.shape[${k}]`, 'a positive number')
        }
        return x
    })
    if (shape.length !== period) {
        throw fail(`${name}.shape`, 'an array with one element per slot of the period')
    }
    return { period, scaleWindow, shape }
}


//weightsOf, 尺度視窗(W 根)內各根之權重: W 為週期之整數倍時各格之根數相同, 回 null(即各根均權);
//  否則視窗內有些格多 1 根, 逐根均權會使分母隨第 i 根之格而變、形狀受偏, 改為各格均權(先各格平均、再各格平均): 第 o 根(視窗內之次序)之權重 = 1 ÷ 其格於視窗內之根數
//  權重只與 o 有關(第 o 根之格之根數: o mod period < W mod period 者 k + 1、其餘 k, k = floor(W ÷ period)), 與第 i 根無關
let weightsOf = (W, period) => {
    let k = Math.floor(W / period)
    let rem = W % period
    return rem === 0 ? null : Array.from({ length: W }, (_, o) => 1 / (o % period < rem ? k + 1 : k))
}


//lnScaleOf, 第 i 根之尺度(其前 W 根漲跌之均方)之自然對數: 不足 W 根、其中有缺值、全無漲跌者 NaN; buf 為長度 W 之工作陣列(逐根重用)
let lnScaleOf = (s, i, W, weights, period, buf) => {
    if (weights === null) {
        return lnVarOf(s, i - 1, W)
    }
    if (!(s.run[i - 1] >= W)) {
        return NaN
    }
    let from = i - W
    let M = 0
    for (let o = 0; o < W; o++) {
        M = Math.max(M, s.sq[from + o])
    }
    //先以 2 之冪縮放(精確)再加總(同 core/num 之 winMean)
    let p = pow2Of(M)
    for (let o = 0; o < W; o++) {
        buf[o] = s.sq[from + o] * p * weights[o]
    }
    let v = ssSum(buf) / period / p
    return v > 0 ? Math.log(v) : NaN
}


//relativeOf, 一條序列之相對高低幅 ⇒ { g, y }: g 為各根之 ln(高 ÷ 低); y = ln(g ÷ 其前 scaleWindow 根(不含當根)漲跌之均方根), g 為 0、該均方根為 0 或其中有缺值者 NaN
//scaleWindow 不是週期之整數倍時均方以各格均權計(見 weightsOf; 規則帳本 E9); 只差捨入之高低幅與漲跌(見 core/vol 之 ROUNDING)記為 0
let relativeOf = ({ H, L, C }, scaleWindow, period) => {
    let g = H.map((h, i) => {
        let d = lnRatio(h, L[i])
        return d <= ROUNDING ? 0 : d
    })
    let s = squaresOf(C)
    //視窗不小於根數者沒有任何一根可取足其前 W 根, 不配置權重(極大之 scaleWindow 不耗記憶體)
    let weights = scaleWindow < C.length ? weightsOf(scaleWindow, period) : null
    let buf = weights === null ? null : new Array(scaleWindow)
    let y = g.map((x, i) => {
        if (!(x > 0 && i > 0)) {
            return NaN
        }
        return Math.log(x) - lnScaleOf(s, i, scaleWindow, weights, period, buf) / 2
    })
    return { g, y }
}


//prepare, 一條序列之各根之量: slot 之格、y、V(Parkinson 之變異)、run(至該根止連續有 V 之根數)、block(至該根止一個週期之 V 之平均, 不足者 NaN)
let prepare = (series, { period, scaleWindow, shape }) => {
    let { g, y } = relativeOf(series, scaleWindow, period)
    let V = g.map((x) => x * x / (4 * Math.LN2))
    let run = []
    for (let i = 0; i < V.length; i++) {
        run.push(Number.isNaN(V[i]) ? 0 : (i > 0 ? run[i - 1] : 0) + 1)
    }
    let block = V.map((_, i) => (run[i] >= period ? winMean(V, i - period + 1, i) : NaN))
    let half = shape.map((x) => Math.log(x) / 2)
    return { period, first: series.first, half, y, V, run, block }
}


//slotOf, 第 i 根之格
let slotOf = (p, i) => (p.first + i) % p.period


//depthAt, 第 i 根之節奏明顯程度: 近 depthWindow 根(含當根)中有 y 者, y 對 ½ ln 形狀(其格)之最小平方斜率(含截距); 有 y 者不足 minDepth、各根之 ½ ln 形狀無差異者 NaN
//逐窗直接計算(不以累加值相減, 長序列無漂移)
let depthAt = (p, i, { depthWindow, minDepth }) => {
    let from = Math.max(0, i - depthWindow + 1)
    let n = 0
    let sx = 0
    let sy = 0
    let min = Infinity
    let max = -Infinity
    for (let j = from; j <= i; j++) {
        let v = p.y[j]
        if (!Number.isNaN(v)) {
            let x = p.half[slotOf(p, j)]
            n++
            sx += x
            sy += v
            if (x < min) {
                min = x
            }
            if (x > max) {
                max = x
            }
        }
    }
    if (!(n >= minDepth && max - min > FLAT)) {
        return NaN
    }
    let mx = sx / n
    let my = sy / n
    let sxx = 0
    let sxy = 0
    for (let j = from; j <= i; j++) {
        let v = p.y[j]
        if (!Number.isNaN(v)) {
            let dx = p.half[slotOf(p, j)] - mx
            sxx += dx * dx
            sxy += dx * (v - my)
        }
    }
    return sxy / sxx
}


//factorsOf, 各格之快慢 f(s) = shape_s^depth ÷ 各格之平均(先減最大之指數再取指數, 不溢位)
let factorsOf = (p, depth) => {
    let e = p.half.map((x) => 2 * x * depth)
    let top = e.reduce((m, x) => Math.max(m, x), -Infinity)
    let v = e.map((x) => Math.exp(x - top))
    let mean = winMean(v, 0, v.length - 1)
    return v.map((x) => x / mean)
}


//paceAt, 其後 h 根各格快慢之平均之平方根: 整數個週期之部分各格之平均恆為 1, 只逐根加其餘數(h 再大亦不逐根走)
let paceAt = (p, f, i, h) => {
    let rest = h % p.period
    let s = h - rest
    for (let j = 1; j <= rest; j++) {
        s += f[slotOf(p, i + j)]
    }
    return Math.sqrt(s / h)
}


//lnRowAt, 第 i 根之自變數(次序: windows、cycles): 任一為 0、含缺值或歷史不足者回 null
//  windows: 近 w 根「V ÷ 其格之快慢(以第 i 根當下者)」之平均
//  cycles: 近 c 個週期之 V 之平均 = 各週期之平均(block)之平均; 最長者不足而達 minCycles 個週期者, 取現有之整數個週期
let lnRowAt = (p, f, i, { windows, cycles, minCycles }) => {
    let row = []
    for (let w of windows) {
        if (!(p.run[i] >= w)) {
            return null
        }
        let q = new Array(w)
        for (let k = 0; k < w; k++) {
            let j = i - w + 1 + k
            q[k] = p.V[j] / f[slotOf(p, j)]
        }
        row.push(Math.log(winMean(q, 0, w - 1)))
    }
    let have = Math.floor(p.run[i] / p.period)
    for (let k = 0; k < cycles.length; k++) {
        let c = k === cycles.length - 1 && have >= minCycles ? Math.min(cycles[k], have) : cycles[k]
        if (!(have >= c)) {
            return null
        }
        let q = new Array(c)
        for (let u = 0; u < c; u++) {
            q[u] = p.block[i - u * p.period]
        }
        row.push(Math.log(winMean(q, 0, c - 1)))
    }
    return row.every((x) => Number.isFinite(x)) ? row : null
}


export {
    PERIOD,
    scaleSpec,
    readSeries,
    readFitItem,
    readRhythm,
    relativeOf,
    prepare,
    slotOf,
    depthAt,
    factorsOf,
    paceAt,
    lnRowAt
}
