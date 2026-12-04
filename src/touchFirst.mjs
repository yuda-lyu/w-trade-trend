import { readInt, readOpt } from './core/check.mjs'
import { readBars, sigmaOf } from './core/bars.mjs'


/**
 * 計算其後之價格先觸及哪一側(短期目標)
 *
 * 波動單位σ_i與touchBalance同源(共用核心：各根之「(高 − 低) ÷ 該根之收」之近W根(含當根)平均；規則帳本G4)。
 * 其後第1至H根依序掃描：先有「(高 − 收_i) ÷ 收_i >= σ_i」者為1(先觸及上方)，先有「(收_i − 低) ÷ 收_i >= σ_i」者為0(先觸及下方)，找到即止；含等號。
 * 同一根之高與低兩者皆觸及(根內先後不可知)、其後H根皆未觸及、σ不可算(視窗不足或含缺值)或為0、收_i為缺值、其後不足H根(i + H > n − 1；即使較早已觸及亦然，使可算之根不隨資料之終點而變)、或掃描至觸及前遇高或低為缺值者，該根為NaN。已觸及之後之根不影響結果(其缺值不使結果為NaN；輸入仍於入口整段檢測)；同一根一側已觸及而另一側缺值者亦為NaN(另一側是否觸及不可知)。
 * 與touchBalance(計其後H根中觸及之根數，不計先後)之差異：本函數看「先後」，僅回1、0、NaN；兩者之目標不同，不得互代(例：先上後下與先下後上，touchBalance之net同為0)。
 * σ只用當根及其以前；結果用其後之根(目標)，不可進入即時之條件。比較時宜減去全部之根之同一量(見w-statistic之shiftMeanDiff)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-touchFirst.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} bars 輸入{ high, low, close }物件(三條等長之陣列；非有效數字視為缺值；收之有效數字須 > 0；高與低皆有效之根須高 >= 低)，無效時拋錯並帶索引
 * @param {Integer} horizon 輸入H正整數(數字字串可)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.volWindow=42] 輸入波動單位之視窗根數正整數(調校值，非預期者改用預設)，預設42
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Array} 回傳各根之1(先觸及上方)、0(先觸及下方)或NaN(不可算)之陣列
 * @example
 *
 * let r = touchFirst({ close: [100, 100, 100, 100], high: [101, 101, 102.5, 100], low: [99, 99, 99.5, 97] }, 2, { volWindow: 2 })
 * console.log(r)
 * // => [ NaN, 1, NaN, NaN ]
 *
 */
function touchFirst(bars, horizon, opt) {
    let { H, L, C } = readBars(bars)
    let hz = readInt(horizon, 'horizon', { min: 1 }, 'a positive integer')
    let n = C.length
    let rd = readOpt('touchFirst', opt)
    let W = rd.int('volWindow', 42, { min: 1 }, 'a positive integer')
    let sigma = sigmaOf(H, L, C, W)
    let out = new Array(n).fill(NaN)
    for (let i = 0; i + hz <= n - 1; i++) {
        let sg = sigma[i]
        //σ 有限即含收_i 有限(σ_i 之視窗含第 i 根; 收為缺值則該根之 (高 − 低) ÷ 收 為缺值)
        if (!(Number.isFinite(sg) && sg > 0)) {
            continue
        }
        for (let j = 1; j <= hz; j++) {
            let h = H[i + j]
            let l = L[i + j]
            //觸及前遇缺值: 先後不可知, NaN
            if (!Number.isFinite(h) || !Number.isFinite(l)) {
                break
            }
            //觸及以「(高 − 收) ÷ 收 >= σ」判定(同 touchBalance; 不以 收 × (1 + σ) 計, σ 極小時 1 + σ 會捨去 σ)
            let up = (h - C[i]) / C[i] >= sg
            let dn = (C[i] - l) / C[i] >= sg
            if (up || dn) {
                out[i] = up && dn ? NaN : (up ? 1 : 0)
                break
            }
        }
    }
    return out
}


export default touchFirst
