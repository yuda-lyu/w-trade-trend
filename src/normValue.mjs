import { readNums, readOpt, strictBool } from './core/check.mjs'
import { normCore } from './core/axes.mjs'


/**
 * 計算近N根正規化之值
 *
 * 有號者 = x ÷ 近N根之最大絕對值；無號者 = 以近N根之最小至最大線性映至−1至+1；皆截於[−1, 1](規則帳本X2)。
 * 視窗 = 第i − N + 1至i根(含當根)；視窗不足N根或視窗內有缺值者為NaN。無號：視窗內之值全同者為0；有號：視窗內全為0者為0，全同而非0者為±1。只用當根及其以前之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} x 輸入原始量陣列(非有效數字視為缺值)
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.window=90] 輸入視窗根數正整數(調校值，非預期者改用預設)，預設90
 * @param {Boolean} [opt.signed=false] 輸入有號(true)或無號(false)布林值(決定正規化之口徑之嚴格鍵，給了而非布林即拋錯；opt給了而非一般物件亦拋錯)，預設false
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Array} 回傳正規化之值陣列
 * @example
 *
 * console.log(normValue([1, 3, 2, 5, 4], { window: 3 }))
 * // => [ NaN, NaN, 0, 1, 0.33333333333333326 ]
 *
 */
function normValue(x, opt) {
    let a = readNums(x, 'x')
    let rd = readOpt('normValue', opt)
    //嚴格鍵先讀(無效即拋錯, 不先發調校值之警告)
    let signed = strictBool(rd, 'signed', false)
    let W = rd.int('window', 90, { min: 1 }, 'a positive integer')
    return normCore(a, W, signed)
}


export default normValue
