import isenum from 'wsemi/src/isenum.mjs'
import { fail, readArr, toNum, readInt, readObj } from './check.mjs'


//內部共用(不對外匯出): 方向與幅度之推估(touchReward、fitMove、estimateMove、driftMove 共用之讀取與分級; 規則帳本 G6、E1、E2、E3)


//readAsc, 嚴格遞增之有限正數陣列(倍數、|分數| 之分界; 數字字串可): 元素無效或未遞增者拋帶索引之訊息
let readAsc = (v, name) => {
    let a = readArr(v, name, (x, i) => {
        if (!(isenum(x) && Number(x) > 0)) {
            throw fail(`${name}[${i}]`, 'a positive number')
        }
        return Number(x)
    })
    for (let i = 1; i < a.length; i++) {
        if (!(a[i] > a[i - 1])) {
            throw fail(`${name}[${i}]`, 'greater than the previous element')
        }
    }
    return a
}


//readMultiples, 倍數: 嚴格遞增之有限正數, 至少 1 個(opt.multiples、touchReward 之結果、fitMove 之模型同一判準)
let readMultiples = (v, name) => {
    let a = readAsc(v, name)
    if (a.length < 1) {
        throw fail(name, 'a non-empty array')
    }
    return a
}


//DESC_ASC, 嚴格鍵 opt.multiples、opt.edges 之描述(讀取即拋錯者用)
let DESC_ASC = 'an array of positive numbers in ascending order'


//QTYS, 各級之四個量: 先達之比例、先碰止損之比例、結果之平均、所需根數之平均
let QTYS = ['reach', 'stop', 'reward', 'bars']


//gradeOf, 分數之級 = 嚴格小於 |分數| 之分界之個數(恰在分界者屬較低之級)
let gradeOf = (score, edges) => {
    let u = Math.abs(score)
    let g = 0
    while (g < edges.length && u > edges[g]) {
        g++
    }
    return g
}


//readModel, fitMove 之結果(可為經 JSON 往返者) ⇒ { multiples, edges, grades }(皆為副本)
//  fitMove 所產之四個量恆為有限數, 故缺值(JSON 之 null 等)即表示模型損毀, 拋錯而不據以推估
let readModel = (model) => {
    let get = readObj(model, 'model', 'an object { multiples, edges, grades } (the result of fitMove)')
    let multiples = readMultiples(get('multiples'), 'model.multiples')
    let edges = readAsc(get('edges'), 'model.edges')
    let grades = readArr(get('grades'), 'model.grades', (x, g) => {
        let nm = `model.grades[${g}]`
        let gg = readObj(x, nm, 'an object { count, fallback, reach, stop, reward, bars }')
        let count = readInt(gg('count'), `${nm}.count`, { min: 0 }, 'a non-negative integer')
        let fallback = gg('fallback')
        if (!(fallback === true || fallback === false)) {
            throw fail(`${nm}.fallback`, 'a boolean')
        }
        let out = { count, fallback }
        for (let key of QTYS) {
            out[key] = readArr(gg(key), `${nm}.${key}`, (u, k) => {
                let v = toNum(u)
                if (Number.isNaN(v)) {
                    throw fail(`${nm}.${key}[${k}]`, 'a valid number')
                }
                return v
            })
            if (out[key].length !== multiples.length) {
                throw fail(`${nm}.${key}`, 'an array with one element per multiple')
            }
        }
        return out
    })
    if (grades.length !== edges.length + 1) {
        throw fail('model.grades', 'an array with one more element than model.edges')
    }
    return { multiples, edges, grades }
}


export {
    readAsc,
    readMultiples,
    DESC_ASC,
    QTYS,
    gradeOf,
    readModel
}
