import assert from 'assert/strict'
import firstPassage from 'w-statistic/src/firstPassage.mjs'
import driftMove from '../src/driftMove.mjs'
import touchReward from '../src/touchReward.mjs'
import { lcg, sameDeep, throwsMsg } from './tools/synth.mjs'
import { refineGrid, tickWalk } from './tools/refDrift.mjs'


//規格出處: 規則帳本 E3(由漂移與波動換算)、C1(輸入之檢測)與 src/driftMove.mjs 之 JSDoc、README〈由漂移與波動換算〉


let SECRET = 'S3CRET-drift'
let KEYS = ['reach', 'stop', 'reward', 'bars']

//rel, 相對差
let rel = (x, y) => Math.abs(x / y - 1)

//cells, 各倍數之 [m, reach, stop, reward, bars]
let cells = (e) => e.multiples.map((m, k) => [m, ...KEYS.map((key) => e[key][k])])

//nans, n 個 NaN
let nans = (n) => new Array(n).fill(NaN)


describe('unit-driftMove', function() {

    it('E3a 機率與根數即 firstPassage(|漂移|, 波動, m × 止損距離, 止損距離)之三值(逐值相同), 平均結果為 m × 先達 − 先碰止損; 正負漂移只差 side; 有無消退皆然', function() {
        //規格: 帳本 E3 之算法
        let ms = [0.01, 0.5, 1, 2.5, 40]
        let n = 0
        for (let d of [1e-9, 0.0004, 0.003, 0.05]) {
            for (let [vol, stop] of [[0.02, 0.05], [0.01, 0.007], [0.04, 0.3]]) {
                for (let decay of [undefined, 0.5, 6, 200]) {
                    let e = driftMove(d, vol, stop, { multiples: ms, decay })
                    assert.equal(e.side, 1)
                    for (let [m, reach, miss, reward, bars] of cells(e)) {
                        let r = firstPassage(d, vol, m * stop, stop, { decay })
                        assert.ok(Object.is(reach, r.upper) && Object.is(miss, r.lower) && Object.is(bars, r.steps), `${d} ${vol} ${stop} ${decay} ${m}`)
                        //不消退者之平均結果由性質取得, 與直接相減只差捨入
                        let gap = Math.abs(reward - (m * r.upper - r.lower))
                        assert.ok(decay === undefined ? gap < 1e-15 * (1 + m) : gap === 0, `${d} ${vol} ${stop} ${decay} ${m} ${gap}`)
                        n++
                    }
                    assert.ok(sameDeep(driftMove(-d, vol, stop, { multiples: ms, decay }), { ...e, side: -1 }))
                }
            }
        }
        assert.equal(n, 240)
    })

    //格點之離散誤差為 h² 級: 最細者之容差 = |f(16) − f(32)| ÷ 3(放寬 1.1 倍以容 h⁴ 項); 外插值之容差 = 相鄰兩次外插之差; 另加 firstPassage 所載之精度(eps)
    let checkGrid = (cases, eps) => {
        let seen = []
        for (let [d, vol, stop, decay] of cases) {
            for (let m of [0.5, 1, 3]) {
                let nm = `${d} ${vol} ${stop} ${decay} ${m}`
                let r = refineGrid(d, vol, stop, m, decay)
                let [[, reach, miss, , bars]] = cells(driftMove(d, vol, stop, { multiples: [m], decay }))
                let got = [reach, miss, bars]
                got.forEach((v, q) => {
                    let scale = q === 2 ? v : 1
                    let e = r.grid.map((g) => Math.abs(g[q] - v))
                    assert.ok(e[2] <= r.err[q] * 1.1 + eps * scale, `${nm} 量 ${q}: ${e[2]} ${r.err[q]}`)
                    assert.ok(Math.abs(r.best[q] - v) <= r.errBest[q] + eps * scale, `${nm} 量 ${q} 外插: ${r.best[q]} ${v}`)
                    //格距減半者誤差縮小為約四分之一: 收斂至本函數
                    assert.ok(e[0] > 3 * e[1] && e[1] > 3 * e[2], `${nm} 量 ${q} 收斂: ${e}`)
                })
                seen.push({ d, vol, stop, m, reach, bars, err: r.err })
            }
        }
        return seen
    }

    it('E3b 與不用首達公式之獨立參考解相符(漂移不消退): 整數格點上之機率分佈逐步推進, 格距縮小時收斂至本函數', function() {
        //規格: 連續過程、不限期限, 先到目標或先碰止損即結束
        checkGrid([[0.003, 0.02, 0.05, null], [0.0004, 0.01, 0.03, null], [0.02, 0.02, 0.04, null]], 1e-12)
    })

    it('E3c 與不用首達公式之獨立參考解相符(漂移消退): 第 t 根之漂移為 drift × e^(−t ÷ decay); 且與不消退者之差遠大於容差', function() {
        //規格: opt.decay 為漂移降為 1/e 所需之根數
        let seen = checkGrid([[0.003, 0.02, 0.05, 6], [0.02, 0.02, 0.04, 3], [0.01, 0.02, 0.06, 40]], 1e-6)
        for (let { d, vol, stop, m, reach, bars, err } of seen) {
            let [[, plain, , , plainBars]] = cells(driftMove(d, vol, stop, { multiples: [m] }))
            assert.ok(plain - reach > 20 * err[0] && Math.abs(plainBars - bars) > 5 * err[2], `${d} ${m}: ${plain - reach} ${plainBars - bars} ${err}`)
        }
    })

    it('E3d 恆等式: 兩機率之和為 1、平均結果 = m × 先達 − 先碰止損(有無消退皆然); 不消退時平均結果 × 止損距離 = |漂移| × 根數(相對差 1e-11 內), 給了消退則恆較小', function() {
        //規格: 每根之平均結果恆為漂移, 與止損距離、倍數無關; 只在不消退時成立
        let vol = 0.02
        let ms = [0.01, 0.3, 1, 2, 7, 40]
        let n = 0
        for (let z of [1e-12, 1e-9, 1e-6, 1e-4, 0.01, 0.15, 1, 3]) {
            for (let k of [0.5, 1.5, 3, 8]) {
                let d = z * vol
                let stop = k * vol
                for (let [m, reach, miss, reward, bars] of cells(driftMove(d, vol, stop, { multiples: ms }))) {
                    assert.ok(Math.abs(reach + miss - 1) < 1e-15, `${z} ${k} ${m}`)
                    assert.ok(Math.abs(reward - (m * reach - miss)) < 1e-15 * (1 + m), `${z} ${k} ${m}`)
                    assert.ok(rel(reward * stop, d * bars) < 1e-11, `${z} ${k} ${m}`)
                    n++
                }
                //漂移至多為波動之 1 倍(更強者逾消退之可計算範圍)
                for (let [m, reach, miss, reward, bars] of cells(driftMove(d, vol, stop, { multiples: ms, decay: 5 })).filter(() => z <= 1)) {
                    assert.ok(Math.abs(reach + miss - 1) < 1e-15, `${z} ${k} ${m}`)
                    assert.equal(reward, m * reach - miss)
                    if (z >= 1e-6) {
                        assert.ok(reward > 0 && reward * stop < d * bars, `${z} ${k} ${m}: ${reward * stop} ${d * bars}`)
                    }
                }
            }
        }
        assert.equal(n, 192)
        //漂移趨近 0: 無漂移時之平均根數為 目標距離 × 止損距離 ÷ 波動²(標準結果), 故平均結果趨近 漂移 × m × 止損距離 ÷ 波動²(不因相減而失去相對精度)
        for (let [m, , , reward, bars] of cells(driftMove(1e-12 * vol, vol, 3 * vol, { multiples: ms }))) {
            assert.ok(rel(bars, 9 * m) < 1e-10 && rel(reward, 3e-12 * m) < 1e-10, `${m} ${bars} ${reward}`)
        }
    })

    it('E3e 與 touchReward 對接: 恰達界線、無跳空之合成價格上, 實際之先達比例與所需根數之平均, 與換算值之差在 4 倍標準誤內(看漲、看跌各一)', function() {
        //規格: 以 touchReward 之實際比例核對; 種子與判準於執行前寫定; 各起點之結果視窗不重疊故彼此獨立, 標準誤依起點數計
        let K = 5
        for (let [bias, side] of [[0.08, 1], [-0.08, -1]]) {
            let w = tickWalk({ seed: 1922, bias, side, K, H: 600, multiples: [1, 2], starts: 1500 })
            let e = driftMove(bias / w.price, Math.sqrt(1 - bias * bias) / w.price, K / w.price, { multiples: [1, 2] })
            assert.equal(e.side, side)
            for (let k of [0, 1]) {
                let n = w.outcome[k].length
                let mean = (a) => a.reduce((t, v) => t + v, 0) / n
                let se = (a) => Math.sqrt(a.reduce((t, v) => t + (v - mean(a)) ** 2, 0) / (n - 1) / n)
                //前提: 期限夠長, 沒有期滿或不可算者
                assert.ok(n === 1500 && w.outcome[k].every((v) => v === 1 || v === -1))
                let hit = w.outcome[k].map((v) => (v === 1 ? 1 : 0))
                assert.ok(Math.abs(mean(hit) - e.reach[k]) < 4 * se(hit), `${side} ${k}: ${mean(hit)} ${e.reach[k]}`)
                assert.ok(Math.abs(mean(w.bars[k]) - e.bars[k]) < 4 * se(w.bars[k]), `${side} ${k}: ${mean(w.bars[k])} ${e.bars[k]}`)
                //鑑別力: 無漂移之比例 1 ÷ (1 + m) 在容差之外
                assert.ok(e.reach[k] - 1 / (2 + k) > 8 * se(hit))
            }
        }
    })

    it('E3f 波動相對於止損距離不小時之偏離(README 所載): 逐根獨立之報酬、只以收盤判定者, 止損距離為波動之 1、2、3、10 倍時, 實際根數約為換算值之 2.2、1.5、1.3、1.1 倍', function() {
        //規格: README〈由漂移與波動換算〉之前提; 漂移為波動之 0.05 倍、倍數 2
        let rnd = lcg(1922)
        let gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())
        for (let [k, want] of [[1, 2.2], [2, 1.5], [3, 1.3], [10, 1.1]]) {
            let n = 10000
            let total = 0
            for (let i = 0; i < n; i++) {
                for (let x = 0; x > -k && x < 2 * k; total++) {
                    x += 0.05 + gauss()
                }
            }
            let ratio = total / n / driftMove(0.05, 1, k, { multiples: [2] }).bars[0]
            assert.ok(Math.abs(ratio - want) < 0.06, `${k}: ${ratio}`)
        }
    })

    it('E3g 漂移為 0 或缺值者不出手: side 為 0、四個量之各元素皆 NaN, 倍數照列; 其餘輸入仍先檢測', function() {
        //規格: 帳本 E3; 缺值之定義同 estimateMove
        for (let d of [0, -0, '0', NaN, null, undefined, '-', '', SECRET, Infinity, -Infinity, true, {}, [1]]) {
            for (let decay of [undefined, 5]) {
                let e = driftMove(d, 0.02, 0.05, { multiples: [1, 4], decay })
                assert.ok(sameDeep(e, { side: 0, multiples: [1, 4], reach: nans(2), stop: nans(2), reward: nans(2), bars: nans(2) }), String(d))
            }
            throwsMsg(assert, () => driftMove(d, 0, 0.05), 'invalid vol: must be a positive number')
            throwsMsg(assert, () => driftMove(d, 0.02, 0), 'invalid stop: must be a positive number')
            throwsMsg(assert, () => driftMove(d, 0.02, 0.05, { multiples: [] }), 'invalid opt.multiples: must be a non-empty array')
            throwsMsg(assert, () => driftMove(d, 0.02, 0.05, { decay: 0 }), 'invalid opt.decay: must be a positive number')
        }
    })

    it('E3h 輸入之檢測: 數字字串同數值; vol、stop 無效即拋錯; opt.multiples 之預設、判準與訊息同 touchReward; opt.decay 為嚴格鍵; 訊息只有本函數之參數名而不含傳入之值', function() {
        //規格: C1; 帳本 E3
        let ref = driftMove(-0.003, 0.02, 0.05, { multiples: [1, 2.5], decay: 6 })
        assert.ok(ref.side === -1 && sameDeep(driftMove('-0.003', '0.02', ' 5e-2 ', { multiples: ['1', '2.5'], decay: '6' }), ref))
        for (let bad of [0, -0.02, '0', '-1', NaN, Infinity, null, undefined, '', SECRET, true, [], [1], {}]) {
            throwsMsg(assert, () => driftMove(0.003, bad, 0.05), 'invalid vol: must be a positive number', SECRET)
            throwsMsg(assert, () => driftMove(0.003, 0.02, bad), 'invalid stop: must be a positive number', SECRET)
            //undefined、null 為未給
            if (bad !== undefined && bad !== null) {
                throwsMsg(assert, () => driftMove(0.003, 0.02, 0.05, { decay: bad }), 'invalid opt.decay: must be a positive number', SECRET)
            }
        }
        let plain = driftMove(0.003, 0.02, 0.05)
        for (let opt of [null, {}, { multiples: undefined, decay: undefined }, { multiples: null, decay: null }]) {
            assert.ok(sameDeep(driftMove(0.003, 0.02, 0.05, opt), plain))
        }
        //倍數: 同一輸入於 touchReward 之收拒與訊息相同
        let bars = { high: [11, 12], low: [9, 10], close: [10, 11] }
        let run = (f) => {
            try {
                return f().multiples
            }
            catch (err) {
                return err.message
            }
        }
        let got = [undefined, null, [1, 2, 3], [0.5], ['1', '1.5'], [], [0, 1], [-1], [1, 1], [2, 1], [1, NaN], [1, null], [1, Infinity], SECRET, 3, {}].map((multiples) => {
            let a = run(() => driftMove(0.003, 0.02, 0.05, { multiples }))
            assert.deepEqual(a, run(() => touchReward(bars, [1, 0], [0.1, 0.1], 1, { multiples })), String(multiples))
            assert.ok(!String(a).includes(SECRET))
            return typeof a
        })
        assert.deepEqual([got.filter((v) => v === 'object').length, got.filter((v) => v === 'string').length], [5, 11])
        assert.deepEqual(plain.multiples, [1, 2, 3])
        for (let bad of [[], new Map(), SECRET, 3]) {
            throwsMsg(assert, () => driftMove(0.003, 0.02, 0.05, bad), 'invalid opt: must be a readable object', SECRET)
        }
        for (let [key, desc] of [['multiples', 'an array of positive numbers in ascending order'], ['decay', 'a positive number']]) {
            let o = Object.defineProperty({}, key, {
                get: () => {
                    throw new Error(SECRET)
                },
            })
            throwsMsg(assert, () => driftMove(0.003, 0.02, 0.05, o), `invalid opt.${key}: must be ${desc}`, SECRET)
        }
    })

    it('E3i 給消退而漂移極強者(|漂移| × (1 + m) × 止損距離 ÷ 波動² 大於 500), 該倍數之四個量為 NaN 而 side 仍為漂移之號, 其餘倍數照給; 不消退、消退極慢、消退極快者不受此限', function() {
        //規格: JSDoc〈超出可計算範圍者〉; 本例之強度為 200 × (1 + m)
        for (let s of [1, -1]) {
            let e = driftMove(0.2 * s, 0.01, 0.1, { decay: 3 })
            assert.equal(e.side, s)
            assert.ok(KEYS.every((key) => Number.isFinite(e[key][0]) && Number.isNaN(e[key][1]) && Number.isNaN(e[key][2])), JSON.stringify(e))
            assert.ok(e.reach[0] > 0.999 && rel(e.reward[0], 1) < 1e-3)
        }
        for (let decay of [undefined, 1e15, 1e-9]) {
            let e = driftMove(0.2, 0.01, 0.1, { decay })
            assert.ok(KEYS.every((key) => e[key].every((v) => Number.isFinite(v))), String(decay))
            //消退極快者同無漂移: 先達 1 ÷ (1 + m); 其餘必達, 根數為 目標距離 ÷ 漂移
            e.multiples.forEach((m, k) => {
                assert.ok(decay === 1e-9 ? rel(e.reach[k], 1 / (1 + m)) < 1e-6 : e.reach[k] === 1 && rel(e.bars[k], m / 2) < 1e-12, `${decay} ${m}`)
            })
        }
    })

    it('E3j 極端量級: 根數超出浮點範圍者為 Infinity 或 0 而其餘三個量照給; m × 止損距離溢位或下溢為 0 者只有該倍數為 NaN; 皆不拋錯', function() {
        //規格: JSDoc〈超出可計算範圍者〉
        //必達目標而根數 = m × 1 ÷ 5e-324 大於上限; 根數 = m × 1e-200 ÷ 1e200 小於最小正數
        for (let [args, bars] of [[[5e-324, 1e-170, 1], Infinity], [[1e200, 1e-300, 1e-200], 0], [[-1e200, 1e-300, 1e-200], 0]]) {
            assert.deepEqual(driftMove(...args), { side: Math.sign(args[0]), multiples: [1, 2, 3], reach: [1, 1, 1], stop: [0, 0, 0], reward: [1, 2, 3], bars: [bars, bars, bars] })
        }
        //漂移極弱: 同無漂移者, 根數 m × (止損距離 ÷ 波動)² 超出上限; 有無消退皆然
        for (let decay of [undefined, 1]) {
            let w = driftMove(5e-324, 1e-155, 1, { multiples: [1, 3], decay })
            assert.ok(w.bars.every((v) => v === Infinity) && w.reach.every((v, k) => rel(v, [0.5, 0.25][k]) < 1e-12) && w.reward.every((v) => Math.abs(v) < 1e-12), JSON.stringify(w))
        }
        //目標之距離: 溢位、下溢為 0; 相鄰之有效倍數與單獨給該倍數者相同
        for (let [stop, ms, bad] of [[1e150, [1, 1e200], 1], [1e-150, [1e-200, 1], 0], [Number.MAX_VALUE, [1, 1.5], 1]]) {
            for (let decay of [undefined, 5]) {
                let e = driftMove(-0.01 * stop, 0.04 * stop, stop, { multiples: ms, decay })
                let one = driftMove(-0.01 * stop, 0.04 * stop, stop, { multiples: [1], decay })
                assert.deepEqual([e.side, e.multiples], [-1, ms])
                assert.ok(KEYS.every((key) => Number.isNaN(e[key][bad]) && Number.isFinite(e[key][1 - bad]) && e[key][1 - bad] === one[key][0]), `${stop} ${decay} ${JSON.stringify(e)}`)
            }
        }
        //最小之止損距離: 目標之距離恰為最小正數者可算, 再小者為 NaN
        let tiny = driftMove(0.01, 0.04, 5e-324, { multiples: [0.25, 1] })
        assert.ok(sameDeep([tiny.side, tiny.reach, tiny.stop, tiny.bars], [1, [NaN, 0.5], [NaN, 0.5], [NaN, 0]]), JSON.stringify(tiny))
        //漂移 ÷ 止損距離小於最小之正規數(或為 0)而根數有限: 平均結果仍有相對精度
        for (let [args, ms] of [[[1e-170, 1e-100, 1e160], [1e-30, 1e-20]], [[-1e-165, 1e-100, 1e155], [1e-20, 1]], [[1e-200, 1e-150, 1e150], [1e-100, 1e-3]]]) {
            let e = driftMove(...args, { multiples: ms })
            assert.ok(args[0] / args[2] === 0 || Math.abs(args[0] / args[2]) < 2 ** -1022, `前提 ${args}`)
            assert.ok(e.reach.every((v) => v === 1) && e.reward.every((v, k) => rel(v, ms[k]) < 1e-12), JSON.stringify(e))
        }
        //整個浮點範圍之亂數: 不拋錯(不露出 firstPassage 之參數名)、方向為漂移之號、四個量同為 NaN 或同不為 NaN、不含 −0、平均結果有限
        let rnd = lcg(437)
        let mag = (r) => Math.max(5e-324, 10 ** ((rnd() * 2 - 1) * r))
        let kinds = { nan: 0, inf: 0, zero: 0, finite: 0 }
        let nSure = 0
        for (let i = 0; i < 6000; i++) {
            let r = [308, 160, 8][i % 3]
            let args = [mag(r) * (rnd() < 0.5 ? -1 : 1), mag(r), mag(r), { multiples: [mag(i % 2 ? 2 : r)], decay: rnd() < 0.3 ? mag(r) : undefined }]
            let e = driftMove(...args)
            let [[m, reach, miss, reward, bars]] = cells(e)
            let vs = [reach, miss, reward, bars]
            let na = vs.filter((v) => Number.isNaN(v)).length
            assert.ok(e.side === Math.sign(args[0]) && (na === 0 || na === 4) && !vs.some((v) => Object.is(v, -0)), JSON.stringify(args))
            assert.ok(na === 4 || (Number.isFinite(reward) && Math.abs(reach + miss - 1) < 1e-14), `${JSON.stringify(args)} ${vs}`)
            //平均結果與 m × 先達 − 先碰止損之差恆為捨入級(目標之距離為次正規數者, 該距離本身已失準, 不核)
            assert.ok(na === 4 || m * args[2] < 2 ** -1022 || Math.abs(reward - (m * reach - miss)) < 1e-14 * (1 + m), `${JSON.stringify(args)} ${vs}`)
            //必達目標者(先碰止損為 0)平均結果即 m, 不因量級失去相對精度(根數為次正規數者除外)
            if (na === 0 && args[3].decay === undefined && miss === 0 && bars >= 2 ** -1022 && m * args[2] >= 2 ** -1022) {
                assert.ok(rel(reward, m) < 1e-12, `${JSON.stringify(args)} ${vs}`)
                nSure++
            }
            kinds[na === 4 ? 'nan' : (bars === Infinity ? 'inf' : (bars === 0 ? 'zero' : 'finite'))]++
        }
        assert.ok(Object.values(kinds).every((v) => v >= 50) && nSure >= 500, `${JSON.stringify(kinds)} ${nSure}`)
    })

    it('E3k 回傳之欄名與次序同 estimateMove 而無 grade、count、fallback; 各陣列互不共用, 輸入之倍數不被改動亦不與回傳共用', function() {
        //規格: 帳本 E3
        let ms = Object.freeze([1, 2])
        let e = driftMove(0.003, 0.02, 0.05, Object.freeze({ multiples: ms }))
        for (let q of [e, driftMove(0, 0.02, 0.05, { multiples: ms })]) {
            assert.deepEqual(Object.keys(q), ['side', 'multiples', ...KEYS])
            let arrs = ['multiples', ...KEYS].map((key) => q[key])
            assert.ok(arrs.every((a) => Array.isArray(a) && a.length === 2) && new Set([...arrs, ms]).size === 6)
        }
        //JSDoc 之範例
        let x = driftMove(-0.003, 0.02, 0.05, { multiples: [1, 2] })
        assert.deepEqual([x.side, ...KEYS.map((key, q) => x[key].map((v) => v.toFixed(q === 3 ? 2 : 3)))], [-1, ['0.679', '0.590'], ['0.321', '0.410'], ['0.358', '0.769'], ['5.97', '12.82']])
    })

})
