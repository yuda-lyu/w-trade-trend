import baseReturn from './baseReturn.mjs'
import { negAbsLog1p } from './core/num.mjs'


/**
 * 計算無趨勢目標之簡單基準：近S期報酬(baseReturn)之以零為中心之偏離
 *
 * −|ln(close[i] ÷ close[i − S])|(= −|log1p(baseReturn)|)；S期前之收盤等於當根時為0(最大)，偏離愈大愈負，漲與跌於對數上對稱(漲10%與跌至1 ÷ 1.1同值)。
 * 單一來源：視窗不足(i < S)與缺值之處置全部取自baseReturn(規則帳本B3)，本函數只轉換其輸出；比值上溢為無限大、或「比 − 1」捨入為−1(比約5.6e-17以下，含下溢為0)者NaN；不輸出−0。S以「根」計。只用當根及其以前之資料。
 * 精度：以baseReturn之輸出(比 − 1)轉換，ln之絕對誤差約1.1e-16 ÷ 比(比 − 1之捨入)：比於[0.5, 2]者可忽略，比極小時放大(比1e-8約5e-9、1e-14約8e-4)。
 * 為何須以零為中心：同baseMaFlat——無趨勢之目標之基準，其基準點須為目標定義上之零點(S期前之收盤等於當根)，不可為樣本之中位或平均；以中位折疊者於持續之漲勢中失準。
 * 本函數回傳位階化前之量；與baseReturn(有號)為不同之基準，各自對應不同之目標。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-baseFlat.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} close 輸入收盤陣列(非有效數字視為缺值；有效數字須 > 0，否則拋錯並帶索引)
 * @param {Integer} window 輸入S正整數(根數；數字字串可)，無效時拋錯
 * @returns {Array} 回傳−|ln(收盤 ÷ S期前之收盤)|之陣列(皆 <= 0；不可算者NaN)
 * @example
 *
 * console.log(baseReturnFlat([100, 110, 99, 121], 2))
 * // => [ NaN, NaN, -0.01005033585350145, -0.09531017980432493 ]
 *
 */
function baseReturnFlat(close, window) {
    return baseReturn(close, window).map((v) => negAbsLog1p(v))
}


export default baseReturnFlat
