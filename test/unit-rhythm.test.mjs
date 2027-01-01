import assert from 'assert/strict'
import fitRhythm from '../src/fitRhythm.mjs'
import fitRhythmVol from '../src/fitRhythmVol.mjs'
import estimateRhythmVol from '../src/estimateRhythmVol.mjs'
import fitExcursion from '../src/fitExcursion.mjs'
import { lcg, randomBars, sameArr, sameDeep, throwsMsg } from './tools/synth.mjs'
import { refShape, refEstimate, refFit } from './tools/refRhythm.mjs'


//規格出處: 規則帳本 E9(fitRhythm)、E10(fitRhythmVol)、E11(estimateRhythmVol)、C1(輸入之檢測)、C2(因果)、C3(數值計算)與三函數之 JSDoc


let SECRET = 'S3CRET-rhythm'
let KEYS = ['vol', 'depth', 'pace']
let FEW = 'invalid data: must be data with more usable bars than the number of windows and cycles plus 1'
let TIED = 'invalid data: must be data whose variances over the windows and cycles vary and are not proportional to each other'
let NOSLOT = 'invalid data: must be data with at least 1 usable bar in every slot of the period'
let LONGEST = 'must be an integer greater than the second longest cycle (if any) and not greater than the longest cycle'

//gauss, 常態亂數(Box–Muller)
let gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())

//make, 有節奏之合成 K 線: 第 i 根之波動 = vol × mult[格]^amp(i) × 會聚集之水準; 每根由 12 小步組成; 逐根相異
let make = (n, seed, { mult = [1, 3, 0.5, 2, 1.5, 0.7], first = 0, amp = () => 1, swing = 0.2 } = {}) => {
    let rnd = lcg(seed)
    let level = 0
    let y = Math.log(100)
    let out = { high: [], low: [], close: [], first }
    for (let i = 0; i < n; i++) {
        level = 0.97 * level + swing * gauss(rnd)
        let sd = 0.01 * Math.exp(level) * mult[(first + i) % mult.length] ** amp(i) / Math.sqrt(12)
        let top = y
        let bot = y
        for (let k = 0; k < 12; k++) {
            y += sd * gauss(rnd)
            top = Math.max(top, y)
            bot = Math.min(bot, y)
        }
        out.high.push(Math.exp(top))
        out.low.push(Math.exp(bot))
        out.close.push(Math.exp(y))
    }
    return out
}

let whole = (s) => ({ ...s, lo: 0, hi: s.close.length })
let cut = (s, from, to) => ({ high: s.high.slice(from, to), low: s.low.slice(from, to), close: s.close.slice(from, to), first: s.first })

//near, 逐元素: 缺值位置相同, 其餘相對差不大於 tol
let near = (got, want, tol, msg) => {
    assert.strictEqual(got.length, want.length, msg)
    for (let i = 0; i < got.length; i++) {
        assert.strictEqual(Number.isNaN(got[i]), Number.isNaN(want[i]), `${msg}[${i}] ${got[i]} ${want[i]}`)
        if (!Number.isNaN(want[i])) {
            assert.ok(Math.abs(got[i] - want[i]) <= tol * Math.max(1, Math.abs(want[i])), `${msg}[${i}] ${got[i]} ${want[i]}`)
        }
    }
}
let firstNum = (a) => a.findIndex((v) => !Number.isNaN(v))
//nearRel, 逐元素: 缺值位置相同, 其餘相對差不大於 tol(供值很小者)
let nearRel = (got, want, tol, msg) => {
    assert.strictEqual(got.length, want.length, msg)
    for (let i = 0; i < got.length; i++) {
        assert.strictEqual(Number.isNaN(got[i]), Number.isNaN(want[i]), `${msg}[${i}] ${got[i]} ${want[i]}`)
        if (!Number.isNaN(want[i])) {
            assert.ok(Math.abs(got[i] - want[i]) <= tol * Math.abs(want[i]), `${msg}[${i}] ${got[i]} ${want[i]}`)
        }
    }
}
//scene, 隨機情境: 週期、尺度窗(不小於週期)、一至兩條序列(randomBars)與起訖點、定式之設定
let scene = (seed) => {
    let rnd = lcg(seed)
    let int = (a, b) => a + Math.floor(rnd() * (b - a + 1))
    let pick = (a) => a[int(0, a.length - 1)]
    let P = int(2, 8)
    let W = pick([P, 2 * P, int(P, 4 * P + 3), int(P, 4 * P + 3)])
    let data = Array.from({ length: int(1, 2) }, () => {
        let n = int(Math.max(30, 3 * W), 5 * W + 90)
        let s = randomBars(rnd, n, P)
        let lo = rnd() < 0.5 ? 0 : int(0, Math.floor(n / 3))
        let hi = rnd() < 0.5 ? n : int(Math.floor(2 * n / 3), n)
        return { ...s, lo, hi }
    })
    let windows = pick([[1], [1, 3], [2, 6], [1, P + 1]])
    let cycles = pick([[1], [1, 2], [2, 5], [1, 3, 6]])
    let horizon = pick([1, 2, P, P + 1, 7])
    let depthWindow = int(2 * P, 6 * P + 10)
    let minDepth = int(2, Math.max(2, Math.floor(depthWindow / 2)))
    let last = cycles[cycles.length - 1]
    let minCycles = rnd() < 0.5 ? last : int((cycles.length > 1 ? cycles[cycles.length - 2] : 0) + 1, last)
    return { rnd, int, P, W, data, cfg: { windows, cycles, horizon, depthWindow, minDepth, minCycles } }
}

//常用之小設定: 週期 6, 尺度 12 根, 明顯程度 60 根
let DATA = [make(500, 1), make(400, 2, { first: 4 })].map(whole)
let RHYTHM = fitRhythm(DATA, 6, 12)
let OPT = { depthWindow: 60, minDepth: 20, minCycles: 5 }
let MODEL = fitRhythmVol(DATA, RHYTHM, [1, 4], [1, 3, 8], 4, OPT)
//ONE, cycles [1] 者用(不給 minCycles)
let ONE = { depthWindow: 60, minDepth: 20 }

//hand, 手算用: 週期 2, 收盤交替 100、101(漲跌之大小恆為 ln 1.01), 偶數根高低幅 2 ln 1.04、奇數根 2 ln 1.02
let hand = (n) => {
    let close = Array.from({ length: n }, (_, i) => 100 + (i % 2))
    let k = (i) => (i % 2 === 0 ? 1.04 : 1.02)
    return { high: close.map((c, i) => c * k(i)), low: close.map((c, i) => c / k(i)), close, first: 0 }
}


