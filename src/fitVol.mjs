import regMpLine from 'w-statistic/src/regMpLine.mjs'
import { fail, readObj, readPositives, readInt, readList, readOpt } from './core/check.mjs'
import { ssSum } from './core/num.mjs'
import { POS_INT, readWindows, longestSpec, squaresOf, lnVarOf, lnVarsOf } from './core/vol.mjs'


//readItem, 一條序列 { close, lo, hi }(起訖點之判準與訊息同 fitMove)
let readItem = (x, nm) => {
    let get = readObj(x, nm, 'an object { close, lo, hi }')
    let close = readPositives(get('close'), `${nm}.close`)
    let lo = readInt(get('lo'), `${nm}.lo`, { min: 0 }, 'a non-negative integer')
    let hi = readInt(get('hi'), `${nm}.hi`, { min: 0 }, 'a non-negative integer')
    if (!(lo < hi && hi <= close.length)) {
        throw fail(`${nm}.hi`, 'an integer with lo < hi <= the length of close')
    }
    return { close, lo, hi }
}


//lineOf, 最小平方(w-statistic 之 regMpLine) ⇒ { m, resid }: m 為各欄之係數、末為截距; resid 為各列之殘差
let lineOf = (xs, ys) => {
    let m = regMpLine(xs, ys.map((y) => [y]), { useRegIntercept: true, useSync: true }).coes.map((r) => r[0])
    return { m, resid: ys.map((y, i) => xs[i].reduce((s, x, k) => s - m[k] * x, y - m[xs[i].length])) }
}


/**
 * 以一段資料定波動之推估式：由近期各視窗之波動，推估其後數根之平均波動
 *
 * 方法為多視窗之對數變異迴歸(HAR類；Corsi 2009)：令v(n)為近n根(含當根)對數漲跌平方之平均(不減平均)、V為其後horizon根者，以最小平方(w-statistic之regMpLine)定ln V = base + Σ coefs[k] × ln v(windows[k])(規則帳本E4)。
 * 由對數還原時以殘差指數之平均校正(smearing；Duan 1983)：於對數配適所得者為典型值(偏中位數)，較平均之變異小；smear為計入之根之「實際變異 ÷ 未校正之推估變異」之平均，base已加上ln(smear)，故定式之資料上「實際變異 ÷ 推估變異」之平均為1。要典型值者，將estimateVol之結果除以√smear。
 * 計入之根i：lo <= i且i + horizon < hi，且各視窗與其後horizon根皆可算(無缺值、漲跌不全為0)。hi及其以後之收盤不影響結果；lo以前之收盤可供自變數使用。
 * 多條序列合併為同一式，每根之權重相同，長短不一者即以計入之根數為權重，係數與base偏向較長者。各序列之波動水準相差很大而係數之和不為1者，推估會偏向合併後之水準，宜各自定式。
 * 最短之視窗宜取5根以上：近n根之漲跌全為0即不可算，漲跌為0之根佔比為p且各根獨立者，約有p^n之根因此不計；視窗為1根者，當根之漲跌極小即使推估大幅偏低。
 * 限制：相鄰各根之視窗與其後horizon根彼此重疊，count不是獨立樣本數，不可據以計算係數之誤差；smear受殘差之厚尾影響，少數其後變異極大之根即可使其明顯變大；波動之水準改變時(全部漲跌放大c倍)，推估之波動只放大c^(Σ coefs)倍，係數之和小於1者偏向定式時之水準，須重新定式。
 * 只描述波動之大小，不含方向。本套件不附任何係數；是否優於單一視窗之波動，須由呼叫端於時間上不重疊之資料比較。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-vol.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} data 輸入資料陣列(至少1個)，每個元素為{ close, lo, hi }：close各根之收盤(有效數字須 > 0，非有效數字視為缺值)、lo起點(含)、hi終點(不含；lo < hi)；各元素之根之時間尺度須相同；無效時拋錯並帶索引
 * @param {Array} windows 輸入各視窗之根數陣列(嚴格遞增之正整數，至少1個，數字字串可)，無效時拋錯並帶索引
 * @param {Integer} horizon 輸入其後之根數正整數(數字字串可)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；給了而非一般物件時拋錯
 * @param {Integer} [opt.minLongest=最長之視窗] 輸入最長之視窗之最少根數正整數：自序列之首或缺值之後起算之漲跌根數不足最長之視窗而達此數者，該視窗改取現有之根數；須大於次長之視窗、不大於最長之視窗(數字字串可；決定樣本集合之嚴格鍵，給了而無效時拋錯)，預設最長之視窗(即不足者不計)
 * @returns {Object} 回傳{ windows, horizon, minLongest, base, coefs, smear, count }：coefs依windows之次序、count為計入之根數；所含之數皆為有限數，可存為JSON後交給estimateVol。係數無從定出者拋錯：計入之根數不多於視窗之個數加1，或某視窗之波動無變動、可由其餘視窗算得(例：各視窗之波動恆成比例；含只差捨入者)
 * @example
 *
 * let close = Array.from({ length: 200 }, (_, i) => 100 * Math.exp(0.02 * Math.sin(i / 20) * Math.sin(i * i)))
 * let model = fitVol([{ close, lo: 0, hi: 200 }], [5, 20], 5)
 * console.log(model.count, model.coefs.map((v) => v.toFixed(3)), model.smear.toFixed(3))
 * // => 175 [ '0.798', '-0.571' ] 1.725
 *
 */
