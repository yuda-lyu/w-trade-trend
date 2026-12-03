import { readFlags, readInt } from './core/check.mjs'


/**
 * 計算其後H根內有事件之旗標
 *
 * out[i] = 1若flags[i + 1 .. i + H]中有1(不含當根)，否則0；i + H > n − 1(其後不足H根)者為NaN(規則帳本G2)。目標刻意用到當根之後之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-target.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} flags 輸入事件旗標陣列(0或1，數字字串可；例如eventFlags之結果)，元素無效時拋錯並帶索引
 * @param {Integer} horizon 輸入H正整數(數字字串可)，無效時拋錯
 * @returns {Array} 回傳0、1陣列(不可算者NaN)
 * @example
 *
 * console.log(eventWithin([0, 1, 0, 0, 1, 0, 0, 0], 2))
 * // => [ 1, 0, 1, 1, 0, 0, NaN, NaN ]
 *
 */
function eventWithin(flags, horizon) {
    let f = readFlags(flags, 'flags')
    let H = readInt(horizon, 'horizon', { min: 1 }, 'a positive integer')
    let n = f.length
    let p = new Array(n + 1)
    p[0] = 0
    for (let i = 0; i < n; i++) {
        p[i + 1] = p[i] + f[i]
    }
    let out = new Array(n).fill(NaN)
    for (let i = 0; i + H <= n - 1; i++) {
        out[i] = p[i + H + 1] - p[i + 1] > 0 ? 1 : 0
    }
    return out
}


export default eventWithin
