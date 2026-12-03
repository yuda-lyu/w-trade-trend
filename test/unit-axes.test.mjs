import assert from 'assert'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import spread3 from '../src/spread3.mjs'
import spreadOhlc from '../src/spreadOhlc.mjs'
import spreadRecent from '../src/spreadRecent.mjs'
import normValue from '../src/normValue.mjs'
import normMaxAbs from '../src/normMaxAbs.mjs'
import speed from '../src/speed.mjs'
import accel from '../src/accel.mjs'
import turnRate from '../src/turnRate.mjs'
import spreadColumns from '../src/spreadColumns.mjs'
import buildAxes from '../src/buildAxes.mjs'
import { KINDS } from '../src/consts.mjs'
import { distinct, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 X1(三種展開)、X2(近 N 根正規化)、X3(速度、加速度、轉向率)、X4(軸集合)、C1(輸入之檢測)與各函數之 JSDoc


//近似相等(獨立寫成之定義式與實作之運算次序可能不同)
let near = (a, b, tol = 1e-12) => a.length === b.length && Array.from(a).every((x, i) => (Number.isNaN(x) && Number.isNaN(b[i])) || Math.abs(x - b[i]) <= tol)


//以定義逐點計算(與實作分開寫; 視窗含 NaN 或不足 W 者 NaN)
let defNorm = (x, W, signed) => x.map((_, i) => {
    if (i < W - 1) {
        return NaN
    }
    let w = x.slice(i - W + 1, i + 1)
    if (w.some((v) => Number.isNaN(v))) {
        return NaN
    }
    let lo = Math.min(...w)
    let hi = Math.max(...w)
    if (signed) {
        let m = Math.max(...w.map(Math.abs))
        return m > 0 ? x[i] / m : 0
    }
    return hi > lo ? (x[i] - lo) / (hi - lo) * 2 - 1 : 0
})
let defMaxAbs = (x, W) => x.map((_, i) => {
    if (i < W - 1) {
        return NaN
    }
    let w = x.slice(i - W + 1, i + 1)
    if (w.some((v) => Number.isNaN(v))) {
        return NaN
    }
    let m = Math.max(...w.map(Math.abs))
    return m > 0 ? x[i] / m : 0
})
let defDiff = (x) => x.map((v, i) => (i === 0 ? NaN : v - x[i - 1]))
let defTurn = (x, n) => x.map((_, i) => {
    if (i < n - 1) {
        return NaN
    }
    let w = x.slice(i - n + 1, i + 1)
    if (w.some((v) => Number.isNaN(v))) {
        return NaN
    }
    let signs = []
    for (let k = 1; k < w.length; k++) {
        let s = Math.sign(w[k] - w[k - 1])
        if (s !== 0) {
            signs.push(s)
        }
    }
    let c = 0
    for (let k = 1; k < signs.length; k++) {
        if (signs[k] !== signs[k - 1]) {
            c++
        }
    }
    return c / (n - 2)
})


describe('unit-axes', function() {

    it('X1a spread3: [末 − 首, 最大 − 最小, (最大 + 最小) ÷ 2]; 缺值 ⇒ 三者 NaN; 數字字串可', function() {
        //規格: 由一根之內之序列得 [起訖差, 幅度, 中點]; 含缺值者三者皆為 NaN
        assert.deepStrictEqual(spread3([3, 9, 1, 4]), [1, 8, 5])
        assert.deepStrictEqual(spread3([2.5]), [0, 0, 2.5])
        assert.deepStrictEqual(spread3(Float64Array.from([-2, -7, -1])), [1, 6, -4])
        assert.deepStrictEqual(spread3(['3', ' 9 ', '1', '4e0']), [1, 8, 5])
        for (let bad of [NaN, null, '-', Infinity, 'S3CRET']) {
            assert.ok(spread3([1, bad, 3]).every(Number.isNaN), String(bad))
        }
        //中點之和溢位: (最大 + 最小) ÷ 2 以半值相加(1e308 + 1.5e308 = Infinity)
        assert.deepStrictEqual(spread3([1e308, 1.5e308]), [0.5e308, 0.5e308, 1.25e308])
        //−0 之輸入轉為 0(不輸出 −0)
        assert.ok(spread3([-0]).every((v) => Object.is(v, 0)))
        //spreadRecent 之中點亦同(和溢位)
        assert.deepStrictEqual(spreadRecent([3], [1, 2, 3], [1e308, 1.5e308, 1.2e308])[0], [1.2e308 - 1e308, 0.5e308, 1.25e308])
        throwsMsg(assert, () => spread3([]), 'invalid values: must be an array of at least 1 element')
        throwsMsg(assert, () => spread3('S3CRET'), 'invalid values: must be an array', 'S3CRET')
    })

    it('X1b spreadOhlc: [收 − 開, 高 − 低, (高 + 低) ÷ 2]; 四者須為有效數字(數字字串可); 高 < 低即拒(F21③)', function() {
        //規格: 以開高低收表達之三種展開; 高 >= 低
        assert.deepStrictEqual(spreadOhlc(10, 15, 8, 12), [2, 7, 11.5])
        assert.deepStrictEqual(spreadOhlc('10', '15', ' 8 ', '12'), [2, 7, 11.5])
        assert.deepStrictEqual(spreadOhlc(10, 10, 10, 10), [0, 0, 10])
        assert.deepStrictEqual(spreadOhlc(1.2e308, 1.5e308, 1e308, 1.3e308)[2], 1.25e308)
        throwsMsg(assert, () => spreadOhlc(10, NaN, 8, 12), 'invalid high: must be a valid number')
        throwsMsg(assert, () => spreadOhlc('S3CRET', 15, 8, 12), 'invalid open: must be a valid number', 'S3CRET')
        throwsMsg(assert, () => spreadOhlc(10, 15, 8, Infinity), 'invalid close: must be a valid number')
        throwsMsg(assert, () => spreadOhlc(10, 15, null, 12), 'invalid low: must be a valid number')
        //F21③: 高 < 低(移入前回 [1, −4, 10])
        throwsMsg(assert, () => spreadOhlc(10, 8, 12, 11), 'invalid high: must be greater than or equal to low')
    })

    it('X1c spreadRecent: 每根取來源中時刻 <= 該根之可得時刻之最近 count 個值; 不足或取到缺值者 NaN', function() {
        //規格: 對每一根之可得時刻 t, 取來源中時刻 <= t 之最近 opt.count 個值, 求三種展開; 可得之值不足 opt.count 個者為 NaN
        let st = [10, 20, 30, 40, 50]
        let sv = [1, 5, 2, 8, 3]
        let r = spreadRecent([5, 30, 35, 49, 50, 100], st, sv)
        assert.ok(r[0].every((v) => Number.isNaN(v)))
        assert.deepStrictEqual(r.slice(1), [[1, 4, 3], [1, 4, 3], [3, 6, 5], [1, 6, 5], [1, 6, 5]])
        assert.deepStrictEqual(spreadRecent([20], st, sv, { count: 2 }), [[4, 4, 3]])
        //來源有缺值(NaN、null、標記): 取到者為 NaN
        for (let bad of [NaN, null, '-']) {
            let r2 = spreadRecent([30, 50], st, [1, bad, 2, 8, 3])
            assert.ok(r2[0].every((v) => Number.isNaN(v)))
            assert.deepStrictEqual(r2[1], [1, 6, 5])
        }
        //數字字串
        assert.deepStrictEqual(spreadRecent(['30', '50'], st.map(String), sv.map(String), { count: '3', maxAge: '25' }), spreadRecent([30, 50], st, sv, { count: 3, maxAge: 25 }))
    })

    it('X1d spreadRecent 之 opt.maxAge: 所取之最舊之值須 t − 其時刻 < maxAge, 否則 NaN(界上之值不收)', function() {
        //規格: 給 opt.maxAge 時, 所取之最舊之值須「t − 其時刻 < maxAge」, 否則為 [NaN, NaN, NaN]
        let st = [10, 20, 30, 40, 50]
        let sv = [1, 5, 2, 8, 3]
        let r = spreadRecent([49, 50, 100], st, sv, { maxAge: 25 })
        assert.ok(r[0].every((v) => Number.isNaN(v)))
        assert.deepStrictEqual(r[1], [1, 6, 5])
        assert.ok(r[2].every((v) => Number.isNaN(v)))
        //界: t − 最舊 = 20, maxAge 20 ⇒ 不收; maxAge 20.000001 ⇒ 收
        assert.ok(spreadRecent([50], st, sv, { maxAge: 20 })[0].every((v) => Number.isNaN(v)))
        assert.deepStrictEqual(spreadRecent([50], st, sv, { maxAge: 20.000001 })[0], [1, 6, 5])
        //日值有缺日: 每日之值、count 3、maxAge 3 日 ⇒ 須恰為當日與前兩日(缺一日即 NaN)
        let D = 86400000
        let days = [0, 1, 2, 4, 5, 6].map((d) => d * D)
        let v = [10, 11, 12, 14, 15, 16]
        let q = spreadRecent([2.5 * D, 4.5 * D, 5.5 * D, 6.5 * D], days, v, { maxAge: 3 * D })
        assert.deepStrictEqual(q[0], [2, 2, 11])
        assert.ok(q[1].every((x) => Number.isNaN(x)))
        assert.ok(q[2].every((x) => Number.isNaN(x)))
        assert.deepStrictEqual(q[3], [2, 2, 15])
    })

    it('X1f spreadRecent 之重複時刻: 來源同一時刻之多個值皆可得(依來源之次序); 各根之時刻相同者結果相同', function() {
        //規格: 取來源中時刻 <= t 之最近 count 個值(時刻不減, 可重複)
        let st = [10, 20, 20, 30]
        let sv = [1, 5, 2, 9]
        let r = spreadRecent([20, 20, 25, 30], st, sv)
        assert.deepStrictEqual(r, [[1, 4, 3], [1, 4, 3], [1, 4, 3], [4, 7, 5.5]])
        assert.deepStrictEqual(spreadRecent([20], st, sv, { count: 2 }), [[-3, 3, 3.5]])
    })

    it('X1e spreadRecent 之檢測: 時刻(對位用)元素無效或遞減即拒(帶索引); count 為調校值(K3); maxAge 為嚴格鍵', function() {
        //規格: 時刻須為不減之有效數字; srcValues 與 srcTimes 等長; count 非預期改用預設; maxAge 給了而無效即拒
        throwsMsg(assert, () => spreadRecent([2, 1], [1], [1]), 'invalid times[1]: must be not less than the previous element')
        throwsMsg(assert, () => spreadRecent([1], [1, NaN], [1, 2]), 'invalid srcTimes[1]: must be a valid number')
        throwsMsg(assert, () => spreadRecent([1, 'S3CRET'], [1], [1]), 'invalid times[1]: must be a valid number', 'S3CRET')
        throwsMsg(assert, () => spreadRecent([1], [1, 2], [1]), 'invalid srcValues: must be an array with the same length as srcTimes')
        throwsMsg(assert, () => spreadRecent([1], [1], [1], { maxAge: 0 }), 'invalid opt.maxAge: must be a positive number')
        throwsMsg(assert, () => spreadRecent([1], [1], [1], { maxAge: 'S3CRET' }), 'invalid opt.maxAge: must be a positive number', 'S3CRET')
        throwsMsg(assert, () => spreadRecent([1], [1], [1], []), 'invalid opt: must be a readable object')
        //count 非預期 ⇒ 預設 3
        let st = [10, 20, 30, 40, 50]
        let sv = [1, 5, 2, 8, 3]
        for (let bad of [0, -1, 2.5, 'S3CRET']) {
            assert.deepStrictEqual(spreadRecent([50], st, sv, { count: bad }), spreadRecent([50], st, sv))
        }
    })

    it('X2a normValue: 無號 = 近 N 根之最小 ~ 最大映至 −1 ~ +1; 有號 = ÷ 近 N 根之最大絕對值(手算之例)', function() {
        //規格: 有號者 = x ÷ 近 N 根之最大絕對值; 無號者 = 以近 N 根之最小 ~ 最大線性映至 −1 ~ +1
        let u = normValue([1, 3, 2, 5, 4], { window: 3 })
        assert.ok(Array.isArray(u))
        assert.ok(near(u, [NaN, NaN, 0, 1, 1 / 3]))
        let s = normValue([1, -3, 2, 5, -4], { window: 3, signed: true })
        assert.ok(near(s, [NaN, NaN, 2 / 3, 1, -0.8]))
        //視窗內之值全同(無號)⇒ 0; 最大絕對值為 0(有號)⇒ 0; 有號而全同非 0 ⇒ ±1
        assert.ok(near(normValue([2, 2, 2, 2], { window: 2 }), [NaN, 0, 0, 0]))
        assert.ok(near(normValue([0, 0, 0], { window: 2, signed: true }), [NaN, 0, 0]))
        assert.ok(near(normValue([5, 5, 5], { window: 2, signed: true }), [NaN, 1, 1]))
        assert.ok(near(normValue([-5, -5, -5], { window: 2, signed: true }), [NaN, -1, -1]))
    })

    it('X2d 預設視窗 = 90: normValue、normMaxAbs、speed、accel、buildAxes', function() {
        //規格: opt.window 預設 90(各函數)
        let x = distinct(260, 13)
        let fs = [
            (o) => normValue(x, o),
            (o) => normMaxAbs(x, o),
            (o) => speed(x, o),
            (o) => accel(x, o),
            (o) => buildAxes([{ name: 'a', values: x }], o).map((a) => a.values).flat(),
        ]
        for (let f of fs) {
            let d = f()
            assert.ok(near(d, f({ window: 90 })))
            assert.ok(!near(d, f({ window: 89 })))
        }
    })

    it('X2b normValue: 與逐點之定義相同(含視窗不足、缺值之窗、有號 / 無號); 非有效數字為缺值', function() {
        //規格: 視窗 = 第 i − N + 1 ~ i 根(含當根); 視窗不足 N 根或視窗內有缺值者為 NaN
        let x = distinct(260, 3)
        x[100] = NaN
        x[101] = NaN
        for (let W of [1, 2, 7, 30]) {
            for (let signed of [false, true]) {
                assert.ok(near(normValue(x, { window: W, signed }), defNorm(x, W, signed)), `W ${W} signed ${signed}`)
            }
        }
        assert.ok(near(normValue(x), defNorm(x, 90, false)))
        //缺值之影響範圍: 第 100、101 根之後 W − 1 根亦為 NaN
        let r = normValue(x, { window: 7 })
        assert.ok(Number.isNaN(r[107]) && Number.isFinite(r[108]) && Number.isFinite(r[99]))
        //非有效數字之各種寫法 = NaN
        let z = x.slice()
        z[100] = null
        z[101] = '-'
        assert.deepStrictEqual(normValue(z, { window: 7 }), r)
        //數字字串
        assert.deepStrictEqual(normValue(x.map((v) => String(v)), { window: 7 }), r)
    })

    it('X2e normValue 之極端量級: 全距溢位(−1e308 ~ 1e308)與次正規數仍得正確之值(移入前得 NaN)', function() {
        //規格: 無號者以最小 ~ 最大映至 −1 ~ +1(全距溢位時以半值計算, 比值不變)
        //前提: 全距溢位
        assert.strictEqual(1e308 - (-1e308), Infinity)
        assert.ok(sameArr(normValue([-1e308, 0, 1e308, 5e307], { window: 3 }), [NaN, NaN, 1, 0]))
        assert.ok(sameArr(normValue([-1e308, 1e308, 0, -1e308], { window: 3 }), [NaN, NaN, 0, -1]))
        let s = normValue([1e-320, 3e-320, 2e-320], { window: 3 })
        assert.ok(near(s, [NaN, NaN, 0], 1e-3))
        let t = normValue([1.7e308, -1.7e308, 1.7e308], { window: 2, signed: true })
        assert.ok(near(t, [NaN, -1, 1]))
        //比值下溢: −5e-324 ÷ 1e308 = −0 ⇒ 記為 0(不輸出 −0)
        assert.ok(Object.is(normValue([1e308, -5e-324], { window: 2, signed: true })[1], 0))
        assert.ok(Object.is(normMaxAbs([1e308, -5e-324], { window: 2 })[1], 0))
        //逐根差 [1e300, −5e-324] ⇒ −5e-324 ÷ 1e300 = −0 ⇒ 0
        assert.ok(Object.is(speed([-1e300, 5e-324, 0], { window: 2 })[2], 0))
    })

    it('X2c normMaxAbs: ÷ 近 N 根之最大絕對值', function() {
        //規格: x ÷ 近 N 根(含當根)之最大絕對值(最大絕對值為 0 者為 0)
        assert.ok(near(normMaxAbs([2, -4, 1, 3], { window: 2 }), [NaN, -1, 0.25, 1]))
        assert.ok(near(normMaxAbs([0, 0, 5], { window: 2 }), [NaN, 0, 1]))
        let x = distinct(150, 9)
        assert.ok(near(normMaxAbs(x, { window: 11 }), defMaxAbs(x, 11)))
    })

    it('X3a speed = 逐根差之近 N 根最大絕對值正規化; accel = 逐根差之差(非正規化後之速度之差)之正規化', function() {
        //規格: 速度 = 值之逐根差再正規化; 加速度 = 速度之原始差之逐根差, 同法正規化
        let v = [0, 1, 3, 6, 10, 15, 21]
        assert.ok(near(speed(v, { window: 2 }), [NaN, NaN, 1, 1, 1, 1, 1]))
        //視窗內之差全為 0(最大絕對值為 0)者為 0
        assert.ok(sameArr(speed([4, 4, 4, 4], { window: 2 }), [NaN, NaN, 0, 0]))
        assert.ok(sameArr(accel([1, 2, 3, 4, 5], { window: 2 }), [NaN, NaN, NaN, 0, 0]))
        assert.ok(near(accel(v, { window: 2 }), [NaN, NaN, NaN, 1, 1, 1, 1]))
        let x = distinct(200, 5)
        assert.ok(near(speed(x, { window: 13 }), defMaxAbs(defDiff(x), 13)))
        assert.ok(near(accel(x, { window: 13 }), defMaxAbs(defDiff(defDiff(x)), 13)))
        //鑑別: 若誤以「正規化後之速度之差」為加速度, 結果不同
        let wrong = defMaxAbs(defDiff(speed(x, { window: 13 })), 13)
        assert.ok(!near(accel(x, { window: 13 }), wrong))
    })

    it('X3c speed、accel 之極端量級: 逐根差溢位(±1e308)時仍得正確之正規化(移入前得 NaN)', function() {
        //規格: 逐根差只供正規化, 量級 > 2^1020 者先以 2 之冪縮放(比值不變)
        let v = [1e308, -1e308, 1e308, 0]
        //逐根差(以半值計): [NaN, −1e308, 1e308, −0.5e308] ⇒ W = 2 之正規化: [NaN, NaN, 1, −0.5]
        assert.ok(near(speed(v, { window: 2 }), [NaN, NaN, 1, -0.5]))
        //二次差(以 1/8 計): [NaN, NaN, 2e308, −1.5e308]/8 ⇒ W = 2: [NaN, NaN, NaN, −0.75]
        assert.ok(near(accel(v, { window: 2 }), [NaN, NaN, NaN, -0.75]))
        //一般量級不縮放(次正規數不失精度)
        let w = [0, 5e-324, 1.5e-323, 1e-323]
        assert.deepStrictEqual(speed(w, { window: 2 }), [NaN, NaN, 1, -0.5])
    })

    it('X3b turnRate: 近 n 根之 n − 1 個變動中(略去 0), 與前一次非零變動反向之次數 ÷ (n − 2)', function() {
        //規格: 轉向率 = c ÷ (n − 2); 視窗內完全不動者為 0; 視窗不足或含缺值者 NaN
        assert.ok(near(turnRate([0, 1, 0, 1, 0], { n: 5 }), [NaN, NaN, NaN, NaN, 1]))
        assert.ok(near(turnRate([0, 1, 1, 0, 0], { n: 5 }), [NaN, NaN, NaN, NaN, 1 / 3]))
        assert.ok(near(turnRate([3, 3, 3, 3], { n: 3 }), [NaN, NaN, 0, 0]))
        assert.ok(near(turnRate([1, 2, 3, 4, 5], { n: 3 }), [NaN, NaN, 0, 0, 0]))
        let x = distinct(120, 11).map((v) => Math.round(v * 2) / 2)
        x[60] = NaN
        assert.ok(near(turnRate(x), defTurn(x, 12)))
        assert.ok(near(turnRate(x, { n: 4 }), defTurn(x, 4)))
    })

    it('X3d 調校值(K3): window、n 給了而非預期 ⇒ 改用預設; opt.debug 時經 funLog 警告(不含輸入值); opt 非一般物件 ⇒ 預設(只有調校值之函數不拒)', function() {
        //規格: 調校值之 opt 鍵非預期改用預設(dspec K3、V4)
        let x = distinct(200, 17)
        let fns = [
            ['normMaxAbs', (o) => normMaxAbs(x, o), 'window'],
            ['speed', (o) => speed(x, o), 'window'],
            ['accel', (o) => accel(x, o), 'window'],
            ['turnRate', (o) => turnRate(x, o), 'n'],
            ['normValue', (o) => normValue(x, o), 'window'],
        ]
        for (let [nm, f, key] of fns) {
            let def = f()
            for (let bad of [0, -3, 2.5, 'S3CRET', NaN, true]) {
                getOptReader.resetWarned()
                let logs = []
                assert.deepStrictEqual(f({ [key]: bad, debug: true, funLog: (m) => logs.push(m) }), def, `${nm} ${String(bad)}`)
                assert.strictEqual(logs.length, 1, nm)
                assert.ok(logs[0].startsWith(`[w-trade-trend ${nm}] invalid opt.${key}: must be `) && !logs[0].includes('S3CRET'), logs[0])
            }
            if (nm !== 'normValue') {
                for (let bad of [[], 'S3CRET', 7, new Map()]) {
                    assert.deepStrictEqual(f(bad), def, nm)
                }
            }
        }
        //turnRate 之 n = 2 ⇒ 預設 12
        assert.deepStrictEqual(turnRate(x, { n: 2 }), turnRate(x))
    })

    it('X2f normValue 之 signed 為嚴格鍵: 給了而非布林即拒; opt 非一般物件即拒; 嚴格鍵先讀(拋錯前不發調校值之警告)', function() {
        //規格: opt.signed 決定正規化之口徑, 給了而無效即拋錯; 有嚴格鍵與調校值之函數先讀嚴格鍵(外審 F10)
        throwsMsg(assert, () => normValue([1, 2], { signed: 'S3CRET' }), 'invalid opt.signed: must be a boolean', 'S3CRET')
        let calls = [
            () => normValue([1, 2], { signed: 1, window: 0, debug: true, funLog: (m) => logs.push(m) }),
            () => spreadRecent([1], [1], [1], { maxAge: -1, count: 0, debug: true, funLog: (m) => logs.push(m) }),
            () => buildAxes([{ name: 'a', values: [1, 2] }], { kinds: ['x'], window: 0, debug: true, funLog: (m) => logs.push(m) }),
        ]
        let logs = []
        for (let f of calls) {
            getOptReader.resetWarned()
            logs = []
            assert.throws(f)
            assert.deepStrictEqual(logs, [])
        }
        throwsMsg(assert, () => normValue([1, 2], { signed: 1 }), 'invalid opt.signed: must be a boolean')
        throwsMsg(assert, () => normValue([1, 2], []), 'invalid opt: must be a readable object')
        assert.deepStrictEqual(normValue([1, 2, 3], { signed: null }), normValue([1, 2, 3]))
    })

    it('X4a spreadColumns: 三條欄之名稱與有號(起訖有號、幅度無號、中點依 signedMid); 列之檢測帶索引; 嚴格鍵', function() {
        //規格: 起訖差為有號、幅度為無號、中點依 opt.signedMid
        let rows = [[1, 2, 3], [4, 5, 6], [7, 8, NaN]]
        let c = spreadColumns('idx', rows, { signedMid: true, labels: ['d', 'r', 'm'] })
        assert.deepStrictEqual(c.map((x) => [x.name, x.signed]), [['idx|d', true], ['idx|r', false], ['idx|m', true]])
        assert.deepStrictEqual(c[0].values, [1, 4, 7])
        assert.ok(sameArr(c[2].values, [3, 6, NaN]))
        assert.deepStrictEqual(spreadColumns('p', rows).map((x) => [x.name, x.signed]), [['p|delta', true], ['p|range', false], ['p|mid', false]])
        assert.ok(sameArr(spreadColumns('p', [['1', null, '-']])[1].values, [NaN]))
        throwsMsg(assert, () => spreadColumns('', rows), 'invalid name: must be a non-empty string')
        throwsMsg(assert, () => spreadColumns('p', [[1, 2, 3], [1, 2]]), 'invalid rows[1]: must be an array of 3 elements [delta, range, mid]')
        throwsMsg(assert, () => spreadColumns('p', [[1, 2, 3, 4]]), 'invalid rows[0]: must be an array of 3 elements [delta, range, mid]')
        throwsMsg(assert, () => spreadColumns('p', ['S3CRET']), 'invalid rows[0]: must be an array', 'S3CRET')
        throwsMsg(assert, () => spreadColumns('p', rows, { labels: ['a', 'a', 'b'] }), 'invalid opt.labels[1]: must be a non-empty string and not repeated')
        throwsMsg(assert, () => spreadColumns('p', rows, { labels: ['a', 'b', ''] }), 'invalid opt.labels[2]: must be a non-empty string and not repeated')
        throwsMsg(assert, () => spreadColumns('p', rows, { labels: ['a', 'b'] }), 'invalid opt.labels: must be an array of 3 distinct non-empty strings')
        throwsMsg(assert, () => spreadColumns('p', rows, { signedMid: 'yes' }), 'invalid opt.signedMid: must be a boolean')
        throwsMsg(assert, () => spreadColumns('p', rows, []), 'invalid opt: must be a readable object')
    })

    it('X4b buildAxes: 依型態之次序、型態內依欄之次序; 各軸 = 各函數之結果(轉向率算在值之上); 欄數不限', function() {
        //規格: 對每條原始量之欄算四種型態; 排列依 opt.kinds 之次序, 每種型態內依欄之次序; 軸名 = `${欄名}|${型態}`
        let cols = [
            { name: 'a', values: distinct(150, 21), signed: true },
            { name: 'b', values: distinct(150, 22) },
            { name: 'c', values: distinct(150, 23), signed: false },
        ]
        let ax = buildAxes(cols, { window: 20, turnN: 6 })
        assert.deepStrictEqual(ax.map((x) => x.name), KINDS.flatMap((k) => ['a', 'b', 'c'].map((c) => `${c}|${k}`)))
        cols.forEach((c, j) => {
            let val = normValue(c.values, { window: 20, signed: c.signed === true })
            assert.ok(sameArr(ax[j].values, val))
            assert.ok(sameArr(ax[3 + j].values, speed(val, { window: 20 })))
            assert.ok(sameArr(ax[6 + j].values, accel(val, { window: 20 })))
            assert.ok(sameArr(ax[9 + j].values, turnRate(val, { n: 6 })))
        })
        let ax2 = buildAxes(cols, { window: 20, kinds: ['turn', 'value'] })
        assert.deepStrictEqual(ax2.map((x) => [x.column, x.kind]), [['a', 'turn'], ['b', 'turn'], ['c', 'turn'], ['a', 'value'], ['b', 'value'], ['c', 'value']])
        assert.ok(sameArr(ax2[0].values, turnRate(normValue(cols[0].values, { window: 20, signed: true }))))
        assert.strictEqual(buildAxes([{ name: 'x', values: distinct(100, 1) }]).length, 4)
    })

    it('X4c buildAxes 之檢測: 欄帶索引之訊息; kinds 為嚴格鍵; window、turnN 為調校值', function() {
        //規格: 欄名非空且不重複、各欄等長、signed 為布林或未給; kinds 為 KINDS 之子集且不重複
        throwsMsg(assert, () => buildAxes([]), 'invalid columns: must be a non-empty array')
        throwsMsg(assert, () => buildAxes([{ name: 'a', values: [1, 2] }, { name: 'a', values: [1, 2] }]), 'invalid columns[1].name: must be different from the names of the previous columns')
        throwsMsg(assert, () => buildAxes([{ name: 'a', values: [1, 2] }, { name: 'b', values: [1] }]), 'invalid columns[1].values: must be an array with the same length as columns[0].values')
        throwsMsg(assert, () => buildAxes([{ name: 'a', values: [1, 2], signed: 1 }]), 'invalid columns[0].signed: must be a boolean')
        throwsMsg(assert, () => buildAxes([{ name: '', values: [1, 2] }]), 'invalid columns[0].name: must be a non-empty string')
        throwsMsg(assert, () => buildAxes(['S3CRET']), 'invalid columns[0]: must be an object { name, values, signed }', 'S3CRET')
        throwsMsg(assert, () => buildAxes([{ name: 'a', values: 'S3CRET' }]), 'invalid columns[0].values: must be an array', 'S3CRET')
        throwsMsg(assert, () => buildAxes([{ name: 'a', values: [1, 2] }], { kinds: ['value', 'value'] }), 'invalid opt.kinds[1]: must be one of value, speed, accel, turn and not repeated')
        throwsMsg(assert, () => buildAxes([{ name: 'a', values: [1, 2] }], { kinds: ['vol'] }), 'invalid opt.kinds[0]: must be one of value, speed, accel, turn and not repeated')
        throwsMsg(assert, () => buildAxes([{ name: 'a', values: [1, 2] }], { kinds: [] }), 'invalid opt.kinds: must be a non-empty array of distinct kinds from value, speed, accel, turn')
        throwsMsg(assert, () => buildAxes([{ name: 'a', values: [1, 2] }], []), 'invalid opt: must be a readable object')
        let cols = [{ name: 'a', values: distinct(120, 2) }]
        assert.deepStrictEqual(buildAxes(cols, { window: 0, turnN: 2 }), buildAxes(cols))
        //值之元素: 非有效數字為缺值(不拒)
        assert.doesNotThrow(() => buildAxes([{ name: 'a', values: [1, 'x', null] }]))
        //signed 為 null 視為未給(false)
        assert.deepStrictEqual(buildAxes([{ name: 'a', values: cols[0].values, signed: null }]), buildAxes([{ name: 'a', values: cols[0].values, signed: false }]))
    })

})
