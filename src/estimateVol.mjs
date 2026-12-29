import { readPositives } from './core/check.mjs'
import { squaresOf, lnVarsOf, readVolModel } from './core/vol.mjs'


/**
 * 由收盤推估各根其後之波動(代入fitVol所定之式)
 *
 * 第i根之值 = √(e^(base + Σ coefs[k] × ln v(windows[k])))，v(n)為近n根(含當根)對數漲跌平方之平均，口徑同fitVol(規則帳本E5)。為其後model.horizon根平均「每一根」之波動；n根合計之波動為其√n倍(各根漲跌不相關時)。
 * 只用當根及其以前之收盤。base已校正，故結果之平方為平均之變異，可直接交給driftMove等以變異計算者；要典型值(偏中位數)者，將結果除以√model.smear。
 * 下列之根為NaN：視窗內有缺值、某視窗之漲跌全為0、歷史不足(最長之視窗未達model.minLongest、其餘未達其根數；遇缺值自其後重新累計)、結果超出浮點範圍。driftMove不收NaN，交付前須先判斷。
 * 為對數漲跌之標準差，driftMove之vol為對收盤之比例之標準差：每根波動5%以內者兩者相差不到1%，可直接使用；更大者以√(e^(2s²) − e^(s²))換算(s為本函數之值；對數漲跌為常態時)。
 * 收盤之根之時間尺度須同定式時。限制(水準改變、厚尾、不含方向)見fitVol。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-vol.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} model 輸入fitVol之結果物件(可為經JSON往返者；只讀windows、minLongest、base、coefs)，無效時拋錯並帶索引
 * @param {Array} close 輸入各根之收盤陣列(有效數字須 > 0，數字字串可；非有效數字視為缺值)，無效時拋錯並帶索引
 * @returns {Array} 回傳各根之波動陣列(每根對數漲跌之標準差，長度同close)，不可算者NaN
 * @example
 *
 * let model = { windows: [1, 2], minLongest: 2, base: Math.log(4), coefs: [0.5, 0.5] }
 * console.log(estimateVol(model, [100, 101, 103, 102]).map((v) => v.toFixed(4)))
 * // => [ 'NaN', 'NaN', '0.0349', '0.0246' ]
 *
 */
function estimateVol(model, close) {
    let { windows, minLongest, base, coefs } = readVolModel(model)
    let s = squaresOf(readPositives(close, 'close'))
    return s.sq.map((_, i) => {
        let row = lnVarsOf(s, i, windows, minLongest)
        let v = row === null ? NaN : Math.exp(row.reduce((t, x, k) => t + coefs[k] * x, base) / 2)
        //超出浮點範圍者不可算
        return v > 0 && v < Infinity ? v : NaN
    })
}


export default estimateVol
