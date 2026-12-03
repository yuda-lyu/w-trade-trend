import { fail, readInt, readIntsIn } from './core/check.mjs'


/**
 * 事件位置轉為逐根旗標
 *
 * 回傳長度n之0、1序列，位置處為1(規則帳本G1)；位置可重複。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-trendStates.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Integer} n 輸入根數非負整數(數字字串可)，無效時拋錯
 * @param {Array} positions 輸入事件之位置陣列(0至n − 1之整數，數字字串可；例如turningPoints之某種轉折)，元素無效時拋錯並帶索引
 * @returns {Array} 回傳旗標陣列(0或1)
 * @example
 *
 * console.log(eventFlags(6, [1, 4, 4]))
 * // => [ 0, 1, 0, 0, 1, 0 ]
 *
 */
function eventFlags(n, positions) {
    let N = readInt(n, 'n', { use: 'count' }, 'a non-negative integer')
    let p = readIntsIn(positions, 'positions', { min: 0, max: Math.max(0, N - 1) }, 'an integer within [0, n)')
    let out = new Array(N).fill(0)
    for (let i = 0; i < p.length; i++) {
        if (!(p[i] < N)) {
            //N = 0 時任何位置皆超出
            throw fail(`positions[${i}]`, 'an integer within [0, n)')
        }
        out[p[i]] = 1
    }
    return out
}


export default eventFlags
