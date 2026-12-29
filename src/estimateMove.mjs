import { toNum } from './core/check.mjs'
import { QTYS, gradeOf, readModel } from './core/move.mjs'


/**
 * 由當下之分數推估方向、幅度、機率與所需根數(查fitMove所定之表)
 *
 * 方向 = 分數之號；級之定義同fitMove(嚴格小於|分數|之分界之個數)；根數、退回之標示與四個量取該級於模型內之值，不另計算(規則帳本E2)。
 * 分數為0或缺值者不出手：side為0、grade為NaN、count為0、fallback為false、四個量皆為NaN。模型不論出手與否皆先檢測；fitMove所產之模型只含有限數，故四個量有缺值者視為損毀而拋錯。
 * 換算為價格由呼叫端以當下之止損距離為之：止損價 = 收 × (1 − side × 止損距離)、m倍之目標價 = 收 × (1 + side × m × 止損距離)；止損距離之算法與期限須同定表時。
 * 各值為定表資料之實際比例與平均，不是保證：count含期限重疊之各根，不是獨立樣本數；reward未計成本，亦不計跳空越過止損價之額外損失；有無優勢須先以對照檢定，並於時間上不重疊之資料重驗(見fitMove)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-move.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} model 輸入fitMove之結果物件(可為經JSON往返者；只讀multiples、edges、grades)，無效時拋錯並帶索引
 * @param {Number} score 輸入當下之分數(數字字串可；非有效數字視為缺值)
 * @returns {Object} 回傳{ side, grade, count, fallback, multiples, reach, stop, reward, bars }：side為1、−1或0(不出手)，後四者各為倍數之陣列
 * @example
 *
 * let g = (count, reach, stop, reward) => ({ count, fallback: false, reach: [reach], stop: [stop], reward: [reward], bars: [4] })
 * let model = { multiples: [2], edges: [0.5], grades: [g(100, 0.25, 0.5, 0), g(80, 0.5, 0.25, 0.75)] }
 * let e = estimateMove(model, -0.8)
 * console.log(e.side, e.grade, e.reach, e.reward)
 * // => -1 1 [ 0.5 ] [ 0.75 ]
 *
 */
function estimateMove(model, score) {
    let { multiples, edges, grades } = readModel(model)
    let s = toNum(score)
    if (Number.isNaN(s) || s === 0) {
        let none = QTYS.map((key) => [key, multiples.map(() => NaN)])
        return { side: 0, grade: NaN, count: 0, fallback: false, multiples, ...Object.fromEntries(none) }
    }
    let grade = gradeOf(s, edges)
    let { count, fallback, ...qtys } = grades[grade]
    return { side: Math.sign(s), grade, count, fallback, multiples, ...qtys }
}


export default estimateMove
