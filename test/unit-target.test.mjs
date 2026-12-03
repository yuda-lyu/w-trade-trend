import assert from 'assert'
import eventWithin from '../src/eventWithin.mjs'
import touchBalance from '../src/touchBalance.mjs'
import { lcg, barsOf, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 G2(其後 H 根內有事件)、G3(其後之價格碰觸)、C1(輸入之檢測)、C3(數值計算)與各函數之 JSDoc


describe('unit-target', function() {

    it('G2a eventWithin: 其後 1 ~ H 根中有事件為 1(不含當根); 其後不足 H 根者 NaN; 旗標元素無效即拒(帶索引)', function() {
        //規格: out[i] = 1 若 flags[i + 1 .. i + H] 中有 1, 否則 0; i + H > n − 1 者為 NaN
        let r = eventWithin([0, 1, 0, 0, 1, 0, 0, 0], 2)
        assert.ok(Array.isArray(r))
        assert.ok(sameArr(r, [1, 0, 1, 1, 0, 0, NaN, NaN]))
        let rnd = lcg(5)
        let f = Array.from({ length: 200 }, () => (rnd() < 0.08 ? 1 : 0))
        for (let H of [1, 5, 18]) {
            let want = f.map((_, i) => (i + H > f.length - 1 ? NaN : (f.slice(i + 1, i + H + 1).includes(1) ? 1 : 0)))
            assert.ok(sameArr(eventWithin(f, H), want), `H ${H}`)
        }
        assert.ok(sameArr(eventWithin(['0', '1', 0], '1'), [1, 0, NaN]))
        throwsMsg(assert, () => eventWithin([0, 2], 1), 'invalid flags[1]: must be 0 or 1')
        throwsMsg(assert, () => eventWithin([0, NaN], 1), 'invalid flags[1]: must be 0 or 1')
        throwsMsg(assert, () => eventWithin([0, 'S3CRET'], 1), 'invalid flags[1]: must be 0 or 1', 'S3CRET')
        //數字字串有精度遺失者不算整數(外審 F8)
        throwsMsg(assert, () => eventWithin(['1.00000000000000001', 0], 1), 'invalid flags[0]: must be 0 or 1')
        throwsMsg(assert, () => eventWithin([0, 1], 0), 'invalid horizon: must be a positive integer')
        throwsMsg(assert, () => eventWithin([0, 1], 'S3CRET'), 'invalid horizon: must be a positive integer', 'S3CRET')
    })

    it('G3a touchBalance: σ = 近 W 根之平均(高 − 低)÷ 收; 上 / 下 = 其後 H 根中觸及 收 ×(1 ± σ)之根數 ÷ H; net = (上 − 下)÷ H', function() {
        //規格: up_i、down_i、net_i 之定義; σ 不可算或其後不足 H 根者為 NaN
        let b = barsOf(150, 77)
        let W = 9
        let H = 6
        let r = touchBalance(b, H, { volWindow: W })
        let n = b.close.length
        for (let i = 0; i < n; i++) {
            if (i < W - 1 || i + H > n - 1) {
                assert.ok(Number.isNaN(r.net[i]) && Number.isNaN(r.up[i]) && Number.isNaN(r.down[i]), `i ${i}`)
                continue
            }
            let sg = 0
            for (let k = i - W + 1; k <= i; k++) {
                sg += (b.high[k] - b.low[k]) / b.close[k]
            }
            sg /= W
            assert.ok(Math.abs(r.sigma[i] - sg) < 1e-12)
            let u = 0
            let d = 0
            for (let j = 1; j <= H; j++) {
                //規格之判定式: (高 − 收) ÷ 收 >= σ、(收 − 低) ÷ 收 >= σ
                if ((b.high[i + j] - b.close[i]) / b.close[i] >= r.sigma[i]) {
                    u++
                }
                if ((b.close[i] - b.low[i + j]) / b.close[i] >= r.sigma[i]) {
                    d++
                }
            }
            assert.strictEqual(r.up[i], u / H)
            assert.strictEqual(r.down[i], d / H)
            assert.strictEqual(r.net[i], (u - d) / H)
        }
        //鑑別: 上、下皆取到多種值
        assert.ok(new Set(r.up.filter(Number.isFinite)).size >= 3)
        assert.ok(new Set(r.down.filter(Number.isFinite)).size >= 3)
    })

    it('G3e 界: 高恰等於 收 ×(1 + σ)、低恰等於 收 ×(1 − σ)者皆算觸及(含等號)', function() {
        //規格: 「高 >= 收_i × (1 + σ_i)」、「低 <= 收_i × (1 − σ_i)」(以 2 之冪使界值於浮點恰為整數)
        let b = { close: [64, 64, 64], high: [65, 66, 64.5], low: [63, 62, 63.5] }
        //前提: σ_0 = 2 / 64, 界 = 66 與 62(浮點恰等)
        assert.ok(64 * (1 + 2 / 64) === 66 && 64 * (1 - 2 / 64) === 62)
        let r = touchBalance(b, 1, { volWindow: 1 })
        assert.strictEqual(r.up[0], 1)
        assert.strictEqual(r.down[0], 1)
        assert.strictEqual(r.net[0], 0)
        //略低於界之下一根: 不算
        let r2 = touchBalance({ close: [64, 64, 64], high: [65, 65.99, 64.5], low: [63, 62.01, 63.5] }, 1, { volWindow: 1 })
        assert.strictEqual(r2.up[0], 0)
        assert.strictEqual(r2.down[0], 0)
        //σ 極小(1e-26 級): 真界 = 收 × (1 ± σ) ≠ 收; 恰等於收之高、低不算觸及(以 收 × (1 + σ) 計算時 1 + σ = 1 而誤判為觸及)
        let r3 = touchBalance({ close: [1e20, 1e20, 1e20], high: [1.000001, 1e20, 1e20], low: [1, 1e20, 1e20] }, 1, { volWindow: 1 })
        //前提: σ_0 > 0 且 1 + σ_0 於浮點等於 1
        assert.ok(r3.sigma[0] > 0 && 1 + r3.sigma[0] === 1)
        assert.strictEqual(r3.up[0], 0)
        assert.strictEqual(r3.down[0], 0)
        //單根之整數界(σ = d ÷ C, 高 = C + d、低 = C − d 恰在界上): 全數算觸及(以 C × (1 ± σ) 計算者部分漏判)
        let miss = 0
        for (let C = 1; C <= 60; C++) {
            for (let d = 1; d <= 20; d++) {
                let q = touchBalance({ close: [C, C], high: [C + d, C + d], low: [C, C - d] }, 1, { volWindow: 1 })
                if (!(q.up[0] === 1 && q.down[0] === 1)) {
                    miss++
                }
            }
        }
        assert.strictEqual(miss, 0)
        //前提(鑑別): 以 C × (1 − σ) 計算時有漏判之例(C = 5、d = 4)
        assert.ok(5 * (1 - 4 / 5) < 1)
    })

    it('G3b opt.direction: net = (方向 × (上 − 下))÷ H(順 − 逆); 方向 0 或缺值者 NaN; 不得有 −0', function() {
        //規格: 給 opt.direction 時 net_i = (方向_i × (上 − 下))÷ H; 方向為 0 或缺值者 NaN
        let b = barsOf(80, 13)
        let n = b.close.length
        let dir = Array.from({ length: n }, (_, i) => [1, -1, 0, NaN, null, '-1'][i % 6])
        let a = touchBalance(b, 4, { volWindow: 5 })
        let r = touchBalance(b, 4, { volWindow: 5, direction: dir })
        for (let i = 0; i < n; i++) {
            let d = [1, -1, 0, NaN, NaN, -1][i % 6]
            if (!Number.isFinite(a.net[i])) {
                assert.ok(Number.isNaN(r.net[i]))
            }
            else if (d === 1 || d === -1) {
                assert.strictEqual(r.net[i], d * (a.up[i] * 4 - a.down[i] * 4) / 4 || 0)
            }
            else {
                assert.ok(Number.isNaN(r.net[i]))
            }
        }
        //方向 −1 而上 = 下: net 為 0(不得為 −0; 以 2 之冪使界值於浮點恰等)
        let q = touchBalance({ close: [64, 64, 64], high: [65, 66, 64.5], low: [63, 62, 63.5] }, 1, { volWindow: 1, direction: [-1, 1, 0] })
        assert.strictEqual(q.up[0], 1)
        assert.strictEqual(q.down[0], 1)
        assert.ok(Object.is(q.net[0], 0))
    })

    it('G3c 缺值: 其後之高或低為缺值者該根 NaN; σ 視窗含缺值者 NaN; 各種缺值之寫法相同', function() {
        //規格: σ 不可算(視窗不足或含缺值)、或用到之值有缺值者為 NaN
        let b = barsOf(60, 3)
        let r0 = null
        for (let bad of [NaN, null, '-', undefined]) {
            let c = { high: b.high.slice(), low: b.low, close: b.close }
            c.high[30] = bad
            let r = touchBalance(c, 3, { volWindow: 4 })
            for (let i = 27; i <= 29; i++) {
                assert.ok(Number.isNaN(r.net[i]), `i ${i}`)
            }
            assert.ok(Number.isFinite(r.net[26]))
            for (let i = 30; i <= 33; i++) {
                assert.ok(Number.isNaN(r.sigma[i]))
            }
            assert.ok(Number.isFinite(r.sigma[34]))
            if (r0 === null) {
                r0 = r
            }
            assert.deepStrictEqual(r, r0)
        }
    })

    it('G3f 高 < 低之根即拒(帶索引); 收之有效數字須 > 0; σ 為 0(視窗內各根高 = 低)者該根之 up、down、net 為 NaN', function() {
        //規格: 高與低皆有效之根須高 >= 低(否則拋錯); σ 為 0 者該根之 up、down、net 皆為 NaN
        throwsMsg(assert, () => touchBalance({ high: [10, 9, 12], low: [9, 10, 11], close: [9.5, 9.5, 11.5] }, 1, { volWindow: 1 }), 'invalid bars.high[1]: must be greater than or equal to bars.low[1]')
        throwsMsg(assert, () => touchBalance({ high: [10, 9], low: [9, 8], close: [9.5, 0] }, 1), 'invalid bars.close[1]: must be a positive number or a missing value')
        throwsMsg(assert, () => touchBalance({ high: [10, 9], low: [9, 8], close: [9.5, -1] }, 1), 'invalid bars.close[1]: must be a positive number or a missing value')
        //高或低為缺值之根不比
        assert.doesNotThrow(() => touchBalance({ high: [10, NaN, 12], low: [9, 10, 11], close: [9.5, 9.5, 11.5] }, 1, { volWindow: 1 }))
        //σ = 0: 第 0、1 根高 = 低 ⇒ 第 1 根之 σ(W = 2)= 0 ⇒ NaN
        let r = touchBalance({ high: [10, 10, 11, 12], low: [10, 10, 9, 8], close: [10, 10, 10, 10] }, 1, { volWindow: 2 })
        assert.strictEqual(r.sigma[1], 0)
        assert.ok(Number.isNaN(r.up[1]) && Number.isNaN(r.down[1]) && Number.isNaN(r.net[1]))
        assert.ok(Number.isFinite(r.up[2]))
        //(高 − 低) ÷ 收 溢位(比值本身不可表示)者為缺值: 含之視窗之 σ 為 NaN(非 Infinity)
        let q = touchBalance({ high: [1e308, 12, 12], low: [-1e308, 10, 10], close: [1, 11, 11] }, 1, { volWindow: 1 })
        assert.ok(Number.isNaN(q.sigma[0]) && Number.isFinite(q.sigma[1]))
        //高 − 低 溢位而比值有限者以半值計算: (1e308 − (−1e308)) ÷ 1e308 = 2(外審 F3)
        let q2 = touchBalance({ high: [1e308, 1e308], low: [-1e308, -1e308], close: [1e308, 1e308] }, 1, { volWindow: 1 })
        assert.strictEqual(q2.sigma[0], 2)
        assert.ok(Number.isFinite(q2.up[0]))
    })

    it('G3h(F21②) σ 之量級懸殊: 極大之 (高 − 低) ÷ 收 移出視窗後, 其後各窗之 σ 仍精確(不以全段之前綴和相減)', function() {
        //規格: σ 以各視窗之值直接平均(縮放後補償加總), 量級懸殊之值不吃掉小值
        let n = 12
        let close = new Array(n).fill(1)
        let low = new Array(n).fill(1)
        let high = low.map((l, i) => l + (i === 0 ? 1e17 : 1e-3 * (i + 1)))
        let r = touchBalance({ high, low, close }, 1, { volWindow: 3 })
        for (let i = 3; i < n; i++) {
            let want = ((high[i - 2] - 1) + (high[i - 1] - 1) + (high[i] - 1)) / 3
            assert.ok(Math.abs(r.sigma[i] - want) <= 1e-15 * want, `i ${i}`)
        }
        //前提: 以全段之前綴和相減會失真(移入前之寫法)
        let ps = [0]
        for (let i = 0; i < n; i++) {
            ps.push(ps[i] + (high[i] - low[i]) / close[i])
        }
        let bad = (ps[6] - ps[3]) / 3
        let want5 = ((high[3] - 1) + (high[4] - 1) + (high[5] - 1)) / 3
        assert.ok(Math.abs(bad - want5) > 1e-6 * want5)
    })

    it('G3g 預設 volWindow = 42; volWindow 為調校值(K3); direction 為嚴格鍵', function() {
        //規格: opt.volWindow 預設 42, 非預期改用預設; opt.direction 給了而無效即拒
        let b = barsOf(160, 91)
        let d = touchBalance(b, 5)
        assert.ok(sameArr(d.sigma, touchBalance(b, 5, { volWindow: 42 }).sigma))
        assert.ok(!sameArr(d.sigma, touchBalance(b, 5, { volWindow: 41 }).sigma))
        assert.ok(Number.isNaN(d.sigma[40]) && Number.isFinite(d.sigma[41]))
        for (let bad of [0, -1, 2.5, 'S3CRET']) {
            assert.deepStrictEqual(touchBalance(b, 5, { volWindow: bad }), d)
        }
        assert.deepStrictEqual(touchBalance(b, '5', { volWindow: '42' }), d)
        throwsMsg(assert, () => touchBalance(b, 2, { direction: [1] }), 'invalid opt.direction: must be an array of -1, 0, 1 or missing values with the same length as bars')
        throwsMsg(assert, () => touchBalance(b, 2, { direction: [1, 2] }), 'invalid opt.direction[1]: must be -1, 0, 1 or a missing value')
        throwsMsg(assert, () => touchBalance(b, 2, { direction: [1, '1.00000000000000001'] }), 'invalid opt.direction[1]: must be -1, 0, 1 or a missing value')
        throwsMsg(assert, () => touchBalance(b, 2, { direction: 'S3CRET' }), 'invalid opt.direction: must be an array', 'S3CRET')
        throwsMsg(assert, () => touchBalance(b, 2, []), 'invalid opt: must be a readable object')
    })

    it('G3d 檢測: bars 為三條等長之序列; horizon 正整數', function() {
        //規格: bars 為 { high, low, close }(等長); horizon 正整數
        let b = barsOf(20, 1)
        throwsMsg(assert, () => touchBalance([1, 2], 2), 'invalid bars: must be an object { high, low, close }')
        throwsMsg(assert, () => touchBalance({ high: b.high, low: b.low.slice(1), close: b.close }, 2), 'invalid bars: must be an object { high, low, close } of arrays with the same length')
        throwsMsg(assert, () => touchBalance({ high: b.high, low: 'S3CRET', close: b.close }, 2), 'invalid bars.low: must be an array', 'S3CRET')
        throwsMsg(assert, () => touchBalance(b, 0), 'invalid horizon: must be a positive integer')
    })

})
