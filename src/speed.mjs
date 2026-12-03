import { readNums, readOpt } from './core/check.mjs'
import { speedCore } from './core/axes.mjs'


/**
 * 計算速度
 *
 * 值之逐根差(第i根 − 第i − 1根)，再以近N根之最大絕對值正規化(規則帳本X3)；第0根、視窗不足或含缺值者NaN。只用當根及其以前之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} value 輸入值陣列(通常為normValue之結果；非有效數字視為缺值)
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.window=90] 輸入正規化之視窗根數正整數(調校值，非預期者改用預設)，預設90
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Array} 回傳速度陣列
 * @example
 *
 * console.log(speed([0, 1, 3, 6, 10], { window: 2 }))
 * // => [ NaN, NaN, 1, 1, 1 ]
 *
 */
function speed(value, opt) {
    let a = readNums(value, 'value')
    let rd = readOpt('speed', opt)
    let W = rd.int('window', 90, { min: 1 }, 'a positive integer')
    return speedCore(a, W)
}


export default speed
