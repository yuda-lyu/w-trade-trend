import simpleStatistics from 'w-statistic/src/simpleStatistics.mjs'
import { solveQr } from './refVol.mjs'


//節奏三函數之獨立參考解: 依規則帳本 E9 ~ E11 之定義逐點直算, 不匯入 src 之任何函數; 算式刻意與實作不同
//  尺度: 前 W 根漲跌平方依格分組, 各組平均後再平均; 形狀: exp(2 × 各格 y 平均) 除以各格平均; 快慢: f_k = 1 ÷ 各格 exp(depth × (ln shape_j − ln shape_k)) 之平均;
//  斜率: simple-statistics 之 linearRegression; 迴歸: 測試工具 refVol 之 Householder 分解


let TINY = 2 ** -46
let sum = (a) => a.reduce((s, x) => s + x, 0)
let avg = (a) => sum(a) / a.length
let num = (v) => (v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : NaN)


//lnDiff, ln(a ÷ b) 而不因相減失精度; 只差捨入者 0
let lnDiff = (a, b) => {
    let q = a / b
    let d = q > 0.5 && q < 2 ? Math.log1p((a - b) / b) : Math.log(a) - Math.log(b)
    return Math.abs(d) <= TINY ? 0 : d
}


//barsOf, { high, low, close, first } ⇒ 各根之值(缺值 NaN)與相對高低幅之分子 g、漲跌 r
let barsOf = (s) => {
    let H = s.high.map(num)
    let L = s.low.map(num)
    let C = s.close.map(num)
    let g = H.map((h, i) => lnDiff(h, L[i]))
    let r = C.map((c, i) => (i > 0 ? lnDiff(c, C[i - 1]) : NaN))
    return { H, L, C, g, r, first: s.first }
}


//refY, 第 i 根之 ln(g ÷ 尺度): 尺度之平方 = 前 W 根漲跌平方之各格均權平均
let refY = (b, i, P, W) => {
    if (!(b.g[i] > 0) || i - W < 1) {
        return NaN
    }
    let sq = new Map()
    for (let j = i - W; j < i; j++) {
        if (!Number.isFinite(b.r[j])) {
            return NaN
        }
        let k = (b.first + j) % P
        if (!sq.has(k)) {
            sq.set(k, [])
        }
        sq.get(k).push(b.r[j] * b.r[j])
    }
    let v = avg([...sq.values()].map(avg))
    return v > 0 ? Math.log(b.g[i]) - Math.log(v) / 2 : NaN
}


//refShape, 定式之形狀(全部序列合併)
let refShape = (data, P, W) => {
    let bins = Array.from({ length: P }, () => [])
    for (let s of data) {
        let b = barsOf(s)
        for (let i = s.lo; i < s.hi; i++) {
            let y = refY(b, i, P, W)
            if (!Number.isNaN(y)) {
                bins[(b.first + i) % P].push(y)
            }
        }
    }
    if (bins.some((a) => a.length === 0)) {
        return null
    }
    let m = bins.map(avg)
    let top = Math.max(...m)
    let e = m.map((v) => Math.exp(2 * (v - top)))
    let mean = avg(e)
    return { shape: e.map((v) => v / mean), slotCounts: bins.map((a) => a.length), count: sum(bins.map((a) => a.length)) }
}


//prepared, 一條序列之 y、V(Parkinson)
let prepared = (s, rhythm) => {
    let b = barsOf(s)
    let y = b.g.map((_, i) => refY(b, i, rhythm.period, rhythm.scaleWindow))
    let V = b.g.map((g) => g * g / (4 * Math.log(2)))
    let lnS = rhythm.shape.map((x) => Math.log(x))
    return { ...b, y, V, lnS }
}


//fOf, 各格之快慢(平均為 1)
let fOf = (lnS, depth) => lnS.map((x) => 1 / avg(lnS.map((z) => Math.exp(depth * (z - x)))))


