import { readPositives, readInt, missingPrefix } from './core/check.mjs'
import { winMean } from './core/num.mjs'


/**
 * 計算簡單基準二：收盤對S期均線
 *
 * close[i] ÷ (近S根(含當根)之收盤之平均) − 1；視窗不足或含缺值者NaN(規則帳本B2)。
 * 均線以各視窗之值直接平均(以2之冪縮放後以simple-statistics之sum補償加總)，量級懸殊之值移出視窗後不留漂移。只用當根及其以前之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-baseline.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} close 輸入收盤陣列(非有效數字視為缺值；有效數字須 > 0，否則拋錯並帶索引)
 * @param {Integer} window 輸入S正整數(根數；數字字串可)，無效時拋錯
 * @returns {Array} 回傳收盤 ÷ 均線 − 1之陣列
 * @example
 *
 * console.log(baseMaRatio([2, 4, 6], 2))
 * // => [ NaN, 0.33333333333333326, 0.19999999999999996 ]
 *
 */
function baseMaRatio(close, window) {
    let c = readPositives(close, 'close')
    let S = readInt(window, 'window', { min: 1 }, 'a positive integer')
    let n = c.length
    let pb = missingPrefix(c)
    let v = new Array(n).fill(NaN)
    for (let i = S - 1; i < n; i++) {
        if (pb[i + 1] - pb[i - S + 1] > 0) {
            continue
        }
        v[i] = c[i] / winMean(c, i - S + 1, i) - 1
    }
    return v
}


export default baseMaRatio
