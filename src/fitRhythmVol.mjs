import { fail, readInt, readList, readOpt } from './core/check.mjs'
import { POS_INT, ROUNDING, readWindows, longestSpec, lnRatio } from './core/vol.mjs'
import { fitLnVars } from './core/line.mjs'
import { readFitItem, readRhythm, prepare, depthAt, factorsOf, paceAt, lnRowAt } from './core/rhythm.mjs'


/**
 * 以一段資料定知道日曆節奏之波動推估式：由近期之高低幅與「接下來是哪幾格」推估其後數根之波動尺度
 *
 * 只用收盤之fitVol不知道接下來是哪個時段；本函數以高低幅(Parkinson 1980之變異V = g² ÷ (4 ln 2)，g = ln(高 ÷ 低))量近期之波動，並以fitRhythm所定之形狀扣除與加回節奏(規則帳本E10)。
 * 第i根(只用第i根及其以前)：
 * ①明顯程度depth = 近depthWindow根(含當根)中有相對高低幅y(定義見fitRhythm)者，y對½ ln shape(其格)之最小平方斜率(含截距)；0為沒有節奏、1與定形狀之資料相同。有y者不足minDepth、窗內各格之形狀無差異(例：形狀全為1)者無值。
 * ②快慢f(s) = shape(s)^depth ÷ 各格之平均。
 * ③近期變異：windows之每個w為近w根「V ÷ 其格之f」之平均(皆以第i根當下之f除)；cycles之每個c為近c × period根V之平均(整數個週期，各格之數目相同，不除)。最長之cycles歷史不足而達minCycles個週期者，取現有之整數個週期；遇缺值自其後重新累計。
 * ④pace = 其後horizon根各格f之平均之平方根。
 * 定式：y = ln(向上最遠 + 向下最遠) − ln pace，向上最遠 = ln(其後horizon根之最高 ÷ 收_i)、向下最遠 = ln(收_i ÷ 其後horizon根之最低)，未越過收_i者為0；y對各近期變異之自然對數作含截距之最小平方(w-statistic之regMpLine)，次序為先windows後cycles。
 * 計入之根i：lo <= i且i + horizon < hi，收_i可用，上述各量皆可算，其後horizon根之高與低皆無缺值，兩個距離之和大於0。hi及其以後之資料不影響結果；lo以前之資料可供自變數使用。
 * 高低幅、漲跌與距離和之絕對值不大於2^-46者只是價格之捨入，視為0(規則帳本E9)。
 * 代入(estimateRhythmVol)所得為「每根之尺度」，不是漲跌之標準差(未校正為平均之變異，且量的是高低幅)：固定波動之合成隨機漫步上約為每根漲跌標準差之1.5倍。倍數須以fitExcursion用同一種尺度重新定，不可沿用estimateVol所定之倍數，也不可交給driftMove。
 * 限制：只說多遠，不說方向；相鄰各根之視窗與其後之根彼此重疊，count不是獨立樣本數；節奏會隨年代改變其明顯程度(故自估)，也可能改變形狀(須重定)；是否優於estimateVol須由呼叫端於時間上不重疊之資料比較。本套件不附任何係數。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-rhythm.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} data 輸入資料陣列(至少1個)，每個元素為{ high, low, close, first, lo, hi }，判準同fitRhythm；無效時拋錯並帶索引
 * @param {Object} rhythm 輸入fitRhythm之結果物件(可為經JSON往返者；只讀period、scaleWindow、shape)，無效時拋錯並帶索引
 * @param {Array} windows 輸入扣除節奏之各視窗之根數陣列(嚴格遞增之正整數，至少1個，數字字串可)，無效時拋錯並帶索引
 * @param {Array} cycles 輸入各視窗之週期數陣列(嚴格遞增之正整數，至少1個，數字字串可)，無效時拋錯並帶索引
 * @param {Integer} horizon 輸入其後之根數正整數(數字字串可)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；給了而非一般物件時拋錯；三個鍵皆為嚴格鍵(數字字串可；給了而無效時拋錯)
 * @param {Integer} [opt.depthWindow=最長之cycles × period] 輸入估明顯程度之視窗根數，大於1之整數，預設最長之cycles × period(與最長之近期變異同一段)
 * @param {Integer} [opt.minDepth=depthWindow之半] 輸入窗內有y之根之最少個數，2以上、不大於depthWindow之整數，預設depthWindow之半(進位，且至少2)
 * @param {Integer} [opt.minCycles=最長之cycles] 輸入最長之cycles之最少週期數，大於次長者、不大於最長者之整數，預設最長之cycles(即不足者不計)；給小於最長者時定式與代入皆以現有之週期數計，故定式中早期之根與其後之根於該欄平均之根數不同(合成資料：歷史充足時樣本外誤差相差0.5%以內；歷史短時只於代入縮短者反而遠差)
 * @returns {Object} 回傳{ rhythm, windows, cycles, horizon, depthWindow, minDepth, minCycles, base, coefs, count }：rhythm為{ period, scaleWindow, shape }、coefs依windows、cycles之次序、count為計入之根數；所含之數皆為有限數，可存為JSON後交給estimateRhythmVol。係數無從定出者拋錯：計入之根數不多於自變數之個數加1，或某自變數無變動、可由其餘者算得
 * @example
 *
 * let close = Array.from({ length: 200 }, (_, i) => 100 * Math.exp(0.02 * Math.sin(i / 3) * Math.sin(i * i)))
 * let high = close.map((c, i) => c * (1 + (i % 2 === 0 ? 0.02 : 0.005) * (2.5 + Math.sin(i * i + 1) + Math.sin(i / 9))))
 * let low = close.map((c, i) => c * (1 - (i % 2 === 0 ? 0.02 : 0.005) * (2.5 + Math.sin(i * i + 2) + Math.sin(i / 9))))
 * let data = [{ high, low, close, first: 0, lo: 0, hi: 200 }]
 * let model = fitRhythmVol(data, fitRhythm(data, 2, 10), [1], [2, 8], 3)
 * console.log(model.count, model.coefs.map((v) => v.toFixed(3)))
 * // => 179 [ '0.073', '0.256', '-0.034' ]
 *
 */
