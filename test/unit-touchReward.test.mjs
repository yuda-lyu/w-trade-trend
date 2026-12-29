import assert from 'assert/strict'
import touchReward from '../src/touchReward.mjs'
import touchFirst from '../src/touchFirst.mjs'
import touchBalance from '../src/touchBalance.mjs'
import { lcg, barsOf, sameArr, sameDeep, throwsMsg } from './tools/synth.mjs'
import { refReward, FLAWS, tickBars, tickStops, randSides } from './tools/refReward.mjs'


//規格出處: 規則帳本 G6(方向加幅度之目標)、C1(輸入之檢測)、C2(因果)與 src/touchReward.mjs 之 JSDoc


let SECRET = 'S3CRET-reward'
let KEYS = ['outcome', 'reward', 'bars']

//mk, 逐根 [高, 低, 收] ⇒ bars
let mk = (rows) => ({ high: rows.map((r) => r[0]), low: rows.map((r) => r[1]), close: rows.map((r) => r[2]) })

//at, 第 i 根於各倍數之 [outcome, reward, bars]
let at = (r, i) => KEYS.map((k) => r[k].map((row) => row[i]))

//sameRes, 兩結果之三個量逐值相同(Object.is)
let sameRes = (a, b) => KEYS.every((k) => a[k].length === b[k].length && a[k].every((row, q) => sameArr(row, b[k][q])))

//full, 長度 n 之常數陣列
let full = (n, v) => new Array(n).fill(v)


