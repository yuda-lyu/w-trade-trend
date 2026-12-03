import { fail, readNum } from './core/check.mjs'
import { midOf } from './core/axes.mjs'


/**
 * 以開高低收計算三種展開
 *
 * 回傳[收 − 開, 高 − 低, (高 + 低) ÷ 2](價格、指數類之K線用；規則帳本X1)。
 * 四者皆須為有效數字(數字字串可)，且高 >= 低，否則拋錯(審計F21③)；開、收是否落在[低, 高]內不檢(來源不一時可略超出，不影響三種展開之定義)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Number} open 輸入開盤有效數字，無效時拋錯
 * @param {Number} high 輸入最高有效數字(須 >= low)，無效時拋錯
 * @param {Number} low 輸入最低有效數字，無效時拋錯
 * @param {Number} close 輸入收盤有效數字，無效時拋錯
 * @returns {Array} 回傳[delta, range, mid]
 * @example
 *
 * console.log(spreadOhlc(10, 15, 8, 12))
 * // => [ 2, 7, 11.5 ]
 *
 */
function spreadOhlc(open, high, low, close) {
    let o = readNum(open, 'open', undefined, 'a valid number')
    let h = readNum(high, 'high', undefined, 'a valid number')
    let l = readNum(low, 'low', undefined, 'a valid number')
    let c = readNum(close, 'close', undefined, 'a valid number')
    if (!(h >= l)) {
        throw fail('high', 'greater than or equal to low')
    }
    return [c - o, h - l, midOf(h, l)]
}


export default spreadOhlc
