import { fail, readOpt } from './core/check.mjs'
import { readSegs, readAlign } from './core/segs.mjs'


/**
 * 計算各根之真值狀態
 *
 * 每一點屬於其所在之段之方向(1漲勢、−1跌勢、0無趨勢)；轉折點歸其後之一段，最後一點歸最後一段(同trendSegments之dir；規則帳本T2)。
 * 給opt.firstIndex時對映到較細之週期：第q段涵蓋細週期之第firstIndex[segs[q].a]根至下一段之第一根之前一根(最後一段至第n − 1根)；第一個粗週期點之第一根之前之細週期之根無從判定，為NaN(不以0代替)。
 * 粗週期之一點(例如日線之收盤)於其時段之最後一根才定案，轉折日之較早之細根實際仍在前一段之走勢中；以firstIndex對映時，轉折日之全部細根皆標為新段之狀態。以粗週期之收盤為基準者改給opt.lastIndex：第q段涵蓋細週期之第lastIndex[segs[q].a]根至下一段之lastIndex之前一根(最後一段至第n − 1根)，轉折日之最後一根起才為新段之狀態，其前之根屬前一段；第一個粗週期點之最後一根之前之細週期之根為NaN。lastIndex與firstIndex擇一，同時給了即拋錯。
 * 真值趨勢用到未來之資料(事後認定)，只作為標準答案，不可進入即時之條件。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-trendStates.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} seg 輸入trendSegments之結果物件(只讀其segs之a、b、dir；segs須連續、自0起、b > a、dir為−1、0或1)，無效時拋錯
 * @param {Object} [opt={}] 輸入設定物件，預設{}；opt.firstIndex、opt.lastIndex與opt.n為決定對齊之嚴格鍵，給了而無效即拋錯(opt給了而非一般物件亦拋錯)
 * @param {Array} [opt.firstIndex] 輸入粗週期各點對映到細週期之第一根之根序陣列(元素為0～4294967294之整數、嚴格遞增、長度 = 粗週期之點數 = 最後一段之b + 1)，預設不給(不對映)；轉折日之細根被標為新段，以收盤為基準者用opt.lastIndex；不得與opt.lastIndex同時給
 * @param {Array} [opt.lastIndex] 輸入粗週期各點對映到細週期之最後一根之根序陣列(規則同firstIndex；groupRuns之last可直接給)，預設不給(不對映)；不得與opt.firstIndex同時給
 * @param {Integer} [opt.n] 輸入細週期之根數正整數(給opt.firstIndex或opt.lastIndex時必給，須大於所給根序陣列之最後一個值；兩者皆未給時不得給，給了(不論其值)即拋錯)
 * @returns {Array} 回傳各根之狀態陣列(1、−1、0；無從判定者NaN)
 * @example
 *
 * let seg = { segs: [{ a: 0, b: 3, dir: 1 }, { a: 3, b: 5, dir: 0 }] }
 * console.log(trendStates(seg))
 * // => [ 1, 1, 1, 0, 0, 0 ]
 * console.log(trendStates(seg, { firstIndex: [1, 2, 4, 5, 7, 8], n: 10 }))
 * // => [ NaN, 1, 1, 1, 1, 0, 0, 0, 0, 0 ]
 * console.log(trendStates(seg, { lastIndex: [1, 3, 4, 6, 7, 9], n: 10 }))
 * // => [ NaN, 1, 1, 1, 1, 1, 0, 0, 0, 0 ]
 *
 */
function trendStates(seg, opt) {
    let segs = readSegs(seg)
    let nCoarse = segs[segs.length - 1].b + 1
    let rd = readOpt('trendStates', opt)
    let al = readAlign(rd, nCoarse)
    if (al === null) {
        //兩鍵皆未給而給了 n(不論其值, 含無效值與讀取拋錯; 只有 undefined、null 為未給): 先報只能與對位鍵同給, 不檢 n 之值
        if (rd.status('n') !== 'absent') {
            throw fail('opt.n', 'given only together with opt.firstIndex or opt.lastIndex')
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
    //n 為陣列之長度(1 ~ 2^32 − 1; 外審 2026-12-03 指出)
    let n = rd.strictInt('n', null, { use: 'count', min: 1 }, `a positive integer greater than the last element of opt.${al.key}`)
    let M = al.idx
    if (n === null || !(n > M[M.length - 1])) {
        throw fail('opt.n', `a positive integer greater than the last element of opt.${al.key}`)
    }
    let st = new Array(n).fill(NaN)
    for (let q = 0; q < segs.length; q++) {
        let a = M[segs[q].a]
        let b = q + 1 < segs.length ? M[segs[q + 1].a] : n
        for (let i = a; i < b; i++) {
            st[i] = segs[q].dir
        }
    }
    return st
}


export default trendStates
