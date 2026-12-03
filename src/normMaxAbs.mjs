import { readNums, readOpt } from './core/check.mjs'
import { maxAbsCore } from './core/axes.mjs'


/**
 * 以近N根之最大絕對值正規化
 *
 * x ÷ 近N根(含當根)之最大絕對值(最大絕對值為0者為0)；視窗不足或含缺值者NaN(規則帳本X2)。只用當根及其以前之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} x 輸入序列陣列(非有效數字視為缺值)
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.window=90] 輸入視窗根數正整數(調校值，非預期者改用預設)，預設90
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Array} 回傳正規化之值陣列
 * @example
 *
 * console.log(normMaxAbs([2, -4, 1, 3], { window: 2 }))
 * // => [ NaN, -1, 0.25, 1 ]
 *
 */
function normMaxAbs(x, opt) {
    let a = readNums(x, 'x')
    let rd = readOpt('normMaxAbs', opt)
    let W = rd.int('window', 90, { min: 1 }, 'a positive integer')
    return maxAbsCore(a, W)
}


export default normMaxAbs
