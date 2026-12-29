import arrQuantile7 from 'w-statistic/src/arrQuantile7.mjs'
import { fail, toNum, readArr, readObj, readPositives, readInt, readList } from './core/check.mjs'
import { checkHighLow } from './core/bars.mjs'
import { lnRatio } from './core/vol.mjs'
import { readProbs } from './core/excursion.mjs'


//readVols, 各根之波動: 有效數字須 >= 0, 非有效數字為缺值 NaN
let readVols = (v, name) => readArr(v, name, (x, i) => {
    let u = toNum(x)
    if (u < 0) {
        throw fail(`${name}[${i}]`, 'a non-negative number or a missing value')
    }
    return u
})


//readItem, 一條序列 { high, low, close, vol, horizon, lo, hi }(起訖點之判準與訊息同 fitVol)
let readItem = (x, nm) => {
    let get = readObj(x, nm, 'an object { high, low, close, vol, horizon, lo, hi }')
    let close = readPositives(get('close'), `${nm}.close`)
    let read = (key, reader) => {
        let a = reader(get(key), `${nm}.${key}`)
        if (a.length !== close.length) {
            throw fail(`${nm}.${key}`, 'an array with the same length as close')
        }
        return a
    }
    let high = read('high', readPositives)
    let low = read('low', readPositives)
    checkHighLow(high, low, nm)
    let vol = read('vol', readVols)
    let h = readInt(get('horizon'), `${nm}.horizon`, { min: 1 }, 'a positive integer')
    let lo = readInt(get('lo'), `${nm}.lo`, { min: 0 }, 'a non-negative integer')
    let hi = readInt(get('hi'), `${nm}.hi`, { min: 0 }, 'a non-negative integer')
    if (!(lo < hi && hi <= close.length)) {
        throw fail(`${nm}.hi`, 'an integer with lo < hi <= the length of close')
    }
    return { nm, high, low, close, vol, h, lo, hi }
}


/**
 * 以一段資料定「其後數根內最高、最低會到多遠」之倍數：各機會對應幾倍之「每根波動 × √根數」
 *
 * 計入之根i：令s = vol[i] × √horizon，向上之倍數 = ln(其後horizon根之最高 ÷ 收_i) ÷ s、向下之倍數 = ln(收_i ÷ 其後horizon根之最低) ÷ s，未越過收_i者為0(不為負)。機會p之倍數為全部計入之根之第(1 − p)分位(第7型；w-statistic之arrQuantile7)，即其後horizon根內到達該距離者約佔p(規則帳本E6)。以estimateExcursion代入當下之波動，換算為對現價之比例。
 * 計入之條件：lo <= i且i + horizon < hi，收_i可用、vol[i] > 0，其後horizon根之高與低皆無缺值。hi及其以後之高、低、收、波動皆不影響結果；各根之倍數只用當根之vol。其後各根只看高與低，不看收。
 * vol為每根對數漲跌之標準差，由呼叫端以當根及其以前之資料估得(例：estimateVol之結果)。定式與代入須用同一種波動；換了波動之算法、視窗或根之時間尺度，須重新定倍數。
 * 高、低須為該根真正之最高、最低。只有收盤而以收盤代入高低者，倍數偏低，horizon愈短愈明顯：horizon為1時約半數之根為0，0.5之倍數近於0；數十根時仍低約一成。
 * 對照之理論值：對數價格為無漂移之布朗運動、每根波動固定且為已知、高低為連續觀察所得時，一段期間內之最高到達某距離之機會為期末超過該距離之2倍，故機會p之倍數為標準常態之第(1 − p ÷ 2)分位(0.5為0.674、0.2為1.282、0.1為1.645、0.05為1.960)，與horizon無關。實際資料之波動會變、漲跌有方向、每根內之成交點數有限(點數愈少、horizon愈短，倍數愈低)，不合此條件，故倍數由資料定，此值只供核對量級。
 * 合併不同horizon：各horizon各列為一個元素即合併為一組倍數，每根之權重相同。合併前須先各自定式比較，倍數相近者方可合併。不宜合併者：horizon只有數根者與較長者(前者偏低)；vol未就各horizon分別推估者(波動會回到平時之水準，沿用當下之波動時，horizon愈長，低機會之倍數愈高)；漲跌方向明顯之期間(horizon愈長，兩側之倍數差愈大)。
 * 限制：不含方向，兩側各自計算，同一段期間內可能都到達，兩側之倍數或機會不可相減為方向；套用於漲多之期間者低估向上之距離、跌多之期間者低估向下之距離，horizon愈長愈明顯；相鄰各根之其後horizon根彼此重疊，count不是獨立樣本數。本套件不附任何倍數；是否準確須由呼叫端於時間上不重疊之資料，依波動高低分組核對到達之比例。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-excursion.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} data 輸入資料陣列(至少1個)，每個元素為{ high, low, close, vol, horizon, lo, hi }：high、low、close、vol為等長之陣列(價格之有效數字須 > 0、高與低皆有效之根須高 >= 低、vol之有效數字須 >= 0，非有效數字視為缺值)、horizon其後之根數正整數、lo起點(含)、hi終點(不含；lo < hi)；無效時拋錯並帶索引
 * @param {Array} probs 輸入到達之機會陣列(各在0與1之間不含端點，嚴格遞減，至少1個，數字字串可)，無效時拋錯並帶索引
 * @returns {Object} 回傳{ probs, up, down, count }：up、down為各機會向上、向下之倍數(>= 0，依probs之次序遞增或相等)、count為計入之根數；所含之數皆為有限數，可存為JSON後交給estimateExcursion。計入之根數少於1 ÷ 最小之機會者無從定出，拋錯(此只是可計算之下限，要可信須多得多)；某根之波動極小而倍數溢位者拋錯並帶索引，不略去該根
 * @example
 *
 * let close = Array.from({ length: 200 }, (_, i) => 100 + 5 * Math.sin(i * i))
 * let bars = { high: close.map((c) => c + 1), low: close.map((c) => c - 1), close }
 * let model = fitExcursion([{ ...bars, vol: close.map(() => 0.05), horizon: 4, lo: 0, hi: 200 }], [0.5, 0.1])
 * console.log(model.count, model.up.map((v) => v.toFixed(3)), model.down.map((v) => v.toFixed(3)))
 * // => 196 [ '0.477', '0.983' ] [ '0.466', '0.961' ]
 *
 */
