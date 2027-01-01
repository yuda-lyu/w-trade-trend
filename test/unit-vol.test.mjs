import assert from 'assert/strict'
import fitVol from '../src/fitVol.mjs'
import estimateVol from '../src/estimateVol.mjs'
import driftMove from '../src/driftMove.mjs'
import { fitLnVars } from '../src/core/line.mjs'
import { lcg, sameArr, sameDeep, throwsMsg } from './tools/synth.mjs'
import { refMeanSq, refRow, refRows, refFit, solveQr, solveExact } from './tools/refVol.mjs'


//規格出處: 規則帳本 E4(fitVol)、E5(estimateVol)、C1(輸入之檢測)、C2(因果)、C3(數值計算)與 src/fitVol.mjs、src/estimateVol.mjs 之 JSDoc


let SECRET = 'S3CRET-vol'
let FEW = 'invalid data: must be data with more usable bars than the number of windows plus 1'
let TIED = 'invalid data: must be data whose volatilities over the windows vary and are not proportional to each other'
let LONGEST = 'must be an integer greater than the second longest window (if any) and not greater than the longest window'

//gauss, 常態亂數(Box–Muller)
let gauss = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())

//walk, 波動會聚集之收盤: ln 波動為回到平均之自我相關過程(keep、swing 皆為 0 者波動固定; zero 為漲跌為 0 之根之比例)
let walk = (n, seed, { keep = 0.97, swing = 0.25, vol = 0.01, zero = 0 } = {}) => {
    let rnd = lcg(seed)
    let h = 0
    let y = Math.log(100)
    return Array.from({ length: n }, () => {
        h = keep * h + swing * gauss(rnd)
        let u = vol * Math.exp(h) * gauss(rnd)
        y += rnd() < zero ? 0 : u
        return Math.exp(y)
    })
}

//fromMoves, 由各根之對數漲跌組成收盤(首根為 start)
let fromMoves = (moves, start = 100) => {
    let y = 0
    return [start, ...moves.map((u) => start * Math.exp(y += u))]
}

let whole = (close) => [{ close, lo: 0, hi: close.length }]
let mean = (a) => a.reduce((s, x) => s + x, 0) / a.length
let sum = (a) => a.reduce((s, x) => s + x, 0)

//gap, 兩模型之 base、smear、coefs 之最大差(絕對值大於 1 者取相對差)
let gap = (m, r) => Math.max(...[m.base, m.smear, ...m.coefs].map((v, k) => Math.abs(v - [r.base, r.smear, ...r.coefs][k]) / Math.max(1, Math.abs(v))))

//ratios, 各根之 其後 h 根之實際變異 ÷ 推估變異(不可算者略去)
let ratios = (close, v, h, lo, hi) => {
    let out = []
    for (let i = lo; i + h < hi; i++) {
        let q = refMeanSq(close, i + h, h) / v[i] ** 2
        if (q > 0) {
            out.push(q)
        }
    }
    return out
}


