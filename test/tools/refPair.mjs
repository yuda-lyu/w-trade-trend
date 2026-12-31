//pairLead(規則帳本 E8)之獨立參考解: 依定義由各根所涉之「已知收盤」逐點直算, 不匯入 src 之任何函數, 運算之形式亦與 src 不同
//  - 漲跌: 2 × atanh((c − p) ÷ (c + p)); 比值於 (0.5, 2) 以外者為 log2 之差 × ln 2
//  - 每根平均之分母: 首末兩個已知收盤之索引差, 不累加各根所跨之根數
//  - 位置: 以末值為 0 往回累加, 取 (末值以下之深度 − 末值以上之高度) ÷ 全距
//  - 另回傳 edge: 某個領先量之均方根距其門檻不到一成之根(兩種算法之捨入可使有無值不同, 比對時略去)
//  - 另回傳各根之容差 tol = { lead, place, vol }: 收盤之捨入(2^-52)經標準化放大後, 於該根之讀數可造成之差


let EPS = Math.pow(2, -52)
let KEYS = ['value', 'lead', 'place', 'vol']


//moveOf, 由 p 到 c 之對數漲跌(c、p 皆大於 1 者先減半, 和不溢位)
let moveOf = (c, p) => {
    let q = c / p
    if (!(q > 0.5 && q < 2)) {
        return (Math.log2(c) - Math.log2(p)) * Math.LN2
    }
    let f = c > 1 ? 0.5 : 1
    return 2 * Math.atanh((c * f - p * f) / (c * f + p * f))
}


//refPair, 輸入皆為有限正數或 NaN; 回傳 { value, lead, place, vol, tol, edge }
let refPair = (a, b, W, leads, places, share = 0.8, clip = 3) => {
    let n = a.length
    let enough = (c, k) => c > 0 && c >= share * k - 1e-9
    //movesOf, 各次漲跌 { at 當根, from 前一個已知之收盤之根, u }
    let movesOf = (c) => {
        let out = []
        for (let at = 1; at < n; at++) {
            let from = at - 1
            while (from >= 0 && !(c[from] > 0)) {
                from--
            }
            if (c[at] > 0 && from >= 0) {
                //wide, 取對數之差者, 其捨入隨對數之大小
                let big = Math.abs(Math.log(c[at])) + Math.abs(Math.log(c[from]))
                out.push({ at, from, u: moveOf(c[at], c[from]), wide: Math.abs(Math.log(c[at]) - Math.log(c[from])) > 0.6 ? big : 0 })
            }
        }
        return out
    }
    //sizeAt, 第 lo ~ hi 根之每根波動; 全無漲跌者 NaN
    let sizeAt = (moves, lo, hi) => {
        let sum = 0
        let c = 0
        for (let { at, from, u } of moves) {
            if (at >= lo && at <= hi) {
                sum += u * (u / (at - from))
                c++
            }
        }
        return enough(c, hi - lo + 1) && sum > 0 ? Math.sqrt(sum / c) : NaN
    }
    //stdOf, 標準化之漲跌 { at, from, r, e, d }(e 為 E8 所定之捨入量, d 為本參考解之容差所用者); 分母為 0 或無值者略去
    let stdOf = (moves) => {
        let out = []
        for (let { at, from, u, wide } of moves) {
            let s = sizeAt(moves, at - W, at - 1)
            if (s > 0) {
                let e = EPS * (1 + Math.abs(u / s)) / s
                out.push({ at, from, r: u / s, e, d: e + EPS * wide / s + 1e-15 * Math.abs(u / s) * W })
            }
        }
        return out
    }
    let [ma, mb] = [movesOf(a), movesOf(b)]
    let [ra, rb] = [stdOf(ma), stdOf(mb)]
    let within = (r, i, k) => r.filter((v) => v.at > i - k && v.at <= i)
    let paceOf = (r, i, k) => {
        let v = within(r, i, k)
        if (!enough(v.length, k)) {
            return NaN
        }
        //無值之 r(分母為 0)夾在其間者不計其所跨之根
        let gone = v.reduce((s, x, j) => s + (j > 0 ? x.from - v[j - 1].at : 0), 0)
        return v.reduce((s, x) => x.r + s, 0) / (v[v.length - 1].at - v[0].from - gone)
    }
    let sumOf = (key) => a.map((_, i) => [ra, rb].reduce((s, r) => s + r.reduce((m, v) => (v.at === i ? v[key] : m), 0), 0))
    let [noise, slack] = [sumOf('e'), sumOf('d')]
    let gs = leads.map((k) => a.map((_, i) => k * paceOf(ra, i, k) - k * paceOf(rb, i, k)))
    //leadAt, 第 i 根之 { z, tol }
    let leadAt = (i, q) => {
        let k = leads[q]
        let v = gs[q].slice(Math.max(0, i - W), i).filter((x) => !Number.isNaN(x))
        if (!enough(v.length, W)) {
            return { z: NaN, tol: 0 }
        }
        //極大者先除, 平方不失精度
        let top = Math.max(...v.map(Math.abs))
        let rms = top > 0 ? top * Math.sqrt(v.reduce((s, x) => s + (x / top) ** 2, 0) / v.length) : 0
        let worst = Math.max(0, ...noise.slice(Math.max(0, i - W - k + 1), i))
        let limit = Math.max(1e-8, 16 * worst)
        let edge = Math.abs(rms / limit - 1) < 0.1
        if (!(rms > limit)) {
            return { z: NaN, tol: 0, edge }
        }
        let z = gs[q][i] / rms
        let most = (from, to) => Math.max(0, ...slack.slice(Math.max(0, from), to))
        return { z: Math.min(Math.max(z, -clip), clip), edge, tol: (most(i - k + 1, i + 1) + Math.min(clip, Math.abs(z)) * most(i - W - k + 1, i)) / rms + 1e-14 * Math.min(clip, Math.abs(z)) }
    }
    //placeAt, 一條之 { p, tol }
    let placeAt = (r, i, k) => {
        let v = within(r, i, k)
        if (!enough(v.length, k)) {
            return { p: NaN, tol: 0 }
        }
        let [t, above, below, err] = [0, 0, 0, 0]
        for (let j = v.length - 1; j > 0; j--) {
            t -= v[j].r
            above = Math.max(above, t)
            below = Math.min(below, t)
            err += v[j].d + EPS * Math.abs(t)
        }
        let span = above - below
        return span > 0 ? { p: (-below - above) / span, tol: err / span } : { p: NaN, tol: 0 }
    }
    let out = { value: [], lead: [], place: [], vol: [], tol: { value: [], lead: [], place: [], vol: [] }, edge: [] }
    for (let i = 0; i < n; i++) {
        let vol = (sizeAt(ma, i - W + 1, i) + sizeAt(mb, i - W + 1, i)) / 2
        let z = leads.map((_, q) => leadAt(i, q))
        let p = places.flatMap((k) => [placeAt(ra, i, k), placeAt(rb, i, k)])
        let avg = (x, key) => x.reduce((s, v) => s + v[key], 0) / x.length
        let got = { lead: avg(z, 'z'), place: avg(p, 'p'), vol }
        let tol = { lead: avg(z, 'tol') + 1e-14, place: avg(p, 'tol') + 1e-14, vol: 1e-14 * vol }
        got.value = got.lead * got.place
        tol.value = tol.lead + Math.abs(got.lead) * tol.place
        let ok = [got.lead, got.place, got.vol].every((x) => !Number.isNaN(x))
        out.edge.push(z.some((v) => v.edge))
        for (let key of KEYS) {
            out[key].push(ok ? got[key] : NaN)
            out.tol[key].push(ok ? tol[key] : 0)
        }
    }
    return out
}


