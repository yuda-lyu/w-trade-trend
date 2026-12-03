import { fail, readStr, readList, readNums, readOpt, strictBool, strictArr } from './core/check.mjs'


//DESC_LABELS, opt.labels 之描述
let DESC_LABELS = 'an array of 3 distinct non-empty strings'


//readLabels, opt.labels: 3 個相異之非空字串(元素無效之訊息帶索引, 外審 2026-12-03 指出)
let readLabels = (v, name) => {
    let L = readList(v, name)
    if (L.n !== 3) {
        throw fail(name, DESC_LABELS)
    }
    let c = []
    for (let i = 0; i < 3; i++) {
        let s = L.at(i)
        if (!(typeof s === 'string' && s !== '') || c.includes(s)) {
            throw fail(`${name}[${i}]`, 'a non-empty string and not repeated')
        }
        c.push(s)
    }
    return c
}


/**
 * 把逐根之展開拆成三條原始量之欄
 *
 * rows為各根之[delta, range, mid](例如spread3、spreadOhlc、spreadRecent之結果)，拆成三條欄供buildAxes(規則帳本X4)：起訖差為有號、幅度為無號、中點依opt.signedMid(本身可正可負之量，例如以0為中心擺動之比率或差值，其中點取有號)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {String} name 輸入量之名稱非空字串，無效時拋錯
 * @param {Array} rows 輸入各根之[delta, range, mid]陣列(每列恰3個元素，非有效數字視為缺值)，列無效時拋錯並帶索引
 * @param {Object} [opt={}] 輸入設定物件，預設{}；兩鍵皆為決定欄之口徑之嚴格鍵，給了而無效即拋錯(opt給了而非一般物件亦拋錯)
 * @param {Boolean} [opt.signedMid=false] 輸入中點是否為有號之量布林值，預設false
 * @param {Array} [opt.labels=['delta','range','mid']] 輸入三種展開之名稱陣列(3個相異之非空字串)，預設['delta','range','mid']
 * @returns {Array} 回傳[{ name, values, signed }] × 3(name = `${name}|${label}`)
 * @example
 *
 * let c = spreadColumns('p', [[1, 2, 3], [4, 5, 6]])
 * console.log(c.map((x) => [x.name, x.values, x.signed]))
 * // => [ [ 'p|delta', [ 1, 4 ], true ], [ 'p|range', [ 2, 5 ], false ], [ 'p|mid', [ 3, 6 ], false ] ]
 *
 */
function spreadColumns(name, rows, opt) {
    let nm = readStr(name, 'name')
    let R = readList(rows, 'rows')
    let cols = [[], [], []]
    for (let i = 0; i < R.n; i++) {
        let r = readNums(R.at(i), `rows[${i}]`)
        if (r.length !== 3) {
            throw fail(`rows[${i}]`, 'an array of 3 elements [delta, range, mid]')
        }
        for (let j = 0; j < 3; j++) {
            cols[j].push(r[j])
        }
    }
    let rd = readOpt('spreadColumns', opt)
    let signedMid = strictBool(rd, 'signedMid', false)
    let labels = strictArr(rd, 'labels', readLabels, DESC_LABELS)
    let L = labels || ['delta', 'range', 'mid']
    return [
        { name: `${nm}|${L[0]}`, values: cols[0], signed: true },
        { name: `${nm}|${L[1]}`, values: cols[1], signed: false },
        { name: `${nm}|${L[2]}`, values: cols[2], signed: signedMid },
    ]
}


export default spreadColumns
