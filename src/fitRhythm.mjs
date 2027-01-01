import { fail, readInt, readList } from './core/check.mjs'
import { ssSum, winMean } from './core/num.mjs'
import { PERIOD, scaleSpec, readFitItem, relativeOf } from './core/rhythm.mjs'


/**
 * 以一段資料定一個週期內各格之相對波動(日曆節奏之形狀；供fitRhythmVol用)
 *
 * 許多市場之波動有固定之日曆節奏(例：一週內之各時段)。將各根依其在週期內之位置分格：第i根之格 = (first + i) mod period，格之劃分(時區、週期長度)由呼叫端決定。
 * 第i根之相對高低幅y = ln(g ÷ 前scaleWindow根〔不含當根〕漲跌之均方根)，g = ln(高 ÷ 低)，漲跌為對數漲跌；g為0、該均方根為0或其中有缺值者無值。g與漲跌之絕對值不大於2^-46者只是價格之捨入，視為0。以前段之漲跌為尺度，使波動之水準不同之期間、不同之序列可以合併(規則帳本E9)。
 * 均方根之取法：scaleWindow為period之整數倍者即各根平方之平均；否則視窗內有些格多1根，改為各格均權(先各格平均、再各格平均)。逐根均權時分母隨當根之格而變，形狀受偏：合成資料(period 24)之形狀相對誤差，scaleWindow為31、60、180根者20%、13%、5%，各格均權後4%、4%、4%(同period之整數倍)。scaleWindow須不小於period(小於者有些格不在視窗內，無從均權；合成資料之誤差65%以上)。
 * lo <= i < hi之y依格平均得m(全部序列合併，每根之權重相同)，shape = e^(2 × (m − 各格m之平均))，再除以各格之平均，故各格之平均為1；大於1者該格之變異較大。
 * lo以前之收盤可供尺度使用，hi及其以後之資料不影響結果。某格一根可計之根也沒有者拋錯。
 * 限制(數字皆為合成資料之量測)：
 * (1)只描述定式期間之形狀。其明顯程度之改變由fitRhythmVol、estimateRhythmVol以近期資料自估；形狀本身改變者(例：交易時段改變)須重定。相鄰各根之尺度視窗重疊，count不是獨立樣本數。
 * (2)某格可計之根少者該格不準：一格可計之根為1、3、10、30、100時偏+87%、+56%、+12%、+1%、+1%(其餘格不受影響)；以slotCounts查各格根數。
 * (3)各格取平均，少數極端根會帶動該格：一格200根中有1、5、20根之高低幅放大20倍者，該格偏+4%、+17%、+86%；縮為百分之一者偏−4%、−21%、−61%。
 * (4)缺根：一個缺值之收盤使其後scaleWindow + 1根無y；各週期固定缺幾根(例：休市時段以缺值列補位)而間隔短於scaleWindow者，一根y也沒有而拋錯。
 * (5)高低幅為0之根不計，常為零幅之格(冷清時段)只由有幅者估，偏高。
 * 本套件不附任何形狀。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-rhythm.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} data 輸入資料陣列(至少1個)，每個元素為{ high, low, close, first, lo, hi }：high、low、close為等長之陣列(價格之有效數字須 > 0、高與低皆有效之根須高 >= 低，非有效數字視為缺值；各根須連續，缺根以缺值列表示)、first第0根之格(0 ~ period − 1之整數)、lo起點(含)、hi終點(不含；lo < hi)；無效時拋錯並帶索引
 * @param {Integer} period 輸入一個週期之根數，大於1之整數(數字字串可)，無效時拋錯
 * @param {Integer} scaleWindow 輸入定尺度所用之漲跌根數，不小於period之整數(數字字串可)，無效時拋錯
 * @returns {Object} 回傳{ period, scaleWindow, shape, count, slotCounts }：shape為長度period之陣列、count為計入之根數、slotCounts為長度period之各格計入根數(合計為count)；所含之數皆為有限數，可存為JSON後交給fitRhythmVol(只讀period、scaleWindow、shape)
 * @example
 *
 * let close = Array.from({ length: 9 }, (_, i) => 100 + (i % 2))
 * let high = close.map((c, i) => c * (i % 2 === 0 ? 1.04 : 1.02))
 * let low = close.map((c, i) => c / (i % 2 === 0 ? 1.04 : 1.02))
 * let r = fitRhythm([{ high, low, close, first: 0, lo: 0, hi: 9 }], 2, 2)
 * console.log(r.count, r.shape.map((v) => v.toFixed(4)))
 * // => 6 [ '1.5937', '0.4063' ]
 *
 */
function fitRhythm(data, period, scaleWindow) {
    let D = readList(data, 'data')
    if (D.n < 1) {
        throw fail('data', 'a non-empty array of { high, low, close, first, lo, hi }')
    }
    let P = readInt(period, 'period', ...PERIOD)
    let W = readInt(scaleWindow, 'scaleWindow', ...scaleSpec(P))
    let items = []
    for (let d = 0; d < D.n; d++) {
        items.push(readFitItem(D.at(d), `data[${d}]`, P))
    }
    let none = () => fail('data', 'data with at least 1 usable bar in every slot of the period')
    //各格皆須有根, 故週期不可多於各序列之總根數(於配置各格之陣列之前檢, 極大之週期不配置)
    if (P > items.reduce((s, { lo, hi }) => s + hi - lo, 0)) {
        throw none()
    }

    let bins = Array.from({ length: P }, () => [])
    for (let item of items) {
        let { y } = relativeOf(item, W, P)
        for (let i = item.lo; i < item.hi; i++) {
            if (!Number.isNaN(y[i])) {
                bins[(item.first + i) % P].push(y[i])
            }
        }
    }
    if (bins.some((b) => b.length === 0)) {
        throw none()
    }
    let ms = bins.map((b) => winMean(b, 0, b.length - 1))
    let mm = ssSum(ms) / P
    //先減最大者再取指數(不溢位), 其後除以各格之平均即與定義相同
    let e = ms.map((m) => 2 * (m - mm))
    let top = e.reduce((s, x) => Math.max(s, x), -Infinity)
    let v = e.map((x) => Math.exp(x - top))
    let mean = ssSum(v) / P
    let shape = v.map((x) => x / mean)
    if (!shape.every((x) => x > 0)) {
        throw fail('data', 'data whose slots differ within the range a shape can represent')
    }
    let slotCounts = bins.map((b) => b.length)
    let count = slotCounts.reduce((s, c) => s + c, 0)
    return { period: P, scaleWindow: W, shape, count, slotCounts }
}


export default fitRhythm
