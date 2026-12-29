import { fail, readObj, readNums, readPositives, missingPrefix } from './check.mjs'
import { winMean } from './num.mjs'


//內部共用(不對外匯出): { high, low, close } 之檢測與波動單位 σ(touchBalance、touchFirst 共用之核心; 規則帳本 G3、G4)


//checkHighLow, 高與低皆有效之根須高 >= 低(兩者等長; nm 為其所屬物件之名稱, 訊息帶索引; readBars、fitExcursion 共用)
let checkHighLow = (H, L, nm) => {
    for (let i = 0; i < H.length; i++) {
        if (H[i] < L[i]) {
            throw fail(`${nm}.high[${i}]`, `greater than or equal to ${nm}.low[${i}]`)
        }
    }
}


//readBars, 檢測 { high, low, close }(三條等長之陣列; 非有效數字為缺值 NaN; 收之有效數字須 > 0; 高與低皆有效之根須高 >= 低; 訊息帶索引) ⇒ { H, L, C }(一般陣列之副本)
let readBars = (bars) => {
    let get = readObj(bars, 'bars', 'an object { high, low, close }')
    let H = readNums(get('high'), 'bars.high')
    let L = readNums(get('low'), 'bars.low')
    let C = readPositives(get('close'), 'bars.close')
    if (!(H.length === L.length && L.length === C.length)) {
        throw fail('bars', 'an object { high, low, close } of arrays with the same length')
    }
    checkHighLow(H, L, 'bars')
    return { H, L, C }
}


//sigmaOf, 波動單位 σ(各根之 (高 − 低) ÷ 收 之近 W 根(含當根)平均; 視窗不足或含缺值者 NaN)
//  (高 − 低) ÷ 收: 高 − 低 溢位而比值有限者以半值計算(外審 2026-12-03 指出); 仍非有限者(缺值、比值本身溢位)由 missingPrefix 計為缺值, 含之視窗為 NaN
//  σ 以各視窗之值直接平均(以 2 之冪縮放後補償加總, 不以全段之前綴和相減; 量級懸殊之值不吃掉小值, 審計 F21②)
let sigmaOf = (H, L, C, W) => {
    let n = C.length
    let x = new Array(n)
    for (let i = 0; i < n; i++) {
        let span = H[i] - L[i]
        x[i] = span === Infinity ? (H[i] / 2 - L[i] / 2) / (C[i] / 2) : span / C[i]
    }
    let pb = missingPrefix(x)
    let sigma = new Array(n).fill(NaN)
    for (let i = W - 1; i < n; i++) {
        if (pb[i + 1] - pb[i - W + 1] === 0) {
            sigma[i] = winMean(x, i - W + 1, i)
        }
    }
    return sigma
}


export {
    checkHighLow,
    readBars,
    sigmaOf
}
