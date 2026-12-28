import assert from 'assert'
import groupRuns from '../src/groupRuns.mjs'
import { throwsMsg } from './tools/synth.mjs'


//規格出處: 規則帳本 S1(groupRuns)與 src/groupRuns.mjs 之 JSDoc


describe('unit-groupRuns', function() {

    it('S1a 相鄰相同之鍵為一組, 回各組之鍵、第一根、最後一根、根數', function() {
        //規格: 只合併相鄰之相同鍵; 回 { keys, first, last, count }
        let r = groupRuns(['d1', 'd1', 'd2', 'd2', 'd2', 'd3', 'd1'])
        assert.deepStrictEqual(r, { keys: ['d1', 'd2', 'd3', 'd1'], first: [0, 2, 5, 6], last: [1, 4, 5, 6], count: [2, 3, 1, 1] })
        assert.deepStrictEqual(groupRuns([7, 7, 8]), { keys: [7, 8], first: [0, 2], last: [1, 2], count: [2, 1] })
        //以 === 比較: 數字 1 與字串 '1' 為不同之鍵(鍵不做數字字串之轉換)
        assert.deepStrictEqual(groupRuns([1, '1', '1', 1]), { keys: [1, '1', 1], first: [0, 1, 3], last: [0, 2, 3], count: [1, 2, 1] })
        //−0 與 0 相同, 輸出不含 −0(規則帳本二〈輸出〉); deepStrictEqual 分辨 −0 與 0
        assert.deepStrictEqual(groupRuns([-0, 0, 1, -0]), { keys: [0, 1, 0], first: [0, 2, 3], last: [1, 2, 3], count: [2, 1, 1] })
        assert.deepStrictEqual(groupRuns([]), { keys: [], first: [], last: [], count: [] })
    })

    it('S1b 鍵須為字串或有限數(訊息帶索引、不含輸入值)', function() {
        //規格: 元素無效時拋錯並帶索引(V19、V20)
        throwsMsg(assert, () => groupRuns(['a', null]), 'invalid keys[1]: must be a string or a finite number')
        throwsMsg(assert, () => groupRuns([1, NaN]), 'invalid keys[1]: must be a string or a finite number')
        throwsMsg(assert, () => groupRuns([1, 2, Infinity]), 'invalid keys[2]: must be a string or a finite number')
        throwsMsg(assert, () => groupRuns('S3CRET'), 'invalid keys: must be an array', 'S3CRET')
        let p = Proxy.revocable(['a'], {})
        p.revoke()
        throwsMsg(assert, () => groupRuns(p.proxy), 'invalid keys: must be a readable array')
    })

})
