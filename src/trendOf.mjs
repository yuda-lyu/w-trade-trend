import trendSegments from './trendSegments.mjs'


/**
 * 計算某尺度之分段線性真值趨勢(trendSegments之別名)
 *
 * 與trendSegments為同一計算、同一檢測與同一訊息(scale即trendSegments之avgLen，訊息稱avgLen)；保留此名稱供沿用原型之建議入口者。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-trendSegments.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} y 輸入序列陣列(同trendSegments)
 * @param {Integer} scale 輸入平均段長正整數(同trendSegments之avgLen)
 * @param {Object} [opt={}] 輸入設定物件(同trendSegments)
 * @returns {Object} 回傳同trendSegments
 * @example
 *
 * let r = trendOf([0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0, 0, 0, 0, 0], 5, { minLen: 4 })
 * console.log(r.segs.map((s) => s.dir))
 * // => [ 1, -1, 0 ]
 *
 */
function trendOf(y, scale, opt) {
    return trendSegments(y, scale, opt)
}


export default trendOf
