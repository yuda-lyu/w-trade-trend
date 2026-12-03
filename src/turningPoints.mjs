import { readOpt } from './core/check.mjs'
import { readSegs, readFirstIndex } from './core/segs.mjs'
import { TURN_TYPES } from './consts.mjs'


/**
 * 計算六種轉折之位置
 *
 * 相鄰兩段之方向不同者，以後一段之起點(segs[s].a)為轉折點，依前後之方向歸入A1至A3、B1至B3(TURN_TYPES；規則帳本T3)；相鄰兩段方向相同者不是轉折。
 * 給opt.firstIndex時，轉折點對映到較細週期之第一根(轉折日之第一根)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-trendStates.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} seg 輸入trendSegments之結果物件(只讀其segs之a、b、dir)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；opt.firstIndex為決定對齊之嚴格鍵，給了而無效即拋錯(opt給了而非一般物件亦拋錯)
 * @param {Array} [opt.firstIndex] 輸入粗週期各點對映到細週期之第一根之根序陣列(非負整數、嚴格遞增、長度 = 粗週期之點數)，預設不給
 * @returns {Object} 回傳{ A1, A2, A3, B1, B2, B3 }，各為遞增之位置陣列
 * @example
 *
 * let seg = { segs: [{ a: 0, b: 2, dir: 0 }, { a: 2, b: 4, dir: 1 }, { a: 4, b: 6, dir: -1 }] }
 * console.log(turningPoints(seg))
 * // => { A1: [ 2 ], A2: [], A3: [], B1: [], B2: [ 4 ], B3: [] }
 *
 */
function turningPoints(seg, opt) {
    let segs = readSegs(seg)
    let nCoarse = segs[segs.length - 1].b + 1
    let rd = readOpt('turningPoints', opt)
    let F = readFirstIndex(rd, nCoarse)
    let out = {}
    for (let t of TURN_TYPES) {
        out[t.key] = []
    }
    for (let s = 1; s < segs.length; s++) {
        let from = segs[s - 1].dir
        let to = segs[s].dir
        if (from === to) {
            continue
        }
        let t = TURN_TYPES.find((x) => x.from === from && x.to === to)
        let pos = F === null ? segs[s].a : F[segs[s].a]
        out[t.key].push(pos)
    }
    return out
}


export default turningPoints
