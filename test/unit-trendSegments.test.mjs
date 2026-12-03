import assert from 'assert'
import trendSegments from '../src/trendSegments.mjs'
import trendOf from '../src/trendOf.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import segmentKnots from 'w-statistic/src/segmentKnots.mjs'
import segmentKnotsAvg from 'w-statistic/src/segmentKnotsAvg.mjs'
import * as ORIG from './tools/trendSegOrig.mjs'
import { olsDirect, exhaustiveCost, costOf, dirOf } from './tools/refTrend.mjs'
import { lcg, logPricePath, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 T1(trendSegments)、T1b(trendOf)、C1(輸入之檢測)與 src/trendSegments.mjs 之 JSDoc
//各 it 之註解標明對應之規格句


//close, 數值於容差內相同(相對 1e-7 加絕對 1e-10; NaN 對 NaN 為相同)
let close = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= 1e-7 * Math.max(Math.abs(a), Math.abs(b)) + 1e-10
let closeArr = (a, b) => a.length === b.length && Array.from(a).every((x, i) => close(x, b[i]))
let OPT_T = { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 }


describe('unit-trendSegments', function() {

    it('T1a 非退化之輸入: 與移入前之參考實作(凍結副本)之切法與方向逐一相同, 各數值於容差內相同', function() {
        //規格: 分段改由 w-statistic 計算後, 非退化輸入之行為不變(規則帳本 T1)
        let rnd = lcg(7)
        let cnt = 0
        for (let t = 0; t < 120; t++) {
            let n = 2 + Math.floor(rnd() * 160)
            let y = logPricePath(n, 100 + t, { segLen: 5 + Math.floor(rnd() * 30), noise: 0.002 + rnd() * 0.03 })
            let sumSq = y.reduce((u, v) => u + v * v, 0)
            for (let S of [3, 7, 14]) {
                for (let o of [{}, OPT_T, { q: 0.5, minLen: 2 }, { lambda: rnd() * 0.01 }]) {
                    let a = trendSegments(y, S, o)
                    let b = ORIG.trendSegments(y, S, o)
                    let tag = `n ${n} S ${S} opt ${JSON.stringify(o)}`
                    assert.deepStrictEqual(a.knots, b.knots, tag)
                    assert.deepStrictEqual(a.dir, Array.from(b.dir), tag)
                    assert.deepStrictEqual(a.segs.map((s) => s.dir), b.segs.map((s) => s.dir), tag)
                    assert.strictEqual(a.minLen, b.minLen, tag)
                    assert.ok(close(a.lambda, b.lambda), tag)
                    assert.ok(closeArr(a.vals, b.vals), tag)
                    assert.ok(closeArr(a.line, Array.from(b.line)), tag)
                    a.segs.forEach((s, j) => {
                        let r = b.segs[j]
                        for (let k of ['a', 'b', 'days']) {
                            assert.strictEqual(s[k], r[k], tag)
                        }
                        for (let k of ['chg', 'slope', 'ya', 'yb']) {
                            assert.ok(close(s[k], r[k]), `${tag} seg ${j} ${k}`)
                        }
                        //殘差平方和類: 移入前之實作以未置中之前綴和計算, sse 有已知之相消誤差(審計 F10; 約 機器精度 × 全段之 Σy², 短段相對於其 sse 可達 1e-4),
                        //故容差 = 該段之總平方和 × 1e-8 + 64 × 機器精度 × 全段之 Σy²(新碼之 sse 另於 T1d 以兩趟法之參考解緊比對)
                        let sst = olsDirect(y, s.a, s.b).sst
                        let tol = 1e-8 * sst + 64 * Number.EPSILON * sumSq
                        assert.ok(Math.abs(s.sse - r.sse) <= tol, `${tag} seg ${j} sse`)
                        assert.ok(Math.abs(s.sres ** 2 - r.sres ** 2) <= tol, `${tag} seg ${j} sres`)
                        assert.ok(Math.abs(s.r2 - r.r2) <= 1e-8 + tol / sst, `${tag} seg ${j} r2`)
                    })
                    cnt++
                }
            }
        }
        assert.strictEqual(cnt, 1440)
    })

    it('T1b 切法為全域最佳: 給 opt.lambda 時之成本 = 窮舉全部切法之最小成本(n <= 13)', function() {
        //規格: 於所有切法中取「各段殘差平方和之總和 + lambda × 段數」最小者; 相鄰轉折點之間距 >= minLen
        let rnd = lcg(31)
        let cnt = 0
        for (let t = 0; t < 40; t++) {
            let n = 4 + Math.floor(rnd() * 10)
            let y = Array.from({ length: n }, (_, i) => Math.sin(i * (0.4 + rnd())) + rnd() * 0.3)
            let sst = olsDirect(y, 0, n - 1).sst
            for (let minLen of [1, 2, 3]) {
                for (let lambda of [0, 0.01, 0.1]) {
                    let r = trendSegments(y, 3, { minLen, lambda })
                    assert.strictEqual(r.minLen, minLen)
                    assert.strictEqual(r.lambda, lambda)
                    let want = exhaustiveCost(y, minLen, lambda)
                    assert.ok(Math.abs(costOf(y, r.knots, lambda) - want) <= 1e-9 * (sst + lambda + 1), `n ${n} minLen ${minLen} lambda ${lambda}`)
                    cnt++
                }
            }
        }
        assert.strictEqual(cnt, 360)
    })

    it('T1c 結構: 各段首尾相接覆蓋 0 ~ n − 1; 每段至少 minLen 點; dir = 各點所屬段之方向(轉折點歸其後之一段、最後一點歸最後一段); line = 所屬段之直線', function() {
        //規格: 轉折點 k_0 = 0 < … < k_m = n − 1; 轉折點歸其後之一段(最後一點歸最後一段)
        for (let t = 0; t < 30; t++) {
            let y = logPricePath(80 + t, 900 + t)
            let r = trendSegments(y, 7, OPT_T)
            assert.ok(Array.isArray(r.dir) && Array.isArray(r.line) && Array.isArray(r.vals))
            assert.strictEqual(r.knots[0], 0)
            assert.strictEqual(r.knots[r.knots.length - 1], y.length - 1)
            r.segs.forEach((s, j) => {
                assert.strictEqual(s.a, r.knots[j])
                assert.strictEqual(s.b, r.knots[j + 1])
                assert.strictEqual(s.days, s.b - s.a)
                assert.strictEqual(s.n, s.b - s.a + 1)
                assert.ok(s.b - s.a >= r.minLen)
                let last = j === r.segs.length - 1 ? s.b : s.b - 1
                for (let i = s.a; i <= last; i++) {
                    assert.strictEqual(r.dir[i], s.dir)
                    assert.ok(close(r.line[i], s.ya + s.slope * (i - s.a)))
                }
            })
        }
    })

    it('T1d 各段之數值 = 兩趟法之直接回歸; 方向 = 定義式(q × sres、minSlope、minR2)', function() {
        //規格: chg = 直線於兩端之值之差; sres = sqrt(sse ÷ (有效點數 − 2)); thr = q × sres; 漲 / 跌 / 無趨勢之判定
        let cnt = new Map()
        for (let t = 0; t < 30; t++) {
            let y = logPricePath(90, 1300 + t)
            for (let opt of [OPT_T, { q: 0.3 }, { q: 3, minR2: 0.2 }]) {
                let r = trendSegments(y, 7, opt)
                for (let s of r.segs) {
                    let f = olsDirect(y, s.a, s.b)
                    assert.ok(close(s.slope, f.slope) && close(s.ya, f.ya) && close(s.yb, f.yb) && close(s.sse, f.sse))
                    assert.ok(close(s.chg, f.yb - f.ya))
                    assert.ok(close(s.sres, Math.sqrt(f.sse / (f.n - 2))))
                    assert.ok(close(s.r2, 1 - f.sse / f.sst))
                    assert.strictEqual(s.thr, (opt.q === undefined ? 2 : opt.q) * s.sres)
                    assert.strictEqual(s.dir, dirOf(s, opt.q === undefined ? 2 : opt.q, opt.minSlope || 0, opt.minR2 || 0))
                    cnt.set(s.dir, (cnt.get(s.dir) || 0) + 1)
                }
            }
        }
        //鑑別之前提: 三種方向皆出現
        assert.ok(cnt.get(1) > 0 && cnt.get(-1) > 0 && cnt.get(0) > 0)
    })

    it('T1e 明顯之漲、平、跌三段: 得 1、0、−1', function() {
        //規格: 各段之方向不看幅度, 只看直線之變動是否明顯大於散佈; 平而小幅擺動者為無趨勢
        let y = []
        for (let i = 0; i < 30; i++) {
            y.push(i * 0.02 + (i % 2) * 0.001)
        }
        for (let i = 0; i < 30; i++) {
            y.push(0.6 + ((i % 3) - 1) * 0.004)
        }
        for (let i = 0; i < 30; i++) {
            y.push(0.6 - i * 0.02 + (i % 2) * 0.001)
        }
        let r = trendSegments(y, 30, OPT_T)
        assert.deepStrictEqual(r.segs.map((s) => s.dir), [1, 0, -1])
    })

    it('T1f(F15) 常數序列: 任何量級之常數皆為無趨勢(chg、slope 為 0), 不由浮點雜訊決定方向', function() {
        //規格: |chg| <= 1e-12 × 序列之有效值之最大絕對值者視為浮點雜訊, chg 與 slope 皆記為 0
        let consts = [Math.log(100), Math.log(30000), Math.log(7), 0, 1, -3.7, 1e6 + 0.1, 1e-300, 4.5e15]
        let cnt = 0
        for (let c of consts) {
            for (let n of [5, 12, 40, 97]) {
                for (let opt of [{}, { q: 0 }, OPT_T]) {
                    let r = trendSegments(new Array(n).fill(c), 7, opt)
                    assert.ok(r.dir.every((d) => d === 0), `c ${c} n ${n}`)
                    assert.ok(r.segs.every((s) => s.dir === 0 && s.chg === 0 && s.slope === 0), `c ${c} n ${n}`)
                    //line 於各段內為常數(斜率記為 0 者, 直線亦不含浮點雜訊之斜率)
                    for (let s of r.segs) {
                        let last = s === r.segs[r.segs.length - 1] ? s.b : s.b - 1
                        assert.strictEqual(new Set(r.line.slice(s.a, last + 1)).size, 1, `c ${c} n ${n}`)
                    }
                    cnt++
                }
            }
        }
        assert.strictEqual(cnt, 108)
        //鑑別之前提: 移入前之參考實作對常數之對數價判為跌(浮點雜訊之方向)
        let orig = ORIG.trendSegments(new Array(40).fill(Math.log(100)), 7, { q: 0 })
        assert.ok(orig.segs.some((s) => s.dir !== 0))
    })

    it('T1f2(F15) 容差不吞真實之趨勢: 大偏移上之微小而真實之斜率仍判方向; 小於容差者為 0', function() {
        //規格: 容差相對於序列之量級(1e-12 × 最大絕對值), 遠小於真實之趨勢
        let c = Math.log(30000)
        //每點 1e-10(全段 chg 約 2e-9, 容差約 1e-11): 漲
        let up = Array.from({ length: 21 }, (_, i) => c + i * 1e-10)
        assert.deepStrictEqual(trendSegments(up, 30, { q: 0 }).segs.map((s) => s.dir), [1])
        let down = Array.from({ length: 21 }, (_, i) => 1e6 - i * 1e-6)
        assert.deepStrictEqual(trendSegments(down, 30, { q: 0 }).segs.map((s) => s.dir), [-1])
        //每點 1e-14(全段 chg 2e-13 < 容差 1e-11): 0
        let flat = Array.from({ length: 21 }, (_, i) => c + i * 1e-14)
        let r = trendSegments(flat, 30, { q: 0 })
        assert.deepStrictEqual(r.segs.map((s) => [s.dir, s.chg, s.slope]), [[0, 0, 0]])
        //斜率記為 0 者, line 亦為常數(不含被視為雜訊之斜率), 且 ya = yb = line(自相一致; 外審 F5)
        assert.strictEqual(new Set(r.line).size, 1)
        let sf = r.segs[0]
        assert.ok(sf.ya === sf.yb && r.line[0] === sf.ya && r.line[20] === sf.yb)
        //常數線取兩端之中點(介於回歸直線兩端之值之間)
        assert.ok(sf.ya > flat[0] && sf.ya < flat[20])
    })

    it('T1g 缺值: 非有效數字(NaN、null、標記字串、±Infinity)為缺值, 不計入回歸、位置保留; 各種寫法之結果相同', function() {
        //規格: y 之非有效數字視為缺值, 該點不計入各段之回歸(位置保留, 狀態仍屬其所在之段)
        let y = logPricePath(120, 4242)
        let holes = [3, 17, 18, 44, 45, 46, 90, 119]
        let base = y.slice()
        for (let i of holes) {
            base[i] = NaN
        }
        let r = trendSegments(base, 9, OPT_T)
        for (let bad of [null, undefined, '-', '', 'NP', Infinity, -Infinity, true, {}]) {
            let z = y.slice()
            for (let i of holes) {
                z[i] = bad
            }
            assert.deepStrictEqual(trendSegments(z, 9, OPT_T), r, `bad ${String(bad)}`)
        }
        assert.strictEqual(r.dir.length, 120)
        let nValid = 0
        for (let s of r.segs) {
            let f = olsDirect(base, s.a, s.b)
            assert.strictEqual(s.n, f.n)
            assert.ok(close(s.slope, f.slope) && close(s.sse, f.sse) && close(s.ya, f.ya))
            nValid += s.n
        }
        //轉折點為相鄰兩段共有: 有效點數之和 = 全部有效點數 + 有效之轉折點數(內部)
        let inner = r.knots.slice(1, -1).filter((k) => Number.isFinite(base[k])).length
        assert.strictEqual(nValid, 120 - holes.length + inner)
        //缺值之位置之狀態屬其所在之段
        for (let i of holes) {
            let s = r.segs.find((u, j) => i >= u.a && (j === r.segs.length - 1 ? i <= u.b : i < u.b))
            assert.strictEqual(r.dir[i], s.dir)
        }
    })

    it('T1h 數字字串(K7、K4): y、avgLen 與 opt 之數值以數字字串給出 ⇒ 與數值相同', function() {
        //規格: 數值序列之元素與數值參數收數字字串並轉換, 其後只用轉換值
        let y = logPricePath(60, 77)
        let a = trendSegments(y, 7, { q: 1, minSlope: 0.0001, minR2: 0.3, minLen: 3 })
        let b = trendSegments(y.map((v) => ` ${v} `), '7', { q: '1', minSlope: '1e-4', minR2: '0.3', minLen: '3' })
        assert.deepStrictEqual(b, a)
        let c = trendSegments(y, 7, { lambda: 0.002 })
        assert.deepStrictEqual(trendSegments(y, 7, { lambda: '0.002' }), c)
    })

    it('T1i 一般參數之檢測: y 非陣列或不足、avgLen 非正整數 ⇒ 拋錯(訊息固定、不含輸入值)', function() {
        //規格: 一般參數必給, 無效即拋錯(K2、V19、V20)
        let y = logPricePath(30, 3)
        throwsMsg(assert, () => trendSegments('S3CRET', 7), 'invalid y: must be an array', 'S3CRET')
        throwsMsg(assert, () => trendSegments([1.5], 7), 'invalid y: must be an array of at least 2 elements')
        throwsMsg(assert, () => trendSegments([1.5, 'S3CRET', null], 7), 'invalid y: must be an array with at least 2 valid numbers', 'S3CRET')
        for (let bad of [0, -1, 2.5, 'S3CRET', NaN, Infinity, null, undefined, true, '1e400']) {
            throwsMsg(assert, () => trendSegments(y, bad), 'invalid avgLen: must be a positive integer', 'S3CRET')
            throwsMsg(assert, () => trendOf(y, bad), 'invalid avgLen: must be a positive integer', 'S3CRET')
        }
        let p = Proxy.revocable([1, 2, 3], {})
        p.revoke()
        throwsMsg(assert, () => trendSegments(p.proxy, 7), 'invalid y: must be a readable array')
    })

    it('T1j opt 之 q、minSlope、minR2、minLen 為調校值(K3): 給了而非預期者改用預設, opt.debug 為 true 時經 funLog 警告(不含輸入值); lambda 為嚴格鍵', function() {
        //規格: 門檻與段長為調校值, 非預期改用預設; 警告只含鍵名、描述與預設; lambda 決定分段之模式, 給了而無效即拋錯; opt 非一般物件即拋錯(有嚴格鍵之函數, V4)
        let y = logPricePath(70, 12)
        let def = trendSegments(y, 7)
        let cases = [['q', -1], ['minSlope', 'S3CRET'], ['minR2', 1.5], ['minLen', 0], ['minLen', 2.5], ['q', NaN]]
        for (let [k, v] of cases) {
            //同一 tag、同一鍵每個行程只警告一次: 逐案重設
            getOptReader.resetWarned()
            let logs = []
            let r = trendSegments(y, 7, { [k]: v, debug: true, funLog: (msg) => logs.push(msg) })
            assert.deepStrictEqual(r, def, `${k}`)
            assert.strictEqual(logs.length, 1, `${k}`)
            assert.ok(logs[0].startsWith(`[w-trade-trend trendSegments] invalid opt.${k}: must be `), logs[0])
            assert.ok(!logs[0].includes('S3CRET'))
        }
        for (let bad of [[], 'S3CRET', 5, () => 1, new Map()]) {
            throwsMsg(assert, () => trendSegments(y, 7, bad), 'invalid opt: must be a readable object', 'S3CRET')
        }
        for (let bad of [-0.1, Infinity, NaN, 'S3CRET', true]) {
            getOptReader.resetWarned()
            let logs = []
            throwsMsg(assert, () => trendSegments(y, 7, { lambda: bad, q: -1, debug: true, funLog: (m) => logs.push(m) }), 'invalid opt.lambda: must be a non-negative number', 'S3CRET')
            //嚴格鍵先讀: 拋錯前不發調校值之警告(外審 F10)
            assert.deepStrictEqual(logs, [])
        }
        assert.deepStrictEqual(trendSegments(y, 7, null), def)
        assert.deepStrictEqual(trendSegments(y, 7, { lambda: null }), def)
        //鑑別之前提: 有效之值確實改變結果
        assert.notDeepStrictEqual(trendSegments(y, 7, { q: 0.1 }), def)
        assert.notDeepStrictEqual(trendSegments(y, 7, { minLen: 5 }), def)
    })

    it('T1k opt.lambda: 略過以 avgLen 求懲罰之二分, 切法 = w-statistic segmentKnots(y, minLen, { lambda }); 未給者 = segmentKnotsAvg', function() {
        //規格: opt.lambda 給了則直接以此懲罰分段; 未給以平均段長求懲罰(接線)
        let y = logPricePath(150, 99)
        for (let lambda of [0, 0.0005, 0.003, 0.02]) {
            let r = trendSegments(y, 7, { lambda, minLen: 3 })
            assert.deepStrictEqual(r.knots, segmentKnots(y, 3, { lambda }).knots)
            assert.strictEqual(r.lambda, lambda)
        }
        let r = trendSegments(y, 9)
        let w = segmentKnotsAvg(y, 9, 3)
        assert.deepStrictEqual(r.knots, w.knots)
        assert.strictEqual(r.lambda, w.lambda)
        assert.strictEqual(r.minLen, 3)
        //minLen 之預設 = min(max(3, round(avgLen ÷ 3)), max(1, avgLen − 1))
        assert.deepStrictEqual([1, 2, 3, 4, 9, 14, 30].map((S) => trendSegments(y, S).minLen), [1, 1, 2, 3, 3, 5, 10])
    })

    it('T1l trendOf 為 trendSegments 之別名: 同輸入同結果、同訊息', function() {
        //規格: trendOf 與 trendSegments 為同一計算、同一檢測與同一訊息
        let y = logPricePath(50, 5)
        assert.deepStrictEqual(trendOf(y, 7, OPT_T), trendSegments(y, 7, OPT_T))
        assert.deepStrictEqual(trendOf(y, 14), trendSegments(y, 14))
        throwsMsg(assert, () => trendOf([1], 7), 'invalid y: must be an array of at least 2 elements')
    })

    it('T1n 含等號之界: |slope| = minSlope、r2 = minR2、chg = q × sres 者判方向(≥); 容差之量級為 1e-12(相對 5e-13 之變動為 0、5e-12 者判方向)', function() {
        //規格: |slope| >= minSlope 且 r2 >= minR2 才判方向; chg >= thr 且 > 0 為漲; |chg| <= 1e-12 × 最大絕對值者為 0
        //完全共線 [0, 0.5, 1]: slope 恰 0.5、r2 恰 1、sse 恰 0(前提)
        let y = [0, 0.5, 1]
        let r0 = trendSegments(y, 9)
        assert.ok(r0.segs.length === 1 && r0.segs[0].slope === 0.5 && r0.segs[0].r2 === 1 && r0.segs[0].sse === 0)
        assert.strictEqual(trendSegments(y, 9, { minSlope: 0.5 }).segs[0].dir, 1)
        assert.strictEqual(trendSegments(y, 9, { minSlope: 0.5000000000000001 }).segs[0].dir, 0)
        assert.strictEqual(trendSegments(y, 9, { minR2: 1 }).segs[0].dir, 1)
        //chg = q × sres(浮點恰等; 前提以斷言守住)
        let z = [0, 1.25, 0.5, 2]
        let s = trendSegments(z, 9, { q: 0 }).segs[0]
        let q = s.chg / s.sres
        assert.ok(q * s.sres === s.chg && s.sres > 0)
        assert.strictEqual(trendSegments(z, 9, { q }).segs[0].dir, 1)
        assert.strictEqual(trendSegments(z, 9, { q: q * (1 + 4 * Number.EPSILON) }).segs[0].dir, 0)
        //容差之量級: 大偏移 c 上之直線, 全段之變動為 c 之 5e-13 倍 ⇒ 0; 5e-12 倍 ⇒ 1
        let c = 1000
        let mk = (rel) => Array.from({ length: 21 }, (_, i) => c + i * (rel * c / 20))
        assert.strictEqual(trendSegments(mk(5e-13), 30, { q: 0 }).segs[0].dir, 0)
        assert.strictEqual(trendSegments(mk(5e-12), 30, { q: 0 }).segs[0].dir, 1)
    })

    it('T1p 輸出不含 −0(次正規數之序列: 轉折點之值等下溢為 −0 者記為 0; 外審 F11)', function() {
        //規格: 數值輸出不含 −0(規則帳本 C3)
        let r = trendSegments([0, 1e-323, -5e-324, 2e-323, 0, -1e-323], 2, { minLen: 1 })
        let all = [...r.vals, ...r.line, ...r.segs.flatMap((s) => [s.chg, s.slope, s.ya, s.yb, s.sse, s.sres, s.thr, s.r2])]
        assert.ok(all.every((v) => !Object.is(v, -0)))
    })

    it('T1o opt.lambda 於極小量級之縮放: lambda × s0 × s0 依序相乘(s0² 溢位時不得變成只有一段)', function() {
        //規格: 原單位之懲罰換到縮放後之單位(lambda 單位為 y 之平方)
        let y = logPricePath(80, 61)
        let lam0 = 0.003
        let k = Math.pow(2, -520)
        let lamGiven = lam0 * k * k
        //前提: lamGiven 為次正規數(可表示), 換回原尺度恰為 lamEq; 縮放因子之平方溢位
        assert.ok(lamGiven > 0 && lamGiven < 2.2250738585072014e-308)
        let lamEq = lamGiven / k / k
        assert.ok(Math.pow(2, 518) * Math.pow(2, 518) === Infinity)
        let a = trendSegments(y.map((v) => v * k), 7, { lambda: lamGiven })
        let b = trendSegments(y, 7, { lambda: lamEq })
        assert.ok(b.knots.length > 2)
        assert.deepStrictEqual(a.knots, b.knots)
        assert.deepStrictEqual(a.dir, b.dir)
    })

    it('T1m 極端量級: 1e300 級與 1e-300 級之序列與其縮放前之切法、方向、r2 相同; 一次量(chg、slope、sres、ya、yb、line)為縮放前之值 × 縮放', function() {
        //規格: y 先以 2 之冪縮放後計算, 方向之判定與尺度無關; 各數值換回原單位(平方量 sse 於原單位可溢位或下溢, 為已知限制)
        let y = logPricePath(60, 404)
        let o = { q: 1, minR2: 0.5 }
        let r = trendSegments(y, 7, o)
        //鑑別之前提: 有多段且三種方向中至少兩種出現
        assert.ok(r.segs.length >= 3 && new Set(r.segs.map((s) => s.dir)).size >= 2)
        for (let e of [990, -990]) {
            let sc = Math.pow(2, e)
            let z = trendSegments(y.map((v) => v * sc), 7, o)
            assert.deepStrictEqual(z.knots, r.knots)
            assert.deepStrictEqual(z.dir, r.dir)
            z.segs.forEach((s, j) => {
                assert.strictEqual(s.r2, r.segs[j].r2)
                for (let k of ['chg', 'slope', 'sres', 'thr', 'ya', 'yb']) {
                    assert.strictEqual(s[k], r.segs[j][k] * sc, `${e} ${k}`)
                }
            })
            assert.deepStrictEqual(z.line, r.line.map((v) => v * sc))
            //平方量: 2^990 時溢位為 Infinity, 2^−990 時下溢為 0(已知限制)
            assert.ok(z.segs.every((s) => (e > 0 ? s.sse === Infinity : s.sse === 0)))
            //全為負之極端量級: 方向相反、切法相同(縮放依絕對值)
            let zn = trendSegments(y.map((v) => -v * sc), 7, o)
            assert.deepStrictEqual(zn.knots, r.knots)
            assert.deepStrictEqual(zn.dir, r.dir.map((d) => (d === 0 ? 0 : -d)))
        }
        //回傳之 lambda(原單位)於極小量級: 先後各乘一次縮放之倒數(縮放倒數之平方下溢時亦不歸零)
        let big = Array.from({ length: 120 }, (_, i) => Math.sin(i / 5) * 3 + (i % 7) * 0.3 + i * 0.01)
        let kq = Math.pow(2, -540)
        let lu = trendSegments(big, 40).lambda
        let lz = trendSegments(big.map((v) => v * kq), 40).lambda
        //前提: 縮放之平方下溢為 0, 而 lu × 2^−1080 可表示(非 0)
        assert.ok(kq * kq === 0 && lu * kq * kq > 0)
        assert.strictEqual(lz, lu * kq * kq)
    })

})
