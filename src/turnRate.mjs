import { readNums, readOpt } from './core/check.mjs'
import { turnCore } from './core/axes.mjs'


/**
 * 計算轉向率(波動頻率)
 *
 * 取最近n根x[i − n + 1 .. i]之n − 1個逐根變動，略去變動為0者，數「與前一次非零變動之方向相反」之次數c；轉向率 = c ÷ (n − 2)(值域0至1；視窗內完全不動者為0；規則帳本X3)。視窗不足或含缺值者NaN。只用當根及其以前之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} x 輸入序列陣列(通常為normValue之結果；非有效數字視為缺值)
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.n=12] 輸入視窗根數 >= 3之整數(調校值，非預期者改用預設)，預設12
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Array} 回傳轉向率陣列
 * @example
 *
 * console.log(turnRate([0, 1, 1, 0, 0], { n: 5 }))
 * // => [ NaN, NaN, NaN, NaN, 0.3333333333333333 ]
 *
 */
function turnRate(x, opt) {
    let a = readNums(x, 'x')
    let rd = readOpt('turnRate', opt)
    let nn = rd.int('n', 12, { min: 3 }, 'an integer of at least 3')
    return turnCore(a, nn)
}


export default turnRate
