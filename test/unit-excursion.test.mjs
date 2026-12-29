import assert from 'assert/strict'
import pseudoRandom from 'wsemi/src/pseudoRandom.mjs'
import fitExcursion from '../src/fitExcursion.mjs'
import estimateExcursion from '../src/estimateExcursion.mjs'
import driftMove from '../src/driftMove.mjs'
import touchReward from '../src/touchReward.mjs'
import { sameDeep, throwsMsg } from './tools/synth.mjs'
import { refExcursion } from './tools/refExcursion.mjs'


//規格出處: 規則帳本 E6(fitExcursion)、E7(estimateExcursion)、C1(輸入之檢測)、C2(因果)與 src/fitExcursion.mjs、src/estimateExcursion.mjs 之 JSDoc


let SECRET = 'S3CRET-excursion'
let FEW = 'invalid data: must be data with at least 1 / (the smallest of probs) usable bars'
let P4 = [0.5, 0.2, 0.1, 0.05]
//Z4, 標準常態之第 (1 − p ÷ 2) 分位(p 同 P4; 常用數表之值)
let Z4 = [0.67449, 1.28155, 1.64485, 1.95996]

//thrower, 讀取即拋錯之存取器(其訊息不得外洩)
let thrower = () => {
    throw new Error(SECRET)
}

