import assert from 'assert'
import pseudoRandom from 'wsemi/src/pseudoRandom.mjs'
import flipBars from '../src/flipBars.mjs'
import flipFlags from '../src/flipFlags.mjs'
import { lcg, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 R1(flipFlags: 可播種之反號旗標)、R2(flipBars: 保漂移之正負號重抽)、C1(輸入之檢測)與 src/flipFlags.mjs、src/flipBars.mjs 之 JSDoc
//  定義(R1): 依序逐根取一個 [0, 1) 之亂數 u, u < 0.5 為 1; 亂數源為 MT19937(seed 預設 1)或 opt.rng
//  定義(R2): 反號之根(第 1 根起)之對數報酬 r ⇒ 2μ − r; 開高低收一併對前一根之收鏡射; 主動買量 ⇒ 成交量 − 主動買量; 成交量不變; 不反號 ⇒ 恆等; 第 0 根不變
//  flipBars 各案(R2)之旗標由本檔固定給定(不依賴亂數); 組合案(R2j)用 flipFlags


//mtRef, MT19937(mt19937ar 之 init_genrand 與 genrand_int32)之獨立參考解: 以 BigInt 遮罩運算, 不經 Math.imul、>>> 與被測套件
let mtRef = (seed) => {
    let M32 = 0xffffffffn
    let mt = [BigInt(seed) & M32]
    for (let i = 1; i < 624; i++) {
        let p = mt[i - 1]
        mt.push((1812433253n * (p ^ (p >> 30n)) + BigInt(i)) & M32)
    }
    let k = 624
    return () => {
        if (k === 624) {
            for (let i = 0; i < 624; i++) {
                let y = (mt[i] & 0x80000000n) | (mt[(i + 1) % 624] & 0x7fffffffn)
                mt[i] = mt[(i + 397) % 624] ^ (y >> 1n) ^ ((y & 1n) === 1n ? 0x9908b0dfn : 0n)
            }
            k = 0
        }
        let y = mt[k++]
        y ^= y >> 11n
        y ^= (y << 7n) & 0x9d2c5680n
        y ^= (y << 15n) & 0xefc60000n
        y ^= y >> 18n
        return Number(y & M32)
    }
}
//bitsOf, 由 32 位元輸出換算旗標: 值 ÷ 2^32 < 0.5 即 1
let bitsOf = (gen, n) => Array.from({ length: n }, () => (gen() < 2147483648 ? 1 : 0))

//flagStat, 旗標之統計粗查: 單點頻率之 z、遊程數之 z、自相關(各 lag)之最大 |z|
let flagStat = (b) => {
    let n = b.length
    let ones = b.reduce((s, v) => s + v, 0)
    let zMono = (ones - n / 2) / (Math.sqrt(n) / 2)
    let runs = 1
    for (let i = 1; i < n; i++) {
        runs += b[i] !== b[i - 1] ? 1 : 0
    }
    let zRuns = (runs - (n + 1) / 2) / (Math.sqrt(n - 1) / 2)
    let mu = ones / n
    let v = 0
    for (let i = 0; i < n; i++) {
        v += (b[i] - mu) * (b[i] - mu)
    }
    let maxAc = 0
    for (let lag of [1, 2, 3, 8, 32, 397, 624]) {
        let s = 0
        for (let i = 0; i + lag < n; i++) {
            s += (b[i] - mu) * (b[i + lag] - mu)
        }
        maxAc = Math.max(maxAc, Math.abs(s / v) * Math.sqrt(n))
    }
    return { zMono, zRuns, maxAc }
}


//CYCLE, 固定之反號旗標樣式(含連續反號、連續不反號與交錯); flagsOf 自第 k 格起循環取 n 個
let CYCLE = [0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1, 0]
let flagsOf = (n, k = 0) => Array.from({ length: n }, (_, i) => CYCLE[(i + k) % CYCLE.length])


//ohlcv, 合成之 K 線: 逐根相異(開高低收、成交量、主動買量); 有正之漂移(使 2μ − r 與 −r 不同); 主動買量占成交量 20% ~ 80%(成交量 − 主動買量 ≠ 主動買量)
let ohlcv = (n, seed, drift = 0.0008) => {
    let rnd = lcg(seed)
    let c = 100
    let b = { open: [], high: [], low: [], close: [], volume: [], takerBuy: [] }
    for (let i = 0; i < n; i++) {
        let o = c * (1 + (rnd() - 0.5) * 0.004)
        c = c * Math.exp(drift + (rnd() - 0.5) * 0.03)
        b.open.push(o)
        b.close.push(c)
        b.high.push(Math.max(o, c) * (1 + 0.0005 + rnd() * 0.01))
        b.low.push(Math.min(o, c) * (1 - 0.0005 - rnd() * 0.01))
        let v = 100 + i * 1.7 + rnd() * 50
        b.volume.push(v)
        b.takerBuy.push(v * (0.2 + 0.6 * rnd()))
    }
    return b
}
let scaled = (b, s) => ({ ...b, open: b.open.map((v) => v * s), high: b.high.map((v) => v * s), low: b.low.map((v) => v * s), close: b.close.map((v) => v * s) })
//muOf, 獨立之 μ: (ln 末 − ln 首) ÷ (n − 1)
let muOf = (c) => (Math.log(c[c.length - 1]) - Math.log(c[0])) / (c.length - 1)
let near = (x, y, tol = 1e-12) => Math.abs(x - y) <= tol
//flat, 各欄同值之 K 線(只取收之序列)
let flat = (c) => ({ open: c.slice(), high: c.slice(), low: c.slice(), close: c.slice() })
let PATH_MSG = 'invalid bars: must be a path that stays finite and positive after resampling'


describe('unit-flip', function() {

    it('R2a 恆等與第 0 根: 旗標全為 0 ⇒ 各欄逐位相同(新陣列); 第 0 根不論旗標皆不變(旗標 [1, …] 與 [0, …] 結果相同); 輸出無共用之參照', function() {
        //規格: 無翻 = 恆等; 第 0 根不變
        let b = ohlcv(200, 3)
        let z = flipBars(b, new Array(200).fill(0))
        for (let k of ['open', 'high', 'low', 'close', 'volume', 'takerBuy']) {
            assert.ok(sameArr(z[k], b[k]), k)
            assert.ok(z[k] !== b[k] && Array.isArray(z[k]), `${k} 為新陣列`)
        }
        let f0 = flagsOf(200)
        f0[0] = 0
        let f1 = f0.slice()
        f1[0] = 1
        let r0 = flipBars(b, f0)
        let r1 = flipBars(b, f1)
        for (let k of Object.keys(r0)) {
            assert.ok(sameArr(r0[k], r1[k]), k)
        }
        for (let k of ['open', 'high', 'low', 'close', 'volume', 'takerBuy']) {
            assert.strictEqual(r1[k][0], b[k][0], `第 0 根 ${k}`)
        }
        //前提: 第 0 根之後有反號之根; 首次反號之前之根與原序列逐位相同
        let first = f0.indexOf(1)
        assert.ok(first > 0)
        for (let k of ['open', 'high', 'low', 'close']) {
            assert.ok(sameArr(r0[k].slice(0, first), b[k].slice(0, first)), `首次反號之前 ${k}`)
        }
        assert.ok(!sameArr(r0.close, b.close))
    })

    it('R2b 全反號: 每根之對數報酬 = 2μ − r; 開高低對前一根之收鏡射(新高 = 鏡射之低、新低 = 鏡射之高; 高 >= 低); μ 取預設時首尾之總漲跌不變', function() {
        //規格: flip 根之對數報酬 r ⇒ 2μ − r; 開高低收一併鏡射
        let b = ohlcv(300, 11)
        let mu = muOf(b.close)
        let n = 300
        let r = flipBars(b, new Array(n).fill(1))
        assert.strictEqual(r.close[0], b.close[0])
        //前提(鑑別): 2μ − r 與 −r、r 皆不同(μ 非 0, 每根之 r ≠ μ)
        assert.ok(mu > 1e-4 && b.close.slice(1).every((c, i) => Math.abs(Math.log(c / b.close[i]) - mu) > 1e-7))
        for (let t = 1; t < n; t++) {
            let rt = Math.log(b.close[t] / b.close[t - 1])
            assert.ok(near(Math.log(r.close[t] / r.close[t - 1]), 2 * mu - rt), `收 ${t}`)
            assert.ok(near(Math.log(r.high[t] / r.close[t - 1]), 2 * mu - Math.log(b.low[t] / b.close[t - 1])), `高 ${t}`)
            assert.ok(near(Math.log(r.low[t] / r.close[t - 1]), 2 * mu - Math.log(b.high[t] / b.close[t - 1])), `低 ${t}`)
            assert.ok(near(Math.log(r.open[t] / r.close[t - 1]), 2 * mu - Math.log(b.open[t] / b.close[t - 1])), `開 ${t}`)
            assert.ok(r.high[t] >= r.low[t])
        }
        assert.ok(near(Math.log(r.close[n - 1] / r.close[0]), Math.log(b.close[n - 1] / b.close[0]), 1e-9))
    })

    it('R2c 部分反號: 反號之根報酬 = 2μ − r、其餘之根報酬不變且其開高低對前一根之收之相對位置不變', function() {
        //規格: 無翻之根保持原報酬(其前有反號者以最近一次反號之根之新收與舊收換算, 保持相對位置)
        let b = ohlcv(400, 21)
        let mu = muOf(b.close)
        let f = flagsOf(400, 4)
        let r = flipBars(b, f)
        let nF = 0
        let nK = 0
        for (let t = 1; t < 400; t++) {
            let rt = Math.log(b.close[t] / b.close[t - 1])
            let rn = Math.log(r.close[t] / r.close[t - 1])
            if (f[t] === 1) {
                nF++
                assert.ok(near(rn, 2 * mu - rt), `反號 ${t}`)
                assert.ok(!near(rn, rt, 1e-7), `反號之根之報酬不同於原報酬 ${t}`)
            }
            else {
                nK++
                assert.ok(near(rn, rt), `保持 ${t}`)
                for (let k of ['open', 'high', 'low']) {
                    assert.ok(near(Math.log(r[k][t] / r.close[t - 1]), Math.log(b[k][t] / b.close[t - 1])), `${k} ${t}`)
                }
            }
            assert.ok(r.high[t] >= r.low[t] && r.open[t] > 0)
        }
        //前提: 兩種根都有
        assert.ok(nF > 100 && nK > 100)
    })

    it('R2d 成交量與主動買量: 成交量一律不變; 反號之根(第 1 根起)之主動買量 = 成交量 − 主動買量(逐位), 其餘與第 0 根不變; 只給成交量 ⇒ 輸出含成交量不含 takerBuy; 都不給 ⇒ 皆不含', function() {
        //規格: 主動買量 ⇒ 成交量 − 主動買量; 成交量不變
        let b = ohlcv(250, 31)
        //前提: 成交量 − 主動買量 ≠ 主動買量(取錯欄者測得出)
        assert.ok(b.takerBuy.every((v, i) => b.volume[i] - v !== v && v > 0 && v < b.volume[i]))
        let f = flagsOf(250, 1)
        assert.ok(f[0] === 1 && f.includes(0))
        let r = flipBars(b, f)
        assert.ok(sameArr(r.volume, b.volume) && r.volume !== b.volume)
        for (let t = 0; t < 250; t++) {
            assert.strictEqual(r.takerBuy[t], t >= 1 && f[t] === 1 ? b.volume[t] - b.takerBuy[t] : b.takerBuy[t], `${t}`)
        }
        assert.ok(r.takerBuy !== b.takerBuy)
        let onlyV = flipBars({ open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume }, f)
        assert.deepStrictEqual(Object.keys(onlyV), ['open', 'high', 'low', 'close', 'volume'])
        let none = flipBars({ open: b.open, high: b.high, low: b.low, close: b.close }, f)
        assert.deepStrictEqual(Object.keys(none), ['open', 'high', 'low', 'close'])
        //volume、takerBuy 為 null、undefined 視為未給
        assert.deepStrictEqual(Object.keys(flipBars({ open: b.open, high: b.high, low: b.low, close: b.close, volume: null, takerBuy: undefined }, f)), ['open', 'high', 'low', 'close'])
        //價格欄不受主動買量之有無影響
        assert.ok(sameArr(none.close, r.close))
    })

    it('R2e opt.mu: 未給 = (ln 末 − ln 首) ÷ (n − 1)(與明給同值者逐位相同); 明給者以其為鏡射中心(μ = 0 ⇒ 報酬變號); μ 無效或 e^(2μ) 非有限正數者拒', function() {
        //規格: μ 為保漂移之鏡射中心(全段每根之平均對數報酬)
        let b = ohlcv(150, 41)
        let f = flagsOf(150, 7)
        let mu = muOf(b.close)
        let dflt = flipBars(b, f)
        let given = flipBars(b, f, { mu })
        for (let k of Object.keys(dflt)) {
            assert.ok(sameArr(dflt[k], given[k]), k)
        }
        //明給不同之 μ ⇒ 結果不同, 且反號之根報酬 = 2 × 該 μ − r
        let mu2 = 0.002
        let o2 = flipBars(b, f, { mu: mu2 })
        assert.ok(!sameArr(o2.close, dflt.close))
        for (let t = 1; t < 150; t++) {
            if (f[t] === 1) {
                assert.ok(near(Math.log(o2.close[t] / o2.close[t - 1]), 2 * mu2 - Math.log(b.close[t] / b.close[t - 1])), `${t}`)
            }
        }
        //μ = 0(數字字串): 反號之根之報酬 = −r
        let o0 = flipBars(b, f, { mu: '0' })
        for (let t = 1; t < 150; t++) {
            if (f[t] === 1) {
                assert.ok(near(Math.log(o0.close[t] / o0.close[t - 1]), -Math.log(b.close[t] / b.close[t - 1])), `${t}`)
            }
        }
        //根數 = 2: μ = 該根之報酬 r, 反號之 2μ − r = r ⇒ 與原序列相同(未給 μ 時之預設以 (n − 1) 除)
        let two = { open: [100, 105], high: [101, 107], low: [99, 104], close: [100.5, 106] }
        let t2 = flipBars(two, [0, 1])
        assert.ok(near(t2.close[0], 100.5, 1e-12) && near(t2.close[1], 106, 1e-10))
        //根數 <= 1: μ = 0, 不變
        assert.deepStrictEqual(flipBars({ open: [1], high: [2], low: [0.5], close: [1.5] }, [1]), { open: [1], high: [2], low: [0.5], close: [1.5] })
        assert.deepStrictEqual(flipBars({ open: [], high: [], low: [], close: [] }, []), { open: [], high: [], low: [], close: [] })
        //μ 之檢測
        for (let bad of ['S3CRET', NaN, Infinity, true, {}, [1]]) {
            throwsMsg(assert, () => flipBars(b, f, { mu: bad }), 'invalid opt.mu: must be a finite number', 'S3CRET')
        }
        for (let bad of [400, -400]) {
            throwsMsg(assert, () => flipBars(b, f, { mu: bad }), 'invalid opt.mu: must be a number whose exp(2 * mu) is finite and positive')
        }
        for (let bad of [[], 'S3CRET', 5, () => 1, new Map()]) {
            throwsMsg(assert, () => flipBars(b, f, bad), 'invalid opt: must be a readable object', 'S3CRET')
        }
        assert.ok(sameArr(flipBars(b, f, null).close, dflt.close) && sameArr(flipBars(b, f, { mu: null }).close, dflt.close))
    })

    it('R2f 量級: 1e300 級與 1e-300 級之價格之重建仍有限, 報酬之關係同 R2c; 重建後之價格溢位或下溢者拒', function() {
        //規格: 重建後之價格須為有限正數, 否則拋錯
        let b = ohlcv(120, 51)
        let f = flagsOf(120, 3)
        for (let s of [1e300, 1e-300]) {
            let sb = scaled(b, s)
            let r = flipBars(sb, f)
            assert.ok(r.close.every((v) => Number.isFinite(v) && v > 0) && r.high.every((v, i) => v >= r.low[i]))
            let mu = muOf(sb.close)
            for (let t = 1; t < 120; t++) {
                let rt = Math.log(b.close[t] / b.close[t - 1])
                assert.ok(near(Math.log(r.close[t] / r.close[t - 1]), f[t] === 1 ? 2 * mu - rt : rt, 1e-9), `${s} ${t}`)
            }
        }
        //前提: 先乘後除之寫法之中間量 c1 × e^(2μ) × 舊收 於 1e300 級溢位
        assert.ok(!Number.isFinite(1e300 * 1.001 * 1e300))
        //反號之根溢位 / 下溢
        throwsMsg(assert, () => flipBars(flat([1e307, 1e307]), [0, 1], { mu: 50 }), PATH_MSG)
        throwsMsg(assert, () => flipBars(flat([1e-300, 1e-300]), [0, 1], { mu: -50 }), PATH_MSG)
        //其後未反號之根溢位 / 下溢(反號之根仍有限: 1e300、1e-300; 下一根之原報酬再乘 1e100 / 1e-100)
        assert.ok(near(flipBars(flat([1e200, 1e100]), [0, 1], { mu: 0 }).close[1] / 1e300, 1, 1e-12))
        throwsMsg(assert, () => flipBars(flat([1e200, 1e100, 1e200]), [0, 1, 0], { mu: 0 }), PATH_MSG)
        throwsMsg(assert, () => flipBars(flat([1e-200, 1e-100, 1e-200]), [0, 1, 0], { mu: 0 }), PATH_MSG)
    })

    it('R2f2 重建後之價格有限正數者不因中間量而誤拒: 反號之根之 新收 ÷ 舊收 超出浮點範圍時, 其後未反號之根仍正確', function() {
        //規格: 重建後之價格須為有限正數(只有重建後之價格本身不是有限正數時才拋錯)
        //下降: 第 1 根新收 = e^2 × 1e-300(有限), 新收 ÷ 舊收 = e^2 × 1e-600 下溢為 0; 第 2 根原報酬 0 ⇒ 與第 1 根同
        let a = flipBars(flat([1, 1e300, 1e300]), [0, 1, 0], { mu: 1 })
        assert.ok(near(a.close[1] / (Math.exp(2) * 1e-300), 1, 1e-12))
        assert.strictEqual(a.close[2], a.close[1])
        //上升: 第 1 根新收 = 1e300, 新收 ÷ 舊收 = 1e600 上溢; 第 2 根原報酬 0 ⇒ 與第 1 根同
        let u = flipBars(flat([1, 1e-300, 1e-300]), [0, 1, 0], { mu: 0 })
        assert.ok(near(u.close[1] / 1e300, 1, 1e-12))
        assert.strictEqual(u.close[2], u.close[1])
        assert.ok(u.high[2] === u.close[2] && u.low[2] === u.close[2] && u.open[2] === u.close[2])
    })

    it('R2f3 中間量超出正規數範圍者仍得正確之重建值: 反號之根之乘積溢位、下溢、e^(2μ) 為次正規數; 其後未反號之根之 價 ÷ 舊收 溢位、下溢', function() {
        //規格: 只有重建後之價格本身不是有限正數時才拋錯(外審 2026-12-04 指出之輸入)
        let rel = (got, want) => Math.abs(got / want - 1) < 1e-10
        //反號之根: 新收 = 前收之新值 × e^(2μ) × (前收 ÷ 收)
        let a = flipBars(flat([1e-200, 1e-300]), [0, 1], { mu: 350 })
        //手算: 1e−200 × e^700 × (1e−200 ÷ 1e−300) = 1.014232054735e204
        assert.ok(rel(a.close[1], 1.014232054735e204), String(a.close[1]))
        let b = flipBars(flat([1e200, 1e300]), [0, 1], { mu: -350 })
        assert.ok(rel(b.close[1], 9.859676543760e-205), String(b.close[1]))
        //e^(2μ) = e^−745 為次正規數: 直接相乘之相對誤差約 75%
        let c = flipBars(flat([1e300, 1e300]), [0, 1], { mu: -372.5 })
        assert.ok(Math.abs(Math.log(c.close[1]) - (Math.log(1e300) - 745)) < 1e-9, String(c.close[1]))
        //未反號之根: 價 ÷ 舊收 = 1e400 / 1e−400, 乘上 新收 後可表示
        let d = flipBars(flat([1e-250, 1e-300, 1e100]), [0, 1, 0], { mu: 0 })
        assert.ok(rel(d.close[2], 1e200), String(d.close[2]))
        let e = flipBars(flat([1e250, 1e300, 1e-100]), [0, 1, 0], { mu: 0 })
        assert.ok(rel(e.close[2], 1e-200), String(e.close[2]))
        //中間量為次正規數而重建值在正規範圍: e^(2μ) 次正規而 前收 ÷ 收 極大(兩者之積在正規範圍, 仍失精度)
        let f = flipBars(flat([1e300, 1]), [0, 1], { mu: -372.5 })
        assert.ok(Math.abs(Math.log(f.close[1]) - (Math.log(1e300) - 745 + Math.log(1e300))) < 1e-9, String(f.close[1]))
        //前收 ÷ 收 本身為次正規數: e^700 × (1e−160 ÷ 1e160) 之重建值
        let g = flipBars(flat([1e-160, 1e160]), [0, 1], { mu: 350 })
        assert.ok(Math.abs(Math.log(g.close[1]) - (Math.log(1e-160) + 700 + Math.log(1e-160) - Math.log(1e160))) < 1e-9, String(g.close[1]))
        //未反號之根之 價 ÷ 舊收 為次正規數: 新收 1e280、舊收 1e300、價 1e−23 ⇒ 1e−43
        let h = flipBars(flat([1e290, 1e300, 1e-23]), [0, 1, 0], { mu: 0 })
        assert.ok(rel(h.close[1], 1e280) && rel(h.close[2], 1e-43), `${h.close[1]} ${h.close[2]}`)
    })

    it('R2f4 未給 mu 而 e^(2μ) 超出浮點範圍之資料: 旗標全 0 仍逐位恆等(含次正規數之價格); n = 2 反號之收等於原收', function() {
        //規格: 旗標全 0 ⇒ 恆等(逐位); n = 2 時預設 μ = r, 反號之 2μ − r = r
        //前提: 次正規數經 exp(log x) 不能逐位還原(走對數路徑即非恆等)
        assert.ok([1.2345e-309, 2.718281828e-309].every((v) => Math.exp(Math.log(v)) !== v))
        for (let c of [[1e-300, 1e300], [1e300, 1e-300], [5e-324, 1e-320, 3e-322], [1.2345e-309, 2.718281828e-309, 1.2345e-309]]) {
            let z = flipBars(flat(c), new Array(c.length).fill(0))
            for (let k of ['open', 'high', 'low', 'close']) {
                assert.ok(sameArr(z[k], c), `${k} ${c.join()}`)
            }
        }
        for (let c of [[1e-300, 1e300], [1e300, 1e-300]]) {
            let r = flipBars(flat(c), [0, 1])
            assert.ok(Math.abs(r.close[1] / c[1] - 1) < 1e-10, String(r.close[1]))
        }
        //明給 mu 者, e^(2μ) 仍須為有限正數
        throwsMsg(assert, () => flipBars(flat([1e-300, 1e300]), [0, 0], { mu: 400 }), 'invalid opt.mu: must be a number whose exp(2 * mu) is finite and positive')
    })

    it('R2f5 高 >= 低: 高、低極接近而分屬直接相乘與對數兩種算法者(反號之根跨上界、跨下界, 未反號之根跨下界)仍成立, 兩者仍為重建值', function() {
        //規格: 高 >= 低恆成立(各根最後以比較確保)。輸入為 2026-12-29 實測得高小於低者
        let bar = (lo, hi) => [lo, hi, lo, lo]
        let mk = (rows) => ({ open: rows.map((r) => r[0]), high: rows.map((r) => r[1]), low: rows.map((r) => r[2]), close: rows.map((r) => r[3]) })
        let cases = [
            //反號, e^(2μ) × (前收 ÷ 價) 跨溢位之界
            { pre: [0.36570798623227624], lo: 4.051537335098754e-307, hi: 4.051537335098757e-307, flags: [0, 1], mu: 2.647052929038182 },
            //反號, 前收 ÷ 價 跨次正規之界
            { pre: [6.132153038735282e-27, 3.1569551637881486e-157], lo: 2.7452394724819096e150, hi: 2.745239472481911e150, flags: [0, 1, 1], mu: -0.8212673398666084 },
            //未反號, 價 ÷ 舊收 跨次正規之界
            { pre: [3.526851890072161e184, 6.059698981141962e137], lo: 1.3483277793361695e-170, hi: 1.3483277793361703e-170, flags: [0, 1, 0], mu: 0 },
        ]
        for (let { pre, lo, hi, flags, mu } of cases) {
            let t = pre.length
            let r = flipBars(mk([...pre.map((v) => bar(v, v)), bar(lo, hi)]), flags, { mu })
            assert.ok(hi > lo && r.high[t] >= r.low[t], `${lo} ${r.high[t]} ${r.low[t]}`)
            //仍為兩個重建值(不以其一取代另一): 互異, 且與各自單獨重建者為同一組
            let alone = [lo, hi].map((v) => flipBars(mk([...pre.map((u) => bar(u, u)), bar(v, v)]), flags, { mu }).close[t])
            assert.deepStrictEqual([r.low[t], r.high[t]], alone.sort((x, y) => x - y))
            assert.ok(r.high[t] > r.low[t])
        }
    })

    it('R2g 檢測: 價格欄須為等長之有限正數序列(數字字串可、缺值不可、訊息帶索引不含輸入值)、高 >= 低; flags 為與 bars 等長之 0 / 1; 輸入不被改動', function() {
        //規格: 一般參數必給, 無效即拋錯(V19、V20); 價格欄之缺值拒收(R2 之有界例外)
        let b = ohlcv(10, 61)
        let f = new Array(10).fill(0)
        let mk = (o) => ({ ...b, ...o })
        throwsMsg(assert, () => flipBars(null, f), 'invalid bars: must be an object { open, high, low, close }')
        throwsMsg(assert, () => flipBars([1, 2], f), 'invalid bars: must be an object { open, high, low, close }')
        throwsMsg(assert, () => flipBars(mk({ open: 'S3CRET' }), f), 'invalid bars.open: must be an array', 'S3CRET')
        throwsMsg(assert, () => flipBars(mk({ high: undefined }), f), 'invalid bars.high: must be an array')
        for (let k of ['open', 'high', 'low', 'close']) {
            for (let bad of [null, undefined, NaN, '-', 'NP', 0, -1, Infinity, 'S3CRET', true, {}]) {
                throwsMsg(assert, () => flipBars(mk({ [k]: b[k].map((v, i) => (i === 3 ? bad : v)) }), f), `invalid bars.${k}[3]: must be a positive number`, 'S3CRET')
            }
        }
        for (let k of ['open', 'high', 'low', 'close']) {
            throwsMsg(assert, () => flipBars(mk({ [k]: b[k].slice(1) }), f), 'invalid bars: must be an object { open, high, low, close } of arrays with the same length')
        }
        throwsMsg(assert, () => flipBars(mk({ high: b.high.map((v, i) => (i === 4 ? b.low[4] / 2 : v)) }), f), 'invalid bars.high[4]: must be greater than or equal to bars.low[4]')
        //flags(第 0 格之旗標雖忽略, 仍須為 0 / 1)
        throwsMsg(assert, () => flipBars(b, f.slice(1)), 'invalid flags: must be an array with the same length as bars.close')
        throwsMsg(assert, () => flipBars(b, f.map((v, i) => (i === 6 ? 2 : v))), 'invalid flags[6]: must be 0 or 1')
        throwsMsg(assert, () => flipBars(b, f.map((v, i) => (i === 0 ? 2 : v))), 'invalid flags[0]: must be 0 or 1')
        throwsMsg(assert, () => flipBars(b, f.map((v, i) => (i === 6 ? 'S3CRET' : v))), 'invalid flags[6]: must be 0 or 1', 'S3CRET')
        throwsMsg(assert, () => flipBars(b, 'S3CRET'), 'invalid flags: must be an array', 'S3CRET')
        throwsMsg(assert, () => flipBars(b), 'invalid flags: must be an array')
        //數字字串、型別陣列可; 輸入不被改動
        let keep = JSON.stringify(b)
        let ff = flagsOf(10, 1)
        let want = flipBars(b, ff)
        let str = { open: b.open.map(String), high: b.high.map((v) => ` ${v} `), low: b.low.map(String), close: b.close.map(String), volume: b.volume.map(String), takerBuy: b.takerBuy.map(String) }
        let got = flipBars(str, ff.map(String))
        for (let k of Object.keys(want)) {
            assert.ok(sameArr(got[k], want[k]), k)
        }
        let typed = flipBars({ open: Float64Array.from(b.open), high: Float64Array.from(b.high), low: Float64Array.from(b.low), close: Float64Array.from(b.close) }, Uint8Array.from(ff))
        assert.ok(sameArr(typed.close, want.close) && Array.isArray(typed.close))
        assert.strictEqual(JSON.stringify(b), keep)
    })

    it('R2g2 成交量與主動買量: 非有效數字為缺值(保留位置, 用到者為 NaN); 負值拒收; 主動買量超過成交量拒收; 給主動買量須給成交量; 長度須相同', function() {
        //規格: 值域類序列(非負)之缺值為 NaN、有效數字超出值域即拋錯(規則帳本 C1); 缺值不影響價格欄之重建
        let b = ohlcv(10, 61)
        let f = flagsOf(10, 1)
        let mk = (o) => ({ ...b, ...o })
        let want = flipBars(b, f)
        let kFlip = f.findIndex((v, i) => i >= 1 && v === 1)
        let kKeep = f.findIndex((v, i) => i >= 1 && v === 0)
        assert.ok(kFlip > 0 && kKeep > 0)
        for (let bad of [null, undefined, NaN, '-', 'NP', '', Infinity, -Infinity, true, {}]) {
            //成交量缺: 該根之成交量為 NaN; 反號之根之主動買量不可算(NaN), 不反號之根保留原值
            let v = flipBars(mk({ volume: b.volume.map((x, i) => (i === kFlip || i === kKeep ? bad : x)) }), f)
            assert.ok(Number.isNaN(v.volume[kFlip]) && Number.isNaN(v.volume[kKeep]), String(bad))
            assert.ok(Number.isNaN(v.takerBuy[kFlip]), String(bad))
            assert.strictEqual(v.takerBuy[kKeep], b.takerBuy[kKeep])
            assert.ok(sameArr(v.close, want.close))
            //主動買量缺: 該根之主動買量為 NaN, 其餘不變
            let t = flipBars(mk({ takerBuy: b.takerBuy.map((x, i) => (i === kFlip || i === kKeep ? bad : x)) }), f)
            assert.ok(Number.isNaN(t.takerBuy[kFlip]) && Number.isNaN(t.takerBuy[kKeep]), String(bad))
            assert.ok(sameArr(t.volume, b.volume))
            for (let i = 0; i < 10; i++) {
                if (i !== kFlip && i !== kKeep) {
                    assert.strictEqual(t.takerBuy[i], want.takerBuy[i])
                }
            }
        }
        throwsMsg(assert, () => flipBars(mk({ volume: b.volume.map((v, i) => (i === 2 ? -1 : v)) }), f), 'invalid bars.volume[2]: must be a non-negative number or a missing value')
        throwsMsg(assert, () => flipBars(mk({ takerBuy: b.takerBuy.map((v, i) => (i === 7 ? '-2' : v)) }), f), 'invalid bars.takerBuy[7]: must be a non-negative number or a missing value')
        throwsMsg(assert, () => flipBars(mk({ volume: b.volume.slice(1) }), f), 'invalid bars.volume: must be an array with the same length as bars.close')
        throwsMsg(assert, () => flipBars(mk({ takerBuy: b.takerBuy.slice(1) }), f), 'invalid bars.takerBuy: must be an array with the same length as bars.close')
        throwsMsg(assert, () => flipBars(mk({ takerBuy: 'S3CRET' }), f), 'invalid bars.takerBuy: must be an array', 'S3CRET')
        throwsMsg(assert, () => flipBars(mk({ takerBuy: b.takerBuy.map((v, i) => (i === 5 ? b.volume[5] + 1 : v)) }), f), 'invalid bars.takerBuy[5]: must be less than or equal to bars.volume[5]')
        throwsMsg(assert, () => flipBars({ open: b.open, high: b.high, low: b.low, close: b.close, takerBuy: b.takerBuy }, f), 'invalid bars.volume: must be given together with bars.takerBuy')
        //邊界(含等號)為有效: 高 = 低之根、成交量為 0、主動買量為 0 或等於成交量; -0 視為 0, 不輸出 −0
        let e = { open: [10, 10, 10], high: [10, 10, 10], low: [10, 10, 10], close: [10, 10, 10], volume: [-0, 5, 5], takerBuy: [-0, 0, 5] }
        let er = flipBars(e, [0, 1, 1])
        assert.deepStrictEqual(er.takerBuy, [0, 5, 0])
        assert.deepStrictEqual(er.volume, [0, 5, 5])
        assert.ok(sameArr(er.close, [10, 10, 10]))
    })

    it('R2h 保漂移: 窮舉第 1 根起之全部旗標組合, 每根之對數報酬之平均 = μ、首尾總漲跌之平均 = 原序列之總漲跌; 互補之兩組旗標之總漲跌之和 = 原值之 2 倍', function() {
        //規格: 各根以機率 1/2 獨立反號 ⇒ 每根報酬之期望 = μ(漂移保留)。以窮舉(全部組合等機率)取期望, 不依賴亂數
        let n = 9
        let b = ohlcv(n, 71, 0.02)
        let mu = muOf(b.close)
        let total = Math.log(b.close[n - 1] / b.close[0])
        let avg = (optMu) => {
            let ret = new Array(n).fill(0)
            let tot = 0
            let M = 1 << (n - 1)
            for (let m = 0; m < M; m++) {
                let f = Array.from({ length: n }, (_, t) => (t === 0 ? 0 : (m >> (t - 1)) & 1))
                let r = flipBars(b, f, optMu)
                for (let t = 1; t < n; t++) {
                    ret[t] += Math.log(r.close[t] / r.close[t - 1]) / M
                }
                tot += Math.log(r.close[n - 1] / r.close[0]) / M
            }
            return { ret, tot }
        }
        //前提(鑑別): μ 明顯非 0, 且各根之原報酬不等於 μ
        assert.ok(mu > 0.005 && b.close.slice(1).every((c, i) => Math.abs(Math.log(c / b.close[i]) - mu) > 1e-5))
        let a = avg(undefined)
        for (let t = 1; t < n; t++) {
            assert.ok(near(a.ret[t], mu, 1e-12), `${t} ${a.ret[t]} ${mu}`)
        }
        assert.ok(near(a.tot, total, 1e-11))
        //負對照: μ = 0(只改號)之平均為 0, 不保漂移
        let z = avg({ mu: 0 })
        assert.ok(near(z.tot, 0, 1e-11) && Math.abs(z.tot - total) > 0.03)
        //長序列之互補旗標
        let c = ohlcv(250, 73, 0.002)
        let f = flagsOf(250, 2)
        let g = f.map((v) => 1 - v)
        let tf = flipBars(c, f).close[249]
        let tg = flipBars(c, g).close[249]
        let whole = Math.log(c.close[249] / c.close[0])
        assert.ok(near(Math.log(tf / c.close[0]) + Math.log(tg / c.close[0]), 2 * whole, 1e-9))
        assert.ok(Math.abs(Math.log(tf / tg)) > 1e-3)
    })

    it('R2i 同步: 同一份旗標交給不同之標的, 反號之根相同', function() {
        //規格: 多個標的共用同一份旗標時, 同一時刻同時反號
        let b = ohlcv(250, 71, 0.002)
        let b2 = ohlcv(250, 72, -0.001)
        let f = flagsOf(250, 6)
        let flipped = (bb) => {
            let r = flipBars(bb, f)
            let mu = muOf(bb.close)
            return bb.close.map((_, t) => {
                if (t === 0) {
                    return 0
                }
                let rt = Math.log(bb.close[t] / bb.close[t - 1])
                let rn = Math.log(r.close[t] / r.close[t - 1])
                return near(rn, 2 * mu - rt, 1e-9) && !near(rn, rt, 1e-7) ? 1 : 0
            })
        }
        assert.deepStrictEqual(flipped(b).slice(1), f.slice(1))
        assert.deepStrictEqual(flipped(b2).slice(1), f.slice(1))
    })

    it('R1a flipFlags: 長度 n 之 0 / 1(n 數字字串可、0 ⇒ 空); 同種子同結果、不同種子不同; 預設種子 1; n 不同之結果之前段相同; 種子之數字字串與數值同結果', function() {
        //規格: 各根獨立以機率 1/2 為 1; 同種子可重現; 依序逐根取一個亂數(第 0 根亦取)
        let f = flipFlags(300, { seed: 7 })
        assert.ok(Array.isArray(f) && f.length === 300 && f.every((v) => v === 0 || v === 1))
        assert.ok(sameArr(f, flipFlags(300, { seed: 7 })))
        assert.ok(!sameArr(f, flipFlags(300, { seed: 8 })))
        assert.ok(sameArr(flipFlags(300), flipFlags(300, { seed: 1 })))
        assert.ok(!sameArr(flipFlags(300), flipFlags(300, { seed: 0 })))
        //數字字串轉為數值後使用(不以字串交給亂數源: 其對字串另取雜湊)
        assert.ok(sameArr(flipFlags('300', { seed: '7' }), f))
        //前提(鑑別): 亂數源對字串 '7' 之序列與數值 7 不同
        let hashed = pseudoRandom('7', true)
        assert.ok(!sameArr(Array.from({ length: 300 }, () => (hashed() < 0.5 ? 1 : 0)), f))
        assert.ok(sameArr(flipFlags(120, { seed: 7 }), f.slice(0, 120)))
        assert.ok(sameArr(flipFlags(1000, { seed: 7 }).slice(0, 300), f))
        assert.deepStrictEqual(flipFlags(0), [])
        assert.strictEqual(flipFlags(5, { seed: 4294967295 }).length, 5)
    })

    it('R1b 亂數源為 MT19937: seed 5489 之前 10 個與第 10000 個旗標依公開之已知輸出換算; 與獨立之參考解前 20000 個相同(各種種子); 即 wsemi pseudoRandom(seed, true) 之 u < 0.5', function() {
        //規格: 亂數源為 wsemi pseudoRandom(seed, true)(MT19937)
        //mt19937ar 以 init_genrand(5489) 之前 10 個 32 位元輸出, 與 C++ 標準所載第 10000 個輸出 4123659995
        let known = [3499211612, 581869302, 3890346734, 3586334585, 545404204, 4161255391, 3922919429, 949333985, 2715962298, 1323567403]
        let f = flipFlags(10000, { seed: 5489 })
        assert.deepStrictEqual(f.slice(0, 10), known.map((v) => (v < 2147483648 ? 1 : 0)))
        let g = mtRef(5489)
        let seq = Array.from({ length: 10000 }, () => g())
        assert.deepStrictEqual(seq.slice(0, 10), known)
        assert.strictEqual(seq[9999], 4123659995)
        assert.strictEqual(f[9999], 4123659995 < 2147483648 ? 1 : 0)
        //長序列(超過舊缺陷之週期化起點約 12050 個)與參考解逐位相同
        for (let seed of [0, 1, 7, 5489, 4294967295]) {
            assert.ok(sameArr(flipFlags(20000, { seed }), bitsOf(mtRef(seed), 20000)), `seed ${seed}`)
            let w = pseudoRandom(seed, true)
            assert.ok(sameArr(flipFlags(500, { seed }), Array.from({ length: 500 }, () => (w() < 0.5 ? 1 : 0))), `wsemi ${seed}`)
        }
    })

    it('R1c opt.rng: 依序取 n 次, < 0.5 為 1(恰 0.5 為 0); opt.seed 與 opt.rng 擇一; 種子與亂數函數之檢測(給了而無效即拒; 訊息不含輸入值); opt 非一般物件即拒; n 之檢測', function() {
        //規格: opt.seed 與 opt.rng 為決定可重現性之嚴格鍵(同 w-statistic makeShifts); 種子為 0 ~ 4294967295 之整數
        let u = [0.1, 0.9, 0.5, 0.49999999999999994, 0, 0.9999999999999999]
        let k = 0
        assert.deepStrictEqual(flipFlags(6, { rng: () => u[k++] }), [1, 0, 0, 1, 1, 0])
        assert.strictEqual(k, 6)
        k = 0
        assert.deepStrictEqual(flipFlags(0, { rng: () => u[k++] }), [])
        assert.strictEqual(k, 0)
        throwsMsg(assert, () => flipFlags(3, { seed: 1, rng: () => 0.1 }), 'invalid opt.rng: must be omitted when opt.seed is given')
        for (let bad of [-1, 1.5, 4294967296, 'S3CRET', '1.5', NaN, Infinity, true, {}, [1], () => 1]) {
            throwsMsg(assert, () => flipFlags(3, { seed: bad }), 'invalid opt.seed: must be an integer from 0 to 4294967295', 'S3CRET')
        }
        for (let bad of ['S3CRET', 5, {}, [], true]) {
            throwsMsg(assert, () => flipFlags(3, { rng: bad }), 'invalid opt.rng: must be a function', 'S3CRET')
        }
        for (let bad of [[], 'S3CRET', 5, () => 1, new Map()]) {
            throwsMsg(assert, () => flipFlags(3, bad), 'invalid opt: must be a readable object', 'S3CRET')
        }
        assert.ok(sameArr(flipFlags(10, null), flipFlags(10)) && sameArr(flipFlags(10, { seed: null, rng: undefined }), flipFlags(10)))
        throwsMsg(assert, () => flipFlags(-1), 'invalid n: must be a non-negative integer')
        throwsMsg(assert, () => flipFlags(2.5), 'invalid n: must be a non-negative integer')
        throwsMsg(assert, () => flipFlags('S3CRET'), 'invalid n: must be a non-negative integer', 'S3CRET')
        throwsMsg(assert, () => flipFlags(), 'invalid n: must be a non-negative integer')
    })

    it('R1d opt.rng 之回傳值逐一檢查: 非 [0, 1) 之數或拋錯皆以固定訊息拒絕(中途亦同); 回傳拒絕中之 Promise 不留下未處理之拒絕', async function() {
        //規格: opt.rng 回傳 [0, 1) 之數, 回傳值逐一檢查; 無效即拋固定訊息(V19、V20)
        let MSG = 'invalid opt.rng: must be a function that returns numbers within [0, 1)'
        let p = Proxy.revocable({}, {})
        p.revoke()
        for (let bad of [1, 1.5, -0.1, -1e-300, NaN, Infinity, -Infinity, '0.1', 'S3CRET', null, undefined, true, {}, [0.1], 1n, Symbol('S3CRET'), Number, p.proxy]) {
            //第 1、2 次有效, 第 3 次無效
            let k = 0
            let rng = () => {
                k++
                return k < 3 ? 0.25 : bad
            }
            throwsMsg(assert, () => flipFlags(5, { rng }), MSG, 'S3CRET')
            assert.ok(k === 3, String(typeof bad))
        }
        let thrower = () => {
            throw new Error('S3CRET')
        }
        throwsMsg(assert, () => flipFlags(3, { rng: thrower }), MSG, 'S3CRET')
        let got = []
        let on = (reason) => got.push(reason)
        process.on('unhandledRejection', on)
        try {
            throwsMsg(assert, () => flipFlags(3, { rng: () => Promise.reject(new Error('S3CRET')) }), MSG, 'S3CRET')
            throwsMsg(assert, () => flipFlags(3, { rng: async () => 0.1 }), MSG)
            await new Promise((resolve) => setImmediate(resolve))
            await new Promise((resolve) => setImmediate(resolve))
        }
        finally {
            process.off('unhandledRejection', on)
        }
        assert.strictEqual(got.length, 0)
    })

    it('R1e 旗標之統計(固定種子): 1 之比例、遊程數、自相關皆於隨機之範圍內; 對有偏之亂數(48% 為 1)、交錯之亂數(0101…)測得出', function() {
        //規格: 各根獨立以機率 1/2 為 1
        let N = 100000
        for (let seed of [1, 2, 7, 123, 5489]) {
            let s = flagStat(flipFlags(N, { seed }))
            assert.ok(Math.abs(s.zMono) < 4.5 && Math.abs(s.zRuns) < 4.5 && s.maxAc < 4.5, `seed ${seed} ${JSON.stringify(s)}`)
        }
        //負對照: 此粗查有檢出力
        let k = 0
        let biased = flagStat(flipFlags(N, { rng: () => (k++ % 100 < 48 ? 0.1 : 0.9) }))
        assert.ok(Math.abs(biased.zMono) > 4.5, JSON.stringify(biased))
        let j = 0
        let alt = flagStat(flipFlags(N, { rng: () => (j++ % 2 === 0 ? 0.1 : 0.9) }))
        assert.ok(Math.abs(alt.zRuns) > 4.5 && alt.maxAc > 4.5, JSON.stringify(alt))
    })

    it('R2j flipFlags 與 flipBars 之組合: 反號之根恰為旗標為 1 之根(第 1 根起); 同種子同結果; 400 個種子之重抽保漂移(μ = 0 之對照不保)', function() {
        //規格: flipFlags 供 flipBars 用; 各根以機率 1/2 反號 ⇒ 漂移保留
        let b = ohlcv(250, 71, 0.002)
        let mu = muOf(b.close)
        let total = Math.log(b.close[249] / b.close[0])
        let f = flipFlags(250, { seed: 77 })
        let r = flipBars(b, f)
        for (let t = 1; t < 250; t++) {
            let rt = Math.log(b.close[t] / b.close[t - 1])
            let rn = Math.log(r.close[t] / r.close[t - 1])
            assert.ok(near(rn, f[t] === 1 ? 2 * mu - rt : rt, 1e-9), `${t}`)
        }
        assert.ok(f.slice(1).includes(1) && f.slice(1).includes(0))
        let again = flipBars(b, flipFlags(250, { seed: 77 }))
        assert.ok(sameArr(again.close, r.close) && sameArr(again.takerBuy, r.takerBuy))
        let tots = []
        let tots0 = []
        for (let s = 0; s < 400; s++) {
            let ff = flipFlags(250, { seed: 1000 + s })
            tots.push(Math.log(flipBars(b, ff).close[249] / b.close[0]))
            tots0.push(Math.log(flipBars(b, ff, { mu: 0 }).close[249] / b.close[0]))
        }
        let mean = (a) => a.reduce((x, y) => x + y, 0) / a.length
        let se = (a) => Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) * (y - mean(a)), 0) / (a.length - 1)) / Math.sqrt(a.length)
        assert.ok(Math.abs(mean(tots) - total) < 4 * se(tots), `${mean(tots)} ${total} ${se(tots)}`)
        assert.ok(Math.abs(mean(tots0) - total) > 4 * se(tots0), `μ = 0 之對照: ${mean(tots0)} ${total} ${se(tots0)}`)
    })

})
