import assert from 'assert'
import trendSegments from '../src/trendSegments.mjs'
import trendStates from '../src/trendStates.mjs'
import turningPoints from '../src/turningPoints.mjs'
import eventFlags from '../src/eventFlags.mjs'
import { TURN_TYPES } from '../src/consts.mjs'
import { logPricePath, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 T2(各根之真值狀態)、T3(六種轉折)、G1(事件旗標)、C1(輸入之檢測)與各函數之 JSDoc


//手造之分段: 9 個粗點, 三段 1、0、−1(段界 3、5)
let SEG3 = { segs: [{ a: 0, b: 3, dir: 1 }, { a: 3, b: 5, dir: 0 }, { a: 5, b: 8, dir: -1 }] }
//各粗點之第一根(各點之根數不一: 3、3、3、2、4、3、4、3、3)
let F9 = [2, 5, 8, 11, 13, 17, 20, 24, 27]
let OPT_T = { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 }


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

    it('T2d / T3e opt 之嚴格鍵(firstIndex、n): 給了而無效即拒(帶索引); opt 非一般物件即拒; 未給(undefined、null)為不對映', function() {
        //規格: opt.firstIndex 與 opt.n 為決定對齊之嚴格鍵(dspec §11), 給了而無效即拋錯
        throwsMsg(assert, () => trendStates(SEG3, []), 'invalid opt: must be a readable object')
        throwsMsg(assert, () => turningPoints(SEG3, 'S3CRET'), 'invalid opt: must be a readable object', 'S3CRET')
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9.slice(1), n: 30 }), 'invalid opt.firstIndex: must be an array with one element per point of the segmented series')
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: [2, 5, 5, 11, 13, 17, 20, 24, 27], n: 30 }), 'invalid opt.firstIndex[2]: must be greater than the previous element')
        throwsMsg(assert, () => turningPoints(SEG3, { firstIndex: [2, 5, 8, -1, 13, 17, 20, 24, 27] }), 'invalid opt.firstIndex[3]: must be a non-negative integer')
        throwsMsg(assert, () => turningPoints(SEG3, { firstIndex: 'S3CRET' }), 'invalid opt.firstIndex: must be an array', 'S3CRET')
        let MSG_N = 'invalid opt.n: must be a positive integer greater than the last element of opt.firstIndex'
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9 }), MSG_N)
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, n: 27 }), MSG_N)
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, n: 'S3CRET' }), MSG_N, 'S3CRET')
        throwsMsg(assert, () => trendStates(SEG3, { n: 30 }), 'invalid opt.n: must be given only together with opt.firstIndex')
        //n 超出陣列之長度範圍(原生 RangeError 不外洩; 外審 F4)
        throwsMsg(assert, () => trendStates(SEG3, { firstIndex: F9, n: 5e9 }), MSG_N)
        //未給(undefined、null)
        assert.deepStrictEqual(trendStates(SEG3, { firstIndex: null, n: undefined }), trendStates(SEG3))
        assert.deepStrictEqual(turningPoints(SEG3, null), turningPoints(SEG3))
    })

})
