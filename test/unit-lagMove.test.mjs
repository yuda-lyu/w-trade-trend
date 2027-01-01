import assert from 'assert/strict'
import fitLagMove from '../src/fitLagMove.mjs'
import estimateLagMove from '../src/estimateLagMove.mjs'
import { lcg, randomBars, sameArr, sameDeep, throwsMsg } from './tools/synth.mjs'
import { moves, refFitLag, refEstimateLag } from './tools/refLag.mjs'


//規格出處: 規則帳本 E12(fitLagMove)、E13(estimateLagMove)、C1(輸入之檢測)、C2(因果)、C3(數值計算)與二函數之 JSDoc


let SECRET = 'S3CRET-lag'
let FEW = 'invalid data: must be data with at least 1 usable pair of changes lag bars apart whose earlier one is not 0'
let CAP = 'must be a positive number or null'

//gauss, 常態亂數(Box–Muller)
let gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())

//make, 合成收盤: 波動會聚集, 偶有大跳(使截尾有作用); 逐根相異
let make = (n, seed) => {
    let rnd = lcg(seed)
    let level = 0
    let y = Math.log(100)
    let close = []
    for (let i = 0; i < n; i++) {
        level = 0.97 * level + 0.2 * gauss(rnd)
        y += 0.01 * Math.exp(level) * gauss(rnd) * (rnd() < 0.02 ? 8 : 1)
        close.push(Math.exp(y))
    }
    return close
}

let whole = (close) => ({ close, lo: 0, hi: close.length })

