import { fail, readObj, readNums, readPositives, readDirs, readInt, readOpt, strictArr, missingPrefix } from './core/check.mjs'
import { winMean } from './core/num.mjs'


//DESC_DIR, opt.direction 之描述
let DESC_DIR = 'an array of -1, 0, 1 or missing values with the same length as bars'


/**
 * 計算其後之價格碰觸
 *
 * 波動單位σ_i = 各根之「(高 − 低) ÷ 該根之收」之近W根(含當根)平均；up_i = 其後H根中「高 >= 收_i × (1 + σ_i)」之根數 ÷ H；down_i = 其後H根中「低 <= 收_i × (1 − σ_i)」之根數 ÷ H；
 * net_i = (上之根數 − 下之根數) ÷ H；給opt.direction時net_i = (方向_i × (上 − 下)) ÷ H(順 − 逆；方向為0或缺值者NaN；規則帳本G3)。
 * σ不可算(視窗不足或含缺值)或為0(視窗內各根高 = 低)、其後不足H根、或用到之值有缺值者，該根之up、down、net皆為NaN。
 * σ以各視窗之值直接平均(以2之冪縮放後補償加總，不以全段之前綴和相減；量級懸殊之值不吃掉小值，審計F21②)，只用當根及其以前；up、down、net用其後之根(目標)。比較時宜減去全部之根之同一量(見w-statistic之shiftMeanDiff)。
 * 觸及以「(高 − 收_i) ÷ 收_i >= σ_i」、「(收_i − 低) ÷ 收_i >= σ_i」判定(與上式數學上相同，與σ同為比值，捨入較少；σ極小時1 + σ會捨去σ)。高 − 低溢位而比值有限者以半值計算。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-target.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} bars 輸入{ high, low, close }物件(三條等長之陣列；非有效數字視為缺值；收之有效數字須 > 0；高與低皆有效之根須高 >= 低)，無效時拋錯並帶索引
 * @param {Integer} horizon 輸入H正整數(數字字串可)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.volWindow=42] 輸入波動單位之視窗根數正整數(調校值，非預期者改用預設)，預設42
 * @param {Array} [opt.direction] 輸入各根之方向陣列(與bars等長；有效數字須為−1、0或1，非有效數字視為缺值；決定net之口徑之嚴格鍵，給了而無效即拋錯)，預設不給
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Object} 回傳{ up, down, net, sigma }(皆為陣列)
 * @example
 *
 * let r = touchBalance({ close: [64, 64, 64], high: [65, 66, 64.5], low: [63, 62, 63.5] }, 1, { volWindow: 1 })
 * console.log(r.up, r.down, r.net)
 * // => [ 1, 0, NaN ] [ 1, 0, NaN ] [ 0, 0, NaN ]
 *
 */
function touchBalance(bars, horizon, opt) {
    let get = readObj(bars, 'bars', 'an object { high, low, close }')
    let H = readNums(get('high'), 'bars.high')
    let L = readNums(get('low'), 'bars.low')
    let C = readPositives(get('close'), 'bars.close')
    if (!(H.length === L.length && L.length === C.length)) {
        throw fail('bars', 'an object { high, low, close } of arrays with the same length')
    }
    for (let i = 0; i < H.length; i++) {
        if (H[i] < L[i]) {
            throw fail(`bars.high[${i}]`, `greater than or equal to bars.low[${i}]`)
        }
    }
    let hz = readInt(horizon, 'horizon', { min: 1 }, 'a positive integer')
    let n = C.length
    let rd = readOpt('touchBalance', opt)
    //嚴格鍵先讀(無效即拋錯, 不先發調校值之警告)
    let dirs = strictArr(rd, 'direction', readDirs, DESC_DIR)
    if (dirs !== null && dirs.length !== n) {
        throw fail('opt.direction', DESC_DIR)
    }
    let W = rd.int('volWindow', 42, { min: 1 }, 'a positive integer')
    //σ: 各根之 (高 − 低) ÷ 收, 逐窗平均; 高 − 低 溢位而比值有限者以半值計算(外審 2026-12-03 指出); 仍非有限者(缺值、比值本身溢位)由 missingPrefix 計為缺值, 含之視窗為 NaN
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
    let up = new Array(n).fill(NaN)
    let down = new Array(n).fill(NaN)
    let net = new Array(n).fill(NaN)
    for (let i = 0; i + hz <= n - 1; i++) {
        let sg = sigma[i]
        if (!(Number.isFinite(sg) && sg > 0) || !Number.isFinite(C[i])) {
            continue
        }
        let u = 0
        let d = 0
        let bad = false
        for (let j = 1; j <= hz; j++) {
            if (!Number.isFinite(H[i + j]) || !Number.isFinite(L[i + j])) {
                bad = true
                break
            }
            //「高 >= 收 × (1 + σ)」以「(高 − 收) ÷ 收 >= σ」判定(數學上相同, 與 σ 同為比值; 1 + σ 會捨去 σ 之低位, σ 極小時整個被吃掉;
            //外審 2026-12-03 指出; 近界之隨機案以精確有理數比對誤判 13113 → 48 / 20 萬, 單根之整數界 2 萬判定漏判 1574 → 0)
            if ((H[i + j] - C[i]) / C[i] >= sg) {
                u++
            }
            if ((C[i] - L[i + j]) / C[i] >= sg) {
                d++
            }
        }
        if (bad) {
            continue
        }
        up[i] = u / hz
        down[i] = d / hz
        if (dirs === null) {
            net[i] = (u - d) / hz
        }
        else if (dirs[i] === 1 || dirs[i] === -1) {
            let v = dirs[i] * (u - d) / hz
            net[i] = v === 0 ? 0 : v
        }
    }
    return { up, down, net, sigma }
}


export default touchBalance
