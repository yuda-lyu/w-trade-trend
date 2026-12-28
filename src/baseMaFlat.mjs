import baseMaRatio from './baseMaRatio.mjs'
import { negAbsLog1p } from './core/num.mjs'


/**
 * 計算無趨勢目標之簡單基準：收盤對S期均線(baseMaRatio)之以零為中心之偏離
 *
 * −|ln(close[i] ÷ 近S根(含當根)之收盤之平均)|(= −|log1p(baseMaRatio)|)；收盤等於其均線時為0(最大)，偏離愈大愈負，漲與跌於對數上對稱(漲10%與跌至1 ÷ 1.1同值)。
 * 單一來源：均線與缺值、視窗不足之處置全部取自baseMaRatio(視窗不足或含缺值者NaN；規則帳本B3)，本函數只轉換其輸出，不另寫均線；比值上溢為無限大、或「比 − 1」捨入為−1(比約5.6e-17以下，含下溢為0)者NaN；不輸出−0。只用當根及其以前之資料。
 * 精度：以baseMaRatio之輸出(比 − 1)轉換，ln之絕對誤差約1.1e-16 ÷ 比(比 − 1之捨入)：比於[0.5, 2]者可忽略，比極小時放大(比1e-8約5e-9、1e-14約8e-4)。
 * 為何須以零為中心：無趨勢之目標(當下無漲勢亦無跌勢)之基準，其「愈接近愈可能無趨勢」之基準點須為零(收盤等於其均線)。若改以序列自身之分布之中位為中心折疊(例如位階取1 − 2 × |位階 − 0.5|)，持續之漲勢中比值之中位本身即偏離零，靠近中位不等於靠近無趨勢，基準因而失準；一般而言，折疊之中心須為目標定義上之零點，不可為樣本之中位或平均。
 * 本函數回傳位階化前之量；位階化(例如w-statistic之rollingRank)、分層與迴歸由使用端接續。與baseMaRatio(有號、漲與跌方向相反)為不同之基準，兩者並比時各自對應不同之目標(有號者對漲勢、跌勢，本函數對無趨勢)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-baseFlat.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} close 輸入收盤陣列(非有效數字視為缺值；有效數字須 > 0，否則拋錯並帶索引)
 * @param {Integer} window 輸入S正整數(根數；數字字串可)，無效時拋錯
 * @returns {Array} 回傳−|ln(收盤 ÷ 均線)|之陣列(皆 <= 0；不可算者NaN)
 * @example
 *
 * console.log(baseMaFlat([2, 4, 6], 2))
 * // => [ NaN, -0.2876820724517809, -0.1823215567939546 ]
 *
 */
function baseMaFlat(close, window) {
    return baseMaRatio(close, window).map((v) => negAbsLog1p(v))
}


export default baseMaFlat