function fitVol(data, windows, horizon, opt) {
    let D = readList(data, 'data')
    if (D.n < 1) {
        throw fail('data', 'a non-empty array of { close, lo, hi }')
    }
    let items = []
    for (let d = 0; d < D.n; d++) {
        items.push(readItem(D.at(d), `data[${d}]`))
    }
    let ws = readWindows(windows, 'windows')
    let h = readInt(horizon, 'horizon', ...POS_INT)
    let rd = readOpt('fitVol', opt)
    let minLongest = rd.strictInt('minLongest', ws[ws.length - 1], ...longestSpec(ws))

    //可計之根合併為一份: xs[q] 為其自變數, ys[q] 為其後 h 根之平均變異之對數
    let xs = []
    let ys = []
    for (let { close, lo, hi } of items) {
        let s = squaresOf(close)
        //其後 h 根(第 i + 1 ~ i + h 根)須在終點之前
        for (let i = lo; i + h < hi; i++) {
            let y = lnVarOf(s, i + h, h)
            let row = Number.isNaN(y) ? null : lnVarsOf(s, i, ws, minLongest)
            if (row !== null) {
                xs.push(row)
                ys.push(y)
            }
        }
    }
    let count = ys.length
    if (count <= ws.length + 1) {
        throw fail('data', 'data with more usable bars than the number of windows plus 1')
    }

    //各欄先減其平均並除以其標準差再配適(係數再換回), 係數之精度不受量級與平移影響
    let meanOf = (f) => ssSum(ys.map((_, i) => f(i))) / count
    let my = meanOf((i) => ys[i])
    let ms = ws.map((_, k) => meanOf((i) => xs[i][k]))
    let ss = ws.map((_, k) => Math.sqrt(meanOf((i) => (xs[i][k] - ms[k]) ** 2)))
    let zs = xs.map((row) => row.map((x, k) => (x - ms[k]) / ss[k]))
    //係數無從定出者拋錯: 某欄之變動只有捨入之量級(收盤之捨入於漲跌之平均大小為 r 時, 使變異之對數有約 2^-52 ÷ r 之誤差), 或某欄可由其前各欄算得(殘差之平方平均為 1 − R²)
    let flat = (k) => !(ss[k] > Math.max(1e-9, 2 ** -46 * Math.exp(-ms[k] / 2)))
    let tied = (k) => k > 0 && !(lineOf(zs.map((z) => z.slice(0, k)), zs.map((z) => z[k])).resid.reduce((s, u) => s + u * u, 0) / count > 1e-9)
    if (ws.some((_, k) => flat(k)) || ws.some((_, k) => tied(k))) {
        throw fail('data', 'data whose volatilities over the windows vary and are not proportional to each other')
    }
    let { m, resid } = lineOf(zs, ys.map((y) => y - my))
    let coefs = ws.map((_, k) => m[k] / ss[k])
    //由對數還原之校正: 實際變異 ÷ 未校正之推估變異 之平均
    let smear = meanOf((i) => Math.exp(resid[i]))
    if (!Number.isFinite(smear)) {
        throw fail('data', 'data whose volatilities are within the range the fitted coefficients can represent')
    }
    let base = my + m[ws.length] - coefs.reduce((s, c, k) => s + c * ms[k], 0) + Math.log(smear)
    return { windows: ws, horizon: h, minLongest, base, coefs, smear, count }
}


export default fitVol
