import { fail, toNum, readArr, readObj, readInt, readNum } from './core/check.mjs'
import { POS_INT, readWindows, longestSpec } from './core/vol.mjs'
import { readSeries, readRhythm, prepare, depthAt, factorsOf, paceAt, lnRowAt } from './core/rhythm.mjs'


//readModel, fitRhythmVol 之結果(可為經 JSON 往返者) ⇒ 副本(count 不讀)
let readModel = (model) => {
    let get = readObj(model, 'model', 'an object { rhythm, windows, cycles, horizon, depthWindow, minDepth, minCycles, base, coefs } (the result of fitRhythmVol)')
    let rhythm = readRhythm(get('rhythm'), 'model.rhythm')
    let windows = readWindows(get('windows'), 'model.windows')
    let cycles = readWindows(get('cycles'), 'model.cycles')
    let horizon = readInt(get('horizon'), 'model.horizon', ...POS_INT)
    let depthWindow = readInt(get('depthWindow'), 'model.depthWindow', { min: 2 }, 'an integer greater than 1')
    let minDepth = readInt(get('minDepth'), 'model.minDepth', { min: 2, max: depthWindow }, 'an integer greater than 1 and not greater than depthWindow')
    let minCycles = readInt(get('minCycles'), 'model.minCycles', longestSpec(cycles)[0], 'an integer greater than the second longest cycle (if any) and not greater than the longest cycle')
    let base = readNum(get('base'), 'model.base', {}, 'a valid number')
    let coefs = readArr(get('coefs'), 'model.coefs', (u, k) => {
        let c = toNum(u)
        if (Number.isNaN(c)) {
            throw fail(`model.coefs[${k}]`, 'a valid number')
        }
        return c
    })
    if (coefs.length !== windows.length + cycles.length) {
        throw fail('model.coefs', 'an array with one element per window and per cycle')
    }
    return { rhythm, windows, cycles, horizon, depthWindow, minDepth, minCycles, base, coefs }
}


/**
 * 由高低收推估各根其後之波動尺度(代入fitRhythmVol所定之式)
 *
 * 第i根之vol = e^(base + Σ coefs[k] × ln 近期變異k) × pace ÷ √horizon；明顯程度depth、近期變異、pace之定義與口徑同fitRhythmVol(規則帳本E11)，只用第i根及其以前之高、低、收。
 * vol為其後model.horizon根之「每根之尺度」，可直接交給fitExcursion定倍數、estimateExcursion換算距離；它不是漲跌之標準差(固定波動之合成隨機漫步上約為標準差之1.5倍)，倍數須以同一種尺度定，不可沿用estimateVol所定之倍數，也不可交給driftMove。
 * 下列之根vol為NaN：depth無值、某近期變異為0或所需之根有缺值、歷史不足、結果超出浮點範圍。depth、pace只需明顯程度可估即有值(與近期變異是否可算無關)。
 * 序列之根之時間尺度、格之劃分須同定式時。限制(不含方向、節奏之改變)見fitRhythmVol。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-rhythm.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} model 輸入fitRhythmVol之結果物件(可為經JSON往返者；count不讀)，無效時拋錯並帶索引
 * @param {Object} bars 輸入{ high, low, close, first }：high、low、close為等長之陣列(價格之有效數字須 > 0、高與低皆有效之根須高 >= 低，非有效數字視為缺值；各根須連續，缺根以缺值列表示)、first第0根之格(0 ~ period − 1之整數)；無效時拋錯並帶索引
 * @returns {Object} 回傳{ vol, depth, pace }，皆為長度同close之陣列，不可算之根為NaN
 * @example
 *
 * let rhythm = { period: 2, scaleWindow: 2, shape: [1.6, 0.4] }
 * let model = { rhythm, windows: [1], cycles: [1], horizon: 1, depthWindow: 4, minDepth: 2, minCycles: 1, base: 0, coefs: [0.25, 0.25] }
 * let close = [100, 101, 100, 101, 100, 101]
 * let high = close.map((c, i) => c * (i % 2 === 0 ? 1.04 : 1.02))
 * let low = close.map((c, i) => c / (i % 2 === 0 ? 1.04 : 1.02))
 * let r = estimateRhythmVol(model, { high, low, close, first: 0 })
 * console.log(r.depth.map((v) => v.toFixed(3)), r.vol.map((v) => v.toFixed(4)))
 * // => [ 'NaN', 'NaN', 'NaN', 'NaN', '0.986', '0.986' ] [ 'NaN', 'NaN', 'NaN', 'NaN', '0.0238', '0.0471' ]
 *
 */
function estimateRhythmVol(model, bars) {
    let m = readModel(model)
    let get = readObj(bars, 'bars', 'an object { high, low, close, first }')
    let p = prepare(readSeries(get, 'bars', m.rhythm.period), m.rhythm)
    let n = p.y.length
    let vol = new Array(n).fill(NaN)
    let depth = new Array(n).fill(NaN)
    let pace = new Array(n).fill(NaN)
    for (let i = 0; i < n; i++) {
        let d = depthAt(p, i, m)
        if (!Number.isFinite(d)) {
            continue
        }
        let f = factorsOf(p, d)
        let q = paceAt(p, f, i, m.horizon)
        depth[i] = d
        pace[i] = q
        let row = lnRowAt(p, f, i, m)
        if (row === null) {
            continue
        }
        let v = Math.exp(row.reduce((s, x, k) => s + m.coefs[k] * x, m.base)) * q / Math.sqrt(m.horizon)
        //超出浮點範圍者不可算
        if (v > 0 && v < Infinity) {
            vol[i] = v
        }
    }
    return { vol, depth, pace }
}


export default estimateRhythmVol
