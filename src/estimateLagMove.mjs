import { readPositives } from './core/check.mjs'
import { standardOf, readLagModel } from './core/lag.mjs'


/**
 * 由收盤推估各根之下一根之預期對數漲跌(代入fitLagMove所定之斜率)
 *
 * 第i根之值 = model.slope × 第i + 1 − model.lag根之標準化漲跌 × 第i根之尺度，標準化漲跌與尺度之口徑同fitLagMove(規則帳本E13)；lag為1時用到當根之漲跌。只用當根及其以前之收盤。
 * 下列之根為NaN：尺度不可算(歷史不足scaleWindow根、視窗內有缺值或全無漲跌)、所用之標準化漲跌無值(歷史不足、缺值、其前一根之尺度不可算)、結果超出浮點範圍。
 * 值是下一根之「對數」漲跌之期望，非對收盤之比例之期望：兩者之差約為每根變異之一半(對數漲跌近常態時；每根波動1%者0.005%、2%者0.02%)，本函數之值可能與之同一量級，不可逕視為相同；要換為比例者以e^(值 + s² ÷ 2) − 1換算(s為每根波動，如estimateVol之值)。
 * 只是下一根一根之期望：driftMove假定漂移逐根固定並持續到碰觸界線，逕以本值作其漂移即假定它會持續。期望值常小於一進一出之費用。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-lagMove.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} model 輸入fitLagMove之結果物件(可為經JSON往返者；只讀lag、scaleWindow、cap、slope)，無效時拋錯並帶索引
 * @param {Array} close 輸入各根之收盤陣列(有效數字須 > 0，數字字串可；非有效數字視為缺值)，無效時拋錯並帶索引
 * @returns {Array} 回傳各根之下一根之預期對數漲跌陣列(長度同close)，不可算者NaN
 * @example
 *
 * let model = { lag: 2, scaleWindow: 1, cap: null, slope: -0.5 }
 * console.log(estimateLagMove(model, [8, 16, 8, 32, 16]).map((v) => v.toFixed(4)))
 * // => [ 'NaN', 'NaN', 'NaN', '0.6931', '-0.6931' ]
 *
 */
function estimateLagMove(model, close) {
    let { lag, scaleWindow, cap, slope } = readLagModel(model)
    let { sd, z } = standardOf(readPositives(close, 'close'), scaleWindow, cap)
    return sd.map((s, i) => {
        let j = i + 1 - lag
        //先乘 z 與尺度(有界), 再乘斜率
        let v = j >= 0 ? slope * (z[j] * s) : NaN
        if (!Number.isFinite(v)) {
            return NaN
        }
        return v === 0 ? 0 : v
    })
}


export default estimateLagMove
