import regLine from 'w-statistic/src/regLine.mjs'
import { fail, readList, readInt, readOpt, strictNum, readCloseRange, pow2Of, maxAbsFinite } from './core/check.mjs'
import { ssSum } from './core/num.mjs'
import { POS_INT } from './core/vol.mjs'
import { CAP, standardOf } from './core/lag.mjs'


/**
 * 以一段資料定「剛好相隔lag根」之漲跌關係：下一根之標準化漲跌對lag根以前那一根者之斜率
 *
 * 有些序列之漲跌只與剛好k根以前那一根有關(例：隔一天之同一時段偏倒回)，把近幾根加總起來看會被攤平。本函數只取相隔恰為lag根之一對(規則帳本E12)。
 * 第i根之漲跌r = ln(收 ÷ 前一根之收)；尺度sd = 近scaleWindow根r(含當根)之均方根，其中有缺值或全無漲跌者無值；標準化漲跌z = r ÷ 前一根之sd(不含當根)，截於±opt.cap。
 * r之絕對值不大於2^-46者只是收盤之捨入，視為0；缺值之根與其後一根無漲跌(同fitVol，不跨根計)。相隔之根數以陣列之位置計，缺根須以缺值列補位，略去缺根即錯位。
 * 計入之根i：lo <= i < hi，x = 第i − lag根之z(可早於lo)、y = 第i根之z皆有值。不含截距：slope = Σxy ÷ Σx²、t = Σxy ÷ √Σ(xy)²，即以「無關係」(slope = 0)之下之殘差y計異質變異穩健標準誤√Σ(xy)² ÷ Σx²所得之t值(容許各根之變異不同)。多條序列合併為同一式，每根之權重相同。
 * slope是截尾後之z之斜率。合成資料(下一根 = β × lag根以前者 + 雜訊，β = 0.1、lag 5、4萬根)上slope ÷ β：常態雜訊時cap = 3為0.92～1.01、不截0.89～1.01、cap = 1為0.89～0.92；厚尾(t(3))雜訊時不截僅0.69～0.94(尺度窗短者低)、cap = 3為0.93～1.06、cap = 1為1.03～1.12。
 * 判讀：(1)掃描多個lag而挑|t|最大者，其t偏大，須以全族之最大值校正(固定作法：以flipFlags、flipBars重抽收盤，全部lag重算，取各次之最大|t|之分布；flipBars之開高低收皆給收盤即可，收盤有缺值者它不收、須分段)；t只供比較，不是關係成立之證據。(2)t以各根之xy互不相關為前提：其他間隔上另有關係、或合併之各序列為同一段時間之相關標的時，xy彼此相關，t即失準。
 * (3)不含截距、不扣平均：有固定漂移之序列於各lag皆得正之slope(量級為漂移 ÷ 波動之平方)，非間隔關係。(4)slope會隨年代改變，須以時間不重疊之資料重驗。(5)單根之期望常小於一進一出之費用，扣費後值不值得做須另算。
 * 本套件不附任何係數。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-lagMove.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} data 輸入資料陣列(至少1個)，每個元素為{ close, lo, hi }：close各根之收盤(有效數字須 > 0，非有效數字視為缺值)、lo起點(含)、hi終點(不含；lo < hi)；各元素之根之時間尺度須相同；無效時拋錯並帶索引
 * @param {Integer} lag 輸入相隔之根數正整數(數字字串可)，無效時拋錯
 * @param {Integer} scaleWindow 輸入定尺度所用之漲跌根數正整數(數字字串可)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；給了而非一般物件時拋錯
 * @param {Number} [opt.cap=3] 輸入標準化漲跌之上限正數，z截於±cap，給null為不截(數字字串可；決定口徑之嚴格鍵，給了而無效時拋錯)，預設3
 * @returns {Object} 回傳{ lag, scaleWindow, cap, slope, t, count }：cap為所用之上限(不截者null)、count為計入之根數；所含之數皆為有限數，可存為JSON後交給estimateLagMove。無可計之根、或其x皆為0者拋錯
 * @example
 *
 * let close = [8, 16, 8, 32, 16, 64, 8]
 * let model = fitLagMove([{ close, lo: 0, hi: 7 }], 1, 1)
 * console.log(model.count, model.slope.toFixed(4), model.t.toFixed(4))
 * // => 4 -0.7568 -1.8074
 *
 */
function fitLagMove(data, lag, scaleWindow, opt) {
    let D = readList(data, 'data')
    if (D.n < 1) {
        throw fail('data', 'a non-empty array of { close, lo, hi }')
    }
    let items = []
    for (let d = 0; d < D.n; d++) {
        items.push(readCloseRange(D.at(d), `data[${d}]`))
    }
    let k = readInt(lag, 'lag', ...POS_INT)
    let W = readInt(scaleWindow, 'scaleWindow', ...POS_INT)
    let rd = readOpt('fitLagMove', opt)
    let given = strictNum(rd, 'cap', 3, { gt: 0 }, CAP)
    //null 為有效值(不截); 其餘之未給(undefined)取預設
    let cap = rd.read('cap') === null ? null : given

    //可計之對合併為一份
    let xs = []
    let ys = []
    for (let { close, lo, hi } of items) {
        let { z } = standardOf(close, W, cap)
        for (let i = Math.max(lo, k); i < hi; i++) {
            if (!Number.isNaN(z[i - k]) && !Number.isNaN(z[i])) {
                xs.push(z[i - k])
                ys.push(z[i])
            }
        }
    }

    //x、y 各以 2 之冪縮放(精確運算)後再迴歸與加總, 極小之 cap 下之平方與積不下溢; 斜率換回原尺度, t 與縮放無關
    let sx = pow2Of(maxAbsFinite(xs))
    let sy = pow2Of(maxAbsFinite(ys))
    let points = xs.map((x, q) => [x * sx, ys[q] * sy])
    //過原點之最小平方(w-statistic regLine); 無點或 x 皆為 0 者無斜率(m 為 null)
    let m = points.length > 0 ? regLine(points, { useRegIntercept: false, useSync: true }).m : null
    if (m === null) {
        throw fail('data', 'data with at least 1 usable pair of changes lag bars apart whose earlier one is not 0')
    }
    let p = points.map(([u, v]) => u * v)
    let sxy = ssSum(p)
    let slope = m === 0 || sxy === 0 ? 0 : m * (sx / sy)
    let t = sxy === 0 ? 0 : sxy / Math.sqrt(ssSum(p.map((v) => v * v)))
    return { lag: k, scaleWindow: W, cap, slope, t, count: xs.length }
}


export default fitLagMove
