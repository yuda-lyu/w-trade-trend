//獨立參考解(測試用; 不經 src 與 w-statistic): 分段之直線回歸以兩趟法直接計算、切法以窮舉, 方向依定義式


//olsDirect, 第 a ~ b 點(含兩端)之有效點(有限數)之最小平方直線(x 取索引; 兩趟法: 先平均再離差): 回 { n, slope, ya, yb, sse, sst }
let olsDirect = (y, a, b) => {
    let xs = []
    let ys = []
    for (let t = a; t <= b; t++) {
        if (Number.isFinite(y[t])) {
            xs.push(t)
            ys.push(y[t])
        }
    }
    let n = xs.length
    if (n === 0) {
        return { n, slope: 0, ya: NaN, yb: NaN, sse: 0, sst: 0 }
    }
    let mx = xs.reduce((u, v) => u + v, 0) / n
    let my = ys.reduce((u, v) => u + v, 0) / n
    let sxx = 0
    let sxy = 0
    let syy = 0
    for (let k = 0; k < n; k++) {
        sxx += (xs[k] - mx) ** 2
        sxy += (xs[k] - mx) * (ys[k] - my)
        syy += (ys[k] - my) ** 2
    }
    let slope = n >= 2 && sxx > 0 ? sxy / sxx : 0
    let icpt = my - slope * mx
    let sse = 0
    for (let k = 0; k < n; k++) {
        sse += (ys[k] - (icpt + slope * xs[k])) ** 2
    }
    return { n, slope, ya: icpt + slope * a, yb: icpt + slope * b, sse: n >= 2 ? sse : 0, sst: n >= 2 ? syy : 0 }
}


//exhaustiveCost, 窮舉全部切法(轉折點 0 = k_0 < … < k_m = n − 1, 相鄰間距 >= minLen; n − 1 < minLen 時只有一段)之「殘差平方和之總和 + lambda × 段數」之最小值
let exhaustiveCost = (y, minLen, lambda) => {
    let n = y.length
    let best = Infinity
    let rec = (k, cost, segs) => {
        if (k === n - 1) {
            let c = cost + lambda * segs
            if (c < best) {
                best = c
            }
            return
        }
        for (let nx = k + minLen; nx <= n - 1; nx++) {
            rec(nx, cost + olsDirect(y, k, nx).sse, segs + 1)
        }
    }
    if (n - 1 < minLen) {
        return olsDirect(y, 0, n - 1).sse + lambda
    }
    rec(0, 0, 0)
    return best
}


//costOf, 給定切法之「殘差平方和之總和 + lambda × 段數」
let costOf = (y, knots, lambda) => {
    let c = 0
    for (let s = 0; s + 1 < knots.length; s++) {
        c += olsDirect(y, knots[s], knots[s + 1]).sse
    }
    return c + lambda * (knots.length - 1)
}


//dirOf, 方向之定義式(規則帳本 T1): chg >= q·sres 且 > 0 為 1、chg <= −q·sres 且 < 0 為 −1、其餘 0; |slope| < minSlope 或 r2 < minR2 者 0
let dirOf = (seg, q, minSlope, minR2) => {
    let steep = Math.abs(seg.slope) >= minSlope && seg.r2 >= minR2
    if (!steep) {
        return 0
    }
    let thr = q * seg.sres
    return seg.chg >= thr && seg.chg > 0 ? 1 : (seg.chg <= -thr && seg.chg < 0 ? -1 : 0)
}


export { olsDirect, exhaustiveCost, costOf, dirOf }
