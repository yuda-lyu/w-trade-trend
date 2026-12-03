import assert from 'assert'
import normValue from '../src/normValue.mjs'
import normMaxAbs from '../src/normMaxAbs.mjs'
import speed from '../src/speed.mjs'
import accel from '../src/accel.mjs'
import turnRate from '../src/turnRate.mjs'
import buildAxes from '../src/buildAxes.mjs'
import spreadRecent from '../src/spreadRecent.mjs'
import baseReturn from '../src/baseReturn.mjs'
import baseMaRatio from '../src/baseMaRatio.mjs'
import touchBalance from '../src/touchBalance.mjs'
import twoSegmentRate from '../src/twoSegmentRate.mjs'
import { distinct, barsOf } from './tools/synth.mjs'


//規格出處: 規則帳本 C2(特徵類函數只用當根及其以前之資料)
//每個特徵類函數兩案: ①截短於第 K 根(只給前 K 根), 其前之輸出不變; ②改動第 K 根以後之輸入(逐根不同之改動), 其前之輸出不變且其後至少一處改變


let N = 320
let K = 250
let same = (a, b, n) => {
    for (let i = 0; i < n; i++) {
        if (!Object.is(a[i], b[i])) {
            return false
        }
    }
    return true
}
//逐根不同之改動(乘以隨位置變化之係數, 另加隨位置變化之偏移)
let modNum = (a, k0, base = 0.37) => a.map((v, i) => (i >= k0 ? v * (1 + (i - k0 + 1) * base) + ((i % 5) - 2) * 0.11 : v))
let modPos = (a, k0) => a.map((v, i) => (i >= k0 ? v * (1 + (i - k0 + 1) * 0.07) : v))

let x0 = distinct(N, 5)
let y0 = distinct(N, 6)
let bars = barsOf(N, 9)
let bt = Array.from({ length: N }, (_, i) => i * 10 + 5)
let st = Array.from({ length: N * 2 }, (_, i) => i * 5)
let sv = distinct(N * 2, 8)

//[名稱, 以輸入算輸出, 輸入, 類別]
let CASES = [
    ['normValue', (I) => normValue(I.x, { window: 30 }), { x: x0 }],
    ['normValue(signed)', (I) => normValue(I.x, { window: 30, signed: true }), { x: x0 }],
    ['normMaxAbs', (I) => normMaxAbs(I.x, { window: 30 }), { x: x0 }],
    ['speed', (I) => speed(I.x, { window: 30 }), { x: x0 }],
    ['accel', (I) => accel(I.x, { window: 30 }), { x: x0 }],
    ['turnRate', (I) => turnRate(I.x.map((v) => Math.round(v * 4)), { n: 12 }), { x: x0 }],
    ['buildAxes', null, { x: x0, y: y0 }, 'flat'],
    ['baseReturn', (I) => baseReturn(I.c, 14), { c: bars.close }],
    ['baseMaRatio', (I) => baseMaRatio(I.c, 14), { c: bars.close }],
    ['touchBalance.sigma', (I) => touchBalance({ high: I.h, low: I.l, close: I.c }, 3, { volWindow: 20 }).sigma, { h: bars.high, l: bars.low, c: bars.close }],
    ['twoSegmentRate.rate', (I) => twoSegmentRate([I.x, I.y], { n: 7, m: 2, dirAxis: 1 }).rate, { x: x0, y: y0 }],
    ['twoSegmentRate.sign', (I) => twoSegmentRate([I.x, I.y], { n: 7, m: 2, dirAxis: 1 }).sign, { x: x0, y: y0 }],
]


describe('unit-causal', function() {

    for (let [name, run, inputs, kind] of CASES) {

        it(`C2 ${name}: 截短於第 K 根 ⇒ 其前之輸出不變; 改動第 K 根以後之輸入 ⇒ 其前之輸出不變、其後有變`, function() {
            //規格: 特徵類函數只用當根及其以前之資料
            let cut = {}
            let mod = {}
            for (let [k, v] of Object.entries(inputs)) {
                cut[k] = v.slice(0, K)
                mod[k] = k === 'c' || k === 'h' || k === 'l' ? modPos(v, K) : modNum(v, K)
            }
            if (kind === 'flat') {
                //buildAxes 之輸出為多軸: 逐軸比對前 K 根
                let mk = (I) => buildAxes([{ name: 'a', values: I.x }, { name: 'b', values: I.y, signed: true }], { window: 30 })
                let A = mk(inputs)
                let B = mk(cut)
                let M = mk(mod)
                A.forEach((a, j) => {
                    assert.ok(same(a.values, B[j].values, K), `截短 ${a.name}`)
                    assert.ok(same(a.values, M[j].values, K), `改動 ${a.name}`)
                    assert.ok(!same(a.values.slice(K), M[j].values.slice(K), N - K), `其後有變 ${a.name}`)
                })
                return
            }
            let full = run(inputs)
            let short = run(cut)
            assert.strictEqual(short.length, K)
            assert.ok(same(full, short, K), '截短')
            let after = run(mod)
            assert.ok(same(full, after, K), '改動 K 以後')
            assert.ok(!same(full.slice(K), after.slice(K), N - K), '其後有變(鑑別)')
            //鑑別: 前 K 根之輸出有可算之值
            assert.ok(full.slice(0, K).some(Number.isFinite))
        })

    }

    it('C2 speed、accel 之縮放亦只依當根以前: 其後出現極大之值(1e308)不改變其前之輸出(次正規數之段)', function() {
        //規格: 逐根差前之 2 之冪縮放只依該根之視窗所需之範圍決定(外審指出: 以全序列決定時其前之輸出隨其後之極大值改變)
        let w = [0, 5e-324, 1.5e-323, 1e-323, 2e-323, 5e-324]
        let wf = [...w, 1e308, -1e308]
        let sp = speed(w, { window: 2 })
        let ac = accel(w, { window: 2 })
        //鑑別之前提: 其前之輸出有非 0 之可算值
        assert.ok(sp.some((v) => Number.isFinite(v) && v !== 0) && ac.some((v) => Number.isFinite(v) && v !== 0))
        assert.deepStrictEqual(speed(wf, { window: 2 }).slice(0, w.length), sp)
        assert.deepStrictEqual(accel(wf, { window: 2 }).slice(0, w.length), ac)
        let ax = (v) => buildAxes([{ name: 'a', values: v, signed: true }], { window: 3, kinds: ['speed', 'accel'] }).map((u) => u.values)
        let A = ax(w)
        let B = ax(wf)
        A.forEach((a, j) => assert.deepStrictEqual(B[j].slice(0, w.length), a))
    })

    it('C2 spreadRecent: 改動可得時刻晚於第 K 根之來源值 ⇒ 其前之輸出不變; 截短各根 ⇒ 其前之輸出不變', function() {
        //規格: 每根只取來源中時刻 <= 該根之可得時刻者
        let full = spreadRecent(bt, st, sv, { count: 3 })
        let short = spreadRecent(bt.slice(0, K), st, sv, { count: 3 })
        assert.deepStrictEqual(short, full.slice(0, K))
        let tK = bt[K - 1]
        let sv2 = sv.map((v, j) => (st[j] > tK ? v * (1 + j * 0.3) + 1 : v))
        let after = spreadRecent(bt, st, sv2, { count: 3 })
        assert.deepStrictEqual(after.slice(0, K), full.slice(0, K))
        assert.notDeepStrictEqual(after.slice(K), full.slice(K))
    })

})
