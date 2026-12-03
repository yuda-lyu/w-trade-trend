import { TURN_TYPES, KINDS, LEVELS, HORIZON_KINDS, USES } from './consts.mjs'
import trendSegments from './trendSegments.mjs'
import trendOf from './trendOf.mjs'
import trendStates from './trendStates.mjs'
import turningPoints from './turningPoints.mjs'
import eventFlags from './eventFlags.mjs'
import groupRuns from './groupRuns.mjs'
import spread3 from './spread3.mjs'
import spreadOhlc from './spreadOhlc.mjs'
import spreadRecent from './spreadRecent.mjs'
import normValue from './normValue.mjs'
import normMaxAbs from './normMaxAbs.mjs'
import speed from './speed.mjs'
import accel from './accel.mjs'
import turnRate from './turnRate.mjs'
import spreadColumns from './spreadColumns.mjs'
import buildAxes from './buildAxes.mjs'
import twoSegmentRate from './twoSegmentRate.mjs'
import eventWithin from './eventWithin.mjs'
import touchBalance from './touchBalance.mjs'
import baseReturn from './baseReturn.mjs'
import baseMaRatio from './baseMaRatio.mjs'
import stabilityLevel from './stabilityLevel.mjs'
import makeEntry from './makeEntry.mjs'


/**
 * w-trade-trend：評估趨勢與轉折之方法庫(真值、建軸、目標、條件目錄；檢驗與分級機率見w-statistic)。
 * 預設匯出為凍結之聚合物件；各函數與常數亦可具名匯入。純計算(輸入為陣列，不讀檔、不連網)。
 *
 * @namespace w-trade-trend
 */
let WTradeTrend = Object.freeze({
    //真值趨勢(事後之標準答案)
    trendSegments,
    trendOf,
    TURN_TYPES,
    trendStates,
    turningPoints,
    eventFlags,
    //序列之輔助
    groupRuns,
    //建軸
    KINDS,
    spread3,
    spreadOhlc,
    spreadRecent,
    normValue,
    normMaxAbs,
    speed,
    accel,
    turnRate,
    spreadColumns,
    buildAxes,
    //雙段之變化率
    twoSegmentRate,
    //目標
    eventWithin,
    touchBalance,
    //簡單基準
    baseReturn,
    baseMaRatio,
    //條件目錄
    LEVELS,
    HORIZON_KINDS,
    USES,
    stabilityLevel,
    makeEntry,
})


export {
    trendSegments,
    trendOf,
    TURN_TYPES,
    trendStates,
    turningPoints,
    eventFlags,
    groupRuns,
    KINDS,
    spread3,
    spreadOhlc,
    spreadRecent,
    normValue,
    normMaxAbs,
    speed,
    accel,
    turnRate,
    spreadColumns,
    buildAxes,
    twoSegmentRate,
    eventWithin,
    touchBalance,
    baseReturn,
    baseMaRatio,
    LEVELS,
    HORIZON_KINDS,
    USES,
    stabilityLevel,
    makeEntry
}
export default WTradeTrend