//pairCase, 一組亂數案 { args, kind }: 兩條收盤(相關之漲跌、恰成固定倍數、與固定倍數之差在近零門檻附近、含常數段、含極端之價格、波動忽大忽小)與各參數; 缺值有單根與連續者
let pairCase = (rnd) => {
    let int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1))
    let pick = (x) => x[int(0, x.length - 1)]
    let some = (lo, hi) => [...new Set(Array.from({ length: int(1, 3) }, () => int(lo, hi)))].sort((p, q) => p - q)
    let kind = pick(['usual', 'usual', 'same', 'near', 'near', 'flat', 'extreme', 'shift'])
    let n = int(30, 110)
    let sd = Math.pow(10, -9 + 8.5 * rnd())
    let times = pick([3, 1000, 1 / 7, 0.9999])
    let [x, y] = [0, 0]
    let [a, b] = [[], []]
    let still = 0
    for (let i = 0; i < n; i++) {
        let s = kind === 'shift' && Math.floor(i / 20) % 2 === 1 ? sd * 1e-6 : sd
        if (kind === 'flat' && still === 0 && rnd() < 0.05) {
            still = int(3, 20)
        }
        let c = rnd() - 0.5
        x += still > 0 ? 0 : s * (c + rnd() - 0.5)
        y += still > 1 ? 0 : s * (c + rnd() - 0.5)
        still = Math.max(0, still - 1)
        a.push(100 * Math.exp(x))
        b.push(7 * Math.exp(y))
    }
    if (kind === 'same') {
        b = a.map((v) => v * times)
    }
    if (kind === 'near') {
        let d = Math.max(1e-8 * sd, 40 * EPS) * Math.pow(10, 1.6 * rnd() - 0.6)
        b = a.map((v) => v * times * (1 + d * (rnd() - 0.5)))
    }
    if (kind === 'extreme') {
        let far = () => pick([Number.MAX_VALUE, 1e300, 1e-300, Number.MIN_VALUE, 1e5])
        a = a.map((v) => (rnd() < 0.05 ? far() : v))
        b = b.map((v) => (rnd() < 0.05 ? far() : v))
    }
    let rate = pick([0, 0, 0.03, 0.1, 0.25])
    let len = pick([1, 1, 4])
    let holes = (v) => {
        let gap = 0
        return v.map((c) => {
            gap = gap > 0 ? gap - 1 : (rnd() < rate / len ? len : 0)
            return gap > 0 ? NaN : c
        })
    }
    let share = pick([1, 0.8, 0.8, 0.5, 0.3, 0.07])
    return { kind, args: [holes(a), holes(b), int(1, 16), some(1, 20), some(2, 30), share, pick([3, 3, 1, 0.4, 1e9])] }
}


export { KEYS, refPair, pairCase }