//near, 逐元素: 缺值位置相同, 其餘絕對差不大於 tol
let near = (got, want, tol, msg) => {
    assert.strictEqual(got.length, want.length, msg)
    for (let i = 0; i < got.length; i++) {
        assert.strictEqual(Number.isNaN(got[i]), Number.isNaN(want[i]), `${msg}[${i}] ${got[i]} ${want[i]}`)
        if (!Number.isNaN(want[i])) {
            assert.ok(Math.abs(got[i] - want[i]) <= tol, `${msg}[${i}] ${got[i]} ${want[i]}`)
        }
    }
}
let close1e = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} ${b}`)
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
//scene, 隨機情境: lag、尺度窗、cap 與一至三條收盤序列(randomBars 之收盤)與起訖點
let scene = (seed) => {
    let rnd = lcg(seed)
    let int = (a, b) => a + Math.floor(rnd() * (b - a + 1))
    let pick = (a) => a[int(0, a.length - 1)]
    let lag = int(1, 9)
    let W = int(1, 12)
    let cap = pick([3, 3, null, 1.5, 0.2, 1e-9])
    let closes = (n) => randomBars(rnd, n, int(2, 6)).close
    let data = Array.from({ length: int(1, 3) }, () => {
        let n = int(5, 90)
        let lo = rnd() < 0.5 ? 0 : int(0, Math.floor(n / 2))
        let hi = rnd() < 0.5 ? n : int(lo + 1, n)
        return { close: closes(n), lo, hi: Math.max(hi, lo + 1) }
    })
    return { int, pick, closes, lag, W, cap, data }
}

//HAND, 手算用: 相鄰之比為 2 之冪, 各根漲跌 ÷ ln 2 = [_, 1, −1, 2, −1, 2, −3]
let HAND = [8, 16, 8, 32, 16, 64, 8]
let L2 = Math.LN2

//常用之資料與模型
let DATA = [{ close: make(400, 1), lo: 0, hi: 400 }, { close: make(300, 2), lo: 50, hi: 280 }]
let MODEL = fitLagMove(DATA, 5, 30)


describe('unit-lagMove', function() {

    it('E12a 定式之手算例(W = 1: z = 漲跌 ÷ 前一根漲跌之大小): 計入 4 根; slope = Σxy ÷ Σx², t = Σxy ÷ √Σ(xy)²; 回傳之欄', function() {
        //規格: E12(z = r ÷ sd(i − 1), sd = 近 W 根(含當根)之均方根; x = z(i − lag)、y = z(i); 不含截距)
        let r = fitLagMove([whole(HAND)], 1, 1)
        //z(2..6) = [−1, 2, −0.5, 2, −1.5]; 對 = (−1,2)、(2,−0.5)、(−0.5,2)、(2,−1.5): Σxy = −7, Σx² = 9.25, Σ(xy)² = 15
        close1e(r.slope, -7 / 9.25, 1e-12)
        close1e(r.t, -7 / Math.sqrt(15), 1e-12)
        assert.strictEqual(r.count, 4)
        assert.deepStrictEqual(Object.keys(r), ['lag', 'scaleWindow', 'cap', 'slope', 't', 'count'])
        assert.deepStrictEqual([r.lag, r.scaleWindow, r.cap], [1, 1, 3])
        //cap = 1: z = [−1, 1, −0.5, 1, −1] ⇒ Σxy = −3, Σx² = 3.25, Σ(xy)² = 2.5
        let c = fitLagMove([whole(HAND)], 1, 1, { cap: 1 })
        close1e(c.slope, -3 / 3.25, 1e-12)
        close1e(c.t, -3 / Math.sqrt(2.5), 1e-12)
        assert.strictEqual(c.cap, 1)
        //W = 2: sd(2) = 1、sd(3) = sd(4) = sd(5) = √2.5 (×ln 2) ⇒ z(3..6) = [2, −1 ÷ √2.5, 2 ÷ √2.5, −3 ÷ √2.5]
        let w = fitLagMove([whole(HAND)], 1, 2)
        let [a, b, c5, d] = [2, -1 / Math.sqrt(2.5), 2 / Math.sqrt(2.5), -3 / Math.sqrt(2.5)]
        let xy = [a * b, b * c5, c5 * d]
        let sxy = xy[0] + xy[1] + xy[2]
        close1e(w.slope, sxy / (a * a + b * b + c5 * c5), 1e-12)
        close1e(w.t, sxy / Math.hypot(...xy), 1e-12)
        assert.strictEqual(w.count, 3)
    })

    it('E12b 與獨立參考解相符(多條序列合併每根權重相同、起訖點、缺值、各 lag、尺度窗、cap)', function() {
        //規格: E12(lo <= i < hi; i − lag 可早於 lo; 缺值無值; 全部序列合併)
        let holed = make(300, 3).map((v, i) => (i === 120 || i === 121 || i === 200 ? null : v))
        let data = [{ close: make(400, 4), lo: 100, hi: 350 }, { close: holed, lo: 0, hi: 300 }, { close: make(60, 5), lo: 59, hi: 60 }]
        for (let [lag, W] of [[1, 20], [2, 5], [24, 12], [101, 7]]) {
            for (let cap of [3, null, 0.5]) {
                let got = fitLagMove(data, lag, W, { cap })
                let want = refFitLag(data, lag, W, cap)
                assert.strictEqual(got.count, want.count, `${lag} ${W} ${cap}`)
                close1e(got.slope, want.slope, 1e-12, 'slope')
                close1e(got.t, want.t, 1e-10, 't')
                assert.deepStrictEqual([got.lag, got.scaleWindow, got.cap], [lag, W, cap])
            }
        }
    })

    it('E12c 起訖點: hi 及其以後不影響; i − lag 與尺度可早於 lo; 恰一根可計與一根也沒有', function() {
        //規格: E12(lo <= i < hi; i − lag 可早於 lo)
        let close = make(80, 6)
        let base = fitLagMove([{ close, lo: 0, hi: 60 }], 3, 5)
        //首個可計之根 = W + lag + 1 = 9: 其前之根本就無值, lo 移至 9 不變; 移至 10 少一根
        assert.ok(sameDeep(fitLagMove([{ close, lo: 9, hi: 60 }], 3, 5), base))
        assert.strictEqual(fitLagMove([{ close, lo: 10, hi: 60 }], 3, 5).count, base.count - 1)
        assert.strictEqual(base.count, 60 - 9)
        //hi 不含: hi 加 1 多一根; hi 及其以後之收盤改掉不影響
        assert.strictEqual(fitLagMove([{ close, lo: 0, hi: 61 }], 3, 5).count, base.count + 1)
        let broken = close.map((v, i) => (i >= 60 ? v * 7 : v))
        assert.ok(sameDeep(fitLagMove([{ close: broken, lo: 0, hi: 60 }], 3, 5), base))
        //恰一根: hi = 10 只有第 9 根
        assert.strictEqual(fitLagMove([{ close, lo: 0, hi: 10 }], 3, 5).count, 1)
        throwsMsg(assert, () => fitLagMove([{ close, lo: 0, hi: 9 }], 3, 5), FEW)
        //序列長度之差一: W + lag + 2 根可定 1 根, 少一根即拋
        assert.strictEqual(fitLagMove([whole(close.slice(0, 10))], 3, 5).count, 1)
        throwsMsg(assert, () => fitLagMove([whole(close.slice(0, 9))], 3, 5), FEW)
        //尺度窗或 lag 極大: 無可計之根, 同一訊息
        throwsMsg(assert, () => fitLagMove([whole(close)], Number.MAX_SAFE_INTEGER, 5), FEW)
        throwsMsg(assert, () => fitLagMove([whole(close)], 1, Number.MAX_SAFE_INTEGER), FEW)
    })

    it('E12d 可計之 x 皆為 0(Σx² = 0)即拋; y 皆 0 者 slope、t 為 +0; 全平之序列拋', function() {
        //規格: E12(Σx² = 0 拋錯; 模型只含有限數、不含 −0)
        //漲跌只在偶數根: lag 1 之 x 與 y 恰有一者為 0
        let y = [100]
        for (let i = 1; i < 40; i++) {
            y.push(i % 2 === 0 ? y[i - 1] * (i % 4 === 0 ? 1.02 : 0.97) : y[i - 1])
        }
        //x = z(i − 1): i 為奇數者 x ≠ 0 而 y = 0, i 為偶數者 x = 0
        let r = fitLagMove([whole(y)], 1, 6)
        assert.ok(r.count > 10)
        assert.ok(Object.is(r.slope, 0) && Object.is(r.t, 0), `${r.slope} ${r.t}`)
        //只取 x 皆為 0 之根(單一偶數根)
        throwsMsg(assert, () => fitLagMove([{ close: y, lo: 20, hi: 21 }], 1, 6), FEW)
        throwsMsg(assert, () => fitLagMove([whole(new Array(30).fill(100))], 1, 3), FEW)
        //z 皆全同或全反者斜率恰為 1、−1(尺度 1 根; 收盤逐根 ×1.5 者各根之漲跌為同一值, 1、2、4、2 者末兩根恰相反)
        let up = fitLagMove([whole([2, 3, 4.5, 6.75])], 1, 1)
        assert.deepStrictEqual([up.slope, up.t, up.count], [1, 1, 1])
        let down = fitLagMove([whole([1, 2, 4, 2])], 1, 1)
        assert.deepStrictEqual([down.slope, down.t, down.count], [-1, -1, 1])
        //Σxy 恰為 0(三正三反)者 slope、t 為 +0, 不受逐項相加之捨入影響
        let mix = fitLagMove([whole([1, 2, 4, 8, 16, 32, 16, 32, 16])], 1, 1, { cap: 0.3 })
        assert.strictEqual(mix.count, 6)
        assert.ok(Object.is(mix.slope, 0) && Object.is(mix.t, 0), `${mix.slope} ${mix.t}`)
    })

    it('E12e(C3) cap: 預設 3、數字字串可; null 為不截且等同極大之上限; 極小之上限下平方不下溢(slope = 正負號乘積之平均, t = 其和 ÷ √根數)', function() {
        //規格: E12(z 截於 ±cap; cap 預設 3、null 不截)、C3(2 之冪縮放)
        let data = [whole(make(500, 7))]
        let def = fitLagMove(data, 1, 20)
        assert.ok(sameDeep(fitLagMove(data, 1, 20, { cap: 3 }), def))
        assert.ok(sameDeep(fitLagMove(data, 1, 20, { cap: '3' }), def))
        for (let o of [undefined, null, {}, { cap: undefined }]) {
            assert.ok(sameDeep(fitLagMove(data, 1, 20, o), def))
        }
        let none = fitLagMove(data, 1, 20, { cap: null })
        assert.strictEqual(none.cap, null)
        //資料確有超過 3 者: 截與不截之結果不同
        assert.ok(none.slope !== def.slope && none.t !== def.t)
        assert.ok(sameDeep({ ...fitLagMove(data, 1, 20, { cap: 1e300 }), cap: null }, none))
        //極小之上限: 各 z 皆為 ±cap
        let signs = []
        let c = data[0].close
        let m = moves(c)
        for (let i = 22; i < c.length; i++) {
            signs.push(Math.sign(m[i - 1]) * Math.sign(m[i]))
        }
        let sum = signs.reduce((a, b) => a + b, 0)
        assert.ok(sum !== 0)
        for (let cap of [1e-100, 1e-200, 5e-324]) {
            let r = fitLagMove(data, 1, 20, { cap })
            close1e(r.slope, sum / signs.length, 1e-12, `slope ${cap}`)
            close1e(r.t, sum / Math.sqrt(signs.length), 1e-10, `t ${cap}`)
            assert.strictEqual(r.count, signs.length)
        }
    })

    it('E12f 合成之已知關係取回斜率(z(i) ≈ φ z(i − 7)), 其他 lag 近 0', function() {
        //規格: E12(slope 為下一根之標準化漲跌對 lag 根以前者之斜率)
        let rnd = lcg(11)
        let r = []
        let close = [100]
        for (let i = 0; i < 20000; i++) {
            r.push(0.01 * gauss(rnd) - (i >= 7 ? 0.2 * r[i - 7] : 0))
            close.push(close[i] * Math.exp(r[i]))
        }
        let at = (lag) => fitLagMove([whole(close)], lag, 500, { cap: null })
        assert.ok(Math.abs(at(7).slope + 0.2) < 0.03, `${at(7).slope}`)
        assert.ok(at(7).t < -20)
        for (let lag of [1, 2, 6, 8, 13]) {
            assert.ok(Math.abs(at(lag).slope) < 0.03 && Math.abs(at(lag).t) < 4, `${lag} ${at(lag).slope}`)
        }
    })

    it('E12g 價格乘正數不變; 全部漲跌變號(價格取倒數)slope、t 不變而代入值變號', function() {
        //規格: E12、E13(只用對數漲跌之比)
        let scaled = DATA.map((s) => ({ ...s, close: s.close.map((v) => v * 4096) }))
        let inv = DATA.map((s) => ({ ...s, close: s.close.map((v) => 1000 / v) }))
        for (let data of [scaled, inv]) {
            let m = fitLagMove(data, 5, 30)
            close1e(m.slope, MODEL.slope, 1e-10, 'slope')
            close1e(m.t, MODEL.t, 1e-9, 't')
            assert.strictEqual(m.count, MODEL.count)
        }
        let e = estimateLagMove(MODEL, DATA[0].close)
        near(estimateLagMove(MODEL, scaled[0].close), e, 1e-12, 'scaled')
        near(estimateLagMove(MODEL, inv[0].close), e.map((v) => -v), 1e-12, 'inverse')
    })

    it('E12h 只差捨入之收盤視為無漲跌: 全為捨入者無可計之根; 捨入之平盤段與完全相同之平盤段結果相同; 門檻之上之極小漲跌照算', function() {
        //規格: E12(對數漲跌之絕對值不大於 2^-46 者為 0)
        //jit, 奇數根之價格較偶數根者高 1 個末位: 每根皆有非 0 而只差捨入之漲跌
        let jit = (p, i) => (i % 2 === 1 ? p * (1 + Number.EPSILON) : p)
        let noise = Array.from({ length: 600 }, (_, i) => jit(123.45, i))
        assert.ok(noise.every((v, i) => i === 0 || v !== noise[i - 1]))
        for (let cap of [3, null]) {
            throwsMsg(assert, () => fitLagMove([whole(noise)], 1, 20, { cap }), FEW)
        }
        assert.ok(estimateLagMove(MODEL, noise).every(Number.isNaN))
        let base = make(400, 16)
        let exact = base.map((v, i) => (i >= 150 && i < 200 ? base[149] : v))
        let near0 = base.map((v, i) => (i >= 150 && i < 200 ? jit(base[149], i) : v))
        assert.ok(!sameArr(exact, near0))
        for (let cap of [3, null]) {
            let a = fitLagMove([whole(exact)], 1, 20, { cap })
            let b = fitLagMove([whole(near0)], 1, 20, { cap })
            assert.strictEqual(b.count, a.count)
            close1e(b.slope, a.slope, 1e-10, 'slope')
            close1e(b.t, a.t, 1e-10, 't')
            near(estimateLagMove(b, near0), estimateLagMove(a, exact), 1e-12, `cap ${cap}`)
        }
        //尺度大於 0 之視窗內, 只差捨入之漲跌之 z 恰為 0(代入值為 +0, 不是 1e-14 級之值)
        let mixed = [100, 101, 100, 101, 101 * (1 + Number.EPSILON), 101]
        let z0 = estimateLagMove({ lag: 1, scaleWindow: 3, cap: null, slope: 1 }, mixed)
        assert.strictEqual(z0[4], 0)
        assert.strictEqual(z0[5], 0)
        //漲跌縮小為 1e-9 倍(每根約 1e-11, 仍遠大於捨入): 根數相同, 標準化漲跌與斜率近乎不變
        let small = base.map((v) => Math.exp((Math.log(v) - Math.log(base[0])) * 1e-9))
        let m = fitLagMove([whole(base)], 1, 20)
        let s = fitLagMove([whole(small)], 1, 20)
        assert.strictEqual(s.count, m.count)
        close1e(s.slope, m.slope, 1e-3, 'small slope')
        //門檻: 2^-45 之漲跌為漲跌, 2^-47 者為 0
        let at = (e) => estimateLagMove({ lag: 1, scaleWindow: 1, cap: null, slope: 1 }, [4, 2, 2 * (1 + e)])[2]
        assert.ok(Number.isFinite(at(2 ** -45)) && at(2 ** -45) !== 0)
        assert.ok(Number.isNaN(at(2 ** -47)))
        //恰為 2^-46 者亦為 0: 尺度只含它者無尺度(NaN); 尺度另含他根者其 z 為 0(代入值為 +0)
        let b = 65 / 64 - 33 * 2 ** -52
        let a = b + 65 * 2 ** -52
        assert.strictEqual(Math.log1p((a - b) / b), 2 ** -46)
        assert.ok(Number.isNaN(estimateLagMove({ lag: 1, scaleWindow: 1, cap: null, slope: 1 }, [1, b, a])[2]))
        assert.strictEqual(estimateLagMove({ lag: 1, scaleWindow: 2, cap: null, slope: 1 }, [1.5, 1, b, a])[3], 0)
    })

    it('E12i 隨機序列(缺值、常數段、只差捨入之段、極端值)與獨立參考解相符; 無可計之根即拋', function() {
        //規格: E12
        let seen = { fit: 0, few: 0 }
        for (let t = 0; t < 400; t++) {
            let { lag, W, cap, data } = scene(50000 + t)
            let want = refFitLag(data, lag, W, cap)
            if (want === null) {
                throwsMsg(assert, () => fitLagMove(data, lag, W, { cap }), FEW)
                seen.few++
                continue
            }
            let got = fitLagMove(data, lag, W, { cap })
            assert.strictEqual(got.count, want.count, `case ${t}`)
            close1e(got.slope, want.slope, 1e-9, `case ${t} slope`)
            close1e(got.t, want.t, 1e-9, `case ${t} t`)
            seen.fit++
        }
        assert.ok(seen.fit > 300 && seen.few > 0, JSON.stringify(seen))
    })

    it('E12j 缺列以缺值佔位: 相隔 lag 根以陣列之位置計, 缺值之後之對位不因缺值而前移', function() {
        //規格: E12(i − lag 為位置; 缺值無值且保留位置)
        //各根漲跌 ÷ ln 2 = [_, 1, −1, 2, −1, 2, −3, 2, −1, 3, −2]; W = 1 ⇒ z(2..10) = [−1, 2, −0.5, 2, −1.5, 2/3, −0.5, 3, −2/3]
        let full = [8, 16, 8, 32, 16, 64, 8, 32, 16, 128, 32]
        //lag 5 之對為 (z2, z7)、(z3, z8)、(z4, z9)、(z5, z10)
        assert.strictEqual(fitLagMove([whole(full)], 5, 1).count, 4)
        //第 6 根缺值: z6、z7、z8 無值, 餘 (z4, z9) = (−0.5, 3)、(z5, z10) = (2, −2/3) ⇒ Σxy = −17/6, Σx² = 17/4, Σ(xy)² = 145/36
        let holed = full.map((v, i) => (i === 6 ? null : v))
        let r = fitLagMove([whole(holed)], 5, 1)
        assert.strictEqual(r.count, 2)
        close1e(r.slope, -2 / 3, 1e-12)
        close1e(r.t, -17 / Math.sqrt(145), 1e-12)
    })

    it('E13a 代入之手算例: 第 i 個 = slope × z(i + 1 − lag) × sd(i); lag 1 用到當根', function() {
        //規格: E13(value = slope × z(i + 1 − lag) × sd(i))
        //W = 1: sd(i) = |r(i)|; z(2..6) = [−1, 2, −0.5, 2, −1.5]
        let one = estimateLagMove({ lag: 1, scaleWindow: 1, cap: null, slope: 0.5 }, HAND)
        near(one, [NaN, NaN, 0.5 * -1 * L2, 0.5 * 2 * 2 * L2, 0.5 * -0.5 * L2, 0.5 * 2 * 2 * L2, 0.5 * -1.5 * 3 * L2], 1e-12, 'lag1')
        let two = estimateLagMove({ lag: 2, scaleWindow: 1, cap: null, slope: 0.5 }, HAND)
        near(two, [NaN, NaN, NaN, 0.5 * -1 * 2 * L2, 0.5 * 2 * L2, 0.5 * -0.5 * 2 * L2, 0.5 * 2 * 3 * L2], 1e-12, 'lag2')
        //截尾用於 z, 不用於 sd
        let cut = estimateLagMove({ lag: 1, scaleWindow: 1, cap: 1, slope: 0.5 }, HAND)
        near(cut, [NaN, NaN, 0.5 * -1 * L2, 0.5 * 1 * 2 * L2, 0.5 * -0.5 * L2, 0.5 * 1 * 2 * L2, 0.5 * -1 * 3 * L2], 1e-12, 'cap')
        //W = 2: sd(2..6) = [1, √2.5, √2.5, √2.5, √6.5]; z(3..6) = [2, −1 ÷ √2.5, 2 ÷ √2.5, −3 ÷ √2.5]
        let q = Math.sqrt(2.5)
        let w = estimateLagMove({ lag: 1, scaleWindow: 2, cap: null, slope: 1 }, HAND)
        near(w, [NaN, NaN, NaN, 2 * q * L2, (-1 / q) * q * L2, (2 / q) * q * L2, (-3 / q) * Math.sqrt(6.5) * L2], 1e-12, 'w2')
    })

    it('E13b 代入與獨立參考解相符(含缺值、平盤段、各 lag 與 cap); 長度同輸入', function() {
        //規格: E13(不可算者 NaN)
        let c = make(300, 8).map((v, i) => (i === 90 || i === 91 ? NaN : v))
        for (let i = 200; i < 215; i++) {
            c[i] = c[199]
        }
        for (let [lag, W] of [[1, 10], [3, 4], [24, 30]]) {
            for (let cap of [3, null]) {
                let model = { lag, scaleWindow: W, cap, slope: -0.3 }
                let got = estimateLagMove(model, c)
                assert.strictEqual(got.length, 300)
                near(got, refEstimateLag(model, c), 1e-12, `${lag} ${W} ${cap}`)
            }
        }
    })

    it('E13h 隨機序列與隨機模型: 代入與獨立參考解相符; 不含 −0', function() {
        //規格: E13
        let values = 0
        for (let t = 0; t < 400; t++) {
            let { int, pick, closes, lag, W, cap } = scene(60000 + t)
            let model = { lag, scaleWindow: W, cap, slope: pick([0, -0.5, 0.3, 2]) }
            let close = closes(int(0, 120))
            let got = estimateLagMove(model, close)
            let want = refEstimateLag(model, close)
            nearRel(got, want, 1e-9, `case ${t}`)
            assert.ok(!got.some((v) => Object.is(v, -0)), `case ${t}`)
            values += want.filter((v) => !Number.isNaN(v)).length
        }
        assert.ok(values > 5000, `${values}`)
    })

    it('E13c(C2) 改動第 K 根以後之價格(含改為缺值), 第 K 根以前逐位相同; 其後有變; 截短亦同', function() {
        //規格: C2(第 i 個只用第 i 根及其以前)
        let c = make(260, 9)
        let e = estimateLagMove(MODEL, c)
        for (let K of [40, 137]) {
            for (let change of [(v) => v * 1.3, () => NaN, () => 1e300]) {
                let t = c.map((v, i) => (i >= K ? change(v) : v))
                let u = estimateLagMove(MODEL, t)
                assert.ok(sameArr(u.slice(0, K), e.slice(0, K)), `${K}`)
                assert.ok(!sameArr(u.slice(K), e.slice(K)))
            }
            assert.ok(sameArr(estimateLagMove(MODEL, c.slice(0, K)), e.slice(0, K)), `cut ${K}`)
        }
    })

    it('E13d 視窗與 lag 之界線: 第一個有值者為第 scaleWindow + lag 根; 缺值自其後重新累計', function() {
        //規格: E13(尺度須 scaleWindow 根; 所用之 z 須前一根之尺度)
        let c = make(100, 10)
        for (let [lag, W] of [[1, 1], [1, 7], [2, 7], [9, 4]]) {
            let e = estimateLagMove({ lag, scaleWindow: W, cap: 3, slope: 1 }, c)
            assert.strictEqual(firstNum(e), W + lag, `${lag} ${W}`)
            assert.ok(e.slice(W + lag).every(Number.isFinite))
        }
        assert.ok(estimateLagMove({ lag: 1, scaleWindow: 100, cap: 3, slope: 1 }, c).every(Number.isNaN))
        assert.ok(estimateLagMove({ lag: Number.MAX_SAFE_INTEGER, scaleWindow: 5, cap: 3, slope: 1 }, c).every(Number.isNaN))
        //第 50 根缺收: 第 50、51 根無漲跌; W = 5 ⇒ lag 1 者第 50 ~ 56 根無值, lag 3 者第 50 ~ 58 根無值
        let holed = c.map((v, i) => (i === 50 ? null : v))
        for (let [lag, end] of [[1, 56], [3, 58]]) {
            let e = estimateLagMove({ lag, scaleWindow: 5, cap: 3, slope: 1 }, holed)
            let bad = e.map((v, i) => i).filter((i) => i >= 20 && Number.isNaN(e[i]))
            assert.deepStrictEqual(bad, Array.from({ length: end - 49 }, (_, k) => 50 + k), `${lag}`)
        }
    })

    it('E13e 平盤: 全無漲跌之視窗無尺度 ⇒ 當根 NaN、其後一根之 z 無值; 尺度大於 0 而所用之 z 為 0 者為 +0; 全平皆 NaN', function() {
        //規格: E12(全無漲跌之視窗無尺度)、E13(值 = slope × z × sd; 尺度不可算者 NaN)
        let c = make(40, 12)
        for (let i = 20; i < 30; i++) {
            c[i] = c[19]
        }
        //W = 3: 第 22 ~ 29 根之尺度視窗全平; lag = 8 時所用之 z 為第 15 ~ 22 根者
        let e = estimateLagMove({ lag: 8, scaleWindow: 3, cap: 3, slope: -1 }, c)
        assert.ok(Number.isFinite(e[20]) && Number.isFinite(e[21]))
        for (let i = 22; i <= 29; i++) {
            assert.ok(Number.isNaN(e[i]), `${i} ${e[i]}`)
        }
        //lag = 13: 第 32 ~ 34 根所用之 z 為第 20 ~ 22 根者(漲跌為 0、其前之尺度大於 0 ⇒ z = 0), 當根之尺度大於 0
        let far = estimateLagMove({ lag: 13, scaleWindow: 3, cap: 3, slope: -1 }, c)
        for (let i = 32; i <= 34; i++) {
            assert.ok(Object.is(far[i], 0), `${i} ${far[i]}`)
        }
        //第 30 根(平盤後第一次變動): 其 z 須第 29 根之尺度(全平, 無值) ⇒ lag 1 者無值
        let one = estimateLagMove({ lag: 1, scaleWindow: 3, cap: 3, slope: 1 }, c)
        assert.ok(Number.isNaN(one[30]) && Number.isFinite(one[31]))
        assert.ok(estimateLagMove(MODEL, new Array(100).fill(5)).every(Number.isNaN))
    })

    it('E13f 輸出超出浮點範圍者 NaN; slope 為 0 者各值為 +0; 不含 −0', function() {
        //規格: E13(超出浮點範圍者不可算; 輸出不含 −0)
        let big = estimateLagMove({ lag: 1, scaleWindow: 1, cap: null, slope: 1e308 }, HAND)
        assert.ok(Number.isFinite(big[2]) && Number.isNaN(big[3]) && Number.isNaN(big[6]))
        let zero = estimateLagMove({ lag: 1, scaleWindow: 1, cap: null, slope: 0 }, HAND)
        assert.ok(zero.slice(2).every((v) => Object.is(v, 0)), `${zero}`)
        assert.deepStrictEqual(estimateLagMove(MODEL, []), [])
        //極大之 slope 而尺度甚小: 先乘 z 與尺度再乘斜率, 中間量不溢位, 結果在浮點範圍內者照給
        let tiny = [1, -1, 2, -1, 2].reduce((c, v) => [...c, c[c.length - 1] * Math.exp(v * 1e-3)], [1])
        let huge = estimateLagMove({ lag: 1, scaleWindow: 1, cap: null, slope: 1e308 }, tiny)
        assert.ok(huge.slice(2).every(Number.isFinite), `${huge}`)
        close1e(huge[3] / 1e308, 2 * 2e-3, 1e-12)
    })

    it('E13g 模型經 JSON 往返(含 cap 為 null)結果逐位相同; t、count 與多餘之欄不讀; 數字字串可', function() {
        //規格: E13(模型可存 JSON; 只讀 lag、scaleWindow、cap、slope)
        let c = make(200, 13)
        for (let cap of [3, null]) {
            let m = fitLagMove(DATA, 2, 15, { cap })
            let r = estimateLagMove(m, c)
            let back = JSON.parse(JSON.stringify(m))
            assert.strictEqual(back.cap, cap)
            delete back.t
            back.count = SECRET
            back.extra = SECRET
            assert.ok(sameArr(estimateLagMove(back, c), r))
            assert.ok(sameArr(estimateLagMove({ lag: '2', scaleWindow: '15', cap: cap === null ? null : '3', slope: String(m.slope) }, c.map(String)), r))
        }
    })

    it('C1 無效輸入以固定訊息拒絕(帶索引; 不含傳入之值); 輸入不被改動', function() {
        //規格: C1(dspec〈輸入參數之檢測機制〉)
        let c = make(60, 14)
        let d = whole(c)
        let m = fitLagMove([d], 1, 5)
        let bad = (o, patch) => ({ ...o, ...patch })
        let thrower = () => {
            throw new Error(SECRET)
        }
        let dead = Proxy.revocable([1, 2], {})
        dead.revoke()
        let cases = [
            [() => fitLagMove(SECRET, 1, 5), 'invalid data: must be an array'],
            [() => fitLagMove([], 1, 5), 'invalid data: must be a non-empty array of { close, lo, hi }'],
            [() => fitLagMove([d, SECRET], 1, 5), 'invalid data[1]: must be an object { close, lo, hi }'],
            [() => fitLagMove([bad(d, { close: SECRET })], 1, 5), 'invalid data[0].close: must be an array'],
            [() => fitLagMove([bad(d, { close: c.map((v, i) => (i === 3 ? 0 : v)) })], 1, 5), 'invalid data[0].close[3]: must be a positive number or a missing value'],
            [() => fitLagMove([bad(d, { lo: -1 })], 1, 5), 'invalid data[0].lo: must be a non-negative integer'],
            [() => fitLagMove([bad(d, { lo: undefined })], 1, 5), 'invalid data[0].lo: must be a non-negative integer'],
            [() => fitLagMove([bad(d, { hi: 1.5 })], 1, 5), 'invalid data[0].hi: must be a non-negative integer'],
            [() => fitLagMove([bad(d, { hi: 61 })], 1, 5), 'invalid data[0].hi: must be an integer with lo < hi <= the length of close'],
            [() => fitLagMove([bad(d, { lo: 60 })], 1, 5), 'invalid data[0].hi: must be an integer with lo < hi <= the length of close'],
            [() => fitLagMove([d], 0, 5), 'invalid lag: must be a positive integer'],
            [() => fitLagMove([d], 1.5, 5), 'invalid lag: must be a positive integer'],
            [() => fitLagMove([d], SECRET, 5), 'invalid lag: must be a positive integer'],
            [() => fitLagMove([d], 1, 0), 'invalid scaleWindow: must be a positive integer'],
            [() => fitLagMove([d], 1, undefined), 'invalid scaleWindow: must be a positive integer'],
            [() => fitLagMove([d], 1, 5, SECRET), 'invalid opt: must be a readable object'],
            [() => fitLagMove([d], 1, 5, []), 'invalid opt: must be a readable object'],
            [() => fitLagMove([d], 1, 5, { cap: 0 }), `invalid opt.cap: ${CAP}`],
            [() => fitLagMove([d], 1, 5, { cap: -3 }), `invalid opt.cap: ${CAP}`],
            [() => fitLagMove([d], 1, 5, { cap: Infinity }), `invalid opt.cap: ${CAP}`],
            [() => fitLagMove([d], 1, 5, { cap: NaN }), `invalid opt.cap: ${CAP}`],
            [() => fitLagMove([d], 1, 5, { cap: false }), `invalid opt.cap: ${CAP}`],
            [() => fitLagMove([d], 1, 5, { cap: SECRET }), `invalid opt.cap: ${CAP}`],
            [() => fitLagMove([d], 1, 5, Object.defineProperty({}, 'cap', { get: thrower, enumerable: true })), `invalid opt.cap: ${CAP}`],
            [() => estimateLagMove(SECRET, c), 'invalid model: must be an object { lag, scaleWindow, cap, slope } (the result of fitLagMove)'],
            [() => estimateLagMove(undefined, c), 'invalid model: must be an object { lag, scaleWindow, cap, slope } (the result of fitLagMove)'],
            [() => estimateLagMove(bad(m, { lag: 0 }), c), 'invalid model.lag: must be a positive integer'],
            [() => estimateLagMove(bad(m, { scaleWindow: 1.5 }), c), 'invalid model.scaleWindow: must be a positive integer'],
            [() => estimateLagMove(bad(m, { cap: undefined }), c), `invalid model.cap: ${CAP}`],
            [() => estimateLagMove(bad(m, { cap: 0 }), c), `invalid model.cap: ${CAP}`],
            [() => estimateLagMove(bad(m, { slope: null }), c), 'invalid model.slope: must be a valid number'],
            [() => estimateLagMove(bad(m, { slope: NaN }), c), 'invalid model.slope: must be a valid number'],
            [() => estimateLagMove(Object.defineProperty({ ...m }, 'cap', { get: thrower }), c), 'invalid model: must be a readable object'],
            [() => estimateLagMove(m, SECRET), 'invalid close: must be an array'],
            [() => estimateLagMove(m, dead.proxy), 'invalid close: must be a readable array'],
            [() => estimateLagMove(m, [1, -1]), 'invalid close[1]: must be a positive number or a missing value'],
        ]
        for (let [f, msg] of cases) {
            throwsMsg(assert, f, msg, SECRET)
        }
        //凍結之輸入不被改動; 數字字串可
        let frozen = Object.freeze({ close: Object.freeze(c.map(String)), lo: '0', hi: '60' })
        assert.ok(sameDeep(fitLagMove([frozen], '1', '5'), m))
        assert.ok(sameArr(estimateLagMove(Object.freeze({ ...m }), frozen.close), estimateLagMove(m, c)))
    })

})
