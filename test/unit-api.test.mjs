import assert from 'assert'
import * as NAMED from '../src/WTradeTrend.mjs'
import * as CONSTS from '../src/consts.mjs'
import { throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 A1(匯出; 審計 F4)、C1(輸入之檢測; dspec〈輸入參數之檢測機制〉K2、K3、V4、V19、V20)與 README〈Parameters〉


let SEG3 = { segs: [{ a: 0, b: 3, dir: 1 }, { a: 3, b: 5, dir: 0 }, { a: 5, b: 8, dir: -1 }] }
let Y40 = Array.from({ length: 40 }, (_, i) => Math.log(100 + i + (i % 3)))
let BARS = { high: [11, 12, 13, 14], low: [9, 10, 11, 12], close: [10, 11, 12, 13] }
let MOVES = [{ score: [0.9, 0.2], result: { multiples: [1], side: [1, 1], outcome: [[1, -1]], reward: [[1, -1]], bars: [[2, 1]] }, lo: 0, hi: 2 }]
//BEATS、BEAT, 週期 2 之合成 K 線與其形狀(fitRhythmVol 用)
let BEATS = [(() => {
    let close = Array.from({ length: 40 }, (_, i) => 100 + 3 * Math.sin(i * i))
    let k = (i) => 1 + (i % 2 === 0 ? 0.02 : 0.01) * (2 + Math.sin(i * i + 1))
    return { high: close.map((c, i) => c * k(i)), low: close.map((c, i) => c / k(i)), close, first: 0, lo: 0, hi: 40 }
})()]
let BEAT = { period: 2, scaleWindow: 3, shape: [1.6, 0.4] }
let VOLS = [{ close: [100, 102, 101, 104, 103, 103.5, 101, 102, 98, 101], lo: 0, hi: 10 }]

//收 opt 之函數: [名稱, 呼叫(opt), 有無嚴格鍵]
//有嚴格鍵者 opt 給了而非一般物件即拒(V4); 只有調校值者視為未給
let WITH_OPT = [
    ['trendSegments', (o) => NAMED.trendSegments(Y40, 7, o), true],
    ['trendOf', (o) => NAMED.trendOf(Y40, 7, o), true],
    ['trendStates', (o) => NAMED.trendStates(SEG3, o), true],
    ['turningPoints', (o) => NAMED.turningPoints(SEG3, o), true],
    ['turnTarget', (o) => NAMED.turnTarget(SEG3, 'B3', 1, o), true],
    ['spreadRecent', (o) => NAMED.spreadRecent([1], [1], [1], o), true],
    ['normValue', (o) => NAMED.normValue([1, 2], o), true],
    ['normMaxAbs', (o) => NAMED.normMaxAbs([1, 2], o), false],
    ['speed', (o) => NAMED.speed([1, 2], o), false],
    ['accel', (o) => NAMED.accel([1, 2], o), false],
    ['turnRate', (o) => NAMED.turnRate([1, 2], o), false],
    ['spreadColumns', (o) => NAMED.spreadColumns('p', [[1, 2, 3]], o), true],
    ['buildAxes', (o) => NAMED.buildAxes([{ name: 'a', values: [1, 2] }], o), true],
    ['twoSegmentRate', (o) => NAMED.twoSegmentRate([[1, 2, 3]], o), true],
    ['touchBalance', (o) => NAMED.touchBalance(BARS, 1, o), true],
    ['touchFirst', (o) => NAMED.touchFirst(BARS, 1, o), false],
    ['touchReward', (o) => NAMED.touchReward(BARS, [1, 0, -1, 1], [0.1, 0.1, 0.1, 0.1], 1, o), true],
    ['fitMove', (o) => NAMED.fitMove(MOVES, o), true],
    ['driftMove', (o) => NAMED.driftMove(0.003, 0.02, 0.05, o), true],
    ['fitVol', (o) => NAMED.fitVol(VOLS, [1, 3], 1, o), true],
    ['flipFlags', (o) => NAMED.flipFlags(3, o), true],
    ['flipBars', (o) => NAMED.flipBars({ open: [1, 2], high: [2, 3], low: [1, 2], close: [1.5, 2.5] }, [0, 1], o), true],
    ['pairLead', (o) => NAMED.pairLead([1, 2, 4, 2, 4, 8, 16], [1, 2, 1, 2, 8, 4, 8], 2, [1], [3], o), true],
    ['fitRhythmVol', (o) => NAMED.fitRhythmVol(BEATS, BEAT, [1], [2], 1, o), true],
    ['fitLagMove', (o) => NAMED.fitLagMove(VOLS, 1, 1, o), true],
]


describe('unit-api', function() {

    it('A1 入口只有具名匯出(48 個; 無 default), 各為其來源模組之同一件; 整組(命名空間)不可擴充、不可改寫', async function() {
        //規格: 帳本 A1(建置入口只用具名匯出; 整組以 import * as 取用)
        let names = Object.keys(NAMED).sort()
        assert.ok(!('default' in NAMED))
        //各名為其來源之同一件: 函數為 src/<名>.mjs 之預設匯出(trendOf 為 trendSegments 之別名, 亦有自己之檔), 常數在 consts.mjs
        for (let k of names) {
            let src = Object.prototype.hasOwnProperty.call(CONSTS, k) ? CONSTS[k] : (await import(`../src/${k}.mjs`)).default
            assert.strictEqual(NAMED[k], src, k)
        }
        //整組之不可改動: 命名空間物件不可擴充、不可刪改(屬性描述子之 writable 為 true, 故 Object.isFrozen 為 false, 改以嚴格模式下賦值拋 TypeError 驗之)
        assert.ok(!Object.isExtensible(NAMED) && Object.isSealed(NAMED))
        assert.throws(() => {
            // eslint-disable-next-line no-import-assign -- 刻意賦值, 驗命名空間不可改寫
            NAMED.trendOf = null
        }, TypeError)
        assert.deepStrictEqual(names, [
            'HORIZON_KINDS', 'KINDS', 'LEVELS', 'TURN_TYPES', 'USES',
            'accel', 'baseMaFlat', 'baseMaRatio', 'baseReturn', 'baseReturnFlat', 'buildAxes', 'driftMove', 'estimateExcursion', 'estimateLagMove', 'estimateMove', 'estimateRhythmVol', 'estimateVol', 'eventFlags', 'eventWithin', 'fitExcursion', 'fitLagMove', 'fitMove', 'fitRhythm', 'fitRhythmVol', 'fitVol', 'flipBars', 'flipFlags', 'groupRuns', 'makeEntry', 'normMaxAbs', 'normValue', 'pairLead',
            'spread3', 'spreadColumns', 'spreadOhlc', 'spreadRecent', 'speed', 'stabilityLevel', 'touchBalance', 'touchFirst', 'touchReward', 'trendOf', 'trendSegments', 'trendStates', 'turnRate', 'turnTarget', 'turningPoints', 'twoSegmentRate',
        ].sort())
    })

    it('A2(F4) 未檢測之內部組件與已搬入 w-statistic 之函數皆不匯出', function() {
        //規格: 未檢之函數不匯出(審計 F4); 一般統計歸 w-statistic, 本套件不轉匯出(規則帳本 A2)
        let internal = ['prefix', 'fitRange', 'segmentKnots', 'segmentKnotsAvg', 'polyFit']
        let moved = ['trimRange', 'rollingRank', 'strataOf', 'rollingCorr', 'rollingCorrMean', 'auc', 'shiftCapacity', 'makeShifts', 'shiftAuc', 'shiftMeanDiff', 'familyMaxZ', 'oneTailP', 'gradeQuantile', 'gradeCount', 'gradeCell', 'fitGradeProbs', 'evalGradeProbs']
        for (let k of [...internal, ...moved]) {
            assert.ok(!(k in NAMED), k)
        }
        //原型之 50 個匯出 = 本套件 28 + 內部 5 + 搬入 w-statistic 17
        assert.strictEqual(28 + internal.length + moved.length, 50)
    })

    it('C1a opt 本身: undefined、null 為未給; 有嚴格鍵之函數拒非一般物件(陣列、Map、函數、字串、數字、已撤銷之 Proxy), 只有調校值之函數視為未給', function() {
        //規格: dspec V4(使用者 2026-11-30 裁示丙)
        let p = Proxy.revocable({}, {})
        p.revoke()
        for (let [nm, f, strict] of WITH_OPT) {
            let def = f(undefined)
            assert.deepStrictEqual(f(null), def, nm)
            assert.deepStrictEqual(f({}), def, nm)
            for (let bad of [[], new Map(), () => 1, 'S3CRET', 3, p.proxy]) {
                if (strict) {
                    throwsMsg(assert, () => f(bad), 'invalid opt: must be a readable object', 'S3CRET')
                }
                else {
                    assert.deepStrictEqual(f(bad), def, nm)
                }
            }
        }
    })

    it('C1b 嚴格鍵: 給了而無效即拒, 訊息只含鍵名與描述(不含輸入值); 讀取即拋錯之存取器亦拒', function() {
        //規格: 決定對齊、樣本集合、口徑之鍵給了而無效即拋錯(dspec §11; V19、V20)
        let SECRET = 'S3CRET-9f2'
        let cases = [
            [() => NAMED.trendStates(SEG3, { firstIndex: SECRET }), 'invalid opt.firstIndex: must be an array'],
            [() => NAMED.trendStates(SEG3, { firstIndex: [0, 1, 2, 3, 4, 5, 6, 7, 8], n: SECRET }), 'invalid opt.n: must be a positive integer greater than the last element of opt.firstIndex'],
            [() => NAMED.spreadRecent([1], [1], [1], { maxAge: SECRET }), 'invalid opt.maxAge: must be a positive number'],
            [() => NAMED.normValue([1, 2], { signed: SECRET }), 'invalid opt.signed: must be a boolean'],
            [() => NAMED.spreadColumns('p', [[1, 2, 3]], { signedMid: SECRET }), 'invalid opt.signedMid: must be a boolean'],
            [() => NAMED.spreadColumns('p', [[1, 2, 3]], { labels: SECRET }), 'invalid opt.labels: must be an array'],
            [() => NAMED.buildAxes([{ name: 'a', values: [1, 2] }], { kinds: [SECRET] }), 'invalid opt.kinds[0]: must be one of value, speed, accel, turn and not repeated'],
            [() => NAMED.twoSegmentRate([[1, 2, 3]], { dirAxis: SECRET }), 'invalid opt.dirAxis: must be an integer index of axes'],
            [() => NAMED.touchBalance(BARS, 1, { direction: SECRET }), 'invalid opt.direction: must be an array'],
            [() => NAMED.trendSegments(Y40, 7, { lambda: SECRET }), 'invalid opt.lambda: must be a non-negative number'],
            [() => NAMED.turnTarget(SEG3, 'B3', 1, { firstIndex: SECRET }), 'invalid opt.firstIndex: must be an array'],
            [() => NAMED.trendStates(SEG3, { lastIndex: SECRET }), 'invalid opt.lastIndex: must be an array'],
            [() => NAMED.trendStates(SEG3, { lastIndex: [1, 2, 3, 4, 5, 6, 7, 8, 9], n: SECRET }), 'invalid opt.n: must be a positive integer greater than the last element of opt.lastIndex'],
            [() => NAMED.trendStates(SEG3, { n: SECRET }), 'invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex'],
            [() => NAMED.turningPoints(SEG3, { lastIndex: SECRET }), 'invalid opt.lastIndex: must be an array'],
            [() => NAMED.turnTarget(SEG3, 'B3', 1, { lastIndex: SECRET }), 'invalid opt.lastIndex: must be an array'],
            [() => NAMED.flipBars({ open: [1, 2], high: [2, 3], low: [1, 2], close: [1.5, 2.5] }, [0, 1], { mu: SECRET }), 'invalid opt.mu: must be a finite number'],
            [() => NAMED.flipFlags(3, { seed: SECRET }), 'invalid opt.seed: must be an integer from 0 to 4294967295'],
            [() => NAMED.flipFlags(3, { rng: SECRET }), 'invalid opt.rng: must be a function'],
            [() => NAMED.touchReward(BARS, [1, 0, -1, 1], [0.1, 0.1, 0.1, 0.1], 1, { multiples: SECRET }), 'invalid opt.multiples: must be an array'],
            [() => NAMED.fitMove(MOVES, { edges: SECRET }), 'invalid opt.edges: must be an array'],
            [() => NAMED.fitMove(MOVES, { minCount: SECRET }), 'invalid opt.minCount: must be a non-negative integer'],
            [() => NAMED.driftMove(0.003, 0.02, 0.05, { multiples: SECRET }), 'invalid opt.multiples: must be an array'],
            [() => NAMED.driftMove(0.003, 0.02, 0.05, { decay: SECRET }), 'invalid opt.decay: must be a positive number'],
            [() => NAMED.fitLagMove(VOLS, 1, 1, { cap: SECRET }), 'invalid opt.cap: must be a positive number or null'],
            [() => NAMED.fitVol(VOLS, [1, 3], 1, { minLongest: SECRET }), 'invalid opt.minLongest: must be an integer greater than the second longest window (if any) and not greater than the longest window'],
            [() => NAMED.pairLead([1, 2], [2, 1], 1, [1], [2], { minShare: SECRET }), 'invalid opt.minShare: must be a number within (0, 1]'],
            [() => NAMED.pairLead([1, 2], [2, 1], 1, [1], [2], { clip: SECRET }), 'invalid opt.clip: must be a positive number'],
            [() => NAMED.fitRhythmVol(BEATS, BEAT, [1], [2], 1, { depthWindow: SECRET }), 'invalid opt.depthWindow: must be an integer greater than 1'],
            [() => NAMED.fitRhythmVol(BEATS, BEAT, [1], [2], 1, { minDepth: SECRET }), 'invalid opt.minDepth: must be an integer greater than 1 and not greater than depthWindow'],
            [() => NAMED.fitRhythmVol(BEATS, BEAT, [1], [2], 1, { minCycles: SECRET }), 'invalid opt.minCycles: must be an integer greater than the second longest cycle (if any) and not greater than the longest cycle'],
        ]
        for (let [f, msg] of cases) {
            throwsMsg(assert, f, msg, SECRET)
        }
        let thrower = () => {
            throw new Error(SECRET)
        }
        let o = {}
        Object.defineProperty(o, 'signed', { get: thrower, enumerable: true })
        throwsMsg(assert, () => NAMED.normValue([1, 2], o), 'invalid opt.signed: must be a boolean', SECRET)
        let o2 = {}
        Object.defineProperty(o2, 'direction', { get: thrower, enumerable: true })
        throwsMsg(assert, () => NAMED.touchBalance(BARS, 1, o2), 'invalid opt.direction: must be an array of -1, 0, 1 or missing values with the same length as bars', SECRET)
        let o4 = {}
        Object.defineProperty(o4, 'lastIndex', { get: thrower, enumerable: true })
        throwsMsg(assert, () => NAMED.trendStates(SEG3, o4), 'invalid opt.lastIndex: must be an array of integers from 0 to 4294967294', SECRET)
        throwsMsg(assert, () => NAMED.turnTarget(SEG3, 'B3', 1, o4), 'invalid opt.lastIndex: must be an array of integers from 0 to 4294967294', SECRET)
        //調校值之存取器拋錯: 取預設
        let o3 = {}
        Object.defineProperty(o3, 'window', { get: thrower, enumerable: true })
        assert.deepStrictEqual(NAMED.normMaxAbs([1, 2, 3], o3), NAMED.normMaxAbs([1, 2, 3]))
    })

    it('C1c 陣列之元素只讀一次並先複製(其後改寫原陣列不影響); 已撤銷之 Proxy 之陣列以固定訊息拒絕', function() {
        //規格: 陣列一律先逐元素檢測並複製後才計算, 其後只用副本
        let reads = new Map()
        let base = [3, 1, 4, 1, 5, 9, 2, 6]
        let px = new Proxy(base, {
            get(t, k, r) {
                if (typeof k === 'string' && /^\d+$/.test(k)) {
                    reads.set(k, (reads.get(k) || 0) + 1)
                }
                return Reflect.get(t, k, r)
            },
        })
        let r = NAMED.normValue(px, { window: 3 })
        assert.ok([...reads.values()].every((c) => c === 1) && reads.size === base.length)
        assert.deepStrictEqual(r, NAMED.normValue(base, { window: 3 }))
        let p = Proxy.revocable([1, 2], {})
        p.revoke()
        throwsMsg(assert, () => NAMED.normValue(p.proxy), 'invalid x: must be a readable array')
        throwsMsg(assert, () => NAMED.trendSegments(p.proxy, 3), 'invalid y: must be a readable array')
        throwsMsg(assert, () => NAMED.eventWithin(p.proxy, 1), 'invalid flags: must be a readable array')
        //Proxy 回傳異常之 length(非數字、負數、小數、超過 2^32 − 1): 固定訊息(外審 F6; 數字字串之 length 若不檢會被當成 1 個元素之陣列配置)
        for (let len of ['3', -1, 1.5, 4294967296, NaN]) {
            let pl = new Proxy([1, 2, 3], { get: (t, k, r) => (k === 'length' ? len : Reflect.get(t, k, r)) })
            throwsMsg(assert, () => NAMED.normValue(pl), 'invalid x: must be a readable array')
            throwsMsg(assert, () => NAMED.stabilityLevel(pl), 'invalid segments: must be a readable array')
            throwsMsg(assert, () => NAMED.buildAxes(pl), 'invalid columns: must be a readable array')
        }
        //元素之存取器拋錯: 帶索引之固定訊息
        let thrower = () => {
            throw new Error('S3CRET-C1c')
        }
        let arr = [1, 2, 3]
        Object.defineProperty(arr, 1, { get: thrower })
        throwsMsg(assert, () => NAMED.baseReturn(arr, 1), 'invalid close[1]: must be a readable value', 'S3CRET-C1c')
        //少報長度之代理物件(其後之元素會靜默略過)以固定訊息拒絕; 型別陣列取內部之長度, 不受自訂之 length 影響
        let short = (a, n) => new Proxy(a, { get: (t, k, r) => (k === 'length' ? n : Reflect.get(t, k, r)) })
        for (let n of [0, 2]) {
            throwsMsg(assert, () => NAMED.normValue(short([1, 2, 3], n)), 'invalid x: must be a readable array')
            throwsMsg(assert, () => NAMED.stabilityLevel(short([{}, {}, {}], n)), 'invalid segments: must be a readable array')
        }
        for (let len of [2, 99]) {
            let typed = Float64Array.from([3, 1, 4, 1, 5])
            Object.defineProperty(typed, 'length', { value: len })
            assert.deepStrictEqual(NAMED.normValue(typed, { window: 3 }), NAMED.normValue([3, 1, 4, 1, 5], { window: 3 }))
        }
    })

    it('C1d 數值序列之非有效數字為缺值(不拒); 旗標、位置、時刻、段之結構之元素無效即拒(帶索引)', function() {
        //規格: 主控裁示 B: 數值序列視同 NaN 缺值、保留位置; 事件旗標與遮罩維持拋錯
        let marks = [null, undefined, '-', 'NP', '', NaN, Infinity, -Infinity, true, {}, [1]]
        for (let m of marks) {
            assert.doesNotThrow(() => NAMED.normValue([1, m, 3], { window: 2 }), String(m))
            assert.doesNotThrow(() => NAMED.baseReturn([1, m, 3], 1), String(m))
            assert.doesNotThrow(() => NAMED.spread3([1, m]), String(m))
            assert.doesNotThrow(() => NAMED.trendSegments([1, 2, m, 4], 2), String(m))
            assert.throws(() => NAMED.eventWithin([0, m], 1), /^Error: invalid flags\[1\]: must be 0 or 1$/, String(m))
            assert.throws(() => NAMED.eventFlags(3, [0, m]), /^Error: invalid positions\[1\]: must be an integer within \[0, n\)$/, String(m))
        }
    })

})
