import assert from 'assert/strict'
import fitGradeProbs from 'w-statistic/src/fitGradeProbs.mjs'
import touchReward from '../src/touchReward.mjs'
import fitMove from '../src/fitMove.mjs'
import estimateMove from '../src/estimateMove.mjs'
import { lcg, sameDeep, throwsMsg } from './tools/synth.mjs'
import { tickBars, tickStops } from './tools/refReward.mjs'
import { runFlow } from './tools/moveFlow.mjs'


//規格出處: 規則帳本 E1(fitMove)、E2(estimateMove)、C1(輸入之檢測)與 src/fitMove.mjs、src/estimateMove.mjs 之 JSDoc


let SECRET = 'S3CRET-move'
let KEYS = ['reach', 'stop', 'reward', 'bars']

//mkItem, 一條序列: 分數含 0、缺值與正負(絕對值至多 1); 結果以分數之號為方向
let mkItem = (seed, n = 500, multiples = [1, 2, 3]) => {
    let rnd = lcg(seed)
    let b = tickBars(n, rnd, true)
    let score = Array.from({ length: n }, () => {
        let u = rnd()
        let v = rnd() * 2 - 1
        return u < 0.05 ? 0 : (u < 0.1 ? NaN : v)
    })
    return { score, result: touchReward(b, score.map((v) => Math.sign(v)), tickStops(b, rnd), 6, { multiples }), lo: 15, hi: n - 20 }
}

//hand, 由逐根 [分數, 各倍數之 outcome, 各倍數之 reward, 各倍數之 bars] 直接組成一條序列(方向取分數之號)
let hand = (multiples, rows) => {
    let col = (j) => multiples.map((_, k) => rows.map((r) => r[j][k]))
    return { score: rows.map((r) => r[0]), result: { multiples, side: rows.map((r) => Math.sign(r[0])), outcome: col(1), reward: col(2), bars: col(3) }, lo: 0, hi: rows.length }
}

//numbersOf, 物件內全部數值(含巢狀)
let numbersOf = (o) => (typeof o === 'number' ? [o] : (o && typeof o === 'object' ? Object.values(o).flatMap((v) => numbersOf(v)) : []))