//near, 相差在 tol(絕對; 期望值之絕對值大於 1 者為相對)之內
let near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} 應為 ${b}(容差 ${tol})`)

//walk, 無漂移之價格: 每根由 steps 小步(常態)組成, 高低取各小步之極值; level(i) 為第 i 根之波動; vol[i] 為第 i + 1 根者(視為已知)
let walk = (n, seed, { level = () => 0.02, steps = 8, start = 100 } = {}) => {
    let rnd = pseudoRandom(seed, true)
    let gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())
    let y = Math.log(start)
    let b = { high: [], low: [], close: [], vol: [] }
    for (let i = 0; i < n; i++) {
        let path = Array.from({ length: steps }, () => (y += level(i) / Math.sqrt(steps) * gauss()))
        b.high.push(Math.exp(Math.max(...path)))
        b.low.push(Math.exp(Math.min(...path)))
        b.close.push(Math.exp(y))
        b.vol.push(level(i + 1))
    }
    return b
}

//item, 一個元素(預設整條); put, 改動一欄之一根
let item = (b, horizon, lo = 0, hi = b.close.length) => ({ ...b, horizon, lo, hi })
let put = (b, key, i, v) => ({ ...b, [key]: b[key].map((x, j) => (j === i ? v : x)) })

//sameAsRef, 與獨立參考解逐值相符(根數相同, 倍數之差在其容差內)
let sameAsRef = (items, probs) => {
    let m = fitExcursion(items, probs)
    let r = refExcursion(items, probs)
    assert.equal(m.count, r.count)
    for (let key of ['up', 'down']) {
        m[key].forEach((v, k) => near(v, r[key][k], r.tol))
    }
    return m
}

//hit, 第 lo ~ hi − 1 根內實際到達推估距離之比例(上、下)
let hit = (model, b, h, lo, hi) => {
    let n = 0
    let out = { up: model.probs.map(() => 0), down: model.probs.map(() => 0) }
    for (let i = lo; i + h < hi; i++) {
        let r = estimateExcursion(model, b.vol[i], h)
        let top = Math.max(...b.high.slice(i + 1, i + 1 + h))
        let bot = Math.min(...b.low.slice(i + 1, i + 1 + h))
        n++
        r.up.forEach((d, k) => (out.up[k] += top >= b.close[i] * (1 + d) ? 1 : 0))
        r.down.forEach((d, k) => (out.down[k] += bot <= b.close[i] * (1 - d) ? 1 : 0))
    }
    return { up: out.up.map((v) => v / n), down: out.down.map((v) => v / n) }
}

//rising, 只漲不跌且每根之低皆高於前一根之收(跳空); falling, 其倒數(只跌不漲)
let rising = (n) => {
    let close = Array.from({ length: n }, (_, i) => 100 * 1.01 ** i)
    return { close, high: close.map((c) => c * 1.002), low: close.map((c) => c * 0.999), vol: close.map(() => 0.01) }
}
let falling = (n) => {
    let b = rising(n)
    return { close: b.close.map((c) => 1e4 / c), high: b.low.map((c) => 1e4 / c), low: b.high.map((c) => 1e4 / c), vol: b.vol }
}


describe('unit-excursion', function() {

    it('E6a 倍數 = 其後最高、最低之對數距離 ÷ (每根波動 × √根數) 之第 (1 − 機會) 分位: 手算', function() {
        //收皆 100、波動 0.1: 第 k 根(k = 1 ~ 5)之高為 100 × e^(0.01k)、低為 100 × e^(−0.02k)
        let ks = [0, 1, 2, 3, 4, 5]
        let b = { close: ks.map(() => 100), high: ks.map((k) => 100 * Math.exp(0.01 * k)), low: ks.map((k) => 100 * Math.exp(-0.02 * k)), vol: ks.map(() => 0.1) }
        //horizon 1: 各根之倍數為 0.1k、0.2k(k = 1 ~ 5); 第 0.5、0.75、0.8 分位之位置為 2、3、3.2
        let m = fitExcursion([item(b, 1)], [0.5, 0.25, 0.2])
        assert.deepEqual(Object.keys(m), ['probs', 'up', 'down', 'count'])
        assert.deepEqual(m.probs, [0.5, 0.25, 0.2])
        assert.equal(m.count, 5)
        ;[0.3, 0.4, 0.42].forEach((v, k) => near(m.up[k], v))
        ;[0.6, 0.8, 0.84].forEach((v, k) => near(m.down[k], v))
        //horizon 4: 只有第 0、1 根可計, 其後最高為 k = 4、5 ⇒ 0.04 ÷ 0.2、0.05 ÷ 0.2; 中位數為兩者之平均
        let w = fitExcursion([item(b, 4)], [0.5])
        assert.equal(w.count, 2)
        near(w.up[0], 0.225)
        near(w.down[0], 0.45)
    })

    it('E6b 與獨立之參考解逐值相符: 多條序列且 horizon、起訖點不同; 高、低、收、波動各有缺值; 波動為 0', function() {
        let a = walk(400, 3, { level: (i) => 0.01 + 0.01 * (Math.floor(i / 50) % 3) })
        a.high[120] = null
        a.low[200] = 'x'
        a.close[60] = NaN
        a.vol[33] = undefined
        a.vol[34] = 0
        let b = walk(300, 4)
        let items = [item(a, 1, 5, 390), item(a, 7), item(b, 30, 20, 280)]
        let m = sameAsRef(items, P4)
        //不可計之根數手算: 第 1 條可計之範圍 384 根, 高、低缺值各使前 1 根、收與波動缺值、波動為 0 各使當根不計 ⇒ 379; 第 2 條 393 根扣 7 + 7 + 3 ⇒ 376; 第 3 條 230 根
        assert.equal(m.count, 379 + 376 + 230)
        //各條各自定式亦相符, 且與合併者不同(合併確有作用)
        let own = items.map((x) => sameAsRef([x], P4))
        assert.ok(own.every((v) => !sameDeep(v.up, m.up)))
        //收盤之量級為 1e-6 與 1e9 者, 與量級為 100 者相差在捨入之內
        for (let c of [1e-8, 1e7]) {
            let big = { ...b, high: b.high.map((v) => v * c), low: b.low.map((v) => v * c), close: b.close.map((v) => v * c) }
            let s = sameAsRef([item(big, 5)], P4)
            fitExcursion([item(b, 5)], P4).up.forEach((v, k) => near(s.up[k], v, 1e-12))
        }
    })

    it('E6c 其後皆未越過現價之一側為 0, 不為負; 收盤落在高低之外者只看高與低', function() {
        let up = fitExcursion([item(rising(30), 3)], [0.5, 0.1])
        assert.deepEqual(up.down, [0, 0])
        up.up.forEach((v) => near(v, Math.log(1.01 ** 3 * 1.002) / 0.01 / Math.sqrt(3), 1e-11))
        let dn = fitExcursion([item(falling(30), 3)], [0.5, 0.1])
        assert.deepEqual(dn.up, [0, 0])
        dn.down.forEach((v, k) => near(v, up.up[k], 1e-11))
        //第 2 根之收高於其高、第 3 根之收低於其低: 前一根之倍數仍依高、低(不依收), 該根自身以其收為現價
        let b = { close: [100, 100, 130, 80, 100], high: [101, 102, 110, 105, 104], low: [99, 98, 97, 90, 95], vol: [0.1, 0.1, 0.1, 0.1, 0.1] }
        let one = (lo) => fitExcursion([item(b, 1, lo, lo + 3)], [0.5]) //只計第 lo、lo + 1 根, 中位數為兩者之平均
        near(one(1).up[0], (Math.log(1.1) + 0) / 0.2)
        near(one(1).down[0], (Math.log(100 / 97) + Math.log(130 / 90)) / 0.2)
        near(one(2).up[0], (0 + Math.log(104 / 80)) / 0.2)
        near(one(2).down[0], (Math.log(130 / 90) + 0) / 0.2)
        sameAsRef([item(b, 1)], [0.5])
    })

    it('E6d(C2) 終點及其以後之高、低、收、波動不影響結果; 第 k 根及其以後之波動不影響第 k 根以前之倍數', function() {
        let b = walk(200, 5)
        let probs = [0.5, 0.01]
        let base = fitExcursion([item(b, 5, 10, 150)], probs)
        assert.equal(base.count, 135)
        //from, 自第 k 根起逐根改為不同之值(每 7 根一個缺值); 高低同倍放大故仍高 >= 低
        let from = (key, k) => b[key].map((v, i) => (i < k ? v : (i % 7 === 0 ? NaN : v * (2 + i % 5))))
        let far = Object.fromEntries(Object.keys(b).map((key) => [key, from(key, 150)]))
        assert.ok(sameDeep(fitExcursion([item(far, 5, 10, 150)], probs), base))
        //起點以前之根不計
        let old = { ...b, close: b.close.map((v, i) => (i < 10 ? v * 5 : v)), vol: b.vol.map((v, i) => (i < 10 ? 1e-5 : v)) }
        assert.ok(sameDeep(fitExcursion([item(old, 5, 10, 150)], probs), base))
        //終點前一根之高、低有影響(各改為極端值)
        assert.ok(fitExcursion([item(put(b, 'high', 149, 1e4), 5, 10, 150)], probs).up[1] > base.up[1])
        assert.ok(fitExcursion([item(put(b, 'low', 149, 1), 5, 10, 150)], probs).down[1] > base.down[1])
        //波動: 終點取 k + horizon 者只計第 k 根以前; 第 k 根起之波動(仍在終點之前)全改而結果逐位相同, 改第 k − 1 根者不同
        let part = fitExcursion([item(b, 5, 0, 105)], probs)
        assert.equal(part.count, 100)
        assert.ok(sameDeep(fitExcursion([item({ ...b, vol: from('vol', 100) }, 5, 0, 105)], probs), part))
        assert.ok(!sameDeep(fitExcursion([item(put(b, 'vol', 99, 1e-4), 5, 0, 105)], probs), part))
    })

    it('E6e 倍數與價格、波動之單位無關: 價格放大 2 之冪者逐位相同; 波動放大 4 倍者倍數為 1/4, 代回之距離不變', function() {
        let b = walk(300, 6)
        let m = fitExcursion([item(b, 4)], P4)
        let big = { ...b, high: b.high.map((v) => v * 1024), low: b.low.map((v) => v * 1024), close: b.close.map((v) => v * 1024) }
        assert.ok(sameDeep(fitExcursion([item(big, 4)], P4), m))
        let w = fitExcursion([item({ ...b, vol: b.vol.map((v) => v * 4) }, 4)], P4)
        assert.deepEqual(w.up.map((v) => v * 4), m.up)
        assert.ok(sameDeep(estimateExcursion(w, 0.08, 4).down, estimateExcursion(m, 0.02, 4).down))
    })

    it('E6f 無漂移、波動固定之合成序列: 倍數與標準常態之第 (1 − 機會 ÷ 2) 分位相符; 每根之步數愈少、根數愈少者愈低', function() {
        //離散觀察使極值偏低: 每段共 K 步者, 倍數約低 0.5826 ÷ √K(Broadie–Glasserman–Kou 之連續性修正)
        //抽樣誤差: 彼此不重疊之段數為 n ÷ h, 分位之標準誤 = √(p(1 − p) ÷ 段數) ÷ 密度, 密度為 2φ(z); 取 5 倍
        let n = 60000
        let gapOf = (steps, h, k) => {
            let dens = 2 * Math.exp(-(Z4[k] ** 2) / 2) / Math.sqrt(2 * Math.PI)
            return [0.5826 / Math.sqrt(steps * h), 5 * Math.sqrt(P4[k] * (1 - P4[k]) / (n / h)) / dens]
        }
        let b = walk(n, 7, { level: () => 0.01, steps: 32 })
        for (let h of [4, 16]) {
            let m = fitExcursion([item(b, h)], P4)
            Z4.forEach((z, k) => {
                let [bias, err] = gapOf(32, h, k)
                for (let v of [m.up[k], m.down[k]]) {
                    assert.ok(Math.abs(v - (z - bias)) <= err, `horizon ${h}: ${v} 應為 ${z - bias} ± ${err}`)
                }
            })
        }
        //以收盤代入高低(每根 1 步): horizon 1 時約半數之根為 0 ⇒ 0.5 之倍數近於 0; horizon 40 時約低一成
        let only = { ...b, high: b.close, low: b.close }
        let one = fitExcursion([item(only, 1)], [0.5])
        assert.ok(one.up[0] < 0.03 && one.down[0] < 0.03, `${one.up[0]}、${one.down[0]}`)
        let mid = fitExcursion([item(only, 40)], [0.5])
        let full = fitExcursion([item(b, 40)], [0.5])
        for (let key of ['up', 'down']) {
            let q = mid[key][0] / full[key][0]
            assert.ok(q > 0.82 && q < 0.95, `${q}`)
        }
    })

    it('E6g 前段定倍數, 用於時間上不重疊之後段(波動高低交替): 到達之比例與所稱之機會相符; 距離不隨波動調整者, 低波動時明顯偏少、高波動時明顯偏多', function() {
        let level = (i) => (Math.floor(i / 500) % 2 === 0 ? 0.01 : 0.03)
        let b = walk(60000, 8, { level })
        let h = 5
        let m = fitExcursion([item(b, h, 0, 30000)], P4)
        let r = hit(m, b, h, 30000, 60000)
        //容差: 兩段各約 30000 ÷ h 個不重疊之段, 比例之差之標準誤 = √(2 × p(1 − p) ÷ 段數), 取 5 倍
        P4.forEach((p, k) => {
            let err = 5 * Math.sqrt(2 * p * (1 - p) / (30000 / h))
            assert.ok(Math.abs(r.up[k] - p) <= err && Math.abs(r.down[k] - p) <= err, `${r.up[k]}、${r.down[k]} 應為 ${p} ± ${err}`)
        })
        //對照: 波動一律當成同一值(距離固定), 分波動低(30000 ~ 30499)、高(30500 ~ 30999)各看機會 0.2 者
        let same = { ...b, vol: b.vol.map(() => 0.02) }
        let fixed = fitExcursion([item(same, h, 0, 30000)], P4)
        assert.ok(hit(fixed, same, h, 30000, 30500).up[1] < 0.1 && hit(fixed, same, h, 30500, 31000).up[1] > 0.3)
        assert.ok(hit(m, b, h, 30000, 30500).up[1] > 0.1 && hit(m, b, h, 30500, 31000).up[1] < 0.3)
    })

    it('E6h 計入之根數恰為 1 ÷ 最小之機會者可定(含乘積捨入為小於 1 者), 少一根者拋錯; 無可計之根者拋錯', function() {
        let b = walk(60, 9)
        assert.equal(fitExcursion([item(b, 1, 0, 21)], [0.5, 0.05]).count, 20)
        throwsMsg(assert, () => fitExcursion([item(b, 1, 0, 20)], [0.5, 0.05]), FEW)
        assert.ok(49 * (1 / 49) < 1) //前提
        assert.equal(fitExcursion([item(b, 1, 0, 50)], [1 / 49]).count, 49)
        throwsMsg(assert, () => fitExcursion([item(b, 1, 0, 49)], [1 / 49]), FEW)
        //容許之捨入恰為 4 × 2^-52: 只有 1 根時, 機會為 1 − 4 × 2^-52 者可定, 1 − 5 × 2^-52 者拋錯
        assert.equal(fitExcursion([item(b, 1, 0, 2)], [1 - 4 * Number.EPSILON]).count, 1)
        throwsMsg(assert, () => fitExcursion([item(b, 1, 0, 2)], [1 - 5 * Number.EPSILON]), FEW)
        throwsMsg(assert, () => fitExcursion([item({ ...b, vol: b.vol.map(() => 0) }, 1)], [0.5]), FEW)
        throwsMsg(assert, () => fitExcursion([item(b, 60)], [0.5]), FEW)
    })

    it('E6i 波動極小而倍數溢位者拋錯並帶索引, 只有一側溢位者亦然; 波動 × √根數溢位者照計(倍數為 0)', function() {
        let msg = (d, i) => `invalid data[${d}].vol[${i}]: must be large enough for the distance divided by it to be finite`
        let b = walk(30, 10)
        throwsMsg(assert, () => fitExcursion([item(b, 4), item(put(b, 'vol', 7, 1e-320), 4)], [0.5]), msg(1, 7))
        //只有向上、只有向下之一側溢位(另一側為 0)
        for (let x of [rising(30), falling(30)]) {
            throwsMsg(assert, () => fitExcursion([item(put(x, 'vol', 3, 1e-320), 3)], [0.5]), msg(0, 3))
        }
        //不在計入範圍之根不查
        assert.equal(fitExcursion([item(put(b, 'vol', 26, 1e-320), 4)], [0.5]).count, 26)
        let flat = fitExcursion([item({ ...b, vol: b.vol.map(() => 1.7e308) }, 4)], [0.5])
        assert.deepEqual([flat.count, flat.up, flat.down], [26, [0], [0]])
    })

    it('E6j 結果恆可交給 estimateExcursion(倍數依機會之次序不變小、皆為有限數), 經 JSON 往返者逐位相同: 極端離散之資料與密集之機會', function() {
        let rnd = pseudoRandom(11, true)
        for (let t = 0; t < 300; t++) {
            let n = 12 + Math.floor(rnd() * 40)
            let close = Array.from({ length: n }, () => 10 ** (rnd() * 12 - 6))
            let b = { close, high: close.map((c) => c * (1 + rnd())), low: close.map((c) => c * rnd() + 1e-300), vol: close.map(() => 10 ** (rnd() * 20 - 16)) }
            let probs = [...new Set(Array.from({ length: 60 }, () => (t % 2 ? 0.2 + rnd() * 0.79 : 0.5 + rnd() * 1e-14)))].sort((u, v) => v - u)
            let m = fitExcursion([item(b, 1 + t % 5)], probs)
            assert.ok([...m.up, ...m.down].every((v) => Number.isFinite(v) && v >= 0))
            let copy = JSON.parse(JSON.stringify(m))
            assert.ok(sameDeep(copy, m))
            assert.ok(sameDeep(estimateExcursion(copy, 0.03, 7), estimateExcursion(m, 0.03, 7)))
        }
    })

    it('E6k(C1) 無效之輸入: 固定訊息、帶名稱與索引、不含輸入值; 數字字串可; 不改動輸入', function() {
        let b = walk(20, 12)
        let bad = (o) => () => fitExcursion([item(b, 1), { ...item(b, 1), ...o }], [0.5])
        let at = (key, i, v) => bad({ [key]: put(b, key, i, v)[key] })
        let ps = (probs) => () => fitExcursion([item(b, 1)], probs)
        let gone = Proxy.revocable([], {})
        gone.revoke()
        let trap = Object.defineProperty(item(b, 1), 'vol', { get: thrower })
        let cases = [
            [() => fitExcursion(SECRET, [0.5]), 'invalid data: must be an array'],
            [() => fitExcursion(gone.proxy, [0.5]), 'invalid data: must be a readable array'],
            [() => fitExcursion([], [0.5]), 'invalid data: must be a non-empty array of { high, low, close, vol, horizon, lo, hi }'],
            [() => fitExcursion([item(b, 1), SECRET], [0.5]), 'invalid data[1]: must be an object { high, low, close, vol, horizon, lo, hi }'],
            [() => fitExcursion([trap], [0.5]), 'invalid data[0]: must be a readable object'],
            [bad({ close: SECRET }), 'invalid data[1].close: must be an array'],
            [bad({ high: SECRET }), 'invalid data[1].high: must be an array'],
            [bad({ low: undefined }), 'invalid data[1].low: must be an array'],
            [bad({ vol: 0.02 }), 'invalid data[1].vol: must be an array'],
            [bad({ high: b.high.slice(1) }), 'invalid data[1].high: must be an array with the same length as close'],
            [bad({ low: b.low.slice(1) }), 'invalid data[1].low: must be an array with the same length as close'],
            [bad({ vol: [...b.vol, 0.02] }), 'invalid data[1].vol: must be an array with the same length as close'],
            [at('close', 3, 0), 'invalid data[1].close[3]: must be a positive number or a missing value'],
            [at('high', 4, -1), 'invalid data[1].high[4]: must be a positive number or a missing value'],
            [at('low', 5, 0), 'invalid data[1].low[5]: must be a positive number or a missing value'],
            [at('vol', 6, -0.1), 'invalid data[1].vol[6]: must be a non-negative number or a missing value'],
            [at('high', 0, b.low[0] / 2), 'invalid data[1].high[0]: must be greater than or equal to data[1].low[0]'],
            [at('high', 7, b.low[7] / 2), 'invalid data[1].high[7]: must be greater than or equal to data[1].low[7]'],
            [bad({ horizon: 0 }), 'invalid data[1].horizon: must be a positive integer'],
            [bad({ horizon: undefined }), 'invalid data[1].horizon: must be a positive integer'],
            [bad({ lo: -1 }), 'invalid data[1].lo: must be a non-negative integer'],
            [bad({ hi: SECRET }), 'invalid data[1].hi: must be a non-negative integer'],
            [bad({ hi: -1 }), 'invalid data[1].hi: must be a non-negative integer'],
            [bad({ hi: 0 }), 'invalid data[1].hi: must be an integer with lo < hi <= the length of close'],
            [bad({ lo: 5, hi: 5 }), 'invalid data[1].hi: must be an integer with lo < hi <= the length of close'],
            [bad({ hi: 21 }), 'invalid data[1].hi: must be an integer with lo < hi <= the length of close'],
            [ps(SECRET), 'invalid probs: must be an array'],
            [ps([]), 'invalid probs: must be a non-empty array'],
            [ps([0]), 'invalid probs[0]: must be a number within (0, 1)'],
            [ps([1, 0.5]), 'invalid probs[0]: must be a number within (0, 1)'],
            [ps([0.5, SECRET]), 'invalid probs[1]: must be a number within (0, 1)'],
            [ps([0.5, 0.5]), 'invalid probs[1]: must be less than the previous element'],
            [ps([0.5, 0.2, 0.3]), 'invalid probs[2]: must be less than the previous element'],
        ]
        for (let [f, msg] of cases) {
            throwsMsg(assert, f, msg, SECRET)
        }
        //數字字串; 恰為整條之終點、高 = 低者可
        let text = { high: b.high.map(String), low: b.low.map(String), close: b.close.map(String), vol: b.vol.map(String), horizon: '1', lo: '0', hi: '20' }
        let keep = JSON.stringify(text)
        assert.ok(sameDeep(fitExcursion([text], ['0.5', '0.2']), fitExcursion([item(b, 1)], [0.5, 0.2])))
        assert.equal(JSON.stringify(text), keep)
        assert.equal(fitExcursion([item({ ...b, high: b.close, low: b.close }, 1)], [0.5]).count, 19)
    })

    it('E7a 距離為對現價之比例: 上 e^(倍數 × 波動 × √根數) − 1、下 1 − e^(−倍數 × 波動 × √根數): 手算; 只讀 probs、up、down', function() {
        let m = { probs: [0.5, 0.1], up: [0.5, 1.6], down: [0.6, 1.7], count: SECRET }
        let r = estimateExcursion(m, 0.02, 9)
        assert.deepEqual(Object.keys(r), ['probs', 'up', 'down'])
        assert.deepEqual(r.probs, [0.5, 0.1])
        //波動 × √根數 = 0.06
        ;[Math.exp(0.03) - 1, Math.exp(0.096) - 1].forEach((v, k) => near(r.up[k], v))
        ;[1 - Math.exp(-0.036), 1 - Math.exp(-0.102)].forEach((v, k) => near(r.down[k], v))
        assert.ok(sameDeep(estimateExcursion({ probs: ['0.5', '0.1'], up: ['0.5', '1.6'], down: ['0.6', '1.7'] }, '0.02', '9'), r))
        //距離極小者不失精度(相對)
        let tiny = estimateExcursion(m, 1e-12, 1)
        near(tiny.up[0] / 5e-13, 1)
        near(tiny.down[0] / 6e-13, 1)
    })

    it('E7b 極端之距離: 倍數為 0 者 0; 向下之對數距離逾約 37.4 者為 1; 向上者逾約 709.8 為 NaN, 其餘照給; touchReward、driftMove 對三者之反應同文件所載', function() {
        let at = (x) => estimateExcursion({ probs: [0.5, 0.1], up: [0, x], down: [0, x] }, 1, 1)
        assert.ok(sameDeep(at(37.4), { probs: [0.5, 0.1], up: [0, Math.expm1(37.4)], down: [0, 1 - 2 ** -53] }))
        assert.deepEqual(at(37.5).down, [0, 1])
        assert.ok(at(709.7).up[1] < Infinity)
        assert.ok(sameDeep(at(709.8), { probs: [0.5, 0.1], up: [0, NaN], down: [0, 1] }))
        //波動 × √根數本身溢位者, 倍數為 0 之距離仍為 0
        assert.ok(sameDeep(estimateExcursion({ probs: [0.5, 0.1], up: [0, 1], down: [0, 1] }, 1.7e308, 9), { probs: [0.5, 0.1], up: [0, NaN], down: [0, 1] }))
        //0: 兩函數皆拋錯; NaN: driftMove 拋錯、touchReward 視為缺值; 1: 皆不拋錯, 而看漲者碰不到止損、看跌者碰不到目標
        let bars = { close: [100, 60, 50], high: [100, 101, 70], low: [100, 1, 2] }
        let reward = (side, stop) => touchReward(bars, [side, side, side], [stop, stop, stop], 2, { multiples: [1] }).outcome[0][0]
        throwsMsg(assert, () => reward(1, 0), 'invalid stop[0]: must be a positive number or a missing value')
        throwsMsg(assert, () => driftMove(0.001, 0.02, 0), 'invalid stop: must be a positive number')
        throwsMsg(assert, () => driftMove(0.001, 0.02, NaN), 'invalid stop: must be a positive number')
        assert.ok(Number.isNaN(reward(1, NaN)))
        assert.deepEqual([reward(1, 1), reward(-1, 1), reward(1, 0.98), reward(-1, 0.98)], [0, 0, -1, 1])
        assert.ok(driftMove(0.001, 0.02, 1).reach.every((v) => v > 0 && v < 1))
    })

    it('E7c 模型之 up、down 依 probs 之次序不得變小(相等者可); 次序放反者拋錯並帶名稱與索引', function() {
        let m = { probs: [0.5, 0.2, 0.1], up: [0.5, 1.2, 1.2], down: [0, 0, 1.7] }
        assert.equal(estimateExcursion(m, 0.02, 9).up.length, 3)
        throwsMsg(assert, () => estimateExcursion({ ...m, up: [0.5, 1.2, 1.1] }, 0.02, 9), 'invalid model.up[2]: must be not less than the previous element')
        throwsMsg(assert, () => estimateExcursion({ ...m, down: [1.7, 1.2, 0.6] }, 0.02, 9), 'invalid model.down[1]: must be not less than the previous element')
        throwsMsg(assert, () => estimateExcursion({ probs: [0.1, 0.2, 0.5], up: [1.7, 1.2, 0.5], down: [1.7, 1.2, 0.5] }, 0.02, 9), 'invalid model.probs[1]: must be less than the previous element')
    })

    it('E7d(C1) 無效之模型、波動、根數: 固定訊息、帶名稱與索引、不含輸入值', function() {
        let m = { probs: [0.5, 0.1], up: [0.5, 1.6], down: [0.6, 1.7] }
        let trap = Object.defineProperty({ ...m }, 'up', { get: thrower })
        let by = (o, vol = 0.02, horizon = 9) => () => estimateExcursion({ ...m, ...o }, vol, horizon)
        let cases = [
            [() => estimateExcursion(SECRET, 0.02, 9), 'invalid model: must be an object { probs, up, down } (the result of fitExcursion)'],
            [() => estimateExcursion(trap, 0.02, 9), 'invalid model: must be a readable object'],
            [by({ probs: undefined }), 'invalid model.probs: must be an array'],
            [by({ probs: [] }), 'invalid model.probs: must be a non-empty array'],
            [by({ probs: [0.5, 0] }), 'invalid model.probs[1]: must be a number within (0, 1)'],
            [by({ up: SECRET }), 'invalid model.up: must be an array'],
            [by({ up: [0.5] }), 'invalid model.up: must be an array with the same length as model.probs'],
            [by({ up: [null, 1] }), 'invalid model.up[0]: must be a non-negative number'],
            [by({ down: [0.6, 1.7, 1.8] }), 'invalid model.down: must be an array with the same length as model.probs'],
            [by({ down: [-1, 1] }), 'invalid model.down[0]: must be a non-negative number'],
            [by({ down: [0.6, SECRET] }), 'invalid model.down[1]: must be a non-negative number'],
            [by({}, 0), 'invalid vol: must be a positive number'],
            [by({}, NaN), 'invalid vol: must be a positive number'],
            [by({}, SECRET), 'invalid vol: must be a positive number'],
            [by({}, 0.02, 0), 'invalid horizon: must be a positive integer'],
            [by({}, 0.02, 1.5), 'invalid horizon: must be a positive integer'],
            [by({}, 0.02, SECRET), 'invalid horizon: must be a positive integer'],
        ]
        for (let [f, msg] of cases) {
            throwsMsg(assert, f, msg, SECRET)
        }
    })

})
