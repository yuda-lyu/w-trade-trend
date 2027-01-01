//固定間隔二函數之獨立參考解: 依規則帳本 E12、E13 之定義逐點直算, 不匯入 src 之任何函數; 加總用一般累加


let TINY = 2 ** -46
let num = (v) => (v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : NaN)
let sum = (a) => a.reduce((s, x) => s + x, 0)


//moves, 收盤 ⇒ 各根之對數漲跌(缺值 NaN; 只差捨入者 0)
let moves = (close) => {
    let c = close.map(num)
    return c.map((x, i) => {
        if (i === 0) {
            return NaN
        }
        let q = x / c[i - 1]
        let d = q > 0.5 && q < 2 ? Math.log1p((x - c[i - 1]) / c[i - 1]) : Math.log(x) - Math.log(c[i - 1])
        return Math.abs(d) <= TINY ? 0 : d
    })
}


//scaleAt, 近 W 根(含第 i 根)漲跌之均方根; 不足、有缺值、全無漲跌者 NaN
let scaleAt = (r, i, W) => {
    let from = i - W + 1
    if (from < 1) {
        return NaN
    }
    let part = r.slice(from, i + 1)
    if (part.some(Number.isNaN)) {
        return NaN
    }
    let q = sum(part.map((x) => x * x)) / W
    return q > 0 ? Math.sqrt(q) : NaN
}


//standards, 各根之尺度 sd 與標準化漲跌 z
let standards = (close, W, cap) => {
    let r = moves(close)
    let sd = r.map((_, i) => scaleAt(r, i, W))
    let z = r.map((x, i) => {
        if (i === 0 || Number.isNaN(x) || !(sd[i - 1] > 0)) {
            return NaN
        }
        let v = x / sd[i - 1]
        if (cap !== null && Math.abs(v) > cap) {
            v = Math.sign(v) * cap
        }
        return v
    })
    return { sd, z }
}


//refFitLag, fitLagMove 之參考解 ⇒ { slope, t, count }; 無可計之根或 Σx² = 0 回 null
let refFitLag = (data, lag, W, cap) => {
    let pairs = []
    for (let { close, lo, hi } of data) {
        let { z } = standards(close, W, cap)
        for (let i = lo; i < hi; i++) {
            if (i - lag >= 0 && !Number.isNaN(z[i - lag]) && !Number.isNaN(z[i])) {
                pairs.push([z[i - lag], z[i]])
            }
        }
    }
    let sxx = sum(pairs.map(([x]) => x * x))
    if (pairs.length === 0 || sxx === 0) {
        return null
    }
    let sxy = sum(pairs.map(([x, y]) => x * y))
    let sp = Math.sqrt(sum(pairs.map(([x, y]) => (x * y) ** 2)))
    return { slope: sxy / sxx, t: sxy === 0 ? 0 : sxy / sp, count: pairs.length }
}


//refEstimateLag, estimateLagMove 之參考解
let refEstimateLag = (model, close) => {
    let { sd, z } = standards(close, model.scaleWindow, model.cap)
    return sd.map((s, i) => {
        let j = i + 1 - model.lag
        let v = j >= 0 && !Number.isNaN(s) ? model.slope * z[j] * s : NaN
        if (!Number.isFinite(v)) {
            return NaN
        }
        return v === 0 ? 0 : v
    })
}


export {
    moves,
    refFitLag,
    refEstimateLag
}