describe('unit-move', function() {

    it('E1a fitMove 與獨立計數相符: 各級與全體之根數、達到與碰止損之比例、結果與所需根數之平均; 多條序列合併; lo 含而 hi 不含', function() {
        //規格: 級 = 嚴格大於之分界之個數; 只計分數不為 0 且全部倍數皆有結果之根; 比例與平均皆以該級之根數為分母
        let data = [mkItem(101), mkItem(102, 400), mkItem(103, 300)]
        let edges = [0.25, 0.8]
        let m = fitMove(data, { edges, minCount: 1 })
        let bag = [[], [], []]
        for (let d of data) {
            d.score.forEach((s, i) => {
                let r = d.result
                if (i >= d.lo && i < d.hi && Math.abs(s) > 0 && [0, 1, 2].every((k) => !Number.isNaN(r.outcome[k][i]))) {
                    bag[edges.filter((e) => Math.abs(s) > e).length].push([0, 1, 2].map((k) => [r.outcome[k][i], r.reward[k][i], r.bars[k][i]]))
                }
            })
        }
        assert.ok(bag.every((v) => v.length > 80), `${bag.map((v) => v.length)}`)
        let check = (g, list, nm) => {
            assert.equal(g.count, list.length, nm)
            for (let k = 0; k < 3; k++) {
                let mean = (f) => list.reduce((t, c) => t + f(c[k]), 0) / list.length
                let want = { reach: mean((c) => (c[0] === 1 ? 1 : 0)), stop: mean((c) => (c[0] === -1 ? 1 : 0)), reward: mean((c) => c[1]), bars: mean((c) => c[2]) }
                for (let key of KEYS) {
                    assert.ok(Math.abs(g[key][k] - want[key]) < 1e-12 * Math.max(1, Math.abs(want[key])), `${nm} ${key} ${k}`)
                }
            }
        }
        bag.forEach((list, g) => check(m.grades[g], list, `級 ${g}`))
        check(m.base, bag.flat(), '全體')
        assert.deepEqual([m.multiples, m.edges, m.grades.map((g) => g.fallback), m.base.fallback], [[1, 2, 3], edges, [false, false, false], false])
        assert.deepEqual([Object.keys(m), Object.keys(m.base), Object.keys(m.grades[0])], [['multiples', 'edges', 'base', 'grades'], ['count', 'fallback', ...KEYS], ['count', 'fallback', ...KEYS]])
        //前提: 期滿者亦有(達到與碰止損之和小於 1), 三級互異
        assert.ok(m.grades.every((g) => g.reach[2] + g.stop[2] < 0.999) && new Set(m.grades.map((g) => g.reward[0])).size === 3)
        //數字字串與經 JSON 往返(NaN 變 null)之結果相同
        assert.ok(sameDeep(fitMove(JSON.parse(JSON.stringify(data)), { edges: ['0.25', '0.8'], minCount: '1' }), m))
    })

    it('E1b 分級: 恰在分界者屬較低之級(正負皆然)、稍大者屬較高之級; 預設分界 1/3、2/3; 預設最少根數 30(恰 30 根不退回、29 根退回)', function() {
        //規格: 級 = |分數| 嚴格大於之分界之個數
        let row = (s) => [s, [1], [1], [1]]
        let counts = (scores, opt) => fitMove([hand([1], scores.map((s) => row(s)))], opt).grades.map((g) => g.count)
        assert.deepEqual(counts([0.5, -0.5, 0.25, 0.500001, -0.500001, 2, -2.000001, 9], { edges: [0.5, 2] }), [3, 3, 2])
        assert.deepEqual(fitMove([hand([1], [row(1)])]).edges, [1 / 3, 2 / 3])
        assert.deepEqual(counts([0.33, 1 / 3, 0.34, -0.66, 2 / 3, 0.67]), [2, 3, 1])
        for (let [n, fb] of [[30, false], [29, true]]) {
            let m = fitMove([hand([1], Array.from({ length: 100 }, (_, i) => row(i < n ? 0.9 : 0.1)))])
            assert.deepEqual([m.grades[2].count, m.grades[2].fallback, m.grades[0].fallback], [n, fb, false])
        }
    })

    it('E1c 全體與各級之關係(手算): 某一級沒有根、根數不足、全部級皆退回、只有一個倍數、不分級(edges 為空陣列)', function() {
        //規格: 退回之級四個量皆取全體之值而 count 仍為自己之根數; 沒有根之級必退回(minCount 為 0 亦然); 全體恆由全部可計之根算得
        let rows = [
            [0.1, [1, -1], [1, -1], [1, 2]],
            [-0.2, [0, 0], [0.5, 0.5], [4, 4]],
            [0.6, [1, 1], [1, 2], [2, 3]],
            [-0.7, [-1, -1], [-1, -1], [1, 1]],
        ]
        let data = [hand([1, 2], rows)]
        let base = { count: 4, fallback: false, reach: [0.5, 0.25], stop: [0.25, 0.5], reward: [0.375, 0.125], bars: [2, 2.5] }
        let low = { count: 2, fallback: false, reach: [0.5, 0], stop: [0, 0.5], reward: [0.75, -0.25], bars: [2.5, 3] }
        let high = { count: 2, fallback: false, reach: [0.5, 0.5], stop: [0.5, 0.5], reward: [0, 0.5], bars: [1.5, 2] }
        let asBase = (count) => ({ ...base, count, fallback: true })
        let none = asBase(0)
        //各級皆有根
        assert.deepEqual(fitMove(data, { edges: [0.5], minCount: 2 }), { multiples: [1, 2], edges: [0.5], base, grades: [low, high] })
        //某一級沒有根: 居中者與最高者; minCount 為 0 亦退回
        for (let minCount of [0, 1]) {
            assert.deepEqual(fitMove(data, { edges: [0.3, 0.5, 5], minCount }), { multiples: [1, 2], edges: [0.3, 0.5, 5], base, grades: [low, none, high, none] })
        }
        //全部級皆退回(預設之最少根數 30)
        assert.deepEqual(fitMove(data, { edges: [0.5] }), { multiples: [1, 2], edges: [0.5], base, grades: [asBase(2), asBase(2)] })
        //只有一個倍數
        let one = [hand([2], rows.map((r) => [r[0], [r[1][1]], [r[2][1]], [r[3][1]]]))]
        let cut = (g) => ({ ...g, ...Object.fromEntries(KEYS.map((k) => [k, [g[k][1]]])) })
        assert.deepEqual(fitMove(one, { edges: [0.5], minCount: 1 }), { multiples: [2], edges: [0.5], base: cut(base), grades: [cut(low), cut(high)] })
        //不分級: 唯一之級即全體; 根數不足時值相同而標示退回
        assert.deepEqual(fitMove(data, { edges: [], minCount: 4 }), { multiples: [1, 2], edges: [], base, grades: [base] })
        assert.deepEqual(fitMove(data, { edges: [], minCount: 5 }), { multiples: [1, 2], edges: [], base, grades: [asBase(4)] })
    })

    it('E1d 結果與先後無關: 序列之次序、根之次序、同一條拆成相接之兩段, 結果皆逐值相同; 量級懸殊而相消者亦然', function() {
        //規格: 平均由 w-statistic 之 fitGradeMeans 計算, 不隨各根之先後而變
        let data = [mkItem(111), mkItem(112), mkItem(113)]
        let opt = { edges: [0.4] }
        let m = fitMove(data, opt)
        let rev = (d) => {
            let r = (a) => a.slice().reverse()
            let n = d.score.length
            return { score: r(d.score), result: { multiples: d.result.multiples, side: r(d.result.side), ...Object.fromEntries(['outcome', 'reward', 'bars'].map((k) => [k, d.result[k].map(r)])) }, lo: n - d.hi, hi: n - d.lo }
        }
        assert.ok(sameDeep(fitMove([data[2], data[0], data[1]], opt), m))
        assert.ok(sameDeep(fitMove(data.map((d) => rev(d)), opt), m))
        assert.ok(sameDeep(fitMove(data.flatMap((d) => [{ ...d, hi: 200 }, { ...d, lo: 200 }]), opt), m))
        let vs = [1e16, 1, -1e16, 1, 3e15, -3e15]
        for (let ord of [[0, 1, 2, 3, 4, 5], [1, 3, 0, 2, 4, 5], [5, 2, 3, 1, 0, 4]]) {
            let q = fitMove([hand([1], ord.map((j) => [0.5, [0], [vs[j]], [1]]))], { edges: [], minCount: 0 })
            assert.equal(q.base.reward[0], 1 / 3, `${ord}`)
        }
    })

    it('E1e 各倍數之樣本相同: 任一倍數之任一個量不可算之根, 全部倍數皆不計; 分數為 0 或缺值之根不計', function() {
        //規格: 只計分數不為 0 且全部倍數皆有結果之根
        let mk = () => hand([1, 2], [[0.1, [1, 1], [1, 2], [1, 2]], [0.1, [1, -1], [1, -1], [1, 2]], [-0.1, [-1, -1], [-1, -1], [1, 1]]])
        let fit = (d) => {
            let b = fitMove([d], { edges: [], minCount: 0 }).base
            return [b.count, b.reach, b.reward]
        }
        assert.deepEqual(fit(mk()), [3, [2 / 3, 1 / 3], [1 / 3, 0]])
        for (let key of ['outcome', 'reward', 'bars']) {
            for (let k of [0, 1]) {
                for (let bad of [NaN, null, Infinity]) {
                    let d = mk()
                    d.result[key][k][0] = bad
                    assert.deepEqual(fit(d), [2, [0.5, 0], [0, -1]], `${key} ${k} ${bad}`)
                }
            }
        }
        for (let s of [0, NaN, null]) {
            let d = mk()
            d.score[0] = s
            assert.deepEqual(fit(d), [2, [0.5, 0], [0, -1]], `${s}`)
        }
    })

    it('E1f 分數之號與結果之方向不同者拋錯(防錯開一根): 區間內逐根核對, 結果不可算者亦核; 分數為 0 或缺值之根與區間以外不核', function() {
        //規格: 分數之號須與 result.side 相同, 否則拋錯(帶索引)
        let d = mkItem(121)
        let msg = (i) => `invalid data[0].score[${i}]: must be a number with the same sign as data[0].result.side[${i}]`
        let put = (i, v) => ({ ...d, score: d.score.map((s, q) => (q === i ? v : s)) })
        let known = (q) => !Number.isNaN(d.result.outcome[2][q])
        let i = d.score.findIndex((s, q) => q > 100 && s > 0 && known(q))
        throwsMsg(assert, () => fitMove([put(i, -0.4)]), msg(i))
        //區間以外不核: 終點不含、起點含
        assert.doesNotThrow(() => fitMove([{ ...put(i, -0.4), hi: i }]))
        throwsMsg(assert, () => fitMove([{ ...put(i, -0.4), hi: i + 1 }]), msg(i))
        assert.doesNotThrow(() => fitMove([{ ...put(i, -0.4), lo: i + 1 }]))
        throwsMsg(assert, () => fitMove([{ ...put(i, -0.4), lo: i }]), msg(i))
        //該根不計者不核
        assert.doesNotThrow(() => fitMove([put(i, 0)]))
        assert.doesNotThrow(() => fitMove([put(i, NaN)]))
        //有分數而結果所用之方向為 0 或缺值(結果因而不可算): 同為錯位
        for (let want of [0, NaN]) {
            let j = d.result.side.findIndex((s, q) => q > 100 && Object.is(s, want))
            throwsMsg(assert, () => fitMove([put(j, 0.4)]), msg(j))
        }
        //方向相符而結果不可算: 不拋錯、只是不計
        let u = d.score.findIndex((s, q) => q > 100 && q < d.hi && s > 0 && !known(q))
        assert.ok(u > 0)
        assert.equal(fitMove([d]).base.count, fitMove([put(u, 0)]).base.count)
        //整條錯開一根
        assert.throws(() => fitMove([{ ...d, score: [NaN, ...d.score.slice(0, -1)] }]), /same sign/)
        //第 2 條錯位者指明第幾條
        throwsMsg(assert, () => fitMove([d, put(i, -0.4)]), msg(i).replace(/data\[0\]/g, 'data[1]'))
    })

    it('E1g 起訖點之判準與訊息同 w-statistic 之 fitGradeProbs(lo < hi <= 長度): 兩者對同一組起訖點之收拒相同、拒收之句型相同', function() {
        //規格: 帳本 E1; lo 等於 hi(空區間)於讀取時即拒
        let d = hand([1], Array.from({ length: 10 }, () => [0.5, [1], [1], [1]]))
        let run = (f) => {
            try {
                f()
                return 'ok'
            }
            catch (err) {
                return err.message
            }
        }
        let got = { ok: 0, no: 0 }
        for (let lo of [0, 3, 9, 10, 11, -1, 1.5, '3', null, SECRET]) {
            for (let hi of [0, 1, 3, 4, 10, 11, -1, '4', undefined, SECRET]) {
                let a = run(() => fitMove([{ ...d, lo, hi }]))
                let b = run(() => fitGradeProbs([{ grade: new Array(10).fill(0), label: new Array(10).fill(1), lo, hi }], 1))
                assert.equal(a, b.replace('the length of grade', 'the length of score'), `${String(lo)} ${String(hi)}`)
                got[a === 'ok' ? 'ok' : 'no']++
            }
        }
        assert.ok(got.ok > 5 && got.no > 30, JSON.stringify(got))
        throwsMsg(assert, () => fitMove([{ ...d, lo: 3, hi: 3 }]), 'invalid data[0].hi: must be an integer with lo < hi <= the length of score')
    })

    it('E1h 輸入之檢測: 資料之形狀、各欄之長度與值域、倍數不一致、無可計之根、嚴格鍵, 皆以固定訊息拒絕而不含傳入之值', function() {
        //規格: C1
        let a = mkItem(131, 60)
        let res = (o) => [{ ...a, result: { ...a.result, ...o } }]
        let cases = [
            [SECRET, undefined, 'invalid data: must be an array'],
            [[], undefined, 'invalid data: must be a non-empty array of { score, result, lo, hi }'],
            [[a, SECRET], undefined, 'invalid data[1]: must be an object { score, result, lo, hi }'],
            [[{ ...a, score: SECRET }], undefined, 'invalid data[0].score: must be an array'],
            [[{ ...a, result: SECRET }], undefined, 'invalid data[0].result: must be an object { multiples, side, outcome, reward, bars } (the result of touchReward)'],
            [res({ multiples: [] }), undefined, 'invalid data[0].result.multiples: must be a non-empty array'],
            [res({ multiples: [1, 3, 2] }), undefined, 'invalid data[0].result.multiples[2]: must be greater than the previous element'],
            [res({ side: a.result.side.slice(1) }), undefined, 'invalid data[0].result.side: must be an array with the same length as score'],
            [res({ side: a.result.side.map(() => 5) }), undefined, 'invalid data[0].result.side[0]: must be -1, 0, 1 or a missing value'],
            [res({ outcome: SECRET }), undefined, 'invalid data[0].result.outcome: must be an array'],
            [res({ outcome: a.result.outcome.slice(1) }), undefined, 'invalid data[0].result.outcome: must be an array with one row per multiple'],
            [res({ outcome: a.result.outcome.map((r) => r.map(() => 2)) }), undefined, 'invalid data[0].result.outcome[0][0]: must be -1, 0, 1 or a missing value'],
            [res({ reward: [...a.result.reward, []] }), undefined, 'invalid data[0].result.reward: must be an array with one row per multiple'],
            [res({ reward: a.result.reward.map((r, k) => (k === 1 ? r.slice(1) : r)) }), undefined, 'invalid data[0].result.reward[1]: must be an array with the same length as score'],
            [res({ bars: a.result.bars.map((r, k) => (k === 2 ? SECRET : r)) }), undefined, 'invalid data[0].result.bars[2]: must be an array'],
            [res({ bars: a.result.bars.map((r) => r.map(() => 0)) }), undefined, 'invalid data[0].result.bars[0][0]: must be a positive number or a missing value'],
            [[a, mkItem(132, 60, [1, 2])], undefined, 'invalid data[1].result.multiples: must be the same as data[0].result.multiples'],
            [[a, mkItem(132, 60, [1, 2, 4])], undefined, 'invalid data[1].result.multiples: must be the same as data[0].result.multiples'],
            [[{ ...a, score: a.score.map(() => 0) }], undefined, 'invalid data: must be data with at least one bar whose score is not 0 and whose results are all given'],
            [[a], SECRET, 'invalid opt: must be a readable object'],
            [[a], { edges: SECRET }, 'invalid opt.edges: must be an array'],
            [[a], { edges: [0.5, 0.5] }, 'invalid opt.edges[1]: must be greater than the previous element'],
            [[a], { edges: [0, 0.5] }, 'invalid opt.edges[0]: must be a positive number'],
            [[a], { minCount: SECRET }, 'invalid opt.minCount: must be a non-negative integer'],
            [[a], { minCount: -1 }, 'invalid opt.minCount: must be a non-negative integer'],
            //設定於計算之前檢測: 資料同時無可計之根者, 先報設定
            [[{ ...a, score: a.score.map(() => 0) }], { minCount: -1 }, 'invalid opt.minCount: must be a non-negative integer'],
        ]
        for (let [data, opt, msg] of cases) {
            throwsMsg(assert, () => fitMove(data, opt), msg, SECRET)
        }
        let thrower = (key) => Object.defineProperty({}, key, {
            get: () => {
                throw new Error(SECRET)
            },
        })
        throwsMsg(assert, () => fitMove([a], thrower('edges')), 'invalid opt.edges: must be an array of positive numbers in ascending order', SECRET)
        throwsMsg(assert, () => fitMove([a], thrower('minCount')), 'invalid opt.minCount: must be a non-negative integer', SECRET)
    })

    it('E1i 模型只含有限數(不含 NaN、±Infinity、−0), 故可存 JSON: 隨機資料、各級無根或退回、極端量級之結果皆然; 輸入不被改動', function() {
        //規格: 可計之根至少 1 個, 各級無根者取全體之值, 故四個量恆有值
        let models = []
        for (let seed = 141; seed < 161; seed++) {
            let d = mkItem(seed, 60)
            let copy = JSON.stringify(d)
            for (let opt of [undefined, { edges: [] }, { edges: [0.1, 0.9, 7], minCount: 0 }, { edges: [0.99], minCount: 1000 }]) {
                models.push(fitMove([d], opt))
            }
            assert.equal(JSON.stringify(d), copy)
        }
        for (let v of [Number.MAX_VALUE, -Number.MAX_VALUE, 5e-324, -5e-324]) {
            models.push(fitMove([hand([1], [[0.1, [0], [v], [1]], [0.9, [0], [v], [1]], [0.9, [0], [-v / 2], [1]]])], { minCount: 1 }))
        }
        let vs = models.flatMap((m) => numbersOf(m))
        assert.ok(models.length === 84 && vs.length > 4000, `前提: 模型 ${models.length} 個、數值 ${vs.length} 個`)
        assert.deepEqual(vs.filter((v) => !Number.isFinite(v) || Object.is(v, -0)), [])
    })

    it('E2a estimateMove: 方向為分數之號, 級與 fitMove 同一定義(恰在分界者屬較低之級), 四個量、根數與退回之標示取該級', function() {
        //規格: 只查表
        let m = fitMove([mkItem(151), mkItem(152)], { edges: [0.25, 0.8, 0.999], minCount: 20 })
        assert.deepEqual(m.grades.map((g) => g.fallback), [false, false, false, true])
        assert.equal(new Set(m.grades.map((g) => g.reward[1])).size, 4, '前提: 各級互異, 取錯級測得出')
        for (let [s, side, grade] of [[0.25, 1, 0], [0.2500001, 1, 1], [-0.25, -1, 0], [-0.8, -1, 1], [-0.81, -1, 2], ['0.9', 1, 2], [7, 1, 3], [-1e300, -1, 3], [5e-324, 1, 0]]) {
            assert.deepEqual(estimateMove(m, s), { side, grade, count: m.grades[grade].count, fallback: grade === 3, multiples: [1, 2, 3], reach: m.grades[grade].reach, stop: m.grades[grade].stop, reward: m.grades[grade].reward, bars: m.grades[grade].bars }, `${s}`)
        }
        assert.deepEqual(Object.keys(estimateMove(m, 1)), ['side', 'grade', 'count', 'fallback', 'multiples', ...KEYS])
        //回傳與模型不共用陣列
        let copy = JSON.stringify(m)
        let e = estimateMove(m, 1)
        for (let k of ['multiples', ...KEYS]) {
            e[k].push(1)
        }
        assert.equal(JSON.stringify(m), copy)
    })

    it('E2b 模型經 JSON 往返後, 推估結果與往返前逐值相同; 不同之分數、有退回之級、不分級者皆然', function() {
        //規格: 模型可存 JSON
        let n = 0
        for (let [seed, opt] of [[161, undefined], [162, { edges: [] }], [163, { edges: [0.1, 0.2, 0.95, 3], minCount: 50 }], [164, { edges: [1e-300, 1 / 3], minCount: 1000 }]]) {
            let m = fitMove([mkItem(seed)], opt)
            let back = JSON.parse(JSON.stringify(m))
            assert.ok(sameDeep(back, m))
            let rnd = lcg(seed)
            for (let s of [0, NaN, null, 1 / 3, -1 / 3, ...Array.from({ length: 60 }, () => rnd() * 8 - 4)]) {
                assert.ok(sameDeep(estimateMove(back, s), estimateMove(m, s)), `${seed} ${s}`)
                n++
            }
        }
        assert.equal(n, 260)
    })

    it('E2c 分數為 0 或缺值者不出手: 方向 0、級與四個量為 NaN、根數 0; 倍數照列', function() {
        //規格: 不出手者不給任何數值
        let m = fitMove([mkItem(171, 500, [1, 2])])
        for (let s of [0, -0, '0', NaN, null, undefined, '-', '', SECRET, Infinity, -Infinity, true, {}, [1]]) {
            assert.deepEqual(estimateMove(m, s), { side: 0, grade: NaN, count: 0, fallback: false, multiples: [1, 2], reach: [NaN, NaN], stop: [NaN, NaN], reward: [NaN, NaN], bars: [NaN, NaN] }, String(s))
        }
        assert.ok(Object.is(estimateMove(m, -0).side, 0))
    })

    it('E2d 模型之檢測: 非物件、倍數、分界、級數不符、各級之欄缺漏或無效, 皆以固定訊息拒絕(分數不出手時亦檢)', function() {
        //規格: C1; fitMove 之結果恆為有限數, 故缺值即表示模型損毀, 不據以出手
        let m = fitMove([mkItem(181)])
        let g1 = (o) => ({ ...m, grades: [m.grades[0], { ...m.grades[1], ...o }, m.grades[2]] })
        let cases = [
            [SECRET, 'invalid model: must be an object { multiples, edges, grades } (the result of fitMove)'],
            [{ ...m, multiples: [] }, 'invalid model.multiples: must be a non-empty array'],
            [{ ...m, multiples: [1, 1, 2] }, 'invalid model.multiples[1]: must be greater than the previous element'],
            [{ ...m, edges: SECRET }, 'invalid model.edges: must be an array'],
            [{ ...m, edges: [0.5, 0.4] }, 'invalid model.edges[1]: must be greater than the previous element'],
            [{ ...m, edges: [0.5] }, 'invalid model.grades: must be an array with one more element than model.edges'],
            [{ ...m, grades: SECRET }, 'invalid model.grades: must be an array'],
            [{ ...m, grades: [SECRET, m.grades[1], m.grades[2]] }, 'invalid model.grades[0]: must be an object { count, fallback, reach, stop, reward, bars }'],
            [g1({ count: null }), 'invalid model.grades[1].count: must be a non-negative integer'],
            [g1({ count: -1 }), 'invalid model.grades[1].count: must be a non-negative integer'],
            [g1({ fallback: undefined }), 'invalid model.grades[1].fallback: must be a boolean'],
            [g1({ reach: SECRET }), 'invalid model.grades[1].reach: must be an array'],
            [g1({ stop: [0.5, 0.5] }), 'invalid model.grades[1].stop: must be an array with one element per multiple'],
            [g1({ reward: [0.5, null, 0.5] }), 'invalid model.grades[1].reward[1]: must be a valid number'],
            [g1({ bars: [1, 2, 3, 4] }), 'invalid model.grades[1].bars: must be an array with one element per multiple'],
        ]
        for (let [model, msg] of cases) {
            for (let s of [1, 0, NaN]) {
                throwsMsg(assert, () => estimateMove(model, s), msg, SECRET)
            }
        }
        //前提: 0 根之級(退回全體)為有效之模型
        assert.equal(estimateMove(fitMove([mkItem(181)], { edges: [5] }), 9).count, 0)
    })

    it('E3 整條流程: 植入「分數愈強、其後愈順向」者, 最高級之結果高於循環位移對照(整條重算)之最大者且高於最低級; 未植入者落在對照之範圍內', function() {
        //規格: README〈一〉第 9 點之對照作法; 種子與判準於實作前寫定
        let on = runFlow(1914, 0.006)
        assert.ok(on.top > on.max && on.top > on.bottom, JSON.stringify(on))
        let off = runFlow(1914, 0)
        assert.ok(off.top >= off.min && off.top <= off.max, JSON.stringify(off))
    })

})
