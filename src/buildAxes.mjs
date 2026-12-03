import { fail, readObj, readList, readNums, readOpt, strictArr } from './core/check.mjs'
import { normCore, speedCore, accelCore, turnCore } from './core/axes.mjs'
import { KINDS } from './consts.mjs'


//DESC_KINDS, opt.kinds 之描述
let DESC_KINDS = `a non-empty array of distinct kinds from ${KINDS.join(', ')}`


//readKinds, opt.kinds: KINDS 之子集、不重複、至少 1 個
let readKinds = (v, name) => {
    let L = readList(v, name)
    if (L.n < 1) {
        throw fail(name, DESC_KINDS)
    }
    let c = []
    for (let i = 0; i < L.n; i++) {
        let k = L.at(i)
        if (!KINDS.includes(k) || c.includes(k)) {
            throw fail(`${name}[${i}]`, `one of ${KINDS.join(', ')} and not repeated`)
        }
        c.push(k)
    }
    return c
}


/**
 * 由原始量之欄建立軸集合
 *
 * 對每條原始量之欄算四種型態：值(normValue)、速度、加速度、轉向率(轉向率算在值之上)；量之條數不限(例：7量 × 3展開 × 4型態 = 84軸；規則帳本X4)。
 * 排列：依opt.kinds之次序，每種型態內依欄之次序；軸名 = `${欄名}|${型態}`。只用當根及其以前之資料。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-axes.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Array} columns 輸入欄之陣列[{ name(非空字串、不重複), values(非有效數字視為缺值；各欄等長), signed(布林；未給為false) }]，無效時拋錯並帶索引
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Integer} [opt.window=90] 輸入正規化之視窗根數正整數(調校值，非預期者改用預設)，預設90
 * @param {Integer} [opt.turnN=12] 輸入轉向率之視窗根數 >= 3之整數(調校值，非預期者改用預設)，預設12
 * @param {Array} [opt.kinds=['value','speed','accel','turn']] 輸入要算之型態陣列(KINDS之子集、不重複；依給定之次序；決定輸出之軸之嚴格鍵，給了而無效即拋錯)，預設全部
 * @param {Boolean} [opt.debug=false] 輸入是否於調校值非預期時警告布林值，預設false
 * @param {Function} [opt.funLog] 輸入警告之輸出函數(opt.debug為true時才用)，未給則用console.warn
 * @returns {Array} 回傳[{ name, column, kind, values }]
 * @example
 *
 * let ax = buildAxes([{ name: 'a', values: [1, 3, 2, 5, 4] }], { window: 3, turnN: 3, kinds: ['value', 'turn'] })
 * console.log(ax.map((x) => x.name))
 * // => [ 'a|value', 'a|turn' ]
 *
 */
function buildAxes(columns, opt) {
    let C = readList(columns, 'columns')
    if (C.n < 1) {
        throw fail('columns', 'a non-empty array')
    }
    let cols = []
    let names = new Set()
    for (let i = 0; i < C.n; i++) {
        let nm = `columns[${i}]`
        let get = readObj(C.at(i), nm, 'an object { name, values, signed }')
        let name = get('name')
        if (!(typeof name === 'string' && name !== '')) {
            throw fail(`${nm}.name`, 'a non-empty string')
        }
        if (names.has(name)) {
            throw fail(`${nm}.name`, 'different from the names of the previous columns')
        }
        let signed = get('signed')
        if (!(signed === undefined || signed === null || signed === true || signed === false)) {
            throw fail(`${nm}.signed`, 'a boolean')
        }
        let values = readNums(get('values'), `${nm}.values`)
        if (cols.length > 0 && values.length !== cols[0].values.length) {
            throw fail(`${nm}.values`, 'an array with the same length as columns[0].values')
        }
        names.add(name)
        cols.push({ name, values, signed: signed === true })
    }
    let rd = readOpt('buildAxes', opt)
    //嚴格鍵先讀(無效即拋錯, 不先發調校值之警告)
    let kinds = strictArr(rd, 'kinds', readKinds, DESC_KINDS)
    let W = rd.int('window', 90, { min: 1 }, 'a positive integer')
    let turnN = rd.int('turnN', 12, { min: 3 }, 'an integer of at least 3')
    let K = kinds || [...KINDS]
    //值: 近 W 根正規化(有號 / 無號); 速度、加速度、轉向率皆算在值之上(值已於 [−1, 1], 逐根差不溢位)
    let vals = cols.map((c) => normCore(c.values, W, c.signed))
    let out = []
    for (let kind of K) {
        cols.forEach((c, j) => {
            let val = vals[j]
            let values
            if (kind === 'value') {
                values = val
            }
            else if (kind === 'speed') {
                values = speedCore(val, W)
            }
            else if (kind === 'accel') {
                values = accelCore(val, W)
            }
            else {
                values = turnCore(val, turnN)
            }
            out.push({ name: `${c.name}|${kind}`, column: c.name, kind, values })
        })
    }
    return out
}


export default buildAxes
