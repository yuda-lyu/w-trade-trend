import simpleStatistics from 'w-statistic/src/simpleStatistics.mjs'
import { pow2Of } from './check.mjs'


//內部共用(不對外匯出): 數值之共用計算(規則帳本 C3)
//  - 加總一律用 simple-statistics 之 sum(Kahan–Babuska 補償; 經 w-statistic 之公開匯出 simpleStatistics 取用, 不自寫補償加總; dspec〈函數歸屬與數值計算來源〉二)
//  - 視窗之平均先以 2 之冪縮放(精確)使最大絕對值落在 [1, 2), 極大之量級不溢位、極小之量級不失精度, 再換回原單位


let ssSum = simpleStatistics.sum


//winMean, a[lo..hi](含兩端; 皆為有限數)之平均: 逐窗以 2 之冪縮放後補償加總
let winMean = (a, lo, hi) => {
    let L = hi - lo + 1
    let M = 0
    for (let k = lo; k <= hi; k++) {
        let u = Math.abs(a[k])
        if (u > M) {
            M = u
        }
    }
    let s = pow2Of(M)
    let buf = new Array(L)
    for (let k = 0; k < L; k++) {
        buf[k] = a[lo + k] * s
    }
    return (ssSum(buf) / L) / s
}


//diffScaleOf, 逐根差(depth 次)不溢位之 2 之冪縮放: 有限值之最大絕對值 > 2^1020 者取 2^−3(縮放後 < 2^1021, 兩次差 < 2^1023), 其餘 1(不縮放, 次正規數不失精度)
//逐根差只供正規化(除以近 N 根之最大絕對值), 縮放之因子於比值中相消
let diffScaleOf = (a) => {
    let M = 0
    for (let i = 0; i < a.length; i++) {
        let u = Math.abs(a[i])
        if (u > M && u !== Infinity) {
            M = u
        }
    }
    return M > Math.pow(2, 1020) ? Math.pow(2, -3) : 1
}


//hypotOf, 歐氏距離 sqrt(Σ d²)(d 皆為有限數或 ±Infinity): 以最大絕對值縮放後補償加總, 不因平方溢位或下溢;
//不用 Math.hypot(...ds): 展開參數有上限(實測 15 萬個即 RangeError: Maximum call stack size exceeded; 外審 2026-12-03 指出)
let hypotOf = (ds) => {
    let m = 0
    for (let i = 0; i < ds.length; i++) {
        let u = Math.abs(ds[i])
        if (u > m) {
            m = u
        }
    }
    if (m === 0 || m === Infinity) {
        return m
    }
    let buf = new Array(ds.length)
    for (let i = 0; i < ds.length; i++) {
        let q = ds[i] / m
        buf[i] = q * q
    }
    return m * Math.sqrt(ssSum(buf))
}


//negAbsLog1p, 比 − 1(baseMaRatio、baseReturn 之輸出)⇒ −|ln(比)|(= −|log1p(比 − 1)|; 以零為中心): 非有限者、比 − 1 捨入為 −1 者(比約 5.6e-17 以下, log1p 為 −Infinity)為 NaN; 不輸出 −0
let negAbsLog1p = (v) => {
    //log1p(NaN)、log1p(Infinity) 非有限, log1p(−1) = −Infinity: 一律 NaN
    let u = Math.log1p(v)
    if (!Number.isFinite(u)) {
        return NaN
    }
    return u === 0 ? 0 : -Math.abs(u)
}


export {
    ssSum,
    winMean,
    diffScaleOf,
    hypotOf,
    negAbsLog1p
}
