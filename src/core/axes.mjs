import { missingPrefix } from './check.mjs'
import { diffScaleOf } from './num.mjs'


//內部共用(不對外匯出): 建軸之計算(規則帳本 X2、X3; normValue、normMaxAbs、speed、accel、turnRate、buildAxes 共用)
//輸入 a 皆為已檢測之一般陣列(有限數或 NaN); 視窗 = 第 i − W + 1 ~ i 根(含當根); 視窗不足或含缺值者 NaN; 只用當根及其以前


//noNegZero, −0 記為 0(比值下溢為 −0 者; 不輸出 −0, 規則帳本 C3); 其餘(含 NaN)原樣
let noNegZero = (v) => (v === 0 ? 0 : v)


//normCore, 近 W 根正規化: 有號 = x ÷ 最大絕對值(全為 0 者 0); 無號 = 最小 ~ 最大線性映至 −1 ~ +1(全同者 0); 皆截於 [−1, 1]
//無號之全距溢位(如 −1e308 ~ 1e308)時改以半值計算(精確之 2 之冪縮放, 比值不變)
let normCore = (a, W, signed) => {
    let n = a.length
    let bp = missingPrefix(a)
    let r = new Array(n).fill(NaN)
    for (let i = W - 1; i < n; i++) {
        if (bp[i + 1] - bp[i - W + 1] > 0) {
            continue
        }
        let lo = Infinity
        let hi = -Infinity
        for (let k = i - W + 1; k <= i; k++) {
            if (a[k] < lo) {
                lo = a[k]
            }
            if (a[k] > hi) {
                hi = a[k]
            }
        }
        let v
        if (signed) {
            let m = Math.max(Math.abs(lo), Math.abs(hi))
            v = m > 0 ? a[i] / m : 0
        }
        else if (hi > lo) {
            let span = hi - lo
            let t = Number.isFinite(span) ? (a[i] - lo) / span : (a[i] / 2 - lo / 2) / (hi / 2 - lo / 2)
            v = 2 * t - 1
        }
        else {
            v = 0
        }
        r[i] = noNegZero(Math.max(-1, Math.min(1, v)))
    }
    return r
}


//maxAbsCore, x ÷ 近 W 根(含當根)之最大絕對值(最大絕對值為 0 者 0)
let maxAbsCore = (a, W) => {
    let n = a.length
    let bp = missingPrefix(a)
    let r = new Array(n).fill(NaN)
    for (let i = W - 1; i < n; i++) {
        if (bp[i + 1] - bp[i - W + 1] > 0) {
            continue
        }
        let m = 0
        for (let k = i - W + 1; k <= i; k++) {
            let v = Math.abs(a[k])
            if (v > m) {
                m = v
            }
        }
        r[i] = m > 0 ? noNegZero(a[i] / m) : 0
    }
    return r
}


//diffNormCore, order 次逐根差之近 W 根最大絕對值正規化(order 1 = 速度, 2 = 加速度: 原始差之差, 不是正規化後之速度之差)
//第 i 根只用 a[i − W + 1 − order .. i](因果): 該範圍含缺值者 NaN; 該範圍之有限值之最大絕對值 > 2^1020 者先以 2^−3 縮放(兩次差不溢位; 比值中縮放相消),
//縮放只依該根自身之範圍決定(不以全序列決定, 否則其後出現之極大值會改變其前之輸出), 其餘不縮放(次正規數不失精度)
let diffNormCore = (a, W, order) => {
    let n = a.length
    let bp = missingPrefix(a)
    let r = new Array(n).fill(NaN)
    for (let i = W - 1 + order; i < n; i++) {
        let lo = i - W + 1 - order
        if (bp[i + 1] - bp[lo] > 0) {
            continue
        }
        let s = diffScaleOf(a.slice(lo, i + 1))
        let d = []
        for (let k = lo; k <= i; k++) {
            d.push(a[k] * s)
        }
        for (let o = 0; o < order; o++) {
            let e = []
            for (let k = 1; k < d.length; k++) {
                e.push(d[k] - d[k - 1])
            }
            d = e
        }
        //d 為第 i − W + 1 ~ i 根之 order 次差(W 個)
        let m = 0
        for (let k = 0; k < d.length; k++) {
            let v = Math.abs(d[k])
            if (v > m) {
                m = v
            }
        }
        r[i] = m > 0 ? noNegZero(d[d.length - 1] / m) : 0
    }
    return r
}


//speedCore, 速度 = 逐根差之近 W 根最大絕對值正規化
let speedCore = (a, W) => diffNormCore(a, W, 1)


//accelCore, 加速度 = 逐根差之逐根差之正規化
let accelCore = (a, W) => diffNormCore(a, W, 2)


//turnCore, 轉向率: 最近 nn 根之 nn − 1 個變動(略去 0), 與前一次非零變動反向之次數 ÷ (nn − 2)
let turnCore = (a, nn) => {
    let n = a.length
    let bp = missingPrefix(a)
    let r = new Array(n).fill(NaN)
    for (let i = nn - 1; i < n; i++) {
        if (bp[i + 1] - bp[i - nn + 1] > 0) {
            continue
        }
        let last = 0
        let c = 0
        for (let k = i - nn + 2; k <= i; k++) {
            let d = Math.sign(a[k] - a[k - 1])
            if (d === 0) {
                continue
            }
            if (last !== 0 && d !== last) {
                c++
            }
            last = d
        }
        r[i] = c / (nn - 2)
    }
    return r
}


//midOf, (h + l) ÷ 2(和溢位時以半值相加; 中點本身不會超出 [l, h])
let midOf = (h, l) => {
    let m = (h + l) / 2
    return Number.isFinite(m) ? m : h / 2 + l / 2
}


export { normCore, maxAbsCore, speedCore, accelCore, turnCore, midOf }