function fitExcursion(data, probs) {
    let D = readList(data, 'data')
    if (D.n < 1) {
        throw fail('data', 'a non-empty array of { high, low, close, vol, horizon, lo, hi }')
    }
    let items = []
    for (let d = 0; d < D.n; d++) {
        items.push(readItem(D.at(d), `data[${d}]`))
    }
    let ps = readProbs(probs, 'probs')

    //ups、downs, 各計入之根之倍數(對數距離 ÷ (每根波動 × √根數))
    let ups = []
    let downs = []
    for (let { nm, high, low, close, vol, h, lo, hi } of items) {
        for (let i = lo; i + h < hi; i++) {
            let s = vol[i] * Math.sqrt(h)
            //top、bot, 現價與其後 h 根(第 i + 1 ~ i + h 根)之最高、最低(未越過現價者為現價, 即距離 0); 缺值 NaN 由 Math.max、Math.min 傳出
            let top = close[i]
            let bot = close[i]
            for (let j = i + 1; j <= i + h; j++) {
                top = Math.max(top, high[j])
                bot = Math.min(bot, low[j])
            }
            //波動為 0 或缺值、收為缺值、其後之高或低有缺值者不計
            if (!(s > 0 && top > 0 && bot > 0)) {
                continue
            }
            let u = lnRatio(top, close[i]) / s
            let d = lnRatio(close[i], bot) / s
            //波動極小而倍數溢位者拋錯, 不略去(arrQuantile7 只取有限數, 放行即成「去除最遠者之分位」而無訊息)
            if (!(u < Infinity && d < Infinity)) {
                throw fail(`${nm}.vol[${i}]`, 'large enough for the distance divided by it to be finite')
            }
            ups.push(u)
            downs.push(d)
        }
    }
    let count = ups.length
    //最小之機會至少須對應 1 根(容許乘積之捨入: 如 49 × (1 ÷ 49) 之浮點值小於 1)
    if (!(count * ps[ps.length - 1] >= 1 - 4 * Number.EPSILON)) {
        throw fail('data', 'data with at least 1 / (the smallest of probs) usable bars')
    }
    let quant = (a) => ps.map((p) => arrQuantile7(a, 1 - p))
    return { probs: ps, up: quant(ups), down: quant(downs), count }
}


export default fitExcursion
