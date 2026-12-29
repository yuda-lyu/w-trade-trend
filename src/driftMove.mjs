import firstPassage from 'w-statistic/src/firstPassage.mjs'
import { toNum, readNum, readOpt, strictNum, strictArr } from './core/check.mjs'
import { QTYS, readMultiples, DESC_ASC } from './core/move.mjs'


//moveOf, 單一倍數之四個量(次序同 QTYS); d 為漂移之絕對值(> 0)
let moveOf = (d, vol, stop, m, decay) => {
    let goal = m * stop
    //目標之距離溢位或下溢為 0 者無從計算(不交給 firstPassage, 其訊息為該函數自己之參數名)
    if (!(goal > 0 && goal < Infinity)) {
        return QTYS.map(() => NaN)
    }
    let { upper, lower, steps } = firstPassage(d, vol, goal, stop, { decay })
    //不消退者恆有 goal × upper − stop × lower = d × steps(firstPassage 之性質), 平均結果由此取: 漂移趨近 0 時 m × upper 與 lower 相近, 直接相減即失去相對精度
    //消退者無此性質, 商或根數超出浮點範圍者其積無從計算, 皆直接相減; 商小於最小之正規數者已失精度(或為 0), 改為先乘根數再除
    let q = d / stop
    let reward = q < 2 ** -1022 ? d * steps / stop : q * steps
    if (decay !== null || !Number.isFinite(reward)) {
        reward = m * upper - lower
    }
    return [upper, lower, reward, steps]
}


/**
 * 由漂移(每根之期望漲跌)與波動換算方向、先達各倍數止損距離之機率、結果之平均與所需根數
 *
 * 價格視為每根平均變動drift、標準差vol之連續過程，先到目標或先碰止損即結束(規則帳本E3)。方向side為drift之號；倍數m之目標在順side方向m × stop處、止損在反方向stop處。先達之機率reach、先碰止損之機率stop與平均根數bars由w-statistic之firstPassage計算；reward = m × reach − stop。
 * 三個輸入皆為對收盤之比例(0.01為1%)，drift與vol須為同一種根(例如皆為日線之一根)之值，不是年化值。換算為價格：止損價 = 收 × (1 − side × 止損距離)、m倍之目標價 = 收 × (1 + side × m × 止損距離)。
 * 前提：連續時間、每根之波動固定、不限期限、不計成本、不計跳空越過界線之超出。vol相對於止損距離(或目標之距離)不小時，一根即可能越過界線，與逐根之實際結果有差；一律須以touchReward之實際比例核對。
 * 漂移不消退時，每根之平均結果恆為漂移：reward × 止損距離 ÷ bars = |drift|，與止損距離、倍數怎麼設無關；兩者只改變機率與輸贏大小之搭配，以及交易次數(成本)。此性質只在上述前提下成立，給了opt.decay即不成立。
 * 有期限、或分數與其後漲跌之關係寫不成漂移者，用touchReward、fitMove、estimateMove。
 * 本套件不附任何係數：drift與vol由呼叫端以當根及其以前之資料估計，有沒有漂移由呼叫端以對照檢定，並於時間上不重疊之資料重驗；漂移估錯則結果全錯。
 * drift為0或缺值者不出手：side為0，四個量之各元素皆為NaN(其餘輸入仍先檢測)。
 * 精度：漂移不消退者四個量皆有相對精度(reward與m × reach − stop之差只為捨入；平均根數小於約1e-308者，bars與reward除外，reward之絕對誤差仍在(1 + m) × 1e-14內)；給opt.decay者為數值解，機率之絕對誤差、根數之相對誤差在1e-6內，reward只有絕對精度((1 + m) × 1e-6內)。
 * 超出可計算範圍者(side仍為drift之號，不拋錯，只影響該倍數)：
 *   給opt.decay而|drift| × (1 + m) × 止損距離 ÷ vol²大於500者，四個量皆為NaN；其中消退極慢(|drift| × opt.decay大於(1 + m) × 止損距離之1e12倍)與消退極快(2 × opt.decay × drift² ÷ vol²不大於1)者不受此限。
 *   平均根數之真值大於Number.MAX_VALUE者bars為Infinity、小於最小正數者bars為0，其餘三個量照給。
 *   m × 止損距離溢位或下溢為0者，四個量皆為NaN。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-driftMove.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Number} drift 輸入漂移，每根之期望漲跌(對收盤之比例，正為看漲、負為看跌；數字字串可；0或非有效數字者不出手)
 * @param {Number} vol 輸入波動，每根報酬之標準差(對收盤之比例，須大於0，數字字串可)，無效時拋錯
 * @param {Number} stop 輸入止損距離(對收盤之比例，須大於0，數字字串可)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；給了而非一般物件時拋錯
 * @param {Array} [opt.multiples=[1,2,3]] 輸入倍數陣列，目標為止損距離之幾倍(嚴格遞增之正數，至少1個，數字字串可；決定口徑之嚴格鍵，給了而無效時拋錯)，預設[1,2,3]
 * @param {Number} [opt.decay=null] 輸入漂移降為1/e所需之根數(須大於0，數字字串可；決定口徑之嚴格鍵，給了而無效時拋錯)：第t根時之漂移為drift × e^(−t ÷ opt.decay)，預設null即不消退
 * @returns {Object} 回傳{ side, multiples, reach, stop, reward, bars }：side為1、−1或0(不出手)，multiples為所用之倍數，後四者各為倍數之陣列：reach先達目標之機率、stop先碰止損之機率(兩者之和為1)、reward結果之平均(止損距離之倍數)、bars結果出現所需根數之平均(可為小數)
 * @example
 *
 * let e = driftMove(-0.003, 0.02, 0.05, { multiples: [1, 2] })
 * console.log(e.side, e.reach.map((v) => v.toFixed(3)), e.stop.map((v) => v.toFixed(3)))
 * // => -1 [ '0.679', '0.590' ] [ '0.321', '0.410' ]
 * console.log(e.reward.map((v) => v.toFixed(3)), e.bars.map((v) => v.toFixed(2)))
 * // => [ '0.358', '0.769' ] [ '5.97', '12.82' ]
 *
 */
function driftMove(drift, vol, stop, opt) {
    let v = toNum(drift)
    let sd = readNum(vol, 'vol', { gt: 0 }, 'a positive number')
    let u = readNum(stop, 'stop', { gt: 0 }, 'a positive number')
    let rd = readOpt('driftMove', opt)
    let multiples = strictArr(rd, 'multiples', readMultiples, DESC_ASC) || [1, 2, 3]
    let decay = strictNum(rd, 'decay', null, { gt: 0 }, 'a positive number')
    //漂移為 0 或缺值者不出手
    let side = Number.isNaN(v) ? 0 : Math.sign(v)
    let rows = multiples.map((m) => side === 0 ? QTYS.map(() => NaN) : moveOf(Math.abs(v), sd, u, m, decay))
    return { side, multiples, ...Object.fromEntries(QTYS.map((key, q) => [key, rows.map((row) => row[q])])) }
}


export default driftMove
