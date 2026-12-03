import iseint from 'wsemi/src/iseint.mjs'
import { fail, toNum, readObj, readList } from './check.mjs'


//內部共用(不對外匯出): 條件目錄之各段之讀取與穩定等級(規則帳本 K1、K2; stabilityLevel、makeEntry 共用)


//readSegments, 各段之結果(依發現段、確認段、更早之段之次序); full 為 true 時另讀 name、prob、base、coverage(makeEntry)
let readSegments = (segments, name, full) => {
    let L = readList(segments, name)
    if (L.n < 1) {
        throw fail(name, 'a non-empty array')
    }
    let out = []
    let names = new Set()
    for (let i = 0; i < L.n; i++) {
        let nm = `${name}[${i}]`
        let get = readObj(L.at(i), nm, full ? 'an object { name, sign, pass, corrected, prob, base, coverage }' : 'an object { sign, pass, corrected }')
        let sg = get('sign')
        //-1、0、1 之整數(wsemi iseint; 轉換有精度遺失之數字字串不算, 外審 2026-12-03 指出)
        if (!iseint(sg, { min: -1, max: 1 })) {
            throw fail(`${nm}.sign`, '-1, 0 or 1')
        }
        let sign = toNum(sg)
        let pass = get('pass')
        if (!(pass === true || pass === false)) {
            throw fail(`${nm}.pass`, 'a boolean')
        }
        let corrected = get('corrected')
        if (!(corrected === undefined || corrected === null || corrected === true || corrected === false)) {
            throw fail(`${nm}.corrected`, 'a boolean or omitted')
        }
        corrected = corrected === true
        let o = { sign, pass, corrected }
        if (full) {
            let sn = get('name')
            if (!(typeof sn === 'string' && sn !== '')) {
                throw fail(`${nm}.name`, 'a non-empty string')
            }
            if (names.has(sn)) {
                throw fail(`${nm}.name`, 'different from the names of the previous segments')
            }
            names.add(sn)
            o = { name: sn, sign, pass, corrected }
            for (let k of ['prob', 'base', 'coverage']) {
                let v = toNum(get(k))
                if (!(Number.isNaN(v) || (v >= 0 && v <= 1))) {
                    throw fail(`${nm}.${k}`, 'a number within [0, 1] or a missing value')
                }
                o[k] = v
            }
        }
        out.push(o)
    }
    return out
}


//levelOf, 依各段之 { sign, pass, corrected } 定穩定等級(規則帳本 K1; 審計 F5):
//  主方向 ref = 發現段(第一段)之正負號(為 0 者 none);
//  conflict = 有任一段與主方向相反且通過(方向相反之通過 = 已否定, 原則 3 衝突收嚴) ⇒ none;
//  corr = 發現段通過且經族內校正(發現段之 corrected; 其餘段之 corrected 不計: 族內校正只用於同時試多格之發現段) ⇒ 0 或 1;
//  same = 與主方向同號之段數; pass = 同號且通過之段數(含發現段);
//  three = corr 且 pass >= 3; two = corr 且 pass >= 2; clue = 未達上列而 same >= 2 且 pass >= 1; 其餘 none
let levelOf = (segs) => {
    let ref = segs[0].sign
    let same = 0
    let pass = 0
    let conflict = false
    if (ref !== 0) {
        for (let s of segs) {
            if (s.sign === ref) {
                same++
                if (s.pass) {
                    pass++
                }
            }
            else if (s.sign === -ref && s.pass) {
                conflict = true
            }
        }
    }
    let corr = ref !== 0 && segs[0].pass && segs[0].corrected ? 1 : 0
    let level
    if (conflict) {
        level = 'none'
    }
    else if (corr === 1 && pass >= 3) {
        level = 'three'
    }
    else if (corr === 1 && pass >= 2) {
        level = 'two'
    }
    else if (same >= 2 && pass >= 1) {
        level = 'clue'
    }
    else {
        level = 'none'
    }
    return { level, included: level === 'three' || level === 'two', listed: level === 'clue', same, pass, corr, conflict }
}


export { readSegments, levelOf }
