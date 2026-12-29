import { fail, toNum, readArr, readObj } from './check.mjs'


//內部共用(不對外匯出): 其後最高、最低之距離(fitExcursion、estimateExcursion 共用之讀取; 規則帳本 E6、E7)


//readProbs, 到達之機會: 嚴格遞減, 各在 0 與 1 之間(不含端點), 至少 1 個(fitExcursion 之 probs 與模型同一判準)
let readProbs = (v, name) => {
    let ps = readArr(v, name, (x, k) => {
        let p = toNum(x)
        if (!(p > 0 && p < 1)) {
            throw fail(`${name}[${k}]`, 'a number within (0, 1)')
        }
        return p
    })
    if (ps.length < 1) {
        throw fail(name, 'a non-empty array')
    }
    for (let k = 1; k < ps.length; k++) {
        if (!(ps[k] < ps[k - 1])) {
            throw fail(`${name}[${k}]`, 'less than the previous element')
        }
    }
    return ps
}


//readSide, 模型之一側之倍數: 個數同機會, 各為非負之數, 依機會之次序(遞減)不得變小(機會愈低者愈遠; fitExcursion 之結果必然如此, 違者為次序放反或模型損毀)
let readSide = (v, name, n) => {
    let ks = readArr(v, name, (x, k) => {
        let u = toNum(x)
        if (!(u >= 0)) {
            throw fail(`${name}[${k}]`, 'a non-negative number')
        }
        return u
    })
    if (ks.length !== n) {
        throw fail(name, 'an array with the same length as model.probs')
    }
    for (let k = 1; k < n; k++) {
        if (ks[k] < ks[k - 1]) {
            throw fail(`${name}[${k}]`, 'not less than the previous element')
        }
    }
    return ks
}


//readExcursionModel, fitExcursion 之結果(可為經 JSON 往返者) ⇒ { probs, up, down }(皆為副本; 其餘欄不讀)
let readExcursionModel = (model) => {
    let get = readObj(model, 'model', 'an object { probs, up, down } (the result of fitExcursion)')
    let probs = readProbs(get('probs'), 'model.probs')
    let up = readSide(get('up'), 'model.up', probs.length)
    let down = readSide(get('down'), 'model.down', probs.length)
    return { probs, up, down }
}


export {
    readProbs,
    readExcursionModel
}
