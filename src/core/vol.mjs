import { fail, toNum, readObj, readArr, readIntsIn, readInt, readNum } from './check.mjs'
import { winMean } from './num.mjs'


//內部共用(不對外匯出): 波動之推估(fitVol、estimateVol 共用之自變數與視窗、模型之讀取; 規則帳本 E4、E5)


//POS_INT, 視窗、期數之範圍與描述
let POS_INT = [{ min: 1 }, 'a positive integer']


//readWindows, 各視窗之根數: 嚴格遞增之正整數, 至少 1 個(fitVol 之 windows 與模型、pairLead 之 leads 與 places 同一判準; 下限不為 1 者另給 spec)
let readWindows = (v, name, spec = POS_INT) => {
    let ws = readIntsIn(v, name, ...spec)
    if (ws.length < 1) {
        throw fail(name, 'a non-empty array')
    }
    for (let k = 1; k < ws.length; k++) {
        if (!(ws[k] > ws[k - 1])) {
            throw fail(`${name}[${k}]`, 'greater than the previous element')
        }
    }
    return ws
}


//longestSpec, 最長之視窗之最少根數(minLongest)之範圍與描述: 大於次長之視窗(使其恆為最長)、不大於最長之視窗
let longestSpec = (ws) => {
    let last = ws.length - 1
    return [{ min: last > 0 ? ws[last - 1] + 1 : 1, max: ws[last] }, 'an integer greater than the second longest window (if any) and not greater than the longest window']
}


//lnRatio, ln(a ÷ b)(a、b 為正數或 NaN; fitExcursion 之距離亦用): 兩者相近時以 log1p 計, 不因相減失精度; 比值溢位或下溢為 0 者取對數之差
let lnRatio = (a, b) => {
    let q = a / b
    return q > 0.5 && q < 2 ? Math.log1p((a - b) / b) : Math.log(a) - Math.log(b)
}


//ROUNDING, 對數漲跌、高低幅、距離和之絕對值不大於此者只是收盤、高、低之捨入(相對約 2^-52; 留 64 倍, 同 core/line 之係數檢查), 視為 0
//  量測(合成資料, 價位 1e-6 ～ 1e9): 常數價之 ±32 個最末位以內之抖動全部歸 0; 非平盤之漲跌被歸 0 之比例, 每根波動 1e-12 者 1.3%、1e-11 者 0.1%、1e-10 以上者低於 0.05%
let ROUNDING = 2 ** -46


//squaresOf, 收盤(正數或 NaN)⇒ { sq, run }: sq 為各根對數漲跌之平方(只差捨入之漲跌記為 0; 前一根或當根為缺值者 NaN), run 為至該根止連續可算之漲跌根數(遇缺值自 0 重計)
//  全為捨入之視窗若得非 0 之尺度, 以之推估、標準化或取對數即把捨入當成漲跌
let squaresOf = (close) => {
    let sq = new Array(close.length).fill(NaN)
    let run = new Array(close.length).fill(0)
    for (let i = 1; i < close.length; i++) {
        let u = lnRatio(close[i], close[i - 1])
        if (!Number.isNaN(u)) {
            sq[i] = Math.abs(u) <= ROUNDING ? 0 : u * u
            run[i] = run[i - 1] + 1
        }
    }
    return { sq, run }
}


//lnVarOf, 至第 i 根止近 w 根之平均變異之自然對數: 不足 w 根、漲跌全為 0 者 NaN
let lnVarOf = ({ sq, run }, i, w) => {
    let v = run[i] >= w ? winMean(sq, i - w + 1, i) : 0
    return v > 0 ? Math.log(v) : NaN
}


//lnVarsOf, 第 i 根之自變數(次序同 ws): 最長之視窗不足時改取現有之根數(至少 minLongest); 任一不可算者回 null
let lnVarsOf = (s, i, ws, minLongest) => {
    let last = ws.length - 1
    let row = []
    for (let k = 0; k <= last; k++) {
        let w = k === last && s.run[i] >= minLongest ? Math.min(ws[k], s.run[i]) : ws[k]
        let x = lnVarOf(s, i, w)
        if (Number.isNaN(x)) {
            return null
        }
        row.push(x)
    }
    return row
}


//readVolModel, fitVol 之結果(可為經 JSON 往返者) ⇒ { windows, minLongest, base, coefs }(皆為副本; 其餘欄不讀)
let readVolModel = (model) => {
    let get = readObj(model, 'model', 'an object { windows, minLongest, base, coefs } (the result of fitVol)')
    let windows = readWindows(get('windows'), 'model.windows')
    let minLongest = readInt(get('minLongest'), 'model.minLongest', ...longestSpec(windows))
    let base = readNum(get('base'), 'model.base', {}, 'a valid number')
    let coefs = readArr(get('coefs'), 'model.coefs', (u, k) => {
        let c = toNum(u)
        if (Number.isNaN(c)) {
            throw fail(`model.coefs[${k}]`, 'a valid number')
        }
        return c
    })
    if (coefs.length !== windows.length) {
        throw fail('model.coefs', 'an array with one element per window')
    }
    return { windows, minLongest, base, coefs }
}


export {
    POS_INT,
    readWindows,
    longestSpec,
    lnRatio,
    ROUNDING,
    squaresOf,
    lnVarOf,
    lnVarsOf,
    readVolModel
}
