import { fail } from './core/check.mjs'
import { TURN_TYPES } from './consts.mjs'
import trendStates from './trendStates.mjs'
import turningPoints from './turningPoints.mjs'
import eventFlags from './eventFlags.mjs'
import eventWithin from './eventWithin.mjs'


//TURN_KEYS, 六種轉折之鍵(訊息用)
let TURN_KEYS = TURN_TYPES.map((t) => t.key)


/**
 * 計算某種轉折之目標(限定於其前一狀態之根)
 *
 * 組合trendStates(各根之狀態)、turningPoints(轉折之位置)、eventFlags與eventWithin(其後H根內有該轉折)，不重寫其中任何一個；opt原樣交給trendStates與turningPoints(只讀其firstIndex、lastIndex與n)。
 * label：只在當根之狀態 = 該轉折之前一狀態(TURN_TYPES之from；例如B2漲→跌之前一狀態為漲勢、A1無趨勢→漲之前一狀態為無趨勢)且其後夠H根者為0或1(其後H根內有該轉折為1，否則0)，其餘之根NaN；
 * 限定前一狀態為樣本之選擇(規則帳本M5之7)：不限定時，區隔力多來自辨認「當下屬何種趨勢」，不是轉折之預兆。其後H根內狀態可能先轉為from再發生該轉折，當根狀態不是from者仍不計入。
 * domain：狀態可判(非NaN；對映到細週期時第一個粗週期點之第一根〔firstIndex〕或最後一根〔lastIndex〕之前不可判)且eventWithin有值(其後不足H根者無值)之根為1，其餘NaN；不隨前一狀態之限定而縮小，為該序列自身可計之範圍(起點依其對映而定；供取循環位移等之範圍)。
 * 轉折之位置與各根之狀態用到整段資料(真值，事後認定)，只作標準答案，不可進入即時之條件。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-turnTarget.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} seg 輸入trendSegments之結果物件(同trendStates)，無效時拋錯
 * @param {String} turn 輸入轉折之種類：'A1'、'A2'、'A3'、'B1'、'B2'或'B3'(見TURN_TYPES)，無效時拋錯
 * @param {Integer} horizon 輸入H正整數(數字字串可；其後H根)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；同trendStates：opt.firstIndex、opt.lastIndex與opt.n為決定對齊之嚴格鍵，給了而無效即拋錯(opt給了而非一般物件亦拋錯)
 * @param {Array} [opt.firstIndex] 輸入粗週期各點對映到細週期之第一根之根序陣列(元素為0～4294967294之整數、嚴格遞增、長度 = 粗週期之點數 = 最後一段之b + 1)，預設不給(不對映)；轉折日之細根被標為新段，以收盤為基準者用opt.lastIndex；不得與opt.lastIndex同時給
 * @param {Array} [opt.lastIndex] 輸入粗週期各點對映到細週期之最後一根之根序陣列(規則同firstIndex；以粗週期之收盤為基準者用；狀態與轉折之對映同trendStates、turningPoints)，預設不給(不對映)；不得與opt.firstIndex同時給
 * @param {Integer} [opt.n] 輸入細週期之根數正整數(給opt.firstIndex或opt.lastIndex時必給)
 * @returns {Object} 回傳{ label, domain }(皆為陣列，長度 = 各根之狀態之長度；label為0、1或NaN，domain為1或NaN)
 * @example
 *
 * let seg = { segs: [{ a: 0, b: 3, dir: 1 }, { a: 3, b: 5, dir: 0 }] }
 * let r = turnTarget(seg, 'B3', 2)
 * console.log(r.label)
 * // => [ 0, 1, 1, NaN, NaN, NaN ]
 * console.log(r.domain)
 * // => [ 1, 1, 1, 1, NaN, NaN ]
 *
 */
function turnTarget(seg, turn, horizon, opt) {
    //以 === 比對鍵(非字串者必不相等, 不轉型)
    let T = TURN_TYPES.find((t) => t.key === turn)
    if (!T) {
        throw fail('turn', `one of ${TURN_KEYS.join(', ')}`)
    }
    let st = trendStates(seg, opt)
    let tp = turningPoints(seg, opt)
    let w = eventWithin(eventFlags(st.length, tp[T.key]), horizon)
    let n = st.length
    let label = new Array(n).fill(NaN)
    let domain = new Array(n).fill(NaN)
    for (let i = 0; i < n; i++) {
        if (Number.isFinite(st[i]) && Number.isFinite(w[i])) {
            domain[i] = 1
            if (st[i] === T.from) {
                label[i] = w[i]
            }
        }
    }
    return { label, domain }
}


export default turnTarget
