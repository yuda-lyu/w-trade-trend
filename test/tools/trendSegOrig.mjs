//凍結之副本(測試之對照用, 勿改): 趨勢分段移入本套件之前之參考實作之程式碼(只去除註解中之出處; 輸入不檢測、遇 NaN 靜默回單一段, 只作對照, 不對外匯出)
//unit-trendSegments T1a 以之對照 src/trendSegments.mjs 於非退化之輸入: 切法與方向逐一相同、數值於容差內相同(分段之計算已改由 w-statistic, 末位可不同; 退化之常數序列之方向依規則帳本 T1 改判, 不在對照之列)
//src/trendSegments.mjs 日後若有意改變非退化輸入之行為, 須先於規則帳本 T1 記載, 不得改本檔以將就

let prefix = (y) => {
    let n = y.length
    let s1 = new Float64Array(n + 1)
    let sx = new Float64Array(n + 1)
    let sxx = new Float64Array(n + 1)
    let sxy = new Float64Array(n + 1)
    let syy = new Float64Array(n + 1)
    for (let i = 0; i < n; i++) {
        s1[i + 1] = s1[i] + y[i]
        sx[i + 1] = sx[i] + i
        sxx[i + 1] = sxx[i] + i * i
        sxy[i + 1] = sxy[i] + i * y[i]
        syy[i + 1] = syy[i] + y[i] * y[i]
    }
    return { s1, sx, sxx, sxy, syy }
}

let fitRange = (P, a, b) => {
    let L = b - a + 1
    let S1 = P.s1[b + 1] - P.s1[a]
    let Sx = P.sx[b + 1] - P.sx[a]
    let Sxx = P.sxx[b + 1] - P.sxx[a]
    let Sxy = P.sxy[b + 1] - P.sxy[a]
    let Syy = P.syy[b + 1] - P.syy[a]
    let cxx = Sxx - Sx * Sx / L
    let cxy = Sxy - Sx * S1 / L
    let cyy = Syy - S1 * S1 / L
    let slope = cxx > 0 ? cxy / cxx : 0
    let icpt = (S1 - slope * Sx) / L
    let sse = Math.max(0, cyy - slope * cxy)
    return { slope, ya: icpt + slope * a, yb: icpt + slope * b, sse, sst: Math.max(0, cyy) }
}

let segmentKnots = (y, minLen, lambda = 0) => {
    let n = y.length
    if (!(Number.isInteger(minLen) && minLen >= 1)) {
        throw new Error('invalid minLen: must be a positive integer')
    }
    if (!(lambda >= 0)) {
        throw new Error('invalid lambda: must be >= 0')
    }
    if (n < 2) {
        throw new Error('invalid y: must have at least 2 points')
    }
    let P = prefix(y)
    let best = new Float64Array(n).fill(Infinity)
    let from = new Int32Array(n).fill(-1)
    best[0] = 0
    for (let b = 1; b < n; b++) {
        for (let a = b - minLen; a >= 0; a--) {
            if (best[a] === Infinity) {
                continue
            }
            let c = best[a] + fitRange(P, a, b).sse + lambda
            if (c < best[b]) {
                best[b] = c
                from[b] = a
            }
        }
    }
    if (best[n - 1] === Infinity) {
        return { knots: [0, n - 1], sse: fitRange(P, 0, n - 1).sse }
    }
    let knots = [n - 1]
    for (let k = n - 1; k > 0; k = from[k]) {
        knots.push(from[k])
    }
    knots.reverse()
    return { knots, sse: best[n - 1] - lambda * (knots.length - 1) }
}

let segmentKnotsAvg = (y, avgLen, minLen) => {
    let n = y.length
    if (!(avgLen >= 1)) {
        throw new Error('invalid avgLen: must be >= 1')
    }
    let target = Math.max(1, Math.round((n - 1) / avgLen))
    let P = prefix(y)
    let hi = fitRange(P, 0, n - 1).sst + 1e-12
    let lo = 0
    let pick = null
    let consider = (lam) => {
        let r = segmentKnots(y, minLen, lam)
        let m = r.knots.length - 1
        let d = Math.abs(m - target)
        if (!pick || d < pick.d || (d === pick.d && m > pick.m)) {
            pick = { ...r, lambda: lam, d, m }
        }
        return m
    }
    if (consider(0) <= target) {
        return { knots: pick.knots, sse: pick.sse, lambda: 0, target }
    }
    for (let it = 0; it < 48 && pick.d > 0; it++) {
        let mid = it === 0 ? hi / 1000 : (lo > 0 ? Math.sqrt(lo * hi) : hi / 2)
        let m = consider(mid)
        if (m > target) {
            lo = mid
        }
        else {
            hi = mid
        }
        if (hi - lo < 1e-15) {
            break
        }
    }
    return { knots: pick.knots, sse: pick.sse, lambda: pick.lambda, target }
}

