import { fail, readOpt } from './core/check.mjs'
import { readSegs, readFirstIndex } from './core/segs.mjs'


/**
 * 計算各根之真值狀態
 *
 * 每一點屬於其所在之段之方向(1漲勢、−1跌勢、0無趨勢)；轉折點歸其後之一段，最後一點歸最後一段(同trendSegments之dir；規則帳本T2)。
 * 給opt.firstIndex時對映到較細之週期：第q段涵蓋細週期之第firstIndex[segs[q].a]根至下一段之第一根之前一根(最後一段至第n − 1根)；第一個粗週期點之第一根之前之細週期之根無從判定，為NaN(不以0代替)。
 * 真值趨勢用到未來之資料(事後認定)，只作為標準答案，不可進入即時之條件。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-trendStates.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} seg 輸入trendSegments之結果物件(只讀其segs之a、b、dir；segs須連續、自0起、b > a、dir為−1、0或1)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；opt.firstIndex與opt.n為決定對齊之嚴格鍵，給了而無效即拋錯(opt給了而非一般物件亦拋錯)
 * @param {Array} [opt.firstIndex] 輸入粗週期各點對映到細週期之第一根之根序陣列(非負整數、嚴格遞增、長度 = 粗週期之點數 = 最後一段之b + 1)，預設不給(不對映)
 * @param {Integer} [opt.n] 輸入細週期之根數正整數(給opt.firstIndex時必給，須大於firstIndex之最後一個值；未給firstIndex時不得給)
 * @returns {Array} 回傳各根之狀態陣列(1、−1、0；無從判定者NaN)
 * @example
 *
 * let seg = { segs: [{ a: 0, b: 3, dir: 1 }, { a: 3, b: 5, dir: 0 }] }
 * console.log(trendStates(seg))
 * // => [ 1, 1, 1, 0, 0, 0 ]
 * console.log(trendStates(seg, { firstIndex: [1, 2, 4, 5, 7, 8], n: 10 }))
 * // => [ NaN, 1, 1, 1, 1, 0, 0, 0, 0, 0 ]
 *
 */
function trendStates(seg, opt) {
    let segs = readSegs(seg)
    let nCoarse = segs[segs.length - 1].b + 1
    let rd = readOpt('trendStates', opt)
    let F = readFirstIndex(rd, nCoarse)
    //n 為陣列之長度(1 ~ 2^32 − 1; 外審 2026-12-03 指出)
    let n = rd.strictInt('n', null, { use: 'count', min: 1 }, 'a positive integer greater than the last element of opt.firstIndex')
    if (F === null) {
        if (n !== null) {
            throw fail('opt.n', 'given only together with opt.firstIndex')
        }
        let st = new Array(nCoarse)
        for (let q = 0; q < segs.length; q++) {
            let b = q + 1 < segs.length ? segs[q + 1].a : nCoarse
            for (let t = segs[q].a; t < b; t++) {
                st[t] = segs[q].dir
            }
        }
        return st
    }
    if (n === null || !(n > F[F.length - 1])) {
        throw fail('opt.n', 'a positive integer greater than the last element of opt.firstIndex')
    }
    let st = new Array(n).fill(NaN)
    for (let q = 0; q < segs.length; q++) {
        let a = F[segs[q].a]
        let b = q + 1 < segs.length ? F[segs[q + 1].a] : n
        for (let i = a; i < b; i++) {
            st[i] = segs[q].dir
        }
    }
    return st
}


export default trendStates
