import assert from 'assert'
import stabilityLevel from '../src/stabilityLevel.mjs'
import makeEntry from '../src/makeEntry.mjs'
import { LEVELS, HORIZON_KINDS, USES } from '../src/consts.mjs'
import { throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 K1(穩定等級; 審計 F5)、K2(條件目錄之一條; 審計 F17②)、C1(輸入之檢測)與各函數之 JSDoc


let SEG = (sign, pass, name, corrected) => ({ name, sign, pass, corrected, prob: 0.2, base: 0.1, coverage: 0.05 })
let T = (s) => s.map(([sign, pass, corrected]) => ({ sign, pass, corrected }))


describe('unit-catalog', function() {

    it('K1a stabilityLevel: three / two 須發現段通過且經族內校正; clue = same >= 2 且 pass >= 1; 其餘 none', function() {
        //規格: corr = 發現段通過且經族內校正; three = corr 且 pass >= 3; two = corr 且 pass >= 2; clue = 未達上列而 same >= 2 且 pass >= 1
        //[各段, level, same, pass, corr]
        let cases = [
            [[[1, true, true], [1, true], [1, true]], 'three', 3, 3, 1],
            [[[1, true], [1, true], [1, true]], 'clue', 3, 3, 0],
            [[[-1, true, true], [-1, true], [-1, true], [-1, false]], 'three', 4, 3, 1],
            [[[1, true, true], [1, true], [1, false]], 'two', 3, 2, 1],
            [[[1, false], [1, true], [1, true]], 'clue', 3, 2, 0],
            [[[1, false, true], [1, true], [0, false]], 'clue', 2, 1, 0],
            [[[1, true, true]], 'none', 1, 1, 1],
            [[[1, false], [1, false], [1, false]], 'none', 3, 0, 0],
            [[[0, true, true], [0, true, true], [0, true, true]], 'none', 0, 0, 0],
            //方向相反而未通過之段: 不是衝突(只減少同號之段數)
            [[[1, true, true], [-1, false], [1, true]], 'two', 2, 2, 1],
            //方向為 0 之通過段: 不是衝突
            [[[1, true, true], [0, true], [1, true], [1, true]], 'three', 3, 3, 1],
        ]
        for (let [segs, level, same, pass, corr] of cases) {
            let r = stabilityLevel(T(segs))
            assert.deepStrictEqual(r, { level, included: level === 'three' || level === 'two', listed: level === 'clue', same, pass, corr, conflict: false }, JSON.stringify(segs))
        }
        //corrected 未給 = false; null 亦視為未給
        assert.strictEqual(stabilityLevel([{ sign: 1, pass: true, corrected: null }, { sign: 1, pass: true }]).level, 'clue')
        assert.deepStrictEqual(LEVELS, ['three', 'two', 'clue', 'none'])
        assert.ok(Object.isFrozen(LEVELS) && Object.isFrozen(HORIZON_KINDS) && Object.isFrozen(USES))
    })

    it('K1b(F5①) 有任一段與主方向相反且通過 ⇒ none 且 conflict: true(方向相反之通過即已否定)', function() {
        //規格: 有任一段與主方向相反且通過者一律為 none, 並回傳 conflict: true(原則 3 衝突收嚴)
        //[各段, same, pass, corr]
        let cases = [
            //移入前判 two(另一段之通過與校正補足)
            [[[1, true, true], [-1, true, true], [1, true]], 2, 2, 1],
            //移入前判 clue
            [[[1, true, true], [1, false], [-1, true]], 2, 1, 1],
            [[[1, true], [-1, true, true], [1, true]], 2, 2, 0],
            //移入前判 none(同號只一段)
            [[[1, true, true], [-1, true], [-1, true]], 1, 1, 1],
            //主方向為負亦同
            [[[-1, true, true], [-1, true], [-1, true], [1, true]], 3, 3, 1],
        ]
        for (let [segs, same, pass, corr] of cases) {
            let r = stabilityLevel(T(segs))
            assert.deepStrictEqual(r, { level: 'none', included: false, listed: false, same, pass, corr, conflict: true }, JSON.stringify(segs))
        }
    })

    it('K1c(F5②) 族內校正只認發現段: 其他段之 corrected 不使之收錄; 發現段未通過者不收錄', function() {
        //規格: corr = 發現段通過且經族內校正(其他段之 corrected 不計)
        //移入前: 確認段之 corrected 使之判 two
        let a = stabilityLevel(T([[1, true], [1, true, true], [1, false]]))
        assert.deepStrictEqual([a.level, a.corr, a.included], ['clue', 0, false])
        //移入前: 發現段未通過而他段通過且校正 ⇒ two
        let b = stabilityLevel(T([[1, false], [1, true, true], [1, true]]))
        assert.deepStrictEqual([b.level, b.corr, b.included], ['clue', 0, false])
        //發現段通過而未校正、他段皆校正: 不收錄
        let c = stabilityLevel(T([[1, true], [1, true, true], [1, true, true]]))
        assert.deepStrictEqual([c.level, c.corr], ['clue', 0])
        //發現段之 corrected 而未通過: 不算
        let d = stabilityLevel(T([[1, false, true], [1, true], [1, true]]))
        assert.deepStrictEqual([d.level, d.corr], ['clue', 0])
    })

    it('K1d stabilityLevel 之檢測: 帶索引之訊息、不含輸入值', function() {
        //規格: 各段無效時拋錯並帶索引(V19、V20)
        throwsMsg(assert, () => stabilityLevel([]), 'invalid segments: must be a non-empty array')
        throwsMsg(assert, () => stabilityLevel('S3CRET'), 'invalid segments: must be an array', 'S3CRET')
        throwsMsg(assert, () => stabilityLevel([{ sign: 1, pass: true }, { sign: 1, pass: 'S3CRET' }]), 'invalid segments[1].pass: must be a boolean', 'S3CRET')
        throwsMsg(assert, () => stabilityLevel([{ sign: 1, pass: true, corrected: 1 }]), 'invalid segments[0].corrected: must be a boolean or omitted')
        throwsMsg(assert, () => stabilityLevel([{ sign: 2, pass: true }]), 'invalid segments[0].sign: must be -1, 0 or 1')
        throwsMsg(assert, () => stabilityLevel([5]), 'invalid segments[0]: must be an object { sign, pass, corrected }')
        //sign 之數字字串可; 有精度遺失者不算整數(外審 F8)
        assert.strictEqual(stabilityLevel([{ sign: '1', pass: true, corrected: true }, { sign: ' 1 ', pass: true }]).level, 'two')
        throwsMsg(assert, () => stabilityLevel([{ sign: '1.00000000000000001', pass: true }]), 'invalid segments[0].sign: must be -1, 0 or 1')
    })

    it('K2a makeEntry: 正規化欄位、依各段定等級(同 stabilityLevel)、回傳凍結之物件(不受原輸入之改寫影響)', function() {
        //規格: 檢測並正規化欄位, 依各段之結果判定穩定等級, 回傳凍結之物件
        let fields = {
            id: 'c1',
            condition: 'rank of x <= 0.2',
            horizon: { kind: 'mid', bars: 18 },
            target: 'turn A1 within 18 bars',
            segments: [SEG(1, true, 'discovery', true), SEG(1, true, 'confirm'), SEG(1, false, 'earlier')],
            overlaps: [{ id: 'c0', share: 0.4 }],
            limits: ['small sample'],
        }
        let e = makeEntry(fields)
        assert.deepStrictEqual([e.level, e.included, e.listed, e.conflict], ['two', true, false, false])
        assert.strictEqual(e.use, 'turn')
        assert.strictEqual(e.code, '')
        //code、use 為 null 視為未給
        let en = makeEntry({ ...fields, code: null, use: null })
        assert.deepStrictEqual([en.code, en.use], ['', 'turn'])
        assert.deepStrictEqual(e.segments.map((s) => s.name), ['discovery', 'confirm', 'earlier'])
        assert.deepStrictEqual(e.segments[0], { name: 'discovery', sign: 1, pass: true, corrected: true, prob: 0.2, base: 0.1, coverage: 0.05 })
        assert.strictEqual(e.segments[1].corrected, false)
        //無任何一段過校正 ⇒ clue(另列一區, 不收錄)
        let c = makeEntry({ ...fields, segments: [SEG(1, true, 'discovery'), SEG(1, true, 'confirm')] })
        assert.deepStrictEqual([c.level, c.included, c.listed], ['clue', false, true])
        //方向相反之通過段 ⇒ none、conflict
        let x = makeEntry({ ...fields, segments: [SEG(1, true, 'discovery', true), SEG(-1, true, 'confirm'), SEG(1, true, 'earlier')] })
        assert.deepStrictEqual([x.level, x.included, x.conflict], ['none', false, true])
        assert.ok(Object.isFrozen(e) && Object.isFrozen(e.segments) && Object.isFrozen(e.segments[0]) && Object.isFrozen(e.horizon) && Object.isFrozen(e.overlaps) && Object.isFrozen(e.overlaps[0]) && Object.isFrozen(e.limits))
        fields.overlaps[0].share = 0.9
        assert.strictEqual(e.overlaps[0].share, 0.4)
        fields.segments[0].prob = 0.9
        fields.limits.push('x')
        assert.strictEqual(e.segments[0].prob, 0.2)
        assert.deepStrictEqual(e.limits, ['small sample'])
        //機率之缺值與數字字串; bars 之數字字串
        let st = makeEntry({ ...fields, use: 'state', code: 'fn ref', horizon: { kind: 'long', bars: '84' }, segments: [{ ...SEG(-1, true, 'a'), prob: null, base: '0.3' }] })
        assert.strictEqual(st.use, 'state')
        assert.strictEqual(st.code, 'fn ref')
        assert.strictEqual(st.level, 'none')
        assert.strictEqual(st.horizon.bars, 84)
        assert.ok(Number.isNaN(st.segments[0].prob))
        assert.strictEqual(st.segments[0].base, 0.3)
    })

    it('K2b makeEntry 之檢測: 欄名與索引之訊息、不含輸入值', function() {
        //規格: 各欄給了而無效即拒絕(訊息固定、帶欄名與索引)
        let ok = { id: 'c1', condition: 'x', horizon: { kind: 'long', bars: 84 }, target: 't', segments: [SEG(1, true, 'a')] }
        throwsMsg(assert, () => makeEntry([]), 'invalid fields: must be an object')
        throwsMsg(assert, () => makeEntry({ ...ok, id: '' }), 'invalid fields.id: must be a non-empty string')
        throwsMsg(assert, () => makeEntry({ ...ok, horizon: { kind: 'week', bars: 1 } }), 'invalid fields.horizon.kind: must be one of short, mid, long')
        throwsMsg(assert, () => makeEntry({ ...ok, horizon: { kind: 'mid', bars: 0 } }), 'invalid fields.horizon.bars: must be a positive integer')
        throwsMsg(assert, () => makeEntry({ ...ok, horizon: 'S3CRET' }), 'invalid fields.horizon: must be an object { kind, bars }', 'S3CRET')
        throwsMsg(assert, () => makeEntry({ ...ok, use: 'other' }), 'invalid fields.use: must be one of turn, state')
        throwsMsg(assert, () => makeEntry({ ...ok, segments: [{ ...SEG(1, true, 'a'), corrected: 'yes' }] }), 'invalid fields.segments[0].corrected: must be a boolean or omitted')
        throwsMsg(assert, () => makeEntry({ ...ok, segments: [SEG(1, true, 'a'), SEG(1, true, 'a')] }), 'invalid fields.segments[1].name: must be different from the names of the previous segments')
        throwsMsg(assert, () => makeEntry({ ...ok, segments: [{ ...SEG(1, true, 'a'), prob: 1.5 }] }), 'invalid fields.segments[0].prob: must be a number within [0, 1] or a missing value')
        throwsMsg(assert, () => makeEntry({ ...ok, overlaps: [{ id: 'c0', share: 0.1 }, { id: 'c2', share: 2 }] }), 'invalid fields.overlaps[1].share: must be a number within [0, 1]')
        throwsMsg(assert, () => makeEntry({ ...ok, overlaps: [{ id: '', share: 0.1 }] }), 'invalid fields.overlaps[0].id: must be a non-empty string')
        throwsMsg(assert, () => makeEntry({ ...ok, limits: ['a', ''] }), 'invalid fields.limits[1]: must be a non-empty string')
        throwsMsg(assert, () => makeEntry({ ...ok, code: 5 }), 'invalid fields.code: must be a string')
    })

    it('K2c(F17②) 欄位之讀取拋錯(存取器、已撤銷之 Proxy)以固定訊息拋錯, 不外洩原錯誤', function() {
        //規格: 欄位之讀取拋錯以固定訊息拋錯(V20)
        let SECRET = 'S3CRET-7f1'
        let thrower = () => {
            throw new Error(SECRET)
        }
        let ok = { id: 'c1', condition: 'x', horizon: { kind: 'long', bars: 84 }, target: 't', segments: [SEG(1, true, 'a')] }
        let f1 = { ...ok }
        Object.defineProperty(f1, 'target', { get: thrower, enumerable: true })
        throwsMsg(assert, () => makeEntry(f1), 'invalid fields: must be a readable object', SECRET)
        let seg = SEG(1, true, 'a')
        Object.defineProperty(seg, 'prob', { get: thrower, enumerable: true })
        throwsMsg(assert, () => makeEntry({ ...ok, segments: [seg] }), 'invalid fields.segments[0]: must be a readable object', SECRET)
        let hz = { kind: 'mid' }
        Object.defineProperty(hz, 'bars', { get: thrower, enumerable: true })
        throwsMsg(assert, () => makeEntry({ ...ok, horizon: hz }), 'invalid fields.horizon: must be a readable object', SECRET)
        let p = Proxy.revocable({}, {})
        p.revoke()
        throwsMsg(assert, () => makeEntry(p.proxy), 'invalid fields: must be a readable object')
        throwsMsg(assert, () => stabilityLevel([p.proxy]), 'invalid segments[0]: must be a readable object')
        let lp = Proxy.revocable([], {})
        lp.revoke()
        throwsMsg(assert, () => makeEntry({ ...ok, limits: lp.proxy }), 'invalid fields.limits: must be a readable array')
    })

})
