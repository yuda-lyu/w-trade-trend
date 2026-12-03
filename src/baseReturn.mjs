import { readPositives, readInt } from './core/check.mjs'


/**
 * 計算簡單基準一：近S期報酬
 *
 * close[i] ÷ close[i − S] − 1；i < S或任一為缺值者NaN(規則帳本B1)。S以「根」計(例：4小時線之14日 = 84根)。新量須超出此基準(與收盤對均線)才稱有增量。只用當根及其以前之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-baseline.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} close 輸入收盤陣列(非有效數字視為缺值；有效數字須 > 0，否則拋錯並帶索引)
 * @param {Integer} window 輸入S正整數(根數；數字字串可)，無效時拋錯
 * @returns {Array} 回傳報酬陣列
 * @example
 *
 * console.log(baseReturn([100, 110, 99, 121], 2))
 * // => [ NaN, NaN, -0.010000000000000009, 0.10000000000000009 ]
 *
 */
function baseReturn(close, window) {
    let c = readPositives(close, 'close')
    let S = readInt(window, 'window', { min: 1 }, 'a positive integer')
    let n = c.length
    let v = new Array(n).fill(NaN)
    for (let i = S; i < n; i++) {
        v[i] = c[i] / c[i - S] - 1
    }
    return v
}


export default baseReturn