//refAt, 第 i 根之 { depth, pace, row }(row 不可算者 null)
let refAt = (p, i, rhythm, cfg) => {
    let P = rhythm.period
    let slot = (j) => (p.first + j) % P
    let pts = []
    for (let j = Math.max(0, i - cfg.depthWindow + 1); j <= i; j++) {
        if (!Number.isNaN(p.y[j])) {
            pts.push([p.lnS[slot(j)] / 2, p.y[j]])
        }
    }
    let xs = pts.map((q) => q[0])
    if (pts.length < cfg.minDepth || !(Math.max(...xs) - Math.min(...xs) > 1e-9)) {
        return { depth: NaN, pace: NaN, row: null }
    }
    let depth = simpleStatistics.linearRegression(pts).m
    let f = fOf(p.lnS, depth)
    let h = cfg.horizon
    let pace = Math.sqrt(avg(Array.from({ length: h }, (_, k) => f[slot(i + k + 1)])))
    let have = 0
    while (have <= i && !Number.isNaN(p.V[i - have])) {
        have++
    }
    let cycles = Math.floor(have / P)
    let back = (n, g) => {
        let t = []
        for (let j = i - n + 1; j <= i; j++) {
            t.push(p.V[j] / g(j))
        }
        return avg(t)
    }
    let vals = []
    for (let w of cfg.windows) {
        if (have < w) {
            return { depth, pace, row: null }
        }
        vals.push(back(w, (j) => f[slot(j)]))
    }
    for (let k = 0; k < cfg.cycles.length; k++) {
        let c = cfg.cycles[k]
        if (k === cfg.cycles.length - 1 && cycles >= cfg.minCycles && cycles < c) {
            c = cycles
        }
        if (cycles < c) {
            return { depth, pace, row: null }
        }
        vals.push(back(c * P, () => 1))
    }
    let row = vals.every((v) => v > 0 && v < Infinity) ? vals.map((v) => Math.log(v)) : null
    return { depth, pace, row }
}


//refEstimate, estimateRhythmVol 之參考解
let refEstimate = (model, s) => {
    let p = prepared(s, model.rhythm)
    let out = { vol: [], depth: [], pace: [] }
    for (let i = 0; i < p.C.length; i++) {
        let a = refAt(p, i, model.rhythm, model)
        let v = NaN
        if (a.row !== null) {
            v = Math.exp(model.base + sum(a.row.map((x, k) => x * model.coefs[k]))) * a.pace / Math.sqrt(model.horizon)
            if (!(v > 0 && v < Infinity)) {
                v = NaN
            }
        }
        out.vol.push(v)
        out.depth.push(a.depth)
        out.pace.push(a.pace)
    }
    return out
}


//refRows, fitRhythmVol 之計入之根: A 為 [1, 自變數…], y 為 ln(向上 + 向下) − ln pace
let refRows = (data, rhythm, cfg) => {
    let A = []
    let y = []
    for (let s of data) {
        let p = prepared(s, rhythm)
        for (let i = s.lo; i + cfg.horizon < s.hi; i++) {
            let hs = p.H.slice(i + 1, i + 1 + cfg.horizon)
            let ls = p.L.slice(i + 1, i + 1 + cfg.horizon)
            if (Number.isNaN(p.C[i]) || hs.some(Number.isNaN) || ls.some(Number.isNaN)) {
                continue
            }
            let top = Math.max(p.C[i], ...hs)
            let bot = Math.min(p.C[i], ...ls)
            let up = top === p.C[i] ? 0 : Math.log(top) - Math.log(p.C[i])
            let down = bot === p.C[i] ? 0 : Math.log(p.C[i]) - Math.log(bot)
            let exact = lnRaw(top, p.C[i]) + lnRaw(p.C[i], bot)
            if (!(exact > TINY && up + down >= 0)) {
                continue
            }
            let a = refAt(p, i, rhythm, cfg)
            if (a.row === null) {
                continue
            }
            let v = Math.log(exact) - Math.log(a.pace)
            if (Number.isFinite(v)) {
                A.push([1, ...a.row])
                y.push(v)
            }
        }
    }
    return { A, y }
}


//lnRaw, ln(a ÷ b) 不歸 0(距離和之捨入門檻作用於兩距離之和, 非各距離)
let lnRaw = (a, b) => {
    let q = a / b
    return q > 0.5 && q < 2 ? Math.log1p((a - b) / b) : Math.log(a) - Math.log(b)
}


//refFit, fitRhythmVol 之參考解 ⇒ { base, coefs, count }; 根數不足回 'few'
let refFit = (data, rhythm, cfg) => {
    let { A, y } = refRows(data, rhythm, cfg)
    if (y.length <= cfg.windows.length + cfg.cycles.length + 1) {
        return 'few'
    }
    let b = solveQr(A, y)
    return { base: b[0], coefs: b.slice(1), count: y.length }
}


export {
    refShape,
    refEstimate,
    refRows,
    refFit
}