function fitRhythmVol(data, rhythm, windows, cycles, horizon, opt) {
    let D = readList(data, 'data')
    if (D.n < 1) {
        throw fail('data', 'a non-empty array of { high, low, close, first, lo, hi }')
    }
    let r = readRhythm(rhythm, 'rhythm')
    let ws = readWindows(windows, 'windows')
    let cs = readWindows(cycles, 'cycles')
    let h = readInt(horizon, 'horizon', ...POS_INT)
    let rd = readOpt('fitRhythmVol', opt)
    let longest = cs[cs.length - 1]
    let depthWindow = rd.strictInt('depthWindow', longest * r.period, { min: 2 }, 'an integer greater than 1')
    let minDepth = rd.strictInt('minDepth', Math.max(2, Math.ceil(depthWindow / 2)), { min: 2, max: depthWindow }, 'an integer greater than 1 and not greater than depthWindow')
    let minCycles = rd.strictInt('minCycles', longest, longestSpec(cs)[0], 'an integer greater than the second longest cycle (if any) and not greater than the longest cycle')
    let items = []
    for (let d = 0; d < D.n; d++) {
        items.push(readFitItem(D.at(d), `data[${d}]`, r.period))
    }
    let cfg = { windows: ws, cycles: cs, depthWindow, minDepth, minCycles }

    //可計之根合併為一份: xs[q] 為其自變數, ys[q] 為 ln(其後 h 根向上與向下最遠之和) − ln pace
    let xs = []
    let ys = []
    for (let item of items) {
        let { H, L, C, lo, hi } = item
        let p = prepare(item, r)
        //其後 h 根(第 i + 1 ~ i + h 根)須在終點之前
        for (let i = lo; i + h < hi; i++) {
            //top、bot, 現價與其後 h 根之最高、最低(未越過現價者為現價, 即距離 0); 缺值 NaN 由 Math.max、Math.min 傳出
            let top = C[i]
            let bot = C[i]
            for (let j = i + 1; j <= i + h; j++) {
                top = Math.max(top, H[j])
                bot = Math.min(bot, L[j])
            }
            let reach = lnRatio(top, C[i]) + lnRatio(C[i], bot)
            if (!(reach > ROUNDING)) {
                continue
            }
            let depth = depthAt(p, i, cfg)
            if (Number.isNaN(depth)) {
                continue
            }
            let f = factorsOf(p, depth)
            let row = lnRowAt(p, f, i, cfg)
            let y = Math.log(reach) - Math.log(paceAt(p, f, i, h))
            if (row !== null && Number.isFinite(y)) {
                xs.push(row)
                ys.push(y)
            }
        }
    }
    let count = ys.length
    if (count <= ws.length + cs.length + 1) {
        throw fail('data', 'data with more usable bars than the number of windows and cycles plus 1')
    }
    let line = fitLnVars(xs, ys)
    if (line === null) {
        throw fail('data', 'data whose variances over the windows and cycles vary and are not proportional to each other')
    }
    let { base, coefs } = line
    return { rhythm: r, windows: ws, cycles: cs, horizon: h, depthWindow, minDepth, minCycles, base, coefs, count }
}


export default fitRhythmVol
