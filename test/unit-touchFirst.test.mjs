import assert from 'assert'
import touchBalance from '../src/touchBalance.mjs'
import touchFirst from '../src/touchFirst.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { lcg, barsOf, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 G4(先觸及之短期目標)、G3(σ 與觸及之判定同 touchBalance)、C1(輸入之檢測)、C2(因果)與 src/touchFirst.mjs 之 JSDoc


//wideBars, 區間偶有極寬之 { high, low, close }(約 12% 之根於高低兩側各加 3% ~ 8% 之長影線, 其餘區間約 0.4% ~ 2.4%; 收之逐根變動約 ±1.5%): 其後一根兩側皆觸及 σ 者不罕見
let wideBars = (n, seed) => {
    let rnd = lcg(seed)
    let c = 100
    let close = []
    let high = []
    let low = []
    for (let i = 0; i < n; i++) {
        c *= 1 + (rnd() - 0.5) * 0.03
        let s = rnd() < 0.12 ? 0.03 + rnd() * 0.05 : 0
        close.push(c)
        high.push(c * (1 + 0.002 + rnd() * 0.01 + s))
        low.push(c * (1 - 0.002 - rnd() * 0.01 - s))
    }
    return { high, low, close }
}


//mk, 逐根 [高, 低, 收] ⇒ bars
let mk = (rows) => ({ high: rows.map((r) => r[0]), low: rows.map((r) => r[1]), close: rows.map((r) => r[2]) })

//oracle, 獨立之參考解: σ 取自 touchBalance 之 sigma(同源; touchBalance 之 σ 另由 unit-target G3a 驗), 依「其後第 1 至 H 根依序掃描、先觸及者」之定義逐根判定
let oracle = (b, H, W) => {
    let n = b.close.length
    let sg = touchBalance(b, 1, { volWindow: W }).sigma
    let out = new Array(n).fill(NaN)
    for (let i = 0; i < n; i++) {
        if (i + H > n - 1 || !(sg[i] > 0)) {
            continue
        }
        let res = NaN
        for (let j = 1; j <= H; j++) {
            let up = (b.high[i + j] - b.close[i]) / b.close[i] >= sg[i]
            let dn = (b.close[i] - b.low[i + j]) / b.close[i] >= sg[i]
            if (up || dn) {
                res = up && dn ? NaN : (up ? 1 : 0)
                break
            }
        }
        out[i] = res
    }
    return out
}


