import assert from 'assert'
import twoSegmentRate from '../src/twoSegmentRate.mjs'
import { distinct, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 F3(twoSegmentRate)、C1(輸入之檢測)、C3(數值計算)與 src/twoSegmentRate.mjs 之 JSDoc


let near = (a, b, tol = 1e-12) => a.length === b.length && Array.from(a).every((x, i) => (Number.isNaN(x) && Number.isNaN(b[i])) || Math.abs(x - b[i]) <= tol)


//以定義計算雙段之變化率(與實作分開寫: 直接相加後平均、平方和開根號)
let defTwo = (axes, n, m, dir) => {
    let len = axes[0].length
    let rate = []
    let sign = []
    for (let t = 0; t < len; t++) {
        if (t < n + m - 1 || axes.some((a) => a.slice(t - m - n + 1, t + 1).some(Number.isNaN))) {
            rate.push(NaN)
            sign.push(NaN)
            continue
        }
        let d2 = 0
        let sg = NaN
        axes.forEach((a, k) => {
            let post = a.slice(t - m + 1, t + 1).reduce((u, v) => u + v, 0) / m
            let pre = a.slice(t - m - n + 1, t - m + 1).reduce((u, v) => u + v, 0) / n
            d2 += (post - pre) ** 2
            if (k === dir) {
                sg = Math.sign(post - pre)
            }
        })
        rate.push(Math.sqrt(d2))
        sign.push(sg)
    }
    return { rate, sign }
}


describe('unit-twoSegmentRate', function() {

    it('F3a rate = 後段(近 m 根)與前段(其前 n 根)之各軸平均之歐氏距離; sign = 方向軸之(後 − 前)之正負 = 定義', function() {
        //規格: 後段 = 第 t − m + 1 ~ t 根、前段 = 第 t − m − n + 1 ~ t − m 根; rate = sqrt(Σ (後 − 前)²); sign = 方向軸之正負號
        let axes = [distinct(150, 11), distinct(150, 12), distinct(150, 13).map((v) => Math.round(v))]
        axes[1][70] = NaN
        for (let [n, m] of [[7, 1], [14, 3], [1, 1], [3, 5]]) {
            let r = twoSegmentRate(axes, { n, m, dirAxis: 2 })
            let d = defTwo(axes, n, m, 2)
            assert.ok(near(r.rate, d.rate), `n ${n} m ${m}`)
            assert.ok(sameArr(r.sign, d.sign), `sign n ${n} m ${m}`)
        }
        //sign 取到 −1、0、1(方向軸取整後有相等之段)
        let sg = new Set(twoSegmentRate(axes, { n: 1, m: 1, dirAxis: 2 }).sign.filter(Number.isFinite))
        assert.deepStrictEqual([...sg].sort(), [-1, 0, 1])
    })

    it('F3b 手算之例、預設 n = 7 / m = 1、缺值與兩段不足、未給 dirAxis', function() {
        //規格: t < n + m − 1 或任一軸於兩段內有缺值者 rate 與 sign 皆 NaN; 未給 opt.dirAxis 者 sign 為 null
        //n = 2、m = 1 ⇒ 第 0、1 根兩段不足; 第 3 根: 軸 0 後 3、前 0, 軸 1 後 5、前 1 ⇒ sqrt(3² + 4²) = 5
        let r = twoSegmentRate([[0, 0, 0, 3], [1, 1, 1, 5]], { n: 2, m: 1, dirAxis: 0 })
        assert.ok(sameArr(r.rate, [NaN, NaN, 0, 5]))
        assert.ok(sameArr(r.sign, [NaN, NaN, 0, 1]))
        assert.strictEqual(twoSegmentRate([[1, 2, 3]]).sign, null)
        //後段之平均下溢為 −0(−5e-324 與 0 之平均), 前段 0 ⇒ 後 − 前 = −0 ⇒ sign 為 0(不得為 −0)
        assert.ok(Object.is(twoSegmentRate([[0, -5e-324, 0]], { n: 1, m: 2, dirAxis: 0 }).sign[2], 0))
        //預設 n = 7、m = 1
        let a = [distinct(60, 21), distinct(60, 22)]
        let d = twoSegmentRate(a)
        assert.ok(near(d.rate, defTwo(a, 7, 1, -1).rate))
        assert.ok(Number.isNaN(d.rate[6]) && Number.isFinite(d.rate[7]))
        assert.ok(!near(d.rate, twoSegmentRate(a, { n: 6 }).rate))
        //缺值(NaN、null、標記): 第 20 根 ⇒ 第 20 ~ 27 根(其後 n + m − 1 根內)為 NaN
        for (let bad of [NaN, null, '-']) {
            let b = [a[0].slice(), a[1].slice()]
            b[0][20] = bad
            let q = twoSegmentRate(b, { dirAxis: 1 })
            for (let t = 20; t <= 27; t++) {
                assert.ok(Number.isNaN(q.rate[t]) && Number.isNaN(q.sign[t]), `t ${t}`)
            }
            assert.ok(Number.isFinite(q.rate[28]) && Number.isFinite(q.rate[19]))
        }
        //數字字串
        assert.deepStrictEqual(twoSegmentRate(a.map((x) => x.map(String)), { n: '7', dirAxis: '1' }), twoSegmentRate(a, { dirAxis: 1 }))
    })

    it('F3c 極端量級: 平均與距離不溢位(1e200 級之差之平方、1e308 級之和); 量級懸殊之段平均不吃掉小值', function() {
        //規格: 各段之平均以補償加總(縮放後)計算, 距離以最大絕對值縮放後補償加總計算(軸數不受展開參數之上限)
        //(後 − 前) = 3e200、4e200 ⇒ rate = 5e200(直接平方得 Infinity)
        let r = twoSegmentRate([[0, 3e200], [0, 4e200]], { n: 1, m: 1 })
        assert.ok(Math.abs(r.rate[1] - 5e200) <= 1e-12 * 5e200)
        //前段 [1.5e308, 1.5e308] 之平均 = 1.5e308(直接相加得 Infinity)
        let q = twoSegmentRate([[1.5e308, 1.5e308, 1e308]], { n: 2, m: 1, dirAxis: 0 })
        assert.ok(Math.abs(q.rate[2] - 0.5e308) <= 1e-12 * 0.5e308)
        assert.strictEqual(q.sign[2], -1)
        //前段 [1e17, 1, −1e17] 之和 = 1(逐項相加得 0)
        let z = twoSegmentRate([[1e17, 1, -1e17, 0]], { n: 3, m: 1, dirAxis: 0 })
        assert.ok(Math.abs(z.rate[3] - 1 / 3) <= 1e-15)
        assert.strictEqual(z.sign[3], -1)
        //軸數極多(15 萬軸; 以展開參數計算距離者於此 RangeError): 每軸之差為 1 ⇒ rate = sqrt(150000)
        let many = Array.from({ length: 150000 }, () => [0, 1])
        let rm = twoSegmentRate(many, { n: 1, m: 1 })
        assert.ok(Math.abs(rm.rate[1] - Math.sqrt(150000)) <= 1e-12 * Math.sqrt(150000))
        //極小之差(平方下溢): 3e-200、4e-200 ⇒ 5e-200
        let tiny = twoSegmentRate([[0, 3e-200], [0, 4e-200]], { n: 1, m: 1 })
        assert.ok(Math.abs(tiny.rate[1] - 5e-200) <= 1e-12 * 5e-200)
    })

    it('F3d 檢測: axes 帶索引之訊息; dirAxis 為嚴格鍵; n、m 為調校值(K3)', function() {
        //規格: 各軸等長; dirAxis 給了而無效即拒; n、m 非預期改用預設
        throwsMsg(assert, () => twoSegmentRate([[1, 2], [1]]), 'invalid axes[1]: must be an array with the same length as axes[0]')
        throwsMsg(assert, () => twoSegmentRate([]), 'invalid axes: must be a non-empty array')
        throwsMsg(assert, () => twoSegmentRate('S3CRET'), 'invalid axes: must be an array', 'S3CRET')
        throwsMsg(assert, () => twoSegmentRate([[1, 2], 'S3CRET']), 'invalid axes[1]: must be an array', 'S3CRET')
        throwsMsg(assert, () => twoSegmentRate([[1, 2]], { dirAxis: 1 }), 'invalid opt.dirAxis: must be an integer index of axes')
        throwsMsg(assert, () => twoSegmentRate([[1, 2]], { dirAxis: 'S3CRET' }), 'invalid opt.dirAxis: must be an integer index of axes', 'S3CRET')
        throwsMsg(assert, () => twoSegmentRate([[1, 2]], []), 'invalid opt: must be a readable object')
        let a = [distinct(40, 3)]
        assert.deepStrictEqual(twoSegmentRate(a, { n: 0, m: -1 }), twoSegmentRate(a))
    })

})
