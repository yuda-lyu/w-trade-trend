import { TURN_TYPES, KINDS, LEVELS, HORIZON_KINDS, USES } from './consts.mjs'
import trendSegments from './trendSegments.mjs'
import trendOf from './trendOf.mjs'
import trendStates from './trendStates.mjs'
import turningPoints from './turningPoints.mjs'
import eventFlags from './eventFlags.mjs'
import turnTarget from './turnTarget.mjs'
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
import touchFirst from './touchFirst.mjs'
import touchReward from './touchReward.mjs'
import fitMove from './fitMove.mjs'
import estimateMove from './estimateMove.mjs'
import driftMove from './driftMove.mjs'
import fitVol from './fitVol.mjs'
import estimateVol from './estimateVol.mjs'
import fitExcursion from './fitExcursion.mjs'
import estimateExcursion from './estimateExcursion.mjs'
import pairLead from './pairLead.mjs'
import fitLagMove from './fitLagMove.mjs'
import estimateLagMove from './estimateLagMove.mjs'
import fitRhythm from './fitRhythm.mjs'
import fitRhythmVol from './fitRhythmVol.mjs'
import estimateRhythmVol from './estimateRhythmVol.mjs'
import baseReturn from './baseReturn.mjs'
import baseMaRatio from './baseMaRatio.mjs'
import baseMaFlat from './baseMaFlat.mjs'
import baseReturnFlat from './baseReturnFlat.mjs'
import stabilityLevel from './stabilityLevel.mjs'
import makeEntry from './makeEntry.mjs'
import flipFlags from './flipFlags.mjs'
import flipBars from './flipBars.mjs'


/**
 * w-trade-trend：評估趨勢與轉折之方法庫(真值、建軸、目標、條件目錄；檢驗與分級機率見w-statistic)。
 * 本入口只有具名匯出(無default)；整組取用寫import * as W from 'w-trade-trend/src/WTradeTrend.mjs'。純計算(輸入為陣列，不讀檔、不連網)。
 *
 * @namespace w-trade-trend
 */


export {
    //真值趨勢(事後之標準答案)
    trendSegments,
    trendOf,
    TURN_TYPES,
    trendStates,
    turningPoints,
    eventFlags,
    turnTarget,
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
    touchFirst,
    touchReward,
    //方向與幅度之推估
    fitMove,
    estimateMove,
    driftMove,
    //波動之推估
    fitVol,
    estimateVol,
    //其後最高、最低之距離之推估
    fitExcursion,
    estimateExcursion,
    //知道日曆節奏之波動之推估
    fitRhythm,
    fitRhythmVol,
    estimateRhythmVol,
    //兩條序列之相對強弱
    pairLead,
    //剛好相隔 lag 根之漲跌
    fitLagMove,
    estimateLagMove,
    //簡單基準
    baseReturn,
    baseMaRatio,
    baseReturnFlat,
    baseMaFlat,
    //條件目錄
    LEVELS,
    HORIZON_KINDS,
    USES,
    stabilityLevel,
    makeEntry,
    //對照(價格序列之保漂移重抽)
    flipFlags,
    flipBars
}
