import { fail, readInt, readDirs, readPositives, readOpt, strictArr } from './core/check.mjs'
import { readBars } from './core/bars.mjs'
import { readMultiples, DESC_ASC } from './core/move.mjs'


/**
 * 計算給定方向與止損距離時，其後之價格先達各倍數之止損距離或先碰止損(方向加幅度之目標)
 *
 * 於第i根之收盤，方向為side_i(1看漲、−1看跌)、止損距離為stop_i(對收盤之比例，例如0.05為5%)。其後第1至H根依序掃描(規則帳本G6)，每根先看不利之一側：「不利距離 ÷ 收_i >= stop_i」者為碰止損，其時尚未達到之各倍數皆記−1；否則「有利距離 ÷ 收_i >= m × stop_i」之各倍數m記1。皆含等號。
 * 同一根兩側皆觸及者(根內先後不可知)以碰止損計(保守；touchFirst於此為NaN)。掃描完H根兩者皆無者為期滿，記0。
 * 結果reward以止損距離為單位：達到為m、碰止損為−1、期滿為side_i × (收_(i+H) − 收_i) ÷ 收_i ÷ stop_i。未計成本，亦不計跳空越過止損價之額外損失(此時實際之損失大於1倍)。
 * m × stop_i溢位或下溢為0者，該倍數之三個量為NaN，其餘倍數照給。
 * 不可算者三個量皆為NaN：side為0或缺值、stop或收為缺值、其後不足H根(i + H > n − 1；即使較早已觸及亦然，使可算之根不隨資料之終點而變)、判定前遇高或低為缺值(只有其時尚未判定之倍數)、期滿而第H根之收為缺值。
 * 距離為對收盤之比例，故漲跌之對稱為算術者(以收_i為中心，價格p對應2 × 收_i − p)，不是比值者(收_i² ÷ p)。倍數皆 >= 1時，同一根之兩個方向不會同時為1；倍數 < 1者可以(先後達到兩側之小目標而皆未碰止損)。
 * side與stop須只用當根及其以前之資料(由呼叫端負責)；結果用其後之根(目標)，不可進入即時之條件。期限重疊之各根，其結果彼此相關，不是獨立之樣本。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-touchReward.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} bars 輸入{ high, low, close }物件(三條等長之陣列；非有效數字視為缺值；收之有效數字須 > 0；高與低皆有效之根須高 >= 低)，無效時拋錯並帶索引
 * @param {Array} side 輸入各根之方向陣列(−1、0、1，非有效數字視為缺值；與bars等長)，無效時拋錯並帶索引
 * @param {Array} stop 輸入各根之止損距離陣列(對收盤之比例；有效數字須 > 0，非有效數字視為缺值；與bars等長)，無效時拋錯並帶索引
 * @param {Integer} horizon 輸入H正整數(數字字串可)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；給了而非一般物件時拋錯
 * @param {Array} [opt.multiples=[1,2,3]] 輸入倍數陣列(嚴格遞增之正數，至少1個，數字字串可；決定口徑之嚴格鍵，給了而無效時拋錯)，預設[1,2,3]
 * @returns {Object} 回傳{ multiples, side, outcome, reward, bars }：multiples為所用之倍數、side為所用之方向(供fitMove核對)；outcome(1、−1、0或NaN)、reward(止損距離之倍數)、bars(結果出現於其後第幾根，期滿為H)皆為[倍數][根]之二維陣列
 * @example
 *
 * let bars = { close: [100, 101, 104, 103], high: [100, 103, 105, 104], low: [100, 99, 101, 102] }
 * let r = touchReward(bars, [1, 0, 0, 0], [0.02, 0.02, 0.02, 0.02], 3)
 * console.log(r.outcome.map((v) => v[0]), r.reward.map((v) => v[0]), r.bars.map((v) => v[0]))
 * // => [ 1, 1, 0 ] [ 1, 2, 1.5 ] [ 1, 2, 3 ]
 *
 */
function touchReward(bars, side, stop, horizon, opt) {
    let { H, L, C } = readBars(bars)
    let n = C.length
    let S = readDirs(side, 'side')
    if (S.length !== n) {
        throw fail('side', 'an array with the same length as bars')
    }
    let U = readPositives(stop, 'stop')
    if (U.length !== n) {
        throw fail('stop', 'an array with the same length as bars')
    }
    let hz = readInt(horizon, 'horizon', { min: 1 }, 'a positive integer')
    let rd = readOpt('touchReward', opt)
    let ms = strictArr(rd, 'multiples', readMultiples, DESC_ASC) || [1, 2, 3]
    let blank = () => ms.map(() => new Array(n).fill(NaN))
    let outcome = blank()
    let reward = blank()
    let when = blank()
    for (let i = 0; i + hz <= n - 1; i++) {
        let s = S[i]
        let u = U[i]
        let c = C[i]
        //方向為 0 或缺值、止損或收為缺值(兩者之有效數字必 > 0)
        if (!(Math.abs(s) === 1 && u > 0 && c > 0)) {
            continue
        }
        //goals, 各倍數之目標距離: 不是有限正數者(乘積溢位或下溢為 0)該倍數不可算. 倍數遞增, 故溢位者在最後(去除後其餘之序不變)、下溢者在最前(k 自其後起)
        let goals = ms.map((m) => m * u).filter((g) => g < Infinity)
        //k, 尚未判定之最小倍數之序(達到大者必已達到小者); put, 記其結果並移至下一個
        let k = goals.filter((g) => g === 0).length
        let put = (v, r, j) => {
            outcome[k][i] = v
            reward[k][i] = r
            when[k][i] = j
            k++
        }
        let j = 1
        for (; j <= hz && k < goals.length; j++) {
            let h = H[i + j]
            let l = L[i + j]
            //判定前遇缺值: 先後不可知, 其餘倍數為 NaN
            if (Number.isNaN(h) || Number.isNaN(l)) {
                break
            }
            //觸及以「距離 ÷ 收 >= 界線」判定(同 touchFirst; 不以 收 × (1 ± 界線) 計, 界線極小時會被捨去)
            let up = (h - c) / c
            let dn = (c - l) / c
            let [fav, adv] = s === 1 ? [up, dn] : [dn, up]
            //先判不利之一側: 同一根兩側皆觸及者以碰止損計
            if (adv >= u) {
                while (k < goals.length) {
                    put(-1, -1, j)
                }
            }
            while (k < goals.length && fav >= goals[k]) {
                put(1, ms[k], j)
            }
        }
        //期滿: 掃描完 H 根(未因缺值中止)而仍有未判定之倍數, 以第 H 根之收計; 收為缺值或比值超出浮點範圍者不可算
        if (j > hz) {
            let r = s * (C[i + hz] - c) / c / u
            while (k < goals.length && Number.isFinite(r)) {
                put(0, r === 0 ? 0 : r, hz)
            }
        }
    }
    return { multiples: ms, side: S, outcome, reward, bars: when }
}


export default touchReward
