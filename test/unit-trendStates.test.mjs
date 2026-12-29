import assert from 'assert'
import trendSegments from '../src/trendSegments.mjs'
import trendStates from '../src/trendStates.mjs'
import turningPoints from '../src/turningPoints.mjs'
import eventFlags from '../src/eventFlags.mjs'
import groupRuns from '../src/groupRuns.mjs'
import { TURN_TYPES } from '../src/consts.mjs'
import { logPricePath, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 T2(各根之真值狀態)、T3(六種轉折)、G1(事件旗標)、C1(輸入之檢測)與各函數之 JSDoc


//手造之分段: 9 個粗點, 三段 1、0、−1(段界 3、5)
let SEG3 = { segs: [{ a: 0, b: 3, dir: 1 }, { a: 3, b: 5, dir: 0 }, { a: 5, b: 8, dir: -1 }] }
//各粗點之第一根(各點之根數不一: 3、3、3、2、4、3、4、3、3)
let F9 = [2, 5, 8, 11, 13, 17, 20, 24, 27]
//各粗點之最後一根(與 F9 同一組日界; 細週期共 30 根, 第 0、1 根在第一個粗點之前)
let L9 = [4, 7, 10, 12, 16, 19, 23, 26, 29]
let OPT_T = { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 }


//daysOf, 每日之根數 3 ~ 6 不等(依日序與 t)之日鍵 ⇒ groupRuns 得各日之第一根(first)、最後一根(last)與細週期之根數
let daysOf = (nDay, t) => {
    let keys = []
    for (let d = 0; d < nDay; d++) {
        let c = 3 + ((d * 7 + t) % 4)
        for (let k = 0; k < c; k++) {
            keys.push(`d${d}`)
        }
    }
    let g = groupRuns(keys)
    return { first: g.first, last: g.last, n: keys.length }
}


//獨立之參考解(不經 trendStates 之對映; 只讀 segs 之 a、b、dir): 各粗點之方向; 各根之狀態 = 「其時已收盤之最後一個粗週期點」(最大之 d 使 last[d] <= i)所屬段之方向, 無此點者 NaN
let dirsOf = (seg) => {
    let segs = seg.segs
    let nC = segs[segs.length - 1].b + 1
    let dirs = new Array(nC)
    for (let q = 0; q < segs.length; q++) {
        for (let p = segs[q].a; p < (q + 1 < segs.length ? segs[q + 1].a : nC); p++) {
            dirs[p] = segs[q].dir
        }
    }
    return dirs
}
let closedStateOf = (dirs, last, n) => {
    let out = []
    for (let i = 0; i < n; i++) {
        let p = -1
        for (let d = 0; d < last.length; d++) {
            if (last[d] <= i) {
                p = d
            }
        }
        out.push(p < 0 ? NaN : dirs[p])
    }
    return out
}


describe('unit-trendStates', function() {

    it('T2a 未對映: 各點之狀態 = 所屬段之方向; 轉折點歸其後之一段, 最後一點歸最後一段(= trendSegments 之 dir); 輸出為一般陣列', function() {
        //規格: 每一點屬於其所在之段之方向; 轉折點歸其後之一段, 最後一點歸最後一段
        assert.deepStrictEqual(trendStates(SEG3), [1, 1, 1, 0, 0, -1, -1, -1, -1])
        for (let t = 0; t < 10; t++) {
            let r = trendSegments(logPricePath(70, 40 + t), 7, OPT_T)
            let st = trendStates(r)
            assert.ok(Array.isArray(st))
            assert.deepStrictEqual(st, r.dir)
        }
    })

    it('T2b 對映到細週期: 第 q 段涵蓋 firstIndex[segs[q].a] 至下一段之第一根之前; 最後一段至 n − 1; 第一根之前為 NaN', function() {
        //規格: 給 opt.firstIndex 時對映到較細之週期; 第一個粗週期點之第一根之前之細週期之根為 NaN(不以 0 代替)
        let st = trendStates(SEG3, { firstIndex: F9, n: 30 })
        let want = []
        for (let i = 0; i < 30; i++) {
            want.push(i < 2 ? NaN : (i < 11 ? 1 : (i < 17 ? 0 : -1)))
        }
        assert.ok(sameArr(st, want))
        //數字字串(K7): firstIndex、n 之數字字串與數值相同
        assert.ok(sameArr(trendStates(SEG3, { firstIndex: F9.map(String), n: '30' }), want))
    })

    it('T3a 六種轉折: 相鄰兩段方向不同者, 以後一段之起點為轉折點, 依前後方向歸類; 方向相同之相鄰段不是轉折', function() {
        //規格: A1 無趨勢→漲、A2 跌→漲、A3 跌→無趨勢; B1 無趨勢→跌、B2 漲→跌、B3 漲→無趨勢
        let dirs = [0, 1, 1, -1, 1, 0, -1, 0, 1, -1, 0]
        let segs = dirs.map((d, j) => ({ a: j * 2, b: j * 2 + 2, dir: d }))
        let tp = turningPoints({ segs })
        assert.deepStrictEqual(tp, { A1: [2, 16], A2: [8], A3: [14, 20], B1: [12], B2: [6, 18], B3: [10] })
        //第 2 段(a = 4)與第 1 段同為漲勢: 不列
        assert.ok(!Object.values(tp).flat().includes(4))
        assert.deepStrictEqual(TURN_TYPES.map((t) => [t.key, t.from, t.to]), [['A1', 0, 1], ['A2', -1, 1], ['A3', -1, 0], ['B1', 0, -1], ['B2', 1, -1], ['B3', 1, 0]])
        assert.ok(Object.isFrozen(TURN_TYPES) && Object.isFrozen(TURN_TYPES[0]))
    })

    it('T3b 對映: 轉折點取轉折日之第一根(firstIndex[segs[s].a])', function() {
        //規格: 給 opt.firstIndex 時, 轉折點對映到較細週期之第一根
        let tp = turningPoints(SEG3, { firstIndex: F9 })
        assert.deepStrictEqual(tp, { A1: [], A2: [], A3: [], B1: [17], B2: [], B3: [11] })
    })

    it('T3c 與 trendSegments 之結果一致: 每個轉折點皆為方向改變之段界, 且每個方向改變之段界恰出現一次', function() {
        //規格: 相鄰兩段之方向不同者為轉折
        let kinds = new Set()
        for (let t = 0; t < 20; t++) {
            let r = trendSegments(logPricePath(120, 700 + t), 7, OPT_T)
            let tp = turningPoints(r)
            let got = Object.entries(tp).flatMap(([k, a]) => a.map((p) => `${k}@${p}`)).sort()
            let want = []
            for (let s = 1; s < r.segs.length; s++) {
                let f = r.segs[s - 1].dir
                let d = r.segs[s].dir
                if (f !== d) {
                    let k = TURN_TYPES.find((x) => x.from === f && x.to === d).key
                    kinds.add(k)
                    want.push(`${k}@${r.segs[s].a}`)
                }
            }
            assert.deepStrictEqual(got, want.sort())
        }
        //鑑別之前提: 六種轉折皆出現
        assert.strictEqual(kinds.size, 6)
    })

    it('G1 eventFlags: 位置處為 1、其餘 0; 位置可重複; 數字字串可; 超出範圍或非整數拒絕(帶索引)', function() {
        //規格: 事件位置轉為逐根旗標(長度 n 之 0 / 1)
        assert.deepStrictEqual(eventFlags(6, [1, 4, 4]), [0, 1, 0, 0, 1, 0])
        assert.deepStrictEqual(eventFlags('6', ['1', ' 4 ']), [0, 1, 0, 0, 1, 0])
        assert.deepStrictEqual(eventFlags(0, []), [])
        throwsMsg(assert, () => eventFlags(5, [1, 5]), 'invalid positions[1]: must be an integer within [0, n)')
        throwsMsg(assert, () => eventFlags(5, [1.5]), 'invalid positions[0]: must be an integer within [0, n)')
        throwsMsg(assert, () => eventFlags(0, [0]), 'invalid positions[0]: must be an integer within [0, n)')
        throwsMsg(assert, () => eventFlags(5, [0, 'S3CRET']), 'invalid positions[1]: must be an integer within [0, n)', 'S3CRET')
        throwsMsg(assert, () => eventFlags(-1, []), 'invalid n: must be a non-negative integer')
        throwsMsg(assert, () => eventFlags(2.5, []), 'invalid n: must be a non-negative integer')
        throwsMsg(assert, () => eventFlags(5, 'S3CRET'), 'invalid positions: must be an array', 'S3CRET')
    })

    it('T2c / T3d seg 之檢測: segs 須連續、自 0 起、b > a、dir 為 −1 / 0 / 1(訊息帶索引、不含輸入值); 不要求 sse', function() {
        //規格: seg 無效時拋錯(V19 帶索引; V20 不回顯); 只讀 segs 之 a、b、dir
        throwsMsg(assert, () => trendStates(null), 'invalid seg: must be an object { segs } (the result of trendSegments)')
        throwsMsg(assert, () => trendStates({ segs: 'S3CRET' }), 'invalid seg.segs: must be an array', 'S3CRET')
        throwsMsg(assert, () => trendStates({ segs: [] }), 'invalid seg.segs: must be a non-empty array')
        throwsMsg(assert, () => trendStates({ segs: [{ a: 0, b: 3, dir: 1 }, { a: 4, b: 6, dir: 0 }] }), 'invalid seg.segs[1].a: must be the b of the previous segment (0 for the first segment)')
        throwsMsg(assert, () => turningPoints({ segs: [{ a: 1, b: 3, dir: 1 }] }), 'invalid seg.segs[0].a: must be the b of the previous segment (0 for the first segment)')
        throwsMsg(assert, () => trendStates({ segs: [{ a: 0, b: 0, dir: 1 }] }), 'invalid seg.segs[0].b: must be an integer index greater than a')
        //b 超出陣列之索引範圍(原生 RangeError 不外洩; 外審 F4)
        throwsMsg(assert, () => trendStates({ segs: [{ a: 0, b: Number.MAX_SAFE_INTEGER, dir: 1 }] }), 'invalid seg.segs[0].b: must be an integer index greater than a')
        //dir 之數字字串有精度遺失者不算整數(外審 F8)
        throwsMsg(assert, () => trendStates({ segs: [{ a: 0, b: 1, dir: '1.00000000000000001' }] }), 'invalid seg.segs[0].dir: must be -1, 0 or 1')
        assert.deepStrictEqual(trendStates({ segs: [{ a: '0', b: '1', dir: ' -1 ' }] }), [-1, -1])
        throwsMsg(assert, () => trendStates({ segs: [{ a: 0, b: 3, dir: 2 }] }), 'invalid seg.segs[0].dir: must be -1, 0 or 1')
        throwsMsg(assert, () => trendStates({ segs: [{ a: 0, b: 3, dir: 'S3CRET' }] }), 'invalid seg.segs[0].dir: must be -1, 0 or 1', 'S3CRET')
        throwsMsg(assert, () => trendStates({ segs: [5] }), 'invalid seg.segs[0]: must be an object { a, b, dir }')
        //不要求 sse(舊版以 sse 擋未檢之分段, 現已無此需要)
        assert.deepStrictEqual(trendStates({ segs: [{ a: 0, b: 2, dir: -1 }] }), [-1, -1, -1])
        //存取器拋錯: 固定訊息
        let o = {}
        let thrower = () => {
            throw new Error('S3CRET')
        }
        Object.defineProperty(o, 'segs', { get: thrower, enumerable: true })
        throwsMsg(assert, () => trendStates(o), 'invalid seg: must be a readable object', 'S3CRET')
    })

    it('T2d / T3e opt 之嚴格鍵(firstIndex、n): 給了而無效即拒(帶索引); opt 非一般物件即拒; 兩鍵皆未給而給 n 即拒(不論其值); 未給(undefined、null)為不對映', function() {
        //規格: opt.firstIndex 與 opt.n 為決定對齊之嚴格鍵(dspec §11), 給了而無效即拋錯
        throwsMsg(assert, () => trendStates(SEG3, []), 'invalid opt: must be a readable object')
        throwsMsg(assert, () => turningPoints(SEG3, 'S3CRET'), 'invalid opt: must be a readable object', 'S3CRET')
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9.slice(1), n: 30 }), 'invalid opt.firstIndex: must be an array with one element per point of the segmented series')
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: [2, 5, 5, 11, 13, 17, 20, 24, 27], n: 30 }), 'invalid opt.firstIndex[2]: must be greater than the previous element')
        throwsMsg(assert, () => turningPoints(SEG3, { firstIndex: [2, 5, 8, -1, 13, 17, 20, 24, 27] }), 'invalid opt.firstIndex[3]: must be an integer from 0 to 4294967294')
        //規格: 索引限於陣列可有之範圍(規則帳本二〈結構類序列〉); 上限 4294967294 本身有效
        let big = [...F9.slice(0, 8), 4294967295]
        throwsMsg(assert, () => turningPoints(SEG3, { firstIndex: big }), 'invalid opt.firstIndex[8]: must be an integer from 0 to 4294967294')
        throwsMsg(assert, () => turningPoints(SEG3, { lastIndex: big }), 'invalid opt.lastIndex[8]: must be an integer from 0 to 4294967294')
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: big, n: 4294967295 }), 'invalid opt.firstIndex[8]: must be an integer from 0 to 4294967294')
        assert.deepStrictEqual(turningPoints(SEG3, { firstIndex: [...F9.slice(0, 8), 4294967294] }), turningPoints(SEG3, { firstIndex: F9 }))
        throwsMsg(assert, () => turningPoints(SEG3, { firstIndex: 'S3CRET' }), 'invalid opt.firstIndex: must be an array', 'S3CRET')
        let MSG_N = 'invalid opt.n: must be a positive integer greater than the last element of opt.firstIndex'
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9 }), MSG_N)
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, n: 27 }), MSG_N)
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, n: 'S3CRET' }), MSG_N, 'S3CRET')
        //兩鍵皆未給而給了 n: 一律先報只能與對位鍵同給, 不論 n 之值(有效值、無效值、讀取拋錯皆同; 主控裁示 tt327b, 原則 14 不做舊版相容); 訊息不含輸入值
        let MSG_ONLY = 'invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex'
        for (let v of [30, 1, '30', 0, -1, 1.5, NaN, Infinity, 5e9, '', 'S3CRET', false, true, [30], {}]) {
            throwsMsg(assert, () => trendStates(SEG3, { n: v }), MSG_ONLY, 'S3CRET')
            throwsMsg(assert, () => trendStates(SEG3, { n: v, firstIndex: null, lastIndex: undefined }), MSG_ONLY, 'S3CRET')
        }
        //n 讀取即拋錯之存取器(給了而讀不到): 同上, 不外洩
        let thrower = () => {
            throw new Error('S3CRET')
        }
        let on = {}
        Object.defineProperty(on, 'n', { get: thrower, enumerable: true })
        throwsMsg(assert, () => trendStates(SEG3, on), MSG_ONLY, 'S3CRET')
        //n 之未給只有 undefined、null(含自有屬性之 null 與存取器回 undefined)
        assert.deepStrictEqual(trendStates(SEG3, { n: null }), trendStates(SEG3))
        assert.deepStrictEqual(trendStates(SEG3, { n: undefined }), trendStates(SEG3))
        let ou = {}
        Object.defineProperty(ou, 'n', { get: () => undefined, enumerable: true })
        assert.deepStrictEqual(trendStates(SEG3, ou), trendStates(SEG3))
        //n 超出陣列之長度範圍(原生 RangeError 不外洩; 外審 F4)
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, n: 5e9 }), MSG_N)
        //未給(undefined、null)
        assert.deepStrictEqual(trendStates(SEG3, { firstIndex: null, n: undefined }), trendStates(SEG3))
        assert.deepStrictEqual(turningPoints(SEG3, null), turningPoints(SEG3))
    })

    it('T2e 對映到細週期之最後一根(lastIndex): 第 q 段涵蓋 lastIndex[segs[q].a] 至下一段之 lastIndex 之前; 最後一段至 n − 1; 第一個粗點之最後一根之前為 NaN; 轉折日之較早之根屬前一段', function() {
        //規格: 粗週期之點(收盤)於其時段之最後一根才定案; 給 opt.lastIndex 時轉折日之最後一根起才為新段之狀態, 其前之根屬前一段; 第一個粗點之最後一根之前之根為 NaN(不以 0 代替)
        //手算: 粗點 3(轉折日 = 細根 11、12)之最後一根為 12; 粗點 5(細根 17 ~ 19)之最後一根為 19
        let st = trendStates(SEG3, { lastIndex: L9, n: 30 })
        let want = []
        for (let i = 0; i < 30; i++) {
            want.push(i < 4 ? NaN : (i < 12 ? 1 : (i < 19 ? 0 : -1)))
        }
        assert.ok(Array.isArray(st))
        assert.ok(sameArr(st, want))
        //與 firstIndex 之差異(手算): 轉折日 3(根 11)、轉折日 5(根 17、18)之較早之根, firstIndex 已標新段之狀態, lastIndex 仍為前一段; 轉折日之最後一根(12、19)兩者相同
        let stF = trendStates(SEG3, { firstIndex: F9, n: 30 })
        assert.deepStrictEqual([stF[11], st[11], stF[12], st[12]], [0, 1, 0, 0])
        assert.deepStrictEqual([stF[17], st[17], stF[18], st[18], stF[19], st[19]], [-1, 0, -1, 0, -1, -1])
        //第一個粗點之日(根 2 ~ 4)與其前(根 0、1): firstIndex 自根 2 起為 1, lastIndex 自根 4 起為 1
        assert.deepStrictEqual([stF[2], st[2], stF[4], st[4]], [1, NaN, 1, 1])
        //數字字串(K7): lastIndex、n 之數字字串與數值相同; 型別陣列亦可
        assert.ok(sameArr(trendStates(SEG3, { lastIndex: L9.map(String), n: '30' }), want))
        assert.ok(sameArr(trendStates(SEG3, { lastIndex: Int32Array.from(L9), n: 30 }), want))
        //只有一段: 第一個粗點之最後一根之前 NaN, 其後皆為該段之方向
        assert.ok(sameArr(trendStates({ segs: [{ a: 0, b: 1, dir: -1 }] }, { lastIndex: [3, 5], n: 7 }), [NaN, NaN, NaN, -1, -1, -1, -1]))
        //說明之例(JSDoc; 粗點 0 ~ 5 之細根為 [1]、[2, 3]、[4]、[5, 6]、[7]、[8, 9], 粗點 3 為轉折日)
        //手算: firstIndex 時根 5(轉折日之第一根)已為 0; lastIndex 時根 5 仍屬前一段(1), 根 6(轉折日之最後一根)起為 0
        let segJ = { segs: [{ a: 0, b: 3, dir: 1 }, { a: 3, b: 5, dir: 0 }] }
        assert.ok(sameArr(trendStates(segJ, { firstIndex: [1, 2, 4, 5, 7, 8], n: 10 }), [NaN, 1, 1, 1, 1, 0, 0, 0, 0, 0]))
        assert.ok(sameArr(trendStates(segJ, { lastIndex: [1, 3, 4, 6, 7, 9], n: 10 }), [NaN, 1, 1, 1, 1, 1, 0, 0, 0, 0]))
    })

    it('T3f 轉折點對映到轉折日之最後一根(lastIndex): 手算與逐點對照; 六種轉折之歸類不隨對映而變', function() {
        //規格: 給 opt.lastIndex 時, 轉折點(後一段之起點)對映到較細週期之最後一根(轉折日之最後一根)
        //手算: SEG3 之轉折為粗點 3(漲 → 無趨勢, B3)與粗點 5(無趨勢 → 跌, B1); lastIndex[3] = 12、lastIndex[5] = 19(firstIndex 為 11、17)
        assert.deepStrictEqual(turningPoints(SEG3, { lastIndex: L9 }), { A1: [], A2: [], A3: [], B1: [19], B2: [], B3: [12] })
        assert.deepStrictEqual(turningPoints(SEG3, { lastIndex: L9.map(String) }), { A1: [], A2: [], A3: [], B1: [19], B2: [], B3: [12] })
        //n 不需要(只有 trendStates 讀 n)
        assert.deepStrictEqual(turningPoints(SEG3, { lastIndex: L9, n: 30 }), turningPoints(SEG3, { lastIndex: L9 }))
        //turningPoints 不讀 n: 無效之 n(非數值、不大於末值)亦不拋錯、不影響輸出(外審 tt327 C8)
        assert.deepStrictEqual(turningPoints(SEG3, { lastIndex: L9, n: 'S3CRET' }), turningPoints(SEG3, { lastIndex: L9 }))
        assert.deepStrictEqual(turningPoints(SEG3, { lastIndex: L9, n: 5 }), turningPoints(SEG3, { lastIndex: L9 }))
        assert.deepStrictEqual(turningPoints(SEG3, { firstIndex: F9, n: 'S3CRET' }), turningPoints(SEG3, { firstIndex: F9 }))
        //說明之例(JSDoc)
        let seg = { segs: [{ a: 0, b: 2, dir: 0 }, { a: 2, b: 4, dir: 1 }, { a: 4, b: 6, dir: -1 }] }
        assert.deepStrictEqual(turningPoints(seg, { firstIndex: [0, 2, 4, 6, 8, 10, 12] }), { A1: [4], A2: [], A3: [], B1: [], B2: [8], B3: [] })
        assert.deepStrictEqual(turningPoints(seg, { lastIndex: [1, 3, 5, 7, 9, 11, 13] }), { A1: [5], A2: [], A3: [], B1: [], B2: [9], B3: [] })
    })

    it('T2f / T3g lastIndex 與獨立之參考解(30 組): 各根之狀態 = 其時已收盤之最後一個粗週期點所屬段之方向; 轉折點 = lastIndex[轉折點]; 與 firstIndex 之狀態只差在轉折日之較早之根及第一個粗點之日; groupRuns 之 last 可直接給', function() {
        //規格: 同 T2e、T3f; 每日 3 ~ 6 根不等之日鍵經 groupRuns 得 first、last
        let nDiffBars = 0
        let nTurnDays = 0
        for (let t = 0; t < 30; t++) {
            let seg = trendSegments(logPricePath(120, 700 + t), 7, OPT_T)
            let dirs = dirsOf(seg)
            let { first, last, n } = daysOf(dirs.length, t)
            assert.strictEqual(last.length, dirs.length)
            let got = trendStates(seg, { lastIndex: last, n })
            assert.ok(sameArr(got, closedStateOf(dirs, last, n)), `狀態 t ${t}`)
            //與 firstIndex 之差異恰在: 第一個粗點之日(最後一根之前)、方向與前一點不同之粗點(轉折日)之最後一根之前
            let gotF = trendStates(seg, { firstIndex: first, n })
            let want = new Set()
            for (let d = 0; d < dirs.length; d++) {
                if (d === 0 || dirs[d] !== dirs[d - 1]) {
                    for (let i = first[d]; i < last[d]; i++) {
                        want.add(i)
                    }
                    nTurnDays += d > 0 ? 1 : 0
                }
            }
            let diff = new Set()
            for (let i = 0; i < n; i++) {
                if (!Object.is(got[i], gotF[i])) {
                    diff.add(i)
                }
            }
            assert.deepStrictEqual([...diff].sort((x, y) => x - y), [...want].sort((x, y) => x - y), `差異 t ${t}`)
            nDiffBars += diff.size
            //轉折點
            let tp0 = turningPoints(seg)
            let tpL = turningPoints(seg, { lastIndex: last })
            let tpF = turningPoints(seg, { firstIndex: first })
            for (let k of Object.keys(tp0)) {
                assert.deepStrictEqual(tpL[k], tp0[k].map((p) => last[p]), `轉折 ${k} t ${t}`)
                assert.deepStrictEqual(tpF[k], tp0[k].map((p) => first[p]), `轉折 first ${k} t ${t}`)
            }
        }
        //鑑別之前提: 有轉折日、兩種對映之狀態確有差異(否則取錯對映或取錯鍵測不到)
        assert.ok(nTurnDays >= 20 && nDiffBars >= 100, `${nTurnDays} ${nDiffBars}`)
    })

    it('T2g / T3h opt.lastIndex 之檢測: 給了而無效即拒(帶索引、不含輸入值); n 之規則同 firstIndex(給了必給、須大於 lastIndex 之最後一個值); 讀取拋錯之存取器亦拒', function() {
        //規格: opt.lastIndex 為決定對齊之嚴格鍵(dspec §11), 給了而無效即拋錯; 規則同 opt.firstIndex(0 ~ 4294967294 之整數、嚴格遞增、長度 = 粗週期之點數)
        let MSG_N = 'invalid opt.n: must be a positive integer greater than the last element of opt.lastIndex'
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: L9.slice(1), n: 30 }), 'invalid opt.lastIndex: must be an array with one element per point of the segmented series')
        throwsMsg(assert, () => turningPoints(SEG3, { lastIndex: [...L9, 30] }), 'invalid opt.lastIndex: must be an array with one element per point of the segmented series')
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: [4, 7, 7, 12, 16, 19, 23, 26, 29], n: 30 }), 'invalid opt.lastIndex[2]: must be greater than the previous element')
        throwsMsg(assert, () => turningPoints(SEG3, { lastIndex: [4, 7, 10, 12, 16, 19, 23, 26, 25] }), 'invalid opt.lastIndex[8]: must be greater than the previous element')
        throwsMsg(assert, () => turningPoints(SEG3, { lastIndex: [4, 7, 10, -1, 16, 19, 23, 26, 29] }), 'invalid opt.lastIndex[3]: must be an integer from 0 to 4294967294')
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: [4, 7, 10, 12.5, 16, 19, 23, 26, 29], n: 30 }), 'invalid opt.lastIndex[3]: must be an integer from 0 to 4294967294')
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: [4, 7, 10, 'S3CRET', 16, 19, 23, 26, 29], n: 30 }), 'invalid opt.lastIndex[3]: must be an integer from 0 to 4294967294', 'S3CRET')
        throwsMsg(assert, () => turningPoints(SEG3, { lastIndex: 'S3CRET' }), 'invalid opt.lastIndex: must be an array', 'S3CRET')
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: 5, n: 30 }), 'invalid opt.lastIndex: must be an array')
        //n: 給了 lastIndex 而未給、不大於最後一個值、無效或超出陣列長度
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: L9 }), MSG_N)
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: L9, n: 29 }), MSG_N)
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: L9, n: 'S3CRET' }), MSG_N, 'S3CRET')
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: L9, n: 5e9 }), MSG_N)
        assert.doesNotThrow(() => trendStates(SEG3, { lastIndex: L9, n: 30 }))
        //n 大於末值即可(其後之根屬最後一段)
        assert.ok(sameArr(trendStates(SEG3, { lastIndex: L9, n: 33 }).slice(26), [-1, -1, -1, -1, -1, -1, -1]))
        //未給 firstIndex 與 lastIndex 而給 n: 訊息指出兩鍵(主控裁示 2)
        throwsMsg(assert, () => trendStates(SEG3, { n: 30 }), 'invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex')
        throwsMsg(assert, () => trendStates(SEG3, { n: 30, firstIndex: null, lastIndex: undefined }), 'invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex')
        //讀取即拋錯之存取器: 固定訊息
        let thrower = () => {
            throw new Error('S3CRET')
        }
        let o = { n: 30 }
        Object.defineProperty(o, 'lastIndex', { get: thrower, enumerable: true })
        throwsMsg(assert, () => trendStates(SEG3, o), 'invalid opt.lastIndex: must be an array of integers from 0 to 4294967294', 'S3CRET')
        throwsMsg(assert, () => turningPoints(SEG3, o), 'invalid opt.lastIndex: must be an array of integers from 0 to 4294967294', 'S3CRET')
        //元素之存取器拋錯: 帶索引之固定訊息
        let arr = [...L9]
        Object.defineProperty(arr, 1, { get: thrower })
        throwsMsg(assert, () => trendStates(SEG3, { lastIndex: arr, n: 30 }), 'invalid opt.lastIndex[1]: must be a readable value', 'S3CRET')
        //opt 非一般物件: 同 firstIndex(V4)
        throwsMsg(assert, () => trendStates(SEG3, []), 'invalid opt: must be a readable object')
        //輸入不被改動
        let oo = { lastIndex: [...L9], n: 30 }
        let keep = JSON.stringify(oo)
        trendStates(SEG3, oo)
        turningPoints(SEG3, oo)
        assert.strictEqual(JSON.stringify(oo), keep)
    })

    it('T2h / T3i firstIndex 與 lastIndex 擇一: 同時給了即拋錯(各自通過檢測後; 先於 n 之檢測); 任一為未給(undefined、null)者不算給; 未給 lastIndex 時行為同前', function() {
        //規格: 對映只有一種基準, 兩個鍵同時給了即無效(dspec V10 跨鍵依賴); 訊息不含輸入值
        //描述詞: wsemi 之詞彙表(R-MSG-V19-01)無跨鍵之詞, 沿用本套件既有之擇一句式(flipFlags 之 'invalid opt.rng: must be omitted when opt.seed is given'; 主控裁示 4)
        let MSG_B = 'invalid opt.lastIndex: must be omitted when opt.firstIndex is given'
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, lastIndex: L9, n: 30 }), MSG_B)
        //先於 n 之檢測(主控裁示 3): n 未給、不大於末值、無效皆先報擇一
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, lastIndex: L9 }), MSG_B)
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, lastIndex: L9, n: 3 }), MSG_B)
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, lastIndex: L9, n: 'S3CRET' }), MSG_B, 'S3CRET')
        throwsMsg(assert, () => turningPoints(SEG3, { firstIndex: F9, lastIndex: L9 }), MSG_B)
        throwsMsg(assert, () => turningPoints(SEG3, { lastIndex: L9, firstIndex: F9 }), MSG_B)
        //給了而無效者先報其無效(每個給了之鍵皆先檢測)
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: 'S3CRET', lastIndex: L9, n: 30 }), 'invalid opt.firstIndex: must be an array', 'S3CRET')
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, lastIndex: 'S3CRET', n: 30 }), 'invalid opt.lastIndex: must be an array', 'S3CRET')
        //未給(undefined、null)不算給
        let wantL = trendStates(SEG3, { lastIndex: L9, n: 30 })
        let wantF = trendStates(SEG3, { firstIndex: F9, n: 30 })
        assert.ok(sameArr(trendStates(SEG3, { lastIndex: L9, firstIndex: null, n: 30 }), wantL))
        assert.ok(sameArr(trendStates(SEG3, { lastIndex: L9, firstIndex: undefined, n: 30 }), wantL))
        assert.ok(sameArr(trendStates(SEG3, { firstIndex: F9, lastIndex: null, n: 30 }), wantF))
        assert.ok(sameArr(trendStates(SEG3, { firstIndex: F9, lastIndex: undefined, n: 30 }), wantF))
        assert.deepStrictEqual(trendStates(SEG3, { lastIndex: null, n: undefined }), trendStates(SEG3))
        assert.deepStrictEqual(turningPoints(SEG3, { lastIndex: null }), turningPoints(SEG3))
        assert.deepStrictEqual(turningPoints(SEG3, { firstIndex: F9, lastIndex: null }), { A1: [], A2: [], A3: [], B1: [17], B2: [], B3: [11] })
        //兩種對映之結果確不同(鑑別前提: 取錯鍵會被分出)
        assert.ok(!sameArr(wantL, wantF))
    })

})
