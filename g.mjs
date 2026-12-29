import * as WTradeTrend from './src/WTradeTrend.mjs'
import WStatistic from 'w-statistic'


//w-statistic(一般統計: 位階、相關、段之對齊、循環位移檢驗、族內校正、分級與機率函數)
let { rollingRank, rollingCorr, trimRange, shiftCapacity, makeShifts, shiftAuc, familyMaxZ, oneTailP, gradeQuantile, fitGradeProbs, evalGradeProbs } = WStatistic


//示範(合成資料; 不讀檔、不連網): node g.mjs
//流程: 真值趨勢 → 狀態與轉折 → 建軸 → 目標 → (w-statistic)位階、循環位移之檢驗與族內校正 → 簡單基準之分級與機率函數 → 條件目錄之一條


let W = WTradeTrend


//lcg, 決定性之亂數
let lcg = (seed) => {
    let s = seed >>> 0
    return () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0
        return s / 4294967296
    }
}


//合成之 4 小時線: 600 日 × 每日 6 根; 價格分段漂移; 另合成一個「根內有 4 個子值」之量與一個每日一值之低頻量
let rnd = lcg(20261202)
let PER = 6
let DAYS = 600
let bars = []
let logP = Math.log(100)
let drift = 0
for (let d = 0; d < DAYS; d++) {
    if (d % 40 === 0) {
        let u = rnd()
        drift = u < 0.35 ? 0.002 : (u < 0.7 ? -0.002 : 0)
    }
    for (let p = 0; p < PER; p++) {
        let open = Math.exp(logP)
        logP += drift + (rnd() - 0.5) * 0.012
        let close = Math.exp(logP)
        let high = Math.max(open, close) * (1 + rnd() * 0.006)
        let low = Math.min(open, close) * (1 - rnd() * 0.006)
        let sub = Array.from({ length: 4 }, () => 50 + rnd() * 20 + (close > open ? 8 : 0))
        bars.push({ day: `d${String(d).padStart(4, '0')}`, phase: p, t: (d * PER + p) * 4, open, high, low, close, sub })
    }
}
let n = bars.length
let daily = Array.from({ length: DAYS }, (_, d) => ({ t: d * 24, v: 50 + 30 * Math.sin(d / 25) + rnd() * 5 }))
console.log(`合成資料: 4 小時線 ${n} 根(${DAYS} 日), 低頻量 ${daily.length} 個日值`)

//---- 真值趨勢(日線收盤之對數; 尺度 14 日)與各根之狀態、六種轉折 ----
let g = W.groupRuns(bars.map((b) => b.day))
let firstIndex = g.first
let logClose = g.last.map((i) => Math.log(bars[i].close))
let SEG_OPT = { q: 1, minSlope: Math.log(1.0005), minR2: 0.5 }
let seg = W.trendSegments(logClose, 14, SEG_OPT)
let state = W.trendStates(seg, { firstIndex, n })
let seg7 = W.trendSegments(logClose, 7, SEG_OPT)
let tp = W.turningPoints(seg7, { firstIndex })
console.log(`真值趨勢: 14 日尺度 ${seg.segs.length} 段; 7 日尺度 ${seg7.segs.length} 段, 轉折 ` + Object.entries(tp).map(([k, a]) => `${k} ${a.length}`).join('、'))

//---- 建軸: 價格(開高低收)、子值之量(根內 4 個)、低頻量(最近 3 個日值) ⇒ 3 量 × 3 展開 × 4 型態 = 36 軸 ----
let rowsPrice = bars.map((b) => W.spreadOhlc(b.open, b.high, b.low, b.close))
let rowsSub = bars.map((b) => W.spread3(b.sub))
let rowsLow = W.spreadRecent(bars.map((b) => b.t), daily.map((x) => x.t), daily.map((x) => x.v), { count: 3, maxAge: 72 })
let columns = [
    ...W.spreadColumns('price', rowsPrice),
    ...W.spreadColumns('sub', rowsSub),
    ...W.spreadColumns('low', rowsLow),
]
let axes = W.buildAxes(columns, { window: 90, turnN: 12 })
let phase = bars.map((b) => b.phase)
let ranks = axes.map((a) => rollingRank(a.values, { window: 60, phase }))
console.log(`建軸: ${axes.length} 軸(例: ${axes.slice(0, 3).map((a) => a.name).join('、')} …)`)

//---- 目標: 其後 18 根內有 B2(漲→跌; 7 日尺度); 當下屬漲勢(14 日尺度) ----
let yB2 = W.eventWithin(W.eventFlags(n, tp.B2), 18)
let yUp = state.map((s) => (s === 1 ? 1 : (Number.isNaN(s) ? NaN : 0)))

//---- 段(w-statistic trimRange): 發現段、確認段(起點對齊相位 0、長度為 6 之倍數) ----
let conf = trimRange(Math.floor(n * 0.7), n - 19, { phase, step: PER })
let disc = trimRange(60 * PER + 90 + 120, conf.lo, { phase, step: PER })
console.log(`發現段 [${disc.lo}, ${disc.hi})、確認段 [${conf.lo}, ${conf.hi})`)

