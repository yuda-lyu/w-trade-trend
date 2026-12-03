/**
 * 六種轉折之定義(相鄰兩段之方向；規則帳本T3)：A1無趨勢→漲、A2跌→漲、A3跌→無趨勢；B1無趨勢→跌、B2漲→跌、B3漲→無趨勢。
 * 各種轉折各自為目標，不混合(例如B1與B2之前兆可能相反，混看會互相抵消)。
 *
 * @memberOf w-trade-trend
 * @constant TURN_TYPES
 * @type {Array<{key: String, from: Number, to: Number}>}
 */
let TURN_TYPES = Object.freeze([
    Object.freeze({ key: 'A1', from: 0, to: 1 }),
    Object.freeze({ key: 'A2', from: -1, to: 1 }),
    Object.freeze({ key: 'A3', from: -1, to: 0 }),
    Object.freeze({ key: 'B1', from: 0, to: -1 }),
    Object.freeze({ key: 'B2', from: 1, to: -1 }),
    Object.freeze({ key: 'B3', from: 1, to: 0 }),
])


/**
 * 軸之四種型態(規則帳本X3)：value值(近N根正規化)、speed速度、accel加速度、turn轉向率。
 *
 * @memberOf w-trade-trend
 * @constant KINDS
 * @type {Array<String>}
 */
let KINDS = Object.freeze(['value', 'speed', 'accel', 'turn'])


/**
 * 穩定等級(規則帳本K1)：three三段、two兩段(收錄)、clue線索(另列一區，不收錄)、none不收。
 *
 * @memberOf w-trade-trend
 * @constant LEVELS
 * @type {Array<String>}
 */
let LEVELS = Object.freeze(['three', 'two', 'clue', 'none'])


/**
 * 期限之種類(規則帳本K2)：short短(其後數根之價格方向)、mid中(其後一段時間內有某種轉折)、long長(當下屬何種趨勢)。
 *
 * @memberOf w-trade-trend
 * @constant HORIZON_KINDS
 * @type {Array<String>}
 */
let HORIZON_KINDS = Object.freeze(['short', 'mid', 'long'])


/**
 * 用途(規則帳本K2)：turn轉折之預兆、state推估當下趨勢狀態(含定義成分者歸此)。
 *
 * @memberOf w-trade-trend
 * @constant USES
 * @type {Array<String>}
 */
let USES = Object.freeze(['turn', 'state'])


export { TURN_TYPES, KINDS, LEVELS, HORIZON_KINDS, USES }