let polyFit = (y, knots) => {
    let m = knots.length
    let d = new Float64Array(m)
    let e = new Float64Array(Math.max(0, m - 1))
    let r = new Float64Array(m)
    for (let s = 0; s + 1 < m; s++) {
        let a = knots[s]
        let b = knots[s + 1]
        let last = s + 2 === m ? b : b - 1
        for (let t = a; t <= last; t++) {
            let w = (t - a) / (b - a)
            d[s] += (1 - w) * (1 - w)
            d[s + 1] += w * w
            e[s] += (1 - w) * w
            r[s] += (1 - w) * y[t]
            r[s + 1] += w * y[t]
        }
    }
    let cp = new Float64Array(Math.max(0, m - 1))
    let dp = new Float64Array(m)
    cp[0] = e[0] / d[0]
    dp[0] = r[0] / d[0]
    for (let i = 1; i < m; i++) {
        let den = d[i] - e[i - 1] * cp[i - 1]
        if (i < m - 1) {
            cp[i] = e[i] / den
        }
        dp[i] = (r[i] - e[i - 1] * dp[i - 1]) / den
    }
    let v = new Float64Array(m)
    v[m - 1] = dp[m - 1]
    for (let i = m - 2; i >= 0; i--) {
        v[i] = dp[i] - cp[i] * v[i + 1]
    }
    return Array.from(v)
}

let trendSegments = (y, avgLen, opt = {}) => {
    let q = opt.q === undefined ? 2 : opt.q
    if (!(q >= 0)) {
        throw new Error('invalid opt.q: must be >= 0')
    }
    let minSlope = opt.minSlope === undefined ? 0 : opt.minSlope
    if (!(minSlope >= 0)) {
        throw new Error('invalid opt.minSlope: must be >= 0')
    }
    let minR2 = opt.minR2 === undefined ? 0 : opt.minR2
    if (!(minR2 >= 0 && minR2 <= 1)) {
        throw new Error('invalid opt.minR2: must be within [0, 1]')
    }
    let minLen = opt.minLen === undefined ? Math.min(Math.max(3, Math.round(avgLen / 3)), Math.max(1, avgLen - 1)) : opt.minLen
    let n = y.length
    let P = prefix(y)
    let { knots, lambda } = opt.lambda === undefined ? segmentKnotsAvg(y, avgLen, minLen) : { ...segmentKnots(y, minLen, opt.lambda), lambda: opt.lambda }
    let vals = polyFit(y, knots)
    let dir = new Int8Array(n)
    let line = new Float64Array(n)
    let segs = []
    for (let s = 0; s + 1 < knots.length; s++) {
        let a = knots[s]
        let b = knots[s + 1]
        let days = b - a
        let f = fitRange(P, a, b)
        let chg = f.yb - f.ya
        let pts = days + 1
        let sres = pts > 2 ? Math.sqrt(f.sse / (pts - 2)) : 0
        let thr = q * sres
        let r2 = f.sst > 0 ? 1 - f.sse / f.sst : 0
        let steep = Math.abs(f.slope) >= minSlope && r2 >= minR2
        let d = !steep ? 0 : (chg >= thr && chg > 0 ? 1 : (chg <= -thr && chg < 0 ? -1 : 0))
        segs.push({ a, b, days, dir: d, chg, slope: f.slope, sres, thr, r2, ya: f.ya, yb: f.yb, sse: f.sse })
        let last = s + 2 === knots.length ? b : b - 1
        for (let t = a; t <= last; t++) {
            dir[t] = d
            line[t] = f.ya + f.slope * (t - a)
        }
    }
    return { knots, vals, segs, dir, line, minLen, lambda }
}

export { prefix, fitRange, segmentKnots, segmentKnotsAvg, polyFit, trendSegments }
