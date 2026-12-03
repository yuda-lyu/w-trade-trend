import assert from 'assert'
import rocAuc from 'w-statistic/src/rocAuc.mjs'
import rollingRank from 'w-statistic/src/rollingRank.mjs'
import makeShifts from 'w-statistic/src/makeShifts.mjs'
import shiftAuc from 'w-statistic/src/shiftAuc.mjs'
import shiftMeanDiff from 'w-statistic/src/shiftMeanDiff.mjs'
import familyMaxZ from 'w-statistic/src/familyMaxZ.mjs'
import trendSegments from '../src/trendSegments.mjs'
import turningPoints from '../src/turningPoints.mjs'
import trendStates from '../src/trendStates.mjs'
import eventFlags from '../src/eventFlags.mjs'
import eventWithin from '../src/eventWithin.mjs'
import groupRuns from '../src/groupRuns.mjs'
import buildAxes from '../src/buildAxes.mjs'
import touchBalance from '../src/touchBalance.mjs'
import baseReturn from '../src/baseReturn.mjs'
import { lcg, logPricePath } from './tools/synth.mjs'


//規格出處: 規則帳本 A2(一般統計歸 w-statistic, 本套件之輸出為其輸入)、M5(檢驗之程序)與 README〈Usage〉
//整合案: 本套件之輸出(一般陣列、缺值為 NaN、位置對齊)直接交給 w-statistic 之位階、AUC 與循環位移檢驗(原型之 unit-stats、unit-rank、unit-grade 改由 w-statistic 自測, 本檔只驗接縫)


//合成之 4 小時線: 60 日 × 6 根; 日線之對數收盤 = 各日最後一根
let DAYS = 60
let PER = 6
let n4 = DAYS * PER
let rnd = lcg(2026)
let logDay = logPricePath(DAYS, 77, { segLen: 9, noise: 0.01 })
let log4 = []
for (let d = 0; d < DAYS; d++) {
    for (let k = 0; k < PER; k++) {
        log4.push(logDay[d] + (k - PER + 1) * 0.0005 + (rnd() - 0.5) * 0.002)
    }
}
let dayKey = Array.from({ length: n4 }, (_, i) => `d${Math.floor(i / PER)}`)


describe('unit-integration', function() {

    it('I1 真值 ⇒ 轉折 ⇒ 目標(本套件) ⇒ 位階與 AUC(w-statistic): 日線分段對映到 4 小時線, 各輸出逐根對齊', function() {
        //規格: groupRuns 得各日之第一根(opt.firstIndex); turningPoints 對映到轉折日之第一根; eventWithin 為其後 H 根內有轉折; rollingRank 與 rocAuc 收本套件之輸出
        let g = groupRuns(dayKey)
        assert.strictEqual(g.first.length, DAYS)
        let seg = trendSegments(logDay, 7, { q: 1, minR2: 0.3 })
        let tp = turningPoints(seg, { firstIndex: g.first })
        let st = trendStates(seg, { firstIndex: g.first, n: n4 })
        assert.strictEqual(st.length, n4)
        let all = Object.values(tp).flat()
        //鑑別之前提: 有轉折
        assert.ok(all.length >= 2)
        let flags = eventFlags(n4, all)
        let label = eventWithin(flags, 18)
        assert.strictEqual(label.length, n4)
        let ax = buildAxes([{ name: 'p', values: log4 }], { window: 30, turnN: 6 })
        let speedAx = ax.find((a) => a.kind === 'speed').values
        let rank = rollingRank(speedAx, { window: 20, phase: log4.map((_, i) => i % PER) })
        assert.strictEqual(rank.length, n4)
        let auc = rocAuc(rank, label)
        assert.ok(Number.isFinite(auc) && auc >= 0 && auc <= 1)
        //缺值(本套件之 NaN)被 w-statistic 視為缺值: 與只取兩者皆有效之根之 AUC 相同
        let keep = rank.map((r, i) => Number.isFinite(r) && Number.isFinite(label[i]))
        let auc2 = rocAuc(rank.filter((_, i) => keep[i]), label.filter((_, i) => keep[i]))
        assert.ok(Math.abs(auc - auc2) <= 1e-12)
    })

    it('I2 循環位移檢驗與族內校正(w-statistic)收本套件之軸與目標; 位移取每日根數之倍數以保留相位', function() {
        //規格: 對照 = 目標於段內循環位移(保留日內相位); 族內以最大 |z| 校正(M5)
        let g = groupRuns(dayKey)
        let seg = trendSegments(logDay, 7, { q: 1, minR2: 0.3 })
        let label = eventWithin(eventFlags(n4, Object.values(turningPoints(seg, { firstIndex: g.first })).flat()), 18)
        let ax = buildAxes([{ name: 'p', values: log4 }], { window: 30, turnN: 6 })
        let phase = log4.map((_, i) => i % PER)
        let lo = 60
        let hi = n4
        let shifts = makeShifts(hi - lo, { step: PER, count: 40 })
        let cells = ax.map((a) => {
            let score = rollingRank(a.values, { window: 20, phase })
            return shiftAuc([{ score, label, lo, hi, phase }], shifts, { step: PER })
        })
        for (let c of cells) {
            assert.strictEqual(c.nul.length, shifts.length)
            assert.ok(c.pHigh > 0 && c.pHigh <= 1)
        }
        let fam = familyMaxZ(cells)
        assert.strictEqual(fam.p.length, cells.length)
        assert.ok(fam.p.every((p) => p > 0 && p <= 1))
    })

    it('I3 碰觸之目標(本套件)交給 shiftMeanDiff(w-statistic): 被選之根之 net 平均 − 全部之根之平均', function() {
        //規格: 短期限之目標一律減去全部之根之同一量(M4); 本套件之 NaN 為缺值
        let close = log4.map((v) => Math.exp(v))
        let bars = { close, high: close.map((c, i) => c * (1.004 + (i % 5) * 0.001)), low: close.map((c, i) => c * (0.996 - (i % 3) * 0.001)) }
        let tb = touchBalance(bars, 6, { volWindow: 12 })
        let ret = baseReturn(close, 6)
        let select = ret.map((r) => (Number.isFinite(r) && r < -0.005 ? 1 : 0))
        //鑑別之前提: 有被選之根
        assert.ok(select.filter((s) => s === 1).length >= 5)
        let lo = 0
        let hi = n4
        let shifts = makeShifts(hi - lo, { step: PER, count: 30 })
        let r = shiftMeanDiff([{ value: tb.net, select, lo, hi }], shifts, { step: PER })
        //實際值 = 被選而 net 有效之根之平均 − 全部有效根之平均
        let sel = tb.net.filter((v, i) => select[i] === 1 && Number.isFinite(v))
        let alln = tb.net.filter((v) => Number.isFinite(v))
        let want = sel.reduce((u, v) => u + v, 0) / sel.length - alln.reduce((u, v) => u + v, 0) / alln.length
        assert.ok(Math.abs(r.v - want) <= 1e-12)
    })

})
