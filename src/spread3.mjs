import { fail, readNums } from './core/check.mjs'
import { midOf } from './core/axes.mjs'


/**
 * 由一根之內之序列計算三種展開
 *
 * 回傳[起訖差(末 − 首), 幅度(最大 − 最小), 中點((最大 + 最小) ÷ 2)](規則帳本X1)，例如由該根內各小時之值。
 * values之非有效數字視為缺值；含缺值者三者皆為NaN(不以部分之值代替)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} values 輸入根內之序列陣列(依時間排序；至少1個元素；數字字串可)，非陣列或空陣列時拋錯
 * @returns {Array} 回傳[delta, range, mid]
 * @example
 *
 * console.log(spread3([3, 9, 1, 4]))
 * // => [ 1, 8, 5 ]
 *
 */
function spread3(values) {
    let a = readNums(values, 'values')
    if (a.length < 1) {
        throw fail('values', 'an array of at least 1 element')
    }
    let h = -Infinity
    let l = Infinity
    for (let x of a) {
        if (Number.isNaN(x)) {
            return [NaN, NaN, NaN]
        }
        if (x > h) {
            h = x
        }
        if (x < l) {
            l = x
        }
    }
    return [a[a.length - 1] - a[0], h - l, midOf(h, l)]
}


export default spread3
