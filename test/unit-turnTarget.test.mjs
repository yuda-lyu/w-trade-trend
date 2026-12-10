import assert from 'assert'
import trendSegments from '../src/trendSegments.mjs'
import trendStates from '../src/trendStates.mjs'
import turningPoints from '../src/turningPoints.mjs'
import eventFlags from '../src/eventFlags.mjs'
import eventWithin from '../src/eventWithin.mjs'
import turnTarget from '../src/turnTarget.mjs'
import { TURN_TYPES } from '../src/consts.mjs'
import { logPricePath, sameArr, throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 G5(轉折目標限定前一狀態)、T2、T3、G1、G2、C1(輸入之檢測)與 src/turnTarget.mjs 之 JSDoc


let OPT_T = { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 }
//手造之分段: 9 個粗點, 三段 1、0、−1(段界 3、5); 各粗點之第一根
let SEG3 = { segs: [{ a: 0, b: 3, dir: 1 }, { a: 3, b: 5, dir: 0 }, { a: 5, b: 8, dir: -1 }] }
let F9 = [2, 5, 8, 11, 13, 17, 20, 24, 27]
//同一組日界之各粗點之最後一根(細週期共 30 根)
let L9 = [4, 7, 10, 12, 16, 19, 23, 26, 29]
let KEYS = TURN_TYPES.map((t) => t.key)


//獨立之參考解(不經 trendStates、turningPoints、eventFlags、eventWithin; 只讀 segs 之 a、b、dir): 狀態、轉折位置、「其後 H 根內有該轉折」逐根直接判定
let oracleOf = (seg, key, H, F = null, nFine = null) => {
    let segs = seg.segs
    let nCoarse = segs[segs.length - 1].b + 1
    let n = F === null ? nCoarse : nFine
    let st = new Array(n).fill(NaN)
    for (let q = 0; q < segs.length; q++) {
        let lo = F === null ? segs[q].a : F[segs[q].a]
        let hi = q + 1 < segs.length ? (F === null ? segs[q + 1].a : F[segs[q + 1].a]) : n
        for (let i = lo; i < hi; i++) {
            st[i] = segs[q].dir
        }
    }
    let T = TURN_TYPES.find((t) => t.key === key)
    let pos = new Set()
    for (let q = 1; q < segs.length; q++) {
        if (segs[q - 1].dir === T.from && segs[q].dir === T.to) {
            pos.add(F === null ? segs[q].a : F[segs[q].a])
        }
    }
    let label = new Array(n).fill(NaN)
    let domain = new Array(n).fill(NaN)
    for (let i = 0; i < n; i++) {
        if (i + H > n - 1 || Number.isNaN(st[i])) {
            continue
        }
        let hit = 0
        for (let j = i + 1; j <= i + H; j++) {
            hit = pos.has(j) ? 1 : hit
        }
        domain[i] = 1
        if (st[i] === T.from) {
            label[i] = hit
        }
    }
    return { label, domain }
}


describe('unit-turnTarget', function() {

    it('G5a 手算之例: B3(漲 → 無趨勢)H = 2 與對映到細週期(firstIndex、n)之 B3、B1', function() {
        //規格: label 只在當根狀態 = from 者為 0 / 1(其後 H 根內有該轉折為 1); domain = 狀態可判且 eventWithin 有值者
        let seg = { segs: [{ a: 0, b: 3, dir: 1 }, { a: 3, b: 5, dir: 0 }] }
        let r = turnTarget(seg, 'B3', 2)
        assert.ok(Array.isArray(r.label) && Array.isArray(r.domain))
        assert.ok(sameArr(r.label, [0, 1, 1, NaN, NaN, NaN]))
        assert.ok(sameArr(r.domain, [1, 1, 1, 1, NaN, NaN]))
        //對映: SEG3 之狀態 = 第 2 ~ 10 根漲、11 ~ 16 無、17 ~ 29 跌(第 0、1 根無從判定); B3 於第 11 根、B1 於第 17 根; H = 3, n = 30
        let o = { firstIndex: F9, n: 30 }
        let nan = (k) => new Array(k).fill(NaN)
        let dom = [...nan(2), ...new Array(25).fill(1), ...nan(3)]
        let b3 = turnTarget(SEG3, 'B3', 3, o)
        assert.ok(sameArr(b3.label, [...nan(2), 0, 0, 0, 0, 0, 0, 1, 1, 1, ...nan(19)]))
        assert.ok(sameArr(b3.domain, dom))
        let b1 = turnTarget(SEG3, 'B1', 3, o)
        assert.ok(sameArr(b1.label, [...nan(11), 0, 0, 0, 1, 1, 1, ...nan(13)]))
        assert.ok(sameArr(b1.domain, dom))
        //其他四種於此分段無轉折: 前一狀態之根為 0、其餘 NaN
        let a2 = turnTarget(SEG3, 'A2', 3, o)
        assert.ok(sameArr(a2.label, [...nan(17), ...new Array(10).fill(0), ...nan(3)]))
        assert.ok(sameArr(a2.domain, dom))
    })

    it('G5b 組合: 輸出 = trendStates、turningPoints、eventFlags、eventWithin 之組合(六種轉折 × H × 對映與否, 逐位相同); 與不經它們之獨立參考解逐位相同', function() {
        //規格: 組合既有之 trendStates、eventFlags、eventWithin、TURN_TYPES(以 from 取前一狀態), 不重寫其中任何一個
        let seen = {}
        for (let k of KEYS) {
            seen[k] = { one: 0, zero: 0, outDom: 0 }
        }
        for (let t = 0; t < 30; t++) {
            let seg = trendSegments(logPricePath(120, 700 + t), 7, OPT_T)
            let nC = seg.segs[seg.segs.length - 1].b + 1
            //對映: 每個粗點 6 根, 各粗點之第一根 = 6 × 序 + 2(第 0、1 根無從判定)
            let F = Array.from({ length: nC }, (_, k) => 6 * k + 2)
            let nF = 6 * nC + 3
            for (let [o, F2, nF2] of [[undefined, null, null], [{ firstIndex: F, n: nF }, F, nF]]) {
                for (let key of KEYS) {
                    for (let H of [1, 3, 18]) {
                        let r = turnTarget(seg, key, H, o)
                        //組合(公開函數之組合)
                        let st = trendStates(seg, o)
                        let w = eventWithin(eventFlags(st.length, turningPoints(seg, o)[key]), H)
                        let from = TURN_TYPES.find((x) => x.key === key).from
                        let label = st.map((s, i) => (s === from && Number.isFinite(w[i]) ? w[i] : NaN))
                        let domain = st.map((s, i) => (Number.isFinite(s) && Number.isFinite(w[i]) ? 1 : NaN))
                        assert.ok(sameArr(r.label, label) && sameArr(r.domain, domain), `組合 t ${t} ${key} H ${H} ${o ? '對映' : '未對映'}`)
                        //獨立之參考解
                        let q = oracleOf(seg, key, H, F2, nF2)
                        assert.ok(sameArr(r.label, q.label) && sameArr(r.domain, q.domain), `參考解 t ${t} ${key} H ${H} ${o ? '對映' : '未對映'}`)
                        if (H === 3) {
                            seen[key].one += r.label.filter((v) => v === 1).length
                            seen[key].zero += r.label.filter((v) => v === 0).length
                            seen[key].outDom += r.domain.filter((v, i) => v === 1 && Number.isNaN(r.label[i])).length
                        }
                    }
                }
            }
        }
        //前提(鑑別): 六種轉折皆有 label 為 1 與 0 之根; 且有 domain 為 1 而 label 為 NaN(狀態 ≠ from)之根(取錯狀態或 domain 隨 label 縮小者測得出)
        for (let k of KEYS) {
            assert.ok(seen[k].one > 0 && seen[k].zero > 0 && seen[k].outDom > 0, `${k} ${JSON.stringify(seen[k])}`)
        }
    })

    it('G5c label 限定前一狀態: label 有值之根其狀態皆 = from; 狀態 ≠ from 者 NaN(即使其後 H 根內有該轉折); domain 不隨之縮小, 狀態不可判之根兩者皆 NaN', function() {
        //規格: label 只在當根狀態 = from 者為 0 / 1; domain = 狀態可判且 eventWithin 有值者
        let seg = trendSegments(logPricePath(150, 705), 7, OPT_T)
        let st = trendStates(seg)
        let tp = turningPoints(seg)
        let nWrongState = 0
        for (let T of TURN_TYPES) {
            let r = turnTarget(seg, T.key, 4)
            let w = eventWithin(eventFlags(st.length, tp[T.key]), 4)
            for (let i = 0; i < st.length; i++) {
                if (Number.isFinite(r.label[i])) {
                    assert.strictEqual(st[i], T.from, `${T.key} ${i}`)
                }
                else if (Number.isFinite(w[i]) && st[i] !== T.from) {
                    //狀態 ≠ from 者(eventWithin 有值): label 為 NaN, domain 仍為 1(不隨前一狀態之限定而縮小)
                    nWrongState++
                    assert.ok(Number.isNaN(r.label[i]) && r.domain[i] === 1)
                }
            }
        }
        assert.ok(nWrongState > 0)
        //對映時第一個粗週期點之第一根之前(狀態不可判): label、domain 皆 NaN
        let nC = seg.segs[seg.segs.length - 1].b + 1
        let F = Array.from({ length: nC }, (_, k) => 6 * k + 4)
        let m = turnTarget(seg, 'B2', 3, { firstIndex: F, n: 6 * nC + 3 })
        assert.ok(m.label.slice(0, 4).every(Number.isNaN) && m.domain.slice(0, 4).every(Number.isNaN))
        assert.strictEqual(m.domain[4], 1)
    })

    it('G5d turn 之檢測: 須為 A1 ~ B3 之字串(固定訊息、不含輸入值); 其後 H 根之 H、seg、opt 之檢測同 eventWithin、trendStates', function() {
        //規格: 一般參數必給, 無效即拋錯(V19、V20)
        let MSG = 'invalid turn: must be one of A1, A2, A3, B1, B2, B3'
        for (let bad of ['A4', 'b2', ' B2', 'B2 ', '', 'S3CRET', 1, null, undefined, ['B2'], { key: 'B2' }, () => 'B2', Symbol('B2'), true]) {
            throwsMsg(assert, () => turnTarget(SEG3, bad, 3), MSG, 'S3CRET')
        }
        throwsMsg(assert, () => turnTarget(SEG3), MSG)
        for (let k of KEYS) {
            assert.doesNotThrow(() => turnTarget(SEG3, k, 3))
        }
        //horizon
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 0), 'invalid horizon: must be a positive integer')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 2.5), 'invalid horizon: must be a positive integer')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 'S3CRET'), 'invalid horizon: must be a positive integer', 'S3CRET')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2'), 'invalid horizon: must be a positive integer')
        assert.ok(sameArr(turnTarget(SEG3, 'B3', '3').label, turnTarget(SEG3, 'B3', 3).label))
        //seg
        throwsMsg(assert, () => turnTarget(null, 'B2', 3), 'invalid seg: must be an object { segs } (the result of trendSegments)')
        throwsMsg(assert, () => turnTarget({ segs: 'S3CRET' }, 'B2', 3), 'invalid seg.segs: must be an array', 'S3CRET')
        throwsMsg(assert, () => turnTarget({ segs: [{ a: 0, b: 3, dir: 2 }] }, 'B2', 3), 'invalid seg.segs[0].dir: must be -1, 0 or 1')
        //opt(嚴格鍵 firstIndex、n 由 trendStates、turningPoints 檢測)
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, []), 'invalid opt: must be a readable object')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { firstIndex: F9 }), 'invalid opt.n: must be a positive integer greater than the last element of opt.firstIndex')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { n: 30 }), 'invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex')
        //兩鍵皆未給而 n 之值無效: 亦先報只能與對位鍵同給(主控裁示 tt327b; 經 trendStates)
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { n: 0 }), 'invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { n: 'S3CRET' }), 'invalid opt.n: must be given only together with opt.firstIndex or opt.lastIndex', 'S3CRET')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { firstIndex: 'S3CRET', n: 30 }), 'invalid opt.firstIndex: must be an array', 'S3CRET')
        //未給(undefined、null)為不對映
        assert.deepStrictEqual(turnTarget(SEG3, 'B3', 2, null), turnTarget(SEG3, 'B3', 2))
        assert.deepStrictEqual(turnTarget(SEG3, 'B3', 2, { firstIndex: null, n: undefined }), turnTarget(SEG3, 'B3', 2))
    })

    it('G5e 輸出為一般陣列(label 為 0、1、NaN; domain 為 1、NaN; 不含 −0); 輸入之 seg 與 opt 不被改動', function() {
        //規格: 回傳 { label, domain }(陣列; 缺值為 NaN)
        let seg = trendSegments(logPricePath(120, 712), 7, OPT_T)
        let keep = JSON.stringify(seg)
        let nC = seg.segs[seg.segs.length - 1].b + 1
        let o = { firstIndex: Array.from({ length: nC }, (_, k) => 6 * k + 1), n: 6 * nC + 2 }
        let keepO = JSON.stringify(o)
        for (let key of KEYS) {
            for (let opt of [undefined, o]) {
                let r = turnTarget(seg, key, 5, opt)
                assert.deepStrictEqual(Object.keys(r), ['label', 'domain'])
                assert.ok(Array.isArray(r.label) && Array.isArray(r.domain) && r.label.length === r.domain.length)
                assert.ok(r.label.every((v) => v === 1 || (v === 0 && !Object.is(v, -0)) || Number.isNaN(v)))
                assert.ok(r.domain.every((v) => v === 1 || Number.isNaN(v)))
            }
        }
        assert.strictEqual(JSON.stringify(seg), keep)
        assert.strictEqual(JSON.stringify(o), keepO)
    })

    it('G5f lastIndex 手算之例: B3(漲 → 無趨勢)H = 3 與 B1, 對映到細週期之最後一根(轉折日之較早之根屬前一狀態); 與 firstIndex 之標記不同', function() {
        //規格: opt 原樣交給 trendStates、turningPoints; 給 lastIndex 時狀態與轉折皆對映到粗點之最後一根
        //手算: 狀態 = 第 4 ~ 11 根漲、12 ~ 18 無、19 ~ 29 跌(第 0 ~ 3 根無從判定); B3 於第 12 根、B1 於第 19 根; n = 30
        let o = { lastIndex: L9, n: 30 }
        let nan = (k) => new Array(k).fill(NaN)
        //B3, H = 3: 第 9、10、11 根(其後 1 ~ 3 根內有第 12 根)為 1, 第 4 ~ 8 根為 0(狀態 = 漲、其後無轉折); 其餘 NaN; domain: 第 4 ~ 26 根(狀態可判且其後夠 3 根)
        let b3 = turnTarget(SEG3, 'B3', 3, o)
        assert.ok(sameArr(b3.label, [...nan(4), 0, 0, 0, 0, 0, 1, 1, 1, ...nan(18)]))
        assert.ok(sameArr(b3.domain, [...nan(4), ...new Array(23).fill(1), ...nan(3)]))
        //B1, H = 3: 狀態 = 無(第 12 ~ 18 根); 第 16、17、18 根(其後有第 19 根)為 1, 第 12 ~ 15 根為 0
        let b1 = turnTarget(SEG3, 'B1', 3, o)
        assert.ok(sameArr(b1.label, [...nan(12), 0, 0, 0, 0, 1, 1, 1, ...nan(11)]))
        assert.ok(sameArr(b1.domain, b3.domain))
        //同一分段以 firstIndex 對映(G5a): B3 之 1 於第 8 ~ 10 根(轉折於第 11 根), 兩種對映之標記不同
        let f3 = turnTarget(SEG3, 'B3', 3, { firstIndex: F9, n: 30 })
        assert.ok(!sameArr(f3.label, b3.label) && !sameArr(f3.domain, b3.domain))
    })

    it('G5g lastIndex: 輸出 = trendStates、turningPoints、eventFlags、eventWithin 之組合(六種轉折 × H, 逐位相同); 與不經它們之獨立參考解逐位相同; 不同於 firstIndex 之標記', function() {
        //規格: 組合既有之函數, opt(lastIndex、n)原樣交給 trendStates 與 turningPoints
        let nDiff = 0
        for (let t = 0; t < 30; t++) {
            let seg = trendSegments(logPricePath(120, 700 + t), 7, OPT_T)
            let nC = seg.segs[seg.segs.length - 1].b + 1
            //每日根數 3 ~ 6 不等: 各粗點之最後一根
            let L = []
            let F = []
            let pos = 0
            for (let d = 0; d < nC; d++) {
                F.push(pos)
                pos += 3 + ((d * 7 + t) % 4)
                L.push(pos - 1)
            }
            let o = { lastIndex: L, n: pos }
            for (let key of KEYS) {
                for (let H of [1, 3, 18]) {
                    let r = turnTarget(seg, key, H, o)
                    let st = trendStates(seg, o)
                    let w = eventWithin(eventFlags(st.length, turningPoints(seg, o)[key]), H)
                    let from = TURN_TYPES.find((x) => x.key === key).from
                    let label = st.map((s, i) => (s === from && Number.isFinite(w[i]) ? w[i] : NaN))
                    let domain = st.map((s, i) => (Number.isFinite(s) && Number.isFinite(w[i]) ? 1 : NaN))
                    assert.ok(sameArr(r.label, label) && sameArr(r.domain, domain), `組合 t ${t} ${key} H ${H}`)
                    let q = oracleOf(seg, key, H, L, pos)
                    assert.ok(sameArr(r.label, q.label) && sameArr(r.domain, q.domain), `參考解 t ${t} ${key} H ${H}`)
                    let rf = turnTarget(seg, key, H, { firstIndex: F, n: pos })
                    nDiff += sameArr(rf.label, r.label) ? 0 : 1
                }
            }
        }
        //鑑別之前提: 兩種對映之標記確有差異(轉折日之較早之根)
        assert.ok(nDiff >= 100, `${nDiff}`)
    })

    it('G5h lastIndex 之檢測由 trendStates、turningPoints 負責: 無效即拒(不含輸入值); 與 firstIndex 同時給即拒; n 之訊息指 lastIndex', function() {
        //規格: 同 trendStates(嚴格鍵 firstIndex、lastIndex、n); opt 給了而非一般物件亦拋錯
        let L = [4, 7, 10, 12, 16, 19, 23, 26, 29]
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { lastIndex: L }), 'invalid opt.n: must be a positive integer greater than the last element of opt.lastIndex')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { lastIndex: L, n: 29 }), 'invalid opt.n: must be a positive integer greater than the last element of opt.lastIndex')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { lastIndex: 'S3CRET', n: 30 }), 'invalid opt.lastIndex: must be an array', 'S3CRET')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { lastIndex: L.slice(1), n: 30 }), 'invalid opt.lastIndex: must be an array with one element per point of the segmented series')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { firstIndex: F9, lastIndex: L, n: 30 }), 'invalid opt.lastIndex: must be omitted when opt.firstIndex is given')
        throwsMsg(assert, () => turnTarget(SEG3, 'B2', 3, { firstIndex: F9, lastIndex: L }), 'invalid opt.lastIndex: must be omitted when opt.firstIndex is given')
        //未給(undefined、null)為不對映
        assert.deepStrictEqual(turnTarget(SEG3, 'B3', 2, { lastIndex: null, n: undefined }), turnTarget(SEG3, 'B3', 2))
        //輸入不被改動
        let o = { lastIndex: [...L], n: 30 }
        let keepO = JSON.stringify(o)
        turnTarget(SEG3, 'B3', 3, o)
        assert.strictEqual(JSON.stringify(o), keepO)
    })

})