describe('unit-vol', function() {

    it('E4a 與獨立參考解(逐窗直算、Householder 分解)相符: 多條序列、含缺值與收盤不變之根、minLongest 小於最長之視窗、單一視窗; 參考解另與整數運算之精確解互證', function() {
        //規格: ln V = base + Σ coefs × ln v; 計入者為 lo <= i 且 i + horizon < hi、各視窗與其後 horizon 根皆可算之根; 多條合併為同一式
        //容差 1e-9: 收盤約 100、漲跌約 1% 時, 參考解以對數相減之捨入約 1e-13, 實測最大差 1e-13 級, 留 4 個數量級
        let data = [{ close: walk(700, 11), lo: 0, hi: 700 }, { close: walk(500, 12, { vol: 0.03 }), lo: 120, hi: 430 }, { close: walk(400, 13), lo: 5, hi: 400 }]
        data[2].close[150] = NaN
        data[2].close[260] = data[2].close[259]
        let cases = [
            [data, [1, 5, 30, 90], 6, 50],
            [data, [1, 5, 30, 90], 6, 90],
            [data.slice(2), [2, 10, 40], 3, 11],
            [data.slice(0, 1), [20], 3, 20],
            [data.slice(1, 2), [20], 3, 1],
        ]
        for (let [d, ws, h, least] of cases) {
            let m = fitVol(d, ws, h, { minLongest: least })
            let r = refFit(d, ws, h, least)
            assert.ok(m.count === r.count && gap(m, r) < 1e-9, `${ws} ${least} ${gap(m, r)}`)
            assert.ok(gap(r, refFit(d, ws, h, least, solveExact)) < 1e-9)
        }
        let m = fitVol(data, [1, 5, 30, 90], 6, { minLongest: 50 })
        assert.deepEqual([Object.keys(m), m.windows, m.horizon, m.minLongest], [['windows', 'horizon', 'minLongest', 'base', 'coefs', 'smear', 'count'], [1, 5, 30, 90], 6, 50])
        //未給 minLongest 者為最長之視窗
        assert.deepEqual(fitVol(data, [1, 5, 30, 90], 6), fitVol(data, [1, 5, 30, 90], 6, { minLongest: 90 }))
        //數字字串、缺值為 null(經 JSON 往返)者結果逐位相同; 不寫入傳入者
        let ws = [1, 5, 30, 90]
        let before = JSON.stringify([data, ws])
        assert.ok(sameDeep(fitVol(JSON.parse(before)[0].map((d) => ({ close: d.close.map((v) => (v === null ? null : String(v))), lo: String(d.lo), hi: String(d.hi) })), ['1', '5', '30', '90'], '6', { minLongest: '50' }), m))
        assert.ok(fitVol(data, ws, 6).windows !== ws)
        assert.equal(JSON.stringify([data, ws]), before)
    })

    it('E4b base 已校正: 定式之資料上 實際變異 ÷ 推估變異 之平均為 1; 推估除以 √smear 即回到未校正者(比之對數平均為 0)', function() {
        //規格: smear 為 實際變異 ÷ 未校正之推估變異 之平均, base 已加上 ln(smear)
        let close = walk(600, 21)
        let m = fitVol(whole(close), [2, 10, 40], 5)
        let q = ratios(close, estimateVol(m, close), 5, 40, 600)
        assert.equal(q.length, m.count)
        assert.ok(Math.abs(mean(q) - 1) < 1e-12, `${mean(q)}`)
        let raw = ratios(close, estimateVol(m, close).map((v) => v / Math.sqrt(m.smear)), 5, 40, 600)
        assert.ok(Math.abs(mean(raw.map((x) => Math.log(x)))) < 1e-12)
        assert.ok(Math.abs(mean(raw) - m.smear) < 1e-12 && m.smear > 1.05)
        //多條序列: 各根之權重相同, 合計之平均為 1 而各條自己者不為 1
        let two = [close, walk(200, 22, { vol: 0.05 })]
        let mm = fitVol(two.map((c) => ({ close: c, lo: 0, hi: c.length })), [2, 10, 40], 5)
        let each = two.map((c) => ratios(c, estimateVol(mm, c), 5, 40, c.length))
        assert.deepEqual(each.map((a) => a.length), [555, 155])
        assert.ok(Math.abs(mean(each.flat()) - 1) < 1e-12)
        assert.ok(each.every((a) => Math.abs(mean(a) - 1) > 0.001))
    })

    it('E4c 終點及其以後之收盤不影響結果(逐位相同), 終點前一根有影響; 起點以前之收盤供自變數使用, 再早者無影響', function() {
        //規格: i + horizon < hi
        let close = walk(400, 31)
        let run = (c) => fitVol([{ close: c, lo: 100, hi: 300 }], [5, 10, 30], 4)
        let m = run(close)
        assert.equal(m.count, 196)
        for (let f of [(v) => v * 3, () => NaN, () => 1e-9]) {
            assert.ok(sameDeep(run(close.map((v, k) => (k >= 300 ? f(v) : v))), m))
        }
        assert.ok(sameDeep(run(close.slice(0, 300)), m))
        let put = (i) => close.map((v, k) => (k === i ? v * 1.2 : v))
        assert.ok(!sameDeep(run(put(299)), m))
        //第 100 根之近 30 根漲跌用到第 70 根之收盤, 更早者不用
        assert.ok(!sameDeep(run(put(70)), m))
        assert.ok(sameDeep(run(put(69)), m))
    })

    it('E4d 不計之根: 歷史不足(恰達 minLongest 者計入; 遇缺值自其後重新累計)、視窗或其後含缺值、某視窗或其後之漲跌全為 0', function() {
        let close = walk(200, 41)
        let count = (c, w, h, opt) => fitVol(whole(c), w, h, opt).count
        //前 20 根無足夠歷史; 末 3 根無其後
        assert.equal(count(close, [2, 20], 3), 200 - 20 - 3)
        assert.equal(count(close, [2, 20], 3, { minLongest: 8 }), 200 - 8 - 3)
        //第 100 根缺值: 第 97 ~ 99 根之其後、第 100 ~ 120 根之視窗含之(minLongest 為 8 者至第 108 根)
        let hole = close.map((v, i) => (i === 100 ? NaN : v))
        assert.equal(count(hole, [2, 20], 3), 177 - (120 - 97 + 1))
        assert.equal(count(hole, [2, 20], 3, { minLongest: 8 }), 189 - (108 - 97 + 1))
        //第 100、101 根之漲跌為 0: 第 101 根之近 2 根全為 0; horizon 為 2 者另有第 99 根之其後全為 0
        let flat = close.map((v, i) => (i === 100 || i === 101 ? close[99] : v))
        assert.equal(count(flat, [2, 20], 3), 177 - 1)
        assert.equal(count(flat, [2, 20], 2), 178 - 2)
    })

    it('E4e 係數收斂至所給之值: 以已知係數逐根產生漲跌者, 根數每增為 4 倍誤差約減半; 校正之倍數收斂至 e^(σ² ÷ 2)', function() {
        //規格: 最小平方定 ln V = base + Σ coefs × ln v. 期數 1 時 V 即次根漲跌之平方, 故可直接依式產生: ln u² = b + Σ c × ln v + σ × 常態
        let ws = [1, 5, 20]
        let c = [0.1, 0.3, 0.4]
        let b = -2
        let sigma = 0.8
        let make = (n, seed) => {
            let rnd = lcg(seed)
            let u = Array.from({ length: 20 }, () => 0.001 * (1 + rnd()))
            while (u.length < n) {
                let ln = ws.map((w) => Math.log(mean(u.slice(-w).map((x) => x * x))))
                let s = rnd() < 0.5 ? -1 : 1
                u.push(s * Math.exp((b + sum(ln.map((x, k) => c[k] * x)) + sigma * gauss(rnd)) / 2))
            }
            return fromMoves(u)
        }
        //容差: 係數之標準誤 = σ × √((XᵀX)⁻¹ 之對角元素), 由獨立參考解之各列求得; 取 5 倍(三個根數、四個量合計 12 個比較)
        let seLast = null
        for (let n of [1500, 6000, 24000]) {
            let close = make(n, 1933)
            let m = fitVol(whole(close), ws, 1)
            let { A } = refRows(whole(close), ws, 1, 20)
            //XᵀX 之逆之第 k 欄 = 解 XᵀX b = e_k
            let G = A[0].map((_, p) => A[0].map((__, q) => sum(A.map((r) => r[p] * r[q]))))
            let se = A[0].map((_, k) => sigma * Math.sqrt(solveQr(G, G.map((__, p) => (p === k ? 1 : 0)))[k]))
            let err = [m.base - Math.log(m.smear) - b, ...m.coefs.map((v, k) => v - c[k])]
            err.forEach((e, k) => assert.ok(Math.abs(e) < 5 * se[k], `n ${n} k ${k} err ${e} se ${se[k]}`))
            assert.ok(Math.abs(m.smear / Math.exp(sigma ** 2 / 2) - 1) < 5 * Math.sqrt((Math.exp(sigma ** 2) - 1) / n))
            //標準誤本身隨根數縮小(否則上列容差無鑑別力)
            assert.ok(seLast === null || se.every((s, k) => s < seLast[k] * 0.7))
            seLast = se
        }
        assert.ok(seLast.slice(1).every((s) => s < 0.02), `${seLast}`)
    })

    it('E4f 波動會聚集者, 於其後一段資料之推估優於直接沿用任一視窗之波動; 波動固定者推估近於常數', function() {
        //損失 = 比 − ln 比 − 1 之平均(比 = 實際變異 ÷ 推估變異), 愈小愈好
        let loss = (close, v) => mean(ratios(close, v, 10, 6000, close.length).map((q) => q - Math.log(q) - 1))
        let same = (n) => ({ windows: [n], minLongest: n, base: 0, coefs: [1] })
        for (let seed of [51, 52, 53]) {
            let close = walk(12000, seed)
            let got = loss(close, estimateVol(fitVol([{ close, lo: 0, hi: 6000 }], [5, 30, 180], 10), close))
            assert.ok([5, 30, 180].every((n) => loss(close, estimateVol(same(n), close)) > got * 1.05), `seed ${seed} ${got}`)
        }
        let calm = walk(12000, 54, { keep: 0, swing: 0 })
        let v = estimateVol(fitVol(whole(calm), [5, 30, 180], 10), calm).slice(180)
        assert.ok(v.every((x) => Math.abs(x / 0.01 - 1) < 0.12))
    })

    it('E4g 收盤之量級(1e-6、1e9)不影響係數; 全部漲跌放大 c 倍者係數不變, 推估之波動只放大 c^(Σ coefs) 倍', function() {
        let close = walk(500, 61)
        let fit = (a) => fitVol(whole(a), [1, 8, 40], 5)
        let m = fit(close)
        for (let k of [1e-6, 1e9]) {
            let scaled = fit(close.map((v) => v * k))
            assert.ok(scaled.count === m.count && gap(scaled, m) < 1e-9, `${k} ${gap(scaled, m)}`)
        }
        //漲跌放大 3 倍: 各變異之對數皆加 ln 9
        let wide = close.map((v) => 100 * (v / 100) ** 3)
        let r = fit(wide)
        assert.ok(gap(r, { ...m, base: m.base + Math.log(9) * (1 - sum(m.coefs)) }) < 1e-9)
        //原式用於放大後之收盤
        let [a, b] = [estimateVol(m, close), estimateVol(m, wide)]
        assert.ok(sum(m.coefs) < 0.95 && a.slice(40).every((v, i) => Math.abs(b[i + 40] / v / 3 ** sum(m.coefs) - 1) < 1e-9))
    })

    it('E4h 係數無從定出者拋錯: 根數不多於視窗之個數加 1、全部漲跌為 0、波動固定(含只差捨入)、恆成比例、可由其餘視窗算得', function() {
        let close = walk(60, 71)
        let run = (a, ws = [2, 10], h = 1) => () => fitVol(whole(a), ws, h)
        //第 10 根起可計, 末根無其後: 14 根者計 3 根、15 根者計 4 根
        throwsMsg(assert, run(close.slice(0, 14)), FEW)
        assert.equal(run(close.slice(0, 15))().count, 4)
        throwsMsg(assert, run([]), 'invalid data[0].hi: must be an integer with lo < hi <= the length of close')
        throwsMsg(assert, run([100]), FEW)
        throwsMsg(assert, run(new Array(60).fill(100)), FEW)
        throwsMsg(assert, run(new Array(60).fill(NaN)), FEW)
        //每根漲跌大小相同: 理論上各視窗之波動全同, 實際只差收盤之捨入(漲跌愈小, 捨入之相對影響愈大)
        let rnd = lcg(72)
        for (let scale of [1e-6, 100, 1e9]) {
            for (let r of [0.1, 0.01, 1e-4, 1e-6, 1e-8, 1e-10]) {
                for (let moves of [new Array(200).fill(r), Array.from({ length: 200 }, () => (rnd() < 0.5 ? r : -r))]) {
                    let a = fromMoves(moves, scale)
                    throwsMsg(assert, run(a), TIED)
                    throwsMsg(assert, run(a, [5]), TIED)
                }
            }
        }
        //漲跌逐根放大同一倍數: 各視窗之變異恆成比例
        throwsMsg(assert, run(fromMoves(Array.from({ length: 80 }, (_, i) => (i % 2 ? 1 : -1) * 1e-4 * 1.08 ** i))), TIED)
        //每 3 根重複之漲跌: 各視窗之波動各只有 3 種值, 三個視窗中任兩個不成比例而第三個可由前兩個算得
        let cyc = fromMoves(Array.from({ length: 90 }, (_, i) => [0.01, -0.02, 0.04][i % 3]))
        assert.ok(run(cyc, [1, 2])().count > 0 && run(cyc, [1, 4])().count > 0 && run(cyc, [2, 4])().count > 0)
        throwsMsg(assert, run(cyc, [1, 2, 4]), TIED)
        //首個視窗之波動無變動(每 3 根重複者之近 3 根)
        throwsMsg(assert, run(cyc, [3, 4]), TIED)
    })

    it('E4i 近共線而非共線者照定係數, 與精確解相符; 漲跌極小(1e-9)而波動有變動者不誤拒', function() {
        //容差 1e-7: 相鄰視窗(300、301)之欄標準化後 1 − R² 約 1e-5, 正規方程式把捨入放大約其倒數; 實測最大差 1e-10 級
        let close = walk(1500, 81)
        for (let ws of [[100, 101], [300, 301], [300, 301, 302]]) {
            let m = fitVol(whole(close), ws, 5)
            let r = refFit(whole(close), ws, 5, ws[ws.length - 1], solveExact)
            assert.ok(m.count === r.count && gap(m, r) < 1e-7, `${ws} ${gap(m, r)}`)
        }
        //同一亂數、漲跌整體縮小 1e7 倍: 係數相同(收盤之捨入使漲跌之相對誤差約 1e-7)
        let [a, b] = [1e-2, 1e-9].map((vol) => fitVol(whole(walk(1500, 82, { vol })), [2, 10, 40], 5))
        assert.ok(a.count === b.count && a.coefs.every((c, k) => Math.abs(c - b.coefs[k]) < 1e-5), `${a.coefs} ${b.coefs}`)
    })

    it('E4j 應變數恆定者係數為 0(不為 −0, 經 JSON 往返逐位相同); 校正之倍數超出浮點範圍者拋錯', function() {
        //規格: 輸出不含 −0; 回傳皆為有限數
        //漲跌大小以 2 根為週期, 其後 2 根之平均變異恆定; 而近 1 根者有兩種值
        let m = fitVol(whole(fromMoves(Array.from({ length: 41 }, (_, i) => [0.5, 0.25][i % 2]), 1)), [1], 2)
        assert.ok(Math.abs(m.coefs[0]) < 1e-12 && Math.abs(m.smear - 1) < 1e-12)
        assert.ok(sameDeep(JSON.parse(JSON.stringify(m)), m))
        //收盤循環 1、4、2、0.5: 漲跌之平方逐位為 (2 ln 2)²、(ln 2)² 交替, 其後 2 根之平均逐位恆定
        let z = fitVol(whole(Array.from({ length: 35 }, (_, i) => [1, 4, 2, 0.5][i % 4])), [1], 2)
        assert.ok(Object.is(z.coefs[0], 0) && z.smear === 1 && sameDeep(JSON.parse(JSON.stringify(z)), z))
        //每 3 根收盤為一組(其後接缺值), 即可任意指定一組(近 1 根、其後 1 根)之漲跌: 多數組之近 1 根為 1、e^−0.5, 其後為 1、1e-13(須大於只差捨入之 2^-46), 使斜率很大; 另一組近 1 根極小而其後為 1, 使其殘差大到指數溢位
        let pair = (u, v) => [100, 100 * Math.exp(u), 100 * Math.exp(u) * (1 + v), NaN]
        let rows = Array.from({ length: 4000 }, (_, i) => (i % 2 ? pair(1, 1) : pair(Math.exp(-0.5), 1e-13))).flat()
        assert.ok(Number.isFinite(fitVol(whole(rows), [1], 1).smear))
        throwsMsg(assert, () => fitVol(whole([...rows, ...pair(Math.exp(-8), 1)]), [1], 1), 'invalid data: must be data whose volatilities are within the range the fitted coefficients can represent')
    })

    it('E4l 波動無變動之界: 對數變異之標準差不大於 1e-9 與 2^-46 ÷ 漲跌之大小 之較大者拋錯, 大於者照定', function() {
        //規格: 規則帳本 E4(無從定出者拋錯之②)
        //漲跌之大小為 r × (1 ± sd ÷ 2), 其對數變異之標準差即 sd; 取界之 0.7、1.4 倍
        for (let r of [0.02, 1e-9]) {
            for (let [k, bad] of [[0.7, true], [1.4, false]]) {
                let sd = Math.max(1e-9, 2 ** -46 / r) * k
                let rnd = lcg(3)
                let pm = () => (rnd() < 0.5 ? 1 : -1)
                let go = () => fitVol(whole(fromMoves(Array.from({ length: 400 }, () => pm() * r * (1 + pm() * sd / 2)))), [1], 1)
                if (bad) {
                    throwsMsg(assert, go, TIED)
                }
                else {
                    assert.equal(go().count, 399)
                }
            }
        }
    })

    it('E4m 只差捨入之收盤(漲跌大小不大於 2^-46)視為無漲跌: 全為捨入者無可計之根、代入全無值; 捨入之平盤段與完全相同之平盤段結果相同; 大於者照算', function() {
        //規格: 規則帳本 E4(漲跌之捨入下限)、C3
        let p = 123.45
        let noise = Array.from({ length: 400 }, (_, i) => (i % 2 === 0 ? p : p * (1 + Number.EPSILON)))
        assert.strictEqual(new Set(noise).size, 2)
        throwsMsg(assert, () => fitVol(whole(noise), [1, 5], 3), FEW)
        let model = { windows: [1, 5], horizon: 1, minLongest: 5, base: -1, coefs: [0.3, 0.3] }
        assert.ok(estimateVol(model, noise).every(Number.isNaN))
        //第 100 ~ 160 根改為平盤, 一為完全相同、一為只差捨入(段之首末同值, 段外之漲跌相同) ⇒ 結果逐位相同
        let base = walk(300, 17)
        let q = base[99]
        let flat = base.map((v, i) => (i >= 100 && i <= 160 ? q : v))
        let jitter = base.map((v, i) => (i >= 100 && i <= 160 ? (i % 2 === 0 ? q : q * (1 + Number.EPSILON)) : v))
        assert.ok(!sameArr(jitter, flat))
        assert.ok(sameDeep(fitVol(whole(jitter), [1, 5], 3), fitVol(whole(flat), [1, 5], 3)))
        assert.ok(sameArr(estimateVol(model, jitter), estimateVol(model, flat)))
        //大於下限之極小漲跌照算
        let tiny = Array.from({ length: 200 }, (_, i) => p * (1 + (i % 2) * 1e-12))
        assert.ok(estimateVol(model, tiny)[199] > 0)
        //恰為 2^-46 者亦視為無漲跌
        let b = 65 / 64 - 33 * 2 ** -52
        let a = b + 65 * 2 ** -52
        assert.strictEqual(Math.log1p((a - b) / b), 2 ** -46)
        assert.ok(Number.isNaN(estimateVol({ windows: [1], horizon: 1, minLongest: 1, base: 0, coefs: [0.5] }, [1, b, a])[2]))
    })

    it('E4n 無從定出之兩界(core/line): 欄之標準差恰為 1e-9 者回 null、大於者照定; 某欄近似其前兩欄之和(1 − R² 約 4e-9, 大於 1e-9)者照定且取回係數', function() {
        //規格: 規則帳本 E4(無從定出者拋錯之②③)
        let at = (d) => fitLnVars([[-d], [d], [-d], [d]], [1, 2, 3, 5])
        assert.strictEqual(at(1e-9), null)
        assert.ok(at(2e-9) !== null)
        //各欄對其餘各欄之 1 − R² 有不大於 1e-8 者, 逐欄對其前各欄覆核後照定
        let rnd = lcg(5)
        let gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())
        let xs = Array.from({ length: 200 }, () => {
            let u = gauss()
            let v = gauss()
            return [u, v, u + v + 9e-5 * gauss()]
        })
        let r = fitLnVars(xs, xs.map(([u, v, s]) => 1 + 2 * u + 3 * v + 4 * s))
        assert.ok(r !== null)
        for (let [k, want] of [2, 3, 4].entries()) {
            assert.ok(Math.abs(r.coefs[k] - want) < 1e-4, `coefs[${k}] ${r.coefs[k]}`)
        }
    })

    it('E4o 某欄對其前各欄之 1 − R² 恰為 1e-9 者回 null、略大者照定', function() {
        //規格: 規則帳本 E4(無從定出者拋錯之③: 1 − R² ≤ 1e-9)
        //第 2 欄 = 第 1 欄 + e × xw; 下列之值使 1 − R² 之實算值恰為 1e-9(取決於 regMpLine 之捨入: w-statistic 改其算法而本案轉紅者, 另找一組)
        let xu = [-1, 9, -8, 0, 3]
        let xw = [6, -2, 7, -7, 9]
        let at = (e) => fitLnVars(xu.map((x, i) => [x, x + e * xw[i]]), [1, 2, 3, 4, 5])
        let e = 0.000030840120706195333
        assert.strictEqual(at(e), null)
        assert.ok(at(e * 1.001) !== null)
    })

    it('E4k 輸入無效者拋錯: 訊息固定、帶名稱與索引而不含傳入之值', function() {
        let close = walk(80, 91)
        let ok = whole(close)
        let hi = 'invalid data[0].hi: must be an integer with lo < hi <= the length of close'
        let bad = [
            [[], [2, 9], 3, undefined, 'invalid data: must be a non-empty array of { close, lo, hi }'],
            [SECRET, [2, 9], 3, undefined, 'invalid data: must be an array'],
            [undefined, [2, 9], 3, undefined, 'invalid data: must be an array'],
            [[SECRET], [2, 9], 3, undefined, 'invalid data[0]: must be an object { close, lo, hi }'],
            [[{ close: SECRET, lo: 0, hi: 9 }], [2, 9], 3, undefined, 'invalid data[0].close: must be an array'],
            [[ok[0], { close: [1, -1], lo: 0, hi: 2 }], [2, 9], 3, undefined, 'invalid data[1].close[1]: must be a positive number or a missing value'],
            [[{ close, lo: -1, hi: 80 }], [2, 9], 3, undefined, 'invalid data[0].lo: must be a non-negative integer'],
            [[{ close, lo: SECRET, hi: 80 }], [2, 9], 3, undefined, 'invalid data[0].lo: must be a non-negative integer'],
            [[{ close, lo: 0, hi: SECRET }], [2, 9], 3, undefined, 'invalid data[0].hi: must be a non-negative integer'],
            [[{ close, lo: 0, hi: -1 }], [2, 9], 3, undefined, 'invalid data[0].hi: must be a non-negative integer'],
            [[{ close, lo: 0, hi: 81 }], [2, 9], 3, undefined, hi],
            [[{ close, lo: 9, hi: 9 }], [2, 9], 3, undefined, hi],
            [ok, [], 3, undefined, 'invalid windows: must be a non-empty array'],
            [ok, 5, 3, undefined, 'invalid windows: must be an array'],
            [ok, [2, 0], 3, undefined, 'invalid windows[1]: must be a positive integer'],
            [ok, [2, 1.5], 3, undefined, 'invalid windows[1]: must be a positive integer'],
            [ok, [2, SECRET], 3, undefined, 'invalid windows[1]: must be a positive integer'],
            [ok, [2, 9, 9], 3, undefined, 'invalid windows[2]: must be greater than the previous element'],
            [ok, [9, 2], 3, undefined, 'invalid windows[1]: must be greater than the previous element'],
            [ok, [2, 9], 0, undefined, 'invalid horizon: must be a positive integer'],
            [ok, [2, 9], undefined, undefined, 'invalid horizon: must be a positive integer'],
            [ok, [2, 9], SECRET, undefined, 'invalid horizon: must be a positive integer'],
            [ok, [2, 9], 3, SECRET, 'invalid opt: must be a readable object'],
        ]
        for (let [d, w, h, o, msg] of bad) {
            throwsMsg(assert, () => fitVol(d, w, h, o), msg, SECRET)
        }
        //minLongest: 大於次長之視窗、不大於最長之視窗; 單一視窗者自 1 起
        for (let v of [2, 10, 0, 3.5, SECRET, NaN, {}]) {
            throwsMsg(assert, () => fitVol(ok, [2, 9], 3, { minLongest: v }), `invalid opt.minLongest: ${LONGEST}`, SECRET)
        }
        for (let v of [3, 9, null, undefined]) {
            assert.equal(fitVol(ok, [2, 9], 3, { minLongest: v }).minLongest, v || 9)
        }
        assert.equal(fitVol(ok, [9], 3, { minLongest: 1 }).minLongest, 1)
        throwsMsg(assert, () => fitVol(ok, [9], 3, { minLongest: 0 }), `invalid opt.minLongest: ${LONGEST}`)
        //最短之兩根序列、起點為末根者: 可讀而無可計之根
        throwsMsg(assert, () => fitVol([{ close, lo: 79, hi: 80 }], [2, 9], 3), FEW)
    })

    it('E5a 與手算、獨立參考解相符: 各視窗、最長之視窗歷史不足時取現有之根數; 不可算者 NaN', function() {
        //規格: √(e^(base + Σ coefs × ln v))
        let L = (a, b) => Math.log(a / b) ** 2
        let close = [100, 101, 103, 102, 102.5]
        let r = estimateVol({ windows: [1, 2], minLongest: 2, base: Math.log(4), coefs: [0.5, 0.5] }, close)
        assert.ok(Number.isNaN(r[0]) && Number.isNaN(r[1]))
        for (let i = 2; i < 5; i++) {
            let a = L(close[i], close[i - 1])
            let b = L(close[i - 1], close[i - 2])
            assert.ok(Math.abs(r[i] / Math.sqrt(4 * Math.sqrt(a * (a + b) / 2)) - 1) < 1e-13, `${i}`)
        }
        let c = walk(300, 92)
        c[140] = NaN
        c[200] = c[199]
        let m = { windows: [1, 7, 60], minLongest: 25, base: -0.4, coefs: [0.2, 0.5, -0.1] }
        let got = estimateVol(m, c)
        let n = 0
        c.forEach((_, i) => {
            let x = refRow(c, i, m.windows, m.minLongest)
            let want = x === null ? NaN : Math.sqrt(Math.exp(m.base + sum(x.map((v, k) => v * m.coefs[k]))))
            assert.ok(Number.isNaN(want) ? Number.isNaN(got[i]) : Math.abs(got[i] / want - 1) < 1e-10, `${i}`)
            n += Number.isNaN(want) ? 0 : 1
        })
        //前 25 根、缺值起 26 根(當根與其後 25 根)、漲跌為 0 之 1 根不可算
        assert.equal(n, 300 - 25 - 26 - 1)
    })

    it('E5b(C2) 只用當根及其以前之收盤: 截去或改動其後之收盤(含改為缺值), 已算之值逐位相同, 當根改動則變', function() {
        let c = walk(260, 93)
        let m = fitVol(whole(c), [1, 6, 50], 4, { minLongest: 20 })
        let full = estimateVol(m, c)
        assert.equal(full.length, 260)
        for (let k of [21, 22, 51, 130, 259]) {
            assert.ok(sameArr(estimateVol(m, c.slice(0, k)), full.slice(0, k)), `${k}`)
            for (let f of [(v) => v * 5, () => NaN]) {
                let r = estimateVol(m, c.map((v, i) => (i >= k ? f(v) : v)))
                assert.ok(sameArr(r.slice(0, k), full.slice(0, k)) && !Object.is(r[k], full[k]), `${k}`)
            }
        }
    })

    it('E5c(C3) 大波動之後之小波動不失精度(逐窗直算, 不以前綴和相減); 相鄰兩收盤相差數百個數量級者仍可算', function() {
        //前段之漲跌為後段之 1e6 倍: 改用前綴和相減者相對誤差達 1e-4 以上
        let rnd = lcg(94)
        let c = fromMoves(Array.from({ length: 6000 }, (_, i) => (i < 3000 ? 0.05 : 5e-8) * gauss(rnd)))
        let r = estimateVol({ windows: [3, 40], minLongest: 40, base: 0, coefs: [0, 1] }, c)
        for (let i of [3100, 4500, 5999]) {
            let s = 0
            for (let k = i - 39; k <= i; k++) {
                s += Math.log1p((c[k] - c[k - 1]) / c[k - 1]) ** 2 / 40
            }
            assert.ok(Math.abs(r[i] / Math.sqrt(s) - 1) < 1e-12, `${i} ${r[i] / Math.sqrt(s) - 1}`)
        }
        //比值溢位、下溢為 0 者取對數之差
        let one = { windows: [1], minLongest: 1, base: 0, coefs: [1] }
        let far = estimateVol(one, [1e-200, 1e200, 1e-200])
        assert.ok(far.slice(1).every((v) => Math.abs(v / (400 * Math.LN10) - 1) < 1e-14), `${far}`)
        //比值恰為 2、0.5(log1p 與對數相減之分界)
        assert.ok(estimateVol(one, [1, 2, 1]).slice(1).every((v) => Math.abs(v / Math.LN2 - 1) < 1e-15))
    })

    it('E5d 模型經 JSON 往返者結果逐位相同, 只讀四個欄; 收盤為空陣列、超出浮點範圍者', function() {
        let c = walk(120, 95)
        let m = fitVol(whole(c), [2, 12], 3)
        let r = estimateVol(m, c)
        assert.ok(sameArr(estimateVol(JSON.parse(JSON.stringify(m)), c.map((v) => String(v))), r))
        let { windows, minLongest, base, coefs } = m
        assert.ok(sameArr(estimateVol({ windows, minLongest, base, coefs }, c), r))
        assert.deepEqual(estimateVol(m, []), [])
        assert.ok(r.slice(12).every((v) => v > 0))
        for (let b of [5000, -5000]) {
            assert.ok(estimateVol({ ...m, base: b }, c).every((v) => Number.isNaN(v)))
        }
    })

    it('E5e 模型或收盤無效者拋錯: 訊息固定、帶名稱與索引而不含傳入之值', function() {
        let c = walk(30, 96)
        let m = { windows: [2, 9], minLongest: 9, base: 0, coefs: [0.5, 0.5] }
        let bad = [
            [null, 'invalid model: must be an object { windows, minLongest, base, coefs } (the result of fitVol)'],
            [SECRET, 'invalid model: must be an object { windows, minLongest, base, coefs } (the result of fitVol)'],
            [{ ...m, windows: [9, 2] }, 'invalid model.windows[1]: must be greater than the previous element'],
            [{ ...m, windows: undefined }, 'invalid model.windows: must be an array'],
            [{ ...m, windows: [] }, 'invalid model.windows: must be a non-empty array'],
            [{ ...m, minLongest: undefined }, `invalid model.minLongest: ${LONGEST}`],
            [{ ...m, minLongest: 2 }, `invalid model.minLongest: ${LONGEST}`],
            [{ ...m, minLongest: 10 }, `invalid model.minLongest: ${LONGEST}`],
            [{ ...m, base: SECRET }, 'invalid model.base: must be a valid number'],
            [{ ...m, base: null }, 'invalid model.base: must be a valid number'],
            [{ ...m, coefs: SECRET }, 'invalid model.coefs: must be an array'],
            [{ ...m, coefs: [0.5] }, 'invalid model.coefs: must be an array with one element per window'],
            [{ ...m, coefs: [0.5, SECRET] }, 'invalid model.coefs[1]: must be a valid number'],
            [{ ...m, coefs: [null, 0.5] }, 'invalid model.coefs[0]: must be a valid number'],
        ]
        for (let [x, msg] of bad) {
            throwsMsg(assert, () => estimateVol(x, c), msg, SECRET)
        }
        throwsMsg(assert, () => estimateVol(m, SECRET), 'invalid close: must be an array', SECRET)
        throwsMsg(assert, () => estimateVol(m, [1, 0]), 'invalid close[1]: must be a positive number or a missing value')
    })

    it('E5f 最短之視窗: 漲跌為 0 之根佔比 p 時, 約有 p^n 之根因最短之視窗(n 根)全為 0 而不可算; 1 根者漲跌極小即使推估大幅偏低, 5 根者影響小', function() {
        //規格: fitVol 之 JSDoc〈最短之視窗宜取 5 根以上〉
        for (let p of [0.1, 0.3]) {
            let c = walk(12000, 97, { zero: p })
            for (let n of [1, 2, 5]) {
                let m = fitVol(whole(c), [n, 30, 180], 10)
                let lost = estimateVol(m, c).slice(180).filter((v) => Number.isNaN(v)).length / (12000 - 180)
                assert.ok(Math.abs(lost - p ** n) < 0.012, `p ${p} n ${n} lost ${lost}`)
                assert.ok(Math.abs(1 - m.count / (12000 - 180 - 10) - p ** n) < 0.012)
            }
        }
        //當根之漲跌改為原來之極小值: 推估 ÷ 原推估 之中位
        let c = walk(6000, 98)
        let shrink = (n, r) => {
            let m = fitVol(whole(c), [n, 30, 180], 10)
            let q = []
            for (let i = 300; i < 6000; i += 97) {
                let a = c.slice(i - 299, i + 1)
                let v = estimateVol(m, a)[299]
                a[299] = a[298] * (1 + r)
                q.push(estimateVol(m, a)[299] / v)
            }
            return q.sort((x, y) => x - y)[q.length >> 1]
        }
        assert.ok(shrink(1, 1e-6) < 0.4 && shrink(1, 1e-9) < 0.2)
        assert.ok(shrink(5, 1e-6) > 0.9 && shrink(5, 1e-9) > 0.9)
    })

    it('E5g 與 driftMove 之口徑: 每根波動 0.5%、2%、5%、10% 時, 對收盤之比例之標準差較對數漲跌者大約 0.002%、0.03%、0.2%、0.8%; 換算式 √(e^(2s²) − e^(s²))', function() {
        //規格: estimateVol 之 JSDoc、README; 常態之對數漲跌以等機率之分位點求和(中點法), 不用亂數
        let want = [[0.005, 0.00002], [0.02, 0.0003], [0.05, 0.002], [0.1, 0.008]]
        for (let [s, d] of want) {
            let [w, a, b] = [0, 0, 0]
            for (let z = -9; z <= 9; z += 0.001) {
                let g = Math.exp(-z * z / 2)
                let r = Math.expm1(s * z)
                w += g
                a += g * r
                b += g * r * r
            }
            let sd = Math.sqrt(b / w - (a / w) ** 2)
            assert.ok(Math.abs(sd / Math.sqrt(Math.exp(2 * s * s) - Math.exp(s * s)) - 1) < 1e-9)
            assert.ok(Math.abs(sd / s - 1 - d) < d * 0.1, `${s} ${sd / s - 1}`)
        }
        //結果可直接交給 driftMove
        let c = walk(400, 99)
        let v = estimateVol(fitVol(whole(c), [5, 20, 60], 10), c)[399]
        assert.ok(v > 0 && driftMove(0.05 * v, v, 2 * v).reach.every((x) => x > 0 && x < 1))
    })

})