describe('unit-rhythm', function() {

    it('E9a 形狀之手算例: 週期 2 ⇒ shape = 2a² ÷ (a² + 1)、2 ÷ (a² + 1), a 為兩格高低幅之比; 第 scaleWindow + 1 根起計', function() {
        //規格: E9(y = ln(g ÷ 前 W 根漲跌均方根); shape = e^(2(m − 各格 m 之平均)) 再除以各格之平均)
        let s = hand(9)
        let r = fitRhythm([whole(s)], 2, 2)
        let a = Math.log(1.04) / Math.log(1.02)
        near(r.shape, [2 * a * a / (a * a + 1), 2 / (a * a + 1)], 1e-12, 'shape')
        //第 1、2 根之尺度視窗不足(第 0 根無漲跌), 第 3 ~ 8 根共 6 根
        assert.strictEqual(r.count, 6)
        assert.deepStrictEqual([r.period, r.scaleWindow], [2, 2])
        assert.deepStrictEqual(Object.keys(r), ['period', 'scaleWindow', 'shape', 'count', 'slotCounts'])
        //各格計入根數: 第 3、5、7 根為奇數格, 第 4、6、8 根為偶數格, 各 3 根(合計即 count)
        assert.deepStrictEqual(r.slotCounts, [3, 3])
        //平均為 1
        assert.ok(Math.abs((r.shape[0] + r.shape[1]) / 2 - 1) < 1e-15)
    })

    it('E9b 多條序列合併、起訖點、與獨立參考解: 每根權重相同; lo 以前可供尺度使用, hi 及其以後不影響', function() {
        //規格: E9(lo <= i < hi; 全部序列合併)
        let data = [{ ...make(500, 3), lo: 100, hi: 400 }, { ...make(90, 4, { first: 5 }), lo: 0, hi: 90 }]
        let r = fitRhythm(data, 6, 12)
        let want = refShape(data, 6, 12)
        near(r.shape, want.shape, 1e-10, 'shape')
        assert.strictEqual(r.count, want.count)
        assert.strictEqual(r.count, 300 + 90 - 13)
        //hi 及其以後改掉: 不變
        let broken = { ...data[0], high: data[0].high.map((v, i) => (i >= 400 ? v * 5 : v)), close: data[0].close.map((v, i) => (i >= 400 ? NaN : v)) }
        assert.ok(sameDeep(fitRhythm([broken, data[1]], 6, 12), r))
        //lo 以前之收盤供尺度使用: lo 之前一根缺收 ⇒ 第 99、100 根無漲跌, 第 100 ~ 112 根共 13 根無尺度
        let holed = { ...data[0], close: data[0].close.map((v, i) => (i === 99 ? NaN : v)) }
        assert.strictEqual(fitRhythm([holed, data[1]], 6, 12).count, r.count - 13)
    })

    it('E9c 已知節奏之合成資料取回形狀(各格之變異比 ≈ 倍數之平方); 價格乘正數不變; first 平移則形狀隨之輪轉', function() {
        //規格: E9(形狀為各格之相對變異)
        let mult = [1, 3, 0.5, 2, 1.5, 0.7]
        let s = make(12000, 5, { mult, swing: 0.05 })
        let r = fitRhythm([whole(s)], 6, 60)
        let mean = mult.reduce((t, x) => t + x * x, 0) / 6
        for (let k = 0; k < 6; k++) {
            let want = mult[k] ** 2 / mean
            assert.ok(Math.abs(r.shape[k] / want - 1) < 0.08, `${k} ${r.shape[k]} ${want}`)
        }
        let scaled = { ...s, high: s.high.map((v) => v * 37), low: s.low.map((v) => v * 37), close: s.close.map((v) => v * 37) }
        near(fitRhythm([whole(scaled)], 6, 60).shape, r.shape, 1e-9, 'scaled')
        let turned = fitRhythm([whole({ ...s, first: 2 })], 6, 60).shape
        near(turned, turned.map((_, k) => r.shape[(k + 4) % 6]), 1e-12, 'turned')
        //首根改自第 6 根起(整數個週期, 格不變): 其第 61 根起有尺度, 即原序列之第 67 根起
        near(fitRhythm([whole(cut(s, 6, 12000))], 6, 60).shape, fitRhythm([{ ...s, lo: 67, hi: 12000 }], 6, 60).shape, 1e-12, 'shifted')
    })

    it('E9d 無值之根不計(高低幅 0、尺度為 0、缺值); 某格無可計之根即拋; 週期多於總根數者同一訊息且不配置', function() {
        //規格: E9(g = 0、均方根 0、缺值者 y 無值; 某格一根也沒有者拋錯)
        let s = hand(9)
        let flat = { ...s, high: s.high.map((v, i) => (i === 4 ? s.close[4] : v)), low: s.low.map((v, i) => (i === 4 ? s.close[4] : v)) }
        assert.strictEqual(fitRhythm([whole(flat)], 2, 2).count, 5)
        let gap = { ...s, high: s.high.map((v, i) => (i === 4 ? null : v)) }
        assert.strictEqual(fitRhythm([whole(gap)], 2, 2).count, 5)
        //收盤全同: 尺度為 0
        throwsMsg(assert, () => fitRhythm([whole({ ...s, close: s.close.map(() => 100) })], 2, 2), NOSLOT)
        //只剩一格可計
        let one = { ...s, high: s.high.map((v, i) => (i % 2 === 1 ? s.close[i] : v)), low: s.low.map((v, i) => (i % 2 === 1 ? s.close[i] : v)) }
        throwsMsg(assert, () => fitRhythm([whole(one)], 2, 2), NOSLOT)
        //週期多於總根數(scaleWindow 須不小於 period, 故一併加大)
        throwsMsg(assert, () => fitRhythm([whole(s)], 10, 10), NOSLOT)
        throwsMsg(assert, () => fitRhythm([whole(s)], Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER), NOSLOT)
        //可計之根恰與週期同數(每格一根)者可定
        assert.deepStrictEqual(fitRhythm([{ ...s, lo: 3, hi: 5 }], 2, 2).slotCounts, [1, 1])
        //高低幅恰為 2^-46 者視為 0(該格無可計之根), 大於者照計
        let b = 65 / 64 - 33 * 2 ** -52
        let a = b + 65 * 2 ** -52
        assert.strictEqual(Math.log1p((a - b) / b), 2 ** -46)
        let odd = (hi) => ({ ...s, high: s.high.map((v, i) => (i % 2 === 1 ? hi : v)), low: s.low.map((v, i) => (i % 2 === 1 ? b : v)) })
        throwsMsg(assert, () => fitRhythm([whole(odd(a))], 2, 2), NOSLOT)
        assert.strictEqual(fitRhythm([whole(odd(a + 2 ** -52))], 2, 2).count, 6)
    })

    it('E9f scaleWindow 不是 period 之整數倍者尺度之均方以各格均權計(先各格平均、再各格平均); 整數倍者即逐根平均; 小於 period 者拒', function() {
        //規格: E9(均方根之取法)
        //plain, 尺度改以逐根平均者之形狀(供對照)
        let plain = (s, P, W) => {
            let bins = Array.from({ length: P }, () => [])
            for (let i = W + 1; i < s.close.length; i++) {
                let q = 0
                for (let j = i - W; j < i; j++) {
                    q += Math.log(s.close[j] / s.close[j - 1]) ** 2
                }
                bins[(s.first + i) % P].push(Math.log(Math.log(s.high[i] / s.low[i]) / Math.sqrt(q / W)))
            }
            let e = bins.map((b) => Math.exp(2 * b.reduce((a, x) => a + x, 0) / b.length))
            return e.map((v) => v * P / e.reduce((a, x) => a + x, 0))
        }
        let s = make(400, 30, { first: 3 })
        for (let [P, W] of [[6, 7], [6, 11], [6, 13], [6, 100], [5, 8]]) {
            let got = fitRhythm([whole(s)], P, W)
            let want = refShape([whole(s)], P, W)
            near(got.shape, want.shape, 1e-12, `W=${W}`)
            assert.deepStrictEqual(got.slotCounts, want.slotCounts)
            assert.strictEqual(got.count, 400 - W - 1)
        }
        //非整數倍者與逐根平均不同; 整數倍者即逐根平均
        let other = plain(s, 6, 13)
        assert.ok(fitRhythm([whole(s)], 6, 13).shape.some((v, k) => Math.abs(v / other[k] - 1) > 0.01))
        near(fitRhythm([whole(s)], 6, 18).shape, plain(s, 6, 18), 1e-12, 'W=18')
        throwsMsg(assert, () => fitRhythm([whole(s)], 6, 5), 'invalid scaleWindow: must be an integer not less than the period')
    })

    it('E9g scaleWindow 不小於根數者一根 y 也沒有(不因配置權重而耗記憶體)', function() {
        //規格: E9(前 W 根不足者無值)
        let s = make(60, 31)
        for (let W of [60, 61, 2 ** 40 + 1]) {
            throwsMsg(assert, () => fitRhythm([whole(s)], 6, W), NOSLOT)
            let rhythm = { period: 6, scaleWindow: W, shape: [1, 2, 1, 1, 1, 1] }
            let r = estimateRhythmVol({ rhythm, windows: [1], cycles: [1], horizon: 1, depthWindow: 2, minDepth: 2, minCycles: 1, base: 0, coefs: [0, 0] }, s)
            assert.ok(KEYS.every((k) => r[k].every(Number.isNaN)))
        }
    })

    it('E9e 只差捨入之高、低、收視為無高低幅與無漲跌: 全為捨入者定形狀拋錯、代入全無值; 捨入之平盤段與完全相同之平盤段結果相同', function() {
        //規格: E9(高低幅、漲跌與距離和之絕對值不大於 2^-46 者為 0)
        //bar, 低 = p、高較 p 高 1 個末位、收逐根交替取兩者: 每根之高低幅與漲跌皆非 0 而只差捨入
        let bar = (p, i) => {
            let up = p * (1 + Number.EPSILON)
            return [p, i % 2 === 1 ? up : p, up]
        }
        let bars = Array.from({ length: 600 }, (_, i) => bar(123.45, i))
        let noise = { low: bars.map((b) => b[0]), close: bars.map((b) => b[1]), high: bars.map((b) => b[2]), first: 0 }
        assert.ok(new Set(noise.close).size > 1 && noise.high.some((h, i) => h > noise.low[i]))
        throwsMsg(assert, () => fitRhythm([whole(noise)], 6, 12), NOSLOT)
        let r = estimateRhythmVol(MODEL, noise)
        assert.ok(KEYS.every((k) => r[k].every(Number.isNaN)))
        //第 200 ~ 299 根改為平盤: 一為完全相同, 一為只差捨入
        let base = make(500, 22)
        let p = base.close[199]
        let flatten = (f) => {
            let out = cut(base, 0, 500)
            for (let i = 200; i < 300; i++) {
                let [lo, c, hi] = f(i)
                out.low[i] = lo
                out.close[i] = c
                out.high[i] = hi
            }
            return out
        }
        let exact = flatten(() => [p, p, p])
        let near0 = flatten((i) => bar(p, i))
        assert.ok(!sameArr(exact.close, near0.close))
        let a = fitRhythm([whole(exact)], 6, 12)
        let b = fitRhythm([whole(near0)], 6, 12)
        assert.strictEqual(b.count, a.count)
        near(b.shape, a.shape, 1e-10, 'shape')
        let m = fitRhythmVol([whole(exact)], RHYTHM, [1, 4], [1, 3, 8], 4, OPT)
        let n = fitRhythmVol([whole(near0)], RHYTHM, [1, 4], [1, 3, 8], 4, OPT)
        assert.strictEqual(n.count, m.count)
        near([n.base, ...n.coefs], [m.base, ...m.coefs], 1e-8, 'coefs')
        let x = estimateRhythmVol(MODEL, exact)
        let y = estimateRhythmVol(MODEL, near0)
        for (let k of KEYS) {
            near(y[k], x[k], 1e-10, k)
        }
    })

    it('E9h 隨機序列(缺值、常數段、只差捨入之段、極端值)與獨立參考解相符: 形狀、各格根數; 某格無可計之根即拋', function() {
        //規格: E9
        let seen = { fit: 0, empty: 0 }
        for (let t = 0; t < 150; t++) {
            let { P, W, data } = scene(1000 + t)
            let want = refShape(data, P, W)
            if (want === null) {
                throwsMsg(assert, () => fitRhythm(data, P, W), NOSLOT)
                seen.empty++
                continue
            }
            let got = fitRhythm(data, P, W)
            nearRel(got.shape, want.shape, 1e-9, `case ${t}`)
            assert.deepStrictEqual([got.count, got.slotCounts], [want.count, want.slotCounts], `case ${t}`)
            seen.fit++
        }
        assert.ok(seen.fit > 100 && seen.empty > 0, JSON.stringify(seen))
    })

    it('E10a 定式與獨立參考解相符(多條序列、各 horizon、最長之週期數取現有者); 回傳之欄', function() {
        //規格: E10(y = ln(向上 + 向下) − ln pace; 對 ln 近期變異含截距最小平方, 次序 windows、cycles)
        let data = [{ ...make(300, 6), lo: 0, hi: 280 }, { ...make(200, 7, { first: 3 }), lo: 40, hi: 200 }]
        let rhythm = fitRhythm(data, 6, 12)
        for (let horizon of [1, 4, 13]) {
            let m = fitRhythmVol(data, rhythm, [1, 4], [1, 3, 8], horizon, OPT)
            let want = refFit(data, rhythm, { ...OPT, windows: [1, 4], cycles: [1, 3, 8], horizon })
            assert.strictEqual(m.count, want.count)
            near([m.base, ...m.coefs], [want.base, ...want.coefs], 1e-7, `h${horizon}`)
        }
        assert.deepStrictEqual(Object.keys(MODEL), ['rhythm', 'windows', 'cycles', 'horizon', 'depthWindow', 'minDepth', 'minCycles', 'base', 'coefs', 'count'])
        assert.deepStrictEqual(Object.keys(MODEL.rhythm), ['period', 'scaleWindow', 'shape'])
        assert.deepStrictEqual([MODEL.windows, MODEL.cycles, MODEL.horizon, MODEL.depthWindow, MODEL.minDepth, MODEL.minCycles], [[1, 4], [1, 3, 8], 4, 60, 20, 5])
    })

    it('E10b opt 之預設: depthWindow = 最長之 cycles × period、minDepth = 其半(進位, 至少 2)、minCycles = 最長之 cycles', function() {
        //規格: E10(預設)
        let m = fitRhythmVol(DATA, RHYTHM, [1, 4], [1, 3, 8], 4)
        assert.deepStrictEqual([m.depthWindow, m.minDepth, m.minCycles], [48, 24, 8])
        assert.ok(sameDeep(fitRhythmVol(DATA, RHYTHM, [1, 4], [1, 3, 8], 4, { depthWindow: '48', minDepth: '24', minCycles: '8' }), m))
        assert.strictEqual(fitRhythmVol(DATA, RHYTHM, [1], [2, 8], 4, { depthWindow: 25 }).minDepth, 13)
        assert.strictEqual(fitRhythmVol(DATA, RHYTHM, [1], [2, 8], 4, { depthWindow: 2 }).minDepth, 2)
    })

    it('E10c 計入之根之界線: 向上與向下之和為 0、其後有缺值、跨過終點者不計; 不足者拋; 無從定出者拋', function() {
        //規格: E10(和為 0 者不計; i + horizon < hi; 根數須大於自變數個數 + 1; 比照 fitVol 之無從定出)
        let s = make(200, 8)
        let base = fitRhythmVol([whole(s)], RHYTHM, [1], [1], 1, ONE)
        //第 150 根之後一根高低皆等於第 150 根之收 ⇒ 第 150 根之距離和為 0
        let flat = cut(s, 0, 200)
        flat.high[151] = flat.low[151] = flat.close[150]
        let m = fitRhythmVol([whole(flat)], RHYTHM, [1], [1], 1, ONE)
        assert.strictEqual(m.count, refFit([whole(flat)], RHYTHM, { ...OPT, windows: [1], cycles: [1], horizon: 1 }).count)
        assert.ok(m.count < base.count)
        //終點: hi 加 1 只多一根
        assert.strictEqual(fitRhythmVol([{ ...s, lo: 0, hi: 151 }], RHYTHM, [1], [1], 1, ONE).count, fitRhythmVol([{ ...s, lo: 0, hi: 150 }], RHYTHM, [1], [1], 1, ONE).count + 1)
        //距離和恰為 2^-46 者不計, 大 1 個末位者計: 第 150 根之收 = b, 其後一根高 = a、低 = b
        let b = 65 / 64 - 33 * 2 ** -52
        let a = b + 65 * 2 ** -52
        assert.strictEqual(Math.log1p((a - b) / b), 2 ** -46)
        let at = (c) => {
            let v = cut(s, 0, 200)
            v.close[150] = c
            v.high[151] = a
            v.low[151] = b
            return fitRhythmVol([whole(v)], RHYTHM, [1], [1], 1, ONE).count
        }
        assert.strictEqual(at(b - 2 ** -52), at(b) + 1)
        //恰足 windows + cycles + 2 = 4 根者可定, 3 根者拋
        assert.strictEqual(fitRhythmVol([{ ...s, lo: 100, hi: 105 }], RHYTHM, [1], [1], 1, ONE).count, 4)
        throwsMsg(assert, () => fitRhythmVol([{ ...s, lo: 100, hi: 104 }], RHYTHM, [1], [1], 1, ONE), FEW)
        //無從定出: 各根高低幅相同者, cycles 各欄無變動
        let close = s.close
        let same = { high: close.map((c) => c * 1.01), low: close.map((c) => c / 1.01), close, first: 0 }
        throwsMsg(assert, () => fitRhythmVol([whole(same)], RHYTHM, [6], [1, 2], 1, ONE), TIED)
    })

    it('E10d 隨機序列與隨機設定: 定式與獨立參考解相符; 根數不足者拋', function() {
        //規格: E10
        let seen = { fit: 0, few: 0, tied: 0 }
        for (let t = 0; t < 150; t++) {
            let { int, P, W, data: full, cfg } = scene(2000 + t)
            let sh = refShape(full, P, W)
            if (sh === null) {
                continue
            }
            let rhythm = { period: P, scaleWindow: W, shape: sh.shape }
            //每 10 組取 1 組把訓練段縮到數根(根數不足之分支)
            let data = t % 10 === 0 ? full.map((s) => ({ ...s, hi: Math.min(s.hi, s.lo + int(1, 8)) })) : full
            let want = refFit(data, rhythm, cfg)
            let { windows, cycles, horizon, depthWindow, minDepth, minCycles } = cfg
            let got = null
            let message = ''
            try {
                got = fitRhythmVol(data, rhythm, windows, cycles, horizon, { depthWindow, minDepth, minCycles })
            }
            catch (err) {
                message = err.message
            }
            if (want === 'few') {
                assert.strictEqual(message, FEW, `case ${t}`)
                seen.few++
            }
            else if (message === TIED) {
                seen.tied++
            }
            else {
                assert.strictEqual(message, '', `case ${t}`)
                assert.strictEqual(got.count, want.count, `case ${t}`)
                near([got.base, ...got.coefs], [want.base, ...want.coefs], 1e-6, `case ${t}`)
                seen.fit++
            }
        }
        //無從定出者僅少數
        assert.ok(seen.fit > 60 && seen.few > 0 && seen.tied < seen.fit / 4, JSON.stringify(seen))
    })

    it('E11a 代入與獨立參考解相符(含缺值、平盤根、最長週期數不足); 三個陣列長度同輸入', function() {
        //規格: E11(vol = e^(base + Σ coefs ln v) × pace ÷ √horizon)
        let s = make(260, 9, { first: 2 })
        s.high[100] = NaN
        s.close[140] = null
        s.high[180] = s.low[180] = s.close[180]
        for (let model of [MODEL, { ...MODEL, horizon: 1 }, { ...MODEL, horizon: 15, minCycles: 8 }]) {
            let got = estimateRhythmVol(model, s)
            let want = refEstimate(model, s)
            assert.deepStrictEqual(Object.keys(got), KEYS)
            for (let k of KEYS) {
                near(got[k], want[k], 1e-9, k)
            }
        }
    })

    it('E11m 隨機序列與隨機模型: 代入之三個量與獨立參考解相符', function() {
        //規格: E11
        let values = 0
        for (let t = 0; t < 150; t++) {
            let { rnd, int, P, W, data, cfg } = scene(3000 + t)
            let sh = refShape(data, P, W)
            if (sh === null) {
                continue
            }
            let model = { rhythm: { period: P, scaleWindow: W, shape: sh.shape }, ...cfg, base: gauss(rnd) - 2, coefs: [...cfg.windows, ...cfg.cycles].map(() => gauss(rnd) * 0.3) }
            let s = randomBars(rnd, int(5, 4 * W + 80), P)
            let got = estimateRhythmVol(model, s)
            let want = refEstimate(model, s)
            near(got.depth, want.depth, 1e-7, `case ${t} depth`)
            nearRel(got.pace, want.pace, 1e-7, `case ${t} pace`)
            nearRel(got.vol, want.vol, 1e-6, `case ${t} vol`)
            values += want.vol.filter((v) => v > 0).length
        }
        assert.ok(values > 1000, `${values}`)
    })

    it('E11b 手算: 週期 2、形狀 [1.6, 0.4] ⇒ depth = y 之差 ÷ ½ ln 4、f = 2 × shape^depth ÷ Σ、pace、vol', function() {
        //規格: E11 之①~④
        let s = hand(8)
        let model = { rhythm: { period: 2, scaleWindow: 2, shape: [1.6, 0.4] }, windows: [1], cycles: [2], horizon: 1, depthWindow: 4, minDepth: 2, minCycles: 2, base: 0.3, coefs: [0.5, 0.25] }
        let r = estimateRhythmVol(model, s)
        let d = (Math.log(Math.log(1.04)) - Math.log(Math.log(1.02))) / (0.5 * Math.log(4))
        let f = [2 * 4 ** d / (4 ** d + 1), 2 / (4 ** d + 1)]
        let V = [1.04, 1.02].map((k) => (2 * Math.log(k)) ** 2 / (4 * Math.LN2))
        //第 7 根(奇數格): 其後一根為偶數格
        let want = Math.exp(0.3 + 0.5 * Math.log(V[1] / f[1]) + 0.25 * Math.log((V[0] + V[1]) / 2)) * Math.sqrt(f[0])
        near([r.depth[7], r.pace[7], r.vol[7]], [d, Math.sqrt(f[0]), want], 1e-12, 'hand')
        //y 自第 3 根起; minDepth 2 ⇒ 第 4 根起有 depth; cycles 2 需 4 根 V ⇒ 第 4 根起有 vol
        assert.deepStrictEqual([firstNum(r.depth), firstNum(r.pace), firstNum(r.vol)], [4, 4, 4])
    })

    it('E11c 模型經 JSON 往返結果逐位相同; count 與多餘之欄不讀; vol 可交給 fitExcursion', function() {
        //規格: E11(模型可存 JSON); vol 為每根之尺度
        let s = make(200, 10)
        let r = estimateRhythmVol(MODEL, s)
        let back = JSON.parse(JSON.stringify(MODEL))
        delete back.count
        back.extra = SECRET
        back.rhythm.count = 'x'
        assert.ok(sameDeep(estimateRhythmVol(back, s), r))
        assert.ok(r.vol.filter((v) => v > 0).length > 100)
        let e = fitExcursion([{ high: s.high, low: s.low, close: s.close, vol: r.vol, horizon: 4, lo: 0, hi: 200 }], [0.5, 0.1])
        assert.ok(e.count > 100 && e.up[0] > 0)
    })

    it('E11d 價格乘正數不變; 形狀與 first 同步輪轉不變; 首根平移整數根而 first 同步者, 歷史足夠之根相同', function() {
        //規格: E9 之格 = (first + i) mod period; E11
        let s = make(260, 11, { first: 1 })
        let r = estimateRhythmVol(MODEL, s)
        let k = 1e-3
        let scaled = estimateRhythmVol(MODEL, { ...s, high: s.high.map((v) => v * k), low: s.low.map((v) => v * k), close: s.close.map((v) => v * k) })
        for (let key of KEYS) {
            near(scaled[key], r[key], 1e-9, key)
        }
        let rhythm = { ...MODEL.rhythm, shape: MODEL.rhythm.shape.map((_, j) => MODEL.rhythm.shape[(j + 4) % 6]) }
        let turned = estimateRhythmVol({ ...MODEL, rhythm }, { ...s, first: (s.first + 2) % 6 })
        assert.ok(sameDeep(turned, r))
        for (let from of [1, 7]) {
            let part = estimateRhythmVol(MODEL, { ...cut(s, from, 260), first: (s.first + from) % 6 })
            //depth 視窗 60 根 + 尺度 13 根之後, 兩者所用之資料相同
            for (let key of KEYS) {
                near(part[key].slice(80), r[key].slice(from + 80), 1e-12, key)
            }
        }
    })

    it('E11e(C2) 改動第 K 根以後之價格(含改為缺值), 第 K 根以前三個量逐位相同; 其後有變', function() {
        //規格: C2(第 i 根只用第 i 根及其以前)
        let s = make(260, 12)
        let r = estimateRhythmVol(MODEL, s)
        for (let K of [100, 173]) {
            for (let change of [(v) => v * 1.5, () => NaN]) {
                let t = { ...s, high: s.high.map((v, i) => (i >= K ? change(v) : v)), low: s.low.map((v, i) => (i >= K ? change(v) : v)), close: s.close.map((v, i) => (i >= K ? change(v) : v)) }
                let u = estimateRhythmVol(MODEL, t)
                for (let key of KEYS) {
                    assert.ok(sameArr(u[key].slice(0, K), r[key].slice(0, K)), `${key} ${K}`)
                }
                assert.ok(!sameArr(u.vol.slice(K), r.vol.slice(K)))
            }
        }
        //定式不受終點及其以後影響
        let d = [{ ...s, lo: 0, hi: 200 }]
        let t = [{ ...s, high: s.high.map((v, i) => (i >= 200 ? v * 3 : v)), low: s.low.map((v, i) => (i >= 200 ? v / 3 : v)), close: s.close.map((v, i) => (i >= 200 ? NaN : v)), lo: 0, hi: 200 }]
        assert.ok(sameDeep(fitRhythmVol(t, RHYTHM, [1, 4], [1, 3, 8], 4, OPT), fitRhythmVol(d, RHYTHM, [1, 4], [1, 3, 8], 4, OPT)))
    })

    it('E11f minDepth、minCycles、視窗之界線(恰足、差一); 缺值自其後重新累計', function() {
        //規格: E11(有 y 者不足 minDepth 者無值; 最長之 cycles 不足而達 minCycles 者取現有之整數個週期)
        let s = make(200, 13)
        //y 自第 13 根起: 有 y 者恰 30 個之根為第 42 根
        let m = { ...MODEL, minDepth: 30, windows: [1], cycles: [1], minCycles: 1, coefs: [0.5, 0.5] }
        assert.strictEqual(firstNum(estimateRhythmVol(m, s).depth), 42)
        assert.strictEqual(firstNum(estimateRhythmVol({ ...m, minDepth: 31 }, s).depth), 43)
        //最長之 cycles 16 個週期 = 96 根; minCycles 12 ⇒ 第 71 根起, 13 ⇒ 第 77 根起, 未放寬 ⇒ 第 95 根起
        let long = { ...MODEL, windows: [1], cycles: [1, 16], coefs: [0.3, 0.3, 0.3] }
        assert.strictEqual(firstNum(estimateRhythmVol({ ...long, minCycles: 12 }, s).vol), 71)
        assert.strictEqual(firstNum(estimateRhythmVol({ ...long, minCycles: 13 }, s).vol), 77)
        assert.strictEqual(firstNum(estimateRhythmVol({ ...long, minCycles: 16 }, s).vol), 95)
        //只適用於最長者: cycles [16, 20] 之 16 不放寬
        assert.strictEqual(firstNum(estimateRhythmVol({ ...long, cycles: [16, 20], minCycles: 17 }, s).vol), 101)
        //視窗 w 根: 缺值在第 120 根, windows [20]、cycles [2](12 根)者第 140 根起恢復
        let holed = { ...s, high: s.high.map((v, i) => (i === 120 ? NaN : v)) }
        let w = { ...MODEL, windows: [20], cycles: [2], minCycles: 2, coefs: [0.5, 0.5] }
        let v = estimateRhythmVol(w, holed).vol
        assert.ok(v.slice(120, 140).every(Number.isNaN) && v[119] > 0 && v[140] > 0)
        //cycles [8](48 根), windows [1]: 缺值後第 168 根起恢復; minCycles 依整數個週期
        let c = estimateRhythmVol({ ...w, windows: [1], cycles: [8], minCycles: 8 }, holed).vol
        assert.ok(c.slice(120, 168).every(Number.isNaN) && c[168] > 0)
        let d = estimateRhythmVol({ ...w, windows: [1], cycles: [8], minCycles: 2 }, holed).vol
        assert.ok(d.slice(120, 132).every(Number.isNaN) && d[132] > 0)
        //depth、pace 與近期變異可否計算無關: 缺高之根仍有值
        let e = estimateRhythmVol(w, holed)
        assert.ok(Number.isFinite(e.depth[120]) && e.pace[120] > 0 && Number.isNaN(e.vol[120]))
    })

    it('E11g 平盤根: 當根高 = 低使 windows [1] 無值, 較長視窗照算; 全段平盤者全無值', function() {
        //規格: E11(任一項近期變異為 0 ⇒ 不可算)
        let s = make(200, 14)
        let flat = cut(s, 0, 200)
        flat.high[150] = flat.low[150] = flat.close[150]
        let one = estimateRhythmVol({ ...MODEL, windows: [1], coefs: [0.3, 0.3, 0.3, 0.1] }, flat).vol
        assert.ok(Number.isNaN(one[150]) && one[149] > 0 && one[151] > 0)
        let six = estimateRhythmVol({ ...MODEL, windows: [6], coefs: [0.3, 0.3, 0.3, 0.1] }, flat).vol
        assert.ok(six[150] > 0)
        let dead = { high: s.close.map(() => 100), low: s.close.map(() => 100), close: s.close.map(() => 100), first: 0 }
        let r = estimateRhythmVol(MODEL, dead)
        assert.ok(KEYS.every((k) => r[k].length === 200 && r[k].every(Number.isNaN)))
    })

    it('E11h 形狀全為 1(或只差捨入)者無節奏可比: depth、pace、vol 皆 NaN, 定式拋根數不足', function() {
        //規格: E11(窗內各格之形狀無差異者 depth 無值)
        let s = make(200, 15)
        for (let shape of [[1, 1, 1, 1, 1, 1], [1, 1 + 2 ** -50, 1, 1 - 2 ** -50, 1, 1]]) {
            let rhythm = { period: 6, scaleWindow: 12, shape }
            let r = estimateRhythmVol({ ...MODEL, rhythm }, s)
            assert.ok(KEYS.every((k) => r[k].every(Number.isNaN)))
            throwsMsg(assert, () => fitRhythmVol(DATA, rhythm, [1], [1], 1, ONE), FEW)
        }
        //差 1e-6 即非捨入: 可算
        let r = estimateRhythmVol({ ...MODEL, rhythm: { period: 6, scaleWindow: 12, shape: [1, 1 + 1e-6, 1, 1, 1, 1] } }, s)
        assert.ok(r.depth.some(Number.isFinite))
    })

    it('E11i 明顯程度隨資料之節奏: 定式段約 1, 節奏縮小一半約 0.5, 消失約 0; f 之平均為 1 故整數週期之 pace 恆為 1', function() {
        //規格: E11(0 = 沒有節奏, 1 = 與定形狀之資料相同)
        let mult = [1, 3, 0.5, 2, 1.5, 0.7]
        let rhythm = fitRhythm([whole(make(6000, 16, { mult, swing: 0.05 }))], 6, 60)
        let s = make(9000, 17, { mult, swing: 0.05, amp: (i) => (i < 3000 ? 1 : i < 6000 ? 0.5 : 0) })
        let m = { ...MODEL, rhythm, depthWindow: 1200, minDepth: 600, horizon: 12 }
        let r = estimateRhythmVol(m, s)
        for (let [i, want] of [[2999, 1], [5999, 0.5], [8999, 0]]) {
            assert.ok(Math.abs(r.depth[i] - want) < 0.1, `${i} ${r.depth[i]}`)
            assert.ok(Math.abs(r.pace[i] - 1) < 1e-12)
        }
    })

    it('E11j pace 之 horizon 極大者不逐根走(整數週期之部分恆為 1); 明顯程度極大不溢位', function() {
        //規格: E11 之④(pace = 其後 horizon 根各格 f 平均之平方根)
        let s = make(120, 18)
        let h = 6 * 1e12 + 4
        let r = estimateRhythmVol({ ...MODEL, horizon: h }, s)
        assert.ok(Math.abs(r.pace[100] - 1) < 1e-9)
        //形狀差極小而高低幅差大: depth 上百萬, f 之分子若直接取冪即溢位
        let t = hand(40)
        let rhythm = { period: 2, scaleWindow: 2, shape: [1 + 1e-7, 1 - 1e-7] }
        let u = estimateRhythmVol({ ...MODEL, rhythm, horizon: 2 }, t)
        assert.ok(u.depth[39] > 1e6 && Math.abs(u.pace[39] - 1) < 1e-12)
        //窗內只有前兩格有 y(第 3 格皆平盤)而第 3 格之形狀遠大: 其指數遠逾浮點範圍, f 仍為 [0, 0, 3]
        let v = hand(42)
        for (let i = 0; i < 42; i++) {
            let k = [1.04, 1.02, 1][i % 3]
            v.high[i] = v.close[i] * k
            v.low[i] = v.close[i] / k
        }
        let far = { period: 3, scaleWindow: 3, shape: [1 + 1e-7, 1 - 1e-7, 4] }
        let w = estimateRhythmVol({ ...MODEL, rhythm: far, horizon: 1 }, v)
        assert.ok(w.depth[40] > 1e6)
        //第 40 根之其後一根為第 3 格(41 mod 3 = 2), 第 39 根之其後為第 2 格
        assert.deepStrictEqual([w.pace[40], w.pace[39], w.vol[40]], [Math.sqrt(3), 0, NaN])
    })

    it('E11l 結果超出浮點範圍(上溢、下溢為 0)者 vol 為 NaN, depth、pace 照給', function() {
        //規格: E11(超出浮點範圍者不可算)
        let s = make(200, 21)
        for (let base of [1000, -1000]) {
            let r = estimateRhythmVol({ ...MODEL, base }, s)
            assert.ok(r.vol.every(Number.isNaN))
            assert.ok(r.depth.some(Number.isFinite) && r.pace.some(Number.isFinite))
        }
    })

    it('E11k(C3) 量級懸殊之長序列: 大波動之後之小波動不失精度(逐窗直算)', function() {
        //規格: C3(不以累加值相減)
        let s = make(600, 19)
        let big = cut(s, 0, 600)
        for (let i = 100; i < 200; i++) {
            big.high[i] = big.close[i] * 1e150
            big.low[i] = big.close[i] / 1e150
        }
        for (let i = 400; i < 600; i++) {
            big.high[i] = big.close[i] * (1 + 1e-9 * (1 + (i % 7)))
            big.low[i] = big.close[i] * (1 - 1e-9 * (1 + (i % 5)))
        }
        let got = estimateRhythmVol(MODEL, big)
        let want = refEstimate(MODEL, big)
        //末段之高低幅僅 1e-9, 兩邊各有 1e-7 級之捨入
        for (let key of KEYS) {
            near(got[key].slice(480), want[key].slice(480), 1e-5, key)
        }
        assert.ok(got.vol[599] > 0 && got.vol[599] < 1e-6)
    })

    it('C1 無效輸入以固定訊息拒絕(帶索引; 不含傳入之值)', function() {
        //規格: C1(dspec〈輸入參數之檢測機制〉)
        let s = make(60, 20)
        let d = whole(s)
        let thrower = () => {
            throw new Error(SECRET)
        }
        let bad = (o, patch) => ({ ...o, ...patch })
        let cases = [
            [() => fitRhythm(SECRET, 6, 12), 'invalid data: must be an array'],
            [() => fitRhythm([], 6, 12), 'invalid data: must be a non-empty array of { high, low, close, first, lo, hi }'],
            [() => fitRhythm([d, SECRET], 6, 12), 'invalid data[1]: must be an object { high, low, close, first, lo, hi }'],
            [() => fitRhythm([d], 1, 12), 'invalid period: must be an integer greater than 1'],
            [() => fitRhythm([d], SECRET, 12), 'invalid period: must be an integer greater than 1'],
            [() => fitRhythm([d], 6, 0), 'invalid scaleWindow: must be an integer not less than the period'],
            [() => fitRhythm([d], 6, 5), 'invalid scaleWindow: must be an integer not less than the period'],
            [() => fitRhythm([d], 6, 6.5), 'invalid scaleWindow: must be an integer not less than the period'],
            [() => fitRhythm([d], 6, SECRET), 'invalid scaleWindow: must be an integer not less than the period'],
            [() => fitRhythm([bad(d, { close: SECRET })], 6, 12), 'invalid data[0].close: must be an array'],
            [() => fitRhythm([bad(d, { high: s.high.slice(1) })], 6, 12), 'invalid data[0].high: must be an array with the same length as close'],
            [() => fitRhythm([bad(d, { low: s.low.map((v, i) => (i === 3 ? -1 : v)) })], 6, 12), 'invalid data[0].low[3]: must be a positive number or a missing value'],
            [() => fitRhythm([bad(d, { low: s.high.map((v, i) => (i === 5 ? v * 2 : s.low[i])) })], 6, 12), 'invalid data[0].high[5]: must be greater than or equal to data[0].low[5]'],
            [() => fitRhythm([bad(d, { first: 6 })], 6, 12), 'invalid data[0].first: must be a non-negative integer less than the period'],
            [() => fitRhythm([bad(d, { first: undefined })], 6, 12), 'invalid data[0].first: must be a non-negative integer less than the period'],
            [() => fitRhythm([bad(d, { lo: -1 })], 6, 12), 'invalid data[0].lo: must be a non-negative integer'],
            [() => fitRhythm([bad(d, { hi: 61 })], 6, 12), 'invalid data[0].hi: must be an integer with lo < hi <= the length of close'],
            [() => fitRhythm([bad(d, { lo: 60 })], 6, 12), 'invalid data[0].hi: must be an integer with lo < hi <= the length of close'],
            [() => fitRhythmVol(1, RHYTHM, [1], [1], 1), 'invalid data: must be an array'],
            [() => fitRhythmVol([], RHYTHM, [1], [1], 1), 'invalid data: must be a non-empty array of { high, low, close, first, lo, hi }'],
            [() => fitRhythmVol([d], SECRET, [1], [1], 1), 'invalid rhythm: must be an object { period, scaleWindow, shape } (the result of fitRhythm)'],
            [() => fitRhythmVol([d], bad(RHYTHM, { period: 1 }), [1], [1], 1), 'invalid rhythm.period: must be an integer greater than 1'],
            [() => fitRhythmVol([d], bad(RHYTHM, { scaleWindow: 1.5 }), [1], [1], 1), 'invalid rhythm.scaleWindow: must be an integer not less than the period'],
            [() => fitRhythmVol([d], bad(RHYTHM, { scaleWindow: 5 }), [1], [1], 1), 'invalid rhythm.scaleWindow: must be an integer not less than the period'],
            [() => fitRhythmVol([d], bad(RHYTHM, { shape: SECRET }), [1], [1], 1), 'invalid rhythm.shape: must be an array'],
            [() => estimateRhythmVol(bad(MODEL, { rhythm: bad(RHYTHM, { shape: 5 }) }), s), 'invalid model.rhythm.shape: must be an array'],
            [() => estimateRhythmVol(bad(MODEL, { coefs: SECRET }), s), 'invalid model.coefs: must be an array'],
            [() => estimateRhythmVol(bad(MODEL, { minDepth: 1 }), s), 'invalid model.minDepth: must be an integer greater than 1 and not greater than depthWindow'],
            [() => fitRhythmVol([bad(d, { first: 6 })], RHYTHM, [1], [1], 1), 'invalid data[0].first: must be a non-negative integer less than the period'],
            [() => fitRhythmVol([d], bad(RHYTHM, { shape: [1, 1] }), [1], [1], 1), 'invalid rhythm.shape: must be an array with one element per slot of the period'],
            [() => fitRhythmVol([d], bad(RHYTHM, { shape: [1, 1, 1, 1, 1, 1, 1] }), [1], [1], 1), 'invalid rhythm.shape: must be an array with one element per slot of the period'],
            [() => fitRhythmVol([d], bad(RHYTHM, { shape: [1, 1, 0, 1, 1, 1] }), [1], [1], 1), 'invalid rhythm.shape[2]: must be a positive number'],
            [() => fitRhythmVol([d], RHYTHM, [], [1], 1), 'invalid windows: must be a non-empty array'],
            [() => fitRhythmVol([d], RHYTHM, [2, 2], [1], 1), 'invalid windows[1]: must be greater than the previous element'],
            [() => fitRhythmVol([d], RHYTHM, [1], [], 1), 'invalid cycles: must be a non-empty array'],
            [() => fitRhythmVol([d], RHYTHM, [1], [0], 1), 'invalid cycles[0]: must be a positive integer'],
            [() => fitRhythmVol([d], RHYTHM, [1], [1], SECRET), 'invalid horizon: must be a positive integer'],
            [() => fitRhythmVol([d], RHYTHM, [1], [1], 1, SECRET), 'invalid opt: must be a readable object'],
            [() => fitRhythmVol([d], RHYTHM, [1], [1], 1, { depthWindow: 1 }), 'invalid opt.depthWindow: must be an integer greater than 1'],
            [() => fitRhythmVol([d], RHYTHM, [1], [1], 1, { depthWindow: 10, minDepth: 11 }), 'invalid opt.minDepth: must be an integer greater than 1 and not greater than depthWindow'],
            [() => fitRhythmVol([d], RHYTHM, [1], [1], 1, { minDepth: 1 }), 'invalid opt.minDepth: must be an integer greater than 1 and not greater than depthWindow'],
            [() => fitRhythmVol([d], RHYTHM, [1], [2, 4], 1, { minCycles: 2 }), `invalid opt.minCycles: ${LONGEST}`],
            [() => fitRhythmVol([d], RHYTHM, [1], [2, 4], 1, { minCycles: 5 }), `invalid opt.minCycles: ${LONGEST}`],
            [() => fitRhythmVol([bad(d, { first: -1 })], RHYTHM, [1], [1], 1), 'invalid data[0].first: must be a non-negative integer less than the period'],
            [() => estimateRhythmVol(SECRET, s), 'invalid model: must be an object { rhythm, windows, cycles, horizon, depthWindow, minDepth, minCycles, base, coefs } (the result of fitRhythmVol)'],
            [() => estimateRhythmVol(bad(MODEL, { rhythm: null }), s), 'invalid model.rhythm: must be an object { period, scaleWindow, shape } (the result of fitRhythm)'],
            [() => estimateRhythmVol(bad(MODEL, { windows: [0] }), s), 'invalid model.windows[0]: must be a positive integer'],
            [() => estimateRhythmVol(bad(MODEL, { cycles: SECRET }), s), 'invalid model.cycles: must be an array'],
            [() => estimateRhythmVol(bad(MODEL, { horizon: 0 }), s), 'invalid model.horizon: must be a positive integer'],
            [() => estimateRhythmVol(bad(MODEL, { depthWindow: 1 }), s), 'invalid model.depthWindow: must be an integer greater than 1'],
            [() => estimateRhythmVol(bad(MODEL, { minDepth: 61 }), s), 'invalid model.minDepth: must be an integer greater than 1 and not greater than depthWindow'],
            [() => estimateRhythmVol(bad(MODEL, { minCycles: 3, cycles: [3, 8] }), s), `invalid model.minCycles: ${LONGEST}`],
            [() => estimateRhythmVol(bad(MODEL, { base: NaN }), s), 'invalid model.base: must be a valid number'],
            [() => estimateRhythmVol(bad(MODEL, { coefs: [1, 2, null, 4, 5] }), s), 'invalid model.coefs[2]: must be a valid number'],
            [() => estimateRhythmVol(bad(MODEL, { coefs: [1, 2, 3, 4] }), s), 'invalid model.coefs: must be an array with one element per window and per cycle'],
            [() => estimateRhythmVol(MODEL, SECRET), 'invalid bars: must be an object { high, low, close, first }'],
            [() => estimateRhythmVol(MODEL, bad(s, { first: 6 })), 'invalid bars.first: must be a non-negative integer less than the period'],
            [() => estimateRhythmVol(MODEL, bad(s, { low: [] })), 'invalid bars.low: must be an array with the same length as close'],
            [() => estimateRhythmVol(MODEL, bad(s, { high: s.low.map((v) => v / 2) })), 'invalid bars.high[0]: must be greater than or equal to bars.low[0]'],
            [() => estimateRhythmVol(MODEL, Object.defineProperty({ ...s }, 'high', { get: thrower })), 'invalid bars: must be a readable object'],
        ]
        for (let [f, msg] of cases) {
            throwsMsg(assert, f, msg, SECRET)
        }
        //數字字串可; 凍結之輸入不被改動
        let frozen = Object.freeze({ ...d, close: Object.freeze([...d.close]), high: Object.freeze(d.high.map(String)), first: '0' })
        assert.ok(sameDeep(fitRhythm([frozen], '6', '12'), fitRhythm([d], 6, 12)))
        //空序列: 代入回空陣列
        assert.deepStrictEqual(estimateRhythmVol(MODEL, { high: [], low: [], close: [], first: 0 }), { vol: [], depth: [], pace: [] })
    })

})
