import assert from 'assert'
import baseReturn from '../src/baseReturn.mjs'
import baseMaRatio from '../src/baseMaRatio.mjs'
import { barsOf, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 B1(近 S 期報酬)、B2(收盤對 S 期均線)、C1(輸入之檢測)、C3(數值計算)與各函數之 JSDoc


describe('unit-baseline', function() {

    it('B1 baseReturn = close[i] ÷ close[i − S] − 1; i < S 或用到缺值者 NaN; 數字字串可', function() {
        //規格: 近 S 期報酬 = close[i] ÷ close[i − S] − 1
        let r = baseReturn([100, 110, 99, 121], 2)
        assert.ok(Array.isArray(r))
        assert.ok(sameArr(r, [NaN, NaN, 99 / 100 - 1, 121 / 110 - 1]))
        for (let bad of [NaN, null, '-', 'NP']) {
            let q = baseReturn([100, bad, 99, 121, 130], 2)
            assert.ok(Number.isNaN(q[3]) && Number.isFinite(q[4]))
        }
        assert.deepStrictEqual(baseReturn(['100', '110', ' 99 ', '1.21e2'], '2'), r)
        throwsMsg(assert, () => baseReturn([100, 0], 1), 'invalid close[1]: must be a positive number or a missing value')
        throwsMsg(assert, () => baseReturn([100, -5], 1), 'invalid close[1]: must be a positive number or a missing value')
        throwsMsg(assert, () => baseReturn([100, 101], 0), 'invalid window: must be a positive integer')
        throwsMsg(assert, () => baseReturn([100, 101], 'S3CRET'), 'invalid window: must be a positive integer', 'S3CRET')
        throwsMsg(assert, () => baseReturn('S3CRET', 1), 'invalid close: must be an array', 'S3CRET')
    })

    it('B2 baseMaRatio = close[i] ÷ 近 S 根(含當根)之平均 − 1; 視窗不足或含缺值者 NaN', function() {
        //規格: 收盤對 S 期均線 = close[i] ÷ (近 S 根之收盤之平均) − 1
        let c = barsOf(300, 8).close
        let W = 14
        let r = baseMaRatio(c, W)
        for (let i = 0; i < c.length; i++) {
            if (i < W - 1) {
                assert.ok(Number.isNaN(r[i]))
                continue
            }
            let m = c.slice(i - W + 1, i + 1).reduce((u, v) => u + v, 0) / W
            assert.ok(Math.abs(r[i] - (c[i] / m - 1)) < 1e-12, `i ${i}`)
        }
        //缺值: 含缺值之視窗為 NaN, 移出後恢復
        let d = c.slice()
        d[100] = null
        let q = baseMaRatio(d, W)
        for (let i = 100; i < 100 + W; i++) {
            assert.ok(Number.isNaN(q[i]), `i ${i}`)
        }
        for (let i = 100 + W; i < 140; i++) {
            let m = d.slice(i - W + 1, i + 1).reduce((u, v) => u + v, 0) / W
            assert.ok(Math.abs(q[i] - (d[i] / m - 1)) < 1e-12, `i ${i}`)
        }
        assert.deepStrictEqual(baseMaRatio([2, 4, 6], 1), [0, 0, 0])
        throwsMsg(assert, () => baseMaRatio([1, 0], 1), 'invalid close[1]: must be a positive number or a missing value')
        throwsMsg(assert, () => baseMaRatio([1, 2], 2.5), 'invalid window: must be a positive integer')
    })

    it('B2b 量級懸殊: 極大之值移出視窗後均線不留漂移; 1e308 級之和不溢位', function() {
        //規格: 均線以各視窗之值直接平均(縮放後補償加總)
        //前提: 1e17 + 1 於浮點等於 1e17(1 被捨入), 單純之滾動之和移出 1e17 後得 0 而非 1
        assert.ok(1e17 + 1 === 1e17)
        let r = baseMaRatio([1e17, 1, 1, 1, 1], 2)
        assert.ok(sameArr(r.slice(2), [0, 0, 0]))
        let q = baseMaRatio([3, 1e17, 2, 4, 8], 2)
        assert.ok(Math.abs(q[3] - (4 / 3 - 1)) < 1e-15 && Math.abs(q[4] - (8 / 6 - 1)) < 1e-15)
        //1e308 級: [1.5e308, 1.5e308] 之平均 1.5e308(直接相加得 Infinity)
        let z = baseMaRatio([1.5e308, 1.5e308, 1.2e308], 2)
        assert.ok(sameArr(z, [NaN, 0, 1.2e308 / 1.35e308 - 1]) || Math.abs(z[2] - (1.2 / 1.35 - 1)) < 1e-15)
        assert.strictEqual(z[1], 0)
    })

})