describe('unit-touchFirst', function() {

    it('G4a touchFirst: 其後第 1 至 H 根依序掃描, 先觸及上方 1、先觸及下方 0; 與獨立之參考解逐值相同(σ 同 touchBalance 之 sigma)', function() {
        //規格: 先有「(高 − 收_i) ÷ 收_i >= σ_i」者為 1、先有「(收_i − 低) ÷ 收_i >= σ_i」者為 0; σ 與 touchBalance 同源
        let seen = { 1: 0, 0: 0, nan: 0, order: 0 }
        for (let [seed, W] of [[77, 9], [78, 9], [79, 20], [80, 42]]) {
            let b = barsOf(500, seed)
            for (let H of [1, 2, 6, 18]) {
                let r = touchFirst(b, H, { volWindow: W })
                assert.ok(Array.isArray(r) && r.length === 500)
                assert.ok(sameArr(r, oracle(b, H, W)), `seed ${seed} H ${H}`)
                let tb = touchBalance(b, H, { volWindow: W })
                for (let i = 0; i < r.length; i++) {
                    if (r[i] === 1) {
                        seen[1]++
                    }
                    else if (r[i] === 0) {
                        seen[0]++
                    }
                    else {
                        seen.nan++
                    }
                    //前提(鑑別): 其後 H 根中兩側皆觸及、而先後決定結果者(以計根數代替先後者測得出)
                    if (H >= 2 && tb.up[i] > 0 && tb.down[i] > 0 && Number.isFinite(r[i])) {
                        seen.order++
                    }
                }
            }
        }
        assert.ok(seen[1] > 100 && seen[0] > 100 && seen.nan > 100 && seen.order > 20, JSON.stringify(seen))
    })

    it('G4b H = 1 時與 touchBalance 一致: 1 ⇔ 上 1 下 0、0 ⇔ 上 0 下 1、其餘(兩側皆觸及、皆未觸及、不可算)NaN', function() {
        //規格: 同根兩者皆觸及、皆未觸及為 NaN; σ 與 touchBalance 同源
        let b = wideBars(600, 31)
        let t = touchBalance(b, 1, { volWindow: 12 })
        let r = touchFirst(b, 1, { volWindow: 12 })
        let n1 = 0
        let n0 = 0
        let nb = 0
        for (let i = 0; i < r.length; i++) {
            let want = t.up[i] === 1 && t.down[i] === 0 ? 1 : (t.up[i] === 0 && t.down[i] === 1 ? 0 : NaN)
            assert.ok(Object.is(r[i], want), `i ${i}`)
            n1 += want === 1 ? 1 : 0
            n0 += want === 0 ? 1 : 0
            nb += t.up[i] === 1 && t.down[i] === 1 ? 1 : 0
        }
        //前提: 三類皆有(兩側皆觸及之根亦有)
        assert.ok(n1 > 20 && n0 > 20 && nb > 5, `${n1} ${n0} ${nb}`)
    })

    it('G4c 先後: 先上後下 ⇒ 1、先下後上 ⇒ 0(touchBalance 之 net 兩者同為 0, 故不得互代); 同一根兩者皆觸及 ⇒ NaN; 皆未觸及 ⇒ NaN', function() {
        //規格: σ_0 = 0.02(視窗 1); 第 0 根為基準根
        let base = [101, 99, 100]
        let upDn = mk([base, [102, 99.5, 100], [100.5, 97, 100]])
        let dnUp = mk([base, [100.5, 98, 100], [102.5, 99.5, 100]])
        assert.ok(sameArr(touchFirst(upDn, 2, { volWindow: 1 }), [1, NaN, NaN]))
        assert.ok(sameArr(touchFirst(dnUp, 2, { volWindow: 1 }), [0, NaN, NaN]))
        //前提: touchBalance 於此二例皆得上 1 / 2、下 1 / 2、net 0(分不出先後)
        for (let b of [upDn, dnUp]) {
            let t = touchBalance(b, 2, { volWindow: 1 })
            assert.deepStrictEqual([t.up[0], t.down[0], t.net[0]], [0.5, 0.5, 0])
        }
        //同一根兩者皆觸及(根內先後不可知)
        assert.ok(sameArr(touchFirst(mk([base, [102.5, 97.5, 100], [102.5, 97.5, 100]]), 2, { volWindow: 1 }), [NaN, NaN, NaN]))
        //後一根才觸及,第一根兩側皆觸及者於找到時即止(NaN),不看第二根
        assert.ok(sameArr(touchFirst(mk([base, [102.5, 97.5, 100], [102.5, 100, 100]]), 2, { volWindow: 1 }), [NaN, NaN, NaN]))
        //皆未觸及
        assert.ok(sameArr(touchFirst(mk([base, [100.5, 99.5, 100], [100.9, 99.1, 100]]), 2, { volWindow: 1 }), [NaN, NaN, NaN]))
    })

    it('G4d 期限: 只於其後第 1 至 H 根內觸及者算(第 H + 1 根才觸及 ⇒ NaN); 其後不足 H 根者 NaN(即使較早已觸及)', function() {
        //規格: 其後 1 ~ H 根; 其後不足 H 根為 NaN
        let rows = [[101, 99, 100], [100.5, 99.5, 100], [100.5, 99.5, 100], [103, 99.5, 100]]
        let b = mk(rows)
        //H = 2: i = 0 於第 3 根才觸及(第 H + 1 根)⇒ NaN; i = 1 於 j = 2 觸及 ⇒ 1(σ_1 = 0.01)
        assert.ok(sameArr(touchFirst(b, 2, { volWindow: 1 }), [NaN, 1, NaN, NaN]))
        //H = 3: i = 0 於 j = 3 觸及 ⇒ 1; i = 1 之其後只剩 2 根(不足 3)⇒ NaN
        assert.ok(sameArr(touchFirst(b, 3, { volWindow: 1 }), [1, NaN, NaN, NaN]))
        //其後不足 H 根: n = 3, H = 2 時 i = 1 之第 2 根觸及仍 NaN
        let c = mk([[101, 99, 100], [101, 99, 100], [103, 99.5, 100]])
        assert.ok(sameArr(touchFirst(c, 2, { volWindow: 1 }), [1, NaN, NaN]))
        assert.ok(sameArr(touchFirst(c, 1, { volWindow: 1 }), [NaN, 1, NaN]))
        //H 大於全長: 全 NaN
        assert.ok(sameArr(touchFirst(c, 9, { volWindow: 1 }), [NaN, NaN, NaN]))
        assert.deepStrictEqual(touchFirst(mk([]), 1), [])
    })

    it('G4e 不可算: σ 之視窗不足、含缺值、σ = 0 者 NaN; 觸及前遇缺值 ⇒ NaN、觸及後之缺值不讀; 各種缺值之寫法相同', function() {
        //規格: σ 不可算(視窗不足或含缺值)或為 0、掃描至觸及前遇高或低為缺值者為 NaN
        let r0 = null
        for (let bad of [NaN, null, '-', 'NP', undefined]) {
            //缺值之根在觸及前(第 1 根缺高): NaN
            let a = touchFirst(mk([[101, 99, 100], [bad, 99.5, 100], [103, 99.5, 100]]), 2, { volWindow: 1 })
            assert.ok(sameArr(a, [NaN, NaN, NaN]), String(bad))
            //缺低亦然
            let a2 = touchFirst(mk([[101, 99, 100], [101, bad, 100], [103, 99.5, 100]]), 2, { volWindow: 1 })
            assert.ok(sameArr(a2, [NaN, NaN, NaN]), String(bad))
            //缺值之根在觸及後(第 2 根缺): 仍為 1
            let c = touchFirst(mk([[101, 99, 100], [102.5, 99.5, 100], [bad, bad, 100]]), 2, { volWindow: 1 })
            assert.ok(sameArr(c, [1, NaN, NaN]), String(bad))
            //σ 之視窗含缺值: 該根與其後視窗內之根 NaN
            let d = touchFirst(mk([[101, 99, 100], [bad, 99, 100], [101, 99, 100], [101, 99, 100], [103, 99.5, 100], [103, 99.5, 100]]), 1, { volWindow: 2 })
            if (r0 === null) {
                r0 = d
            }
            assert.ok(sameArr(d, r0), `各種缺值之寫法相同 ${String(bad)}`)
        }
        //視窗 2: 第 1 根缺高 ⇒ σ_0(視窗不足)、σ_1、σ_2(視窗含第 1 根)為 NaN; σ_3(第 2、3 根 = 0.02)有限, 第 4 根之高觸及 ⇒ 1; σ_4 = 0.0275, 第 5 根之高(0.03)觸及 ⇒ 1
        assert.ok(sameArr(r0, [NaN, NaN, NaN, 1, 1, NaN]))
        //σ = 0(視窗內各根高 = 低): NaN(第 1 根之 σ = 0, 其後之第 2 根低於收而「>= 0」之判定會誤得 0); 其後之 σ 有限者照算(σ_2 = (0 + 0.09) ÷ 2 = 0.045, 第 3 根之高觸及、低未觸及 ⇒ 1)
        let z = touchFirst(mk([[10, 10, 10], [10, 10, 10], [9.9, 9, 10], [12, 9.8, 10]]), 1, { volWindow: 2 })
        assert.ok(sameArr(z, [NaN, NaN, 1, NaN]))
        //視窗不足: 前 W − 1 根 NaN
        let b = barsOf(120, 5)
        let r = touchFirst(b, 3, { volWindow: 10 })
        assert.ok(r.slice(0, 9).every(Number.isNaN) && r.slice(9).some(Number.isFinite))
    })

    it('G4e2 同一根一側觸及而另一側缺值 ⇒ NaN(該側是否亦觸及不可知, 不得逕判)', function() {
        //規格: 掃描至觸及前遇高或低為缺值(先後不可知)為 NaN; σ_0 = 0.02(視窗 1), 界 = 102 與 98
        for (let bad of [NaN, null, '-']) {
            //高已觸及、低缺
            assert.ok(sameArr(touchFirst(mk([[101, 99, 100], [103, bad, 100], [100, 100, 100]]), 1, { volWindow: 1 }), [NaN, NaN, NaN]), String(bad))
            //低已觸及、高缺
            assert.ok(sameArr(touchFirst(mk([[101, 99, 100], [bad, 95, 100], [100, 100, 100]]), 1, { volWindow: 1 }), [NaN, NaN, NaN]), String(bad))
        }
        //其後之根之收缺值不影響判定(只讀其高與低)
        for (let bad of [NaN, null, '-']) {
            assert.strictEqual(touchFirst(mk([[101, 99, 100], [103, 99.5, bad], [100, 100, 100]]), 1, { volWindow: 1 })[0], 1, String(bad))
        }
        //前提: 兩例之缺值補上未觸及之值即得 1、0
        assert.strictEqual(touchFirst(mk([[101, 99, 100], [103, 99.5, 100], [100, 100, 100]]), 1, { volWindow: 1 })[0], 1)
        assert.strictEqual(touchFirst(mk([[101, 99, 100], [100.5, 95, 100], [100, 100, 100]]), 1, { volWindow: 1 })[0], 0)
    })

    it('G4f 界: 含等號(高恰等於 收 × (1 + σ)、低恰等於 收 × (1 − σ)); σ 極小時不以 收 × (1 + σ) 判定; 整數界', function() {
        //規格: 觸及以「(高 − 收) ÷ 收 >= σ」「(收 − 低) ÷ 收 >= σ」判定(含等號)
        //前提: σ_0 = 2 / 64, 界 = 66 與 62(浮點恰等)
        assert.ok(64 * (1 + 2 / 64) === 66 && 64 * (1 - 2 / 64) === 62)
        let b = (h, l) => mk([[65, 63, 64], [h, l, 64], [64, 64, 64]])
        assert.strictEqual(touchFirst(b(66, 63.5), 1, { volWindow: 1 })[0], 1)
        assert.strictEqual(touchFirst(b(64.5, 62), 1, { volWindow: 1 })[0], 0)
        assert.ok(Number.isNaN(touchFirst(b(66, 62), 1, { volWindow: 1 })[0]))
        //略低於界: 不算
        assert.ok(Number.isNaN(touchFirst(b(65.99, 62.01), 1, { volWindow: 1 })[0]))
        //σ 極小(1e-26 級): 恰等於收之高不算觸及(以 收 × (1 + σ) 計時 1 + σ = 1 而誤判為觸及); 低觸及 ⇒ 0
        let t = mk([[1.000001, 1, 1e20], [1e20, 0.5e20, 1e20], [1e20, 1e20, 1e20]])
        let tb = touchBalance(t, 1, { volWindow: 1 })
        assert.ok(tb.sigma[0] > 0 && 1 + tb.sigma[0] === 1)
        assert.strictEqual(touchFirst(t, 1, { volWindow: 1 })[0], 0)
        //整數界: σ = d ÷ C, 高 = C + d(低 = C)/ 低 = C − d(高 = C)恰在界上 ⇒ 全數算觸及
        let missUp = 0
        let missDn = 0
        let naiveUp = 0
        let naiveDn = 0
        for (let C = 1; C <= 60; C++) {
            for (let d = 1; d <= 20; d++) {
                if (touchFirst(mk([[C + d, C, C], [C + d, C, C], [C, C, C]]), 1, { volWindow: 1 })[0] !== 1) {
                    missUp++
                }
                if (touchFirst(mk([[C, C - d, C], [C, C - d, C], [C, C, C]]), 1, { volWindow: 1 })[0] !== 0) {
                    missDn++
                }
                //前提(鑑別): 以 C × (1 ± σ) 計算者有漏判之例
                naiveUp += (C + d) >= C * (1 + d / C) ? 0 : 1
                naiveDn += (C - d) <= C * (1 - d / C) ? 0 : 1
            }
        }
        assert.strictEqual(missUp, 0)
        assert.strictEqual(missDn, 0)
        assert.ok(naiveUp > 0 && naiveDn > 0, `${naiveUp} ${naiveDn}`)
    })

    it('G4g 與量級無關: 價格同乘 2 之冪(2^900、2^−900)後各根之結果逐位相同', function() {
        //規格: 判定以相對於收之比值進行(σ 亦為比值)
        let b = barsOf(300, 61)
        let r = touchFirst(b, 6, { volWindow: 14 })
        for (let e of [900, -900]) {
            let s = Math.pow(2, e)
            let sc = { high: b.high.map((v) => v * s), low: b.low.map((v) => v * s), close: b.close.map((v) => v * s) }
            assert.ok(sc.close.every(Number.isFinite) && sc.close.every((v) => v > 0))
            assert.ok(sameArr(touchFirst(sc, 6, { volWindow: 14 }), r), `2^${e}`)
        }
        assert.ok(r.some((v) => v === 1) && r.some((v) => v === 0))
    })

    it('C2 因果: σ 只用當根及其以前, 標記用到其後 H 根; 截短於第 K 根 ⇒ i <= K − 1 − H 之標記不變; 改動第 K 根以後之輸入 ⇒ 同範圍不變、其後有變', function() {
        //規格: 目標刻意用到當根之後之資料(至第 i + H 根); 其前之根不受第 K 根以後之改動影響
        let N = 320
        let K = 250
        let H = 6
        let b = barsOf(N, 9)
        let full = touchFirst(b, H, { volWindow: 20 })
        let cut = touchFirst({ high: b.high.slice(0, K), low: b.low.slice(0, K), close: b.close.slice(0, K) }, H, { volWindow: 20 })
        let up = (a) => a.map((v, i) => (i >= K ? v * (1 + (i - K + 1) * 0.07) : v))
        let aft = touchFirst({ high: up(b.high), low: up(b.low), close: up(b.close) }, H, { volWindow: 20 })
        let lim = K - H
        for (let i = 0; i < lim; i++) {
            assert.ok(Object.is(full[i], cut[i]) && Object.is(full[i], aft[i]), `i ${i}`)
        }
        //截短後之最後 H 根為 NaN(其後不足); 改動使其後之標記有變
        assert.ok(cut.slice(lim).every(Number.isNaN))
        assert.ok(!sameArr(full.slice(lim), aft.slice(lim)))
        assert.ok(full.slice(0, lim).some(Number.isFinite))
    })

    it('G4h 預設 volWindow = 42; volWindow 為調校值(K3: 非預期者改用預設, opt.debug 為 true 時經 funLog 警告且不含輸入值); opt 非物件視為未給(無嚴格鍵)', function() {
        //規格: 同 touchBalance 之 opt.volWindow(調校值)
        let b = barsOf(200, 91)
        let d = touchFirst(b, 5)
        assert.ok(sameArr(d, touchFirst(b, 5, { volWindow: 42 })))
        assert.ok(!sameArr(d, touchFirst(b, 5, { volWindow: 41 })))
        assert.ok(d.slice(0, 41).every(Number.isNaN) && d.slice(41).some(Number.isFinite))
        for (let bad of [0, -1, 2.5, 'S3CRET', NaN, null]) {
            assert.ok(sameArr(touchFirst(b, 5, { volWindow: bad }), d), String(bad))
        }
        assert.ok(sameArr(touchFirst(b, '5', { volWindow: '42' }), d))
        let p = Proxy.revocable({}, {})
        p.revoke()
        for (let bad of [[], 'S3CRET', 5, () => 1, new Map(), p.proxy, null, undefined]) {
            assert.ok(sameArr(touchFirst(b, 5, bad), d))
        }
        getOptReader.resetWarned()
        let logs = []
        assert.ok(sameArr(touchFirst(b, 5, { volWindow: 'S3CRET', debug: true, funLog: (m) => logs.push(m) }), d))
        assert.strictEqual(logs.length, 1)
        assert.ok(logs[0].startsWith('[w-trade-trend touchFirst] invalid opt.volWindow: must be '), logs[0])
        assert.ok(!logs[0].includes('S3CRET'))
    })

    it('G4i 檢測同 touchBalance: bars 為三條等長之序列(訊息帶索引、不含輸入值)、高 >= 低、收 > 0; horizon 正整數; 輸入不被改動', function() {
        //規格: 輸入之檢測與訊息同 touchBalance(共用核心)
        let b = barsOf(20, 1)
        throwsMsg(assert, () => touchFirst([1, 2], 2), 'invalid bars: must be an object { high, low, close }')
        //三條中任一條長度不同皆拒(共用核心; touchBalance 同)
        for (let k of ['high', 'low', 'close']) {
            for (let arr of [b[k].slice(1), [...b[k], b[k][0]]]) {
                for (let f of [touchFirst, touchBalance]) {
                    throwsMsg(assert, () => f({ ...b, [k]: arr }, 2), 'invalid bars: must be an object { high, low, close } of arrays with the same length')
                }
            }
        }
        throwsMsg(assert, () => touchFirst({ high: b.high, low: 'S3CRET', close: b.close }, 2), 'invalid bars.low: must be an array', 'S3CRET')
        throwsMsg(assert, () => touchFirst(b, 0), 'invalid horizon: must be a positive integer')
        throwsMsg(assert, () => touchFirst(b, 2.5), 'invalid horizon: must be a positive integer')
        throwsMsg(assert, () => touchFirst(b, 'S3CRET'), 'invalid horizon: must be a positive integer', 'S3CRET')
        throwsMsg(assert, () => touchFirst(b), 'invalid horizon: must be a positive integer')
        throwsMsg(assert, () => touchFirst({ high: [10, 9, 12], low: [9, 10, 11], close: [9.5, 9.5, 11.5] }, 1, { volWindow: 1 }), 'invalid bars.high[1]: must be greater than or equal to bars.low[1]')
        throwsMsg(assert, () => touchFirst({ high: [10, 9], low: [9, 8], close: [9.5, 0] }, 1), 'invalid bars.close[1]: must be a positive number or a missing value')
        throwsMsg(assert, () => touchFirst({ high: [10, 9], low: [9, 8], close: [9.5, -1] }, 1), 'invalid bars.close[1]: must be a positive number or a missing value')
        //數字字串可
        let s = { high: b.high.map(String), low: b.low.map((v) => ` ${v} `), close: b.close.map(String) }
        assert.ok(sameArr(touchFirst(s, 3, { volWindow: 4 }), touchFirst(b, 3, { volWindow: 4 })))
        //輸入不被改動
        let keep = JSON.stringify(b)
        touchFirst(b, 3, { volWindow: 4 })
        assert.strictEqual(JSON.stringify(b), keep)
    })

    it('G4j 輸出為一般陣列, 元素只有 1、0、NaN(不含 −0)', function() {
        //規格: 回傳各根之 1、0 或 NaN 之陣列
        let b = barsOf(400, 47)
        let r = touchFirst(b, 6, { volWindow: 10 })
        assert.ok(Array.isArray(r) && !ArrayBuffer.isView(r))
        assert.ok(r.every((v) => v === 1 || (v === 0 && !Object.is(v, -0)) || Number.isNaN(v)))
    })

})
