import { readInt, readNum } from './core/check.mjs'
import { readExcursionModel } from './core/excursion.mjs'


/**
 * 由當下之波動推估其後數根內最高、最低會到多遠(代入fitExcursion所定之倍數)
 *
 * 令s = vol × √horizon：向上之距離 = e^(up[k] × s) − 1、向下之距離 = 1 − e^(−down[k] × s)，皆為對現價之比例(規則帳本E7)。其後horizon根內，最高到達「現價 × (1 + 向上之距離)」、最低到達「現價 × (1 − 向下之距離)」之機會各約為probs[k]。
 * vol與horizon之意義同fitExcursion：vol須為同一種波動、同一種根；horizon宜為定式時所用者，用別的根數即假設倍數與根數無關。
 * 與driftMove、touchReward之止損距離為同一口徑(對收盤之比例)。交付前須先確認向下之距離大於0且小於1、向上之距離為大於0之有限數，下列三者不能當止損距離：
 *   0：倍數為0者。表示定式之資料上，沒有任何正的距離有這麼高之機會(機會高、horizon短、以收盤代入高低者常見)。兩函數皆拋錯。
 *   1：向下之對數距離大於約37.4者捨入為1，現價以下之目標價為0。兩函數皆不拋錯，但該價位永遠到不了，結果沒有意義。
 *   NaN：向上之對數距離大於約709.8者溢位。driftMove拋錯，touchReward視為缺值。
 * 後二者多半是波動之單位弄錯(例：以2表示2%，應為0.02)。
 * 只說會到多遠，不說往哪邊；兩側各自計算，同一段期間內可能都到達，不可相減為方向。限制見fitExcursion。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-excursion.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} model 輸入fitExcursion之結果物件(可為經JSON往返者；只讀probs、up、down；up、down依probs之次序不得變小)，無效時拋錯並帶索引
 * @param {Number} vol 輸入當下每根之波動(對數漲跌之標準差，須大於0，數字字串可)，無效時拋錯；estimateVol不可算之根為NaN，須先判斷
 * @param {Integer} horizon 輸入其後之根數正整數(數字字串可)，無效時拋錯
 * @returns {Object} 回傳{ probs, up, down }：up、down為各機會向上、向下之距離(對現價之比例)
 * @example
 *
 * let model = { probs: [0.5, 0.1], up: [0.5, 1.5], down: [0.6, 1.7] }
 * let r = estimateExcursion(model, 0.02, 9)
 * console.log(r.up.map((v) => v.toFixed(4)), r.down.map((v) => v.toFixed(4)))
 * // => [ '0.0305', '0.0942' ] [ '0.0354', '0.0970' ]
 *
 */
function estimateExcursion(model, vol, horizon) {
    let { probs, up, down } = readExcursionModel(model)
    let v = readNum(vol, 'vol', { gt: 0 }, 'a positive number')
    let h = readInt(horizon, 'horizon', { min: 1 }, 'a positive integer')
    //move, 倍數 k 之對數距離(先乘倍數: 倍數為 0 者恆為 0)
    let move = (k) => k * v * Math.sqrt(h)
    return {
        probs,
        up: up.map((k) => {
            let d = Math.expm1(move(k))
            return d < Infinity ? d : NaN
        }),
        down: down.map((k) => -Math.expm1(-move(k))),
    }
}


export default estimateExcursion
