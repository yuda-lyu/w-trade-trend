import { fail, readList, readNums, readOpt, missingPrefix } from './core/check.mjs'
import { winMean, hypotOf } from './core/num.mjs'


/**
 * 計算雙段之變化率
 *
 * 於第t根，後段 = 第t − m + 1至t根(最近m根)之各軸平均、前段 = 第t − m − n + 1至t − m根(其前n根)之各軸平均；rate = 兩者之歐氏距離sqrt(Σ_軸 (後段 − 前段)²)；sign = 方向軸(opt.dirAxis)之(後段 − 前段)之正負號(−1、0、1；規則帳本F3)。
 * t < n + m − 1(兩段不足)或任一軸於兩段內有缺值者，該根之rate與sign皆為NaN。各段之平均以補償加總(simple-statistics之sum)計算，距離以最大絕對值縮放後補償加總計算(不因平方而溢位或下溢，軸數不受展開參數之上限)。只用當根及其以前之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-twoSegmentRate.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} axes 輸入各軸之序列陣列(等長；非有效數字視為缺值；例：buildAxes之結果之values)，無效時拋錯並帶索引
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.n=7] 輸入前段之根數正整數(調校值，非預期者改用預設)，預設7
 * @param {Integer} [opt.m=1] 輸入後段之根數正整數(調校值，非預期者改用預設)，預設1
 * @param {Integer} [opt.dirAxis] 輸入方向軸之序號(0至軸數 − 1之整數；決定sign之口徑之嚴格鍵，給了而無效即拋錯)，預設不給(sign為null)
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Object} 回傳{ rate, sign }：rate為變化率陣列，sign為正負號陣列(未給opt.dirAxis者為null)
 * @example
 *
 * let r = twoSegmentRate([[0, 0, 0, 3], [1, 1, 1, 5]], { n: 2, m: 1, dirAxis: 0 })
 * console.log(r.rate, r.sign)
 * // => [ NaN, NaN, 0, 5 ] [ NaN, NaN, 0, 1 ]
 *
 */
function twoSegmentRate(axes, opt) {
    let L = readList(axes, 'axes')
    if (L.n < 1) {
        throw fail('axes', 'a non-empty array')
    }
    let A = []
    for (let k = 0; k < L.n; k++) {
        let a = readNums(L.at(k), `axes[${k}]`)
        if (A.length > 0 && a.length !== A[0].length) {
            throw fail(`axes[${k}]`, 'an array with the same length as axes[0]')
        }
        A.push(a)
    }
    let rd = readOpt('twoSegmentRate', opt)
    //嚴格鍵先讀(無效即拋錯, 不先發調校值之警告)
    let dirAxis = rd.strictInt('dirAxis', null, { min: 0, max: A.length - 1 }, 'an integer index of axes')
    let nn = rd.int('n', 7, { min: 1 }, 'a positive integer')
    let mm = rd.int('m', 1, { min: 1 }, 'a positive integer')
    let len = A[0].length
    let bads = A.map((a) => missingPrefix(a))
    let rate = new Array(len).fill(NaN)
    let sign = dirAxis === null ? null : new Array(len).fill(NaN)
    for (let t = nn + mm - 1; t < len; t++) {
        let lo = t - mm - nn + 1
        if (bads.some((p) => p[t + 1] - p[lo] > 0)) {
            continue
        }
        let ds = []
        for (let d = 0; d < A.length; d++) {
            let a = A[d]
            let post = winMean(a, t - mm + 1, t)
            let pre = winMean(a, lo, t - mm)
            ds.push(post - pre)
            if (d === dirAxis) {
                let sg = Math.sign(post - pre)
                sign[t] = sg === 0 ? 0 : sg
            }
        }
        rate[t] = hypotOf(ds)
    }
    return { rate, sign }
}


export default twoSegmentRate
