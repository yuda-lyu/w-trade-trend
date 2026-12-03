import { readSegments, levelOf } from './core/catalog.mjs'


/**
 * 判定條件之穩定等級
 *
 * 各段依「發現段、確認段、更早之段…」之次序給{ sign, pass, corrected }(規則帳本K1)：sign為該段之效果方向(−1、0、1)；pass為該段之檢定是否通過(例：同號且單尾p < 0.05)；corrected為該段之通過是否經族內校正(只讀發現段者；未給視為false)。
 * 主方向 = 發現段之正負號(為0者none)。有任一段與主方向相反且通過者(方向相反之通過即已否定)一律為none，並回傳conflict: true。
 * corr = 發現段通過且經族內校正(1或0；族內校正用於同時試多格之發現段，其他段之corrected不計)；same = 與主方向同號之段數；pass = 同號且通過之段數(含發現段)。
 * three = corr為1且pass >= 3；two = corr為1且pass >= 2；clue = 未達上列而same >= 2且pass >= 1；其餘none。收錄 = three或two(included)；clue另列一區(listed)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-catalog.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} segments 輸入各段之陣列[{ sign: −1 | 0 | 1, pass: Boolean, corrected: Boolean(選配) }](至少1段)，無效時拋錯並帶索引
 * @returns {Object} 回傳{ level, included, listed, same, pass, corr, conflict }
 * @example
 *
 * console.log(stabilityLevel([{ sign: 1, pass: true, corrected: true }, { sign: 1, pass: true }]).level)
 * // => two
 * console.log(stabilityLevel([{ sign: 1, pass: true, corrected: true }, { sign: -1, pass: true }, { sign: 1, pass: true }]))
 * // => { level: 'none', included: false, listed: false, same: 2, pass: 2, corr: 1, conflict: true }
 *
 */
function stabilityLevel(segments) {
    let segs = readSegments(segments, 'segments', false)
    return levelOf(segs)
}


export default stabilityLevel
