import iseint from 'wsemi/src/iseint.mjs'
import { fail, toNum, readObj, readList, readIntsIn, strictArr } from './check.mjs'


//內部共用(不對外匯出): trendStates、turningPoints 讀分段之結果與對映(規則帳本 T2、T3)


//readSegs, 讀 trendSegments 之結果之 segs(連續、自 0 起、b > a、dir 為 −1 / 0 / 1); 只取 a、b、dir 之副本(其餘欄不讀)
let readSegs = (seg) => {
    let get = readObj(seg, 'seg', 'an object { segs } (the result of trendSegments)')
    let L = readList(get('segs'), 'seg.segs')
    if (L.n < 1) {
        throw fail('seg.segs', 'a non-empty array')
    }
    let out = []
    let prevB = 0
    for (let s = 0; s < L.n; s++) {
        let nm = `seg.segs[${s}]`
        let g = readObj(L.at(s), nm, 'an object { a, b, dir }')
        let a = g('a')
        let b = g('b')
        let d = g('dir')
        //a、b 為陣列之索引(0 ~ 2^32 − 2; 點數 b + 1 須為陣列可有之長度, 外審 2026-12-03 指出)
        if (!(iseint(a, { use: 'index' }) && Number(a) === prevB)) {
            throw fail(`${nm}.a`, 'the b of the previous segment (0 for the first segment)')
        }
        a = Number(a)
        if (!(iseint(b, { use: 'index' }) && Number(b) > a)) {
            throw fail(`${nm}.b`, 'an integer index greater than a')
        }
        b = Number(b)
        if (!iseint(d, { min: -1, max: 1 })) {
            throw fail(`${nm}.dir`, '-1, 0 or 1')
        }
        let dir = toNum(d)
        out.push({ a, b, dir })
        prevB = b
    }
    return out
}


//readFirstIndex, opt.firstIndex(嚴格鍵): 粗週期各點對映到細週期之第一根之根序(非負整數、嚴格遞增、長度 = 粗週期之點數); 未給回 null
let readFirstIndex = (rd, nCoarse) => {
    let F = strictArr(rd, 'firstIndex', (v, name) => readIntsIn(v, name, { min: 0 }, 'a non-negative integer'), 'an array of non-negative integers')
    if (F === null) {
        return null
    }
    if (F.length !== nCoarse) {
        throw fail('opt.firstIndex', 'an array with one element per point of the segmented series')
    }
    for (let i = 1; i < F.length; i++) {
        if (!(F[i] > F[i - 1])) {
            throw fail(`opt.firstIndex[${i}]`, 'greater than the previous element')
        }
    }
    return F
}


export { readSegs, readFirstIndex }
