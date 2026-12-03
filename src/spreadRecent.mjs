import { fail, readNums, readTimes, readOpt, strictNum } from './core/check.mjs'
import { midOf } from './core/axes.mjs'


/**
 * 低頻或延後公布之量之三種展開
 *
 * 對每一根之「可得時刻」t，取來源中時刻 <= t之最近count個值(同一時刻之多個值依來源之次序皆可得)，求[起訖差, 幅度, 中點](規則帳本X1、X2)；可得之值不足count個、或所取之值含缺值者為[NaN, NaN, NaN]。
 * 來源之時刻須為「實際可得之時刻」(例如每日之值於當日00:00起可得；延後公布者用實際上傳之時刻)。
 * 給opt.maxAge時，所取之最舊之值須「t − 其時刻 < maxAge」，否則(來源有缺而取到過舊之值)為[NaN, NaN, NaN]；例：每日之值、count 3、maxAge 3日，須恰為當日與前兩日之值。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} times 輸入各根之可得時刻陣列(有效數字、不減；數字字串可)，元素無效或遞減時拋錯並帶索引
 * @param {Array} srcTimes 輸入來源各值之可得時刻陣列(有效數字、不減)，元素無效或遞減時拋錯並帶索引
 * @param {Array} srcValues 輸入來源各值陣列(與srcTimes等長；非有效數字視為缺值)
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.count=3] 輸入取最近幾個值之正整數(調校值，非預期者改用預設)，預設3
 * @param {Number} [opt.maxAge] 輸入所取之值之最大年齡正數(單位同時刻；決定可用之樣本之嚴格鍵，給了而無效即拋錯)，預設不限
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Array} 回傳各根之[delta, range, mid]陣列
 * @example
 *
 * console.log(spreadRecent([30, 50], [10, 20, 30, 40, 50], [1, 5, 2, 8, 3]))
 * // => [ [ 1, 4, 3 ], [ 1, 6, 5 ] ]
 *
 */
function spreadRecent(times, srcTimes, srcValues, opt) {
    let T = readTimes(times, 'times')
    let S = readTimes(srcTimes, 'srcTimes')
    let V = readNums(srcValues, 'srcValues')
    if (V.length !== S.length) {
        throw fail('srcValues', 'an array with the same length as srcTimes')
    }
    let rd = readOpt('spreadRecent', opt)
    //嚴格鍵先讀(無效即拋錯, 不先發調校值之警告)
    let maxAge = strictNum(rd, 'maxAge', null, { gt: 0 }, 'a positive number')
    let count = rd.int('count', 3, { min: 1 }, 'a positive integer')
    let out = []
    let k = 0
    for (let i = 0; i < T.length; i++) {
        while (k < S.length && S[k] <= T[i]) {
            k++
        }
        if (k < count || (maxAge !== null && !(T[i] - S[k - count] < maxAge))) {
            out.push([NaN, NaN, NaN])
            continue
        }
        let h = -Infinity
        let l = Infinity
        let bad = false
        for (let j = k - count; j < k; j++) {
            let x = V[j]
            if (Number.isNaN(x)) {
                bad = true
                break
            }
            if (x > h) {
                h = x
            }
            if (x < l) {
                l = x
            }
        }
        out.push(bad ? [NaN, NaN, NaN] : [V[k - 1] - V[k - count], h - l, midOf(h, l)])
    }
    return out
}


export default spreadRecent