describe('unit-touchReward', function() {

    it('G6a 與獨立之參考解(每個倍數各自由頭掃描)逐值相同: 連續價與整數檔位、有無缺值、數種期限與倍數; 四種結果各至少 500 筆; 參考解植入差異者測得出', function() {
        //規格: 其後第 1 至 H 根依序掃描, 先達 m 倍者 1、先碰止損者 −1(同根兩側皆觸及亦然)、期滿 0(以第 H 根之收計); 不可算者 NaN
        let seen = { 'reach': 0, 'stop': 0, 'expired': 0, 'na': 0 }
        let caught = Object.fromEntries(FLAWS.map((f) => [f, 0]))
        for (let seed of [1914, 1915, 1916]) {
            let rnd = lcg(seed)
            let smooth = barsOf(300, seed)
            let sets = [
                [tickBars(300, rnd, true), null],
                [tickBars(300, rnd, false), null],
                [smooth, Array.from({ length: 300 }, () => 0.008 + rnd() * 0.05)],
            ]
            for (let [b, given] of sets) {
                let stop = given || tickStops(b, rnd)
                let side = randSides(300, rnd)
                for (let H of [1, 4, 15]) {
                    for (let ms of [[1, 2, 3], [0.5, 1.5], [2]]) {
                        let r = touchReward(b, side, stop, H, { multiples: ms })
                        assert.ok(sameRes(r, refReward(b, side, stop, H, ms)), `seed ${seed} H ${H} ms ${ms}`)
                        for (let f of FLAWS) {
                            caught[f] += sameRes(r, refReward(b, side, stop, H, ms, f)) ? 0 : 1
                        }
                        for (let v of r.outcome.flat()) {
                            seen[v === 1 ? 'reach' : (v === -1 ? 'stop' : (v === 0 ? 'expired' : 'na'))]++
                        }
                    }
                }
            }
        }
        assert.ok(Object.values(seen).every((v) => v >= 500), JSON.stringify(seen))
        assert.ok(Object.values(caught).every((v) => v > 0), JSON.stringify(caught))
    })

    it('G6b 手算: 達到、碰止損、先達較小倍數而後碰止損、同根兩側皆觸及、恰達界線、期滿; 看漲與看跌', function() {
        //規格: 結果以止損距離為單位(達到 m、碰止損 −1、期滿以第 H 根之收計); 含等號; 期滿之 outcome 為 0、bars 為 H
        let b0 = [100, 100, 100]
        let one = (rows, s, u, H, ms) => at(touchReward(mk([b0, ...rows]), [s, ...full(rows.length, 0)], full(rows.length + 1, u), H, { multiples: ms }), 0)
        //止損 2 元: 第 1 根高 102(恰 1 倍)、第 2 根高 104.5(2 倍)、第 3 根低 98(恰碰止損)
        let path = [[102, 99, 101], [104.5, 100, 103], [103, 98, 99]]
        assert.deepEqual(one(path, 1, 0.02, 3, [1, 2, 3]), [[1, 1, -1], [1, 2, -1], [1, 2, 3]])
        //同一路徑看跌: 第 1 根高 102 即碰止損
        assert.deepEqual(one(path, -1, 0.02, 3, [1, 2, 3]), [[-1, -1, -1], [-1, -1, -1], [1, 1, 1]])
        //看跌而達到: 低 96 為 2 倍
        assert.deepEqual(one([[101, 99, 100], [101, 96, 97]], -1, 0.02, 2, [1, 2]), [[1, 1], [1, 2], [2, 2]])
        //同一根兩側皆觸及: 以碰止損計(看漲看跌皆然)
        for (let s of [1, -1]) {
            assert.deepEqual(one([[110, 90, 100], b0], s, 0.02, 2, [1, 3]), [[-1, -1], [-1, -1], [1, 1]])
        }
        //同一根跨過數個倍數
        assert.deepEqual(one([[107, 99, 105], b0], 1, 0.02, 2, [1, 2, 3, 4]), [[1, 1, 1, 0], [1, 2, 3, 0], [1, 1, 1, 2]])
        //期滿: 看跌而收跌 1 元、止損 4 元 ⇒ 0.25; 看漲同路徑 ⇒ −0.25; 收平為 0 而不為 −0
        let calm = [[101, 99, 99.5], [100.5, 98.5, 99]]
        assert.deepEqual(one(calm, -1, 0.04, 2, [1, 2]), [[0, 0], [0.25, 0.25], [2, 2]])
        assert.deepEqual(one(calm, 1, 0.04, 2, [1]), [[0], [-0.25], [2]])
        assert.ok(Object.is(one([[101, 99, 100]], -1, 0.04, 1, [1])[1][0], 0))
        //差 1 檔未達界線者不算觸及
        assert.deepEqual(one([[101.99, 98.01, 100]], 1, 0.02, 1, [1])[0], [0])
    })

    it('G6c 不可算者三個量皆 NaN: 方向為 0 或缺值、止損或收為缺值、其後不足 H 根(即使較早已觸及)、判定前遇高或低為缺值(只有其時尚未判定之倍數)、期滿而第 H 根之收為缺值', function() {
        //規格: 可算之根不隨資料之終點而變; 已判定之倍數不受其後缺值之影響
        let b0 = [100, 100, 100]
        let up = [103, 99.5, 102]
        let one = { multiples: [1] }
        let na = (r, i) => KEYS.every((k) => r[k].every((row) => Number.isNaN(row[i])))
        //其後不足 H 根
        let b = mk([b0, up, up, up])
        let r = touchReward(b, full(4, 1), full(4, 0.005), 2)
        assert.deepEqual([0, 1, 2, 3].map((i) => na(r, i)), [false, false, true, true])
        assert.equal(touchReward(b, full(4, 1), full(4, 0.005), 1, one).outcome[0][2], -1, '前提: 期限 1 根時第 2 根可算(收 102、其後低 99.5, 不利 2.45% >= 0.5%)')
        //其後不足 H 根而第 1 根已觸及
        assert.ok(na(touchReward(mk([b0, up]), [1, 1], full(2, 0.02), 2, one), 0))
        assert.equal(touchReward(mk([b0, up]), [1, 1], full(2, 0.02), 1, one).outcome[0][0], 1)
        //方向、止損、收
        for (let [s, u, c] of [[0, 0.02, 100], [NaN, 0.02, 100], [null, 0.02, 100], [1, NaN, 100], [1, null, 100], [1, 0.02, NaN]]) {
            let x = { ...b, close: [c, 102, 102, 102] }
            assert.ok(na(touchReward(x, [s, 0, 0, 0], [u, 0.02, 0.02, 0.02], 2, one), 0), `${s} ${u} ${c}`)
        }
        assert.equal(touchReward(b, [1, 0, 0, 0], full(4, 0.02), 2, one).outcome[0][0], 1, '前提: 三者皆有值時可算')
        //判定前遇缺值: 第 1 根已達 1 倍; 第 2 根缺一側(另一側已達 3 倍)⇒ 其餘倍數不可算; 看漲看跌、缺高缺低皆然
        for (let [s, hit, gap] of [[1, up, [110, NaN, 105]], [1, up, [NaN, 90, 95]], [-1, [100.5, 97, 98], [NaN, 90, 95]], [-1, [100.5, 97, 98], [110, NaN, 105]]]) {
            let q = touchReward(mk([b0, hit, gap, b0]), [s, 0, 0, 0], full(4, 0.02), 3)
            assert.deepEqual(at(q, 0), [[1, NaN, NaN], [1, NaN, NaN], [1, NaN, NaN]], `${s} ${gap}`)
        }
        //缺值在最末一根: 不得以期滿計
        assert.ok(na(touchReward(mk([b0, b0, [101, NaN, 101]]), [1, 0, 0], full(3, 0.02), 2, one), 0))
        //全部倍數已判定後之缺值不影響
        assert.equal(touchReward(mk([b0, up, [NaN, NaN, NaN]]), [1, 0, 0], full(3, 0.02), 2, one).outcome[0][0], 1)
        //期滿而第 H 根之收為缺值; 期限改為 3 根者以第 3 根之收計
        let e = mk([b0, b0, [101, 99.5, NaN], [101, 99.5, 101]])
        assert.ok(na(touchReward(e, [1, 0, 0, 0], full(4, 0.02), 2, one), 0))
        assert.deepEqual(at(touchReward(e, [1, 0, 0, 0], full(4, 0.02), 3, one), 0), [[0], [0.5], [3]])
        //期滿之結果超出浮點範圍(收不在高低之間之資料)者亦不可算
        assert.ok(na(touchReward(mk([[1, 1, 1], [1, 1, 1e300]]), [1, 0], full(2, 1e-300), 1, one), 0))
    })

    it('G6d 與 touchFirst 對接: 止損距離取 touchBalance 之 σ、倍數 1、期限相同時, touchFirst 為 1 者看漲得 1、看跌得 −1, 為 0 者相反; touchFirst 為 NaN 而可算者, 為同根兩側皆觸及(兩方向皆 −1)或期滿(皆 0)', function() {
        //規格: 觸及之判定與 touchFirst 同式, 差異只在方向由呼叫端給、同根兩側皆觸及與期滿之處置
        let n = 900
        let b = tickBars(n, lcg(41), false)
        let sigma = touchBalance(b, 1, { volWindow: 5 }).sigma
        let seen = { up: 0, dn: 0, both: 0, expired: 0 }
        for (let H of [1, 3, 6]) {
            let f = touchFirst(b, H, { volWindow: 5 })
            let [long, short] = [1, -1].map((s) => touchReward(b, full(n, s), sigma, H, { multiples: [1] }).outcome[0])
            f.forEach((v, i) => {
                let got = [long[i], short[i]]
                if (v === 1) {
                    assert.deepEqual(got, [1, -1], `H ${H} i ${i}`)
                    seen.up++
                }
                else if (v === 0) {
                    assert.deepEqual(got, [-1, 1], `H ${H} i ${i}`)
                    seen.dn++
                }
                else if (!Number.isNaN(got[0])) {
                    assert.ok(got[0] === got[1] && (got[0] === -1 || got[0] === 0), `H ${H} i ${i}`)
                    seen[got[0] === -1 ? 'both' : 'expired']++
                }
            })
        }
        assert.ok(Object.values(seen).every((v) => v > 30), JSON.stringify(seen))
    })

    it('G6e(C2) 因果: 截短或改動第 K 根以後之輸入(含改為缺值與極端值), i <= K − 1 − H 之結果不變; 其後之結果會變', function() {
        //規格: 第 i 根之結果只用第 i 根與其後 H 根
        let n = 260
        let H = 7
        let K = 180
        let rnd = lcg(51)
        let b = tickBars(n, rnd, true)
        let side = randSides(n, rnd)
        let stop = tickStops(b, rnd)
        let whole = touchReward(b, side, stop, H)
        let head = (r) => Object.fromEntries(KEYS.map((k) => [k, r[k].map((row) => row.slice(0, K - H))]))
        let cut = touchReward({ high: b.high.slice(0, K), low: b.low.slice(0, K), close: b.close.slice(0, K) }, side.slice(0, K), stop.slice(0, K), H)
        assert.ok(sameRes(head(whole), head(cut)))
        assert.ok(KEYS.every((k) => cut[k].every((row) => row.length === K && row.slice(K - H).every((v) => Number.isNaN(v)))))
        assert.ok(whole.outcome[0].slice(K - H, K).some((v) => !Number.isNaN(v)), '前提: 未截短者於該段有值')
        for (let [h, l, c] of [[1e300, 1e-300, 1], [NaN, NaN, NaN], [900, 1, 450]]) {
            let sub = (a, v) => a.map((x, i) => (i < K ? x : v))
            let alt = touchReward({ high: sub(b.high, h), low: sub(b.low, l), close: sub(b.close, c) }, sub(side, 1), sub(stop, 0.5), H)
            assert.ok(sameRes(head(whole), head(alt)))
            assert.ok(!sameRes(whole, alt))
        }
    })

    it('G6f 對稱: 以當根之收為中心鏡射價格並把方向反號, 結果逐值相同; 以比值倒數鏡射者不對稱(看跌至多跌 100%)', function() {
        //規格: 距離為對收盤之比例(算術), 故對稱之中心為當根之收、鏡射為 2 × 收 − 價; 以對數鏡射(收² ÷ 價)則漲 x 對應跌 x ÷ (1 + x), 不對稱
        let b = tickBars(260, lcg(61), false)
        let n = 0
        for (let i = 0; i + 9 < 260; i++) {
            let c = b.close[i]
            let win = { high: b.high.slice(i, i + 9), low: b.low.slice(i, i + 9), close: b.close.slice(i, i + 9) }
            let mir = { high: win.low.map((v) => 2 * c - v), low: win.high.map((v) => 2 * c - v), close: win.close.map((v) => 2 * c - v) }
            for (let s of [1, -1]) {
                let a = at(touchReward(win, [s, ...full(8, 0)], full(9, 4 / c), 8), 0)
                assert.deepEqual(at(touchReward(mir, [-s, ...full(8, 0)], full(9, 4 / c), 8), 0), a, `i ${i} s ${s}`)
                n += a[0].some((v) => v === 1) && a[0].some((v) => v !== 1) ? 1 : 0
            }
        }
        assert.ok(n > 50, `前提: 結果不單一者 ${n}`)
        //漲 50% 之倒數鏡射為跌 33.3%: 止損 50% 時, 看漲達到而鏡射後看跌未達
        let up = mk([[100, 100, 100], [150, 100, 150]])
        let inv = mk([[100, 100, 100], [100, 100 * 100 / 150, 100 * 100 / 150]])
        assert.deepEqual([touchReward(up, [1, 0], [0.5, 0.5], 1, { multiples: [1] }).outcome[0][0], touchReward(inv, [-1, 0], [0.5, 0.5], 1, { multiples: [1] }).outcome[0][0]], [1, 0])
    })

    it('G6g 同一根兩個方向: 倍數 >= 1 者不同時為 1; 倍數 < 1 者可同時為 1(先達一側之小目標、再達另一側, 皆未碰止損); 可同時為 −1(同根兩側皆觸及)', function() {
        //規格: 倍數 >= 1 時, 一側達到即另一側碰止損, 故先達者之對向必先記 −1
        let ms = [0.5, 1, 1.5, 2]
        let both1 = [0, 0, 0, 0]
        let bothN = 0
        for (let seed of [71, 72, 73]) {
            let rnd = lcg(seed)
            let b = tickBars(500, rnd, false)
            let stop = tickStops(b, rnd)
            let [long, short] = [1, -1].map((s) => touchReward(b, full(500, s), stop, 8, { multiples: ms }).outcome)
            ms.forEach((_, k) => {
                for (let i = 0; i < 500; i++) {
                    both1[k] += long[k][i] === 1 && short[k][i] === 1 ? 1 : 0
                    bothN += long[k][i] === -1 && short[k][i] === -1 ? 1 : 0
                }
            })
        }
        assert.deepEqual(both1.slice(1), [0, 0, 0])
        assert.ok(both1[0] > 20 && bothN > 20, `${both1} ${bothN}`)
    })

    it('G6h 回傳之形狀: 倍數與所用之方向為副本、三個量皆為 [倍數][根] 之一般陣列; 預設倍數 1、2、3; 數字字串可; 輸入不被改動; 空序列', function() {
        //規格: 回傳 { multiples, side, outcome, reward, bars }; side 供 fitMove 核對
        let b = tickBars(40, lcg(81), true)
        let side = randSides(40, lcg(82))
        let stop = tickStops(b, lcg(83))
        let copy = JSON.stringify([b, side, stop])
        let ms = [0.5, 2]
        let r = touchReward(b, side, stop, 3, { multiples: ms })
        assert.equal(JSON.stringify([b, side, stop, ms]), JSON.stringify([...JSON.parse(copy), [0.5, 2]]))
        assert.deepEqual(Object.keys(r), ['multiples', 'side', 'outcome', 'reward', 'bars'])
        assert.ok(r.multiples !== ms && r.side !== side && sameArr(r.multiples, ms) && sameArr(r.side, side))
        assert.ok(KEYS.every((k) => Array.isArray(r[k]) && r[k].length === 2 && r[k].every((row) => Array.isArray(row) && row.length === 40)))
        let d = touchReward(b, side, stop, 3)
        assert.deepEqual(d.multiples, [1, 2, 3])
        let str = (a) => a.map((v) => (Number.isNaN(v) ? '-' : String(v)))
        assert.ok(sameDeep(touchReward({ high: str(b.high), low: str(b.low), close: str(b.close) }, str(side), str(stop), '3', { multiples: ['1', '2', '3'] }), d))
        assert.deepEqual(touchReward(b, side, stop, 3, { multiples: null }), d)
        assert.deepEqual(touchReward(mk([]), [], [], 1), { multiples: [1, 2, 3], side: [], outcome: [[], [], []], reward: [[], [], []], bars: [[], [], []] })
    })

    it('G6i 輸入之檢測: 長度、方向與止損之值域、期限、倍數(嚴格鍵)皆以固定訊息拒絕, 帶索引而不含傳入之值', function() {
        //規格: C1; 倍數為嚴格遞增之正數、至少 1 個
        let b = mk([[2, 1, 1], [2, 1, 1.5], [2, 1, 1.5]])
        let s = [1, 1, 1]
        let u = [0.1, 0.1, 0.1]
        let ms = (v) => () => touchReward(b, s, u, 1, { multiples: v })
        let cases = [
            [() => touchReward({ ...b, low: [1, 3, 1] }, s, u, 1), 'invalid bars.high[1]: must be greater than or equal to bars.low[1]'],
            [() => touchReward(b, SECRET, u, 1), 'invalid side: must be an array'],
            [() => touchReward(b, [1, 1], u, 1), 'invalid side: must be an array with the same length as bars'],
            [() => touchReward(b, [1, 1, 2], u, 1), 'invalid side[2]: must be -1, 0, 1 or a missing value'],
            [() => touchReward(b, s, SECRET, 1), 'invalid stop: must be an array'],
            [() => touchReward(b, s, [0.1, 0.1, 0.1, 0.1], 1), 'invalid stop: must be an array with the same length as bars'],
            [() => touchReward(b, s, [0.1, 0, 0.1], 1), 'invalid stop[1]: must be a positive number or a missing value'],
            [() => touchReward(b, s, u, 0), 'invalid horizon: must be a positive integer'],
            [() => touchReward(b, s, u, SECRET), 'invalid horizon: must be a positive integer'],
            [ms(SECRET), 'invalid opt.multiples: must be an array'],
            [ms([]), 'invalid opt.multiples: must be a non-empty array'],
            [ms([1, SECRET]), 'invalid opt.multiples[1]: must be a positive number'],
            [ms([0]), 'invalid opt.multiples[0]: must be a positive number'],
            [ms([1, 2, 2]), 'invalid opt.multiples[2]: must be greater than the previous element'],
            [() => touchReward(b, s, u, 1, SECRET), 'invalid opt: must be a readable object'],
        ]
        for (let [f, msg] of cases) {
            throwsMsg(assert, f, msg, SECRET)
        }
        let o = {}
        Object.defineProperty(o, 'multiples', {
            get: () => {
                throw new Error(SECRET)
            },
        })
        throwsMsg(assert, () => touchReward(b, s, u, 1, o), 'invalid opt.multiples: must be an array of positive numbers in ascending order', SECRET)
    })

    it('G6j 結果與價格之單位無關: 價格整體乘以 2 之冪(收遠小於 1 或遠大於 1)者, 三個量逐值相同', function() {
        //規格: 觸及之判定與結果皆為距離對收盤之比例
        let rnd = lcg(91)
        let b = tickBars(200, rnd, true)
        let side = randSides(200, rnd)
        let stop = tickStops(b, rnd)
        let r = touchReward(b, side, stop, 6)
        assert.ok([1, -1, 0].every((v) => r.outcome.flat().filter((u) => u === v).length > 20), '前提: 三種結果皆有')
        for (let p of [-1000, -20, -8, 20, 1000]) {
            let by = (a) => a.map((v) => v * 2 ** p)
            assert.ok(sameRes(touchReward({ high: by(b.high), low: by(b.low), close: by(b.close) }, side, stop, 6), r), `2 之 ${p} 次方`)
        }
    })

    it('G6k 倍數 × 止損距離溢位或下溢為 0 者, 只該倍數之三個量為 NaN, 其餘倍數與只給可算之倍數者相同; 達到、碰止損、期滿皆然', function() {
        //規格: 目標距離不是有限正數者該倍數不可算(同 driftMove), 不得於價格未動時記為達到
        let na = [NaN, NaN, NaN]
        //價格未動: 止損 5e-324 之 0.5 倍下溢為 0; 1 倍者期滿
        let still = mk(full(3, [100, 100, 100]))
        let r = touchReward(still, [1, 0, 0], full(3, 5e-324), 2, { multiples: [0.25, 0.5, 1] })
        assert.deepEqual(at(r, 0), [[NaN, NaN, 0], [NaN, NaN, 0], [NaN, NaN, 2]])
        //漲 1%: 1 倍者達到; 跌 1%: 1 倍者碰止損, 0.5 倍者仍為 NaN
        for (let [p, v] of [[101, 1], [99, -1]]) {
            let b = mk([[100, 100, 100], [Math.max(p, 100), Math.min(p, 100), p]])
            assert.deepEqual(at(touchReward(b, [1, 0], full(2, 5e-324), 1, { multiples: [0.5, 1] }), 0), [[NaN, v], [NaN, v], [NaN, 1]])
        }
        //溢位: 止損 1e200 之 1e200 倍; 價格極大時碰止損亦不記
        let big = mk([[1, 1, 1], [1e250, 1, 1e250]])
        assert.deepEqual(at(touchReward(big, [1, 0], full(2, 1e200), 1, { multiples: [1, 1e200] }), 0), [[1, NaN], [1, NaN], [1, NaN]])
        assert.deepEqual(at(touchReward(big, [-1, 0], full(2, 1e200), 1, { multiples: [1, 1e200] }), 0), [[-1, NaN], [-1, NaN], [1, NaN]])
        assert.deepEqual(at(touchReward(mk([[1, 1, 1], [1, 1, 1]]), [1, 0], full(2, 1e200), 1, { multiples: [1e200] }), 0), na.map(() => [NaN]))
        //隨機路徑: 兩端各加一個不可算之倍數, 中間者與只給中間者逐值相同
        let rnd = lcg(92)
        let b = barsOf(200, 93)
        let side = randSides(200, rnd)
        let stop = Array.from({ length: 200 }, () => 1e-300 * (1 + rnd()))
        let r3 = touchReward(b, side, stop, 4, { multiples: [1e-30, 1e298, 3e298] })
        let mid = touchReward(b, side, stop, 4, { multiples: [1e298, 3e298] })
        assert.ok(mid.outcome.flat().filter((v) => v === 1).length > 20)
        for (let key of KEYS) {
            assert.ok(r3[key][0].every((v) => Number.isNaN(v)) && sameArr(r3[key][1], mid[key][0]) && sameArr(r3[key][2], mid[key][1]), key)
        }
    })

})
