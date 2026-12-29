import { fail, readArr, toNum, readNums, readFlags, readObj, readOpt, strictNum } from './core/check.mjs'


//readPrices, 價格之序列: 元素須為有限且 > 0 之數(數字字串可; 缺值不可, 規則帳本 R2 之有界例外), 否則拋錯並帶索引
let readPrices = (v, name) => readArr(v, name, (x, i) => {
    let u = toNum(x)
    if (u > 0) {
        return u
    }
    throw fail(`${name}[${i}]`, 'a positive number')
})


//readVols, 量之序列(值域類; 規則帳本 C1): 非有效數字為缺值 NaN, 有效數字須 >= 0, 否則拋錯並帶索引
let readVols = (v, name) => {
    let a = readNums(v, name)
    for (let i = 0; i < a.length; i++) {
        if (a[i] < 0) {
            throw fail(`${name}[${i}]`, 'a non-negative number or a missing value')
        }
    }
    return a
}


//given, 選填欄是否給了(undefined、null 為未給)
let given = (v) => v !== undefined && v !== null


//positive, 重建後之價格須為有限正數(量級極端而溢位或下溢者拋錯)
let positive = (v) => {
    if (!(v > 0 && v < Infinity)) {
        throw fail('bars', 'a path that stays finite and positive after resampling')
    }
    return v
}


//NORMAL_MIN, 最小之正規數
let NORMAL_MIN = 2.2250738585072014e-308


//isNormal, 皆為正規數範圍之正數: 中間量超出此範圍(溢位、下溢、次正規)者直接相乘會失精度或誤得 0、Infinity
let isNormal = (...vs) => vs.every((v) => v >= NORMAL_MIN && v < Infinity)


/**
 * 保漂移之正負號重抽(價格序列之對照)
 *
 * 旗標為1之根(第1根起)，其對數報酬r改為2μ − r(對μ鏡射；μ為全段每根之平均對數報酬或opt.mu)，開、高、低、收一併對前一根之收鏡射(新高 = 鏡射之低、新低 = 鏡射之高，高 >= 低恆成立)，旗標為0之根保持原報酬(其開高低收對前一根之收之相對位置不變)；第0根不變，不論其旗標。
 * 有給成交量與主動買量者：反號之根之主動買量改為「成交量 − 主動買量」(買賣方互換)，成交量一律不變；任一為缺值者該根反號後之主動買量為缺值。旗標全為0 ⇒ 恆等(逐位相同)；旗標全為1且μ取預設 ⇒ 每根報酬為2μ − r，首尾之總漲跌不變。
 * 各根以機率1/2獨立反號時，每根報酬之期望 = μ(μ取預設時漂移保留)，各根偏離漂移之方向與其前後之關係被打亂(各根偏離之幅度、成交量及兩者之關係保留)：作為「方向無訊號之合成資料」，與循環位移(w-statistic之makeShifts)互補(循環位移保留各量之內部結構、只錯開其與目標之對位；本函數保留漂移與各根內之幅度、重抽各根之方向)。旗標由呼叫端給定(本函數不產生亂數)；多個標的共用同一份旗標時，同一時刻同時反號。
 * 計算：反號之根之新價 = 前一根之新收 × (e^(2μ) × (前一根之舊收 ÷ 該價))，依此次序相乘(不先乘出兩個價格之積，量級 1e300 級亦不溢位)；未反號之根之新價 = 最近一次反號之根之新收 × (該價 ÷ 該根之舊收)。任一中間量超出正規數範圍(溢位、下溢、次正規)時改於對數上計算，只有重建後之價格本身不是有限正數時才拋錯。各根最後以比較確保高 >= 低(兩者極接近時，捨入可使先後對調)。累積之相對誤差約 根數 × 機器精度(量級極端而改於對數上計算者約 |ln 價| × 機器精度)。輸入不被改動，回傳新陣列。
 * 預設之μ以整段資料計算(用到當根之後之資料)，結果只作對照用之合成序列，不可作即時之特徵。
 * 價格欄(開高低收)不收缺值(與本套件「數值序列之非有效數字為缺值」之慣例不同；規則帳本R2)：重抽之路徑以前一根之收遞推，且反號時高低互換，缺值之路徑無定義。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-flip.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} bars 輸入{ open, high, low, close }物件(四條等長之陣列，元素須為有限正數，數字字串可，缺值不可；高 >= 低)，可另給volume與takerBuy(等長；非有效數字視為缺值，有效數字須 >= 0；主動買量不得大於成交量；給takerBuy時須給volume)，無效時拋錯並帶索引
 * @param {Array} flags 輸入各根之反號旗標(0或1，數字字串可，與bars同長；第0根之旗標不使用)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；opt.mu為決定漂移之嚴格鍵，給了而無效即拋錯(opt給了而非一般物件亦拋錯)
 * @param {Number} [opt.mu] 輸入對數報酬之鏡射中心(每根之平均對數報酬；給了須有限且e^(2μ)為有限正數)，預設 (ln 末根之收 − ln 首根之收) ÷ (根數 − 1)(根數 <= 1 時0)
 * @returns {Object} 回傳{ open, high, low, close }(皆為新陣列)，有給volume者含volume，有給takerBuy者含takerBuy
 * @example
 *
 * let bars = { open: [100, 101, 102], high: [102, 103, 104], low: [99, 100, 101], close: [101, 102, 103], volume: [10, 10, 10], takerBuy: [4, 4, 4] }
 * let r = flipBars(bars, [0, 1, 0], { mu: 0 })
 * console.log(r.close.map((v) => Number(v.toFixed(4))), r.takerBuy)
 * // => [ 101, 100.0098, 100.9903 ] [ 4, 6, 4 ]
 *
 */
