import iseint from 'wsemi/src/iseint.mjs'
import { fail, toNum, readStr, readObj, readList } from './core/check.mjs'
import { readSegments, levelOf } from './core/catalog.mjs'
import { HORIZON_KINDS, USES } from './consts.mjs'


/**
 * 建立條件目錄之一條
 *
 * 檢測並正規化欄位，依各段之結果判定穩定等級(同stabilityLevel)，回傳凍結之物件(規則帳本K2)。
 * 欄位：條件之文字與程式之出處、期限與目標、各段之機率(實際比例)、對照之基本比例、涵蓋率、穩定等級、已知之重疊、限制、用途。
 * 欄位之讀取拋錯(存取器、已撤銷之Proxy)以固定訊息拋錯，不外洩原錯誤(審計F17②)。
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-trade-trend/blob/master/test/unit-catalog.test.mjs Github}
 * @memberOf w-trade-trend
 * @param {Object} fields 輸入欄位物件，無效時拋錯(訊息帶欄名與索引)
 * @param {String} fields.id 輸入編號非空字串
 * @param {String} fields.condition 輸入條件之文字非空字串
 * @param {String} [fields.code=''] 輸入條件之程式或其出處字串，預設''
 * @param {Object} fields.horizon 輸入期限{ kind: 'short' | 'mid' | 'long', bars(正整數；期限之根數) }
 * @param {String} fields.target 輸入目標之文字非空字串
 * @param {String} [fields.use='turn'] 輸入用途：'turn'(轉折之預兆)或'state'(推估當下趨勢狀態)，預設'turn'
 * @param {Array} fields.segments 輸入各段之陣列[{ name, sign, pass, corrected(選配), prob, base, coverage }](依發現段、確認段、更早之段之次序；prob、base、coverage為0至1之數，非有效數字視為缺值NaN)
 * @param {Array} [fields.overlaps=[]] 輸入已知之重疊陣列[{ id(非空字串), share(0至1) }]，預設[]
 * @param {Array} [fields.limits=[]] 輸入限制陣列(非空字串)，預設[]
 * @returns {Object} 回傳凍結之條目(另附level、included、listed、conflict)
 * @example
 *
 * let e = makeEntry({
 *     id: 'c1',
 *     condition: 'rank of x <= 0.2',
 *     horizon: { kind: 'mid', bars: 18 },
 *     target: 'turn A1 within 18 bars',
 *     segments: [
 *         { name: 'discovery', sign: 1, pass: true, corrected: true, prob: 0.2, base: 0.1, coverage: 0.05 },
 *         { name: 'confirm', sign: 1, pass: true, prob: 0.18, base: 0.1, coverage: 0.05 },
 *     ],
 * })
 * console.log(e.level, e.included, Object.isFrozen(e))
 * // => two true true
 *
 */
function makeEntry(fields) {
    let get = readObj(fields, 'fields', 'an object')
    let id = readStr(get('id'), 'fields.id')
    let condition = readStr(get('condition'), 'fields.condition')
    let code = get('code')
    code = code === undefined || code === null ? '' : code
    if (typeof code !== 'string') {
        throw fail('fields.code', 'a string')
    }
    let gh = readObj(get('horizon'), 'fields.horizon', 'an object { kind, bars }')
    let hzKind = gh('kind')
    if (!HORIZON_KINDS.includes(hzKind)) {
        throw fail('fields.horizon.kind', `one of ${HORIZON_KINDS.join(', ')}`)
    }
    let hzBars = gh('bars')
    if (!iseint(hzBars, { min: 1 })) {
        throw fail('fields.horizon.bars', 'a positive integer')
    }
    hzBars = Number(hzBars)
    let target = readStr(get('target'), 'fields.target')
    let use = get('use')
    use = use === undefined || use === null ? 'turn' : use
    if (!USES.includes(use)) {
        throw fail('fields.use', `one of ${USES.join(', ')}`)
    }
    let segments = readSegments(get('segments'), 'fields.segments', true)
    let overlaps = []
    let ovIn = get('overlaps')
    if (ovIn !== undefined && ovIn !== null) {
        let L = readList(ovIn, 'fields.overlaps')
        for (let i = 0; i < L.n; i++) {
            let nm = `fields.overlaps[${i}]`
            let g = readObj(L.at(i), nm, 'an object { id, share }')
            let oid = g('id')
            if (!(typeof oid === 'string' && oid !== '')) {
                throw fail(`${nm}.id`, 'a non-empty string')
            }
            let share = toNum(g('share'))
            if (!(share >= 0 && share <= 1)) {
                throw fail(`${nm}.share`, 'a number within [0, 1]')
            }
            overlaps.push(Object.freeze({ id: oid, share }))
        }
    }
    let limits = []
    let lmIn = get('limits')
    if (lmIn !== undefined && lmIn !== null) {
        let L = readList(lmIn, 'fields.limits')
        for (let i = 0; i < L.n; i++) {
            let s = L.at(i)
            if (!(typeof s === 'string' && s !== '')) {
                throw fail(`fields.limits[${i}]`, 'a non-empty string')
            }
            limits.push(s)
        }
    }
    let lv = levelOf(segments)
    return Object.freeze({
        id,
        condition,
        code,
        horizon: Object.freeze({ kind: hzKind, bars: hzBars }),
        target,
        use,
        segments: Object.freeze(segments.map((s) => Object.freeze(s))),
        overlaps: Object.freeze(overlaps),
        limits: Object.freeze(limits),
        level: lv.level,
        included: lv.included,
        listed: lv.listed,
        conflict: lv.conflict,
    })
}


export default makeEntry
