//測試用之合成資料(決定性; 不讀外部資料): 各值逐筆相異、可由種子重現


//lcg, 線性同餘之亂數(種子相同得同序列; 回傳 [0, 1))
let lcg = (seed) => {
    let s = seed >>> 0
    return () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0
        return s / 4294967296
    }
}


//logPricePath, 對數價格: 分成數段, 各段有自己之漂移(漲 / 跌 / 平)與雜訊; 逐點相異
let logPricePath = (n, seed, opt = {}) => {
    let rnd = lcg(seed)
    let segLen = opt.segLen || 25
    let noise = opt.noise === undefined ? 0.01 : opt.noise
    let y = []
    let v = Math.log(100)
    let drift = 0
    for (let i = 0; i < n; i++) {
        if (i % segLen === 0) {
            let u = rnd()
            drift = u < 0.33 ? 0.02 : (u < 0.66 ? -0.02 : 0)
        }
        v += drift + (rnd() - 0.5) * noise + i * 1e-9
        y.push(v)
    }
    return y
}


//distinct, 逐筆相異之序列(值看得出來自哪一筆; 含成段之起伏)
let distinct = (n, seed) => {
    let rnd = lcg(seed)
    let out = []
    let lvl = 0
    for (let i = 0; i < n; i++) {
        if (i % 7 === 0) {
            lvl += (rnd() - 0.5) * 3
        }
        out.push(lvl + Math.sin(i * 0.7) + i * 0.001 + rnd() * 0.01)
    }
    return out
}


//bars, 由對數價格產生 { high, low, close }(高 > 收 > 低; 逐根相異)
let barsOf = (n, seed) => {
    let rnd = lcg(seed)
    let y = logPricePath(n, seed + 1)
    let close = y.map((v) => Math.exp(v))
    let high = close.map((c) => c * (1 + 0.002 + rnd() * 0.02))
    let low = close.map((c) => c * (1 - 0.002 - rnd() * 0.02))
    return { high, low, close }
}


//randomBars, 敵意取向之隨機 K 線(供與參考解比對): 有週期之波動、缺值(NaN、null、空字串)、高 = 低 = 收之常數段、只差捨入之段、大跳與巨幅高低, 價位跨 1e-6 ~ 1e9
let randomBars = (rnd, n, P) => {
    let int = (a, b) => a + Math.floor(rnd() * (b - a + 1))
    let pick = (a) => a[int(0, a.length - 1)]
    let gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())
    let c = pick([1e-6, 1, 123.45, 1e4, 1e9])
    let vol = pick([1e-3, 0.01, 0.05, 0.3])
    let mult = Array.from({ length: P }, () => Math.exp(gauss() * 0.6))
    let out = { high: [], low: [], close: [], first: int(0, P - 1) }
    let push = (high, low, close) => {
        out.high.push(high)
        out.low.push(low)
        out.close.push(close)
    }
    while (out.close.length < n) {
        let u = rnd()
        if (u < 0.05) {
            //常數段, 或只差捨入之段
            let up = u < 0.03 ? c : c * (1 + Number.EPSILON)
            for (let k = int(1, 12); k > 0 && out.close.length < n; k--) {
                push(up, c, k % 2 === 1 ? up : c)
            }
            continue
        }
        let sd = vol * mult[(out.first + out.close.length) % P]
        c *= Math.exp(sd * gauss() + (rnd() < 0.01 ? pick([-3, -1, 1, 3]) : 0))
        push(c * Math.exp(Math.abs(gauss()) * sd + (rnd() < 0.005 ? 5 : 0)), c * Math.exp(-Math.abs(gauss()) * sd), c)
    }
    let miss = rnd() < 0.6 ? 0.03 : 0
    for (let k = 0; k < n; k++) {
        if (rnd() < miss) {
            out[pick(['close', 'close', 'high', 'low'])][k] = pick([NaN, null, ''])
        }
    }
    return out
}


//sameArr, 逐元素 Object.is 相同(型別陣列與陣列皆可)
let sameArr = (a, b) => {
    if (a.length !== b.length) {
        return false
    }
    for (let i = 0; i < a.length; i++) {
        if (!Object.is(a[i], b[i])) {
            return false
        }
    }
    return true
}


//sameDeep, 深層相同(陣列、型別陣列、一般物件; 數值以 Object.is)
let sameDeep = (x, y) => {
    if (ArrayBuffer.isView(x) || Array.isArray(x)) {
        if (!(ArrayBuffer.isView(y) || Array.isArray(y)) || x.constructor !== y.constructor || x.length !== y.length) {
            return false
        }
        for (let i = 0; i < x.length; i++) {
            if (!sameDeep(x[i], y[i])) {
                return false
            }
        }
        return true
    }
    if (x && typeof x === 'object') {
        let kx = Object.keys(x)
        let ky = Object.keys(y)
        if (kx.join() !== ky.join()) {
            return false
        }
        return kx.every((k) => sameDeep(x[k], y[k]))
    }
    return Object.is(x, y)
}


//throwsMsg, 斷言拋出之訊息恰為 msg(且不含 secret 字樣)
let throwsMsg = (assert, fn, msg, secret) => {
    let got = null
    try {
        fn()
    }
    catch (err) {
        got = err && err.message
    }
    assert.strictEqual(got, msg)
    if (secret !== undefined) {
        assert.ok(!String(got).includes(secret), 'message must not contain the input value')
    }
}


export { lcg, logPricePath, distinct, barsOf, randomBars, sameArr, sameDeep, throwsMsg }