function flipBars(bars, flags, opt) {
    let get = readObj(bars, 'bars', 'an object { open, high, low, close }')
    let O = readPrices(get('open'), 'bars.open')
    let Hh = readPrices(get('high'), 'bars.high')
    let L = readPrices(get('low'), 'bars.low')
    let C = readPrices(get('close'), 'bars.close')
    let n = C.length
    if (!(O.length === n && Hh.length === n && L.length === n)) {
        throw fail('bars', 'an object { open, high, low, close } of arrays with the same length')
    }
    for (let i = 0; i < n; i++) {
        if (Hh[i] < L[i]) {
            throw fail(`bars.high[${i}]`, `greater than or equal to bars.low[${i}]`)
        }
    }
    let vRaw = get('volume')
    let tRaw = get('takerBuy')
    let V = null
    let TB = null
    if (given(tRaw) && !given(vRaw)) {
        throw fail('bars.volume', 'given together with bars.takerBuy')
    }
    if (given(vRaw)) {
        V = readVols(vRaw, 'bars.volume')
        if (V.length !== n) {
            throw fail('bars.volume', 'an array with the same length as bars.close')
        }
    }
    if (given(tRaw)) {
        TB = readVols(tRaw, 'bars.takerBuy')
        if (TB.length !== n) {
            throw fail('bars.takerBuy', 'an array with the same length as bars.close')
        }
        for (let i = 0; i < n; i++) {
            //任一為缺值(NaN)者比較為 false, 不拒
            if (TB[i] > V[i]) {
                throw fail(`bars.takerBuy[${i}]`, `less than or equal to bars.volume[${i}]`)
            }
        }
    }
    let F = readFlags(flags, 'flags')
    if (F.length !== n) {
        throw fail('flags', 'an array with the same length as bars.close')
    }
    let rd = readOpt('flipBars', opt)
    let muOpt = strictNum(rd, 'mu', null, {}, 'a finite number')
    let mu = muOpt
    if (mu === null) {
        mu = n > 1 ? (Math.log(C[n - 1]) - Math.log(C[0])) / (n - 1) : 0
    }
    let g = Math.exp(2 * mu)
    //只檢呼叫端給的 mu; 由資料推出之 mu 不另限制(重建後之價格本身非有限正數才拋錯)
    if (muOpt !== null && !(g > 0 && g < Infinity)) {
        throw fail('opt.mu', 'a number whose exp(2 * mu) is finite and positive')
    }
    let On = new Array(n)
    let Hn = new Array(n)
    let Ln = new Array(n)
    let Cn = new Array(n)
    let TBn = TB === null ? null : TB.slice()
    if (n > 0) {
        On[0] = O[0]
        Hn[0] = Hh[0]
        Ln[0] = L[0]
        Cn[0] = C[0]
    }
    //bNew、bOld: 最近一次反號之根之新收與舊收(尚未反號時皆 1); 其後未反號之根以之換算, 保持對前一根之收之相對位置。
    //中間量超出正規數範圍者改於對數上計算(重建後之價格仍可能為有限正數)
    let bNew = 1
    let bOld = 1
    let keep = (x) => {
        //新舊收相同(含尚未反號)為恆等
        if (bNew === bOld) {
            return x
        }
        let q = x / bOld
        return positive(isNormal(q) ? bNew * q : Math.exp(Math.log(bNew) + (Math.log(x) - Math.log(bOld))))
    }
    for (let t = 1; t < n; t++) {
        if (F[t] === 1) {
            let pc = C[t - 1]
            let c1 = Cn[t - 1]
            //鏡射: 新價 = 前一根之新收 × e^(2μ) × (前一根之舊收 ÷ 該價); 高、低互換
            let m = (x) => {
                let q = pc / x
                let f = g * q
                return positive(isNormal(g, q, f) ? c1 * f : Math.exp(Math.log(c1) + 2 * mu + (Math.log(pc) - Math.log(x))))
            }
            On[t] = m(O[t])
            Hn[t] = m(L[t])
            Ln[t] = m(Hh[t])
            Cn[t] = m(C[t])
            bNew = Cn[t]
            bOld = C[t]
            if (TBn !== null) {
                TBn[t] = V[t] - TB[t]
            }
        }
        else {
            On[t] = keep(O[t])
            Hn[t] = keep(Hh[t])
            Ln[t] = keep(L[t])
            Cn[t] = keep(C[t])
        }
        //高、低各自計算: 兩者極接近而分屬直接相乘與對數兩種算法時, 捨入可使高略小於低, 以明確比較對調
        if (Hn[t] < Ln[t]) {
            [Hn[t], Ln[t]] = [Ln[t], Hn[t]]
        }
    }
    let out = { open: On, high: Hn, low: Ln, close: Cn }
    if (V !== null) {
        out.volume = V.slice()
    }
    if (TBn !== null) {
        out.takerBuy = TBn
    }
    return out
}


export default flipBars
