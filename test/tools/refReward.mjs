//touchReward 之獨立參考解(不匯入被測之 src)與其測試資料
//  結構與實作不同: 實作為逐根推進、各倍數共用一次掃描; 本檔為每個倍數各自由頭掃描整個期限, 先各自找出「首次碰止損」「首次達目標」「首次遇缺值」之根, 再比先後


//first, 陣列中首個成立者之序(無則 Infinity)
let first = (a, f) => {
    let q = a.findIndex(f)
    return q < 0 ? Infinity : q
}


//refOne, 單一根、單一倍數之結果 [outcome, reward, bars]; 不可算者三者皆 NaN
//flaw, 刻意植入之差異(驗比對之鑑別力用; 未給為正確之參考解)
let refOne = (b, i, side, stop, H, m, flaw) => {
    let na = [NaN, NaN, NaN]
    let c = b.close[i]
    let after = Array.from({ length: H }, (_, q) => i + 1 + q)
    if (flaw !== 'horizon' && after[H - 1] >= b.close.length) {
        return na
    }
    if (!(side === 1 || side === -1) || !(stop > 0) || !(c > 0)) {
        return na
    }
    //對收盤之有號距離: 正為有利
    let far = (p) => side * (p - c) / c
    let good = after.map((q) => far(side === 1 ? b.high[q] : b.low[q]))
    let bad = after.map((q) => -far(side === 1 ? b.low[q] : b.high[q]))
    let atMiss = first(after, (q) => !Number.isFinite(b.high[q]) || !Number.isFinite(b.low[q]))
    let atStop = first(bad, (v) => (flaw === 'equal' ? v > stop : v >= stop))
    let atGoal = first(good, (v) => v >= m * stop)
    if (flaw === 'missing') {
        atMiss = Infinity
    }
    let q = Math.min(atMiss, atStop, atGoal)
    if (q === Infinity) {
        let e = b.close[after[H - 1]]
        let r = side * (e - c) / c / stop
        return Number.isFinite(r) ? [0, flaw === 'expired' ? 0 : r + 0, H] : na
    }
    if (atMiss === q) {
        return na
    }
    let lose = flaw === 'both' ? atGoal !== q : atStop === q
    return [lose ? -1 : 1, lose ? -1 : m, q + 1]
}


//refReward, 全部根與倍數: { outcome, reward, bars }(皆為 [倍數][根])
let refReward = (b, side, stop, H, ms, flaw) => {
    let cells = ms.map((m) => b.close.map((_, i) => refOne(b, i, Number(side[i]), stop[i], H, m, flaw)))
    let pick = (j) => cells.map((row) => row.map((v) => v[j]))
    return { outcome: pick(0), reward: pick(1), bars: pick(2) }
}


//FLAWS, refReward 可植入之差異: 兩側同根皆觸及計為達到、不理會缺值、碰止損不含等號、期滿計 0、其後不足 H 根亦計
let FLAWS = ['both', 'missing', 'equal', 'expired', 'horizon']


//tickBars, 整數檔位之 { high, low, close }(收於 200 上下隨機漫步; 高低各離收 0 ~ 6 檔, 約 6% 之根加長影線): 恰達界線與兩側同根皆觸及者大量出現
//missing, 是否植入缺值(高、低、收各約 1%)
let tickBars = (n, rnd, missing) => {
    let c = 200
    let b = { high: [], low: [], close: [] }
    for (let i = 0; i < n; i++) {
        c = Math.min(400, Math.max(100, c + Math.floor(rnd() * 7) - 3))
        let wide = rnd() < 0.06 ? 10 : 0
        let row = { high: c + wide + Math.floor(rnd() * 7), low: c - wide - Math.floor(rnd() * 7), close: c }
        for (let key of ['high', 'low', 'close']) {
            let lost = rnd() < 0.01
            b[key].push(missing && lost ? NaN : row[key])
        }
    }
    return b
}


//tickStops, 止損距離 = 整數檔 ÷ 該根之收(2 ~ 9 檔; 約 3% 為缺值): 與距離同一除法, 恰等者浮點亦恰等
let tickStops = (b, rnd) => b.close.map((c) => {
    let k = 2 + Math.floor(rnd() * 8)
    return rnd() < 0.03 ? NaN : k / c
})


//randSides, 逐根之方向: 1、−1 各約 45%, 其餘為 0 或缺值
let randSides = (n, rnd) => Array.from({ length: n }, () => {
    let u = rnd()
    return u < 0.45 ? 1 : (u < 0.9 ? -1 : (u < 0.95 ? 0 : NaN))
})


export { refReward, FLAWS, tickBars, tickStops, randSides }