//---- 檢驗(w-statistic): 各軸之 AUC − 0.5(對其後有 B2), 循環位移之對照(位移為 6 之倍數, margin 0), 族內最大 |z| 之校正 ----
//     本例之目標由事後真值而來, 通過循環位移不足以稱有資訊: 另須以 flipFlags、flipBars 重抽價格後整條重算為對照(見 README〈條件之判定與分級〉〈一〉第 6 點)
let span = Math.min(disc.hi - disc.lo, conf.hi - conf.lo)
span -= span % PER
let shifts = makeShifts(span, { count: 200, step: PER, seed: 1 })
console.log(`位移: 可用之相異位移數 ${shiftCapacity(span, { step: PER })}, 取 ${shifts.length} 個`)
let cells = ranks.map((rk) => shiftAuc([{ score: rk, label: yB2, lo: disc.lo, hi: disc.hi }], shifts, { step: PER }))
let fam = familyMaxZ(cells)
let best = cells.map((c, k) => ({ k, v: c.v, z: fam.z[k], pFw: fam.p[k] })).filter((c) => Number.isFinite(c.z)).sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0]
let sign = best.v >= 0 ? 1 : -1
let confRes = shiftAuc([{ score: ranks[best.k], label: yB2, lo: conf.lo, hi: conf.hi }], shifts, { step: PER })
let pConf = oneTailP(confRes, sign)
console.log(`|z| 最大之軸 ${axes[best.k].name}: AUC − 0.5 ${best.v.toFixed(3)}(族內 p ${best.pFw.toFixed(3)}); 確認段 ${confRes.v.toFixed(3)}(單尾 p ${pConf.toFixed(3)})`)

//---- 軸間之滾動相關(w-statistic)、雙段之變化率(本套件) ----
let priceMid = axes.findIndex((a) => a.name === 'price|mid|value')
let subMid = axes.findIndex((a) => a.name === 'sub|mid|value')
let corr = rollingCorr(axes[priceMid].values, axes[subMid].values, { window: 42 })
let two = W.twoSegmentRate(axes.map((a) => a.values), { n: 7, m: 1, dirAxis: priceMid })
console.log(`價格 × 子值量之近 42 根相關可算之根 ${corr.filter(Number.isFinite).length}; 雙段之變化率可算之根 ${two.rate.filter(Number.isFinite).length}`)

//---- 簡單基準之分級與機率函數(w-statistic): 收盤對 14 日均線之位階之四等分 ⇒ 當下屬漲勢之機率 ----
let close = bars.map((b) => b.close)
let A = rollingRank(W.baseMaRatio(close, 14 * PER), { window: 60, phase })
let grade = gradeQuantile(A, 4)
let model = fitGradeProbs([{ grade, label: yUp, lo: disc.lo, hi: disc.hi }], 4, { minCount: 30 })
let ev = evalGradeProbs(model, [{ grade, label: yUp, lo: conf.lo, hi: conf.hi }])
console.log(`機率函數(發現段所定): ${model.prob.map((p) => (100 * p).toFixed(1) + '%').join(' / ')}; 確認段之實際比例 ${ev.actual.map((p) => (100 * p).toFixed(1) + '%').join(' / ')}、級序 ${ev.monotone ? '遞增' : '非遞增'}`)

//---- 方向與幅度(本套件): 分數(正為看漲、負為看跌) ⇒ 其後 18 根內先達 m 倍止損距離或先碰止損 ⇒ 發現段定各級之表 ⇒ 以最後一根之分數查表 ----
//     有無優勢須以對照判斷: 分數循環位移後, 方向、touchReward、fitMove 整條重算(見 README〈條件之判定與分級〉〈一〉第 9 點)
let score = A.map((r) => 2 * r - 1)
let series = { high: bars.map((b) => b.high), low: bars.map((b) => b.low), close }
let stop = W.touchBalance(series, 1).sigma.map((v) => (v > 0 ? 2 * v : NaN)) //平盤段之 sigma 為 0, 無從定止損距離
let result = W.touchReward(series, score.map((v) => Math.sign(v)), stop, 18)
let table = W.fitMove([{ score, result, lo: disc.lo, hi: disc.hi }])
let est = W.estimateMove(table, score[n - 1])
console.log(`方向與幅度: 各級之 2 倍目標之平均結果 ${table.grades.map((v) => v.reward[1].toFixed(3)).join(' / ')}(止損距離之倍數); 最後一根 方向 ${est.side}、第 ${est.grade} 級、先達 ${est.multiples.join('、')} 倍之比例 ${est.reach.map((p) => (100 * p).toFixed(1) + '%').join('、')}`)

//---- 條件目錄之一條(本套件): 發現段須通過且經族內校正才收錄; 方向相反之通過段即不收 ----
let entry = W.makeEntry({
    id: 'demo-1',
    condition: `rank of ${axes[best.k].name} (direction ${sign})`,
    horizon: { kind: 'mid', bars: 18 },
    target: 'B2 within 18 bars (7-day scale)',
    use: 'turn',
    segments: [
        { name: 'discovery', sign, pass: best.pFw < 0.05, corrected: best.pFw < 0.05, prob: NaN, base: NaN, coverage: NaN },
        { name: 'confirmation', sign: confRes.v >= 0 ? 1 : -1, pass: pConf < 0.05, prob: NaN, base: NaN, coverage: NaN },
    ],
    limits: ['synthetic data'],
})
console.log(`目錄之一條: ${entry.id} 等級 ${entry.level}(收錄 ${entry.included}、線索區 ${entry.listed}、方向衝突 ${entry.conflict})`)
