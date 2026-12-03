import { readNums, readOpt } from './core/check.mjs'
import { accelCore } from './core/axes.mjs'


/**
 * 計算加速度
 *
 * 值之逐根差之逐根差(速度之「原始差」之差，不是正規化後之速度之差)，再以近N根之最大絕對值正規化(規則帳本X3)。只用當根及其以前之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} value 輸入值陣列(通常為normValue之結果；非有效數字視為缺值)
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.window=90] 輸入正規化之視窗根數正整數(調校值，非預期者改用預設)，預設90
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Array} 回傳加速度陣列
 * @example
 *
 * console.log(accel([0, 1, 3, 6, 10, 15], { window: 2 }))
 * // => [ NaN, NaN, NaN, 1, 1, 1 ]
 *
 */
function accel(value, opt) {
    let a = readNums(value, 'value')
    let rd = readOpt('accel', opt)
    let W = rd.int('window', 90, { min: 1 }, 'a positive integer')
    return accelCore(a, W)
}


export default accel
